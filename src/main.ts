import "./styles.css";
import {
  APK_URL,
  apkReady,
  CAPTURAS_CLIENTES,
  FUNDADORES_MOSTRAR_DESDE,
  FUNDADORES_RESERVADOS,
  FUNDADORES_TOTAL,
  PRUEBAS_VIDEOS,
  TESTIMONIOS,
  whatsappHref,
  whatsappShareHref,
  WHATSAPP_DISPLAY,
  WHATSAPP_FOUNDER,
  WHATSAPP_GRATIS,
  WHATSAPP_HELP_MESSAGE,
  WHATSAPP_INSTALL_MESSAGE,
  WHATSAPP_INVITE_MESSAGE,
  WHATSAPP_PREMIUM_MONTHLY,
  WHATSAPP_PREMIUM_WEEKLY,
  WHATSAPP_PREMIUM_YEARLY,
  WHATSAPP_SUPPORT_MESSAGE,
  WHATSAPP_WANT_MESSAGE,
} from "./config";
import { DesireliAudio, haptic } from "./audio";
import { EclipseScene, EmberField } from "./eclipse";

const audio = new DesireliAudio();
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const gate = document.getElementById("sound-gate") as HTMLElement;
const intro = document.getElementById("intro") as HTMLElement;
const introSkip = document.getElementById("intro-skip") as HTMLButtonElement;
const introD = document.getElementById("intro-d") as HTMLElement;
const introWord = document.getElementById("intro-word") as HTMLElement;
const introBurst = document.getElementById("intro-burst") as HTMLElement;
const introFx = document.getElementById("intro-fx") as HTMLCanvasElement;
const soundToggle = document.getElementById("sound-toggle") as HTMLButtonElement;
const topbar = document.getElementById("topbar") as HTMLElement;
const wipe = document.getElementById("wipe") as HTMLElement;
const zoomVeil = document.getElementById("zoom-veil") as HTMLElement;
const eclipseCanvas = document.getElementById("eclipse") as HTMLCanvasElement;
const heroEclipseCanvas = document.getElementById("hero-eclipse") as HTMLCanvasElement;
const emberCanvas = document.getElementById("embers") as HTMLCanvasElement;

const eclipse = new EclipseScene(eclipseCanvas);
const heroEclipse = new EclipseScene(heroEclipseCanvas, "emblem");
const embers = new EmberField(emberCanvas);

let introDone = false;
let lastSection = "inicio";
let introFrame = 0;
let introArmed = false;
let cueEpoch = 0;
let lastSectionCue = 0;
let pendingSection = "";
let pendingFrame = 0;
let scrollTick = 0;

const INTRO_IGNITE_MS = 180;
const INTRO_EMBLEM_MS = 780;
const INTRO_WORD_MS = 1450;
const INTRO_END_MS = 2500;
const SECTION_COOLDOWN_MS = 520;

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}

function splitSlam(el: HTMLElement): void {
  const text = el.textContent ?? "";
  el.textContent = "";
  text.split(/(\s+)/).forEach((part, i) => {
    if (!part) return;
    if (/^\s+$/.test(part)) {
      el.appendChild(document.createTextNode(" "));
      return;
    }
    const span = document.createElement("span");
    span.className = "ch";
    span.style.setProperty("--i", String(i));
    span.textContent = part;
    el.appendChild(span);
  });
}

