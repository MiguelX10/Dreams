"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken, type AppCheck } from "firebase/app-check";

/**
 * Firebase en el navegador. Estas llaves son públicas por diseño: la seguridad
 * la dan las reglas de Firestore/Storage, App Check y la verificación en el servidor.
 *
 * El cliente SOLO usa Auth (y App Check). Los datos del diario se leen/escriben
 * por la API, que los cifra antes de guardarlos (SEG-08).
 */
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let app: FirebaseApp | undefined;
let appCheck: AppCheck | undefined;

export function firebaseApp(): FirebaseApp {
  if (app) return app;
  app = getApps().length ? getApp() : initializeApp(config);

  // App Check con reCAPTCHA Enterprise: demuestra que la petición viene de nuestra app real.
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
  if (siteKey && typeof window !== "undefined") {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }
  return app;
}

export function auth(): Auth {
  return getAuth(firebaseApp());
}

/** Token de App Check para mandar a la API (si está configurado). */
export async function appCheckToken(): Promise<string | null> {
  firebaseApp();
  if (!appCheck) return null;
  try {
    const { token } = await getToken(appCheck, false);
    return token;
  } catch {
    return null;
  }
}
