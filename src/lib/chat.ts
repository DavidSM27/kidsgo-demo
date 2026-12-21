// Reglas y lógica pura del chat interno. Solo ven una conversación las familias validadas implicadas.
import { grupoVisible, gruposVisibles, miFamilia, nombreCorto } from "./acceso";
import type { Resultado } from "./acciones";
import { fechaLocal, leerFecha, sumarDias } from "./fechas";
import type { DemoData, Familia } from "./types";
import { nombreGrupo } from "./grupo";

export const MAX_MENSAJE = 500;

export const idConversacionDm = (a: string, b: string) => (a < b ? `dm:${a}:${b}` : `dm:${b}:${a}`);

/** Los dos ids de un `dm:<a>:<b>` canónico (ordenados y distintos), o null. */
function parteDm(conversacionId: string): [string, string] | null {
  const p = conversacionId.split(":");
  return p.length === 3 && p[0] === "dm" && p[1] && p[2] && p[1] < p[2] ? [p[1], p[2]] : null;
}

const validada = (f: Familia | undefined | null): f is Familia => f?.estado === "validada";

export function puedeVerConversacion(data: DemoData, usuarioId: string | null, conversacionId: string): boolean {
  const yo = miFamilia(data, usuarioId);
  if (!yo) return false;
  if (conversacionId.startsWith("grupo:")) return !!grupoVisible(data, usuarioId, conversacionId.slice(6));
  const par = parteDm(conversacionId);
  if (!par || !par.includes(yo.id)) return false;
  const otra = data.familias.find((f) => f.id === (par[0] === yo.id ? par[1] : par[0]));
  return validada(otra) && otra.colegioId === yo.colegioId;
}

export interface ResumenConversacion {
  id: string;
  tipo: "grupo" | "dm";
  titulo: string;
  ultimoMensaje?: { texto: string; fecha: string; autorNombre: string };
  otraFamiliaId?: string;
}

const nombreDe = (data: DemoData, familiaId: string) => {
  const f = data.familias.find((x) => x.id === familiaId);
  return f ? nombreCorto(f) : "Familia";
};

