import { useEffect, useMemo, useRef, useState } from 'react';
import type { ArcadeWidgetType, ProjectId } from '../../data/portfolioData';
import { audioEngine } from '../../engine/audioEngine';

export interface ProjectWidgetProps {
  widgetType: ArcadeWidgetType | ProjectId;
}

// ============================================================================
// Shared Retro-CRT Shell
// ============================================================================

function CrtShell({
  title,
  subtitle,
  accent,
  statusText,
  children,
}: {
  title: string;
  subtitle: string;
  accent: string;
  statusText: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="w-full bg-[#111726] border-2 p-3 sm:p-4 shadow-[inset_2px_2px_0_rgba(255,248,231,0.08),5px_5px_0_#07090f]"
      style={{ borderColor: accent }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b-2 border-[#232d45]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 shrink-0 pixel-led-blink"
            style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
          />
          <div className="leading-tight min-w-0">
            <div className="font-pixel text-[9px] sm:text-[10px] text-[#fff8e7] tracking-wider truncate">
              {title}
            </div>
            <div className="font-mono text-[10px] text-[#8d9bba] truncate">
              {subtitle}
            </div>
          </div>
        </div>
        <span
          className="px-2 py-0.5 bg-[#090d16] border font-mono text-[10px] shrink-0"
          style={{ borderColor: accent, color: accent }}
        >
          {statusText}
        </span>
      </div>

      <div className="relative bg-[#080c15] border-2 border-[#1f2942] p-2.5 sm:p-3 overflow-hidden">
        {children}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, #000000 0px, #000000 1px, transparent 1px, transparent 3px)',
          }}
        />
      </div>
    </div>
  );
}

// ============================================================================
// 1. SYSTOLIC 2D CONVOLUTION ACCELERATOR (8x8 PE Array + Clock Gating)
// ============================================================================

type KernelPreset = '2x2' | '3x3' | '5x5' | '16x16';

const KERNEL_CONFIG: Readonly<
  Record<
    KernelPreset,
    {
      activeRows: number;
      openRamTiles: number;
      tileNote: string;
      weightsLoaded: number;
    }
  >
> = {
  '2x2': {
    activeRows: 2,
    openRamTiles: 1,
    tileNote: '1x1 SINGLE PASS',
    weightsLoaded: 4,
  },
  '3x3': {
    activeRows: 3,
    openRamTiles: 1,
    tileNote: '1x1 SINGLE PASS',
    weightsLoaded: 9,
  },
  '5x5': {
    activeRows: 5,
    openRamTiles: 2,
    tileNote: '2 SRAM BANKS',
    weightsLoaded: 25,
  },
  '16x16': {
    activeRows: 8,
    openRamTiles: 4,
    tileNote: '2x2 TILED PASS',
    weightsLoaded: 64,
  },
};

