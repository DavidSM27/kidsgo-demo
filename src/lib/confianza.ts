// Confianza: verificación simulada y valoraciones. Reglas en selectores y mutaciones puras.
import { comparteGrupo, familiasDelColegio, miFamilia, nombreCorto } from "./acceso";
import type { Resultado } from "./acciones";
import { fechaLocal, sumarDias } from "./fechas";
import type { DemoData, Familia, Tramo, Turno, Valoracion } from "./types";
import { nombreGrupo } from "./grupo";

export type TipoVerificacion = keyof Familia["verificaciones"];
export const TIPOS_VERIFICACION: TipoVerificacion[] = ["identidad", "vehiculo", "certificado"];
export const MAX_COMENTARIO = 140;
export const DIAS_PARA_VALORAR = 14;

function conEstado(data: DemoData, familiaId: string, tipo: TipoVerificacion, estado: Familia["verificaciones"][TipoVerificacion]): DemoData {
  return { ...data, familias: data.familias.map((f) => (f.id === familiaId ? { ...f, verificaciones: { ...f.verificaciones, [tipo]: estado } } : f)) };
}

/** Demo: no se sube ni se guarda ningún documento; solo cambia el estado. */
export function solicitarVerificacion(data: DemoData, usuarioId: string | null, tipo: TipoVerificacion): DemoData {
  const f = miFamilia(data, usuarioId);
  if (!f || !TIPOS_VERIFICACION.includes(tipo)) return data;
  if (tipo === "vehiculo" && !f.coche.tiene) return data;
  return f.verificaciones[tipo] === "no_enviado" ? conEstado(data, f.id, tipo, "en_revision") : data;
}

/** Solo el admin del colegio de esa familia (validada) y solo desde 'en_revision'. Aprobar → verificado; rechazar → no_enviado. */
export function revisarVerificacion(data: DemoData, usuarioId: string | null, familiaId: string, tipo: TipoVerificacion, aprobar: boolean): DemoData {
  const f = familiasDelColegio(data, usuarioId).find((x) => x.id === familiaId);
  if (!f || !TIPOS_VERIFICACION.includes(tipo) || f.verificaciones[tipo] !== "en_revision") return data;
  return conEstado(data, f.id, tipo, aprobar ? "verificado" : "no_enviado");
}

export interface VerificacionPendiente {
  familia: Familia;
  tipos: TipoVerificacion[];
}

export function verificacionesPendientes(data: DemoData, usuarioId: string | null): VerificacionPendiente[] {
  return familiasDelColegio(data, usuarioId).flatMap((familia) => {
    const tipos = TIPOS_VERIFICACION.filter((t) => familia.verificaciones[t] === "en_revision");
    return tipos.length ? [{ familia, tipos }] : [];
  });
}

/** Nº de documentos en revisión (lo que muestra la insignia). */
export const totalVerificacionesPendientes = (data: DemoData, usuarioId: string | null) => verificacionesPendientes(data, usuarioId).reduce((t, p) => t + p.tipos.length, 0);

// --- Valoraciones ---

/** Historial previo a la demo (campos de Familia) combinado con las valoraciones de data.valoraciones. */
export function resumenValoraciones(data: DemoData, familiaId: string): { media: number; num: number } {
  const f = data.familias.find((x) => x.id === familiaId);
  const nuevas = data.valoraciones.filter((v) => v.aFamiliaId === familiaId);
  const previas = f?.numValoraciones ?? 0;
  const num = previas + nuevas.length;
  if (num === 0) return { media: 0, num: 0 };
  const suma = (f?.valoracionMedia ?? 0) * previas + nuevas.reduce((t, v) => t + v.estrellas, 0);
  return { media: suma / num, num };
}

/** Turno que `yo` puede valorar: completado, de un grupo suyo, que no conduje, con conductor aún en el grupo y sin valorar. */
function valorable(data: DemoData, yo: Familia, t: Turno): boolean {
  const g = data.grupos.find((x) => x.id === t.grupoId);
  return (
    t.estado === "completado" &&
    !t.simulado &&
    !!g &&
    g.familiaIds.includes(yo.id) &&
    t.conductorFamiliaId !== yo.id &&
    g.familiaIds.includes(t.conductorFamiliaId) &&
    !data.valoraciones.some((v) => v.turnoId === t.id && v.deFamiliaId === yo.id)
  );
}

