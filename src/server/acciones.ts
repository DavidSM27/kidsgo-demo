// POST /api/accion: mapa blanco de tipos -> función pura de src/lib. Cada tipo valida sus args y exige sesión.
import { familiaDeUsuario, grupoVisible, nombreCorto, usuarioActual } from "@/lib/acceso";
import {
  anadirPunto, aprobarFamilia, asignarConductor, cancelarSolicitud, darDeBaja, editarHorarioGrupo, eliminarPunto, enviarSolicitud, marcarSolicitud, moverPunto,
  rechazarFamilia, regenerarQr, reordenarPunto, renombrarPunto, repartirSemana, responderSolicitud, type Resultado,
} from "@/lib/acciones";
import { datosDelSeed } from "@/data/seed";
import { autorRespuesta, elegirRespuesta, enviarMensaje, MAX_MENSAJE, responderSimulado } from "@/lib/chat";
import { MAX_COMENTARIO, revisarVerificacion, solicitarVerificacion, TIPOS_VERIFICACION, valorar } from "@/lib/confianza";
import { MENSAJES_QR, verificarQr } from "@/lib/qr";
import { MAX_MENSAJES_POR_CONVERSACION } from "./limites";
import type { DemoData, Familia, Tramo } from "@/lib/types";
import { limpiarSimulacion, marcarEntrega, marcarLlegada, marcarRecogido, pasoSimulacion, prepararSimulacion, type PasoSimulacion } from "@/lib/viaje";
import { dbReal, type Db } from "./db";
import { mutar } from "./estado";
import { booleano, dias, fechaCercana, hora, id, lunesCercano, numero, objeto, texto, ubicacion, unoDe, ErrorHttp } from "./validar";

type Salida = Resultado & { colegioId?: string; colegioNombre?: string; turnoId?: string; respondera?: { usuarioId: string; nombre: string } | null };
interface Def<A> {
  validar: (args: Record<string, unknown>, ahora: Date) => A;
  /** Corre dentro de `mutar`, sobre los datos de esa misma lectura (puede ser asíncrona: la firma del QR). */
  aplicar: (data: DemoData, usuarioId: string, a: A, ahora: Date) => Salida | Promise<Salida>;
}
const def = <A>(d: Def<A>) => d as Def<unknown>;

const NO_PROCEDE = "Esta acción ya no procede.";
/** Para las funciones que devuelven solo DemoData: el mismo objeto significa que no procede. */
const soloData = (d: DemoData, n: DemoData, error = NO_PROCEDE): Salida => (n === d ? { data: d, error } : { data: n });
/** Se queda con los últimos MAX_MENSAJES_POR_CONVERSACION mensajes de la conversación. */
export function recortarMensajes(d: DemoData, conversacionId: string): DemoData {
  const suyos = d.mensajes.filter((m) => m.conversacionId === conversacionId);
  if (suyos.length <= MAX_MENSAJES_POR_CONVERSACION) return d;
  const sobran = new Set(suyos.slice(0, suyos.length - MAX_MENSAJES_POR_CONVERSACION));
  return { ...d, mensajes: d.mensajes.filter((m) => !sobran.has(m)) };
}

/** Solo contestan las familias del seed: una familia real nunca habla "por" nadie. */
const soloSeed = (f: Familia) => datosDelSeed().familias.has(f.id);

const TRAMOS = ["ida", "vuelta"] as const;

const conFamilia = (a: Record<string, unknown>) => ({ familiaId: id(a.familiaId, "La familia") });
const admin = (f: (d: DemoData, u: string, familiaId: string) => DemoData) =>
  def({ validar: conFamilia, aplicar: (d, u, a) => soloData(d, f(d, u, a.familiaId)) });

const puntoArgs = (a: Record<string, unknown>) => ({ grupoId: id(a.grupoId, "El grupo"), puntoId: id(a.puntoId, "El punto") });

