import "server-only";
import { db } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/security/http";

/**
 * Rate limiting y cuotas por usuario (SEG-11), persistidos en Firestore para que
 * funcionen aunque el servidor corra en varias instancias (serverless).
 *
 * - Ventana fija por minuto para todas las peticiones a la API.
 * - Cuotas diarias por tipo de costo: segundos de voz y llamadas al LLM.
 */

export type Bucket = "api" | "llm" | "voz";

export interface LimitState {
  minuto: string;
  peticiones: number;
  dia: string;
  llm: number;
  vozSegundos: number;
}

const LLM_CALLS_PER_DAY = 300;

/** Lógica pura (testeable): calcula el nuevo estado o lanza si se excede. */
export function applyLimit(
  prev: Partial<LimitState> | undefined,
  now: Date,
  cost: { bucket: Bucket; amount?: number },
  limits: { perMinute: number; voiceSecondsPerDay: number; llmPerDay?: number },
): LimitState {
  const minuto = now.toISOString().slice(0, 16);
  const dia = now.toISOString().slice(0, 10);
  const state: LimitState = {
    minuto,
    peticiones: prev?.minuto === minuto ? (prev.peticiones ?? 0) : 0,
    dia,
    llm: prev?.dia === dia ? (prev.llm ?? 0) : 0,
    vozSegundos: prev?.dia === dia ? (prev.vozSegundos ?? 0) : 0,
  };

  state.peticiones += 1;
  if (state.peticiones > limits.perMinute) {
    const retry = 60 - now.getUTCSeconds();
    throw new HttpError(429, "Demasiadas peticiones, intenta en un momento", { "Retry-After": String(retry) });
  }

  if (cost.bucket === "llm") {
    state.llm += cost.amount ?? 1;
    if (state.llm > (limits.llmPerDay ?? LLM_CALLS_PER_DAY)) {
      throw new HttpError(429, "Llegaste al límite diario de IA");
    }
  }
  if (cost.bucket === "voz") {
    state.vozSegundos += cost.amount ?? 0;
    if (state.vozSegundos > limits.voiceSecondsPerDay) {
      throw new HttpError(429, "Llegaste al límite diario de minutos de voz");
    }
  }
  return state;
}

export async function rateLimit(uid: string, bucket: Bucket = "api", amount?: number): Promise<void> {
  const e = env();
  const ref = db().collection("limites").doc(uid);
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const next = applyLimit(snap.data() as Partial<LimitState> | undefined, new Date(), { bucket, amount }, {
      perMinute: e.RATE_LIMIT_PER_MINUTE,
      voiceSecondsPerDay: e.VOICE_MINUTES_PER_DAY * 60,
    });
    tx.set(ref, next);
  });
}
