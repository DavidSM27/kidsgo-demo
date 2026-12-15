import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useStore } from "./store";

const DM = "dm:fam-1-1:fam-1-10";
const nuevos = () => useStore.getState().data.mensajes.filter((m) => m.conversacionId === DM && m.autorFamiliaId === "fam-1-10" && m.id.startsWith("msg-")).length;

describe("respuestas simuladas del store", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useStore.getState().reiniciarDemo();
    useStore.getState().entrarComo("usr-fam-1-1");
  });
  afterEach(() => {
    useStore.getState().salir();
    vi.useRealTimers();
  });

  it("enviar y esperar: llega una respuesta", () => {
    expect(useStore.getState().enviarMensaje(DM, "hola").error).toBeUndefined();
    expect(useStore.getState().escribiendo[DM]).toBeTruthy();
    vi.advanceTimersByTime(3100);
    expect(nuevos()).toBe(1);
    expect(useStore.getState().escribiendo[DM]).toBeUndefined();
  });
  it("dos mensajes seguidos: una sola respuesta", () => {
    useStore.getState().enviarMensaje(DM, "uno");
    vi.advanceTimersByTime(1000);
    useStore.getState().enviarMensaje(DM, "dos");
    vi.advanceTimersByTime(1000);
    expect(useStore.getState().escribiendo[DM]).toBeTruthy();
    vi.advanceTimersByTime(3100);
    expect(nuevos()).toBe(1);
  });
  it("salir y volver como el mismo usuario: no llega nada", () => {
    useStore.getState().enviarMensaje(DM, "hola");
    useStore.getState().salir();
    useStore.getState().entrarComo("usr-fam-1-1");
    vi.advanceTimersByTime(5000);
    expect(nuevos()).toBe(0);
    expect(useStore.getState().escribiendo[DM]).toBeUndefined();
  });
  it("reiniciar la demo y entrar: no llega nada", () => {
    useStore.getState().enviarMensaje(DM, "hola");
    useStore.getState().reiniciarDemo();
    useStore.getState().entrarComo("usr-fam-1-1");
    vi.advanceTimersByTime(5000);
    expect(nuevos()).toBe(0);
  });
});
