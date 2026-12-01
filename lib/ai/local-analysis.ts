import type { Analisis } from "@/lib/ai/dream-analysis";

/**
 * Análisis de sueños SIN IA externa (modo privado, D-06): el texto nunca sale del
 * servidor. Reglas sencillas en español: emociones por léxico y etiquetas por
 * palabras con contenido (sin palabras vacías), priorizando las más repetidas.
 */
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const EMOCIONES: Record<string, string[]> = {
  miedo: ["miedo", "terror", "aterr", "asust", "panico", "pesadilla", "persegu", "escap"],
  alegría: ["feliz", "alegr", "content", "divert", "risa", "reir", "disfrut"],
  tristeza: ["triste", "llor", "solo", "sola", "perd", "extran"],
  ansiedad: ["ansie", "nervios", "angust", "preocup", "tarde", "examen"],
  enojo: ["enoj", "furi", "pele", "grit", "molest"],
  calma: ["tranquil", "paz", "calma", "relaj", "sereno"],
  asombro: ["increible", "asombr", "magico", "brill", "volar", "vole", "flot"],
  amor: ["amor", "beso", "abraz", "carin", "novi"],
};

const STOP = new Set(
  (
    "a al algo algun alguna alguien ante antes aqui asi aun bien cada casi como con contra cual cuando de del desde donde dos el ella ellas ellos en entonces entre era eran eramos es esa ese eso esta estaba estabamos estaban estado este esto estoy fue fueron fui ha habia hacia han hasta hay la las le les lo los luego mas me mi mis muy nada ni no nos nosotros o otra otro para pero poco por porque que quien se sea ser si sin sobre solo son su sus tambien tan tanto te tenia tiene todo todos tu un una uno unos y ya yo mismo misma dijo decia hacer hice veia vi iba fuimos estuve sueno sone sonaba despues momento parecia cosa cosas vez veces"
  ).split(" "),
);

export function analyzeLocal(texto: string): Analisis {
  const t = normalize(texto);
  const emociones = Object.entries(EMOCIONES)
    .filter(([, raices]) => raices.some((r) => t.includes(r)))
    .map(([e]) => e)
    .slice(0, 6);

  const counts = new Map<string, number>();
  for (const w of t.replace(/[^a-zñ ]/g, " ").split(/\s+/)) {
    if (w.length < 4 || STOP.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const etiquetas = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([w]) => w);

  const primera = texto.trim().split(/(?<=[.!?])\s/)[0] ?? "";
  const titulo = primera.split(/\s+/).slice(0, 6).join(" ").replace(/[.,;:!?]+$/, "") || "Sueño";
  const resumen = primera.length > 200 ? `${primera.slice(0, 197)}…` : primera;
  return { titulo: titulo.length > 60 ? `${titulo.slice(0, 57)}…` : titulo, resumen, emociones, etiquetas };
}
