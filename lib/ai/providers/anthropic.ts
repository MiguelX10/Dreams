import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { env } from "@/lib/env";
import type { StructuredRequest, StructuredResult } from "@/lib/ai/llm";

/**
 * Proveedor Claude (Anthropic). Se activa con AI_PROVIDER=anthropic.
 * - Salida estructurada validada con zod.
 * - `fallbacks: "default"`: si un clasificador de seguridad rechaza la petición, la API
 *   la reintenta en un modelo de respaldo dentro de la misma llamada.
 */
let client: Anthropic | null = null;
function anthropic(): Anthropic {
  const key = env().ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY no configurada");
  if (!client) client = new Anthropic({ apiKey: key, maxRetries: 2, timeout: 60_000 });
  return client;
}

// Precio por millón de tokens (USD) para estimar costo por sesión (RNF-13).
const PRICE = { input: 4, output: 20 };

export async function askAnthropic<S extends z.ZodType>(opts: StructuredRequest<S>): Promise<StructuredResult<z.infer<S>>> {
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
