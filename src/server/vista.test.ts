import { describe, expect, it } from "vitest";
import { crearSeed } from "@/data/seed";
import { comparteGrupo, cuentasDemo, estaVerificada, familiaDeUsuario, familiasDelColegio, familiasVisibles, grupoVisible, gruposVisibles, horaDeFranja, miembrosDeGrupo, miFamilia, nombreCorto, proximoViaje, puedeConducir, recuentoViajes, solicitudesPendientes, solicitudesRecibidas, solicitudPendienteEntre, turnosDeGrupo, usuarioActual } from "@/lib/acceso";
import { cabeceraConversacion, conversacionesVisibles, mensajesDe, puedeVerConversacion } from "@/lib/chat";
import { comentariosRecientes, valorar, miValoracion, puedeValorar, resumenValoraciones, totalVerificacionesPendientes, verificacionesPendientes, viajesPorValorar } from "@/lib/confianza";
import { candidatas } from "@/lib/emparejar";
import { fechaLocal, lunesDeSemana, sumarDias } from "@/lib/fechas";
import type { DemoData, EstadoFamilia, Familia } from "@/lib/types";
import { avisosPorDia, avisosVisibles, pasoSimulacion, prepararSimulacion, turnosDeHoyComoConductor, viajeDelConductor, viajeSimulado } from "@/lib/viaje";
import { vistaPara } from "./vista";

const ahora = new Date();
const hoy = fechaLocal(ahora);
const lunes = fechaLocal(lunesDeSemana(ahora));

/** Las familias van recortadas en la vista (hijos, email, y las que solo firman un mensaje o un turno): aquí se comparan por lo que se muestra. */
const norm = (x: unknown) =>
  JSON.parse(
    JSON.stringify(x, (_k, v) =>
      v && typeof v === "object" && "qrSecret" in v ? { ...v, qrSecret: "" }
      : v && typeof v === "object" && "progenitor" in v ? { id: v.id, colegioId: v.colegioId, nombre: v.progenitor.nombre, validada: v.estado === "validada" }
      : v,
    ),
  );
/** Para las familias que sí se ven: todo igual salvo los hijos (solo su número) y el email. */
const normFamilia = (f: Familia) => ({ ...f, progenitor: { ...f.progenitor, email: "" }, hijos: f.hijos.length });

/** Todos los selectores que usan las pantallas (src/app y src/components), con los parámetros que reciben. */
function selectores(d: DemoData, uid: string | null, convs: string[], turnoIds: string[], grupoIds: string[]) {
  const yo = miFamilia(d, uid);
  // El admin no recibe las familias de baja.
  const visibles = familiasVisibles(d, uid).filter((f) => !(usuarioActual(d, uid)?.rol === "admin" && f.estado === "baja"));
  const gv = gruposVisibles(d, uid);
  const conGrupo = [...visibles, ...(yo ? [yo] : [])];
  return norm({
    usuario: { ...usuarioActual(d, uid), password: "" },
    familia: familiaDeUsuario(d, usuarioActual(d, uid)),
    yo,
    visibles,
    pendientes: solicitudesPendientes(d, uid),
    delColegio: familiasDelColegio(d, uid),
    verificacionesPendientes: verificacionesPendientes(d, uid),
    totalVerif: totalVerificacionesPendientes(d, uid),
    grupos: gv,
    grupoVisible: grupoIds.map((g) => grupoVisible(d, uid, g)),
    miembros: grupoIds.map((g) => miembrosDeGrupo(d, uid, g)),
    turnosDeGrupo: grupoIds.flatMap((g) => [lunes, sumarDias(lunes, -7), sumarDias(lunes, 7)].map((l) => turnosDeGrupo(d, uid, g, l))),
    recuento: grupoIds.map((g) => recuentoViajes(d, uid, g)),
    proximo: grupoIds.map((g) => proximoViaje(d, uid, g, ahora)),
    puedeConducir: gv.flatMap((g) => conGrupo.map((f) => puedeConducir(d, f, g))),
    horas: gv.map((g) => [horaDeFranja(g, "ida"), horaDeFranja(g, "vuelta")]),
    verificada: conGrupo.map(estaVerificada),
    nombres: conGrupo.map(nombreCorto),
    entre: yo ? visibles.map((f) => solicitudPendienteEntre(d, yo.id, f.id)) : [],
    comparte: yo ? visibles.map((f) => comparteGrupo(d, yo.id, f.id)) : [],
    recibidas: solicitudesRecibidas(d, uid),
    candidatas: [candidatas(d, uid), candidatas(d, uid, { maxKm: 5, soloVerificadas: true }), candidatas(d, uid, { maxKm: 5, coche: "necesita_plaza", soloHorarioCompatible: true })],
    conversaciones: conversacionesVisibles(d, uid),
    puedeVer: convs.map((c) => puedeVerConversacion(d, uid, c)),
    cabeceras: convs.map((c) => cabeceraConversacion(d, uid, c)),
    mensajes: convs.map((c) => mensajesDe(d, uid, c)),
    resumen: conGrupo.map((f) => resumenValoraciones(d, f.id)),
    comentarios: conGrupo.map((f) => comentariosRecientes(d, uid, f.id, 5)),
    porValorar: viajesPorValorar(d, uid, ahora),
    puedeValorar: turnoIds.map((t) => puedeValorar(d, uid, t)),
    miValoracion: turnoIds.map((t) => miValoracion(d, uid, t)),
    viajeConductor: turnoIds.map((t) => viajeDelConductor(d, uid, t, ahora)),
    viajeSimulado: turnoIds.map((t) => viajeSimulado(d, uid, t)),
    hoyConductor: turnosDeHoyComoConductor(d, uid, ahora),
    avisos: avisosVisibles(d, uid),
    avisosHoy: avisosPorDia(d, uid, hoy),
  });
}