function setupCopy(): void {
  document.querySelectorAll<HTMLElement>("[data-slam]").forEach(splitSlam);
  document.querySelectorAll<HTMLElement>("[data-stagger]").forEach((el, i) => {
    el.style.setProperty("--i", String(i % 6));
  });

  const apkBtn = $("apk-btn") as HTMLAnchorElement;
  if (apkReady()) {
    apkBtn.href = resolveAssetUrl(APK_URL);
    apkBtn.textContent = "Descargar Desireli";
    apkBtn.classList.remove("is-disabled");
    apkBtn.removeAttribute("aria-disabled");
    apkBtn.setAttribute("download", "");
  }

  bindWhatsApp("whatsapp-btn", "whatsapp-status", WHATSAPP_HELP_MESSAGE, "Escríbenos por WhatsApp");
  bindWhatsApp("install-btn", "install-status", WHATSAPP_INSTALL_MESSAGE, "Pedir la guía por WhatsApp");
  bindWhatsApp("support-btn", "support-status", WHATSAPP_SUPPORT_MESSAGE, "Quiero apoyar a Desireli");
  bindPlanButton("plan-free", WHATSAPP_GRATIS, "Quiero Desireli Gratis");
  bindPlanButton("plan-founder", WHATSAPP_FOUNDER, "Quiero ser Fundador");
  setupPremiumPeriods();
  const invite = document.getElementById("invite-btn") as HTMLAnchorElement | null;
  if (invite) invite.href = whatsappShareHref(WHATSAPP_INVITE_MESSAGE);
  bindPlanButton("sticky-cta", WHATSAPP_WANT_MESSAGE, "Quiero a Desireli");
  const planStatus = document.getElementById("plan-status");
  if (planStatus) {
    planStatus.textContent = whatsappHref(WHATSAPP_PREMIUM_MONTHLY) ? WHATSAPP_DISPLAY : "Número disponible muy pronto";
  }
}

