import { beforeAll, describe, expect, it } from "vitest";
import { crearSeed } from "@/data/seed";
import { mensajesDe } from "@/lib/chat";
import { fechaLocal, lunesDeSemana, sumarDias } from "@/lib/fechas";
import { ACCIONES, ejecutarAccion } from "./acciones";
import { MAX_BODY_BYTES, MAX_MENSAJES_POR_CONVERSACION, SEMANAS_MARGEN } from "./limites";
import { cuerpoJson } from "./http";
import { dbFalsa } from "./dbFalsa";
import { ErrorHttp } from "./validar";

const ahora = new Date();
const nuevaDb = () => dbFalsa({ data: crearSeed(), version: 1 });
const SERGIO = "usr-fam-1-1";

const rechaza = async (cuerpo: unknown, usuario: string | null, status: number) => {
  const db = nuevaDb();
  const e = await ejecutarAccion(cuerpo, usuario, ahora, db).catch((x) => x);
  expect(e).toBeInstanceOf(ErrorHttp);
  expect((e as ErrorHttp).status).toBe(status);
  expect(db.guardados).toBe(0);
};

beforeAll(() => {
  process.env.SESSION_SECRET = "x";
});

describe("validación de acciones", () => {
  it("exige sesión", async () => {
    await rechaza({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-1", texto: "hola" } }, null, 401);
  });
  it("tipo desconocido o mal formado: 400", async () => {
    await rechaza({ tipo: "borrarTodo", args: {} }, SERGIO, 400);
    await rechaza({ tipo: "__proto__", args: {} }, SERGIO, 400);
    await rechaza({ tipo: "toString", args: {} }, SERGIO, 400);
    await rechaza({ args: {} }, SERGIO, 400);
    await rechaza("hola", SERGIO, 400);
    await rechaza(null, SERGIO, 400);
  });
  it("args con tipos, longitudes o enums malos: 400", async () => {
    const malos: [string, unknown][] = [
      ["enviarMensaje", { conversacionId: 5, texto: "x" }],
      ["enviarMensaje", { conversacionId: "grupo:grupo-1", texto: "x".repeat(2001) }],
      ["enviarMensaje", { conversacionId: "con espacio", texto: "x" }],
      ["valorar", { turnoId: "t", estrellas: "5", comentario: "" }],
      ["valorar", { turnoId: "t", estrellas: Infinity, comentario: "" }],
      ["valorar", { turnoId: "t", estrellas: 5, comentario: "x".repeat(501) }],
      ["anadirPunto", { grupoId: "grupo-1", nombre: "ok", ubicacion: { lat: 91, lng: 0 } }],
      ["anadirPunto", { grupoId: "grupo-1", nombre: "ok", ubicacion: { lat: NaN, lng: 0 } }],
      ["asignarConductor", { grupoId: "grupo-1", fecha: "ayer", tramo: "ida", familiaId: null }],
      ["asignarConductor", { grupoId: "grupo-1", fecha: "2026-01-05", tramo: "noche", familiaId: null }],
      ["editarHorarioGrupo", { grupoId: "grupo-1", dias: ["sab"], horaIda: "08:30", horaVuelta: "16:00" }],
      ["editarHorarioGrupo", { grupoId: "grupo-1", dias: ["lun"], horaIda: "25:00", horaVuelta: "16:00" }],
      ["responderSolicitud", { solicitudId: "sol-1", aceptar: "si" }],
      ["reordenarPunto", { grupoId: "g", puntoId: "p", sentido: "izquierda" }],
      ["solicitarVerificacion", { tipo: "pasaporte" }],
      ["pasoSimulacion", { turnoId: "t", paso: { tipo: "salto" } }],
      ["solicitarAcceso", { qrTexto: "x".repeat(301) }],
      ["aprobarFamilia", {}],
    ];
    for (const [tipo, args] of malos) await rechaza({ tipo, args }, SERGIO, 400);
  });
  it("hay una acción por cada acción del almacén", () => {
    const esperadas = "solicitarAcceso aprobarFamilia rechazarFamilia darDeBaja regenerarQr enviarSolicitud responderSolicitud cancelarSolicitud editarHorarioGrupo asignarConductor repartirSemana anadirPunto moverPunto renombrarPunto eliminarPunto reordenarPunto enviarMensaje respuestaSimulada solicitarVerificacion revisarVerificacion valorar marcarRecogido marcarEntrega marcarLlegada prepararSimulacion pasoSimulacion limpiarSimulacion".split(" ");
    expect(Object.keys(ACCIONES).sort()).toEqual(esperadas.sort());
  });
});

describe("acciones", () => {
  it("enviarMensaje guarda el mensaje y devuelve versión y datos", async () => {
    const db = nuevaDb();
    const r = await ejecutarAccion({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-1", texto: "  hola  " } }, SERGIO, ahora, db);
    expect(r.resultado.error).toBeUndefined();
    expect(r.version).toBe(2);
    expect(db.doc!.data.mensajes.at(-1)).toMatchObject({ texto: "hola", autorFamiliaId: "fam-1-1" });
  });
  it("enviarMensaje dice quién responderá: una familia del seed sí, dos registradas no", async () => {
    const dm = "dm:fam-1-1:fam-1-10";
    const r = await ejecutarAccion({ tipo: "enviarMensaje", args: { conversacionId: dm, texto: "hola" } }, SERGIO, ahora, nuevaDb());
    expect(r.resultado.respondera).toMatchObject({ usuarioId: "usr-fam-1-10" });
    // dos familias creadas por personas (ids que no son del seed), validadas y del mismo colegio
    const seed = crearSeed();
    const f = seed.familias.find((x) => x.id === "fam-1-1")!;
    const familias = ["fam-nueva-a", "fam-nueva-b"].map((id) => ({ ...f, id }));
    const usuarios = familias.map((x) => ({ ...seed.usuarios.find((u) => u.familiaId === "fam-1-1")!, id: `usr-${x.id}`, familiaId: x.id, email: `${x.id}@ejemplo.com` }));
    const db = dbFalsa({ data: { ...seed, familias: [...seed.familias, ...familias], usuarios: [...seed.usuarios, ...usuarios] }, version: 1 });
    const n = await ejecutarAccion({ tipo: "enviarMensaje", args: { conversacionId: "dm:fam-nueva-a:fam-nueva-b", texto: "hola" } }, "usr-fam-nueva-a", ahora, db);
    expect(n.resultado.error).toBeUndefined();
    expect(n.resultado.respondera).toBeNull();
  });
  it("un error de la regla no guarda nada", async () => {
    const db = nuevaDb();
    const r = await ejecutarAccion({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-4", texto: "hola" } }, SERGIO, ahora, db);
    expect(r.resultado.error).toBeTruthy();
    expect(db.guardados).toBe(0);
  });
  it("una acción de admin la ejecuta el admin y no una familia", async () => {
    const db = nuevaDb();
    const pendiente = db.doc!.data.familias.find((f) => f.estado === "pendiente" && f.colegioId === "colegio-lospinos")!;
    const cuerpo = { tipo: "aprobarFamilia", args: { familiaId: pendiente.id } };
    expect((await ejecutarAccion(cuerpo, SERGIO, ahora, db)).resultado.error).toBeTruthy();
    expect((await ejecutarAccion(cuerpo, "usr-admin-1", ahora, db)).resultado.error).toBeUndefined();
    expect(db.doc!.data.familias.find((f) => f.id === pendiente.id)!.estado).toBe("validada");
  });
  it("un usuario que ya no existe: 401", async () => {
    await rechaza({ tipo: "regenerarQr", args: {} }, "usr-fantasma", 401);
  });
  it("solicitarAcceso verifica la firma del QR con los secretos reales", async () => {
    const db = nuevaDb();
    const ivan = "usr-fam-1-16";
    const mala = await ejecutarAccion({ tipo: "solicitarAcceso", args: { qrTexto: "kidsgo:1:colegio-lospinos:1:firmafalsa" } }, ivan, ahora, db);
    expect(mala.resultado.error).toBeTruthy();
    expect(db.guardados).toBe(0);
    const { firmarQr } = await import("@/lib/qr");
    const texto = await firmarQr(db.doc!.data.colegios[0]);
    const ok = await ejecutarAccion({ tipo: "solicitarAcceso", args: { qrTexto: texto } }, ivan, ahora, db);
    expect(ok.resultado).toMatchObject({ colegioNombre: "CEIP Los Pinos" });
    expect(db.doc!.data.familias.find((f) => f.id === "fam-1-16")!.estado).toBe("pendiente");
    expect(JSON.stringify(ok.resultado)).not.toContain("kg-");
  });
});

describe("respuestaSimulada", () => {
  const ultimo = (db: ReturnType<typeof nuevaDb>) => db.doc!.data.mensajes.at(-1)!;
  it("solo responde tras un mensaje propio, y una sola vez", async () => {
    const db = nuevaDb();
    const cuerpo = { tipo: "respuestaSimulada", args: { conversacionId: "grupo:grupo-1" } };
    const antes = db.doc!.data.mensajes.length;
    // El último mensaje del seed no es de Sergio, o aun siéndolo se comprueba abajo: forzamos el caso.
    db.doc!.data.mensajes = db.doc!.data.mensajes.filter((m) => m.conversacionId !== "grupo:grupo-1");
    expect((await ejecutarAccion(cuerpo, SERGIO, ahora, db)).resultado.error).toBeTruthy();
    expect(db.guardados).toBe(0);
    await ejecutarAccion({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-1", texto: "¿A qué hora salimos?" } }, SERGIO, ahora, db);
    const r = await ejecutarAccion(cuerpo, SERGIO, new Date(ahora.getTime() + 2000), db);
    expect(r.resultado.error).toBeUndefined();
    expect(ultimo(db).autorFamiliaId).not.toBe("fam-1-1");
    expect(ultimo(db).texto).toBe("Yo estaré a las 8:45 en el punto de siempre");
    const guardados = db.guardados;
    expect((await ejecutarAccion(cuerpo, SERGIO, ahora, db)).resultado.error).toBeTruthy(); // ya no es el último de Sergio
    expect(db.guardados).toBe(guardados);
    expect(antes).toBeGreaterThan(0);
  });
  it("no responde a quien no puede ver la conversación ni en la de otro", async () => {
    const db = nuevaDb();
    await ejecutarAccion({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-1", texto: "hola" } }, SERGIO, ahora, db);
    const g = db.guardados;
    expect((await ejecutarAccion({ tipo: "respuestaSimulada", args: { conversacionId: "grupo:grupo-1" } }, "usr-fam-1-10", ahora, db)).resultado.error).toBeTruthy();
    expect(db.guardados).toBe(g);
  });
});

describe("respuestaSimulada solo con familias del seed", () => {
  it("la respuesta va marcada como simulada y mensajesDe lo expone", async () => {
    const db = nuevaDb();
    await ejecutarAccion({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-1", texto: "hola" } }, SERGIO, ahora, db);
    await ejecutarAccion({ tipo: "respuestaSimulada", args: { conversacionId: "grupo:grupo-1" } }, SERGIO, new Date(ahora.getTime() + 1000), db);
    const m = mensajesDe(db.doc!.data, SERGIO, "grupo:grupo-1").slice(-2);
    expect(m[0]).toMatchObject({ esMio: true });
    expect(m[0].simulado).toBeUndefined();
    expect(m[1]).toMatchObject({ esMio: false, simulado: true });
  });
  it("si el otro miembro lo registró una persona, no responde", async () => {
    const db = nuevaDb();
    const d = db.doc!.data;
    const real = { ...d.familias.find((f) => f.id === "fam-1-2")!, id: "fam-reg-1" };
    db.doc = { ...db.doc!, data: { ...d, familias: [...d.familias, real], grupos: d.grupos.map((g) => (g.id === "grupo-1" ? { ...g, familiaIds: ["fam-1-1", "fam-reg-1"] } : g)) } };
    await ejecutarAccion({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-1", texto: "hola" } }, SERGIO, ahora, db);
    const g = db.guardados;
    const r = await ejecutarAccion({ tipo: "respuestaSimulada", args: { conversacionId: "grupo:grupo-1" } }, SERGIO, ahora, db);
    expect(r.resultado.error).toBeTruthy();
    expect(db.guardados).toBe(g);
  });
});

describe("límites y texto", () => {
  it("recorta los mensajes más antiguos a MAX_MENSAJES_POR_CONVERSACION", async () => {
    const db = nuevaDb();
    const d = db.doc!.data;
    const mensajes = Array.from({ length: MAX_MENSAJES_POR_CONVERSACION }, (_, i) => ({ id: `m${i}`, conversacionId: "grupo:grupo-1", autorFamiliaId: "fam-1-2", texto: `t${i}`, fecha: "2020-01-01T00:00:00.000Z" }));
    db.doc = { ...db.doc!, data: { ...d, mensajes } };
    await ejecutarAccion({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-1", texto: "nuevo" } }, SERGIO, ahora, db);
    const ms = db.doc!.data.mensajes;
    expect(ms).toHaveLength(MAX_MENSAJES_POR_CONVERSACION);
    expect(ms.some((m) => m.id === "m0")).toBe(false);
    expect(ms.at(-1)!.texto).toBe("nuevo");
  });
  it("fechas y lunes dentro de ±8 semanas, y el lunes tiene que ser lunes", async () => {
    const lunes = fechaLocal(lunesDeSemana(ahora));
    const lejos = sumarDias(lunes, (SEMANAS_MARGEN + 1) * 7);
    await rechaza({ tipo: "repartirSemana", args: { grupoId: "grupo-1", lunes: lejos } }, SERGIO, 400);
    await rechaza({ tipo: "repartirSemana", args: { grupoId: "grupo-1", lunes: sumarDias(lunes, 1) } }, SERGIO, 400);
    await rechaza({ tipo: "repartirSemana", args: { grupoId: "grupo-1", lunes: sumarDias(lunes, -(SEMANAS_MARGEN + 1) * 7) } }, SERGIO, 400);
    await rechaza({ tipo: "asignarConductor", args: { grupoId: "grupo-1", fecha: lejos, tramo: "ida", familiaId: null } }, SERGIO, 400);
    await rechaza({ tipo: "asignarConductor", args: { grupoId: "grupo-1", fecha: "2026-02-30", tramo: "ida", familiaId: null } }, SERGIO, 400);
    const db = nuevaDb();
    const ok = await ejecutarAccion({ tipo: "repartirSemana", args: { grupoId: "grupo-1", lunes: sumarDias(lunes, 14) } }, SERGIO, ahora, db);
    expect(ok.resultado.error).toBeUndefined();
  });
  it("rechaza caracteres de control y bidi; el chat admite saltos de línea", async () => {
    await rechaza({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-1", texto: "hola‮atras" } }, SERGIO, 400);
    await rechaza({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-1", texto: "a\u0000b" } }, SERGIO, 400);
    await rechaza({ tipo: "anadirPunto", args: { grupoId: "grupo-1", nombre: "a\nb", ubicacion: { lat: 40, lng: -4 } } }, SERGIO, 400);
    const db = nuevaDb();
    const r = await ejecutarAccion({ tipo: "enviarMensaje", args: { conversacionId: "grupo:grupo-1", texto: "línea 1\nlínea 2" } }, SERGIO, ahora, db);
    expect(r.resultado.error).toBeUndefined();
  });
  it("el límite de bytes del cuerpo da 413", async () => {
    const grande = "x".repeat(MAX_BODY_BYTES + 1);
    await expect(cuerpoJson(new Request("http://x/api", { method: "POST", body: grande }))).rejects.toMatchObject({ status: 413 });
    await expect(cuerpoJson(new Request("http://x/api", { method: "POST", body: "{}", headers: { "content-length": String(MAX_BODY_BYTES + 1) } }))).rejects.toMatchObject({ status: 413 });
    expect(await cuerpoJson(new Request("http://x/api", { method: "POST", body: '{"a":1}' }))).toEqual({ a: 1 });
  });
});
