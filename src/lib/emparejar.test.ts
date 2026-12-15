import { describe, expect, it } from "vitest";
import { crearSeed } from "@/data/seed";
import { estaVerificada } from "./acceso";
import { candidatas, diasCompatibles } from "./emparejar";
import type { DemoData, Familia } from "./types";

const fam = (d: DemoData, id: string) => d.familias.find((f) => f.id === id)!;
const conHorarios = (f: Familia, h: Familia["horarios"]): Familia => ({ ...f, horarios: h });
const nulos = { lun: null, mar: null, mie: null, jue: null, vie: null };

describe("diasCompatibles", () => {
  const base = fam(crearSeed(), "fam-1-1");
  it("coincide con ≤15 min y marca entrada y salida por separado", () => {
    const a = conHorarios(base, { ...nulos, lun: { entrada: "08:30", salida: "16:00" }, mar: { entrada: "08:30", salida: "16:00" }, mie: { entrada: "08:30", salida: "16:00" } });
    const b = conHorarios(base, { ...nulos, lun: { entrada: "08:45", salida: "16:30" }, mar: { entrada: "09:00", salida: "16:15" }, mie: { entrada: "09:00", salida: "17:00" } });
    expect(diasCompatibles(a, b)).toEqual([
      { dia: "lun", entrada: true, salida: false },
      { dia: "mar", entrada: false, salida: true },
    ]);
  });
  it("ignora días en que alguna no tiene horario", () => {
    const a = conHorarios(base, { ...nulos, lun: { entrada: "09:00", salida: "14:00" } });
    expect(diasCompatibles(a, conHorarios(base, nulos))).toEqual([]);
  });
});

describe("candidatas", () => {
  const d = crearSeed();
  const usuarios = ["usr-fam-1-1", "usr-fam-1-2", "usr-fam-1-3"];

  it("nunca devuelve a quien no es visible, y va ordenada por distancia", () => {
    const r = candidatas(d, "usr-fam-1-1", { maxKm: 5 });
    expect(r.length).toBeGreaterThan(0);
    for (const c of r) {
      expect(c.familia.colegioId).toBe(fam(d, "fam-1-1").colegioId);
      expect(c.familia.estado).toBe("validada");
      expect(c.familia.id).not.toBe("fam-1-1");
    }
    expect(r.map((c) => c.distanciaKm)).toEqual([...r.map((c) => c.distanciaKm)].sort((a, b) => a - b));
  });
  it("devuelve [] si no es una familia validada (pendiente, sin sesión, admin)", () => {
    expect(candidatas(d, "usr-fam-1-14")).toEqual([]);
    expect(candidatas(d, "usr-fam-1-16")).toEqual([]);
    expect(candidatas(d, null)).toEqual([]);
    expect(candidatas(d, "usr-admin-1")).toEqual([]);
  });
  it("los filtros restringen", () => {
    const todas = candidatas(d, "usr-fam-1-1", { maxKm: 5 });
    expect(candidatas(d, "usr-fam-1-1", { maxKm: 0.5 }).every((c) => c.distanciaKm <= 0.5)).toBe(true);
    expect(candidatas(d, "usr-fam-1-1", { maxKm: 5, coche: "tiene_coche" }).every((c) => c.familia.coche.tiene)).toBe(true);
    expect(candidatas(d, "usr-fam-1-1", { maxKm: 5, coche: "necesita_plaza" }).every((c) => !c.familia.coche.tiene)).toBe(true);
    expect(candidatas(d, "usr-fam-1-1", { maxKm: 5, soloHorarioCompatible: true }).every((c) => c.dias.length > 0)).toBe(true);
    expect(candidatas(d, "usr-fam-1-1", { maxKm: 5, soloVerificadas: true }).every((c) => estaVerificada(c.familia))).toBe(true);
    expect(todas.length).toBeGreaterThan(candidatas(d, "usr-fam-1-1", { maxKm: 5, soloVerificadas: true }).length);
  });
  it("con los filtros por defecto, las familias del selector ven ≥5 candidatas, con horario compatible y verificadas", () => {
    for (const u of usuarios) {
      const r = candidatas(d, u);
      expect(r.length).toBeGreaterThanOrEqual(5);
      expect(r.some((c) => c.dias.length > 0)).toBe(true);
      expect(r.some((c) => estaVerificada(c.familia))).toBe(true);
    }
  });
});
