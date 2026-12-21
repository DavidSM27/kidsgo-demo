import { describe, expect, it } from "vitest";
import { colorGomet, GOMETS, iniciales } from "./gomet";

const luz = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contraste = (a: string, b: string) => (Math.max(luz(a), luz(b)) + 0.05) / (Math.min(luz(a), luz(b)) + 0.05);

describe("gomet", () => {
  it("da siempre el mismo color a la misma familia, y reparte entre los seis", () => {
    expect(colorGomet("fam-1-1")).toBe(colorGomet("fam-1-1"));
    const usados = new Set(Array.from({ length: 60 }, (_, i) => colorGomet(`fam-${i}`).nombre));
    expect(usados.size).toBe(GOMETS.length);
  });
  it("el texto de las iniciales pasa AA sobre cada color", () => {
    for (const g of GOMETS) expect(contraste(g.fondo, g.texto), g.nombre).toBeGreaterThanOrEqual(4.5);
  });
  it("saca las iniciales", () => {
    expect(iniciales("sergio ramos gil")).toBe("SR");
    expect(iniciales("Ana")).toBe("A");
    expect(iniciales("")).toBe("");
  });
});
