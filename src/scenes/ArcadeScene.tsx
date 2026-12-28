import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BitboyGames } from '../components/arcade/BitboyGames';
import { ProjectWidget } from '../components/arcade/ProjectWidgets';
import { InteractPrompt } from '../components/InteractPrompt';
import { PixelCharacter } from '../components/PixelCharacter';
import {
  SceneViewport,
  type CameraTransform,
} from '../components/SceneViewport';
import {
  PORTFOLIO_DATA,
  type ArcadeProject,
  type ArchNodeLayer,
  type ProjectId,
  type SkillCategoryId,
} from '../data/portfolioData';
import { audioEngine } from '../engine/audioEngine';
import type { WorldTime } from '../engine/stageFsm';
import {
  useStageWalkController,
  type WalkHotspot,
} from '../hooks/useStageWalkController';
import {
  ArcadeIcon,
  BusIcon,
  HomeIcon,
  TerminalIcon,
} from '../ui/PixelIcons';

export interface ArcadeSceneProps {
  /** Active world lighting ('night' default or 'day') */
  worldTime: WorldTime;
  /** Enables wireframe debug overlay */
  showWireframes?: boolean;
  /** Disables interaction while a stage transition is running */
  isTransitioning?: boolean;
  /** Optional externally synced active project id */
  activeProjectId?: string | null;
  /** Notifies parent FSM when a cabinet inspector opens or closes */
  onActiveProjectChange?: (projectId: string | null) => void;
  /** Triggers shutter transition back to Stage 2 (Smart Village) */
  onRetreatToSmartVillage: () => void;
  /** Triggers apartment transition forward to Stage 4 (Home) */
  onAdvanceToHome: () => void;
  /** Notified when any detail modal (CRT Inspector or Skills Loadout) opens/closes */
  onPanelOpenChange?: (open: boolean) => void;
}

interface CabinetSlot {
  readonly projectId: ProjectId;
  readonly code: string;
  readonly shortLabel: string;
  readonly leftPercent: number;
  readonly widthPercent: number;
  readonly centerX: number;
  readonly accent: string;
  readonly glowRgba: string;
}

// Mapped directly onto the 7 pixel arcade cabinets in arcade-night.webp / arcade-day.webp
const CABINET_SLOTS: readonly CabinetSlot[] = [
  {
    projectId: 'systolic',
    code: '01',
    shortLabel: 'SYSTOLIC',
    leftPercent: 8.0,
    widthPercent: 11.2,
    centerX: 13.6,
    accent: '#5CC8FF',
    glowRgba: 'rgba(92, 200, 255, 0.85)',
  },
  {
    projectId: 'bitboy',
    code: '02',
    shortLabel: 'BITBOY',
    leftPercent: 20.0,
    widthPercent: 11.2,
    centerX: 25.6,
    accent: '#4ADE80',
    glowRgba: 'rgba(74, 222, 128, 0.85)',
  },
  {
    projectId: 'tritrack',
    code: '03',
    shortLabel: 'TRI-TRACK',
    leftPercent: 32.0,
    widthPercent: 11.0,
    centerX: 37.5,
    accent: '#F87171',
    glowRgba: 'rgba(248, 113, 113, 0.85)',
  },
  {
    projectId: 'scheduler',
    code: '04',
    shortLabel: 'OS SCHED',
    leftPercent: 44.3,
    widthPercent: 11.4,
    centerX: 50.0,
    accent: '#F6C453',
    glowRgba: 'rgba(246, 196, 83, 0.9)',
  },
  {
    projectId: 'cv-signs',
    code: '05',
    shortLabel: 'CV SIGNS',
    leftPercent: 56.8,
    widthPercent: 11.2,
    centerX: 62.4,
    accent: '#2DD4BF',
    glowRgba: 'rgba(45, 212, 191, 0.85)',
  },
  {
    projectId: 'peerspace',
    code: '06',
    shortLabel: 'PEERSPACE',
    leftPercent: 68.8,
    widthPercent: 11.2,
    centerX: 74.4,
    accent: '#70B5FF',
    glowRgba: 'rgba(112, 181, 255, 0.85)',
  },
  {
    projectId: 'nile-3d',
    code: '07',
    shortLabel: 'NILE 3D',
    leftPercent: 80.8,
    widthPercent: 11.2,
    centerX: 86.4,
    accent: '#FBBF24',
    glowRgba: 'rgba(251, 191, 36, 0.85)',
  },
] as const;

const ARCH_LAYER_STYLES: Readonly<
  Record<
    ArchNodeLayer,
    { border: string; fill: string; text: string; tag: string }
  >
> = {
  input: {
    border: '#70B5FF',
    fill: '#101d33',
    text: '#bfe0ff',
    tag: 'INPUT',
  },
  control: {
    border: '#F6C453',
    fill: '#241d11',
    text: '#ffe8a8',
    tag: 'CONTROL',
  },
  compute: {
    border: '#38D399',
    fill: '#0e241d',
    text: '#b6f7dc',
    tag: 'COMPUTE',
  },
  memory: {
    border: '#C084FC',
    fill: '#1f142e',
    text: '#e6ccff',
    tag: 'MEMORY',
  },
  output: {
    border: '#FB923C',
    fill: '#26170f',
    text: '#ffd8b5',
    tag: 'OUTPUT',
  },
};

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

function PixelLoadoutIcon() {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0 pixelated"
    >
      <rect x="3" y="2" width="10" height="2" />
      <rect x="2" y="4" width="2" height="6" />
      <rect x="12" y="4" width="2" height="6" />
      <rect x="4" y="10" width="2" height="2" />
      <rect x="10" y="10" width="2" height="2" />
      <rect x="6" y="12" width="4" height="2" />
      <rect x="7" y="5" width="2" height="5" />
      <rect x="5" y="7" width="6" height="2" />
    </svg>
  );
}

function PixelExternalLinkIcon() {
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
      <rect x="8" y="2" width="6" height="2" />
      <rect x="12" y="4" width="2" height="4" />
      <rect x="10" y="4" width="2" height="2" />
      <rect x="8" y="6" width="2" height="2" />
      <rect x="6" y="8" width="2" height="2" />
      <rect x="2" y="4" width="4" height="2" />
      <rect x="2" y="6" width="2" height="8" />
      <rect x="4" y="12" width="8" height="2" />
      <rect x="10" y="10" width="2" height="2" />
    </svg>
  );
}

function PixelCodeIcon() {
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
      <rect x="4" y="4" width="2" height="2" />
      <rect x="2" y="6" width="2" height="4" />
      <rect x="4" y="10" width="2" height="2" />
      <rect x="10" y="4" width="2" height="2" />
      <rect x="12" y="6" width="2" height="4" />
      <rect x="10" y="10" width="2" height="2" />
      <rect x="7" y="5" width="2" height="6" />
    </svg>
  );
}

function SkillCategoryBadgeIcon({ category }: { category: SkillCategoryId }) {
  switch (category) {
    case 'languages':
      return <PixelCodeIcon />;
    case 'frontend':
      return <ArcadeIcon size={14} />;
    case 'backend-ml':
      return <TerminalIcon size={14} />;
    case 'systems-tools':
      return <PixelLoadoutIcon />;
  }
}

