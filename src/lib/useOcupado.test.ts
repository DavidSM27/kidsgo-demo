import { describe, expect, it, vi } from "vitest";

// Sin entorno DOM: React se sustituye por un mínimo que basta para un hook que se llama una sola vez.
vi.mock("react", () => ({ useState: (v: unknown) => [v, vi.fn()], useRef: (v: unknown) => ({ current: v }), useCallback: (f: unknown) => f }));
const { useOcupado } = await import("./useOcupado");

describe("useOcupado", () => {
  it("ignora la segunda llamada mientras la primera sigue en curso y vuelve a aceptar después", async () => {
    const [, ejecutar] = useOcupado();
    let soltar!: () => void;
    const f = vi.fn(() => new Promise<string>((r) => (soltar = () => r("ok"))));
    const primera = ejecutar(f);
    expect(await ejecutar(f)).toBeUndefined();
    expect(f).toHaveBeenCalledTimes(1);
    soltar();
    expect(await primera).toBe("ok");
    const tercera = ejecutar(async () => "otra");
    expect(await tercera).toBe("otra");
  });
  it("libera aunque la función falle", async () => {
    const [, ejecutar] = useOcupado();
    await expect(ejecutar(async () => Promise.reject(new Error("x")))).rejects.toThrow("x");
    expect(await ejecutar(async () => 1)).toBe(1);
  });
});
