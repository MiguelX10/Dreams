// Carga la cuenta de servicio del Admin SDK en .env.local SIN imprimir la llave.
// Uso:  node scripts/env-from-service-account.mjs ~/Downloads/gia-dream-xxxx.json
// Después BORRA el .json descargado (la llave ya quedó en .env.local, que no se versiona).
import { readFileSync, writeFileSync, chmodSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Falta la ruta del .json de la cuenta de servicio");
  process.exit(1);
}
const sa = JSON.parse(readFileSync(file, "utf8"));
if (sa.type !== "service_account" || !sa.private_key || !sa.client_email) {
  console.error("El archivo no parece una cuenta de servicio de Firebase");
  process.exit(1);
}
const env = ".env.local";
let s = readFileSync(env, "utf8");
const set = (k, v) => {
  const line = `${k}=${v}`;
  s = new RegExp(`^${k}=.*$`, "m").test(s) ? s.replace(new RegExp(`^${k}=.*$`, "m"), () => line) : `${s.trimEnd()}\n${line}\n`;
};
set("FIREBASE_PROJECT_ID", sa.project_id);
set("FIREBASE_CLIENT_EMAIL", sa.client_email);
set("FIREBASE_PRIVATE_KEY", `"${sa.private_key.replace(/\n/g, "\\n")}"`);
writeFileSync(env, s);
chmodSync(env, 0o600);
console.log(`Listo: cuenta de servicio de ${sa.project_id} cargada en .env.local. Ahora borra ${file}.`);
