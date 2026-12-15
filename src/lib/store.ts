"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { almacenPorPestana } from "./almacen";
import { aproximarPunto } from "./geo";
import { alinearSemana, crearSeed } from "@/data/seed";
import { actualizarEstados, anadirPunto, aprobarFamilia, asignarConductor, cancelarSolicitud, editarHorarioGrupo, eliminarPunto, moverPunto, reordenarPunto, renombrarPunto, repartirSemana, darDeBaja, enviarSolicitud, marcarSolicitud, rechazarFamilia, regenerarQr, responderSolicitud, type Resultado } from "./acciones";
import { autorRespuesta, elegirRespuesta, enviarMensaje, puedeVerConversacion, responderSimulado } from "./chat";
import { emailRegistrado, familiaDeUsuario, grupoVisible, nombreCorto, usuarioActual } from "./acceso";
import { revisarVerificacion, solicitarVerificacion, valorar, type TipoVerificacion } from "./confianza";
import { MENSAJES_QR, verificarQr } from "./qr";
import { limpiarSimulacion, limpiarSimulacionesAbiertas, marcarEntrega, marcarLlegada, marcarRecogido, pasoSimulacion, prepararSimulacion, type PasoSimulacion } from "./viaje";
import type { Colegio, DemoData, Dia, Familia, Hijo, LatLng, Tramo } from "./types";

export interface DatosRegistro {
  nombre: string;
  email: string;
  password: string;
  colegioId: string;
  barrio: string;
  hijos: Omit<Hijo, "id">[];
  horarios: Familia["horarios"];
  coche: Familia["coche"];
  casa: LatLng;
}

export type ResultadoSolicitud = { ok: true; colegio: Colegio } | { ok: false; mensaje: string };

interface Estado {
  data: DemoData;
  usuarioId: string | null;
  entrarComo: (usuarioId: string) => void;
  /** Devuelve false si el email o la contraseña no coinciden. */
  entrarConClave: (email: string, password: string) => boolean;
  registrarFamilia: (datos: DatosRegistro) => { ok: true } | { ok: false; error: "email_duplicado" };
  solicitarAcceso: (qrTexto: string) => Promise<ResultadoSolicitud>;
  aprobarFamilia: (familiaId: string) => void;
  rechazarFamilia: (familiaId: string) => void;
  darDeBaja: (familiaId: string) => void;
  regenerarQr: () => void;
  /** Devuelven `error` (legible) si la acción no procede; si procede, aplican el cambio. */
  enviarSolicitud: (aFamiliaId: string, grupoId?: string) => Pick<Resultado, "error">;
  responderSolicitud: (solicitudId: string, aceptar: boolean) => Pick<Resultado, "error" | "grupoId" | "grupoNombre">;
  cancelarSolicitud: (solicitudId: string) => Pick<Resultado, "error">;
  // Organización del trayecto (ver acciones.ts). Todas devuelven `error` si no proceden.
  editarHorarioGrupo: (grupoId: string, h: { dias: Dia[]; horaIda: string; horaVuelta: string }) => Pick<Resultado, "error">;
  asignarConductor: (grupoId: string, fecha: string, tramo: Tramo, familiaId: string | null) => Pick<Resultado, "error">;
  repartirSemana: (grupoId: string, lunes: string) => Pick<Resultado, "error" | "asignados">;
  anadirPunto: (grupoId: string, p: { nombre: string; ubicacion: LatLng }) => Pick<Resultado, "error">;
  moverPunto: (grupoId: string, puntoId: string, ubicacion: LatLng) => Pick<Resultado, "error">;
  renombrarPunto: (grupoId: string, puntoId: string, nombre: string) => Pick<Resultado, "error">;
  eliminarPunto: (grupoId: string, puntoId: string) => Pick<Resultado, "error">;
  reordenarPunto: (grupoId: string, puntoId: string, sentido: "arriba" | "abajo") => Pick<Resultado, "error">;
  // --- chat ---
  /** Solo en memoria: quién "está escribiendo" en cada conversación (respuestas simuladas). */
  escribiendo: Record<string, string | undefined>;
  enviarMensaje: (conversacionId: string, texto: string) => Pick<Resultado, "error">;
  // --- fin chat ---
  // --- confianza ---
  solicitarVerificacion: (tipo: TipoVerificacion) => Pick<Resultado, "error">;
  revisarVerificacion: (familiaId: string, tipo: TipoVerificacion, aprobar: boolean) => Pick<Resultado, "error">;
  valorar: (turnoId: string, estrellas: number, comentario: string) => Pick<Resultado, "error">;
  // --- fin confianza ---
  // --- viaje (avisos del conductor y modo presentación) ---
  marcarRecogido: (turnoId: string, familiaId: string) => Pick<Resultado, "error">;
  marcarEntrega: (turnoId: string, familiaId: string) => Pick<Resultado, "error">;
  marcarLlegada: (turnoId: string) => Pick<Resultado, "error">;
  prepararSimulacion: (grupoId: string) => { turnoId?: string; error?: string };
  /** Solo actúa sobre turnos simulados de un grupo del que eres miembro. */
  pasoSimulacion: (turnoId: string, paso: PasoSimulacion) => void;
  limpiarSimulacion: (grupoId: string) => void;
  // --- fin viaje ---
  /** Da por hechos los turnos cuya franja ya pasó; no escribe si no cambia nada. */
  refrescarEstados: () => void;
  salir: () => void;
  reiniciarDemo: () => void;
}

