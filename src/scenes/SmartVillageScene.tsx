import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CuertPathPlannerStudio } from '../components/CuertPathPlannerStudio';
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
  /** Optional hook notified when interior exploration or planner opens/closes */
  onPanelOpenChange?: (open: boolean) => void;
}

type ViewMode = 'plaza' | 'office' | 'cuert-planner';
type OfficeModalType = 'workstations' | 'whiteboard' | null;
type PortalKey = 'admin' | 'teacher' | 'parent';
type ZoomTarget = 'office' | 'bridge' | null;

// Left HQ building entrance and cable-stayed bridge polygons in 16:9 artwork space (1000 x 562.5)
const ENTRANCE_POLYGON = '224,304 304,304 304,358 224,358';
const BRIDGE_POLYGON = '526,254 760,254 760,368 526,368';

// Bollard x-positions along the Smart Village plaza walkway
const PLAZA_BOLLARDS = [15.0, 21.4, 78.6, 85.2] as const;

interface PortalPreviewSpec {
  readonly key: PortalKey;
  readonly label: string;
  readonly tag: string;
  readonly accent: string;
  readonly endpoint: string;
  readonly title: string;
  readonly workflows: readonly string[];
  readonly metrics: readonly { readonly k: string; readonly v: string }[];
  readonly rows: readonly { readonly name: string; readonly status: string }[];
}

const NURSERY_PORTALS: readonly PortalPreviewSpec[] = [
  {
    key: 'admin',
    label: 'ADMIN PORTAL',
    tag: 'RBAC & OPS',
    accent: '#F6C453',
    endpoint: 'GET /api/v1/admin/operations',
    title: 'Nursery Operations & Enrollment Hub',
    workflows: [
      'Enrollment & Waitlist',
      'Classroom Rosters',
      'Billing & Invoices',
      'Staff Scheduling',
    ],
    metrics: [
      { k: 'ACTIVE KIDS', v: '148' },
      { k: 'CLASSROOMS', v: '8' },
      { k: 'STAFF ON DUTY', v: '22' },
    ],
    rows: [
      { name: 'SUNFLOWER_PRE-K // ROOM A', status: '18/20 CHECKED IN' },
      { name: 'BILLING_BATCH_AUG', status: '96% SETTLED' },
      { name: 'TEACHER_SHIFT_ROSTER', status: 'VERIFIED' },
    ],
  },
  {
    key: 'teacher',
    label: 'TEACHER PORTAL',
    tag: 'CLASSROOM FLOW',
    accent: '#38D399',
    endpoint: 'POST /api/v1/teacher/daily-log',
    title: 'Classroom Check-In & Activity Console',
    workflows: [
      'QR / Roster Check-In',
      'Meal & Nap Logs',
      'Moment Photo Feed',
      'Parent Messaging',
    ],
    metrics: [
      { k: 'ROOM ATTENDANCE', v: '18/20' },
      { k: 'LOGS POSTED', v: '42' },
      { k: 'ALERTS', v: '0' },
    ],
    rows: [
      { name: 'MORNING_ATTENDANCE_SYNC', status: 'LIVE 08:45' },
      { name: 'NUTRITION_&_NAP_TRACKER', status: '16 UPDATED' },
      { name: 'ACTIVITY_TIMELINE_BATCH', status: 'PUBLISHED' },
    ],
  },
  {
    key: 'parent',
    label: 'PARENT PORTAL',
    tag: 'PARENT FEED',
    accent: '#70B5FF',
    endpoint: 'GET /api/v1/parent/child-feed',
    title: 'Live Child Timeline & Pickup Pass',
    workflows: [
      'Live Activity Feed',
      'Pickup Authorization',
      'Attendance Calendar',
      'Fee Receipts',
    ],
    metrics: [
      { k: 'CHECK-IN', v: '08:14' },
      { k: 'MEALS', v: '2 / 2' },
      { k: 'PICKUP PASS', v: 'ACTIVE' },
    ],
    rows: [
      { name: 'ART_WORKSHOP // 10:30', status: 'PHOTO SHARED' },
      { name: 'LUNCH_&_HYDRATION', status: 'COMPLETED' },
      { name: 'AUTHORIZED_GUARDIAN_ID', status: 'VERIFIED' },
    ],
  },
];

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

function PixelCarIcon() {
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
      <rect x="4" y="4" width="8" height="2" />
      <rect x="2" y="6" width="12" height="4" />
      <rect x="1" y="8" width="14" height="3" />
      <rect x="3" y="11" width="3" height="2" />
      <rect x="10" y="11" width="3" height="2" />
      <rect x="5" y="6" width="6" height="2" fill="#0b0e17" />
    </svg>
  );
}

