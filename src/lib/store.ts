"use client";

// Cliente del servidor de la demo: el estado vive en el servidor (Supabase). Aquí solo hay una copia de la vista del usuario,
// que se refresca con un sondeo (`sincronizar`) y con la respuesta de cada acción. En el navegador solo se guarda el token (sessionStorage).
import { create } from "zustand";
import type { Resultado } from "./acciones";
import type { DatosRegistro } from "./registro";
import type { TipoVerificacion } from "./confianza";
import type { PasoSimulacion } from "./viaje";
import type { DemoData, Dia, LatLng, Tramo } from "./types";

export type { DatosRegistro };

export const CLAVE_TOKEN = "kidsgo-token";
export const INTERVALO_SONDEO_MS = 3000;
/** Con la pestaña oculta se sigue sondeando, más despacio (para que lleguen avisos y notificaciones). */
export const INTERVALO_OCULTA_MS = 15_000;
export const TIMEOUT_PETICION_MS = 15_000;
export const LECTURA_COMPLETA_MS = 60_000;

/** Lo que devuelven las acciones: `error` legible si no procede o falla. */
export type ResAccion = Pick<Resultado, "error" | "grupoId" | "grupoNombre" | "asignados"> & { turnoId?: string; colegioId?: string; colegioNombre?: string; respondera?: { usuarioId: string; nombre: string } | null };
type SoloError = Pick<ResAccion, "error">;

export type ResultadoRegistro = { ok: true } | { ok: false; error: "email_duplicado" | "demo_llena" | "otro"; mensaje: string };

/** Datos de la vista antes de la primera lectura. */
export const DATOS_VACIOS: DemoData = { seedVersion: 0, semanaBase: "", municipios: [], colegios: [], usuarios: [], familias: [], solicitudes: [], grupos: [], turnos: [], mensajes: [], avisos: [], valoraciones: [] };

