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
import { ArcadeIcon, GateIcon, TerminalIcon } from '../ui/PixelIcons';

export interface SmartVillageSceneProps {
  /** Active world lighting ('night' default or 'day') */
  worldTime: WorldTime;
  /** Enables wireframe debug overlay */
  showWireframes?: boolean;
  /** Disables interaction while a stage transition is running */
  isTransitioning?: boolean;
  /** Triggers the microbus transition back to Stage 1 (CUFE) */
  onRetreatToCufe?: () => void;
  /** Triggers the arcade shutter transition to Stage 3 (Arcade Lab) */
  onAdvanceToArcadeLab: () => void;
  /** Optional hook notified when the Experience Detail Panel opens/closes */
  onPanelOpenChange?: (open: boolean) => void;
}

// Glowing entrance portal of the main Smart Village HQ building on the left
// Mapped in 16:9 artwork coordinates (viewBox 0 0 1000 562.5)
const ENTRANCE_POLYGON = '224,304 304,304 304,358 224,358';

// Bollard x-positions along the Smart Village plaza walkway
const PLAZA_BOLLARDS = [15.0, 21.4, 78.6, 85.2] as const;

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

function PixelArrowRightIcon() {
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
      <rect x="2" y="7" width="9" height="2" />
      <rect x="8" y="4" width="2" height="2" />
      <rect x="10" y="6" width="2" height="4" />
      <rect x="8" y="10" width="2" height="2" />
      <rect x="12" y="7" width="2" height="2" />
    </svg>
  );
}

function PixelDoorIcon() {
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
      <rect x="2" y="2" width="12" height="2" />
      <rect x="2" y="4" width="2" height="10" />
      <rect x="12" y="4" width="2" height="10" />
      <rect x="7" y="4" width="2" height="10" />
      <rect x="5" y="8" width="1" height="2" />
      <rect x="10" y="8" width="1" height="2" />
      <rect x="1" y="14" width="14" height="1" />
    </svg>
  );
}

