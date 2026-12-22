import { describe, expect, it } from "vitest";
import { crearSeed } from "@/data/seed";
import { aprobarFamilia, cancelarSolicitud, darDeBaja, enviarSolicitud, marcarSolicitud, rechazarFamilia, regenerarQr, responderSolicitud } from "./acciones";
import { solicitudesRecibidas } from "./acceso";

const estado = (d: ReturnType<typeof crearSeed>, id: string) => d.familias.find((f) => f.id === id)!.estado;

describe("acciones del admin", () => {
  it("aprobar y rechazar pendientes de su colegio", () => {
    const d = crearSeed();
    expect(estado(aprobarFamilia(d, "usr-admin-1", "fam-1-14"), "fam-1-14")).toBe("validada");
    expect(estado(rechazarFamilia(d, "usr-admin-1", "fam-1-15"), "fam-1-15")).toBe("rechazada");
  });
  it("no hace nada si no es admin, es de otro colegio o no hay sesión", () => {
    const d = crearSeed();
    expect(aprobarFamilia(d, "usr-fam-1-1", "fam-1-14")).toBe(d);
    expect(aprobarFamilia(d, "usr-admin-2", "fam-1-14")).toBe(d);
    expect(rechazarFamilia(d, null, "fam-1-14")).toBe(d);
    expect(darDeBaja(d, "usr-admin-2", "fam-1-1")).toBe(d);
    expect(darDeBaja(d, "usr-fam-1-2", "fam-1-1")).toBe(d);
    expect(regenerarQr(d, "usr-fam-1-1")).toBe(d);
    expect(regenerarQr(d, null)).toBe(d);
  });
  it("no aprueba a quien no está pendiente", () => {
    const d = crearSeed();
    expect(aprobarFamilia(d, "usr-admin-1", "fam-1-1")).toBe(d);
    expect(aprobarFamilia(d, "usr-admin-1", "fam-1-16")).toBe(d);
  });
  it("dar de baja saca de los grupos y cancela solicitudes pendientes", () => {
    const d = crearSeed();
    d.solicitudes = [
      { id: "s1", deFamiliaId: "fam-1-1", aFamiliaId: "fam-1-10", colegioId: d.colegios[0].id, estado: "pendiente", creadaEn: "x" },
      { id: "s2", deFamiliaId: "fam-1-10", aFamiliaId: "fam-1-2", colegioId: d.colegios[0].id, estado: "aceptada", creadaEn: "x" },
      { id: "s3", deFamiliaId: "fam-1-10", aFamiliaId: "fam-1-11", colegioId: d.colegios[0].id, estado: "pendiente", creadaEn: "x" },
    ];
    const r = darDeBaja(d, "usr-admin-2", "fam-2-1");
    expect(r).not.toBe(d); // fam-2-1 es del colegio 2
    const r1 = darDeBaja(d, "usr-admin-1", "fam-1-1");
    expect(estado(r1, "fam-1-1")).toBe("baja");
    expect(r1.grupos.some((g) => g.familiaIds.includes("fam-1-1"))).toBe(false);
    expect(r1.solicitudes.map((s) => s.estado)).toEqual(["rechazada", "aceptada", "pendiente"]);
  });
  it("dar de baja quita sus puntos de recogida y sus turnos pendientes", () => {
    const d = crearSeed();
    expect(d.turnos.some((t) => t.conductorFamiliaId === "fam-1-1" && t.estado === "pendiente")).toBe(true);
    const r = darDeBaja(d, "usr-admin-1", "fam-1-1");
    expect(r.grupos.flatMap((g) => g.puntos).some((p) => p.familiaId === "fam-1-1")).toBe(false);
    expect(r.grupos[0].puntos.some((p) => p.familiaId === "fam-1-2")).toBe(true);
    expect(r.turnos.some((t) => t.conductorFamiliaId === "fam-1-1" && t.estado === "pendiente")).toBe(false);
    expect(r.turnos.some((t) => t.conductorFamiliaId === "fam-1-1" && t.estado === "completado")).toBe(d.turnos.some((t) => t.conductorFamiliaId === "fam-1-1" && t.estado === "completado"));
  });
  it("no da de baja a 'sin_solicitud'", () => {
    const d = crearSeed();
    expect(darDeBaja(d, "usr-admin-1", "fam-1-16")).toBe(d);
  });
  it("regenerar sube la versión solo de su colegio", () => {
    const d = crearSeed();
    const r = regenerarQr(d, "usr-admin-2");
    expect(r.colegios.map((c) => c.qrVersion)).toEqual([1, 2, 1, 1]);
  });
});

