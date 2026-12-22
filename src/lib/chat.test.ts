import { nombreGrupo } from "./grupo";
import { describe, expect, it } from "vitest";
import { crearSeed } from "@/data/seed";
import { darDeBaja } from "./acciones";
import { autorRespuesta, cabeceraConversacion, conversacionesVisibles, elegirRespuesta, enviarMensaje, etiquetaDia, idConversacionDm, mensajesDe, puedeVerConversacion, responderSimulado, tiempoRelativo } from "./chat";

const ahora = new Date("2026-12-15T10:00:00");
const DM = idConversacionDm("fam-1-10", "fam-1-1");

describe("acceso", () => {
  const d = crearSeed();
  it("el id del dm va ordenado", () => {
    expect(DM).toBe("dm:fam-1-1:fam-1-10");
  });
  it("miembro sí, no miembro no", () => {
    expect(puedeVerConversacion(d, "usr-fam-1-1", "grupo:grupo-1")).toBe(true);
    expect(puedeVerConversacion(d, "usr-fam-1-4", "grupo:grupo-1")).toBe(false);
    expect(puedeVerConversacion(d, "usr-fam-1-1", "grupo:no-existe")).toBe(false);
  });
  it("admin, sin sesión, pendiente o sin solicitud no", () => {
    expect(puedeVerConversacion(d, "usr-admin-1", "grupo:grupo-1")).toBe(false);
    expect(puedeVerConversacion(d, null, "grupo:grupo-1")).toBe(false);
    expect(puedeVerConversacion(d, "usr-fam-1-14", DM)).toBe(false);
    expect(puedeVerConversacion(d, "usr-fam-1-16", "grupo:grupo-1")).toBe(false);
  });
  it("dm: solo los dos, con las dos validadas y del mismo colegio", () => {
    expect(puedeVerConversacion(d, "usr-fam-1-1", DM)).toBe(true);
    expect(puedeVerConversacion(d, "usr-fam-1-10", DM)).toBe(true);
    expect(puedeVerConversacion(d, "usr-fam-1-2", DM)).toBe(false);
    expect(puedeVerConversacion(d, "usr-fam-1-1", idConversacionDm("fam-1-1", "fam-2-1"))).toBe(false);
    expect(puedeVerConversacion(d, "usr-fam-1-1", idConversacionDm("fam-1-1", "fam-1-14"))).toBe(false);
  });
  it("familia en baja no ve nada y su dm deja de verse", () => {
    const b = darDeBaja(d, "usr-admin-1", "fam-1-10");
    expect(puedeVerConversacion(b, "usr-fam-1-10", DM)).toBe(false);
    expect(puedeVerConversacion(b, "usr-fam-1-1", DM)).toBe(false);
    expect(conversacionesVisibles(b, "usr-fam-1-1").some((c) => c.id === DM)).toBe(false);
  });
  it("formato inválido", () => {
    for (const id of ["", "dm", "dm:fam-1-1", "dm:fam-1-10:fam-1-1", "dm:fam-1-1:fam-1-1", "dm:fam-1-1:fam-1-10:x", "otro:grupo-1"]) expect(puedeVerConversacion(d, "usr-fam-1-1", id)).toBe(false);
  });
  it("mensajesDe vacío sin acceso; con acceso, ordenados y con esMio", () => {
    expect(mensajesDe(d, "usr-fam-1-2", DM)).toEqual([]);
    const m = mensajesDe(d, "usr-fam-1-1", DM);
    expect(m.map((x) => x.esMio)).toEqual([false, true]);
    expect(m[0].fecha < m[1].fecha).toBe(true);
  });
});

describe("enviarMensaje", () => {
  const d = crearSeed();
  it("rechaza vacío, largo y sin acceso", () => {
    expect(enviarMensaje(d, "usr-fam-1-1", DM, "   ", ahora).error).toBe("Escribe un mensaje.");
    expect(enviarMensaje(d, "usr-fam-1-1", DM, "a".repeat(501), ahora).error).toBe("El mensaje no puede pasar de 500 caracteres.");
    expect(enviarMensaje(d, "usr-fam-1-2", DM, "hola", ahora).data).toBe(d);
    expect(enviarMensaje(d, "usr-fam-1-2", DM, "hola", ahora).error).toBe("No tienes acceso a esta conversación.");
  });
  it("acepta 500 caracteres y recorta", () => {
    expect(enviarMensaje(d, "usr-fam-1-1", DM, "a".repeat(500), ahora).error).toBeUndefined();
    expect(enviarMensaje(d, "usr-fam-1-1", "grupo:grupo-1", "  hola  ", ahora).data.mensajes.at(-1)?.texto).toBe("hola");
  });
  it("ids únicos aunque sea el mismo instante", () => {
    const r1 = enviarMensaje(d, "usr-fam-1-1", DM, "uno", ahora).data;
    const r2 = enviarMensaje(r1, "usr-fam-1-1", DM, "dos", ahora).data;
    expect(new Set(r2.mensajes.map((m) => m.id)).size).toBe(r2.mensajes.length);
  });
  it("abre un dm nuevo con el primer mensaje", () => {
    const id = idConversacionDm("fam-1-1", "fam-1-5");
    expect(mensajesDe(d, "usr-fam-1-1", id)).toEqual([]);
    expect(conversacionesVisibles(d, "usr-fam-1-1").some((c) => c.id === id)).toBe(false);
    const r = enviarMensaje(d, "usr-fam-1-1", id, "Hola", ahora).data;
    expect(conversacionesVisibles(r, "usr-fam-1-1").some((c) => c.id === id && c.tipo === "dm")).toBe(true);
  });
});

