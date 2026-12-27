import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { audioEngine } from '../../engine/audioEngine';

type GameId =
  | 'dino'
  | 'pong'
  | 'snake'
  | 'maze'
  | 'aim'
  | 'xo'
  | 'snake-ladder'
  | 'memory';

type HandheldInput = 'up' | 'down' | 'left' | 'right' | 'a' | 'b';

interface GameMeta {
  readonly id: GameId;
  readonly code: string;
  readonly title: string;
  readonly romFile: string;
  readonly accent: string;
  readonly hint: string;
}

const BITBOY_ROMS: readonly GameMeta[] = [
  {
    id: 'dino',
    code: '01',
    title: 'DINO',
    romFile: 'dino.s',
    accent: '#4ADE80',
    hint: 'UP / A / SPACE: JUMP | DN: FAST-FALL',
  },
  {
    id: 'pong',
    code: '02',
    title: 'PONG',
    romFile: 'PONG.s',
    accent: '#5CC8FF',
    hint: 'UP / DN: PADDLE | A: SERVE / RESET',
  },
  {
    id: 'snake',
    code: '03',
    title: 'SNAKE',
    romFile: 'SNAKE.s',
    accent: '#38D399',
    hint: 'D-PAD / ARROWS: STEER | A: RESTART',
  },
  {
    id: 'maze',
    code: '04',
    title: 'MAZE',
    romFile: 'MAZE.s',
    accent: '#C084FC',
    hint: 'D-PAD / ARROWS: MOVE | A: NEW MAZE',
  },
  {
    id: 'aim',
    code: '05',
    title: 'AIM TRAINER',
    romFile: 'AIM.s',
    accent: '#F87171',
    hint: 'TAP TARGET OR D-PAD + A: SHOOT',
  },
  {
    id: 'xo',
    code: '06',
    title: 'TIC TAC TOE',
    romFile: 'XO.s',
    accent: '#70B5FF',
    hint: 'TAP CELL OR D-PAD + A: PLACE X',
  },
  {
    id: 'snake-ladder',
    code: '07',
    title: 'SNAKE & LADDER',
    romFile: 'SnakeLadder.s',
    accent: '#F6C453',
    hint: 'A / SPACE / ROLL: TOSS DIE VS CPU',
  },
  {
    id: 'memory',
    code: '08',
    title: 'MEMORY',
    romFile: 'WorkingMEMORYGAME.s',
    accent: '#FB923C',
    hint: 'TAP PADS OR D-PAD (UP/RT/DN/LT)',
  },
] as const;

interface GameRuntimeProps {
  pressedRef: React.MutableRefObject<Record<HandheldInput, boolean>>;
  registerInput: (handler: ((input: HandheldInput) => void) | null) => void;
  resetSignal: number;
}

// ============================================================================
// Pixel SVG Cartridge Icons (Pure ASCII, Zero Emojis)
// ============================================================================

function CartridgeIcon({ id, color }: { id: GameId; color: string }) {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 16 16"
      fill={color}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0 pixelated"
    >
      {id === 'dino' && (
        <>
          <rect x="8" y="2" width="5" height="4" />
          <rect x="11" y="3" width="1" height="1" fill="#090d16" />
          <rect x="6" y="6" width="5" height="4" />
          <rect x="4" y="7" width="2" height="3" />
          <rect x="2" y="8" width="2" height="2" />
          <rect x="11" y="7" width="2" height="1" />
          <rect x="6" y="10" width="2" height="4" />
          <rect x="9" y="10" width="2" height="3" />
          <rect x="2" y="14" width="12" height="1" opacity="0.5" />
        </>
      )}
      {id === 'pong' && (
        <>
          <rect x="2" y="3" width="2" height="7" />
          <rect x="12" y="6" width="2" height="7" />
          <rect x="7" y="2" width="1" height="2" opacity="0.45" />
          <rect x="7" y="6" width="1" height="2" opacity="0.45" />
          <rect x="7" y="10" width="1" height="2" opacity="0.45" />
          <rect x="8" y="7" width="2" height="2" fill="#fff8e7" />
        </>
      )}
      {id === 'snake' && (
        <>
          <rect x="2" y="10" width="6" height="2" />
          <rect x="6" y="5" width="2" height="6" />
          <rect x="6" y="5" width="5" height="2" />
          <rect x="10" y="5" width="1" height="1" fill="#090d16" />
          <rect x="12" y="10" width="2" height="2" fill="#F87171" />
        </>
      )}
      {id === 'maze' && (
        <>
          <rect x="1" y="1" width="14" height="2" />
          <rect x="1" y="13" width="14" height="2" />
          <rect x="1" y="3" width="2" height="10" />
          <rect x="13" y="3" width="2" height="8" />
          <rect x="5" y="3" width="2" height="6" />
          <rect x="9" y="6" width="2" height="7" />
          <rect x="7" y="5" width="4" height="2" />
          <rect x="3" y="4" width="2" height="2" fill="#4ADE80" />
          <rect x="11" y="11" width="2" height="2" fill="#F6C453" />
        </>
      )}
      {id === 'aim' && (
        <>
          <rect x="5" y="2" width="6" height="2" />
          <rect x="5" y="12" width="6" height="2" />
          <rect x="2" y="5" width="2" height="6" />
          <rect x="12" y="5" width="2" height="6" />
          <rect x="7" y="1" width="2" height="4" />
          <rect x="7" y="11" width="2" height="4" />
          <rect x="1" y="7" width="4" height="2" />
          <rect x="11" y="7" width="4" height="2" />
          <rect x="7" y="7" width="2" height="2" fill="#fff8e7" />
        </>
      )}
      {id === 'xo' && (
        <>
          <rect x="5" y="2" width="1" height="12" opacity="0.55" />
          <rect x="10" y="2" width="1" height="12" opacity="0.55" />
          <rect x="2" y="5" width="12" height="1" opacity="0.55" />
          <rect x="2" y="10" width="12" height="1" opacity="0.55" />
          <rect x="2" y="2" width="1" height="1" />
          <rect x="4" y="2" width="1" height="1" />
          <rect x="3" y="3" width="1" height="1" />
          <rect x="2" y="4" width="1" height="1" />
          <rect x="4" y="4" width="1" height="1" />
          <rect x="11" y="11" width="3" height="1" fill="#F6C453" />
          <rect x="11" y="13" width="3" height="1" fill="#F6C453" />
          <rect x="11" y="12" width="1" height="1" fill="#F6C453" />
          <rect x="13" y="12" width="1" height="1" fill="#F6C453" />
        </>
      )}
      {id === 'snake-ladder' && (
        <>
          <rect x="3" y="2" width="2" height="12" />
          <rect x="7" y="2" width="2" height="12" />
          <rect x="5" y="4" width="2" height="1" />
          <rect x="5" y="7" width="2" height="1" />
          <rect x="5" y="10" width="2" height="1" />
          <rect x="11" y="3" width="3" height="2" fill="#F87171" />
          <rect x="10" y="5" width="2" height="3" fill="#F87171" />
          <rect x="12" y="8" width="2" height="3" fill="#F87171" />
          <rect x="10" y="11" width="3" height="2" fill="#F87171" />
        </>
      )}
      {id === 'memory' && (
        <>
          <rect x="2" y="2" width="5" height="5" fill="#22C55E" />
          <rect x="9" y="2" width="5" height="5" fill="#EF4444" />
          <rect x="2" y="9" width="5" height="5" fill="#38BDF8" />
          <rect x="9" y="9" width="5" height="5" fill="#F6C453" />
        </>
      )}
    </svg>
  );
}

function DpadArrow({ dir }: { dir: 'up' | 'down' | 'left' | 'right' }) {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 12 12"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="pixelated"
    >
      {dir === 'up' && (
        <>
          <rect x="5" y="2" width="2" height="2" />
          <rect x="3" y="4" width="6" height="2" />
          <rect x="1" y="6" width="10" height="2" />
        </>
      )}
      {dir === 'down' && (
        <>
          <rect x="1" y="4" width="10" height="2" />
          <rect x="3" y="6" width="6" height="2" />
          <rect x="5" y="8" width="2" height="2" />
        </>
      )}
      {dir === 'left' && (
        <>
          <rect x="2" y="5" width="2" height="2" />
          <rect x="4" y="3" width="2" height="6" />
          <rect x="6" y="1" width="2" height="10" />
        </>
      )}
      {dir === 'right' && (
        <>
          <rect x="4" y="1" width="2" height="10" />
          <rect x="6" y="3" width="2" height="6" />
          <rect x="8" y="5" width="2" height="2" />
        </>
      )}
    </svg>
  );
}

// ============================================================================
// 1. DINO (dino.s) -- Endless Runner with Gravity Physics
// ============================================================================

const DINO_W = 360;
const DINO_H = 210;
const DINO_GROUND_Y = 172;

interface Cactus {
  x: number;
  w: number;
  h: number;
  kind: 0 | 1 | 2;
}

