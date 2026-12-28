import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface WalkHotspot {
  readonly id: string;
  readonly x: number;
  readonly radius: number;
  readonly label: string;
  readonly onInteract: () => void;
}

export interface UseStageWalkControllerOptions {
  initialX: number;
  initialFacingLeft?: boolean;
  minX?: number;
  maxX?: number;
  speedPctPerSec?: number;
  enabled: boolean;
  hotspots: readonly WalkHotspot[];
}

export interface StageWalkState {
  x: number;
  facingLeft: boolean;
  isWalking: boolean;
  nearestHotspot: WalkHotspot | null;
  walkTo: (targetX: number) => void;
  vx: number;
  speedRatio: number;
  stridePhase: number;
  isSprinting: boolean;
  isTurning: boolean;
  stepCount: number;
}

interface WalkPhysicsSnapshot {
  x: number;
  facingLeft: boolean;
  isWalking: boolean;
  vx: number;
  speedRatio: number;
  stridePhase: number;
  isSprinting: boolean;
  isTurning: boolean;
  stepCount: number;
}

const ACCEL_PCT_PER_SEC2 = 170;
const FRICTION_PCT_PER_SEC2 = 195;
const TURN_BRAKE_PCT_PER_SEC2 = 320;
const SPRINT_SPEED_MULTIPLIER = 46 / 30;
const STRIDE_RAD_PER_PCT = 0.42;
const STOP_SPEED_EPSILON = 0.45;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable
  );
}

