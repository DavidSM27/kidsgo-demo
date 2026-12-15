import { describe, expect, it } from "vitest";
import { almacenSeguro } from "./almacen";

const con = (valor: string | null) => almacenSeguro(() => ({ getItem: () => valor, setItem: () => {}, removeItem: () => {} }));

describe("almacenSeguro", () => {
  it("JSON válido pasa tal cual", () => expect(con('{"a":1}').getItem("k")).toBe('{"a":1}'));
  it("JSON inválido o ausente da null", () => {
    expect(con("{roto").getItem("k")).toBeNull();
    expect(con(null).getItem("k")).toBeNull();
  });
  it("si el storage lanza, da null", () => {
    const s = almacenSeguro(() => { throw new Error("denegado"); });
    expect(s.getItem("k")).toBeNull();
    expect(() => s.setItem("k", "v")).not.toThrow();
  });
});

import { almacenPorPestana } from "./almacen";

const memoria = (ini: Record<string, string> = {}) => {
  const m = new Map(Object.entries(ini));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};
const guardado = (state: object) => JSON.stringify({ state, version: 1 });

describe("almacenPorPestana", () => {
  it("separa usuarioId (sesión) del resto (local) y los vuelve a juntar", () => {
    const local = memoria();
    const sesion = memoria();
    const s = almacenPorPestana(() => local, () => sesion);
    s.setItem("k", guardado({ data: { a: 1 }, usuarioId: "u1" }));
    expect(JSON.parse(local.m.get("k")!).state).toEqual({ data: { a: 1 } });
    expect(sesion.m.get("k:usuario")).toBe("u1");
    expect(JSON.parse(s.getItem("k") as string).state).toEqual({ data: { a: 1 }, usuarioId: "u1" });
  });
  it("dos pestañas comparten los datos pero no el usuario", () => {
    const local = memoria();
    const a = almacenPorPestana(() => local, () => memoria());
    const b = almacenPorPestana(() => local, () => memoria());
    a.setItem("k", guardado({ data: 1, usuarioId: "u1" }));
    expect(JSON.parse(b.getItem("k") as string).state).toEqual({ data: 1, usuarioId: null });
  });
  it("salir quita el usuario de la sesión", () => {
    const sesion = memoria();
    const s = almacenPorPestana(() => memoria(), () => sesion);
    s.setItem("k", guardado({ usuarioId: "u1" }));
    s.setItem("k", guardado({ usuarioId: null }));
    expect(sesion.m.has("k:usuario")).toBe(false);
  });
  it("ignora el usuarioId que quedó en local de versiones anteriores", () => {
    const s = almacenPorPestana(() => memoria({ k: guardado({ data: 1, usuarioId: "viejo" }) }), () => memoria());
    expect(JSON.parse(s.getItem("k") as string).state.usuarioId).toBeNull();
  });
  it("JSON corrupto o storages que fallan dan null o no lanzan", () => {
    expect(almacenPorPestana(() => memoria({ k: "{roto" }), () => memoria()).getItem("k")).toBeNull();
    const roto = () => { throw new Error("denegado"); };
    const s = almacenPorPestana(roto, roto);
    expect(s.getItem("k")).toBeNull();
    expect(() => s.setItem("k", guardado({ usuarioId: "u" }))).not.toThrow();
  });
});
