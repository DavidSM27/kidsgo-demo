import { describe, expect, it } from "vitest";
import { HASH_DEMO1234 } from "@/data/seed";
import { comprobarClave, hashClave } from "./claves";

describe("claves", () => {
  it("comprueba una clave y rechaza otra", async () => {
    const h = await hashClave("mi clave");
    expect(h).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(await comprobarClave("mi clave", h)).toBe(true);
    expect(await comprobarClave("otra", h)).toBe(false);
  });
  it("usa una sal distinta cada vez", async () => {
    expect(await hashClave("x")).not.toBe(await hashClave("x"));
  });
  it("el hash precalculado del seed corresponde a demo1234", async () => {
    expect(await comprobarClave("demo1234", HASH_DEMO1234)).toBe(true);
    expect(await comprobarClave("demo1235", HASH_DEMO1234)).toBe(false);
  });
  it("rechaza hashes mal formados", async () => {
    for (const g of ["", "demo1234", "scrypt$ab", "scrypt$zz$00", "bcrypt$a$b", "scrypt$ab$cd$ef"]) expect(await comprobarClave("demo1234", g)).toBe(false);
  });
});
