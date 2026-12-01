/**
 * Estadísticas de progreso (RF-32, RF-33). Funciones puras: reciben fechas en
 * formato YYYY-MM-DD (hora local del usuario) y no tocan la base de datos.
 */
export interface DreamLite {
  fecha: string;
  esLucido: boolean;
}
export interface SessionLite {
  fecha: string; // día en que empezó la sesión
  tecnica: string;
}

const DAY = 86_400_000;
const toDate = (s: string) => new Date(`${s}T12:00:00Z`);
const toStr = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => toStr(new Date(toDate(s).getTime() + n * DAY));

/** Racha: días seguidos con al menos un sueño registrado, contando desde hoy o ayer. */
export function streak(dreams: DreamLite[], today: string): number {
  const days = new Set(dreams.map((d) => d.fecha));
  let start = today;
  if (!days.has(start)) start = addDays(today, -1);
  let n = 0;
  while (days.has(addDays(start, -n))) n++;
  return n;
}

export interface WeekStats {
  semana: string; // lunes de la semana
  registrados: number;
  lucidos: number;
  tasaRecuerdo: number; // 0–1: días con sueño / 7
}

/** Últimas `weeks` semanas (de lunes a domingo), de la más antigua a la actual. */
export function weekly(dreams: DreamLite[], today: string, weeks = 8): WeekStats[] {
  const t = toDate(today);
  const dow = (t.getUTCDay() + 6) % 7; // 0 = lunes
  const thisMonday = addDays(today, -dow);
  const out: WeekStats[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const start = addDays(thisMonday, -7 * w);
    const end = addDays(start, 6);
    const inWeek = dreams.filter((d) => d.fecha >= start && d.fecha <= end);
    out.push({
      semana: start,
      registrados: inWeek.length,
      lucidos: inWeek.filter((d) => d.esLucido).length,
      tasaRecuerdo: new Set(inWeek.map((d) => d.fecha)).size / 7,
    });
  }
  return out;
}

/**
 * Efectividad por técnica (RF-33): de las noches con sesión de cada técnica,
 * en qué fracción se registró un sueño lúcido esa noche o a la mañana siguiente.
 */
export function techniqueEffectiveness(dreams: DreamLite[], sessions: SessionLite[]) {
  const lucidDays = new Set(dreams.filter((d) => d.esLucido).map((d) => d.fecha));
  const byTech = new Map<string, { noches: number; lucidas: number }>();
  const seen = new Set<string>();
  for (const s of sessions) {
    const key = `${s.tecnica}|${s.fecha}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const e = byTech.get(s.tecnica) ?? { noches: 0, lucidas: 0 };
    e.noches++;
    if (lucidDays.has(s.fecha) || lucidDays.has(addDays(s.fecha, 1))) e.lucidas++;
    byTech.set(s.tecnica, e);
  }
  return [...byTech.entries()]
    .map(([tecnica, e]) => ({ tecnica, ...e, tasa: e.noches ? e.lucidas / e.noches : 0 }))
    .sort((a, b) => b.tasa - a.tasa || b.noches - a.noches);
}
