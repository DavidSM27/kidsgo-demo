// Funciones puras de reducción: reciben DemoData y devuelven DemoData nuevo (o el mismo si no procede).
// Las acciones del admin solo actúan si el usuario es admin y la familia es de SU colegio.
import { comparteGrupo, familiaDeUsuario, horaDeFranja, puedeConducir, solicitudPendienteEntre, usuarioActual } from "./acceso";
import { diaDeFecha, fechaLocal, franjaPasada, sumarDias } from "./fechas";
import { diasCompatibles } from "./emparejar";
import { avisosDeViaje } from "./viaje";
import { aproximarPunto } from "./geo";
import { falla, nuevoId } from "./util";
import { DIAS_LABORABLES } from "./types";
import type { Aviso, DemoData, Dia, EstadoFamilia, Familia, Grupo, LatLng, SolicitudGrupo, Tramo, Turno } from "./types";
import { nombreGrupo } from "./grupo";

function familiaDelAdmin(data: DemoData, usuarioId: string | null, familiaId: string): Familia | null {
  const u = usuarioActual(data, usuarioId);
  if (u?.rol !== "admin") return null;
  return data.familias.find((f) => f.id === familiaId && f.colegioId === u.colegioId) ?? null;
}

function cambiarEstado(data: DemoData, familiaId: string, estado: EstadoFamilia): DemoData {
  return { ...data, familias: data.familias.map((f) => (f.id === familiaId ? { ...f, estado } : f)) };
}

export function aprobarFamilia(data: DemoData, usuarioId: string | null, familiaId: string): DemoData {
  const f = familiaDelAdmin(data, usuarioId, familiaId);
  return f?.estado === "pendiente" ? cambiarEstado(data, familiaId, "validada") : data;
}

export function rechazarFamilia(data: DemoData, usuarioId: string | null, familiaId: string): DemoData {
  const f = familiaDelAdmin(data, usuarioId, familiaId);
  return f?.estado === "pendiente" ? cambiarEstado(data, familiaId, "rechazada") : data;
}

/** Baja: sale de todos sus grupos (con sus puntos de recogida y turnos pendientes) y se cancelan sus solicitudes de grupo pendientes. */
export function darDeBaja(data: DemoData, usuarioId: string | null, familiaId: string): DemoData {
  const f = familiaDelAdmin(data, usuarioId, familiaId);
  if (!f || f.estado === "baja" || f.estado === "sin_solicitud") return data;
  return {
    ...cambiarEstado(data, familiaId, "baja"),
    grupos: data.grupos.map((g) => ({ ...g, familiaIds: g.familiaIds.filter((id) => id !== familiaId), puntos: g.puntos.filter((p) => p.familiaId !== familiaId) })),
    turnos: data.turnos.filter((t) => !(t.conductorFamiliaId === familiaId && t.estado === "pendiente")),
    solicitudes: data.solicitudes.map((s) =>
      s.estado === "pendiente" && (s.deFamiliaId === familiaId || s.aFamiliaId === familiaId) ? { ...s, estado: "rechazada" } : s,
    ),
  };
}

export function regenerarQr(data: DemoData, usuarioId: string | null): DemoData {
  const u = usuarioActual(data, usuarioId);
  if (u?.rol !== "admin") return data;
  return { ...data, colegios: data.colegios.map((c) => (c.id === u.colegioId ? { ...c, qrVersion: c.qrVersion + 1 } : c)) };
}

/** Paso a 'pendiente' tras un QR ya verificado. Solo desde 'sin_solicitud' o 'rechazada'. */
export function marcarSolicitud(data: DemoData, usuarioId: string | null, ahora: string): DemoData {
  const u = usuarioActual(data, usuarioId);
  const f = u?.familiaId ? data.familias.find((x) => x.id === u.familiaId) : undefined;
  if (!f || (f.estado !== "sin_solicitud" && f.estado !== "rechazada")) return data;
  return { ...data, familias: data.familias.map((x) => (x.id === f.id ? { ...x, estado: "pendiente", solicitadaEn: ahora } : x)) };
}

// --- Solicitudes entre familias ---

/** Si no procede, `data` es el mismo objeto y `error` explica por qué. */
export interface Resultado {
  data: DemoData;
  error?: string;
  grupoId?: string; // grupo creado o al que se ha unido (al aceptar)
  grupoNombre?: string;
  asignados?: number; // viajes repartidos (repartirSemana)
}

