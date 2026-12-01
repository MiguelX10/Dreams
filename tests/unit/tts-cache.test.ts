import { beforeEach, describe, expect, it, vi } from "vitest";

const apiFetch = vi.fn();
vi.mock("@/lib/api-client", () => ({ apiFetch }));
const { TtsCache } = await import("@/lib/voice/tts-cache");

const ok = (n: number) => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(n) });

beforeEach(() => {
  apiFetch.mockReset();
  vi.useRealTimers();
});

describe("TtsCache (RNF-08)", () => {
  it("descarga una vez y reutiliza", async () => {
    apiFetch.mockResolvedValue(ok(8));
    const c = new TtsCache("s1");
    const [a, b] = await Promise.all([c.get(0), c.get(0)]);
    expect(a.byteLength).toBe(8);
    expect(b).toBe(a);
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(c.has(0)).toBe(true);
    expect(JSON.parse(apiFetch.mock.calls[0][1].body)).toEqual({ sesionId: "s1", segmento: 0 });
  });
  it("precarga todos los segmentos", async () => {
    apiFetch.mockResolvedValue(ok(1));
    const c = new TtsCache("s1");
    const progress = vi.fn();
    await c.prefetchAll(5, progress);
    expect(apiFetch).toHaveBeenCalledTimes(5);
    expect(progress).toHaveBeenLastCalledWith(5);
  });
  it("reintenta con backoff ante fallas de red", async () => {
    vi.useFakeTimers();
    apiFetch.mockRejectedValueOnce(new Error("red")).mockResolvedValueOnce({ ok: false, status: 503 }).mockResolvedValue(ok(2));
    const c = new TtsCache("s1");
    const p = c.fixed("calma", 0);
    await vi.runAllTimersAsync();
    expect((await p).byteLength).toBe(2);
    expect(apiFetch).toHaveBeenCalledTimes(3);
    c.clear();
    expect(c.has(0)).toBe(false);
  });
});