describe("conversacionesVisibles", () => {
  it("grupos y dm, por último mensaje; título correcto", () => {
    const d = crearSeed();
    const l = conversacionesVisibles(d, "usr-fam-1-1");
    expect(l.map((c) => c.id)).toContain("grupo:grupo-1");
    expect(l.find((c) => c.id === DM)).toMatchObject({ tipo: "dm", otraFamiliaId: "fam-1-10" });
    const fechas = l.map((c) => c.ultimoMensaje?.fecha ?? "");
    expect(fechas).toEqual([...fechas].sort().reverse());
    const g = l.find((c) => c.id === "grupo:grupo-1")!;
    expect(g.titulo).toBe(nombreGrupo(d.grupos[0]));
    const dm = l.find((c) => c.id === DM)!;
    expect(dm.titulo).not.toBe("Familia");
    expect(conversacionesVisibles(d, "usr-admin-1")).toEqual([]);
  });
  it("cabecera de grupo y de dm vacío", () => {
    const d = crearSeed();
    expect(cabeceraConversacion(d, "usr-fam-1-1", "grupo:grupo-1")).toMatchObject({ tipo: "grupo", grupoId: "grupo-1", numFamilias: 3 });
    expect(cabeceraConversacion(d, "usr-fam-1-1", idConversacionDm("fam-1-1", "fam-1-5"))?.tipo).toBe("dm");
    expect(cabeceraConversacion(d, "usr-fam-1-4", "grupo:grupo-1")).toBeNull();
  });
  it("un grupo sin mensajes sale, al final", () => {
    const d = crearSeed();
    d.mensajes = d.mensajes.filter((m) => m.conversacionId !== "grupo:grupo-1");
    const l = conversacionesVisibles(d, "usr-fam-1-1");
    expect(l.at(-1)?.id).toBe("grupo:grupo-1");
    expect(l.at(-1)?.ultimoMensaje).toBeUndefined();
  });
});

describe("respuestas simuladas", () => {
  it("palabras clave", () => {
    expect(elegirRespuesta("Muchas gracias", () => 0)).toBe("¡De nada! 😊");
    expect(elegirRespuesta("¿A qué hora salimos?", () => 0)).toBe("Yo estaré a las 8:45 en el punto de siempre");
    expect(elegirRespuesta("Os llevo mañana", () => 0)).toBe("Perfecto, mañana me encargo yo");
    expect(elegirRespuesta("¿Puedes?", () => 0)).toBe("Sí, sin problema");
    expect(elegirRespuesta("ok", () => 0)).toBe("¡Genial!");
    expect(elegirRespuesta("ok", () => 0.99)).toBe("Gracias por avisar");
  });
  it("autorRespuesta", () => {
    const d = crearSeed();
    expect(autorRespuesta(d, "grupo:grupo-1", "usr-fam-1-1")?.id).toBe("fam-1-2");
    expect(autorRespuesta(d, DM, "usr-fam-1-1")?.id).toBe("fam-1-10");
    expect(autorRespuesta(d, DM, "usr-fam-1-10")?.id).toBe("fam-1-1");
    expect(autorRespuesta(d, DM, "usr-fam-1-2")).toBeNull();
    const b = darDeBaja(d, "usr-admin-1", "fam-1-10");
    expect(autorRespuesta(b, DM, "usr-fam-1-1")).toBeNull();
  });
  it("responderSimulado solo si el autor puede ver la conversación", () => {
    const d = crearSeed();
    expect(responderSimulado(d, DM, "fam-1-10", "Vale", ahora).mensajes.at(-1)).toMatchObject({ autorFamiliaId: "fam-1-10", texto: "Vale" });
    expect(responderSimulado(d, DM, "fam-1-2", "Vale", ahora)).toBe(d);
    expect(responderSimulado(d, "grupo:grupo-1", "fam-1-4", "Vale", ahora)).toBe(d);
  });
});

describe("fechas del chat", () => {
  it("tiempoRelativo y etiquetaDia", () => {
    const h = (min: number) => new Date(ahora.getTime() - min * 60000).toISOString();
    expect(tiempoRelativo(h(0), ahora)).toBe("ahora");
    expect(tiempoRelativo(h(5), ahora)).toBe("hace 5 min");
    expect(tiempoRelativo(h(120), ahora)).toBe("hace 2 h");
    expect(tiempoRelativo(h(60 * 24), ahora)).toBe("ayer");
    expect(tiempoRelativo(h(60 * 24 * 3), ahora)).toBe("hace 3 días");
    expect(etiquetaDia(h(30), ahora)).toBe("Hoy");
    expect(etiquetaDia(h(60 * 24), ahora)).toBe("Ayer");
    expect(etiquetaDia(h(60 * 24 * 2), ahora)).toBe("domingo 13");
  });
});