interface Estado {
  /** Lo que el servidor deja ver a este usuario (o la vista sin sesión: municipios y colegios). null hasta la primera lectura. */
  vista: DemoData | null;
  version: number;
  usuarioId: string | null;
  /** Primera sincronización hecha. */
  cargado: boolean;
  sinConexion: boolean;
  /** La última lectura falló con un 5xx (el servidor responde, pero mal), no por falta de red. */
  servidorCaido: boolean;
  /** La sesión se cerró sola (caducó o el usuario ya no existe): la bienvenida lo explica. */
  sesionTerminada: boolean;
  /** Solo en memoria: quién "está escribiendo" en cada conversación (respuestas simuladas). */
  escribiendo: Record<string, string | undefined>;
  /** Lee el estado del servidor. Sin `forzar` pregunta solo por cambios (`?v=`), salvo si hace ≥60 s de la última lectura completa. */
  sincronizar: (forzar?: boolean) => Promise<void>;
  entrarComo: (usuarioId: string) => Promise<SoloError>;
  entrarConClave: (email: string, password: string) => Promise<SoloError>;
  registrarFamilia: (datos: DatosRegistro) => Promise<ResultadoRegistro>;
  salir: () => void;
  reiniciarDemo: (codigo: string) => Promise<SoloError>;
  /** Texto firmado del QR de un colegio (admin de ese colegio, o familia que aún puede pedir acceso). */
  textoQr: (colegioId: string) => Promise<SoloError & { texto?: string }>;
  solicitarAcceso: (qrTexto: string) => Promise<ResAccion>;
  aprobarFamilia: (familiaId: string) => Promise<SoloError>;
  rechazarFamilia: (familiaId: string) => Promise<SoloError>;
  darDeBaja: (familiaId: string) => Promise<SoloError>;
  regenerarQr: () => Promise<SoloError>;
  enviarSolicitud: (aFamiliaId: string, grupoId?: string) => Promise<SoloError>;
  responderSolicitud: (solicitudId: string, aceptar: boolean) => Promise<Pick<ResAccion, "error" | "grupoId" | "grupoNombre">>;
  cancelarSolicitud: (solicitudId: string) => Promise<SoloError>;
  editarHorarioGrupo: (grupoId: string, h: { dias: Dia[]; horaIda: string; horaVuelta: string }) => Promise<SoloError>;
  asignarConductor: (grupoId: string, fecha: string, tramo: Tramo, familiaId: string | null) => Promise<SoloError>;
  repartirSemana: (grupoId: string, lunes: string) => Promise<Pick<ResAccion, "error" | "asignados">>;
  anadirPunto: (grupoId: string, p: { nombre: string; ubicacion: LatLng }) => Promise<SoloError>;
  moverPunto: (grupoId: string, puntoId: string, ubicacion: LatLng) => Promise<SoloError>;
  renombrarPunto: (grupoId: string, puntoId: string, nombre: string) => Promise<SoloError>;
  eliminarPunto: (grupoId: string, puntoId: string) => Promise<SoloError>;
  reordenarPunto: (grupoId: string, puntoId: string, sentido: "arriba" | "abajo") => Promise<SoloError>;
  /** Envía el mensaje y, si sale bien, programa la respuesta simulada (1,5–3 s). */
  enviarMensaje: (conversacionId: string, texto: string) => Promise<SoloError>;
  solicitarVerificacion: (tipo: TipoVerificacion) => Promise<SoloError>;
  revisarVerificacion: (familiaId: string, tipo: TipoVerificacion, aprobar: boolean) => Promise<SoloError>;
  valorar: (turnoId: string, estrellas: number, comentario: string) => Promise<SoloError>;
  marcarRecogido: (turnoId: string, familiaId: string) => Promise<SoloError>;
  marcarEntrega: (turnoId: string, familiaId: string) => Promise<SoloError>;
  marcarLlegada: (turnoId: string) => Promise<SoloError>;
  prepararSimulacion: (grupoId: string) => Promise<SoloError & { turnoId?: string }>;
  pasoSimulacion: (turnoId: string, paso: PasoSimulacion) => Promise<SoloError>;
  limpiarSimulacion: (grupoId: string) => Promise<SoloError>;
}

// --- Red ---

class ErrorApi extends Error {
  constructor(public status: number, mensaje: string, public codigo?: string) {
    super(mensaje);
  }
}

const SIN_RED = "No hay conexión con la demo. Inténtalo de nuevo.";
const mensajeDe = (e: unknown) => (e instanceof ErrorApi ? e.message : SIN_RED);

async function pedir<T>(url: string, o: { cuerpo?: unknown; token?: string | null } = {}): Promise<T> {
  const res = await fetch(url, {
    method: o.cuerpo === undefined ? "GET" : "POST",
    headers: { ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}), ...(o.cuerpo === undefined ? {} : { "Content-Type": "application/json" }) },
    body: o.cuerpo === undefined ? undefined : JSON.stringify(o.cuerpo),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_PETICION_MS), // una petición colgada no debe bloquear el sondeo ni los botones
  });
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {}
  if (!res.ok) {
    const j = json as { error?: string; codigo?: string } | null;
    throw new ErrorApi(res.status, j?.error ?? "Algo ha fallado. Inténtalo de nuevo.", j?.codigo);
  }
  return json as T;
}

// --- Sesión (token por pestaña) ---

let token: string | null | undefined; // undefined: aún no se ha leído de sessionStorage
function leerToken(): string | null {
  if (token === undefined) {
    try {
      token = sessionStorage.getItem(CLAVE_TOKEN);
    } catch {
      token = null;
    }
  }
  return token;
}
function guardarToken(t: string | null) {
  token = t;
  try {
    if (t) sessionStorage.setItem(CLAVE_TOKEN, t);
    else sessionStorage.removeItem(CLAVE_TOKEN);
  } catch {}
}

