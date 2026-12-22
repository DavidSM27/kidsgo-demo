import { describe, expect, it } from "vitest";
import { crearSeed } from "@/data/seed";
import { aproximarPunto, distanciaKm } from "./geo";

describe("aproximarPunto", () => {
  it("redondea a la rejilla de 1/500 de grado", () => {
    expect(aproximarPunto({ lat: 40.63412, lng: -4.00537 })).toEqual({ lat: 40.634, lng: -4.006 });
  });
  it("las casas del seed ya están aproximadas", () => {
    for (const f of crearSeed().familias) expect(aproximarPunto(f.casa)).toEqual(f.casa);
  });
});

describe("distanciaKm", () => {
  it("0 para el mismo punto y ~111 km por grado de latitud", () => {
    const p = { lat: 40.6, lng: -4 };
    expect(distanciaKm(p, p)).toBe(0);
    expect(distanciaKm(p, { lat: 41.6, lng: -4 })).toBeCloseTo(111.2, 0);
  });
});