function resolveAssetUrl(url: string): string {
  const value = url.trim();
  if (/^https?:\/\//i.test(value) || value.startsWith(import.meta.env.BASE_URL)) return value;
  return `${import.meta.env.BASE_URL}${value.replace(/^\//, "")}`;
}

function bindPlanButton(btnId: string, message: string, label: string): void {
  const btn = $(btnId) as HTMLAnchorElement;
  const href = whatsappHref(message);
  btn.textContent = label;
  if (href) {
    btn.href = href;
    btn.target = "_blank";
    btn.rel = "noopener noreferrer";
  } else {
    btn.href = "#planes";
    btn.setAttribute("aria-disabled", "true");
    btn.classList.add("is-disabled");
  }
}

function bindWhatsApp(btnId: string, statusId: string, message: string, label: string): void {
  const btn = $(btnId) as HTMLAnchorElement;
  const status = $(statusId);
  const href = whatsappHref(message);
  btn.textContent = label;
  if (href) {
    btn.href = href;
    btn.target = "_blank";
    btn.rel = "noopener noreferrer";
    status.textContent = WHATSAPP_DISPLAY;
  } else {
    btn.href = "#contacto";
    btn.setAttribute("aria-disabled", "true");
    btn.classList.add("is-disabled");
    status.textContent = "Número disponible muy pronto";
  }
}

function setSoundUi(on: boolean): void {
  soundToggle.setAttribute("aria-pressed", on ? "true" : "false");
  soundToggle.setAttribute("aria-label", on ? "Silenciar sonido" : "Activar sonido");
}

async function enter(withSound: boolean): Promise<void> {
  haptic(16);
  const unlocking = audio.unlock(withSound);
  await unlocking;
  if (withSound) await audio.readyForPlayback();
  gate.hidden = true;
  soundToggle.hidden = false;
  setSoundUi(withSound);
  if (reduced) {
    finishIntro();
    return;
  }
  playIntro();
}

function afterOutputDelay(run: () => void): void {
  const delay = audio.outputDelayMs();
  const epoch = cueEpoch;
  if (delay <= 0) {
    run();
    return;
  }
  const target = performance.now() + delay;
  const step = (now: number) => {
    if (epoch !== cueEpoch) return;
    if (now >= target) run();
    else requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function playIntro(): void {
  intro.hidden = false;
  document.body.classList.add("is-locked");
  introArmed = true;
  const ctx = introFx.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.15 : 1.5);
  introFx.width = Math.floor(window.innerWidth * dpr);
  introFx.height = Math.floor(window.innerHeight * dpr);
  const particles: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
  let shock = 0;
  let running = true;
  let lit = false;
  let boomed = false;
  let emblemIn = false;
  let wordIn = false;
  const t0 = performance.now();

  const igniteVisual = () => {
    if (!introArmed || lit) return;
    lit = true;
    intro.classList.add("is-lit");
    introBurst.classList.add("is-on");
    eclipse.setIntensity(1);
    eclipse.pulseBurst(1.2);
    heroEclipse.pulseBurst(1.2);
    haptic(28);
  };

  const draw = (now: number) => {
    if (!running || !ctx) return;
    const t = now - t0;
    const syncDelay = audio.outputDelayMs();
    if (!boomed && t >= INTRO_IGNITE_MS) {
      boomed = true;
      audio.play("boom");
      if (syncDelay <= 0) igniteVisual();
      else afterOutputDelay(igniteVisual);
    }
    if (!emblemIn && t >= INTRO_EMBLEM_MS + syncDelay) {
      emblemIn = true;
      introD.classList.add("is-in");
    }
    if (!wordIn && t >= INTRO_WORD_MS) {
      wordIn = true;
      audio.play("shimmer");
      const showWord = () => {
        if (introArmed) introWord.classList.add("is-in");
      };
      if (syncDelay <= 0) showWord();
      else afterOutputDelay(showWord);
    }
    if (t >= INTRO_END_MS + syncDelay) {
      running = false;
      finishIntro();
      return;
    }

    ctx.clearRect(0, 0, introFx.width, introFx.height);
    const cx = introFx.width / 2;
    const cy = introFx.height * 0.42;
    const flashAt = INTRO_IGNITE_MS + audio.outputDelayMs();
    if (t > flashAt) {
      const ignite = Math.min(1, (t - flashAt) / 500);
      const rad = Math.min(introFx.width, introFx.height) * (0.16 + ignite * 0.06);
      const glow = ctx.createRadialGradient(cx, cy, rad * 0.72, cx, cy, rad * 1.85);
      glow.addColorStop(0, "rgba(0,0,0,0)");
      glow.addColorStop(0.42, `rgba(255, 226, 176, ${0.55 * ignite})`);
      glow.addColorStop(0.58, `rgba(229, 135, 70, ${0.38 * ignite})`);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.0012);
      ctx.strokeStyle = `rgba(245, 199, 142, ${0.35 * ignite})`;
      ctx.lineWidth = 1.2 * dpr;
      for (let i = 0; i < 18; i++) {
        const a = (Math.PI * 2 * i) / 18;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rad * 0.95, Math.sin(a) * rad * 0.95);
        ctx.quadraticCurveTo(
          Math.cos(a + 0.4) * rad * 1.35,
          Math.sin(a + 0.4) * rad * 1.35,
          Math.cos(a + 0.15) * rad * 1.7,
          Math.sin(a + 0.15) * rad * 1.7,
        );
        ctx.stroke();
      }
      ctx.restore();
    }
    if (t > flashAt && shock < 1) shock = Math.min(1, (t - flashAt) / 700);
    if (shock > 0) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(245,199,142,${1 - shock})`;
      ctx.lineWidth = 3 * dpr;
      ctx.arc(cx, cy, shock * Math.min(introFx.width, introFx.height) * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle = `rgba(229,135,70,${0.7 * (1 - shock)})`;
      ctx.lineWidth = 10 * dpr;
      ctx.arc(cx, cy, shock * Math.min(introFx.width, introFx.height) * 0.42, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (t > flashAt + 40 && t < flashAt + 100 && particles.length === 0) {
      const count = window.innerWidth < 760 ? 28 : 46;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count;
        const sp = 1.2 + Math.random() * 3.4;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp * dpr,
          vy: Math.sin(a) * sp * dpr,
          life: 1,
        });
      }
    }
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.018;
      if (p.life <= 0) continue;
      ctx.fillStyle = `rgba(255, 226, 176, ${p.life})`;
      ctx.fillRect(p.x, p.y, 2.2 * dpr, 2.2 * dpr);
    }
    if (t > flashAt + 80) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = `rgba(255, 236, 200, ${Math.max(0, 0.55 - (t - flashAt - 80) / 900)})`;
      ctx.lineWidth = 1.4 * dpr;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * i) / 4 + t * 0.0004;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.lineTo(Math.cos(a) * introFx.width, Math.sin(a) * introFx.width);
        ctx.stroke();
      }
      ctx.restore();
    }
    introFrame = requestAnimationFrame(draw);
  };

  introFrame = requestAnimationFrame(draw);

  const skip = () => {
    running = false;
    introArmed = false;
    cueEpoch += 1;
    cancelAnimationFrame(introFrame);
    finishIntro();
  };
  introSkip.addEventListener("click", skip, { once: true });
  intro.addEventListener(
    "click",
    (ev) => {
      if ((ev.target as HTMLElement).id === "intro-skip") return;
      skip();
    },
    { once: true },
  );
}

function finishIntro(): void {
  if (introDone) return;
  introDone = true;
  introArmed = false;
  cancelAnimationFrame(introFrame);
  intro.hidden = true;
  document.body.classList.remove("is-locked");
  document.body.classList.add("is-ready");
  topbar.hidden = false;
  eclipse.setIntensity(0);
  eclipse.clear();
  heroEclipse.setIntensity(1);
  document.querySelector(".hero-title")?.classList.add("is-in");
}

function setupVideo(): void {
  const video = $("launch-video") as HTMLVideoElement;
  const playBtn = $("play-video") as HTMLButtonElement;
  const shell = video.parentElement as HTMLElement;

  const load = () => {
    if (!video.src && video.dataset.src) {
      video.src = video.dataset.src;
      video.load();
    }
  };

  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        load();
        io.disconnect();
      }
    },
    { rootMargin: "200px" },
  );
  io.observe(shell);

  const toggle = async () => {
    load();
    if (video.paused) {
      audio.duck(true);
      try {
        await video.play();
        playBtn.classList.add("is-hidden");
      } catch {
        playBtn.classList.remove("is-hidden");
      }
    } else {
      video.pause();
      playBtn.classList.remove("is-hidden");
      audio.duck(false);
    }
  };

  const press = () => {
    haptic(10);
  };
  playBtn.addEventListener("pointerdown", press);
  video.addEventListener("pointerdown", press);
  playBtn.addEventListener("click", () => void toggle());
  video.addEventListener("click", () => void toggle());
  video.addEventListener("ended", () => {
    playBtn.classList.remove("is-hidden");
    audio.duck(false);
  });
  video.addEventListener("pause", () => {
    if (!video.ended) playBtn.classList.remove("is-hidden");
  });
}

function setupScroll(): void {
  const sections = [...document.querySelectorAll<HTMLElement>("main section")];
  const phones = [...document.querySelectorAll<HTMLElement>(".device-3d")];
  const player = document.querySelector<HTMLElement>(".phone-shell");

  const onScroll = () => {
    const max = Math.max(1, document.body.scrollHeight - window.innerHeight);
    const p = window.scrollY / max;
    eclipse.setScroll(p);
    eclipse.setCenter(0.5, 0.42);
    eclipse.setIntensity(introDone ? 0 : 0.16);
    heroEclipse.setIntensity(introDone ? 1 : 0);

    const sys = document.getElementById("sistemas");
    if (sys) {
      const rect = sys.getBoundingClientRect();
      const local = 1 - Math.min(1, Math.max(0, rect.top / window.innerHeight));
      phones.forEach((el, i) => {
        const dir = i === 0 ? -1 : 1;
        el.style.transform = `rotateY(${dir * (16 - local * 22)}deg) rotateX(${8 - local * 6}deg)`;
      });
    }
    if (player) {
      const rect = player.getBoundingClientRect();
      const local = 1 - Math.min(1, Math.max(0, rect.top / window.innerHeight));
      player.style.transform = `rotateX(${8 - local * 8}deg) rotateY(${-8 + local * 10}deg)`;
    }
  };

  const requestScroll = () => {
    if (scrollTick) return;
    scrollTick = requestAnimationFrame(() => {
      scrollTick = 0;
      onScroll();
    });
  };
  window.addEventListener(
    "scroll",
    () => {
      requestScroll();
    },
    { passive: true },
  );
  onScroll();

  const reveal = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).classList.add("is-in");
      }
    },
    { threshold: 0.22, rootMargin: "0px 0px -8% 0px" },
  );
  document.querySelectorAll("[data-slam], [data-stagger]").forEach((el) => reveal.observe(el));

  const restart = (el: HTMLElement) => {
    el.classList.remove("is-on");
    el.getBoundingClientRect();
    el.classList.add("is-on");
  };

  const playSectionCue = (id: string) => {
    lastSectionCue = performance.now();
    if (reduced) return;
    audio.play("whoosh");
    afterOutputDelay(() => {
      if (lastSection !== id) return;
      restart(wipe);
      if (id === "conoce") {
        restart(zoomVeil);
        eclipse.pulseBurst(0.8);
        heroEclipse.pulseBurst(0.45);
      }
    });
  };

  const queueSectionCue = (id: string) => {
    const wait = SECTION_COOLDOWN_MS - (performance.now() - lastSectionCue);
    if (wait <= 0) {
      pendingSection = "";
      playSectionCue(id);
      return;
    }
    pendingSection = id;
    if (pendingFrame) return;
    const release = () => {
      const left = SECTION_COOLDOWN_MS - (performance.now() - lastSectionCue);
      if (left > 0) {
        pendingFrame = requestAnimationFrame(release);
        return;
      }
      pendingFrame = 0;
      const next = pendingSection;
      pendingSection = "";
      if (next && next === lastSection) playSectionCue(next);
    };
    pendingFrame = requestAnimationFrame(release);
  };

  const seen = new Set<string>(["inicio"]);
  const sectionIo = new IntersectionObserver(
    (entries) => {
      const arrived: string[] = [];
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).id;
        if (!id) continue;
        if (!entry.isIntersecting) {
          seen.delete(id);
          if (pendingSection === id) pendingSection = "";
          continue;
        }
        if (seen.has(id)) continue;
        seen.add(id);
        arrived.push(id);
      }
      const id = arrived[arrived.length - 1];
      if (!id) return;
      lastSection = id;
      if (!introDone || id === "inicio" || reduced) return;
      queueSectionCue(id);
    },
    { rootMargin: "0px 0px -42% 0px", threshold: 0 },
  );
  sections.forEach((s) => sectionIo.observe(s));

  const counts = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        const target = Number(el.dataset.count || "0");
        animateCount(el, target);
        counts.unobserve(el);
      }
    },
    { threshold: 0.6 },
  );
  document.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => counts.observe(el));
}

function animateCount(el: HTMLElement, target: number): void {
  if (reduced) {
    el.textContent = String(target);
    return;
  }
  const start = performance.now();
  const dur = 900;
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = String(Math.round(target * eased));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function setupPointer(): void {
  if (reduced) return;
  const move = (x: number, y: number) => {
    const nx = x / window.innerWidth;
    const ny = y / window.innerHeight;
    eclipse.setPointer(nx, ny);
    heroEclipse.setPointer(nx, ny);
    embers.setPointer(nx, ny);
  };
  window.addEventListener(
    "pointermove",
    (e) => {
      move(e.clientX, e.clientY);
    },
    { passive: true },
  );
  window.addEventListener(
    "touchmove",
    (e) => {
      const t = e.touches[0];
      if (t) move(t.clientX, t.clientY);
    },
    { passive: true },
  );
}

let tiltStarted = false;

function startTilt(): void {
  if (tiltStarted || reduced) return;
  tiltStarted = true;
  let tiltTick = 0;
  let beta = 45;
  let gamma = 0;
  window.addEventListener(
    "deviceorientation",
    (event) => {
      if (event.beta == null || event.gamma == null) return;
      beta = event.beta;
      gamma = event.gamma;
      if (tiltTick) return;
      tiltTick = requestAnimationFrame(() => {
        tiltTick = 0;
        const nx = Math.min(0.82, Math.max(0.18, 0.5 + gamma / 80));
        const ny = Math.min(0.82, Math.max(0.18, 0.5 + (beta - 45) / 80));
        eclipse.setPointer(nx, ny);
        heroEclipse.setPointer(nx, ny);
        embers.setPointer(nx, ny);
      });
    },
    { passive: true },
  );
}

function askTilt(): void {
  if (reduced || tiltStarted) return;
  const Orientation = window.DeviceOrientationEvent as
    | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> })
    | undefined;
  if (!Orientation) return;
  if (typeof Orientation.requestPermission === "function") {
    void Orientation.requestPermission()
      .then((state) => {
        if (state === "granted") startTilt();
      })
      .catch(() => undefined);
    return;
  }
  startTilt();
}

function setupDemo(): void {
  const phone = document.getElementById("demo-phone");
  if (!phone) return;
  const steps = ["is-voice", "is-reply", "is-card"] as const;
  if (reduced) {
    phone.classList.add(...steps);
    return;
  }
  let timers: number[] = [];
  let running = false;
  const clear = () => {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
  };
  const cycle = () => {
    clear();
    phone.classList.remove(...steps);
    timers.push(window.setTimeout(() => phone.classList.add("is-voice"), 280));
    timers.push(window.setTimeout(() => phone.classList.add("is-reply"), 1700));
    timers.push(window.setTimeout(() => phone.classList.add("is-card"), 3100));
    timers.push(window.setTimeout(cycle, 6200));
  };
  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((entry) => entry.isIntersecting);
      if (visible && !running) {
        running = true;
        cycle();
      } else if (!visible && running) {
        running = false;
        clear();
        phone.classList.remove(...steps);
      }
    },
    { threshold: 0.35 },
  );
  io.observe(phone);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    if (ch === "&") return "&amp;";
    if (ch === "<") return "&lt;";
    if (ch === ">") return "&gt;";
    if (ch === '"') return "&quot;";
    return "&#39;";
  });
}

const PREMIUM_PERIODS = {
  semanal: { price: "$3", unit: "a la semana", note: "Semanal · $3", message: WHATSAPP_PREMIUM_WEEKLY, label: "Elegir Premium semanal" },
  mensual: { price: "$5", unit: "al mes", note: "Mensual · $5", message: WHATSAPP_PREMIUM_MONTHLY, label: "Elegir Premium mensual" },
  anual: { price: "$45", unit: "al año", note: "Anual · ahorras $15", message: WHATSAPP_PREMIUM_YEARLY, label: "Elegir Premium anual" },
} as const;

type PremiumPeriod = keyof typeof PREMIUM_PERIODS;

function setupPremiumPeriods(): void {
  const price = document.getElementById("premium-price");
  const note = document.getElementById("premium-note");
  const tabs = [...document.querySelectorAll<HTMLButtonElement>(".period-tab")];
  const apply = (period: PremiumPeriod) => {
    const choice = PREMIUM_PERIODS[period];
    if (price) price.innerHTML = `<span>${choice.price}</span> ${choice.unit}`;
    if (note) note.textContent = choice.note;
    bindPlanButton("plan-premium", choice.message, choice.label);
    tabs.forEach((tab) => {
      const on = tab.dataset.period === period;
      tab.classList.toggle("is-on", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
    });
  };
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const period = tab.dataset.period;
      if (period === "semanal" || period === "mensual" || period === "anual") apply(period);
    });
  });
  apply("mensual");
}

function setupProof(): void {
  const section = document.getElementById("accion");
  const videos = document.getElementById("proof-videos");
  const shots = document.getElementById("proof-shots");
  if (!section || !videos || !shots) return;
  if (PRUEBAS_VIDEOS.length === 0 && CAPTURAS_CLIENTES.length === 0) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  videos.innerHTML = PRUEBAS_VIDEOS.map(
    (item) =>
      `<a class="glass-card proof-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.titulo)}</a>`,
  ).join("");
  shots.innerHTML = CAPTURAS_CLIENTES.map(
    (item) =>
      `<figure class="glass-card"><img src="${escapeHtml(resolveAssetUrl(item.src))}" alt="${escapeHtml(item.alt)}" loading="lazy" width="280" height="500" /></figure>`,
  ).join("");
}