/** Seed con casos extra: viaje de hoy en curso, simulación, mensajes directos y valoraciones con comentario. */
function escenario(estados: Record<string, EstadoFamilia> = {}): DemoData {
  let d = crearSeed();
  d = { ...d, familias: d.familias.map((f) => (estados[f.id] ? { ...f, estado: estados[f.id] } : f)) };
  d = { ...d, turnos: [...d.turnos.filter((t) => !(t.grupoId === "grupo-1" && t.fecha === hoy)), { id: "turno-hoy", grupoId: "grupo-1", fecha: hoy, tramo: "ida", conductorFamiliaId: "fam-1-1", estado: "en_curso" }] };
  d = { ...d, avisos: [...d.avisos, { id: "av-x", grupoId: "grupo-1", turnoId: "turno-hoy", familiaId: "fam-1-2", tipo: "recogido", fecha: ahora.toISOString(), texto: "Hugo ha subido al coche" }] };
  const sim = prepararSimulacion(d, "usr-fam-1-3", "grupo-1", ahora);
  d = pasoSimulacion(sim.data, sim.turnoId!, { tipo: "recogida", familiaId: "fam-1-2" }, ahora);
  const v = (id: string, de: string, a: string, grupoId: string, comentario: string) => ({ id, deFamiliaId: de, aFamiliaId: a, grupoId, turnoId: "t-" + id, estrellas: 4 as const, comentario, fecha: ahora.toISOString() });
  // Una valoración real (hecha con `valorar`) en grupos que no son los de Sergio.
  const candidatos = d.grupos.filter((g) => g.id !== "grupo-1" && g.id !== "grupo-4").flatMap((g) => g.familiaIds.flatMap((f) => d.turnos.filter((t) => t.grupoId === g.id).map((t) => ({ uid: `usr-${f}`, turnoId: t.id }))));
  const c = candidatos.find((x) => puedeValorar(d, x.uid, x.turnoId))!;
  const hecha = valorar(d, c.uid, c.turnoId, 5, "Con valorar", ahora.toISOString());
  expect(hecha.error).toBeUndefined();
  d = hecha.data;
  d = {
    ...d,
    valoraciones: [...d.valoraciones, v("x1", "fam-1-2", "fam-1-1", "grupo-1", "Muy puntual"), v("x2", "fam-1-5", "fam-1-4", "grupo-2", "Genial"), v("x3", "fam-1-5", "fam-1-1", "grupo-2", "Otro grupo")],
    mensajes: [
      ...d.mensajes,
      { id: "dm1", conversacionId: "dm:fam-1-1:fam-1-10", autorFamiliaId: "fam-1-10", texto: "Hola", fecha: ahora.toISOString() },
      { id: "dm2", conversacionId: "dm:fam-1-4:fam-1-5", autorFamiliaId: "fam-1-4", texto: "Privado", fecha: ahora.toISOString() },
      { id: "dm3", conversacionId: "dm:fam-1-1:fam-2-1", autorFamiliaId: "fam-2-1", texto: "Otro colegio", fecha: ahora.toISOString() },
    ],
  };
  return d;
}