describe("marcarSolicitud", () => {
  it("sin_solicitud y rechazada pasan a pendiente; baja y validada no", () => {
    const d = crearSeed();
    expect(estado(marcarSolicitud(d, "usr-fam-1-16", "ahora"), "fam-1-16")).toBe("pendiente");
    const rech = rechazarFamilia(d, "usr-admin-1", "fam-1-14");
    expect(estado(marcarSolicitud(rech, "usr-fam-1-14", "ahora"), "fam-1-14")).toBe("pendiente");
    const baja = darDeBaja(d, "usr-admin-1", "fam-1-1");
    expect(marcarSolicitud(baja, "usr-fam-1-1", "ahora")).toBe(baja);
    expect(marcarSolicitud(d, "usr-fam-1-2", "ahora")).toBe(d);
  });
});

describe("enviarSolicitud", () => {
  const d = crearSeed();
  const rechaza = (r: { data: unknown; error?: string }, motivo: string) => {
    expect(r.data).toBe(d);
    expect(r.error).toBe(motivo);
  };
  it("crea una solicitud pendiente, con grupoId si se invita", () => {
    const r = enviarSolicitud(d, "usr-fam-1-1", "fam-1-11", undefined, "ahora");
    expect(r.error).toBeUndefined();
    expect(r.data.solicitudes.at(-1)).toMatchObject({ deFamiliaId: "fam-1-1", aFamiliaId: "fam-1-11", estado: "pendiente", creadaEn: "ahora" });
    expect(r.data.solicitudes.at(-1)!.grupoId).toBeUndefined();
    expect(enviarSolicitud(d, "usr-fam-1-1", "fam-1-11", "grupo-1").data.solicitudes.at(-1)!.grupoId).toBe("grupo-1");
  });
  it("no envía si no está validada, a sí misma, a otro colegio o a una no validada", () => {
    rechaza(enviarSolicitud(d, "usr-fam-1-14", "fam-1-11"), "Tu familia aún no está validada por el colegio.");
    rechaza(enviarSolicitud(d, "usr-admin-1", "fam-1-11"), "Tu familia aún no está validada por el colegio.");
    rechaza(enviarSolicitud(d, null, "fam-1-11"), "Tu familia aún no está validada por el colegio.");
    rechaza(enviarSolicitud(d, "usr-fam-1-1", "fam-1-1"), "No puedes enviarte una solicitud a ti misma.");
    rechaza(enviarSolicitud(d, "usr-fam-1-1", "fam-2-1"), "Esa familia no está disponible.");
    rechaza(enviarSolicitud(d, "usr-fam-1-1", "fam-1-14"), "Esa familia no está disponible.");
    rechaza(enviarSolicitud(d, "usr-fam-1-1", "no-existe"), "Esa familia no está disponible.");
  });
  it("no duplica una pendiente, en ningún sentido", () => {
    rechaza(enviarSolicitud(d, "usr-fam-1-1", "fam-1-12"), "Ya hay una solicitud pendiente con esta familia."); // sol-3, enviada
    rechaza(enviarSolicitud(d, "usr-fam-1-1", "fam-1-13"), "Ya hay una solicitud pendiente con esta familia."); // sol-1, recibida
    rechaza(enviarSolicitud(d, "usr-fam-1-13", "fam-1-1"), "Ya hay una solicitud pendiente con esta familia.");
  });
  it("con grupo: debe ser suyo y la destinataria no estar ya en él", () => {
    rechaza(enviarSolicitud(d, "usr-fam-1-1", "fam-1-11", "grupo-2"), "Solo puedes invitar a tus propios grupos."); // no es de fam-1-1
    rechaza(enviarSolicitud(d, "usr-fam-1-1", "fam-1-11", "no-existe"), "Solo puedes invitar a tus propios grupos.");
    rechaza(enviarSolicitud(d, "usr-fam-1-1", "fam-1-2", "grupo-1"), "Esa familia ya está en el grupo."); // ya está
  });
  it("sin grupo: no si ya comparten alguno", () => {
    rechaza(enviarSolicitud(d, "usr-fam-1-1", "fam-1-2"), "Ya compartes trayecto con esa familia.");
  });
  it("no repite una invitación pendiente al mismo grupo", () => {
    const x = enviarSolicitud(d, "usr-fam-1-4", "fam-1-11", "grupo-2").data;
    expect(enviarSolicitud(x, "usr-fam-1-4", "fam-1-11", "grupo-2").error).toBe("Ya hay una solicitud pendiente con esta familia.");
    expect(enviarSolicitud(x, "usr-fam-1-5", "fam-1-11", "grupo-2").error).toBe("Esa familia ya tiene una invitación pendiente a este grupo."); // otra miembro, mismo grupo y destinataria
  });
  it("los ids no se reutilizan tras cancelar", () => {
    const a = enviarSolicitud(d, "usr-fam-1-1", "fam-1-11");
    const id = a.data.solicitudes.at(-1)!.id;
    const sinA = cancelarSolicitud(a.data, "usr-fam-1-1", id).data;
    expect(enviarSolicitud(sinA, "usr-fam-1-1", "fam-1-11").data.solicitudes.map((s) => s.id)).not.toContain(id);
    expect(new Set(a.data.solicitudes.map((s) => s.id)).size).toBe(a.data.solicitudes.length);
  });
});