export const ACCIONES: Record<string, Def<unknown>> = {
  solicitarAcceso: def({
    validar: (a) => ({ qrTexto: texto(a.qrTexto, "El código", 300, 1) }),
    aplicar: async (d, u, a, ahora) => {
      const f = familiaDeUsuario(d, usuarioActual(d, u));
      if (!f) return { data: d, error: "Inicia sesión como familia para unirte." };
      if (f.estado === "baja") return { data: d, error: "Contacta con tu colegio." };
      if (f.estado !== "sin_solicitud" && f.estado !== "rechazada") return { data: d, error: "Tu solicitud ya está en marcha." };
      const r = await verificarQr(a.qrTexto, d.colegios, f.colegioId);
      if (!r.ok) return { data: d, error: MENSAJES_QR[r.motivo] };
      const n = marcarSolicitud(d, u, ahora.toISOString());
      return n === d ? { data: d, error: "Tu solicitud ya está en marcha." } : { data: n, colegioId: r.colegio.id, colegioNombre: r.colegio.nombre };
    },
  }),
  aprobarFamilia: admin(aprobarFamilia),
  rechazarFamilia: admin(rechazarFamilia),
  darDeBaja: admin(darDeBaja),
  regenerarQr: def({ validar: () => ({}), aplicar: (d, u) => soloData(d, regenerarQr(d, u), "No tienes permiso para esto.") }),
  enviarSolicitud: def({
    validar: (a) => ({ aFamiliaId: id(a.aFamiliaId, "La familia"), grupoId: a.grupoId == null ? undefined : id(a.grupoId, "El grupo") }),
    aplicar: (d, u, a, ahora) => enviarSolicitud(d, u, a.aFamiliaId, a.grupoId, ahora.toISOString()),
  }),
  responderSolicitud: def({
    validar: (a) => ({ solicitudId: id(a.solicitudId, "La solicitud"), aceptar: booleano(a.aceptar, "La respuesta") }),
    aplicar: (d, u, a, ahora) => responderSolicitud(d, u, a.solicitudId, a.aceptar, ahora),
  }),
  cancelarSolicitud: def({ validar: (a) => ({ solicitudId: id(a.solicitudId, "La solicitud") }), aplicar: (d, u, a) => cancelarSolicitud(d, u, a.solicitudId) }),
  editarHorarioGrupo: def({
    validar: (a) => ({ grupoId: id(a.grupoId, "El grupo"), dias: dias(a.dias, "Los días"), horaIda: hora(a.horaIda, "La hora de ida"), horaVuelta: hora(a.horaVuelta, "La hora de vuelta") }),
    aplicar: (d, u, a, ahora) => editarHorarioGrupo(d, u, a.grupoId, { dias: a.dias, horaIda: a.horaIda, horaVuelta: a.horaVuelta }, ahora),
  }),
  asignarConductor: def({
    validar: (a, ahora) => ({ grupoId: id(a.grupoId, "El grupo"), fecha: fechaCercana(a.fecha, "La fecha", ahora), tramo: unoDe<Tramo>(a.tramo, "El tramo", TRAMOS), familiaId: a.familiaId === null ? null : id(a.familiaId, "La familia") }),
    aplicar: (d, u, a, ahora) => asignarConductor(d, u, a.grupoId, a.fecha, a.tramo, a.familiaId, ahora),
  }),
  repartirSemana: def({
    validar: (a, ahora) => ({ grupoId: id(a.grupoId, "El grupo"), lunes: lunesCercano(a.lunes, "El lunes", ahora) }),
    aplicar: (d, u, a, ahora) => repartirSemana(d, u, a.grupoId, a.lunes, ahora),
  }),
  anadirPunto: def({
    validar: (a) => ({ grupoId: id(a.grupoId, "El grupo"), nombre: texto(a.nombre, "El nombre", 200), ubicacion: ubicacion(a.ubicacion) }),
    aplicar: (d, u, a) => anadirPunto(d, u, a.grupoId, { nombre: a.nombre, ubicacion: a.ubicacion }),
  }),
  moverPunto: def({ validar: (a) => ({ ...puntoArgs(a), ubicacion: ubicacion(a.ubicacion) }), aplicar: (d, u, a) => moverPunto(d, u, a.grupoId, a.puntoId, a.ubicacion) }),
  renombrarPunto: def({ validar: (a) => ({ ...puntoArgs(a), nombre: texto(a.nombre, "El nombre", 200) }), aplicar: (d, u, a) => renombrarPunto(d, u, a.grupoId, a.puntoId, a.nombre) }),
  eliminarPunto: def({ validar: puntoArgs, aplicar: (d, u, a) => eliminarPunto(d, u, a.grupoId, a.puntoId) }),
  reordenarPunto: def({
    validar: (a) => ({ ...puntoArgs(a), sentido: unoDe(a.sentido, "El sentido", ["arriba", "abajo"] as const) }),
    aplicar: (d, u, a) => reordenarPunto(d, u, a.grupoId, a.puntoId, a.sentido),
  }),
  enviarMensaje: def({
    validar: (a) => ({ conversacionId: id(a.conversacionId, "La conversación"), texto: texto(a.texto, "El mensaje", MAX_MENSAJE, 0, true) }),
    aplicar: (d, u, a, ahora) => {
      const r = enviarMensaje(d, u, a.conversacionId, a.texto, ahora);
      if (r.error) return r;
      // Quién contestará: el cliente solo muestra "escribiendo…" y pide la respuesta si hay alguien (mismo filtro que `respuestaSimulada`).
      const autor = autorRespuesta(r.data, a.conversacionId, u, soloSeed);
      const usuario = autor && r.data.usuarios.find((x) => x.familiaId === autor.id);
      return { data: recortarMensajes(r.data, a.conversacionId), respondera: autor && usuario ? { usuarioId: usuario.id, nombre: nombreCorto(autor) } : null };
    },
  }),
  respuestaSimulada: def({
    validar: (a) => ({ conversacionId: id(a.conversacionId, "La conversación") }),
    aplicar: (d, u, a, ahora) => {
      const f = familiaDeUsuario(d, usuarioActual(d, u));
      const ultimo = d.mensajes.filter((m) => m.conversacionId === a.conversacionId).at(-1);
      // Solo se responde al último mensaje, y solo si es de quien lo pide (evita spam y respuestas repetidas).
      if (!f || !ultimo || ultimo.autorFamiliaId !== f.id) return { data: d, error: NO_PROCEDE };
      // Solo contestan las familias del seed: una familia real nunca habla "por" nadie.
      const autor = autorRespuesta(d, a.conversacionId, u, soloSeed);
      if (!autor) return { data: d, error: NO_PROCEDE };
      const n = responderSimulado(d, a.conversacionId, autor.id, elegirRespuesta(ultimo.texto), ahora);
      return n === d ? { data: d, error: NO_PROCEDE } : { data: recortarMensajes(n, a.conversacionId) };
    },
  }),
  solicitarVerificacion: def({
    validar: (a) => ({ tipo: unoDe(a.tipo, "El documento", TIPOS_VERIFICACION) }),
    aplicar: (d, u, a) => soloData(d, solicitarVerificacion(d, u, a.tipo), "No se puede enviar este documento ahora."),
  }),
  revisarVerificacion: def({
    validar: (a) => ({ familiaId: id(a.familiaId, "La familia"), tipo: unoDe(a.tipo, "El documento", TIPOS_VERIFICACION), aprobar: booleano(a.aprobar, "La decisión") }),
    aplicar: (d, u, a) => soloData(d, revisarVerificacion(d, u, a.familiaId, a.tipo, a.aprobar), "Este documento ya no está en revisión."),
  }),
  valorar: def({
    validar: (a) => ({ turnoId: id(a.turnoId, "El viaje"), estrellas: numero(a.estrellas, "Las estrellas"), comentario: texto(a.comentario ?? "", "El comentario", MAX_COMENTARIO) }),
    aplicar: (d, u, a, ahora) => valorar(d, u, a.turnoId, a.estrellas, a.comentario, ahora.toISOString()),
  }),
  marcarRecogido: def({ validar: (a) => ({ turnoId: id(a.turnoId, "El viaje"), ...conFamilia(a) }), aplicar: (d, u, a, ahora) => marcarRecogido(d, u, a.turnoId, a.familiaId, ahora) }),
  marcarEntrega: def({ validar: (a) => ({ turnoId: id(a.turnoId, "El viaje"), ...conFamilia(a) }), aplicar: (d, u, a, ahora) => marcarEntrega(d, u, a.turnoId, a.familiaId, ahora) }),
  marcarLlegada: def({ validar: (a) => ({ turnoId: id(a.turnoId, "El viaje") }), aplicar: (d, u, a, ahora) => marcarLlegada(d, u, a.turnoId, ahora) }),
  prepararSimulacion: def({ validar: (a) => ({ grupoId: id(a.grupoId, "El grupo") }), aplicar: (d, u, a, ahora) => prepararSimulacion(d, u, a.grupoId, ahora) }),
  pasoSimulacion: def({
    validar: (a): { turnoId: string; paso: PasoSimulacion } => {
      const p = objeto(a.paso, "El paso");
      const tipo = unoDe(p.tipo, "El paso", ["recogida", "llegada"] as const);
      return { turnoId: id(a.turnoId, "El viaje"), paso: tipo === "recogida" ? { tipo, familiaId: id(p.familiaId, "La familia") } : { tipo } };
    },
    aplicar: (d, u, a, ahora) => {
      const t = d.turnos.find((x) => x.id === a.turnoId);
      return !t || !grupoVisible(d, u, t.grupoId) ? { data: d, error: NO_PROCEDE } : soloData(d, pasoSimulacion(d, a.turnoId, a.paso, ahora));
    },
  }),
  limpiarSimulacion: def({
    validar: (a) => ({ grupoId: id(a.grupoId, "El grupo") }),
    aplicar: (d, u, a) => (grupoVisible(d, u, a.grupoId) ? soloData(d, limpiarSimulacion(d, a.grupoId), "No hay simulación que limpiar.") : { data: d, error: NO_PROCEDE }),
  }),
};

