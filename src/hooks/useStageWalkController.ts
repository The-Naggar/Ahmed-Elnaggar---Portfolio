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
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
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
  speedPctPerSec = 28,
  enabled,
  hotspots,
}: UseStageWalkControllerOptions): StageWalkState {
  const [x, setX] = useState(initialX);
  const [facingLeft, setFacingLeft] = useState(initialFacingLeft);
  const [isWalking, setIsWalking] = useState(false);

  const xRef = useRef(x);
  xRef.current = x;

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const hotspotsRef = useRef(hotspots);
  hotspotsRef.current = hotspots;

  const keysRef = useRef<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });
  const autoTargetRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTimeRef.current = null;
  }, []);

  const ensureLoop = useCallback(() => {
    if (rafRef.current !== null) return;

    const tick = (now: number) => {
      if (!enabledRef.current) {
        keysRef.current.left = false;
        keysRef.current.right = false;
        autoTargetRef.current = null;
        setIsWalking(false);
        stopLoop();
        return;
      }

      const dt =
        lastTimeRef.current === null
          ? 0.016
          : Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;

      let dir = 0;
      if (keysRef.current.left && !keysRef.current.right) {
        dir = -1;
        autoTargetRef.current = null;
      } else if (keysRef.current.right && !keysRef.current.left) {
        dir = 1;
        autoTargetRef.current = null;
      } else if (autoTargetRef.current !== null) {
        const delta = autoTargetRef.current - xRef.current;
        if (Math.abs(delta) <= 0.65) {
          xRef.current = autoTargetRef.current;
          setX(autoTargetRef.current);
          autoTargetRef.current = null;
          setIsWalking(false);
          stopLoop();
          return;
        }
        dir = delta > 0 ? 1 : -1;
      }

      if (dir === 0) {
        setIsWalking(false);
        stopLoop();
        return;
      }

      const step = dir * speedPctPerSec * dt;
      let nextX = clamp(xRef.current + step, minX, maxX);

      if (autoTargetRef.current !== null) {
        if (
          (dir > 0 && nextX >= autoTargetRef.current) ||
          (dir < 0 && nextX <= autoTargetRef.current)
        ) {
          nextX = autoTargetRef.current;
          autoTargetRef.current = null;
        }
      }

      setFacingLeft(dir < 0);

      const moved = Math.abs(nextX - xRef.current) > 0.005;
      if (moved) {
        xRef.current = nextX;
        setX(nextX);
        setIsWalking(true);
      } else {
        setIsWalking(false);
      }

      if (
        keysRef.current.left ||
        keysRef.current.right ||
        autoTargetRef.current !== null
      ) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        setIsWalking(false);
        stopLoop();
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [minX, maxX, speedPctPerSec, stopLoop]);

  const walkTo = useCallback(
    (targetX: number) => {
      if (!enabledRef.current) return;
      const clamped = clamp(targetX, minX, maxX);
      if (Math.abs(clamped - xRef.current) < 0.8) return;
      autoTargetRef.current = clamped;
      ensureLoop();
    },
    [minX, maxX, ensureLoop]
  );

  // Stop movement cleanly whenever walking becomes disabled (modal/transition)
  useEffect(() => {
    if (!enabled) {
      keysRef.current.left = false;
      keysRef.current.right = false;
      autoTargetRef.current = null;
      setIsWalking(false);
      stopLoop();
    }
  }, [enabled, stopLoop]);

  useEffect(() => {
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

      // Left walk: ArrowLeft or unmodified 'a'
      if (key === 'ArrowLeft' || (!event.shiftKey && lower === 'a')) {
        event.preventDefault();
        if (
          document.activeElement instanceof HTMLElement &&
          document.activeElement !== document.body
        ) {
          document.activeElement.blur();
        }
        keysRef.current.left = true;
        ensureLoop();
        return;
      }

      // Right walk: ArrowRight or unmodified 'd' (Shift+D remains hidden Dev HUD)
      if (key === 'ArrowRight' || (!event.shiftKey && lower === 'd')) {
        event.preventDefault();
        if (
          document.activeElement instanceof HTMLElement &&
          document.activeElement !== document.body
        ) {
          document.activeElement.blur();
        }
        keysRef.current.right = true;
        ensureLoop();
        return;
      }

      // Interact: Enter or Space when near an interactive object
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
      if (key === 'ArrowLeft' || lower === 'a') {
        keysRef.current.left = false;
      } else if (key === 'ArrowRight' || lower === 'd') {
        keysRef.current.right = false;
      }
    };

    const handleBlur = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
      autoTargetRef.current = null;
      setIsWalking(false);
      stopLoop();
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
  }, [ensureLoop, stopLoop]);

  const nearestHotspot = useMemo(() => {
    if (!enabled) return null;
    let best: WalkHotspot | null = null;
    let bestDist = Infinity;
    for (const spot of hotspots) {
      const dist = Math.abs(spot.x - x);
      if (dist <= spot.radius && dist < bestDist) {
        best = spot;
        bestDist = dist;
      }
    }
    return best;
  }, [enabled, hotspots, x]);

  return {
    x,
    facingLeft,
    isWalking,
    nearestHotspot,
    walkTo,
  };
}
