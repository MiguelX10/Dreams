import "server-only";
import { randomUUID } from "node:crypto";
import { getStorage } from "firebase-admin/storage";
import { getApp } from "firebase-admin/app";
import { db } from "@/lib/firebase/admin";

/**
 * Audio crudo SOLO con opt-in (SEG-02). Se sube con el Admin SDK a
 * usuarios/{uid}/audio/ (las reglas impiden que el cliente escriba ahí).
 */
function bucket() {
  db(); // asegura que la app de Admin esté inicializada
  const name = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!name) throw new Error("Bucket no configurado");
  return getStorage(getApp()).bucket(name);
}

const EXT: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav" };

export async function saveAudioOptIn(uid: string, bytes: Uint8Array, type: string): Promise<string> {
  const path = `usuarios/${uid}/audio/${randomUUID()}.${EXT[type] ?? "bin"}`;
  await bucket().file(path).save(Buffer.from(bytes), {
    contentType: type,
    resumable: false,
    metadata: { cacheControl: "private, no-store" },
  });
  return path;
}

export async function deleteAllAudio(uid: string): Promise<void> {
  await bucket().deleteFiles({ prefix: `usuarios/${uid}/` });
}

export async function listAudio(uid: string): Promise<string[]> {
  const [files] = await bucket().getFiles({ prefix: `usuarios/${uid}/audio/` });
  return files.map((f) => f.name);
}