export function conversacionesVisibles(data: DemoData, usuarioId: string | null): ResumenConversacion[] {
  const yo = miFamilia(data, usuarioId);
  if (!yo) return [];
  const ultimo = (id: string): ResumenConversacion["ultimoMensaje"] => {
    const m = data.mensajes.filter((x) => x.conversacionId === id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    return m && { texto: m.texto, fecha: m.fecha, autorNombre: m.autorFamiliaId === yo.id ? "Tú" : nombreDe(data, m.autorFamiliaId) };
  };
  const grupos = gruposVisibles(data, usuarioId).map<ResumenConversacion>((g) => ({ id: `grupo:${g.id}`, tipo: "grupo", titulo: nombreGrupo(g), ultimoMensaje: ultimo(`grupo:${g.id}`) }));
  const dms = [...new Set(data.mensajes.map((m) => m.conversacionId))]
    .filter((id) => id.startsWith("dm:") && puedeVerConversacion(data, usuarioId, id))
    .map<ResumenConversacion>((id) => {
      const otra = parteDm(id)!.find((x) => x !== yo.id)!;
      return { id, tipo: "dm", titulo: nombreDe(data, otra), ultimoMensaje: ultimo(id), otraFamiliaId: otra };
    });
  // Orden estable: con mensajes por fecha descendente, sin mensajes al final.
  return [...grupos, ...dms].sort((a, b) => (b.ultimoMensaje?.fecha ?? "").localeCompare(a.ultimoMensaje?.fecha ?? ""));
}

export interface CabeceraConversacion {
  tipo: "grupo" | "dm";
  titulo: string;
  grupoId?: string;
  numFamilias?: number;
}

/** Título y datos de cabecera de una conversación visible (también si aún no tiene mensajes), o null. */
export function cabeceraConversacion(data: DemoData, usuarioId: string | null, conversacionId: string): CabeceraConversacion | null {
  const yo = miFamilia(data, usuarioId);
  if (!yo || !puedeVerConversacion(data, usuarioId, conversacionId)) return null;
  const g = conversacionId.startsWith("grupo:") ? grupoVisible(data, usuarioId, conversacionId.slice(6)) : null;
  if (g) return { tipo: "grupo", titulo: nombreGrupo(g), grupoId: g.id, numFamilias: g.familiaIds.length };
  return { tipo: "dm", titulo: nombreDe(data, parteDm(conversacionId)!.find((x) => x !== yo.id)!) };
}

export interface MensajeVista {
  id: string;
  texto: string;
  fecha: string;
  autorNombre: string;
  esMio: boolean;
  /** Respuesta automática de la demo: la UI la marca como tal. */
  simulado?: true;
}

export function mensajesDe(data: DemoData, usuarioId: string | null, conversacionId: string): MensajeVista[] {
  const yo = miFamilia(data, usuarioId);
  if (!yo || !puedeVerConversacion(data, usuarioId, conversacionId)) return [];
  return data.mensajes
    .filter((m) => m.conversacionId === conversacionId)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((m) => ({ id: m.id, texto: m.texto, fecha: m.fecha, autorNombre: nombreDe(data, m.autorFamiliaId), esMio: m.autorFamiliaId === yo.id, ...(m.simulado ? { simulado: true as const } : {}) }));
}

function anadir(data: DemoData, autorFamiliaId: string, conversacionId: string, texto: string, ahora: Date, simulado = false): DemoData {
  const base = `msg-${ahora.getTime().toString(36)}`;
  let id = base;
  for (let n = 2; data.mensajes.some((m) => m.id === id); n++) id = `${base}-${n}`;
  return { ...data, mensajes: [...data.mensajes, { id, conversacionId, autorFamiliaId, texto, fecha: ahora.toISOString(), ...(simulado ? { simulado: true as const } : {}) }] };
}

export function enviarMensaje(data: DemoData, usuarioId: string | null, conversacionId: string, texto: string, ahora: Date): Resultado {
  const yo = miFamilia(data, usuarioId);
  if (!yo || !puedeVerConversacion(data, usuarioId, conversacionId)) return { data, error: "No tienes acceso a esta conversación." };
  const limpio = texto.trim();
  if (!limpio) return { data, error: "Escribe un mensaje." };
  if (limpio.length > MAX_MENSAJE) return { data, error: `El mensaje no puede pasar de ${MAX_MENSAJE} caracteres.` };
  return { data: anadir(data, yo.id, conversacionId, limpio, ahora) };
}

const GENERICAS = ["¡Genial!", "Vale, apuntado", "Gracias por avisar"];

/** Respuesta simulada según palabras clave. `rnd` devuelve un número en [0, 1). */
export function elegirRespuesta(texto: string, rnd: () => number = Math.random): string {
  const t = texto.toLowerCase();
  if (t.includes("gracias")) return "¡De nada! 😊";
  if (/\bhora\b/.test(t)) return "Yo estaré a las 8:45 en el punto de siempre";
  if (t.includes("mañana")) return "Perfecto, mañana me encargo yo";
  if (t.includes("?")) return "Sí, sin problema";
  return GENERICAS[Math.floor(rnd() * GENERICAS.length)];
}

/** Otra familia de la conversación que pueda contestar (en grupo, la primera validada distinta de la usuaria). */
/** `permitida` limita quién puede contestar (el servidor solo deja las familias del seed, nunca las registradas por personas). */
export function autorRespuesta(data: DemoData, conversacionId: string, usuarioId: string | null, permitida: (f: Familia) => boolean = () => true): Familia | null {
  const yo = miFamilia(data, usuarioId);
  if (!yo || !puedeVerConversacion(data, usuarioId, conversacionId)) return null;
  const ids = conversacionId.startsWith("grupo:") ? (data.grupos.find((g) => g.id === conversacionId.slice(6))?.familiaIds ?? []) : (parteDm(conversacionId) ?? []);
  return ids.map((id) => data.familias.find((f) => f.id === id)).find((f): f is Familia => validada(f) && f.id !== yo.id && f.colegioId === yo.colegioId && permitida(f)) ?? null;
}

/** Añade la respuesta simulada solo si esa familia puede ver la conversación. */
export function responderSimulado(data: DemoData, conversacionId: string, autorFamiliaId: string, texto: string, ahora: Date): DemoData {
  const u = data.usuarios.find((x) => x.familiaId === autorFamiliaId);
  return u && puedeVerConversacion(data, u.id, conversacionId) ? anadir(data, autorFamiliaId, conversacionId, texto, ahora, true) : data;
}

/** "ahora", "hace 5 min", "hace 2 h", "ayer", "hace 3 días", "14 dic". */
export function tiempoRelativo(fecha: string, ahora: Date): string {
  const d = new Date(fecha);
  const min = Math.floor((ahora.getTime() - d.getTime()) / 60000);
  const dias = Math.round((leerFecha(fechaLocal(ahora)).getTime() - leerFecha(fechaLocal(d)).getTime()) / 86400000);
  if (dias <= 0) return min < 1 ? "ahora" : min < 60 ? `hace ${min} min` : `hace ${Math.floor(min / 60)} h`;
  if (dias === 1) return "ayer";
  return dias < 7 ? `hace ${dias} días` : d.toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "");
}

/** Separador de día: "Hoy", "Ayer" o "lunes 14". */
export function etiquetaDia(fecha: string, ahora: Date): string {
  const dia = fechaLocal(new Date(fecha));
  const hoy = fechaLocal(ahora);
  if (dia === hoy) return "Hoy";
  if (dia === sumarDias(hoy, -1)) return "Ayer";
  const d = leerFecha(dia);
  return `${d.toLocaleDateString("es-ES", { weekday: "long" })} ${d.getDate()}`;
}
