"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Building2, Home, MessageCircle, Route, User, Users } from "lucide-react";
import Avisador from "@/components/Avisador";
import { useData, useStore } from "@/lib/store";
import { solicitudesPendientes, solicitudesRecibidas, usuarioActual } from "@/lib/acceso";
import { totalVerificacionesPendientes } from "@/lib/confianza";
import { fechaLocal } from "@/lib/fechas";
import { avisosPorDia } from "@/lib/viaje";
import Logo from "@/components/Logo";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const cargado = useStore((s) => s.cargado);
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const usuario = cargado ? usuarioActual(data, usuarioId) : null;
  const esAdmin = usuario?.rol === "admin";
  const pendientes = solicitudesPendientes(data, usuarioId).length + totalVerificacionesPendientes(data, usuarioId); // solicitudes + verificaciones
  const recibidas = solicitudesRecibidas(data, usuarioId).length;
  const coincide = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const enColegio = coincide("/colegio");
  const colegio = usuario && data.colegios.find((c) => c.id === usuario.colegioId);
  const [hoy] = useState(() => fechaLocal(new Date()));
  const nAvisos = usuario ? avisosPorDia(data, usuarioId, hoy).length : 0;
  const enConversacion = pathname.startsWith("/chat/"); // ocupa todo el alto, sin márgenes
  // La administración no tiene Familias ni Chat: su sitio es el panel del colegio.
  const adminFuera = esAdmin && (coincide("/familias") || coincide("/chat"));
  const [avisosEnPantalla, setAvisosEnPantalla] = useState(0); // los avisos emergentes tapan el final de la página: se deja hueco

  useEffect(() => {
    if (!cargado) return;
    if (!usuario) router.replace("/");
    else if (enColegio && !esAdmin) router.replace("/inicio");
    else if (adminFuera) router.replace("/colegio");
  }, [cargado, usuario, esAdmin, enColegio, adminFuera, router]);

  if (!cargado) return <div role="status" className="flex flex-1 items-center justify-center text-tinta-suave">Cargando la demo…</div>;
  if (!usuario || (enColegio && !esAdmin) || adminFuera) return null;

  const pestanas = [
    { href: "/inicio", texto: "Inicio", Icono: Home },
    esAdmin ? { href: "/colegio", texto: "Colegio", Icono: Building2 } : { href: "/familias", texto: "Familias", Icono: Users },
    { href: "/trayectos", texto: "Trayectos", Icono: Route },
    ...(esAdmin ? [] : [{ href: "/chat", texto: "Chat", Icono: MessageCircle }]),
    { href: "/perfil", texto: "Perfil", Icono: User },
  ];

  return (
    <>
      {!enConversacion && (
        <header className="flex min-h-14 shrink-0 items-center gap-3 bg-tinta px-4 text-white">
          <Logo />
          <p className="min-w-0 flex-1 truncate text-sm text-white/85">{colegio?.nombre}</p>
          <Link href="/avisos" aria-label={nAvisos > 0 ? `Avisos: ${nAvisos} de hoy` : "Avisos"} className="relative flex size-12 shrink-0 items-center justify-center rounded-xl hover:bg-white/15">
            <Bell size={24} aria-hidden />
            {nAvisos > 0 && <span aria-hidden className="absolute right-1 top-1 min-w-5 rounded-full bg-gomet-amarillo px-1 text-center text-xs font-bold text-tinta">{nAvisos}</span>}
          </Link>
        </header>
      )}
      <main
        className={enConversacion ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "flex-1 overflow-y-auto px-5 py-5"}
        style={avisosEnPantalla && !enConversacion ? { paddingBottom: `${1.5 + 5.5 * avisosEnPantalla}rem` } : undefined}
      >
        {children}
      </main>
      <nav aria-label="Navegación principal" className="shrink-0 border-t border-linea bg-white">
        <ul className="flex">
          {pestanas.map(({ href, texto, Icono }) => {
            const activa = coincide(href);
            const insignia = href === "/colegio" ? pendientes : href === "/familias" ? recibidas : 0;
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={activa ? "page" : undefined}
                  className={`relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium ${activa ? "text-accion-oscuro" : "text-tinta-suave"}`}
                >
                  <span className={`rounded-xl px-4 py-1 ${activa ? "bg-accion-suave" : ""}`}>
                    <Icono size={22} aria-hidden />
                  </span>
                  {insignia > 0 && (
                    <span className="absolute right-[calc(50%-1.75rem)] top-1.5 min-w-5 rounded-full border-2 border-white bg-gomet-amarillo px-1 text-center text-xs font-bold text-tinta">
                      {insignia}
                      <span className="sr-only">
                        {href === "/colegio" ? (insignia === 1 ? " tarea pendiente (solicitud o verificación)" : " tareas pendientes (solicitudes y verificaciones)") : insignia === 1 ? " solicitud recibida" : " solicitudes recibidas"}
                      </span>
                    </span>
                  )}
                  {texto}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <Avisador onCantidad={setAvisosEnPantalla} />
    </>
  );
}
