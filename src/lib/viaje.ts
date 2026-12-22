// Viaje del día: avisos del conductor y modo presentación. Reglas en selectores; mutaciones puras.
// Las funciones `registrar*` no comprueban permisos (no se exportan desde el almacén): las usan las acciones públicas y la simulación.
import { gruposVisibles, horaDeFranja, miFamilia, puedeConducir } from "./acceso";
import type { Resultado } from "./acciones";
import { fechaLocal, horaLocal } from "./fechas";
import { falla, nuevoId } from "./util";
import type { Aviso, Colegio, DemoData, Familia, Grupo, PuntoRecogida, TipoAviso, Tramo, Turno } from "./types";
import { nombreGrupo } from "./grupo";

export interface Parada {
  punto: PuntoRecogida;
  /** Familia que sube (ida) o baja (vuelta) aquí; no la tiene la salida del colegio ni un punto sin familia. */
  familiaId?: string;
  hijosNombres: string[];
}

// --- Textos ---

/** "Lucía", "Lucía y Pablo" o "Lucía, Pablo y Ana". */
export function listaNombres(n: string[]): string {
  return n.length < 2 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`;
}

/** Texto del aviso. La hora va en `Aviso.fecha`, no aquí. */
export function textoAviso(tipo: TipoAviso, nombres: string[]): string {
  if (tipo === "llegada_colegio") return "Han llegado al colegio";
  const quien = nombres.length ? listaNombres(nombres) : "Tus hijos";
  const ha = nombres.length === 1 ? "ha" : "han";
  if (tipo === "recogido") return `${quien} ${ha} subido al coche`;
  if (tipo === "recogido_vuelta") return `${quien} ${ha} salido del colegio en el coche`;
  return `${quien} ${ha} llegado a casa`;
}

/** Avisos de un viaje ya hecho: uno por familia (con su destinataria) y la llegada. Ida: al colegio para todo el grupo; vuelta: a casa por familia. */
export function avisosDeViaje(grupoId: string, id: string, fecha: string, tramo: "ida" | "vuelta", fams: Familia[]): Aviso[] {
  const avisos: Aviso[] = [];
  const iso = (h: string) => new Date(`${fecha}T${h}:00`).toISOString();
  const min = (h: string, m: number) => `${h.slice(0, 3)}${String(Number(h.slice(3)) + m).padStart(2, "0")}`;
  const [inicio, fin] = tramo === "ida" ? ["08:32", "08:51"] : ["16:03", "16:25"];
  const hijosDe = (fid: string) => fams.find((f) => f.id === fid)!.hijos.map((h) => h.nombre);
  const tipoSube = tramo === "ida" ? "recogido" : "recogido_vuelta";
  fams.map((f) => f.id).forEach((fid, n) => {
    // Ida: se recoge de uno en uno; vuelta: todos salen a la vez y se dejan en casa de uno en uno.
    avisos.push({ id: `${id}-a${n + 1}`, grupoId, turnoId: id, familiaId: fid, tipo: tipoSube, fecha: iso(tramo === "ida" ? min(inicio, n * 4) : inicio), texto: textoAviso(tipoSube, hijosDe(fid)) });
    if (tramo === "vuelta") avisos.push({ id: `${id}-c${n + 1}`, grupoId, turnoId: id, familiaId: fid, tipo: "llegada_casa", fecha: iso(min("16:10", n * 5)), texto: textoAviso("llegada_casa", hijosDe(fid)) });
  });
  if (tramo === "ida") avisos.push({ id: `${id}-z`, grupoId, turnoId: id, tipo: "llegada_colegio", fecha: iso(fin), texto: textoAviso("llegada_colegio", []) });
  return avisos;
}

// --- Paradas y estado ---

const validadasDelGrupo = (data: DemoData, g: Grupo): Familia[] =>
  g.familiaIds.flatMap((id) => data.familias.find((f) => f.id === id && f.estado === "validada") ?? []);
const nombresHijos = (f: Familia) => f.hijos.map((h) => h.nombre);

/** Paradas del turno en orden de ruta. Ida: cada punto y, al final, las familias sin punto en su casa aproximada. Vuelta: la salida del colegio y la entrega en cada punto. */
export function paradasDelTurno(data: DemoData, turno: Turno): Parada[] {
  const g = data.grupos.find((x) => x.id === turno.grupoId);
  if (!g) return [];
  const familias = validadasDelGrupo(data, g);
  const colegio = data.colegios.find((c) => c.id === g.colegioId);
  const usadas = new Set<string>();
  const ida: Parada[] = [];
  for (const punto of g.puntos) {
    const f = punto.familiaId ? familias.find((x) => x.id === punto.familiaId) : undefined;
    if (punto.familiaId && !f) continue; // familia que ya no está validada en el grupo
    const primera = !!f && !usadas.has(f.id);
    if (f) usadas.add(f.id);
    ida.push({ punto, familiaId: primera ? f!.id : undefined, hijosNombres: primera ? nombresHijos(f!) : [] });
  }
  for (const f of familias) {
    if (usadas.has(f.id)) continue;
    ida.push({ punto: { id: `casa-${f.id}`, nombre: `Casa de ${f.progenitor.nombre.split(" ")[0]}`, ubicacion: f.casa, familiaId: f.id }, familiaId: f.id, hijosNombres: nombresHijos(f) });
  }
  if (turno.tramo === "ida") return ida;
  const salida: Parada = {
    punto: { id: "salida-colegio", nombre: "Salida del colegio", ubicacion: colegio?.ubicacion ?? { lat: 0, lng: 0 } },
    hijosNombres: familias.flatMap(nombresHijos),
  };
  return [salida, ...ida.filter((p) => p.familiaId)];
}

export interface EstadoViaje {
  /** Familia → hora (ISO) en que subió al coche (ida) o salió del colegio (vuelta). */
  recogidas: Record<string, string>;
  /** Familia → hora (ISO) a la que llegó a casa (vuelta). */
  entregadas: Record<string, string>;
  /** Hora (ISO) de llegada al colegio (ida) o de la última entrega (vuelta), si ya ha llegado. */
  llegada: string | null;
}

export function estadoViaje(data: DemoData, turnoId: string): EstadoViaje {
  const e: EstadoViaje = { recogidas: {}, entregadas: {}, llegada: null };
  for (const a of data.avisos.filter((x) => x.turnoId === turnoId)) {
    if ((a.tipo === "recogido" || a.tipo === "recogido_vuelta") && a.familiaId) e.recogidas[a.familiaId] = a.fecha;
    else if (a.tipo === "llegada_casa" && a.familiaId) e.entregadas[a.familiaId] = a.fecha;
    else if (a.tipo === "llegada_colegio") e.llegada = a.fecha;
  }
  const t = data.turnos.find((x) => x.id === turnoId);
  if (t?.tramo === "vuelta" && t.estado === "completado") e.llegada = Object.values(e.entregadas).sort().pop() ?? null;
  return e;
}

// --- Mutaciones internas (sin control de acceso) ---

/** Añade avisos y pasa el turno a 'en_curso' (o a 'completado' si `completa`). */
function anotar(data: DemoData, turno: Turno, nuevos: Omit<Aviso, "id" | "grupoId" | "turnoId">[], completa = false): DemoData {
  if (!nuevos.length) return data;
  const ids = data.avisos.map((a) => a.id);
  const avisos = nuevos.map((a): Aviso => {
    const id = nuevoId(`aviso-${turno.id}`, ids);
    ids.push(id);
    return { ...a, id, grupoId: turno.grupoId, turnoId: turno.id };
  });
  const estado = completa ? "completado" : turno.estado === "pendiente" ? "en_curso" : turno.estado;
  return { ...data, avisos: [...data.avisos, ...avisos], turnos: data.turnos.map((t) => (t.id === turno.id ? { ...t, estado } : t)) };
}

function contexto(data: DemoData, turnoId: string) {
  const turno = data.turnos.find((t) => t.id === turnoId);
  const grupo = turno && data.grupos.find((g) => g.id === turno.grupoId);
  return turno && grupo ? { turno, grupo, familias: validadasDelGrupo(data, grupo), estado: estadoViaje(data, turnoId) } : null;
}

/** Ida: sube esa familia. Vuelta: salen del colegio todas las familias (`familiaId` se ignora). Si ya estaba hecho, no cambia nada. */
function registrarRecogida(data: DemoData, turnoId: string, familiaId: string, ahora: Date): DemoData {
  const c = contexto(data, turnoId);
  if (!c) return data;
  const fecha = ahora.toISOString();
  if (c.turno.tramo === "ida") {
    const f = c.familias.find((x) => x.id === familiaId);
    if (!f || c.estado.recogidas[f.id]) return data;
    return anotar(data, c.turno, [{ tipo: "recogido", familiaId: f.id, fecha, texto: textoAviso("recogido", nombresHijos(f)) }]);
  }
  const faltan = c.familias.filter((f) => !c.estado.recogidas[f.id]);
  return anotar(data, c.turno, faltan.map((f) => ({ tipo: "recogido_vuelta" as const, familiaId: f.id, fecha, texto: textoAviso("recogido_vuelta", nombresHijos(f)) })));
}

/** Vuelta: deja en casa a una familia que ya había salido del colegio. El turno se completa con la última. */
function registrarEntrega(data: DemoData, turnoId: string, familiaId: string, ahora: Date): DemoData {
  const c = contexto(data, turnoId);
  const f = c?.familias.find((x) => x.id === familiaId);
  if (!c || !f || c.turno.tramo !== "vuelta" || !c.estado.recogidas[f.id] || c.estado.entregadas[f.id]) return data;
  const ultima = c.familias.every((x) => x.id === f.id || c.estado.entregadas[x.id]);
  return anotar(data, c.turno, [{ tipo: "llegada_casa", familiaId: f.id, fecha: ahora.toISOString(), texto: textoAviso("llegada_casa", nombresHijos(f)) }], ultima);
}

/** Ida: han llegado al colegio (aviso para todo el grupo) y el turno se completa. Vuelta: se entrega a todas las familias que faltan. */
function registrarLlegada(data: DemoData, turnoId: string, ahora: Date): DemoData {
  const c = contexto(data, turnoId);
  if (!c) return data;
  if (c.turno.tramo === "ida") {
    if (c.estado.llegada) return data;
    const fecha = ahora.toISOString();
    const texto = textoAviso("llegada_colegio", []);
    // Si se llega sin recoger a todos, solo se avisa a las familias que sí van en el coche.
    const recogidas = c.familias.filter((f) => c.estado.recogidas[f.id]);
    const aviso = recogidas.length && recogidas.length < c.familias.length ? recogidas.map((f) => ({ tipo: "llegada_colegio" as const, familiaId: f.id, fecha, texto })) : [{ tipo: "llegada_colegio" as const, fecha, texto }];
    return anotar(data, c.turno, aviso, true);
  }
  return c.familias.reduce((d, f) => registrarEntrega(d, turnoId, f.id, ahora), data);
}

// --- Acciones públicas del conductor ---

const NO_DISPONIBLE = "Este viaje no está disponible.";

/** Turno de hoy, real y sin completar, de una familia validada que es la conductora. */
function turnoDelConductor(data: DemoData, usuarioId: string | null, turnoId: string, ahora: Date) {
  const yo = miFamilia(data, usuarioId);
  const c = contexto(data, turnoId);
  const ok = !!yo && !!c && !c.turno.simulado && c.turno.estado !== "completado" && c.turno.fecha === fechaLocal(ahora) && c.turno.conductorFamiliaId === yo.id && c.grupo.familiaIds.includes(yo.id) && puedeConducir(data, yo, c.grupo).ok;
  return ok ? c : null;
}

export function marcarRecogido(data: DemoData, usuarioId: string | null, turnoId: string, familiaId: string, ahora = new Date()): Resultado {
  const c = turnoDelConductor(data, usuarioId, turnoId, ahora);
  if (!c) return falla(data, NO_DISPONIBLE);
  if (!c.familias.length) return falla(data, "No hay familias en este viaje.");
  if (c.turno.tramo === "vuelta") {
    if (Object.keys(c.estado.recogidas).length) return falla(data, "Ya has salido del colegio.");
  } else {
    if (!c.familias.some((f) => f.id === familiaId)) return falla(data, "Esa familia no está en el viaje.");
    if (c.estado.recogidas[familiaId]) return falla(data, "Ya está recogido.");
  }
  return { data: registrarRecogida(data, turnoId, familiaId, ahora) };
}

export function marcarEntrega(data: DemoData, usuarioId: string | null, turnoId: string, familiaId: string, ahora = new Date()): Resultado {
  const c = turnoDelConductor(data, usuarioId, turnoId, ahora);
  if (!c) return falla(data, NO_DISPONIBLE);
  if (c.turno.tramo !== "vuelta" || !c.familias.some((f) => f.id === familiaId)) return falla(data, "Esa familia no está en el viaje.");
  if (!c.estado.recogidas[familiaId]) return falla(data, "Primero marca la salida del colegio.");
  if (c.estado.entregadas[familiaId]) return falla(data, "Ya está en casa.");
  return { data: registrarEntrega(data, turnoId, familiaId, ahora) };
}

export function marcarLlegada(data: DemoData, usuarioId: string | null, turnoId: string, ahora = new Date()): Resultado {
  const c = turnoDelConductor(data, usuarioId, turnoId, ahora);
  if (!c) return falla(data, NO_DISPONIBLE);
  if (!Object.keys(c.estado.recogidas).length) return falla(data, c.turno.tramo === "ida" ? "Marca primero a quién has recogido." : "Marca primero la salida del colegio.");
  return { data: registrarLlegada(data, turnoId, ahora) };
}

// --- Selectores ---

export interface ViajeDelDia {
  turno: Turno;
  grupo: Grupo;
  colegio: Colegio;
  hora: string;
  paradas: Parada[];
  estado: EstadoViaje;
}

function armar(data: DemoData, usuarioId: string | null, turno: Turno | undefined): ViajeDelDia | null {
  const grupo = turno && miFamilia(data, usuarioId) && gruposVisibles(data, usuarioId).find((g) => g.id === turno.grupoId);
  const colegio = grupo && data.colegios.find((c) => c.id === grupo.colegioId);
  if (!turno || !grupo || !colegio) return null;
  return { turno, grupo, colegio, hora: horaDeFranja(grupo, turno.tramo), paradas: paradasDelTurno(data, turno), estado: estadoViaje(data, turno.id) };
}

/** El viaje de hoy (aunque ya esté completado) solo para su conductor; si no, null. */
export function viajeDelConductor(data: DemoData, usuarioId: string | null, turnoId: string, ahora: Date): ViajeDelDia | null {
  const yo = miFamilia(data, usuarioId);
  const t = data.turnos.find((x) => x.id === turnoId);
  return yo && t && !t.simulado && t.fecha === fechaLocal(ahora) && t.conductorFamiliaId === yo.id ? armar(data, usuarioId, t) : null;
}

/** Un turno simulado de un grupo del que soy miembro. */
export function viajeSimulado(data: DemoData, usuarioId: string | null, turnoId: string): ViajeDelDia | null {
  const t = data.turnos.find((x) => x.id === turnoId);
  return t?.simulado ? armar(data, usuarioId, t) : null;
}

export interface TurnoDeHoy {
  turno: Turno;
  grupo: Grupo;
  hora: string;
}

/** Mis turnos de hoy como conductor que no están completados, por hora. */
export function turnosDeHoyComoConductor(data: DemoData, usuarioId: string | null, ahora: Date): TurnoDeHoy[] {
  const yo = miFamilia(data, usuarioId);
  if (!yo) return [];
  const hoy = fechaLocal(ahora);
  const grupos = gruposVisibles(data, usuarioId);
  return data.turnos
    .filter((t) => !t.simulado && t.fecha === hoy && t.estado !== "completado" && t.conductorFamiliaId === yo.id)
    .flatMap((turno) => {
      const grupo = grupos.find((g) => g.id === turno.grupoId);
      return grupo ? [{ turno, grupo, hora: horaDeFranja(grupo, turno.tramo) }] : [];
    })
    .sort((a, b) => a.hora.localeCompare(b.hora));
}

export interface AvisoVisible extends Aviso {
  grupoNombre: string;
  tramo: Tramo;
  simulado: boolean;
  /** Soy el conductor de ese turno: son avisos de mis propias acciones. */
  conductor: boolean;
}

/** Avisos de mis grupos: los del grupo entero, los míos y, si conduzco ese turno, todos. Los más recientes primero. */
export function avisosVisibles(data: DemoData, usuarioId: string | null): AvisoVisible[] {
  const yo = miFamilia(data, usuarioId);
  if (!yo) return [];
  const grupos = gruposVisibles(data, usuarioId);
  return data.avisos
    .flatMap((a) => {
      const g = grupos.find((x) => x.id === a.grupoId);
      const t = g && data.turnos.find((x) => x.id === a.turnoId);
      if (!g || !t || (a.familiaId && a.familiaId !== yo.id && t.conductorFamiliaId !== yo.id)) return [];
      return [{ ...a, grupoNombre: nombreGrupo(g), tramo: t.tramo, simulado: !!t.simulado, conductor: t.conductorFamiliaId === yo.id }];
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));
}

/** Los avisos visibles de un día (fecha local YYYY-MM-DD). */
export function avisosPorDia(data: DemoData, usuarioId: string | null, fecha: string): AvisoVisible[] {
  return avisosVisibles(data, usuarioId).filter((a) => fechaLocal(new Date(a.fecha)) === fecha);
}

// --- Simulación (modo presentación) ---

export type PasoSimulacion = { tipo: "recogida"; familiaId: string } | { tipo: "llegada" };

/** Quita los turnos simulados del grupo con sus avisos. Mismo `data` si no había. */
export function limpiarSimulacion(data: DemoData, grupoId: string): DemoData {
  const ids = new Set(data.turnos.filter((t) => t.simulado && t.grupoId === grupoId).map((t) => t.id));
  if (!ids.size) return data;
  return { ...data, turnos: data.turnos.filter((t) => !ids.has(t.id)), avisos: data.avisos.filter((a) => !ids.has(a.turnoId)) };
}

/** Progreso de una ida, sin nombres de otras familias: "Parada 2 de 3 · recogida 17:08", "Camino del colegio…" o "Llegada 17:10". */
export function progresoViaje(v: ViajeDelDia): string {
  const hora = (iso: string) => horaLocal(new Date(iso));
  if (v.estado.llegada) return `Llegada ${hora(v.estado.llegada)}`;
  const recogidas = v.paradas.flatMap((p) => (p.familiaId && v.estado.recogidas[p.familiaId] ? [v.estado.recogidas[p.familiaId]] : []));
  const total = v.paradas.filter((p) => p.familiaId).length;
  if (!recogidas.length) return "Saliendo hacia la primera parada…";
  if (recogidas.length >= total) return "Camino del colegio…";
  return `Parada ${recogidas.length} de ${total} · recogida ${hora(recogidas.sort().pop()!)}`;
}

/** Crea un turno de ida simulado para hoy (cualquier día, también fin de semana) y devuelve su id. */
export function prepararSimulacion(data: DemoData, usuarioId: string | null, grupoId: string, ahora: Date): Resultado & { turnoId?: string } {
  const yo = miFamilia(data, usuarioId);
  const g = yo && data.grupos.find((x) => x.id === grupoId && x.colegioId === yo.colegioId && x.familiaIds.includes(yo.id));
  if (!yo || !g) return falla(data, "No puedes simular este trayecto.");
  const conductores = validadasDelGrupo(data, g).filter((f) => puedeConducir(data, f, g).ok);
  const conductor = conductores.find((f) => f.id !== yo.id) ?? yo;
  const limpio = limpiarSimulacion(data, grupoId);
  const turno: Turno = { id: nuevoId(`sim-${grupoId}`, limpio.turnos.map((t) => t.id)), grupoId, fecha: fechaLocal(ahora), tramo: "ida", conductorFamiliaId: conductor.id, estado: "pendiente", simulado: true };
  return { data: { ...limpio, turnos: [...limpio.turnos, turno] }, turnoId: turno.id };
}

/** Solo opera sobre turnos simulados. */
export function pasoSimulacion(data: DemoData, turnoId: string, paso: PasoSimulacion, ahora: Date): DemoData {
  if (!data.turnos.find((t) => t.id === turnoId)?.simulado) return data;
  return paso.tipo === "recogida" ? registrarRecogida(data, turnoId, paso.familiaId, ahora) : registrarLlegada(data, turnoId, ahora);
}
