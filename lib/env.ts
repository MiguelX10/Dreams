import "server-only";
import { z } from "zod";

/**
 * Variables de entorno del SERVIDOR, validadas al arrancar.
 * `server-only` hace que el build falle si este módulo se importa desde el cliente,
 * así las llaves nunca llegan al navegador (SEG-09).
 */
const serverSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // URL pública canónica de la app (se usa para validar el Origin en peticiones mutables).
  APP_URL: z.url(),

  // Firebase Admin (cuenta de servicio). La llave privada viene con "\n" escapados.
  FIREBASE_PROJECT_ID: z.string().min(1),
  FIREBASE_CLIENT_EMAIL: z.email(),
  FIREBASE_PRIVATE_KEY: z.string().min(1).transform((k) => k.replace(/\\n/g, "\n")),

  // Llave maestra para cifrar diario y transcripciones (SEG-08): 32 bytes en base64.
  DATA_ENCRYPTION_KEY: z
    .string()
    .refine((k) => Buffer.from(k, "base64").length === 32, "Debe ser 32 bytes en base64"),

  // Proveedores de IA (solo servidor). Ver docs/decisiones.md D-06.
  AI_PROVIDER: z.enum(["gemini", "anthropic"]).default("gemini"),
  SPEECH_PROVIDER: z.enum(["gemini", "openai"]).default("gemini"),
  // free = plan gratuito de Gemini (Google puede usar los datos): solo datos de prueba.
  GEMINI_TIER: z.enum(["free", "paid"]).default("free"),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().default("gemini-3.8-flash"),
  GEMINI_FAST_MODEL: z.string().default("gemini-3.5-flash-lite"),
  GEMINI_TTS_MODEL: z.string().default("gemini-3.8-flash-tts"),
  GEMINI_STT_MODEL: z.string().default("gemini-3.5-transcribe"),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  AI_MODEL: z.string().default("claude-opus-5-5"),
  OPENAI_API_KEY: z.string().min(1).optional(),

  // Límites de abuso y costo (SEG-11).
  VOICE_MINUTES_PER_DAY: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(30),

  // UIDs de administradores separados por coma (RF-35/36). Solo ven métricas agregadas.
  ADMIN_UIDS: z
    .string()
    .default("")
    .transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean)),
});

export type ServerEnv = z.infer<typeof serverSchema>;

/** Exige la llave del proveedor elegido (falla al arrancar, no a media sesión). */
const withProviderKeys = serverSchema.superRefine((e, ctx) => {
  const need = (cond: boolean, key: string) => {
    if (cond) ctx.addIssue({ code: "custom", path: [key], message: "Requerida por el proveedor elegido" });
  };
  need((e.AI_PROVIDER === "gemini" || e.SPEECH_PROVIDER === "gemini") && !e.GEMINI_API_KEY, "GEMINI_API_KEY");
  need(e.AI_PROVIDER === "anthropic" && !e.ANTHROPIC_API_KEY, "ANTHROPIC_API_KEY");
  need(e.SPEECH_PROVIDER === "openai" && !e.OPENAI_API_KEY, "OPENAI_API_KEY");
});

let cached: ServerEnv | null = null;

export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = withProviderKeys.safeParse(process.env);
  if (!parsed.success) {
    // No imprimir valores: solo el nombre de la variable que falla.
    const vars = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Variables de entorno inválidas o faltantes: ${vars}`);
  }
  cached = parsed.data;
  return cached;
}
