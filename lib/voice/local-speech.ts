"use client";

/**
 * Voz y reconocimiento EN EL DISPOSITIVO (modo privado, D-06).
 *
 * - Voz: `speechSynthesis` usa las voces instaladas en el sistema; no hay red.
 * - Reconocimiento: Web Speech API con `processLocally = true` (en el dispositivo).
 *   Si el navegador solo puede reconocer en la nube, NO se usa: el audio no debe salir.
 */

// --- Voz (TTS) ---

let cachedVoice: SpeechSynthesisVoice | null = null;

function pickVoice(): SpeechSynthesisVoice | null {
  // Solo se guarda una voz encontrada: Chrome carga la lista tarde y al principio viene vacía.
  if (cachedVoice) return cachedVoice;
  const voices = typeof speechSynthesis !== "undefined" ? speechSynthesis.getVoices() : [];
  const es = voices.filter((v) => v.lang.toLowerCase().startsWith("es"));
  // Preferir español de México, voces locales (sin red) y las de mejor calidad.
  const score = (v: SpeechSynthesisVoice) =>
    (v.lang.toLowerCase() === "es-mx" ? 4 : v.lang.toLowerCase().startsWith("es-us") ? 3 : 1) +
    (v.localService ? 2 : 0) +
    (/premium|enhanced|natural|paulina|mónica|monica/i.test(v.name) ? 1 : 0);
  cachedVoice = es.sort((a, b) => score(b) - score(a))[0] ?? null;
  return cachedVoice;
}

export function localTtsAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Espera a que el sistema cargue las voces (Chrome puede tardar varios segundos). */
export function warmUpVoices(timeoutMs = 6000): Promise<void> {
  if (!localTtsAvailable()) return Promise.resolve();
  if (speechSynthesis.getVoices().length) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => resolve();
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, timeoutMs);
  });
}

/**
 * Desbloquea la voz del navegador. DEBE llamarse de forma síncrona dentro del toque
 * del usuario (antes de cualquier `await`): Chrome y Safari solo permiten hablar si
 * hubo un gesto reciente. Tras una primera frase, el resto de la sesión queda permitida.
 */
export function primeLocalSpeech(): void {
  if (!localTtsAvailable()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  speechSynthesis.speak(u);
}

let blocked = false;
/** true si el navegador bloqueó la voz (falta de gesto del usuario). */
export const localSpeechBlocked = () => blocked;

/**
 * Dice un texto con la voz del dispositivo. Resuelve "stopped" si se interrumpe
 * (barge-in) y "blocked" si el navegador no permitió hablar.
 */
export function speakLocal(text: string, opts: { volume?: number; rate?: number } = {}): Promise<"ended" | "stopped" | "blocked"> {
  return new Promise((resolve) => {
    if (!localTtsAvailable()) return resolve("ended");
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "es-MX";
    u.volume = Math.min(1, Math.max(0, opts.volume ?? 1));
    u.rate = Math.min(1.2, Math.max(0.5, (opts.rate ?? 1) * 0.85)); // un poco más lento para inducción
    u.pitch = 0.95;
    u.onend = () => {
      blocked = false;
      resolve("ended");
    };
    u.onerror = (e) => {
      if (e.error === "not-allowed") {
        blocked = true;
        return resolve("blocked");
      }
      resolve(e.error === "interrupted" || e.error === "canceled" ? "stopped" : "ended");
    };
    speechSynthesis.speak(u);
  });
}

export function stopLocalSpeech(): void {
  if (localTtsAvailable()) speechSynthesis.cancel();
}

export const isSpeakingLocal = () => localTtsAvailable() && speechSynthesis.speaking;

// --- Reconocimiento (STT) en el dispositivo ---

interface SRResult {
  readonly isFinal: boolean;
  readonly 0: { transcript: string; confidence: number };
}
interface SREvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<SRResult>;
}
interface SR extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
}
interface SRCtor {
  new (): SR;
  available?: (opts: { langs: string[]; processLocally: boolean }) => Promise<"available" | "downloadable" | "downloading" | "unavailable">;
  install?: (opts: { langs: string[]; processLocally: boolean }) => Promise<boolean>;
}

function ctor(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const LANGS = ["es-MX"];

/**
 * ¿Se puede reconocer voz SIN mandar audio fuera del dispositivo?
 * "descargable" significa que el navegador puede bajar el modelo de español una vez.
 */
export async function onDeviceSttStatus(): Promise<"disponible" | "descargable" | "no-disponible"> {
  const C = ctor();
  if (!C?.available) return "no-disponible";
  try {
    const s = await C.available({ langs: LANGS, processLocally: true });
    return s === "available" ? "disponible" : s === "downloadable" || s === "downloading" ? "descargable" : "no-disponible";
  } catch {
    return "no-disponible";
  }
}

/** Descarga el modelo de español para el dispositivo (debe llamarse tras un toque del usuario). */
export async function installOnDeviceStt(): Promise<boolean> {
  const C = ctor();
  if (!C?.install) return false;
  try {
    return await C.install({ langs: LANGS, processLocally: true });
  } catch {
    return false;
  }
}

/** Reconocimiento continuo en el dispositivo; se reinicia solo si el navegador lo corta. */
export class LocalRecognizer {
  private rec: SR | null = null;
  private running = false;

  constructor(
    private handlers: {
      onFinal: (text: string, confidence: number) => void;
      onSpeechStart?: () => void;
      onInterim?: (text: string) => void;
      onError?: (error: string) => void;
    },
  ) {}

  start(): boolean {
    const C = ctor();
    if (!C) return false;
    const rec = new C();
    rec.lang = LANGS[0];
    rec.continuous = true;
    rec.interimResults = Boolean(this.handlers.onInterim);
    rec.processLocally = true; // nunca en la nube
    rec.onspeechstart = () => this.handlers.onSpeechStart?.();
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) this.handlers.onFinal(r[0].transcript.trim(), r[0].confidence);
        else this.handlers.onInterim?.(r[0].transcript);
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "language-not-supported" || e.error === "service-not-allowed") {
        this.running = false;
        this.handlers.onError?.(e.error);
      }
    };
    rec.onend = () => {
      if (this.running) {
        try {
          rec.start();
        } catch {
          /* ya iniciado */
        }
      }
    };
    this.rec = rec;
    this.running = true;
    rec.start();
    return true;
  }

  stop(): void {
    this.running = false;
    this.rec?.abort();
    this.rec = null;
  }
}