const DinoGame: React.FC<GameRuntimeProps> = ({
  pressedRef,
  registerInput,
  resetSignal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({ score: 0, best: 0, over: false });

  const stateRef = useRef({
    dinoY: DINO_GROUND_Y - 26,
    vy: 0,
    onGround: true,
    speed: 175,
    score: 0,
    best: 0,
    lastMilestone: 0,
    over: false,
    runTimer: 0,
    spawnCooldown: 1.05,
    cacti: [] as Cactus[],
    groundOffset: 0,
    clouds: [
      { x: 70, y: 42 },
      { x: 210, y: 28 },
      { x: 320, y: 52 },
    ],
  });

  const resetGame = useCallback(() => {
    const s = stateRef.current;
    s.dinoY = DINO_GROUND_Y - 26;
    s.vy = 0;
    s.onGround = true;
    s.speed = 175;
    s.score = 0;
    s.lastMilestone = 0;
    s.over = false;
    s.runTimer = 0;
    s.spawnCooldown = 0.95;
    s.cacti = [];
    setHud({ score: 0, best: s.best, over: false });
  }, []);

  const triggerJump = useCallback(() => {
    const s = stateRef.current;
    if (s.over) {
      audioEngine.playSelect();
      resetGame();
      return;
    }
    if (s.onGround) {
      s.vy = -490;
      s.onGround = false;
      audioEngine.playSelect();
    }
  }, [resetGame]);

  useEffect(() => {
    resetGame();
  }, [resetSignal, resetGame]);

  useEffect(() => {
    registerInput((input) => {
      if (input === 'up' || input === 'a') {
        triggerJump();
      } else if (input === 'b' && stateRef.current.over) {
        audioEngine.playSelect();
        resetGame();
      }
    });
    return () => registerInput(null);
  }, [registerInput, triggerJump, resetGame]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;

    const drawDino = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      legFrame: number,
      dead: boolean
    ) => {
      ctx.fillStyle = dead ? '#F87171' : '#4ADE80';
      // Head
      ctx.fillRect(x + 9, y, 13, 9);
      ctx.fillRect(x + 19, y + 6, 4, 2);
      // Eye
      ctx.fillStyle = '#070b14';
      ctx.fillRect(x + 13, y + 2, 2, 2);
      // Body & tail
      ctx.fillStyle = dead ? '#F87171' : '#4ADE80';
      ctx.fillRect(x + 4, y + 9, 13, 10);
      ctx.fillRect(x, y + 11, 4, 6);
      ctx.fillRect(x - 2, y + 10, 2, 4);
      // Arm
      ctx.fillRect(x + 17, y + 11, 3, 2);
      // Legs
      if (dead || !stateRef.current.onGround) {
        ctx.fillRect(x + 6, y + 19, 3, 7);
        ctx.fillRect(x + 12, y + 19, 3, 7);
      } else if (legFrame === 0) {
        ctx.fillRect(x + 6, y + 19, 3, 7);
        ctx.fillRect(x + 12, y + 19, 3, 4);
      } else {
        ctx.fillRect(x + 6, y + 19, 3, 4);
        ctx.fillRect(x + 12, y + 19, 3, 7);
      }
    };

    const drawCactus = (ctx: CanvasRenderingContext2D, c: Cactus) => {
      const top = DINO_GROUND_Y - c.h;
      ctx.fillStyle = '#22C55E';
      if (c.kind === 0) {
        ctx.fillRect(c.x + 4, top, 6, c.h);
        ctx.fillRect(c.x, top + 6, 4, 4);
        ctx.fillRect(c.x, top + 4, 2, 4);
        ctx.fillRect(c.x + 10, top + 9, 4, 4);
        ctx.fillRect(c.x + 12, top + 6, 2, 5);
      } else if (c.kind === 1) {
        ctx.fillRect(c.x + 5, top, 7, c.h);
        ctx.fillRect(c.x, top + 8, 5, 4);
        ctx.fillRect(c.x, top + 4, 3, 6);
        ctx.fillRect(c.x + 12, top + 11, 5, 4);
        ctx.fillRect(c.x + 14, top + 6, 3, 7);
      } else {
        ctx.fillRect(c.x + 3, top + 4, 6, c.h - 4);
        ctx.fillRect(c.x, top + 9, 3, 3);
        ctx.fillRect(c.x + 13, top, 6, c.h);
        ctx.fillRect(c.x + 19, top + 7, 4, 3);
        ctx.fillRect(c.x + 21, top + 4, 2, 4);
      }
      ctx.fillStyle = '#86EFAC';
      ctx.fillRect(c.x + 5, top + 2, 1, Math.max(4, c.h - 6));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (!s.over) {
        if ((pressedRef.current.up || pressedRef.current.a) && s.onGround) {
          s.vy = -490;
          s.onGround = false;
          audioEngine.playSelect();
        }
        const gravity = pressedRef.current.down ? 2550 : 1480;
        s.vy += gravity * dt;
        s.dinoY += s.vy * dt;
        if (s.dinoY >= DINO_GROUND_Y - 26) {
          s.dinoY = DINO_GROUND_Y - 26;
          s.vy = 0;
          s.onGround = true;
        }

        s.speed = Math.min(345, 175 + s.score * 0.16);
        s.groundOffset = (s.groundOffset + s.speed * dt) % 24;
        s.runTimer += dt * (s.speed / 18);
        s.score += dt * 16;

        const intScore = Math.floor(s.score);
        if (intScore >= s.lastMilestone + 100) {
          s.lastMilestone = Math.floor(intScore / 100) * 100;
          audioEngine.playCoin();
        }
        if (intScore > s.best) {
          s.best = intScore;
        }

        for (const cloud of s.clouds) {
          cloud.x -= s.speed * 0.18 * dt;
          if (cloud.x < -36) {
            cloud.x = DINO_W + 20;
            cloud.y = 22 + Math.floor(Math.random() * 44);
          }
        }

        s.spawnCooldown -= dt;
        if (s.spawnCooldown <= 0) {
          const kind = Math.floor(Math.random() * 3) as 0 | 1 | 2;
          const dims =
            kind === 0
              ? { w: 14, h: 22 }
              : kind === 1
                ? { w: 17, h: 30 }
                : { w: 24, h: 26 };
          s.cacti.push({ x: DINO_W + 12, w: dims.w, h: dims.h, kind });
          const minGap = Math.max(0.68, 1.32 - (s.speed - 175) / 360);
          s.spawnCooldown = minGap + Math.random() * 0.58;
        }

        for (const c of s.cacti) {
          c.x -= s.speed * dt;
        }
        s.cacti = s.cacti.filter((c) => c.x + c.w > -10);

        // Forgiving pixel AABB collision check
        const dx1 = 44 + 4;
        const dy1 = s.dinoY + 3;
        const dx2 = 44 + 19;
        const dy2 = s.dinoY + 24;
        for (const c of s.cacti) {
          const cx1 = c.x + 2;
          const cy1 = DINO_GROUND_Y - c.h + 2;
          const cx2 = c.x + c.w - 2;
          const cy2 = DINO_GROUND_Y;
          if (dx1 < cx2 && dx2 > cx1 && dy1 < cy2 && dy2 > cy1) {
            s.over = true;
            audioEngine.playWarp();
            setHud({ score: Math.floor(s.score), best: s.best, over: true });
            break;
          }
        }

        hudAccum += dt;
        if (hudAccum >= 0.08 && !s.over) {
          hudAccum = 0;
          setHud({ score: Math.floor(s.score), best: s.best, over: false });
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, DINO_W, DINO_H);

        // Distant stars / clouds
        ctx.fillStyle = '#1e2942';
        for (const cloud of s.clouds) {
          const cx = Math.floor(cloud.x);
          const cy = Math.floor(cloud.y);
          ctx.fillRect(cx + 4, cy, 18, 4);
          ctx.fillRect(cx, cy + 4, 26, 4);
        }

        // Ground horizon
        ctx.fillStyle = '#33415c';
        ctx.fillRect(0, DINO_GROUND_Y, DINO_W, 2);
        ctx.fillStyle = '#1e2942';
        for (let gx = -Math.floor(s.groundOffset); gx < DINO_W; gx += 24) {
          ctx.fillRect(gx, DINO_GROUND_Y + 6, 8, 2);
          ctx.fillRect(gx + 13, DINO_GROUND_Y + 12, 4, 2);
        }

        // Cacti
        for (const c of s.cacti) {
          drawCactus(ctx, c);
        }

        // Dino
        drawDino(
          ctx,
          44,
          Math.floor(s.dinoY),
          Math.floor(s.runTimer) % 2,
          s.over
        );

        // Game Over banner
        if (s.over) {
          ctx.fillStyle = 'rgba(7, 11, 20, 0.82)';
          ctx.fillRect(72, 62, 216, 68);
          ctx.strokeStyle = '#F87171';
          ctx.lineWidth = 2;
          ctx.strokeRect(73, 63, 214, 66);
          ctx.fillStyle = '#F87171';
          ctx.font = 'bold 14px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('CRASH! GAME OVER', DINO_W / 2, 90);
          ctx.fillStyle = '#F6C453';
          ctx.font = '11px monospace';
          ctx.fillText('PRESS A / SPACE / TAP TO RETRY', DINO_W / 2, 114);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [pressedRef]);

  return (
    <div className="relative w-full h-full flex flex-col">
      <div className="flex items-center justify-between px-2.5 py-1 bg-[#0b101d] border-b border-[#1d2740] font-mono text-[11px]">
        <span className="text-[#4ADE80]">
          SCORE: {String(hud.score).padStart(5, '0')}
        </span>
        <span className="text-[#F6C453]">
          HI: {String(hud.best).padStart(5, '0')}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={DINO_W}
        height={DINO_H}
        onPointerDown={(e) => {
          e.preventDefault();
          triggerJump();
        }}
        className="w-full flex-1 min-h-0 object-contain bg-[#070b14] cursor-pointer pixelated touch-none"
      />
    </div>
  );
};

// ============================================================================
// 2. PONG (PONG.s) -- Player Paddle vs CPU Paddle
// ============================================================================

const PONG_W = 360;
const PONG_H = 210;
const PADDLE_H = 44;
const PADDLE_W = 8;
const WIN_SCORE = 7;

const PongGame: React.FC<GameRuntimeProps> = ({
  pressedRef,
  registerInput,
  resetSignal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scores, setScores] = useState({ p1: 0, cpu: 0, winner: '' });

  const stateRef = useRef({
    p1Y: PONG_H / 2 - PADDLE_H / 2,
    cpuY: PONG_H / 2 - PADDLE_H / 2,
    ballX: PONG_W / 2,
    ballY: PONG_H / 2,
    vx: 165,
    vy: 78,
    p1Score: 0,
    cpuScore: 0,
    servePause: 0.45,
    winner: '',
    pointerY: null as number | null,
  });

  const serveBall = useCallback((dir: 1 | -1) => {
    const s = stateRef.current;
    s.ballX = PONG_W / 2;
    s.ballY = PONG_H / 2;
    const angle = (Math.random() * 0.7 - 0.35);
    const speed = 178;
    s.vx = Math.cos(angle) * speed * dir;
    s.vy = Math.sin(angle) * speed;
    s.servePause = 0.55;
  }, []);

  const resetMatch = useCallback(() => {
    const s = stateRef.current;
    s.p1Y = PONG_H / 2 - PADDLE_H / 2;
    s.cpuY = PONG_H / 2 - PADDLE_H / 2;
    s.p1Score = 0;
    s.cpuScore = 0;
    s.winner = '';
    serveBall(Math.random() > 0.5 ? 1 : -1);
    setScores({ p1: 0, cpu: 0, winner: '' });
  }, [serveBall]);

  useEffect(() => {
    resetMatch();
  }, [resetSignal, resetMatch]);

  useEffect(() => {
    registerInput((input) => {
      if (input === 'a' || input === 'b') {
        if (stateRef.current.winner || input === 'b') {
          audioEngine.playSelect();
          resetMatch();
        }
      }
    });
    return () => registerInput(null);
  }, [registerInput, resetMatch]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (!s.winner) {
        const playerSpeed = 235;
        if (pressedRef.current.up || pressedRef.current.left) {
          s.p1Y -= playerSpeed * dt;
          s.pointerY = null;
        }
        if (pressedRef.current.down || pressedRef.current.right) {
          s.p1Y += playerSpeed * dt;
          s.pointerY = null;
        }
        if (s.pointerY !== null) {
          const target = s.pointerY - PADDLE_H / 2;
          const diff = target - s.p1Y;
          s.p1Y += Math.sign(diff) * Math.min(Math.abs(diff), 360 * dt);
        }
        s.p1Y = Math.max(6, Math.min(PONG_H - PADDLE_H - 6, s.p1Y));

        // CPU paddle tracks ball with fair speed cap
        const cpuCenter = s.cpuY + PADDLE_H / 2;
        const cpuTarget = s.vx > 0 ? s.ballY : PONG_H / 2;
        const cpuDiff = cpuTarget - cpuCenter;
        if (Math.abs(cpuDiff) > 5) {
          s.cpuY += Math.sign(cpuDiff) * Math.min(Math.abs(cpuDiff), 162 * dt);
        }
        s.cpuY = Math.max(6, Math.min(PONG_H - PADDLE_H - 6, s.cpuY));

        if (s.servePause > 0) {
          s.servePause -= dt;
        } else {
          s.ballX += s.vx * dt;
          s.ballY += s.vy * dt;

          // Top / bottom walls
          if (s.ballY <= 4) {
            s.ballY = 4;
            s.vy = Math.abs(s.vy);
            audioEngine.playSelect();
          } else if (s.ballY >= PONG_H - 4) {
            s.ballY = PONG_H - 4;
            s.vy = -Math.abs(s.vy);
            audioEngine.playSelect();
          }

          // Player paddle (left x = 18..26)
          if (
            s.vx < 0 &&
            s.ballX - 4 <= 26 &&
            s.ballX + 4 >= 18 &&
            s.ballY + 4 >= s.p1Y &&
            s.ballY - 4 <= s.p1Y + PADDLE_H
          ) {
            const rel = (s.ballY - (s.p1Y + PADDLE_H / 2)) / (PADDLE_H / 2);
            const speed = Math.min(315, Math.hypot(s.vx, s.vy) * 1.06);
            const angle = rel * 0.92;
            s.vx = Math.abs(Math.cos(angle) * speed);
            s.vy = Math.sin(angle) * speed;
            s.ballX = 30;
            audioEngine.playSelect();
          }

          // CPU paddle (right x = PONG_W - 26..PONG_W - 18)
          if (
            s.vx > 0 &&
            s.ballX + 4 >= PONG_W - 26 &&
            s.ballX - 4 <= PONG_W - 18 &&
            s.ballY + 4 >= s.cpuY &&
            s.ballY - 4 <= s.cpuY + PADDLE_H
          ) {
            const rel = (s.ballY - (s.cpuY + PADDLE_H / 2)) / (PADDLE_H / 2);
            const speed = Math.min(315, Math.hypot(s.vx, s.vy) * 1.05);
            const angle = rel * 0.88;
            s.vx = -Math.abs(Math.cos(angle) * speed);
            s.vy = Math.sin(angle) * speed;
            s.ballX = PONG_W - 30;
            audioEngine.playSelect();
          }

          // Scoring
          if (s.ballX < -8) {
            s.cpuScore += 1;
            audioEngine.playWarp();
            if (s.cpuScore >= WIN_SCORE) {
              s.winner = 'CPU WINS';
            } else {
              serveBall(-1);
            }
            setScores({ p1: s.p1Score, cpu: s.cpuScore, winner: s.winner });
          } else if (s.ballX > PONG_W + 8) {
            s.p1Score += 1;
            audioEngine.playCoin();
            if (s.p1Score >= WIN_SCORE) {
              s.winner = 'PLAYER WINS';
            } else {
              serveBall(1);
            }
            setScores({ p1: s.p1Score, cpu: s.cpuScore, winner: s.winner });
          }
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, PONG_W, PONG_H);

        // Dashed net
        ctx.fillStyle = '#24304a';
        for (let y = 6; y < PONG_H - 6; y += 14) {
          ctx.fillRect(PONG_W / 2 - 1, y, 2, 8);
        }

        // Paddles
        ctx.fillStyle = '#4ADE80';
        ctx.fillRect(18, Math.floor(s.p1Y), PADDLE_W, PADDLE_H);
        ctx.fillStyle = '#F6C453';
        ctx.fillRect(PONG_W - 26, Math.floor(s.cpuY), PADDLE_W, PADDLE_H);

        // Ball
        ctx.fillStyle = '#fff8e7';
        ctx.fillRect(Math.floor(s.ballX - 4), Math.floor(s.ballY - 4), 8, 8);

        if (s.winner) {
          ctx.fillStyle = 'rgba(7, 11, 20, 0.84)';
          ctx.fillRect(78, 66, 204, 68);
          ctx.strokeStyle = s.winner === 'PLAYER WINS' ? '#4ADE80' : '#F6C453';
          ctx.lineWidth = 2;
          ctx.strokeRect(79, 67, 202, 66);
          ctx.fillStyle = s.winner === 'PLAYER WINS' ? '#4ADE80' : '#F6C453';
          ctx.font = 'bold 14px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(s.winner, PONG_W / 2, 94);
          ctx.fillStyle = '#cbd5e8';
          ctx.font = '11px monospace';
          ctx.fillText('PRESS A / TAP TO REMATCH', PONG_W / 2, 118);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [pressedRef, serveBall]);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.height <= 0) return;
    if (stateRef.current.winner) {
      audioEngine.playSelect();
      resetMatch();
      return;
    }
    stateRef.current.pointerY = ((e.clientY - rect.top) / rect.height) * PONG_H;
  };

  return (
    <div className="relative w-full h-full flex flex-col">
      <div className="flex items-center justify-between px-2.5 py-1 bg-[#0b101d] border-b border-[#1d2740] font-mono text-[11px]">
        <span className="text-[#4ADE80]">P1: {scores.p1}</span>
        <span className="text-[#9aa6c1]">FIRST TO {WIN_SCORE}</span>
        <span className="text-[#F6C453]">CPU: {scores.cpu}</span>
      </div>
      <canvas
        ref={canvasRef}
        width={PONG_W}
        height={PONG_H}
        onPointerDown={handlePointer}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'touch') {
            handlePointer(e);
          }
        }}
        className="w-full flex-1 min-h-0 object-contain bg-[#070b14] cursor-ns-resize pixelated touch-none"
      />
    </div>
  );
};

