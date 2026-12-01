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

let dbConfigured = false;
export function db() {
  const firestore = getFirestore(adminApp());
  if (!dbConfigured) {
    firestore.settings({ ignoreUndefinedProperties: true });
    dbConfigured = true;
  }
  return firestore;
}
