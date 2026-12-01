import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, json, readAudio, readJson } from "@/lib/security/http";

const APP = "https://oneiro.app";
const req = (init: RequestInit & { headers?: Record<string, string> }, url = `${APP}/api/x`) => new Request(url, init);

describe("assertSameOrigin (anti-CSRF)", () => {
  it("permite GET sin origen", () => {
    expect(() => assertSameOrigin(req({ method: "GET" }), APP)).not.toThrow();
  });
  it("permite POST del mismo origen", () => {
    expect(() => assertSameOrigin(req({ method: "POST", headers: { origin: APP } }), APP)).not.toThrow();
  });
  it("bloquea POST de otro origen", () => {
    expect(() => assertSameOrigin(req({ method: "POST", headers: { origin: "https://evil.com" } }), APP)).toThrow(HttpError);
  });
  it("bloquea DELETE cross-site sin Origin", () => {
    expect(() => assertSameOrigin(req({ method: "DELETE", headers: { "sec-fetch-site": "cross-site" } }), APP)).toThrow(/Origen/);
  });
  it("acepta same-origin por Sec-Fetch-Site", () => {
    expect(() => assertSameOrigin(req({ method: "PUT", headers: { "sec-fetch-site": "same-origin" } }), APP)).not.toThrow();
  });
});

describe("readJson", () => {
  const schema = z.strictObject({ a: z.number() });
  const post = (body: string, type = "application/json") => req({ method: "POST", body, headers: { "content-type": type } });

  it("valida con zod estricto", async () => {
    await expect(readJson(post('{"a":1}'), schema)).resolves.toEqual({ a: 1 });
  });
  it("rechaza campos extra (mass assignment)", async () => {
    await expect(readJson(post('{"a":1,"admin":true}'), schema)).rejects.toMatchObject({ status: 400 });
  });
  it("rechaza JSON mal formado", async () => {
    await expect(readJson(post("{a:"), schema)).rejects.toMatchObject({ status: 400 });
  });
  it("rechaza content-type incorrecto", async () => {
    await expect(readJson(post('{"a":1}', "text/plain"), schema)).rejects.toMatchObject({ status: 415 });
  });
  it("rechaza cuerpos de más de 64 KB", async () => {
    await expect(readJson(post(`{"a":1,"x":"${"x".repeat(70_000)}"}`), schema)).rejects.toMatchObject({ status: 413 });
  });
});

describe("readAudio", () => {
  const post = (bytes: number, type = "audio/wav") => req({ method: "POST", body: new Uint8Array(bytes), headers: { "content-type": type } });
  it("acepta audio permitido", async () => {
    const r = await readAudio(post(100), 1000);
    expect(r.bytes.byteLength).toBe(100);
    expect(r.type).toBe("audio/wav");
  });
  it("rechaza tipos no permitidos", async () => {
    await expect(readAudio(post(10, "application/octet-stream"), 1000)).rejects.toMatchObject({ status: 415 });
  });
  it("rechaza audio vacío o demasiado grande", async () => {
    await expect(readAudio(post(0), 1000)).rejects.toMatchObject({ status: 400 });
    await expect(readAudio(post(2000), 1000)).rejects.toMatchObject({ status: 413 });
  });
});

describe("handle", () => {
  it("convierte HttpError en respuesta con su código y cabeceras", async () => {
    const res = await handle(async () => {
      throw new HttpError(429, "Lento", { "Retry-After": "10" });
    })();
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("10");
    expect(await res.json()).toEqual({ error: "Lento" });
  });
  it("oculta detalles de errores internos", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handle(async () => {
      throw new Error("password=hunter2 stack interno");
    })();
    const body = await res.json();
    expect(res.status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("hunter2");
    expect(body.id).toBeTypeOf("string");
    spy.mockRestore();
  });
  it("json() agrega no-store", () => {
    expect(json({ ok: true }).headers.get("cache-control")).toBe("no-store");
  });
});