const validada = (f: Familia | null | undefined): f is Familia => f?.estado === "validada";
const nombrePila = (f: Familia) => f.progenitor.nombre.split(" ")[0];
/** Con 3 o más palabras ("Nombre Ap1 Ap2") es la penúltima; con 2, la segunda; con 1, esa. */
const apellido1 = (f: Familia) => {
  const p = f.progenitor.nombre.trim().split(/\s+/);
  return p.length >= 3 ? p[p.length - 2] : p[p.length - 1];
};

export function enviarSolicitud(data: DemoData, usuarioId: string | null, aFamiliaId: string, grupoId?: string, ahora = new Date().toISOString()): Resultado {
  const yo = familiaDeUsuario(data, usuarioActual(data, usuarioId));
  if (!validada(yo)) return falla(data, "Tu familia aún no está validada por el colegio.");
  if (aFamiliaId === yo.id) return falla(data, "No puedes enviarte una solicitud a ti misma.");
  const dest = data.familias.find((f) => f.id === aFamiliaId);
  if (!validada(dest) || dest.colegioId !== yo.colegioId) return falla(data, "Esa familia no está disponible.");
  if (solicitudPendienteEntre(data, yo.id, dest.id)) return falla(data, "Ya hay una solicitud pendiente con esta familia.");
  if (grupoId) {
    const g = data.grupos.find((x) => x.id === grupoId);
    if (!g || g.colegioId !== yo.colegioId || !g.familiaIds.includes(yo.id)) return falla(data, "Solo puedes invitar a tus propios grupos.");
    if (g.familiaIds.includes(dest.id)) return falla(data, "Esa familia ya está en el grupo.");
    if (data.solicitudes.some((s) => s.estado === "pendiente" && s.grupoId === grupoId && s.aFamiliaId === dest.id)) return falla(data, "Esa familia ya tiene una invitación pendiente a este grupo.");
  } else if (comparteGrupo(data, yo.id, dest.id)) {
    return falla(data, "Ya compartes trayecto con esa familia.");
  }
  const solicitud: SolicitudGrupo = {
    id: nuevoId("sol", data.solicitudes.map((s) => s.id)),
    deFamiliaId: yo.id,
    aFamiliaId: dest.id,
    colegioId: yo.colegioId,
    estado: "pendiente",
    creadaEn: ahora,
    ...(grupoId ? { grupoId } : {}),
  };
  return { data: { ...data, solicitudes: [...data.solicitudes, solicitud] } };
}

/** El valor más repetido; en empate, el más temprano (o el más tardío si `tardia`). */
const moda = (horas: string[], porDefecto: string, tardia = false) => {
  const cuenta = new Map<string, number>();
  for (const h of horas) cuenta.set(h, (cuenta.get(h) ?? 0) + 1);
  const orden = (a: string, b: string) => (tardia ? b.localeCompare(a) : a.localeCompare(b));
  return [...cuenta].sort((a, b) => b[1] - a[1] || orden(a[0], b[0]))[0]?.[0] ?? porDefecto;
};

