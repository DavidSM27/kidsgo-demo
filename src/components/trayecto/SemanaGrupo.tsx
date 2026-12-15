"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronLeft, ChevronRight, Pencil, Shuffle } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { familiaDeUsuario, horaDeFranja, miembrosDeGrupo, nombreCorto, puedeConducir, recuentoViajes, turnosDeGrupo, usuarioActual } from "@/lib/acceso";
import { fechaLocal, franjaPasada, leerFecha, lunesDeSemana, NOMBRE_DIA, rangoSemana, rangoSemanaLargo, sumarDias } from "@/lib/fechas";
import { DIAS_LABORABLES } from "@/lib/types";
import type { Grupo, Tramo } from "@/lib/types";
import { miValoracion, puedeValorar } from "@/lib/confianza";
import { turnosDeHoyComoConductor } from "@/lib/viaje";
import { useOcupado } from "@/lib/useOcupado";
import DialogoConductor, { type Seleccion } from "./DialogoConductor";
import DialogoValorar, { etiquetaViaje, type ViajeAValorar } from "./DialogoValorar";
import EditorHorario from "./EditorHorario";
import RecuentoViajes from "./RecuentoViajes";

const MAX_SEMANAS = 8;
const TRAMO: Record<Tramo, string> = { ida: "Ida", vuelta: "Vuelta" };

interface Props {
  grupo: Grupo;
  /** Semanas desde la actual (0 = actual). Vive en la página para no perderse al cambiar de pestaña. */
  semana: number;
  onSemana: (n: number) => void;
}

