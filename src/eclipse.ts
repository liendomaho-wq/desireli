const VERT = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_pointer;
uniform float u_scroll;
uniform float u_intensity;
uniform float u_burst;
uniform vec2 u_center;
uniform float u_scale;
uniform float u_alpha;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - u_center * u_res) / (min(u_res.x, u_res.y) * u_scale);
  uv -= (u_pointer - 0.5) * 0.10;
  uv.y += u_scroll * 0.08;

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float swirl = ang + u_time * 0.18 + u_scroll * 1.6 + 0.55 * sin(r * 7.0 - u_time * 0.7);

  float disc = 0.198;
  float n = fbm(vec2(swirl * 2.4, r * 7.0 - u_time * 0.28));
  float n2 = fbm(vec2(swirl * 4.2 + 3.1, r * 11.0 + u_time * 0.15));
  float filaments = pow(smoothstep(0.28, 0.82, n), 1.35);
  float wisps = pow(smoothstep(0.35, 0.9, n2), 1.6);
  float arms = pow(0.5 + 0.5 * sin(swirl * 5.0 + n * 4.0), 2.4);
  float corona = smoothstep(disc - 0.01, disc + 0.025, r) * smoothstep(0.52, 0.22, r);
  float ring = exp(-pow((r - 0.228) * 18.0, 2.0));
  float outer = exp(-pow((r - 0.30) * 6.4, 2.0));

  vec3 gold = vec3(0.96, 0.78, 0.56);
  vec3 copper = vec3(0.90, 0.53, 0.27);
  vec3 hot = vec3(1.0, 0.94, 0.80);
  vec3 col = mix(copper, gold, filaments);
  col = mix(col, hot, ring * 0.8);
  float rays = pow(max(0.0, sin(ang * 14.0 + r * 22.0 - u_time * 1.4 + n * 3.0)), 6.0);
  float body = corona * (0.08 + filaments * 1.9 + wisps * 1.15 + arms * 0.95 + rays * 1.1);
  col *= (body + ring * 0.95 + outer * (0.22 + filaments * 1.15));
  col = min(col, vec3(0.78));

  float discMask = smoothstep(disc - 0.02, disc + 0.012, r);
  col *= discMask;
  col *= smoothstep(1.05, 0.42, r);

  float flare = pow(max(0.0, 1.0 - abs(uv.y) * 18.0), 2.0) * exp(-abs(uv.x) * 1.6) * 0.18;
  col += gold * flare * discMask;

  vec2 p = (u_pointer - 0.5) * vec2(u_res.x / min(u_res.x, u_res.y), u_res.y / min(u_res.x, u_res.y));
  float glow = exp(-length(uv - p * 0.55) * 3.4);
  col += gold * glow * 0.16;

  float burst = u_burst * exp(-r * 3.2) * 1.4;
  col += hot * burst;

  vec3 lit = col * u_intensity;
  if (u_alpha > 0.5) {
    float a = clamp(max(lit.r, max(lit.g, lit.b)) * 1.2, 0.0, 1.0);
    gl_FragColor = vec4(lit, a);
  } else {
    vec3 bg = vec3(0.023, 0.019, 0.016);
    float vig = smoothstep(1.15, 0.25, length(uv * vec2(0.85, 1.0)));
    gl_FragColor = vec4(bg * (0.55 + 0.45 * vig) + lit, 1.0);
  }
}
`;

export class EclipseScene {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private raf = 0;
  private startedAt = performance.now();
  private pointer = { x: 0.5, y: 0.42 };
  private target = { x: 0.5, y: 0.42 };
  private scroll = 0;
  private intensity = 0.15;
  private burst = 0;
  private center = { x: 0.5, y: 0.58 };
  private scale = 1;
  private reduced = false;
  private running = false;
  private fallback2d = false;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private readonly emblem: boolean;

  constructor(canvas: HTMLCanvasElement, mode: "backdrop" | "emblem" = "backdrop") {
    this.canvas = canvas;
    this.emblem = mode === "emblem";
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (this.emblem) {
      this.center = { x: 0.5, y: 0.5 };
      this.pointer = { x: 0.5, y: 0.5 };
      this.target = { x: 0.5, y: 0.5 };
      this.intensity = 0;
    }
  }

  mount(): void {
    const gl = this.canvas.getContext("webgl", {
      alpha: this.emblem,
      premultipliedAlpha: false,
      antialias: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    if (!gl) {
      this.mountFallback();
      return;
    }
    this.gl = gl;
    const vs = this.compile(gl.VERTEX_SHADER, VERT);
    const fs = this.compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      this.mountFallback();
      return;
    }
    const program = gl.createProgram();
    if (!program) {
      this.mountFallback();
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      this.mountFallback();
      return;
    }
    this.program = program;
    if (this.emblem) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const name of ["u_res", "u_time", "u_pointer", "u_scroll", "u_intensity", "u_burst", "u_center", "u_scale", "u_alpha"]) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }
    this.resize();
    window.addEventListener("resize", () => this.resize(), { passive: true });
  }

  setPointer(x: number, y: number): void {
    this.target.x = x;
    this.target.y = y;
  }

  setScroll(v: number): void {
    this.scroll = v;
  }

  setIntensity(v: number): void {
    this.intensity = v;
  }

  pulseBurst(amount = 1): void {
    this.burst = amount;
  }

  setCenter(x: number, yFromTop: number): void {
    this.center.x = x;
    this.center.y = 1 - yFromTop;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.frame();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  clear(): void {
    this.stop();
    const gl = this.gl;
    if (gl) {
      gl.clearColor(0, 0, 0, this.emblem ? 0 : 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    const ctx = this.ctx2d;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.emblem) {
      ctx.fillStyle = "#060504";
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  private frame(): void {
    this.pointer.x += (this.target.x - this.pointer.x) * 0.06;
    this.pointer.y += (this.target.y - this.pointer.y) * 0.06;
    this.burst *= 0.94;
    const t = this.reduced ? 0 : (performance.now() - this.startedAt) / 1000;
    if (this.fallback2d) {
      this.drawFallback(t);
      return;
    }
    const gl = this.gl;
    if (!gl || !this.program) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);
    gl.uniform2f(this.uniforms.u_res, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.uniforms.u_time, t);
    gl.uniform2f(this.uniforms.u_pointer, this.pointer.x, this.pointer.y);
    gl.uniform1f(this.uniforms.u_scroll, this.scroll);
    gl.uniform1f(this.uniforms.u_intensity, this.intensity);
    gl.uniform1f(this.uniforms.u_burst, this.burst);
    gl.uniform2f(this.uniforms.u_center, this.center.x, this.center.y);
    gl.uniform1f(this.uniforms.u_scale, this.scale);
    gl.uniform1f(this.uniforms.u_alpha, this.emblem ? 1 : 0);
    if (this.emblem) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.35 : 1.75);
    if (this.emblem) {
      const span = Math.round(Math.min(window.innerWidth, window.innerHeight) * (window.innerWidth >= 900 ? 0.56 : 0.68));
      this.canvas.style.width = `${span}px`;
      this.canvas.style.height = `${span}px`;
      this.canvas.width = Math.floor(span * dpr);
      this.canvas.height = Math.floor(span * dpr);
      const viewportScale = window.innerWidth >= 900 ? 0.56 : 0.78;
      this.scale = (Math.min(window.innerWidth, window.innerHeight) * viewportScale) / span;
      this.center = { x: 0.5, y: 0.5 };
      return;
    }
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.style.width = `${window.innerWidth}px`;
    this.canvas.style.height = `${window.innerHeight}px`;
    this.scale = window.innerWidth >= 900 ? 0.78 : 1;
  }

  private compile(type: number, src: string): WebGLShader | null {
    const gl = this.gl;
    if (!gl) return null;
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private mountFallback(): void {
    this.fallback2d = true;
    this.ctx2d = this.canvas.getContext("2d");
    this.resize();
    window.addEventListener("resize", () => this.resize(), { passive: true });
  }

  private drawFallback(t: number): void {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!this.emblem) {
      ctx.fillStyle = "#060504";
      ctx.fillRect(0, 0, w, h);
    }
    const cx = w * (this.center.x + (this.pointer.x - 0.5) * 0.06);
    const cy = h * (1 - this.center.y + (this.pointer.y - 0.5) * 0.05);
    const rad = Math.min(w, h) * 0.22;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.15 + this.scroll);
    const g = ctx.createRadialGradient(0, 0, rad * 0.7, 0, 0, rad * 2.1);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.42, `rgba(245,199,142,${0.85 * this.intensity})`);
    g.addColorStop(0.58, `rgba(229,135,70,${0.45 * this.intensity})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (!this.emblem) {
      ctx.fillStyle = "#050403";
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

type Ember = { x: number; y: number; r: number; s: number; a: number; vx: number; vy: number };

export class EmberField {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private embers: Ember[] = [];
  private raf = 0;
  private running = false;
  private reduced: boolean;
  private pointer = { x: 0.5, y: 0.4 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  mount(): void {
    this.resize();
    window.addEventListener("resize", () => this.resize(), { passive: true });
    this.seed();
  }

  setPointer(x: number, y: number): void {
    this.pointer.x = x;
    this.pointer.y = y;
  }

  start(): void {
    if (this.running || this.reduced) {
      this.drawStatic();
      return;
    }
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.frame();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private seed(): void {
    const count = window.innerWidth < 760 ? 28 : 56;
    this.embers = Array.from({ length: count }, () => this.spawn(true));
  }

  private spawn(anywhere: boolean): Ember {
    return {
      x: Math.random(),
      y: anywhere ? Math.random() : 1.05,
      r: 0.6 + Math.random() * 1.8,
      s: 0.15 + Math.random() * 0.55,
      a: 0.15 + Math.random() * 0.55,
      vx: (Math.random() - 0.5) * 0.00035,
      vy: -0.00025 - Math.random() * 0.00045,
    };
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
    this.canvas.style.width = `${window.innerWidth}px`;
    this.canvas.style.height = `${window.innerHeight}px`;
    this.seed();
  }

  private frame(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    const px = this.pointer.x * w;
    const py = this.pointer.y * h;
    for (const e of this.embers) {
      e.x += e.vx + (this.pointer.x - 0.5) * 0.00015;
      e.y += e.vy;
      if (e.y < -0.05 || e.x < -0.05 || e.x > 1.05) Object.assign(e, this.spawn(false));
      const x = e.x * w;
      const y = e.y * h;
      const dx = x - px;
      const dy = y - py;
      const boost = Math.max(0, 1 - Math.hypot(dx, dy) / (w * 0.28));
      ctx.beginPath();
      ctx.fillStyle = `rgba(245, 199, 142, ${e.a + boost * 0.35})`;
      ctx.arc(x, y, e.r * (window.devicePixelRatio > 1 ? 1.2 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawStatic(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}