describe("responderSolicitud", () => {
  const d = crearSeed();
  it("solo la destinataria, y solo si sigue pendiente", () => {
    for (const u of ["usr-fam-1-13", "usr-fam-1-2", "usr-admin-1", null]) expect(responderSolicitud(d, u, "sol-1", true).data).toBe(d);
    const ya = responderSolicitud(d, "usr-fam-1-1", "sol-1", false).data;
    expect(ya.solicitudes.find((s) => s.id === "sol-1")!.estado).toBe("rechazada");
    expect(responderSolicitud(ya, "usr-fam-1-1", "sol-1", true).error).toBe("Esta solicitud ya no está pendiente.");
  });
  it("rechazar no crea grupos", () => {
    expect(responderSolicitud(d, "usr-fam-1-1", "sol-1", false).data.grupos).toHaveLength(d.grupos.length);
  });
  it("no responde si alguna de las dos dejó de estar validada", () => {
    const sinRemitente = darDeBaja(d, "usr-admin-1", "fam-1-13");
    expect(responderSolicitud(sinRemitente, "usr-fam-1-1", "sol-1", true).error).toBe("Esta solicitud ya no está pendiente.") // dar de baja rechaza sus solicitudes;
  });
  it("aceptar con grupoId añade la familia y su punto de recogida aproximado", () => {
    const r = responderSolicitud(d, "usr-fam-1-1", "sol-2", true);
    const g = r.data.grupos.find((x) => x.id === "grupo-2")!;
    expect(r.grupoId).toBe("grupo-2");
    expect(g.familiaIds).toContain("fam-1-1");
    expect(g.puntos.find((p) => p.familiaId === "fam-1-1")!.ubicacion).toEqual(d.familias.find((f) => f.id === "fam-1-1")!.casa);
    expect(r.data.solicitudes.find((s) => s.id === "sol-2")!.estado).toBe("aceptada");
    expect(r.data.grupos).toHaveLength(d.grupos.length);
  });
  it("aceptar sin grupoId crea un grupo con los días compatibles y las horas más comunes", () => {
    const x = crearSeed();
    const horario = (e: string, s: string) => ({ lun: { entrada: e, salida: s }, mar: { entrada: e, salida: s }, mie: null, jue: { entrada: "09:00", salida: "14:00" }, vie: null });
    x.familias.find((f) => f.id === "fam-1-13")!.horarios = horario("08:30", "16:00");
    x.familias.find((f) => f.id === "fam-1-1")!.horarios = { ...horario("08:40", "16:05"), jue: { entrada: "08:00", salida: "17:30" } };
    const r = responderSolicitud(x, "usr-fam-1-1", "sol-1", true);
    const g = r.data.grupos.find((y) => y.id === r.grupoId)!;
    const [a, b] = ["fam-1-13", "fam-1-1"].map((id) => x.familias.find((f) => f.id === id)!.progenitor.nombre.split(" ")[1]);
    expect(g.nombre).toBe(`Grupo ${a} · ${b}`);
    expect(g.dias).toEqual(["lun", "mar"]);
    expect(g.horaIda).toBe("08:30"); // empate 08:30 / 08:40: la más temprana
    expect(g.horaVuelta).toBe("16:05"); // empate 16:00 / 16:05: la más tardía
    expect(g.familiaIds).toEqual(["fam-1-13", "fam-1-1"]);
    expect(g.puntos).toHaveLength(2);
    expect(g.puntos.map((p) => p.familiaId)).toEqual(["fam-1-13", "fam-1-1"]);
    expect(r.data.turnos).toBe(x.turnos);
  });
  it("no crea un grupo duplicado y, al entrar en un grupo, se rechazan las otras pendientes con sus miembros", () => {
    const x = enviarSolicitud(d, "usr-fam-1-1", "fam-1-5").data; // fam-1-1 propone grupo nuevo a fam-1-5
    const xid = x.solicitudes.at(-1)!.id;
    const r = responderSolicitud(x, "usr-fam-1-1", "sol-2", true); // fam-1-1 acepta grupo-2, donde está fam-1-5
    expect(r.error).toBeUndefined();
    expect(r.data.solicitudes.find((s) => s.id === xid)!.estado).toBe("rechazada");
    const r2 = responderSolicitud(r.data, "usr-fam-1-5", xid, true);
    expect(r2.error).toBe("Esta solicitud ya no está pendiente.");
    expect(r2.data).toBe(r.data);
    // aunque la solicitud siguiera pendiente, comparten grupo: no se crea otro
    const forzada = { ...r.data, solicitudes: r.data.solicitudes.map((s) => (s.id === xid ? { ...s, estado: "pendiente" as const } : s)) };
    const r3 = responderSolicitud(forzada, "usr-fam-1-5", xid, true);
    expect(r3.error).toBe("Ya compartes trayecto con esa familia.");
    expect(r3.data.grupos).toHaveLength(forzada.grupos.length);
  });
  it("al aceptar un grupo nuevo se rechazan las invitaciones pendientes entre ambas y a ese grupo", () => {
    const x = enviarSolicitud(d, "usr-fam-1-1", "fam-1-13", undefined).error; // ya hay sol-1 en sentido contrario
    expect(x).toBe("Ya hay una solicitud pendiente con esta familia.");
    const r = responderSolicitud(d, "usr-fam-1-1", "sol-1", true);
    expect(r.data.solicitudes.find((s) => s.id === "sol-1")!.estado).toBe("aceptada");
    expect(r.data.solicitudes.find((s) => s.id === "sol-2")!.estado).toBe("pendiente"); // fam-1-4 no está en el grupo nuevo
    expect(r.data.solicitudes.find((s) => s.id === "sol-3")!.estado).toBe("pendiente");
    expect(r.grupoNombre).toBeTruthy();
  });
  it("rechaza solicitudes manipuladas entre colegios", () => {
    const x = crearSeed();
    x.solicitudes.push({ id: "sol-x", deFamiliaId: "fam-2-1", aFamiliaId: "fam-1-1", colegioId: x.colegios[0].id, estado: "pendiente", creadaEn: "x" });
    expect(responderSolicitud(x, "usr-fam-1-1", "sol-x", true).data).toBe(x);
    x.solicitudes.push({ id: "sol-y", deFamiliaId: "fam-1-4", aFamiliaId: "fam-1-1", grupoId: "grupo-4", colegioId: x.colegios[0].id, estado: "pendiente", creadaEn: "x" });
    expect(responderSolicitud(x, "usr-fam-1-1", "sol-y", true).error).toBe("El grupo ya no está disponible.");
  });
  it("sin días compatibles usa los días en que ambas tienen horario", () => {
    const x = crearSeed();
    x.familias.find((f) => f.id === "fam-1-13")!.horarios = { lun: { entrada: "08:00", salida: "14:00" }, mar: null, mie: { entrada: "08:00", salida: "14:00" }, jue: null, vie: null };
    x.familias.find((f) => f.id === "fam-1-1")!.horarios = { lun: { entrada: "09:30", salida: "17:00" }, mar: { entrada: "09:30", salida: "17:00" }, mie: { entrada: "09:30", salida: "17:00" }, jue: null, vie: null };
    const r = responderSolicitud(x, "usr-fam-1-1", "sol-1", true);
    const g = r.data.grupos.find((y) => y.id === r.grupoId)!;
    expect(g.dias).toEqual(["lun", "mie"]);
    expect(g.horaIda).toBe("08:00"); // sin coincidencias: todos los días del grupo, empate → la más temprana
    expect(g.horaVuelta).toBe("17:00"); // empate → la más tardía
  });
  it("la hora de ida solo cuenta días con entrada compatible, la de vuelta los de salida compatible", () => {
    const x = crearSeed();
    const h = (e: string, s: string) => ({ entrada: e, salida: s });
    x.familias.find((f) => f.id === "fam-1-13")!.horarios = { lun: h("08:30", "14:00"), mar: h("08:30", "14:00"), mie: h("09:00", "16:00"), jue: null, vie: null };
    x.familias.find((f) => f.id === "fam-1-1")!.horarios = { lun: h("08:30", "17:00"), mar: h("08:30", "17:00"), mie: h("09:00", "16:00"), jue: null, vie: null };
    const g = (r: ReturnType<typeof responderSolicitud>) => r.data.grupos.find((y) => y.id === r.grupoId)!;
    const r = g(responderSolicitud(x, "usr-fam-1-1", "sol-1", true));
    expect(r.dias).toEqual(["lun", "mar", "mie"]);
    expect(r.horaIda).toBe("08:30"); // lun, mar y mié coinciden: 08:30 x4 frente a 09:00 x2
    expect(r.horaVuelta).toBe("16:00"); // solo mié coincide en salida
  });
  it("el nombre del grupo usa el primer apellido: la penúltima palabra con 3 o más, la última con 2", () => {
    const x = crearSeed();
    x.familias.find((f) => f.id === "fam-1-13")!.progenitor.nombre = "Elena Ruiz";
    x.familias.find((f) => f.id === "fam-1-1")!.progenitor.nombre = "Ana María Gil Soto";
    const r = responderSolicitud(x, "usr-fam-1-1", "sol-1", true);
    expect(r.data.grupos.find((y) => y.id === r.grupoId)!.nombre).toBe("Grupo Ruiz · Gil");
  });
  it("sin días compatibles el grupo es de lunes a viernes", () => {
    const x = crearSeed();
    x.familias.find((f) => f.id === "fam-1-13")!.horarios = { lun: null, mar: null, mie: null, jue: null, vie: null };
    const r = responderSolicitud(x, "usr-fam-1-1", "sol-1", true);
    expect(r.data.grupos.find((y) => y.id === r.grupoId)!.dias).toEqual(["lun", "mar", "mie", "jue", "vie"]);
  });
});