export function SmartVillageScene({
  worldTime,
  showWireframes = false,
  isTransitioning = false,
  onRetreatToCufe,
  onAdvanceToArcadeLab,
  onPanelOpenChange,
}: SmartVillageSceneProps) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [entranceHovered, setEntranceHovered] = useState(false);
  const [ahmedWaving, setAhmedWaving] = useState(false);
  const [fountainPulse, setFountainPulse] = useState(false);

  const waveTimerRef = useRef<number | null>(null);
  const fountainTimerRef = useRef<number | null>(null);

  const { experience } = PORTFOLIO_DATA;
  const isDay = worldTime === 'day';

  useEffect(() => {
    onPanelOpenChange?.(panelOpen);
  }, [panelOpen, onPanelOpenChange]);

  useEffect(() => {
    return () => {
      if (waveTimerRef.current !== null) {
        window.clearTimeout(waveTimerRef.current);
      }
      if (fountainTimerRef.current !== null) {
        window.clearTimeout(fountainTimerRef.current);
      }
    };
  }, []);

  const handleOpenPanel = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playSelect();
    setPanelOpen(true);
  }, [isTransitioning]);

  const handleClosePanel = useCallback(() => {
    audioEngine.playSelect();
    setPanelOpen(false);
  }, []);

  const handleAdvance = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playSelect();
    setPanelOpen(false);
    onAdvanceToArcadeLab();
  }, [isTransitioning, onAdvanceToArcadeLab]);

  const handleRetreat = useCallback(() => {
    if (isTransitioning || !onRetreatToCufe) return;
    audioEngine.playSelect();
    setPanelOpen(false);
    onRetreatToCufe();
  }, [isTransitioning, onRetreatToCufe]);

  const handleWaveAhmed = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playCoin();
    setAhmedWaving(true);
    if (waveTimerRef.current !== null) {
      window.clearTimeout(waveTimerRef.current);
    }
    waveTimerRef.current = window.setTimeout(() => setAhmedWaving(false), 1200);
  }, [isTransitioning]);

  const handlePulseFountain = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playCoin();
    setFountainPulse(true);
    if (fountainTimerRef.current !== null) {
      window.clearTimeout(fountainTimerRef.current);
    }
    fountainTimerRef.current = window.setTimeout(() => {
      setFountainPulse(false);
    }, 2600);
  }, [isTransitioning]);

  const hotspots = useMemo<readonly WalkHotspot[]>(() => {
    const spots: WalkHotspot[] = [
      {
        id: 'sv-hq',
        x: 26.4,
        radius: 12,
        label: 'ENTER HQ',
        onInteract: handleOpenPanel,
      },
      {
        id: 'sv-fountain',
        x: 52,
        radius: 13,
        label: 'CUERT TELEMETRY',
        onInteract: handlePulseFountain,
      },
      {
        id: 'sv-arcade',
        x: 86,
        radius: 7,
        label: 'ARCADE LAB',
        onInteract: handleAdvance,
      },
    ];
    if (onRetreatToCufe) {
      spots.push({
        id: 'sv-cufe',
        x: 14,
        radius: 6,
        label: 'BACK TO CUFE',
        onInteract: handleRetreat,
      });
    }
    return spots;
  }, [
    handleOpenPanel,
    handlePulseFountain,
    handleAdvance,
    handleRetreat,
    onRetreatToCufe,
  ]);

  const walk = useStageWalkController({
    initialX: 40,
    minX: 14,
    maxX: 86,
    enabled: !panelOpen && !isTransitioning,
    hotspots,
  });

  useEffect(() => {
    if (!panelOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClosePanel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelOpen, handleClosePanel]);

  const nearHq = walk.nearestHotspot?.id === 'sv-hq';
  const nearLagoon = Math.abs(walk.x - 52) < 16 || fountainPulse;
  const entranceActive = entranceHovered || panelOpen || nearHq;

  const camera: CameraTransform = panelOpen
    ? {
        scale: 1.34,
        xPercent: 5,
        yPercent: -2,
        originX: '26%',
        originY: '58%',
      }
    : entranceHovered
      ? {
          scale: 1.045,
          xPercent: 1,
          yPercent: -0.5,
          originX: '26%',
          originY: '58%',
        }
      : {
          scale: 1,
          xPercent: 0,
          yPercent: 0,
          originX: '26%',
          originY: '58%',
        };

  return (
    <SceneViewport
      darkPlateSrc="/assets/smart-village-night.webp"
      lightPlateSrc="/assets/smart-village-day.webp"
      isLightMode={isDay}
      atmosphere={isDay ? 'day' : 'night'}
      showWireframes={showWireframes}
      sceneLabel="02 // SMART VILLAGE"
      camera={camera}
      stageOverlay={
        <div className="relative w-full h-full">
          {/* Reactive World Props: Glass Pyramid Fountain Ripples, CUERT Autonomous Path Spline & Plaza Bollards */}
          <svg
            viewBox="0 0 1000 562.5"
            preserveAspectRatio="none"
            shapeRendering="crispEdges"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {/* Interactive Glowing Entrance Hotspot on Main Smart Village Building */}
            <polygon
              points={ENTRANCE_POLYGON}
              fill={
                entranceActive
                  ? 'rgba(246, 196, 83, 0.36)'
                  : 'rgba(112, 181, 255, 0.2)'
              }
              stroke={entranceActive ? '#FFE7A3' : '#70B5FF'}
              strokeWidth={entranceActive ? 4 : 2.5}
              className="pointer-events-auto cursor-pointer transition-all duration-200 pixel-beacon-pulse"
              style={{
                filter: entranceActive
                  ? 'drop-shadow(0 0 18px rgba(246, 196, 83, 0.95))'
                  : 'drop-shadow(0 0 10px rgba(112, 181, 255, 0.85))',
              }}
              role="button"
              tabIndex={panelOpen ? -1 : 0}
              aria-label="Enter Smart Village HQ to view engineering experience"
              onMouseEnter={() => setEntranceHovered(true)}
              onMouseLeave={() => setEntranceHovered(false)}
              onFocus={() => setEntranceHovered(true)}
              onBlur={() => setEntranceHovered(false)}
              onClick={handleOpenPanel}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleOpenPanel();
                }
              }}
            />

            {!panelOpen ? (
              <line
                x1="264"
                y1="262"
                x2="264"
                y2="304"
                stroke={entranceActive ? '#FFE7A3' : '#70B5FF'}
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
            ) : null}

            {/* Reactive CUERT Autonomous Path-Planning Spline across Lagoon Bridge */}
            <path
              d="M 520 364 Q 608 320 688 352 T 814 374"
              fill="none"
              stroke={fountainPulse ? '#38D399' : '#70B5FF'}
              strokeWidth={fountainPulse ? 3.5 : 2}
              strokeDasharray="10 6"
              opacity={nearLagoon ? 0.9 : 0.26}
              className="pixel-spline-dash transition-opacity duration-300"
              style={{
                filter: nearLagoon
                  ? 'drop-shadow(0 0 8px rgba(56, 211, 153, 0.85))'
                  : undefined,
              }}
            />
            {nearLagoon ? (
              <>
                <rect x="517" y="361" width="6" height="6" fill="#38D399" />
                <rect x="612" y="335" width="6" height="6" fill="#F6C453" />
                <rect x="685" y="349" width="6" height="6" fill="#38D399" />
              </>
            ) : null}

            {/* Reactive Water Ripples beneath the Glass Pyramid Fountain Jets */}
            {[454, 484, 514, 540].map((cx, idx) => (
              <ellipse
                key={cx}
                cx={cx}
                cy={405 + (idx % 2) * 5}
                rx={fountainPulse ? 18 : 13}
                ry={fountainPulse ? 5.5 : 3.5}
                fill="none"
                stroke={isDay ? '#E0F4FF' : '#70B5FF'}
                strokeWidth={fountainPulse ? 2.2 : 1.5}
                opacity={nearLagoon ? 0.85 : 0.45}
                className="pixel-water-ripple"
                style={{
                  transformOrigin: `${cx}px ${405 + (idx % 2) * 5}px`,
                  animationDelay: `${idx * 0.35}s`,
                }}
              />
            ))}
          </svg>

          {/* Reactive Plaza Bollard Halos reacting to Ahmed's horizontal walk position */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
          >
            {PLAZA_BOLLARDS.map((bx) => {
              const isNear = Math.abs(walk.x - bx) < 12;
              return (
                <div
                  key={bx}
                  className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-200"
                  style={{
                    left: `${bx}%`,
                    top: bx < 20 || bx > 82 ? '78%' : '90%',
                    width: isNear ? '92px' : '54px',
                    height: isNear ? '92px' : '54px',
                    opacity: isNear ? 0.95 : isDay ? 0.12 : 0.45,
                    background:
                      'radial-gradient(circle, rgba(255,222,130,0.85) 0%, rgba(246,196,83,0.3) 42%, rgba(246,196,83,0) 72%)',
                  }}
                />
              );
            })}
          </div>

          {/* Reactive CUERT Telemetry Ping Badge */}
          <AnimatePresence>
            {fountainPulse && !panelOpen ? (
              <motion.div
                key="cuert-telemetry-toast"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="absolute z-20 pointer-events-none pixel-bezel px-3 py-2 border-[#38D399] bg-[#0c141d]/95 whitespace-nowrap"
                style={{
                  left: '58%',
                  top: '51%',
                  transform: 'translate3d(-50%, -50%, 0)',
                }}
              >
                <p className="font-pixel text-[8px] text-[#38D399]">
                  CUERT SPLINE LOCK // 60Hz
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-[#e2e8f5]">
                  CURVATURE-CONSTRAINED PATH ACTIVE
                </p>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Interactive Entrance CTA Button anchored above the glowing portal */}
          {!panelOpen ? (
            <div
              className="absolute z-20"
              style={{
                left: '26.4%',
                top: '44%',
                transform: 'translate3d(-50%, -50%, 0)',
              }}
            >
              <button
                type="button"
                onClick={handleOpenPanel}
                onMouseEnter={() => setEntranceHovered(true)}
                onMouseLeave={() => setEntranceHovered(false)}
                onFocus={() => setEntranceHovered(true)}
                onBlur={() => setEntranceHovered(false)}
                className={`min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  entranceActive
                    ? 'pixel-btn-active shadow-[0_0_22px_rgba(246,196,83,0.9)]'
                    : 'pixel-bezel pixel-btn border-[#70B5FF] text-[#fff8e7] shadow-[0_0_16px_rgba(112,181,255,0.5)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 shrink-0 pixel-led-blink ${
                    entranceActive ? 'bg-[#111521]' : 'bg-[#70B5FF]'
                  }`}
                />
                <span
                  className={
                    entranceActive ? 'text-[#111521]' : 'text-[#70B5FF]'
                  }
                >
                  <PixelDoorIcon />
                </span>
                <span className="font-pixel text-[9px] sm:text-[10px] tracking-wider leading-none">
                  ENTER HQ // EXPERIENCE
                </span>
              </button>
            </div>
          ) : null}

          {/* Ahmed walking & standing on the Smart Village plaza walkway (hidden during stage transitions) */}
          {!isTransitioning ? (
            <div
              className="absolute z-10 flex flex-col items-center gap-1.5"
              style={{
                left: `${walk.x}%`,
                bottom: '4.5%',
                transform: 'translate3d(-50%, 0, 0)',
              }}
            >
              {!panelOpen && walk.nearestHotspot ? (
                <InteractPrompt
                  label={walk.nearestHotspot.label}
                  onActivate={walk.nearestHotspot.onInteract}
                />
              ) : null}

              <button
                type="button"
                onClick={handleWaveAhmed}
                aria-label="Wave to Ahmed on the Smart Village plaza"
                title="Click Ahmed to wave · Use A/D or Arrow keys to walk"
                className="min-h-[44px] min-w-[44px] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6C453]"
              >
                <PixelCharacter
                  isWalking={walk.isWalking}
                  isWaving={ahmedWaving}
                  flipX={walk.facingLeft}
                  scalePreset="outdoor"
                />
              </button>
            </div>
          ) : null}
        </div>
      }
    >
      {/* Stage World Tag */}
      <div className="absolute top-3 left-3 z-20 pointer-events-none hidden sm:flex items-center gap-2 pixel-bezel px-3 py-2">
        <span className="font-pixel text-[9px] px-1.5 py-0.5 bg-[#70B5FF] text-[#111521]">
          WORLD 1-2
        </span>
        <span className="font-arcade text-xs text-[#fff8e7] uppercase tracking-wide">
          SMART VILLAGE // TECH PARK
        </span>
      </div>

      {/* Desktop Walk Controls Hint */}
      {!panelOpen ? (
        <div className="hidden sm:flex absolute left-4 bottom-5 z-20 pointer-events-none pixel-bezel px-2.5 py-1.5 items-center gap-2 bg-[#0f1422]/90">
          <span className="font-pixel text-[8px] text-[#F6C453]">A/D · ←/→</span>
          <span className="font-mono text-[10px] text-[#cbd5e8]">WALK</span>
          <span className="text-[#4a5572]">|</span>
          <span className="font-pixel text-[8px] text-[#38D399]">ENTER</span>
          <span className="font-mono text-[10px] text-[#cbd5e8]">INTERACT</span>
        </div>
      ) : null}

      {/* Mobile Fallback ENTER HQ Button (guaranteed reachable on portrait screens) */}
      {!panelOpen ? (
        <div className="sm:hidden absolute left-3 bottom-[122px] z-20 pointer-events-auto">
          <button
            type="button"
            onClick={handleOpenPanel}
            disabled={isTransitioning}
            className="pixel-btn-active min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-2 font-pixel text-[9px] shadow-[0_0_16px_rgba(246,196,83,0.6)]"
          >
            <PixelDoorIcon />
            <span>ENTER HQ</span>
          </button>
        </div>
      ) : null}

      {/* Glowing Left-Edge Cue: BACK TO CUFE */}
      {!panelOpen && onRetreatToCufe ? (
        <div className="absolute left-3 sm:left-5 bottom-[68px] sm:bottom-16 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={handleRetreat}
            disabled={isTransitioning}
            className="pixel-bezel pixel-btn min-h-[44px] min-w-[44px] px-3 py-2.5 flex items-center gap-2 text-[#e8e1d1] border-[#F6C453]/80 shadow-[0_0_16px_rgba(246,196,83,0.35)] hover:shadow-[0_0_24px_rgba(246,196,83,0.7)]"
          >
            <span className="text-[#F6C453]">
              <PixelArrowLeftIcon />
            </span>
            <GateIcon size={15} className="text-[#F6C453]" />
            <span className="font-pixel text-[9px] tracking-wider leading-tight">
              BACK: CUFE
            </span>
          </button>
        </div>
      ) : null}

      {/* Glowing Right-Edge Cue: NEXT: ENTER ARCADE LAB */}
      {!panelOpen ? (
        <div className="absolute right-3 sm:right-5 bottom-4 sm:bottom-6 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={handleAdvance}
            disabled={isTransitioning}
            className="pixel-bezel-warm pixel-btn min-h-[44px] min-w-[44px] px-3.5 py-2.5 flex items-center gap-2.5 text-[#fff8e7] shadow-[0_0_20px_rgba(56,211,153,0.4)] hover:shadow-[0_0_28px_rgba(246,196,83,0.8)] pixel-edge-cue-glow"
          >
            <ArcadeIcon size={16} className="text-[#38D399]" />
            <span className="font-pixel text-[9px] sm:text-[10px] tracking-wider leading-tight text-left">
              NEXT: ENTER ARCADE LAB
            </span>
            <span className="text-[#F6C453]">
              <PixelArrowRightIcon />
            </span>
          </button>
        </div>
      ) : null}

      {/* Experience Detail Panel Modal */}
      <AnimatePresence>
        {panelOpen ? (
          <motion.div
            key="sv-detail-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 pointer-events-auto bg-[#07090f]/65 flex items-center justify-center p-3 sm:p-6 pt-36 sm:pt-20"
            onClick={handleClosePanel}
          >
            <motion.section
              key="sv-detail-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="sv-panel-title"
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-3xl max-h-[82dvh] overflow-y-auto pixel-bezel-warm bg-[#101524]/95 p-4 sm:p-6 text-[#f4efe3]"
            >
              {/* Panel Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-2 border-[#2f384e]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <TerminalIcon size={15} className="text-[#70B5FF]" />
                    <span className="font-pixel text-[9px] text-[#70B5FF] tracking-wider">
                      SMART VILLAGE // ENGINEERING EXPERIENCE
                    </span>
                  </div>
                  <h2
                    id="sv-panel-title"
                    className="font-arcade text-xl sm:text-2xl text-[#fff8e7] leading-tight"
                  >
                    Industry & Autonomous Robotics
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleClosePanel}
                  className="pixel-btn min-h-[44px] min-w-[44px] px-3 flex items-center gap-2 font-pixel text-[9px] text-[#F6C453] shrink-0"
                >
                  <span>EXIT TO PLAZA</span>
                </button>
              </div>

              {/* Crisp Pixel-Bezel Role Cards */}
              <div className="mt-4 space-y-4">
                {experience.map((item) => {
                  const isOgtech = item.id === 'ogtech-intern';
                  return (
                    <article
                      key={item.id}
                      className={`p-4 ${
                        isOgtech
                          ? 'pixel-bezel-warm bg-[#141929]'
                          : 'pixel-bezel border-[#38D399]/70 bg-[#0d1322]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b-2 border-[#26304a]">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-pixel text-[9px] px-2 py-1 ${
                                isOgtech
                                  ? 'bg-[#F6C453] text-[#111521]'
                                  : 'bg-[#38D399] text-[#0c1412]'
                              }`}
                            >
                              {isOgtech
                                ? 'OGTECH SWE INTERN'
                                : 'CUERT AUTONOMOUS'}
                            </span>
                            {isOgtech && item.projectName ? (
                              <span className="font-mono text-xs px-2 py-0.5 bg-[#0c101b] border border-[#c9943d] text-[#F6C453]">
                                {item.projectName} -- 23 Screens
                              </span>
                            ) : (
                              <span className="font-mono text-xs px-2 py-0.5 bg-[#0c101b] border border-[#38D399]/60 text-[#38D399]">
                                Path Planning Team
                              </span>
                            )}
                          </div>
                          <h3 className="font-arcade text-base sm:text-lg text-[#fff8e7]">
                            {item.role}
                          </h3>
                          <p className="font-mono text-xs text-[#9aa6c1]">
                            {item.organization}
                          </p>
                        </div>

                        <span className="font-pixel text-[9px] px-2 py-1 bg-[#0b0f1a] border-2 border-[#2f3954] text-[#cbd5e8] shrink-0">
                          {item.period}
                        </span>
                      </div>

                      <p className="mt-3 font-sans text-xs sm:text-sm text-[#e2e8f5] leading-relaxed">
                        {item.summary}
                      </p>

                      {/* Highlights */}
                      <ul className="mt-3 space-y-1.5">
                        {item.highlights.map((bullet) => (
                          <li
                            key={bullet}
                            className="flex items-start gap-2.5 font-mono text-xs text-[#cbd5e8]"
                          >
                            <span
                              aria-hidden="true"
                              className={`mt-1.5 w-1.5 h-1.5 shrink-0 ${
                                isOgtech ? 'bg-[#F6C453]' : 'bg-[#38D399]'
                              }`}
                            />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>

                      {/* Stack chips */}
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {item.stack.map((tech) => (
                          <span
                            key={tech}
                            className="px-2 py-1 bg-[#0a0e18] border border-[#323e5c] font-mono text-[11px] text-[#9ec5ff]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Footer Actions */}
              <div className="mt-5 pt-4 border-t-2 border-[#2f384e] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleClosePanel}
                  className="pixel-btn min-h-[44px] min-w-[44px] px-4 font-pixel text-[10px] text-[#e8e1d1]"
                >
                  EXIT TO PLAZA
                </button>

                <button
                  type="button"
                  onClick={handleAdvance}
                  className="pixel-btn-active min-h-[44px] min-w-[44px] px-4 flex items-center gap-2 font-pixel text-[10px]"
                >
                  <ArcadeIcon size={15} className="text-[#111521]" />
                  <span>ENTER ARCADE LAB</span>
                </button>
              </div>
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </SceneViewport>
  );
}