// ============================================================================
// 3. SNAKE (SNAKE.s) -- Classic Grid Snake
// ============================================================================

const SNAKE_COLS = 24;
const SNAKE_ROWS = 14;
const SNAKE_CELL = 15;

interface GridPoint {
  x: number;
  y: number;
}

const SnakeGame: React.FC<GameRuntimeProps> = ({
  registerInput,
  resetSignal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({ score: 0, best: 0, status: 'PLAY' });

  const stateRef = useRef({
    body: [
      { x: 10, y: 7 },
      { x: 9, y: 7 },
      { x: 8, y: 7 },
    ] as GridPoint[],
    dir: { x: 1, y: 0 },
    queue: [] as GridPoint[],
    apple: { x: 17, y: 7 },
    score: 0,
    best: 0,
    status: 'PLAY' as 'PLAY' | 'CRASH' | 'WIN',
  });

  const spawnApple = (body: GridPoint[]): GridPoint | null => {
    const occupied = new Set(body.map((p) => `${p.x},${p.y}`));
    const free: GridPoint[] = [];
    for (let y = 0; y < SNAKE_ROWS; y += 1) {
      for (let x = 0; x < SNAKE_COLS; x += 1) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (free.length === 0) return null;
    return free[Math.floor(Math.random() * free.length)];
  };

  const resetGame = useCallback(() => {
    const s = stateRef.current;
    s.body = [
      { x: 10, y: 7 },
      { x: 9, y: 7 },
      { x: 8, y: 7 },
    ];
    s.dir = { x: 1, y: 0 };
    s.queue = [];
    s.apple = spawnApple(s.body) ?? { x: 17, y: 7 };
    s.score = 0;
    s.status = 'PLAY';
    setHud({ score: 0, best: s.best, status: 'PLAY' });
  }, []);

  const queueDir = useCallback((nx: number, ny: number) => {
    const s = stateRef.current;
    if (s.status !== 'PLAY') return;
    const last = s.queue.length > 0 ? s.queue[s.queue.length - 1] : s.dir;
    if (last.x + nx === 0 && last.y + ny === 0) return;
    if (last.x === nx && last.y === ny) return;
    if (s.queue.length < 2) {
      s.queue.push({ x: nx, y: ny });
    }
  }, []);

  useEffect(() => {
    resetGame();
  }, [resetSignal, resetGame]);

  useEffect(() => {
    registerInput((input) => {
      if (input === 'up') queueDir(0, -1);
      else if (input === 'down') queueDir(0, 1);
      else if (input === 'left') queueDir(-1, 0);
      else if (input === 'right') queueDir(1, 0);
      else if (input === 'a' || input === 'b') {
        if (stateRef.current.status !== 'PLAY' || input === 'b') {
          audioEngine.playSelect();
          resetGame();
        }
      }
    });
    return () => registerInput(null);
  }, [registerInput, queueDir, resetGame]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let stepAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      const stepMs = Math.max(76, 138 - s.score * 2.5);
      if (s.status === 'PLAY') {
        stepAccum += dt * 1000;
        if (stepAccum >= stepMs) {
          stepAccum %= stepMs;
          if (s.queue.length > 0) {
            const nextDir = s.queue.shift();
            if (nextDir) s.dir = nextDir;
          }
          const head = s.body[0];
          const nextHead = { x: head.x + s.dir.x, y: head.y + s.dir.y };
          const hitWall =
            nextHead.x < 0 ||
            nextHead.x >= SNAKE_COLS ||
            nextHead.y < 0 ||
            nextHead.y >= SNAKE_ROWS;
          const willEat =
            nextHead.x === s.apple.x && nextHead.y === s.apple.y;
          const checkLen = willEat ? s.body.length : s.body.length - 1;
          let hitSelf = false;
          for (let i = 0; i < checkLen; i += 1) {
            if (s.body[i].x === nextHead.x && s.body[i].y === nextHead.y) {
              hitSelf = true;
              break;
            }
          }

          if (hitWall || hitSelf) {
            s.status = 'CRASH';
            audioEngine.playWarp();
            setHud({ score: s.score, best: s.best, status: 'CRASH' });
          } else {
            s.body.unshift(nextHead);
            if (willEat) {
              s.score += 1;
              if (s.score > s.best) s.best = s.score;
              audioEngine.playCoin();
              const nextApple = spawnApple(s.body);
              if (!nextApple) {
                s.status = 'WIN';
                setHud({ score: s.score, best: s.best, status: 'WIN' });
              } else {
                s.apple = nextApple;
                setHud({ score: s.score, best: s.best, status: 'PLAY' });
              }
            } else {
              s.body.pop();
            }
          }
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const w = SNAKE_COLS * SNAKE_CELL;
        const h = SNAKE_ROWS * SNAKE_CELL;
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, w, h);

        // Subtle pixel grid
        ctx.strokeStyle = '#111a2c';
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += SNAKE_CELL) {
          ctx.beginPath();
          ctx.moveTo(x + 0.5, 0);
          ctx.lineTo(x + 0.5, h);
          ctx.stroke();
        }
        for (let y = 0; y <= h; y += SNAKE_CELL) {
          ctx.beginPath();
          ctx.moveTo(0, y + 0.5);
          ctx.lineTo(w, y + 0.5);
          ctx.stroke();
        }

        // Apple
        const ax = s.apple.x * SNAKE_CELL;
        const ay = s.apple.y * SNAKE_CELL;
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(ax + 3, ay + 4, 9, 9);
        ctx.fillStyle = '#FCA5A5';
        ctx.fillRect(ax + 4, ay + 5, 2, 2);
        ctx.fillStyle = '#4ADE80';
        ctx.fillRect(ax + 7, ay + 1, 3, 3);

        // Snake segments
        s.body.forEach((seg, idx) => {
          const sx = seg.x * SNAKE_CELL;
          const sy = seg.y * SNAKE_CELL;
          ctx.fillStyle =
            s.status === 'CRASH'
              ? idx === 0
                ? '#F87171'
                : '#B91C1C'
              : idx === 0
                ? '#86EFAC'
                : idx % 2 === 0
                  ? '#38D399'
                  : '#22C55E';
          ctx.fillRect(sx + 1, sy + 1, SNAKE_CELL - 2, SNAKE_CELL - 2);
          if (idx === 0) {
            ctx.fillStyle = '#070b14';
            ctx.fillRect(sx + 4, sy + 4, 2, 2);
            ctx.fillRect(sx + 9, sy + 4, 2, 2);
          }
        });

        if (s.status !== 'PLAY') {
          ctx.fillStyle = 'rgba(7, 11, 20, 0.84)';
          ctx.fillRect(72, 64, 216, 68);
          ctx.strokeStyle = s.status === 'WIN' ? '#4ADE80' : '#F87171';
          ctx.lineWidth = 2;
          ctx.strokeRect(73, 65, 214, 66);
          ctx.fillStyle = s.status === 'WIN' ? '#4ADE80' : '#F87171';
          ctx.font = 'bold 14px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(
            s.status === 'WIN' ? 'BOARD CLEARED!' : 'COLLISION! RESET',
            w / 2,
            92
          );
          ctx.fillStyle = '#F6C453';
          ctx.font = '11px monospace';
          ctx.fillText('PRESS A / SPACE / TAP TO RETRY', w / 2, 116);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative w-full h-full flex flex-col">
      <div className="flex items-center justify-between px-2.5 py-1 bg-[#0b101d] border-b border-[#1d2740] font-mono text-[11px]">
        <span className="text-[#38D399]">APPLES: {hud.score}</span>
        <span className="text-[#9aa6c1]">LEN: {hud.score + 3}</span>
        <span className="text-[#F6C453]">BEST: {hud.best}</span>
      </div>
      <canvas
        ref={canvasRef}
        width={SNAKE_COLS * SNAKE_CELL}
        height={SNAKE_ROWS * SNAKE_CELL}
        onPointerDown={() => {
          if (stateRef.current.status !== 'PLAY') {
            audioEngine.playSelect();
            resetGame();
          }
        }}
        className="w-full flex-1 min-h-0 object-contain bg-[#070b14] pixelated touch-none"
      />
    </div>
  );
};

// ============================================================================
// 4. MAZE (MAZE.s) -- Recursive Backtracker Procedural Maze
// ============================================================================

const MAZE_COLS = 23;
const MAZE_ROWS = 13;

interface MazeData {
  grid: number[][];
  goal: GridPoint;
}

function generateRecursiveBacktrackerMaze(
  cols: number,
  rows: number
): MazeData {
  const grid: number[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 1)
  );
  const stack: GridPoint[] = [{ x: 1, y: 1 }];
  grid[1][1] = 0;

  const dirs: readonly GridPoint[] = [
    { x: 0, y: -2 },
    { x: 2, y: 0 },
    { x: 0, y: 2 },
    { x: -2, y: 0 },
  ];

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const neighbors: GridPoint[] = [];
    for (const d of dirs) {
      const nx = curr.x + d.x;
      const ny = curr.y + d.y;
      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && grid[ny][nx] === 1) {
        neighbors.push({ x: nx, y: ny });
      }
    }

    if (neighbors.length > 0) {
      const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
      grid[(curr.y + pick.y) / 2][(curr.x + pick.x) / 2] = 0;
      grid[pick.y][pick.x] = 0;
      stack.push(pick);
    } else {
      stack.pop();
    }
  }

  // BFS from (1,1) to place goal at the farthest reachable path cell
  const dist: number[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => -1)
  );
  const q: GridPoint[] = [{ x: 1, y: 1 }];
  dist[1][1] = 0;
  let farthest: GridPoint = { x: cols - 2, y: rows - 2 };
  let maxDist = 0;
  const steps: readonly GridPoint[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  while (q.length > 0) {
    const cur = q.shift()!;
    const d = dist[cur.y][cur.x];
    if (d > maxDist) {
      maxDist = d;
      farthest = cur;
    }
    for (const s of steps) {
      const nx = cur.x + s.x;
      const ny = cur.y + s.y;
      if (
        nx >= 0 &&
        nx < cols &&
        ny >= 0 &&
        ny < rows &&
        grid[ny][nx] === 0 &&
        dist[ny][nx] === -1
      ) {
        dist[ny][nx] = d + 1;
        q.push({ x: nx, y: ny });
      }
    }
  }

  return { grid, goal: farthest };
}