export default function SemanaGrupo({ grupo, semana, onSemana }: Props) {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const { asignarConductor, repartirSemana, editarHorarioGrupo } = useStore.getState();
  const [ahora] = useState(() => new Date());
  const hoy = fechaLocal(ahora);
  const lunes = sumarDias(fechaLocal(lunesDeSemana(ahora)), semana * 7);
  const finDeSemana = ahora.getDay() === 0 || ahora.getDay() === 6;
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [editando, setEditando] = useState(false);
  const botonEditar = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [sel, setSel] = useState<Seleccion | null>(null);
  const [valorando, setValorando] = useState<ViajeAValorar | null>(null);
  const [ocupado, ejecutar] = useOcupado();
  const valorar = useStore((s) => s.valorar);

  const miembros = miembrosDeGrupo(data, usuarioId, grupo.id);
  const turnos = turnosDeGrupo(data, usuarioId, grupo.id, lunes);
  const recuento = recuentoViajes(data, usuarioId, grupo.id);
  const viajesHoy = turnosDeHoyComoConductor(data, usuarioId, ahora);
  const yoId = familiaDeUsuario(data, usuarioActual(data, usuarioId))?.id;
  const miembro = (id: string) => miembros.find((x) => x.familia.id === id)?.familia;
  const nombre = (id: string) => {
    const f = miembro(id);
    return f ? nombreCorto(f) : "Familia";
  };
  const apto = (id: string) => {
    const f = miembro(id);
    return !!f && puedeConducir(data, f, grupo).ok;
  };

  const repartir = () => {
    if (!window.confirm(`Se sustituirán las asignaciones pendientes de la semana ${rangoSemanaLargo(lunes)} por un reparto equilibrado. ¿Repartir automáticamente?`)) return;
    void ejecutar(async () => {
      const r = await repartirSemana(grupo.id, lunes);
      setError(r.error ?? "");
      setMensaje(r.error ? "" : r.asignados === 0 ? "No hay viajes por repartir esta semana." : `${r.asignados} ${r.asignados === 1 ? "viaje repartido" : "viajes repartidos"}`);
    });
  };
  const cerrarEditor = () => {
    setEditando(false);
    botonEditar.current?.focus();
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <button type="button" disabled={semana === 0} onClick={() => onSemana(semana - 1)} aria-label="Semana anterior" className="boton-secundario min-w-11 px-2!">
          <ChevronLeft size={20} aria-hidden />
        </button>
        <p className="text-center font-semibold" aria-live="polite">
          {semana === 0 ? (finDeSemana ? "Próxima semana" : "Esta semana") : `Semana del ${leerFecha(lunes).getDate()}`}
          <span className="block text-sm font-normal text-tinta-suave">{rangoSemana(lunes)}</span>
        </p>
        <button type="button" disabled={semana >= MAX_SEMANAS} onClick={() => onSemana(semana + 1)} aria-label="Semana siguiente" className="boton-secundario min-w-11 px-2!">
          <ChevronRight size={20} aria-hidden />
        </button>
      </div>

      <ul className="mt-3 flex flex-col gap-2">
        {DIAS_LABORABLES.map((dia, i) => {
          const fecha = sumarDias(lunes, i);
          const delGrupo = grupo.dias.includes(dia);
          return (
            <li key={dia} className={`rounded-2xl p-3 shadow-sm ${delGrupo ? "bg-white" : "bg-white/50 text-tinta-suave"}`}>
              <p className="flex items-center gap-2 font-semibold">
                {NOMBRE_DIA[dia][0].toUpperCase() + NOMBRE_DIA[dia].slice(1)} {leerFecha(fecha).getDate()}
                {fecha === hoy && <span className="rounded-full bg-acento px-2 py-0.5 text-xs font-bold text-tinta">Hoy</span>}
              </p>
              {!delGrupo ? (
                <p className="text-sm">Sin trayecto</p>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(["ida", "vuelta"] as const).map((tramo) => {
                    const turno = turnos.find((t) => t.fecha === fecha && t.tramo === tramo);
                    const hora = horaDeFranja(grupo, tramo);
                    const editable = !franjaPasada(fecha, hora, ahora) && (!turno || turno.estado === "pendiente");
                    const inapto = !!turno && turno.estado === "pendiente" && !apto(turno.conductorFamiliaId);
                    const quien = !turno ? "Sin conductor" : inapto ? `${nombre(turno.conductorFamiliaId)} ya no puede conducir` : nombre(turno.conductorFamiliaId);
                    const cuerpo = (
                      <>
                        <span className="block text-sm font-semibold">{TRAMO[tramo]} {hora}</span>
                        <span className={`block text-sm ${turno && !inapto ? "" : inapto ? "font-medium text-red-800" : "text-tinta-suave"}`}>{quien}</span>
                        {turno?.estado === "completado" && (
                          <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-marca-oscuro"><CheckCircle2 size={14} aria-hidden /> Hecho</span>
                        )}
                        {turno?.estado === "en_curso" && <span className="mt-1 block text-xs font-bold text-marca-oscuro">En curso</span>}
                      </>
                    );
                    // Mi viaje de hoy: enlace al modo conductor (fuera del botón de editar, no se puede anidar).
                    const enCurso = turno && viajesHoy.some((v) => v.turno.id === turno.id) ? turno : null;
                    const empezar = enCurso && (
                      <Link href={`/viaje/${enCurso.id}`} className="boton mt-1 w-full">
                        {enCurso.estado === "en_curso" ? "Continuar viaje" : "Empezar viaje"}
                      </Link>
                    );
                    return editable ? (
                      <div key={tramo} className="flex flex-col">
                      <button
                        type="button"
                        onClick={(e) => {
                          opener.current = e.currentTarget;
                          setSel({ fecha, dia, tramo, turno });
                        }}
                        aria-label={`${TRAMO[tramo]} ${hora}, ${quien}. ${NOMBRE_DIA[dia][0].toUpperCase() + NOMBRE_DIA[dia].slice(1)} ${leerFecha(fecha).getDate()}. Cambiar conductor`}
                        className="min-h-11 rounded-xl border-2 border-marca/40 bg-marca-suave/40 p-2 text-left hover:bg-marca-suave"
                      >
                        {cuerpo}
                      </button>
                      {empezar}
                      </div>
                    ) : (
                      <div key={tramo} className="min-h-11 rounded-xl bg-black/5 p-2 text-left">
                        {cuerpo}
                        {empezar}
                        {turno && puedeValorar(data, usuarioId, turno.id) ? (
                          <button
                            type="button"
                            className="boton-secundario mt-1 w-full"
                            aria-label={`Valorar el viaje de ${etiquetaViaje(fecha, tramo)} con ${nombre(turno.conductorFamiliaId)}`}
                            onClick={() => setValorando({ turnoId: turno.id, conductor: nombre(turno.conductorFamiliaId), fecha, tramo })}
                          >
                            Valorar
                          </button>
                        ) : turno && miValoracion(data, usuarioId, turno.id) ? (
                          <span id={`valorado-${turno.id}`} tabIndex={-1} className="mt-1 block text-xs font-bold text-marca-oscuro">
                            Valorado <span aria-hidden>★{miValoracion(data, usuarioId, turno.id)}</span>
                            <span className="sr-only">{miValoracion(data, usuarioId, turno.id)} de 5 estrellas</span>
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex flex-col gap-2">
        <button type="button" onClick={repartir} aria-disabled={ocupado || undefined} className="boton-secundario">
          <Shuffle size={18} aria-hidden /> Repartir automáticamente
        </button>
        <p role="status" className="font-medium text-marca-oscuro">{mensaje}</p>
        {error && <p role="alert" className="font-medium text-red-800">{error}</p>}
      </div>

      <RecuentoViajes recuento={recuento} nombre={nombre} yoId={yoId} />

      <button ref={botonEditar} type="button" onClick={() => setEditando(!editando)} aria-expanded={editando} className="boton-secundario mt-4 w-full">
        <Pencil size={18} aria-hidden /> Editar horario
      </button>
      {editando && (
        <EditorHorario
          grupo={grupo}
          onCancelar={cerrarEditor}
          onGuardar={async (h) => {
            const r = await editarHorarioGrupo(grupo.id, h);
            if (!r.error) {
              cerrarEditor();
              setMensaje("Horario guardado");
              setError("");
            }
            return r.error;
          }}
        />
      )}

      <DialogoValorar
        viaje={valorando}
        onEnviar={async (turnoId, estrellas, comentario) => (await valorar(turnoId, estrellas, comentario)).error}
        onCerrar={(sigue) => {
          // El botón "Valorar" ya no existe: el foco pasa a "Valorado ★n" de esa franja.
          const turnoId = valorando?.turnoId;
          setValorando(null);
          if (!sigue) document.getElementById(`valorado-${turnoId}`)?.focus();
        }}
      />
      <DialogoConductor
        sel={sel}
        data={data}
        grupo={grupo}
        miembros={miembros}
        yoId={yoId}
        onElegir={async (familiaId) => {
          if (!sel) return;
          const r = await asignarConductor(grupo.id, sel.fecha, sel.tramo, familiaId);
          if (!r.error) setMensaje("");
          return r.error;
        }}
        onCerrar={() => {
          setSel(null);
          opener.current?.focus();
        }}
      />
    </div>
  );
}
