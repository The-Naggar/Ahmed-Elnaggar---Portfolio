import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { InteractPrompt } from '../components/InteractPrompt';
import { PixelCharacter } from '../components/PixelCharacter';
import {
  SceneViewport,
  type CameraTransform,
} from '../components/SceneViewport';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import { audioEngine } from '../engine/audioEngine';
import type { WorldTime } from '../engine/stageFsm';
import {
  useStageWalkController,
  type WalkHotspot,
} from '../hooks/useStageWalkController';
import { ArcadeIcon, DownloadIcon, HomeIcon } from '../ui/PixelIcons';

export interface HomeSceneProps {
  /** Active world lighting ('night' default or 'day') */
  worldTime: WorldTime;
  /** Enables wireframe debug overlay */
  showWireframes?: boolean;
  /** Disables interaction while a stage transition is running */
  isTransitioning?: boolean;
  /** Triggers microbus transition back to Stage 3 (Arcade Lab) */
  onRetreatToArcadeLab: () => void;
  /** Notified when the Al-Naggar Daily broadsheet POV opens or closes */
  onPanelOpenChange?: (open: boolean) => void;
}

type BroadsheetPage = 1 | 2;
type CopyTarget = 'email' | 'phone';
type HandCycleActor = 'none' | 'shai' | 'cigarette';
type HandCyclePhase =
  | 'idle'
  | 'release'
  | 'raise'
  | 'action'
  | 'exhale'
  | 'lower'
  | 'return';

// Hotspot polygons in 16:9 artwork coordinates (viewBox 0 0 1000 562.5)
const CRT_HOTSPOT_POLYGON = '54,280 144,280 144,358 54,358';
const TABLE_HOTSPOT_POLYGON = '384,394 574,394 574,474 384,474';

const POV_PLATES = {
  night: '/assets/home-pov-night.webp',
  day: '/assets/home-pov-day.webp',
} as const;

interface SteamWispSpec {
  readonly offsetX: number;
  readonly width: number;
  readonly height: number;
  readonly durationSec: number;
  readonly delaySec: number;
}

const TEA_STEAM_WISPS: readonly SteamWispSpec[] = [
  { offsetX: -7, width: 4, height: 10, durationSec: 2.9, delaySec: -0.3 },
  { offsetX: 0, width: 5, height: 12, durationSec: 3.4, delaySec: -1.4 },
  { offsetX: 7, width: 4, height: 9, durationSec: 3.1, delaySec: -2.2 },
  { offsetX: -2, width: 3, height: 8, durationSec: 2.6, delaySec: -0.9 },
];

const SMOKE_WISPS: readonly SteamWispSpec[] = [
  { offsetX: -2, width: 4, height: 10, durationSec: 4.1, delaySec: -0.4 },
  { offsetX: 3, width: 5, height: 13, durationSec: 4.8, delaySec: -1.8 },
  { offsetX: -5, width: 4, height: 11, durationSec: 4.4, delaySec: -3.0 },
  { offsetX: 1, width: 6, height: 14, durationSec: 5.2, delaySec: -2.4 },
];

const PAGE_TURN_VARIANTS = {
  enter: (direction: number) => ({
    rotateY: direction > 0 ? 74 : -74,
    x: direction > 0 ? 28 : -28,
    opacity: 0.15,
    scale: 0.96,
  }),
  center: {
    rotateY: 0,
    x: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (direction: number) => ({
    rotateY: direction > 0 ? -74 : 74,
    x: direction > 0 ? -28 : 28,
    opacity: 0.15,
    scale: 0.96,
  }),
};

const NEWSPRINT_SHEET_STYLE = {
  backgroundColor: '#f2e8cf',
  backgroundImage:
    'repeating-linear-gradient(to bottom, transparent 0px, transparent 23px, rgba(26, 22, 18, 0.055) 23px, rgba(26, 22, 18, 0.055) 24px)',
} as const;

function PixelNewspaperIcon() {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0 pixelated"
    >
      <rect x="2" y="2" width="12" height="2" />
      <rect x="2" y="4" width="2" height="10" />
      <rect x="12" y="4" width="2" height="10" />
      <rect x="2" y="13" width="12" height="2" />
      <rect x="5" y="5" width="6" height="2" />
      <rect x="5" y="8" width="3" height="3" />
      <rect x="9" y="8" width="2" height="1" />
      <rect x="9" y="10" width="2" height="1" />
    </svg>
  );
}

function PixelTerminalIcon() {
  return (
    <svg
      width={15}
      height={15}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0 pixelated"
    >
      <rect x="1" y="2" width="14" height="2" />
      <rect x="1" y="4" width="2" height="8" />
      <rect x="13" y="4" width="2" height="8" />
      <rect x="1" y="12" width="14" height="2" />
      <rect x="4" y="6" width="2" height="1" />
      <rect x="5" y="7" width="2" height="1" />
      <rect x="4" y="8" width="2" height="1" />
      <rect x="8" y="9" width="4" height="1" />
    </svg>
  );
}

interface ExhalePuffSpec {
  readonly id: number;
  readonly startX: number;
  readonly driftX: number;
  readonly riseY: number;
  readonly width: number;
  readonly height: number;
  readonly delaySec: number;
  readonly durationSec: number;
}

const POV_EXHALE_PUFFS: readonly ExhalePuffSpec[] = [
  { id: 0, startX: -12, driftX: -48, riseY: -250, width: 30, height: 22, delaySec: 0.0, durationSec: 1.05 },
  { id: 1, startX: 8, driftX: 44, riseY: -285, width: 34, height: 24, delaySec: 0.08, durationSec: 1.15 },
  { id: 2, startX: -4, driftX: -18, riseY: -320, width: 42, height: 28, delaySec: 0.14, durationSec: 1.25 },
  { id: 3, startX: 18, driftX: 72, riseY: -265, width: 28, height: 20, delaySec: 0.2, durationSec: 1.1 },
  { id: 4, startX: -20, driftX: -76, riseY: -290, width: 32, height: 22, delaySec: 0.24, durationSec: 1.18 },
  { id: 5, startX: 2, driftX: 16, riseY: -355, width: 48, height: 30, delaySec: 0.3, durationSec: 1.28 },
  { id: 6, startX: -8, driftX: -36, riseY: -335, width: 38, height: 24, delaySec: 0.38, durationSec: 1.18 },
];