interface ArchBoxRect {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly w: number;
  readonly h: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

interface ArchLabelRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

type ArchPortDir = 'right' | 'left' | 'down' | 'up';

interface RoutedArchEdge {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
  readonly dashed?: boolean;
  readonly dir: ArchPortDir;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly pathD: string;
  readonly motionD: string;
  readonly labelX: number;
  readonly labelY: number;
  readonly pillW: number;
  readonly pillH: number;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly needsLeader: boolean;
}

const ARCH_VB_W = 840;
const ARCH_VB_H = 310;
const ARCH_BOX_H = 52;
const ARCH_LABEL_H = 16;

function computeArchBoxW(label: string, sublabel?: string): number {
  const maxChars = Math.max(label.length, sublabel?.length ?? 0);
  return Math.round(Math.max(134, Math.min(176, maxChars * 7.2 + 28)));
}

function rectsOverlapWithPad(
  a: ArchLabelRect,
  b: ArchLabelRect,
  pad: number
): boolean {
  return !(
    a.right + pad <= b.left ||
    a.left - pad >= b.right ||
    a.bottom + pad <= b.top ||
    a.top - pad >= b.bottom
  );
}

function renderPixelArrowhead(
  x: number,
  y: number,
  dir: ArchPortDir,
  fill: string
) {
  switch (dir) {
    case 'right':
      return (
        <>
          <rect x={x - 2} y={y - 1} width="2" height="2" fill={fill} />
          <rect x={x - 4} y={y - 2} width="2" height="4" fill={fill} />
          <rect x={x - 6} y={y - 3} width="2" height="6" fill={fill} />
        </>
      );
    case 'left':
      return (
        <>
          <rect x={x} y={y - 1} width="2" height="2" fill={fill} />
          <rect x={x + 2} y={y - 2} width="2" height="4" fill={fill} />
          <rect x={x + 4} y={y - 3} width="2" height="6" fill={fill} />
        </>
      );
    case 'down':
      return (
        <>
          <rect x={x - 1} y={y - 2} width="2" height="2" fill={fill} />
          <rect x={x - 2} y={y - 4} width="4" height="2" fill={fill} />
          <rect x={x - 3} y={y - 6} width="6" height="2" fill={fill} />
        </>
      );
    case 'up':
      return (
        <>
          <rect x={x - 1} y={y} width="2" height="2" fill={fill} />
          <rect x={x - 2} y={y + 2} width="4" height="2" fill={fill} />
          <rect x={x - 3} y={y + 4} width="6" height="2" fill={fill} />
        </>
      );
  }
}

function buildArchLayout(project: ArcadeProject): {
  nodeRects: ArchBoxRect[];
  rectById: Map<string, ArchBoxRect>;
  routedEdges: RoutedArchEdge[];
} {
  const nodeRects: ArchBoxRect[] = project.archNodes.map((node) => {
    const cx = Math.round(20 + (node.x / 100) * 800);
    const cy = Math.round(24 + (node.y / 100) * 262);
    const w = computeArchBoxW(node.label, node.sublabel);
    const h = ARCH_BOX_H;
    const left = Math.round(cx - w / 2);
    const top = Math.round(cy - h / 2);
    return {
      id: node.id,
      cx,
      cy,
      w,
      h,
      left,
      right: left + w,
      top,
      bottom: top + h,
    };
  });

  const rectById = new Map(nodeRects.map((r) => [r.id, r]));

  interface PreliminaryEdge {
    index: number;
    from: string;
    to: string;
    label?: string;
    dashed?: boolean;
    dir: ArchPortDir;
    fromRect: ArchBoxRect;
    toRect: ArchBoxRect;
  }

  const prelim: PreliminaryEdge[] = [];
  project.archEdges.forEach((edge, index) => {
    const fromRect = rectById.get(edge.from);
    const toRect = rectById.get(edge.to);
    if (!fromRect || !toRect) return;

    const sameColumn =
      Math.abs(toRect.cx - fromRect.cx) < (fromRect.w + toRect.w) / 2;
    let dir: ArchPortDir = 'right';
    if (sameColumn && toRect.top - fromRect.bottom >= 20) {
      dir = 'down';
    } else if (sameColumn && fromRect.top - toRect.bottom >= 20) {
      dir = 'up';
    } else if (toRect.cx < fromRect.cx && fromRect.left - toRect.right >= 16) {
      dir = 'left';
    }

    prelim.push({
      index,
      from: edge.from,
      to: edge.to,
      label: edge.label,
      dashed: edge.dashed,
      dir,
      fromRect,
      toRect,
    });
  });

  // Assign spread port offsets when multiple edges share the same side of a box
  const outOffsets = new Map<number, number>();
  const inOffsets = new Map<number, number>();

  const outGroups = new Map<string, PreliminaryEdge[]>();
  const inGroups = new Map<string, PreliminaryEdge[]>();

  for (const item of prelim) {
    const outKey = `${item.from}:${item.dir}`;
    const inKey = `${item.to}:${item.dir}`;
    const outList = outGroups.get(outKey) ?? [];
    outList.push(item);
    outGroups.set(outKey, outList);

    const inList = inGroups.get(inKey) ?? [];
    inList.push(item);
    inGroups.set(inKey, inList);
  }

  for (const group of outGroups.values()) {
    if (group.length <= 1) continue;
    const isHoriz = group[0].dir === 'right' || group[0].dir === 'left';
    group.sort((a, b) =>
      isHoriz ? a.toRect.cy - b.toRect.cy : a.toRect.cx - b.toRect.cx
    );
    const span = isHoriz ? 18 : 28;
    group.forEach((item, idx) => {
      const offset = Math.round(
        ((idx / (group.length - 1)) - 0.5) * span
      );
      outOffsets.set(item.index, offset);
    });
  }

  for (const group of inGroups.values()) {
    if (group.length <= 1) continue;
    const isHoriz = group[0].dir === 'right' || group[0].dir === 'left';
    group.sort((a, b) =>
      isHoriz ? a.fromRect.cy - b.fromRect.cy : a.fromRect.cx - b.fromRect.cx
    );
    const span = isHoriz ? 18 : 28;
    group.forEach((item, idx) => {
      const offset = Math.round(
        ((idx / (group.length - 1)) - 0.5) * span
      );
      inOffsets.set(item.index, offset);
    });
  }

  const placedLabels: ArchLabelRect[] = [];
  const routedEdges: RoutedArchEdge[] = [];

  for (const item of prelim) {
    const { fromRect, toRect, dir } = item;
    const outOff = outOffsets.get(item.index) ?? 0;
    const inOff = inOffsets.get(item.index) ?? 0;

    let x1 = fromRect.right;
    let y1 = fromRect.cy + outOff;
    let x2 = toRect.left;
    let y2 = toRect.cy + inOff;

    if (dir === 'left') {
      x1 = fromRect.left;
      x2 = toRect.right;
    } else if (dir === 'down') {
      x1 = fromRect.cx + outOff;
      y1 = fromRect.bottom;
      x2 = toRect.cx + inOff;
      y2 = toRect.top;
    } else if (dir === 'up') {
      x1 = fromRect.cx + outOff;
      y1 = fromRect.top;
      x2 = toRect.cx + inOff;
      y2 = toRect.bottom;
    }

    let pathD = '';
    let motionD = '';
    let anchorX = Math.round((x1 + x2) / 2);
    let anchorY = Math.round((y1 + y2) / 2);

    if (dir === 'right' || dir === 'left') {
      if (Math.abs(y1 - y2) <= 2) {
        y2 = y1;
      }
      const endX = dir === 'right' ? x2 - 4 : x2 + 4;
      if (y1 === y2) {
        pathD = `M ${x1} ${y1} H ${endX}`;
        motionD = `M ${x1} ${y1} H ${x2}`;
        anchorY = y1;
      } else {
        const midX = Math.round((x1 + x2) / 2);
        pathD = `M ${x1} ${y1} H ${midX} V ${y2} H ${endX}`;
        motionD = `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`;
        anchorX = midX;
      }
    } else {
      if (Math.abs(x1 - x2) <= 2) {
        x2 = x1;
      }
      const endY = dir === 'down' ? y2 - 4 : y2 + 4;
      if (x1 === x2) {
        pathD = `M ${x1} ${y1} V ${endY}`;
        motionD = `M ${x1} ${y1} V ${y2}`;
        anchorX = x1;
      } else {
        const midY = Math.round((y1 + y2) / 2);
        pathD = `M ${x1} ${y1} V ${midY} H ${x2} V ${endY}`;
        motionD = `M ${x1} ${y1} V ${midY} H ${x2} V ${y2}`;
        anchorY = midY;
      }
    }

    const pillW = item.label ? Math.ceil(item.label.length * 6.2 + 12) : 0;
    const pillH = ARCH_LABEL_H;
    let labelX = anchorX;
    let labelY = anchorY;

    if (item.label) {
      const candidates: Array<{ x: number; y: number }> = [];
      if (dir === 'right' || dir === 'left') {
        if (y1 === y2) {
          candidates.push(
            { x: anchorX, y: y1 },
            { x: anchorX, y: y1 - 16 },
            { x: anchorX, y: y1 + 16 },
            { x: anchorX, y: y1 - 38 },
            { x: anchorX, y: y1 + 38 },
            { x: anchorX, y: y1 - 48 },
            { x: anchorX, y: y1 + 48 }
          );
          for (const dx of [-24, 24, -48, 48]) {
            for (const dy of [0, -16, 16, -38, 38, -54, 54]) {
              candidates.push({ x: anchorX + dx, y: y1 + dy });
            }
          }
        } else {
          const midX = anchorX;
          const leg1X = Math.round((x1 + midX) / 2);
          const leg2X = Math.round((midX + x2) / 2);
          const outer1 = y1 < y2 ? -15 : 15;
          const outer2 = y2 < y1 ? -15 : 15;
          candidates.push(
            { x: midX, y: anchorY },
            { x: leg1X, y: y1 + outer1 },
            { x: leg2X, y: y2 + outer2 },
            { x: midX, y: y1 + outer1 },
            { x: midX, y: y2 + outer2 },
            { x: leg1X, y: y1 - outer1 },
            { x: leg2X, y: y2 - outer2 }
          );
          for (const base of [
            { x: midX, y: anchorY },
            { x: leg1X, y: y1 },
            { x: leg2X, y: y2 },
          ]) {
            for (const dx of [0, -24, 24, -48, 48]) {
              for (const dy of [0, -16, 16, -36, 36, -52, 52]) {
                candidates.push({ x: base.x + dx, y: base.y + dy });
              }
            }
          }
        }
      } else {
        candidates.push(
          { x: anchorX, y: anchorY },
          { x: anchorX + 56, y: anchorY },
          { x: anchorX - 56, y: anchorY },
          { x: anchorX, y: anchorY - 15 },
          { x: anchorX, y: anchorY + 15 }
        );
        for (const dx of [0, 48, -48, 84, -84]) {
          for (const dy of [0, -15, 15, -28, 28]) {
            candidates.push({ x: anchorX + dx, y: anchorY + dy });
          }
        }
      }

      // Deterministic grid fallback across the schematic canvas
      for (let r = 16; r <= 240; r += 16) {
        for (const [sx, sy] of [
          [0, -1],
          [0, 1],
          [-1, 0],
          [1, 0],
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]) {
          candidates.push({
            x: anchorX + sx * r,
            y: anchorY + sy * Math.round(r * 0.7),
          });
        }
      }

      for (const cand of candidates) {
        const cx = Math.round(cand.x);
        const cy = Math.round(cand.y);
        const candRect: ArchLabelRect = {
          left: cx - pillW / 2,
          right: cx + pillW / 2,
          top: cy - pillH / 2,
          bottom: cy + pillH / 2,
        };
        if (
          candRect.left < 6 ||
          candRect.right > ARCH_VB_W - 6 ||
          candRect.top < 6 ||
          candRect.bottom > ARCH_VB_H - 6
        ) {
          continue;
        }
        const hitsNode = nodeRects.some((nr) =>
          rectsOverlapWithPad(candRect, nr, 5)
        );
        if (hitsNode) continue;
        const hitsLabel = placedLabels.some((lr) =>
          rectsOverlapWithPad(candRect, lr, 5)
        );
        if (hitsLabel) continue;

        labelX = cx;
        labelY = cy;
        placedLabels.push(candRect);
        break;
      }
    }

    const distFromAnchor = Math.hypot(labelX - anchorX, labelY - anchorY);

    routedEdges.push({
      from: item.from,
      to: item.to,
      label: item.label,
      dashed: item.dashed,
      dir,
      x1,
      y1,
      x2,
      y2,
      pathD,
      motionD,
      labelX,
      labelY,
      pillW,
      pillH,
      anchorX,
      anchorY,
      needsLeader: distFromAnchor > 22 && y1 === y2,
    });
  }

  return { nodeRects, rectById, routedEdges };
}

function ArchitectureGraph({ project }: { project: ArcadeProject }) {
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);