export function responderSolicitud(data: DemoData, usuarioId: string | null, solicitudId: string, aceptar: boolean, ahora = new Date()): Resultado {
  const yo = familiaDeUsuario(data, usuarioActual(data, usuarioId));
  const s = data.solicitudes.find((x) => x.id === solicitudId);
  if (!s || s.estado !== "pendiente") return falla(data, "Esta solicitud ya no está pendiente.");
  if (!yo || s.aFamiliaId !== yo.id) return falla(data, "Solo la familia destinataria puede responder.");
  const otra = data.familias.find((f) => f.id === s.deFamiliaId);
  if (!validada(yo) || !validada(otra)) return falla(data, "Alguna de las dos familias ya no está validada.");
  if (otra.colegioId !== yo.colegioId) return falla(data, "Esa familia no es de tu colegio.");
  const marcar = (estado: SolicitudGrupo["estado"]) => data.solicitudes.map((x) => (x.id === s.id ? { ...x, estado } : x));
  if (!aceptar) return { data: { ...data, solicitudes: marcar("rechazada") } };

  /** Acepta `s` y rechaza el resto de pendientes entre `yo` y los miembros del grupo resultante (e invitaciones a ese grupo). */
  const aceptada = (grupos: Grupo[], g: Grupo): Resultado => {
    const solicitudes = data.solicitudes.map((x): SolicitudGrupo => {
      if (x.id === s.id) return { ...x, estado: "aceptada" };
      if (x.estado !== "pendiente") return x;
      const conMiembro = (x.deFamiliaId === yo.id && g.familiaIds.includes(x.aFamiliaId)) || (x.aFamiliaId === yo.id && g.familiaIds.includes(x.deFamiliaId));
      return conMiembro || (x.grupoId === g.id && x.aFamiliaId === yo.id) ? { ...x, estado: "rechazada" } : x;
    });
    return { data: quitarInaptos({ ...data, grupos, solicitudes }, g.id, ahora), grupoId: g.id, grupoNombre: nombreGrupo(g) };
  };
  const punto = (g: { id: string }, f: Familia) => ({ id: `${g.id}-p-${f.id}`, nombre: `Casa de ${nombrePila(f)}`, ubicacion: aproximarPunto(f.casa), familiaId: f.id });
  if (s.grupoId) {
    const g = data.grupos.find((x) => x.id === s.grupoId);
    if (!g || g.colegioId !== yo.colegioId || !g.familiaIds.includes(otra.id)) return falla(data, "El grupo ya no está disponible.");
    if (g.familiaIds.includes(yo.id)) return falla(data, "Ya estás en ese grupo.");
    const nuevo = { ...g, familiaIds: [...g.familiaIds, yo.id], puntos: [...g.puntos, punto(g, yo)] };
    return aceptada(data.grupos.map((x) => (x.id === g.id ? nuevo : x)), nuevo);
  }
  if (comparteGrupo(data, yo.id, otra.id)) return falla(data, "Ya compartes trayecto con esa familia.");

  const compat = diasCompatibles(otra, yo);
  const ambas = DIAS_LABORABLES.filter((d) => otra.horarios[d] && yo.horarios[d]);
  const dias: Dia[] = compat.length ? compat.map((c) => c.dia) : ambas.length ? ambas : DIAS_LABORABLES;
  const horas = (k: "entrada" | "salida") => {
    const coinciden = compat.filter((c) => c[k]).map((c) => c.dia);
    return [otra, yo].flatMap((f) => (coinciden.length ? coinciden : dias).map((d) => f.horarios[d]?.[k])).filter((h): h is string => !!h);
  };
  const id = nuevoId("grupo", data.grupos.map((g) => g.id));
  const grupo: Grupo = {
    id,
    colegioId: yo.colegioId,
    nombre: `Grupo ${apellido1(otra)} · ${apellido1(yo)}`,
    familiaIds: [otra.id, yo.id],
    dias,
    horaIda: moda(horas("entrada"), "08:30"),
    horaVuelta: moda(horas("salida"), "16:00", true),
    puntos: [punto({ id }, otra), punto({ id }, yo)],
  };
  return aceptada([...data.grupos, grupo], grupo);
}

export function cancelarSolicitud(data: DemoData, usuarioId: string | null, solicitudId: string): Resultado {
  const yo = familiaDeUsuario(data, usuarioActual(data, usuarioId));
  const s = data.solicitudes.find((x) => x.id === solicitudId);
  if (!yo || !s || s.estado !== "pendiente" || s.deFamiliaId !== yo.id) return falla(data, "No se puede cancelar esta solicitud.");
  return { data: { ...data, solicitudes: data.solicitudes.filter((x) => x.id !== s.id) } };
}

// --- Organización del trayecto: solo las familias validadas miembros del grupo pueden cambiarlo ---

const SIN_PERMISO = "Solo las familias del grupo pueden cambiar este trayecto.";
export const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function delGrupo(data: DemoData, usuarioId: string | null, grupoId: string): { yo: Familia; g: Grupo } | null {
  const yo = familiaDeUsuario(data, usuarioActual(data, usuarioId));
  const g = data.grupos.find((x) => x.id === grupoId);
  return validada(yo) && g && g.colegioId === yo.colegioId && g.familiaIds.includes(yo.id) ? { yo, g } : null;
}

/** Cambia el grupo con `cambio`; si no eres miembro, `data` queda igual y hay `error`. */
function conGrupo(data: DemoData, usuarioId: string | null, grupoId: string, cambio: (g: Grupo, yo: Familia) => Resultado | Partial<Grupo>): Resultado {
  const m = delGrupo(data, usuarioId, grupoId);
  if (!m) return falla(data, SIN_PERMISO);
  const r = cambio(m.g, m.yo);
  if ("data" in r) return r;
  return { data: { ...data, grupos: data.grupos.map((x) => (x.id === grupoId ? { ...x, ...r } : x)) } };
}

