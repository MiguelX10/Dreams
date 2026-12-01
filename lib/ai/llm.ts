import "server-only";
import type { z } from "zod";
import { env } from "@/lib/env";
import { askAnthropic } from "@/lib/ai/providers/anthropic";
import { askGemini } from "@/lib/ai/providers/gemini";

/**
 * Capa común para el modelo de texto. El resto de la app solo usa `askStructured`,
 * así cambiar de proveedor (AI_PROVIDER=gemini | anthropic) no toca nada más.
 */
export interface StructuredRequest<S extends z.ZodType> {
  system: string;
  prompt: string;
  schema: S;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface StructuredResult<T> {
  data: T;
  costUsd: number;
}

export function askStructured<S extends z.ZodType>(opts: StructuredRequest<S>): Promise<StructuredResult<z.infer<S>>> {
  return env().AI_PROVIDER === "anthropic" ? askAnthropic(opts) : askGemini(opts);
}

/**
 * Empaqueta texto del usuario como DATOS para el prompt (defensa contra prompt injection):
 * se quitan etiquetas que intenten cerrar el bloque y se recorta la longitud.
 */
export function userData(tag: string, value: string, max = 4000): string {
  const clean = value.slice(0, max).replace(/<\/?[a-z_]+>/gi, "");
  return `<${tag}>\n${clean}\n</${tag}>`;
}