function SystolicWidget() {
  const [kernel, setKernel] = useState<KernelPreset>('3x3');
  const [running, setRunning] = useState(true);
  const [cycle, setCycle] = useState(0);
  const [selectedPe, setSelectedPe] = useState<{ r: number; c: number }>({
    r: 0,
    c: 0,
  });

  const cfg = KERNEL_CONFIG[kernel];
  const waveSpan = cfg.activeRows + 8;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setCycle((prev) => (prev + 1) % (waveSpan + 4));
    }, 220);
    return () => window.clearInterval(id);
  }, [running, waveSpan]);

  const activePes = cfg.activeRows * 8;
  const gatedPes = 64 - activePes;
  const powerSavedPct = Math.round((gatedPes / 64) * 100);
  const waveFront = cycle;

  const selGated = selectedPe.r >= cfg.activeRows;
  const selDiag = selectedPe.r + selectedPe.c;
  const selState = selGated
    ? 'CLK_GATED'
    : selDiag === waveFront
      ? 'MAC_ACTIVE'
      : selDiag < waveFront
        ? 'PSUM_ACCUM'
        : 'WEIGHT_HOLD';

  return (
    <CrtShell
      title="8x8 WEIGHT-STATIONARY SYSTOLIC ARRAY"
      subtitle="SKY130A 130NM // ROW CLOCK GATING + OPENRAM TILING"
      accent="#5CC8FF"
      statusText={`CYC ${String(cycle).padStart(2, '0')} | ${running ? 'RUN' : 'HOLD'}`}
    >
      <div className="space-y-3">
        {/* Kernel Selector + Playback Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['2x2', '3x3', '5x5', '16x16'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  audioEngine.playSelect();
                  setKernel(preset);
                  setCycle(0);
                }}
                className={`min-h-[44px] min-w-[44px] px-2.5 font-pixel text-[8px] ${
                  kernel === preset ? 'pixel-btn-active' : 'pixel-btn'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                setRunning((v) => !v);
              }}
              className="pixel-btn min-h-[44px] min-w-[44px] px-3 font-pixel text-[8px] text-[#5CC8FF]"
            >
              {running ? 'PAUSE' : 'PLAY'}
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                setCycle((prev) => (prev + 1) % (waveSpan + 4));
              }}
              className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 font-pixel text-[8px] text-[#F6C453]"
            >
              STEP
            </button>
          </div>
        </div>

        {/* 8x8 PE Grid + Live Telemetry */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_210px] gap-3 items-start">
          <div className="bg-[#060911] border border-[#1d2840] p-2">
            <div className="flex items-center justify-between mb-1.5 font-mono text-[10px] text-[#8d9bba]">
              <span>IFMAP STREAM -&gt;</span>
              <span>PSUM DRAIN DOWN</span>
            </div>

            <div className="space-y-1">
              {Array.from({ length: 8 }).map((_, r) => {
                const rowActive = r < cfg.activeRows;
                return (
                  <div
                    key={r}
                    className="grid grid-cols-[44px_repeat(8,minmax(0,1fr))] gap-1 items-center"
                  >
                    <span
                      className={`font-mono text-[9px] px-1 py-0.5 text-center border ${
                        rowActive
                          ? 'bg-[#0e2636] border-[#5CC8FF]/60 text-[#5CC8FF]'
                          : 'bg-[#121622] border-[#262e42] text-[#616e8a]'
                      }`}
                    >
                      {rowActive ? `R${r} ON` : `R${r} CG`}
                    </span>

                    {Array.from({ length: 8 }).map((__, c) => {
                      const diag = r + c;
                      const isWave = rowActive && diag === waveFront;
                      const isTrailing =
                        rowActive && diag < waveFront && diag >= waveFront - 2;
                      const isSelected =
                        selectedPe.r === r && selectedPe.c === c;

                      const bg = !rowActive
                        ? '#101420'
                        : isWave
                          ? '#5CC8FF'
                          : isTrailing
                            ? '#184b66'
                            : '#0d1b2b';
                      const fg = !rowActive
                        ? '#46516b'
                        : isWave
                          ? '#070b14'
                          : '#9fdcff';

                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            audioEngine.playSelect();
                            setSelectedPe({ r, c });
                          }}
                          aria-label={`PE row ${r} col ${c}`}
                          className="h-6 sm:h-7 border font-mono text-[9px] font-bold transition-colors cursor-pointer"
                          style={{
                            backgroundColor: bg,
                            borderColor: isSelected
                              ? '#F6C453'
                              : rowActive
                                ? '#2b5876'
                                : '#1e2536',
                            color: fg,
                            boxShadow: isWave
                              ? '0 0 8px rgba(92,200,255,0.8)'
                              : undefined,
                          }}
                        >
                          {!rowActive ? '--' : isWave ? 'MAC' : `W${(r * 3 + c) % 9}`}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Telemetry Panel */}
          <div className="space-y-2 font-mono text-[11px]">
            <div className="bg-[#0b101d] border border-[#23304d] p-2.5 space-y-1.5">
              <div className="font-pixel text-[8px] text-[#5CC8FF]">
                ARRAY TELEMETRY
              </div>
              <div className="flex justify-between">
                <span className="text-[#8d9bba]">KERNEL</span>
                <span className="text-[#fff8e7] font-semibold">{kernel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8d9bba]">ACTIVE ROWS</span>
                <span className="text-[#4ADE80]">{cfg.activeRows} / 8</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8d9bba]">CLK GATED PEs</span>
                <span className="text-[#F6C453]">
                  {gatedPes} ({powerSavedPct}%)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8d9bba]">OPENRAM TILES</span>
                <span className="text-[#C084FC]">{cfg.openRamTiles}</span>
              </div>
              <div className="text-[10px] text-[#9aa6c1] pt-1 border-t border-[#1d2740]">
                {cfg.tileNote} // {cfg.weightsLoaded} WS REGS
              </div>
            </div>

            <div className="bg-[#0b101d] border border-[#23304d] p-2.5 space-y-1">
              <div className="font-pixel text-[8px] text-[#F6C453]">
                INSPECT PE[{selectedPe.r},{selectedPe.c}]
              </div>
              <div className="text-[#fff8e7] text-[10px]">STATE: {selState}</div>
              <div className="text-[#8d9bba] text-[10px]">
                DIAG WAVE: {selDiag} | CLK:{' '}
                {selGated ? 'GATED OFF' : 'ENABLED'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </CrtShell>
  );
}

// ============================================================================
// 2. TRI-TRACK AUTOMATED LECTURE TRACKING (Camera Viewfinder + UDP + LEDs)
// ============================================================================

const PIPELINE_STAGES = [
  {
    id: 'ffmpeg',
    label: 'FFMPEG',
    detail: 'H.264 1080p30 capture + audio mux',
  },
  {
    id: 'srt',
    label: 'SRT',
    detail: 'Whisper timestamped subtitle chunks',
  },
  {
    id: 'pdf',
    label: 'PDF',
    detail: 'Board keyframes + lecture digest PDF',
  },
] as const;

function TriTrackWidget() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [target, setTarget] = useState({ x: 56, y: 46 });
  const [autoTrack, setAutoTrack] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [pktSeq, setPktSeq] = useState(1042);

  useEffect(() => {
    if (!autoTrack || dragging) return;
    let tick = 0;
    const id = window.setInterval(() => {
      tick += 0.14;
      setTarget({
        x: Math.round((50 + Math.sin(tick) * 28) * 10) / 10,
        y: Math.round((48 + Math.cos(tick * 0.7) * 18) * 10) / 10,
      });
      setPktSeq((n) => n + 1);
    }, 120);
    return () => window.clearInterval(id);
  }, [autoTrack, dragging]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setStageIdx((prev) => (prev + 1) % PIPELINE_STAGES.length);
    }, 1700);
    return () => window.clearInterval(id);
  }, []);

  const updatePointer = (clientX: number, clientY: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = Math.max(12, Math.min(88, ((clientX - rect.left) / rect.width) * 100));
    const ny = Math.max(18, Math.min(82, ((clientY - rect.top) / rect.height) * 100));
    setTarget({
      x: Math.round(nx * 10) / 10,
      y: Math.round(ny * 10) / 10,
    });
    setPktSeq((n) => n + 1);
  };

  const yawDeg = ((target.x - 50) / 50) * 60;
  const pitchDeg = ((50 - target.y) / 50) * 30;
  const errX = Math.round(target.x - 50);
  const errY = Math.round(50 - target.y);
  const locked = Math.abs(errX) <= 32 && Math.abs(errY) <= 28;

  return (
    <CrtShell
      title="TRI-TRACK YOLOV8 VIEWFINDER + ESP32 RIG"
      subtitle="CLICK OR DRAG TARGET // LIVE UDP PAN-TILT SERVO TELEMETRY"
      accent="#F87171"
      statusText={`UDP #${pktSeq} | ${locked ? 'LOCKED' : 'SLEW'}`}
    >
      <div className="space-y-3">
        {/* Interactive Viewfinder */}
        <div
          ref={viewportRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setAutoTrack(false);
            setDragging(true);
            audioEngine.playSelect();
            updatePointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            updatePointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          role="application"
          aria-label="Interactive camera tracking viewfinder"
          className="relative w-full h-[185px] sm:h-[205px] bg-[#070c17] border-2 border-[#273552] cursor-crosshair select-none touch-none overflow-hidden"
        >
          {/* Classroom background grid & lecture board silhouette */}
          <div
            aria-hidden="true"
            className="absolute inset-x-6 top-3 h-20 bg-[#0d172a] border border-[#1f304f]"
          >
            <div className="px-2 py-1 font-mono text-[9px] text-[#435d8a]">
              LECTURE HALL BOARD // CAM-01 720P
            </div>
            <div className="mx-3 mt-1 h-1 w-24 bg-[#1c2e4d]" />
            <div className="mx-3 mt-1.5 h-1 w-36 bg-[#1a2944]" />
          </div>

          {/* Center reticle crosshair */}
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-0 bottom-0 w-px bg-[#243452]/70"
          />
          <div
            aria-hidden="true"
            className="absolute top-1/2 left-0 right-0 h-px bg-[#243452]/70"
          />

          {/* Tracked Bounding Box */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-75"
            style={{
              left: `${target.x}%`,
              top: `${target.y}%`,
              width: '74px',
              height: '92px',
            }}
          >
            <div className="w-full h-full border-2 border-[#4ADE80] bg-[#4ADE80]/10 shadow-[0_0_12px_rgba(74,222,128,0.45)] relative flex flex-col items-center justify-center">
              <span className="absolute -top-4 left-0 bg-[#4ADE80] text-[#070b14] font-mono text-[8px] font-bold px-1 whitespace-nowrap">
                PERSON 0.94
              </span>
              {/* Pixel instructor icon */}
              <svg
                width={26}
                height={38}
                viewBox="0 0 12 18"
                fill="#d4f9e2"
                shapeRendering="crispEdges"
                aria-hidden="true"
              >
                <rect x="4" y="1" width="4" height="4" />
                <rect x="2" y="6" width="8" height="6" />
                <rect x="3" y="12" width="2" height="5" />
                <rect x="7" y="12" width="2" height="5" />
              </svg>
              <span className="w-2 h-2 border border-[#F87171] bg-[#F87171]/60 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* Overlay HUD corners */}
          <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-[#090d16]/90 border border-[#F87171]/70 font-mono text-[9px] text-[#F87171]">
            REC // {autoTrack ? 'AUTO-SWEEP' : 'MANUAL LOCK'}
          </div>
          <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-[#090d16]/90 border border-[#2a3858] font-mono text-[9px] text-[#cbd5e8]">
            ERR ({errX >= 0 ? `+${errX}` : errX}, {errY >= 0 ? `+${errY}` : errY})
          </div>
        </div>

        {/* UDP Pan/Tilt Readout + Auto Toggle */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-center">
          <div className="bg-[#0b101d] border border-[#23304d] px-2.5 py-2 font-mono text-[11px] flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-[#8d9bba]">
              UDP <span className="text-[#fff8e7]">192.168.4.1:4210</span>
            </span>
            <span className="text-[#5CC8FF]">
              YAW: {yawDeg >= 0 ? '+' : ''}
              {yawDeg.toFixed(1)} deg
            </span>
            <span className="text-[#F6C453]">
              PITCH: {pitchDeg >= 0 ? '+' : ''}
              {pitchDeg.toFixed(1)} deg
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              audioEngine.playSelect();
              setAutoTrack((v) => !v);
            }}
            className={`min-h-[44px] min-w-[44px] px-3 font-pixel text-[8px] ${
              autoTrack ? 'pixel-btn-active' : 'pixel-btn'
            }`}
          >
            {autoTrack ? 'AUTO: ON' : 'AUTO: OFF'}
          </button>
        </div>

        {/* FFmpeg -> SRT -> PDF Stage LEDs */}
        <div className="grid grid-cols-3 gap-2">
          {PIPELINE_STAGES.map((stage, idx) => {
            const active = stageIdx === idx;
            const completed = stageIdx > idx;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => {
                  audioEngine.playSelect();
                  setStageIdx(idx);
                }}
                className={`min-h-[44px] px-2 py-1.5 border-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#172238] border-[#4ADE80]'
                    : 'bg-[#0b101d] border-[#24304d] hover:border-[#5CC8FF]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-pixel text-[8px] text-[#fff8e7]">
                    {stage.label}
                  </span>
                  <span
                    className={`w-2.5 h-2.5 shrink-0 ${
                      active
                        ? 'bg-[#4ADE80] shadow-[0_0_8px_#4ADE80]'
                        : completed
                          ? 'bg-[#F6C453]'
                          : 'bg-[#2c3854]'
                    }`}
                  />
                </div>
                <div className="mt-1 font-mono text-[9px] text-[#9aa6c1] truncate">
                  {stage.detail}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </CrtShell>
  );
}

// ============================================================================
// 3. OS PROCESS SCHEDULER SIMULATOR (HPF / Round Robin / Distributed FCFS)
// ============================================================================

type SchedAlgo = 'HPF' | 'RR' | 'DFCFS';

interface GanttSlice {
  pid: 'P1' | 'P2' | 'P3' | 'P4';
  core: 0 | 1;
  fault: boolean;
  nruClass: number;
}

const PID_COLORS: Readonly<Record<GanttSlice['pid'], string>> = {
  P1: '#5CC8FF',
  P2: '#4ADE80',
  P3: '#F6C453',
  P4: '#FB923C',
};

const SCHED_TRACES: Readonly<
  Record<
    SchedAlgo,
    {
      label: string;
      note: string;
      avgWta: string;
      slices: readonly GanttSlice[];
    }
  >
> = {
  HPF: {
    label: 'HPF',
    note: 'Non-preemptive Highest Priority First (P1 > P3 > P2 > P4)',
    avgWta: '1.42',
    slices: [
      { pid: 'P1', core: 0, fault: true, nruClass: 0 },
      { pid: 'P1', core: 0, fault: false, nruClass: 2 },
      { pid: 'P1', core: 0, fault: false, nruClass: 3 },
      { pid: 'P3', core: 0, fault: true, nruClass: 0 },
      { pid: 'P3', core: 0, fault: false, nruClass: 2 },
      { pid: 'P3', core: 0, fault: true, nruClass: 1 },
      { pid: 'P2', core: 0, fault: true, nruClass: 0 },
      { pid: 'P2', core: 0, fault: false, nruClass: 2 },
      { pid: 'P2', core: 0, fault: false, nruClass: 2 },
      { pid: 'P4', core: 0, fault: true, nruClass: 1 },
      { pid: 'P4', core: 0, fault: false, nruClass: 2 },
      { pid: 'P4', core: 0, fault: false, nruClass: 3 },
    ],
  },
  RR: {
    label: 'Round Robin',
    note: 'Preemptive Quantum Q=2 ticks (fairness vs extra NRU page churn)',
    avgWta: '1.68',
    slices: [
      { pid: 'P1', core: 0, fault: true, nruClass: 0 },
      { pid: 'P1', core: 0, fault: false, nruClass: 2 },
      { pid: 'P2', core: 0, fault: true, nruClass: 0 },
      { pid: 'P2', core: 0, fault: false, nruClass: 2 },
      { pid: 'P3', core: 0, fault: true, nruClass: 1 },
      { pid: 'P3', core: 0, fault: false, nruClass: 2 },
      { pid: 'P4', core: 0, fault: true, nruClass: 0 },
      { pid: 'P4', core: 0, fault: true, nruClass: 1 },
      { pid: 'P1', core: 0, fault: true, nruClass: 1 },
      { pid: 'P2', core: 0, fault: false, nruClass: 2 },
      { pid: 'P3', core: 0, fault: true, nruClass: 0 },
      { pid: 'P4', core: 0, fault: false, nruClass: 3 },
    ],
  },
  DFCFS: {
    label: 'Distributed FCFS',
    note: 'Dual-core queues + work-stealing on tick 06 (C1 steals P4)',
    avgWta: '1.19',
    slices: [
      { pid: 'P1', core: 0, fault: true, nruClass: 0 },
      { pid: 'P2', core: 1, fault: true, nruClass: 0 },
      { pid: 'P1', core: 0, fault: false, nruClass: 2 },
      { pid: 'P2', core: 1, fault: false, nruClass: 2 },
      { pid: 'P3', core: 0, fault: true, nruClass: 1 },
      { pid: 'P4', core: 1, fault: true, nruClass: 0 },
      { pid: 'P3', core: 0, fault: false, nruClass: 2 },
      { pid: 'P4', core: 1, fault: false, nruClass: 2 },
      { pid: 'P3', core: 0, fault: false, nruClass: 3 },
      { pid: 'P4', core: 1, fault: false, nruClass: 3 },
      { pid: 'P1', core: 0, fault: false, nruClass: 2 },
      { pid: 'P2', core: 1, fault: false, nruClass: 2 },
    ],
  },
};

function SchedulerWidget() {
  const [algo, setAlgo] = useState<SchedAlgo>('HPF');
  const [tick, setTick] = useState(4);
  const [running, setRunning] = useState(true);

  const trace = SCHED_TRACES[algo];

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setTick((prev) => (prev >= trace.slices.length ? 1 : prev + 1));
    }, 420);
    return () => window.clearInterval(id);
  }, [running, trace.slices.length]);

  const visibleSlices = trace.slices.slice(0, tick);
  const pageFaults = visibleSlices.filter((s) => s.fault).length;
  const current = visibleSlices[visibleSlices.length - 1] ?? trace.slices[0];
  const ctxSwitches = visibleSlices.reduce(
    (acc, s, i) => (i > 0 && s.pid !== visibleSlices[i - 1].pid ? acc + 1 : acc),
    0
  );

  return (
    <CrtShell
      title="KERNEL SCHEDULER + NRU DEMAND-PAGING MMU"
      subtitle={trace.note}
      accent="#F6C453"
      statusText={`TICK ${String(tick).padStart(2, '0')}/${trace.slices.length}`}
    >
      <div className="space-y-3">
        {/* Algorithm Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(['HPF', 'RR', 'DFCFS'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  audioEngine.playSelect();
                  setAlgo(key);
                  setTick(1);
                }}
                className={`min-h-[44px] min-w-[44px] px-2.5 font-pixel text-[8px] ${
                  algo === key ? 'pixel-btn-active' : 'pixel-btn'
                }`}
              >
                {SCHED_TRACES[key].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              audioEngine.playSelect();
              setRunning((v) => !v);
            }}
            className="pixel-btn min-h-[44px] min-w-[44px] px-3 font-pixel text-[8px] text-[#F6C453]"
          >
            {running ? 'PAUSE' : 'PLAY'}
          </button>
        </div>

        {/* Gantt Timeline */}
        <div className="bg-[#060911] border border-[#1d2840] p-2.5 space-y-2">
          {(algo === 'DFCFS' ? ([0, 1] as const) : ([0] as const)).map((coreId) => (
            <div key={coreId} className="space-y-1">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-[#9aa6c1]">
                  {algo === 'DFCFS' ? `CPU CORE ${coreId}` : 'CPU DISPATCH LANE'}
                </span>
                {algo === 'DFCFS' && coreId === 1 && tick >= 6 ? (
                  <span className="text-[#4ADE80]">WORK-STEAL: P4</span>
                ) : null}
              </div>

              <div className="grid grid-cols-12 gap-1">
                {trace.slices.map((slice, i) => {
                  const executed = i < tick && slice.core === coreId;
                  const isNow = i === tick - 1 && slice.core === coreId;
                  return (
                    <div
                      key={i}
                      className="h-9 border flex flex-col items-center justify-center font-mono text-[9px] font-bold transition-all"
                      style={{
                        backgroundColor: executed
                          ? PID_COLORS[slice.pid]
                          : '#0d1322',
                        borderColor: isNow
                          ? '#fff8e7'
                          : executed
                            ? '#0b0e17'
                            : '#1e273d',
                        color: executed ? '#070b14' : '#4a5775',
                        boxShadow: isNow
                          ? '0 0 8px rgba(255,248,231,0.75)'
                          : undefined,
                      }}
                    >
                      <span>{executed ? slice.pid : '--'}</span>
                      {executed && slice.fault ? (
                        <span className="text-[7px] bg-[#070b14] text-[#F87171] px-0.5 leading-tight">
                          PF
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* NRU Page-Fault + Kernel Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
          <div className="bg-[#0b101d] border border-[#24304d] p-2">
            <div className="text-[9px] text-[#8d9bba]">NRU PAGE FAULTS</div>
            <div className="text-sm font-bold text-[#F87171]">{pageFaults}</div>
          </div>
          <div className="bg-[#0b101d] border border-[#24304d] p-2">
            <div className="text-[9px] text-[#8d9bba]">NRU EVICT CLASS</div>
            <div className="text-sm font-bold text-[#C084FC]">
              C{current.nruClass} (R{current.nruClass >> 1}M{current.nruClass & 1})
            </div>
          </div>
          <div className="bg-[#0b101d] border border-[#24304d] p-2">
            <div className="text-[9px] text-[#8d9bba]">CTX SWITCHES</div>
            <div className="text-sm font-bold text-[#5CC8FF]">{ctxSwitches}</div>
          </div>
          <div className="bg-[#0b101d] border border-[#24304d] p-2">
            <div className="text-[9px] text-[#8d9bba]">AVG WTA</div>
            <div className="text-sm font-bold text-[#4ADE80]">{trace.avgWta}</div>
          </div>
        </div>
      </div>
    </CrtShell>
  );
}

// ============================================================================
// 4. CLASSICAL CV TRAFFIC SIGN DETECTION (GTSRB 4-Stage Pipeline + Canvas)
// ============================================================================

type SignSample = 'STOP' | 'SPEED_50' | 'YIELD';

const CV_STAGES = [
  'Raw Frame',
  'Clean/Normalize',
  'HOG Features',
  'Sign Prediction',
] as const;

const SIGN_META: Readonly<
  Record<
    SignSample,
    {
      label: string;
      color: string;
      topScores: readonly { name: string; pct: number }[];
      note: string;
    }
  >
> = {
  STOP: {
    label: 'STOP (OCTAGON)',
    color: '#F87171',
    topScores: [
      { name: 'STOP (Class 14)', pct: 97.4 },
      { name: 'NO ENTRY (Class 17)', pct: 1.9 },
      { name: 'YIELD (Class 13)', pct: 0.7 },
    ],
    note: '8-vertex red HSV mask + symmetric radial HOG bins',
  },
  SPEED_50: {
    label: 'SPEED 50 (CIRCLE)',
    color: '#F6C453',
    topScores: [
      { name: 'SPEED 50 (Class 2)', pct: 95.8 },
      { name: 'SPEED 30 (Class 1)', pct: 3.1 },
      { name: 'SPEED 80 (Class 5)', pct: 1.1 },
    ],
    note: 'Circular red rim + inner digit gradient histogram',
  },
  YIELD: {
    label: 'YIELD (TRIANGLE)',
    color: '#2DD4BF',
    topScores: [
      { name: 'YIELD (Class 13)', pct: 96.6 },
      { name: 'PRIORITY (Class 12)', pct: 2.3 },
      { name: 'CAUTION (Class 18)', pct: 1.1 },
    ],
    note: 'Inverted 3-vertex contour + strong 60/120 deg edges',
  },
};

function CvSignsWidget() {
  const [stage, setStage] = useState(0);
  const [sample, setSample] = useState<SignSample>('STOP');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const meta = SIGN_META[sample];

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, w, h);

    const drawSignShape = (fill: string, stroke: string, lineWidth = 4) => {
      ctx.beginPath();
      if (sample === 'STOP') {
        for (let i = 0; i < 8; i += 1) {
          const a = (Math.PI / 8) + (i * Math.PI) / 4;
          const px = cx + Math.cos(a) * 34;
          const py = cy + Math.sin(a) * 34;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else if (sample === 'SPEED_50') {
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      } else {
        ctx.moveTo(cx - 36, cy - 26);
        ctx.lineTo(cx + 36, cy - 26);
        ctx.lineTo(cx, cy + 34);
        ctx.closePath();
      }
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    };

    if (stage === 0) {
      // Raw road frame with daylight gradient & deterministic pixel noise
      ctx.fillStyle = '#18243a';
      ctx.fillRect(0, 0, w, 62);
      ctx.fillStyle = '#141a24';
      ctx.fillRect(0, 62, w, h - 62);
      ctx.fillStyle = '#2d374c';
      ctx.fillRect(cx - 3, cy + 28, 6, 42);

      drawSignShape(
        sample === 'STOP' ? '#b91c1c' : '#e5e7eb',
        '#dc2626',
        sample === 'STOP' ? 3 : 7
      );
      if (sample === 'STOP') {
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('STOP', cx, cy + 4);
      } else if (sample === 'SPEED_50') {
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('50', cx, cy + 6);
      }

      // Deterministic road sensor grain
      for (let i = 0; i < 140; i += 1) {
        const nx = (i * 37) % w;
        const ny = (i * 53) % h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.22)';
        ctx.fillRect(nx, ny, 2, 2);
      }
    } else if (stage === 1) {
      // Clean / Normalize: HSV isolated binary ROI mask + CLAHE normalized inset
      ctx.fillStyle = '#060a12';
      ctx.fillRect(0, 0, w, h);
      drawSignShape('#0e2f2a', '#2DD4BF', 6);
      ctx.strokeStyle = '#F6C453';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(cx - 42, cy - 40, 84, 80);
      ctx.setLineDash([]);
      ctx.fillStyle = '#2DD4BF';
      ctx.font = '9px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('HSV ROI: 64x64 NORM', 8, 14);
    } else if (stage === 2) {
      // HOG Features: 8x8 gradient orientation cell vectors
      ctx.fillStyle = '#060a12';
      ctx.fillRect(0, 0, w, h);
      drawSignShape('rgba(45,212,191,0.08)', 'rgba(45,212,191,0.35)', 2);
      for (let gx = 20; gx < w - 16; gx += 14) {
        for (let gy = 16; gy < h - 12; gy += 14) {
          const dx = gx - cx;
          const dy = gy - cy;
          const dist = Math.hypot(dx, dy);
          const strong = dist > 20 && dist < 44;
          const angle = Math.atan2(dy, dx) + Math.PI / 2;
          const len = strong ? 6 : 2.5;
          ctx.strokeStyle = strong ? '#2DD4BF' : '#24344f';
          ctx.lineWidth = strong ? 1.6 : 1;
          ctx.beginPath();
          ctx.moveTo(gx - Math.cos(angle) * len, gy - Math.sin(angle) * len);
          ctx.lineTo(gx + Math.cos(angle) * len, gy + Math.sin(angle) * len);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#F6C453';
      ctx.font = '9px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('HOG 1764-D VECTOR', 8, 14);
    } else {
      // Sign Prediction overlay
      ctx.fillStyle = '#0d1524';
      ctx.fillRect(0, 0, w, h);
      drawSignShape(
        sample === 'STOP' ? '#b91c1c' : '#e5e7eb',
        '#dc2626',
        sample === 'STOP' ? 3 : 7
      );
      if (sample === 'STOP') {
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('STOP', cx, cy + 4);
      } else if (sample === 'SPEED_50') {
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('50', cx, cy + 6);
      }
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 42, cy - 40, 84, 80);
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(cx - 42, cy - 54, 96, 14);
      ctx.fillStyle = '#070b14';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${sample} ${meta.topScores[0].pct}%`, cx - 39, cy - 44);
    }
  }, [stage, sample, meta]);

  return (
    <CrtShell
      title="GTSRB CLASSICAL CV PIPELINE INSPECTOR"
      subtitle="STEP THROUGH EXPLAINABLE NON-DL COMPUTER VISION STAGES"
      accent="#2DD4BF"
      statusText={`STAGE ${stage + 1} / 4`}
    >
      <div className="space-y-3">
        {/* Stage Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {CV_STAGES.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                setStage(idx);
              }}
              className={`min-h-[44px] px-2 font-pixel text-[8px] leading-tight ${
                stage === idx ? 'pixel-btn-active' : 'pixel-btn'
              }`}
            >
              0{idx + 1}. {label.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Live Pixel Preview + Stage Info */}
        <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-3 items-start">
          <div className="space-y-2">
            <canvas
              ref={canvasRef}
              width={216}
              height={132}
              className="w-full h-auto border-2 border-[#23324f] bg-[#070b14] pixelated"
            />
            <div className="flex gap-1.5">
              {(['STOP', 'SPEED_50', 'YIELD'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    audioEngine.playSelect();
                    setSample(s);
                  }}
                  className={`flex-1 min-h-[44px] font-mono text-[10px] border-2 cursor-pointer ${
                    sample === s
                      ? 'bg-[#153130] border-[#2DD4BF] text-[#fff8e7]'
                      : 'bg-[#0b101d] border-[#25314d] text-[#9aa6c1]'
                  }`}
                >
                  {s === 'SPEED_50' ? '50' : s}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#0b101d] border border-[#23304d] p-2.5 space-y-2.5 font-mono text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-[8px] text-[#2DD4BF]">
                {CV_STAGES[stage].toUpperCase()}
              </span>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playCoin();
                  setStage((prev) => (prev + 1) % CV_STAGES.length);
                }}
                className="pixel-btn min-h-[44px] min-w-[44px] px-2.5 font-pixel text-[8px] text-[#F6C453]"
              >
                NEXT STAGE -&gt;
              </button>
            </div>

            <p className="text-[#cbd5e8] text-[11px]">{meta.note}</p>

            {/* Prediction Confidence Bars */}
            <div className="space-y-1.5 pt-1 border-t border-[#1e2942]">
              {meta.topScores.map((row) => (
                <div key={row.name} className="space-y-0.5">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[#e2e8f5]">{row.name}</span>
                    <span style={{ color: stage === 3 ? '#4ADE80' : '#8d9bba' }}>
                      {stage === 3 ? `${row.pct.toFixed(1)}%` : 'PENDING'}
                    </span>
                  </div>
                  <div className="h-2 bg-[#070b14] border border-[#1f2a42]">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: stage === 3 ? `${row.pct}%` : `${Math.min(100, (stage + 1) * 24)}%`,
                        backgroundColor: stage === 3 ? '#4ADE80' : '#2DD4BF',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </CrtShell>
  );
}

// ============================================================================
// 5. PEERSPACE ACADEMIC COLLABORATION (Student / Instructor / Admin Tabs)
// ============================================================================

type PeerRole = 'Student' | 'Instructor' | 'Admin';

interface RoleSnapshot {
  readonly badge: string;
  readonly accent: string;
  readonly kpis: readonly { label: string; base: number; unit: string }[];
  readonly bars: readonly { label: string; pct: number }[];
  readonly feed: readonly string[];
}

const ROLE_DATA: Readonly<Record<PeerRole, RoleSnapshot>> = {
  Student: {
    badge: 'STUDENT WORKSPACE',
    accent: '#70B5FF',
    kpis: [
      { label: 'ACTIVE ROOMS', base: 14, unit: '' },
      { label: 'NOTES SHARED', base: 38, unit: '' },
      { label: 'STUDY STREAK', base: 12, unit: 'd' },
    ],
    bars: [
      { label: 'CMPN301 OS Lab Prep', pct: 86 },
      { label: 'VLSI Floorplan Notes', pct: 74 },
      { label: 'Peer Q&A Replies', pct: 92 },
    ],
    feed: [
      'Uploaded Lab 04 NRU Paging cheatsheet (18 upvotes)',
      'Joined study room: Computer Architecture Midterm',
    ],
  },
  Instructor: {
    badge: 'INSTRUCTOR PORTAL',
    accent: '#4ADE80',
    kpis: [
      { label: 'ONLINE COHORT', base: 126, unit: '' },
      { label: 'AVG ENGAGEMENT', base: 89, unit: '%' },
      { label: 'OPEN THREADS', base: 9, unit: '' },
    ],
    bars: [
      { label: 'Weekly Assignment Turn-in', pct: 94 },
      { label: 'Lecture Resource Views', pct: 88 },
      { label: 'TA Response SLA (<2h)', pct: 96 },
    ],
    feed: [
      'Pinned Project Spec v2.1 to Systems Engineering feed',
      'Endorsed 4 student answers in Verilog Testbench thread',
    ],
  },
  Admin: {
    badge: 'ADMIN OPS CONSOLE',
    accent: '#F6C453',
    kpis: [
      { label: 'ACTIVE USERS', base: 642, unit: '' },
      { label: 'API P95 LATENCY', base: 34, unit: 'ms' },
      { label: 'UPTIME SLA', base: 99, unit: '.9%' },
    ],
    bars: [
      { label: 'REST /api/courses Throughput', pct: 82 },
      { label: 'RBAC Guard Pass Rate', pct: 100 },
      { label: 'Storage Quota Utilization', pct: 47 },
    ],
    feed: [
      'Role permissions audited across 18 active course tenants',
      'Zero 5xx errors in last 24h Node.js REST telemetry window',
    ],
  },
};

function PeerSpaceWidget() {
  const [role, setRole] = useState<PeerRole>('Student');
  const [pulse, setPulse] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPulse((p) => (p + 1) % 6);
    }, 1400);
    return () => window.clearInterval(id);
  }, []);

  const snap = ROLE_DATA[role];

  return (
    <CrtShell
      title="PEERSPACE ROLE TELEMETRY BOARD"
      subtitle="SWITCH RBAC VIEWS // LIVE ACADEMIC ENGAGEMENT METRICS"
      accent={snap.accent}
      statusText={`LIVE SYNC +${pulse}`}
    >
      <div className="space-y-3">
        {/* Role Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {(['Student', 'Instructor', 'Admin'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                setRole(tab);
              }}
              className={`min-h-[44px] min-w-[44px] px-3 font-pixel text-[8px] ${
                role === tab ? 'pixel-btn-active' : 'pixel-btn'
              }`}
            >
              {tab.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Live KPI Strip */}
        <div className="grid grid-cols-3 gap-2 font-mono">
          {snap.kpis.map((kpi, idx) => {
            const delta = idx === 0 ? (pulse % 3) : idx === 1 ? (pulse % 2) : 0;
            return (
              <div
                key={kpi.label}
                className="bg-[#0b101d] border border-[#23304d] p-2.5"
              >
                <div className="text-[9px] text-[#8d9bba] truncate">
                  {kpi.label}
                </div>
                <div
                  className="mt-1 text-sm sm:text-base font-bold"
                  style={{ color: snap.accent }}
                >
                  {kpi.base + delta}
                  {kpi.unit}
                </div>
              </div>
            );
          })}
        </div>

        {/* Engagement Bars + Live Feed */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-[11px]">
          <div className="bg-[#0b101d] border border-[#23304d] p-2.5 space-y-2">
            <div className="font-pixel text-[8px]" style={{ color: snap.accent }}>
              {snap.badge}
            </div>
            {snap.bars.map((bar) => (
              <div key={bar.label} className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#dce4f5] truncate">{bar.label}</span>
                  <span className="text-[#9aa6c1] shrink-0">{bar.pct}%</span>
                </div>
                <div className="h-2 bg-[#070b14] border border-[#1f2a42]">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${bar.pct}%`,
                      backgroundColor: snap.accent,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#0b101d] border border-[#23304d] p-2.5 space-y-2">
            <div className="font-pixel text-[8px] text-[#9aa6c1]">
              LIVE WORKSPACE STREAM
            </div>
            <ul className="space-y-1.5 text-[10px] text-[#cbd5e8]">
              {snap.feed.map((item) => (
                <li
                  key={item}
                  className="pl-2 border-l-2 leading-snug"
                  style={{ borderColor: snap.accent }}
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </CrtShell>
  );
}

// ============================================================================
// 6. INTERACTIVE 3D NILE PORTFOLIO (60 FPS Zero-GC Telemetry + Felucca Slider)
// ============================================================================

function Nile3DWidget() {
  const [heading, setHeading] = useState(38);
  const [frameHistory, setFrameHistory] = useState<number[]>(() =>
    Array.from({ length: 24 }, () => 16.5)
  );
  const [fps, setFps] = useState(60.0);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    let sampleAccum = 0;

    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      sampleAccum += dt;
      if (sampleAccum >= 180) {
        sampleAccum = 0;
        const clampedMs = Math.max(15.6, Math.min(17.2, dt || 16.6));
        setFps(Math.min(60, Math.round((1000 / clampedMs) * 10) / 10));
        setFrameHistory((prev) => [...prev.slice(1), clampedMs]);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const rad = (heading * Math.PI) / 180;
  const vx = useMemo(() => Math.sin(rad).toFixed(2), [rad]);
  const vz = useMemo(() => (-Math.cos(rad)).toFixed(2), [rad]);
  const cardinal =
    heading < 45 || heading >= 315
      ? 'N'
      : heading < 135
        ? 'E'
        : heading < 225
          ? 'S'
          : 'W';

  return (
    <CrtShell
      title="NILE R3F ZERO-GC TELEMETRY + FELUCCA HELM"
      subtitle="PRE-ALLOCATED SCRATCH VEC3 // TRANSIENT ZUSTAND POSE LOOP"
      accent="#FBBF24"
      statusText={`${fps.toFixed(1)} FPS | 0 B/f GC`}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-3 items-center">
          {/* Interactive Felucca Compass Viewport */}
          <div className="bg-[#07101f] border-2 border-[#243658] p-2 flex flex-col items-center">
            <svg
              viewBox="0 0 140 120"
              className="w-full max-w-[175px] h-[118px]"
              role="img"
              aria-label={`Felucca heading ${heading} degrees`}
            >
              {/* Nile water bands */}
              <rect x="0" y="0" width="140" height="120" fill="#09172b" />
              <line x1="12" y1="26" x2="48" y2="26" stroke="#183861" strokeWidth="2" />
              <line x1="88" y1="92" x2="128" y2="92" stroke="#183861" strokeWidth="2" />
              <line x1="18" y1="82" x2="52" y2="82" stroke="#143054" strokeWidth="2" />
              {/* Compass ring */}
              <circle
                cx="70"
                cy="60"
                r="44"
                fill="none"
                stroke="#29466e"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <text x="70" y="13" textAnchor="middle" fill="#FBBF24" fontSize="9" fontFamily="monospace">
                N
              </text>
              <text x="122" y="63" textAnchor="middle" fill="#7a93ba" fontSize="9" fontFamily="monospace">
                E
              </text>
              <text x="70" y="114" textAnchor="middle" fill="#7a93ba" fontSize="9" fontFamily="monospace">
                S
              </text>
              <text x="18" y="63" textAnchor="middle" fill="#7a93ba" fontSize="9" fontFamily="monospace">
                W
              </text>

              {/* Rotated Felucca Hull + Lateen Sail */}
              <g transform={`translate(70 60) rotate(${heading})`}>
                <polygon
                  points="0,-30 9,-8 7,24 0,30 -7,24 -9,-8"
                  fill="#92400e"
                  stroke="#FBBF24"
                  strokeWidth="1.5"
                />
                <polygon
                  points="0,-24 18,10 0,6"
                  fill="#fff8e7"
                  stroke="#FBBF24"
                  strokeWidth="1"
                />
                <circle cx="0" cy="-2" r="2.2" fill="#FBBF24" />
              </g>
            </svg>
            <div className="font-mono text-[10px] text-[#FBBF24]">
              HDG {String(heading).padStart(3, '0')} DEG ({cardinal})
            </div>
          </div>

          {/* Right Telemetry + Heading Control */}
          <div className="space-y-2.5 font-mono text-[11px]">
            <div className="grid grid-cols-3 gap-1.5">
              <div className="bg-[#0b101d] border border-[#23304d] p-2">
                <div className="text-[9px] text-[#8d9bba]">FPS</div>
                <div className="text-sm font-bold text-[#4ADE80]">
                  {fps.toFixed(1)}
                </div>
              </div>
              <div className="bg-[#0b101d] border border-[#23304d] p-2">
                <div className="text-[9px] text-[#8d9bba]">GC ALLOC</div>
                <div className="text-sm font-bold text-[#FBBF24]">0 B/f</div>
              </div>
              <div className="bg-[#0b101d] border border-[#23304d] p-2">
                <div className="text-[9px] text-[#8d9bba]">VEC3 POOL</div>
                <div className="text-sm font-bold text-[#5CC8FF]">STATIC</div>
              </div>
            </div>

            {/* Frame Budget Sparkline */}
            <div className="bg-[#0b101d] border border-[#23304d] p-2 space-y-1">
              <div className="flex justify-between text-[9px] text-[#8d9bba]">
                <span>FRAME TIME (16.6ms BUDGET)</span>
                <span className="text-[#cbd5e8]">
                  VEC[{vx}, {vz}]
                </span>
              </div>
              <div className="h-9 flex items-end gap-0.5">
                {frameHistory.map((ms, idx) => {
                  const pct = Math.max(25, Math.min(100, (ms / 22) * 100));
                  return (
                    <span
                      key={idx}
                      className="flex-1 bg-[#4ADE80]"
                      style={{ height: `${pct}%`, opacity: 0.55 + (idx / 48) }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Felucca Heading Slider */}
            <div className="bg-[#0b101d] border border-[#23304d] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <label htmlFor="felucca-heading-slider" className="text-[#FBBF24] font-pixel text-[8px]">
                  FELUCCA HEADING
                </label>
                <span className="text-[#fff8e7]">{heading} DEG</span>
              </div>
              <input
                id="felucca-heading-slider"
                type="range"
                min={0}
                max={359}
                value={heading}
                onChange={(e) => setHeading(Number(e.target.value))}
                className="w-full min-h-[44px] accent-[#FBBF24] cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </CrtShell>
  );
}

// ============================================================================
// Public Dispatcher
// ============================================================================

export function ProjectWidget({ widgetType }: ProjectWidgetProps) {
  switch (widgetType) {
    case 'systolic-array':
    case 'systolic':
      return <SystolicWidget />;
    case 'tritrack-vision':
    case 'tritrack':
      return <TriTrackWidget />;
    case 'os-scheduler':
    case 'scheduler':
      return <SchedulerWidget />;
    case 'cv-sign-pipeline':
    case 'cv-signs':
      return <CvSignsWidget />;
    case 'peerspace-board':
    case 'peerspace':
      return <PeerSpaceWidget />;
    case 'nile-scene':
    case 'nile-3d':
      return <Nile3DWidget />;
    default:
      return null;
  }
}