function PixelLeftPovHandSvg({
  mode,
  isSipping,
}: {
  mode: 'grip' | 'shai';
  isSipping: boolean;
}) {
  if (mode === 'grip') {
    return (
      <svg
        viewBox="0 0 72 84"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className="w-full h-auto pixelated overflow-visible drop-shadow-[4px_5px_0_rgba(7,9,15,0.68)]"
      >
        {/* Forearm & Ahmed's olive-green overshirt sleeve entering from bottom-left */}
        <rect x="0" y="54" width="26" height="30" fill="#151218" />
        <rect x="0" y="56" width="24" height="28" fill="#4f5f3d" />
        <rect x="0" y="56" width="22" height="4" fill="#6c7f54" />
        <rect x="19" y="56" width="5" height="28" fill="#354229" />
        <rect x="24" y="54" width="3" height="30" fill="#151218" />

        {/* Wrist & outer hand cradling left edge of Al-Naggar Daily */}
        <rect x="15" y="34" width="22" height="26" fill="#151218" />
        <rect x="17" y="36" width="18" height="22" fill="#d4956a" />
        <rect x="17" y="36" width="8" height="20" fill="#e8b388" />
        <rect x="29" y="40" width="6" height="18" fill="#b3734a" />

        {/* Curled knuckles gripping behind left edge */}
        <rect x="22" y="21" width="16" height="15" fill="#151218" />
        <rect x="24" y="23" width="12" height="12" fill="#c6865c" />
        <rect x="24" y="23" width="6" height="10" fill="#d4956a" />
        <rect x="24" y="28" width="12" height="2" fill="#151218" />

        {/* Subtle drop shadow cast by thumb onto left newsprint margin */}
        <rect x="36" y="40" width="24" height="11" fill="#151218" opacity="0.22" />

        {/* Prominent 1st-person left thumb gripping over front left margin of newspaper */}
        <rect x="28" y="34" width="32" height="14" fill="#151218" />
        <rect x="30" y="36" width="28" height="10" fill="#e8b388" />
        <rect x="30" y="36" width="24" height="3" fill="#f5cba7" />
        <rect x="30" y="44" width="26" height="2" fill="#c6865c" />
        {/* Crisp pixel thumbnail */}
        <rect x="50" y="37" width="8" height="7" fill="#d9b29a" />
        <rect x="51" y="38" width="6" height="5" fill="#f7e2d4" />
        <rect x="52" y="38" width="4" height="2" fill="#fff4eb" />

        {/* Lower knuckle edge stabilizing bottom-left margin */}
        <rect x="28" y="48" width="18" height="10" fill="#151218" />
        <rect x="30" y="50" width="14" height="6" fill="#d4956a" />
        <rect x="30" y="50" width="10" height="2" fill="#e8b388" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 72 84"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="w-full h-auto pixelated overflow-visible drop-shadow-[5px_7px_0_rgba(7,9,15,0.72)]"
    >
      {/* Rising pixel steam above the ribbed Egyptian istikan shai glass */}
      <g opacity={isSipping ? 1 : 0.8}>
        <rect x="29" y="2" width="3" height="7" fill="#fffaf0" className="pixel-steam-wisp" />
        <rect x="37" y="0" width="3" height="8" fill="#f7eed8" className="pixel-steam-wisp" style={{ animationDelay: '-1.0s' }} />
        <rect x="45" y="3" width="3" height="6" fill="#fffaf0" className="pixel-steam-wisp" style={{ animationDelay: '-1.9s' }} />
        {isSipping ? (
          <>
            <rect x="32" y="6" width="4" height="6" fill="#fffdf7" className="pixel-steam-wisp" style={{ animationDuration: '1.8s' }} />
            <rect x="41" y="4" width="4" height="7" fill="#fef3c7" className="pixel-steam-wisp" style={{ animationDuration: '2.1s', animationDelay: '-0.5s' }} />
            <rect x="25" y="5" width="3" height="6" fill="#fffaf0" className="pixel-steam-wisp" style={{ animationDuration: '1.9s', animationDelay: '-1.2s' }} />
          </>
        ) : null}
      </g>

      {/* Glass outer outline (classic ribbed Egyptian istikan) */}
      <rect x="25" y="15" width="28" height="2" fill="#151218" />
      <rect x="24" y="17" width="2" height="36" fill="#151218" />
      <rect x="52" y="17" width="2" height="36" fill="#151218" />
      <rect x="26" y="53" width="26" height="2" fill="#151218" />
      <rect x="27" y="55" width="24" height="2" fill="#151218" />

      {/* Clear glass upper rim & air gap */}
      <rect x="26" y="17" width="26" height="7" fill="#d9e7ee" />
      <rect x="27" y="17" width="24" height="2" fill="#f4fafc" />
      <rect x="28" y="19" width="3" height="5" fill="#ffffff" />
      <rect x="47" y="19" width="2" height="5" fill="#9fb9c7" />

      {/* Rich Egyptian Shai liquid (amber-crimson bands) */}
      <rect x="26" y="24" width="26" height="3" fill="#d96b1f" />
      <rect x="28" y="24" width="20" height="2" fill="#f59e0b" />
      <rect x="26" y="27" width="26" height="10" fill="#9e2a14" />
      <rect x="26" y="37" width="26" height="11" fill="#741a0c" />
      <rect x="26" y="48" width="26" height="5" fill="#521008" />

      {/* Vertical Egyptian istikan glass ribs & specular highlights */}
      <rect x="28" y="24" width="2" height="27" fill="#fef3c7" opacity="0.56" />
      <rect x="34" y="25" width="1" height="26" fill="#f59e0b" opacity="0.32" />
      <rect x="42" y="25" width="1" height="26" fill="#f59e0b" opacity="0.26" />
      <rect x="49" y="24" width="2" height="27" fill="#e2eef4" opacity="0.38" />

      {/* Thick clear glass base */}
      <rect x="27" y="53" width="24" height="2" fill="#b7ccd8" />

      {/* Forearm & same olive-green overshirt sleeve entering from bottom-left */}
      <rect x="0" y="60" width="26" height="24" fill="#151218" />
      <rect x="0" y="62" width="24" height="22" fill="#4f5f3d" />
      <rect x="0" y="62" width="21" height="4" fill="#6c7f54" />
      <rect x="19" y="61" width="5" height="23" fill="#354229" />

      {/* Wrist & palm wrapping left side of glass */}
      <rect x="12" y="47" width="15" height="17" fill="#151218" />
      <rect x="14" y="49" width="13" height="14" fill="#d4956a" />
      <rect x="14" y="49" width="5" height="13" fill="#e8b388" />
      <rect x="22" y="52" width="5" height="11" fill="#b3734a" />

      {/* Thumb gripping upper-left glass rim */}
      <rect x="15" y="29" width="16" height="8" fill="#151218" />
      <rect x="17" y="31" width="13" height="5" fill="#e8b388" />
      <rect x="17" y="31" width="9" height="2" fill="#f5cba7" />
      <rect x="27" y="32" width="3" height="3" fill="#f7e2d4" />

      {/* Three pixel fingers wrapping across front of glass */}
      <rect x="18" y="38" width="20" height="6" fill="#151218" />
      <rect x="20" y="39" width="17" height="4" fill="#e8b388" />
      <rect x="20" y="39" width="13" height="1" fill="#f5cba7" />
      <rect x="34" y="40" width="3" height="2" fill="#f7e2d4" />

      <rect x="18" y="44" width="21" height="6" fill="#151218" />
      <rect x="20" y="45" width="18" height="4" fill="#d4956a" />
      <rect x="20" y="45" width="13" height="1" fill="#e8b388" />
      <rect x="35" y="46" width="3" height="2" fill="#eccab1" />

      <rect x="19" y="50" width="18" height="6" fill="#151218" />
      <rect x="21" y="51" width="15" height="4" fill="#c6865c" />
      <rect x="21" y="51" width="10" height="1" fill="#d4956a" />
      <rect x="33" y="52" width="3" height="2" fill="#e0bca2" />
    </svg>
  );
}

function PixelRightPovHandSvg({
  mode,
  isPuffing,
}: {
  mode: 'grip' | 'cigarette';
  isPuffing: boolean;
}) {
  if (mode === 'grip') {
    return (
      <svg
        viewBox="0 0 72 84"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className="w-full h-auto pixelated overflow-visible drop-shadow-[-4px_5px_0_rgba(7,9,15,0.68)]"
      >
        {/* Forearm & Ahmed's olive-green overshirt sleeve entering from bottom-right */}
        <rect x="46" y="54" width="26" height="30" fill="#151218" />
        <rect x="48" y="56" width="24" height="28" fill="#4f5f3d" />
        <rect x="50" y="56" width="22" height="4" fill="#6c7f54" />
        <rect x="48" y="56" width="5" height="28" fill="#354229" />
        <rect x="45" y="54" width="3" height="30" fill="#151218" />

        {/* Wrist & outer hand cradling right edge of Al-Naggar Daily */}
        <rect x="35" y="34" width="22" height="26" fill="#151218" />
        <rect x="37" y="36" width="18" height="22" fill="#d4956a" />
        <rect x="47" y="36" width="8" height="20" fill="#e8b388" />
        <rect x="37" y="40" width="6" height="18" fill="#b3734a" />

        {/* Curled knuckles gripping behind right edge */}
        <rect x="34" y="21" width="16" height="15" fill="#151218" />
        <rect x="36" y="23" width="12" height="12" fill="#c6865c" />
        <rect x="42" y="23" width="6" height="10" fill="#d4956a" />
        <rect x="36" y="28" width="12" height="2" fill="#151218" />

        {/* Subtle drop shadow cast by thumb onto right newsprint margin */}
        <rect x="12" y="40" width="24" height="11" fill="#151218" opacity="0.22" />

        {/* Prominent 1st-person right thumb gripping over front right margin of newspaper */}
        <rect x="12" y="34" width="32" height="14" fill="#151218" />
        <rect x="14" y="36" width="28" height="10" fill="#e8b388" />
        <rect x="18" y="36" width="24" height="3" fill="#f5cba7" />
        <rect x="16" y="44" width="26" height="2" fill="#c6865c" />
        {/* Crisp pixel thumbnail */}
        <rect x="14" y="37" width="8" height="7" fill="#d9b29a" />
        <rect x="15" y="38" width="6" height="5" fill="#f7e2d4" />
        <rect x="16" y="38" width="4" height="2" fill="#fff4eb" />

        {/* Lower knuckle edge stabilizing bottom-right margin */}
        <rect x="26" y="48" width="18" height="10" fill="#151218" />
        <rect x="28" y="50" width="14" height="6" fill="#d4956a" />
        <rect x="32" y="50" width="10" height="2" fill="#e8b388" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 72 84"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="w-full h-auto pixelated overflow-visible drop-shadow-[-5px_7px_0_rgba(7,9,15,0.72)]"
    >
      {/* Curling pixel smoke plumes drifting upward from the lit cigarette tip */}
      <g opacity={isPuffing ? 1 : 0.72}>
        <rect x="9" y="14" width="3" height="6" fill="#dbe3ee" className="pixel-smoke-plume" />
        <rect x="12" y="8" width="4" height="7" fill="#cbd5e1" className="pixel-smoke-plume" style={{ animationDelay: '-1.2s' }} />
        <rect x="7" y="4" width="4" height="6" fill="#e2e8f0" className="pixel-smoke-plume" style={{ animationDelay: '-2.3s' }} />
        {isPuffing ? (
          <>
            <rect x="6" y="12" width="5" height="6" fill="#f1f5f9" className="pixel-smoke-plume" style={{ animationDuration: '2.2s' }} />
            <rect x="14" y="10" width="5" height="8" fill="#e2e8f0" className="pixel-smoke-plume" style={{ animationDuration: '2.6s', animationDelay: '-0.6s' }} />
            <rect x="3" y="5" width="6" height="7" fill="#cbd5e1" className="pixel-smoke-plume" style={{ animationDuration: '2.8s', animationDelay: '-1.3s' }} />
          </>
        ) : null}
      </g>

      {/* Cigarette angled up-left between index & middle fingers */}
      <rect x="36" y="36" width="9" height="5" fill="#151218" />
      <rect x="29" y="33" width="9" height="5" fill="#151218" />
      <rect x="22" y="30" width="9" height="5" fill="#151218" />
      <rect x="14" y="27" width="10" height="5" fill="#151218" />
      <rect x="8" y="24" width="8" height="5" fill="#151218" />

      {/* Cork filter end held between fingers */}
      <rect x="36" y="37" width="8" height="3" fill="#d49048" />
      <rect x="37" y="39" width="7" height="1" fill="#a86524" />
      <rect x="38" y="37" width="2" height="1" fill="#e7ad67" />

      {/* White cigarette paper rod */}
      <rect x="29" y="34" width="7" height="3" fill="#f5f1e6" />
      <rect x="29" y="36" width="7" height="1" fill="#d4cec0" />
      <rect x="22" y="31" width="7" height="3" fill="#f5f1e6" />
      <rect x="22" y="33" width="7" height="1" fill="#d4cec0" />
      <rect x="15" y="28" width="7" height="3" fill="#f5f1e6" />
      <rect x="15" y="30" width="7" height="1" fill="#c9c2b2" />

      {/* Ash collar */}
      <rect x="12" y="26" width="3" height="3" fill="#6b7280" />
      <rect x="13" y="26" width="2" height="1" fill="#9ca3af" />

      {/* Glowing lit orange ember tip (flares brightly at mouth peak) */}
      {isPuffing ? (
        <>
          <rect x="3" y="19" width="13" height="13" fill="#ff5500" opacity="0.34" />
          <rect x="5" y="21" width="9" height="9" fill="#ff7b00" opacity="0.62" />
          <rect x="7" y="23" width="5" height="5" fill="#ff4500" />
          <rect x="8" y="24" width="4" height="3" fill="#ffe066" />
          <rect x="9" y="25" width="2" height="1" fill="#fffbeb" />
        </>
      ) : (
        <>
          <rect x="8" y="24" width="4" height="4" fill="#ea3c00" />
          <rect x="9" y="25" width="2" height="2" fill="#ff9a2e" />
        </>
      )}

      {/* Forearm & same olive-green overshirt sleeve entering from bottom-right */}
      <rect x="46" y="60" width="26" height="24" fill="#151218" />
      <rect x="48" y="62" width="24" height="22" fill="#4f5f3d" />
      <rect x="51" y="62" width="21" height="4" fill="#6c7f54" />
      <rect x="48" y="61" width="5" height="23" fill="#354229" />

      {/* Right wrist & palm */}
      <rect x="42" y="43" width="18" height="20" fill="#151218" />
      <rect x="44" y="45" width="14" height="17" fill="#d4956a" />
      <rect x="50" y="45" width="8" height="15" fill="#e8b388" />
      <rect x="44" y="49" width="6" height="13" fill="#b3734a" />

      {/* Extended index finger pinching above cigarette */}
      <rect x="33" y="29" width="20" height="7" fill="#151218" />
      <rect x="35" y="31" width="17" height="4" fill="#e8b388" />
      <rect x="37" y="31" width="13" height="1" fill="#f5cba7" />
      <rect x="35" y="32" width="3" height="2" fill="#f7e2d4" />

      {/* Extended middle finger supporting cigarette */}
      <rect x="31" y="38" width="21" height="7" fill="#151218" />
      <rect x="33" y="40" width="18" height="4" fill="#d4956a" />
      <rect x="35" y="40" width="14" height="1" fill="#e8b388" />
      <rect x="33" y="41" width="3" height="2" fill="#eccab1" />

      {/* Curled ring & pinky fingers + tucked thumb */}
      <rect x="37" y="45" width="14" height="6" fill="#151218" />
      <rect x="39" y="46" width="11" height="4" fill="#c6865c" />
      <rect x="39" y="51" width="13" height="6" fill="#151218" />
      <rect x="41" y="52" width="10" height="4" fill="#b3734a" />
    </svg>
  );
}

function PixelExhaleSmokeOverlay({ active }: { active: boolean }) {
  return (
    <AnimatePresence>
      {active ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[60] pointer-events-none overflow-hidden"
        >
          <div className="absolute bottom-[16%] left-1/2 -translate-x-1/2">
            {POV_EXHALE_PUFFS.map((puff) => (
              <motion.div
                key={puff.id}
                initial={{
                  x: puff.startX,
                  y: 26,
                  scale: 0.45,
                  opacity: 0,
                }}
                animate={{
                  x: puff.startX + puff.driftX,
                  y: puff.riseY,
                  scale: [0.45, 1.35, 2.25],
                  opacity: [0, 0.72, 0.46, 0],
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: puff.durationSec,
                  delay: puff.delaySec,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="absolute left-0 top-0"
                style={{ width: puff.width, height: puff.height }}
              >
                <svg
                  viewBox="0 0 16 12"
                  shapeRendering="crispEdges"
                  className="w-full h-full pixelated"
                >
                  <rect x="4" y="1" width="8" height="2" fill="#f1f5f9" opacity="0.65" />
                  <rect x="2" y="3" width="12" height="5" fill="#e2e8f0" opacity="0.72" />
                  <rect x="0" y="5" width="16" height="4" fill="#cbd5e1" opacity="0.58" />
                  <rect x="3" y="9" width="10" height="2" fill="#94a3b8" opacity="0.42" />
                </svg>
              </motion.div>
            ))}
          </div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

function PixelCopyIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0 pixelated"
    >
      <rect x="5" y="2" width="8" height="2" />
      <rect x="5" y="4" width="2" height="2" />
      <rect x="11" y="4" width="2" height="7" />
      <rect x="9" y="9" width="2" height="2" />
      <rect x="3" y="5" width="7" height="2" />
      <rect x="3" y="7" width="2" height="7" />
      <rect x="8" y="7" width="2" height="7" />
      <rect x="3" y="12" width="7" height="2" />
    </svg>
  );
}

function PixelCheckIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0 pixelated"
    >
      <rect x="12" y="3" width="2" height="2" />
      <rect x="10" y="5" width="2" height="2" />
      <rect x="8" y="7" width="2" height="2" />
      <rect x="6" y="9" width="2" height="2" />
      <rect x="4" y="7" width="2" height="2" />
      <rect x="2" y="5" width="2" height="2" />
    </svg>
  );
}

function PixelArrowLeftIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0 pixelated"
    >
      <rect x="5" y="7" width="9" height="2" />
      <rect x="6" y="4" width="2" height="2" />
      <rect x="4" y="6" width="2" height="4" />
      <rect x="6" y="10" width="2" height="2" />
      <rect x="2" y="7" width="2" height="2" />
    </svg>
  );
}

function PixelExternalLinkIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0 pixelated"
    >
      <rect x="8" y="2" width="6" height="2" />
      <rect x="12" y="4" width="2" height="4" />
      <rect x="10" y="4" width="2" height="2" />
      <rect x="8" y="6" width="2" height="2" />
      <rect x="6" y="8" width="2" height="2" />
      <rect x="2" y="4" width="4" height="2" />
      <rect x="2" y="6" width="2" height="8" />
      <rect x="4" y="12" width="8" height="2" />
      <rect x="10" y="10" width="2" height="2" />
    </svg>
  );
}