/** ¿Esta pestaña tiene una sesión guardada? */
export const hayToken = () => !!leerToken();

/** Cambia con cada inicio o cierre de sesión: las respuestas que llegan de una sesión anterior se descartan. */
let generacion = 0;
let enVuelo: Promise<void> | null = null;
let ultimaCompleta = 0;

/** Temporizador de la respuesta simulada pendiente de cada conversación (no se guarda). */
const respuestas: Record<string, ReturnType<typeof setTimeout>> = {};
function cancelarRespuestas() {
  for (const k of Object.keys(respuestas)) {
    clearTimeout(respuestas[k]);
    delete respuestas[k];
  }
}

/** Vista sin sesión: lo público (municipios y colegios) para que /registro siga funcionando tras salir. */
const sinSesion = (v: DemoData | null): DemoData => (v ? { ...DATOS_VACIOS, seedVersion: v.seedVersion, semanaBase: v.semanaBase, municipios: v.municipios, colegios: v.colegios } : DATOS_VACIOS);

type RespuestaEstado = { sinCambios: true } | { version: number; vista: DemoData; usuarioId: string | null };

async function leerEstado(forzar: boolean): Promise<void> {
  const { setState: set, getState: get } = useStore;
  const gen = generacion;
  const t = leerToken();
  const s = get();
  const completa = forzar || !s.cargado || s.version === 0 || Date.now() - ultimaCompleta >= LECTURA_COMPLETA_MS;
  try {
    const r = await pedir<RespuestaEstado>(completa ? "/api/estado" : `/api/estado?v=${s.version}`, { token: t });
    if (gen !== generacion) return;
    if ("sinCambios" in r) return set({ sinConexion: false, servidorCaido: false });
    ultimaCompleta = Date.now();
    if (t && r.usuarioId === null) {
      // Sesión caducada, o el usuario ya no existe (reinicio de la demo): se cierra. El layout de (app) lleva a "/".
      guardarToken(null);
      generacion++;
      cancelarRespuestas();
      return set({ vista: r.vista, version: r.version, usuarioId: null, cargado: true, sinConexion: false, servidorCaido: false, sesionTerminada: true, escribiendo: {} });
    }
    // Una lectura más antigua que lo que ya tenemos (una acción respondió entretanto) no se aplica.
    if (r.version >= get().version) set({ vista: r.vista, version: r.version, usuarioId: r.usuarioId, cargado: true, sinConexion: false, servidorCaido: false });
    else set({ sinConexion: false, servidorCaido: false });
  } catch (e) {
    if (gen === generacion) set({ sinConexion: true, servidorCaido: e instanceof ErrorApi && e.status >= 500 });
  }
}

async function accion(tipo: string, args: object = {}): Promise<ResAccion> {
  const { setState: set, getState: get } = useStore;
  const gen = generacion;
  try {
    const r = await pedir<{ resultado: ResAccion; version: number; vista: DemoData }>("/api/accion", { cuerpo: { tipo, args }, token: leerToken() });
    if (gen === generacion && r.version >= get().version) set({ vista: r.vista, version: r.version, sinConexion: false });
    return r.resultado;
  } catch (e) {
    if (e instanceof ErrorApi && e.status === 401) void get().sincronizar(true); // la sesión ya no vale: que la lectura la cierre
    return { error: mensajeDe(e) };
  }
}

/** Guarda el token de una sesión nueva y carga su vista. */
async function abrirSesion(nuevo: string): Promise<void> {
  const { setState: set, getState: get } = useStore;
  generacion++;
  cancelarRespuestas();
  guardarToken(nuevo);
  set({ version: 0, usuarioId: null, escribiendo: {}, sesionTerminada: false });
  await get().sincronizar(true);
}

