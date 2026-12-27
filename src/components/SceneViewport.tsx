import type { ReactNode } from 'react';

export interface CameraTransform {
  scale?: number;
  xPercent?: number;
  yPercent?: number;
  originX?: string;
  originY?: string;
}

export interface SceneViewportProps {
  /** Base plate (sunset or night plate path, e.g. '/assets/cufe-sunset.webp') */
  darkPlateSrc: string;
  /** Alternate plate (day or sky-blue plate path, e.g. '/assets/cufe-sky.webp') */
  lightPlateSrc: string;
  /** Crossfades smoothly (650ms) between darkPlateSrc (false) and lightPlateSrc (true) */
  isLightMode: boolean;
  /** Visual atmosphere mode controlling dust mote tint */
  atmosphere?: 'sunset' | 'day' | 'night';
  /** Enables floating pixel dust motes */
  dustMotesEnabled?: boolean;
  /** Renders wireframe bounds and depth labels across 2.5D layers */
  showWireframes?: boolean;
  /** Optional scene code shown in wireframe overlay */
  sceneLabel?: string;
  /** Optional smooth camera zoom/pan transform applied to the 16:9 stage plane */
  camera?: CameraTransform;
  /** Elements aligned to the 16:9 artwork space (hotspots, polygons, grounded sprites) */
  stageOverlay?: ReactNode;
  /** Screen-space UI anchored to the viewport (detail panels, edge cues) */
  children?: ReactNode;
  className?: string;
}

interface DustMoteSpec {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly durationSec: number;
  readonly delaySec: number;
}

const PIXEL_DUST_MOTES: readonly DustMoteSpec[] = [
  { x: 7, y: 24, size: 3, durationSec: 8.4, delaySec: -1.2 },
  { x: 14, y: 66, size: 2, durationSec: 10.2, delaySec: -4.1 },
  { x: 21, y: 42, size: 3, durationSec: 7.8, delaySec: -2.6 },
  { x: 29, y: 78, size: 2, durationSec: 9.6, delaySec: -6.3 },
  { x: 36, y: 31, size: 2, durationSec: 11.4, delaySec: -0.9 },
  { x: 43, y: 58, size: 3, durationSec: 8.9, delaySec: -5.4 },
  { x: 51, y: 22, size: 2, durationSec: 10.8, delaySec: -3.2 },
  { x: 57, y: 74, size: 3, durationSec: 7.6, delaySec: -1.9 },
  { x: 64, y: 47, size: 2, durationSec: 9.2, delaySec: -7.1 },
  { x: 71, y: 29, size: 3, durationSec: 8.1, delaySec: -4.8 },
  { x: 77, y: 63, size: 2, durationSec: 11.0, delaySec: -2.1 },
  { x: 83, y: 36, size: 3, durationSec: 8.5, delaySec: -5.9 },
  { x: 89, y: 71, size: 2, durationSec: 9.8, delaySec: -3.7 },
  { x: 94, y: 45, size: 3, durationSec: 7.9, delaySec: -0.5 },
  { x: 18, y: 86, size: 2, durationSec: 10.5, delaySec: -6.8 },
  { x: 68, y: 84, size: 2, durationSec: 9.4, delaySec: -2.8 },
];

