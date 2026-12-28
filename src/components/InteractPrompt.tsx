export interface InteractPromptProps {
  label: string;
  onActivate: () => void;
}

export function InteractPrompt({ label, onActivate }: InteractPromptProps) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onActivate();
      }}
      aria-label={`Interact: ${label}`}
      className="pointer-events-auto pixel-bezel-warm min-h-[44px] sm:min-h-[32px] min-w-[44px] px-2.5 py-1.5 flex items-center gap-1.5 whitespace-nowrap cursor-pointer bg-[#111624]/95 hover:bg-[#1e263b] shadow-[0_0_16px_rgba(246,196,83,0.75)]"
    >
      <span className="px-1.5 py-0.5 bg-[#F6C453] text-[#111521] font-pixel text-[8px] leading-none">
        [ENTER]
      </span>
      <span className="font-pixel text-[8px] text-[#fff8e7] tracking-wider leading-none">
        {label}
      </span>
    </button>
  );
}
