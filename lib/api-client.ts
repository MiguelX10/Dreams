"use client";

import { appCheckToken, auth } from "@/lib/firebase/client";

/**
 * fetch autenticado hacia nuestra API: agrega el ID token de Firebase y App Check.
 * Nunca manda llaves de proveedores (no existen en el cliente).
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!path.startsWith("/api/")) throw new Error("Solo se permiten rutas internas /api/");
  const user = auth().currentUser;
  if (!user) throw new Error("No hay sesión");

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${await user.getIdToken()}`);
  const ac = await appCheckToken();
  if (ac) headers.set("X-Firebase-AppCheck", ac);

  return fetch(path, { ...init, headers, credentials: "same-origin", cache: "no-store" });
}

export async function apiJson<T>(path: string, init: RequestInit & { body?: string } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  const res = await apiFetch(path, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
  return data;
}
