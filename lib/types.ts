import { z } from "zod";

/**
 * Modelo de datos (SRS §7.2). Los esquemas zod se usan para validar TODO lo que
 * entra por la API: longitudes máximas, enums cerrados y objetos estrictos
 * (rechazan campos extra → evita mass assignment).
 *
 * Firestore:
 *   usuarios/{uid}                       perfil + consentimientos + preferencias
 *   usuarios/{uid}/suenos/{id}           diario (texto cifrado)
 *   usuarios/{uid}/dreamSigns/{id}
 *   usuarios/{uid}/sesiones/{id}
 *   usuarios/{uid}/sesiones/{id}/eventos/{id}   (transcripción cifrada)
 *   usuarios/{uid}/recordatorios/{id}
 *   limites/{uid}                        contadores de rate limit/cuota (solo servidor)
 *   metricas/{dia}                       agregados anónimos (RF-36)
 *   guiones/{tecnica}                    guiones base y prompts versionados (RF-35)
 */

export const TECNICAS = ["MILD", "WBTB", "WILD", "SSILD"] as const;
export const Tecnica = z.enum(TECNICAS);
export type Tecnica = z.infer<typeof Tecnica>;

export const NIVELES = ["principiante", "intermedio", "avanzado"] as const;
export const TONOS = ["calmado", "neutro", "motivador"] as const;
export const VOCES = ["luna", "sol", "brisa"] as const;
export const AMBIENTES = ["ninguno", "ruido-rosa", "lluvia", "olas"] as const;

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Formato HH:MM");
const texto = (max: number) => z.string().trim().max(max);

export const Consentimientos = z.strictObject({
  microfonoEnSesion: z.boolean(),
  guardarAudio: z.boolean(),
  mejorarModelo: z.boolean(),
  avisoSalud: z.boolean(),
  avisoPrivacidad: z.boolean(),
});
export type Consentimientos = z.infer<typeof Consentimientos>;

export const PreferenciasVoz = z.strictObject({
  voz: z.enum(VOCES),
  velocidad: z.number().min(0.6).max(1.2),
  tono: z.enum(TONOS),
  palabraClave: texto(20).regex(/^[\p{L} ]*$/u).default("oneiro"),
});
export type PreferenciasVoz = z.infer<typeof PreferenciasVoz>;

export const Onboarding = z.strictObject({
  nombre: texto(60).min(1),
  zonaHoraria: texto(60).min(1),
  horaDormir: hhmm,
  horaDespertar: hhmm,
  frecuenciaRecuerdo: z.enum(["nunca", "a-veces", "casi-siempre", "siempre"]),
  nivel: z.enum(NIVELES),
  objetivos: z.array(texto(120).min(1)).max(5),
});
export type Onboarding = z.infer<typeof Onboarding>;

export interface Usuario extends Onboarding {
  email: string | null;
  consentimientos: Consentimientos;
  preferencias: PreferenciasVoz;
  wbtbNochesPorSemana: number; // BIE-05, por defecto 3
  creado: string;
}

export const DreamInput = z.strictObject({
  texto: texto(20_000).min(1),
  fecha: z.iso.date(),
  esLucido: z.boolean().default(false),
  nivelLucidez: z.number().int().min(1).max(5).nullable().default(null),
  nivelControl: z.number().int().min(1).max(5).nullable().default(null),
  titulo: texto(120).optional(),
  etiquetas: z.array(texto(40).min(1)).max(30).optional(),
});
export type DreamInput = z.infer<typeof DreamInput>;

export interface Sueno {
  id: string;
  fecha: string;
  titulo: string;
  texto: string;
  resumen: string;
  emociones: string[];
  etiquetas: string[];
  esLucido: boolean;
  nivelLucidez: number | null;
  nivelControl: number | null;
  creado: string;
}

export const TIPOS_EVENTO = ["pregunta", "comando", "estado", "habla-dormida", "ruido", "crisis"] as const;
export const TipoEvento = z.enum(TIPOS_EVENTO);
export type TipoEvento = z.infer<typeof TipoEvento>;

export const WbtbConfig = z.strictObject({
  horaAlarma: hhmm,
  vigiliaMin: z.number().int().min(10).max(30), // RF-27
  siguiente: z.enum(["MILD", "WILD"]), // RF-28
});
export type WbtbConfig = z.infer<typeof WbtbConfig>;

export const SessionInput = z.strictObject({
  tecnica: Tecnica,
  duracionMin: z.number().int().min(5).max(60),
  escuchaActiva: z.boolean(),
  ambiente: z.enum(AMBIENTES),
  wbtb: WbtbConfig.optional(),
});
export type SessionInput = z.infer<typeof SessionInput>;

export interface Sesion {
  id: string;
  tecnica: Tecnica;
  inicio: string;
  fin: string | null;
  duracionGuionMin: number;
  escuchaActiva: boolean;
  resultado: "en-curso" | "completada" | "interrumpida";
  costoEstimadoUsd: number;
  versionPrompt: string;
}

export const EventInput = z.strictObject({
  tipo: TipoEvento,
  transcripcion: texto(2_000).default(""),
  respuestaIA: texto(2_000).default(""),
  latenciaMs: z.number().int().min(0).max(60_000).optional(),
});
export type EventInput = z.infer<typeof EventInput>;