export function puedeValorar(data: DemoData, usuarioId: string | null, turnoId: string): boolean {
  const yo = miFamilia(data, usuarioId);
  const t = data.turnos.find((x) => x.id === turnoId);
  return !!yo && !!t && valorable(data, yo, t);
}

/** Estrellas que di a ese turno, o null. */
export function miValoracion(data: DemoData, usuarioId: string | null, turnoId: string): number | null {
  const yo = miFamilia(data, usuarioId);
  return (yo && data.valoraciones.find((v) => v.turnoId === turnoId && v.deFamiliaId === yo.id)?.estrellas) || null;
}

export function valorar(data: DemoData, usuarioId: string | null, turnoId: string, estrellas: number, comentario: string, ahora = new Date().toISOString()): Resultado {
  const falla = (error: string): Resultado => ({ data, error });
  const yo = miFamilia(data, usuarioId);
  const t = data.turnos.find((x) => x.id === turnoId);
  const g = t && data.grupos.find((x) => x.id === t.grupoId);
  if (!yo || !t || !g || !g.familiaIds.includes(yo.id)) return falla("No puedes valorar este viaje.");
  if (t.estado !== "completado") return falla("Solo se pueden valorar viajes ya completados.");
  if (t.conductorFamiliaId === yo.id) return falla("No puedes valorar tu propio viaje.");
  if (data.valoraciones.some((v) => v.turnoId === t.id && v.deFamiliaId === yo.id)) return falla("Ya has valorado este viaje.");
  if (!valorable(data, yo, t)) return falla("No puedes valorar este viaje.");
  if (!Number.isInteger(estrellas) || estrellas < 1 || estrellas > 5) return falla("Elige de 1 a 5 estrellas.");
  const texto = (comentario ?? "").trim();
  if (texto.length > MAX_COMENTARIO) return falla(`El comentario no puede pasar de ${MAX_COMENTARIO} caracteres.`);
  const v: Valoracion = { id: `val-${t.id}-${yo.id}`, deFamiliaId: yo.id, aFamiliaId: t.conductorFamiliaId, grupoId: g.id, turnoId: t.id, estrellas: estrellas as Valoracion["estrellas"], comentario: texto, fecha: ahora };
  return { data: { ...data, valoraciones: [...data.valoraciones, v] } };
}

export interface ViajePorValorar {
  turnoId: string;
  fecha: string;
  tramo: Tramo;
  grupo: { id: string; nombre: string };
  conductor: string;
}

/** Completados en los últimos 14 días, de mis grupos, que no conduje y aún no he valorado; los más recientes primero. */
export function viajesPorValorar(data: DemoData, usuarioId: string | null, ahora: Date): ViajePorValorar[] {
  const yo = miFamilia(data, usuarioId);
  if (!yo) return [];
  const hoy = fechaLocal(ahora);
  const desde = sumarDias(hoy, -DIAS_PARA_VALORAR);
  return data.turnos
    .filter((t) => t.fecha >= desde && t.fecha <= hoy && valorable(data, yo, t))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.tramo.localeCompare(a.tramo))
    .flatMap((t) => {
      const grupo = data.grupos.find((g) => g.id === t.grupoId)!;
      const c = data.familias.find((f) => f.id === t.conductorFamiliaId);
      return c ? [{ turnoId: t.id, fecha: t.fecha, tramo: t.tramo, grupo: { id: grupo.id, nombre: nombreGrupo(grupo) }, conductor: nombreCorto(c) }] : [];
    });
}

export interface ComentarioReciente {
  estrellas: number;
  comentario: string;
  fecha: string;
  autor: string;
}

/** Solo para quien comparte grupo con esa familia, y solo valoraciones hechas en grupos que comparten. */
export function comentariosRecientes(data: DemoData, usuarioId: string | null, familiaId: string, n: number): ComentarioReciente[] {
  const yo = miFamilia(data, usuarioId);
  if (!yo || !comparteGrupo(data, yo.id, familiaId)) return [];
  const comunes = new Set(data.grupos.filter((g) => g.familiaIds.includes(yo.id) && g.familiaIds.includes(familiaId)).map((g) => g.id));
  return data.valoraciones
    .filter((v) => v.aFamiliaId === familiaId && comunes.has(v.grupoId) && v.comentario.trim())
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .flatMap((v) => {
      const autor = data.familias.find((f) => f.id === v.deFamiliaId);
      return autor ? [{ estrellas: v.estrellas, comentario: v.comentario, fecha: v.fecha, autor: nombreCorto(autor) }] : [];
    })
    .slice(0, n);
}