export function useStageWalkController({
  initialX,
  initialFacingLeft = false,
  minX = 10,
  maxX = 88,
  speedPctPerSec = 30,
  enabled,
  hotspots,
}: UseStageWalkControllerOptions): StageWalkState {
  const [state, setState] = useState<WalkPhysicsSnapshot>(() => ({
    x: initialX,
    facingLeft: initialFacingLeft,
    isWalking: false,
    vx: 0,
    speedRatio: 0,
    stridePhase: 0,
    isSprinting: false,
    isTurning: false,
    stepCount: 0,
  }));

  const xRef = useRef(initialX);
  const vxRef = useRef(0);
  const stridePhaseRef = useRef(0);
  const stepCountRef = useRef(0);
  const facingLeftRef = useRef(initialFacingLeft);

  const minXRef = useRef(minX);
  minXRef.current = minX;
  const maxXRef = useRef(maxX);
  maxXRef.current = maxX;
  const baseSpeedRef = useRef(speedPctPerSec);
  baseSpeedRef.current = speedPctPerSec;

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const hotspotsRef = useRef(hotspots);
  hotspotsRef.current = hotspots;

  const keysRef = useRef<{ left: boolean; right: boolean; shift: boolean }>({
    left: false,
    right: false,
    shift: false,
  });
  const autoTargetRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  const syncState = useCallback(
    (isWalkingNow: boolean, isSprintingNow: boolean, isTurningNow: boolean) => {
      const sprintMax = baseSpeedRef.current * SPRINT_SPEED_MULTIPLIER;
      const ratio =
        sprintMax > 0 ? clamp(Math.abs(vxRef.current) / sprintMax, 0, 1) : 0;

      setState({
        x: xRef.current,
        facingLeft: facingLeftRef.current,
        isWalking: isWalkingNow,
        vx: vxRef.current,
        speedRatio: ratio,
        stridePhase: stridePhaseRef.current,
        isSprinting: isSprintingNow,
        isTurning: isTurningNow,
        stepCount: stepCountRef.current,
      });
    },
    []
  );

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTimeRef.current = null;
  }, []);

  const resetMotionState = useCallback(() => {
    keysRef.current.left = false;
    keysRef.current.right = false;
    keysRef.current.shift = false;
    autoTargetRef.current = null;
    vxRef.current = 0;
    stopLoop();
    syncState(false, false, false);
  }, [stopLoop, syncState]);

  const ensureLoop = useCallback(() => {
    if (rafRef.current !== null) return;

    const tick = (now: number) => {
      if (!enabledRef.current) {
        resetMotionState();
        return;
      }

      const dt =
        lastTimeRef.current === null
          ? 0.016
          : Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const baseSpeed = baseSpeedRef.current;
      const sprintSpeed = baseSpeed * SPRINT_SPEED_MULTIPLIER;
      const sprinting = keysRef.current.shift;
      const maxSpeed = sprinting ? sprintSpeed : baseSpeed;

      let inputDir = 0;
      if (keysRef.current.left && !keysRef.current.right) {
        inputDir = -1;
        autoTargetRef.current = null;
      } else if (keysRef.current.right && !keysRef.current.left) {
        inputDir = 1;
        autoTargetRef.current = null;
      }

      let desiredVx = 0;
      let hasIntent = false;
      let activeDir = inputDir;

      if (inputDir !== 0) {
        hasIntent = true;
        desiredVx = inputDir * maxSpeed;
        facingLeftRef.current = inputDir < 0;
      } else if (autoTargetRef.current !== null) {
        const delta = autoTargetRef.current - xRef.current;
        if (Math.abs(delta) <= 0.45) {
          xRef.current = autoTargetRef.current;
          vxRef.current = 0;
          autoTargetRef.current = null;
        } else {
          hasIntent = true;
          activeDir = delta > 0 ? 1 : -1;
          facingLeftRef.current = activeDir < 0;
          const arrivalSpeed = Math.sqrt(
            2 * FRICTION_PCT_PER_SEC2 * Math.abs(delta)
          );
          const targetSpeed = clamp(Math.max(arrivalSpeed, 7), 0, maxSpeed);
          desiredVx = activeDir * targetSpeed;
        }
      }

      const prevVx = vxRef.current;
      const isTurningNow =
        hasIntent &&
        Math.abs(prevVx) > 2.2 &&
        Math.sign(prevVx) !== activeDir;

      let nextVx = prevVx;
      if (hasIntent) {
        if (isTurningNow) {
          nextVx = moveToward(prevVx, desiredVx, TURN_BRAKE_PCT_PER_SEC2 * dt);
        } else if (Math.abs(prevVx) > Math.abs(desiredVx)) {
          nextVx = moveToward(prevVx, desiredVx, FRICTION_PCT_PER_SEC2 * dt);
        } else {
          nextVx = moveToward(prevVx, desiredVx, ACCEL_PCT_PER_SEC2 * dt);
        }
      } else {
        nextVx = moveToward(prevVx, 0, FRICTION_PCT_PER_SEC2 * dt);
        if (Math.abs(nextVx) < STOP_SPEED_EPSILON) {
          nextVx = 0;
        }
      }

      let nextX = clamp(
        xRef.current + nextVx * dt,
        minXRef.current,
        maxXRef.current
      );

      if (autoTargetRef.current !== null) {
        const targetX = autoTargetRef.current;
        if (
          (activeDir > 0 && nextX >= targetX) ||
          (activeDir < 0 && nextX <= targetX)
        ) {
          nextX = targetX;
          nextVx = 0;
          autoTargetRef.current = null;
        }
      }

      // Stop cleanly against stage boundaries
      if (
        (nextX <= minXRef.current && nextVx < 0) ||
        (nextX >= maxXRef.current && nextVx > 0)
      ) {
        nextVx = 0;
      }

      const movedPct = Math.abs(nextX - xRef.current);
      xRef.current = nextX;
      vxRef.current = nextVx;

      // Distance-integrated stride phase (zero foot-sliding)
      if (movedPct > 0.0001) {
        const prevPhase = stridePhaseRef.current;
        const nextPhase = prevPhase + movedPct * STRIDE_RAD_PER_PCT;
        const prevHalfCycle = Math.floor(prevPhase / Math.PI);
        const nextHalfCycle = Math.floor(nextPhase / Math.PI);
        if (nextHalfCycle > prevHalfCycle) {
          stepCountRef.current += nextHalfCycle - prevHalfCycle;
        }
        stridePhaseRef.current = nextPhase;
      }

      const walkingNow =
        Math.abs(vxRef.current) > 0.9 ||
        hasIntent ||
        autoTargetRef.current !== null;
      const sprintingNow =
        sprinting &&
        (Math.abs(vxRef.current) > baseSpeed * 0.92 || hasIntent);

      syncState(walkingNow, sprintingNow, isTurningNow);

      const hasActiveMotion =
        hasIntent ||
        autoTargetRef.current !== null ||
        Math.abs(vxRef.current) > 0.05;

      if (hasActiveMotion) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        vxRef.current = 0;
        syncState(false, false, false);
        stopLoop();
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [resetMotionState, stopLoop, syncState]);

  const walkTo = useCallback(
    (targetX: number) => {
      if (!enabledRef.current) return;
      const clamped = clamp(targetX, minXRef.current, maxXRef.current);
      if (Math.abs(clamped - xRef.current) < 0.8 && Math.abs(vxRef.current) < 1) {
        return;
      }
      autoTargetRef.current = clamped;
      ensureLoop();
    },
    [ensureLoop]
  );

  // Stop movement cleanly whenever walking becomes disabled (modal/transition)
  useEffect(() => {
    if (!enabled) {
      resetMotionState();
    }
  }, [enabled, resetMotionState]);

  useEffect(() => {
    const blurActiveElement = () => {
      if (
        document.activeElement instanceof HTMLElement &&
        document.activeElement !== document.body
      ) {
        document.activeElement.blur();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        !enabledRef.current ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isEditableTarget(event.target)
      ) {
        return;
      }

      const key = event.key;
      const lower = key.toLowerCase();

      if (key === 'Shift') {
        keysRef.current.shift = true;
        if (
          keysRef.current.left ||
          keysRef.current.right ||
          autoTargetRef.current !== null
        ) {
          ensureLoop();
        }
        return;
      }

      keysRef.current.shift = event.shiftKey;

      // Left walk: ArrowLeft or A
      if (key === 'ArrowLeft' || lower === 'a') {
        event.preventDefault();
        blurActiveElement();
        keysRef.current.left = true;
        ensureLoop();
        return;
      }

      // Right walk: ArrowRight or unmodified D (Shift+D remains hidden Dev HUD)
      if (key === 'ArrowRight' || (!event.shiftKey && lower === 'd')) {
        event.preventDefault();
        blurActiveElement();
        keysRef.current.right = true;
        ensureLoop();
        return;
      }

      // Interact: Enter or Space when near an interactive hotspot
      if (!event.repeat && (key === 'Enter' || key === ' ')) {
        const target = event.target as HTMLElement | null;
        if (
          target &&
          target.closest('button, a, input, textarea, select, [role="button"]')
        ) {
          return;
        }

        const currentX = xRef.current;
        let best: WalkHotspot | null = null;
        let bestDist = Infinity;
        for (const spot of hotspotsRef.current) {
          const dist = Math.abs(spot.x - currentX);
          if (dist <= spot.radius && dist < bestDist) {
            best = spot;
            bestDist = dist;
          }
        }

        if (best) {
          event.preventDefault();
          best.onInteract();
        }
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key;
      const lower = key.toLowerCase();

      if (key === 'Shift') {
        keysRef.current.shift = false;
        return;
      }

      keysRef.current.shift = event.shiftKey;

      if (key === 'ArrowLeft' || lower === 'a') {
        keysRef.current.left = false;
      } else if (key === 'ArrowRight' || lower === 'd') {
        keysRef.current.right = false;
      }
    };

    const handleBlur = () => {
      resetMotionState();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      stopLoop();
    };
  }, [ensureLoop, resetMotionState, stopLoop]);

  const nearestHotspot = useMemo(() => {
    if (!enabled) return null;
    let best: WalkHotspot | null = null;
    let bestDist = Infinity;
    for (const spot of hotspots) {
      const dist = Math.abs(spot.x - state.x);
      if (dist <= spot.radius && dist < bestDist) {
        best = spot;
        bestDist = dist;
      }
    }
    return best;
  }, [enabled, hotspots, state.x]);

  return {
    x: state.x,
    facingLeft: state.facingLeft,
    isWalking: state.isWalking,
    nearestHotspot,
    walkTo,
    vx: state.vx,
    speedRatio: state.speedRatio,
    stridePhase: state.stridePhase,
    isSprinting: state.isSprinting,
    isTurning: state.isTurning,
    stepCount: state.stepCount,
  };
}
