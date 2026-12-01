import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { decryptField, decryptList, encryptField, encryptList } from "@/lib/security/crypto";

const KEY = randomBytes(32).toString("base64");

describe("cifrado de campos (SEG-08)", () => {
  it("cifra y descifra ida y vuelta", () => {
    const c = encryptField("ana", "sueno:texto", "Volaba sobre el mar", KEY);
    expect(c).not.toContain("Volaba");
    expect(decryptField("ana", "sueno:texto", c, KEY)).toBe("Volaba sobre el mar");
  });

  it("usa IV distinto cada vez", () => {
    const a = encryptField("ana", "x", "hola", KEY);
    const b = encryptField("ana", "x", "hola", KEY);
    expect(a).not.toBe(b);
  });

  it("falla si se usa con otro usuario", () => {
    const c = encryptField("ana", "sueno:texto", "secreto", KEY);
    expect(() => decryptField("beto", "sueno:texto", c, KEY)).toThrow();
  });

  it("falla si se mueve a otro campo", () => {
    const c = encryptField("ana", "sueno:texto", "secreto", KEY);
    expect(() => decryptField("ana", "sueno:titulo", c, KEY)).toThrow();
  });

  it("detecta manipulación del texto cifrado", () => {
    const c = encryptField("ana", "x", "secreto", KEY).split(".");
    const enc = Buffer.from(c[2], "base64url");
    enc[0] ^= 0xff;
    c[2] = enc.toString("base64url");
    expect(() => decryptField("ana", "x", c.join("."), KEY)).toThrow();
  });

  it("falla con otra llave maestra", () => {
    const c = encryptField("ana", "x", "secreto", KEY);
    expect(() => decryptField("ana", "x", c, randomBytes(32).toString("base64"))).toThrow();
  });

  it("rechaza llaves de tamaño incorrecto y formatos desconocidos", () => {
    expect(() => encryptField("ana", "x", "y", Buffer.alloc(16).toString("base64"))).toThrow();
    expect(() => decryptField("ana", "x", "v0.a.b.c", KEY)).toThrow();
  });

  it("cifra listas", () => {
    const c = encryptList("ana", "tags", ["agua", "vuelo"], KEY);
    expect(decryptList("ana", "tags", c, KEY)).toEqual(["agua", "vuelo"]);
    expect(decryptList("ana", "tags", undefined, KEY)).toEqual([]);
  });
});
