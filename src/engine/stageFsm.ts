export type StageId = 'cufe' | 'smart-village' | 'arcade-lab' | 'home';

export type TransitionKind = 'idle' | 'microbus';

export type CufeSky = 'sky-blue' | 'sunset';

export type WorldTime = 'day' | 'night';

export interface LightingState {
  cufeSky: CufeSky;
  worldTime: WorldTime;
}

export interface DevModeState {
  devHudOpen: boolean;
  showWireframes: boolean;
}

export interface StageState extends LightingState, DevModeState {
  currentStage: StageId;
  previousStage: StageId | null;
  targetStage: StageId | null;
  transition: TransitionKind;
  transitionProgress: number;
  scrollProgress: number;
  scrollLocked: boolean;
  hasStarted: boolean;
  activeProjectId: string | null;
}

export interface StageMeta {
  id: StageId;
  index: number;
  label: string;
  shortLabel: string;
  locationTag: string;
  worldCode: string;
}

export interface EffectiveLighting {
  skyVariant: 'cufe-sky-blue' | 'cufe-sunset' | 'world-day' | 'world-night';
  sunRaysEnabled: boolean;
  sunRayAngleDeg: number;
  sunRayOpacity: number;
  nightGlowEnabled: boolean;
  starsEnabled: boolean;
}

export const STAGE_ORDER: readonly StageId[] = [
  'cufe',
  'smart-village',
  'arcade-lab',
  'home',
] as const;

export const STAGE_META: Readonly<Record<StageId, StageMeta>> = {
  cufe: {
    id: 'cufe',
    index: 0,
    label: 'Cairo University — CUFE',
    shortLabel: 'CUFE',
    locationTag: 'Giza Campus',
    worldCode: 'WORLD 1-1',
  },
  'smart-village': {
    id: 'smart-village',
    index: 1,
    label: 'Smart Village',
    shortLabel: 'Smart Village',
    locationTag: '6th of October Tech Park',
    worldCode: 'WORLD 1-2',
  },
  'arcade-lab': {
    id: 'arcade-lab',
    index: 2,
    label: 'Arcade Lab',
    shortLabel: 'Arcade Lab',
    locationTag: '7 Engineering Cabinets',
    worldCode: 'WORLD 1-3',
  },
  home: {
    id: 'home',
    index: 3,
    label: 'Home // Cairo',
    shortLabel: 'Home',
    locationTag: 'Cairo, Egypt',
    worldCode: 'WORLD 1-4',
  },
};

export type StageAction =
  | { type: 'PRESS_START' }
  | { type: 'SCROLL_UPDATE'; progress: number }
  | { type: 'ADVANCE_STAGE' }
  | { type: 'RETREAT_STAGE' }
  | {
      type: 'START_TRANSITION';
      target: StageId;
      kind?: Exclude<TransitionKind, 'idle'>;
      viaFastTravel?: boolean;
    }
  | { type: 'FAST_TRAVEL'; target: StageId }
  | { type: 'SET_TRANSITION_PROGRESS'; progress: number }
  | { type: 'COMPLETE_TRANSITION' }
  | { type: 'CANCEL_TRANSITION' }
  | { type: 'SET_CUFE_SKY'; sky: CufeSky }
  | { type: 'TOGGLE_CUFE_SKY' }
  | { type: 'SET_WORLD_TIME'; time: WorldTime }
  | { type: 'TOGGLE_WORLD_TIME' }
  | { type: 'SET_DEV_HUD'; open: boolean }
  | { type: 'TOGGLE_DEV_HUD' }
  | { type: 'SET_WIREFRAMES'; enabled: boolean }
  | { type: 'TOGGLE_WIREFRAMES' }
  | { type: 'SET_ACTIVE_PROJECT'; projectId: string | null }
  | { type: 'RESET_FSM' };

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function getStageIndex(stage: StageId): number {
  return STAGE_META[stage].index;
}

export function getNextStage(stage: StageId): StageId | null {
  const nextIndex = getStageIndex(stage) + 1;
  return nextIndex < STAGE_ORDER.length ? STAGE_ORDER[nextIndex] : null;
}