const ESCENARIOS: [string, DemoData][] = [
  ["seed + casos extra", escenario()],
  ["familia 1-2 pendiente, 1-3 rechazada, 1-5 baja, 1-10 sin solicitud", escenario({ "fam-1-2": "pendiente", "fam-1-3": "rechazada", "fam-1-5": "baja", "fam-1-10": "sin_solicitud" })],
  ["familia 1-1 en baja", escenario({ "fam-1-1": "baja" })],
];

describe("vistaPara: los selectores dan lo mismo que sobre los datos completos", () => {
  for (const [nombre, d] of ESCENARIOS) {
    it(nombre, () => {
      const convs = [...new Set([...d.mensajes.map((m) => m.conversacionId), ...d.grupos.map((g) => `grupo:${g.id}`), "dm:x:y", "grupo:nada"])];
      const turnoIds = d.turnos.map((t) => t.id);
      const grupoIds = d.grupos.map((g) => g.id);
      for (const uid of [null, "inexistente", ...d.usuarios.map((u) => u.id)]) {
        const vista = vistaPara(d, uid);
        const esperado = selectores(d, uid, convs, turnoIds, grupoIds);
        const real = selectores(vista, uid, convs, turnoIds, grupoIds);
        for (const k of Object.keys(esperado)) expect(real[k], `${nombre} / ${uid} / ${k}`).toEqual(esperado[k]);
        // Las familias visibles y la propia llegan completas (salvo hijos y email).
        const completas = [...familiasVisibles(vista, uid), ...(familiaDeUsuario(vista, usuarioActual(vista, uid)) ? [familiaDeUsuario(vista, usuarioActual(vista, uid))!] : [])];
        for (const f of completas) expect(normFamilia(f), `${nombre} / ${uid} / ${f.id}`).toEqual(normFamilia(d.familias.find((x) => x.id === f.id)!));
      }
    });
  }

  it("con sesión conserva los hijos de mi familia y mis grupos, y recorta los demás; el admin ve los de su colegio", () => {
    const d = ESCENARIOS[0][1];
    const v = vistaPara(d, "usr-fam-1-1");
    const hijos = (id: string) => v.familias.find((f) => f.id === id)!.hijos;
    expect(hijos("fam-1-1").every((h) => h.nombre)).toBe(true);
    expect(hijos("fam-1-2").every((h) => h.nombre)).toBe(true); // mismo grupo
    const ajena = v.familias.find((f) => f.id === "fam-1-10")!;
    expect(ajena.hijos).toHaveLength(d.familias.find((f) => f.id === "fam-1-10")!.hijos.length);
    expect(ajena.hijos.every((h) => !h.nombre && !h.curso)).toBe(true);
    const a = vistaPara(d, "usr-admin-1");
    const completas = new Map(d.familias.map((f) => [f.id, f]));
    for (const f of a.familias) expect(f.hijos).toEqual(completas.get(f.id)!.hijos);
    expect(a.familias.length).toBeGreaterThan(5);
  });

  it("las valoraciones de mis grupos van completas", () => {
    const v = vistaPara(ESCENARIOS[0][1], "usr-fam-1-1");
    expect(v.valoraciones.find((x) => x.id === "x1")!.comentario).toBe("Muy puntual");
  });

  it("las valoraciones ajenas solo conservan a quién valoran y las estrellas; no delatan ni al turno ni a quien valora", () => {
    const d = ESCENARIOS[0][1];
    const mias = new Set(d.grupos.filter((g) => g.familiaIds.includes("fam-1-1")).map((g) => g.id));
    const v = vistaPara(d, "usr-fam-1-1");
    const ajenas = v.valoraciones.filter((x) => /^v\d+$/.test(x.id));
    expect(ajenas.length).toBeGreaterThan(0);
    const reales = d.valoraciones.filter((x) => !mias.has(x.grupoId));
    expect(reales.some((x) => x.id.startsWith("val-"))).toBe(true); // la creada con `valorar`
    for (const a of ajenas) {
      expect(a).toMatchObject({ turnoId: "", grupoId: "", fecha: "", deFamiliaId: "", comentario: "" });
      const json = JSON.stringify(a);
      for (const r of reales) {
        expect(json).not.toContain(r.id);
        expect(json).not.toContain(r.turnoId);
      }
    }
    expect(v.valoraciones.filter((x) => !/^v\d+$/.test(x.id)).every((x) => mias.has(x.grupoId))).toBe(true);
  });

  it("el admin no recibe familias de baja ni emails; el stub de un grupo invitado solo trae id, colegio y nombre", () => {
    const d = ESCENARIOS[1][1];
    const a = vistaPara(d, "usr-admin-1");
    expect(a.familias.some((f) => f.estado === "baja")).toBe(false);
    expect(a.familias.every((f) => f.progenitor.email === "")).toBe(true);
    const s = vistaPara(d, "usr-fam-1-1").grupos.find((g) => g.id === "grupo-2")!; // invitación sol-2 de la familia 1-4
    expect(s).toMatchObject({ id: "grupo-2", nombre: "Centro - lunes y miércoles", familiaIds: [], puntos: [], dias: [], horaIda: "" });
  });

  it("las familias que solo firman un mensaje o conducen un turno van reducidas a id, colegio y nombre", () => {
    const d = ESCENARIOS[2][1]; // fam-1-1 en baja: sigue conduciendo turnos de grupo-1
    const f = vistaPara(d, "usr-fam-1-2").familias.find((x) => x.id === "fam-1-1")!;
    expect(f.progenitor).toEqual({ nombre: d.familias.find((x) => x.id === "fam-1-1")!.progenitor.nombre, email: "" });
    expect(f).toMatchObject({ hijos: [], barrio: "", casa: { lat: 0, lng: 0 } });
  });

  it("nunca contiene qrSecret ni password ni hashes, para ningún usuario", () => {
    const d = ESCENARIOS[0][1];
    for (const uid of [null, ...d.usuarios.map((u) => u.id)]) {
      const v = vistaPara(d, uid);
      expect(v.colegios.every((c) => c.qrSecret === "")).toBe(true);
      expect(v.usuarios.every((u) => u.password === "")).toBe(true);
      const json = JSON.stringify(v);
      expect(json).not.toContain("scrypt$");
      for (const c of d.colegios) expect(json).not.toContain(c.qrSecret);
    }
  });

  it("sin sesión solo hay municipios y colegios; una familia pendiente solo se ve a sí misma", () => {
    const d = ESCENARIOS[0][1];
    const sin = vistaPara(d, null);
    expect(sin.municipios).toHaveLength(d.municipios.length);
    expect(sin.colegios).toHaveLength(d.colegios.length);
    for (const k of ["usuarios", "familias", "solicitudes", "grupos", "turnos", "mensajes", "avisos", "valoraciones"] as const) expect(sin[k]).toEqual([]);
    for (const [estado, uid] of [["pendiente", "usr-fam-1-14"], ["sin_solicitud", "usr-fam-1-16"]] as const) {
      const f = d.familias.find((x) => x.id === uid.slice(4))!;
      expect(f.estado).toBe(estado);
      const v = vistaPara(d, uid);
      expect(v.familias.map((x) => x.id)).toEqual([f.id]);
      expect([v.grupos, v.turnos, v.mensajes, v.avisos, v.solicitudes, v.valoraciones].every((x) => x.length === 0)).toBe(true);
    }
  });

  it("cuentasDemo existe sobre los datos completos (la vista no la sirve)", () => {
    expect(cuentasDemo(ESCENARIOS[0][1]).length).toBeGreaterThan(10);
  });
});