export const useStore = create<Estado>()((set, get) => ({
  vista: null,
  version: 0,
  usuarioId: null,
  cargado: false,
  sinConexion: false,
  servidorCaido: false,
  sesionTerminada: false,
  escribiendo: {},
  sincronizar: async (forzar = false) => {
    if (enVuelo && !forzar) return enVuelo; // nunca dos peticiones a la vez
    while (enVuelo) await enVuelo;
    enVuelo = leerEstado(forzar).finally(() => {
      enVuelo = null;
    });
    return enVuelo;
  },
  entrarComo: async (usuarioId) => {
    try {
      const r = await pedir<{ token: string }>("/api/sesion", { cuerpo: { modo: "demo", usuarioId } });
      await abrirSesion(r.token);
      return {};
    } catch (e) {
      return { error: mensajeDe(e) };
    }
  },
  entrarConClave: async (email, password) => {
    try {
      const r = await pedir<{ token: string }>("/api/sesion", { cuerpo: { modo: "clave", email, password } });
      await abrirSesion(r.token);
      return {};
    } catch (e) {
      return { error: mensajeDe(e) };
    }
  },
  registrarFamilia: async (datos) => {
    try {
      const r = await pedir<{ token: string }>("/api/registro", { cuerpo: datos });
      await abrirSesion(r.token);
      return { ok: true };
    } catch (e) {
      const codigo = e instanceof ErrorApi ? e.codigo : undefined;
      return { ok: false, error: codigo === "email_duplicado" || codigo === "demo_llena" ? codigo : "otro", mensaje: mensajeDe(e) };
    }
  },
  salir: () => {
    generacion++;
    cancelarRespuestas();
    guardarToken(null);
    set((s) => ({ vista: sinSesion(s.vista), version: 0, usuarioId: null, escribiendo: {}, sesionTerminada: false }));
  },
  reiniciarDemo: async (codigo) => {
    try {
      await pedir("/api/reiniciar", { cuerpo: { codigo } });
      get().salir();
      return {};
    } catch (e) {
      return { error: mensajeDe(e) };
    }
  },
  textoQr: async (colegioId) => {
    try {
      return await pedir<{ texto: string }>("/api/qr", { cuerpo: { colegioId }, token: leerToken() });
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 401) void get().sincronizar(true); // la sesión ya no vale
      return { error: mensajeDe(e) };
    }
  },
  solicitarAcceso: (qrTexto) => accion("solicitarAcceso", { qrTexto }),
  aprobarFamilia: (familiaId) => accion("aprobarFamilia", { familiaId }),
  rechazarFamilia: (familiaId) => accion("rechazarFamilia", { familiaId }),
  darDeBaja: (familiaId) => accion("darDeBaja", { familiaId }),
  regenerarQr: () => accion("regenerarQr"),
  enviarSolicitud: (aFamiliaId, grupoId) => accion("enviarSolicitud", { aFamiliaId, grupoId }),
  responderSolicitud: (solicitudId, aceptar) => accion("responderSolicitud", { solicitudId, aceptar }),
  cancelarSolicitud: (solicitudId) => accion("cancelarSolicitud", { solicitudId }),
  editarHorarioGrupo: (grupoId, h) => accion("editarHorarioGrupo", { grupoId, ...h }),
  asignarConductor: (grupoId, fecha, tramo, familiaId) => accion("asignarConductor", { grupoId, fecha, tramo, familiaId }),
  repartirSemana: (grupoId, lunes) => accion("repartirSemana", { grupoId, lunes }),
  anadirPunto: (grupoId, p) => accion("anadirPunto", { grupoId, ...p }),
  moverPunto: (grupoId, puntoId, ubicacion) => accion("moverPunto", { grupoId, puntoId, ubicacion }),
  renombrarPunto: (grupoId, puntoId, nombre) => accion("renombrarPunto", { grupoId, puntoId, nombre }),
  eliminarPunto: (grupoId, puntoId) => accion("eliminarPunto", { grupoId, puntoId }),
  reordenarPunto: (grupoId, puntoId, sentido) => accion("reordenarPunto", { grupoId, puntoId, sentido }),
  enviarMensaje: async (conversacionId, texto) => {
    const gen = generacion;
    const r = await accion("enviarMensaje", { conversacionId, texto });
    if (r.error) return { error: r.error };
    // El servidor dice quién responderá (solo las familias del seed); sin nadie, no hay indicador ni respuesta.
    const quien = gen === generacion ? r.respondera : null;
    if (!quien) return {};
    set((s) => ({ escribiendo: { ...s.escribiendo, [conversacionId]: quien.nombre } }));
    // Varios mensajes seguidos: solo se responde al último.
    clearTimeout(respuestas[conversacionId]);
    respuestas[conversacionId] = setTimeout(async () => {
      delete respuestas[conversacionId];
      await accion("respuestaSimulada", { conversacionId }); // si no procede (error), simplemente no hay respuesta
      if (gen === generacion) set((s) => ({ escribiendo: { ...s.escribiendo, [conversacionId]: undefined } }));
    }, 1500 + Math.random() * 1500);
    return {};
  },
  solicitarVerificacion: (tipo) => accion("solicitarVerificacion", { tipo }),
  revisarVerificacion: (familiaId, tipo, aprobar) => accion("revisarVerificacion", { familiaId, tipo, aprobar }),
  valorar: (turnoId, estrellas, comentario) => accion("valorar", { turnoId, estrellas, comentario }),
  marcarRecogido: (turnoId, familiaId) => accion("marcarRecogido", { turnoId, familiaId }),
  marcarEntrega: (turnoId, familiaId) => accion("marcarEntrega", { turnoId, familiaId }),
  marcarLlegada: (turnoId) => accion("marcarLlegada", { turnoId }),
  prepararSimulacion: (grupoId) => accion("prepararSimulacion", { grupoId }),
  pasoSimulacion: (turnoId, paso) => accion("pasoSimulacion", { turnoId, paso }),
  limpiarSimulacion: (grupoId) => accion("limpiarSimulacion", { grupoId }),
}));