export interface RespuestaAccion {
  resultado: Omit<Salida, "data">;
  version: number;
  data: DemoData;
}

/**
 * `refrescarEstados` del almacén no es una acción: los estados que cambian con el tiempo se calculan al leer (y al mutar),
 * y el cliente fuerza una lectura completa periódica (cada 60 s) además de preguntar por cambios con `?v=`.
 */
export async function ejecutarAccion(cuerpo: unknown, usuarioId: string | null, ahora: Date = new Date(), db: Db = dbReal): Promise<RespuestaAccion> {
  if (!usuarioId) throw new ErrorHttp(401, "Inicia sesión para continuar.");
  const o = objeto(cuerpo);
  const accion = typeof o.tipo === "string" && Object.hasOwn(ACCIONES, o.tipo) ? ACCIONES[o.tipo] : null;
  if (!accion) throw new ErrorHttp(400, "Acción desconocida.");
  const args = accion.validar(o.args === undefined ? {} : objeto(o.args, "Los argumentos"), ahora);

  let sesionInvalida = false;
  const r = await mutar<Salida>(
    ahora,
    async (d) => {
      if (!usuarioActual(d, usuarioId)) {
        sesionInvalida = true;
        return { data: d };
      }
      return await accion.aplicar(d, usuarioId, args, ahora);
    },
    db,
  );
  if (sesionInvalida) throw new ErrorHttp(401, "La sesión ya no es válida.");
  const { data, version, ...resultado } = r;
  return { resultado, version, data };
}
