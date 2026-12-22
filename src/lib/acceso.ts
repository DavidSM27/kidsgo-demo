// Única fuente de reglas de privacidad: nadie ve datos que no le correspondan.
import { diaDeFecha, fechaLocal, franjaPasada, sumarDias } from "./fechas";
import type { DemoData, Familia, Grupo, SolicitudGrupo, Tramo, Turno, Usuario } from "./types";
import { nombreGrupo } from "./grupo";

/** Email ya usado por algún usuario (sin distinguir mayúsculas ni espacios). */
export function emailRegistrado(data: DemoData, email: string): boolean {
  const e = email.trim().toLowerCase();
  return data.usuarios.some((u) => u.email.toLowerCase() === e);
}

export function usuarioActual(data: DemoData, usuarioId: string | null): Usuario | null {
  return (usuarioId && data.usuarios.find((u) => u.id === usuarioId)) || null;
}

export function familiaDeUsuario(data: DemoData, usuario: Usuario | null): Familia | null {
  return (usuario?.familiaId && data.familias.find((f) => f.id === usuario.familiaId)) || null;
}

export function familiasVisibles(data: DemoData, usuarioId: string | null): Familia[] {
  const u = usuarioActual(data, usuarioId);
  if (!u) return [];
  // Las 'sin_solicitud' todavía no han pedido entrar: el colegio no las ve.
  if (u.rol === "admin") return data.familias.filter((f) => f.colegioId === u.colegioId && f.estado !== "sin_solicitud");
  const yo = familiaDeUsuario(data, u);
  if (!yo || yo.estado !== "validada") return [];
  return data.familias.filter((f) => f.colegioId === yo.colegioId && f.estado === "validada" && f.id !== yo.id);
}

export function solicitudesPendientes(data: DemoData, usuarioId: string | null): Familia[] {
  return usuarioActual(data, usuarioId)?.rol === "admin" ? familiasVisibles(data, usuarioId).filter((f) => f.estado === "pendiente") : [];
}

export function familiasDelColegio(data: DemoData, usuarioId: string | null): Familia[] {
  return usuarioActual(data, usuarioId)?.rol === "admin" ? familiasVisibles(data, usuarioId).filter((f) => f.estado === "validada") : [];
}

export function gruposVisibles(data: DemoData, usuarioId: string | null): Grupo[] {
  const u = usuarioActual(data, usuarioId);
  if (!u) return [];
  const validadas = new Set(data.familias.filter((f) => f.estado === "validada").map((f) => f.id));
  const soloValidadas = (g: Grupo): Grupo => ({
    ...g,
    familiaIds: g.familiaIds.filter((id) => validadas.has(id)),
    puntos: g.puntos.filter((p) => !p.familiaId || validadas.has(p.familiaId)),
  });
  if (u.rol === "admin") return data.grupos.filter((g) => g.colegioId === u.colegioId).map(soloValidadas);
  const yo = familiaDeUsuario(data, u);
  if (!yo || yo.estado !== "validada") return [];
  return data.grupos.filter((g) => g.colegioId === yo.colegioId && g.familiaIds.includes(yo.id)).map(soloValidadas);
}

/** El grupo, solo si quien llama es una familia validada miembro del mismo. El admin no entra en los trayectos. */
export function grupoVisible(data: DemoData, usuarioId: string | null, grupoId: string): Grupo | null {
  if (usuarioActual(data, usuarioId)?.rol === "admin") return null;
  return gruposVisibles(data, usuarioId).find((g) => g.id === grupoId) ?? null;
}

export interface Miembro {
  familia: Familia;
  hijos: { nombre: string; curso: string }[];
}

/** Familias validadas del grupo con sus hijos. Único sitio donde se ven los hijos de otras familias, solo para sus miembros. */
export function miembrosDeGrupo(data: DemoData, usuarioId: string | null, grupoId: string): Miembro[] {
  const g = grupoVisible(data, usuarioId, grupoId);
  if (!g) return [];
  return g.familiaIds.flatMap((id) => {
    const familia = data.familias.find((f) => f.id === id);
    return familia ? [{ familia, hijos: familia.hijos.map((h) => ({ nombre: h.nombre, curso: h.curso })) }] : [];
  });
}