export function editarHorarioGrupo(data: DemoData, usuarioId: string | null, grupoId: string, h: { dias: Dia[]; horaIda: string; horaVuelta: string }, ahora = new Date()): Resultado {
  const m = delGrupo(data, usuarioId, grupoId);
  if (!m) return falla(data, SIN_PERMISO);
  const dias = DIAS_LABORABLES.filter((d) => h.dias.includes(d));
  if (!dias.length) return falla(data, "Elige al menos un día.");
  if (!HORA.test(h.horaIda) || !HORA.test(h.horaVuelta)) return falla(data, "Las horas no son válidas.");
  if (h.horaIda >= h.horaVuelta) return falla(data, "La hora de vuelta debe ser posterior a la de ida.");
  const quitado = (t: Turno) => t.grupoId === grupoId && !dias.includes(diaDeFecha(t.fecha) as Dia);
  if (data.turnos.some((t) => quitado(t) && !t.simulado && t.estado === "en_curso")) return falla(data, "Hay un viaje en curso ese día.");
  return {
    data: {
      ...data,
      grupos: data.grupos.map((g) => (g.id === grupoId ? { ...g, dias, horaIda: h.horaIda, horaVuelta: h.horaVuelta } : g)),
      // Los días quitados pierden sus turnos por hacer (los hechos se conservan).
      turnos: data.turnos.filter((t) => !(quitado(t) && t.estado === "pendiente" && !franjaPasada(t.fecha, horaDeFranja(m.g, t.tramo), ahora))),
    },
  };
}

const esMismoTurno = (grupoId: string, fecha: string, tramo: Tramo) => (t: Turno) => !t.simulado && t.grupoId === grupoId && t.fecha === fecha && t.tramo === tramo;

/** Pone (o quita, con null) al conductor de una franja. Solo franjas futuras, en días del grupo y por hacer. */
export function asignarConductor(data: DemoData, usuarioId: string | null, grupoId: string, fecha: string, tramo: Tramo, familiaId: string | null, ahora = new Date()): Resultado {
  const m = delGrupo(data, usuarioId, grupoId);
  if (!m) return falla(data, SIN_PERMISO);
  const dia = diaDeFecha(fecha);
  if (!dia || !m.g.dias.includes(dia)) return falla(data, "Ese día no es del trayecto.");
  if (franjaPasada(fecha, horaDeFranja(m.g, tramo), ahora)) return falla(data, "Ese viaje ya ha pasado.");
  const actual = data.turnos.find(esMismoTurno(grupoId, fecha, tramo));
  if (actual && actual.estado !== "pendiente") return falla(data, "Este viaje ya está hecho o en marcha.");
  if (familiaId === null) return { data: actual ? { ...data, turnos: data.turnos.filter((t) => t !== actual) } : data };
  const f = data.familias.find((x) => x.id === familiaId);
  if (!f || !m.g.familiaIds.includes(f.id)) return falla(data, "Esa familia no está en el grupo.");
  const p = puedeConducir(data, f, m.g);
  if (!p.ok) return falla(data, p.motivo ?? "No puede conducir.");
  const turnos: Turno[] = actual
    ? data.turnos.map((t) => (t === actual ? { ...t, conductorFamiliaId: f.id } : t))
    : [...data.turnos, { id: nuevoId("turno", data.turnos.map((t) => t.id)), grupoId, fecha, tramo, conductorFamiliaId: f.id, estado: "pendiente" }];
  return { data: { ...data, turnos } };
}

/** Quita los turnos por hacer (de franjas futuras) cuyo conductor ya no puede conducir en ese grupo. */
function quitarInaptos(data: DemoData, grupoId: string, ahora: Date): DemoData {
  const g = data.grupos.find((x) => x.id === grupoId);
  if (!g) return data;
  const sobra = (t: Turno) => {
    if (t.grupoId !== grupoId || t.estado !== "pendiente" || franjaPasada(t.fecha, horaDeFranja(g, t.tramo), ahora)) return false;
    const f = data.familias.find((x) => x.id === t.conductorFamiliaId);
    return !f || !puedeConducir(data, f, g).ok;
  };
  return data.turnos.some(sobra) ? { ...data, turnos: data.turnos.filter((t) => !sobra(t)) } : data;
}

