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
import type { CufeSky } from '../engine/stageFsm';
import {
  useStageWalkController,
  type WalkHotspot,
} from '../hooks/useStageWalkController';
import { BusIcon, GateIcon } from '../ui/PixelIcons';

export interface CufeSceneProps {
  /** Active CUFE sky plate ('sunset' default or 'sky-blue') */
  cufeSky: CufeSky;
  /** Enables wireframe debug overlay */
  showWireframes?: boolean;
  /** Disables interaction while a stage transition is running */
  isTransitioning?: boolean;
  /** Triggers the microbus transition to Stage 2 (Smart Village) */
  onAdvanceToSmartVillage: () => void;
  /** Optional hook notified when the CUFE Detail Panel opens/closes */
  onPanelOpenChange?: (open: boolean) => void;
}

// Polygon over the top (last) floor of the tallest building on the right (Computer Engineering Dept)
// Mapped in 16:9 artwork coordinates (viewBox 0 0 1000 562.5)
const TOP_FLOOR_POLYGON = '665,222 998,28 998,88 726,228';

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

function PixelTrophyIcon() {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0 pixelated text-[#F6C453]"
    >
      <rect x="4" y="2" width="8" height="2" />
      <rect x="2" y="3" width="2" height="4" />
      <rect x="12" y="3" width="2" height="4" />
      <rect x="4" y="4" width="8" height="4" />
      <rect x="5" y="8" width="6" height="2" />
      <rect x="7" y="10" width="2" height="2" />
      <rect x="4" y="12" width="8" height="2" />
    </svg>
  );
}

