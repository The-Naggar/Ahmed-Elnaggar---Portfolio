import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import { audioEngine } from '../engine/audioEngine';

export interface CuertPathPlannerStudioProps {
  onExitToPlaza: () => void;
  onGoToOffices: () => void;
}

type TrackPresetId = 'autocross' | 'chicane' | 'skidpad' | 'custom';
type PlannerMode = 'catmull-rom' | 'min-curvature' | 'pure-pursuit';

interface Vec2 {
  readonly x: number;
  readonly y: number;
}

interface PathSample {
  readonly x: number;
  readonly y: number;
  readonly refX: number;
  readonly refY: number;
  readonly nx: number;
  readonly ny: number;
  readonly curvature: number; // 1/m
  readonly targetSpeed: number; // m/s
  readonly arcLengthPx: number;
}

interface ConeItem {
  readonly x: number;
  readonly y: number;
  readonly color: 'blue' | 'yellow' | 'orange';
}

interface TrackPresetSpec {
  readonly id: TrackPresetId;
  readonly label: string;
  readonly halfWidthPx: number;
  readonly waypoints: readonly Vec2[];
}

interface TelemetrySnapshot {
  readonly speedMs: number;
  readonly curvature: number;
  readonly steerDeg: number;
  readonly cteCm: number;
  readonly lapTimeSec: number;
  readonly bestLapSec: number | null;
  readonly carX: number;
  readonly carY: number;
  readonly headingRad: number;
  readonly steerRad: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly closestX: number;
  readonly closestY: number;
  readonly speedHistory: readonly number[];
  readonly steerHistory: readonly number[];
}

const VIEWBOX_W = 800;
const VIEWBOX_H = 500;
const METERS_PER_PX = 0.08; // 800px = 64m Formula Student sector
const WHEELBASE_M = 1.55;
const WHEELBASE_PX = WHEELBASE_M / METERS_PER_PX;
const TOP_SPEED_MS = 22.0;
const MAX_STEER_DEG = 32;
const MAX_STEER_RAD = (MAX_STEER_DEG * Math.PI) / 180;
const SAMPLES_PER_SEGMENT = 16;

const TRACK_PRESETS: readonly TrackPresetSpec[] = [
  {
    id: 'autocross',
    label: 'AUTOCROSS',
    halfWidthPx: 38,
    waypoints: [
      { x: 145, y: 395 },
      { x: 315, y: 405 },
      { x: 525, y: 398 },
      { x: 682, y: 355 },
      { x: 705, y: 248 },
      { x: 618, y: 175 },
      { x: 485, y: 215 },
      { x: 385, y: 132 },
      { x: 248, y: 98 },
      { x: 120, y: 155 },
      { x: 96, y: 282 },
    ],
  },
  {
    id: 'chicane',
    label: 'CHICANE',
    halfWidthPx: 36,
    waypoints: [
      { x: 135, y: 398 },
      { x: 360, y: 402 },
      { x: 590, y: 398 },
      { x: 706, y: 332 },
      { x: 695, y: 180 },
      { x: 595, y: 112 },
      { x: 485, y: 196 },
      { x: 390, y: 112 },
      { x: 292, y: 198 },
      { x: 180, y: 118 },
      { x: 98, y: 215 },
    ],
  },
  {
    id: 'skidpad',
    label: 'SKIDPAD',
    halfWidthPx: 40,
    waypoints: [
      { x: 210, y: 375 },
      { x: 345, y: 388 },
      { x: 455, y: 388 },
      { x: 595, y: 375 },
      { x: 688, y: 292 },
      { x: 682, y: 175 },
      { x: 575, y: 110 },
      { x: 452, y: 148 },
      { x: 348, y: 148 },
      { x: 225, y: 110 },
      { x: 118, y: 175 },
      { x: 112, y: 292 },
    ],
  },
  {
    id: 'custom',
    label: 'CUSTOM',
    halfWidthPx: 40,
    waypoints: [
      { x: 175, y: 385 },
      { x: 400, y: 392 },
      { x: 625, y: 372 },
      { x: 692, y: 245 },
      { x: 615, y: 120 },
      { x: 400, y: 108 },
      { x: 185, y: 126 },
      { x: 108, y: 252 },
    ],
  },
];

