import { detectSafety } from "@/lib/safety/calm-protocol";
import type { TipoEvento } from "@/lib/types";

/**
 * Clasificador de intervenciones durante la sesión (RF-19).
 *
 * Capa 1 (local, ~0 ms, sin costo): seguridad, comandos de control y ruido.
 * Capa 2 (LLM, solo si hace falta): preguntas y reportes de estado ambiguos.
 * Así los comandos ("para", "más lento", "repite") responden rápido (RNF-01)
 * y el ruido nunca dispara una respuesta (RNF-04).
 */

export type Comando = "pausar" | "reanudar" | "terminar" | "mas-lento" | "mas-rapido" | "repetir" | "mas-bajo" | "mas-alto";

export interface Clasificacion {
  tipo: TipoEvento;
  comando?: Comando;
  estado?: "no-puedo-dormir" | "estoy-sonando" | "otro";
  confianza: number;
  requiereLLM: boolean;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const COMMANDS: Array<[RegExp, Comando]> = [
  [/\b(mas (lento|despacio)|mas calma|habla (mas )?(lento|despacio)|despacio)\b/, "mas-lento"],
  [/\b(mas rapido|mas aprisa)\b/, "mas-rapido"],
  [/\b(repite|repitelo|otra vez|de nuevo|no escuche)\b/, "repetir"],
  [/\b(mas (bajo|quedito)|baja(le)? (el )?volumen|baja la voz)\b/, "mas-bajo"],
  [/\b(mas (alto|fuerte)|sube(le)? (el )?volumen|no te escucho)\b/, "mas-alto"],
  // Comandos de una palabra: deben ser la frase completa ("para" también es preposición,
  // "ya no" aparece en "ya no puedo dormir").
  [/^(termina|terminar|terminemos|apagate|apaga|ya basta|basta|fin)( la sesion)?$/, "terminar"],
  [/^(continua|sigue|reanuda|adelante)$/, "reanudar"],
  [/^(para|parale|pausa|pausar|espera|alto|callate|silencio)( un momento)?$/, "pausar"],
];

const POLITE = /\b(por favor|porfa|oye|ya)\b/g;

const STATES: Array<[RegExp, NonNullable<Clasificacion["estado"]>]> = [
  [/\b(no puedo dormir|no me duermo|sigo despiert[oa]|no logro dormir|insomnio)\b/, "no-puedo-dormir"],
  [/\b(estoy sonando|estoy en un sueno|me di cuenta|soy lucido|estoy lucid[oa])\b/, "estoy-sonando"],
];

/**
 * @param text transcripción del STT
 * @param sttConfidence confianza promedio del STT (0–1) si el proveedor la da
 * @param wakeWord palabra clave configurable (RF-24). Si se exige, los comandos sin ella se ignoran.
 */
export function classifyLocal(
  text: string,
  opts: { sttConfidence?: number; wakeWord?: string; requireWakeWord?: boolean } = {},
): Clasificacion {
  const t = normalize(text);
  const words = t ? t.split(" ") : [];

  // Ruido: vacío, una sílaba suelta o confianza muy baja del STT.
  if (words.length === 0 || (words.length === 1 && words[0].length <= 2)) {
    return { tipo: "ruido", confianza: 0.95, requiereLLM: false };
  }
  if (opts.sttConfidence !== undefined && opts.sttConfidence < 0.35) {
    return { tipo: "ruido", confianza: 0.8, requiereLLM: false };
  }

  // Seguridad siempre primero (sin palabra clave).
  const safety = detectSafety(text);
  if (safety === "crisis") return { tipo: "crisis", confianza: 0.99, requiereLLM: false };
  if (safety === "panico") return { tipo: "estado", estado: "otro", confianza: 0.95, requiereLLM: false };

  const wake = opts.wakeWord ? normalize(opts.wakeWord) : "";
  const hasWake = wake ? t.includes(wake) : false;
  const body = (hasWake ? t.replace(wake, "") : t).replace(POLITE, " ").replace(/\s+/g, " ").trim();

  if (!opts.requireWakeWord || hasWake) {
    // Los comandos son frases cortas; si es una oración larga probablemente es otra cosa.
    if (body.split(" ").length <= 6) {
      for (const [re, cmd] of COMMANDS) {
        if (re.test(body)) return { tipo: "comando", comando: cmd, confianza: 0.9, requiereLLM: false };
      }
    }
  }

  for (const [re, estado] of STATES) {
    if (re.test(t)) return { tipo: "estado", estado, confianza: 0.85, requiereLLM: false };
  }

  if (/^(que|como|cuando|donde|por que|cuanto|cual|puedo|debo|es normal)\b/.test(t) || text.includes("?")) {
    return { tipo: "pregunta", confianza: 0.75, requiereLLM: true };
  }

  // Habla dormida típica: frases sin sentido, repeticiones o muy largas sin estructura.
  const unique = new Set(words).size / words.length;
  if (words.length >= 3 && unique < 0.5) return { tipo: "habla-dormida", confianza: 0.7, requiereLLM: false };

  // Ambiguo: que decida el LLM (con el contexto de la sesión).
  return { tipo: "habla-dormida", confianza: 0.4, requiereLLM: true };
}