/** Horas que deben pasar desde la hora de una franja de hoy para darla por hecha (el conductor puede seguir en ruta). */
export const MARGEN_AUTOCOMPLETAR_H = 3;

/**
 * Se dan por hechos: los turnos de días anteriores (por hacer o en curso) y los de hoy por hacer cuando han pasado
 * MARGEN_AUTOCOMPLETAR_H horas desde su hora. Los 'en_curso' de hoy no se tocan. Devuelve el mismo `data` si no cambia nada.
 */
export function actualizarEstados(data: DemoData, ahora = new Date()): DemoData {
  let cambio = false;
  const hoy = fechaLocal(ahora);
  const nuevos: Aviso[] = [];
  const turnos = data.turnos.map((t): Turno => {
    const g = data.grupos.find((x) => x.id === t.grupoId);
    if (t.estado === "completado" || !g) return t;
    const hecho =
      t.fecha < hoy ||
      (t.fecha === hoy && t.estado === "pendiente" && new Date(`${t.fecha}T${horaDeFranja(g, t.tramo)}:00`).getTime() + MARGEN_AUTOCOMPLETAR_H * 3600_000 <= ahora.getTime());
    if (!hecho) return t;
    cambio = true;
    // Un viaje dado por hecho sin que nadie lo condujera en la app no tiene avisos: se generan para que Inicio y Avisos cuenten lo mismo.
    if (t.estado === "pendiente" && !t.simulado && !data.avisos.some((a) => a.turnoId === t.id)) {
      const fams = g.familiaIds.flatMap((fid) => data.familias.find((f) => f.id === fid && f.estado === "validada") ?? []);
      if (fams.length) nuevos.push(...avisosDeViaje(g.id, t.id, t.fecha, t.tramo, fams));
    }
    return { ...t, estado: "completado" };
  });
  return cambio ? { ...data, turnos, avisos: nuevos.length ? [...data.avisos, ...nuevos] : data.avisos } : data;
}

/** Reparte las franjas por hacer de la semana: cada una va a quien lleve menos viajes en total en el grupo (hechos y asignados, de cualquier semana). */
export function repartirSemana(data: DemoData, usuarioId: string | null, grupoId: string, lunes: string, ahora = new Date()): Resultado {
  const m = delGrupo(data, usuarioId, grupoId);
  if (!m) return falla(data, SIN_PERMISO);
  const { g } = m;
  const conductores = data.familias.filter((f) => g.familiaIds.includes(f.id) && puedeConducir(data, f, g).ok).map((f) => f.id).sort();
  if (!conductores.length) return falla(data, "Ninguna familia del grupo puede conducir ahora mismo.");

  const franjas: { fecha: string; tramo: Tramo }[] = [];
  for (let i = 0; i < 5; i++) {
    const fecha = sumarDias(lunes, i);
    const dia = diaDeFecha(fecha);
    if (!dia || !g.dias.includes(dia)) continue;
    for (const tramo of ["ida", "vuelta"] as const) {
      if (franjaPasada(fecha, horaDeFranja(g, tramo), ahora)) continue;
      const t = data.turnos.find(esMismoTurno(g.id, fecha, tramo));
      if (!t || t.estado === "pendiente") franjas.push({ fecha, tramo });
    }
  }
  const fin = sumarDias(lunes, 4);
  const enSemana = (t: Turno) => t.fecha >= lunes && t.fecha <= fin;
  const reemplazadas = (t: Turno) => !t.simulado && t.grupoId === g.id && enSemana(t) && franjas.some((f) => f.fecha === t.fecha && f.tramo === t.tramo);
  const resto = data.turnos.filter((t) => !reemplazadas(t));
  const suyos = (id: string) => resto.filter((t) => !t.simulado && t.grupoId === g.id && t.conductorFamiliaId === id);
  const total = new Map(conductores.map((id) => [id, suyos(id).length]));
  const semana = new Map(conductores.map((id) => [id, suyos(id).filter(enSemana).length]));
  const dias = new Map(conductores.map((id) => [id, new Set(suyos(id).map((t) => t.fecha))]));
  const ids = data.turnos.map((t) => t.id);
  const nuevos = franjas.map((fr): Turno => {
    // Orden: menos viajes en total, menos esta semana, no tener ya el otro viaje de ese día, y por id (ya ordenados).
    const clave = (c: string) => [total.get(c)!, semana.get(c)!, dias.get(c)!.has(fr.fecha) ? 1 : 0];
    const menor = (a: string, b: string) => {
      const [ka, kb] = [clave(a), clave(b)];
      const i = ka.findIndex((v, k) => v !== kb[k]);
      return i >= 0 && kb[i] < ka[i] ? b : a;
    };
    const id = conductores.reduce(menor);
    total.set(id, total.get(id)! + 1);
    semana.set(id, semana.get(id)! + 1);
    dias.get(id)!.add(fr.fecha);
    const turnoId = nuevoId("turno", ids);
    ids.push(turnoId);
    return { id: turnoId, grupoId, ...fr, conductorFamiliaId: id, estado: "pendiente" };
  });
  return { data: { ...data, turnos: [...resto, ...nuevos] }, asignados: nuevos.length };
}