export function CufeScene({
  cufeSky,
  showWireframes = false,
  isTransitioning = false,
  onAdvanceToSmartVillage,
  onPanelOpenChange,
}: CufeSceneProps) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [beaconHovered, setBeaconHovered] = useState(false);
  const [ahmedWaving, setAhmedWaving] = useState(false);
  const [obeliskPing, setObeliskPing] = useState(false);

  const waveTimerRef = useRef<number | null>(null);
  const obeliskTimerRef = useRef<number | null>(null);

  const { education, courses } = PORTFOLIO_DATA;

  useEffect(() => {
    onPanelOpenChange?.(panelOpen);
  }, [panelOpen, onPanelOpenChange]);

  useEffect(() => {
    return () => {
      if (waveTimerRef.current !== null) {
        window.clearTimeout(waveTimerRef.current);
      }
      if (obeliskTimerRef.current !== null) {
        window.clearTimeout(obeliskTimerRef.current);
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
    onAdvanceToSmartVillage();
  }, [isTransitioning, onAdvanceToSmartVillage]);

  const handleWaveAhmed = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playCoin();
    setAhmedWaving(true);
    if (waveTimerRef.current !== null) {
      window.clearTimeout(waveTimerRef.current);
    }
    waveTimerRef.current = window.setTimeout(() => setAhmedWaving(false), 1200);
  }, [isTransitioning]);

  const handlePingObelisk = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playCoin();
    setObeliskPing(true);
    if (obeliskTimerRef.current !== null) {
      window.clearTimeout(obeliskTimerRef.current);
    }
    obeliskTimerRef.current = window.setTimeout(() => {
      setObeliskPing(false);
    }, 2400);
  }, [isTransitioning]);

  const hotspots = useMemo<readonly WalkHotspot[]>(
    () => [
      {
        id: 'obelisk',
        x: 48,
        radius: 10,
        label: "DEAN'S LIST PLAQUE",
        onInteract: handlePingObelisk,
      },
      {
        id: 'cufe-dept',
        x: 74,
        radius: 14,
        label: 'ENTER COMP. ENG',
        onInteract: handleOpenPanel,
      },
      {
        id: 'microbus-stop',
        x: 88,
        radius: 6,
        label: 'RIDE MICROBUS',
        onInteract: handleAdvance,
      },
    ],
    [handlePingObelisk, handleOpenPanel, handleAdvance]
  );

  const walk = useStageWalkController({
    initialX: 34,
    minX: 14,
    maxX: 88,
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

  const nearLeftLamp = Math.abs(walk.x - 23.2) < 12;
  const nearRightLamp = Math.abs(walk.x - 66.2) < 12;
  const nearObelisk = Math.abs(walk.x - 48) < 11;
  const nearDept = walk.nearestHotspot?.id === 'cufe-dept';
  const beaconActive = beaconHovered || panelOpen || nearDept;

  const camera: CameraTransform = panelOpen
    ? {
        scale: 1.38,
        xPercent: -6,
        yPercent: 5,
        originX: '86%',
        originY: '20%',
      }
    : beaconHovered
      ? {
          scale: 1.05,
          xPercent: -1,
          yPercent: 0.8,
          originX: '86%',
          originY: '20%',
        }
      : {
          scale: 1,
          xPercent: 0,
          yPercent: 0,
          originX: '86%',
          originY: '20%',
        };

  return (
    <SceneViewport
      darkPlateSrc="/assets/cufe-sunset.webp"
      lightPlateSrc="/assets/cufe-sky.webp"
      isLightMode={cufeSky === 'sky-blue'}
      atmosphere={cufeSky === 'sunset' ? 'sunset' : 'day'}
      showWireframes={showWireframes}
      sceneLabel="01 // CUFE COURTYARD"
      camera={camera}
      stageOverlay={
        <div className="relative w-full h-full">
          {/* Reactive World Props: Courtyard Lamps & Obelisk Honor Aura */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
          >
            {/* Left Courtyard Streetlamp Halo (brightens as Ahmed walks near) */}
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
              style={{
                left: '23.2%',
                top: '62.5%',
                width: nearLeftLamp ? '110px' : '64px',
                height: nearLeftLamp ? '110px' : '64px',
                opacity: nearLeftLamp
                  ? 0.95
                  : cufeSky === 'sunset'
                    ? 0.5
                    : 0.2,
                background:
                  'radial-gradient(circle, rgba(255,232,148,0.85) 0%, rgba(246,196,83,0.35) 38%, rgba(246,196,83,0) 72%)',
              }}
            />

            {/* Right Courtyard Streetlamp Halo */}
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
              style={{
                left: '66.2%',
                top: '62.5%',
                width: nearRightLamp ? '110px' : '64px',
                height: nearRightLamp ? '110px' : '64px',
                opacity: nearRightLamp
                  ? 0.95
                  : cufeSky === 'sunset'
                    ? 0.5
                    : 0.2,
                background:
                  'radial-gradient(circle, rgba(255,232,148,0.85) 0%, rgba(246,196,83,0.35) 38%, rgba(246,196,83,0) 72%)',
              }}
            />

            {/* CUFE Obelisk Honor Shimmer */}
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
              style={{
                left: '48.2%',
                top: '56%',
                width: nearObelisk || obeliskPing ? '140px' : '72px',
                height: nearObelisk || obeliskPing ? '220px' : '150px',
                opacity: obeliskPing ? 0.9 : nearObelisk ? 0.55 : 0.14,
                background:
                  'radial-gradient(ellipse, rgba(255,224,130,0.62) 0%, rgba(246,196,83,0.18) 45%, rgba(246,196,83,0) 74%)',
              }}
            />
          </div>

          {/* Reactive Obelisk Honor Toast on Interact */}
          <AnimatePresence>
            {obeliskPing && !panelOpen ? (
              <motion.div
                key="obelisk-honor-toast"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="absolute z-20 pointer-events-none pixel-bezel-warm px-3 py-2 flex items-center gap-2 whitespace-nowrap bg-[#111624]/95"
                style={{
                  left: '48.2%',
                  top: '29%',
                  transform: 'translate3d(-50%, -50%, 0)',
                }}
              >
                <PixelTrophyIcon />
                <div className="flex flex-col">
                  <span className="font-pixel text-[8px] text-[#F6C453]">
                    {education.recognition.title.toUpperCase()}
                  </span>
                  <span className="font-mono text-[10px] text-[#fff8e7]">
                    {education.recognition.rank} ({education.recognition.date})
                  </span>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Interactive Glowing Polygon Hotspot: Top Floor of Tallest Right Building */}
          <svg
            viewBox="0 0 1000 562.5"
            preserveAspectRatio="none"
            shapeRendering="crispEdges"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {/* Outer warm amber beacon halo */}
            <polygon
              points={TOP_FLOOR_POLYGON}
              fill={
                beaconActive
                  ? 'rgba(255, 212, 92, 0.42)'
                  : 'rgba(246, 196, 83, 0.22)'
              }
              stroke={beaconActive ? '#FFF1B8' : '#F6C453'}
              strokeWidth={beaconActive ? 4 : 2.5}
              className="pointer-events-auto cursor-pointer transition-all duration-200 pixel-beacon-pulse"
              style={{
                filter: beaconActive
                  ? 'drop-shadow(0 0 18px rgba(255, 212, 92, 1))'
                  : 'drop-shadow(0 0 9px rgba(246, 196, 83, 0.8))',
              }}
              role="button"
              tabIndex={panelOpen ? -1 : 0}
              aria-label="Enter CUFE Computer Engineering Department top floor"
              onMouseEnter={() => setBeaconHovered(true)}
              onMouseLeave={() => setBeaconHovered(false)}
              onFocus={() => setBeaconHovered(true)}
              onBlur={() => setBeaconHovered(false)}
              onClick={handleOpenPanel}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleOpenPanel();
                }
              }}
            />

            {/* Stepped pixel connector line from top-floor beacon down to CTA button */}
            {!panelOpen ? (
              <polyline
                points="815,174 815,212 790,212"
                fill="none"
                stroke={beaconActive ? '#FFF1B8' : '#F6C453'}
                strokeWidth="2.5"
                strokeDasharray="6 4"
                opacity={beaconActive ? 1 : 0.85}
              />
            ) : null}
          </svg>

          {/* Interactive "ENTER CUFE / COMP. ENG" Button anchored near Top Floor */}
          {!panelOpen ? (
            <div
              className="absolute z-20"
              style={{
                left: '79%',
                top: '37.5%',
                transform: 'translate3d(-50%, -50%, 0)',
              }}
            >
              <button
                type="button"
                onClick={handleOpenPanel}
                onMouseEnter={() => setBeaconHovered(true)}
                onMouseLeave={() => setBeaconHovered(false)}
                onFocus={() => setBeaconHovered(true)}
                onBlur={() => setBeaconHovered(false)}
                className={`min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  beaconActive
                    ? 'pixel-btn-active shadow-[0_0_22px_rgba(246,196,83,0.9)]'
                    : 'pixel-bezel-warm pixel-btn text-[#fff8e7] shadow-[0_0_14px_rgba(246,196,83,0.55)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 shrink-0 pixel-led-blink ${
                    beaconActive ? 'bg-[#111521]' : 'bg-[#F6C453]'
                  }`}
                />
                <GateIcon
                  size={15}
                  className={beaconActive ? 'text-[#111521]' : 'text-[#F6C453]'}
                />
                <span className="font-pixel text-[9px] sm:text-[10px] tracking-wider leading-none">
                  ENTER CUFE / COMP. ENG
                </span>
              </button>
            </div>
          ) : null}

          {/* Ahmed walking & standing on the CUFE courtyard walkway (hidden during stage transitions) */}
          {!isTransitioning ? (
            <div
              className="absolute z-10 flex flex-col items-center gap-1.5"
              style={{
                left: `${walk.x}%`,
                bottom: '5.5%',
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
                aria-label="Wave to Ahmed in the CUFE courtyard"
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
        <span className="font-pixel text-[9px] px-1.5 py-0.5 bg-[#F6C453] text-[#111521]">
          WORLD 1-1
        </span>
        <span className="font-arcade text-xs text-[#fff8e7] uppercase tracking-wide">
          CAIRO UNIVERSITY // CUFE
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

      {/* Mobile Fallback ENTER Button (guaranteed visible inside portrait viewport) */}
      {!panelOpen ? (
        <div className="sm:hidden absolute left-3 bottom-[68px] z-20 pointer-events-auto">
          <button
            type="button"
            onClick={handleOpenPanel}
            disabled={isTransitioning}
            className="pixel-btn-active min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-2 font-pixel text-[9px] shadow-[0_0_16px_rgba(246,196,83,0.6)]"
          >
            <GateIcon size={15} className="text-[#111521]" />
            <span>ENTER CUFE</span>
          </button>
        </div>
      ) : null}

      {/* Glowing Right-Edge Cue: NEXT: RIDE MICROBUS TO SMART VILLAGE */}
      {!panelOpen ? (
        <div className="absolute right-3 sm:right-5 bottom-4 sm:bottom-6 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={handleAdvance}
            disabled={isTransitioning}
            className="pixel-bezel-warm pixel-btn min-h-[44px] min-w-[44px] px-3.5 py-2.5 flex items-center gap-2.5 text-[#fff8e7] shadow-[0_0_20px_rgba(246,196,83,0.45)] hover:shadow-[0_0_28px_rgba(246,196,83,0.85)] pixel-edge-cue-glow"
          >
            <BusIcon size={16} className="text-[#F6C453]" />
            <span className="font-pixel text-[9px] sm:text-[10px] tracking-wider leading-tight text-left">
              NEXT: RIDE MICROBUS TO SMART VILLAGE
            </span>
            <span className="text-[#F6C453]">
              <PixelArrowRightIcon />
            </span>
          </button>
        </div>
      ) : null}

      {/* CUFE Detail Panel Modal */}
      <AnimatePresence>
        {panelOpen ? (
          <motion.div
            key="cufe-detail-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 pointer-events-auto bg-[#07090f]/60 flex items-center justify-center p-3 sm:p-6 pt-36 sm:pt-20"
            onClick={handleClosePanel}
          >
            <motion.section
              key="cufe-detail-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cufe-panel-title"
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-3xl max-h-[82dvh] overflow-y-auto pixel-bezel-warm bg-[#111624]/95 p-4 sm:p-6 text-[#f4efe3]"
            >
              {/* Panel Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-2 border-[#2f384e]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <GateIcon size={16} className="text-[#F6C453]" />
                    <span className="font-pixel text-[9px] text-[#F6C453] tracking-wider">
                      TOP FLOOR // COMPUTER ENGINEERING DEPT.
                    </span>
                  </div>
                  <h2
                    id="cufe-panel-title"
                    className="font-arcade text-xl sm:text-2xl text-[#fff8e7] leading-tight"
                  >
                    {education.institution}
                  </h2>
                  <p className="font-mono text-xs text-[#9aa6c1]">
                    {education.degree} | {education.period}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleClosePanel}
                  className="pixel-btn min-h-[44px] min-w-[44px] px-3 flex items-center gap-2 font-pixel text-[9px] text-[#F6C453] shrink-0"
                >
                  <span>EXIT TO COURTYARD</span>
                </button>
              </div>

              {/* Dean's List & Degree Summary */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="pixel-bezel bg-[#0c101b] p-3.5">
                  <p className="font-pixel text-[9px] text-[#70B5FF]">
                    DEGREE TRACK
                  </p>
                  <p className="mt-1.5 font-arcade text-base text-[#fff8e7]">
                    {education.degree}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#9aa6c1]">
                    {education.shortName} // {education.period}
                  </p>
                </div>

                <div className="pixel-bezel-warm bg-[#18151d] p-3.5">
                  <div className="flex items-center gap-2">
                    <PixelTrophyIcon />
                    <p className="font-pixel text-[9px] text-[#F6C453]">
                      ACADEMIC HONOR
                    </p>
                  </div>
                  <p className="mt-1.5 font-arcade text-base text-[#fff8e7]">
                    {education.recognition.title}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#F6C453] font-semibold">
                    {education.recognition.rank} ({education.recognition.date})
                  </p>
                </div>
              </div>

              {/* Core Coursework */}
              <div className="mt-5">
                <h3 className="font-pixel text-[10px] text-[#38D399] tracking-wider mb-2.5">
                  CORE COURSEWORK
                </h3>
                <div className="flex flex-wrap gap-2">
                  {education.coursework.map((item) => (
                    <span
                      key={item}
                      className="px-2.5 py-1.5 bg-[#0c101b] border-2 border-[#2d3750] font-mono text-xs text-[#e2e8f5]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              {/* 4 Courses & Certifications */}
              <div className="mt-5">
                <h3 className="font-pixel text-[10px] text-[#F6C453] tracking-wider mb-2.5">
                  COURSES & PROGRAMS (4)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {courses.map((course) => (
                    <div
                      key={course.id}
                      className="pixel-bezel bg-[#0c101b] p-3 flex flex-col justify-between gap-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-arcade text-sm text-[#fff8e7] leading-snug">
                          {course.title}
                        </p>
                        <span className="font-pixel text-[8px] px-1.5 py-1 bg-[#1e263c] border border-[#3a4768] text-[#F6C453] shrink-0">
                          {course.year}
                        </span>
                      </div>
                      <p className="font-mono text-xs text-[#70B5FF]">
                        {course.provider}
                      </p>
                      {course.detail ? (
                        <p className="font-mono text-[11px] text-[#9aa6c1]">
                          {course.detail}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="mt-5 pt-4 border-t-2 border-[#2f384e] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleClosePanel}
                  className="pixel-btn min-h-[44px] min-w-[44px] px-4 font-pixel text-[10px] text-[#e8e1d1]"
                >
                  EXIT TO COURTYARD
                </button>

                <button
                  type="button"
                  onClick={handleAdvance}
                  className="pixel-btn-active min-h-[44px] min-w-[44px] px-4 flex items-center gap-2 font-pixel text-[10px]"
                >
                  <BusIcon size={15} className="text-[#111521]" />
                  <span>RIDE MICROBUS TO SMART VILLAGE</span>
                </button>
              </div>
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </SceneViewport>
  );
}