function setupFounders(): void {
  const reserved = Math.max(0, Math.min(FUNDADORES_TOTAL, Math.round(FUNDADORES_RESERVADOS)));
  const count = document.getElementById("founder-count");
  const bar = document.getElementById("founder-bar");
  const track = document.getElementById("founder-track");
  const meter = document.getElementById("founder-meter");
  const limited = document.getElementById("founder-limited");
  const progress = document.getElementById("founder-progress");
  const showCount = reserved >= FUNDADORES_MOSTRAR_DESDE;
  if (limited) limited.hidden = showCount;
  if (progress) progress.hidden = !showCount;
  if (track) {
    track.setAttribute("aria-valuenow", String(reserved));
    track.setAttribute("aria-valuemax", String(FUNDADORES_TOTAL));
  }
  if (showCount && count && bar && meter) {
    const reveal = () => {
      animateCount(count, reserved);
      bar.style.setProperty("--p", String(reserved / FUNDADORES_TOTAL));
      bar.classList.add("is-in");
    };
    if (reduced) reveal();
    else {
      const io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          reveal();
          io.disconnect();
        },
        { threshold: 0.5 },
      );
      io.observe(meter);
    }
  }

  const slot = document.getElementById("testimonials");
  if (!slot || TESTIMONIOS.length === 0) return;
  slot.hidden = false;
  slot.innerHTML = TESTIMONIOS.map(
    (item) =>
      `<blockquote class="glass-card"><p>${escapeHtml(item.texto)}</p><footer>${escapeHtml(item.nombre)}</footer></blockquote>`,
  ).join("");
}