/** Turnos del grupo de lunes a viernes de la semana que empieza en `lunes`. */
export function turnosDeGrupo(data: DemoData, usuarioId: string | null, grupoId: string, lunes: string): Turno[] {
  if (!grupoVisible(data, usuarioId, grupoId)) return [];
  const fin = sumarDias(lunes, 4);
  return data.turnos.filter((t) => !t.simulado && t.grupoId === grupoId && t.fecha >= lunes && t.fecha <= fin).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.tramo.localeCompare(b.tramo));
}

export interface Recuento {
  familiaId: string;
  completados: number;
  pendientes: number;
}

/** Por familia del grupo: viajes hechos (histórico) y asignados aún por hacer. */
export function recuentoViajes(data: DemoData, usuarioId: string | null, grupoId: string): Recuento[] {
  const g = grupoVisible(data, usuarioId, grupoId);
  if (!g) return [];
  return g.familiaIds.map((familiaId) => {
    const suyos = data.turnos.filter((t) => !t.simulado && t.grupoId === g.id && t.conductorFamiliaId === familiaId);
    const completados = suyos.filter((t) => t.estado === "completado").length;
    return { familiaId, completados, pendientes: suyos.length - completados };
  });
}

/** Solo familias validadas, verificadas, con coche y plazas para los hijos del resto del grupo. */
export function puedeConducir(data: DemoData, familia: Familia, grupo: Grupo): { ok: boolean; motivo?: string } {
  if (familia.estado !== "validada") return { ok: false, motivo: "No está validada por el colegio" };
  if (!estaVerificada(familia)) return { ok: false, motivo: "Falta verificar el perfil" };
  if (!familia.coche.tiene) return { ok: false, motivo: "No tiene coche" };
  const necesita = data.familias.filter((f) => f.estado === "validada" && f.id !== familia.id && grupo.familiaIds.includes(f.id)).reduce((t, f) => t + f.hijos.length, 0);
  if (familia.coche.plazasLibres < necesita) return { ok: false, motivo: `Necesita ${necesita} ${necesita === 1 ? "plaza" : "plazas"} y tiene ${familia.coche.plazasLibres}` };
  return { ok: true };
}

/** La familia del usuario, solo si es una familia validada (no admin). */
export function miFamilia(data: DemoData, usuarioId: string | null): Familia | null {
  const u = usuarioActual(data, usuarioId);
  const f = u?.rol === "familia" ? familiaDeUsuario(data, u) : null;
  return f?.estado === "validada" ? f : null;
}

/** "Ana García": nombre y primer apellido. */
export const nombreCorto = (f: Familia) => f.progenitor.nombre.trim().split(/\s+/).slice(0, 2).join(" ");

export const horaDeFranja = (g: Grupo, tramo: Tramo) => (tramo === "ida" ? g.horaIda : g.horaVuelta);

export interface ProximoViaje {
  fecha: string;
  tramo: Tramo;
  hora: string;
  conductor: Familia | null;
  /** Hay un conductor asignado que ya no puede conducir (se trata como sin conductor). */
  inapto: Familia | null;
}

