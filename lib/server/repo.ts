import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { decryptField, decryptList, encryptField, encryptList } from "@/lib/security/crypto";
import type {
  Consentimientos,
  DreamInput,
  EventInput,
  Onboarding,
  PreferenciasVoz,
  Sesion,
  SessionInput,
  Sueno,
  Usuario,
  WbtbConfig,
} from "@/lib/types";
import type { Guion } from "@/lib/ai/script-generator";

/**
 * Acceso a datos (Admin SDK). Todas las funciones reciben el `uid` del token
 * verificado y SOLO tocan documentos bajo `usuarios/{uid}`: no hay forma de
 * pedir datos de otro usuario (anti-IDOR).
 */

const userRef = (uid: string) => db().collection("usuarios").doc(uid);
const dreamsCol = (uid: string) => userRef(uid).collection("suenos");
const sessionsCol = (uid: string) => userRef(uid).collection("sesiones");

/** IDs de documentos: solo caracteres seguros (evita rutas inyectadas como "../"). */
export function assertId(id: string): string {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error("ID inválido");
  return id;
}

export const DEFAULT_CONSENTS: Consentimientos = {
  microfonoEnSesion: false,
  guardarAudio: false,
  mejorarModelo: false,
  avisoSalud: false,
  avisoPrivacidad: false,
};

export const DEFAULT_PREFS: PreferenciasVoz = { voz: "luna", velocidad: 0.9, tono: "calmado", palabraClave: "oneiro" };

// ---------- Usuario ----------

export async function getUsuario(uid: string): Promise<Usuario | null> {
  const snap = await userRef(uid).get();
  if (!snap.exists) return null;
  const d = snap.data()!;
  return {
    nombre: d.nombreCifrado ? decryptField(uid, "usuario:nombre", d.nombreCifrado) : "",
    email: d.email ?? null,
    zonaHoraria: d.zonaHoraria,
    horaDormir: d.horaDormir,
    horaDespertar: d.horaDespertar,
    frecuenciaRecuerdo: d.frecuenciaRecuerdo,
    nivel: d.nivel,
    objetivos: decryptList(uid, "usuario:objetivos", d.objetivosCifrado),
    consentimientos: { ...DEFAULT_CONSENTS, ...(d.consentimientos ?? {}) },
    preferencias: { ...DEFAULT_PREFS, ...(d.preferencias ?? {}) },
    wbtbNochesPorSemana: d.wbtbNochesPorSemana ?? 3,
    creado: (d.creado as Timestamp | undefined)?.toDate().toISOString() ?? "",
  };
}

