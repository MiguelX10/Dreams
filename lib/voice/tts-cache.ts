"use client";

import { apiFetch } from "@/lib/api-client";

/**
 * Pre-genera y guarda en memoria el audio de TODOS los segmentos del guion (RNF-08):
 * si la conexión se cae a mitad de la sesión, la guía sigue sin cortes.
 * El audio vive solo en memoria (no en disco) y se libera al terminar.
 */
export class TtsCache {
  private cache = new Map<string, ArrayBuffer>();
  private inflight = new Map<string, Promise<ArrayBuffer>>();

  constructor(private sesionId: string) {}

  private key(i: number) {
    return `s:${i}`;
  }

  get(i: number): Promise<ArrayBuffer> {
    const k = this.key(i);
    const hit = this.cache.get(k);
    if (hit) return Promise.resolve(hit);
    const pending = this.inflight.get(k);
    if (pending) return pending;
    const p = this.fetchWithRetry({ sesionId: this.sesionId, segmento: i }).then((buf) => {
      this.cache.set(k, buf);
      this.inflight.delete(k);
      return buf;
    });
    p.catch(() => this.inflight.delete(k));
    this.inflight.set(k, p);
    return p;
  }

  /** Descarga en segundo plano todos los segmentos, de 2 en 2. */
  prefetchAll(total: number, onProgress?: (done: number) => void): Promise<void> {
    return this.prefetchMany(Array.from({ length: total }, (_, i) => i), onProgress);
  }

  /** Descarga en segundo plano los segmentos indicados, de 2 en 2. */
  async prefetchMany(indices: number[], onProgress?: (done: number) => void): Promise<void> {
    let next = 0;
    let done = 0;
    const worker = async () => {
      while (next < indices.length) {
        const i = indices[next++];
        try {
          await this.get(i);
        } catch {
          /* se reintenta al reproducir */
        }
        onProgress?.(++done);
      }
    };
    await Promise.all([worker(), worker()]);
  }

  async fixed(fijo: "calma" | "crisis", linea: number): Promise<ArrayBuffer> {
    const k = `${fijo}:${linea}`;
    const hit = this.cache.get(k);
    if (hit) return hit;
    const buf = await this.fetchWithRetry({ fijo, linea });
    this.cache.set(k, buf);
    return buf;
  }

  has(i: number) {
    return this.cache.has(this.key(i));
  }

  private async fetchWithRetry(body: object, attempts = 3): Promise<ArrayBuffer> {
    let last: unknown;
    for (let a = 0; a < attempts; a++) {
      try {
        const res = await apiFetch("/api/voice/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`TTS ${res.status}`);
        return await res.arrayBuffer();
      } catch (e) {
        last = e;
        await new Promise((r) => setTimeout(r, 1000 * 2 ** a));
      }
    }
    throw last;
  }

  clear() {
    this.cache.clear();
    this.inflight.clear();
  }
}