async function copyTextSafe(value: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

export function HomeScene({
  worldTime,
  showWireframes = false,
  isTransitioning = false,
  onRetreatToArcadeLab,
  onPanelOpenChange,
}: HomeSceneProps) {
  const [paperOpen, setPaperOpen] = useState(false);
  const [paperLowered, setPaperLowered] = useState(false);
  const [page, setPage] = useState<BroadsheetPage>(1);
  const [pageDirection, setPageDirection] = useState<1 | -1>(1);
  const [hotspotHovered, setHotspotHovered] = useState(false);
  const [crtHovered, setCrtHovered] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [ahmedWaving, setAhmedWaving] = useState(false);
  const [copiedField, setCopiedField] = useState<CopyTarget | null>(null);
  const [activeHand, setActiveHand] = useState<HandCycleActor>('none');
  const [handPhase, setHandPhase] = useState<HandCyclePhase>('idle');

  const copyTimerRef = useRef<number | null>(null);
  const waveTimerRef = useRef<number | null>(null);

  const { profile, education, experience, projects } = PORTFOLIO_DATA;
  const isDay = worldTime === 'day';

  // Preload 1st-person POV plates so sitting on the couch swaps instantaneously
  useEffect(() => {
    if (typeof window === 'undefined') return;
    for (const src of Object.values(POV_PLATES)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    }
  }, []);

  useEffect(() => {
    onPanelOpenChange?.(paperOpen);
  }, [paperOpen, onPanelOpenChange]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (waveTimerRef.current !== null) {
        window.clearTimeout(waveTimerRef.current);
      }
    };
  }, []);

  // Autonomous alternating 1st-person unified hands + SFX timer while seated in POV:
  // alternates Shai sip (left hand) and Cigarette puff (right hand) every ~9.5-10.5s
  useEffect(() => {
    if (!paperOpen) {
      setActiveHand('none');
      setHandPhase('idle');
      return;
    }

    const scheduledTimers: number[] = [];
    let nextActor: 'shai' | 'cigarette' = 'shai';
    let cancelled = false;

    const schedule = (fn: () => void, delayMs: number) => {
      const id = window.setTimeout(() => {
        if (!cancelled) fn();
      }, delayMs);
      scheduledTimers.push(id);
    };

    const runCycle = () => {
      const actor = nextActor;
      nextActor = actor === 'shai' ? 'cigarette' : 'shai';

      setActiveHand(actor);
      // 1. Hand releases edge of Al-Naggar Daily (paper tilts slightly toward holding hand)
      setHandPhase('release');

      // 2. Hand brings glass / cigarette up toward center-bottom mouth line
      schedule(() => {
        setHandPhase('raise');
      }, 420);

      // 3. Mouth peak (1.75-1.8x close-up POV) + SFX
      schedule(() => {
        setHandPhase('action');
        if (actor === 'shai') {
          audioEngine.playTeaSip();
        } else {
          audioEngine.playCigarettePuff();
        }
      }, 1260);

      if (actor === 'shai') {
        // 4a. Lower shai glass back down
        schedule(() => {
          setHandPhase('lower');
        }, 2560);

        // 5a. Return left hand to grip left edge of Al-Naggar Daily (paper levels back out)
        schedule(() => {
          setHandPhase('return');
        }, 3380);

        schedule(() => {
          setActiveHand('none');
          setHandPhase('idle');
        }, 3940);
      } else {
        // 4b. Lower cigarette hand slightly right as the exhale whoosh plays and pixel smoke puffs rise across POV
        schedule(() => {
          setHandPhase('exhale');
        }, 1980);

        // 5b. Set cigarette back down
        schedule(() => {
          setHandPhase('lower');
        }, 3220);

        // 6b. Return right hand to grip right edge of Al-Naggar Daily (paper levels back out)
        schedule(() => {
          setHandPhase('return');
        }, 3900);

        schedule(() => {
          setActiveHand('none');
          setHandPhase('idle');
        }, 4460);
      }

      // Schedule next alternating cycle (~9.5s after Shai, ~10.5s after Cigarette)
      const nextIntervalMs = actor === 'shai' ? 9500 : 10500;
      schedule(runCycle, nextIntervalMs);
    };

    // Kick off first autonomous Shai sip shortly after sitting down
    schedule(runCycle, 2200);

    return () => {
      cancelled = true;
      for (const id of scheduledTimers) {
        window.clearTimeout(id);
      }
      setActiveHand('none');
      setHandPhase('idle');
    };
  }, [paperOpen]);

  const handleOpenPaper = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playPageFlip();
    setTerminalOpen(false);
    setPaperLowered(false);
    setPaperOpen(true);
  }, [isTransitioning]);

  const handleClosePaper = useCallback(() => {
    audioEngine.playSelect();
    setPaperLowered(false);
    setPaperOpen(false);
  }, []);

  const handleToggleTerminal = useCallback(() => {
    if (isTransitioning || paperOpen) return;
    audioEngine.playSelect();
    setTerminalOpen((prev) => !prev);
  }, [isTransitioning, paperOpen]);

  const handleSwitchPage = useCallback((nextPage: BroadsheetPage) => {
    setPage((prev) => {
      if (prev === nextPage) return prev;
      setPageDirection(nextPage > prev ? 1 : -1);
      audioEngine.playPageFlip();
      return nextPage;
    });
  }, []);

  const handleCopy = useCallback(async (field: CopyTarget, value: string) => {
    const ok = await copyTextSafe(value);
    if (!ok) return;
    audioEngine.playSelect();
    setCopiedField(field);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedField(null);
    }, 2000);
  }, []);

  const handleWaveAhmed = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playCoin();
    setAhmedWaving(true);
    if (waveTimerRef.current !== null) {
      window.clearTimeout(waveTimerRef.current);
    }
    waveTimerRef.current = window.setTimeout(() => {
      setAhmedWaving(false);
    }, 1200);
  }, [isTransitioning]);

  const hotspots = useMemo<readonly WalkHotspot[]>(
    () => [
      {
        id: 'crt-desk',
        x: 20,
        radius: 12,
        label: terminalOpen ? 'CLOSE CRT TERMINAL' : 'INSPECT CRT PC',
        onInteract: handleToggleTerminal,
      },
      {
        id: 'couch-table',
        x: 48,
        radius: 15,
        label: 'SIT & READ AL-NAGGAR DAILY',
        onInteract: handleOpenPaper,
      },
    ],
    [terminalOpen, handleToggleTerminal, handleOpenPaper]
  );

  const walk = useStageWalkController({
    initialX: 64,
    initialFacingLeft: true,
    minX: 16,
    maxX: 82,
    enabled: !paperOpen && !isTransitioning,
    hotspots,
  });

  // Keyboard handlers for POV broadsheet and CRT terminal dismissal
  useEffect(() => {
    if (paperOpen) {
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          handleClosePaper();
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          setPaperLowered(false);
          handleSwitchPage(2);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          setPaperLowered(false);
          handleSwitchPage(1);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }

    if (terminalOpen) {
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          audioEngine.playSelect();
          setTerminalOpen(false);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
  }, [paperOpen, terminalOpen, handleClosePaper, handleSwitchPage]);

  const nearCrt = walk.nearestHotspot?.id === 'crt-desk';
  const nearCouch = walk.nearestHotspot?.id === 'couch-table';
  const crtActive = crtHovered || terminalOpen || nearCrt;
  const hotspotActive = hotspotHovered || paperOpen || nearCouch;

  const shaiActive = activeHand === 'shai';
  const shaiHoldingGlass =
    shaiActive &&
    (handPhase === 'raise' || handPhase === 'action' || handPhase === 'lower');
  const shaiSipping = shaiActive && handPhase === 'action';

  const cigActive = activeHand === 'cigarette';
  const cigHoldingStick =
    cigActive &&
    (handPhase === 'raise' ||
      handPhase === 'action' ||
      handPhase === 'exhale' ||
      handPhase === 'lower');
  const emberFlare = cigActive && handPhase === 'action';
  const cigExhaling = cigActive && handPhase === 'exhale';

  // Newspaper dips slightly ~2.6deg toward whichever hand is still holding it
  const leftReleasedPaper =
    shaiActive && handPhase !== 'idle' && handPhase !== 'return';
  const rightReleasedPaper =
    cigActive && handPhase !== 'idle' && handPhase !== 'return';
  const newspaperTiltDeg = leftReleasedPaper
    ? 2.6
    : rightReleasedPaper
      ? -2.6
      : 0;
  const newspaperDipY = leftReleasedPaper || rightReleasedPaper ? 7 : 0;

  // Persistent Left 1st-Person Hand animation target (same hand grips paper <-> brings Shai glass to mouth)
  const leftHandTarget = (() => {
    if (shaiActive) {
      if (handPhase === 'release') {
        return {
          left: '4%',
          x: '-48%',
          y: '68%',
          scale: 0.96,
          rotate: -14,
          opacity: 1,
        };
      }
      if (handPhase === 'raise') {
        return {
          left: '36%',
          x: '-50%',
          y: '20%',
          scale: 1.52,
          rotate: 10,
          opacity: 1,
        };
      }
      if (handPhase === 'action') {
        return {
          left: '49%',
          x: '-50%',
          y: '-6%',
          scale: 1.78,
          rotate: 22,
          opacity: 1,
        };
      }
      if (handPhase === 'lower') {
        return {
          left: '6%',
          x: '-48%',
          y: '64%',
          scale: 1.0,
          rotate: -10,
          opacity: 1,
        };
      }
    }

    if (paperLowered) {
      return {
        left: '0%',
        x: '-54%',
        y: '145%',
        scale: 0.96,
        rotate: -8,
        opacity: 0,
      };
    }

    return {
      left: '0%',
      x: '-48%',
      y: rightReleasedPaper ? '12%' : '10%',
      scale: 1,
      rotate: rightReleasedPaper ? -2.2 : 0,
      opacity: 1,
    };
  })();

  // Persistent Right 1st-Person Hand animation target (same hand grips paper <-> brings Cigarette to mouth)
  const rightHandTarget = (() => {
    if (cigActive) {
      if (handPhase === 'release') {
        return {
          right: '4%',
          x: '48%',
          y: '68%',
          scale: 0.96,
          rotate: 14,
          opacity: 1,
        };
      }
      if (handPhase === 'raise') {
        return {
          right: '36%',
          x: '50%',
          y: '20%',
          scale: 1.54,
          rotate: -10,
          opacity: 1,
        };
      }
      if (handPhase === 'action') {
        return {
          right: '48%',
          x: '50%',
          y: '-4%',
          scale: 1.8,
          rotate: -18,
          opacity: 1,
        };
      }
      if (handPhase === 'exhale') {
        return {
          right: '24%',
          x: '50%',
          y: '32%',
          scale: 1.3,
          rotate: -6,
          opacity: 1,
        };
      }
      if (handPhase === 'lower') {
        return {
          right: '6%',
          x: '48%',
          y: '64%',
          scale: 1.0,
          rotate: 10,
          opacity: 1,
        };
      }
    }

    if (paperLowered) {
      return {
        right: '0%',
        x: '54%',
        y: '145%',
        scale: 0.96,
        rotate: 8,
        opacity: 0,
      };
    }

    return {
      right: '0%',
      x: '48%',
      y: leftReleasedPaper ? '12%' : '10%',
      scale: 1,
      rotate: leftReleasedPaper ? 2.2 : 0,
      opacity: 1,
    };
  })();

  // Artwork-accurate coordinates in home-pov-night.webp vs home-pov-day.webp
  const teaAnchor = isDay
    ? { x: '55.1%', steamTop: '70%', glassTop: '74.8%' }
    : { x: '39.3%', steamTop: '68.5%', glassTop: '74.2%' };

  const emberAnchor = isDay
    ? { x: '43.6%', emberTop: '76.8%', smokeTop: '75.2%' }
    : { x: '60.4%', emberTop: '75.8%', smokeTop: '74.2%' };

  const camera: CameraTransform = paperOpen
    ? {
        scale: 1,
        xPercent: 0,
        yPercent: 0,
        originX: '50%',
        originY: '50%',
      }
    : hotspotHovered
      ? {
          scale: 1.04,
          xPercent: 0.4,
          yPercent: -1,
          originX: '48%',
          originY: '72%',
        }
      : {
          scale: 1,
          xPercent: 0,
          yPercent: 0,
          originX: '48%',
          originY: '72%',
        };

  return (
    <SceneViewport
      darkPlateSrc={paperOpen ? POV_PLATES.night : '/assets/home-night.webp'}
      lightPlateSrc={paperOpen ? POV_PLATES.day : '/assets/home-day.webp'}
      isLightMode={isDay}
      atmosphere={isDay ? 'day' : 'night'}
      showWireframes={showWireframes}
      sceneLabel={
        paperOpen
          ? 'WORLD 1-4 // CAIRO HOME (1ST-PERSON POV)'
          : 'WORLD 1-4 // CAIRO HOME'
      }
      camera={camera}
      stageOverlay={
        <div className="relative w-full h-full">
          {!paperOpen ? (
            <>
              {/* Reactive Room Glows: CRT Phosphor Aura & Warm Lamp Highlight */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
              >
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
                  style={{
                    left: '9.8%',
                    top: '56%',
                    width: crtActive ? '160px' : '84px',
                    height: crtActive ? '130px' : '72px',
                    opacity: crtActive ? 0.85 : isDay ? 0.16 : 0.36,
                    background:
                      'radial-gradient(circle, rgba(56,211,153,0.72) 0%, rgba(56,211,153,0.22) 45%, rgba(56,211,153,0) 75%)',
                  }}
                />
              </div>

              {/* Interactive Glowing Polygons: Retro CRT PC & Coffee Table/Couch */}
              <svg
                viewBox="0 0 1000 562.5"
                preserveAspectRatio="none"
                shapeRendering="crispEdges"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                {/* Left Retro CRT PC Hotspot */}
                <polygon
                  points={CRT_HOTSPOT_POLYGON}
                  fill={
                    crtActive
                      ? 'rgba(56, 211, 153, 0.28)'
                      : 'rgba(56, 211, 153, 0.1)'
                  }
                  stroke={crtActive ? '#86efac' : '#38D399'}
                  strokeWidth={crtActive ? 3.5 : 2}
                  className="pointer-events-auto cursor-pointer transition-all duration-200 pixel-beacon-pulse"
                  style={{
                    filter: crtActive
                      ? 'drop-shadow(0 0 14px rgba(56, 211, 153, 0.95))'
                      : 'drop-shadow(0 0 8px rgba(56, 211, 153, 0.55))',
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label="Inspect retro CRT workstation terminal"
                  onMouseEnter={() => setCrtHovered(true)}
                  onMouseLeave={() => setCrtHovered(false)}
                  onFocus={() => setCrtHovered(true)}
                  onBlur={() => setCrtHovered(false)}
                  onClick={handleToggleTerminal}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleToggleTerminal();
                    }
                  }}
                />

                {/* Couch / Coffee Table Hotspot */}
                <polygon
                  points={TABLE_HOTSPOT_POLYGON}
                  fill={
                    hotspotActive
                      ? 'rgba(255, 224, 130, 0.34)'
                      : 'rgba(246, 196, 83, 0.16)'
                  }
                  stroke={hotspotActive ? '#FFF1B8' : '#F6C453'}
                  strokeWidth={hotspotActive ? 4 : 2.5}
                  className="pointer-events-auto cursor-pointer transition-all duration-200 pixel-beacon-pulse"
                  style={{
                    filter: hotspotActive
                      ? 'drop-shadow(0 0 18px rgba(255, 212, 92, 0.95))'
                      : 'drop-shadow(0 0 10px rgba(246, 196, 83, 0.75))',
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label="Sit on the couch and read Al-Naggar Daily newspaper"
                  onMouseEnter={() => setHotspotHovered(true)}
                  onMouseLeave={() => setHotspotHovered(false)}
                  onFocus={() => setHotspotHovered(true)}
                  onBlur={() => setHotspotHovered(false)}
                  onClick={handleOpenPaper}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleOpenPaper();
                    }
                  }}
                />

                <line
                  x1="479"
                  y1="358"
                  x2="479"
                  y2="394"
                  stroke={hotspotActive ? '#FFF1B8' : '#F6C453'}
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
              </svg>

              {/* Interactive Broadsheet CTA anchored above the coffee table */}
              <div
                className="absolute z-20"
                style={{
                  left: '47.9%',
                  top: '61.5%',
                  transform: 'translate3d(-50%, -50%, 0)',
                }}
              >
                <button
                  type="button"
                  onClick={handleOpenPaper}
                  onMouseEnter={() => setHotspotHovered(true)}
                  onMouseLeave={() => setHotspotHovered(false)}
                  onFocus={() => setHotspotHovered(true)}
                  onBlur={() => setHotspotHovered(false)}
                  className={`min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                    hotspotActive
                      ? 'pixel-btn-active shadow-[0_0_22px_rgba(246,196,83,0.9)]'
                      : 'pixel-bezel-warm pixel-btn text-[#fff8e7] shadow-[0_0_16px_rgba(246,196,83,0.55)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 shrink-0 pixel-led-blink ${
                      hotspotActive ? 'bg-[#111521]' : 'bg-[#F6C453]'
                    }`}
                  />
                  <span
                    className={
                      hotspotActive ? 'text-[#111521]' : 'text-[#F6C453]'
                    }
                  >
                    <PixelNewspaperIcon />
                  </span>
                  <span className="font-pixel text-[9px] sm:text-[10px] tracking-wider leading-none">
                    SIT & READ AL-NAGGAR DAILY
                  </span>
                </button>
              </div>

              {/* Ahmed walking across the living room floor */}
              {!isTransitioning ? (
                <div
                  className="absolute z-20 flex flex-col items-center gap-1.5"
                  style={{
                    left: `${walk.x}%`,
                    bottom: '10.5%',
                    transform: 'translate3d(-50%, 0, 0)',
                  }}
                >
                  {walk.nearestHotspot ? (
                    <InteractPrompt
                      label={walk.nearestHotspot.label}
                      onActivate={walk.nearestHotspot.onInteract}
                    />
                  ) : null}

                  <button
                    type="button"
                    onClick={handleWaveAhmed}
                    aria-label="Wave to Ahmed in the Cairo living room"
                    title="Click Ahmed to wave - Use A/D or Arrow keys to walk"
                    className="min-h-[44px] min-w-[44px] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6C453]"
                  >
                    <PixelCharacter
                      isWalking={walk.isWalking}
                      isWaving={ahmedWaving}
                      flipX={walk.facingLeft}
                      scalePreset="home"
                      height="clamp(195px, 31vh, 300px)"
                      physics={walk}
                    />
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            /* 1st-Person POV Autonomous Ambient Animations (Steam, Shai Shimmer, Ember & Smoke) */
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
            >
              {/* Egyptian Tea Glass: Continuous Rising Pixel Steam */}
              <div
                className="absolute -translate-x-1/2"
                style={{
                  left: teaAnchor.x,
                  top: teaAnchor.steamTop,
                }}
              >
                {TEA_STEAM_WISPS.map((wisp, index) => (
                  <span
                    key={index}
                    className="absolute bottom-0 pixel-steam-wisp"
                    style={{
                      left: `${wisp.offsetX}px`,
                      width: `${wisp.width}px`,
                      height: `${wisp.height}px`,
                      backgroundColor: isDay
                        ? 'rgba(255, 252, 242, 0.72)'
                        : 'rgba(244, 236, 218, 0.68)',
                      boxShadow: '0 0 6px rgba(255, 245, 220, 0.45)',
                      animationDuration: `${wisp.durationSec}s`,
                      animationDelay: `${wisp.delaySec}s`,
                    }}
                  />
                ))}
              </div>

              {/* Tea Glass Warm Golden Shimmer Aura */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-500"
                style={{
                  left: teaAnchor.x,
                  top: teaAnchor.glassTop,
                  width: '84px',
                  height: '84px',
                  opacity: shaiSipping ? 0.65 : 0.22,
                  background:
                    'radial-gradient(circle, rgba(255,212,110,0.62) 0%, rgba(217,119,6,0.22) 48%, rgba(217,119,6,0) 76%)',
                }}
              />

              {/* Cigarette Ember: Glowing Orange Pulse inside the Ashtray */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: emberAnchor.x,
                  top: emberAnchor.emberTop,
                }}
              >
                <span
                  className="block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pixel-ember-pulse transition-all duration-500"
                  style={{
                    width: emberFlare ? '34px' : '22px',
                    height: emberFlare ? '34px' : '22px',
                    background:
                      'radial-gradient(circle, rgba(255,152,56,0.95) 0%, rgba(255,82,20,0.58) 42%, rgba(255,68,0,0) 74%)',
                  }}
                />
                <span
                  className="block relative w-[6px] h-[5px] pixel-ember-pulse"
                  style={{
                    backgroundColor: emberFlare ? '#ffd166' : '#ff6b1a',
                    boxShadow: emberFlare
                      ? '0 0 12px #ff5500, 0 0 4px #ffe599'
                      : '0 0 7px #ff5500',
                  }}
                />
              </div>

              {/* Ashtray: Drifting Pixel Smoke Wisps */}
              <div
                className="absolute -translate-x-1/2"
                style={{
                  left: emberAnchor.x,
                  top: emberAnchor.smokeTop,
                }}
              >
                {SMOKE_WISPS.map((wisp, index) => (
                  <span
                    key={index}
                    className="absolute bottom-0 pixel-smoke-plume"
                    style={{
                      left: `${wisp.offsetX}px`,
                      width: `${wisp.width}px`,
                      height: `${wisp.height}px`,
                      backgroundColor: isDay
                        ? 'rgba(226, 232, 240, 0.62)'
                        : 'rgba(196, 210, 232, 0.56)',
                      boxShadow: emberFlare
                        ? '0 0 8px rgba(226, 232, 240, 0.55)'
                        : '0 0 5px rgba(196, 210, 232, 0.35)',
                      animationDuration: `${wisp.durationSec}s`,
                      animationDelay: `${wisp.delaySec}s`,
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      }
    >
      {/* Stage World Tag */}
      <div className="absolute top-3 left-3 z-20 pointer-events-none hidden sm:flex items-center gap-2 pixel-bezel px-3 py-2">
        <HomeIcon size={14} className="text-[#F6C453]" />
        <span className="font-pixel text-[9px] text-[#fff8e7] uppercase tracking-wide">
          WORLD 1-4 // CAIRO HOME
        </span>
      </div>

      {/* Retro CRT PC Green-Phosphor Engineer Terminal Toast/Card */}
      <AnimatePresence>
        {terminalOpen && !paperOpen ? (
          <motion.aside
            key="crt-engineer-terminal"
            role="status"
            aria-label="Ahmed's retro CRT workstation terminal"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-3 sm:left-5 top-20 sm:top-24 z-30 pointer-events-auto w-[min(92vw,370px)] border-2 border-[#38D399] bg-[#06120b]/95 text-[#6ee7b7] shadow-[0_0_24px_rgba(56,211,153,0.35),4px_4px_0_#07090f]"
          >
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b-2 border-[#164e36] bg-[#0a1f13]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 bg-[#38D399] pixel-led-blink shrink-0" />
                <PixelTerminalIcon />
                <span className="font-pixel text-[8px] text-[#a7f3d0] tracking-wider">
                  CRT-01 // AHMED@CAIRO-HOME
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSelect();
                  setTerminalOpen(false);
                }}
                aria-label="Close CRT engineer terminal"
                className="min-h-[44px] min-w-[44px] -my-1.5 -mr-1.5 px-2.5 flex items-center justify-center font-pixel text-[8px] text-[#38D399] hover:bg-[#133824] cursor-pointer"
              >
                [X]
              </button>
            </div>

            <div className="p-3 space-y-1.5 font-mono text-[11px] leading-snug">
              <p className="text-[#38D399]">
                &gt; whoami <span className="text-[#d1fae5]">ahmed_elnagar</span>
              </p>
              <p className="text-[#86efac]">
                ROLE: {education.shortName} {education.degree}
              </p>
              <p className="text-[#86efac]">
                HONOR: {education.recognition.title} ({education.recognition.rank})
              </p>
              <p className="text-[#a7f3d0]">
                STACK: Sky130A 130nm | STM32F103 | React + TS
              </p>
              <p className="text-[#6ee7b7]">
                SHIPPED: {projects.length} Lab Archives |{' '}
                {experience[0]?.projectName ?? 'NurseryLink'} @{' '}
                {experience[0]?.organization}
              </p>
              <div className="pt-1.5 border-t border-[#164e36] flex items-center justify-between text-[10px] text-[#38D399]/90">
                <span>STATUS: READY FOR WORK</span>
                <span className="font-pixel text-[8px]">ESC TO CLOSE</span>
              </div>
            </div>
          </motion.aside>
        ) : null}
      </AnimatePresence>

      {/* Living Room Navigation & Controls (hidden during 1st-person POV) */}
      {!paperOpen ? (
        <>
          {/* Glowing Left-Edge Navigation Cue: Return to Arcade Lab */}
          <div className="absolute left-3 sm:left-5 bottom-4 sm:bottom-6 z-20 pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                if (isTransitioning) return;
                audioEngine.playSelect();
                onRetreatToArcadeLab();
              }}
              disabled={isTransitioning}
              className="pixel-bezel pixel-btn min-h-[44px] min-w-[44px] px-3 py-2.5 flex items-center gap-2 text-[#e8e1d1] border-[#38D399]/80 shadow-[0_0_16px_rgba(56,211,153,0.35)] hover:shadow-[0_0_24px_rgba(56,211,153,0.7)]"
            >
              <span className="text-[#38D399]">
                <PixelArrowLeftIcon />
              </span>
              <ArcadeIcon size={15} className="text-[#38D399]" />
              <span className="font-pixel text-[9px] tracking-wider leading-tight">
                BACK: ARCADE LAB
              </span>
            </button>
          </div>

          {/* Mobile Fallback CTA Button */}
          <div className="sm:hidden absolute right-3 bottom-4 z-20 pointer-events-auto">
            <button
              type="button"
              onClick={handleOpenPaper}
              disabled={isTransitioning}
              className="pixel-btn-active min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-2 font-pixel text-[9px] shadow-[0_0_16px_rgba(246,196,83,0.6)]"
            >
              <PixelNewspaperIcon />
              <span>SIT & READ</span>
            </button>
          </div>

          {/* Desktop Walk Controls Hint */}
          <div className="hidden sm:flex absolute right-4 bottom-6 z-20 pointer-events-none pixel-bezel px-2.5 py-1.5 items-center gap-2 bg-[#0f1422]/90">
            <span className="font-pixel text-[8px] text-[#F6C453]">
              A/D | ARROWS
            </span>
            <span className="font-mono text-[10px] text-[#cbd5e8]">WALK</span>
            <span className="text-[#4a5572]">|</span>
            <span className="font-pixel text-[8px] text-[#38D399]">ENTER</span>
            <span className="font-mono text-[10px] text-[#cbd5e8]">
              INTERACT
            </span>
          </div>
        </>
      ) : null}

      {/* 1st-Person POV Al-Naggar Daily Broadsheet (100% solid opaque newsprint) */}
      <AnimatePresence>
        {paperOpen ? (
          <motion.div
            key="pov-broadsheet-layer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-end items-center px-3 sm:px-8 pb-3 sm:pb-5 pt-20"
          >
            {/* POV Quick Controls Bar (Toggle Peek at Tea/Skyline or Stand Up) */}
            <div className="pointer-events-auto mb-2 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playPageFlip();
                  setPaperLowered((prev) => !prev);
                }}
                className="pixel-bezel pixel-btn min-h-[44px] min-w-[44px] px-3.5 py-2 flex items-center gap-2 font-pixel text-[9px] text-[#F6C453]"
              >
                <PixelNewspaperIcon />
                <span>
                  {paperLowered ? 'RAISE AL-NAGGAR DAILY' : 'PEEK AT CAIRO VIEW'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleClosePaper}
                className="pixel-bezel pixel-btn min-h-[44px] min-w-[44px] px-3.5 py-2 flex items-center gap-2 font-pixel text-[9px] text-[#fff8e7]"
              >
                <span>STAND UP [ESC]</span>
              </button>
            </div>

            {!paperLowered ? (
              <motion.section
                key="broadsheet-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="broadsheet-title"
                initial={{ opacity: 0, y: 36, scale: 0.96, rotate: 0 }}
                animate={{
                  opacity: 1,
                  y: newspaperDipY,
                  scale: 1,
                  rotate: newspaperTiltDeg,
                }}
                exit={{ opacity: 0, y: 30, scale: 0.96, rotate: 0 }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  ...NEWSPRINT_SHEET_STYLE,
                  transformOrigin: leftReleasedPaper
                    ? '92% 72%'
                    : rightReleasedPaper
                      ? '8% 72%'
                      : '50% 80%',
                }}
                className="relative pointer-events-auto w-full max-w-[660px] max-h-[66dvh] overflow-y-auto overflow-x-hidden border-4 border-[#1a1612] bg-[#f2e8cf] text-[#1a1612] shadow-[0_0_0_2px_#c9943d,0_16px_38px_rgba(4,6,12,0.78),6px_6px_0_#07090f]"
              >
                <div className="relative p-3.5 sm:p-5">
                  {/* Subtle Folded Center Spine Crease */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-5 z-10"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(26,22,18,0) 0%, rgba(26,22,18,0.11) 42%, rgba(255,250,235,0.38) 51%, rgba(26,22,18,0.08) 60%, rgba(26,22,18,0) 100%)',
                    }}
                  />

                {/* Broadsheet Masthead with Bold Double-Line Black Borders */}
                <header className="relative z-20 border-t-4 border-b-4 border-double border-[#1a1612] py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#1a1612]/50 font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-[#3b3328]">
                    <span>WORLD 1-4 // CAIRO HOME</span>
                    <div className="flex items-center gap-2">
                      <span>VOL. 04 // {education.shortName} DISPATCH</span>
                      <button
                        type="button"
                        onClick={handleClosePaper}
                        aria-label="Close Al-Naggar Daily newspaper"
                        className="min-h-[44px] min-w-[44px] px-3 border-2 border-[#1a1612] bg-[#1a1612] text-[#f2e8cf] hover:bg-[#332b23] font-pixel text-[9px] cursor-pointer"
                      >
                        CLOSE [X]
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-col items-center text-center">
                    <div className="flex items-center gap-2.5">
                      <PixelNewspaperIcon />
                      <h2
                        id="broadsheet-title"
                        className="font-serif font-black text-2xl sm:text-3xl tracking-tight uppercase text-[#1a1612]"
                      >
                        Al-Naggar Daily
                      </h2>
                      <HomeIcon size={17} className="text-[#7c4d0f]" />
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-[#453c30]">
                      SILICON, SYSTEMS & FULL-STACK ENGINEERING CHRONICLE
                    </p>
                  </div>
                </header>

                {/* Clickable Broadsheet Page Tabs */}
                <div
                  role="tablist"
                  aria-label="Al-Naggar Daily pages"
                  className="relative z-20 mt-3 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#1a1612] pb-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={page === 1}
                      onClick={() => handleSwitchPage(1)}
                      className={`min-h-[44px] min-w-[44px] px-3.5 font-pixel text-[9px] sm:text-[10px] border-2 cursor-pointer transition-colors ${
                        page === 1
                          ? 'bg-[#1a1612] text-[#f6c453] border-[#1a1612] shadow-[2px_2px_0_#8a5b14]'
                          : 'bg-[#e6d9ba] text-[#1a1612] border-[#1a1612] hover:bg-[#dacaa5]'
                      }`}
                    >
                      PAGE 1 // ABOUT ME
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={page === 2}
                      onClick={() => handleSwitchPage(2)}
                      className={`min-h-[44px] min-w-[44px] px-3.5 font-pixel text-[9px] sm:text-[10px] border-2 cursor-pointer transition-colors ${
                        page === 2
                          ? 'bg-[#1a1612] text-[#f6c453] border-[#1a1612] shadow-[2px_2px_0_#8a5b14]'
                          : 'bg-[#e6d9ba] text-[#1a1612] border-[#1a1612] hover:bg-[#dacaa5]'
                      }`}
                    >
                      PAGE 2 // CONTACT & CV
                    </button>
                  </div>

                  <span className="hidden sm:inline font-mono text-[10px] uppercase text-[#4d4335]">
                    ARROWS TO TURN PAGE
                  </span>
                </div>

                {/* Animated Page-Turn Container (3D rotateY page flip around spine) */}
                <div className="relative z-20" style={{ perspective: 1400 }}>
                  <AnimatePresence mode="wait" custom={pageDirection}>
                    {page === 1 ? (
                      <motion.div
                        key="broadsheet-page-1"
                        custom={pageDirection}
                        variants={PAGE_TURN_VARIANTS}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{
                          duration: 0.36,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        style={{
                          transformStyle: 'preserve-3d',
                          transformOrigin: 'left center',
                          backfaceVisibility: 'hidden',
                        }}
                        role="tabpanel"
                        className="mt-3.5 space-y-3.5"
                      >
                        <div className="border-b-2 border-[#1a1612]/35 pb-2.5">
                          <p className="font-mono text-[10px] uppercase tracking-widest text-[#7c4d0f] font-bold">
                            FRONT PAGE PROFILE
                          </p>
                          <h3 className="mt-1 font-serif font-bold text-lg sm:text-xl leading-tight text-[#1a1612]">
                            {profile.name}: Bridging 130nm Silicon, Bare-Metal
                            Embedded & Interactive Web Systems
                          </h3>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                          {/* Lead Column */}
                          <div className="md:col-span-2 space-y-2.5 font-serif text-sm leading-relaxed text-[#1a1612]">
                            <p>
                              <strong className="font-bold uppercase tracking-wide">
                                CAIRO --
                              </strong>{' '}
                              {profile.name} is a Computer Engineering student
                              at <strong>{education.institution}</strong> (
                              {education.period}), recognized on the{' '}
                              <strong>{education.recognition.title}</strong> (
                              {education.recognition.rank},{' '}
                              {education.recognition.date}).
                            </p>
                            <p>
                              His engineering work spans the full computing
                              stack: hardening a Verilog 2D convolution systolic
                              accelerator to GDSII on Sky130A 130nm, coding
                              bare-metal ARM Assembly and C games on
                              STM32F103C8T6, simulating multi-core OS schedulers
                              with NRU demand paging, and shipping production
                              TypeScript/React web applications.
                            </p>
                            <p>
                              In industry and student robotics, he architected
                              the system design and owned the entire frontend of
                              NurseryLink at{' '}
                              <strong>{experience[0]?.organization}</strong> and
                              develops autonomous trajectory planning pipelines
                              with{' '}
                              <strong>{experience[1]?.organization}</strong>.
                            </p>
                          </div>

                          {/* Side Briefing Box */}
                          <aside className="border-2 border-[#1a1612] bg-[#e6d9ba] p-3 space-y-2 font-mono text-xs">
                            <p className="font-pixel text-[9px] border-b-2 border-[#1a1612] pb-1.5 text-[#1a1612]">
                              AT A GLANCE
                            </p>
                            <div>
                              <p className="text-[10px] uppercase text-[#4d4335]">
                                BASE
                              </p>
                              <p className="font-semibold text-[#1a1612]">
                                {profile.location}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] uppercase text-[#4d4335]">
                                DEGREE
                              </p>
                              <p className="font-semibold text-[#1a1612]">
                                {education.degree}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] uppercase text-[#4d4335]">
                                HONOR
                              </p>
                              <p className="font-semibold text-[#7c4d0f]">
                                {education.recognition.rank}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] uppercase text-[#4d4335]">
                                ARCHIVE
                              </p>
                              <p className="font-semibold text-[#1a1612]">
                                {projects.length} Featured Projects
                              </p>
                            </div>
                          </aside>
                        </div>

                        <div className="pt-2.5 border-t-2 border-[#1a1612]/35 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleSwitchPage(2)}
                            className="min-h-[44px] min-w-[44px] px-4 border-2 border-[#1a1612] bg-[#1a1612] text-[#f6c453] hover:bg-[#332b23] font-pixel text-[9px] cursor-pointer"
                          >
                            TURN TO PAGE 2: CONTACT & CV -&gt;
                          </button>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="broadsheet-page-2"
                        custom={pageDirection}
                        variants={PAGE_TURN_VARIANTS}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{
                          duration: 0.36,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        style={{
                          transformStyle: 'preserve-3d',
                          transformOrigin: 'right center',
                          backfaceVisibility: 'hidden',
                        }}
                        role="tabpanel"
                        className="mt-3.5 space-y-3.5"
                      >
                        <div className="border-b-2 border-[#1a1612]/35 pb-2">
                          <p className="font-mono text-[10px] uppercase tracking-widest text-[#7c4d0f] font-bold">
                            DIRECT DISPATCH & PRESS KIT
                          </p>
                          <h3 className="mt-1 font-serif font-bold text-lg sm:text-xl text-[#1a1612]">
                            Reach {profile.name}
                          </h3>
                        </div>

                        {/* One-Click Copy Contact Rows with >=44px mailto:/tel: links */}
                        <div className="space-y-2.5">
                          <div className="border-2 border-[#1a1612] bg-[#e6d9ba] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="font-pixel text-[8px] text-[#4d4335]">
                                ELECTRONIC MAIL
                              </p>
                              <a
                                href={`mailto:${profile.email}`}
                                className="min-h-[44px] min-w-[44px] inline-flex items-center font-mono text-sm font-bold text-[#1a1612] hover:underline break-all"
                              >
                                {profile.email}
                              </a>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy('email', profile.email)
                              }
                              className={`min-h-[44px] min-w-[44px] px-3.5 flex items-center gap-2 border-2 border-[#1a1612] font-pixel text-[9px] cursor-pointer shrink-0 ${
                                copiedField === 'email'
                                  ? 'bg-[#1b4332] text-[#b7f4d8]'
                                  : 'bg-[#1a1612] text-[#f6c453] hover:bg-[#332b23]'
                              }`}
                            >
                              {copiedField === 'email' ? (
                                <>
                                  <PixelCheckIcon />
                                  <span>COPIED</span>
                                </>
                              ) : (
                                <>
                                  <PixelCopyIcon />
                                  <span>COPY EMAIL</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="border-2 border-[#1a1612] bg-[#e6d9ba] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="font-pixel text-[8px] text-[#4d4335]">
                                TELEPHONE
                              </p>
                              <a
                                href={`tel:${profile.phone}`}
                                className="min-h-[44px] min-w-[44px] inline-flex items-center font-mono text-sm font-bold text-[#1a1612] hover:underline"
                              >
                                {profile.phone}
                              </a>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy('phone', profile.phone)
                              }
                              className={`min-h-[44px] min-w-[44px] px-3.5 flex items-center gap-2 border-2 border-[#1a1612] font-pixel text-[9px] cursor-pointer shrink-0 ${
                                copiedField === 'phone'
                                  ? 'bg-[#1b4332] text-[#b7f4d8]'
                                  : 'bg-[#1a1612] text-[#f6c453] hover:bg-[#332b23]'
                              }`}
                            >
                              {copiedField === 'phone' ? (
                                <>
                                  <PixelCheckIcon />
                                  <span>COPIED</span>
                                </>
                              ) : (
                                <>
                                  <PixelCopyIcon />
                                  <span>COPY PHONE</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Full Un-Truncated LinkedIn & GitHub Links */}
                        <div className="space-y-2">
                          <a
                            href={profile.linkedinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => audioEngine.playSelect()}
                            className="min-h-[44px] min-w-[44px] px-3.5 py-2.5 border-2 border-[#1a1612] bg-[#e3d4b2] hover:bg-[#d6c49d] flex items-center justify-between gap-3 font-mono text-xs font-bold text-[#1a1612]"
                          >
                            <span className="break-all leading-snug">
                              LINKEDIN // {profile.linkedinUrl}
                            </span>
                            <PixelExternalLinkIcon />
                          </a>

                          <a
                            href={profile.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => audioEngine.playSelect()}
                            className="min-h-[44px] min-w-[44px] px-3.5 py-2.5 border-2 border-[#1a1612] bg-[#e3d4b2] hover:bg-[#d6c49d] flex items-center justify-between gap-3 font-mono text-xs font-bold text-[#1a1612]"
                          >
                            <span className="break-all leading-snug">
                              GITHUB // {profile.githubUrl}
                            </span>
                            <PixelExternalLinkIcon />
                          </a>
                        </div>

                        {/* Google Drive CV Link (no download attribute) */}
                        <div className="border-2 border-[#1a1612] bg-[#1a1612] text-[#f2e8cf] p-3.5 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-pixel text-[9px] text-[#F6C453]">
                              CURRICULUM VITAE (GOOGLE DRIVE)
                            </p>
                            <p className="mt-1 font-mono text-xs text-[#dfd5bd]">
                              Latest resume PDF hosted on Google Drive
                            </p>
                          </div>

                          <a
                            href={profile.cvUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => audioEngine.playCoin()}
                            className="pixel-btn-active min-h-[44px] min-w-[44px] px-4 py-2 flex items-center gap-2 font-pixel text-[9px]"
                          >
                            <DownloadIcon
                              size={15}
                              className="text-[#111521]"
                            />
                            <span>VIEW CV ON DRIVE</span>
                            <PixelExternalLinkIcon />
                          </a>
                        </div>

                        <div className="pt-2.5 border-t-2 border-[#1a1612]/35 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleSwitchPage(1)}
                            className="min-h-[44px] min-w-[44px] px-4 border-2 border-[#1a1612] bg-[#e6d9ba] text-[#1a1612] hover:bg-[#dacaa5] font-pixel text-[9px] cursor-pointer"
                          >
                            &lt;- BACK TO PAGE 1
                          </button>
                          <span className="font-mono text-[11px] text-[#4d4335]">
                            {profile.location}
                          </span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                </div>
              </motion.section>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Unified Persistent 1st-Person POV Foreground Hands (z-50 strictly above newspaper) */}
      <AnimatePresence>
        {paperOpen ? (
          <motion.div
            key="pov-unified-hands-layer"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-50 pointer-events-none overflow-hidden flex flex-col justify-end items-center px-3 sm:px-8 pb-3 sm:pb-5"
          >
            <div className="relative w-full max-w-[660px] h-[min(66dvh,520px)]">
              {/* Persistent Left 1st-Person Hand: Grips left edge of newspaper <-> Brings Shai glass close to mouth */}
              <motion.div
                initial={{
                  left: '0%',
                  x: '-62%',
                  y: '115%',
                  scale: 0.96,
                  rotate: -8,
                  opacity: 0,
                }}
                animate={leftHandTarget}
                exit={{
                  left: '0%',
                  x: '-62%',
                  y: '130%',
                  scale: 0.94,
                  rotate: -10,
                  opacity: 0,
                }}
                transition={{
                  duration:
                    handPhase === 'release' || handPhase === 'return'
                      ? 0.42
                      : handPhase === 'action'
                        ? 0.72
                        : 0.82,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{
                  transformOrigin: shaiHoldingGlass ? '42% 85%' : '20% 72%',
                }}
                className={`absolute bottom-0 w-[132px] sm:w-[172px] will-change-transform ${
                  shaiActive ? 'z-20' : 'z-10'
                }`}
              >
                <PixelLeftPovHandSvg
                  mode={shaiHoldingGlass ? 'shai' : 'grip'}
                  isSipping={shaiSipping}
                />
              </motion.div>

              {/* Persistent Right 1st-Person Hand: Grips right edge of newspaper <-> Brings Cigarette close to mouth */}
              <motion.div
                initial={{
                  right: '0%',
                  x: '62%',
                  y: '115%',
                  scale: 0.96,
                  rotate: 8,
                  opacity: 0,
                }}
                animate={rightHandTarget}
                exit={{
                  right: '0%',
                  x: '62%',
                  y: '130%',
                  scale: 0.94,
                  rotate: 10,
                  opacity: 0,
                }}
                transition={{
                  duration:
                    handPhase === 'release' || handPhase === 'return'
                      ? 0.42
                      : handPhase === 'action'
                        ? 0.72
                        : 0.82,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{
                  transformOrigin: cigHoldingStick ? '58% 85%' : '80% 72%',
                }}
                className={`absolute bottom-0 w-[132px] sm:w-[172px] will-change-transform ${
                  cigActive ? 'z-20' : 'z-10'
                }`}
              >
                <PixelRightPovHandSvg
                  mode={cigHoldingStick ? 'cigarette' : 'grip'}
                  isPuffing={emberFlare}
                />
              </motion.div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Foreground 1st-Person Exhale Pixel Smoke Plume rising across POV screen */}
      <PixelExhaleSmokeOverlay active={paperOpen && cigExhaling} />
    </SceneViewport>
  );
}
