import type { StageId } from './stageFsm';

interface StageLoopPattern {
  bpm: number;
  lead: readonly (number | null)[];
  bass: readonly (number | null)[];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  leadGain: number;
  bassGain: number;
  gateRatio: number;
}

// MIDI note numbers (null = rest) crafted as light, musical Mario-inspired 8-bit loops.
const STAGE_LOOPS: Readonly<Record<StageId, StageLoopPattern>> = {
  // Bright Overworld bounce in C major with generous rests
  cufe: {
    bpm: 124,
    leadWave: 'square',
    bassWave: 'triangle',
    leadGain: 0.16,
    bassGain: 0.28,
    gateRatio: 0.58,
    lead: [
      76, null, 76, null, 72, 76, null, 79,
      null, null, 67, null, null, null, null, null,
      72, null, null, 67, null, null, 64, null,
      69, null, 71, null, 69, null, 67, null,
    ],
    bass: [
      48, null, 55, null, 48, null, 55, null,
      50, null, 55, null, 43, null, 47, null,
      48, null, 52, null, 45, null, 52, null,
      41, null, 48, null, 43, null, 47, null,
    ],
  },
  // Crisp tech-park athletic groove in F major / D minor
  'smart-village': {
    bpm: 116,
    leadWave: 'square',
    bassWave: 'triangle',
    leadGain: 0.14,
    bassGain: 0.28,
    gateRatio: 0.52,
    lead: [
      77, null, 72, 74, 77, null, 81, null,
      79, null, 74, null, null, null, 72, null,
      74, null, 69, 72, 74, null, 77, null,
      76, null, 72, null, null, null, null, null,
    ],
    bass: [
      53, null, 60, null, 53, null, 57, null,
      55, null, 62, null, 55, null, 58, null,
      50, null, 57, null, 50, null, 53, null,
      48, null, 55, null, 52, null, 55, null,
    ],
  },
  // Playful retro arcade-cabinet pulse in A minor / C major
  'arcade-lab': {
    bpm: 130,
    leadWave: 'square',
    bassWave: 'triangle',
    leadGain: 0.15,
    bassGain: 0.26,
    gateRatio: 0.45,
    lead: [
      69, null, 72, null, 76, null, 72, null,
      79, null, 76, null, null, 74, 72, null,
      69, null, 72, null, 74, null, 76, null,
      72, null, 71, null, 69, null, null, null,
    ],
    bass: [
      45, 52, 45, null, 48, 55, 48, null,
      50, 57, 50, null, 43, 50, 47, null,
      45, 52, 45, null, 41, 48, 41, null,
      40, 47, 43, null, 45, null, null, null,
    ],
  },
  // Warm cozy ending lullaby in G major
  home: {
    bpm: 88,
    leadWave: 'sine',
    bassWave: 'triangle',
    leadGain: 0.2,
    bassGain: 0.24,
    gateRatio: 0.78,
    lead: [
      71, null, 74, null, 79, null, 78, null,
      74, null, null, null, 71, null, null, null,
      72, null, 76, null, 74, null, 71, null,
      69, null, 71, null, 67, null, null, null,
    ],
    bass: [
      43, null, 50, null, 55, null, 50, null,
      47, null, 54, null, 59, null, 54, null,
      48, null, 55, null, 52, null, 55, null,
      50, null, 57, null, 43, null, null, null,
    ],
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return globalThis.AudioContext ?? win.AudioContext ?? win.webkitAudioContext ?? null;
}

const LOOKAHEAD_INTERVAL_MS = 35;
const SCHEDULE_AHEAD_SEC = 0.12;
const MASTER_VOLUME = 0.9;
const MUSIC_BUS_VOLUME = 0.24;
const SFX_BUS_VOLUME = 0.45;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private stage: StageId = 'cufe';
  private muted = false;
  private unlocked = false;

  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;

  public async unlock(): Promise<boolean> {
    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : MASTER_VOLUME;
      this.masterGain.connect(this.ctx.destination);

      // Gentle low-pass softens square-wave harmonics for comfortable long listening.
      const musicFilter = this.ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 2400;
      musicFilter.Q.value = 0.6;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = MUSIC_BUS_VOLUME;
      this.musicGain.connect(musicFilter);
      musicFilter.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = SFX_BUS_VOLUME;
      this.sfxGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.0);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.unlocked = this.ctx.state === 'running';
    if (this.unlocked && !this.muted) {
      this.startLoop();
    }
    return this.unlocked;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : MASTER_VOLUME,
        now,
        0.025
      );
    }

    if (muted) {
      this.stopLoop();
    } else if (this.unlocked) {
      this.startLoop();
    }
  }

  public setStage(stage: StageId): void {
    if (this.stage === stage) return;
    this.stage = stage;
    this.currentStep = 0;

    if (this.ctx && this.unlocked && !this.muted) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
      if (this.schedulerTimer === null) {
        this.startLoop();
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public getStage(): StageId {
    return this.stage;
  }

  public dispose(): void {
    this.stopLoop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.noiseBuffer = null;
    }
    this.unlocked = false;
  }

  // --- One-Shot SFX ---

  public playCoin(): void {
    const ready = this.getSfxTarget();
    if (!ready) return;
    const { ctx, bus } = ready;
    const now = ctx.currentTime;

    // Classic B5 -> E6 coin sparkle
    this.scheduleTone(ctx, bus, {
      freq: 987.77,
      wave: 'square',
      start: now,
      duration: 0.07,
      peak: 0.24,
    });
    this.scheduleTone(ctx, bus, {
      freq: 1318.51,
      wave: 'square',
      start: now + 0.068,
      duration: 0.28,
      peak: 0.22,
    });
  }

  public playSelect(): void {
    const ready = this.getSfxTarget();
    if (!ready) return;
    const { ctx, bus } = ready;
    const now = ctx.currentTime;

    this.scheduleTone(ctx, bus, {
      freq: 880,
      endFreq: 1320,
      wave: 'square',
      start: now,
      duration: 0.055,
      peak: 0.18,
    });
  }

  public playMicrobusHorn(): void {
    const ready = this.getSfxTarget();
    if (!ready) return;
    const { ctx, bus } = ready;
    const now = ctx.currentTime;

    // Playful Cairo microbus double-honk ("toot-toot!")
    const honks: readonly [number, number][] = [
      [now, 0.11],
      [now + 0.16, 0.21],
    ];

    for (const [start, duration] of honks) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(640, start);
      filter.Q.setValueAtTime(1.8, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.24, start + 0.015);
      gain.gain.setValueAtTime(0.22, start + duration - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      filter.connect(gain);
      gain.connect(bus);

      for (const freq of [370, 466.16]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, start);
        osc.connect(filter);
        osc.start(start);
        osc.stop(start + duration + 0.01);
      }
    }
  }

  public playShutter(): void {
    const ready = this.getSfxTarget();
    if (!ready) return;
    const { ctx, bus } = ready;
    const now = ctx.currentTime;

    // Metallic shutter rattle (filtered noise + low mechanical latch thud)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.18);
      filter.Q.setValueAtTime(2.2, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      noise.start(now);
      noise.stop(now + 0.22);
    }

    this.scheduleTone(ctx, bus, {
      freq: 210,
      endFreq: 72,
      wave: 'triangle',
      start: now + 0.04,
      duration: 0.13,
      peak: 0.3,
    });
  }

  public playPageFlip(): void {
    const ready = this.getSfxTarget();
    if (!ready || !this.noiseBuffer) return;
    const { ctx, bus } = ready;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(4200, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    noise.start(now);
    noise.stop(now + 0.12);
  }

  public playWarp(): void {
    const ready = this.getSfxTarget();
    if (!ready) return;
    const { ctx, bus } = ready;
    const now = ctx.currentTime;

    // Iconic 3-step descending warp pipe chirp
    const pulses: readonly [number, number, number][] = [
      [0, 620, 260],
      [0.095, 510, 210],
      [0.19, 410, 145],
    ];

    for (const [offset, startFreq, endFreq] of pulses) {
      this.scheduleTone(ctx, bus, {
        freq: startFreq,
        endFreq,
        wave: 'square',
        start: now + offset,
        duration: 0.085,
        peak: 0.22,
      });
    }
  }

  public playTeaSip(): void {
    const ready = this.getSfxTarget();
    if (!ready) return;
    const { ctx, bus } = ready;
    const now = ctx.currentTime;

    // Soft warm filtered sip draw
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(920, now);
      filter.frequency.exponentialRampToValueAtTime(1580, now + 0.16);
      filter.frequency.exponentialRampToValueAtTime(760, now + 0.36);
      filter.Q.setValueAtTime(3.0, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.13, now + 0.08);
      gain.gain.setValueAtTime(0.095, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      noise.start(now);
      noise.stop(now + 0.4);
    }

    // Subtle warm liquid undertone
    this.scheduleTone(ctx, bus, {
      freq: 250,
      endFreq: 360,
      wave: 'sine',
      start: now + 0.03,
      duration: 0.22,
      peak: 0.025,
    });

    // Gentle glass/ceramic tea cup clink
    const clinkAt = now + 0.44;
    this.scheduleTone(ctx, bus, {
      freq: 2380,
      endFreq: 2310,
      wave: 'sine',
      start: clinkAt,
      duration: 0.15,
      peak: 0.095,
    });
    this.scheduleTone(ctx, bus, {
      freq: 3820,
      endFreq: 3740,
      wave: 'sine',
      start: clinkAt,
      duration: 0.095,
      peak: 0.042,
    });
    this.scheduleTone(ctx, bus, {
      freq: 1520,
      endFreq: 1460,
      wave: 'triangle',
      start: clinkAt,
      duration: 0.045,
      peak: 0.028,
    });
  }

  public playCigarettePuff(): void {
    const ready = this.getSfxTarget();
    if (!ready || !this.noiseBuffer) return;
    const { ctx, bus } = ready;
    const now = ctx.currentTime;

    // Brief filtered ember crackle micro-bursts
    const crackles: readonly [number, number, number, number][] = [
      [0.0, 0.042, 3400, 0.11],
      [0.065, 0.036, 4400, 0.09],
      [0.125, 0.045, 3100, 0.115],
      [0.19, 0.034, 4800, 0.085],
    ];

    for (const [offset, duration, centerFreq, peak] of crackles) {
      const start = now + offset;
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(centerFreq, start);
      filter.Q.setValueAtTime(4.2, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      noise.start(start, offset % 0.4, duration + 0.02);
    }

    // Soft ember draw hiss
    {
      const drawNoise = ctx.createBufferSource();
      drawNoise.buffer = this.noiseBuffer;

      const drawFilter = ctx.createBiquadFilter();
      drawFilter.type = 'bandpass';
      drawFilter.frequency.setValueAtTime(1750, now);
      drawFilter.frequency.exponentialRampToValueAtTime(2350, now + 0.24);
      drawFilter.Q.setValueAtTime(2.0, now);

      const drawGain = ctx.createGain();
      drawGain.gain.setValueAtTime(0.0001, now);
      drawGain.gain.linearRampToValueAtTime(0.055, now + 0.05);
      drawGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

      drawNoise.connect(drawFilter);
      drawFilter.connect(drawGain);
      drawGain.connect(bus);
      drawNoise.start(now, 0.1, 0.28);
    }

    // Gentle exhale whoosh synced with POV smoke exhale
    const exhaleStart = now + 0.72;
    const exhaleNoise = ctx.createBufferSource();
    exhaleNoise.buffer = this.noiseBuffer;

    const exhaleFilter = ctx.createBiquadFilter();
    exhaleFilter.type = 'bandpass';
    exhaleFilter.frequency.setValueAtTime(760, exhaleStart);
    exhaleFilter.frequency.exponentialRampToValueAtTime(320, exhaleStart + 0.54);
    exhaleFilter.Q.setValueAtTime(1.35, exhaleStart);

    const exhaleGain = ctx.createGain();
    exhaleGain.gain.setValueAtTime(0.0001, exhaleStart);
    exhaleGain.gain.linearRampToValueAtTime(0.115, exhaleStart + 0.14);
    exhaleGain.gain.exponentialRampToValueAtTime(0.0001, exhaleStart + 0.56);

    exhaleNoise.connect(exhaleFilter);
    exhaleFilter.connect(exhaleGain);
    exhaleGain.connect(bus);
    exhaleNoise.start(exhaleStart, 0.2, 0.6);
  }

  // --- Internal Loop Scheduler ---

  private startLoop(): void {
    if (!this.ctx || !this.unlocked || this.muted || typeof window === 'undefined') {
      return;
    }
    if (this.schedulerTimer !== null) return;

    this.nextStepTime = this.ctx.currentTime + 0.05;
    this.schedulerTimer = window.setInterval(() => {
      this.tickScheduler();
    }, LOOKAHEAD_INTERVAL_MS);
  }

  private stopLoop(): void {
    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private tickScheduler(): void {
    if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') {
      return;
    }

    const pattern = STAGE_LOOPS[this.stage];
    const stepDuration = 60 / pattern.bpm / 2; // eighth-note steps

    // Recover gracefully if tab was backgrounded.
    if (this.nextStepTime < this.ctx.currentTime - 0.25) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextStepTime < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      const idx = this.currentStep % pattern.lead.length;
      const leadNote = pattern.lead[idx];
      const bassNote = pattern.bass[idx];
      const gate = stepDuration * pattern.gateRatio;

      if (leadNote !== null) {
        this.scheduleTone(this.ctx, this.musicGain, {
          freq: midiToFreq(leadNote),
          wave: pattern.leadWave,
          start: this.nextStepTime,
          duration: gate,
          peak: pattern.leadGain,
        });
      }

      if (bassNote !== null) {
        this.scheduleTone(this.ctx, this.musicGain, {
          freq: midiToFreq(bassNote),
          wave: pattern.bassWave,
          start: this.nextStepTime,
          duration: stepDuration * 0.78,
          peak: pattern.bassGain,
        });
      }

      this.nextStepTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % pattern.lead.length;
    }
  }

  private getSfxTarget(): { ctx: AudioContext; bus: GainNode } | null {
    if (!this.ctx || !this.sfxGain || !this.unlocked || this.muted) {
      return null;
    }
    if (this.ctx.state !== 'running') {
      return null;
    }
    return { ctx: this.ctx, bus: this.sfxGain };
  }

  private scheduleTone(
    ctx: AudioContext,
    destination: AudioNode,
    opts: {
      freq: number;
      endFreq?: number;
      wave: OscillatorType;
      start: number;
      duration: number;
      peak: number;
    }
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = opts.wave;
    osc.frequency.setValueAtTime(opts.freq, opts.start);
    if (opts.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.endFreq),
        opts.start + opts.duration
      );
    }

    const attack = Math.min(0.012, opts.duration * 0.2);
    gain.gain.setValueAtTime(0.0001, opts.start);
    gain.gain.linearRampToValueAtTime(opts.peak, opts.start + attack);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      opts.start + Math.max(opts.duration, attack + 0.01)
    );

    osc.connect(gain);
    gain.connect(destination);

    osc.start(opts.start);
    osc.stop(opts.start + opts.duration + 0.02);
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      channel[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }
}

export const audioEngine = new AudioEngine();