describe("cancelarSolicitud", () => {
  const d = crearSeed();
  it("solo quien la envió y si sigue pendiente; la elimina", () => {
    expect(cancelarSolicitud(d, "usr-fam-1-12", "sol-3").data).toBe(d);
    expect(cancelarSolicitud(d, "usr-admin-1", "sol-3").data).toBe(d);
    const r = cancelarSolicitud(d, "usr-fam-1-1", "sol-3");
    expect(r.data.solicitudes.some((s) => s.id === "sol-3")).toBe(false);
    const resp = responderSolicitud(d, "usr-fam-1-1", "sol-1", false).data;
    expect(cancelarSolicitud(resp, "usr-fam-1-13", "sol-1").error).toBe("No se puede cancelar esta solicitud.");
  });
});

describe("solicitudesRecibidas", () => {
  const d = crearSeed();
  it("solo pendientes de la familia actual", () => {
    expect(solicitudesRecibidas(d, "usr-fam-1-1").map((s) => s.solicitud.id)).toEqual(["sol-1", "sol-2"]);
    expect(solicitudesRecibidas(d, "usr-fam-1-5")).toEqual([]);
    expect(solicitudesRecibidas(d, "usr-admin-1")).toEqual([]);
    expect(solicitudesRecibidas(d, null)).toEqual([]);
  });
  it("oculta las de familias que ya no están validadas", () => {
    const x = darDeBaja(d, "usr-admin-1", "fam-1-4");
    expect(solicitudesRecibidas(x, "usr-fam-1-1").map((s) => s.solicitud.id)).toEqual(["sol-1"]);
  });
});
