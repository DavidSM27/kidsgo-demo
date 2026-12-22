import { describe, expect, it } from "vitest";
import { enlaceRutaGoogleMaps } from "./rutaMaps";
import type { Parada } from "./viaje";

const p = (id: string, lat: number, lng: number, familiaId: string | null = id): Parada => ({ punto: { id, nombre: id, ubicacion: { lat, lng } }, familiaId: familiaId ?? undefined, hijosNombres: [] });
const COLEGIO = { lat: 40.6, lng: -3.99 };
const parse = (url: string) => new URL(url).searchParams;

describe("enlaceRutaGoogleMaps", () => {
  it("sin paradas de otras familias: origen en la casa del conductor y destino el colegio", () => {
    const r = enlaceRutaGoogleMaps([p("a", 40.1, -3.1)], "a", COLEGIO);
    const q = parse(r.url);
    expect(r.url.startsWith("https://www.google.com/maps/dir/?")).toBe(true);
    expect([q.get("api"), q.get("origin"), q.get("destination"), q.get("waypoints"), q.get("travelmode")]).toEqual(["1", "40.10000,-3.10000", "40.60000,-3.99000", null, "driving"]);
  });
  it("una parada intermedia", () => {
    const q = parse(enlaceRutaGoogleMaps([p("a", 1, 1), p("b", 2, 2)], "a", COLEGIO).url);
    expect(q.get("waypoints")).toBe("2.00000,2.00000");
  });
  it("cuatro paradas: orden de la ruta, sin repetir la del conductor, y avisa de que pasan de 3", () => {
    const r = enlaceRutaGoogleMaps([p("a", 1, 1), p("b", 2, 2), p("c", 3, 3), p("d", 4, 4), p("e", 5, 5)], "c", COLEGIO);
    const q = parse(r.url);
    expect(q.get("origin")).toBe("3.00000,3.00000");
    expect(q.get("waypoints")).toBe("1.00000,1.00000|2.00000,2.00000|4.00000,4.00000|5.00000,5.00000");
    expect(r.paradas.map((x) => x.familiaId)).toEqual(["c", "a", "b", "d", "e"]);
    expect(r.masDeLasDelMovil).toBe(true);
  });
  it("sin parada del conductor: no hay origin y todas son intermedias", () => {
    const q = parse(enlaceRutaGoogleMaps([p("a", 1, 1), p("b", 2, 2)], "z", COLEGIO).url);
    expect(q.has("origin")).toBe(false);
    expect(q.get("waypoints")).toBe("1.00000,1.00000|2.00000,2.00000");
  });
  it("codifica la barra vertical, redondea a 5 decimales y recorta a 9 intermedias", () => {
    const muchas = Array.from({ length: 12 }, (_, i) => p(`f${i}`, 40.123456789, -3.987654321));
    const r = enlaceRutaGoogleMaps(muchas, "f0", COLEGIO);
    expect(r.url).toContain("%7C");
    expect(r.url).not.toContain("|");
    expect(parse(r.url).get("waypoints")!.split("|")).toHaveLength(9);
    expect(parse(r.url).get("origin")).toBe("40.12346,-3.98765");
  });
  it("ignora los puntos de paso sin familia", () => {
    expect(parse(enlaceRutaGoogleMaps([p("a", 1, 1), p("x", 9, 9, null)], "a", COLEGIO).url).has("waypoints")).toBe(false);
  });
});
