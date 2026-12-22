"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useData, useStore } from "@/lib/store";
import { useRedirigirSiSesion } from "@/lib/sesion";
import { useOcupado } from "@/lib/useOcupado";
import type { Dia, Familia, LatLng } from "@/lib/types";
import { DIAS, type DiaForm, type Errores, type HijoForm } from "@/components/registro/comun";
import PasoCoche from "@/components/registro/PasoCoche";
import PasoColegio from "@/components/registro/PasoColegio";
import PasoDatos from "@/components/registro/PasoDatos";
import PasoHijos from "@/components/registro/PasoHijos";
import PasoHorarios from "@/components/registro/PasoHorarios";
import PasoMunicipio from "@/components/registro/PasoMunicipio";
import PasoZona from "@/components/registro/PasoZona";
import { EMAIL, MIN_PASSWORD } from "@/lib/registro";

const TOTAL = 7;
const TITULOS = ["Tus datos", "¿En qué municipio vives?", "¿A qué colegio van?", "Tus hijos", "Horarios", "¿Tienes coche?", "Tu zona"];

export default function Registro() {
  const router = useRouter();
  const registrando = useRef(false);
  const listo = useRedirigirSiSesion(registrando);
  const data = useData();
  const registrarFamilia = useStore((s) => s.registrarFamilia);

  const [paso, setPaso] = useState(1);
  const [errores, setErrores] = useState<Errores>({});
  const [errorEnvio, setErrorEnvio] = useState("");
  const [enviando, ejecutar] = useOcupado();
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [municipioId, setMunicipioId] = useState("");
  const [colegioId, setColegioId] = useState("");
  const [hijos, setHijos] = useState<HijoForm[]>([{ nombre: "", curso: "" }]);
  const [horarios, setHorarios] = useState<Record<Dia, DiaForm>>(
    () => Object.fromEntries(DIAS.map((d) => [d.id, { activo: true, entrada: "09:00", salida: "16:00" }])) as Record<Dia, DiaForm>,
  );
  const [coche, setCoche] = useState<boolean | null>(null);
  const [plazas, setPlazas] = useState(2);
  const [casa, setCasa] = useState<LatLng | null>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const primeraVez = useRef(true);

  // Al cambiar de paso, el foco va al título para que lo anuncien los lectores de pantalla.
  useEffect(() => {
    if (primeraVez.current) primeraVez.current = false;
    else tituloRef.current?.focus();
  }, [paso]);

  if (!listo) return null;
  const municipio = data.municipios.find((m) => m.id === municipioId);
  
  function validar(p: number): Errores {
    const e: Errores = {};
    if (p === 1) {
      if (!nombre.trim()) e.nombre = "Escribe tu nombre.";
      if (!EMAIL.test(email.trim())) e.email = "Escribe un email válido.";

      if (password.length < MIN_PASSWORD) e.password = `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`;
    }
    if (p === 2 && !municipioId) e.municipio = "Elige tu municipio.";
    if (p === 3 && !colegioId) e.colegio = "Elige tu colegio.";
    if (p === 4) {
      hijos.forEach((h, i) => {
        if (!h.nombre.trim()) e[`hijo-${i}-nombre`] = "Escribe el nombre.";
        if (!h.curso) e[`hijo-${i}-curso`] = "Elige el curso.";
      });
    }
    if (p === 5) {
      const activos = DIAS.filter((d) => horarios[d.id].activo);
      if (!activos.length) e.horarios = "Activa al menos un día.";
      for (const d of activos) {
        const h = horarios[d.id];
        if (!h.entrada || !h.salida) e[`h-${d.id}`] = "Indica la entrada y la salida.";
        else if (h.salida <= h.entrada) e[`h-${d.id}`] = "La salida debe ser después de la entrada.";
      }
    }
    if (p === 6 && coche === null) e.coche = "Cuéntanos si tienes coche.";
    if (p === 7 && !casa) e.casa = "Toca el mapa para marcar tu zona.";
    return e;
  }

  async function siguiente() {
    if (enviando) return;
    const e = validar(paso);
    setErrores(e);
    const primero = Object.keys(e)[0];
    if (primero) {
      const id = primero.startsWith("h-") ? `${primero.slice(2)}-entrada` : primero === "horarios" ? "lun-activo" : primero === "coche" ? "coche-si" : primero === "casa" ? "selector-punto-centro" : primero;
      // Tras pintar los errores, el campo ya tiene aria-invalid.
      setTimeout(() => document.getElementById(id)?.focus(), 0);
      return;
    }
    if (paso < TOTAL) return setPaso(paso + 1);
    registrando.current = true;
    setErrorEnvio("");
    const r = await ejecutar(() => registrarFamilia({
      nombre,
      email,
      password,
      colegioId,
      barrio: municipio?.nombre ?? "",
      hijos,
      horarios: Object.fromEntries(DIAS.map((d) => [d.id, horarios[d.id].activo ? { entrada: horarios[d.id].entrada, salida: horarios[d.id].salida } : null])) as Familia["horarios"],
      coche: { tiene: !!coche, plazasLibres: coche ? plazas : 0 },
      casa: casa!,
    }));
    if (!r?.ok) {
      registrando.current = false;
      if (r?.error === "email_duplicado") {
        setPaso(1);
        setTimeout(() => document.getElementById("email")?.focus(), 0);
        return setErrores({ email: r.mensaje });
      }
      return setErrorEnvio(r?.error === "demo_llena" ? "La demo está llena: ya hay demasiadas familias registradas. Entra con una de las cuentas de ejemplo de la bienvenida." : (r?.mensaje ?? ""));
    }
    router.replace("/unirse");
  }

  const limpiar = (...claves: string[]) =>
    setErrores((e) => {
      const n = { ...e };
      for (const c of claves) delete n[c];
      return n;
    });
  const atras = () => {
    if (enviando) return;
    setErrores({});
    setPaso(paso - 1);
  };
  const hayDatos = paso > 1 || !!(nombre || email || password || municipioId || colegioId || coche !== null || casa || hijos.some((x) => x.nombre || x.curso));
  const comunes = { errores, limpiar };

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <title>Crear cuenta · KidsGo</title>
      <form
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          void siguiente();
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="shrink-0 px-5 pt-3">
          <div className="flex items-center justify-between gap-2">
            {paso > 1 ? (
              <button type="button" onClick={atras} aria-disabled={enviando || undefined} className="boton-texto -ml-3"><ArrowLeft size={20} aria-hidden /> Atrás</button>
            ) : (
              <Link
                href="/"
                onClick={(e) => {
                  if (hayDatos && !window.confirm("Si sales, se perderán los datos que has escrito. ¿Salir?")) e.preventDefault();
                }}
                className="boton-texto -ml-3"
              >
                <ArrowLeft size={20} aria-hidden /> Salir
              </Link>
            )}
            <p className="rounded-full bg-aviso-suave px-3 py-1 text-xs font-semibold text-aviso-texto">Demo: usa datos inventados</p>
          </div>
          <p className="mt-2 text-sm font-semibold text-tinta-suave">Paso {paso} de {TOTAL}</p>
          <div role="progressbar" aria-label="Progreso del registro" aria-valuemin={1} aria-valuemax={TOTAL} aria-valuenow={paso} className="mt-1 flex gap-1">
            {Array.from({ length: TOTAL }, (_, i) => (
              <span key={i} className={`h-2 flex-1 rounded-full ${i < paso ? "bg-accion" : "bg-marco"}`} />
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <h1 ref={tituloRef} tabIndex={-1} className="titulo mb-4 outline-none">{TITULOS[paso - 1]}</h1>
          {paso === 1 && <PasoDatos nombre={nombre} email={email} password={password} onNombre={setNombre} onEmail={setEmail} onPassword={setPassword} {...comunes} />}
          {paso === 2 && <PasoMunicipio municipios={data.municipios} valor={municipioId} onCambio={(v) => { setMunicipioId(v); setColegioId(""); setCasa(null); }} {...comunes} />}
          {paso === 3 && <PasoColegio colegios={data.colegios.filter((c) => c.municipioId === municipioId)} valor={colegioId} onCambio={setColegioId} {...comunes} />}
          {paso === 4 && <PasoHijos hijos={hijos} onHijos={setHijos} onErrores={setErrores} {...comunes} />}
          {paso === 5 && <PasoHorarios horarios={horarios} onHorarios={setHorarios} {...comunes} />}
          {paso === 6 && <PasoCoche coche={coche} plazas={plazas} onCoche={setCoche} onPlazas={setPlazas} {...comunes} />}
          {paso === 7 && municipio && <PasoZona centro={municipio.centro} casa={casa} onCasa={setCasa} {...comunes} />}
          {errorEnvio && <p role="alert" className="mt-3 rounded-2xl bg-error-suave p-3 font-medium text-error">{errorEnvio}</p>}
        </div>

        <div className="shrink-0 border-t-2 border-linea bg-white px-5 py-3">
          <button type="submit" aria-disabled={enviando || undefined} className="boton w-full text-lg">{enviando ? "Creando cuenta…" : paso === TOTAL ? "Crear cuenta" : "Siguiente"}</button>
        </div>
      </form>
    </main>
  );
}
