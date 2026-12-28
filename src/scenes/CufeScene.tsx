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
  /** Optional hook notified when the 7th-floor corridor mode opens/closes */
  onPanelOpenChange?: (open: boolean) => void;
}

type DepartmentRoom = 'courses' | 'university' | 'deans-list';

// Polygon over the top (last) floor of the tallest building on the right (Computer Engineering Dept)
// Mapped in 16:9 artwork coordinates (viewBox 0 0 1000 562.5)
const TOP_FLOOR_POLYGON = '665,222 998,28 998,88 726,228';

// 7th floor corridor asset path (1344x756 pixel-art hallway plate)
const CORRIDOR_PLATE_SRC = '/assets/cufe-7th-floor.webp';
const ZOOM_TRANSITION_MS = 420;

// Persistent preload cache so the 7th-floor plate swaps instantaneously
let corridorPreloadedImg: HTMLImageElement | null = null;

interface CorridorLandmarkSpec {
  readonly id: string;
  readonly room: DepartmentRoom;
  readonly title: string;
  readonly badgeLabel: string;
  readonly shortLabel: string;
  readonly walkX: number;
  readonly svgRect: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  readonly tagPos: {
    readonly leftPct: number;
    readonly topPct: number;
  };
}

const CORRIDOR_LANDMARKS: readonly CorridorLandmarkSpec[] = [
  {
    id: 'corridor-courses',
    room: 'courses',
    title: 'COURSES & PROGRAMS (4)',
    badgeLabel: 'COURSES (4)',
    shortLabel: 'COURSES',
    walkX: 22,
    svgRect: { x: 2, y: 185, width: 122, height: 293 },
    tagPos: { leftPct: 16, topPct: 28 },
  },
  {
    id: 'corridor-lab',
    room: 'university',
    title: 'B.SC. COMP. ENG & COURSEWORK',
    badgeLabel: 'COMP. ENG LAB',
    shortLabel: 'UNI LAB',
    walkX: 50,
    svgRect: { x: 440, y: 256, width: 120, height: 106 },
    tagPos: { leftPct: 50, topPct: 36 },
  },
  {
    id: 'corridor-honor',
    room: 'deans-list',
    title: "DEAN'S LIST // TOP 60/2,000",
    badgeLabel: "DEAN'S LIST // TOP 60",
    shortLabel: "DEAN'S LIST",
    walkX: 72,
    svgRect: { x: 616, y: 254, width: 59, height: 182 },
    tagPos: { leftPct: 75, topPct: 47 },
  },
] as const;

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

function PixelTrophyIcon({ className = 'text-[#F6C453]' }: { className?: string }) {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`shrink-0 pixelated ${className}`.trim()}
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

function PixelBoardIcon({ className = 'text-[#2bb65d]' }: { className?: string }) {
  return (
    <svg
      width={15}
      height={15}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`shrink-0 pixelated ${className}`.trim()}
    >
      <rect x="1" y="2" width="14" height="2" />
      <rect x="1" y="12" width="14" height="2" />
      <rect x="1" y="4" width="2" height="8" />
      <rect x="13" y="4" width="2" height="8" />
      <rect x="4" y="5" width="3" height="3" />
      <rect x="9" y="5" width="3" height="2" />
      <rect x="4" y="9" width="8" height="2" />
    </svg>
  );
}

function PixelDoorIcon({ className = 'text-[#2bb65d]' }: { className?: string }) {
  return (
    <svg
      width={15}
      height={15}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`shrink-0 pixelated ${className}`.trim()}
    >
      <rect x="3" y="1" width="10" height="2" />
      <rect x="3" y="3" width="2" height="11" />
      <rect x="11" y="3" width="2" height="11" />
      <rect x="5" y="4" width="6" height="3" opacity="0.55" />
      <rect x="9" y="8" width="2" height="2" />
      <rect x="2" y="14" width="12" height="1" />
    </svg>
  );
}