const MazeGame: React.FC<GameRuntimeProps> = ({
  registerInput,
  resetSignal,
}) => {
  const [mazeState, setMazeState] = useState(() => {
    const m = generateRecursiveBacktrackerMaze(MAZE_COLS, MAZE_ROWS);
    return {
      grid: m.grid,
      goal: m.goal,
      player: { x: 1, y: 1 },
      visited: new Set<string>(['1,1']),
      level: 1,
      steps: 0,
      cleared: false,
    };
  });

  const buildNextMaze = useCallback((nextLevel: number) => {
    const m = generateRecursiveBacktrackerMaze(MAZE_COLS, MAZE_ROWS);
    setMazeState({
      grid: m.grid,
      goal: m.goal,
      player: { x: 1, y: 1 },
      visited: new Set<string>(['1,1']),
      level: nextLevel,
      steps: 0,
      cleared: false,
    });
  }, []);

  useEffect(() => {
    buildNextMaze(1);
  }, [resetSignal, buildNextMaze]);

  const movePlayer = useCallback(
    (dx: number, dy: number) => {
      setMazeState((prev) => {
        if (prev.cleared) return prev;
        const nx = prev.player.x + dx;
        const ny = prev.player.y + dy;
        if (
          nx < 0 ||
          nx >= MAZE_COLS ||
          ny < 0 ||
          ny >= MAZE_ROWS ||
          prev.grid[ny][nx] === 1
        ) {
          return prev;
        }
        const nextVisited = new Set(prev.visited);
        nextVisited.add(`${nx},${ny}`);
        const reached = nx === prev.goal.x && ny === prev.goal.y;
        if (reached) {
          audioEngine.playCoin();
        } else {
          audioEngine.playSelect();
        }
        return {
          ...prev,
          player: { x: nx, y: ny },
          visited: nextVisited,
          steps: prev.steps + 1,
          cleared: reached,
        };
      });
    },
    []
  );

  useEffect(() => {
    registerInput((input) => {
      if (input === 'up') movePlayer(0, -1);
      else if (input === 'down') movePlayer(0, 1);
      else if (input === 'left') movePlayer(-1, 0);
      else if (input === 'right') movePlayer(1, 0);
      else if (input === 'a' || input === 'b') {
        audioEngine.playSelect();
        setMazeState((prev) => {
          const nextLvl = prev.cleared ? prev.level + 1 : prev.level;
          const m = generateRecursiveBacktrackerMaze(MAZE_COLS, MAZE_ROWS);
          return {
            grid: m.grid,
            goal: m.goal,
            player: { x: 1, y: 1 },
            visited: new Set<string>(['1,1']),
            level: nextLvl,
            steps: 0,
            cleared: false,
          };
        });
      }
    });
    return () => registerInput(null);
  }, [registerInput, movePlayer]);

  const cellPx = 15;
  const svgW = MAZE_COLS * cellPx;
  const svgH = MAZE_ROWS * cellPx;

  return (
    <div className="relative w-full h-full flex flex-col">
      <div className="flex items-center justify-between px-2.5 py-1 bg-[#0b101d] border-b border-[#1d2740] font-mono text-[11px]">
        <span className="text-[#C084FC]">LVL: {mazeState.level}</span>
        <span className="text-[#9aa6c1]">STEPS: {mazeState.steps}</span>
        <button
          type="button"
          onClick={() => {
            audioEngine.playSelect();
            buildNextMaze(mazeState.cleared ? mazeState.level + 1 : mazeState.level);
          }}
          className="px-1.5 py-0.5 bg-[#1a2236] border border-[#3a486b] text-[#F6C453] hover:border-[#F6C453] text-[10px]"
        >
          {mazeState.cleared ? 'NEXT [A]' : 'REGEN [A]'}
        </button>
      </div>
      <div className="relative flex-1 min-h-0 flex items-center justify-center bg-[#070b14] p-1">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          shapeRendering="crispEdges"
          className="w-full h-full max-h-full pixelated"
          role="img"
          aria-label="Recursive backtracker pixel maze"
        >
          <rect width={svgW} height={svgH} fill="#070b14" />
          {mazeState.grid.map((row, y) =>
            row.map((cell, x) => {
              if (cell === 1) {
                return (
                  <rect
                    key={`${x}-${y}`}
                    x={x * cellPx}
                    y={y * cellPx}
                    width={cellPx}
                    height={cellPx}
                    fill="#26324d"
                    stroke="#141c2e"
                    strokeWidth="1"
                  />
                );
              }
              const isVisited = mazeState.visited.has(`${x},${y}`);
              return isVisited ? (
                <rect
                  key={`${x}-${y}`}
                  x={x * cellPx + 6}
                  y={y * cellPx + 6}
                  width={3}
                  height={3}
                  fill="#294840"
                />
              ) : null;
            })
          )}
          {/* Start marker */}
          <rect
            x={1 * cellPx + 3}
            y={1 * cellPx + 3}
            width={cellPx - 6}
            height={cellPx - 6}
            fill="none"
            stroke="#5CC8FF"
            strokeWidth="1.5"
          />
          {/* Goal beacon */}
          <rect
            x={mazeState.goal.x * cellPx + 2}
            y={mazeState.goal.y * cellPx + 2}
            width={cellPx - 4}
            height={cellPx - 4}
            fill="#F6C453"
          />
          <rect
            x={mazeState.goal.x * cellPx + 5}
            y={mazeState.goal.y * cellPx + 5}
            width={cellPx - 10}
            height={cellPx - 10}
            fill="#070b14"
          />
          {/* Player pixel */}
          <rect
            x={mazeState.player.x * cellPx + 2}
            y={mazeState.player.y * cellPx + 2}
            width={cellPx - 4}
            height={cellPx - 4}
            fill="#4ADE80"
          />
          <rect
            x={mazeState.player.x * cellPx + 5}
            y={mazeState.player.y * cellPx + 4}
            width={2}
            height={2}
            fill="#070b14"
          />
          <rect
            x={mazeState.player.x * cellPx + 9}
            y={mazeState.player.y * cellPx + 4}
            width={2}
            height={2}
            fill="#070b14"
          />
        </svg>

        {mazeState.cleared ? (
          <div className="absolute inset-0 bg-[#070b14]/80 flex flex-col items-center justify-center gap-2 p-3 text-center">
            <div className="font-pixel text-xs text-[#4ADE80]">
              MAZE {mazeState.level} SOLVED!
            </div>
            <div className="font-mono text-xs text-[#cbd5e8]">
              CLEARED IN {mazeState.steps} STEPS
            </div>
            <button
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                buildNextMaze(mazeState.level + 1);
              }}
              className="pixel-btn-active min-h-[44px] px-4 py-2 font-pixel text-[9px]"
            >
              NEXT LEVEL [A]
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
};

// ============================================================================
// 5. AIM TRAINER (AIM.s) -- Timed Target Clicking / Tapping + Reticle
// ============================================================================

const AIM_DURATION = 30;

interface AimTarget {
  x: number; // percent 14..86
  y: number; // percent 18..82
  id: number;
}

function randomTarget(id: number): AimTarget {
  return {
    x: 14 + Math.random() * 72,
    y: 18 + Math.random() * 64,
    id,
  };
}

const AimTrainerGame: React.FC<GameRuntimeProps> = ({
  pressedRef,
  registerInput,
  resetSignal,
}) => {
  const [phase, setPhase] = useState<'ready' | 'running' | 'done'>('ready');
  const [timeLeft, setTimeLeft] = useState<number>(AIM_DURATION);
  const [hits, setHits] = useState(0);
  const [shots, setShots] = useState(0);
  const [bestHits, setBestHits] = useState(0);
  const [target, setTarget] = useState<AimTarget>(() => randomTarget(1));
  const [reticle, setReticle] = useState({ x: 50, y: 50, active: false });
  const [spark, setSpark] = useState<{ x: number; y: number; ok: boolean } | null>(
    null
  );

  const reticleRef = useRef({ x: 50, y: 50, active: false });
  const targetRef = useRef(target);
  const phaseRef = useRef(phase);
  const nextIdRef = useRef(2);
  const sparkTimerRef = useRef<number | null>(null);

  targetRef.current = target;
  phaseRef.current = phase;

  const resetDrill = useCallback(() => {
    setPhase('ready');
    setTimeLeft(AIM_DURATION);
    setHits(0);
    setShots(0);
    const t = randomTarget(nextIdRef.current++);
    setTarget(t);
    setSpark(null);
  }, []);

  useEffect(() => {
    resetDrill();
  }, [resetSignal, resetDrill]);

  useEffect(() => {
    return () => {
      if (sparkTimerRef.current !== null) {
        window.clearTimeout(sparkTimerRef.current);
      }
    };
  }, []);

  const flashSpark = useCallback((x: number, y: number, ok: boolean) => {
    setSpark({ x, y, ok });
    if (sparkTimerRef.current !== null) {
      window.clearTimeout(sparkTimerRef.current);
    }
    sparkTimerRef.current = window.setTimeout(() => setSpark(null), 180);
  }, []);

  const recordShot = useCallback(
    (isHit: boolean, sx: number, sy: number) => {
      if (phaseRef.current === 'done') return;
      if (phaseRef.current === 'ready') {
        setPhase('running');
      }
      setShots((prev) => prev + 1);
      if (isHit) {
        audioEngine.playCoin();
        setHits((prev) => {
          const next = prev + 1;
          setBestHits((b) => Math.max(b, next));
          return next;
        });
        flashSpark(sx, sy, true);
        setTarget(randomTarget(nextIdRef.current++));
      } else {
        audioEngine.playSelect();
        flashSpark(sx, sy, false);
      }
    },
    [flashSpark]
  );

  // Countdown timer
  useEffect(() => {
    if (phase !== 'running') return;
    const started = performance.now();
    const id = window.setInterval(() => {
      const elapsed = (performance.now() - started) / 1000;
      const rem = Math.max(0, AIM_DURATION - elapsed);
      setTimeLeft(rem);
      if (rem <= 0) {
        window.clearInterval(id);
        setPhase('done');
        audioEngine.playWarp();
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [phase]);

  // Smooth D-pad reticle motion
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = pressedRef.current;
      let dx = 0;
      let dy = 0;
      if (p.left) dx -= 1;
      if (p.right) dx += 1;
      if (p.up) dy -= 1;
      if (p.down) dy += 1;
      if (dx !== 0 || dy !== 0) {
        const speed = 64;
        const nextX = Math.max(6, Math.min(94, reticleRef.current.x + dx * speed * dt));
        const nextY = Math.max(8, Math.min(92, reticleRef.current.y + dy * speed * dt));
        reticleRef.current = { x: nextX, y: nextY, active: true };
        setReticle({ x: nextX, y: nextY, active: true });
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [pressedRef]);

  useEffect(() => {
    registerInput((input) => {
      if (input === 'a') {
        if (phaseRef.current === 'done') {
          audioEngine.playSelect();
          resetDrill();
          return;
        }
        if (phaseRef.current === 'ready' && !reticleRef.current.active) {
          audioEngine.playSelect();
          setPhase('running');
          reticleRef.current.active = true;
          setReticle({ ...reticleRef.current });
          return;
        }
        const rx = reticleRef.current.x;
        const ry = reticleRef.current.y;
        const t = targetRef.current;
        const dist = Math.hypot(rx - t.x, (ry - t.y) * 0.65);
        recordShot(dist <= 11.5, rx, ry);
      } else if (input === 'b') {
        audioEngine.playSelect();
        resetDrill();
      }
    });
    return () => registerInput(null);
  }, [registerInput, recordShot, resetDrill]);

  const accuracy = shots > 0 ? Math.round((hits / shots) * 100) : 100;

  return (
    <div className="relative w-full h-full flex flex-col">
      <div className="flex items-center justify-between px-2.5 py-1 bg-[#0b101d] border-b border-[#1d2740] font-mono text-[11px]">
        <span className="text-[#F87171]">HITS: {hits}</span>
        <span className="text-[#5CC8FF]">ACC: {accuracy}%</span>
        <span className="text-[#F6C453]">TIME: {timeLeft.toFixed(1)}s</span>
      </div>

      <div
        onPointerDown={(e) => {
          if (phase === 'done') return;
          const rect = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * 100;
          const py = ((e.clientY - rect.top) / rect.height) * 100;
          recordShot(false, px, py);
        }}
        className="relative flex-1 min-h-0 bg-[#070b14] overflow-hidden cursor-crosshair select-none touch-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(31,43,71,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(31,43,71,0.35) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {phase !== 'done' ? (
          <button
            type="button"
            aria-label="Aim target"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              recordShot(true, target.x, target.y);
            }}
            style={{
              left: `${target.x}%`,
              top: `${target.y}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute min-w-[44px] min-h-[44px] w-11 h-11 flex items-center justify-center cursor-crosshair focus:outline-none"
          >
            <span className="w-8 h-8 border-2 border-[#F87171] bg-[#2c0d14] flex items-center justify-center shadow-[0_0_12px_rgba(248,113,113,0.5)]">
              <span className="w-4 h-4 border-2 border-[#fff8e7] bg-[#EF4444] flex items-center justify-center">
                <span className="w-1.5 h-1.5 bg-[#fff8e7]" />
              </span>
            </span>
          </button>
        ) : null}

        {spark ? (
          <span
            style={{
              left: `${spark.x}%`,
              top: `${spark.y}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`pointer-events-none absolute font-pixel text-[9px] ${
              spark.ok ? 'text-[#4ADE80]' : 'text-[#F87171]'
            }`}
          >
            {spark.ok ? '+1' : 'MISS'}
          </span>
        ) : null}

        {reticle.active && phase !== 'done' ? (
          <div
            style={{
              left: `${reticle.x}%`,
              top: `${reticle.y}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none absolute w-6 h-6"
          >
            <div className="absolute left-1/2 top-0 -translate-x-1/2 w-[2px] h-full bg-[#5CC8FF]" />
            <div className="absolute top-1/2 left-0 -translate-y-1/2 h-[2px] w-full bg-[#5CC8FF]" />
            <div className="absolute inset-1 border border-[#fff8e7]" />
          </div>
        ) : null}

        {phase === 'ready' ? (
          <div className="pointer-events-none absolute bottom-2 inset-x-0 text-center">
            <span className="px-2 py-1 bg-[#0b101d]/90 border border-[#2f3d5e] font-mono text-[10px] text-[#cbd5e8]">
              TAP TARGET TO START 30s DRILL (OR D-PAD + A)
            </span>
          </div>
        ) : null}

        {phase === 'done' ? (
          <div className="absolute inset-0 bg-[#070b14]/88 flex flex-col items-center justify-center gap-2 p-3 text-center">
            <div className="font-pixel text-xs text-[#F6C453]">
              DRILL COMPLETE
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono text-xs">
              <div className="px-2.5 py-1 bg-[#0e1526] border border-[#2a3654]">
                <div className="text-[10px] text-[#9aa6c1]">HITS</div>
                <div className="text-[#4ADE80] font-bold">{hits}</div>
              </div>
              <div className="px-2.5 py-1 bg-[#0e1526] border border-[#2a3654]">
                <div className="text-[10px] text-[#9aa6c1]">ACC</div>
                <div className="text-[#5CC8FF] font-bold">{accuracy}%</div>
              </div>
              <div className="px-2.5 py-1 bg-[#0e1526] border border-[#2a3654]">
                <div className="text-[10px] text-[#9aa6c1]">BEST</div>
                <div className="text-[#F6C453] font-bold">{bestHits}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                resetDrill();
              }}
              className="pixel-btn-active min-h-[44px] px-4 py-2 font-pixel text-[9px]"
            >
              PLAY AGAIN [A]
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
};

// ============================================================================
// 6. TIC TAC TOE (XO.s) -- 3x3 vs Smart CPU
// ============================================================================

type CellMark = 'X' | 'O' | null;

const XO_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkXoWinner(
  board: readonly CellMark[]
): { winner: 'X' | 'O' | 'DRAW'; line: readonly number[] } | null {
  for (const line of XO_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'DRAW', line: [] };
  }
  return null;
}

function minimaxXo(board: CellMark[], isMax: boolean, depth: number): number {
  const res = checkXoWinner(board);
  if (res) {
    if (res.winner === 'O') return 10 - depth;
    if (res.winner === 'X') return depth - 10;
    return 0;
  }
  if (isMax) {
    let best = -99;
    for (let i = 0; i < 9; i += 1) {
      if (board[i] === null) {
        board[i] = 'O';
        best = Math.max(best, minimaxXo(board, false, depth + 1));
        board[i] = null;
      }
    }
    return best;
  }
  let best = 99;
  for (let i = 0; i < 9; i += 1) {
    if (board[i] === null) {
      board[i] = 'X';
      best = Math.min(best, minimaxXo(board, true, depth + 1));
      board[i] = null;
    }
  }
  return best;
}

function chooseSmartCpuMove(board: readonly CellMark[]): number {
  const open: number[] = [];
  for (let i = 0; i < 9; i += 1) {
    if (board[i] === null) open.push(i);
  }
  if (open.length === 0) return -1;

  // 1. Always take an immediate win
  for (const idx of open) {
    const copy = [...board];
    copy[idx] = 'O';
    if (checkXoWinner(copy)?.winner === 'O') return idx;
  }

  // 2. Always block player's immediate win
  for (const idx of open) {
    const copy = [...board];
    copy[idx] = 'X';
    if (checkXoWinner(copy)?.winner === 'X') return idx;
  }

  // 3. Smart minimax (with small opening variety so sharp forks can still win)
  if (open.length >= 7 && Math.random() < 0.22) {
    const preferred = open.filter((i) => i === 4 || i === 0 || i === 2 || i === 6 || i === 8);
    const pool = preferred.length > 0 ? preferred : open;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  let bestScore = -99;
  let bestMoves: number[] = [];
  const copy = [...board];
  for (const idx of open) {
    copy[idx] = 'O';
    const score = minimaxXo(copy, false, 0);
    copy[idx] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [idx];
    } else if (score === bestScore) {
      bestMoves.push(idx);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? open[0];
}

const TicTacToeGame: React.FC<GameRuntimeProps> = ({
  registerInput,
  resetSignal,
}) => {
  const [board, setBoard] = useState<CellMark[]>(() => Array(9).fill(null));
  const [cursor, setCursor] = useState(4);
  const [cpuThinking, setCpuThinking] = useState(false);
  const [tally, setTally] = useState({ x: 0, draw: 0, o: 0 });

  const cpuTimerRef = useRef<number | null>(null);
  const outcome = checkXoWinner(board);

  const clearCpuTimer = () => {
    if (cpuTimerRef.current !== null) {
      window.clearTimeout(cpuTimerRef.current);
      cpuTimerRef.current = null;
    }
  };

  const resetBoard = useCallback(() => {
    clearCpuTimer();
    setBoard(Array(9).fill(null));
    setCpuThinking(false);
  }, []);

  useEffect(() => {
    resetBoard();
    setTally({ x: 0, draw: 0, o: 0 });
  }, [resetSignal, resetBoard]);

  useEffect(() => () => clearCpuTimer(), []);

  const placeAt = useCallback(
    (index: number) => {
      if (cpuThinking) return;
      if (outcome) {
        audioEngine.playSelect();
        resetBoard();
        return;
      }
      if (board[index] !== null) return;

      const nextBoard = [...board];
      nextBoard[index] = 'X';
      setBoard(nextBoard);
      setCursor(index);

      const afterPlayer = checkXoWinner(nextBoard);
      if (afterPlayer) {
        if (afterPlayer.winner === 'X') {
          audioEngine.playCoin();
          setTally((t) => ({ ...t, x: t.x + 1 }));
        } else {
          audioEngine.playSelect();
          setTally((t) => ({ ...t, draw: t.draw + 1 }));
        }
        return;
      }

      audioEngine.playSelect();
      setCpuThinking(true);
      clearCpuTimer();
      cpuTimerRef.current = window.setTimeout(() => {
        const cpuMove = chooseSmartCpuMove(nextBoard);
        if (cpuMove >= 0) {
          const afterCpuBoard = [...nextBoard];
          afterCpuBoard[cpuMove] = 'O';
          setBoard(afterCpuBoard);
          const afterCpu = checkXoWinner(afterCpuBoard);
          if (afterCpu) {
            if (afterCpu.winner === 'O') {
              audioEngine.playWarp();
              setTally((t) => ({ ...t, o: t.o + 1 }));
            } else {
              audioEngine.playSelect();
              setTally((t) => ({ ...t, draw: t.draw + 1 }));
            }
          } else {
            audioEngine.playSelect();
          }
        }
        setCpuThinking(false);
      }, 280);
    },
    [board, cpuThinking, outcome, resetBoard]
  );

  useEffect(() => {
    registerInput((input) => {
      if (input === 'up') setCursor((c) => (c + 6) % 9);
      else if (input === 'down') setCursor((c) => (c + 3) % 9);
      else if (input === 'left') setCursor((c) => (c % 3 === 0 ? c + 2 : c - 1));
      else if (input === 'right') setCursor((c) => (c % 3 === 2 ? c - 2 : c + 1));
      else if (input === 'a') placeAt(cursor);
      else if (input === 'b') {
        audioEngine.playSelect();
        resetBoard();
      }
    });
    return () => registerInput(null);
  }, [registerInput, cursor, placeAt, resetBoard]);

  const statusText = outcome
    ? outcome.winner === 'DRAW'
      ? 'DRAW! PRESS A TO REMATCH'
      : outcome.winner === 'X'
        ? 'YOU WIN! PRESS A TO REMATCH'
        : 'CPU WINS! PRESS A TO REMATCH'
    : cpuThinking
      ? 'CPU THINKING...'
      : 'YOUR TURN (X)';

  return (
    <div className="relative w-full h-full flex flex-col bg-[#070b14]">
      <div className="flex items-center justify-between px-2.5 py-1 bg-[#0b101d] border-b border-[#1d2740] font-mono text-[11px]">
        <span className="text-[#5CC8FF]">YOU(X): {tally.x}</span>
        <span className="text-[#9aa6c1]">DRAW: {tally.draw}</span>
        <span className="text-[#F6C453]">CPU(O): {tally.o}</span>
      </div>

      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2 p-2">
        <div className="grid grid-cols-3 gap-1.5 w-[156px] sm:w-[174px]">
          {board.map((cell, idx) => {
            const isWinCell = outcome?.line.includes(idx) ?? false;
            const isFocused = cursor === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => placeAt(idx)}
                aria-label={`Cell ${idx + 1} ${cell ?? 'empty'}`}
                className={`min-w-[44px] min-h-[44px] aspect-square flex items-center justify-center font-pixel text-lg sm:text-xl border-2 transition-colors ${
                  isWinCell
                    ? 'bg-[#1a2c22] border-[#4ADE80]'
                    : isFocused
                      ? 'bg-[#162038] border-[#F6C453]'
                      : 'bg-[#0e1526] border-[#2b3857] hover:border-[#70B5FF]'
                } ${
                  cell === 'X'
                    ? 'text-[#5CC8FF]'
                    : cell === 'O'
                      ? 'text-[#F6C453]'
                      : 'text-transparent'
                }`}
              >
                {cell ?? '.'}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-[#cbd5e8]">
            {statusText}
          </span>
          {outcome ? (
            <button
              type="button"
              onClick={() => {
                audioEngine.playSelect();
                resetBoard();
              }}
              className="px-2 py-1 bg-[#F6C453] text-[#0b0e17] font-pixel text-[8px]"
            >
              NEW
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 7. SNAKE & LADDER (SnakeLadder.s) -- 5x5 Serpentine Mini Board (1..25)
// ============================================================================

const LADDERS: Readonly<Record<number, number>> = {
  3: 11,
  7: 17,
  14: 22,
};

const SNAKES: Readonly<Record<number, number>> = {
  12: 4,
  19: 9,
  24: 16,
};

function tileToRowCol(tile: number): { row: number; col: number } {
  const zero = Math.max(0, Math.min(24, tile - 1));
  const rowFromBottom = Math.floor(zero / 5);
  const colInRow = zero % 5;
  const col = rowFromBottom % 2 === 0 ? colInRow : 4 - colInRow;
  const row = 4 - rowFromBottom;
  return { row, col };
}

function tileCenterPercent(tile: number): { x: number; y: number } {
  const { row, col } = tileToRowCol(tile);
  return { x: col * 20 + 10, y: row * 20 + 10 };
}

// Build display order top-left to bottom-right for 5x5 serpentine grid
const BOARD_TILES_ORDER: readonly number[] = (() => {
  const cells: number[] = [];
  for (let row = 0; row < 5; row += 1) {
    const rowFromBottom = 4 - row;
    for (let col = 0; col < 5; col += 1) {
      const colIdx = rowFromBottom % 2 === 0 ? col : 4 - col;
      cells.push(rowFromBottom * 5 + colIdx + 1);
    }
  }
  return cells;
})();

function PixelDie({ value, rolling }: { value: number; rolling: boolean }) {
  const pips: Readonly<Record<number, readonly [number, number][]>> = {
    1: [[8, 8]],
    2: [
      [4, 4],
      [12, 12],
    ],
    3: [
      [4, 4],
      [8, 8],
      [12, 12],
    ],
    4: [
      [4, 4],
      [12, 4],
      [4, 12],
      [12, 12],
    ],
    5: [
      [4, 4],
      [12, 4],
      [8, 8],
      [4, 12],
      [12, 12],
    ],
    6: [
      [4, 3],
      [12, 3],
      [4, 8],
      [12, 8],
      [4, 13],
      [12, 13],
    ],
  };

  return (
    <svg
      width={34}
      height={34}
      viewBox="0 0 18 18"
      shapeRendering="crispEdges"
      aria-label={`Die showing ${value}`}
      className={`pixelated shrink-0 ${rolling ? 'opacity-75' : ''}`}
    >
      <rect
        x="1"
        y="1"
        width="16"
        height="16"
        fill="#f4efe3"
        stroke={rolling ? '#F6C453' : '#2f384e'}
        strokeWidth="2"
      />
      {(pips[value] ?? pips[1]).map(([px, py], i) => (
        <rect key={i} x={px} y={py} width="2" height="2" fill="#0b0e17" />
      ))}
    </svg>
  );
}

const SnakeLadderGame: React.FC<GameRuntimeProps> = ({
  registerInput,
  resetSignal,
}) => {
  const [p1Pos, setP1Pos] = useState(1);
  const [cpuPos, setCpuPos] = useState(1);
  const [die, setDie] = useState(1);
  const [rolling, setRolling] = useState(false);
  const [turn, setTurn] = useState<'P1' | 'CPU'>('P1');
  const [winner, setWinner] = useState<'P1' | 'CPU' | null>(null);
  const [log, setLog] = useState('YOUR TURN: ROLL DIE [A]');

  const timersRef = useRef<number[]>([]);
  const rollIntervalRef = useRef<number | null>(null);
  const stateRef = useRef({
    p1Pos: 1,
    cpuPos: 1,
    rolling: false,
    turn: 'P1' as 'P1' | 'CPU',
    winner: null as 'P1' | 'CPU' | null,
  });
  stateRef.current = { p1Pos, cpuPos, rolling, turn, winner };

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    if (rollIntervalRef.current !== null) {
      window.clearInterval(rollIntervalRef.current);
      rollIntervalRef.current = null;
    }
  };

  const resetMatch = useCallback(() => {
    clearTimers();
    setP1Pos(1);
    setCpuPos(1);
    setDie(1);
    setRolling(false);
    setTurn('P1');
    setWinner(null);
    setLog('YOUR TURN: ROLL DIE [A]');
  }, []);

  useEffect(() => {
    resetMatch();
  }, [resetSignal, resetMatch]);

  useEffect(() => () => clearTimers(), []);

  const executeTurn = useCallback((actor: 'P1' | 'CPU', startPos: number) => {
    setRolling(true);
    audioEngine.playSelect();

    let ticks = 0;
    if (rollIntervalRef.current !== null) {
      window.clearInterval(rollIntervalRef.current);
    }
    const rollInterval = window.setInterval(() => {
      ticks += 1;
      setDie(1 + Math.floor(Math.random() * 6));
      if (ticks >= 5) {
        window.clearInterval(rollInterval);
        if (rollIntervalRef.current === rollInterval) {
          rollIntervalRef.current = null;
        }
        const finalRoll = 1 + Math.floor(Math.random() * 6);
        setDie(finalRoll);
        setRolling(false);

        const rawPos = Math.min(25, startPos + finalRoll);
        let finalPos = rawPos;
        let note = `${actor} ROLLED ${finalRoll} -> #${rawPos}`;

        if (LADDERS[rawPos] !== undefined) {
          finalPos = LADDERS[rawPos];
          note = `${actor} ROLLED ${finalRoll}: LADDER ${rawPos}->${finalPos}!`;
          audioEngine.playCoin();
        } else if (SNAKES[rawPos] !== undefined) {
          finalPos = SNAKES[rawPos];
          note = `${actor} ROLLED ${finalRoll}: SNAKE ${rawPos}->${finalPos}!`;
          audioEngine.playWarp();
        }

        if (actor === 'P1') {
          setP1Pos(finalPos);
        } else {
          setCpuPos(finalPos);
        }

        if (finalPos >= 25) {
          setWinner(actor);
          setLog(`${actor} REACHED 25 & WON! [A]`);
          if (actor === 'P1') audioEngine.playCoin();
          else audioEngine.playWarp();
          return;
        }

        setLog(note);
        if (actor === 'P1') {
          setTurn('CPU');
          const tId = window.setTimeout(() => {
            executeTurn('CPU', stateRef.current.cpuPos);
          }, 620);
          timersRef.current.push(tId);
        } else {
          setTurn('P1');
        }
      }
    }, 65);
    rollIntervalRef.current = rollInterval;
  }, []);

  const handlePlayerRoll = useCallback(() => {
    const s = stateRef.current;
    if (s.winner) {
      audioEngine.playSelect();
      resetMatch();
      return;
    }
    if (s.rolling || s.turn !== 'P1') return;
    executeTurn('P1', s.p1Pos);
  }, [executeTurn, resetMatch]);

  useEffect(() => {
    registerInput((input) => {
      if (input === 'a') handlePlayerRoll();
      else if (input === 'b') {
        audioEngine.playSelect();
        resetMatch();
      }
    });
    return () => registerInput(null);
  }, [registerInput, handlePlayerRoll, resetMatch]);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#070b14]">
      <div className="flex items-center justify-between px-2.5 py-1 bg-[#0b101d] border-b border-[#1d2740] font-mono text-[11px]">
        <span className="text-[#5CC8FF]">P1: #{p1Pos}</span>
        <span className="text-[#9aa6c1] truncate max-w-[54%] text-center">
          {log}
        </span>
        <span className="text-[#F6C453]">CPU: #{cpuPos}</span>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center gap-3 px-2.5 py-1.5">
        {/* 5x5 Serpentine Mini Board */}
        <div className="relative w-[170px] sm:w-[195px] aspect-square border-2 border-[#314063] bg-[#0c1324] shrink-0">
          <div className="grid grid-cols-5 grid-rows-5 w-full h-full">
            {BOARD_TILES_ORDER.map((tile) => {
              const isLadderStart = LADDERS[tile] !== undefined;
              const isSnakeStart = SNAKES[tile] !== undefined;
              const isGoal = tile === 25;
              return (
                <div
                  key={tile}
                  className={`relative border border-[#1d2842] flex items-start justify-start p-0.5 font-mono text-[8px] leading-none ${
                    isGoal
                      ? 'bg-[#2a2210] text-[#F6C453] font-bold'
                      : isLadderStart
                        ? 'bg-[#10261c] text-[#4ADE80]'
                        : isSnakeStart
                          ? 'bg-[#281218] text-[#F87171]'
                          : tile % 2 === 0
                            ? 'bg-[#0e1629] text-[#6d7c9e]'
                            : 'bg-[#0a101e] text-[#6d7c9e]'
                  }`}
                >
                  <span>{tile}</span>
                </div>
              );
            })}
          </div>

          {/* Crisp SVG Overlay for Ladders & Snakes */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            {Object.entries(LADDERS).map(([fromStr, to]) => {
              const a = tileCenterPercent(Number(fromStr));
              const b = tileCenterPercent(to);
              return (
                <g key={`lad-${fromStr}`} opacity="0.85">
                  <line
                    x1={a.x - 1.5}
                    y1={a.y}
                    x2={b.x - 1.5}
                    y2={b.y}
                    stroke="#4ADE80"
                    strokeWidth="1.4"
                  />
                  <line
                    x1={a.x + 1.5}
                    y1={a.y}
                    x2={b.x + 1.5}
                    y2={b.y}
                    stroke="#4ADE80"
                    strokeWidth="1.4"
                  />
                  <line
                    x1={(a.x + b.x) / 2 - 2}
                    y1={(a.y + b.y) / 2}
                    x2={(a.x + b.x) / 2 + 2}
                    y2={(a.y + b.y) / 2}
                    stroke="#86EFAC"
                    strokeWidth="1.2"
                  />
                </g>
              );
            })}
            {Object.entries(SNAKES).map(([fromStr, to]) => {
              const a = tileCenterPercent(Number(fromStr));
              const b = tileCenterPercent(to);
              const mx = (a.x + b.x) / 2 + 4;
              const my = (a.y + b.y) / 2;
              return (
                <g key={`snk-${fromStr}`} opacity="0.88">
                  <polyline
                    points={`${a.x},${a.y} ${mx},${my} ${b.x},${b.y}`}
                    fill="none"
                    stroke="#F87171"
                    strokeWidth="2"
                    strokeDasharray="3 1.5"
                  />
                  <rect x={a.x - 1.5} y={a.y - 1.5} width="3" height="3" fill="#FCA5A5" />
                </g>
              );
            })}
          </svg>

          {/* P1 & CPU Pixel Tokens */}
          {(() => {
            const p1C = tileCenterPercent(p1Pos);
            const cpuC = tileCenterPercent(cpuPos);
            const same = p1Pos === cpuPos;
            return (
              <>
                <div
                  style={{
                    left: `${p1C.x + (same ? -3.5 : 0)}%`,
                    top: `${p1C.y + 1.5}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="pointer-events-none absolute w-3.5 h-3.5 bg-[#5CC8FF] border border-[#070b14] text-[#070b14] font-pixel text-[6px] flex items-center justify-center transition-all duration-200"
                >
                  P
                </div>
                <div
                  style={{
                    left: `${cpuC.x + (same ? 3.5 : 0)}%`,
                    top: `${cpuC.y + 1.5}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="pointer-events-none absolute w-3.5 h-3.5 bg-[#F6C453] border border-[#070b14] text-[#070b14] font-pixel text-[6px] flex items-center justify-center transition-all duration-200"
                >
                  C
                </div>
              </>
            );
          })()}
        </div>

        {/* Side Die & Legend Panel */}
        <div className="flex flex-col items-center justify-center gap-2 min-w-[96px]">
          <PixelDie value={die} rolling={rolling} />
          <button
            type="button"
            disabled={rolling || (turn === 'CPU' && !winner)}
            onClick={handlePlayerRoll}
            className={`min-h-[44px] min-w-[88px] px-3 py-2 font-pixel text-[9px] ${
              winner
                ? 'pixel-btn-active'
                : turn === 'P1' && !rolling
                  ? 'pixel-btn-active'
                  : 'pixel-btn opacity-60 cursor-wait'
            }`}
          >
            {winner ? 'REMATCH' : turn === 'CPU' ? 'CPU...' : 'ROLL [A]'}
          </button>
          <div className="font-mono text-[9px] text-[#9aa6c1] space-y-0.5 text-center">
            <div className="text-[#4ADE80]">LAD: 3,7,14</div>
            <div className="text-[#F87171]">SNK: 12,19,24</div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 8. MEMORY (WorkingMEMORYGAME.s) -- Progressive 4-Pad Simon-Says
// ============================================================================

interface MemoryPadSpec {
  readonly id: number;
  readonly label: string;
  readonly dir: HandheldInput;
  readonly dimBg: string;
  readonly litBg: string;
  readonly border: string;
}

const MEMORY_PADS: readonly MemoryPadSpec[] = [
  {
    id: 0,
    label: 'UP / 1',
    dir: 'up',
    dimBg: '#123622',
    litBg: '#4ADE80',
    border: '#22C55E',
  },
  {
    id: 1,
    label: 'RT / 2',
    dir: 'right',
    dimBg: '#3d151c',
    litBg: '#F87171',
    border: '#EF4444',
  },
  {
    id: 2,
    label: 'LT / 3',
    dir: 'left',
    dimBg: '#102b3d',
    litBg: '#38BDF8',
    border: '#0EA5E9',
  },
  {
    id: 3,
    label: 'DN / 4',
    dir: 'down',
    dimBg: '#3d2f0e',
    litBg: '#F6C453',
    border: '#EAB308',
  },
] as const;

const MemoryGame: React.FC<GameRuntimeProps> = ({
  registerInput,
  resetSignal,
}) => {
  const [phase, setPhase] = useState<'idle' | 'showing' | 'input' | 'gameover'>(
    'idle'
  );
  const [level, setLevel] = useState(0);
  const [best, setBest] = useState(0);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);

  const seqRef = useRef<number[]>([]);
  const stepRef = useRef(0);
  const phaseRef = useRef(phase);
  const timersRef = useRef<number[]>([]);
  phaseRef.current = phase;

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const playSequence = useCallback((seq: readonly number[]) => {
    clearTimers();
    setPhase('showing');
    setLitPad(null);
    setProgress(0);
    stepRef.current = 0;

    const onMs = Math.max(220, 380 - seq.length * 16);
    const gapMs = Math.max(110, 170 - seq.length * 6);
    let cursorMs = 340;

    seq.forEach((padId) => {
      const tOn = window.setTimeout(() => {
        setLitPad(padId);
        audioEngine.playSelect();
      }, cursorMs);
      const tOff = window.setTimeout(() => {
        setLitPad(null);
      }, cursorMs + onMs);
      timersRef.current.push(tOn, tOff);
      cursorMs += onMs + gapMs;
    });

    const tDone = window.setTimeout(() => {
      setPhase('input');
    }, cursorMs + 40);
    timersRef.current.push(tDone);
  }, []);

  const startNewGame = useCallback(() => {
    clearTimers();
    const first = Math.floor(Math.random() * 4);
    seqRef.current = [first];
    setLevel(1);
    playSequence(seqRef.current);
  }, [playSequence]);

  useEffect(() => {
    clearTimers();
    seqRef.current = [];
    stepRef.current = 0;
    setPhase('idle');
    setLevel(0);
    setLitPad(null);
    setProgress(0);
  }, [resetSignal]);

  useEffect(() => () => clearTimers(), []);

  const pressPad = useCallback(
    (padId: number) => {
      if (phaseRef.current !== 'input') return;
      setLitPad(padId);
      const tOff = window.setTimeout(() => setLitPad(null), 160);
      timersRef.current.push(tOff);

      const expected = seqRef.current[stepRef.current];
      if (padId !== expected) {
        audioEngine.playWarp();
        setPhase('gameover');
        return;
      }

      const nextStep = stepRef.current + 1;
      stepRef.current = nextStep;
      setProgress(nextStep);

      if (nextStep >= seqRef.current.length) {
        audioEngine.playCoin();
        const clearedLevel = seqRef.current.length;
        setBest((b) => Math.max(b, clearedLevel));
        const nextSeq = [...seqRef.current, Math.floor(Math.random() * 4)];
        seqRef.current = nextSeq;
        setLevel(nextSeq.length);
        setPhase('showing');
        const tNext = window.setTimeout(() => {
          playSequence(nextSeq);
        }, 560);
        timersRef.current.push(tNext);
      } else {
        audioEngine.playSelect();
      }
    },
    [playSequence]
  );

  useEffect(() => {
    registerInput((input) => {
      if (input === 'a') {
        if (phaseRef.current === 'idle' || phaseRef.current === 'gameover') {
          audioEngine.playSelect();
          startNewGame();
        }
        return;
      }
      if (input === 'b') {
        audioEngine.playSelect();
        startNewGame();
        return;
      }
      const match = MEMORY_PADS.find((p) => p.dir === input);
      if (match) pressPad(match.id);
    });
    return () => registerInput(null);
  }, [registerInput, pressPad, startNewGame]);

  const statusLabel =
    phase === 'idle'
      ? 'PRESS A / START'
      : phase === 'showing'
        ? 'WATCH SEQUENCE...'
        : phase === 'input'
          ? `REPEAT (${progress}/${seqRef.current.length})`
          : `WRONG PAD! CLEARED ${Math.max(0, level - 1)}`;

  return (
    <div className="relative w-full h-full flex flex-col bg-[#070b14]">
      <div className="flex items-center justify-between px-2.5 py-1 bg-[#0b101d] border-b border-[#1d2740] font-mono text-[11px]">
        <span className="text-[#FB923C]">LVL: {level}</span>
        <span className="text-[#cbd5e8]">{statusLabel}</span>
        <span className="text-[#F6C453]">BEST: {best}</span>
      </div>

      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2.5 p-2.5">
        <div className="grid grid-cols-2 gap-2.5 w-full max-w-[240px]">
          {MEMORY_PADS.map((pad) => {
            const isLit = litPad === pad.id;
            return (
              <button
                key={pad.id}
                type="button"
                disabled={phase !== 'input'}
                onPointerDown={(e) => {
                  e.preventDefault();
                  pressPad(pad.id);
                }}
                style={{
                  backgroundColor: isLit ? pad.litBg : pad.dimBg,
                  borderColor: isLit ? '#fff8e7' : pad.border,
                  boxShadow: isLit ? `0 0 18px ${pad.litBg}` : 'none',
                }}
                className="min-h-[54px] border-2 font-pixel text-[9px] transition-all flex items-center justify-center touch-none select-none disabled:cursor-default"
              >
                <span className={isLit ? 'text-[#070b14]' : 'text-[#e8e1d1]'}>
                  {pad.label}
                </span>
              </button>
            );
          })}
        </div>

        {phase === 'idle' || phase === 'gameover' ? (
          <button
            type="button"
            onClick={() => {
              audioEngine.playSelect();
              startNewGame();
            }}
            className="pixel-btn-active min-h-[44px] px-4 py-1.5 font-pixel text-[9px]"
          >
            {phase === 'gameover' ? 'RETRY SEQUENCE [A]' : 'START SEQUENCE [A]'}
          </button>
        ) : null}
      </div>
    </div>
  );
};

// ============================================================================
// Main Bitboy 3.5" TFT Handheld Emulator Shell
// ============================================================================

export const BitboyGames: React.FC = () => {
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [menuCursor, setMenuCursor] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);
  const [activeBtns, setActiveBtns] = useState<Record<HandheldInput, boolean>>({
    up: false,
    down: false,
    left: false,
    right: false,
    a: false,
    b: false,
  });

  const bezelRef = useRef<HTMLDivElement | null>(null);
  const pressedRef = useRef<Record<HandheldInput, boolean>>({
    up: false,
    down: false,
    left: false,
    right: false,
    a: false,
    b: false,
  });
  const inputHandlerRef = useRef<((input: HandheldInput) => void) | null>(null);

  const registerInput = useCallback(
    (handler: ((input: HandheldInput) => void) | null) => {
      inputHandlerRef.current = handler;
    },
    []
  );

  const launchGame = useCallback((id: GameId) => {
    audioEngine.playCoin();
    const idx = BITBOY_ROMS.findIndex((r) => r.id === id);
    if (idx >= 0) setMenuCursor(idx);
    setActiveGame(id);
    setResetSignal((n) => n + 1);
  }, []);

  const returnToMenu = useCallback(() => {
    audioEngine.playSelect();
    setActiveGame(null);
    pressedRef.current = {
      up: false,
      down: false,
      left: false,
      right: false,
      a: false,
      b: false,
    };
    setActiveBtns({
      up: false,
      down: false,
      left: false,
      right: false,
      a: false,
      b: false,
    });
    bezelRef.current?.focus({ preventScroll: true });
  }, []);

  const dispatchInput = useCallback(
    (input: HandheldInput) => {
      if (activeGame === null) {
        if (input === 'left') {
          audioEngine.playSelect();
          setMenuCursor((c) => (c + BITBOY_ROMS.length - 1) % BITBOY_ROMS.length);
        } else if (input === 'right') {
          audioEngine.playSelect();
          setMenuCursor((c) => (c + 1) % BITBOY_ROMS.length);
        } else if (input === 'up') {
          audioEngine.playSelect();
          setMenuCursor((c) => (c + BITBOY_ROMS.length - 4) % BITBOY_ROMS.length);
        } else if (input === 'down') {
          audioEngine.playSelect();
          setMenuCursor((c) => (c + 4) % BITBOY_ROMS.length);
        } else if (input === 'a') {
          const rom = BITBOY_ROMS[menuCursor];
          if (rom) launchGame(rom.id);
        }
        return;
      }
      inputHandlerRef.current?.(input);
    },
    [activeGame, menuCursor, launchGame]
  );

  const pressInput = useCallback(
    (input: HandheldInput) => {
      pressedRef.current[input] = true;
      setActiveBtns((prev) => (prev[input] ? prev : { ...prev, [input]: true }));
      dispatchInput(input);
    },
    [dispatchInput]
  );

  const releaseInput = useCallback((input: HandheldInput) => {
    pressedRef.current[input] = false;
    setActiveBtns((prev) => (!prev[input] ? prev : { ...prev, [input]: false }));
  }, []);

  // Capture-phase keyboard bridge: stops Escape / Arrow keys / Space from leaking
  // to the parent CRT modal while a mini-game is active.
  useEffect(() => {
    const mapKeyToInput = (key: string): HandheldInput | null => {
      switch (key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
        case '1':
          return 'up';
        case 'ArrowDown':
        case 's':
        case 'S':
        case '4':
          return 'down';
        case 'ArrowLeft':
        case 'a':
        case 'A':
        case '3':
          return 'left';
        case 'ArrowRight':
        case 'd':
        case 'D':
        case '2':
          return 'right';
        case ' ':
        case 'Enter':
          return 'a';
        case 'r':
        case 'R':
          return 'b';
        default:
          return null;
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      if (activeGame !== null) {
        if (event.key === 'Escape' || event.key === 'Backspace') {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
          returnToMenu();
          return;
        }
        const mapped = mapKeyToInput(event.key);
        if (mapped) {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
          pressedRef.current[mapped] = true;
          setActiveBtns((prev) =>
            prev[mapped] ? prev : { ...prev, [mapped]: true }
          );
          if (!event.repeat) {
            dispatchInput(mapped);
          }
        }
        return;
      }

      // On launcher menu: only claim keys if bezel has focus, leaving Escape free
      // for the parent CRT modal to close cleanly.
      const focusedInside =
        bezelRef.current !== null &&
        bezelRef.current.contains(document.activeElement);
      if (!focusedInside) return;
      const mapped = mapKeyToInput(event.key);
      if (mapped && mapped !== 'b') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (!event.repeat) {
          dispatchInput(mapped);
        }
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const mapped = mapKeyToInput(event.key);
      if (mapped) {
        releaseInput(mapped);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [activeGame, dispatchInput, releaseInput, returnToMenu]);

  const activeMeta =
    activeGame !== null
      ? BITBOY_ROMS.find((r) => r.id === activeGame) ?? null
      : null;

  const renderActiveGame = () => {
    const runtimeProps: GameRuntimeProps = {
      pressedRef,
      registerInput,
      resetSignal,
    };
    switch (activeGame) {
      case 'dino':
        return <DinoGame {...runtimeProps} />;
      case 'pong':
        return <PongGame {...runtimeProps} />;
      case 'snake':
        return <SnakeGame {...runtimeProps} />;
      case 'maze':
        return <MazeGame {...runtimeProps} />;
      case 'aim':
        return <AimTrainerGame {...runtimeProps} />;
      case 'xo':
        return <TicTacToeGame {...runtimeProps} />;
      case 'snake-ladder':
        return <SnakeLadderGame {...runtimeProps} />;
      case 'memory':
        return <MemoryGame {...runtimeProps} />;
      case null:
        return null;
    }
  };

  return (
    <div
      ref={bezelRef}
      tabIndex={0}
      aria-label="Bitboy STM32 3.5 inch TFT Handheld Emulator"
      className="w-full max-w-[620px] mx-auto bg-[#141926] border-2 border-[#364362] shadow-[inset_2px_2px_0_rgba(255,246,224,0.12),inset_-3px_-3px_0_rgba(5,7,13,0.85),6px_6px_0_#07090f] p-3 sm:p-4 select-none focus:outline-none focus:border-[#F6C453]"
    >
      {/* Top STM32 Handheld Hardware Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b-2 border-[#232c44]">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 bg-[#4ADE80] shadow-[0_0_8px_rgba(74,222,128,0.8)] pixel-led-blink shrink-0"
          />
          <div className="leading-tight">
            <div className="font-pixel text-[10px] sm:text-[11px] text-[#fff8e7] tracking-wider">
              BITBOY 3.5&quot; TFT
            </div>
            <div className="font-mono text-[10px] text-[#8d9bba]">
              STM32F103C8T6 // ARM ASM // 8 ROMS
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (activeGame !== null) {
              returnToMenu();
            } else {
              audioEngine.playSelect();
            }
          }}
          className={`min-h-[44px] px-3 py-1.5 font-pixel text-[8px] sm:text-[9px] tracking-wider ${
            activeGame !== null
              ? 'pixel-btn-active'
              : 'pixel-btn text-[#9aa6c1]'
          }`}
        >
          MENU [ESC/BACK]
        </button>
      </div>

      {/* Recessed 3.5" TFT Screen Bezel */}
      <div className="bg-[#090d16] border-4 border-[#06080f] shadow-[inset_0_0_0_2px_#27324d] p-1.5">
        {/* ROM / Status Strip */}
        <div className="flex items-center justify-between gap-2 px-2 py-1 mb-1 bg-[#0e1424] border border-[#202b44] font-mono text-[10px]">
          <span className="text-[#4ADE80] truncate">
            {activeMeta
              ? `ROM: ${activeMeta.romFile} (${activeMeta.title})`
              : 'BOOT: BITBOY_LAUNCHER.S // SELECT ROM'}
          </span>
          <span className="text-[#7e8dad] shrink-0">480x320 TFT</span>
        </div>

        {/* 3.5" TFT Active Viewport */}
        <div className="relative w-full aspect-[12/7] min-h-[224px] sm:min-h-[268px] bg-[#070b14] border-2 border-[#1b253c] overflow-hidden">
          {activeGame === null ? (
            <div className="w-full h-full flex flex-col justify-between p-2 sm:p-2.5 overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 flex-1">
                {BITBOY_ROMS.map((rom, idx) => {
                  const selected = menuCursor === idx;
                  return (
                    <button
                      key={rom.id}
                      type="button"
                      onClick={() => launchGame(rom.id)}
                      onMouseEnter={() => setMenuCursor(idx)}
                      className={`min-h-[44px] p-2 border-2 text-left flex flex-col justify-between transition-colors ${
                        selected
                          ? 'bg-[#172138] border-[#F6C453] shadow-[inset_0_0_0_1px_rgba(246,196,83,0.35)]'
                          : 'bg-[#0d1424] border-[#25324f] hover:border-[#5CC8FF]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[9px] text-[#7e8dad]">
                          {rom.code}
                        </span>
                        <CartridgeIcon id={rom.id} color={rom.accent} />
                      </div>
                      <div className="mt-1.5">
                        <div className="font-pixel text-[8px] sm:text-[9px] text-[#fff8e7] leading-snug truncate">
                          {rom.title}
                        </div>
                        <div
                          className="font-mono text-[9px] truncate mt-0.5"
                          style={{ color: rom.accent }}
                        >
                          {rom.romFile}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1.5 mt-1.5 border-t border-[#1c263e] flex items-center justify-between font-mono text-[10px] text-[#9aa6c1]">
                <span>TAP CARTRIDGE OR D-PAD + A</span>
                <span className="text-[#F6C453]">GPIO POLL 60HZ</span>
              </div>
            </div>
          ) : (
            renderActiveGame()
          )}

          {/* Subtle TFT Scanline Sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, #000000 0px, #000000 1px, transparent 1px, transparent 3px)',
            }}
          />
        </div>
      </div>

      {/* Control Hint Strip */}
      <div className="mt-2 px-2 py-1 bg-[#0e1320] border border-[#242e47] font-mono text-[10px] text-[#9aa6c1] flex flex-wrap items-center justify-between gap-1">
        <span>
          {activeMeta
            ? activeMeta.hint
            : 'SELECT ONE OF 8 BARE-METAL MINI-GAMES'}
        </span>
        <span className="text-[#697899]">KEYS: ARROWS / WASD / SPACE</span>
      </div>

      {/* Tactile Handheld Control Deck (Min 44px Touch Targets) */}
      <div className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:gap-4 px-1">
        {/* Left: Pixel Cross D-Pad */}
        <div
          className="grid grid-cols-3 grid-rows-3 w-[132px] h-[132px]"
          role="group"
          aria-label="Directional Pad"
        >
          <div />
          <button
            type="button"
            aria-label="D-Pad Up"
            onPointerDown={(e) => {
              e.preventDefault();
              pressInput('up');
            }}
            onPointerUp={() => releaseInput('up')}
            onPointerLeave={() => releaseInput('up')}
            onPointerCancel={() => releaseInput('up')}
            className={`min-w-[44px] min-h-[44px] flex items-center justify-center touch-none ${
              activeBtns.up ? 'pixel-btn-active' : 'pixel-btn'
            }`}
          >
            <DpadArrow dir="up" />
          </button>
          <div />

          <button
            type="button"
            aria-label="D-Pad Left"
            onPointerDown={(e) => {
              e.preventDefault();
              pressInput('left');
            }}
            onPointerUp={() => releaseInput('left')}
            onPointerLeave={() => releaseInput('left')}
            onPointerCancel={() => releaseInput('left')}
            className={`min-w-[44px] min-h-[44px] flex items-center justify-center touch-none ${
              activeBtns.left ? 'pixel-btn-active' : 'pixel-btn'
            }`}
          >
            <DpadArrow dir="left" />
          </button>
          <div className="bg-[#161c2c] border border-[#2a344e] flex items-center justify-center">
            <span className="w-2.5 h-2.5 bg-[#0b0f1a] border border-[#2c3854]" />
          </div>
          <button
            type="button"
            aria-label="D-Pad Right"
            onPointerDown={(e) => {
              e.preventDefault();
              pressInput('right');
            }}
            onPointerUp={() => releaseInput('right')}
            onPointerLeave={() => releaseInput('right')}
            onPointerCancel={() => releaseInput('right')}
            className={`min-w-[44px] min-h-[44px] flex items-center justify-center touch-none ${
              activeBtns.right ? 'pixel-btn-active' : 'pixel-btn'
            }`}
          >
            <DpadArrow dir="right" />
          </button>

          <div />
          <button
            type="button"
            aria-label="D-Pad Down"
            onPointerDown={(e) => {
              e.preventDefault();
              pressInput('down');
            }}
            onPointerUp={() => releaseInput('down')}
            onPointerLeave={() => releaseInput('down')}
            onPointerCancel={() => releaseInput('down')}
            className={`min-w-[44px] min-h-[44px] flex items-center justify-center touch-none ${
              activeBtns.down ? 'pixel-btn-active' : 'pixel-btn'
            }`}
          >
            <DpadArrow dir="down" />
          </button>
          <div />
        </div>

        {/* Center: Reset Pill + Speaker Vents */}
        <div className="flex flex-col items-center justify-center gap-2.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <span
                key={i}
                className="w-1 h-4 bg-[#090d16] border border-[#27324c]"
              />
            ))}
          </div>
          <button
            type="button"
            disabled={activeGame === null}
            onClick={() => {
              audioEngine.playSelect();
              setResetSignal((n) => n + 1);
            }}
            className="pixel-btn min-h-[44px] min-w-[44px] px-3 py-1 font-pixel text-[8px] text-[#cbd5e8] disabled:opacity-40"
          >
            RESET
          </button>
          <span className="font-mono text-[9px] text-[#6d7c9e] text-center">
            ALI-SAID1/BITBOY
          </span>
        </div>

        {/* Right: B & A Action Buttons */}
        <div
          className="flex items-center gap-2.5 sm:gap-3"
          role="group"
          aria-label="Action Buttons"
        >
          <div className="flex flex-col items-center gap-1 mt-4">
            <button
              type="button"
              aria-label="Button B"
              onPointerDown={(e) => {
                e.preventDefault();
                pressInput('b');
              }}
              onPointerUp={() => releaseInput('b')}
              onPointerLeave={() => releaseInput('b')}
              onPointerCancel={() => releaseInput('b')}
              className={`min-w-[48px] min-h-[48px] w-12 h-12 font-pixel text-xs flex items-center justify-center touch-none ${
                activeBtns.b
                  ? 'pixel-btn-active'
                  : 'pixel-btn border-[#a83848] bg-[#36141c] text-[#FCA5A5] hover:bg-[#4c1c28] hover:border-[#F87171]'
              }`}
            >
              B
            </button>
            <span className="font-mono text-[9px] text-[#7e8dad]">RST</span>
          </div>

          <div className="flex flex-col items-center gap-1 -mt-4">
            <button
              type="button"
              aria-label="Button A"
              onPointerDown={(e) => {
                e.preventDefault();
                pressInput('a');
              }}
              onPointerUp={() => releaseInput('a')}
              onPointerLeave={() => releaseInput('a')}
              onPointerCancel={() => releaseInput('a')}
              className={`min-w-[48px] min-h-[48px] w-12 h-12 font-pixel text-xs flex items-center justify-center touch-none ${
                activeBtns.a
                  ? 'pixel-btn-active'
                  : 'pixel-btn border-[#34995c] bg-[#133321] text-[#86EFAC] hover:bg-[#1b4a30] hover:border-[#4ADE80]'
              }`}
            >
              A
            </button>
            <span className="font-mono text-[9px] text-[#7e8dad]">ACT</span>
          </div>
        </div>
      </div>
    </div>
  );
};
