import { useState, type ComponentType, type ReactNode } from 'react';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import type { CufeSky, StageId, WorldTime } from '../engine/stageFsm';
import {
  ArcadeIcon,
  BusIcon,
  DownloadIcon,
  GateIcon,
  HomeIcon,
  MoonIcon,
  SpeakerOffIcon,
  SpeakerOnIcon,
  SunIcon,
  SunsetIcon,
  type PixelIconProps,
} from './PixelIcons';

interface StageButtonSpec {
  readonly id: StageId;
  readonly code: string;
  readonly label: string;
  readonly Icon: ComponentType<PixelIconProps>;
}

const HUD_STAGES: readonly StageButtonSpec[] = [
  { id: 'cufe', code: '01', label: 'CUFE', Icon: GateIcon },
  { id: 'smart-village', code: '02', label: 'SMART VILLAGE', Icon: BusIcon },
  { id: 'arcade-lab', code: '03', label: 'ARCADE', Icon: ArcadeIcon },
  { id: 'home', code: '04', label: 'HOME', Icon: HomeIcon },
] as const;

export interface ArcadeHudProps {
  currentStage: StageId;
  targetStage: StageId | null;
  isTransitioning: boolean;
  cufeSky: CufeSky;
  worldTime: WorldTime;
  muted: boolean;
  audioUnlocked: boolean;
  onFastTravel: (target: StageId) => void;
  onToggleScenery: () => void;
  onToggleMute: () => void;
  onOpenCv: () => void;
  /** Optional compact status element tucked cleanly below top-right HUD (e.g. AudioPromptPill) */
  belowHudSlot?: ReactNode;
}