const PRESET_MAP: Readonly<Record<TrackPresetId, TrackPresetSpec>> = {
  autocross: TRACK_PRESETS[0],
  chicane: TRACK_PRESETS[1],
  skidpad: TRACK_PRESETS[2],
  custom: TRACK_PRESETS[3],
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function wrapAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function catmullRomPoint(
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  t: number
): Vec2 {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function sampleClosedCatmullRom(waypoints: readonly Vec2[]): Vec2[] {
  const n = waypoints.length;
  if (n < 3) return [...waypoints];
  const out: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = waypoints[(i - 1 + n) % n];
    const p1 = waypoints[i];
    const p2 = waypoints[(i + 1) % n];
    const p3 = waypoints[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      out.push(catmullRomPoint(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  return out;
}

function buildPlannedPath(
  waypoints: readonly Vec2[],
  halfWidthPx: number,
  plannerMode: PlannerMode,
  corneringG: number
): { samples: PathSample[]; totalLengthPx: number; cones: ConeItem[] } {
  const refPts = sampleClosedCatmullRom(waypoints);
  const count = refPts.length;
  if (count < 4) {
    return { samples: [], totalLengthPx: 0, cones: [] };
  }

  // Compute left-hand unit normals along the reference centerline
  const normals: Vec2[] = new Array(count);
  for (let i = 0; i < count; i += 1) {
    const prev = refPts[(i - 1 + count) % count];
    const next = refPts[(i + 1) % count];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    normals[i] = { x: -ty / len, y: tx / len };
  }

  // Build Formula Student boundary cones spaced evenly by arc length
  const cones: ConeItem[] = [];
  let accumConeDist = 0;
  const coneSpacingPx = 36;
  for (let i = 0; i < count; i += 1) {
    const p = refPts[i];
    const prev = refPts[(i - 1 + count) % count];
    if (i === 0) {
      cones.push({
        x: p.x + normals[i].x * halfWidthPx,
        y: p.y + normals[i].y * halfWidthPx,
        color: 'orange',
      });
      cones.push({
        x: p.x - normals[i].x * halfWidthPx,
        y: p.y - normals[i].y * halfWidthPx,
        color: 'orange',
      });
    } else {
      accumConeDist += dist(prev, p);
      if (accumConeDist >= coneSpacingPx && i < count - 4) {
        accumConeDist = 0;
        cones.push({
          x: p.x + normals[i].x * halfWidthPx,
          y: p.y + normals[i].y * halfWidthPx,
          color: 'blue',
        });
        cones.push({
          x: p.x - normals[i].x * halfWidthPx,
          y: p.y - normals[i].y * halfWidthPx,
          color: 'yellow',
        });
      }
    }
  }

  // Trajectory points: Catmull-Rom reference vs Min-Curvature inner-apex relaxation
  const trajPts: Vec2[] = refPts.map((pt) => ({ x: pt.x, y: pt.y }));
  if (plannerMode === 'min-curvature') {
    const maxOffset = halfWidthPx * 0.72;
    const offsets = new Float64Array(count);
    for (let iter = 0; iter < 24; iter += 1) {
      for (let i = 0; i < count; i += 1) {
        const prev = trajPts[(i - 1 + count) % count];
        const next = trajPts[(i + 1) % count];
        const midX = 0.5 * (prev.x + next.x);
        const midY = 0.5 * (prev.y + next.y);
        const ref = refPts[i];
        const n = normals[i];
        const targetOffset =
          (midX - ref.x) * n.x + (midY - ref.y) * n.y;
        const blended = offsets[i] + 0.62 * (targetOffset - offsets[i]);
        offsets[i] = clamp(blended, -maxOffset, maxOffset);
        trajPts[i] = {
          x: ref.x + n.x * offsets[i],
          y: ref.y + n.y * offsets[i],
        };
      }
    }
  }

  // Curvature and arc-length computation
  const curvatures = new Float64Array(count);
  const segLenPx = new Float64Array(count);
  const arcLenPx = new Float64Array(count);
  let totalLengthPx = 0;

  for (let i = 0; i < count; i += 1) {
    const a = trajPts[(i - 1 + count) % count];
    const b = trajPts[i];
    const c = trajPts[(i + 1) % count];

    const sLen = dist(b, c);
    segLenPx[i] = sLen;
    arcLenPx[i] = totalLengthPx;
    totalLengthPx += sLen;

    const ab = dist(a, b);
    const bc = dist(b, c);
    const ca = dist(c, a);
    const denom = ab * bc * ca;
    if (denom > 1e-4) {
      const twiceArea = Math.abs(
        (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
      );
      const kappaPx = (2 * twiceArea) / denom;
      curvatures[i] = kappaPx / METERS_PER_PX;
    } else {
      curvatures[i] = 0;
    }
  }

  // Lateral grip + longitudinal accel/brake speed profile
  const aLatMax = corneringG * 9.81;
  const maxAccel = 7.6;
  const maxBrake = 11.5;
  const speeds = new Float64Array(count);

  for (let i = 0; i < count; i += 1) {
    const k = Math.max(0.004, curvatures[i]);
    speeds[i] = Math.min(TOP_SPEED_MS, Math.sqrt(aLatMax / k));
  }

  // Two closed-loop forward/backward passes for smooth corner braking & exit
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < count; i += 1) {
      const nextIdx = (i + 1) % count;
      const dsM = segLenPx[i] * METERS_PER_PX;
      const vReach = Math.sqrt(speeds[i] * speeds[i] + 2 * maxAccel * dsM);
      if (vReach < speeds[nextIdx]) {
        speeds[nextIdx] = vReach;
      }
    }
    for (let i = count - 1; i >= 0; i -= 1) {
      const nextIdx = (i + 1) % count;
      const dsM = segLenPx[i] * METERS_PER_PX;
      const vBrake = Math.sqrt(
        speeds[nextIdx] * speeds[nextIdx] + 2 * maxBrake * dsM
      );
      if (vBrake < speeds[i]) {
        speeds[i] = vBrake;
      }
    }
  }

  const samples: PathSample[] = trajPts.map((pt, i) => ({
    x: pt.x,
    y: pt.y,
    refX: refPts[i].x,
    refY: refPts[i].y,
    nx: normals[i].x,
    ny: normals[i].y,
    curvature: curvatures[i],
    targetSpeed: speeds[i],
    arcLengthPx: arcLenPx[i],
  }));

  return { samples, totalLengthPx, cones };
}

function speedToColor(speedMs: number): string {
  const ratio = clamp((speedMs - 5.5) / (TOP_SPEED_MS - 5.5), 0, 1);
  if (ratio >= 0.65) return '#38D399';
  if (ratio >= 0.34) return '#F6C453';
  return '#fb7185';
}

function pointToSegmentDistanceSq(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  const px = a.x + t * dx;
  const py = a.y + t * dy;
  return (p.x - px) ** 2 + (p.y - py) ** 2;
}

export function CuertPathPlannerStudio({
  onExitToPlaza,
  onGoToOffices,
}: CuertPathPlannerStudioProps) {
  const [presetId, setPresetId] = useState<TrackPresetId>('autocross');
  const [waypoints, setWaypoints] = useState<Vec2[]>(() => [
    ...PRESET_MAP.autocross.waypoints,
  ]);
  const [plannerMode, setPlannerMode] =
    useState<PlannerMode>('min-curvature');
  const [isRunning, setIsRunning] = useState(true);
  const [simSpeedMult, setSimSpeedMult] = useState<1 | 2>(1);
  const [addNodeMode, setAddNodeMode] = useState(false);
  const [lookaheadM, setLookaheadM] = useState(3.1);
  const [corneringG, setCorneringG] = useState(1.25);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const cuertExp = useMemo(
    () =>
      PORTFOLIO_DATA.experience.find((e) => e.id === 'cuert-autonomous') ??
      PORTFOLIO_DATA.experience[1],
    []
  );

  const activePreset = PRESET_MAP[presetId];

  const planned = useMemo(
    () =>
      buildPlannedPath(
        waypoints,
        activePreset.halfWidthPx,
        plannerMode,
        corneringG
      ),
    [waypoints, activePreset.halfWidthPx, plannerMode, corneringG]
  );

  const initialSimState = useMemo((): TelemetrySnapshot => {
    const p0 = planned.samples[0] ?? {
      x: 145,
      y: 395,
      curvature: 0,
      targetSpeed: 10,
    };
    const p1 = planned.samples[1] ?? { x: 165, y: 395 };
    const heading = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    return {
      speedMs: p0.targetSpeed * 0.7,
      curvature: p0.curvature,
      steerDeg: 0,
      cteCm: 0,
      lapTimeSec: 0,
      bestLapSec: null,
      carX: p0.x,
      carY: p0.y,
      headingRad: heading,
      steerRad: 0,
      targetX: p1.x,
      targetY: p1.y,
      closestX: p0.x,
      closestY: p0.y,
      speedHistory: [p0.targetSpeed * 0.7],
      steerHistory: [0],
    };
  }, [planned.samples]);

  const [telemetry, setTelemetry] =
    useState<TelemetrySnapshot>(initialSimState);

  const simRef = useRef({
    carX: initialSimState.carX,
    carY: initialSimState.carY,
    headingRad: initialSimState.headingRad,
    speedMs: initialSimState.speedMs,
    steerRad: 0,
    closestIdx: 0,
    lapTimeSec: 0,
    bestLapSec: null as number | null,
    passedMidLap: false,
    historyTick: 0,
    speedHistory: [initialSimState.speedMs] as number[],
    steerHistory: [0] as number[],
  });

  const plannedRef = useRef(planned);
  plannedRef.current = planned;

  const paramsRef = useRef({
    isRunning,
    simSpeedMult,
    lookaheadM,
    plannerMode,
  });
  paramsRef.current = { isRunning, simSpeedMult, lookaheadM, plannerMode };

  const resetCarToStart = useCallback((samples: readonly PathSample[]) => {
    const p0 = samples[0];
    const p1 = samples[1] ?? p0;
    if (!p0 || !p1) return;
    const heading = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    simRef.current = {
      carX: p0.x,
      carY: p0.y,
      headingRad: heading,
      speedMs: p0.targetSpeed * 0.65,
      steerRad: 0,
      closestIdx: 0,
      lapTimeSec: 0,
      bestLapSec: null,
      passedMidLap: false,
      historyTick: 0,
      speedHistory: [p0.targetSpeed * 0.65],
      steerHistory: [0],
    };
    setTelemetry({
      speedMs: p0.targetSpeed * 0.65,
      curvature: p0.curvature,
      steerDeg: 0,
      cteCm: 0,
      lapTimeSec: 0,
      bestLapSec: null,
      carX: p0.x,
      carY: p0.y,
      headingRad: heading,
      steerRad: 0,
      targetX: p1.x,
      targetY: p1.y,
      closestX: p0.x,
      closestY: p0.y,
      speedHistory: [p0.targetSpeed * 0.65],
      steerHistory: [0],
    });
  }, []);

  // Pure Pursuit & Kinematic Bicycle Simulation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime: number | null = null;

    const step = (now: number) => {
      const dtRaw =
        lastTime === null ? 0.016 : (now - lastTime) / 1000;
      lastTime = now;
      const dt = clamp(dtRaw, 0.002, 0.04) * paramsRef.current.simSpeedMult;

      const { samples } = plannedRef.current;
      const count = samples.length;
      if (paramsRef.current.isRunning && count >= 4) {
        const sim = simRef.current;

        // 1. Closest path sample for CTE & lap progress
        let bestIdx = sim.closestIdx % count;
        let bestDistSq = Infinity;
        for (let i = 0; i < count; i += 1) {
          const dx = samples[i].x - sim.carX;
          const dy = samples[i].y - sim.carY;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }

        // Track lap completion cleanly
        if (bestIdx > count * 0.42 && bestIdx < count * 0.68) {
          sim.passedMidLap = true;
        }
        if (sim.passedMidLap && bestIdx < Math.max(4, count * 0.08)) {
          sim.passedMidLap = false;
          if (sim.lapTimeSec > 2.0) {
            sim.bestLapSec =
              sim.bestLapSec === null
                ? sim.lapTimeSec
                : Math.min(sim.bestLapSec, sim.lapTimeSec);
          }
          sim.lapTimeSec = 0;
        }
        sim.closestIdx = bestIdx;
        sim.lapTimeSec += dt;

        const closest = samples[bestIdx];
        const ctePx = Math.sqrt(bestDistSq);
        const cteCm = Math.round(ctePx * METERS_PER_PX * 100);

        // 2. Pure Pursuit lookahead target along closed loop
        const lookaheadPx = paramsRef.current.lookaheadM / METERS_PER_PX;
        let targetIdx = bestIdx;
        for (let offset = 1; offset < count; offset += 1) {
          const idx = (bestIdx + offset) % count;
          const d = Math.hypot(
            samples[idx].x - sim.carX,
            samples[idx].y - sim.carY
          );
          if (d >= lookaheadPx) {
            targetIdx = idx;
            break;
          }
        }
        const targetPt = samples[targetIdx];

        // 3. Steering angle via Pure Pursuit law: delta = atan2(2*L*sin(alpha), Ld)
        const angleToTarget = Math.atan2(
          targetPt.y - sim.carY,
          targetPt.x - sim.carX
        );
        const alpha = wrapAngle(angleToTarget - sim.headingRad);
        const actualLd = Math.max(
          10,
          Math.hypot(targetPt.x - sim.carX, targetPt.y - sim.carY)
        );
        const rawSteer = Math.atan2(
          2 * WHEELBASE_PX * Math.sin(alpha),
          actualLd
        );
        const targetSteer = clamp(rawSteer, -MAX_STEER_RAD, MAX_STEER_RAD);
        sim.steerRad += (targetSteer - sim.steerRad) * Math.min(1, dt * 14);

        // 4. Longitudinal speed controller tracking curvature-limited target
        const lookSample = samples[(bestIdx + 3) % count];
        const desiredSpeed = Math.min(
          closest.targetSpeed,
          lookSample.targetSpeed
        );
        const accelRate = desiredSpeed > sim.speedMs ? 7.2 : 11.2;
        const speedDelta = desiredSpeed - sim.speedMs;
        if (Math.abs(speedDelta) <= accelRate * dt) {
          sim.speedMs = desiredSpeed;
        } else {
          sim.speedMs += Math.sign(speedDelta) * accelRate * dt;
        }
        sim.speedMs = clamp(sim.speedMs, 3.2, TOP_SPEED_MS);

        // 5. Kinematic bicycle integration
        const speedPxPerSec = sim.speedMs / METERS_PER_PX;
        sim.carX += speedPxPerSec * Math.cos(sim.headingRad) * dt;
        sim.carY += speedPxPerSec * Math.sin(sim.headingRad) * dt;
        sim.headingRad = wrapAngle(
          sim.headingRad +
            (speedPxPerSec / WHEELBASE_PX) * Math.tan(sim.steerRad) * dt
        );

        // Keep car inside canvas if user drags track outside bounds
        if (
          sim.carX < 10 ||
          sim.carX > VIEWBOX_W - 10 ||
          sim.carY < 10 ||
          sim.carY > VIEWBOX_H - 10
        ) {
          sim.carX = closest.x;
          sim.carY = closest.y;
        }

        const steerDeg = (sim.steerRad * 180) / Math.PI;
        sim.historyTick += 1;
        if (sim.historyTick % 4 === 0) {
          sim.speedHistory = [...sim.speedHistory.slice(-43), sim.speedMs];
          sim.steerHistory = [...sim.steerHistory.slice(-43), steerDeg];
        }

        setTelemetry({
          speedMs: sim.speedMs,
          curvature: closest.curvature,
          steerDeg,
          cteCm,
          lapTimeSec: sim.lapTimeSec,
          bestLapSec: sim.bestLapSec,
          carX: sim.carX,
          carY: sim.carY,
          headingRad: sim.headingRad,
          steerRad: sim.steerRad,
          targetX: targetPt.x,
          targetY: targetPt.y,
          closestX: closest.x,
          closestY: closest.y,
          speedHistory: sim.speedHistory,
          steerHistory: sim.steerHistory,
        });
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleSelectPreset = useCallback(
    (id: TrackPresetId) => {
      audioEngine.playSelect();
      setPresetId(id);
      const nextWaypoints = [...PRESET_MAP[id].waypoints];
      setWaypoints(nextWaypoints);
      setAddNodeMode(false);
      const nextPlan = buildPlannedPath(
        nextWaypoints,
        PRESET_MAP[id].halfWidthPx,
        plannerMode,
        corneringG
      );
      resetCarToStart(nextPlan.samples);
    },
    [plannerMode, corneringG, resetCarToStart]
  );

  const handleResetTrack = useCallback(() => {
    audioEngine.playSelect();
    const nextWaypoints = [...PRESET_MAP[presetId].waypoints];
    setWaypoints(nextWaypoints);
    setAddNodeMode(false);
    const nextPlan = buildPlannedPath(
      nextWaypoints,
      PRESET_MAP[presetId].halfWidthPx,
      plannerMode,
      corneringG
    );
    resetCarToStart(nextPlan.samples);
  }, [presetId, plannerMode, corneringG, resetCarToStart]);

  const clientToViewBox = useCallback(
    (clientX: number, clientY: number): Vec2 | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        x: clamp(((clientX - rect.left) / rect.width) * VIEWBOX_W, 44, VIEWBOX_W - 44),
        y: clamp(((clientY - rect.top) / rect.height) * VIEWBOX_H, 44, VIEWBOX_H - 44),
      };
    },
    []
  );

  const handleSvgPointerDown = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (!addNodeMode || draggingIdx !== null) return;
      const pt = clientToViewBox(event.clientX, event.clientY);
      if (!pt) return;
      audioEngine.playCoin();
      setWaypoints((prev) => {
        if (prev.length >= 22) return prev;
        let insertAfter = 0;
        let bestDistSq = Infinity;
        for (let i = 0; i < prev.length; i += 1) {
          const a = prev[i];
          const b = prev[(i + 1) % prev.length];
          const dSq = pointToSegmentDistanceSq(pt, a, b);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            insertAfter = i;
          }
        }
        const copy = [...prev];
        copy.splice(insertAfter + 1, 0, pt);
        return copy;
      });
    },
    [addNodeMode, draggingIdx, clientToViewBox]
  );

  const handleWaypointPointerDown = useCallback(
    (index: number, event: ReactPointerEvent<SVGGElement>) => {
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      setDraggingIdx(index);
      audioEngine.playSelect();
    },
    []
  );

  const handleWaypointPointerMove = useCallback(
    (index: number, event: ReactPointerEvent<SVGGElement>) => {
      if (draggingIdx !== index) return;
      const pt = clientToViewBox(event.clientX, event.clientY);
      if (!pt) return;
      setWaypoints((prev) =>
        prev.map((w, idx) => (idx === index ? pt : w))
      );
    },
    [draggingIdx, clientToViewBox]
  );

  const handleWaypointPointerUp = useCallback(
    (event: ReactPointerEvent<SVGGElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      setDraggingIdx(null);
    },
    []
  );

  const centerPolylinePoints = useMemo(
    () =>
      planned.samples
        .map((s) => `${s.refX.toFixed(1)},${s.refY.toFixed(1)}`)
        .join(' '),
    [planned.samples]
  );

  const lookaheadPx = lookaheadM / METERS_PER_PX;
  const carDeg = (telemetry.headingRad * 180) / Math.PI;
  const wheelDeg = (telemetry.steerRad * 180) / Math.PI;

  // Sparkline SVG polylines
  const speedSparkPoints = useMemo(() => {
    const arr = telemetry.speedHistory;
    if (arr.length < 2) return '';
    return arr
      .map((v, idx) => {
        const x = (idx / (arr.length - 1)) * 220;
        const y = 46 - clamp((v / TOP_SPEED_MS) * 40, 2, 42);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [telemetry.speedHistory]);

  const steerSparkPoints = useMemo(() => {
    const arr = telemetry.steerHistory;
    if (arr.length < 2) return '';
    return arr
      .map((v, idx) => {
        const x = (idx / (arr.length - 1)) * 220;
        const y = 25 - clamp((v / MAX_STEER_DEG) * 20, -20, 20);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [telemetry.steerHistory]);

  // LiDAR fan ray cones (5 rays casting forward from car nose)
  const lidarRays = useMemo(() => {
    const noseX = telemetry.carX + Math.cos(telemetry.headingRad) * 14;
    const noseY = telemetry.carY + Math.sin(telemetry.headingRad) * 14;
    const rayAngles = [-0.46, -0.23, 0, 0.23, 0.46];
    const maxRange = 98;

    return rayAngles.map((relAngle) => {
      const worldAngle = telemetry.headingRad + relAngle;
      const dirX = Math.cos(worldAngle);
      const dirY = Math.sin(worldAngle);
      let hitDist = maxRange;
      for (const cone of planned.cones) {
        const cx = cone.x - noseX;
        const cy = cone.y - noseY;
        const proj = cx * dirX + cy * dirY;
        if (proj > 4 && proj < hitDist) {
          const perp = Math.abs(cx * -dirY + cy * dirX);
          if (perp < 8) {
            hitDist = proj;
          }
        }
      }
      return {
        x1: noseX,
        y1: noseY,
        x2: noseX + dirX * hitDist,
        y2: noseY + dirY * hitDist,
        hit: hitDist < maxRange - 1,
      };
    });
  }, [telemetry.carX, telemetry.carY, telemetry.headingRad, planned.cones]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="CUERT Autonomous Path Planning Studio"
      className="fixed inset-0 z-40 pt-36 lg:pt-16 pb-2 px-3 sm:px-5 bg-[#070b14]/95 overflow-y-auto overflow-x-hidden pointer-events-auto"
    >
      <div className="max-w-[1400px] mx-auto flex flex-col gap-2">
        {/* Header Strip */}
        <header className="pixel-bezel bg-[#0e1424] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-[#38D399]/70">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-pixel text-[9px] px-2 py-1 bg-[#38D399] text-[#07110d]">
              WORLD 1-2B
            </span>
            <h2 className="font-arcade text-base sm:text-lg text-[#fff8e7] tracking-wide">
              CUERT AUTONOMOUS PATH PLANNER
            </h2>
          </div>

          {/* Track Preset Tabs */}
          <div
            role="tablist"
            aria-label="Track presets"
            className="flex flex-wrap items-center gap-1.5"
          >
            {TRACK_PRESETS.map((preset) => {
              const active = preset.id === presetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`min-h-[44px] min-w-[44px] px-2.5 font-pixel text-[9px] cursor-pointer ${
                    active ? 'pixel-btn-active' : 'pixel-btn'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Navigation Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                onGoToOffices();
              }}
              className="pixel-btn min-h-[44px] min-w-[44px] px-3 font-pixel text-[9px] text-[#F6C453] border-[#c9943d]/80 cursor-pointer"
            >
              OGTECH OFFICES
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                onExitToPlaza();
              }}
              className="pixel-btn min-h-[44px] min-w-[44px] px-3 font-pixel text-[9px] text-[#fff8e7] cursor-pointer"
            >
              EXIT TO PLAZA [ESC]
            </button>
          </div>
        </header>

        {/* Main Studio Grid (~65% Canvas Left, ~35% Telemetry & CUERT Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
          {/* Left: Interactive 2D Track & Planner Canvas */}
          <section className="lg:col-span-8 pixel-bezel bg-[#0b101c] p-2 sm:p-2.5 flex flex-col gap-2">
            {/* Planner Algorithm & Transport Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b-2 border-[#232d45]">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'catmull-rom', label: 'CATMULL-ROM' },
                    { id: 'min-curvature', label: 'MIN-CURVATURE' },
                    { id: 'pure-pursuit', label: 'PURE PURSUIT' },
                  ] as const
                ).map((mode) => {
                  const active = plannerMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        audioEngine.playSelect();
                        setPlannerMode(mode.id);
                      }}
                      className={`min-h-[44px] min-w-[44px] px-2.5 font-pixel text-[8px] sm:text-[9px] cursor-pointer transition-colors ${
                        active
                          ? 'border-2 border-[#a7f3d0] bg-[#38D399] text-[#0b0e17] font-bold shadow-[inset_2px_2px_0_rgba(236,253,245,0.55),inset_-2px_-2px_0_rgba(6,95,70,0.55),0_0_12px_rgba(56,211,153,0.45)]'
                          : 'pixel-btn text-[#cbd5e8]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSelect();
                    setIsRunning((prev) => !prev);
                  }}
                  className={`min-h-[44px] min-w-[44px] px-3 font-pixel text-[9px] cursor-pointer ${
                    isRunning ? 'pixel-btn-active' : 'pixel-btn text-[#38D399]'
                  }`}
                >
                  {isRunning ? 'PAUSE' : 'RUN'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSelect();
                    setSimSpeedMult((prev) => (prev === 1 ? 2 : 1));
                  }}
                  className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 font-pixel text-[9px] text-[#70B5FF] cursor-pointer"
                >
                  {simSpeedMult}X
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSelect();
                    setAddNodeMode((prev) => !prev);
                  }}
                  className={`min-h-[44px] min-w-[44px] px-2.5 font-pixel text-[8px] sm:text-[9px] cursor-pointer ${
                    addNodeMode
                      ? 'pixel-btn-active font-bold'
                      : 'pixel-btn text-[#cbd5e8]'
                  }`}
                >
                  {addNodeMode ? 'ADDING NODE' : 'ADD NODE'}
                </button>
                <button
                  type="button"
                  onClick={handleResetTrack}
                  className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 font-pixel text-[8px] sm:text-[9px] text-[#fb7185] cursor-pointer"
                >
                  RESET
                </button>
              </div>
            </div>

            {/* Interactive SVG Asphalt Track */}
            <div className="relative w-full border-2 border-[#232d45] bg-[#090d16] overflow-hidden">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
                shapeRendering="crispEdges"
                onPointerDown={handleSvgPointerDown}
                className={`w-full h-auto block touch-none select-none ${
                  addNodeMode ? 'cursor-crosshair' : 'cursor-default'
                }`}
              >
                {/* Telemetry Grid Background */}
                <defs>
                  <pattern
                    id="cuert-grid-sm"
                    width="20"
                    height="20"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 20 0 L 0 0 0 20"
                      fill="none"
                      stroke="#141c2e"
                      strokeWidth="1"
                    />
                  </pattern>
                  <pattern
                    id="cuert-grid-lg"
                    width="100"
                    height="100"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="100" height="100" fill="url(#cuert-grid-sm)" />
                    <path
                      d="M 100 0 L 0 0 0 100"
                      fill="none"
                      stroke="#1d2942"
                      strokeWidth="1.2"
                    />
                  </pattern>
                </defs>
                <rect
                  width={VIEWBOX_W}
                  height={VIEWBOX_H}
                  fill="url(#cuert-grid-lg)"
                />

                {/* Dark Asphalt Track Ribbon */}
                {centerPolylinePoints ? (
                  <polygon
                    points={centerPolylinePoints}
                    fill="none"
                    stroke="#171f31"
                    strokeWidth={activePreset.halfWidthPx * 2}
                    strokeLinejoin="round"
                  />
                ) : null}

                {/* Subtle Reference Centerline */}
                {centerPolylinePoints ? (
                  <polygon
                    points={centerPolylinePoints}
                    fill="none"
                    stroke="#33415e"
                    strokeWidth="1.5"
                    strokeDasharray="6 6"
                  />
                ) : null}

                {/* Start / Finish Gate Line */}
                {planned.samples[0] ? (
                  <line
                    x1={
                      planned.samples[0].refX +
                      planned.samples[0].nx * activePreset.halfWidthPx
                    }
                    y1={
                      planned.samples[0].refY +
                      planned.samples[0].ny * activePreset.halfWidthPx
                    }
                    x2={
                      planned.samples[0].refX -
                      planned.samples[0].nx * activePreset.halfWidthPx
                    }
                    y2={
                      planned.samples[0].refY -
                      planned.samples[0].ny * activePreset.halfWidthPx
                    }
                    stroke="#fb923c"
                    strokeWidth="3"
                    strokeDasharray="4 4"
                  />
                ) : null}

                {/* Curvature Velocity Heatmap Trajectory */}
                {planned.samples.map((s, idx) => {
                  const next =
                    planned.samples[(idx + 1) % planned.samples.length];
                  return (
                    <line
                      key={idx}
                      x1={s.x}
                      y1={s.y}
                      x2={next.x}
                      y2={next.y}
                      stroke={speedToColor(s.targetSpeed)}
                      strokeWidth="3.5"
                    />
                  );
                })}

                {/* Formula Student Boundary Cones (Blue Left, Yellow Right, Orange Gate) */}
                {planned.cones.map((cone, idx) => {
                  const bodyColor =
                    cone.color === 'blue'
                      ? '#3b82f6'
                      : cone.color === 'yellow'
                        ? '#facc15'
                        : '#fb923c';
                  const stripeColor =
                    cone.color === 'yellow' ? '#111521' : '#f8fafc';
                  return (
                    <g key={idx} transform={`translate(${cone.x}, ${cone.y})`}>
                      <rect
                        x="-4"
                        y="-2"
                        width="8"
                        height="6"
                        fill="#090d16"
                        opacity="0.7"
                      />
                      <rect
                        x="-3"
                        y="-3"
                        width="6"
                        height="6"
                        fill={bodyColor}
                      />
                      <rect
                        x="-2"
                        y="-1"
                        width="4"
                        height="2"
                        fill={stripeColor}
                      />
                    </g>
                  );
                })}

                {/* Pure Pursuit Geometry Overlay */}
                {plannerMode === 'pure-pursuit' ? (
                  <g>
                    {/* Lookahead Radius Circle */}
                    <circle
                      cx={telemetry.carX}
                      cy={telemetry.carY}
                      r={lookaheadPx}
                      fill="rgba(56, 211, 153, 0.06)"
                      stroke="#38D399"
                      strokeWidth="1.5"
                      strokeDasharray="5 4"
                    />
                    {/* CTE Perpendicular Link */}
                    <line
                      x1={telemetry.carX}
                      y1={telemetry.carY}
                      x2={telemetry.closestX}
                      y2={telemetry.closestY}
                      stroke="#fb7185"
                      strokeWidth="1.5"
                      strokeDasharray="3 2"
                    />
                    {/* Steering Arc Vector to Lookahead Point */}
                    <path
                      d={`M ${telemetry.carX.toFixed(1)} ${telemetry.carY.toFixed(
                        1
                      )} Q ${(
                        telemetry.carX +
                        Math.cos(telemetry.headingRad) * (lookaheadPx * 0.55)
                      ).toFixed(1)} ${(
                        telemetry.carY +
                        Math.sin(telemetry.headingRad) * (lookaheadPx * 0.55)
                      ).toFixed(1)} ${telemetry.targetX.toFixed(
                        1
                      )} ${telemetry.targetY.toFixed(1)}`}
                      fill="none"
                      stroke="#F6C453"
                      strokeWidth="2"
                    />
                    {/* Target Crosshair */}
                    <rect
                      x={telemetry.targetX - 4}
                      y={telemetry.targetY - 4}
                      width="8"
                      height="8"
                      fill="none"
                      stroke="#F6C453"
                      strokeWidth="2"
                    />
                    <rect
                      x={telemetry.targetX - 1}
                      y={telemetry.targetY - 1}
                      width="2"
                      height="2"
                      fill="#fff8e7"
                    />
                  </g>
                ) : (
                  <line
                    x1={telemetry.carX}
                    y1={telemetry.carY}
                    x2={telemetry.targetX}
                    y2={telemetry.targetY}
                    stroke="#38D399"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                    opacity="0.55"
                  />
                )}

                {/* Pulsing LiDAR / Perception Rays */}
                <g opacity="0.72">
                  {lidarRays.map((ray, idx) => (
                    <g key={idx}>
                      <line
                        x1={ray.x1}
                        y1={ray.y1}
                        x2={ray.x2}
                        y2={ray.y2}
                        stroke={ray.hit ? '#F6C453' : '#38D399'}
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                      />
                      {ray.hit ? (
                        <rect
                          x={ray.x2 - 2}
                          y={ray.y2 - 2}
                          width="4"
                          height="4"
                          fill="#F6C453"
                        />
                      ) : null}
                    </g>
                  ))}
                </g>

                {/* Draggable Control Waypoints */}
                {waypoints.map((wp, idx) => {
                  const isDragging = draggingIdx === idx;
                  return (
                    <g
                      key={idx}
                      transform={`translate(${wp.x}, ${wp.y})`}
                      onPointerDown={(e) => handleWaypointPointerDown(idx, e)}
                      onPointerMove={(e) => handleWaypointPointerMove(idx, e)}
                      onPointerUp={handleWaypointPointerUp}
                      onPointerCancel={handleWaypointPointerUp}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <rect
                        x="-11"
                        y="-11"
                        width="22"
                        height="22"
                        fill="transparent"
                      />
                      <rect
                        x="-6"
                        y="-6"
                        width="12"
                        height="12"
                        fill={isDragging ? '#F6C453' : '#0b101c'}
                        stroke={idx === 0 ? '#fb923c' : '#70B5FF'}
                        strokeWidth="2"
                      />
                      <rect
                        x="-2"
                        y="-2"
                        width="4"
                        height="4"
                        fill={idx === 0 ? '#fb923c' : '#fff8e7'}
                      />
                    </g>
                  );
                })}

                {/* 16-Bit CUERT Autonomous Race Car */}
                <g
                  transform={`translate(${telemetry.carX.toFixed(
                    2
                  )}, ${telemetry.carY.toFixed(2)}) rotate(${carDeg.toFixed(
                    2
                  )})`}
                >
                  {/* Rear Wheels */}
                  <rect x="-11" y="-9" width="6" height="3" fill="#090d16" stroke="#9aa6c1" strokeWidth="1" />
                  <rect x="-11" y="6" width="6" height="3" fill="#090d16" stroke="#9aa6c1" strokeWidth="1" />

                  {/* Front Left & Right Wheels turned to actual steer angle delta */}
                  <g transform={`translate(7, -8) rotate(${wheelDeg.toFixed(1)})`}>
                    <rect x="-3" y="-1.5" width="6" height="3" fill="#090d16" stroke="#F6C453" strokeWidth="1" />
                  </g>
                  <g transform={`translate(7, 8) rotate(${wheelDeg.toFixed(1)})`}>
                    <rect x="-3" y="-1.5" width="6" height="3" fill="#090d16" stroke="#F6C453" strokeWidth="1" />
                  </g>

                  {/* Rear Wing */}
                  <rect x="-14" y="-7" width="3" height="14" fill="#1e293b" stroke="#38D399" strokeWidth="1" />

                  {/* Monocoque Chassis */}
                  <rect x="-11" y="-5" width="16" height="10" fill="#142923" stroke="#38D399" strokeWidth="1.2" />
                  {/* Nosecone & Front Wing */}
                  <rect x="5" y="-3" width="9" height="6" fill="#1c3b32" stroke="#38D399" strokeWidth="1" />
                  <rect x="11" y="-7" width="3" height="14" fill="#F6C453" />

                  {/* Cockpit & Top-Mounted LiDAR Sensor Puck */}
                  <rect x="-4" y="-3" width="6" height="6" fill="#0b0e17" />
                  <rect
                    x="1"
                    y="-2"
                    width="4"
                    height="4"
                    fill={isRunning ? '#38D399' : '#F6C453'}
                  />
                  {/* Rear Autonomous Status LED */}
                  <rect
                    x="-12"
                    y="-1"
                    width="2"
                    height="2"
                    fill={isRunning ? '#38D399' : '#fb7185'}
                  />
                </g>
              </svg>

              {/* Corner Map Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#0d1322] border-t-2 border-[#232d45] font-mono text-[11px] text-[#cbd5e8]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#38D399] inline-block" />
                    FAST STRAIGHT
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#F6C453] inline-block" />
                    MID APEX
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#fb7185] inline-block" />
                    BRAKE ZONE
                  </span>
                </div>
                <span className="text-[#9aa6c1]">
                  DRAG NODES TO EDIT TRACK {addNodeMode ? '// TAP CANVAS TO INSERT' : ''}
                </span>
              </div>
            </div>
          </section>

          {/* Right: Live Telemetry, Controls & CUERT Experience Card */}
          <aside className="lg:col-span-4 flex flex-col gap-2">
            {/* 6 Telemetry Tiles */}
            <div className="pixel-bezel bg-[#0e1424] p-2.5">
              <div className="flex items-center justify-between pb-1.5 mb-2 border-b-2 border-[#232d45]">
                <span className="font-pixel text-[9px] text-[#38D399]">
                  LIVE VEHICLE TELEMETRY
                </span>
                <span className="font-mono text-[11px] text-[#9aa6c1]">
                  {telemetry.bestLapSec !== null
                    ? `BEST ${telemetry.bestLapSec.toFixed(2)}s`
                    : 'CALIBRATING'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
                <div className="p-1.5 bg-[#090d17] border border-[#24304a]">
                  <p className="font-pixel text-[7px] text-[#9aa6c1]">SPEED</p>
                  <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#38D399] leading-tight">
                    {telemetry.speedMs.toFixed(1)} m/s
                  </p>
                </div>
                <div className="p-1.5 bg-[#090d17] border border-[#24304a]">
                  <p className="font-pixel text-[7px] text-[#9aa6c1]">CURVATURE k</p>
                  <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#70B5FF] leading-tight">
                    {telemetry.curvature.toFixed(3)} /m
                  </p>
                </div>
                <div className="p-1.5 bg-[#090d17] border border-[#24304a]">
                  <p className="font-pixel text-[7px] text-[#9aa6c1]">STEER ANGLE</p>
                  <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#F6C453] leading-tight">
                    {telemetry.steerDeg >= 0 ? '+' : ''}
                    {telemetry.steerDeg.toFixed(1)} deg
                  </p>
                </div>
                <div className="p-1.5 bg-[#090d17] border border-[#24304a]">
                  <p className="font-pixel text-[7px] text-[#9aa6c1]">CTE ERROR</p>
                  <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#fb7185] leading-tight">
                    {telemetry.cteCm} cm
                  </p>
                </div>
                <div className="p-1.5 bg-[#090d17] border border-[#24304a]">
                  <p className="font-pixel text-[7px] text-[#9aa6c1]">LAP TIME</p>
                  <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#fff8e7] leading-tight">
                    {telemetry.lapTimeSec.toFixed(2)} s
                  </p>
                </div>
                <div className="p-1.5 bg-[#090d17] border border-[#24304a]">
                  <p className="font-pixel text-[7px] text-[#9aa6c1]">PLANNER RATE</p>
                  <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#38D399] leading-tight">
                    {isRunning ? '60Hz' : 'HOLD'}
                  </p>
                </div>
              </div>

              {/* Live Pixel Sparkline Graph */}
              <div className="mt-2 p-1.5 bg-[#080c15] border border-[#24304a]">
                <div className="flex items-center justify-between font-mono text-[10px] mb-0.5">
                  <span className="text-[#38D399]">SPD TRACE</span>
                  <span className="text-[#F6C453]">STEER TRACE</span>
                </div>
                <svg
                  viewBox="0 0 220 50"
                  shapeRendering="crispEdges"
                  className="w-full h-10 block"
                >
                  <line
                    x1="0"
                    y1="25"
                    x2="220"
                    y2="25"
                    stroke="#1c263b"
                    strokeDasharray="3 3"
                  />
                  {speedSparkPoints ? (
                    <polyline
                      fill="none"
                      stroke="#38D399"
                      strokeWidth="2"
                      points={speedSparkPoints}
                    />
                  ) : null}
                  {steerSparkPoints ? (
                    <polyline
                      fill="none"
                      stroke="#F6C453"
                      strokeWidth="1.5"
                      points={steerSparkPoints}
                    />
                  ) : null}
                </svg>
              </div>

              {/* 2 Interactive Retro Parameter Sliders */}
              <div className="mt-2 space-y-1.5 pt-2 border-t-2 border-[#232d45]">
                <label className="block py-0.5">
                  <div className="flex items-center justify-between font-pixel text-[8px] text-[#e8e1d1] mb-0.5">
                    <span>LOOKAHEAD L_d</span>
                    <span className="font-mono text-xs text-[#38D399]">
                      {lookaheadM.toFixed(1)} m
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.8}
                    max={5.5}
                    step={0.1}
                    value={lookaheadM}
                    onChange={(e) => setLookaheadM(Number(e.target.value))}
                    className="w-full accent-[#38D399] cursor-pointer h-4"
                  />
                </label>

                <label className="block py-0.5">
                  <div className="flex items-center justify-between font-pixel text-[8px] text-[#e8e1d1] mb-0.5">
                    <span>CORNERING GRIP</span>
                    <span className="font-mono text-xs text-[#F6C453]">
                      {corneringG.toFixed(2)} G
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.8}
                    step={0.05}
                    value={corneringG}
                    onChange={(e) => setCorneringG(Number(e.target.value))}
                    className="w-full accent-[#F6C453] cursor-pointer h-4"
                  />
                </label>
              </div>
            </div>

            {/* Compact CUERT Autonomous Experience Card */}
            <article className="pixel-bezel border-[#38D399]/70 bg-[#0d1422] p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b-2 border-[#232d45]">
                <span className="font-pixel text-[8px] px-2 py-0.5 bg-[#38D399] text-[#07110d]">
                  CUERT AUTONOMOUS
                </span>
                <span className="font-pixel text-[8px] px-2 py-0.5 bg-[#090d16] border border-[#2f3954] text-[#cbd5e8]">
                  {cuertExp.period}
                </span>
              </div>

              <h3 className="mt-1.5 font-arcade text-sm sm:text-base text-[#fff8e7] leading-tight">
                {cuertExp.role}
              </h3>
              <p className="font-mono text-[10px] text-[#38D399] leading-tight">
                {cuertExp.organization}
              </p>

              <p className="mt-1.5 font-sans text-[11px] text-[#dce4f2] leading-snug">
                {cuertExp.summary}
              </p>

              <ul className="mt-1.5 space-y-1">
                {cuertExp.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 font-mono text-[10.5px] text-[#cbd5e8] leading-snug"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 w-1.5 h-1.5 bg-[#38D399] shrink-0"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-2 flex flex-wrap gap-1">
                {cuertExp.stack.map((tech) => (
                  <span
                    key={tech}
                    className="px-1.5 py-0.5 bg-[#090d17] border border-[#2d3b59] font-mono text-[10px] text-[#9ec5ff]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </article>
          </aside>
        </div>
      </div>
    </div>
  );
}