function PixelBackIcon() {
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

function PixelCloseIcon() {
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
      <rect x="3" y="3" width="2" height="2" />
      <rect x="11" y="3" width="2" height="2" />
      <rect x="5" y="5" width="2" height="2" />
      <rect x="9" y="5" width="2" height="2" />
      <rect x="7" y="7" width="2" height="2" />
      <rect x="5" y="9" width="2" height="2" />
      <rect x="9" y="9" width="2" height="2" />
      <rect x="3" y="11" width="2" height="2" />
      <rect x="11" y="11" width="2" height="2" />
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
  const [inCorridor, setInCorridor] = useState(false);
  const [enteringCorridor, setEnteringCorridor] = useState(false);
  const [corridorFlash, setCorridorFlash] = useState(false);
  const [activeRoom, setActiveRoom] = useState<DepartmentRoom | null>(null);
  const [hoveredLandmark, setHoveredLandmark] = useState<string | null>(null);
  const [beaconHovered, setBeaconHovered] = useState(false);
  const [ahmedWaving, setAhmedWaving] = useState(false);
  const [obeliskPing, setObeliskPing] = useState(false);

  const waveTimerRef = useRef<number | null>(null);
  const obeliskTimerRef = useRef<number | null>(null);
  const zoomTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const { education, courses } = PORTFOLIO_DATA;

  // Preload 7th-floor corridor plate on mount for instantaneous swap
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!corridorPreloadedImg) {
      const img = new Image();
      img.decoding = 'async';
      img.src = CORRIDOR_PLATE_SRC;
      if (typeof img.decode === 'function') {
        void img.decode().catch(() => {});
      }
      corridorPreloadedImg = img;
    }
  }, []);

  // Notify parent when exploring the 7th floor so wheel/stage shortcuts pause cleanly
  useEffect(() => {
    onPanelOpenChange?.(inCorridor);
  }, [inCorridor, onPanelOpenChange]);

  useEffect(() => {
    return () => {
      if (waveTimerRef.current !== null) {
        window.clearTimeout(waveTimerRef.current);
      }
      if (obeliskTimerRef.current !== null) {
        window.clearTimeout(obeliskTimerRef.current);
      }
      if (zoomTimerRef.current !== null) {
        window.clearTimeout(zoomTimerRef.current);
      }
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const handleEnterTopFloor = useCallback(() => {
    if (isTransitioning || enteringCorridor || inCorridor) return;
    audioEngine.playSelect();
    setBeaconHovered(false);
    setEnteringCorridor(true);

    if (zoomTimerRef.current !== null) {
      window.clearTimeout(zoomTimerRef.current);
    }
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }

    zoomTimerRef.current = window.setTimeout(() => {
      setCorridorFlash(true);
      setInCorridor(true);
      setEnteringCorridor(false);
      setActiveRoom(null);
      flashTimerRef.current = window.setTimeout(() => {
        setCorridorFlash(false);
      }, 220);
    }, ZOOM_TRANSITION_MS);
  }, [isTransitioning, enteringCorridor, inCorridor]);

  const handleExitCorridor = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playSelect();
    setActiveRoom(null);
    setHoveredLandmark(null);
    setInCorridor(false);
  }, [isTransitioning]);

  const handleOpenRoom = useCallback(
    (room: DepartmentRoom) => {
      if (isTransitioning) return;
      audioEngine.playSelect();
      setActiveRoom(room);
    },
    [isTransitioning]
  );

  const handleCloseRoom = useCallback(() => {
    audioEngine.playSelect();
    setActiveRoom(null);
  }, []);

  const handleAdvance = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playSelect();
    setActiveRoom(null);
    setInCorridor(false);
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

  const courtyardHotspots = useMemo<readonly WalkHotspot[]>(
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
        onInteract: handleEnterTopFloor,
      },
      {
        id: 'microbus-stop',
        x: 88,
        radius: 6,
        label: 'RIDE MICROBUS',
        onInteract: handleAdvance,
      },
    ],
    [handlePingObelisk, handleEnterTopFloor, handleAdvance]
  );

  const corridorHotspots = useMemo<readonly WalkHotspot[]>(
    () => [
      {
        id: 'corridor-courses',
        x: 22,
        radius: 10,
        label: 'COURSES BOARD (4)',
        onInteract: () => handleOpenRoom('courses'),
      },
      {
        id: 'corridor-lab',
        x: 50,
        radius: 10,
        label: 'COMP. ENG LAB',
        onInteract: () => handleOpenRoom('university'),
      },
      {
        id: 'corridor-honor',
        x: 72,
        radius: 10,
        label: "DEAN'S LIST BANNER",
        onInteract: () => handleOpenRoom('deans-list'),
      },
    ],
    [handleOpenRoom]
  );

  const courtyardWalk = useStageWalkController({
    initialX: 34,
    minX: 14,
    maxX: 88,
    enabled: !inCorridor && !enteringCorridor && !isTransitioning,
    hotspots: courtyardHotspots,
  });

  const corridorWalk = useStageWalkController({
    initialX: 44,
    minX: 18,
    maxX: 82,
    enabled: inCorridor && activeRoom === null && !isTransitioning,
    hotspots: corridorHotspots,
  });

  const handleSelectLandmark = useCallback(
    (landmark: CorridorLandmarkSpec) => {
      corridorWalk.walkTo(landmark.walkX);
      handleOpenRoom(landmark.room);
    },
    [corridorWalk, handleOpenRoom]
  );

  const handleStageFloorClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (isTransitioning || enteringCorridor || activeRoom !== null) return;
      const target = event.target as HTMLElement | null;
      if (
        event.target !== event.currentTarget &&
        target?.closest('button, a, [role="button"], input, textarea, select')
      ) {
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((event.clientX - rect.left) / rect.width) * 100;
      if (inCorridor) {
        corridorWalk.walkTo(pct);
      } else {
        courtyardWalk.walkTo(pct);
      }
    },
    [
      isTransitioning,
      enteringCorridor,
      activeRoom,
      inCorridor,
      corridorWalk,
      courtyardWalk,
    ]
  );

  // ESC closes open room view first, or exits back to courtyard if no room is open
  useEffect(() => {
    if (!inCorridor) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (activeRoom !== null) {
        handleCloseRoom();
      } else {
        handleExitCorridor();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inCorridor, activeRoom, handleCloseRoom, handleExitCorridor]);

  const nearLeftLamp = Math.abs(courtyardWalk.x - 23.2) < 12;
  const nearRightLamp = Math.abs(courtyardWalk.x - 66.2) < 12;
  const nearObelisk = Math.abs(courtyardWalk.x - 48) < 11;
  const nearDept = courtyardWalk.nearestHotspot?.id === 'cufe-dept';
  const beaconActive = beaconHovered || enteringCorridor || nearDept;

  const camera: CameraTransform = inCorridor
    ? {
        scale: 1,
        xPercent: 0,
        yPercent: 0,
        originX: '50%',
        originY: '50%',
      }
    : enteringCorridor
      ? {
          scale: 1.58,
          xPercent: 0,
          yPercent: 0,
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
      darkPlateSrc={inCorridor ? CORRIDOR_PLATE_SRC : '/assets/cufe-sunset.webp'}
      lightPlateSrc={inCorridor ? CORRIDOR_PLATE_SRC : '/assets/cufe-sky.webp'}
      isLightMode={!inCorridor && cufeSky === 'sky-blue'}
      atmosphere={inCorridor ? 'day' : cufeSky === 'sunset' ? 'sunset' : 'day'}
      showWireframes={showWireframes}
      sceneLabel={inCorridor ? '01B // CUFE 7TH FLOOR' : '01 // CUFE COURTYARD'}
      camera={camera}
      stageOverlay={
        inCorridor ? (
          <div
            onClick={handleStageFloorClick}
            className="relative w-full h-full cursor-pointer"
          >
            {/* Overhead Fluorescent Ceiling Shimmer & Terrazzo Sheen */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
            >
              <div
                className="absolute -translate-x-1/2 pixel-beacon-pulse"
                style={{
                  left: '50%',
                  top: '5.5%',
                  width: '28%',
                  height: '12%',
                  background:
                    'radial-gradient(ellipse, rgba(235,255,244,0.42) 0%, rgba(43,182,93,0.12) 48%, rgba(43,182,93,0) 76%)',
                }}
              />
              <div
                className="absolute -translate-x-1/2 pixel-beacon-pulse"
                style={{
                  left: '50%',
                  top: '18%',
                  width: '18%',
                  height: '10%',
                  animationDelay: '-0.9s',
                  background:
                    'radial-gradient(ellipse, rgba(230,255,242,0.34) 0%, rgba(246,196,83,0.08) 52%, rgba(246,196,83,0) 78%)',
                }}
              />
              <div
                className="absolute inset-x-[16%] bottom-[2%] h-[16%] opacity-40"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255,246,214,0) 0%, rgba(255,246,214,0.14) 55%, rgba(43,182,93,0.06) 100%)',
                }}
              />
            </div>

            {/* 3 Interactive Glowing Hotspot Polygons over Real 7th Floor Landmarks */}
            <svg
              viewBox="0 0 1000 562.5"
              preserveAspectRatio="none"
              shapeRendering="crispEdges"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              {CORRIDOR_LANDMARKS.map((landmark) => {
                const isNear = corridorWalk.nearestHotspot?.id === landmark.id;
                const isHovered = hoveredLandmark === landmark.id;
                const isSelected = activeRoom === landmark.room;
                const active = isNear || isHovered || isSelected;

                return (
                  <rect
                    key={landmark.id}
                    x={landmark.svgRect.x}
                    y={landmark.svgRect.y}
                    width={landmark.svgRect.width}
                    height={landmark.svgRect.height}
                    fill={
                      active
                        ? 'rgba(43, 182, 93, 0.26)'
                        : 'rgba(246, 196, 83, 0.08)'
                    }
                    stroke={active ? '#F6C453' : '#2bb65d'}
                    strokeWidth={active ? 3.5 : 2}
                    strokeDasharray={active ? undefined : '8 5'}
                    className="pointer-events-auto cursor-pointer transition-all duration-200 pixel-beacon-pulse"
                    style={{
                      filter: active
                        ? 'drop-shadow(0 0 14px rgba(246, 196, 83, 0.9))'
                        : 'drop-shadow(0 0 6px rgba(43, 182, 93, 0.65))',
                    }}
                    role="button"
                    tabIndex={activeRoom !== null ? -1 : 0}
                    aria-label={landmark.title}
                    onMouseEnter={() => setHoveredLandmark(landmark.id)}
                    onMouseLeave={() => setHoveredLandmark(null)}
                    onFocus={() => setHoveredLandmark(landmark.id)}
                    onBlur={() => setHoveredLandmark(null)}
                    onClick={() => handleSelectLandmark(landmark)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleSelectLandmark(landmark);
                      }
                    }}
                  />
                );
              })}
            </svg>

            {/* Floating Landmark Badges over 16:9 Scene (hidden when a room view is open) */}
            {activeRoom === null
              ? CORRIDOR_LANDMARKS.map((landmark) => {
                  const isNear = corridorWalk.nearestHotspot?.id === landmark.id;
                  const isHovered = hoveredLandmark === landmark.id;
                  const active = isNear || isHovered;

                  return (
                    <div
                      key={`${landmark.id}-tag`}
                      className="hidden sm:block absolute z-20"
                      style={{
                        left: `${landmark.tagPos.leftPct}%`,
                        top: `${landmark.tagPos.topPct}%`,
                        transform: 'translate3d(-50%, -50%, 0)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectLandmark(landmark)}
                        onMouseEnter={() => setHoveredLandmark(landmark.id)}
                        onMouseLeave={() => setHoveredLandmark(null)}
                        className={`min-h-[44px] min-w-[44px] px-2.5 py-1.5 flex items-center gap-1.5 whitespace-nowrap cursor-pointer border-2 transition-all duration-150 ${
                          active
                            ? 'bg-[#12261c]/95 border-[#F6C453] text-[#fff8e7] shadow-[0_0_18px_rgba(246,196,83,0.75)]'
                            : 'bg-[#0e1613]/90 border-[#2bb65d] text-[#d8f3e3] shadow-[0_0_10px_rgba(43,182,93,0.45)]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 shrink-0 pixel-led-blink ${
                            active ? 'bg-[#F6C453]' : 'bg-[#2bb65d]'
                          }`}
                        />
                        {landmark.room === 'courses' ? (
                          <PixelBoardIcon
                            className={active ? 'text-[#F6C453]' : 'text-[#2bb65d]'}
                          />
                        ) : landmark.room === 'university' ? (
                          <PixelDoorIcon
                            className={active ? 'text-[#F6C453]' : 'text-[#2bb65d]'}
                          />
                        ) : (
                          <PixelTrophyIcon
                            className={active ? 'text-[#F6C453]' : 'text-[#2bb65d]'}
                          />
                        )}
                        <span className="font-pixel text-[8px] tracking-wider leading-none">
                          {landmark.badgeLabel}
                        </span>
                      </button>
                    </div>
                  );
                })
              : null}

            {/* Ahmed walking along the 7th floor terrazzo walkway */}
            {!isTransitioning ? (
              <div
                className="absolute z-10 flex flex-col items-center gap-1.5"
                style={{
                  left: `${corridorWalk.x}%`,
                  bottom: '7.5%',
                  transform: 'translate3d(-50%, 0, 0)',
                }}
              >
                {activeRoom === null && corridorWalk.nearestHotspot ? (
                  <InteractPrompt
                    label={corridorWalk.nearestHotspot.label}
                    onActivate={corridorWalk.nearestHotspot.onInteract}
                  />
                ) : null}

                <button
                  type="button"
                  onClick={handleWaveAhmed}
                  aria-label="Wave to Ahmed in the CUFE 7th floor corridor"
                  title="Click Ahmed to wave | Use A/D or Arrow keys to walk"
                  className="min-h-[44px] min-w-[44px] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6C453]"
                >
                  <PixelCharacter
                    isWalking={corridorWalk.isWalking}
                    isWaving={ahmedWaving}
                    flipX={corridorWalk.facingLeft}
                    scalePreset="indoor"
                    physics={corridorWalk}
                  />
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <div
            onClick={handleStageFloorClick}
            className="relative w-full h-full cursor-pointer"
          >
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
              {obeliskPing && !enteringCorridor ? (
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
                tabIndex={enteringCorridor ? -1 : 0}
                aria-label="Enter CUFE Computer Engineering Department top floor"
                onMouseEnter={() => setBeaconHovered(true)}
                onMouseLeave={() => setBeaconHovered(false)}
                onFocus={() => setBeaconHovered(true)}
                onBlur={() => setBeaconHovered(false)}
                onClick={handleEnterTopFloor}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handleEnterTopFloor();
                  }
                }}
              />

              {/* Stepped pixel connector line from top-floor beacon down to CTA button */}
              {!enteringCorridor ? (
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
            {!enteringCorridor ? (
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
                  onClick={handleEnterTopFloor}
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

            {/* Ahmed walking & standing on the CUFE courtyard walkway */}
            {!isTransitioning ? (
              <div
                className="absolute z-10 flex flex-col items-center gap-1.5"
                style={{
                  left: `${courtyardWalk.x}%`,
                  bottom: '5.5%',
                  transform: 'translate3d(-50%, 0, 0)',
                }}
              >
                {!enteringCorridor && courtyardWalk.nearestHotspot ? (
                  <InteractPrompt
                    label={courtyardWalk.nearestHotspot.label}
                    onActivate={courtyardWalk.nearestHotspot.onInteract}
                  />
                ) : null}

                <button
                  type="button"
                  onClick={handleWaveAhmed}
                  aria-label="Wave to Ahmed in the CUFE courtyard"
                  title="Click Ahmed to wave | Use A/D or Arrow keys to walk"
                  className="min-h-[44px] min-w-[44px] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6C453]"
                >
                  <PixelCharacter
                    isWalking={courtyardWalk.isWalking}
                    isWaving={ahmedWaving}
                    flipX={courtyardWalk.facingLeft}
                    scalePreset="outdoor"
                    physics={courtyardWalk}
                  />
                </button>
              </div>
            ) : null}
          </div>
        )
      }
    >
      {/* Crisp Transition Flash when entering 7th-floor corridor */}
      <AnimatePresence>
        {corridorFlash ? (
          <motion.div
            key="corridor-entry-flash"
            initial={{ opacity: 0.85 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            aria-hidden="true"
            className="fixed inset-0 z-30 pointer-events-none bg-[#0b130f]"
          />
        ) : null}
      </AnimatePresence>

      {/* Stage World Tag */}
      {inCorridor ? (
        <div
          className="absolute top-[138px] left-2 sm:top-3 sm:left-3 z-20 pointer-events-none flex items-center gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#0c1411]/95 border-2 border-[#2bb65d] shadow-[inset_2px_2px_0_rgba(43,182,93,0.2),4px_4px_0_#07090f]"
        >
          <span className="font-pixel text-[8px] sm:text-[9px] px-1.5 py-0.5 bg-[#2bb65d] text-[#08120c]">
            WORLD 1-1
          </span>
          <span className="font-arcade text-[11px] sm:text-xs text-[#F6C453] uppercase tracking-wide">
            COMP. ENG 7TH FLOOR
          </span>
        </div>
      ) : (
        <div className="absolute top-3 left-3 z-20 pointer-events-none hidden sm:flex items-center gap-2 pixel-bezel px-3 py-2">
          <span className="font-pixel text-[9px] px-1.5 py-0.5 bg-[#F6C453] text-[#111521]">
            WORLD 1-1
          </span>
          <span className="font-arcade text-xs text-[#fff8e7] uppercase tracking-wide">
            CAIRO UNIVERSITY // CUFE
          </span>
        </div>
      )}

      {/* Desktop Walk Controls Hint */}
      {!enteringCorridor && !activeRoom ? (
        <div
          className={`hidden ${
            inCorridor ? 'lg:flex left-5 bottom-[76px]' : 'sm:flex left-4 bottom-5'
          } absolute z-20 pointer-events-none pixel-bezel px-2.5 py-1.5 items-center gap-2 bg-[#0f1422]/90`}
        >
          <span className="font-pixel text-[8px] text-[#F6C453]">A/D</span>
          <span className="font-mono text-[10px] text-[#cbd5e8]">WALK</span>
          <span className="text-[#4a5572]">|</span>
          <span className="font-pixel text-[8px] text-[#70B5FF]">SHIFT</span>
          <span className="font-mono text-[10px] text-[#cbd5e8]">SPRINT</span>
          <span className="text-[#4a5572]">|</span>
          <span className="font-pixel text-[8px] text-[#F6C453]">CLICK</span>
          <span className="font-mono text-[10px] text-[#cbd5e8]">FLOOR</span>
          <span className="text-[#4a5572]">|</span>
          <span className="font-pixel text-[8px] text-[#38D399]">ENTER</span>
          <span className="font-mono text-[10px] text-[#cbd5e8]">INSPECT</span>
        </div>
      ) : null}

      {/* Corridor Quick-Inspect Strip (mobile only; desktop uses the 3 in-scene badges) */}
      {inCorridor && activeRoom === null ? (
        <div className="sm:hidden absolute bottom-[68px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto max-w-[calc(100vw-1rem)]">
          <div className="flex items-center gap-1 p-1 bg-[#0b1310]/95 border-2 border-[#2bb65d] shadow-[inset_2px_2px_0_rgba(43,182,93,0.18),4px_4px_0_#07090f]">
            {CORRIDOR_LANDMARKS.map((landmark) => (
              <button
                key={`${landmark.id}-quick`}
                type="button"
                onClick={() => handleSelectLandmark(landmark)}
                className="min-h-[44px] min-w-[44px] px-2 flex items-center gap-1.5 bg-[#121f19] hover:bg-[#1a3026] border-2 border-[#2f4a3c] hover:border-[#F6C453] text-[#e9f5ee] hover:text-[#fff8e7] font-pixel text-[7px] whitespace-nowrap cursor-pointer transition-colors"
              >
                {landmark.room === 'courses' ? (
                  <PixelBoardIcon className="text-[#2bb65d]" />
                ) : landmark.room === 'university' ? (
                  <PixelDoorIcon className="text-[#2bb65d]" />
                ) : (
                  <PixelTrophyIcon className="text-[#F6C453]" />
                )}
                <span>{landmark.shortLabel}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Corridor Bottom-Left: EXIT TO COURTYARD [ESC] */}
      {inCorridor && activeRoom === null ? (
        <div className="absolute left-3 sm:left-5 bottom-4 sm:bottom-6 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={handleExitCorridor}
            disabled={isTransitioning}
            className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3.5 py-2 flex items-center gap-1.5 sm:gap-2 bg-[#111916]/95 hover:bg-[#192822] border-2 border-[#2bb65d] hover:border-[#F6C453] text-[#e8f5ee] font-pixel text-[8px] sm:text-[9px] tracking-wider shadow-[4px_4px_0_#07090f] cursor-pointer"
          >
            <PixelBackIcon />
            <span>
              EXIT<span className="hidden sm:inline"> TO COURTYARD</span> [ESC]
            </span>
          </button>
        </div>
      ) : null}

      {/* Courtyard Mobile Fallback ENTER Button (guaranteed visible inside portrait viewport) */}
      {!inCorridor && !enteringCorridor ? (
        <div className="sm:hidden absolute left-3 bottom-[68px] z-20 pointer-events-auto">
          <button
            type="button"
            onClick={handleEnterTopFloor}
            disabled={isTransitioning}
            className="pixel-btn-active min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-2 font-pixel text-[9px] shadow-[0_0_16px_rgba(246,196,83,0.6)]"
          >
            <GateIcon size={15} className="text-[#111521]" />
            <span>ENTER CUFE</span>
          </button>
        </div>
      ) : null}

      {/* Right-Edge Cue: NEXT: RIDE MICROBUS TO SMART VILLAGE */}
      {!enteringCorridor && activeRoom === null ? (
        <div className="absolute right-3 sm:right-5 bottom-4 sm:bottom-6 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={handleAdvance}
            disabled={isTransitioning}
            className="pixel-bezel-warm pixel-btn min-h-[44px] min-w-[44px] px-3 sm:px-3.5 py-2 sm:py-2.5 flex items-center gap-2 sm:gap-2.5 text-[#fff8e7] shadow-[0_0_20px_rgba(246,196,83,0.45)] hover:shadow-[0_0_28px_rgba(246,196,83,0.85)] pixel-edge-cue-glow"
          >
            <BusIcon size={16} className="text-[#F6C453]" />
            <span className="font-pixel text-[8px] sm:text-[10px] tracking-wider leading-tight text-left">
              {inCorridor ? (
                <>
                  <span className="sm:hidden">MICROBUS -&gt;</span>
                  <span className="hidden sm:inline">
                    NEXT: RIDE MICROBUS TO SMART VILLAGE
                  </span>
                </>
              ) : (
                'NEXT: RIDE MICROBUS TO SMART VILLAGE'
              )}
            </span>
            <span className="text-[#F6C453] hidden sm:inline-flex">
              <PixelArrowRightIcon />
            </span>
          </button>
        </div>
      ) : null}

      {/* 3 Separate Dedicated Department Room / Board Views (zero shared tabs) */}
      <AnimatePresence>
        {inCorridor && activeRoom === 'courses' ? (
          <motion.div
            key="cufe-room-courses-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 pointer-events-auto bg-[#060c09]/55 flex items-end sm:items-center justify-center px-2.5 pb-2.5 sm:px-6 sm:pb-6 pt-36 lg:pt-20"
            onClick={handleCloseRoom}
          >
            <motion.section
              key="cufe-room-courses"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cufe-room-courses-title"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-2xl max-h-[78dvh] sm:max-h-[80dvh] overflow-y-auto bg-[#0a140f]/95 border-4 border-[#2bb65d] shadow-[inset_3px_3px_0_rgba(43,182,93,0.28),inset_-3px_-3px_0_rgba(5,10,7,0.9),6px_6px_0_#060908] p-3.5 sm:p-5 text-[#eef6f1]"
            >
              {/* Glass Noticeboard Kelly-Green Bezel Header */}
              <div className="flex items-start justify-between gap-2 pb-3 border-b-2 border-[#2bb65d]/55">
                <div className="space-y-1.5 min-w-0">
                  <div className="inline-flex items-center gap-2 px-2 py-1 bg-[#2bb65d] text-[#07120b]">
                    <PixelBoardIcon className="text-[#07120b]" />
                    <span className="font-pixel text-[8px] sm:text-[9px] tracking-wider">
                      ROOM 7-A // COURSES &amp; PROGRAMS BOARD
                    </span>
                  </div>
                  <h2
                    id="cufe-room-courses-title"
                    className="font-arcade text-lg sm:text-xl text-[#fff8e7] leading-tight"
                  >
                    Department Glass Noticeboard
                  </h2>
                  <p className="font-mono text-[11px] sm:text-xs text-[#9ed1b3]">
                    Pinned External Courses &amp; Technical Programs ({courses.length})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCloseRoom}
                  aria-label="Close courses noticeboard"
                  className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 flex items-center justify-center gap-1.5 bg-[#112119] hover:bg-[#193226] border-2 border-[#2bb65d] hover:border-[#F6C453] font-pixel text-[8px] text-[#e8f5ee] shrink-0 cursor-pointer"
                >
                  <PixelCloseIcon />
                  <span className="hidden sm:inline">ESC</span>
                </button>
              </div>

              {/* Pinned Glass Board Body: ONLY the 4 courses/programs */}
              <div className="mt-4 p-2.5 sm:p-3.5 bg-[#0e1b14] border-2 border-[#224734] shadow-[inset_2px_2px_0_rgba(0,0,0,0.45)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {courses.map((course, idx) => (
                    <article
                      key={course.id}
                      className="relative p-3 sm:p-3.5 bg-[#13241b] border-2 border-[#2bb65d]/75 shadow-[3px_3px_0_#070d0a] flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-pixel text-[7px] text-[#9ed1b3]">
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 bg-[#F6C453] inline-block"
                          />
                          PIN 0{idx + 1}
                        </span>
                        <span className="font-pixel text-[8px] px-1.5 py-0.5 bg-[#0a140f] border border-[#2bb65d] text-[#F6C453] shrink-0">
                          {course.year}
                        </span>
                      </div>

                      <h3 className="font-arcade text-base text-[#fff8e7] leading-snug">
                        {course.title}
                      </h3>

                      <div className="space-y-0.5">
                        <p className="font-mono text-xs font-semibold text-[#38D399]">
                          {course.provider}
                        </p>
                        {course.detail ? (
                          <p className="font-mono text-[11px] text-[#b4d8c3]">
                            {course.detail}
                          </p>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              </div>

              {/* Footer: ONLY Back to 7th Floor */}
              <div className="mt-4 pt-3 border-t-2 border-[#2bb65d]/40 flex items-center justify-start">
                <button
                  type="button"
                  onClick={handleCloseRoom}
                  className="min-h-[44px] min-w-[44px] px-3.5 py-2 flex items-center gap-2 bg-[#12241b] hover:bg-[#1a3427] border-2 border-[#2bb65d] hover:border-[#F6C453] font-pixel text-[9px] text-[#e8f5ee] cursor-pointer"
                >
                  <PixelBackIcon />
                  <span>BACK TO 7TH FLOOR [ESC]</span>
                </button>
              </div>
            </motion.section>
          </motion.div>
        ) : null}

        {inCorridor && activeRoom === 'university' ? (
          <motion.div
            key="cufe-room-university-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 pointer-events-auto bg-[#060a0d]/55 flex items-end sm:items-center justify-center px-2.5 pb-2.5 sm:px-6 sm:pb-6 pt-36 lg:pt-20"
            onClick={handleCloseRoom}
          >
            <motion.section
              key="cufe-room-university"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cufe-room-university-title"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-2xl max-h-[78dvh] sm:max-h-[80dvh] overflow-y-auto bg-[#0c1416]/95 border-4 border-[#38D399] shadow-[inset_3px_3px_0_rgba(56,211,153,0.22),inset_-3px_-3px_0_rgba(5,9,11,0.9),6px_6px_0_#07090f] p-3.5 sm:p-5 text-[#eef6f5]"
            >
              {/* Lab Plaque Header */}
              <div className="flex items-start justify-between gap-2 pb-3 border-b-2 border-[#254944]">
                <div className="space-y-1.5 min-w-0">
                  <div className="inline-flex items-center gap-2 px-2 py-1 bg-[#142d2a] border border-[#38D399] text-[#38D399]">
                    <PixelDoorIcon className="text-[#38D399]" />
                    <span className="font-pixel text-[8px] sm:text-[9px] tracking-wider">
                      ROOM 7-B // COMPUTER ENGINEERING DEPT.
                    </span>
                  </div>
                  <h2
                    id="cufe-room-university-title"
                    className="font-arcade text-lg sm:text-xl text-[#fff8e7] leading-tight"
                  >
                    {education.institution}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleCloseRoom}
                  aria-label="Close computer engineering lab plaque"
                  className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 flex items-center justify-center gap-1.5 bg-[#112023] hover:bg-[#193035] border-2 border-[#38D399] hover:border-[#F6C453] font-pixel text-[8px] text-[#e8f5f3] shrink-0 cursor-pointer"
                >
                  <PixelCloseIcon />
                  <span className="hidden sm:inline">ESC</span>
                </button>
              </div>

              {/* Lab Plaque Body: ONLY University & Degree Info + 8 Core Coursework Modules */}
              <div className="mt-4 space-y-4">
                <div className="p-3.5 bg-[#101e21] border-2 border-[#2bb65d] shadow-[inset_2px_2px_0_rgba(43,182,93,0.16)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-pixel text-[8px] text-[#38D399] tracking-wider">
                      DEGREE PLAQUE // {education.shortName}
                    </span>
                    <span className="font-pixel text-[8px] px-2 py-0.5 bg-[#091214] border border-[#F6C453]/70 text-[#F6C453]">
                      {education.period}
                    </span>
                  </div>
                  <p className="mt-2 font-arcade text-base sm:text-lg text-[#fff8e7]">
                    {education.degree}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#a5cbc7]">
                    {education.institution}
                  </p>
                </div>

                <div>
                  <h3 className="font-pixel text-[9px] text-[#F6C453] tracking-wider mb-2.5">
                    CORE COURSEWORK ({education.coursework.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {education.coursework.map((item, idx) => (
                      <div
                        key={item}
                        className="px-3 py-2 bg-[#101c1f] border-2 border-[#274b49] flex items-center gap-2.5"
                      >
                        <span className="font-pixel text-[8px] text-[#38D399] shrink-0">
                          0{idx + 1}
                        </span>
                        <span className="font-mono text-xs text-[#e6f5f2]">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer: Back to 7th Floor + Ride Microbus to Smart Village */}
              <div className="mt-4 pt-3 border-t-2 border-[#254944] flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={handleCloseRoom}
                  className="min-h-[44px] min-w-[44px] px-3.5 py-2 flex items-center gap-2 bg-[#112023] hover:bg-[#193035] border-2 border-[#38D399] hover:border-[#F6C453] font-pixel text-[9px] text-[#e8f5f3] cursor-pointer"
                >
                  <PixelBackIcon />
                  <span>BACK TO 7TH FLOOR [ESC]</span>
                </button>

                <button
                  type="button"
                  onClick={handleAdvance}
                  className="pixel-btn-active min-h-[44px] min-w-[44px] px-3.5 flex items-center gap-2 font-pixel text-[9px] sm:text-[10px] cursor-pointer"
                >
                  <BusIcon size={15} className="text-[#111521]" />
                  <span>RIDE MICROBUS TO SMART VILLAGE</span>
                </button>
              </div>
            </motion.section>
          </motion.div>
        ) : null}

        {inCorridor && activeRoom === 'deans-list' ? (
          <motion.div
            key="cufe-room-deans-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 pointer-events-auto bg-[#0d0806]/60 flex items-end sm:items-center justify-center px-2.5 pb-2.5 sm:px-6 sm:pb-6 pt-36 lg:pt-20"
            onClick={handleCloseRoom}
          >
            <motion.section
              key="cufe-room-deans"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cufe-room-deans-title"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-xl max-h-[78dvh] sm:max-h-[80dvh] overflow-y-auto bg-[#17110e]/95 border-4 border-[#F6C453] shadow-[inset_3px_3px_0_rgba(246,196,83,0.22),inset_-3px_-3px_0_rgba(12,7,5,0.9),6px_6px_0_#070504] p-3.5 sm:p-5 text-[#fff6e5]"
            >
              {/* Warm Brick & Gold Honor Wall Header */}
              <div className="flex items-start justify-between gap-2 pb-3 border-b-2 border-[#7b492b]">
                <div className="space-y-1.5 min-w-0">
                  <div className="inline-flex items-center gap-2 px-2 py-1 bg-[#2a1a12] border border-[#F6C453] text-[#F6C453]">
                    <PixelTrophyIcon className="text-[#F6C453]" />
                    <span className="font-pixel text-[8px] sm:text-[9px] tracking-wider">
                      ROOM 7-C // DEAN&apos;S HONOR WALL
                    </span>
                  </div>
                  <h2
                    id="cufe-room-deans-title"
                    className="font-arcade text-lg sm:text-xl text-[#fff8e7] leading-tight"
                  >
                    {education.recognition.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleCloseRoom}
                  aria-label="Close dean honor wall"
                  className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 flex items-center justify-center gap-1.5 bg-[#241711] hover:bg-[#342117] border-2 border-[#c97848] hover:border-[#F6C453] font-pixel text-[8px] text-[#F6C453] shrink-0 cursor-pointer"
                >
                  <PixelCloseIcon />
                  <span className="hidden sm:inline">ESC</span>
                </button>
              </div>

              {/* Honor Wall Trophy Plaque: ONLY Dean's Recognition & Academic Distinction */}
              <div className="mt-4 space-y-3.5">
                <div className="p-4 bg-[#201611] border-2 border-[#c97848] shadow-[inset_2px_2px_0_rgba(246,196,83,0.18)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PixelTrophyIcon className="text-[#F6C453]" />
                      <span className="font-pixel text-[8px] text-[#F6C453] tracking-wider">
                        HONOR TROPHY PLAQUE
                      </span>
                    </div>
                    <span className="font-pixel text-[8px] px-2 py-0.5 bg-[#140d0a] border border-[#F6C453] text-[#F6C453]">
                      {education.recognition.date}
                    </span>
                  </div>

                  <p className="mt-3 font-arcade text-xl sm:text-2xl text-[#fff8e7]">
                    {education.recognition.rank}
                  </p>
                  <p className="mt-1 font-mono text-xs sm:text-sm text-[#f3d18d]">
                    {education.recognition.title} - {education.institution}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 bg-[#1d1410] border-2 border-[#7b492b]">
                    <p className="font-pixel text-[7px] text-[#c97848]">
                      STANDING
                    </p>
                    <p className="mt-1.5 font-arcade text-base sm:text-lg text-[#F6C453]">
                      TOP 3%
                    </p>
                  </div>
                  <div className="p-3 bg-[#1d1410] border-2 border-[#7b492b]">
                    <p className="font-pixel text-[7px] text-[#c97848]">
                      AWARDED
                    </p>
                    <p className="mt-1.5 font-arcade text-base sm:text-lg text-[#fff8e7]">
                      {education.recognition.date}
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-[#140e0b] border-2 border-[#5b3621]">
                  <p className="font-mono text-xs text-[#dfd1bf] leading-relaxed">
                    Awarded academic distinction on the {education.recognition.title}{' '}
                    ({education.recognition.rank}) across Cairo University Faculty of
                    Engineering.
                  </p>
                </div>
              </div>

              {/* Footer: ONLY Back to 7th Floor */}
              <div className="mt-4 pt-3 border-t-2 border-[#7b492b] flex items-center justify-start">
                <button
                  type="button"
                  onClick={handleCloseRoom}
                  className="min-h-[44px] min-w-[44px] px-3.5 py-2 flex items-center gap-2 bg-[#241711] hover:bg-[#342117] border-2 border-[#c97848] hover:border-[#F6C453] font-pixel text-[9px] text-[#fff6e5] cursor-pointer"
                >
                  <PixelBackIcon />
                  <span>BACK TO 7TH FLOOR [ESC]</span>
                </button>
              </div>
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </SceneViewport>
  );
}
