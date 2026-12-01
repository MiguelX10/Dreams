import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";
import { ref, getBytes, uploadBytes } from "firebase/storage";

// Se ejecuta con: firebase emulators:exec --only firestore,storage "npm --prefix tests/rules test"
let env: RulesTestEnvironment;
// Token de una cuenta de Google (único proveedor permitido, D-05).
const GOOGLE = { firebase: { sign_in_provider: "google.com" as const } };
const as = (uid: string, extra: Record<string, unknown> = {}) => env.authenticatedContext(uid, { ...GOOGLE, ...extra });
const root = resolve(import.meta.dirname, "../..");

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-oneiro",
    firestore: { rules: readFileSync(resolve(root, "firestore.rules"), "utf8") },
    storage: { rules: readFileSync(resolve(root, "storage.rules"), "utf8") },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "usuarios/ana"), { nombre: "Ana" });
    await setDoc(doc(db, "usuarios/ana/suenos/s1"), { textoCifrado: "x" });
    await setDoc(doc(db, "usuarios/ana/sesiones/x1/eventos/e1"), { tipo: "ruido" });
    await setDoc(doc(db, "usuarios/ana/recordatorios/r1"), { activo: true });
    await setDoc(doc(db, "metricas/2026-12-01"), { sesiones: 1 });
    await setDoc(doc(db, "limites/ana"), { n: 1 });
  });
});

describe("Firestore: perfil", () => {
  it("el dueño puede leer su perfil", async () => {
    const db = as("ana").firestore();
    await assertSucceeds(getDoc(doc(db, "usuarios/ana")));
  });
  it("otro usuario NO puede leer el perfil", async () => {
    const db = as("beto").firestore();
    await assertFails(getDoc(doc(db, "usuarios/ana")));
  });
  it("una cuenta que no es de Google NO lee su perfil", async () => {
    const db = env.authenticatedContext("ana", { firebase: { sign_in_provider: "password" as const } }).firestore();
    await assertFails(getDoc(doc(db, "usuarios/ana")));
  });
  it("sin sesión no se lee nada", async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "usuarios/ana")));
  });
  it("nadie lista la colección de usuarios", async () => {
    const db = as("ana").firestore();
    await assertFails(getDocs(collection(db, "usuarios")));
  });
  it("el dueño NO puede escribir directo (solo la API)", async () => {
    const db = as("ana").firestore();
    await assertFails(setDoc(doc(db, "usuarios/ana"), { nombre: "hack" }));
    await assertFails(deleteDoc(doc(db, "usuarios/ana")));
  });
});

describe("Firestore: diario y sesiones (SEG-10)", () => {
  it("ni el dueño lee el diario cifrado desde el cliente", async () => {
    const db = as("ana").firestore();
    await assertFails(getDoc(doc(db, "usuarios/ana/suenos/s1")));
  });
  it("otro usuario no lee el diario", async () => {
    const db = as("beto").firestore();
    await assertFails(getDoc(doc(db, "usuarios/ana/suenos/s1")));
  });
  it("un admin (custom claim) tampoco lee el diario", async () => {
    const db = as("admin", { admin: true }).firestore();
    await assertFails(getDoc(doc(db, "usuarios/ana/suenos/s1")));
    await assertFails(getDoc(doc(db, "usuarios/ana/sesiones/x1/eventos/e1")));
  });
  it("nadie crea sueños directo", async () => {
    const db = as("ana").firestore();
    await assertFails(setDoc(doc(db, "usuarios/ana/suenos/s2"), { texto: "x" }));
  });
});

describe("Firestore: recordatorios", () => {
  it("el dueño los lee y no los escribe", async () => {
    const db = as("ana").firestore();
    await assertSucceeds(getDoc(doc(db, "usuarios/ana/recordatorios/r1")));
    await assertFails(setDoc(doc(db, "usuarios/ana/recordatorios/r2"), { activo: true }));
  });
  it("otro usuario no los lee", async () => {
    const db = as("beto").firestore();
    await assertFails(getDoc(doc(db, "usuarios/ana/recordatorios/r1")));
  });
});

describe("Firestore: colecciones del servidor", () => {
  it("métricas, límites y guiones son inaccesibles", async () => {
    const db = as("ana").firestore();
    await assertFails(getDoc(doc(db, "metricas/2026-12-01")));
    await assertFails(getDoc(doc(db, "limites/ana")));
    await assertFails(setDoc(doc(db, "limites/ana"), { n: 0 }));
    await assertFails(getDoc(doc(db, "guiones/MILD")));
  });
});

describe("Storage", () => {
  it("nadie sube archivos desde el cliente", async () => {
    const st = as("ana").storage();
    await assertFails(uploadBytes(ref(st, "usuarios/ana/audio/a.webm"), new Uint8Array([1])));
  });
  it("otro usuario no descarga audio ajeno", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await uploadBytes(ref(ctx.storage(), "usuarios/ana/audio/a.webm"), new Uint8Array([1]));
    });
    const st = as("beto").storage();
    await assertFails(getBytes(ref(st, "usuarios/ana/audio/a.webm")));
    const own = as("ana").storage();
    await assertSucceeds(getBytes(ref(own, "usuarios/ana/audio/a.webm")));
  });
});
