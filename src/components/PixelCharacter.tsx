import { useEffect, useState, type CSSProperties } from 'react';

export type CharacterPose = 'idle' | 'walk' | 'wave';
export type CharacterScalePreset = 'outdoor' | 'arcade' | 'home' | 'indoor';

export interface PixelCharacterProps {
  /** Steps smoothly through Ahmed's walk cycle frames */
  isWalking?: boolean;
  /** Switches sprite to waving pose when not walking */
  isWaving?: boolean;
  /** Explicit pose override when isWalking/isWaving are not set */
  pose?: CharacterPose;
  /** Horizontally flips the sprite */
  flipX?: boolean;
  /** Scene-aware proportion preset (~21dvh outdoors, ~27.5dvh indoors) */
  scalePreset?: CharacterScalePreset;
  /** Explicit CSS height override (number in px or CSS length/clamp string) */
  height?: number | string;
  /** Milliseconds per walk cycle step (default 150ms) */
  walkStepMs?: number;
  /** Renders a crisp stepped ground shadow beneath Ahmed's shoes */
  showShadow?: boolean;
  /** Accessible alt text for the character sprite */
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

const SPRITE_ASSETS = {
  idle: '/assets/ahmed-idle.png',
  walk1: '/assets/ahmed-walk-1.png',
  walk2: '/assets/ahmed-walk-2.png',
  wave: '/assets/ahmed-wave.png',
} as const;

const SCALE_PRESET_HEIGHTS: Readonly<Record<CharacterScalePreset, string>> = {
  outdoor: 'clamp(145px, 22vh, 215px)',
  arcade: 'clamp(185px, 29vh, 285px)',
  home: 'clamp(195px, 31vh, 300px)',
  indoor: 'clamp(185px, 29vh, 285px)',
};

const WALK_SEQUENCE: readonly (keyof typeof SPRITE_ASSETS)[] = [
  'walk1',
  'idle',
  'walk2',
  'idle',
];

// Persistent image cache so preloaded frames stay decoded across animations
const preloadedImages: HTMLImageElement[] = [];
let spritesPreloaded = false;

export function preloadCharacterSprites(): void {
  if (spritesPreloaded || typeof window === 'undefined') return;
  spritesPreloaded = true;
  for (const src of Object.values(SPRITE_ASSETS)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    if (typeof img.decode === 'function') {
      void img.decode().catch(() => {});
    }
    preloadedImages.push(img);
  }
}

export function PixelCharacter({
  isWalking = false,
  isWaving = false,
  pose,
  flipX = false,
  scalePreset = 'outdoor',
  height,
  walkStepMs = 150,
  showShadow = true,
  alt = 'Ahmed Elnaggar pixel character',
  className = '',
  style,
}: PixelCharacterProps) {
  const [walkFrame, setWalkFrame] = useState(0);

  const effectivePose: CharacterPose = isWalking
    ? 'walk'
    : isWaving
      ? 'wave'
      : (pose ?? 'idle');

  useEffect(() => {
    preloadCharacterSprites();
  }, []);

  useEffect(() => {
    if (effectivePose !== 'walk') {
      setWalkFrame(0);
      return;
    }

    const id = window.setInterval(() => {
      setWalkFrame((prev) => (prev + 1) % WALK_SEQUENCE.length);
    }, Math.max(70, walkStepMs));

    return () => {
      window.clearInterval(id);
    };
  }, [effectivePose, walkStepMs]);

  const activeKey: keyof typeof SPRITE_ASSETS =
    effectivePose === 'walk'
      ? WALK_SEQUENCE[walkFrame]
      : effectivePose === 'wave'
        ? 'wave'
        : 'idle';

  const isStrideLift =
    effectivePose === 'walk' && (activeKey === 'walk1' || activeKey === 'walk2');

  const resolvedHeight =
    height !== undefined
      ? typeof height === 'number'
        ? `${height}px`
        : height
      : SCALE_PRESET_HEIGHTS[scalePreset];

  return (
    <div
      className={`relative inline-flex flex-col items-center select-none pointer-events-none ${className}`.trim()}
      style={{
        height: resolvedHeight,
        maxHeight: '78dvh',
        ...style,
      }}
    >
      {/* Crisp stepped pixel ground shadow */}
      {showShadow ? (
        <div
          aria-hidden="true"
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex flex-col items-center"
          style={{
            width: '74%',
            transform: `translate3d(-50%, 0, 0) scaleX(${isStrideLift ? 0.88 : 1})`,
            transition: 'transform 90ms steps(2)',
          }}
        >
          <span className="block w-full h-[5px] bg-[#07090f]/45" />
          <span className="block w-[76%] h-[3px] -mt-[1px] bg-[#07090f]/30" />
        </div>
      ) : null}

      {/* GPU-composited flip + stride/breathing container */}
      <div
        className="relative h-full w-auto"
        style={{
          transform: `translate3d(0, ${isStrideLift ? -3 : 0}px, 0) scaleX(${
            flipX ? -1 : 1
          })`,
          transition: 'transform 85ms steps(2)',
          willChange: 'transform',
        }}
      >
        <img
          src={SPRITE_ASSETS[activeKey]}
          alt={alt}
          draggable={false}
          decoding="async"
          className={`h-full w-auto object-contain pixelated drop-shadow-[0_3px_0_rgba(7,9,15,0.65)] ${
            effectivePose === 'walk' ? '' : 'pixel-breathe'
          }`.trim()}
        />
      </div>
    </div>
  );
}
