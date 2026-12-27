import { useEffect, useRef, useState } from 'react';
import {
  STAGE_META,
  type EffectiveLighting,
  type StageState,
} from '../engine/stageFsm';
import { TerminalIcon } from './PixelIcons';

export interface DevHudOverlayProps {
  state: StageState;
  lighting: EffectiveLighting;
  audioUnlocked: boolean;
  muted: boolean;
  onToggleWireframes: () => void;
  onClose: () => void;
}

interface FpsMetrics {
  fps: number;
  frameMs: number;
  history: readonly number[];
}

const SAMPLE_WINDOW_MS = 250;
const HISTORY_LEN = 12;

export function DevHudOverlay({
  state,
  lighting,
  audioUnlocked,
  muted,
  onToggleWireframes,
  onClose,
}: DevHudOverlayProps) {
  const [metrics, setMetrics] = useState<FpsMetrics>({
    fps: 60,
    frameMs: 16.7,
    history: [60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60],
  });
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!state.devHudOpen) return;

    let frames = 0;
    let windowStart = performance.now();

    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - windowStart;

      if (elapsed >= SAMPLE_WINDOW_MS) {
        const rawFps = Math.round((frames * 1000) / elapsed);
        const clampedFps = Math.max(0, Math.min(240, rawFps));
        const avgMs = frames > 0 ? elapsed / frames : 0;

        setMetrics((prev) => ({
          fps: clampedFps,
          frameMs: Number(avgMs.toFixed(1)),
          history: [...prev.history.slice(-(HISTORY_LEN - 1)), clampedFps],
        }));

        frames = 0;
        windowStart = now;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [state.devHudOpen]);

  if (!state.devHudOpen) {
    return null;
  }

  const stageMeta = STAGE_META[state.currentStage];
  const fpsTone =
    metrics.fps >= 55
      ? 'text-[#38D399]'
      : metrics.fps >= 30
        ? 'text-[#F6C453]'
        : 'text-[#f87171]';

  const transitionReadout =
    state.transition === 'idle'
      ? 'idle'
      : `${state.transition} -> ${state.targetStage ?? 'none'} (${Math.round(
          state.transitionProgress * 100
        )}%)`;

  const sunRayReadout = lighting.sunRaysEnabled
    ? `ON (${lighting.sunRayAngleDeg}deg @ ${Math.round(
        lighting.sunRayOpacity * 100
      )}%)`
    : 'OFF';

  const audioStatus = !audioUnlocked
    ? muted
      ? 'LOCKED / MUTED'
      : 'LOCKED'
    : muted
      ? 'MUTED'
      : 'ACTIVE';

  return (
    <aside
      aria-label="Developer telemetry overlay"
      className="fixed top-[62px] left-2 lg:top-3 lg:left-3 z-40 w-[min(320px,calc(100vw-1rem))] pixel-bezel font-mono text-[11px] leading-snug text-[#d6deee]"
    >
      {/* Header bar */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b-2 border-[#2a3349] bg-[#0e121d]">
        <div className="flex items-center gap-2">
          <TerminalIcon size={14} className="text-[#38D399]" />
          <span className="font-pixel text-[9px] text-[#38D399] tracking-wider">
            DEV TELEMETRY
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close developer telemetry overlay"
          className="pixel-btn min-h-[44px] min-w-[44px] lg:min-h-[28px] lg:min-w-[28px] px-2 flex items-center justify-center font-mono text-[11px] font-bold text-[#9aa6c1] hover:text-[#fff8e7]"
        >
          [X]
        </button>
      </div>

      {/* Telemetry rows */}
      <div className="p-2.5 space-y-2.5">
        {/* FSM Block */}
        <section className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-[#7f8ba8] uppercase tracking-wider">
            <span>FSM STATE</span>
            <span>{stageMeta.worldCode}</span>
          </div>
          <div className="bg-[#0c101a] border-2 border-[#252d42] px-2 py-1.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8a96b3]">stage</span>
              <span className="text-[#F6C453] font-semibold">
                {state.currentStage}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8a96b3]">transition</span>
              <span
                className={
                  state.transition === 'idle'
                    ? 'text-[#38D399]'
                    : 'text-[#fb923c] font-semibold'
                }
              >
                {transitionReadout}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8a96b3]">scrollLock</span>
              <span className="text-[#cbd5e8]">
                {state.scrollLocked ? 'LOCKED' : 'OPEN'}
              </span>
            </div>
          </div>
        </section>

        {/* Live RAF FPS Block */}
        <section className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-[#7f8ba8] uppercase tracking-wider">
            <span>RAF FRAME PACING</span>
            <span className={fpsTone}>
              {metrics.fps} FPS ({metrics.frameMs.toFixed(1)}ms)
            </span>
          </div>
          <div
            aria-hidden="true"
            className="bg-[#0c101a] border-2 border-[#252d42] px-2 py-1.5 flex items-end gap-1 h-9"
          >
            {metrics.history.map((sample, idx) => {
              const pct = Math.max(12, Math.min(100, Math.round((sample / 60) * 100)));
              const barColor =
                sample >= 55
                  ? 'bg-[#38D399]'
                  : sample >= 30
                    ? 'bg-[#F6C453]'
                    : 'bg-[#f87171]';
              return (
                <div
                  key={idx}
                  className={`flex-1 ${barColor}`}
                  style={{ height: `${pct}%` }}
                />
              );
            })}
          </div>
        </section>

        {/* Lighting Block */}
        <section className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-[#7f8ba8] uppercase tracking-wider">
            <span>LIGHTING ENGINE</span>
            <span className="text-[#cbd5e8]">{lighting.skyVariant}</span>
          </div>
          <div className="bg-[#0c101a] border-2 border-[#252d42] px-2 py-1.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8a96b3]">cufeSky / worldTime</span>
              <span className="text-[#e8e1d1]">
                {state.cufeSky} / {state.worldTime}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8a96b3]">sunRays</span>
              <span
                className={
                  lighting.sunRaysEnabled ? 'text-[#F6C453]' : 'text-[#8a96b3]'
                }
              >
                {sunRayReadout}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8a96b3]">stars / nightGlow</span>
              <span className="text-[#9ec5ff]">
                {lighting.starsEnabled ? 'ON' : 'OFF'} /{' '}
                {lighting.nightGlowEnabled ? 'ON' : 'OFF'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8a96b3]">audio</span>
              <span className="text-[#cbd5e8]">{audioStatus}</span>
            </div>
          </div>
        </section>

        {/* Wireframe Layer Bounds Toggle */}
        <button
          type="button"
          onClick={onToggleWireframes}
          aria-pressed={state.showWireframes}
          className={`w-full min-h-[44px] px-3 flex items-center justify-between font-mono text-xs font-semibold ${
            state.showWireframes ? 'pixel-btn-active' : 'pixel-btn'
          }`}
        >
          <span>WIREFRAME LAYER BOUNDS</span>
          <span>{state.showWireframes ? '[ON]' : '[OFF]'}</span>
        </button>
      </div>
    </aside>
  );
}
