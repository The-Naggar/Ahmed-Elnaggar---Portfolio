import type { SVGProps } from 'react';

export interface PixelIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
  title?: string;
}

function PixelSvg({
  size = 16,
  title,
  className,
  children,
  ...rest
}: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      className={`shrink-0 pixelated ${className ?? ''}`.trim()}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export function SpeakerOnIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Speaker body */}
      <rect x="2" y="6" width="3" height="4" />
      <rect x="5" y="5" width="1" height="6" />
      <rect x="6" y="4" width="1" height="8" />
      <rect x="7" y="3" width="2" height="10" />
      {/* Inner sound wave */}
      <rect x="10" y="5" width="1" height="1" />
      <rect x="11" y="6" width="1" height="4" />
      <rect x="10" y="10" width="1" height="1" />
      {/* Outer sound wave */}
      <rect x="12" y="3" width="1" height="1" />
      <rect x="13" y="4" width="1" height="2" />
      <rect x="14" y="6" width="1" height="4" />
      <rect x="13" y="10" width="1" height="2" />
      <rect x="12" y="12" width="1" height="1" />
    </PixelSvg>
  );
}

export function SpeakerOffIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Speaker body */}
      <rect x="2" y="6" width="3" height="4" />
      <rect x="5" y="5" width="1" height="6" />
      <rect x="6" y="4" width="1" height="8" />
      <rect x="7" y="3" width="2" height="10" />
      {/* Pixel X */}
      <rect x="10" y="5" width="1" height="1" />
      <rect x="14" y="5" width="1" height="1" />
      <rect x="11" y="6" width="1" height="1" />
      <rect x="13" y="6" width="1" height="1" />
      <rect x="12" y="7" width="1" height="2" />
      <rect x="11" y="9" width="1" height="1" />
      <rect x="13" y="9" width="1" height="1" />
      <rect x="10" y="10" width="1" height="1" />
      <rect x="14" y="10" width="1" height="1" />
    </PixelSvg>
  );
}

export function SunIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Cardinal rays */}
      <rect x="7" y="1" width="2" height="2" />
      <rect x="7" y="13" width="2" height="2" />
      <rect x="1" y="7" width="2" height="2" />
      <rect x="13" y="7" width="2" height="2" />
      {/* Diagonal rays */}
      <rect x="3" y="3" width="1" height="1" />
      <rect x="12" y="3" width="1" height="1" />
      <rect x="3" y="12" width="1" height="1" />
      <rect x="12" y="12" width="1" height="1" />
      {/* Sun disk */}
      <rect x="6" y="4" width="4" height="1" />
      <rect x="5" y="5" width="6" height="6" />
      <rect x="4" y="6" width="8" height="4" />
      <rect x="6" y="11" width="4" height="1" />
    </PixelSvg>
  );
}

export function SunsetIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Upper rays */}
      <rect x="7" y="2" width="2" height="2" />
      <rect x="3" y="4" width="1" height="1" />
      <rect x="12" y="4" width="1" height="1" />
      <rect x="1" y="8" width="2" height="1" />
      <rect x="13" y="8" width="2" height="1" />
      {/* Setting sun dome */}
      <rect x="6" y="5" width="4" height="1" />
      <rect x="5" y="6" width="6" height="1" />
      <rect x="4" y="7" width="8" height="3" />
      {/* Horizon line */}
      <rect x="1" y="11" width="14" height="1" />
      {/* Shimmer reflection bars */}
      <rect x="3" y="13" width="10" height="1" />
      <rect x="6" y="15" width="4" height="1" />
    </PixelSvg>
  );
}

export function MoonIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Pixel crescent */}
      <rect x="6" y="2" width="4" height="1" />
      <rect x="4" y="3" width="4" height="1" />
      <rect x="3" y="4" width="3" height="2" />
      <rect x="2" y="6" width="3" height="4" />
      <rect x="3" y="10" width="3" height="2" />
      <rect x="4" y="12" width="5" height="1" />
      <rect x="6" y="13" width="5" height="1" />
      <rect x="9" y="11" width="3" height="1" />
      <rect x="11" y="10" width="2" height="1" />
      {/* Stars */}
      <rect x="12" y="3" width="1" height="1" />
      <rect x="11" y="4" width="3" height="1" />
      <rect x="12" y="5" width="1" height="1" />
      <rect x="14" y="7" width="1" height="1" />
    </PixelSvg>
  );
}

export function TerminalIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Outer monitor frame */}
      <rect x="1" y="2" width="14" height="1" />
      <rect x="1" y="13" width="14" height="1" />
      <rect x="1" y="3" width="1" height="10" />
      <rect x="14" y="3" width="1" height="10" />
      {/* Title bar divider */}
      <rect x="2" y="4" width="12" height="1" />
      {/* Prompt chevron > */}
      <rect x="3" y="6" width="1" height="1" />
      <rect x="4" y="7" width="1" height="1" />
      <rect x="5" y="8" width="1" height="1" />
      <rect x="4" y="9" width="1" height="1" />
      <rect x="3" y="10" width="1" height="1" />
      {/* Underscore cursor */}
      <rect x="8" y="10" width="4" height="1" />
    </PixelSvg>
  );
}

