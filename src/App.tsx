import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { StageTransition } from './components/StageTransition';
import { audioEngine } from './engine/audioEngine';
import {
  STAGE_ORDER,
  createInitialStageState,
  getEffectiveLighting,
  getNextStage,
  getPreviousStage,
  isTransitioning,
  stageReducer,
  type StageId,
} from './engine/stageFsm';
import { ArcadeScene } from './scenes/ArcadeScene';
import { CufeScene } from './scenes/CufeScene';
import { HomeScene } from './scenes/HomeScene';
import { SmartVillageScene } from './scenes/SmartVillageScene';
import { ArcadeHud } from './ui/ArcadeHud';
import { AudioPromptPill } from './ui/AudioPromptPill';
import { DevHudOverlay } from './ui/DevHudOverlay';

const WHEEL_THRESHOLD = 36;
const NAV_COOLDOWN_MS = 750;
const TOUCH_SWIPE_X_THRESHOLD = 55;
const TOUCH_SWIPE_Y_THRESHOLD = 65;

export default function App() {
  const [state, dispatch] = useReducer(stageReducer, undefined, () =>
    createInitialStageState({ hasStarted: true })
  );
  const [audioUnlocked, setAudioUnlocked] = useState(() =>
    audioEngine.isUnlocked()
  );
  const [muted, setMuted] = useState(() => audioEngine.isMuted());
  const [modalOpen, setModalOpen] = useState(false);
  const [swappedAtMidpoint, setSwappedAtMidpoint] = useState(false);
  const [transitionRunId, setTransitionRunId] = useState(0);
  const [transitionFromStage, setTransitionFromStage] =
    useState<StageId>('cufe');

  const unlockInFlightRef = useRef<Promise<boolean> | null>(null);
  const lastNavTriggerRef = useRef(0);
  const lastProgressStepRef = useRef(-1);
  const transitionRunIdRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const stateRef = useRef(state);
  const modalOpenRef = useRef(modalOpen);

  stateRef.current = state;
  modalOpenRef.current = modalOpen;

  const transitioning = isTransitioning(state);
  const lighting = getEffectiveLighting(state);

  // Preserve visual origin across interrupted mid-transition fast-travels,
  // swapping cleanly right at the active transition midpoint.
  const renderedStage: StageId = transitioning
    ? swappedAtMidpoint && state.targetStage
      ? state.targetStage
      : transitionFromStage
    : state.currentStage;
  const renderedStageRef = useRef<StageId>(renderedStage);
  renderedStageRef.current = renderedStage;

  useEffect(() => {
    audioEngine.setStage(renderedStage);
    setModalOpen(false);
  }, [renderedStage]);

  const unlockAudio = useCallback(
    async (forceUnmute = false): Promise<boolean> => {
      if (forceUnmute && audioEngine.isMuted()) {
        audioEngine.setMuted(false);
        setMuted(false);
      }

      if (audioEngine.isUnlocked()) {
        setAudioUnlocked(true);
        return true;
      }

      if (!unlockInFlightRef.current) {
        unlockInFlightRef.current = audioEngine
          .unlock()
          .catch(() => false)
          .finally(() => {
            unlockInFlightRef.current = null;
          });
      }

      const ok = await unlockInFlightRef.current;
      if (ok) {
        setAudioUnlocked(true);
      }
      return ok;
    },
    []
  );

  const triggerSfx = useCallback(
    (playFn: () => void) => {
      if (audioEngine.isUnlocked()) {
        playFn();
        return;
      }
      void unlockAudio(false).then((ok) => {
        if (ok) {
          playFn();
        }
      });
    },
    [unlockAudio]
  );

  const beginTransitionReset = useCallback(() => {
    const nextRunId = transitionRunIdRef.current + 1;
    transitionRunIdRef.current = nextRunId;
    setTransitionRunId(nextRunId);
    setTransitionFromStage(renderedStageRef.current);
    setSwappedAtMidpoint(false);
    lastProgressStepRef.current = -1;
    lastNavTriggerRef.current = performance.now();
    if (!audioEngine.isUnlocked()) {
      void unlockAudio(false);
    }
  }, [unlockAudio]);

  const handleFastTravel = useCallback(
    (target: StageId) => {
      const current = stateRef.current;
      if (target === current.currentStage && !isTransitioning(current)) {
        return;
      }
      if (isTransitioning(current) && target === current.targetStage) {
        return;
      }
      if (isTransitioning(current) && target === renderedStageRef.current) {
        dispatch({ type: 'CANCEL_TRANSITION' });
        setSwappedAtMidpoint(false);
        lastProgressStepRef.current = -1;
        return;
      }
      beginTransitionReset();
      setModalOpen(false);
      dispatch({ type: 'FAST_TRAVEL', target });
    },
    [beginTransitionReset]
  );

  const handleAdvanceStage = useCallback(() => {
    const current = stateRef.current;
    if (isTransitioning(current) || !getNextStage(current.currentStage)) return;
    beginTransitionReset();
    setModalOpen(false);
    dispatch({ type: 'ADVANCE_STAGE' });
  }, [beginTransitionReset]);

  const handleRetreatStage = useCallback(() => {
    const current = stateRef.current;
    if (isTransitioning(current) || !getPreviousStage(current.currentStage)) {
      return;
    }
    beginTransitionReset();
    setModalOpen(false);
    dispatch({ type: 'RETREAT_STAGE' });
  }, [beginTransitionReset]);

  const handleTransitionProgress = useCallback(
    (progress: number, runId: number) => {
      if (runId !== transitionRunIdRef.current) return;
      const step = Math.round(progress * 50);
      if (step !== lastProgressStepRef.current) {
        lastProgressStepRef.current = step;
        dispatch({ type: 'SET_TRANSITION_PROGRESS', progress: step / 50 });
      }
    },
    []
  );

  const handleTransitionMidpoint = useCallback((runId: number) => {
    if (runId !== transitionRunIdRef.current) return;
    setSwappedAtMidpoint(true);
  }, []);

  const handleTransitionComplete = useCallback((runId: number) => {
    if (runId !== transitionRunIdRef.current) return;
    dispatch({ type: 'COMPLETE_TRANSITION' });
    setSwappedAtMidpoint(false);
    lastProgressStepRef.current = -1;
  }, []);

  const handleToggleScenery = useCallback(() => {
    if (renderedStageRef.current === 'cufe') {
      dispatch({ type: 'TOGGLE_CUFE_SKY' });
    } else {
      dispatch({ type: 'TOGGLE_WORLD_TIME' });
    }
    triggerSfx(() => audioEngine.playSelect());
  }, [triggerSfx]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !audioEngine.isMuted();
    audioEngine.setMuted(nextMuted);
    setMuted(nextMuted);

    if (!nextMuted) {
      triggerSfx(() => audioEngine.playSelect());
    }
  }, [triggerSfx]);

  const handleToggleDevHud = useCallback(() => {
    dispatch({ type: 'TOGGLE_DEV_HUD' });
    triggerSfx(() => audioEngine.playSelect());
  }, [triggerSfx]);

  const handleToggleWireframes = useCallback(() => {
    dispatch({ type: 'TOGGLE_WIREFRAMES' });
    triggerSfx(() => audioEngine.playSelect());
  }, [triggerSfx]);

  const handleOpenCv = useCallback(() => {
    triggerSfx(() => audioEngine.playSelect());
  }, [triggerSfx]);

  const handleActiveProjectChange = useCallback((projectId: string | null) => {
    dispatch({ type: 'SET_ACTIVE_PROJECT', projectId });
  }, []);

  // Global keyboard shortcuts:
  // 1-4 fast travel, Q/E previous/next stage (when not in modal/input),
  // Shift+D hidden dev HUD (keeps lowercase d free for walking right),
  // M mute, L lighting. ArrowLeft/ArrowRight & a/d drive stage walkway movement in scenes.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = event.key.toLowerCase();

      if (key === '1' || key === '2' || key === '3' || key === '4') {
        const targetStage = STAGE_ORDER[Number(key) - 1];
        if (targetStage) {
          event.preventDefault();
          handleFastTravel(targetStage);
        }
        return;
      }

      const inModal =
        modalOpenRef.current || Boolean(target?.closest('[role="dialog"]'));

      if (!inModal && key === 'q') {
        event.preventDefault();
        handleRetreatStage();
        return;
      }

      if (!inModal && key === 'e') {
        event.preventDefault();
        handleAdvanceStage();
        return;
      }

      if (event.shiftKey && key === 'd') {
        event.preventDefault();
        handleToggleDevHud();
        return;
      }

      if (!event.shiftKey && key === 'm') {
        event.preventDefault();
        handleToggleMute();
        return;
      }

      if (!event.shiftKey && key === 'l') {
        event.preventDefault();
        handleToggleScenery();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    handleAdvanceStage,
    handleFastTravel,
    handleRetreatStage,
    handleToggleDevHud,
    handleToggleMute,
    handleToggleScenery,
  ]);

  // Wheel & Touch Swipe stage navigation when no detail modal is open
  useEffect(() => {
    const isInsideOverlayUi = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(
        target.closest('[role="dialog"], nav, aside, .overflow-x-auto')
      );
    };

    const handleWheel = (event: WheelEvent) => {
      if (
        modalOpenRef.current ||
        isTransitioning(stateRef.current) ||
        isInsideOverlayUi(event.target)
      ) {
        return;
      }

      const now = performance.now();
      if (now - lastNavTriggerRef.current < NAV_COOLDOWN_MS) {
        return;
      }

      const primaryDelta =
        Math.abs(event.deltaY) >= Math.abs(event.deltaX)
          ? event.deltaY
          : event.deltaX;

      if (Math.abs(primaryDelta) < WHEEL_THRESHOLD) {
        return;
      }

      if (primaryDelta > 0) {
        handleAdvanceStage();
      } else {
        handleRetreatStage();
      }
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (
        modalOpenRef.current ||
        isTransitioning(stateRef.current) ||
        isInsideOverlayUi(event.target) ||
        event.touches.length !== 1
      ) {
        touchStartRef.current = null;
        return;
      }
      const touch = event.touches[0];
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    };

    const handleTouchEnd = (event: TouchEvent) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || modalOpenRef.current || isTransitioning(stateRef.current)) {
        return;
      }

      const now = performance.now();
      if (now - lastNavTriggerRef.current < NAV_COOLDOWN_MS) {
        return;
      }

      const touch = event.changedTouches[0];
      if (!touch) return;

      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (Math.abs(dx) >= Math.abs(dy)) {
        if (dx <= -TOUCH_SWIPE_X_THRESHOLD) {
          handleAdvanceStage();
        } else if (dx >= TOUCH_SWIPE_X_THRESHOLD) {
          handleRetreatStage();
        }
      } else if (dy <= -TOUCH_SWIPE_Y_THRESHOLD) {
        handleAdvanceStage();
      } else if (dy >= TOUCH_SWIPE_Y_THRESHOLD) {
        handleRetreatStage();
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [handleAdvanceStage, handleRetreatStage]);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0b0e17] text-[#f4efe3] select-none">
      {/* Active 2.5D Pixel Art Stage */}
      <main className="relative w-full h-[100dvh]">
        {renderedStage === 'cufe' ? (
          <CufeScene
            cufeSky={state.cufeSky}
            showWireframes={state.showWireframes}
            isTransitioning={transitioning}
            onAdvanceToSmartVillage={handleAdvanceStage}
            onPanelOpenChange={setModalOpen}
          />
        ) : null}

        {renderedStage === 'smart-village' ? (
          <SmartVillageScene
            worldTime={state.worldTime}
            showWireframes={state.showWireframes}
            isTransitioning={transitioning}
            onRetreatToCufe={handleRetreatStage}
            onAdvanceToArcadeLab={handleAdvanceStage}
            onPanelOpenChange={setModalOpen}
          />
        ) : null}

        {renderedStage === 'arcade-lab' ? (
          <ArcadeScene
            worldTime={state.worldTime}
            showWireframes={state.showWireframes}
            isTransitioning={transitioning}
            activeProjectId={state.activeProjectId}
            onActiveProjectChange={handleActiveProjectChange}
            onRetreatToSmartVillage={handleRetreatStage}
            onAdvanceToHome={handleAdvanceStage}
            onPanelOpenChange={setModalOpen}
          />
        ) : null}

        {renderedStage === 'home' ? (
          <HomeScene
            worldTime={state.worldTime}
            showWireframes={state.showWireframes}
            isTransitioning={transitioning}
            onRetreatToArcadeLab={handleRetreatStage}
            onPanelOpenChange={setModalOpen}
          />
        ) : null}
      </main>

      {/* Egyptian HiAce Microbus Transition (All Stage-to-Stage Routes) */}
      <StageTransition
        transitionId={transitionRunId}
        transition={state.transition}
        fromStage={transitionFromStage}
        targetStage={state.targetStage}
        onProgress={handleTransitionProgress}
        onMidpoint={handleTransitionMidpoint}
        onComplete={handleTransitionComplete}
      />

      {/* Persistent Arcade HUD Strip + Compact Audio Prompt Tucked Cleanly Below */}
      <ArcadeHud
        currentStage={renderedStage}
        targetStage={state.targetStage}
        isTransitioning={transitioning}
        cufeSky={state.cufeSky}
        worldTime={state.worldTime}
        muted={muted}
        audioUnlocked={audioUnlocked}
        onFastTravel={handleFastTravel}
        onToggleScenery={handleToggleScenery}
        onToggleMute={handleToggleMute}
        onOpenCv={handleOpenCv}
        belowHudSlot={
          <AudioPromptPill
            inline
            isUnlocked={audioUnlocked}
            onUnlock={unlockAudio}
          />
        }
      />

      {/* Live Dev Telemetry & Wireframe Overlay (hidden Shift+D shortcut) */}
      <DevHudOverlay
        state={state}
        lighting={lighting}
        audioUnlocked={audioUnlocked}
        muted={muted}
        onToggleWireframes={handleToggleWireframes}
        onClose={handleToggleDevHud}
      />
    </div>
  );
}
