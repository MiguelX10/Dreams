import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { env } from "@/lib/env";
import type { StructuredRequest, StructuredResult } from "@/lib/ai/llm";

/**
 * Proveedor Gemini (Google), único proveedor de IA de Oneiro (D-06).
 *
 * PRIVACIDAD: en el plan GRATUITO, Google puede usar lo enviado para mejorar sus
 * productos y personas pueden revisarlo. Úsalo solo con datos de prueba. Con
 * facturación activa (plan de pago) Google no usa los datos (ver docs/decisiones.md D-06).
 */
let client: GoogleGenAI | null = null;
export function gemini(): GoogleGenAI {
  const key = env().GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY no configurada");
  if (!client) client = new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: "v1beta" } });
  return client;
}

// Precios del plan de pago por millón de tokens (USD), solo para estimar (RNF-13).
const PRICE = { input: 0.1, output: 0.4 };

export async function askGemini<S extends z.ZodType>(opts: StructuredRequest<S>): Promise<StructuredResult<z.infer<S>>> {
  const e = env();
  // Respuestas en vivo (esfuerzo bajo) usan el modelo rápido para cuidar la latencia (RNF-01).
  const model = opts.effort === "low" ? e.GEMINI_FAST_MODEL : e.GEMINI_MODEL;

  const call = (m: string) =>
    gemini().interactions.create(
      {
        model: m,
        system_instruction: opts.system,
        input: opts.prompt,
        response_format: { type: "text", mime_type: "application/json", schema: z.toJSONSchema(opts.schema) },
        generation_config: { max_output_tokens: opts.maxTokens ?? 4000, temperature: 0.7 },
      },
      { signal: opts.signal },
    );

  let interaction;
  try {
    interaction = await call(model);
  } catch (err) {
    // Saturación (503) o límite del plan gratuito (429): reintento con el modelo rápido.
    const status = (err as { status?: number }).status;
    if ((status === 503 || status === 429) && model !== e.GEMINI_FAST_MODEL) interaction = await call(e.GEMINI_FAST_MODEL);
    else throw err;
  }

  const text = interaction.output_text;
  if (!text) throw new Error("Respuesta vacía del modelo");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("Respuesta sin formato válido");
  }
  // Gemini no aplica longitudes máximas del esquema: zod las valida aquí.
  const parsed = opts.schema.safeParse(json);
  if (!parsed.success) throw new Error("Respuesta fuera del esquema");

  const usage = (interaction as { usage?: { total_input_tokens?: number; total_output_tokens?: number } }).usage;
  const costUsd = e.GEMINI_TIER === "free" ? 0 : ((usage?.total_input_tokens ?? 0) * PRICE.input + (usage?.total_output_tokens ?? 0) * PRICE.output) / 1_000_000;
  return { data: parsed.data as z.infer<S>, costUsd };
}
