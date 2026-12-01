/**
 * Modo de IA (decisión D-06). Se lee igual en servidor y navegador.
 *
 * - "privado" (por defecto): ningún dato personal sale hacia un proveedor de IA.
 *   La voz y el reconocimiento usan el propio dispositivo; el análisis de sueños y
 *   las respuestas en vivo se hacen en nuestro servidor; Gemini solo recibe datos
 *   genéricos (técnica, duración, nivel) para escribir guiones.
 * - "completo": toda la IA en el proveedor (más natural). En el plan gratuito de
 *   Gemini, Google puede usar y revisar lo enviado: SOLO con datos de prueba.
 */
export type AiMode = "privado" | "completo";

export function aiMode(): AiMode {
  return process.env.NEXT_PUBLIC_AI_MODE === "completo" ? "completo" : "privado";
}

export const isPrivate = () => aiMode() === "privado";
