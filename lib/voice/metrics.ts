/** Percentil (método nearest-rank) para medir latencias p50/p95 (RNF-01). */
export function percentile(values: number[], p: number): number | "–" {
  if (values.length === 0) return "–";
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank - 1))];
}