export async function saveOnboarding(uid: string, email: string | null, o: Onboarding): Promise<void> {
  await userRef(uid).set(
    {
      email,
      nombreCifrado: encryptField(uid, "usuario:nombre", o.nombre),
      objetivosCifrado: encryptList(uid, "usuario:objetivos", o.objetivos),
      zonaHoraria: o.zonaHoraria,
      horaDormir: o.horaDormir,
      horaDespertar: o.horaDespertar,
      frecuenciaRecuerdo: o.frecuenciaRecuerdo,
      nivel: o.nivel,
      onboardingCompleto: true,
      creado: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
}

export async function updateConsents(uid: string, c: Consentimientos): Promise<void> {
  // Se guarda la fecha de cada cambio de consentimiento (trazabilidad LFPDPPP).
  await userRef(uid).set({ consentimientos: c, consentimientosActualizado: FieldValue.serverTimestamp() }, { merge: true });
}

export async function updatePrefs(uid: string, p: PreferenciasVoz, wbtbNoches?: number): Promise<void> {
  await userRef(uid).set({ preferencias: p, ...(wbtbNoches ? { wbtbNochesPorSemana: wbtbNoches } : {}) }, { merge: true });
}

// ---------- Diario ----------

interface DreamExtra {
  titulo: string;
  resumen: string;
  emociones: string[];
  etiquetas: string[];
}

function toDream(uid: string, id: string, d: FirebaseFirestore.DocumentData): Sueno {
  return {
    id,
    fecha: d.fecha,
    titulo: decryptField(uid, "sueno:titulo", d.tituloCifrado),
    texto: decryptField(uid, "sueno:texto", d.textoCifrado),
    resumen: d.resumenCifrado ? decryptField(uid, "sueno:resumen", d.resumenCifrado) : "",
    emociones: decryptList(uid, "sueno:emociones", d.emocionesCifrado),
    etiquetas: decryptList(uid, "sueno:etiquetas", d.etiquetasCifrado),
    esLucido: Boolean(d.esLucido),
    nivelLucidez: d.nivelLucidez ?? null,
    nivelControl: d.nivelControl ?? null,
    creado: (d.creado as Timestamp | undefined)?.toDate().toISOString() ?? "",
  };
}

export async function createDream(uid: string, input: DreamInput, extra: DreamExtra): Promise<string> {
  const ref = dreamsCol(uid).doc();
  await ref.set({
    fecha: input.fecha,
    esLucido: input.esLucido,
    nivelLucidez: input.esLucido ? input.nivelLucidez : null,
    nivelControl: input.esLucido ? input.nivelControl : null,
    textoCifrado: encryptField(uid, "sueno:texto", input.texto),
    tituloCifrado: encryptField(uid, "sueno:titulo", extra.titulo),
    resumenCifrado: encryptField(uid, "sueno:resumen", extra.resumen),
    emocionesCifrado: encryptList(uid, "sueno:emociones", extra.emociones),
    etiquetasCifrado: encryptList(uid, "sueno:etiquetas", extra.etiquetas),
    creado: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export async function listDreams(uid: string, limit = 50): Promise<Sueno[]> {
  const snap = await dreamsCol(uid).orderBy("fecha", "desc").limit(Math.min(limit, 200)).get();
  return snap.docs.map((d) => toDream(uid, d.id, d.data()));
}

export async function getDream(uid: string, id: string): Promise<Sueno | null> {
  const snap = await dreamsCol(uid).doc(assertId(id)).get();
  return snap.exists ? toDream(uid, snap.id, snap.data()!) : null;
}

export async function updateDream(uid: string, id: string, input: DreamInput): Promise<boolean> {
  const ref = dreamsCol(uid).doc(assertId(id));
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.update({
    fecha: input.fecha,
    esLucido: input.esLucido,
    nivelLucidez: input.esLucido ? input.nivelLucidez : null,
    nivelControl: input.esLucido ? input.nivelControl : null,
    textoCifrado: encryptField(uid, "sueno:texto", input.texto),
    ...(input.titulo ? { tituloCifrado: encryptField(uid, "sueno:titulo", input.titulo) } : {}),
    ...(input.etiquetas ? { etiquetasCifrado: encryptList(uid, "sueno:etiquetas", input.etiquetas) } : {}),
    actualizado: FieldValue.serverTimestamp(),
  });
  return true;
}

export async function deleteDream(uid: string, id: string): Promise<boolean> {
  const ref = dreamsCol(uid).doc(assertId(id));
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.delete();
  return true;
}

// ---------- Sesiones ----------

export async function createSession(uid: string, input: SessionInput, guion: Guion, costUsd: number): Promise<string> {
  const ref = sessionsCol(uid).doc();
  await ref.set({
    tecnica: input.tecnica,
    duracionGuionMin: input.duracionMin,
    escuchaActiva: input.escuchaActiva,
    ambiente: input.ambiente,
    wbtb: input.tecnica === "WBTB" ? (input.wbtb ?? null) : null,
    inicio: FieldValue.serverTimestamp(),
    fin: null,
    resultado: "en-curso",
    costoEstimadoUsd: costUsd,
    versionPrompt: guion.version,
    origenGuion: guion.origen,
    guionCifrado: encryptField(uid, "sesion:guion", JSON.stringify({ titulo: guion.titulo, segmentos: guion.segmentos })),
  });
  return ref.id;
}

export async function getSession(
  uid: string,
  id: string,
): Promise<(Sesion & { ambiente: "ninguno" | "ruido-rosa" | "lluvia" | "olas"; wbtb: WbtbConfig | null; guion: Pick<Guion, "titulo" | "segmentos"> }) | null> {
  const snap = await sessionsCol(uid).doc(assertId(id)).get();
  if (!snap.exists) return null;
  const d = snap.data()!;
  return {
    id: snap.id,
    tecnica: d.tecnica,
    inicio: (d.inicio as Timestamp | undefined)?.toDate().toISOString() ?? "",
    fin: (d.fin as Timestamp | null)?.toDate().toISOString() ?? null,
    duracionGuionMin: d.duracionGuionMin,
    escuchaActiva: d.escuchaActiva,
    ambiente: d.ambiente ?? "ninguno",
    wbtb: d.wbtb ?? null,
    resultado: d.resultado,
    costoEstimadoUsd: d.costoEstimadoUsd ?? 0,
    versionPrompt: d.versionPrompt,
    guion: JSON.parse(decryptField(uid, "sesion:guion", d.guionCifrado)),
  };
}

export async function addSessionCost(uid: string, id: string, costUsd: number): Promise<void> {
  if (costUsd <= 0) return;
  await sessionsCol(uid).doc(assertId(id)).update({ costoEstimadoUsd: FieldValue.increment(costUsd) });
}

export async function finishSession(uid: string, id: string, resultado: "completada" | "interrumpida"): Promise<boolean> {
  const ref = sessionsCol(uid).doc(assertId(id));
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.update({ fin: FieldValue.serverTimestamp(), resultado });
  return true;
}

/**
 * Bitácora de eventos (RF-21). El ruido no guarda transcripción. El habla dormida
 * se marca privada y no se usa para personalizar (SEG-03).
 */
export async function addEvent(uid: string, sesionId: string, ev: EventInput): Promise<void> {
  const ref = sessionsCol(uid).doc(assertId(sesionId));
  const guardarTexto = ev.tipo !== "ruido" && ev.transcripcion.length > 0;
  await ref.collection("eventos").add({
    hora: FieldValue.serverTimestamp(),
    tipo: ev.tipo,
    privado: ev.tipo === "habla-dormida",
    transcripcionCifrada: guardarTexto ? encryptField(uid, "evento:transcripcion", ev.transcripcion) : null,
    respuestaCifrada: ev.respuestaIA ? encryptField(uid, "evento:respuesta", ev.respuestaIA) : null,
    latenciaMs: ev.latenciaMs ?? null,
  });
}

/** Sesiones sin descifrar el guion (para estadísticas). */
export async function listSessionsLite(uid: string, tz: string): Promise<{ fecha: string; tecnica: string }[]> {
  const snap = await sessionsCol(uid).orderBy("inicio", "desc").limit(500).select("inicio", "tecnica").get();
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  return snap.docs
    .filter((d) => d.get("inicio"))
    .map((d) => ({ fecha: fmt.format((d.get("inicio") as Timestamp).toDate()), tecnica: d.get("tecnica") as string }));
}

/** Noches con WBTB en los últimos 7 días (BIE-05). */
export async function wbtbNightsLastWeek(uid: string): Promise<number> {
  const since = Timestamp.fromMillis(Date.now() - 7 * 24 * 3600 * 1000);
  const snap = await sessionsCol(uid).where("tecnica", "==", "WBTB").where("inicio", ">=", since).count().get();
  return snap.data().count;
}

// ---------- Métricas agregadas y anónimas (RF-36) ----------

export async function recordMetric(m: { sesiones?: number; costoUsd?: number; latenciaMs?: number; respuestasIndebidas?: number }): Promise<void> {
  const dia = new Date().toISOString().slice(0, 10);
  const inc: Record<string, FieldValue> = {};
  if (m.sesiones) inc.sesiones = FieldValue.increment(m.sesiones);
  if (m.costoUsd) inc.costoUsd = FieldValue.increment(m.costoUsd);
  if (m.respuestasIndebidas) inc.respuestasIndebidas = FieldValue.increment(m.respuestasIndebidas);
  if (m.latenciaMs !== undefined) {
    // Histograma por cubetas, sin datos personales.
    const bucket = m.latenciaMs < 500 ? "lt500" : m.latenciaMs < 1000 ? "lt1000" : m.latenciaMs < 1500 ? "lt1500" : m.latenciaMs < 3000 ? "lt3000" : "ge3000";
    inc[`latencia.${bucket}`] = FieldValue.increment(1);
  }
  if (Object.keys(inc).length) await db().collection("metricas").doc(dia).set(inc, { merge: true });
}

// ---------- Exportar y borrar (RF-04, ARCO) ----------

export async function exportAll(uid: string): Promise<Record<string, unknown>> {
  const perfil = await getUsuario(uid);
  const suenos = await listDreams(uid, 10_000);
  const sesionesSnap = await sessionsCol(uid).orderBy("inicio", "desc").get();
  const sesiones = await Promise.all(
    sesionesSnap.docs.map(async (doc) => {
      const s = await getSession(uid, doc.id);
      const ev = await doc.ref.collection("eventos").orderBy("hora").get();
      return {
        ...s,
        eventos: ev.docs.map((e) => {
          const d = e.data();
          return {
            hora: (d.hora as Timestamp | undefined)?.toDate().toISOString() ?? null,
            tipo: d.tipo,
            privado: d.privado,
            transcripcion: d.transcripcionCifrada ? decryptField(uid, "evento:transcripcion", d.transcripcionCifrada) : null,
            respuestaIA: d.respuestaCifrada ? decryptField(uid, "evento:respuesta", d.respuestaCifrada) : null,
          };
        }),
      };
    }),
  );
  return { exportado: new Date().toISOString(), perfil, suenos, sesiones };
}

/** Borra TODO lo del usuario en Firestore (subcolecciones incluidas) y sus contadores. */
export async function deleteAllData(uid: string): Promise<void> {
  await db().recursiveDelete(userRef(uid));
  await db().collection("limites").doc(uid).delete();
}