function setupStickyCta(): void {
  const cta = document.getElementById("sticky-cta");
  const hero = document.getElementById("inicio");
  const footer = document.querySelector("footer");
  if (!cta || !hero || !footer) return;
  let pastHero = false;
  let nearEnd = false;
  const sync = () => {
    const show = pastHero && !nearEnd && window.matchMedia("(max-width: 899px)").matches;
    cta.hidden = !show;
    cta.classList.toggle("is-on", show);
  };
  new IntersectionObserver(
    ([entry]) => {
      pastHero = !entry.isIntersecting;
      sync();
    },
    { threshold: 0.2 },
  ).observe(hero);
  new IntersectionObserver(
    ([entry]) => {
      nearEnd = entry.isIntersecting;
      sync();
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.01 },
  ).observe(footer);
  window.addEventListener("resize", sync, { passive: true });
}

function boot(): void {
  document.body.classList.add("is-locked");
  setupCopy();
  eclipse.mount();
  heroEclipse.mount();
  embers.mount();
  eclipse.start();
  heroEclipse.start();
  embers.start();
  setupPointer();
  setupVideo();
  setupScroll();
  setupDemo();
  setupFounders();
  setupProof();
  setupStickyCta();

  $("enter-sound").addEventListener("pointerdown", () => {
    void audio.unlock(true);
  });
  $("enter-sound").addEventListener("click", () => {
    askTilt();
    void enter(true);
  });
  $("enter-silent").addEventListener("click", () => {
    askTilt();
    void enter(false);
  });
  soundToggle.addEventListener("pointerdown", () => {
    if (soundToggle.getAttribute("aria-pressed") !== "true") void audio.unlock(true);
  });
  soundToggle.addEventListener("click", () => {
    const next = soundToggle.getAttribute("aria-pressed") !== "true";
    if (next && !audio.enabled) {
      void audio.unlock(true).then(() => {
        audio.setEnabled(true);
        setSoundUi(true);
      });
      return;
    }
    audio.setEnabled(next);
    setSoundUi(next);
    haptic(10);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && audio.enabled) void audio.unlock(true);
  });

  $("enter-sound").focus();
}

boot();
