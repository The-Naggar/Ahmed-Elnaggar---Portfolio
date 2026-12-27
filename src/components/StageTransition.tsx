import { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../engine/audioEngine';
import {
  STAGE_META,
  getStageIndex,
  type StageId,
  type TransitionKind,
} from '../engine/stageFsm';
import { BusIcon } from '../ui/PixelIcons';
import { PixelCharacter } from './PixelCharacter';

export const TRANSITION_DURATIONS_MS: Readonly<
  Record<Exclude<TransitionKind, 'idle'>, number>
> = {
  microbus: 2400,
};

const ROUTE_LABELS: Readonly<Record<StageId, string>> = {
  cufe: 'CUFE',
  'smart-village': 'SMART VILLAGE',
  'arcade-lab': 'ARCADE',
  home: 'HOME',
};

export interface StageTransitionProps {
  /** Monotonic run ID incremented on every transition start to eliminate stale-progress races */
  transitionId?: number;
  /** Active FSM transition type ('idle' renders nothing) */
  transition: TransitionKind;
  /** Origin stage for route badges and travel direction */
  fromStage?: StageId;
  /** Destination stage for route badges and travel direction */
  targetStage: StageId | null;
  /** Optional externally driven progress [0..1]. Omit to let StageTransition drive RAF timing. */
  progress?: number;
  /** Called each frame while self-driving progress */
  onProgress?: (progress: number, transitionId: number) => void;
  /** Fired once around 50% when the viewport is visually covered */
  onMidpoint?: (transitionId: number) => void;
  /** Fired once when the self-driven animation completes */
  onComplete?: (transitionId: number) => void;
}

const MICROBUS_CLOSED_SRC = '/assets/microbus-closed.png';
const MICROBUS_OPEN_SRC = '/assets/microbus-open.png';

const preloadedBusImages: HTMLImageElement[] = [];
let busSpritesPreloaded = false;

function preloadMicrobusSprites(): void {
  if (busSpritesPreloaded || typeof window === 'undefined') return;
  busSpritesPreloaded = true;
  for (const src of [MICROBUS_CLOSED_SRC, MICROBUS_OPEN_SRC]) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    if (typeof img.decode === 'function') {
      void img.decode().catch(() => {});
    }
    preloadedBusImages.push(img);
  }
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInCubic(t: number): number {
  const u = clamp01(t);
  return u * u * u;
}

function easeInOutQuad(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

export function StageTransition({
  transitionId = 0,
  transition,
  fromStage,
  targetStage,
  progress: externalProgress,
  onProgress,
  onMidpoint,
  onComplete,
}: StageTransitionProps) {
  const runKey = `${transitionId}:${transition}:${targetStage ?? ''}`;

  // Tie internal progress explicitly to runKey so mid-transition fast-travel
  // synchronously reads 0 on the very first frame (eliminates stale-progress race).
  const [progressState, setProgressState] = useState<{
    key: string;
    value: number;
  }>({ key: runKey, value: 0 });

  const onProgressRef = useRef(onProgress);
  const onMidpointRef = useRef(onMidpoint);
  const onCompleteRef = useRef(onComplete);
  onProgressRef.current = onProgress;
  onMidpointRef.current = onMidpoint;
  onCompleteRef.current = onComplete;

  const midpointFiredKeyRef = useRef<string | null>(null);
  const sfxCueFiredRef = useRef<{
    key: string;
    primary: boolean;
    secondary: boolean;
  }>({ key: '', primary: false, secondary: false });

  const progress =
    externalProgress !== undefined
      ? clamp01(externalProgress)
      : progressState.key === runKey
        ? clamp01(progressState.value)
        : 0;

  useEffect(() => {
    preloadMicrobusSprites();
  }, []);

  // Reset per-run one-shot flags
  useEffect(() => {
    sfxCueFiredRef.current = { key: runKey, primary: false, secondary: false };

    if (transition === 'idle') {
      midpointFiredKeyRef.current = null;
      setProgressState({ key: runKey, value: 0 });
    }
  }, [runKey, transition]);

  // Trigger timed mid-transition SFX and midpoint callback (guarded by runKey)
  useEffect(() => {
    if (transition === 'idle') return;
    if (sfxCueFiredRef.current.key !== runKey) return;

    if (!sfxCueFiredRef.current.primary && progress >= 0.1) {
      sfxCueFiredRef.current.primary = true;
      audioEngine.playMicrobusHorn();
    }

    if (!sfxCueFiredRef.current.secondary && progress >= 0.58) {
      sfxCueFiredRef.current.secondary = true;
      audioEngine.playSelect();
    }

    if (midpointFiredKeyRef.current !== runKey && progress >= 0.66) {
      midpointFiredKeyRef.current = runKey;
      onMidpointRef.current?.(transitionId);
    }
  }, [runKey, transitionId, transition, progress]);

  // Self-driven RAF timeline when externalProgress is omitted
  useEffect(() => {
    if (transition === 'idle' || externalProgress !== undefined) return;

    const durationMs = TRANSITION_DURATIONS_MS[transition];
    const startedAt = performance.now();
    let rafId: number | null = null;
    let cancelled = false;

    setProgressState({ key: runKey, value: 0 });

    const tick = (now: number) => {
      if (cancelled) return;
      const next = clamp01((now - startedAt) / durationMs);
      setProgressState({ key: runKey, value: next });
      onProgressRef.current?.(next, transitionId);

      if (next >= 1) {
        onCompleteRef.current?.(transitionId);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [runKey, transitionId, transition, externalProgress]);

  if (transition === 'idle') {
    return null;
  }

  const destinationMeta = targetStage ? STAGE_META[targetStage] : null;
  const originRouteLabel = fromStage ? ROUTE_LABELS[fromStage] : null;
  const destinationRouteLabel = targetStage ? ROUTE_LABELS[targetStage] : 'NEXT STAGE';

  // --- EGYPTIAN HIACE MICROBUS TRANSITION (ALL STAGE PAIRS) ---
  // Flip direction automatically so microbus ALWAYS faces direction of travel:
  // forward (targetIndex > fromIndex) faces right; backward (targetIndex < fromIndex) flips scaleX(-1).
  const movingLeft =
    Boolean(fromStage && targetStage) &&
    getStageIndex(targetStage!) < getStageIndex(fromStage!);
  const dirSign = movingLeft ? -1 : 1;

  // 0.00-0.32 drive in | 0.32-0.58 door opens & Ahmed boards | 0.58-0.64 door closes | 0.64-1.00 accelerates out
  let busOffsetVw = 0;
  if (progress < 0.32) {
    const t = easeOutCubic(progress / 0.32);
    busOffsetVw = dirSign * (-95 + t * 95);
  } else if (progress < 0.64) {
    busOffsetVw = 0;
  } else {
    const t = easeInCubic((progress - 0.64) / 0.36);
    busOffsetVw = dirSign * (t * 115);
  }

  const isDoorOpen = progress >= 0.32 && progress < 0.58;
  const ahmedWalking = progress >= 0.33 && progress < 0.54;
  const boardT = clamp01((progress - 0.34) / 0.2);
  const ahmedOpacity =
    progress < 0.32
      ? clamp01(progress / 0.14)
      : progress < 0.56
        ? 1 - easeInCubic(clamp01((progress - 0.46) / 0.1))
        : 0;
  const ahmedShiftPx = dirSign * (-96 + easeInOutQuad(boardT) * 92);

  const veilOpacity =
    progress < 0.15
      ? (progress / 0.15) * 0.52
      : progress < 0.64
        ? 0.52
        : progress < 0.84
          ? 0.52 + ((progress - 0.64) / 0.2) * 0.42
          : 0.94 * (1 - (progress - 0.84) / 0.16);

  const isMoving = progress < 0.31 || progress >= 0.64;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Riding Cairo microbus to ${destinationMeta?.label ?? 'next stage'}`}
      className="fixed inset-0 z-50 pointer-events-auto overflow-hidden select-none"
    >
      {/* Atmospheric backdrop veil */}
      <div
        className="absolute inset-0 bg-[#0b0e17]"
        style={{ opacity: clamp01(veilOpacity) }}
      />

      {/* Dynamic route marquee banner */}
      <div
        className="absolute top-16 sm:top-20 left-1/2 pixel-bezel-warm px-4 py-2 flex items-center gap-2.5 whitespace-nowrap"
        style={{
          transform: 'translate3d(-50%, 0, 0)',
          opacity:
            progress < 0.12
              ? progress / 0.12
              : progress > 0.88
                ? (1 - progress) / 0.12
                : 1,
        }}
      >
        <BusIcon size={16} className="text-[#F6C453]" />
        <span className="font-pixel text-[10px] text-[#F6C453] tracking-wider">
          {originRouteLabel ? `${originRouteLabel} -> ` : ''}
          {destinationRouteLabel}
        </span>
      </div>

      {/* Asphalt street band along bottom */}
      <div
        className="absolute inset-x-0 bottom-0 h-[132px] sm:h-[152px] border-t-4 border-[#d9a76a] bg-[#1b202e]"
        style={{
          transform: `translate3d(0, ${
            progress > 0.88 ? ((progress - 0.88) / 0.12) * 100 : 0
          }%, 0)`,
        }}
      >
        <div
          className="absolute inset-x-0 top-1/2 h-[4px] -translate-y-1/2 opacity-70"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #F6C453 0px, #F6C453 38px, transparent 38px, transparent 78px)',
          }}
        />
      </div>

      {/* Microbus + Headlight Glow + Speed Streaks (flips scaleX(-1) when moving left) */}
      <div
        className="absolute bottom-[46px] sm:bottom-[58px] left-1/2 flex items-end justify-center will-change-transform"
        style={{
          transform: `translate3d(calc(-50% + ${busOffsetVw}vw), 0, 0)`,
        }}
      >
        <div
          className="relative w-[min(430px,84vw)]"
          style={{
            transform: movingLeft ? 'scaleX(-1)' : 'scaleX(1)',
          }}
        >
          {/* Blinking headlight cone beam */}
          <div
            aria-hidden="true"
            className="absolute right-[-118px] bottom-[28%] w-[132px] h-[54px] pointer-events-none pixel-headlight-blink"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,232,140,0.88) 0%, rgba(255,216,107,0.34) 55%, rgba(255,216,107,0) 100%)',
              clipPath: 'polygon(0% 34%, 100% 0%, 100% 100%, 0% 66%)',
            }}
          />
          <span
            aria-hidden="true"
            className="absolute right-[2px] bottom-[38%] w-3 h-3 bg-[#fff6c2] shadow-[0_0_16px_6px_rgba(255,224,116,0.95)] pixel-headlight-blink"
          />

          {/* Speed streaks behind rear bumper when driving */}
          {isMoving ? (
            <div
              aria-hidden="true"
              className="absolute -left-24 bottom-[32%] flex flex-col gap-2 opacity-75"
            >
              <span className="block w-20 h-[3px] bg-[#F6C453]/80" />
              <span className="block w-14 h-[3px] ml-4 bg-[#fff8dc]/70" />
              <span className="block w-16 h-[3px] bg-[#70B5FF]/70" />
            </div>
          ) : null}

          <img
            src={isDoorOpen ? MICROBUS_OPEN_SRC : MICROBUS_CLOSED_SRC}
            alt="Cairo microbus"
            draggable={false}
            className="w-full h-auto pixelated drop-shadow-[0_6px_0_rgba(7,9,15,0.75)]"
          />
        </div>
      </div>

      {/* Ahmed boarding into the open sliding door */}
      {ahmedOpacity > 0.01 ? (
        <div
          className="absolute bottom-[40px] sm:bottom-[52px] left-1/2 will-change-transform"
          style={{
            opacity: ahmedOpacity,
            transform: `translate3d(calc(-50% + ${ahmedShiftPx}px), 0, 0) scale(${
              1 - boardT * 0.14
            })`,
          }}
        >
          <PixelCharacter
            isWalking={ahmedWalking}
            flipX={movingLeft}
            height="clamp(86px, 16dvh, 134px)"
          />
        </div>
      ) : null}
    </div>
  );
}
