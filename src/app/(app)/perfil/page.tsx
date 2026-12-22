"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Bell, CircleDashed, Clock, School, TriangleAlert } from "lucide-react";
import Gomet from "@/components/Gomet";
import AvisoEstado from "@/components/AvisoEstado";
import { useData, useStore } from "@/lib/store";
import { estaVerificada, familiaDeUsuario, usuarioActual } from "@/lib/acceso";
import type { TipoVerificacion } from "@/lib/confianza";
import { activarNotificaciones, guardarPreferenciaNotificaciones, permisoNotificaciones, preferenciaNotificaciones, type PermisoNotificaciones } from "@/lib/notificaciones";
import { useOcupado } from "@/lib/useOcupado";
import type { EstadoVerificacion } from "@/lib/types";

const ESTADO: Record<EstadoVerificacion, { texto: string; Icono: typeof Clock; clase: string }> = {
  no_enviado: { texto: "Sin enviar", Icono: CircleDashed, clase: "bg-marco text-tinta" },
  en_revision: { texto: "En revisión", Icono: Clock, clase: "bg-aviso-suave text-aviso-texto" },
  verificado: { texto: "Verificado", Icono: BadgeCheck, clase: "bg-ok-suave text-ok" },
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
      <h1 className="titulo">Perfil</h1>
      <div className="tarjeta mt-4 flex items-center gap-4 p-4">
        {usuario && (familia ? <Gomet id={familia.id} nombre={usuario.nombre} size="lg" /> : <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-full bg-tinta text-white"><School size={26} /></span>)}
        <dl className="min-w-0">
          <dt className="sr-only">Nombre</dt>
          <dd className="truncate text-lg font-bold">{usuario?.nombre}</dd>
          <dt className="sr-only">Correo</dt>
          <dd className="truncate text-sm text-tinta-suave">{usuario?.email}</dd>
          <dt className="sr-only">Colegio</dt>
          <dd className="truncate text-sm text-tinta-suave">{colegio?.nombre}</dd>
        </dl>
      </div>
      {familia && (
        <section aria-labelledby="verificado" className="mt-4 tarjeta p-4">
          <h2 id="verificado" className="subtitulo">Verificación del perfil</h2>
          <p className="mt-2 flex items-start gap-2 rounded-xl bg-aviso-suave p-3 text-sm font-semibold text-aviso-texto">
            <TriangleAlert size={20} className="shrink-0" aria-hidden /> Demo: verificación simulada. No se sube ningún documento real
          </p>
          {estaVerificada(familia) ? (
            <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-ok-suave px-3 py-1 font-semibold text-ok">
              <BadgeCheck size={18} aria-hidden /> Perfil verificado
            </p>
          ) : (
            <p className="mt-3 font-medium">Para conducir, completa la verificación enviando estos documentos.</p>
          )}
          <ul className="mt-3 flex flex-col gap-3">
            {FILAS.map(({ tipo, texto }) => {
              const sinCoche = tipo === "vehiculo" && !familia.coche.tiene;
              const estado = familia.verificaciones[tipo];
              const { texto: txt, Icono, clase } = ESTADO[estado];
              return (
                <li key={tipo} className="grid grid-cols-[1fr_9.5rem] items-center gap-2">
                  <span className="font-medium">{texto}</span>
                  {sinCoche ? (
                    <span className="text-sm text-tinta-suave">No aplica: sin coche</span>
                  ) : (
                    <span className="flex flex-col items-start gap-2">
                      <span id={`verif-${tipo}`} tabIndex={-1} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold ${clase}`}>
                        <Icono size={16} aria-hidden /> {txt}
                      </span>
                      {estado === "no_enviado" && familia.estado === "validada" && (
                        <button
                          type="button"
                          className="boton-secundario w-full px-2 text-sm"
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
          <p role="status" className={`mt-2 text-sm font-medium ${fallo ? "text-error" : "text-ok"}`}>{aviso}</p>
        </section>
      )}
      {familia && (
        <section aria-labelledby="notificaciones" className="mt-4 tarjeta p-4">
          <h2 id="notificaciones" className="subtitulo">Notificaciones</h2>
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
        <button className="boton-secundario w-full" onClick={() => { salir(); router.replace("/"); }}>
          Cerrar sesión
        </button>
      </div>
      <section aria-labelledby="reiniciar" className="mt-6 tarjeta p-4">
        <h2 id="reiniciar" className="subtitulo">Reiniciar demo</h2>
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
            <input id="codigo-reinicio" type="password" autoComplete="off" required value={codigo} onChange={(e) => { setCodigo(e.target.value); setErrorReinicio(""); }} aria-invalid={!!errorReinicio || undefined} aria-describedby={errorReinicio ? "error-reinicio" : undefined} className="campo mt-1" />
          </div>
          {errorReinicio && <p id="error-reinicio" role="alert" className="font-medium text-error">{errorReinicio}</p>}
          <button type="submit" disabled={!codigo} aria-disabled={reiniciando || undefined} className="boton-peligro w-full">{reiniciando ? "Reiniciando…" : "Reiniciar demo"}</button>
        </form>
      </section>
    </>
  );
}