  useEffect(() => {
    setFocusedNodeId(null);
  }, [project.id]);

  const nodeById = useMemo(
    () => new Map(project.archNodes.map((n) => [n.id, n])),
    [project.archNodes]
  );

  const layout = useMemo(() => buildArchLayout(project), [project]);

  const focusedNode = focusedNodeId ? nodeById.get(focusedNodeId) ?? null : null;

  const connectedNodeIds = useMemo(() => {
    const ids = new Set<string>();
    if (!focusedNodeId) return ids;
    ids.add(focusedNodeId);
    for (const edge of project.archEdges) {
      if (edge.from === focusedNodeId) ids.add(edge.to);
      if (edge.to === focusedNodeId) ids.add(edge.from);
    }
    return ids;
  }, [focusedNodeId, project.archEdges]);

  const incomingEdges = useMemo(
    () =>
      focusedNode
        ? project.archEdges.filter((e) => e.to === focusedNode.id)
        : [],
    [focusedNode, project.archEdges]
  );

  const outgoingEdges = useMemo(
    () =>
      focusedNode
        ? project.archEdges.filter((e) => e.from === focusedNode.id)
        : [],
    [focusedNode, project.archEdges]
  );

  return (
    <div className="space-y-2.5">
      <div className="relative bg-[#090d16] border-2 border-[#2a344d] p-2.5 overflow-hidden">
        {/* Layer Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-[#1f283e]">
          <span className="font-pixel text-[8px] text-[#9aa6c1] tracking-wider">
            SYSTEM DATAFLOW // CLICK NODE TO INSPECT
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(ARCH_LAYER_STYLES) as ArchNodeLayer[]).map(
              (layer) => (
                <span
                  key={layer}
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-[#9aa6c1]"
                >
                  <span
                    className="w-2 h-2 shrink-0"
                    style={{ backgroundColor: ARCH_LAYER_STYLES[layer].border }}
                  />
                  {ARCH_LAYER_STYLES[layer].tag}
                </span>
              )
            )}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${ARCH_VB_W} ${ARCH_VB_H}`}
          shapeRendering="crispEdges"
          className="w-full h-auto min-h-[195px] pixelated"
          role="img"
          aria-label={`${project.title} architecture diagram`}
        >
          {/* Subtle 16-bit PCB / RTL grid background */}
          <defs>
            <pattern
              id={`arch-grid-minor-${project.id}`}
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="#131a2b"
                strokeWidth="1"
              />
            </pattern>
            <pattern
              id={`arch-grid-major-${project.id}`}
              width="80"
              height="80"
              patternUnits="userSpaceOnUse"
            >
              <rect
                width="80"
                height="80"
                fill={`url(#arch-grid-minor-${project.id})`}
              />
              <path
                d="M 80 0 L 0 0 0 80"
                fill="none"
                stroke="#1b253c"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect
            width={ARCH_VB_W}
            height={ARCH_VB_H}
            fill={`url(#arch-grid-major-${project.id})`}
          />

          {/* Orthogonal Directed Bus Routes (rendered beneath nodes) */}
          {layout.routedEdges.map((edge) => {
            const isRelated =
              focusedNodeId === null ||
              focusedNodeId === edge.from ||
              focusedNodeId === edge.to;
            const isFocusedEdge = focusedNodeId !== null && isRelated;
            const strokeColor = isFocusedEdge ? '#F6C453' : '#5b6c94';

            return (
              <g
                key={`line-${edge.from}-${edge.to}`}
                opacity={isRelated ? 1 : 0.22}
              >
                <path
                  d={edge.pathD}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isFocusedEdge ? 2.5 : 2}
                  strokeDasharray={edge.dashed ? '6 4' : undefined}
                />
                {/* Source port solder pad */}
                <rect
                  x={edge.x1 - 2}
                  y={edge.y1 - 2}
                  width="4"
                  height="4"
                  fill={strokeColor}
                />
                {/* Pixel arrowhead at target border port */}
                {renderPixelArrowhead(edge.x2, edge.y2, edge.dir, strokeColor)}
                {/* Subtle animated traveling signal-pulse dot */}
                {isRelated ? (
                  <rect
                    x="-2"
                    y="-2"
                    width="4"
                    height="4"
                    fill={isFocusedEdge ? '#FFF4CF' : '#F6C453'}
                    opacity={isFocusedEdge ? 1 : 0.72}
                  >
                    <animateMotion
                      dur={isFocusedEdge ? '1.5s' : '2.8s'}
                      repeatCount="indefinite"
                      path={edge.motionD}
                    />
                  </rect>
                ) : null}
              </g>
            );
          })}

