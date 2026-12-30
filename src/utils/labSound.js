// Sintetizador minimalista via Web Audio API — 100% opt-in (desligado por padrão).
// Zero arquivos MP3 externos; sons ultra-sutis inspirados em design engineering (Linear/Raycast).

const STORAGE_KEY = "ifhub_lab_sound";
const CHANGE_EVENT = "ifhub:sound-change";

let audioCtx = null;

function getContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isLabSoundEnabled() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

export function setLabSoundEnabled(enabled) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // ignora storage bloqueado
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: Boolean(enabled) }));
  }
}

export function toggleLabSound() {
  const next = !isLabSoundEnabled();
  setLabSoundEnabled(next);
  if (next) {
    playTone(587.33, 0.06, 0.045, "sine", 0);
    playTone(880, 0.09, 0.04, "sine", 0.045);
  }
  return next;
}

export function subscribeLabSound(listener) {
  if (typeof window === "undefined") return () => {};
  const handler = () => listener(isLabSoundEnabled());
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

function playTone(freq, duration = 0.06, peakGain = 0.035, type = "sine", delay = 0) {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.015);
}

/** Clique mecânico abafado (filtros, ordenação, alternador de modo) */
export function playTick() {
  if (!isLabSoundEnabled()) return;
  playTone(520, 0.032, 0.028, "triangle");
}

/** Feedback harmônico suave ao curtir / descurtir */
export function playLike(liked) {
  if (!isLabSoundEnabled()) return;
  if (liked) {
    playTone(523.25, 0.075, 0.038, "sine", 0);
    playTone(783.99, 0.11, 0.034, "sine", 0.05);
  } else {
    playTone(392, 0.055, 0.026, "sine", 0);
  }
}

/** Som delicado de folha virando no livro de /sobre */
export function playPageFlip() {
  if (!isLabSoundEnabled()) return;
  const ctx = getContext();
  if (!ctx) return;

  const duration = 0.14;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * 0.45;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.4;
  const now = ctx.currentTime;
  filter.frequency.setValueAtTime(900, now);
  filter.frequency.exponentialRampToValueAtTime(2200, now + duration * 0.65);
  filter.frequency.exponentialRampToValueAtTime(750, now + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.042, now + 0.035);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  noise.start(now);
  noise.stop(now + duration + 0.01);
}

/** Pulso suave e crescente durante cada etapa da roleta "Sortear" */
export function playScanStep(stepIndex = 0) {
  if (!isLabSoundEnabled()) return;
  const baseFreq = 340 + stepIndex * 34;
  playTone(baseFreq, 0.045, 0.025, "triangle");
}

/** Acorde curto e luminoso quando o sorteio trava no vencedor */
export function playWinChime() {
  if (!isLabSoundEnabled()) return;
  playTone(587.33, 0.11, 0.036, "sine", 0);
  playTone(739.99, 0.13, 0.034, "sine", 0.055);
  playTone(880, 0.18, 0.038, "sine", 0.11);
}

/** Confirmação suave para copiar link ou envio concluído */
export function playSuccess() {
  if (!isLabSoundEnabled()) return;
  playTone(659.25, 0.08, 0.032, "sine", 0);
  playTone(987.77, 0.13, 0.034, "sine", 0.06);
}

/** Pulso óptico/magnético ultrassutil ao girar o carrossel orbital */
export function playOrbitStep(intensity = 0) {
  if (!isLabSoundEnabled()) return;
  const clamped = Math.min(1, Math.max(0, intensity));
  const freq = 420 + clamped * 220;
  playTone(freq, 0.028, 0.02 + clamped * 0.012, "triangle", 0);
}

/** Harmônico leve ao abrir o projeto focado no carrossel */
export function playOrbitSelect() {
  if (!isLabSoundEnabled()) return;
  playTone(523.25, 0.06, 0.026, "sine", 0);
  playTone(783.99, 0.1, 0.024, "sine", 0.04);
}
