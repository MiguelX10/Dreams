import "server-only";
import type { z } from "zod";
import { askGemini } from "@/lib/ai/providers/gemini";

/**
 * Capa común para el modelo de texto. El resto de la app solo usa `askStructured`,
 * así cambiar de proveedor en el futuro no toca nada más (hoy: Gemini, D-06).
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
  return askGemini(opts);
}

/**
 * Empaqueta texto del usuario como DATOS para el prompt (defensa contra prompt injection).
 * Todos los "<" y ">" se convierten en comillas angulares (‹ ›): así es imposible cerrar
 * el bloque o rearmar una etiqueta, sin importar cómo se anide (CodeQL
 * js/incomplete-multi-character-sanitization). Se recorta la longitud.
 */
export function userData(tag: string, value: string, max = 4000): string {
  const clean = value.slice(0, max).replace(/</g, "‹").replace(/>/g, "›");
  return `<${tag}>\n${clean}\n</${tag}>`;
}