export function DownloadIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Arrow shaft */}
      <rect x="7" y="2" width="2" height="6" />
      {/* Arrowhead */}
      <rect x="4" y="7" width="8" height="1" />
      <rect x="5" y="8" width="6" height="1" />
      <rect x="6" y="9" width="4" height="1" />
      <rect x="7" y="10" width="2" height="1" />
      {/* Base tray */}
      <rect x="2" y="10" width="1" height="3" />
      <rect x="13" y="10" width="1" height="3" />
      <rect x="2" y="13" width="12" height="2" />
    </PixelSvg>
  );
}

export function GateIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Cairo University dome finial + dome */}
      <rect x="7" y="1" width="2" height="1" />
      <rect x="6" y="2" width="4" height="1" />
      <rect x="5" y="3" width="6" height="2" />
      <rect x="4" y="5" width="8" height="1" />
      {/* Architrave / cornice */}
      <rect x="2" y="6" width="12" height="2" />
      {/* Pillars flanking arched portal */}
      <rect x="2" y="8" width="2" height="5" />
      <rect x="5" y="8" width="1" height="5" />
      <rect x="10" y="8" width="1" height="5" />
      <rect x="12" y="8" width="2" height="5" />
      {/* Arch top */}
      <rect x="6" y="8" width="4" height="1" />
      {/* Stepped campus plinth */}
      <rect x="1" y="13" width="14" height="2" />
    </PixelSvg>
  );
}

export function BusIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Roofline */}
      <rect x="2" y="4" width="10" height="1" />
      {/* Upper cabin wall pillars around windows */}
      <rect x="1" y="5" width="2" height="4" />
      <rect x="5" y="5" width="1" height="4" />
      <rect x="9" y="5" width="1" height="4" />
      <rect x="12" y="5" width="1" height="3" />
      <rect x="13" y="6" width="1" height="2" />
      {/* Lower body & front nose */}
      <rect x="1" y="8" width="14" height="3" />
      {/* Bumper & underbody */}
      <rect x="1" y="11" width="2" height="1" />
      <rect x="6" y="11" width="4" height="1" />
      <rect x="13" y="11" width="2" height="1" />
      {/* Wheels */}
      <rect x="3" y="11" width="3" height="2" />
      <rect x="4" y="13" width="1" height="1" />
      <rect x="10" y="11" width="3" height="2" />
      <rect x="11" y="13" width="1" height="1" />
    </PixelSvg>
  );
}

export function ArcadeIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Marquee hood */}
      <rect x="4" y="1" width="9" height="2" />
      <rect x="3" y="3" width="10" height="1" />
      {/* Screen surround (hollow CRT) */}
      <rect x="4" y="4" width="1" height="4" />
      <rect x="11" y="4" width="2" height="4" />
      {/* CRT glint pixel */}
      <rect x="6" y="5" width="2" height="1" />
      {/* Control deck + stick */}
      <rect x="5" y="7" width="1" height="1" />
      <rect x="2" y="8" width="11" height="2" />
      {/* Lower cabinet body */}
      <rect x="4" y="10" width="9" height="1" />
      <rect x="4" y="11" width="3" height="3" />
      <rect x="10" y="11" width="3" height="3" />
      {/* Coin return slot center */}
      <rect x="7" y="11" width="3" height="1" />
      <rect x="8" y="12" width="1" height="1" />
      {/* Cabinet base */}
      <rect x="3" y="14" width="10" height="1" />
    </PixelSvg>
  );
}

export function HomeIcon(props: PixelIconProps) {
  return (
    <PixelSvg {...props}>
      {/* Chimney */}
      <rect x="11" y="2" width="2" height="3" />
      {/* Stepped pixel roof */}
      <rect x="7" y="2" width="2" height="1" />
      <rect x="6" y="3" width="4" height="1" />
      <rect x="5" y="4" width="6" height="1" />
      <rect x="4" y="5" width="8" height="1" />
      <rect x="3" y="6" width="10" height="1" />
      <rect x="1" y="7" width="14" height="1" />
      {/* House walls around door and window */}
      <rect x="3" y="8" width="10" height="1" />
      <rect x="3" y="9" width="2" height="5" />
      <rect x="5" y="9" width="4" height="1" />
      <rect x="9" y="9" width="1" height="5" />
      <rect x="10" y="9" width="3" height="1" />
      <rect x="12" y="10" width="1" height="4" />
      <rect x="10" y="12" width="2" height="2" />
      {/* Door jambs */}
      <rect x="5" y="10" width="1" height="4" />
      <rect x="8" y="10" width="1" height="4" />
      {/* Ground foundation */}
      <rect x="2" y="14" width="12" height="1" />
    </PixelSvg>
  );
}