/** Súbela cada vez que cambie DemoData o el seed: descarta los datos guardados antiguos. */
export const SEED_VERSION = 11;

const COLECCIONES = Object.entries(crearSeed())
  .filter(([, v]) => Array.isArray(v))
  .map(([k]) => k);

/** Temporizador de la respuesta simulada pendiente de cada conversación (no se guarda). */
const respuestas: Record<string, ReturnType<typeof setTimeout>> = {};
function cancelarRespuestas() {
  for (const k of Object.keys(respuestas)) {
    clearTimeout(respuestas[k]);
    delete respuestas[k];
  }
}

type Set = (parcial: Partial<Estado>) => void;
function aplicar(get: () => Estado, set: Set, accion: (d: DemoData, u: string | null) => Resultado): Resultado {
  const { data, usuarioId } = get();
  const r = accion(data, usuarioId);
  if (!r.error) set({ data: r.data });
  return r;
}

export const useStore = create<Estado>()(
  persist(
    (set, get) => ({
      data: crearSeed(),
      usuarioId: null,
      entrarComo: (usuarioId) => set((s) => ({ data: limpiarSimulacionesAbiertas(s.data), usuarioId })),
      entrarConClave: (email, password) => {
        const u = get().data.usuarios.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password);
        if (u) set((s) => ({ data: limpiarSimulacionesAbiertas(s.data), usuarioId: u.id }));
        return !!u;
      },
      registrarFamilia: (d) => {
        const { data } = get();
        const email = d.email.trim().toLowerCase();
        if (emailRegistrado(data, email)) return { ok: false, error: "email_duplicado" };
        const id = `fam-${Date.now().toString(36)}`;
        const familia: Familia = {
          id,
          colegioId: d.colegioId,
          progenitor: { nombre: d.nombre.trim(), email },
          hijos: d.hijos.map((h, i) => ({ id: `${id}-h${i + 1}`, nombre: h.nombre.trim(), curso: h.curso })),
          casa: aproximarPunto(d.casa),
          barrio: d.barrio,
          horarios: d.horarios,
          coche: d.coche,
          estado: "sin_solicitud",
          verificaciones: { identidad: "no_enviado", vehiculo: "no_enviado", certificado: "no_enviado" },
          valoracionMedia: 0,
          numValoraciones: 0,
          creadaEn: new Date().toISOString(),
        };
        const usuario = { id: `usr-${id}`, email, password: d.password, rol: "familia" as const, colegioId: d.colegioId, familiaId: id, nombre: familia.progenitor.nombre };
        set({ data: { ...data, familias: [...data.familias, familia], usuarios: [...data.usuarios, usuario] }, usuarioId: usuario.id });
        return { ok: true };
      },
      solicitarAcceso: async (qrTexto) => {
        const antes = get();
        const familia = familiaDeUsuario(antes.data, usuarioActual(antes.data, antes.usuarioId));
        if (!familia) return { ok: false, mensaje: "Inicia sesión como familia para unirte." };
        if (familia.estado === "baja") return { ok: false, mensaje: "Contacta con tu colegio." };
        if (familia.estado !== "sin_solicitud" && familia.estado !== "rechazada") return { ok: false, mensaje: "Tu solicitud ya está en marcha." };
        const r = await verificarQr(qrTexto, antes.data.colegios, familia.colegioId);
        if (!r.ok) return { ok: false, mensaje: MENSAJES_QR[r.motivo] };
        if (get().usuarioId !== antes.usuarioId) return { ok: false, mensaje: "La sesión ha cambiado. Inténtalo de nuevo." };
        set((s) => ({ data: marcarSolicitud(s.data, antes.usuarioId, new Date().toISOString()) }));
        return { ok: true, colegio: r.colegio };
      },
      aprobarFamilia: (id) => set((s) => ({ data: aprobarFamilia(s.data, s.usuarioId, id) })),
      rechazarFamilia: (id) => set((s) => ({ data: rechazarFamilia(s.data, s.usuarioId, id) })),
      darDeBaja: (id) => set((s) => ({ data: darDeBaja(s.data, s.usuarioId, id) })),
      regenerarQr: () => set((s) => ({ data: regenerarQr(s.data, s.usuarioId) })),
      enviarSolicitud: (a, g) => aplicar(get, set, (d, u) => enviarSolicitud(d, u, a, g)),
      responderSolicitud: (id, aceptar) => aplicar(get, set, (d, u) => responderSolicitud(d, u, id, aceptar)),
      cancelarSolicitud: (id) => aplicar(get, set, (d, u) => cancelarSolicitud(d, u, id)),
      editarHorarioGrupo: (g, h) => aplicar(get, set, (d, u) => editarHorarioGrupo(d, u, g, h)),
      asignarConductor: (g, fecha, tramo, f) => aplicar(get, set, (d, u) => asignarConductor(d, u, g, fecha, tramo, f)),
      repartirSemana: (g, lunes) => aplicar(get, set, (d, u) => repartirSemana(d, u, g, lunes)),
      anadirPunto: (g, p) => aplicar(get, set, (d, u) => anadirPunto(d, u, g, p)),
      moverPunto: (g, id, ub) => aplicar(get, set, (d, u) => moverPunto(d, u, g, id, ub)),
      renombrarPunto: (g, id, n) => aplicar(get, set, (d, u) => renombrarPunto(d, u, g, id, n)),
      eliminarPunto: (g, id) => aplicar(get, set, (d, u) => eliminarPunto(d, u, g, id)),
      reordenarPunto: (g, id, s) => aplicar(get, set, (d, u) => reordenarPunto(d, u, g, id, s)),
      // --- chat ---
      escribiendo: {},
      enviarMensaje: (conversacionId, texto) => {
        const { usuarioId } = get();
        const r = aplicar(get, set, (d, u) => enviarMensaje(d, u, conversacionId, texto, new Date()));
        const autor = !r.error && autorRespuesta(r.data, conversacionId, usuarioId);
        if (!autor) return { error: r.error };
        set((s) => ({ escribiendo: { ...s.escribiendo, [conversacionId]: nombreCorto(autor) } }));
        // Varios mensajes seguidos: solo se responde al último.
        clearTimeout(respuestas[conversacionId]);
        respuestas[conversacionId] = setTimeout(() => {
          delete respuestas[conversacionId];
          const s = get();
          set({ escribiendo: { ...s.escribiendo, [conversacionId]: undefined } });
          if (s.usuarioId !== usuarioId || !puedeVerConversacion(s.data, usuarioId, conversacionId)) return;
          set({ data: responderSimulado(s.data, conversacionId, autor.id, elegirRespuesta(texto), new Date()) });
        }, 1500 + Math.random() * 1500);
        return {};
      },
      // --- fin chat ---
      // --- confianza ---
      // Las mutaciones devuelven el mismo objeto si no proceden: eso es el error.
      solicitarVerificacion: (tipo) => aplicar(get, set, (d, u) => { const n = solicitarVerificacion(d, u, tipo); return n === d ? { data: d, error: "No se puede enviar este documento ahora." } : { data: n }; }),
      revisarVerificacion: (familiaId, tipo, aprobar) => aplicar(get, set, (d, u) => { const n = revisarVerificacion(d, u, familiaId, tipo, aprobar); return n === d ? { data: d, error: "Este documento ya no está en revisión." } : { data: n }; }),
      valorar: (turnoId, estrellas, comentario) => aplicar(get, set, (d, u) => valorar(d, u, turnoId, estrellas, comentario)),
      // --- fin confianza ---
      // --- viaje ---
      marcarRecogido: (turnoId, familiaId) => aplicar(get, set, (d, u) => marcarRecogido(d, u, turnoId, familiaId, new Date())),
      marcarEntrega: (turnoId, familiaId) => aplicar(get, set, (d, u) => marcarEntrega(d, u, turnoId, familiaId, new Date())),
      marcarLlegada: (turnoId) => aplicar(get, set, (d, u) => marcarLlegada(d, u, turnoId, new Date())),
      prepararSimulacion: (grupoId) => {
        const { data, usuarioId } = get();
        const r = prepararSimulacion(data, usuarioId, grupoId, new Date());
        if (r.error) return { error: r.error };
        set({ data: r.data });
        return { turnoId: r.turnoId };
      },
      pasoSimulacion: (turnoId, paso) => {
        const { data, usuarioId } = get();
        const t = data.turnos.find((x) => x.id === turnoId);
        if (!t || !grupoVisible(data, usuarioId, t.grupoId)) return;
        const nuevo = pasoSimulacion(data, turnoId, paso, new Date());
        if (nuevo !== data) set({ data: nuevo });
      },
      limpiarSimulacion: (grupoId) => {
        const { data, usuarioId } = get();
        if (!grupoVisible(data, usuarioId, grupoId)) return;
        const nuevo = limpiarSimulacion(data, grupoId);
        if (nuevo !== data) set({ data: nuevo });
      },
      // --- fin viaje ---
      refrescarEstados: () =>
        set((s) => {
          const data = actualizarEstados(s.data, new Date());
          return data === s.data ? s : { data };
        }),
      salir: () => {
        cancelarRespuestas();
        set((s) => ({ data: limpiarSimulacionesAbiertas(s.data), usuarioId: null, escribiendo: {} }));
      },
      reiniciarDemo: () => {
        cancelarRespuestas();
        set({ data: crearSeed(), usuarioId: null, escribiendo: {} });
      },
    }),
    {
      name: "kidsgo-demo",
      // Datos en localStorage (compartidos entre pestañas); la sesión (usuarioId), en sessionStorage: una por pestaña.
      storage: createJSONStorage(() => almacenPorPestana(() => localStorage, () => sessionStorage)),
      // El estado efímero (escribiendo) no se guarda.
      partialize: (s) => ({ data: s.data, usuarioId: s.usuarioId }) as Estado,
      version: SEED_VERSION,
      migrate: () => ({ data: crearSeed(), usuarioId: null }),
      // Si lo guardado está dañado o incompleto, se vuelve a los datos iniciales.
      merge: (guardado, actual) => {
        const p = guardado as Partial<Estado> | undefined;
        const d = p?.data as unknown as Record<string, unknown> | null | undefined;
        const valido = !!d && typeof d.semanaBase === "string" && COLECCIONES.every((k) => Array.isArray(d[k]));
        const ahora = new Date();
        return valido ? { ...actual, data: actualizarEstados(alinearSemana(p!.data!, ahora), ahora), usuarioId: p!.data!.usuarios.some((u) => u.id === p!.usuarioId) ? p!.usuarioId! : null } : actual;
      },
    },
  ),
);

/** true cuando el almacén ya se ha leído de localStorage (evita desajustes de hidratación). */
export function useHidratado(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    // setState en efecto: es el patrón estándar para esperar a la hidratación.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (useStore.persist.hasHydrated()) setOk(true);
    return useStore.persist.onFinishHydration(() => setOk(true));
  }, []);
  return ok;
}