function PixelBoardIcon() {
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
      <rect x="1" y="2" width="14" height="9" />
      <rect x="2" y="3" width="12" height="7" fill="#0b0e17" />
      <rect x="3" y="5" width="3" height="2" />
      <rect x="7" y="4" width="3" height="2" />
      <rect x="10" y="7" width="3" height="2" />
      <rect x="4" y="11" width="2" height="3" />
      <rect x="10" y="11" width="2" height="3" />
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
  const [viewMode, setViewMode] = useState<ViewMode>('plaza');
  const [zoomTarget, setZoomTarget] = useState<ZoomTarget>(null);
  const [officeModal, setOfficeModal] = useState<OfficeModalType>(null);
  const [activePortal, setActivePortal] = useState<PortalKey>('admin');

  const [entranceHovered, setEntranceHovered] = useState(false);
  const [bridgeHovered, setBridgeHovered] = useState(false);
  const [ahmedWaving, setAhmedWaving] = useState(false);
  const [fountainPulse, setFountainPulse] = useState(false);

  const waveTimerRef = useRef<number | null>(null);
  const fountainTimerRef = useRef<number | null>(null);
  const zoomTimerRef = useRef<number | null>(null);

  const { experience } = PORTFOLIO_DATA;
  const ogtechExp = useMemo(
    () =>
      experience.find((item) => item.id === 'ogtech-intern') ?? experience[0],
    [experience]
  );
  const isDay = worldTime === 'day';

  // Preload indoor office suite plate cleanly on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const img = new Image();
    img.decoding = 'async';
    img.src = '/assets/smart-village-office.webp';
    if (typeof img.decode === 'function') {
      void img.decode().catch(() => {});
    }
  }, []);

  // Prevent global swipe/wheel stage navigation while exploring office or CUERT planner
  useEffect(() => {
    onPanelOpenChange?.(viewMode !== 'plaza');
  }, [viewMode, onPanelOpenChange]);

  useEffect(() => {
    return () => {
      if (waveTimerRef.current !== null) {
        window.clearTimeout(waveTimerRef.current);
      }
      if (fountainTimerRef.current !== null) {
        window.clearTimeout(fountainTimerRef.current);
      }
      if (zoomTimerRef.current !== null) {
        window.clearTimeout(zoomTimerRef.current);
      }
    };
  }, []);

  const clearPendingZoom = useCallback(() => {
    if (zoomTimerRef.current !== null) {
      window.clearTimeout(zoomTimerRef.current);
      zoomTimerRef.current = null;
    }
    setZoomTarget(null);
  }, []);

  const handleEnterOffices = useCallback(() => {
    if (isTransitioning || zoomTarget !== null) return;
    audioEngine.playSelect();
    setZoomTarget('office');
    zoomTimerRef.current = window.setTimeout(() => {
      zoomTimerRef.current = null;
      setZoomTarget(null);
      setOfficeModal(null);
      setViewMode('office');
    }, 380);
  }, [isTransitioning, zoomTarget]);

  const handleEnterCuertPlanner = useCallback(() => {
    if (isTransitioning || zoomTarget !== null) return;
    audioEngine.playSelect();
    setZoomTarget('bridge');
    zoomTimerRef.current = window.setTimeout(() => {
      zoomTimerRef.current = null;
      setZoomTarget(null);
      setOfficeModal(null);
      setViewMode('cuert-planner');
    }, 380);
  }, [isTransitioning, zoomTarget]);

  const handleJumpToCuertFromOffice = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playSelect();
    setOfficeModal(null);
    setViewMode('cuert-planner');
  }, [isTransitioning]);

  const handleJumpToOfficeFromPlanner = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playSelect();
    setOfficeModal(null);
    setViewMode('office');
  }, [isTransitioning]);

  const handleExitToPlaza = useCallback(() => {
    audioEngine.playSelect();
    clearPendingZoom();
    setOfficeModal(null);
    setViewMode('plaza');
  }, [clearPendingZoom]);

  const handleAdvance = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playSelect();
    clearPendingZoom();
    setOfficeModal(null);
    setViewMode('plaza');
    onAdvanceToArcadeLab();
  }, [isTransitioning, clearPendingZoom, onAdvanceToArcadeLab]);

  const handleRetreat = useCallback(() => {
    if (isTransitioning || !onRetreatToCufe) return;
    audioEngine.playSelect();
    clearPendingZoom();
    setOfficeModal(null);
    setViewMode('plaza');
    onRetreatToCufe();
  }, [isTransitioning, clearPendingZoom, onRetreatToCufe]);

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

  const handleStageFloorClick = useCallback(
    (
      event: ReactMouseEvent<HTMLDivElement>,
      walkTo: (targetX: number) => void,
      blocked: boolean
    ) => {
      if (blocked) return;
      if (
        event.target instanceof Element &&
        event.target.closest('button, a, [role="button"], input, textarea, select')
      ) {
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((event.clientX - rect.left) / rect.width) * 100;
      walkTo(pct);
    },
    []
  );

  // Plaza walkable hotspots
  const plazaHotspots = useMemo<readonly WalkHotspot[]>(() => {
    const spots: WalkHotspot[] = [
      {
        id: 'sv-hq',
        x: 26.4,
        radius: 12,
        label: 'ENTER OFFICES',
        onInteract: handleEnterOffices,
      },
      {
        id: 'sv-bridge',
        x: 63,
        radius: 13,
        label: 'CUERT PLANNER',
        onInteract: handleEnterCuertPlanner,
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
    handleEnterOffices,
    handleEnterCuertPlanner,
    handleAdvance,
    handleRetreat,
    onRetreatToCufe,
  ]);

  const plazaWalk = useStageWalkController({
    initialX: 42,
    minX: 14,
    maxX: 86,
    enabled:
      viewMode === 'plaza' && zoomTarget === null && !isTransitioning,
    hotspots: plazaHotspots,
  });

  // Indoor office walkable hotspots
  const officeHotspots = useMemo<readonly WalkHotspot[]>(
    () => [
      {
        id: 'office-workstations',
        x: 44,
        radius: 10,
        label: 'DEV WORKSTATIONS',
        onInteract: () => {
          audioEngine.playSelect();
          setOfficeModal('workstations');
        },
      },
      {
        id: 'office-whiteboard',
        x: 58,
        radius: 9,
        label: 'SPRINT WHITEBOARD',
        onInteract: () => {
          audioEngine.playSelect();
          setOfficeModal('whiteboard');
        },
      },
      {
        id: 'office-window',
        x: 85,
        radius: 11,
        label: 'CUERT BRIDGE ->',
        onInteract: handleJumpToCuertFromOffice,
      },
    ],
    [handleJumpToCuertFromOffice]
  );

  const officeWalk = useStageWalkController({
    initialX: 28,
    minX: 16,
    maxX: 84,
    enabled:
      viewMode === 'office' &&
      officeModal === null &&
      zoomTarget === null &&
      !isTransitioning,
    hotspots: officeHotspots,
  });

  // ESC handling: closes office modal first, otherwise exits back to plaza
  useEffect(() => {
    if (viewMode === 'plaza') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (officeModal !== null) {
          audioEngine.playSelect();
          setOfficeModal(null);
        } else {
          handleExitToPlaza();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, officeModal, handleExitToPlaza]);

  const nearHq = plazaWalk.nearestHotspot?.id === 'sv-hq';
  const nearBridge = plazaWalk.nearestHotspot?.id === 'sv-bridge';
  const nearLagoon = Math.abs(plazaWalk.x - 50) < 15 || fountainPulse || nearBridge;

  const entranceActive =
    entranceHovered || nearHq || zoomTarget === 'office';
  const bridgeActive =
    bridgeHovered || nearBridge || zoomTarget === 'bridge';

  const plazaCamera: CameraTransform =
    zoomTarget === 'office'
      ? {
          scale: 1.48,
          xPercent: 8,
          yPercent: 2,
          originX: '26%',
          originY: '58%',
        }
      : zoomTarget === 'bridge'
        ? {
            scale: 1.48,
            xPercent: -7,
            yPercent: 2,
            originX: '64%',
            originY: '52%',
          }
        : entranceHovered
          ? {
              scale: 1.045,
              xPercent: 1,
              yPercent: -0.5,
              originX: '26%',
              originY: '58%',
            }
          : bridgeHovered
            ? {
                scale: 1.045,
                xPercent: -1.5,
                yPercent: -0.5,
                originX: '64%',
                originY: '52%',
              }
            : {
                scale: 1,
                xPercent: 0,
                yPercent: 0,
                originX: '50%',
                originY: '50%',
              };

  const officeCamera: CameraTransform =
    officeModal === 'workstations'
      ? {
          scale: 1.25,
          xPercent: 4,
          yPercent: -2,
          originX: '44%',
          originY: '58%',
        }
      : officeModal === 'whiteboard'
        ? {
            scale: 1.28,
            xPercent: -2,
            yPercent: 2,
            originX: '58%',
            originY: '44%',
          }
        : {
            scale: 1,
            xPercent: 0,
            yPercent: 0,
            originX: '50%',
            originY: '50%',
          };

  const selectedPortal =
    NURSERY_PORTALS.find((p) => p.key === activePortal) ?? NURSERY_PORTALS[0];

  // VIEW 3: CUERT AUTONOMOUS PATH PLANNING STUDIO
  if (viewMode === 'cuert-planner') {
    return (
      <CuertPathPlannerStudio
        onExitToPlaza={handleExitToPlaza}
        onGoToOffices={handleJumpToOfficeFromPlanner}
      />
    );
  }

  // VIEW 2: INDOOR OGTECH OFFICES
  if (viewMode === 'office') {
    const nearWorkstations =
      officeWalk.nearestHotspot?.id === 'office-workstations';
    const nearWhiteboard =
      officeWalk.nearestHotspot?.id === 'office-whiteboard';
    const nearWindow = officeWalk.nearestHotspot?.id === 'office-window';

    return (
      <SceneViewport
        darkPlateSrc="/assets/smart-village-office.webp"
        lightPlateSrc="/assets/smart-village-office.webp"
        isLightMode={isDay}
        atmosphere={isDay ? 'day' : 'night'}
        showWireframes={showWireframes}
        sceneLabel="02A // OGTECH OFFICES"
        camera={officeCamera}
        stageOverlay={
          <div
            className="relative w-full h-full"
            onClick={(event) =>
              handleStageFloorClick(
                event,
                officeWalk.walkTo,
                isTransitioning || zoomTarget !== null || officeModal !== null
              )
            }
          >
            {/* Subtle Live Monitor Glow & Screen Shimmer over Glass Suite */}
            <svg
              viewBox="0 0 1000 562.5"
              preserveAspectRatio="none"
              shapeRendering="crispEdges"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              {/* Left Dual Dev Workstations Monitor Glow */}
              <rect
                x="382"
                y="304"
                width="102"
                height="62"
                fill="rgba(112, 181, 255, 0.14)"
                stroke={nearWorkstations ? '#F6C453' : '#70B5FF'}
                strokeWidth={nearWorkstations ? 2.5 : 1.2}
                className="pixel-beacon-pulse"
              />
              {/* Right Dual UI Dashboard Workstations Monitor Glow */}
              <rect
                x="604"
                y="304"
                width="96"
                height="62"
                fill="rgba(56, 211, 153, 0.13)"
                stroke="#38D399"
                strokeWidth="1.2"
                className="pixel-beacon-pulse"
              />
              {/* Architecture Whiteboard Highlight */}
              <rect
                x="518"
                y="240"
                width="96"
                height="58"
                fill={
                  nearWhiteboard
                    ? 'rgba(246, 196, 83, 0.16)'
                    : 'rgba(112, 181, 255, 0.06)'
                }
                stroke={nearWhiteboard ? '#FFE7A3' : '#70B5FF'}
                strokeWidth={nearWhiteboard ? 2.4 : 1.2}
                strokeDasharray="6 4"
              />
              {/* Panoramic Window CUERT Pyramid Beacon */}
              <rect
                x="764"
                y="222"
                width="180"
                height="130"
                fill="rgba(56, 211, 153, 0.05)"
                stroke={nearWindow ? '#38D399' : '#70B5FF'}
                strokeWidth={nearWindow ? 2.5 : 1}
                strokeDasharray="8 6"
              />
            </svg>

            {/* 16-bit Architectural Signage above Glass Suite */}
            <div
              className="hidden sm:flex absolute z-20 pointer-events-none pixel-bezel-warm px-3 py-1.5 items-center gap-2 bg-[#111624]/95 whitespace-nowrap"
              style={{
                left: '54%',
                top: '21%',
                transform: 'translate3d(-50%, -50%, 0)',
              }}
            >
              <span
                aria-hidden="true"
                className="w-2 h-2 bg-[#F6C453] pixel-led-blink shrink-0"
              />
              <span className="font-pixel text-[8px] text-[#fff8e7] tracking-wider">
                OGTECH // SWE INTERN SUITE
              </span>
            </div>

            {/* Hotspot 1: OGTech Dev Workstations */}
            {officeModal === null ? (
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSelect();
                  setOfficeModal('workstations');
                }}
                className={`hidden sm:flex absolute z-20 min-h-[44px] min-w-[44px] px-2.5 py-2 items-center gap-2 whitespace-nowrap cursor-pointer ${
                  nearWorkstations
                    ? 'pixel-btn-active shadow-[0_0_18px_rgba(246,196,83,0.9)]'
                    : 'pixel-bezel pixel-btn border-[#F6C453]/85 text-[#fff8e7]'
                }`}
                style={{
                  left: '44%',
                  top: '58%',
                  transform: 'translate3d(-50%, -50%, 0)',
                }}
              >
                <TerminalIcon
                  size={14}
                  className={
                    nearWorkstations ? 'text-[#111521]' : 'text-[#F6C453]'
                  }
                />
                <span className="font-pixel text-[8px] tracking-wider">
                  NURSERYLINK // ARCH &amp; FRONTEND
                </span>
              </button>
            ) : null}

            {/* Hotspot 2: Sprint & Architecture Whiteboard */}
            {officeModal === null ? (
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSelect();
                  setOfficeModal('whiteboard');
                }}
                className={`hidden sm:flex absolute z-20 min-h-[44px] min-w-[44px] px-2.5 py-2 items-center gap-2 whitespace-nowrap cursor-pointer ${
                  nearWhiteboard
                    ? 'pixel-btn-active shadow-[0_0_18px_rgba(246,196,83,0.9)]'
                    : 'pixel-bezel pixel-btn border-[#70B5FF]/85 text-[#fff8e7]'
                }`}
                style={{
                  left: '58%',
                  top: '44%',
                  transform: 'translate3d(-50%, -50%, 0)',
                }}
              >
                <PixelBoardIcon />
                <span className="font-pixel text-[8px] tracking-wider">
                  ARCHITECTURE BOARD
                </span>
              </button>
            ) : null}

            {/* Hotspot 3: Panoramic Pyramid Window -> CUERT Bridge Shortcut */}
            {officeModal === null ? (
              <button
                type="button"
                onClick={handleJumpToCuertFromOffice}
                className={`hidden sm:flex absolute z-20 min-h-[44px] min-w-[44px] px-2.5 py-2 items-center gap-2 whitespace-nowrap cursor-pointer ${
                  nearWindow
                    ? 'pixel-btn-active shadow-[0_0_18px_rgba(56,211,153,0.9)]'
                    : 'pixel-bezel pixel-btn border-[#38D399] text-[#38D399]'
                }`}
                style={{
                  left: '85%',
                  top: '52%',
                  transform: 'translate3d(-50%, -50%, 0)',
                }}
              >
                <PixelCarIcon />
                <span className="font-pixel text-[8px] tracking-wider">
                  WALK TO CUERT BRIDGE -&gt;
                </span>
              </button>
            ) : null}

            {/* Ahmed walking along the polished indoor office floor */}
            {!isTransitioning ? (
              <div
                className="absolute z-10 flex flex-col items-center gap-1.5"
                style={{
                  left: `${officeWalk.x}%`,
                  bottom: '4%',
                  transform: 'translate3d(-50%, 0, 0)',
                }}
              >
                {officeModal === null && officeWalk.nearestHotspot ? (
                  <InteractPrompt
                    label={officeWalk.nearestHotspot.label}
                    onActivate={officeWalk.nearestHotspot.onInteract}
                  />
                ) : null}

                <button
                  type="button"
                  onClick={handleWaveAhmed}
                  aria-label="Wave to Ahmed inside OGTech office suite"
                  className="min-h-[44px] min-w-[44px] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6C453]"
                >
                  <PixelCharacter
                    isWalking={officeWalk.isWalking}
                    isWaving={ahmedWaving}
                    flipX={officeWalk.facingLeft}
                    scalePreset="indoor"
                    physics={officeWalk}
                  />
                </button>
              </div>
            ) : null}
          </div>
        }
      >
        {/* Office World Tag */}
        <div className="absolute top-3 left-3 z-20 pointer-events-none hidden sm:flex items-center gap-2 pixel-bezel px-3 py-2">
          <span className="font-pixel text-[9px] px-1.5 py-0.5 bg-[#F6C453] text-[#111521]">
            WORLD 1-2A
          </span>
          <span className="font-arcade text-xs text-[#fff8e7] uppercase tracking-wide">
            OGTECH // SOFTWARE ENG SUITE
          </span>
        </div>

        {/* Desktop Bottom-Left Exit to Plaza Button (matches CUFE 7th Floor placement) */}
        <div className="hidden sm:flex absolute left-3 sm:left-5 bottom-4 sm:bottom-6 z-30 pointer-events-auto">
          <button
            type="button"
            onClick={handleExitToPlaza}
            className="pixel-bezel pixel-btn min-h-[44px] min-w-[44px] px-3.5 py-2.5 flex items-center gap-2 font-pixel text-[9px] text-[#F6C453] border-[#c9943d] shadow-[0_0_16px_rgba(246,196,83,0.35)] cursor-pointer"
          >
            <PixelArrowLeftIcon />
            <span>EXIT TO PLAZA [ESC]</span>
          </button>
        </div>

        {/* Desktop Office Walk Controls Hint */}
        {officeModal === null ? (
          <div className="hidden sm:flex absolute right-5 bottom-6 z-20 pointer-events-none pixel-bezel px-2.5 py-1.5 items-center gap-2 bg-[#0f1422]/90">
            <span className="font-pixel text-[8px] text-[#F6C453]">A/D · &lt;-/-&gt;</span>
            <span className="font-mono text-[10px] text-[#cbd5e8]">WALK</span>
            <span className="text-[#4a5572]">|</span>
            <span className="font-pixel text-[8px] text-[#F6C453]">SHIFT</span>
            <span className="font-mono text-[10px] text-[#cbd5e8]">SPRINT</span>
            <span className="text-[#4a5572]">|</span>
            <span className="font-pixel text-[8px] text-[#F6C453]">CLICK</span>
            <span className="font-mono text-[10px] text-[#cbd5e8]">FLOOR</span>
            <span className="text-[#4a5572]">|</span>
            <span className="font-pixel text-[8px] text-[#38D399]">ENTER</span>
            <span className="font-mono text-[10px] text-[#cbd5e8]">INTERACT</span>
          </div>
        ) : null}

        {/* Mobile-Only Bottom Quick-Bar (desktop uses clean in-scene hotspots over tiled walkway) */}
        {officeModal === null ? (
          <div className="sm:hidden absolute inset-x-2 bottom-3 z-30 pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 pixel-bezel bg-[#0e1322]/92 p-1.5">
            <button
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                setOfficeModal('workstations');
              }}
              className="pixel-btn-active min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-1.5 font-pixel text-[8px] cursor-pointer"
            >
              <TerminalIcon size={13} className="text-[#111521]" />
              <span>WORKSTATIONS</span>
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                setOfficeModal('whiteboard');
              }}
              className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-1.5 font-pixel text-[8px] text-[#70B5FF] border-[#70B5FF]/70 cursor-pointer"
            >
              <PixelBoardIcon />
              <span>BOARD</span>
            </button>
            <button
              type="button"
              onClick={handleJumpToCuertFromOffice}
              className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-1.5 font-pixel text-[8px] text-[#38D399] border-[#38D399]/80 cursor-pointer"
            >
              <PixelCarIcon />
              <span>CUERT -&gt;</span>
            </button>
            <button
              type="button"
              onClick={handleExitToPlaza}
              className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-1.5 font-pixel text-[8px] text-[#F6C453] border-[#c9943d] cursor-pointer"
            >
              <PixelArrowLeftIcon />
              <span>PLAZA</span>
            </button>
          </div>
        ) : null}

        {/* Office Interactive Showcase Modals */}
        <AnimatePresence>
          {officeModal !== null ? (
            <motion.div
              key="office-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-40 pointer-events-auto bg-[#07090f]/75 flex items-center justify-center px-3 pb-3 sm:px-6 sm:pb-6 pt-36 lg:pt-20"
              onClick={() => {
                audioEngine.playSelect();
                setOfficeModal(null);
              }}
            >
              <motion.section
                key={officeModal}
                role="dialog"
                aria-modal="true"
                aria-labelledby="office-modal-title"
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.22 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-4xl max-h-[82dvh] overflow-y-auto pixel-bezel-warm bg-[#101524]/95 p-4 sm:p-5 text-[#f4efe3]"
              >
                {/* Modal Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b-2 border-[#2a344c]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-pixel text-[8px] px-2 py-1 bg-[#F6C453] text-[#111521]">
                        OGTECH SWE INTERN
                      </span>
                      <span className="font-mono text-xs px-2 py-0.5 bg-[#0b0f1b] border border-[#c9943d] text-[#F6C453]">
                        {ogtechExp.projectName ?? 'NurseryLink'} -- System Design &amp; Full Frontend
                      </span>
                      <span className="font-pixel text-[8px] px-2 py-1 bg-[#0b0f1b] border border-[#2f3954] text-[#cbd5e8]">
                        {ogtechExp.period}
                      </span>
                    </div>
                    <h2
                      id="office-modal-title"
                      className="font-arcade text-lg sm:text-2xl text-[#fff8e7]"
                    >
                      {officeModal === 'workstations'
                        ? 'NurseryLink — System & Frontend Architecture'
                        : 'NurseryLink — System Design Blueprint'}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playSelect();
                        setOfficeModal(
                          officeModal === 'workstations'
                            ? 'whiteboard'
                            : 'workstations'
                        );
                      }}
                      className="pixel-btn min-h-[44px] min-w-[44px] px-3 font-pixel text-[8px] text-[#70B5FF] cursor-pointer"
                    >
                      {officeModal === 'workstations'
                        ? 'VIEW WHITEBOARD'
                        : 'VIEW PORTALS'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playSelect();
                        setOfficeModal(null);
                      }}
                      className="pixel-btn min-h-[44px] min-w-[44px] px-3 font-pixel text-[9px] text-[#F6C453] cursor-pointer"
                    >
                      CLOSE [ESC]
                    </button>
                  </div>
                </div>

                {officeModal === 'workstations' ? (
                  <div className="mt-4 space-y-4">
                    {/* Interactive 3-Portal Switcher */}
                    <div className="flex flex-wrap items-center gap-2">
                      {NURSERY_PORTALS.map((portal) => {
                        const active = portal.key === activePortal;
                        return (
                          <button
                            key={portal.key}
                            type="button"
                            onClick={() => {
                              audioEngine.playSelect();
                              setActivePortal(portal.key);
                            }}
                            className={`min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-2 font-pixel text-[9px] cursor-pointer ${
                              active ? 'pixel-btn-active' : 'pixel-btn'
                            }`}
                          >
                            <span>{portal.label}</span>
                            <span
                              className={`px-1.5 py-0.5 font-mono text-[10px] ${
                                active
                                  ? 'bg-[#111521] text-[#F6C453]'
                                  : 'bg-[#0b0f1b] text-[#9aa6c1]'
                              }`}
                            >
                              {portal.tag}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* 16-Bit Pixel Mini-UI Preview Frame */}
                    <div
                      className="pixel-bezel bg-[#090d17] p-3 sm:p-4"
                      style={{ borderColor: selectedPortal.accent }}
                    >
                      {/* Mini-UI Chrome Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b-2 border-[#232d45]">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 inline-block shrink-0"
                            style={{ backgroundColor: selectedPortal.accent }}
                          />
                          <span className="font-arcade text-sm sm:text-base text-[#fff8e7]">
                            {selectedPortal.title}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] px-2 py-0.5 bg-[#12192b] border border-[#2f3d5e] text-[#38D399]">
                          {selectedPortal.endpoint}
                        </span>
                      </div>

                      {/* Mini-UI Metrics + Sidebar Workflows */}
                      <div className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-4 space-y-1.5 bg-[#0d1321] border border-[#232d45] p-2.5">
                          <p className="font-pixel text-[8px] text-[#9aa6c1] mb-2">
                            OWNED FRONTEND MODULES
                          </p>
                          {selectedPortal.workflows.map((wf, idx) => (
                            <div
                              key={wf}
                              className="px-2 py-1.5 bg-[#131b2e] border border-[#26324d] font-mono text-[11px] text-[#e2e8f5] flex items-center justify-between"
                            >
                              <span>{wf}</span>
                              <span
                                className="font-pixel text-[7px]"
                                style={{ color: selectedPortal.accent }}
                              >
                                0{idx + 1}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="md:col-span-8 space-y-2.5">
                          <div className="grid grid-cols-3 gap-2">
                            {selectedPortal.metrics.map((m) => (
                              <div
                                key={m.k}
                                className="p-2 bg-[#0d1321] border border-[#232d45]"
                              >
                                <p className="font-pixel text-[7px] text-[#9aa6c1]">
                                  {m.k}
                                </p>
                                <p
                                  className="mt-1 font-mono text-sm font-bold"
                                  style={{ color: selectedPortal.accent }}
                                >
                                  {m.v}
                                </p>
                              </div>
                            ))}
                          </div>

                          <div className="bg-[#0d1321] border border-[#232d45] p-2.5 space-y-1.5">
                            <p className="font-pixel text-[8px] text-[#9aa6c1]">
                              LIVE REST PAYLOAD STREAM
                            </p>
                            {selectedPortal.rows.map((row) => (
                              <div
                                key={row.name}
                                className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 bg-[#12192b] border border-[#232d45] font-mono text-[11px]"
                              >
                                <span className="text-[#dce4f2]">
                                  {row.name}
                                </span>
                                <span
                                  className="font-pixel text-[7px]"
                                  style={{ color: selectedPortal.accent }}
                                >
                                  {row.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* OGTech Highlights & Stack */}
                    <div className="pixel-bezel bg-[#141929] p-3.5 space-y-2.5">
                      <p className="font-sans text-xs sm:text-sm text-[#e2e8f5]">
                        {ogtechExp.summary}
                      </p>
                      <ul className="space-y-1.5">
                        {ogtechExp.highlights.map((bullet) => (
                          <li
                            key={bullet}
                            className="flex items-start gap-2 font-mono text-xs text-[#cbd5e8]"
                          >
                            <span
                              aria-hidden="true"
                              className="mt-1.5 w-1.5 h-1.5 bg-[#F6C453] shrink-0"
                            />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {ogtechExp.stack.map((tech) => (
                          <span
                            key={tech}
                            className="px-2 py-1 bg-[#0a0e18] border border-[#323e5c] font-mono text-[11px] text-[#9ec5ff]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Sprint & Architecture Whiteboard Modal */
                  <div className="mt-4 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {NURSERY_PORTALS.map((portal) => (
                        <div
                          key={portal.key}
                          className="pixel-bezel bg-[#0c111e] p-3"
                          style={{ borderColor: portal.accent }}
                        >
                          <div className="flex items-center justify-between pb-2 border-b border-[#24304a]">
                            <span
                              className="font-pixel text-[8px]"
                              style={{ color: portal.accent }}
                            >
                              {portal.label}
                            </span>
                            <span className="font-mono text-xs font-bold text-[#fff8e7]">
                              {portal.tag}
                            </span>
                          </div>
                          <ul className="mt-2 space-y-1 font-mono text-[11px] text-[#cbd5e8]">
                            {portal.workflows.map((wf) => (
                              <li key={wf}>- {wf}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>

                    <div className="pixel-bezel bg-[#0b101c] p-3.5">
                      <p className="font-pixel text-[9px] text-[#70B5FF] mb-2">
                        SYSTEM ARCHITECTURE &amp; FULL FRONTEND OWNERSHIP
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-xs">
                        <div className="p-2.5 bg-[#12192b] border border-[#2c3957]">
                          <p className="text-[#F6C453] font-bold">
                            01 // SYSTEM ARCHITECTURE
                          </p>
                          <p className="mt-1 text-[#cbd5e8]">
                            End-to-end system design and domain modeling across
                            role boundaries and client-server data flow.
                          </p>
                        </div>
                        <div className="p-2.5 bg-[#12192b] border border-[#2c3957]">
                          <p className="text-[#38D399] font-bold">
                            02 // FULL FRONTEND
                          </p>
                          <p className="mt-1 text-[#cbd5e8]">
                            Owned the entire React, TypeScript, Vite, and
                            shadcn/ui codebase with modular reusable primitives.
                          </p>
                        </div>
                        <div className="p-2.5 bg-[#12192b] border border-[#2c3957]">
                          <p className="text-[#70B5FF] font-bold">
                            03 // TYPED REST APIs
                          </p>
                          <p className="mt-1 text-[#cbd5e8]">
                            Typed multi-role REST API contracts and state sync
                            for attendance, parent feeds, and nursery ops.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.section>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </SceneViewport>
    );
  }

  // VIEW 1: SMART VILLAGE PLAZA
  return (
    <SceneViewport
      darkPlateSrc="/assets/smart-village-night.webp"
      lightPlateSrc="/assets/smart-village-day.webp"
      isLightMode={isDay}
      atmosphere={isDay ? 'day' : 'night'}
      showWireframes={showWireframes}
      sceneLabel="02 // SMART VILLAGE"
      camera={plazaCamera}
      stageOverlay={
        <div
          className="relative w-full h-full"
          onClick={(event) =>
            handleStageFloorClick(
              event,
              plazaWalk.walkTo,
              isTransitioning || zoomTarget !== null
            )
          }
        >
          {/* Reactive World Props: HQ Portal, Cable-Stayed Bridge CUERT Beacon, Lagoon Ripples */}
          <svg
            viewBox="0 0 1000 562.5"
            preserveAspectRatio="none"
            shapeRendering="crispEdges"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {/* Left HQ Entrance Hotspot Polygon */}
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
              tabIndex={0}
              aria-label="Enter OGTech offices inside Smart Village HQ"
              onMouseEnter={() => setEntranceHovered(true)}
              onMouseLeave={() => setEntranceHovered(false)}
              onFocus={() => setEntranceHovered(true)}
              onBlur={() => setEntranceHovered(false)}
              onClick={handleEnterOffices}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleEnterOffices();
                }
              }}
            />

            <line
              x1="264"
              y1="262"
              x2="264"
              y2="304"
              stroke={entranceActive ? '#FFE7A3' : '#70B5FF'}
              strokeWidth="2.5"
              strokeDasharray="6 4"
            />

            {/* Cable-Stayed Bridge CUERT Autonomous Hotspot Polygon */}
            <polygon
              points={BRIDGE_POLYGON}
              fill={
                bridgeActive
                  ? 'rgba(56, 211, 153, 0.24)'
                  : 'rgba(56, 211, 153, 0.08)'
              }
              stroke={bridgeActive ? '#38D399' : '#70B5FF'}
              strokeWidth={bridgeActive ? 3.5 : 1.8}
              strokeDasharray={bridgeActive ? undefined : '8 6'}
              className="pointer-events-auto cursor-pointer transition-all duration-200 pixel-beacon-pulse"
              style={{
                filter: bridgeActive
                  ? 'drop-shadow(0 0 16px rgba(56, 211, 153, 0.95))'
                  : 'drop-shadow(0 0 8px rgba(56, 211, 153, 0.55))',
              }}
              role="button"
              tabIndex={0}
              aria-label="Open CUERT Autonomous Path Planning Studio"
              onMouseEnter={() => setBridgeHovered(true)}
              onMouseLeave={() => setBridgeHovered(false)}
              onFocus={() => setBridgeHovered(true)}
              onBlur={() => setBridgeHovered(false)}
              onClick={handleEnterCuertPlanner}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleEnterCuertPlanner();
                }
              }}
            />

            {/* Reactive CUERT Autonomous Path-Planning Spline across Lagoon Bridge */}
            <path
              d="M 520 364 Q 608 320 688 352 T 814 374"
              fill="none"
              stroke={bridgeActive || fountainPulse ? '#38D399' : '#70B5FF'}
              strokeWidth={bridgeActive || fountainPulse ? 3.5 : 2.2}
              strokeDasharray="10 6"
              opacity={nearLagoon || bridgeActive ? 0.95 : 0.42}
              className="pixel-spline-dash transition-opacity duration-300"
              style={{
                filter:
                  nearLagoon || bridgeActive
                    ? 'drop-shadow(0 0 8px rgba(56, 211, 153, 0.85))'
                    : undefined,
              }}
            />
            <rect x="517" y="361" width="6" height="6" fill="#38D399" />
            <rect x="612" y="335" width="6" height="6" fill="#F6C453" />
            <rect x="685" y="349" width="6" height="6" fill="#38D399" />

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
              const isNear = Math.abs(plazaWalk.x - bx) < 12;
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

          {/* Interactive Entrance CTA Button anchored above the glowing portal */}
          <div
            className="hidden sm:block absolute z-20"
            style={{
              left: '26.4%',
              top: '44%',
              transform: 'translate3d(-50%, -50%, 0)',
            }}
          >
            <button
              type="button"
              onClick={handleEnterOffices}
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
                ENTER OFFICES // OGTECH
              </span>
            </button>
          </div>

          {/* Interactive CUERT Bridge CTA Button */}
          <div
            className="hidden sm:block absolute z-20"
            style={{
              left: '64%',
              top: '43%',
              transform: 'translate3d(-50%, -50%, 0)',
            }}
          >
            <button
              type="button"
              onClick={handleEnterCuertPlanner}
              onMouseEnter={() => setBridgeHovered(true)}
              onMouseLeave={() => setBridgeHovered(false)}
              onFocus={() => setBridgeHovered(true)}
              onBlur={() => setBridgeHovered(false)}
              className={`min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                bridgeActive
                  ? 'pixel-btn-active shadow-[0_0_22px_rgba(56,211,153,0.9)]'
                  : 'pixel-bezel pixel-btn border-[#38D399] text-[#fff8e7] shadow-[0_0_16px_rgba(56,211,153,0.45)]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-2 h-2 shrink-0 pixel-led-blink ${
                  bridgeActive ? 'bg-[#111521]' : 'bg-[#38D399]'
                }`}
              />
              <span
                className={bridgeActive ? 'text-[#111521]' : 'text-[#38D399]'}
              >
                <PixelCarIcon />
              </span>
              <span className="font-pixel text-[9px] sm:text-[10px] tracking-wider leading-none">
                BRIDGE // CUERT PATH PLANNER
              </span>
            </button>
          </div>

          {/* Ahmed walking & standing on the Smart Village plaza walkway */}
          {!isTransitioning ? (
            <div
              className="absolute z-10 flex flex-col items-center gap-1.5"
              style={{
                left: `${plazaWalk.x}%`,
                bottom: '4.5%',
                transform: 'translate3d(-50%, 0, 0)',
              }}
            >
              {plazaWalk.nearestHotspot ? (
                <InteractPrompt
                  label={plazaWalk.nearestHotspot.label}
                  onActivate={plazaWalk.nearestHotspot.onInteract}
                />
              ) : null}

              <button
                type="button"
                onClick={() => {
                  handleWaveAhmed();
                  handlePulseFountain();
                }}
                aria-label="Wave to Ahmed on the Smart Village plaza"
                title="Click Ahmed to wave · Use A/D or Arrow keys to walk"
                className="min-h-[44px] min-w-[44px] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6C453]"
              >
                <PixelCharacter
                  isWalking={plazaWalk.isWalking}
                  isWaving={ahmedWaving}
                  flipX={plazaWalk.facingLeft}
                  scalePreset="outdoor"
                  physics={plazaWalk}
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
      <div className="hidden sm:flex absolute left-4 bottom-5 z-20 pointer-events-none pixel-bezel px-2.5 py-1.5 items-center gap-2 bg-[#0f1422]/90">
        <span className="font-pixel text-[8px] text-[#F6C453]">A/D · &lt;-/-&gt;</span>
        <span className="font-mono text-[10px] text-[#cbd5e8]">WALK</span>
        <span className="text-[#4a5572]">|</span>
        <span className="font-pixel text-[8px] text-[#F6C453]">SHIFT</span>
        <span className="font-mono text-[10px] text-[#cbd5e8]">SPRINT</span>
        <span className="text-[#4a5572]">|</span>
        <span className="font-pixel text-[8px] text-[#F6C453]">CLICK</span>
        <span className="font-mono text-[10px] text-[#cbd5e8]">FLOOR</span>
        <span className="text-[#4a5572]">|</span>
        <span className="font-pixel text-[8px] text-[#38D399]">ENTER</span>
        <span className="font-mono text-[10px] text-[#cbd5e8]">INTERACT</span>
      </div>

      {/* Mobile Fallback Side-by-Side Row for OGTECH OFFICES and CUERT PLANNER */}
      <div className="sm:hidden absolute inset-x-3 bottom-[122px] z-20 pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          onClick={handleEnterOffices}
          disabled={isTransitioning || zoomTarget !== null}
          className="flex-1 justify-center pixel-btn-active min-h-[44px] min-w-[44px] px-2.5 py-2 flex items-center gap-1.5 font-pixel text-[8px] shadow-[0_0_16px_rgba(246,196,83,0.55)] cursor-pointer whitespace-nowrap"
        >
          <PixelDoorIcon />
          <span>OGTECH OFFICES</span>
        </button>

        <button
          type="button"
          onClick={handleEnterCuertPlanner}
          disabled={isTransitioning || zoomTarget !== null}
          className="flex-1 justify-center pixel-bezel pixel-btn border-[#38D399] text-[#38D399] min-h-[44px] min-w-[44px] px-2.5 py-2 flex items-center gap-1.5 font-pixel text-[8px] shadow-[0_0_16px_rgba(56,211,153,0.45)] cursor-pointer whitespace-nowrap"
        >
          <PixelCarIcon />
          <span>CUERT PLANNER</span>
        </button>
      </div>

      {/* Glowing Left-Edge Cue: BACK TO CUFE */}
      {onRetreatToCufe ? (
        <div className="absolute left-3 sm:left-5 bottom-[68px] sm:bottom-16 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={handleRetreat}
            disabled={isTransitioning}
            className="pixel-bezel pixel-btn min-h-[44px] min-w-[44px] px-3 py-2.5 flex items-center gap-2 text-[#e8e1d1] border-[#F6C453]/80 shadow-[0_0_16px_rgba(246,196,83,0.35)] hover:shadow-[0_0_24px_rgba(246,196,83,0.7)] cursor-pointer"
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
      <div className="absolute right-3 sm:right-5 bottom-4 sm:bottom-6 z-20 pointer-events-auto">
        <button
          type="button"
          onClick={handleAdvance}
          disabled={isTransitioning}
          className="pixel-bezel-warm pixel-btn min-h-[44px] min-w-[44px] px-3.5 py-2.5 flex items-center gap-2.5 text-[#fff8e7] shadow-[0_0_20px_rgba(56,211,153,0.4)] hover:shadow-[0_0_28px_rgba(246,196,83,0.8)] pixel-edge-cue-glow cursor-pointer"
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
    </SceneViewport>
  );
}
