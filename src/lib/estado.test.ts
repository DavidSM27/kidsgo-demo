import { describe, expect, it } from "vitest";
import { mensajeEstado, type ContextoEstado } from "./estado";

const CONTEXTOS: ContextoEstado[] = ["familias", "chat", "trayectos", "unirse", "inicio", "perfil"];

describe("mensajeEstado", () => {
  it("una familia validada no tiene aviso, salvo en Unirse", () => {
    for (const c of CONTEXTOS.filter((x) => x !== "unirse")) expect(mensajeEstado("validada", c)).toBeNull();
    expect(mensajeEstado("validada", "unirse")?.texto).toBe("Ya formas parte de la red de tu colegio.");
  });
  it("sin solicitud y rechazada enlazan a /unirse, salvo en la propia pantalla Unirse", () => {
    for (const e of ["sin_solicitud", "rechazada"] as const) {
      for (const c of CONTEXTOS.filter((x) => x !== "unirse")) expect(mensajeEstado(e, c)?.enlace?.href).toBe("/unirse");
      expect(mensajeEstado(e, "unirse")?.enlace).toBeUndefined();
    }
  });
  it("pendiente y baja no llevan enlace", () => {
    for (const c of CONTEXTOS) {
      expect(mensajeEstado("pendiente", c)?.enlace).toBeUndefined();
      expect(mensajeEstado("baja", c)?.enlace).toBeUndefined();
    }
  });
  it("los textos nombran lo que se podrá hacer en cada pantalla", () => {
    expect(mensajeEstado("pendiente", "familias")?.texto).toBe("Tu solicitud está pendiente de validación por el colegio. Cuando la valide, podrás ver a las familias de tu zona.");
    expect(mensajeEstado("pendiente", "chat")?.texto).toContain("chatear con otras familias");
    expect(mensajeEstado("sin_solicitud", "trayectos")?.texto).toBe("Escanea el QR de tu colegio para organizar trayectos.");
    expect(mensajeEstado("rechazada", "inicio")).toMatchObject({ texto: "El colegio no ha validado tu solicitud.", tono: "error" });
    expect(mensajeEstado("baja", "perfil")?.texto).toBe("Tu familia ya no está en la red del colegio. Contacta con el colegio.");
  });
});
