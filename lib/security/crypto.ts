import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Cifrado de campos sensibles en reposo (SEG-08): AES-256-GCM.
 *
 * - Una llave por usuario derivada con HKDF-SHA256 de la llave maestra: si se filtra
 *   un registro no sirve para descifrar los de otros usuarios.
 * - AAD = uid + contexto (ej. "sueno:texto"): un texto cifrado no puede copiarse
 *   a otro usuario u otro campo sin que falle la verificación.
 * - IV aleatorio de 96 bits por cada cifrado.
 *
 * Formato: "v1.<iv b64url>.<ciphertext b64url>.<tag b64url>"
 */
const VERSION = "v1";

function userKey(master: Buffer, uid: string): Buffer {
  return Buffer.from(hkdfSync("sha256", master, Buffer.from("oneiro-salt-v1"), Buffer.from(`user:${uid}`), 32));
}

function masterKey(raw?: string): Buffer {
  const k = Buffer.from(raw ?? process.env.DATA_ENCRYPTION_KEY ?? "", "base64");
  if (k.length !== 32) throw new Error("DATA_ENCRYPTION_KEY inválida");
  return k;
}

export function encryptField(uid: string, context: string, plaintext: string, rawKey?: string): string {
  const key = userKey(masterKey(rawKey), uid);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(`${uid}|${context}`));
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), enc.toString("base64url"), tag.toString("base64url")].join(".");
}

export function decryptField(uid: string, context: string, payload: string, rawKey?: string): string {
  const [version, ivB64, encB64, tagB64] = payload.split(".");
  if (version !== VERSION || !ivB64 || encB64 === undefined || !tagB64) {
    throw new Error("Formato de cifrado desconocido");
  }
  const key = userKey(masterKey(rawKey), uid);
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"));
  decipher.setAAD(Buffer.from(`${uid}|${context}`));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(encB64, "base64url")), decipher.final()]).toString("utf8");
}

/** Cifra un arreglo de strings como JSON. */
export const encryptList = (uid: string, ctx: string, list: string[], k?: string) =>
  encryptField(uid, ctx, JSON.stringify(list), k);

export function decryptList(uid: string, ctx: string, payload: string | undefined, k?: string): string[] {
  if (!payload) return [];
  const parsed: unknown = JSON.parse(decryptField(uid, ctx, payload, k));
  return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
}
