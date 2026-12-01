/**
 * Seudonimización de texto antes de enviarlo a un proveedor de IA (D-06).
 *
 * Reemplaza lo que identifica a una persona por etiquetas ([NOMBRE_1], [CORREO_1]…)
 * y guarda el mapa EN NUESTRO SERVIDOR para restaurar la respuesta. El proveedor
 * nunca ve los datos reales. Limitación honesta: protege la identidad, no el
 * contenido del sueño (por eso el modo privado no envía nada).
 */
export interface Redaction {
  text: string;
  restore: (s: string) => string;
  /** Cuántos datos se censuraron (para métricas y pruebas). */
  count: number;
}

const RULES: Array<[string, RegExp]> = [
  ["CORREO", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  ["ENLACE", /\bhttps?:\/\/\S+|\bwww\.\S+/gi],
  ["TELEFONO", /(?:\+?\d[\d\s().-]{7,}\d)/g],
  ["CURP", /\b[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z\d]\d\b/g],
  ["NUMERO", /\b\d{3,}\b/g],
];

// Palabras con mayúscula que NO son nombres propios (inicio de frase común, fechas, etc.).
const COMUNES = new Set(
  "Yo Y El La Los Las Un Una Unos Unas Entonces Luego Despues Después De En Con Por Para Pero Que Cuando Donde Como Al Del Mi Mis Me Era Estaba Había Habia Hoy Ayer Anoche Lunes Martes Miércoles Miercoles Jueves Viernes Sábado Sabado Domingo Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre Dios Sí No Oneiro".split(
    " ",
  ),
);

export function redact(text: string, known: string[] = []): Redaction {
  const map = new Map<string, string>(); // etiqueta -> original
  const reverse = new Map<string, string>(); // original -> etiqueta
  const counters: Record<string, number> = {};

  const tag = (kind: string, original: string) => {
    const key = original.toLowerCase();
    const existing = reverse.get(key);
    if (existing) return existing;
    counters[kind] = (counters[kind] ?? 0) + 1;
    const label = `[${kind}_${counters[kind]}]`;
    map.set(label, original);
    reverse.set(key, label);
    return label;
  };

  let out = text;
  // 1) Nombres conocidos (el del usuario, personas frecuentes), sin importar mayúsculas.
  for (const k of known.map((x) => x.trim()).filter((x) => x.length >= 2).sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
    out = out.replace(re, (m) => tag("NOMBRE", m));
  }
  // 2) Patrones estructurados.
  for (const [kind, re] of RULES) out = out.replace(re, (m) => tag(kind, m));
  // 3) Nombres propios, en dos pasadas:
  //    a) se detectan las palabras con mayúscula A MEDIA oración (al inicio no se sabe si es nombre);
  //    b) se censuran en TODO el texto, también cuando aparecen al inicio de una oración.
  const found = new Set<string>();
  for (const m of out.matchAll(/[^.!?¿¡\n\s]\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)*)/g)) {
    if (!COMUNES.has(m[1])) found.add(m[1]);
  }
  for (const name of [...found].sort((a, b) => b.length - a.length)) {
    out = out.replace(new RegExp(`(?<![\\p{L}\\[])${name}(?![\\p{L}])`, "gu"), (m) => tag("NOMBRE", m));
  }

  const restore = (s: string) => s.replace(/\[(?:NOMBRE|CORREO|ENLACE|TELEFONO|CURP|NUMERO)_\d+\]/g, (l) => map.get(l) ?? l);
  return { text: out, restore, count: map.size };
}

/** Aplica `restore` a todos los strings de un objeto (respuesta estructurada del modelo). */
export function restoreDeep<T>(value: T, restore: (s: string) => string): T {
  if (typeof value === "string") return restore(value) as T;
  if (Array.isArray(value)) return value.map((v) => restoreDeep(v, restore)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, restoreDeep(v, restore)])) as T;
  }
  return value;
}
