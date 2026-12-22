import { describe, expect, it } from "vitest";
import { esReciente } from "./fechas";

describe("esReciente", () => {
  const ahora = Date.parse("2026-03-02T10:00:00Z");
  it("avisa de lo de hace unos minutos y no de lo antiguo", () => {
    expect(esReciente("2026-03-02T09:55:00Z", ahora)).toBe(true);
    expect(esReciente("2026-03-02T09:49:00Z", ahora)).toBe(false);
    expect(esReciente("2026-02-23T09:55:00Z", ahora)).toBe(false);
  });
});
