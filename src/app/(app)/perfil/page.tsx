"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Bell, CircleDashed, Clock, TriangleAlert } from "lucide-react";
import AvisoEstado from "@/components/AvisoEstado";
import { useData, useStore } from "@/lib/store";
import { estaVerificada, familiaDeUsuario, usuarioActual } from "@/lib/acceso";
import type { TipoVerificacion } from "@/lib/confianza";
import { activarNotificaciones, guardarPreferenciaNotificaciones, permisoNotificaciones, preferenciaNotificaciones, type PermisoNotificaciones } from "@/lib/notificaciones";
import { useOcupado } from "@/lib/useOcupado";
import type { EstadoVerificacion } from "@/lib/types";

const ESTADO: Record<EstadoVerificacion, { texto: string; Icono: typeof Clock; clase: string }> = {
  no_enviado: { texto: "No enviado", Icono: CircleDashed, clase: "bg-black/5 text-tinta" },
  en_revision: { texto: "En revisión", Icono: Clock, clase: "bg-acento/30 text-tinta" },
  verificado: { texto: "Verificado", Icono: BadgeCheck, clase: "bg-marca-suave text-marca-oscuro" },
};
const FILAS: { tipo: TipoVerificacion; texto: string }[] = [
  { tipo: "identidad", texto: "Identidad" },
  { tipo: "vehiculo", texto: "Documentación del vehículo" },
  { tipo: "certificado", texto: "Certificado de delitos de naturaleza sexual" },
];

