import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SpeakerOnIcon } from './PixelIcons';

export interface AudioPromptPillProps {
  isUnlocked: boolean;
  onUnlock: (forceUnmute?: boolean) => void | Promise<unknown>;
  /** Render inline inside top-right HUD stack instead of fixed positioning */
  inline?: boolean;
}

export function AudioPromptPill({
  isUnlocked,
  onUnlock,
  inline = false,
}: AudioPromptPillProps) {
  useEffect(() => {
    if (isUnlocked) return;

    const handleFirstDocumentClick = () => {
      void onUnlock(false);
    };

    document.addEventListener('click', handleFirstDocumentClick, {
      once: true,
    });

    return () => {
      document.removeEventListener('click', handleFirstDocumentClick);
    };
  }, [isUnlocked, onUnlock]);

  return (
    <AnimatePresence>
      {!isUnlocked ? (
        <motion.div
          key="audio-prompt-pill"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: 'linear' }}
          className={
            inline
              ? 'relative z-40'
              : 'fixed top-[72px] right-2 sm:top-[76px] sm:right-3 z-40'
          }
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              void onUnlock(true);
            }}
            aria-label="Enable chiptune soundtrack"
            className="pixel-bezel-warm pixel-btn min-h-[44px] min-w-[44px] px-2.5 sm:px-3 py-1.5 flex items-center gap-2 text-[#f4efe3] hover:border-[#F6C453]"
          >
            <span
              aria-hidden="true"
              className="w-2 h-2 bg-[#F6C453] shrink-0 pixel-led-blink"
            />
            <SpeakerOnIcon size={14} className="text-[#F6C453]" />
            <span className="font-pixel text-[9px] sm:text-[10px] tracking-wider leading-none whitespace-nowrap">
              <span className="sm:hidden">ENABLE AUDIO</span>
              <span className="hidden sm:inline">ENABLE SOUNDTRACK</span>
            </span>
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
