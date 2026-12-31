type Sfx = "boom" | "whoosh" | "shimmer" | "chime" | "tap";

type AudioContextCtor = typeof AudioContext;

const BUFFER_SECONDS: Record<Sfx, number> = {
  boom: 1.45,
  whoosh: 0.56,
  shimmer: 0.42,
  chime: 0.76,
  tap: 0.18,
};

export class DesireliAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneNodes: OscillatorNode[] = [];
  private buffers: Partial<Record<Sfx, AudioBuffer>> = {};
  private noise: AudioBuffer | null = null;
  private primed = false;
  private preparing: Promise<void> | null = null;
  private live = new Set<AudioBufferSourceNode>();
  enabled = false;

  /** Call directly from the tap handler so the context starts inside the user gesture. */
  unlock(withSound: boolean): Promise<void> {
    this.enabled = withSound;
    if (!withSound) return Promise.resolve();
    const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctx) return Promise.resolve();
    if (!this.ctx) {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
    }
    const resume = this.ctx.state === "suspended" ? this.ctx.resume() : Promise.resolve();
    this.prime();
    return resume.then(() => this.prepare());
  }

  async readyForPlayback(): Promise<void> {
    if (!this.enabled || !this.ctx) return;
    if (this.ctx.state === "suspended") await this.ctx.resume();
    this.startDrone();
    const started = performance.now();
    const clock0 = this.ctx.currentTime;
    while (performance.now() - started < 700) {
      if (this.ctx.currentTime > clock0 + 0.03) break;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    await this.settleLatency();
  }

  outputDelayMs(): number {
    if (!this.ctx) return 0;
    const latency = (this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0);
    return Math.round(Math.min(0.12, Math.max(0, latency)) * 1000);
  }

  async settleLatency(): Promise<void> {
    if (!this.ctx) return;
    const started = performance.now();
    const clock0 = this.ctx.currentTime;
    while (performance.now() - started < 500) {
      const clockRunning = this.ctx.currentTime > clock0 + 0.02;
      const latencyKnown = (this.ctx.outputLatency || 0) > 0;
      if (clockRunning && latencyKnown) return;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!this.master || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(on ? 0.9 : 0.0001, now, 0.04);
    if (on) this.startDrone();
    else this.stopDrone();
  }

  play(kind: Sfx): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    if (this.ctx.state !== "running") void this.ctx.resume();
    const buffer = this.buffers[kind];
    const when = this.ctx.currentTime;
    if (buffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.master);
      this.live.add(src);
      src.onended = () => this.live.delete(src);
      src.start(when);
      return;
    }
    this.synthesize(kind, this.ctx, this.master, when);
  }

  startDrone(): void {
    if (!this.enabled || !this.ctx || !this.master || this.droneNodes.length) return;
    const now = this.ctx.currentTime;
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.0001;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 240;
    this.droneGain.connect(filter);
    filter.connect(this.master);
    const freqs = [55, 82.4, 110.2];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.value = f === 55 ? 0.05 : 0.025;
      osc.connect(g);
      g.connect(this.droneGain);
      osc.start(now);
      this.droneNodes.push(osc);
    }
    this.droneGain.gain.exponentialRampToValueAtTime(0.7, now + 1.6);
  }

  stopDrone(): void {
    if (!this.ctx || !this.droneGain) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(0.0001, now, 0.2);
    const nodes = this.droneNodes;
    this.droneNodes = [];
    window.setTimeout(() => {
      for (const n of nodes) {
        try {
          n.stop();
        } catch {
          /* already stopped */
        }
      }
    }, 500);
    this.droneGain = null;
  }

  duck(active: boolean): void {
    if (!this.droneGain || !this.ctx) return;
    this.droneGain.gain.setTargetAtTime(active ? 0.12 : 0.7, this.ctx.currentTime, 0.2);
  }

  private prime(): void {
    if (!this.ctx || this.primed) return;
    this.primed = true;
    const buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.ctx.destination);
    src.start(0);
  }

  private prepare(): Promise<void> {
    if (!this.ctx || this.buffers.boom) return Promise.resolve();
    if (!this.preparing) this.preparing = this.renderAll();
    return this.preparing;
  }

  private async renderAll(): Promise<void> {
    if (!this.ctx) return;
    const rate = this.ctx.sampleRate;
    const kinds = Object.keys(BUFFER_SECONDS) as Sfx[];
    const rendered = await Promise.all(kinds.map((kind) => this.render(kind, rate)));
    kinds.forEach((kind, i) => {
      const buffer = rendered[i];
      if (buffer) this.buffers[kind] = buffer;
    });
    if (!this.noise) this.noise = this.makeNoise(this.ctx, 1);
  }

  private async render(kind: Sfx, sampleRate: number): Promise<AudioBuffer | null> {
    const Ctor =
      window.OfflineAudioContext ||
      (window as typeof window & { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    if (!Ctor) return null;
    try {
      const length = Math.ceil(sampleRate * BUFFER_SECONDS[kind]);
      const offline = new Ctor(1, length, sampleRate);
      this.synthesize(kind, offline, offline.destination, 0);
      return await offline.startRendering();
    } catch {
      return null;
    }
  }

  private synthesize(kind: Sfx, ctx: BaseAudioContext, dest: AudioNode, when: number): void {
    if (kind === "boom") this.boom(ctx, dest, when);
    if (kind === "whoosh") this.whoosh(ctx, dest, when);
    if (kind === "shimmer") this.shimmer(ctx, dest, when);
    if (kind === "chime") this.chime(ctx, dest, when);
    if (kind === "tap") this.tap(ctx, dest, when);
  }

  private boom(ctx: BaseAudioContext, dest: AudioNode, now: number): void {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 1.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.85, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 1.4);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseFor(ctx, 0.45);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(80, now + 0.4);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.35, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(dest);
    src.start(now);
  }

  private whoosh(ctx: BaseAudioContext, dest: AudioNode, now: number): void {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseFor(ctx, 0.55);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 0.22);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.22, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(now);
  }

  private shimmer(ctx: BaseAudioContext, dest: AudioNode, now: number): void {
    [1760, 2340, 3120].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      const g = ctx.createGain();
      const start = now + i * 0.04;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.045, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(g);
      g.connect(dest);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  private chime(ctx: BaseAudioContext, dest: AudioNode, now: number): void {
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    car.frequency.value = 660;
    mod.frequency.value = 220;
    modGain.gain.value = 80;
    mod.connect(modGain);
    modGain.connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
    car.connect(g);
    g.connect(dest);
    car.start(now);
    mod.start(now);
    car.stop(now + 0.72);
    mod.stop(now + 0.72);
  }

  private tap(ctx: BaseAudioContext, dest: AudioNode, now: number): void {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  private noiseFor(ctx: BaseAudioContext, seconds: number): AudioBuffer {
    if (this.noise && ctx === this.ctx && seconds <= this.noise.duration) return this.noise;
    return this.makeNoise(ctx, seconds);
  }

  private makeNoise(ctx: BaseAudioContext, seconds: number): AudioBuffer {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}

export function haptic(ms = 12): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
}