export function getPreviousStage(stage: StageId): StageId | null {
  const prevIndex = getStageIndex(stage) - 1;
  return prevIndex >= 0 ? STAGE_ORDER[prevIndex] : null;
}

export function resolveTransitionKind(
  from: StageId,
  to: StageId,
  _viaFastTravel = false
): TransitionKind {
  if (from === to) return 'idle';
  return 'microbus';
}

export function isTransitioning(state: StageState): boolean {
  return state.transition !== 'idle';
}

export function canAcceptScroll(state: StageState): boolean {
  return state.transition === 'idle' && !state.scrollLocked;
}

export function getEffectiveLighting(state: StageState): EffectiveLighting {
  if (state.currentStage === 'cufe') {
    if (state.cufeSky === 'sunset') {
      return {
        skyVariant: 'cufe-sunset',
        sunRaysEnabled: true,
        sunRayAngleDeg: 28,
        sunRayOpacity: 0.42,
        nightGlowEnabled: false,
        starsEnabled: false,
      };
    }

    return {
      skyVariant: 'cufe-sky-blue',
      sunRaysEnabled: true,
      sunRayAngleDeg: 16,
      sunRayOpacity: 0.28,
      nightGlowEnabled: false,
      starsEnabled: false,
    };
  }

  if (state.worldTime === 'night') {
    return {
      skyVariant: 'world-night',
      sunRaysEnabled: false,
      sunRayAngleDeg: 0,
      sunRayOpacity: 0,
      nightGlowEnabled: true,
      starsEnabled: true,
    };
  }

  return {
    skyVariant: 'world-day',
    sunRaysEnabled: state.currentStage !== 'arcade-lab',
    sunRayAngleDeg: 18,
    sunRayOpacity: state.currentStage === 'arcade-lab' ? 0 : 0.26,
    nightGlowEnabled: state.currentStage === 'arcade-lab',
    starsEnabled: false,
  };
}

export function createInitialStageState(
  overrides: Partial<StageState> = {}
): StageState {
  const base: StageState = {
    currentStage: 'cufe',
    previousStage: null,
    targetStage: null,
    transition: 'idle',
    transitionProgress: 0,
    scrollProgress: 0,
    scrollLocked: false,
    cufeSky: 'sunset',
    worldTime: 'night',
    devHudOpen: false,
    showWireframes: false,
    hasStarted: false,
    activeProjectId: null,
  };

  const merged: StageState = { ...base, ...overrides };
  return {
    ...merged,
    transitionProgress: clampUnit(merged.transitionProgress),
    scrollProgress: clampUnit(merged.scrollProgress),
    scrollLocked: merged.transition !== 'idle' || merged.scrollLocked,
  };
}