export function ArcadeHud({
  currentStage,
  targetStage,
  isTransitioning,
  cufeSky,
  worldTime,
  muted,
  audioUnlocked,
  onFastTravel,
  onToggleScenery,
  onToggleMute,
  onOpenCv,
  belowHudSlot,
}: ArcadeHudProps) {
  const [mobileExpanded, setMobileExpanded] = useState(true);

  const isCufe = currentStage === 'cufe';
  const activeStageSpec =
    HUD_STAGES.find((item) => item.id === currentStage) ?? HUD_STAGES[0];

  const sceneryLabel = isCufe
    ? cufeSky === 'sky-blue'
      ? 'Switch CUFE sky to sunset'
      : 'Switch CUFE sky to sky blue'
    : worldTime === 'day'
      ? 'Switch world lighting to night'
      : 'Switch world lighting to day';

  const muteAriaLabel = muted
    ? 'Unmute soundtrack and effects'
    : audioUnlocked
      ? 'Mute soundtrack and effects'
      : 'Mute soundtrack before playback';

  return (
    <div className="fixed top-2 right-2 sm:top-3 sm:right-3 z-40 flex flex-col items-end gap-1.5 max-w-[calc(100vw-1rem)] pointer-events-none">
      <nav
        aria-label="Arcade stage navigation and controls"
        className="flex flex-col items-end gap-1.5 max-w-full pointer-events-auto"
      >
        {/* Mobile collapse / quick bar */}
        <div className="flex lg:hidden items-center gap-1.5 pixel-bezel p-1">
          <button
            type="button"
            onClick={() => setMobileExpanded((prev) => !prev)}
            aria-expanded={mobileExpanded}
            aria-label={mobileExpanded ? 'Collapse HUD strip' : 'Expand HUD strip'}
            className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-2 font-pixel text-[10px] tracking-wide"
          >
            <activeStageSpec.Icon size={14} className="text-[#F6C453]" />
            <span>{activeStageSpec.code}</span>
            <span className="font-mono text-[10px] text-[#9aa6c1]">
              {mobileExpanded ? '[-]' : '[+]'}
            </span>
          </button>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggleMute();
            }}
            aria-label={muteAriaLabel}
            aria-pressed={muted}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center ${
              muted
                ? 'pixel-btn text-[#f87171]'
                : audioUnlocked
                  ? 'pixel-btn text-[#4ade80]'
                  : 'pixel-btn text-[#F6C453]'
            }`}
          >
            {muted ? <SpeakerOffIcon size={16} /> : <SpeakerOnIcon size={16} />}
          </button>
        </div>

        {/* Main pixel-bezel strip (always visible on lg+, collapsible scrollable strip on mobile) */}
        <div
          className={`${
            mobileExpanded ? 'flex' : 'hidden lg:flex'
          } pixel-bezel p-1.5 items-center gap-1.5 max-w-[calc(100vw-1rem)] overflow-x-auto no-scrollbar`}
        >
          {/* Stage Fast-Travel Buttons */}
          <div
            role="group"
            aria-label="Stage fast travel"
            className="flex items-center gap-1 shrink-0"
          >
            {HUD_STAGES.map(({ id, code, label, Icon }) => {
              const isActive = currentStage === id && !isTransitioning;
              const isTarget = isTransitioning && targetStage === id;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onFastTravel(id)}
                  aria-current={isActive ? 'step' : undefined}
                  title={`Warp to ${code} ${label}`}
                  className={`min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-1.5 shrink-0 font-arcade text-[11px] leading-none tracking-tight ${
                    isActive || isTarget ? 'pixel-btn-active' : 'pixel-btn'
                  }`}
                >
                  <Icon
                    size={15}
                    className={
                      isActive || isTarget ? 'text-[#111521]' : 'text-[#F6C453]'
                    }
                  />
                  <span className="font-pixel text-[9px] opacity-80">
                    {code}
                  </span>
                  <span className="whitespace-nowrap">{label}</span>
                </button>
              );
            })}
          </div>

          {/* Pixel Divider */}
          <div
            aria-hidden="true"
            className="w-[2px] h-7 bg-[#2c354c] shrink-0 mx-0.5"
          />

          {/* Context-Aware Scenery Toggle */}
          <button
            type="button"
            onClick={onToggleScenery}
            aria-label={sceneryLabel}
            title={`${sceneryLabel} (Shortcut: L)`}
            className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-2 shrink-0 font-arcade text-[11px] leading-none"
          >
            {isCufe ? (
              <>
                {cufeSky === 'sky-blue' ? (
                  <SunIcon size={15} className="text-[#70B5FF]" />
                ) : (
                  <SunsetIcon size={15} className="text-[#F08849]" />
                )}
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <span
                    className={
                      cufeSky === 'sky-blue'
                        ? 'text-[#70B5FF] font-bold'
                        : 'text-[#6c7896]'
                    }
                  >
                    SKY BLUE
                  </span>
                  <span className="text-[#4a5572]">/</span>
                  <span
                    className={
                      cufeSky === 'sunset'
                        ? 'text-[#F08849] font-bold'
                        : 'text-[#6c7896]'
                    }
                  >
                    SUNSET
                  </span>
                </span>
              </>
            ) : (
              <>
                {worldTime === 'day' ? (
                  <SunIcon size={15} className="text-[#F6C453]" />
                ) : (
                  <MoonIcon size={15} className="text-[#9ec5ff]" />
                )}
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <span
                    className={
                      worldTime === 'day'
                        ? 'text-[#F6C453] font-bold'
                        : 'text-[#6c7896]'
                    }
                  >
                    DAY
                  </span>
                  <span className="text-[#4a5572]">/</span>
                  <span
                    className={
                      worldTime === 'night'
                        ? 'text-[#9ec5ff] font-bold'
                        : 'text-[#6c7896]'
                    }
                  >
                    NIGHT
                  </span>
                </span>
              </>
            )}
          </button>

          {/* Pixel Divider */}
          <div
            aria-hidden="true"
            className="w-[2px] h-7 bg-[#2c354c] shrink-0 mx-0.5"
          />

          {/* Utility Controls: Audio Mute & CV (Dev HUD kept as hidden keyboard shortcut only) */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onToggleMute();
              }}
              aria-label={muteAriaLabel}
              aria-pressed={muted}
              title={`${muteAriaLabel} (Shortcut: M)`}
              className={`hidden lg:flex min-h-[44px] min-w-[44px] items-center justify-center shrink-0 ${
                muted
                  ? 'pixel-btn text-[#f87171]'
                  : audioUnlocked
                    ? 'pixel-btn text-[#4ade80]'
                    : 'pixel-btn text-[#F6C453]'
              }`}
            >
              {muted ? (
                <SpeakerOffIcon size={16} />
              ) : (
                <SpeakerOnIcon size={16} />
              )}
            </button>

            <a
              href={PORTFOLIO_DATA.profile.cvUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onOpenCv}
              aria-label="Open CV on Google Drive"
              title="Open CV on Google Drive"
              className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-1.5 shrink-0 font-arcade text-[11px] leading-none text-[#F6C453]"
            >
              <DownloadIcon size={15} className="text-[#F6C453]" />
              <span>CV</span>
            </a>
          </div>
        </div>
      </nav>

      {/* Compact below-HUD slot (e.g. AudioPromptPill tucked neatly below top-right HUD) */}
      {belowHudSlot ? (
        <div className="pointer-events-auto">{belowHudSlot}</div>
      ) : null}
    </div>
  );
}
