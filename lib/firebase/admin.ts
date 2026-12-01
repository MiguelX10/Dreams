import "server-only";
import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getAppCheck } from "firebase-admin/app-check";
import { env } from "@/lib/env";

/** Firebase Admin: solo en el servidor (salta las reglas, por eso nunca se expone). */
function adminApp(): App {
  if (getApps().length) return getApp();
  const e = env();
  return initializeApp({
    credential: cert({
      projectId: e.FIREBASE_PROJECT_ID,
      clientEmail: e.FIREBASE_CLIENT_EMAIL,
      privateKey: e.FIREBASE_PRIVATE_KEY,
    }),
  });
}

export const adminAuth = () => getAuth(adminApp());
export const adminAppCheck = () => getAppCheck(adminApp());

// Firestore solo acepta settings() una vez por instancia. La marca se pone en la
// propia instancia (no en una variable del módulo) porque en desarrollo el módulo
// se recarga y la instancia de Firestore sobrevive.
const CONFIGURED = Symbol.for("oneiro.firestore.configured");
type Marked = { [CONFIGURED]?: boolean };

export function db() {
  const firestore = getFirestore(adminApp());
  const marked = firestore as unknown as Marked;
  if (!marked[CONFIGURED]) {
    try {
      firestore.settings({ ignoreUndefinedProperties: true });
    } catch {
      // Ya estaba configurada (por ejemplo, tras recargar el módulo): no es un error.
    }
    marked[CONFIGURED] = true;
  }
  return firestore;
}