export function stageReducer(
  state: StageState,
  action: StageAction
): StageState {
  switch (action.type) {
    case 'PRESS_START': {
      if (state.hasStarted) return state;
      return { ...state, hasStarted: true };
    }

    case 'SCROLL_UPDATE': {
      // Decouple scroll scrubbing from active scripted or warp transitions.
      if (!canAcceptScroll(state)) return state;
      const nextProgress = clampUnit(action.progress);
      if (nextProgress === state.scrollProgress) return state;
      return { ...state, scrollProgress: nextProgress };
    }

    case 'ADVANCE_STAGE': {
      if (isTransitioning(state)) return state;
      const next = getNextStage(state.currentStage);
      if (!next) return state;
      const kind = resolveTransitionKind(state.currentStage, next, false);
      if (kind === 'idle') return state;
      return {
        ...state,
        targetStage: next,
        transition: kind,
        transitionProgress: 0,
        scrollLocked: true,
        activeProjectId: next === 'arcade-lab' ? state.activeProjectId : null,
      };
    }

    case 'RETREAT_STAGE': {
      if (isTransitioning(state)) return state;
      const prev = getPreviousStage(state.currentStage);
      if (!prev) return state;
      const kind = resolveTransitionKind(state.currentStage, prev, false);
      if (kind === 'idle') return state;
      return {
        ...state,
        targetStage: prev,
        transition: kind,
        transitionProgress: 0,
        scrollLocked: true,
        activeProjectId: prev === 'arcade-lab' ? state.activeProjectId : null,
      };
    }

    case 'START_TRANSITION': {
      const canInterrupt = action.viaFastTravel === true;
      if (action.target === state.currentStage && !isTransitioning(state)) {
        return state;
      }
      if (isTransitioning(state) && !canInterrupt) {
        return state;
      }
      const kind =
        action.kind ??
        resolveTransitionKind(
          state.currentStage,
          action.target,
          Boolean(action.viaFastTravel)
        );
      if (kind === 'idle') return state;
      return {
        ...state,
        targetStage: action.target,
        transition: kind,
        transitionProgress: 0,
        scrollLocked: true,
        activeProjectId:
          action.target === 'arcade-lab' ? state.activeProjectId : null,
      };
    }

    case 'FAST_TRAVEL': {
      if (action.target === state.currentStage && !isTransitioning(state)) {
        return { ...state, scrollProgress: 0 };
      }
      return {
        ...state,
        targetStage: action.target,
        transition: 'microbus',
        transitionProgress: 0,
        scrollLocked: true,
        activeProjectId:
          action.target === 'arcade-lab' ? state.activeProjectId : null,
      };
    }

    case 'SET_TRANSITION_PROGRESS': {
      if (!isTransitioning(state)) return state;
      const nextProgress = clampUnit(action.progress);
      if (nextProgress === state.transitionProgress) return state;
      return { ...state, transitionProgress: nextProgress };
    }

    case 'COMPLETE_TRANSITION': {
      if (!isTransitioning(state) || !state.targetStage) {
        return {
          ...state,
          transition: 'idle',
          transitionProgress: 0,
          targetStage: null,
          scrollLocked: false,
        };
      }

      return {
        ...state,
        previousStage: state.currentStage,
        currentStage: state.targetStage,
        targetStage: null,
        transition: 'idle',
        transitionProgress: 0,
        scrollProgress: 0,
        scrollLocked: false,
      };
    }

    case 'CANCEL_TRANSITION': {
      if (!isTransitioning(state)) return state;
      return {
        ...state,
        targetStage: null,
        transition: 'idle',
        transitionProgress: 0,
        scrollLocked: false,
      };
    }

    case 'SET_CUFE_SKY': {
      if (state.cufeSky === action.sky) return state;
      return { ...state, cufeSky: action.sky };
    }

    case 'TOGGLE_CUFE_SKY': {
      return {
        ...state,
        cufeSky: state.cufeSky === 'sky-blue' ? 'sunset' : 'sky-blue',
      };
    }

    case 'SET_WORLD_TIME': {
      if (state.worldTime === action.time) return state;
      return { ...state, worldTime: action.time };
    }

    case 'TOGGLE_WORLD_TIME': {
      return {
        ...state,
        worldTime: state.worldTime === 'day' ? 'night' : 'day',
      };
    }

    case 'SET_DEV_HUD': {
      if (state.devHudOpen === action.open) return state;
      return { ...state, devHudOpen: action.open };
    }

    case 'TOGGLE_DEV_HUD': {
      return { ...state, devHudOpen: !state.devHudOpen };
    }

    case 'SET_WIREFRAMES': {
      if (state.showWireframes === action.enabled) return state;
      return { ...state, showWireframes: action.enabled };
    }

    case 'TOGGLE_WIREFRAMES': {
      return { ...state, showWireframes: !state.showWireframes };
    }

    case 'SET_ACTIVE_PROJECT': {
      if (state.activeProjectId === action.projectId) return state;
      return { ...state, activeProjectId: action.projectId };
    }

    case 'RESET_FSM': {
      return createInitialStageState({ hasStarted: state.hasStarted });
    }

    default: {
      const exhaustiveCheck: never = action;
      return exhaustiveCheck;
    }
  }
}
