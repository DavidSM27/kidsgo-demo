"use client";

import { useId, useState } from "react";
import { LETRA_DIA, NOMBRE_DIA } from "@/lib/fechas";
import { useOcupado } from "@/lib/useOcupado";
import { DIAS_LABORABLES } from "@/lib/types";
import type { Dia, Grupo } from "@/lib/types";

/** Días (botones que se activan) y horas del grupo, con validación y mensajes asociados a cada campo. */
export default function EditorHorario({ grupo, onGuardar, onCancelar }: { grupo: Grupo; onGuardar: (h: { dias: Dia[]; horaIda: string; horaVuelta: string }) => Promise<string | undefined>; onCancelar: () => void }) {
  const id = useId();
  const [dias, setDias] = useState<Dia[]>(grupo.dias);
  const [ida, setIda] = useState(grupo.horaIda);
  const [vuelta, setVuelta] = useState(grupo.horaVuelta);
  const [intento, setIntento] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState("");
  const [ocupado, ejecutar] = useOcupado();
  const errDias = !dias.length ? "Elige al menos un día." : "";
  const errIda = ida ? "" : "Indica la hora de ida.";
  const errVuelta = !vuelta ? "Indica la hora de vuelta." : ida && vuelta <= ida ? "La hora de vuelta debe ser posterior a la de ida." : "";

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (errDias || errIda || errVuelta) return;
    void ejecutar(async () => setErrorGuardar((await onGuardar({ dias, horaIda: ida, horaVuelta: vuelta })) ?? ""));
  };
  const hora = (clave: string, texto: string, valor: string, set: (v: string) => void, err: string) => (
    <div>
      <label htmlFor={`${id}-${clave}`} className="block text-sm font-semibold">{texto}</label>
      <input id={`${id}-${clave}`} type="time" value={valor} onChange={(e) => set(e.target.value)} aria-invalid={intento && !!err} aria-describedby={intento && err ? `${id}-${clave}-err` : undefined} className="mt-1 min-h-11 w-full rounded-xl border-2 border-black/20 px-3" />
      {intento && err && <p id={`${id}-${clave}-err`} className="mt-1 text-sm font-medium text-red-800">{err}</p>}
    </div>
  );

  return (
    <form onSubmit={guardar} noValidate className="mt-3 rounded-2xl bg-white p-4 shadow-sm">
      <fieldset aria-describedby={intento && errDias ? `${id}-dias-err` : undefined}>
        <legend className="text-sm font-semibold">Días del trayecto</legend>
        <div className="mt-1 flex gap-2">
          {DIAS_LABORABLES.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={dias.includes(d)}
              aria-label={NOMBRE_DIA[d]}
              onClick={() => setDias(dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d])}
              className={`min-h-11 flex-1 rounded-xl border-2 border-marca font-bold ${dias.includes(d) ? "bg-marca text-white" : "bg-white text-marca-oscuro"}`}
            >
              {LETRA_DIA[d]}
            </button>
          ))}
        </div>
        {intento && errDias && <p id={`${id}-dias-err`} className="mt-1 text-sm font-medium text-red-800">{errDias}</p>}
      </fieldset>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {hora("ida", "Hora de ida", ida, setIda, errIda)}
        {hora("vuelta", "Hora de vuelta", vuelta, setVuelta, errVuelta)}
      </div>
      <p className="mt-2 text-xs text-tinta-suave">Si quitas un día, se borran sus turnos por hacer.</p>
      {errorGuardar && <p role="alert" className="mt-2 font-medium text-red-800">{errorGuardar}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="submit" aria-disabled={ocupado || undefined} className="boton">Guardar horario</button>
        <button type="button" onClick={onCancelar} className="boton-secundario">Cancelar</button>
      </div>
    </form>
  );
}