export function SceneViewport({
  darkPlateSrc,
  lightPlateSrc,
  isLightMode,
  atmosphere,
  dustMotesEnabled = true,
  showWireframes = false,
  sceneLabel = 'STAGE',
  camera,
  stageOverlay,
  children,
  className = '',
}: SceneViewportProps) {
  const resolvedAtmosphere: 'sunset' | 'day' | 'night' =
    atmosphere ?? (isLightMode ? 'day' : 'night');

  const camScale = camera?.scale ?? 1;
  const camX = camera?.xPercent ?? 0;
  const camY = camera?.yPercent ?? 0;
  const camOrigin = `${camera?.originX ?? '50%'} ${camera?.originY ?? '50%'}`;

  const dustColor =
    resolvedAtmosphere === 'sunset'
      ? '#FFE299'
      : resolvedAtmosphere === 'day'
        ? '#FFF7DC'
        : '#9EC5FF';

  return (
    <div
      className={`relative w-full h-[100dvh] overflow-hidden bg-[#0b0e17] select-none ${className}`.trim()}
    >
      {/* Rock-Steady 16:9 Stage Plane (hotspots & sprites stay pixel-locked without pointer jitter) */}
      <div className="absolute inset-0">
        <div
          className="absolute left-1/2 top-1/2"
          style={{
            width: 'max(100%, calc(100dvh * 16 / 9))',
            height: 'max(100%, calc(100vw * 9 / 16))',
            transform: 'translate3d(-50%, -50%, 0)',
          }}
        >
          <div
            className="relative w-full h-full will-change-transform"
            style={{
              transform: `translate3d(${camX}%, ${camY}%, 0) scale(${camScale})`,
              transformOrigin: camOrigin,
              transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* L0: Crossfading 2.5D Scene Plates (650ms smooth opacity transition) */}
            <div
              className={`absolute inset-0 ${
                showWireframes
                  ? 'outline outline-2 outline-dashed outline-[#38D399]'
                  : ''
              }`}
            >
              <img
                src={darkPlateSrc}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover pixelated"
              />
              <img
                src={lightPlateSrc}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover pixelated transition-opacity duration-[650ms] ease-in-out"
                style={{ opacity: isLightMode ? 1 : 0 }}
              />
            </div>

            {/* L1: Artwork-Aligned Stage Overlay (Hotspots, Polygons, Props, Sprites) */}
            <div
              className={`absolute inset-0 z-10 ${
                showWireframes
                  ? 'outline outline-2 outline-dashed outline-[#70B5FF]/90'
                  : ''
              }`}
            >
              {stageOverlay}
            </div>
          </div>
        </div>
      </div>

      {/* L2: Screen-Space Subtle Floating Pixel Dust Motes */}
      {dustMotesEnabled ? (
        <div
          aria-hidden="true"
          className={`absolute inset-0 z-20 pointer-events-none overflow-hidden ${
            showWireframes
              ? 'outline outline-2 outline-dashed outline-[#F6C453]/80'
              : ''
          }`}
        >
          {PIXEL_DUST_MOTES.map((mote, index) => (
            <span
              key={index}
              className="absolute pixel-dust-mote"
              style={{
                left: `${mote.x}%`,
                top: `${mote.y}%`,
                width: `${mote.size}px`,
                height: `${mote.size}px`,
                backgroundColor: dustColor,
                boxShadow:
                  resolvedAtmosphere === 'night'
                    ? '0 0 6px rgba(158, 197, 255, 0.65)'
                    : '0 0 5px rgba(246, 196, 83, 0.45)',
                animationDuration: `${mote.durationSec}s`,
                animationDelay: `${mote.delaySec}s`,
              }}
            />
          ))}
        </div>
      ) : null}

      {/* Subtle Bottom Edge Vignette for UI Legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-28 z-20 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(7,9,15,0) 0%, rgba(7,9,15,0.48) 100%)',
        }}
      />

      {/* Wireframe Layer Bounds Debug Overlay */}
      {showWireframes ? (
        <div
          aria-hidden="true"
          className="absolute inset-3 z-30 pointer-events-none border-2 border-dashed border-[#fb923c]/85"
        >
          <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1.5 font-mono text-[10px]">
            <span className="px-1.5 py-0.5 bg-[#0b0e17]/90 text-[#38D399] border border-[#38D399]">
              L0: PLATES [650ms] :: {isLightMode ? 'LIGHT' : 'DARK'}
            </span>
            <span className="px-1.5 py-0.5 bg-[#0b0e17]/90 text-[#F6C453] border border-[#F6C453]">
              L1: DUST={dustMotesEnabled ? 'ON' : 'OFF'}
            </span>
            <span className="px-1.5 py-0.5 bg-[#0b0e17]/90 text-[#70B5FF] border border-[#70B5FF]">
              L2: 16:9 STAGE :: {sceneLabel} [cam={camScale.toFixed(2)}x]
            </span>
            <span className="px-1.5 py-0.5 bg-[#0b0e17]/90 text-[#fb923c] border border-[#fb923c]">
              L3: VIEWPORT UI [CAM=LOCKED]
            </span>
          </div>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5">
            <span className="absolute left-1/2 top-0 -translate-x-1/2 w-[1px] h-full bg-[#38D399]/70" />
            <span className="absolute top-1/2 left-0 -translate-y-1/2 h-[1px] w-full bg-[#38D399]/70" />
          </div>
        </div>
      ) : null}

      {/* Screen-Space UI Slot (Panels, Edge Cues, Scene Controls) */}
      <div className="relative z-30 w-full h-full pointer-events-none">
        {children}
      </div>
    </div>
  );
}
