import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { StageWalkState } from '../hooks/useStageWalkController';

export type CharacterPose = 'idle' | 'walk' | 'wave';
export type CharacterScalePreset = 'outdoor' | 'arcade' | 'home' | 'indoor';

export type CharacterPhysicsInput = Partial<
  Pick<
    StageWalkState,
    | 'vx'
    | 'speedRatio'
    | 'stridePhase'
    | 'isSprinting'
    | 'isTurning'
    | 'stepCount'
  >
>;

export interface PixelCharacterProps {
  /** Steps smoothly through Ahmed's articulated walk cycle */
  isWalking?: boolean;
  /** Switches rig to waving pose when not walking */
  isWaving?: boolean;
  /** Explicit pose override when isWalking/isWaving are not set */
  pose?: CharacterPose;
  /** Horizontally flips the character rig */
  flipX?: boolean;
  /** Scene-aware proportion preset (~22dvh outdoors, ~29-31dvh indoors) */
  scalePreset?: CharacterScalePreset;
  /** Explicit CSS height override (number in px or CSS length/clamp string) */
  height?: number | string;
  /** Milliseconds per walk cycle step (fallback cadence when external physics are omitted) */
  walkStepMs?: number;
  /** Optional real-time 16-bit walk physics from useStageWalkController */
  physics?: CharacterPhysicsInput;
  /** Renders a crisp stepped ground shadow beneath Ahmed's shoes */
  showShadow?: boolean;
  /** Accessible label for the character rig */
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

interface DustPuff {
  id: number;
  offsetX: number;
  dx: number;
  dy: number;
  durationMs: number;
  variant: 0 | 1 | 2;
  expiresAt: number;
}

const SCALE_PRESET_HEIGHTS: Readonly<Record<CharacterScalePreset, string>> = {
  outdoor: 'clamp(145px, 22vh, 215px)',
  arcade: 'clamp(185px, 29vh, 285px)',
  home: 'clamp(195px, 31vh, 300px)',
  indoor: 'clamp(185px, 29vh, 285px)',
};

const MAX_DUST_PUFFS = 10;
const BLINK_INTERVAL_MS = 3500;
const BLINK_DURATION_MS = 130;

/** Preserved no-op export for callers that prewarmed legacy sprite frames. */
export function preloadCharacterSprites(): void {}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function PixelCharacter({
  isWalking = false,
  isWaving = false,
  pose,
  flipX = false,
  scalePreset = 'outdoor',
  height,
  walkStepMs = 150,
  physics,
  showShadow = true,
  alt = 'Ahmed Elnaggar pixel character',
  className = '',
  style,
}: PixelCharacterProps) {
  const effectivePose: CharacterPose = isWalking
    ? 'walk'
    : isWaving
      ? 'wave'
      : (pose ?? 'idle');

  const hasExternalPhysics =
    physics !== undefined &&
    (physics.stridePhase !== undefined || physics.speedRatio !== undefined);

  // Fallback internal smooth RAF stride clock when external physics are omitted (e.g. Microbus boarding)
  const [simWalk, setSimWalk] = useState({
    stridePhase: 0,
    speedRatio: 0,
    stepCount: 0,
  });

  useEffect(() => {
    if (hasExternalPhysics || effectivePose !== 'walk') {
      setSimWalk((prev) =>
        prev.speedRatio === 0 && prev.stridePhase === 0
          ? prev
          : { stridePhase: 0, speedRatio: 0, stepCount: prev.stepCount }
      );
      return;
    }

    let rafId = 0;
    let lastTime: number | null = null;
    let phase = 0;
    let ratio = 0.22;
    let steps = 0;
    const baseOmega = (150 / Math.max(70, walkStepMs)) * 9.5;

    const tick = (now: number) => {
      const dt =
        lastTime === null
          ? 0.016
          : Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ratio = Math.min(0.65, ratio + dt * 4.0);
      const nextPhase = phase + baseOmega * dt;
      const prevHalf = Math.floor(phase / Math.PI);
      const nextHalf = Math.floor(nextPhase / Math.PI);
      if (nextHalf > prevHalf) {
        steps += nextHalf - prevHalf;
      }
      phase = nextPhase;

      setSimWalk({
        stridePhase: phase,
        speedRatio: ratio,
        stepCount: steps,
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [hasExternalPhysics, effectivePose, walkStepMs]);

  const isSprinting = physics?.isSprinting ?? false;
  const isTurning = physics?.isTurning ?? false;

  const speedRatio = hasExternalPhysics
    ? (physics?.speedRatio ?? (isWalking ? 0.65 : 0))
    : effectivePose === 'walk'
      ? simWalk.speedRatio
      : 0;

  const stridePhase = hasExternalPhysics
    ? (physics?.stridePhase ?? 0)
    : simWalk.stridePhase;

  const stepCount = hasExternalPhysics
    ? (physics?.stepCount ?? 0)
    : simWalk.stepCount;

  const isWalkMode = speedRatio > 0.04 || isWalking || effectivePose === 'walk';

  // Natural periodic eye blink every ~3.5s (130ms) when standing idle or waving
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    if (isWalkMode) {
      setIsBlinking(false);
      return;
    }

    let blinkEndTimer = 0;
    const intervalId = window.setInterval(() => {
      setIsBlinking(true);
      window.clearTimeout(blinkEndTimer);
      blinkEndTimer = window.setTimeout(() => {
        setIsBlinking(false);
      }, BLINK_DURATION_MS);
    }, BLINK_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(blinkEndTimer);
    };
  }, [isWalkMode]);

  // Subtle blocky pixel dust puffs behind heels only on acceleration/turnaround/sprint footfalls
  const [dustPuffs, setDustPuffs] = useState<DustPuff[]>([]);
  const nextDustIdRef = useRef(1);
  const prevStepCountRef = useRef(stepCount);
  const lastSkidDustAtRef = useRef(0);

  const enqueueDust = (items: Omit<DustPuff, 'id' | 'expiresAt'>[]) => {
    if (items.length === 0) return;
    const now = performance.now();
    const created: DustPuff[] = items.map((item) => ({
      ...item,
      id: nextDustIdRef.current++,
      expiresAt: now + item.durationMs + 30,
    }));

    setDustPuffs((prev) => {
      const alive = prev.filter((p) => p.expiresAt > now);
      const merged = alive.concat(created);
      return merged.length > MAX_DUST_PUFFS
        ? merged.slice(merged.length - MAX_DUST_PUFFS)
        : merged;
    });
  };

  // Footfall dust only during sprint or initial burst acceleration
  useEffect(() => {
    if (stepCount > prevStepCountRef.current) {
      const isBurstAccel = isWalkMode && speedRatio > 0.05 && speedRatio < 0.48;
      if (isSprinting || isBurstAccel) {
        const behindSign = flipX ? 1 : -1;
        const strideStrength = isSprinting ? 1.3 : 0.95;
        const batch: Omit<DustPuff, 'id' | 'expiresAt'>[] = [
          {
            offsetX: behindSign * 14,
            dx: behindSign * Math.round(12 * strideStrength),
            dy: -Math.round(6 * strideStrength),
            durationMs: isSprinting ? 290 : 320,
            variant: (stepCount % 3) as 0 | 1 | 2,
          },
        ];
        if (isSprinting) {
          batch.push({
            offsetX: behindSign * 22,
            dx: behindSign * 20,
            dy: -10,
            durationMs: 340,
            variant: ((stepCount + 1) % 3) as 0 | 1 | 2,
          });
        }
        enqueueDust(batch);
      }
    }
    prevStepCountRef.current = stepCount;
  }, [stepCount, flipX, isSprinting, isWalkMode, speedRatio]);

  // Turnaround skid dust
  useEffect(() => {
    if (!isTurning || speedRatio < 0.18) return;
    const now = performance.now();
    if (now - lastSkidDustAtRef.current < 95) return;
    lastSkidDustAtRef.current = now;
    const skidSign = flipX ? -1 : 1;
    enqueueDust([
      {
        offsetX: skidSign * 14,
        dx: skidSign * 18,
        dy: -8,
        durationMs: 310,
        variant: 1,
      },
      {
        offsetX: skidSign * 6,
        dx: skidSign * 11,
        dy: -11,
        durationMs: 270,
        variant: 2,
      },
    ]);
  }, [isTurning, speedRatio, flipX, stridePhase]);

  // Auto-prune expired dust puffs cleanly
  useEffect(() => {
    if (dustPuffs.length === 0) return;
    const maxExpiry = dustPuffs.reduce(
      (max, puff) => Math.max(max, puff.expiresAt),
      0
    );
    const delay = Math.max(40, maxExpiry - performance.now() + 20);
    const timer = window.setTimeout(() => {
      const now = performance.now();
      setDustPuffs((prev) => prev.filter((p) => p.expiresAt > now));
    }, delay);
    return () => {
      window.clearTimeout(timer);
    };
  }, [dustPuffs]);

  // 60 FPS articulated limb & torso kinematics
  const rigKinematics = useMemo(() => {
    if (!isWalkMode) {
      return {
        backArmDeg: 0,
        frontArmDeg: 0,
        backLegDeg: 0,
        frontLegDeg: 0,
        backLegLift: 0,
        frontLegLift: 0,
        torsoBob: 0,
        headMicroBob: 0,
        leanDeg: 0,
        headShiftX: 0,
        shadowScaleX: 1,
        shadowOpacity: 1,
      };
    }

    const sinPhase = Math.sin(stridePhase);
    const cosPhase = Math.cos(stridePhase);
    const armAmp = 20 + speedRatio * 14;
    const legAmp = 22 + speedRatio * 14;

    const backArmDeg = -sinPhase * armAmp;
    const frontArmDeg = sinPhase * armAmp;
    const backLegDeg = sinPhase * legAmp;
    const frontLegDeg = -sinPhase * legAmp;

    const backLegLift = Math.max(0, -cosPhase) * -2;
    const frontLegLift = Math.max(0, cosPhase) * -2;

    const torsoBob = -Math.abs(sinPhase) * (1.2 + speedRatio * 1.4);
    const headMicroBob = -Math.abs(sinPhase) * 0.3;

    let leanDeg = speedRatio * (isSprinting ? 5.5 : 2.8);
    if (isTurning && speedRatio > 0.12) {
      leanDeg = -2.4;
    }

    // Keep head anchored above leaning neck without tilting the head
    const headShiftX = Math.sin((leanDeg * Math.PI) / 180) * 16;

    const liftNorm = clamp(Math.abs(torsoBob) / 8, 0, 1);
    const shadowScaleX = clamp(1 - liftNorm * 0.16, 0.78, 1.04);
    const shadowOpacity = clamp(1 - liftNorm * 0.18, 0.72, 1);

    return {
      backArmDeg,
      frontArmDeg,
      backLegDeg,
      frontLegDeg,
      backLegLift,
      frontLegLift,
      torsoBob,
      headMicroBob,
      leanDeg,
      headShiftX,
      shadowScaleX,
      shadowOpacity,
    };
  }, [isWalkMode, stridePhase, speedRatio, isSprinting, isTurning]);

  const resolvedHeight =
    height !== undefined
      ? typeof height === 'number'
        ? `${height}px`
        : height
      : SCALE_PRESET_HEIGHTS[scalePreset];

  const isWavingPose = !isWalkMode && effectivePose === 'wave';

  return (
    <div
      className={`relative inline-flex flex-col items-center select-none pointer-events-none ${className}`.trim()}
      style={{
        height: resolvedHeight,
        maxHeight: '78dvh',
        ...style,
      }}
    >
      {/* Crisp stepped pixel ground shadow pinned to the ground plane */}
      {showShadow ? (
        <div
          aria-hidden="true"
          className="absolute -bottom-1 left-1/2 flex flex-col items-center"
          style={{
            width: '74%',
            opacity: rigKinematics.shadowOpacity,
            transform: `translate3d(-50%, 0, 0) scaleX(${rigKinematics.shadowScaleX.toFixed(3)})`,
            willChange: 'transform, opacity',
          }}
        >
          <span className="block w-full h-[5px] bg-[#07090f]/45" />
          <span className="block w-[76%] h-[3px] -mt-[1px] bg-[#07090f]/30" />
        </div>
      ) : null}

      {/* Crisp pixel dust puffs on ground plane */}
      {dustPuffs.length > 0 ? (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 pointer-events-none overflow-visible"
          style={{ height: '100%' }}
        >
          {dustPuffs.map((puff) => (
            <div
              key={puff.id}
              className="absolute bottom-[-2px] left-1/2 -translate-x-1/2"
              style={{
                marginLeft: `${puff.offsetX}%`,
                height: '10%',
              }}
            >
              <svg
                viewBox="0 0 12 10"
                shapeRendering="crispEdges"
                className="h-full w-auto pixelated pixel-dust-puff"
                style={
                  {
                    '--dust-dx': `${puff.dx}px`,
                    '--dust-dy': `${puff.dy}px`,
                    '--dust-dur': `${puff.durationMs}ms`,
                  } as CSSProperties
                }
              >
                {puff.variant === 0 ? (
                  <>
                    <rect x="2" y="4" width="6" height="4" fill="#d9c7a3" />
                    <rect x="4" y="2" width="4" height="2" fill="#f4efe3" />
                    <rect x="0" y="6" width="3" height="2" fill="#a8997c" />
                    <rect x="8" y="5" width="3" height="3" fill="#a8997c" />
                  </>
                ) : puff.variant === 1 ? (
                  <>
                    <rect x="3" y="3" width="5" height="5" fill="#e6d7b8" />
                    <rect x="1" y="5" width="2" height="3" fill="#b3a386" />
                    <rect x="8" y="4" width="3" height="3" fill="#f4efe3" />
                  </>
                ) : (
                  <>
                    <rect x="2" y="5" width="7" height="3" fill="#d9c7a3" />
                    <rect x="4" y="2" width="3" height="3" fill="#f4efe3" />
                    <rect x="9" y="6" width="2" height="2" fill="#9c8d72" />
                  </>
                )}
              </svg>
            </div>
          ))}
        </div>
      ) : null}

      {/* Articulated 16-bit Pixel-Art SVG Rig */}
      <div
        className="relative h-full w-auto"
        style={{
          aspectRatio: '36 / 58',
          transformOrigin: 'center bottom',
          transform: `scaleX(${flipX ? -1 : 1})`,
          willChange: 'transform',
        }}
      >
        <svg
          viewBox="0 0 36 58"
          shapeRendering="crispEdges"
          role="img"
          aria-label={alt}
          className="h-full w-auto overflow-visible"
        >
          {isWalkMode ? (
            /* 3/4 SIDE-PROFILE ARTICULATED WALKING RIG */
            <g>
              {/* Back Arm (behind torso) */}
              <g
                transform={`translate(0 ${rigKinematics.torsoBob.toFixed(2)}) rotate(${rigKinematics.leanDeg.toFixed(2)} 18 37)`}
              >
                <g
                  transform={`rotate(${rigKinematics.backArmDeg.toFixed(2)} 18 22)`}
                >
                  <rect x="16" y="21" width="5" height="15" fill="#151218" />
                  <rect x="17" y="22" width="3" height="5" fill="#3a482d" />
                  <rect x="17" y="27" width="3" height="1" fill="#2b3522" />
                  <rect x="17" y="28" width="3" height="7" fill="#be7e55" />
                </g>
              </g>

              {/* Back Leg (behind front leg) */}
              <g
                transform={`translate(0 ${rigKinematics.backLegLift.toFixed(2)}) rotate(${rigKinematics.backLegDeg.toFixed(2)} 18 37)`}
              >
                {/* Jeans */}
                <rect x="15" y="37" width="6" height="15" fill="#151218" />
                <rect x="16" y="37" width="4" height="14" fill="#1c2331" />
                <rect x="18" y="38" width="2" height="12" fill="#2b3549" />
                {/* Solid Opaque White Sneaker (shaded back foot) */}
                <rect x="15" y="51" width="6" height="1" fill="#151218" />
                <rect x="15" y="52" width="8" height="5" fill="#151218" />
                <rect x="15" y="54" width="9" height="3" fill="#151218" />
                <rect x="16" y="52" width="6" height="4" fill="#d5dbe3" />
                <rect x="22" y="54" width="1" height="2" fill="#d5dbe3" />
                <rect x="16" y="55" width="7" height="1" fill="#aeb7c4" />
                <rect x="18" y="53" width="3" height="1" fill="#1c2942" />
              </g>

              {/* Torso + Open Olive Overshirt + Cream T-Shirt */}
              <g
                transform={`translate(0 ${rigKinematics.torsoBob.toFixed(2)}) rotate(${rigKinematics.leanDeg.toFixed(2)} 18 37)`}
              >
                <rect x="12" y="20" width="12" height="17" fill="#151218" />
                <rect x="13" y="21" width="10" height="15" fill="#536441" />
                {/* Overshirt back seam & hem shadow */}
                <rect x="13" y="21" width="1" height="15" fill="#3a482d" />
                <rect x="13" y="35" width="10" height="1" fill="#3a482d" />
                {/* Shoulder & chest pocket */}
                <rect x="14" y="21" width="4" height="3" fill="#6d8156" />
                <rect x="15" y="25" width="3" height="1" fill="#3a482d" />
                <rect x="15" y="26" width="3" height="2" fill="#6d8156" />
                {/* Cream t-shirt front strip */}
                <rect x="20" y="22" width="3" height="13" fill="#f0e8d4" />
                <rect x="20" y="22" width="1" height="13" fill="#d6ccb4" />
                <rect x="20" y="34" width="3" height="1" fill="#d6ccb4" />
                {/* Collar lapel */}
                <rect x="16" y="20" width="5" height="2" fill="#3a482d" />
                <rect x="17" y="20" width="3" height="1" fill="#6d8156" />
              </g>

              {/* Head (steady and level, subtle vertical follow) */}
              <g
                transform={`translate(${rigKinematics.headShiftX.toFixed(2)} ${(
                  rigKinematics.torsoBob * 0.85 +
                  rigKinematics.headMicroBob
                ).toFixed(2)})`}
              >
                {/* Neck */}
                <rect x="15" y="19" width="5" height="2" fill="#151218" />
                <rect x="16" y="19" width="3" height="1" fill="#be7e55" />
                <rect x="16" y="20" width="3" height="1" fill="#e4a97e" />
                {/* Solid Head Silhouette Outline */}
                <rect x="13" y="2" width="10" height="1" fill="#151218" />
                <rect x="11" y="3" width="14" height="2" fill="#151218" />
                <rect x="10" y="5" width="15" height="11" fill="#151218" />
                <rect x="24" y="12" width="2" height="3" fill="#151218" />
                <rect x="11" y="16" width="14" height="2" fill="#151218" />
                <rect x="13" y="18" width="10" height="2" fill="#151218" />
                {/* Curly Dark-Brown Hair */}
                <rect x="13" y="3" width="10" height="1" fill="#2c1e17" />
                <rect x="11" y="4" width="13" height="4" fill="#2c1e17" />
                <rect x="11" y="8" width="5" height="7" fill="#2c1e17" />
                <rect x="14" y="3" width="3" height="2" fill="#422d22" />
                <rect x="19" y="3" width="3" height="2" fill="#422d22" />
                <rect x="12" y="5" width="2" height="2" fill="#422d22" />
                <rect x="16" y="5" width="3" height="2" fill="#422d22" />
                <rect x="21" y="5" width="2" height="2" fill="#422d22" />
                <rect x="12" y="9" width="2" height="2" fill="#422d22" />
                <rect x="14" y="3" width="1" height="1" fill="#5a4031" />
                <rect x="19" y="3" width="1" height="1" fill="#5a4031" />
                <rect x="12" y="5" width="1" height="1" fill="#5a4031" />
                <rect x="17" y="5" width="1" height="1" fill="#5a4031" />
                {/* 3/4 Profile Face + Ear */}
                <rect x="16" y="8" width="8" height="7" fill="#e4a97e" />
                <rect x="14" y="11" width="1" height="3" fill="#be7e55" />
                <rect x="17" y="9" width="6" height="2" fill="#f3c49d" />
                <rect x="17" y="13" width="2" height="1" fill="#f3c49d" />
                {/* Nose silhouette */}
                <rect x="24" y="13" width="1" height="2" fill="#e4a97e" />
                <rect x="23" y="14" width="1" height="1" fill="#be7e55" />
                {/* Eyebrows & Expressive Eyes */}
                <rect x="18" y="10" width="2" height="1" fill="#2c1e17" />
                <rect x="22" y="10" width="2" height="1" fill="#2c1e17" />
                <rect x="18" y="11" width="2" height="2" fill="#181210" />
                <rect x="22" y="11" width="2" height="2" fill="#181210" />
                <rect x="19" y="11" width="1" height="1" fill="#ffffff" />
                <rect x="23" y="11" width="1" height="1" fill="#ffffff" />
                {/* Trimmed Full Beard + Mustache */}
                <rect x="14" y="14" width="2" height="3" fill="#2c1e17" />
                <rect x="19" y="15" width="5" height="1" fill="#2c1e17" />
                <rect x="15" y="16" width="9" height="2" fill="#2c1e17" />
                <rect x="16" y="18" width="7" height="1" fill="#2c1e17" />
                <rect x="17" y="17" width="2" height="1" fill="#422d22" />
                <rect x="21" y="17" width="2" height="1" fill="#422d22" />
                <rect x="20" y="16" width="3" height="1" fill="#be7e55" />
              </g>

              {/* Front Leg (in front of back leg) */}
              <g
                transform={`translate(0 ${rigKinematics.frontLegLift.toFixed(2)}) rotate(${rigKinematics.frontLegDeg.toFixed(2)} 18 37)`}
              >
                {/* Jeans */}
                <rect x="15" y="37" width="6" height="15" fill="#151218" />
                <rect x="16" y="37" width="4" height="14" fill="#2b3549" />
                <rect x="17" y="38" width="2" height="12" fill="#3c4a63" />
                <rect x="16" y="38" width="1" height="12" fill="#1c2331" />
                <rect x="16" y="50" width="4" height="1" fill="#1c2331" />
                {/* 100% Solid Opaque Crisp White Sneaker */}
                <rect x="15" y="51" width="6" height="1" fill="#151218" />
                <rect x="15" y="52" width="8" height="5" fill="#151218" />
                <rect x="15" y="54" width="9" height="3" fill="#151218" />
                <rect x="16" y="52" width="6" height="4" fill="#f8f8f6" />
                <rect x="22" y="54" width="1" height="2" fill="#f8f8f6" />
                <rect x="16" y="52" width="2" height="2" fill="#d5dbe3" />
                <rect x="16" y="55" width="7" height="1" fill="#d5dbe3" />
                <rect x="18" y="53" width="3" height="1" fill="#243454" />
                <rect x="19" y="54" width="2" height="1" fill="#243454" />
              </g>

              {/* Front Arm (in front of torso) */}
              <g
                transform={`translate(0 ${rigKinematics.torsoBob.toFixed(2)}) rotate(${rigKinematics.leanDeg.toFixed(2)} 18 37)`}
              >
                <g
                  transform={`rotate(${rigKinematics.frontArmDeg.toFixed(2)} 18 22)`}
                >
                  <rect x="16" y="21" width="5" height="15" fill="#151218" />
                  <rect x="17" y="22" width="3" height="5" fill="#536441" />
                  <rect x="18" y="22" width="2" height="4" fill="#6d8156" />
                  <rect x="17" y="27" width="3" height="1" fill="#3a482d" />
                  <rect x="17" y="28" width="3" height="7" fill="#e4a97e" />
                  <rect x="18" y="29" width="2" height="4" fill="#f3c49d" />
                </g>
              </g>
            </g>
          ) : (
            /* FRONT / 3-QUARTER STANDING RIG (IDLE & WAVING) */
            <g>
              {/* Planted Jeans & Sneakers (anchored firmly on the ground plane) */}
              <g>
                {/* Pelvis */}
                <rect x="10" y="36" width="16" height="4" fill="#151218" />
                <rect x="11" y="37" width="14" height="2" fill="#2b3549" />
                <rect x="11" y="36" width="14" height="1" fill="#1c2331" />
                {/* Left Leg */}
                <rect x="10" y="39" width="7" height="12" fill="#151218" />
                <rect x="11" y="39" width="5" height="8" fill="#2b3549" />
                <rect x="12" y="47" width="4" height="4" fill="#2b3549" />
                <rect x="12" y="40" width="2" height="9" fill="#3c4a63" />
                <rect x="15" y="40" width="1" height="11" fill="#1c2331" />
                <rect x="12" y="50" width="4" height="1" fill="#1c2331" />
                {/* Right Leg */}
                <rect x="19" y="39" width="7" height="12" fill="#151218" />
                <rect x="20" y="39" width="5" height="8" fill="#2b3549" />
                <rect x="20" y="47" width="4" height="4" fill="#2b3549" />
                <rect x="22" y="40" width="2" height="9" fill="#3c4a63" />
                <rect x="20" y="40" width="1" height="11" fill="#1c2331" />
                <rect x="20" y="50" width="4" height="1" fill="#1c2331" />
                {/* Left 100% Solid Opaque Crisp White Sneaker */}
                <rect x="11" y="51" width="5" height="1" fill="#151218" />
                <rect x="10" y="52" width="7" height="5" fill="#151218" />
                <rect x="9" y="54" width="8" height="3" fill="#151218" />
                <rect x="11" y="52" width="5" height="4" fill="#f8f8f6" />
                <rect x="10" y="54" width="1" height="2" fill="#f8f8f6" />
                <rect x="14" y="52" width="2" height="2" fill="#d5dbe3" />
                <rect x="10" y="55" width="6" height="1" fill="#d5dbe3" />
                <rect x="12" y="53" width="3" height="1" fill="#243454" />
                <rect x="11" y="54" width="2" height="1" fill="#243454" />
                {/* Right 100% Solid Opaque Crisp White Sneaker */}
                <rect x="20" y="51" width="5" height="1" fill="#151218" />
                <rect x="19" y="52" width="7" height="5" fill="#151218" />
                <rect x="19" y="54" width="8" height="3" fill="#151218" />
                <rect x="20" y="52" width="5" height="4" fill="#f8f8f6" />
                <rect x="25" y="54" width="1" height="2" fill="#f8f8f6" />
                <rect x="20" y="52" width="2" height="2" fill="#d5dbe3" />
                <rect x="20" y="55" width="6" height="1" fill="#d5dbe3" />
                <rect x="21" y="53" width="3" height="1" fill="#243454" />
                <rect x="23" y="54" width="2" height="1" fill="#243454" />
              </g>

              {/* Breathing Upper Body (Torso + Arms + Head) */}
              <g className="pixel-char-breathe">
                {/* Left Arm (relaxed at side) */}
                <g
                  className="pixel-char-arm-idle"
                  style={{
                    transformBox: 'view-box',
                    transformOrigin: '9px 22px',
                  }}
                >
                  <rect x="6" y="21" width="5" height="16" fill="#151218" />
                  <rect x="7" y="22" width="3" height="5" fill="#536441" />
                  <rect x="7" y="22" width="1" height="4" fill="#6d8156" />
                  <rect x="7" y="27" width="3" height="1" fill="#3a482d" />
                  <rect x="7" y="28" width="3" height="8" fill="#e4a97e" />
                  <rect x="9" y="29" width="1" height="6" fill="#be7e55" />
                </g>

                {/* Right Arm (waving high when isWavingPose, relaxed otherwise) */}
                {isWavingPose ? (
                  <g
                    className="pixel-char-wave-arm"
                    style={{
                      transformBox: 'view-box',
                      transformOrigin: '25px 22px',
                    }}
                  >
                    {/* Upper sleeve angled up-right from shoulder (25, 22) */}
                    <rect x="24" y="19" width="6" height="5" fill="#151218" />
                    <rect x="25" y="20" width="4" height="3" fill="#536441" />
                    <rect x="26" y="20" width="2" height="2" fill="#6d8156" />
                    <rect x="28" y="18" width="3" height="4" fill="#3a482d" />
                    {/* Forearm & raised waving hand */}
                    <rect x="27" y="9" width="5" height="10" fill="#151218" />
                    <rect x="28" y="10" width="3" height="8" fill="#e4a97e" />
                    <rect x="29" y="10" width="2" height="5" fill="#f3c49d" />
                    <rect x="27" y="7" width="5" height="3" fill="#151218" />
                    <rect x="28" y="8" width="3" height="2" fill="#e4a97e" />
                    <rect x="28" y="8" width="1" height="1" fill="#f3c49d" />
                  </g>
                ) : (
                  <g
                    className="pixel-char-arm-idle"
                    style={{
                      transformBox: 'view-box',
                      transformOrigin: '26px 22px',
                    }}
                  >
                    <rect x="25" y="21" width="5" height="16" fill="#151218" />
                    <rect x="26" y="22" width="3" height="5" fill="#536441" />
                    <rect x="28" y="22" width="1" height="4" fill="#6d8156" />
                    <rect x="26" y="27" width="3" height="1" fill="#3a482d" />
                    <rect x="26" y="28" width="3" height="8" fill="#e4a97e" />
                    <rect x="26" y="29" width="1" height="6" fill="#be7e55" />
                  </g>
                )}

                {/* Torso: Olive Overshirt over Cream T-Shirt */}
                <g>
                  <rect x="11" y="20" width="14" height="1" fill="#151218" />
                  <rect x="10" y="21" width="16" height="16" fill="#151218" />
                  {/* Overshirt base */}
                  <rect x="11" y="21" width="14" height="15" fill="#536441" />
                  {/* Shoulders & outer highlights */}
                  <rect x="11" y="21" width="3" height="3" fill="#6d8156" />
                  <rect x="22" y="21" width="3" height="3" fill="#6d8156" />
                  {/* Side & hem shadows */}
                  <rect x="11" y="28" width="1" height="8" fill="#3a482d" />
                  <rect x="24" y="28" width="1" height="8" fill="#3a482d" />
                  <rect x="11" y="35" width="14" height="1" fill="#3a482d" />
                  {/* Chest pockets */}
                  <rect x="12" y="25" width="3" height="1" fill="#3a482d" />
                  <rect x="12" y="26" width="3" height="2" fill="#6d8156" />
                  <rect x="21" y="25" width="3" height="1" fill="#3a482d" />
                  <rect x="21" y="26" width="3" height="2" fill="#6d8156" />
                  {/* Inner shirt lapels & buttons */}
                  <rect x="15" y="22" width="1" height="14" fill="#3a482d" />
                  <rect x="20" y="22" width="1" height="14" fill="#3a482d" />
                  <rect x="15" y="25" width="1" height="1" fill="#151218" />
                  <rect x="15" y="29" width="1" height="1" fill="#151218" />
                  <rect x="15" y="33" width="1" height="1" fill="#151218" />
                  {/* Collar */}
                  <rect x="13" y="20" width="3" height="2" fill="#3a482d" />
                  <rect x="20" y="20" width="3" height="2" fill="#3a482d" />
                  <rect x="14" y="20" width="1" height="1" fill="#6d8156" />
                  <rect x="21" y="20" width="1" height="1" fill="#6d8156" />
                  {/* Cream T-shirt center */}
                  <rect x="16" y="21" width="4" height="14" fill="#f0e8d4" />
                  <rect x="16" y="21" width="4" height="1" fill="#d6ccb4" />
                  <rect x="16" y="34" width="4" height="1" fill="#d6ccb4" />
                </g>

                {/* Head: Curly Hair, Mediterranean Skin, Blinking Eyes, Beard */}
                <g>
                  {/* Neck */}
                  <rect x="15" y="19" width="6" height="2" fill="#151218" />
                  <rect x="16" y="19" width="4" height="1" fill="#be7e55" />
                  <rect x="16" y="20" width="4" height="1" fill="#e4a97e" />
                  {/* Solid Head Silhouette Outline */}
                  <rect x="13" y="2" width="10" height="1" fill="#151218" />
                  <rect x="11" y="3" width="14" height="2" fill="#151218" />
                  <rect x="10" y="5" width="16" height="11" fill="#151218" />
                  <rect x="11" y="16" width="14" height="2" fill="#151218" />
                  <rect x="12" y="18" width="12" height="1" fill="#151218" />
                  <rect x="14" y="19" width="8" height="1" fill="#151218" />
                  {/* Curly Dark-Brown Hair */}
                  <rect x="13" y="3" width="10" height="1" fill="#2c1e17" />
                  <rect x="11" y="4" width="14" height="4" fill="#2c1e17" />
                  <rect x="11" y="8" width="1" height="3" fill="#2c1e17" />
                  <rect x="24" y="8" width="1" height="3" fill="#2c1e17" />
                  <rect x="14" y="3" width="3" height="2" fill="#422d22" />
                  <rect x="19" y="3" width="3" height="2" fill="#422d22" />
                  <rect x="12" y="5" width="2" height="2" fill="#422d22" />
                  <rect x="17" y="5" width="2" height="2" fill="#422d22" />
                  <rect x="22" y="5" width="2" height="2" fill="#422d22" />
                  <rect x="14" y="7" width="2" height="1" fill="#422d22" />
                  <rect x="20" y="7" width="2" height="1" fill="#422d22" />
                  <rect x="14" y="3" width="1" height="1" fill="#5a4031" />
                  <rect x="19" y="3" width="1" height="1" fill="#5a4031" />
                  <rect x="12" y="5" width="1" height="1" fill="#5a4031" />
                  <rect x="17" y="4" width="1" height="1" fill="#5a4031" />
                  <rect x="22" y="5" width="1" height="1" fill="#5a4031" />
                  {/* Ears */}
                  <rect x="11" y="11" width="1" height="3" fill="#be7e55" />
                  <rect x="24" y="11" width="1" height="3" fill="#be7e55" />
                  {/* Face */}
                  <rect x="12" y="8" width="12" height="7" fill="#e4a97e" />
                  <rect x="14" y="9" width="8" height="2" fill="#f3c49d" />
                  <rect x="13" y="13" width="2" height="1" fill="#f3c49d" />
                  <rect x="21" y="13" width="2" height="1" fill="#f3c49d" />
                  <rect x="17" y="13" width="2" height="1" fill="#be7e55" />
                  {/* Eyebrows */}
                  <rect x="13" y="10" width="3" height="1" fill="#2c1e17" />
                  <rect x="20" y="10" width="3" height="1" fill="#2c1e17" />
                  {/* Expressive Eyes with Natural Blinking */}
                  {isBlinking ? (
                    <>
                      <rect x="13" y="12" width="3" height="1" fill="#181210" />
                      <rect x="20" y="12" width="3" height="1" fill="#181210" />
                    </>
                  ) : (
                    <>
                      <rect x="14" y="11" width="2" height="2" fill="#181210" />
                      <rect x="20" y="11" width="2" height="2" fill="#181210" />
                      <rect x="14" y="11" width="1" height="1" fill="#ffffff" />
                      <rect x="20" y="11" width="1" height="1" fill="#ffffff" />
                    </>
                  )}
                  {/* Neatly Trimmed Full Beard */}
                  <rect x="12" y="13" width="1" height="3" fill="#2c1e17" />
                  <rect x="23" y="13" width="1" height="3" fill="#2c1e17" />
                  <rect x="15" y="15" width="6" height="1" fill="#2c1e17" />
                  <rect x="12" y="15" width="12" height="3" fill="#2c1e17" />
                  <rect x="13" y="18" width="10" height="1" fill="#2c1e17" />
                  <rect x="14" y="17" width="2" height="1" fill="#422d22" />
                  <rect x="20" y="17" width="2" height="1" fill="#422d22" />
                  {/* Mouth: Warm Smile when Waving, Relaxed Expression when Idle */}
                  {isWavingPose ? (
                    <>
                      <rect x="16" y="16" width="4" height="1" fill="#f8f8f6" />
                      <rect x="15" y="15" width="1" height="1" fill="#e4a97e" />
                      <rect x="20" y="15" width="1" height="1" fill="#e4a97e" />
                    </>
                  ) : (
                    <rect x="16" y="16" width="4" height="1" fill="#be7e55" />
                  )}
                </g>
              </g>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
