/**
 * Estado de la sesión guiada y efecto de los comandos de voz o gestos (RF-15, RF-20).
 * Lógica pura para poder probarla sin navegador.
 */
export type Modo = "guia" | "calma" | "crisis" | "pasivo" | "terminada";

export interface SessionState {
  indice: number; // segmento actual del guion
  total: number;
  pausada: boolean;
  modo: Modo;
  velocidad: number; // multiplicador de ritmo (afecta pausas)
  volumen: number; // 0–1, nivel base antes del fade
}

export type Accion =
  | { tipo: "comando"; comando: "pausar" | "reanudar" | "terminar" | "mas-lento" | "mas-rapido" | "repetir" | "mas-bajo" | "mas-alto" }
  | { tipo: "siguiente" }
  | { tipo: "calma" }
  | { tipo: "crisis" }
  | { tipo: "salir-calma" };

export const initialState = (total: number, velocidad = 1): SessionState => ({
  indice: 0,
  total,
  pausada: false,
  modo: "guia",
  velocidad,
  volumen: 0.9,
});

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function reduce(s: SessionState, a: Accion): SessionState {
  if (s.modo === "terminada") return s;
  switch (a.tipo) {
    case "siguiente": {
      const indice = s.indice + 1;
      return indice >= s.total ? { ...s, indice: s.total, modo: s.modo === "guia" ? "pasivo" : s.modo } : { ...s, indice };
    }
    case "calma":
      return s.modo === "crisis" ? s : { ...s, modo: "calma", pausada: false };
    case "crisis":
      return { ...s, modo: "crisis", pausada: false };
    case "salir-calma":
      return { ...s, modo: s.indice >= s.total ? "pasivo" : "guia" };
    case "comando":
      switch (a.comando) {
        case "pausar":
          return { ...s, pausada: true };
        case "reanudar":
          return { ...s, pausada: false };
        case "terminar":
          return { ...s, modo: "terminada", pausada: true };
        case "mas-lento":
          return { ...s, velocidad: clamp(+(s.velocidad - 0.15).toFixed(2), 0.5, 1.5) };
        case "mas-rapido":
          return { ...s, velocidad: clamp(+(s.velocidad + 0.15).toFixed(2), 0.5, 1.5) };
        case "repetir":
          return { ...s, indice: Math.max(0, Math.min(s.indice, s.total - 1)), pausada: false };
        case "mas-bajo":
          return { ...s, volumen: clamp(+(s.volumen - 0.15).toFixed(2), 0.1, 1) };
        case "mas-alto":
          return { ...s, volumen: clamp(+(s.volumen + 0.15).toFixed(2), 0.1, 1) };
      }
  }
}

/** Progreso del guion (0–1) para la curva de fade. */
export const progress = (s: SessionState) => (s.total === 0 ? 1 : s.indice / s.total);