// --- Puntos de recogida (el orden de `puntos` es el orden de la ruta) ---

const nombreValido = (n: string) => n.trim().slice(0, 40);
const cambiarPuntos = (data: DemoData, usuarioId: string | null, grupoId: string, f: (puntos: Grupo["puntos"]) => Grupo["puntos"] | string) =>
  conGrupo(data, usuarioId, grupoId, (g) => {
    const r = f(g.puntos);
    return typeof r === "string" ? falla(data, r) : { puntos: r };
  });
const SIN_PUNTO = "Ese punto ya no existe.";
const ubicacionValida = (u: LatLng) => Number.isFinite(u?.lat) && Number.isFinite(u?.lng) && Math.abs(u.lat) <= 90 && Math.abs(u.lng) <= 180;

export function anadirPunto(data: DemoData, usuarioId: string | null, grupoId: string, p: { nombre: string; ubicacion: LatLng }): Resultado {
  const nombre = nombreValido(p.nombre);
  if (!nombre) return conGrupo(data, usuarioId, grupoId, () => falla(data, "Escribe un nombre para el punto."));
  if (!ubicacionValida(p.ubicacion)) return conGrupo(data, usuarioId, grupoId, () => falla(data, "La ubicación no es válida."));
  return cambiarPuntos(data, usuarioId, grupoId, (ps) => [...ps, { id: nuevoId(`${grupoId}-p`, ps.map((x) => x.id)), nombre, ubicacion: aproximarPunto(p.ubicacion) }]);
}

export function moverPunto(data: DemoData, usuarioId: string | null, grupoId: string, puntoId: string, ubicacion: LatLng): Resultado {
  if (!ubicacionValida(ubicacion)) return conGrupo(data, usuarioId, grupoId, () => falla(data, "La ubicación no es válida."));
  return cambiarPuntos(data, usuarioId, grupoId, (ps) => (ps.some((p) => p.id === puntoId) ? ps.map((p) => (p.id === puntoId ? { ...p, ubicacion: aproximarPunto(ubicacion) } : p)) : SIN_PUNTO));
}

export function renombrarPunto(data: DemoData, usuarioId: string | null, grupoId: string, puntoId: string, nombre: string): Resultado {
  const n = nombreValido(nombre);
  if (!n) return conGrupo(data, usuarioId, grupoId, () => falla(data, "Escribe un nombre para el punto."));
  return cambiarPuntos(data, usuarioId, grupoId, (ps) => (ps.some((p) => p.id === puntoId) ? ps.map((p) => (p.id === puntoId ? { ...p, nombre: n } : p)) : SIN_PUNTO));
}

export function eliminarPunto(data: DemoData, usuarioId: string | null, grupoId: string, puntoId: string): Resultado {
  return cambiarPuntos(data, usuarioId, grupoId, (ps) => (ps.some((p) => p.id === puntoId) ? ps.filter((p) => p.id !== puntoId) : SIN_PUNTO));
}

/** Sube o baja un punto una posición; en los extremos no cambia nada. */
export function reordenarPunto(data: DemoData, usuarioId: string | null, grupoId: string, puntoId: string, sentido: "arriba" | "abajo"): Resultado {
  return cambiarPuntos(data, usuarioId, grupoId, (ps) => {
    const i = ps.findIndex((p) => p.id === puntoId);
    if (i < 0) return SIN_PUNTO;
    const j = sentido === "arriba" ? i - 1 : i + 1;
    if (j < 0 || j >= ps.length) return ps;
    const r = [...ps];
    [r[i], r[j]] = [r[j], r[i]];
    return r;
  });
}