/** Próxima franja del grupo desde `ahora` (en las dos próximas semanas) y quién conduce, si hay alguien. */
export function proximoViaje(data: DemoData, usuarioId: string | null, grupoId: string, ahora: Date): ProximoViaje | null {
  const g = grupoVisible(data, usuarioId, grupoId);
  if (!g) return null;
  const hoy = fechaLocal(ahora);
  for (let i = 0; i < 14; i++) {
    const fecha = sumarDias(hoy, i);
    const dia = diaDeFecha(fecha);
    if (!dia || !g.dias.includes(dia)) continue;
    for (const tramo of ["ida", "vuelta"] as const) {
      const hora = horaDeFranja(g, tramo);
      if (franjaPasada(fecha, hora, ahora)) continue;
      const t = data.turnos.find((x) => !x.simulado && x.grupoId === g.id && x.fecha === fecha && x.tramo === tramo);
      const asignada = (t && g.familiaIds.includes(t.conductorFamiliaId) && data.familias.find((f) => f.id === t.conductorFamiliaId)) || null;
      const apto = !!asignada && puedeConducir(data, asignada, g).ok;
      return { fecha, tramo, hora, conductor: apto ? asignada : null, inapto: asignada && !apto ? asignada : null };
    }
  }
  return null;
}

/** Identidad y certificado verificados; el vehículo solo cuenta si tiene coche. */
export function estaVerificada(f: Familia): boolean {
  const v = f.verificaciones;
  return v.identidad === "verificado" && v.certificado === "verificado" && (!f.coche.tiene || v.vehiculo === "verificado");
}

export interface CuentaDemo {
  usuarioId: string;
  nombre: string;
  etiqueta: string;
  colegioNombre: string;
}

// Excepción de demo: solo para el selector "Entrar como…" de la bienvenida; no expone más datos que estos.
export function cuentasDemo(data: DemoData): CuentaDemo[] {
  return data.usuarios.map((u) => {
    const estado = data.familias.find((f) => f.id === u.familiaId)?.estado;
    return {
      usuarioId: u.id,
      nombre: u.nombre,
      etiqueta: u.rol === "admin" ? "Administración" : estado === "validada" ? "Familia" : estado === "pendiente" ? "Pendiente" : estado === "sin_solicitud" ? "Sin solicitud" : "Sin acceso",
      colegioNombre: data.colegios.find((c) => c.id === u.colegioId)?.nombre ?? "",
    };
  });
}

/** Solicitud pendiente entre dos familias, en cualquier sentido. */
export function solicitudPendienteEntre(data: DemoData, a: string, b: string): SolicitudGrupo | undefined {
  return data.solicitudes.find((s) => s.estado === "pendiente" && ((s.deFamiliaId === a && s.aFamiliaId === b) || (s.deFamiliaId === b && s.aFamiliaId === a)));
}

export function comparteGrupo(data: DemoData, a: string, b: string): boolean {
  return data.grupos.some((g) => g.familiaIds.includes(a) && g.familiaIds.includes(b));
}

export interface SolicitudResuelta {
  solicitud: SolicitudGrupo;
  /** La otra familia (remitente si es recibida, destinataria si es enviada). */
  familia: Familia;
  /** Solo si es una invitación a un grupo. */
  grupoNombre?: string;
}

/** Pendientes de la familia actual (validada) con la otra familia aún validada y del mismo colegio. `lado`: la familia actual es la destinataria o la remitente. */
function solicitudesPendientesDe(data: DemoData, usuarioId: string | null, lado: "aFamiliaId" | "deFamiliaId"): SolicitudResuelta[] {
  const yo = familiaDeUsuario(data, usuarioActual(data, usuarioId));
  if (!yo || yo.estado !== "validada") return [];
  const otro = lado === "aFamiliaId" ? "deFamiliaId" : "aFamiliaId";
  return data.solicitudes.flatMap((solicitud) => {
    if (solicitud.estado !== "pendiente" || solicitud[lado] !== yo.id) return [];
    const familia = data.familias.find((x) => x.id === solicitud[otro]);
    if (familia?.estado !== "validada" || familia.colegioId !== yo.colegioId) return [];
    const g = solicitud.grupoId ? data.grupos.find((x) => x.id === solicitud.grupoId) : undefined;
    const grupoNombre = g && nombreGrupo(g);
    return [{ solicitud, familia, grupoNombre }];
  });
}

export const solicitudesRecibidas = (data: DemoData, usuarioId: string | null) => solicitudesPendientesDe(data, usuarioId, "aFamiliaId");