          {/* IC / RTL Block Nodes */}
          {project.archNodes.map((node) => {
            const rect = layout.rectById.get(node.id);
            if (!rect) return null;
            const style = ARCH_LAYER_STYLES[node.layer];
            const isSelected = focusedNodeId === node.id;
            const isConnected =
              focusedNodeId !== null && connectedNodeIds.has(node.id);
            const isDimmed = focusedNodeId !== null && !isConnected;

            return (
              <g
                key={node.id}
                opacity={isDimmed ? 0.34 : 1}
                onClick={() => {
                  audioEngine.playSelect();
                  setFocusedNodeId((prev) =>
                    prev === node.id ? null : node.id
                  );
                }}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Inspect node ${node.label}`}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    audioEngine.playSelect();
                    setFocusedNodeId((prev) =>
                      prev === node.id ? null : node.id
                    );
                  }
                }}
              >
                {/* Drop shadow */}
                <rect
                  x={rect.left + 3}
                  y={rect.top + 3}
                  width={rect.w}
                  height={rect.h}
                  fill="#05070d"
                />
                {/* Main IC block */}
                <rect
                  x={rect.left}
                  y={rect.top}
                  width={rect.w}
                  height={rect.h}
                  fill={style.fill}
                  stroke={
                    isSelected
                      ? '#FFF4CF'
                      : isConnected
                        ? '#F6C453'
                        : style.border
                  }
                  strokeWidth={isSelected ? 3 : 2}
                />
                {/* Top layer bar */}
                <rect
                  x={rect.left}
                  y={rect.top}
                  width={rect.w}
                  height={4}
                  fill={isSelected ? '#FFF4CF' : style.border}
                />
                {/* Subtle corner pin accents */}
                <rect
                  x={rect.left + 3}
                  y={rect.bottom - 5}
                  width="2"
                  height="2"
                  fill={style.border}
                />
                <rect
                  x={rect.right - 5}
                  y={rect.bottom - 5}
                  width="2"
                  height="2"
                  fill={style.border}
                />
                <text
                  x={rect.cx}
                  y={rect.cy - 1}
                  textAnchor="middle"
                  fill="#fff8e7"
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {node.label}
                </text>
                {node.sublabel ? (
                  <text
                    x={rect.cx}
                    y={rect.cy + 14}
                    textAnchor="middle"
                    fill={style.text}
                    fontSize="8.5"
                    fontFamily="monospace"
                  >
                    {node.sublabel}
                  </text>
                ) : null}
              </g>
            );
          })}

          {/* Zero-Overlap Edge Label Pills */}
          <g className="pointer-events-none">
            {layout.routedEdges.map((edge) => {
              if (!edge.label) return null;
              const isRelated =
                focusedNodeId === null ||
                focusedNodeId === edge.from ||
                focusedNodeId === edge.to;
              const isFocusedEdge = focusedNodeId !== null && isRelated;

              return (
                <g
                  key={`label-${edge.from}-${edge.to}`}
                  opacity={isRelated ? 1 : 0.25}
                >
                  {edge.needsLeader ? (
                    <line
                      x1={edge.anchorX}
                      y1={edge.anchorY}
                      x2={edge.labelX}
                      y2={
                        edge.labelY < edge.anchorY
                          ? edge.labelY + edge.pillH / 2
                          : edge.labelY - edge.pillH / 2
                      }
                      stroke={isFocusedEdge ? '#F6C453' : '#3d4c73'}
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  ) : null}
                  <rect
                    x={edge.labelX - edge.pillW / 2}
                    y={edge.labelY - edge.pillH / 2}
                    width={edge.pillW}
                    height={edge.pillH}
                    fill="#0b0f1b"
                    stroke={isFocusedEdge ? '#F6C453' : '#354366'}
                    strokeWidth="1.2"
                  />
                  <text
                    x={edge.labelX}
                    y={edge.labelY + 3}
                    textAnchor="middle"
                    fill={isFocusedEdge ? '#FFF4CF' : '#dce5f7'}
                    fontSize="9"
                    fontFamily="monospace"
                  >
                    {edge.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Mobile Touch-Friendly Architecture Node Selector (min-h-[44px]) */}
        <div className="sm:hidden mt-2 pt-2 border-t border-[#1f283e] grid grid-cols-2 gap-1.5">
          {project.archNodes.map((node) => {
            const style = ARCH_LAYER_STYLES[node.layer];
            const isSelected = focusedNodeId === node.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => {
                  audioEngine.playSelect();
                  setFocusedNodeId((prev) =>
                    prev === node.id ? null : node.id
                  );
                }}
                className="min-h-[44px] min-w-[44px] px-2.5 py-1.5 border-2 text-left flex flex-col justify-center cursor-pointer"
                style={{
                  backgroundColor: style.fill,
                  borderColor: isSelected ? '#FFF4CF' : style.border,
                }}
              >
                <span className="font-mono text-[10px] font-bold text-[#fff8e7] leading-tight">
                  {node.label}
                </span>
                {node.sublabel ? (
                  <span
                    className="font-mono text-[9px] leading-tight"
                    style={{ color: style.text }}
                  >
                    {node.sublabel}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {focusedNode ? (
          <div className="mt-2 pt-2 border-t border-[#1f283e] flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono text-xs">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="px-1.5 py-0.5 font-pixel text-[8px] text-[#111521]"
                  style={{
                    backgroundColor: ARCH_LAYER_STYLES[focusedNode.layer].border,
                  }}
                >
                  {ARCH_LAYER_STYLES[focusedNode.layer].tag}
                </span>
                <span className="text-[#fff8e7] font-semibold">
                  {focusedNode.label}
                </span>
                {focusedNode.sublabel ? (
                  <span className="text-[#9aa6c1]">
                    ({focusedNode.sublabel})
                  </span>
                ) : null}
              </div>

              {(incomingEdges.length > 0 || outgoingEdges.length > 0) ? (
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  {incomingEdges.map((edge) => {
                    const srcLabel =
                      nodeById.get(edge.from)?.label ?? edge.from;
                    return (
                      <span
                        key={`in-${edge.from}-${edge.to}`}
                        className="px-1.5 py-0.5 bg-[#12192b] border border-[#2f3d5f] text-[#bfe0ff]"
                      >
                        IN: {srcLabel}
                        {edge.label ? ` [${edge.label}]` : ''}
                      </span>
                    );
                  })}
                  {outgoingEdges.map((edge) => {
                    const dstLabel = nodeById.get(edge.to)?.label ?? edge.to;
                    return (
                      <span
                        key={`out-${edge.from}-${edge.to}`}
                        className="px-1.5 py-0.5 bg-[#1f1a10] border border-[#614f26] text-[#ffe8a8]"
                      >
                        OUT: {edge.label ? `[${edge.label}] -> ` : ''}
                        {dstLabel}
                      </span>
                    );
                  })}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setFocusedNodeId(null)}
              className="pixel-btn min-h-[44px] min-w-[44px] px-3 py-1.5 font-pixel text-[8px] text-[#F6C453] shrink-0 self-start sm:self-center"
            >
              CLEAR FOCUS
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ArcadeScene({
  worldTime,
  showWireframes = false,
  isTransitioning = false,
  activeProjectId = null,
  onActiveProjectChange,
  onRetreatToSmartVillage,
  onAdvanceToHome,
  onPanelOpenChange,
}: ArcadeSceneProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<ProjectId | null>(
    () =>
      CABINET_SLOTS.some((slot) => slot.projectId === activeProjectId)
        ? (activeProjectId as ProjectId)
        : null
  );
  const [hoveredSlotId, setHoveredSlotId] = useState<ProjectId | null>(null);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [selectedSkillCat, setSelectedSkillCat] = useState<
    SkillCategoryId | 'all'
  >('all');
  const [ahmedWaving, setAhmedWaving] = useState(false);

  const waveTimerRef = useRef<number | null>(null);

  const isDay = worldTime === 'day';
  const modalOpen = selectedProjectId !== null || skillsOpen;

  const selectedProject =
    selectedProjectId !== null
      ? PORTFOLIO_DATA.projects.find((p) => p.id === selectedProjectId) ?? null
      : null;

  const selectedSlotIndex =
    selectedProjectId !== null
      ? CABINET_SLOTS.findIndex((s) => s.projectId === selectedProjectId)
      : -1;
  const selectedSlot =
    selectedSlotIndex >= 0 ? CABINET_SLOTS[selectedSlotIndex] : null;
  const hoveredSlot =
    hoveredSlotId !== null
      ? CABINET_SLOTS.find((s) => s.projectId === hoveredSlotId) ?? null
      : null;

  useEffect(() => {
    onPanelOpenChange?.(modalOpen);
  }, [modalOpen, onPanelOpenChange]);

  useEffect(() => {
    onActiveProjectChange?.(selectedProjectId);
  }, [selectedProjectId, onActiveProjectChange]);

  useEffect(() => {
    return () => {
      if (waveTimerRef.current !== null) {
        window.clearTimeout(waveTimerRef.current);
      }
    };
  }, []);

  const handleOpenCabinet = useCallback(
    (projectId: ProjectId) => {
      if (isTransitioning) return;
      audioEngine.playCoin();
      setSkillsOpen(false);
      setSelectedProjectId(projectId);
    },
    [isTransitioning]
  );

  const hotspots = useMemo<readonly WalkHotspot[]>(
    () =>
      CABINET_SLOTS.map((slot) => ({
        id: slot.projectId,
        x: slot.centerX,
        radius: 6,
        label: slot.shortLabel,
        onInteract: () => handleOpenCabinet(slot.projectId),
      })),
    [handleOpenCabinet]
  );

  const walk = useStageWalkController({
    initialX: 44,
    minX: 10,
    maxX: 90,
    enabled: !modalOpen && !isTransitioning,
    hotspots,
  });

  const handleCloseModals = useCallback(() => {
    audioEngine.playSelect();
    setSelectedProjectId(null);
    setSkillsOpen(false);
  }, []);

  const handleOpenSkills = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playSelect();
    setSelectedProjectId(null);
    setSkillsOpen(true);
  }, [isTransitioning]);

  const handleStepCabinet = useCallback(
    (delta: -1 | 1) => {
      if (selectedSlotIndex < 0) return;
      const nextIndex =
        (selectedSlotIndex + delta + CABINET_SLOTS.length) %
        CABINET_SLOTS.length;
      const nextSlot = CABINET_SLOTS[nextIndex];
      if (nextSlot) {
        walk.walkTo(nextSlot.centerX);
        handleOpenCabinet(nextSlot.projectId);
      }
    },
    [selectedSlotIndex, handleOpenCabinet, walk]
  );

  const handleWaveAhmed = useCallback(() => {
    if (isTransitioning) return;
    audioEngine.playCoin();
    setAhmedWaving(true);
    if (waveTimerRef.current !== null) {
      window.clearTimeout(waveTimerRef.current);
    }
    waveTimerRef.current = window.setTimeout(() => {
      setAhmedWaving(false);
    }, 1150);
  }, [isTransitioning]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleCloseModals();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (selectedProjectId !== null && event.key === 'ArrowLeft') {
        event.preventDefault();
        handleStepCabinet(-1);
      } else if (selectedProjectId !== null && event.key === 'ArrowRight') {
        event.preventDefault();
        handleStepCabinet(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, selectedProjectId, handleCloseModals, handleStepCabinet]);

  const camera: CameraTransform = selectedSlot
    ? {
        scale: 1.24,
        xPercent: (50 - selectedSlot.centerX) * 0.18,
        yPercent: -3,
        originX: `${selectedSlot.centerX}%`,
        originY: '62%',
      }
    : hoveredSlot
      ? {
          scale: 1.035,
          xPercent: (50 - hoveredSlot.centerX) * 0.04,
          yPercent: -0.5,
          originX: `${hoveredSlot.centerX}%`,
          originY: '62%',
        }
      : {
          scale: 1,
          xPercent: 0,
          yPercent: 0,
          originX: '50%',
          originY: '58%',
        };

  const totalSkillsCount = PORTFOLIO_DATA.skills.reduce(
    (sum, group) => sum + group.items.length,
    0
  );

  const visibleSkillGroups =
    selectedSkillCat === 'all'
      ? PORTFOLIO_DATA.skills
      : PORTFOLIO_DATA.skills.filter((g) => g.id === selectedSkillCat);

  return (
    <SceneViewport
      darkPlateSrc="/assets/arcade-night.webp"
      lightPlateSrc="/assets/arcade-day.webp"
      isLightMode={isDay}
      atmosphere={isDay ? 'day' : 'night'}
      showWireframes={showWireframes}
      sceneLabel="03 // ARCADE LAB"
      camera={camera}
      stageOverlay={
        <div className="relative w-full h-full">
          {/* SKILLS LOADOUT wall console button centered above cabinets */}
          {!modalOpen ? (
            <div
              className="absolute z-20"
              style={{
                left: '50%',
                top: '34.5%',
                transform: 'translate3d(-50%, -50%, 0)',
              }}
            >
              <button
                type="button"
                onClick={handleOpenSkills}
                disabled={isTransitioning}
                className="pixel-bezel-warm pixel-btn min-h-[44px] min-w-[44px] px-3.5 py-2 flex items-center gap-2 whitespace-nowrap cursor-pointer text-[#fff8e7] shadow-[0_0_18px_rgba(246,196,83,0.45)] hover:shadow-[0_0_24px_rgba(246,196,83,0.85)]"
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 bg-[#38D399] shrink-0 pixel-led-blink"
                />
                <span className="text-[#F6C453]">
                  <PixelLoadoutIcon />
                </span>
                <span className="font-pixel text-[9px] sm:text-[10px] tracking-wider leading-none">
                  SKILLS LOADOUT
                </span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#0c101b] border border-[#3c4866] text-[#38D399]">
                  {totalSkillsCount}
                </span>
              </button>
            </div>
          ) : null}

          {/* 7 Interactive Glowing Arcade Cabinet Hitboxes */}
          {CABINET_SLOTS.map((slot) => {
            const project = PORTFOLIO_DATA.projects.find(
              (p) => p.id === slot.projectId
            );
            if (!project) return null;

            const isHovered = hoveredSlotId === slot.projectId;
            const isSelected = selectedProjectId === slot.projectId;
            const isWalkNearby = walk.nearestHotspot?.id === slot.projectId;
            const isActive = isHovered || isSelected || isWalkNearby;

            return (
              <button
                key={slot.projectId}
                type="button"
                onClick={() => {
                  walk.walkTo(slot.centerX);
                  handleOpenCabinet(slot.projectId);
                }}
                onMouseEnter={() => {
                  setHoveredSlotId(slot.projectId);
                  walk.walkTo(slot.centerX);
                }}
                onMouseLeave={() =>
                  setHoveredSlotId((prev) =>
                    prev === slot.projectId ? null : prev
                  )
                }
                onFocus={() => {
                  setHoveredSlotId(slot.projectId);
                  walk.walkTo(slot.centerX);
                }}
                onBlur={() =>
                  setHoveredSlotId((prev) =>
                    prev === slot.projectId ? null : prev
                  )
                }
                disabled={isTransitioning}
                aria-label={`Inspect cabinet ${slot.code}: ${project.title}`}
                className="group absolute z-10 min-h-[44px] min-w-[44px] bg-transparent p-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6C453]"
                style={{
                  left: `${slot.leftPercent}%`,
                  top: '45.6%',
                  width: `${slot.widthPercent}%`,
                  height: '35.2%',
                }}
              >
                {/* Glowing cabinet outline frame */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 transition-all duration-150 ${
                    isActive ? '' : 'pixel-beacon-pulse'
                  }`}
                  style={{
                    border: `${isActive ? 3 : 2}px solid ${
                      isActive ? '#FFF4CF' : slot.accent
                    }`,
                    backgroundColor: isActive
                      ? 'rgba(255, 248, 224, 0.12)'
                      : 'rgba(11, 14, 23, 0.04)',
                    boxShadow: isActive
                      ? `0 0 22px ${slot.glowRgba}, inset 0 0 14px ${slot.glowRgba}`
                      : `0 0 10px ${slot.glowRgba}`,
                  }}
                />

                {/* Always-visible crisp pixel project title marquee badge */}
                <span
                  aria-hidden="true"
                  className="absolute -top-5 left-1/2 -translate-x-1/2 w-[96%] px-1 py-1 border-2 flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden z-20 transition-colors"
                  style={{
                    backgroundColor: isActive ? slot.accent : '#0c111e',
                    borderColor: isActive ? '#FFF4CF' : slot.accent,
                    color: isActive ? '#0b0e17' : '#fff8e7',
                    boxShadow: isActive
                      ? `0 0 12px ${slot.glowRgba}, 2px 2px 0 #05070d`
                      : '2px 2px 0 #05070d',
                  }}
                >
                  <span
                    className="hidden lg:inline-block w-1.5 h-1.5 shrink-0"
                    style={{
                      backgroundColor: isActive ? '#0b0e17' : slot.accent,
                    }}
                  />
                  <span className="font-pixel text-[5.5px] sm:text-[6.5px] md:text-[7.5px] lg:text-[8px] leading-none tracking-tight truncate">
                    {slot.shortLabel}
                  </span>
                </span>

                {/* Active / Hover floating CRT action cue */}
                {!modalOpen && isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute -top-12 left-1/2 -translate-x-1/2 pixel-bezel-warm px-2 py-0.5 flex items-center gap-1 whitespace-nowrap pointer-events-none z-30"
                  >
                    <span
                      className="font-pixel text-[7px] tracking-wider"
                      style={{ color: slot.accent }}
                    >
                      {slot.code}
                    </span>
                    <span className="font-mono text-[9px] text-[#fff8e7]">
                      INSPECT [ENTER]
                    </span>
                  </span>
                ) : null}
              </button>
            );
          })}

          {/* Ahmed walking & standing on the grated floor walkway (hidden during stage transitions) */}
          {!isTransitioning ? (
            <div
              className="absolute z-20 flex flex-col items-center gap-1.5"
              style={{
                left: `${walk.x}%`,
                bottom: '2.8%',
                transform: 'translate3d(-50%, 0, 0)',
              }}
            >
              {!modalOpen && walk.nearestHotspot ? (
                <InteractPrompt
                  label={walk.nearestHotspot.label}
                  onActivate={walk.nearestHotspot.onInteract}
                />
              ) : null}

              <button
                type="button"
                onClick={handleWaveAhmed}
                aria-label="Wave to Ahmed on the Arcade Lab walkway"
                title="Click Ahmed to wave | Use A/D or Arrow keys to walk"
                className="min-h-[44px] min-w-[44px] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6C453]"
              >
                <PixelCharacter
                  isWalking={walk.isWalking}
                  isWaving={ahmedWaving}
                  flipX={walk.facingLeft}
                  scalePreset="arcade"
                  height="clamp(185px, 29vh, 285px)"
                  physics={walk}
                />
              </button>
            </div>
          ) : null}
        </div>
      }
    >
      {/* Stage World Tag */}
      <div className="absolute top-3 left-3 z-20 pointer-events-none hidden sm:flex items-center gap-2 pixel-bezel px-3 py-2">
        <span className="font-pixel text-[9px] px-1.5 py-0.5 bg-[#38D399] text-[#0c1412]">
          WORLD 1-3
        </span>
        <span className="font-arcade text-xs text-[#fff8e7] uppercase tracking-wide">
          ARCADE LAB // 7 CABINETS
        </span>
      </div>

      {/* Desktop Walk Controls Hint */}
      {!modalOpen ? (
        <div className="hidden sm:flex absolute left-4 bottom-5 z-20 pointer-events-none pixel-bezel px-2.5 py-1.5 items-center gap-2 bg-[#0f1422]/90">
          <span className="font-pixel text-[8px] text-[#F6C453]">A/D / ARROWS</span>
          <span className="font-mono text-[10px] text-[#cbd5e8]">WALK</span>
          <span className="text-[#4a5572]">|</span>
          <span className="font-pixel text-[8px] text-[#38D399]">ENTER</span>
          <span className="font-mono text-[10px] text-[#cbd5e8]">INSPECT</span>
        </div>
      ) : null}

      {/* Mobile Quick-Select Cabinet Strip (ensures all 7 cabinets reachable on narrow screens) */}
      {!modalOpen ? (
        <div className="md:hidden fixed inset-x-2 bottom-[118px] z-20 pointer-events-auto">
          <div className="pixel-bezel p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {CABINET_SLOTS.map((slot) => (
              <button
                key={slot.projectId}
                type="button"
                onClick={() => handleOpenCabinet(slot.projectId)}
                className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-1.5 shrink-0 font-pixel text-[8px] whitespace-nowrap"
                style={{ borderColor: slot.accent }}
              >
                <span style={{ color: slot.accent }}>{slot.code}</span>
                <span>{slot.shortLabel}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={handleOpenSkills}
              className="pixel-btn-active min-h-[44px] min-w-[44px] px-2.5 shrink-0 font-pixel text-[8px] whitespace-nowrap"
            >
              SKILLS
            </button>
          </div>
        </div>
      ) : null}

      {/* Glowing Left-Edge Navigation Cue: Return to Smart Village */}
      {!modalOpen ? (
        <div className="absolute left-3 sm:left-5 bottom-16 sm:bottom-16 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              if (isTransitioning) return;
              audioEngine.playSelect();
              onRetreatToSmartVillage();
            }}
            disabled={isTransitioning}
            className="pixel-bezel pixel-btn min-h-[44px] min-w-[44px] px-3 py-2.5 flex items-center gap-2 text-[#e8e1d1] border-[#70B5FF]/80 shadow-[0_0_16px_rgba(112,181,255,0.35)] hover:shadow-[0_0_24px_rgba(112,181,255,0.7)]"
          >
            <span className="text-[#70B5FF]">
              <PixelArrowLeftIcon />
            </span>
            <BusIcon size={15} className="text-[#70B5FF]" />
            <span className="font-pixel text-[9px] tracking-wider leading-tight">
              BACK: SMART VILLAGE
            </span>
          </button>
        </div>
      ) : null}

      {/* Glowing Right-Edge Navigation Cue: Continue to Home (apartment transition) */}
      {!modalOpen ? (
        <div className="absolute right-3 sm:right-5 bottom-4 sm:bottom-6 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              if (isTransitioning) return;
              audioEngine.playSelect();
              onAdvanceToHome();
            }}
            disabled={isTransitioning}
            className="pixel-bezel-warm pixel-btn min-h-[44px] min-w-[44px] px-3.5 py-2.5 flex items-center gap-2.5 text-[#fff8e7] shadow-[0_0_20px_rgba(246,196,83,0.45)] hover:shadow-[0_0_28px_rgba(246,196,83,0.85)] pixel-edge-cue-glow"
          >
            <HomeIcon size={16} className="text-[#F6C453]" />
            <span className="font-pixel text-[9px] sm:text-[10px] tracking-wider leading-tight text-left">
              NEXT: HEAD HOME
            </span>
            <span className="text-[#F6C453]">
              <PixelArrowRightIcon />
            </span>
          </button>
        </div>
      ) : null}

      {/* CRT Cabinet Inspector Modal */}
      <AnimatePresence>
        {selectedProject && selectedSlot ? (
          <motion.div
            key="crt-inspector-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 pointer-events-auto bg-[#06080f]/75 flex items-center justify-center px-2.5 pb-2.5 sm:px-5 sm:pb-5 pt-36 lg:pt-20"
            onClick={handleCloseModals}
          >
            <motion.section
              key={`crt-inspector-${selectedProject.id}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="crt-inspector-title"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-4xl max-h-[84dvh] overflow-y-auto pixel-bezel-warm bg-[#0f1422]/98 p-4 sm:p-6 text-[#f4efe3]"
              style={{ borderColor: selectedSlot.accent }}
            >
              {/* CRT Marquee Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-2 border-[#2a344d]">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="font-pixel text-[9px] px-2 py-1 text-[#0b0e17]"
                      style={{ backgroundColor: selectedSlot.accent }}
                    >
                      CABINET {selectedSlot.code} / 07
                    </span>
                    <span className="font-mono text-xs text-[#9aa6c1] uppercase">
                      {selectedProject.subtitle}
                    </span>
                  </div>
                  <h2
                    id="crt-inspector-title"
                    className="font-arcade text-xl sm:text-2xl text-[#fff8e7] leading-tight"
                  >
                    {selectedProject.title}
                  </h2>
                </div>

                {/* Prev / Next Cabinet + Close */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStepCabinet(-1)}
                    aria-label="Previous arcade cabinet"
                    title="Previous cabinet (Left Arrow)"
                    className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 flex items-center justify-center text-[#F6C453]"
                  >
                    <PixelArrowLeftIcon />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepCabinet(1)}
                    aria-label="Next arcade cabinet"
                    title="Next cabinet (Right Arrow)"
                    className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 flex items-center justify-center text-[#F6C453]"
                  >
                    <PixelArrowRightIcon />
                  </button>
                  <button
                    type="button"
                    onClick={handleCloseModals}
                    className="pixel-btn min-h-[44px] min-w-[44px] px-3 font-pixel text-[9px] text-[#F6C453]"
                  >
                    EXIT [ESC]
                  </button>
                </div>
              </div>

              {/* CRT Screen Overview Body */}
              <div className="mt-4 space-y-5">
                <p className="font-sans text-xs sm:text-sm text-[#e2e8f5] leading-relaxed">
                  {selectedProject.summary}
                </p>

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {selectedProject.metrics.map((metric) => (
                    <div
                      key={metric.label}
                      className="pixel-bezel bg-[#0a0e19] p-3"
                    >
                      <p className="font-pixel text-[8px] text-[#8f9cb8] uppercase">
                        {metric.label}
                      </p>
                      <p
                        className="mt-1.5 font-mono text-xs sm:text-sm font-semibold"
                        style={{ color: selectedSlot.accent }}
                      >
                        {metric.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Bitboy 8-Game Cartridge Roster (when present) */}
                {selectedProject.games && selectedProject.games.length > 0 ? (
                  <div className="pixel-bezel bg-[#0a0f1a] p-3">
                    <p className="font-pixel text-[9px] text-[#4ADE80] mb-2">
                      BUILT-IN 8-GAME CARTRIDGE LIBRARY
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedProject.games.map((game, idx) => (
                        <span
                          key={game}
                          className="px-2 py-1 bg-[#121a2b] border border-[#2c4438] font-mono text-[11px] text-[#d5f9e2]"
                        >
                          0{idx + 1}. {game}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Stack Badges + External Links */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {selectedProject.stack.map((tech) => (
                      <span
                        key={tech}
                        className="px-2.5 py-1 bg-[#0b101c] border-2 border-[#2d3752] font-mono text-[11px] text-[#b4c8f0]"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {selectedProject.githubUrl ? (
                      <a
                        href={selectedProject.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => audioEngine.playSelect()}
                        className="pixel-btn min-h-[44px] min-w-[44px] px-3.5 flex items-center gap-2 font-pixel text-[9px] text-[#fff8e7]"
                      >
                        <PixelCodeIcon />
                        <span>GITHUB</span>
                        <PixelExternalLinkIcon />
                      </a>
                    ) : null}

                    {selectedProject.liveUrl ? (
                      <a
                        href={selectedProject.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => audioEngine.playSelect()}
                        className="pixel-btn-active min-h-[44px] min-w-[44px] px-3.5 flex items-center gap-2 font-pixel text-[9px]"
                      >
                        <ArcadeIcon size={14} className="text-[#111521]" />
                        <span>LIVE DEMO</span>
                        <PixelExternalLinkIcon />
                      </a>
                    ) : null}
                  </div>
                </div>

                {/* Interactive Mini-Widget Mount */}
                <div data-widget-slot={selectedProject.widgetType}>
                  {selectedProject.id === 'bitboy' ? (
                    <BitboyGames />
                  ) : (
                    <ProjectWidget widgetType={selectedProject.widgetType} />
                  )}
                </div>

                {/* Architecture Nodes & Edges */}
                <div className="space-y-2.5 pt-2 border-t-2 border-[#26304a]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-pixel text-[10px] text-[#70B5FF] tracking-wider">
                      ARCHITECTURE BLUEPRINT
                    </h3>
                    <span className="font-mono text-[11px] text-[#8f9cb8]">
                      {selectedProject.archNodes.length} NODES //{' '}
                      {selectedProject.archEdges.length} LINKS
                    </span>
                  </div>
                  <ArchitectureGraph project={selectedProject} />
                </div>

                {/* Engineering Trade-offs */}
                <div className="space-y-2.5 pt-2 border-t-2 border-[#26304a]">
                  <h3 className="font-pixel text-[10px] text-[#F6C453] tracking-wider">
                    ENGINEERING TRADE-OFFS
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedProject.tradeoffs.map((tradeoff) => (
                      <article
                        key={tradeoff.decision}
                        className="pixel-bezel bg-[#0b101b] p-3.5 space-y-2"
                      >
                        <div>
                          <p className="font-pixel text-[8px] text-[#38D399]">
                            CHOSEN DESIGN
                          </p>
                          <p className="mt-1 font-arcade text-sm text-[#fff8e7] leading-snug">
                            {tradeoff.decision}
                          </p>
                        </div>
                        <div className="pt-1.5 border-t border-[#1e273d]">
                          <p className="font-pixel text-[8px] text-[#f87171]">
                            OVER ALTERNATIVE
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-[#b7c2d9]">
                            {tradeoff.alternative}
                          </p>
                        </div>
                        <div className="pt-1.5 border-t border-[#1e273d]">
                          <p className="font-pixel text-[8px] text-[#F6C453]">
                            RATIONALE
                          </p>
                          <p className="mt-0.5 font-sans text-xs text-[#d6deee] leading-relaxed">
                            {tradeoff.rationale}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </div>
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* RPG Skills Loadout Modal */}
      <AnimatePresence>
        {skillsOpen ? (
          <motion.div
            key="skills-loadout-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 pointer-events-auto bg-[#06080f]/75 flex items-center justify-center px-2.5 pb-2.5 sm:px-5 sm:pb-5 pt-36 lg:pt-20"
            onClick={handleCloseModals}
          >
            <motion.section
              key="skills-loadout-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="skills-loadout-title"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-3xl max-h-[84dvh] overflow-y-auto pixel-bezel-warm bg-[#101524]/98 p-4 sm:p-6 text-[#f4efe3]"
            >
              {/* Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-2 border-[#2f384e]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[#F6C453]">
                    <PixelLoadoutIcon />
                    <span className="font-pixel text-[9px] tracking-wider">
                      RPG EQUIPMENT RACK // {totalSkillsCount} EQUIPPED SKILLS
                    </span>
                  </div>
                  <h2
                    id="skills-loadout-title"
                    className="font-arcade text-xl sm:text-2xl text-[#fff8e7]"
                  >
                    Technical Skills Loadout
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleCloseModals}
                  className="pixel-btn min-h-[44px] min-w-[44px] px-3 font-pixel text-[9px] text-[#F6C453]"
                >
                  CLOSE [ESC]
                </button>
              </div>

              {/* Category Filter Tabs */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSelect();
                    setSelectedSkillCat('all');
                  }}
                  className={`min-h-[44px] min-w-[44px] px-3 font-pixel text-[9px] ${
                    selectedSkillCat === 'all'
                      ? 'pixel-btn-active'
                      : 'pixel-btn'
                  }`}
                >
                  ALL ({totalSkillsCount})
                </button>
                {PORTFOLIO_DATA.skills.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => {
                      audioEngine.playSelect();
                      setSelectedSkillCat(group.id);
                    }}
                    className={`min-h-[44px] min-w-[44px] px-3 flex items-center gap-1.5 font-pixel text-[9px] ${
                      selectedSkillCat === group.id
                        ? 'pixel-btn-active'
                        : 'pixel-btn'
                    }`}
                  >
                    <SkillCategoryBadgeIcon category={group.id} />
                    <span>{group.title.toUpperCase()}</span>
                  </button>
                ))}
              </div>

              {/* Skill Racks */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {visibleSkillGroups.map((group, groupIdx) => {
                  const accents = ['#F6C453', '#70B5FF', '#38D399', '#FB923C'];
                  const accent = accents[groupIdx % accents.length];

                  return (
                    <div
                      key={group.id}
                      className="pixel-bezel bg-[#0b0f1b] p-3.5 space-y-3"
                      style={{ borderColor: accent }}
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#232d45]">
                        <div
                          className="flex items-center gap-2"
                          style={{ color: accent }}
                        >
                          <SkillCategoryBadgeIcon category={group.id} />
                          <h3 className="font-pixel text-[10px] tracking-wider uppercase">
                            {group.title}
                          </h3>
                        </div>
                        <span className="font-mono text-[11px] text-[#9aa6c1]">
                          {group.items.length} SLOTS
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {group.items.map((skill) => (
                          <span
                            key={skill}
                            className="px-2.5 py-1.5 bg-[#12192b] border-2 border-[#2a3550] font-mono text-xs text-[#e8eefb]"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Footer */}
              <div className="mt-5 pt-4 border-t-2 border-[#2f384e] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleCloseModals}
                  className="pixel-btn min-h-[44px] min-w-[44px] px-4 font-pixel text-[10px]"
                >
                  RETURN TO CABINETS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleCloseModals();
                    onAdvanceToHome();
                  }}
                  className="pixel-btn-active min-h-[44px] min-w-[44px] px-4 flex items-center gap-2 font-pixel text-[10px]"
                >
                  <HomeIcon size={15} className="text-[#111521]" />
                  <span>HEAD HOME</span>
                </button>
              </div>
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </SceneViewport>
  );
}
