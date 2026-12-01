import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { env } from "@/lib/env";

/**
 * Cliente de Claude (solo servidor, SEG-09).
 * - Salida estructurada validada con zod: el modelo no puede devolver campos inesperados.
 * - `fallbacks: "default"`: si un clasificador de seguridad rechaza la petición, la API
 *   la reintenta en un modelo de respaldo dentro de la misma llamada.
 */
let client: Anthropic | null = null;
function anthropic(): Anthropic {
  if (!client) client = new Anthropic({ apiKey: env().ANTHROPIC_API_KEY, maxRetries: 2, timeout: 60_000 });
  return client;
}

// Precio por millón de tokens (USD) para estimar costo por sesión (RNF-13).
const PRICE = { input: 4, output: 20 };

export interface StructuredResult<T> {
  data: T;
  costUsd: number;
}

export async function askStructured<S extends z.ZodType>(opts: {
  system: string;
  prompt: string;
  schema: S;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
  signal?: AbortSignal;
}): Promise<StructuredResult<z.infer<S>>> {
  const res = await anthropic().beta.messages.parse(
    {
      model: env().AI_MODEL,
      max_tokens: opts.maxTokens ?? 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: opts.prompt }],
      output_config: { effort: opts.effort ?? "low", format: betaZodOutputFormat(opts.schema) },
    },
    { signal: opts.signal },
  );

  if (res.stop_reason === "refusal") throw new Error("El modelo rechazó la petición");
  if (res.stop_reason === "max_tokens") throw new Error("Respuesta truncada");
  if (res.parsed_output == null) throw new Error("Respuesta sin formato válido");

  const u = res.usage;
  const input = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * 0.1;
  const costUsd = (input * PRICE.input + (u.output_tokens ?? 0) * PRICE.output) / 1_000_000;
  return { data: res.parsed_output as z.infer<S>, costUsd };
}

/**
 * Empaqueta texto del usuario como DATOS para el prompt (defensa contra prompt injection):
 * se escapan los delimitadores y se recorta la longitud.
 */
export function userData(tag: string, value: string, max = 4000): string {
  const clean = value.slice(0, max).replace(/<\/?[a-z_]+>/gi, "");
  return `<${tag}>\n${clean}\n</${tag}>`;
}