/** La vista actual (vacía mientras no se haya cargado) para pasarla a los selectores de src/lib. */
export const useData = (): DemoData => useStore((s) => s.vista) ?? DATOS_VACIOS;

/**
 * Sondeo: cada 3 s con la pestaña visible y cada 15 s con ella oculta; inmediato al volver a ella o al recuperar la conexión.
 * Devuelve la función que lo detiene.
 */
export function iniciarSondeo(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ronda = 0;
  let activo = true;
  const visible = () => document.visibilityState === "visible";
  const ciclo = async () => {
    clearTimeout(timer);
    const mia = ++ronda;
    await useStore.getState().sincronizar();
    if (activo && mia === ronda) timer = setTimeout(ciclo, visible() ? INTERVALO_SONDEO_MS : INTERVALO_OCULTA_MS);
  };
  const ya = () => void ciclo();
  // Al ocultarse solo se reajusta el ritmo; al volver, se lee ya.
  const alCambiarVisibilidad = () => {
    if (visible()) return ya();
    clearTimeout(timer);
    ronda++;
    timer = setTimeout(ciclo, INTERVALO_OCULTA_MS);
  };
  document.addEventListener("visibilitychange", alCambiarVisibilidad);
  window.addEventListener("online", ya);
  void ciclo();
  return () => {
    activo = false;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", alCambiarVisibilidad);
    window.removeEventListener("online", ya);
  };
}

/** Al cerrar o recargar la pestaña: pide borrar la simulación sin esperar la respuesta (`keepalive`). */
export function limpiarSimulacionAlSalir(grupoId: string) {
  const t = leerToken();
  if (!t) return;
  try {
    void fetch("/api/accion", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` }, body: JSON.stringify({ tipo: "limpiarSimulacion", args: { grupoId } }) }).catch(() => {});
  } catch {}
}