export default function Perfil() {
  const router = useRouter();
  const data = useData();
  const usuario = usuarioActual(data, useStore((s) => s.usuarioId));
  const salir = useStore((s) => s.salir);
  const reiniciarDemo = useStore((s) => s.reiniciarDemo);
  const colegio = data.colegios.find((c) => c.id === usuario?.colegioId);
  const familia = familiaDeUsuario(data, usuario);
  const solicitar = useStore((s) => s.solicitarVerificacion);
  const usuarioId = useStore((s) => s.usuarioId) ?? "";
  const [aviso, setAviso] = useState("");
  const [fallo, setFallo] = useState(false);
  const [ocupado, ejecutar] = useOcupado();
  const [codigo, setCodigo] = useState("");
  const [errorReinicio, setErrorReinicio] = useState("");
  const [reiniciando, ejecutarReinicio] = useOcupado();

  // Se lee en el cliente tras montar: en el servidor no hay navegador.
  const [permiso, setPermiso] = useState<PermisoNotificaciones | null>(null);
  const [quiereAvisos, setQuiereAvisos] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPermiso(permisoNotificaciones());
    setQuiereAvisos(preferenciaNotificaciones(usuarioId));
  }, [usuarioId]);
  const activadas = permiso === "granted" && quiereAvisos;

  return (
    <>
      <title>Perfil · KidsGo</title>
      <h1 className="text-2xl font-bold">Perfil</h1>
      <dl className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
        <dt className="text-sm text-tinta-suave">Nombre</dt>
        <dd className="mb-2 font-medium">{usuario?.nombre}</dd>
        <dt className="text-sm text-tinta-suave">Correo</dt>
        <dd className="mb-2 font-medium">{usuario?.email}</dd>
        <dt className="text-sm text-tinta-suave">Colegio</dt>
        <dd className="font-medium">{colegio?.nombre}</dd>
      </dl>
      {familia && (
        <section aria-labelledby="verificado" className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
          <h2 id="verificado" className="text-lg font-bold">Verificación del perfil</h2>
          <p className="mt-2 flex items-start gap-2 rounded-xl border-2 border-acento bg-acento/20 p-3 text-sm font-semibold">
            <TriangleAlert size={20} className="shrink-0" aria-hidden /> Demo: verificación simulada. No se sube ningún documento real
          </p>
          {estaVerificada(familia) ? (
            <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-marca-suave px-3 py-1 font-semibold text-marca-oscuro">
              <BadgeCheck size={18} aria-hidden /> Perfil verificado
            </p>
          ) : (
            <p className="mt-3 font-medium">Para conducir necesitas completar la verificación</p>
          )}
          <ul className="mt-3 flex flex-col gap-3">
            {FILAS.map(({ tipo, texto }) => {
              const sinCoche = tipo === "vehiculo" && !familia.coche.tiene;
              const estado = familia.verificaciones[tipo];
              const { texto: txt, Icono, clase } = ESTADO[estado];
              return (
                <li key={tipo} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{texto}</span>
                  {sinCoche ? (
                    <span className="text-sm text-tinta-suave">No aplica: sin coche</span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <span id={`verif-${tipo}`} tabIndex={-1} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold ${clase}`}>
                        <Icono size={16} aria-hidden /> {txt}
                      </span>
                      {estado === "no_enviado" && familia.estado === "validada" && (
                        <button
                          type="button"
                          className="boton-secundario"
                          aria-label={`Subir documento: ${texto}`}
                          aria-disabled={ocupado || undefined}
                          onClick={() =>
                            ejecutar(async () => {
                              // Demo: no se sube ni se guarda ningún documento; solo cambia el estado.
                              const r = await solicitar(tipo);
                              setAviso(r.error ?? `${texto}: enviado a revisión (simulado)`);
                              setFallo(!!r.error);
                              document.getElementById(`verif-${tipo}`)?.focus();
                            })
                          }
                        >
                          Subir documento
                        </button>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <AvisoEstado estado={familia.estado} contexto="perfil" className="mt-3" />
          {familia.estado === "validada" && <p className="mt-3 text-sm text-tinta-suave">Si el colegio rechaza un documento, podrás volver a enviarlo.</p>}
          <p role="status" className={`mt-2 text-sm font-medium ${fallo ? "text-red-800" : "text-marca-oscuro"}`}>{aviso}</p>
        </section>
      )}
      {familia && (
        <section aria-labelledby="notificaciones" className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
          <h2 id="notificaciones" className="text-lg font-bold">Notificaciones</h2>
          <p className="mt-2 flex items-center gap-2 font-medium">
            <Bell size={18} aria-hidden />
            {permiso === null ? "Comprobando…" : permiso === "no_disponible" ? "No disponibles en este navegador" : permiso === "denied" ? "Bloqueadas en el navegador" : activadas ? "Activadas" : "Desactivadas"}
          </p>
          {permiso === "denied" && <p className="mt-1 text-sm text-tinta-suave">Puedes permitirlas desde los ajustes del sitio en tu navegador.</p>}
          {(permiso === "default" || permiso === "granted") && !activadas && (
            <button type="button" className="boton mt-3 w-full" onClick={() => activarNotificaciones(usuarioId).then((p) => { setPermiso(p); setQuiereAvisos(p === "granted"); })}>
              Activar avisos del navegador
            </button>
          )}
          {activadas && (
            <button type="button" className="boton-secundario mt-3 w-full" onClick={() => { guardarPreferenciaNotificaciones(usuarioId, false); setQuiereAvisos(false); }}>
              Desactivar avisos del navegador
            </button>
          )}
          <p className="mt-3 text-sm text-tinta-suave">Los avisos dentro de la app funcionan siempre.</p>
          <Link href="/avisos" className="boton-secundario mt-3 w-full">Ver historial de avisos</Link>
        </section>
      )}
      <div className="mt-6 flex flex-col gap-3">
        <button className="boton min-h-12 w-full text-lg" onClick={() => { salir(); router.replace("/"); }}>
          Cerrar sesión
        </button>
      </div>
      <section aria-labelledby="reiniciar" className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
        <h2 id="reiniciar" className="text-lg font-bold">Reiniciar demo</h2>
        <p className="mt-1 text-sm text-tinta-suave">Borra lo que hayan hecho todas las personas que están probando la demo, en todos los dispositivos, y vuelve a los datos iniciales. Hace falta el código de reinicio.</p>
        <form
          className="mt-3 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void ejecutarReinicio(async () => {
              const r = await reiniciarDemo(codigo);
              if (r.error) setErrorReinicio(r.error);
              else router.replace("/");
            });
          }}
        >
          <div>
            <label htmlFor="codigo-reinicio" className="font-medium">Código de reinicio</label>
            <input id="codigo-reinicio" type="password" autoComplete="off" required value={codigo} onChange={(e) => { setCodigo(e.target.value); setErrorReinicio(""); }} aria-invalid={!!errorReinicio || undefined} aria-describedby={errorReinicio ? "error-reinicio" : undefined} className="mt-1 min-h-11 w-full rounded-xl border border-black/20 bg-white px-3" />
          </div>
          {errorReinicio && <p id="error-reinicio" role="alert" className="font-medium text-red-800">{errorReinicio}</p>}
          <button type="submit" disabled={!codigo} aria-disabled={reiniciando || undefined} className="boton-secundario min-h-12 w-full text-lg">{reiniciando ? "Reiniciando…" : "Reiniciar demo"}</button>
        </form>
      </section>
    </>
  );
}
