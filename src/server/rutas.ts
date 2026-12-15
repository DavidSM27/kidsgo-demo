// Lógica de cada ruta de /api, sin Next: las rutas solo la envuelven.
import { createHash, timingSafeEqual } from "node:crypto";
import { cuentasDemo, emailRegistrado, familiaDeUsuario, usuarioActual, type CuentaDemo } from "@/lib/acceso";
import { crearSeed, datosDelSeed, HASH_DEMO1234 } from "@/data/seed";
import { CURSOS } from "@/lib/cursos";
import { EMAIL, MAX_HIJOS, MIN_PASSWORD, registrarFamilia, type DatosRegistro } from "@/lib/registro";
import { firmarQr } from "@/lib/qr";
import { DIAS_LABORABLES, type DemoData, type Familia } from "@/lib/types";
import { comprobarClave, hashClave } from "./claves";
import { dbReal, ErrorConfig, type Db } from "./db";
import { leer, mutar } from "./estado";
import { crearToken, verificarToken } from "./sesion";
import { MAX_FAMILIAS_REGISTRADAS } from "./limites";
import { booleano, entero, ErrorHttp, hora, objeto, texto, ubicacion, unoDe } from "./validar";
import { vistaPara } from "./vista";

// --- GET /api/estado ---

export type RespuestaEstado = { sinCambios: true } | { version: number; vista: DemoData; usuarioId: string | null };

/**
 * `token` inválido o ausente = sin sesión. `v` es la versión que ya tiene el cliente: si coincide, `sinCambios`
 * (nunca con un token que no verifica: entonces se devuelve la vista sin sesión con `usuarioId: null`).
 * La versión solo cambia al guardar, y hay estados que cambian con el tiempo (turnos que se completan, cambio de semana):
 * el cliente (paso A2) debe forzar una lectura completa (sin `v`) cada 60 s.
 */
export async function estadoParaCliente(token: string | null, v: number | null, ahora: Date, db: Db = dbReal): Promise<RespuestaEstado> {
  const id = verificarToken(token, ahora.getTime());
  if (v !== null && (!token || id) && (await db.versionEstado()) === v) return { sinCambios: true };
  const { data, version } = await leer(ahora, db);
  const usuarioId = id && usuarioActual(data, id) ? id : null;
  return { version, vista: vistaPara(data, usuarioId), usuarioId };
}

// --- GET /api/cuentas-demo ---

const usuariosDelSeed = () => datosDelSeed().usuarios;

export async function cuentasDeLaDemo(ahora: Date, db: Db = dbReal): Promise<CuentaDemo[]> {
  const { data } = await leer(ahora, db);
  const seed = usuariosDelSeed();
  return cuentasDemo({ ...data, usuarios: data.usuarios.filter((u) => seed.has(u.id)) });
}

// --- POST /api/sesion ---

export interface RespuestaSesion {
  token: string;
  usuarioId: string;
}

export async function iniciarSesion(cuerpo: unknown, ahora: Date, db: Db = dbReal): Promise<RespuestaSesion> {
  const o = objeto(cuerpo);
  const { data } = await leer(ahora, db);
  if (o.modo === "demo") {
    const usuarioId = texto(o.usuarioId, "La cuenta", 120, 1);
    if (!usuariosDelSeed().has(usuarioId) || !data.usuarios.some((u) => u.id === usuarioId)) throw new ErrorHttp(403, "Esta cuenta no está disponible en la demo.");
    return { token: crearToken(usuarioId, ahora.getTime()), usuarioId };
  }
  if (o.modo === "clave") {
    const email = texto(o.email, "El email", 200).trim().toLowerCase();
    const password = texto(o.password, "La contraseña", 200);
    const u = data.usuarios.find((x) => x.email.toLowerCase() === email);
    // Con email desconocido también se calcula un hash, para no delatar qué emails existen por el tiempo de respuesta.
    const ok = await comprobarClave(password, u?.password ?? HASH_DEMO1234);
    if (!u || !ok) throw new ErrorHttp(401, "Email o contraseña incorrectos");
    return { token: crearToken(u.id, ahora.getTime()), usuarioId: u.id };
  }
  throw new ErrorHttp(400, "Modo de sesión no válido.");
}

// --- POST /api/registro ---

/** Valida el cuerpo completo contra los datos del servidor. `password` queda en claro (se hashea después). */
export function validarRegistro(cuerpo: unknown, data: DemoData): DatosRegistro {
  const o = objeto(cuerpo);
  const nombre = texto(o.nombre, "El nombre", 80, 1).trim();
  const email = texto(o.email, "El email", 120, 1).trim().toLowerCase();
  if (!EMAIL.test(email)) throw new ErrorHttp(400, "Escribe un email válido.");
  const password = texto(o.password, "La contraseña", 100, MIN_PASSWORD);
  const colegio = data.colegios.find((c) => c.id === o.colegioId);
  if (!colegio) throw new ErrorHttp(400, "El colegio no existe.");
  if (o.municipioId !== undefined && o.municipioId !== colegio.municipioId) throw new ErrorHttp(400, "El colegio no es de ese municipio.");
  if (!data.municipios.some((m) => m.id === colegio.municipioId)) throw new ErrorHttp(400, "El municipio no existe.");
  const barrio = texto(o.barrio ?? "", "El barrio", 60);
  if (!Array.isArray(o.hijos) || o.hijos.length < 1 || o.hijos.length > MAX_HIJOS) throw new ErrorHttp(400, `Indica de 1 a ${MAX_HIJOS} hijos.`);
  const hijos = o.hijos.map((x) => {
    const h = objeto(x, "Cada hijo");
    return { nombre: texto(h.nombre, "El nombre del hijo", 40, 1).trim(), curso: unoDe(h.curso, "El curso", CURSOS) };
  });
  const hs = objeto(o.horarios, "Los horarios");
  const horarios = {} as Familia["horarios"];
  for (const d of DIAS_LABORABLES) {
    const h = hs[d];
    if (h === null || h === undefined) {
      horarios[d] = null;
      continue;
    }
    const x = objeto(h, "El horario");
    const entrada = hora(x.entrada, "La entrada");
    const salida = hora(x.salida, "La salida");
    if (salida <= entrada) throw new ErrorHttp(400, "La salida debe ser después de la entrada.");
    horarios[d] = { entrada, salida };
  }
  if (!DIAS_LABORABLES.some((d) => horarios[d])) throw new ErrorHttp(400, "Activa al menos un día.");
  const c = objeto(o.coche, "El coche");
  const tiene = booleano(c.tiene, "El coche");
  const plazasLibres = tiene ? entero(c.plazasLibres, "Las plazas", 0, 8) : 0;
  return { nombre, email, password, colegioId: colegio.id, barrio, hijos, horarios, coche: { tiene, plazasLibres }, casa: ubicacion(o.casa, "La casa") };
}

/** Familias creadas por personas (no las del seed). */
const registradas = (data: DemoData) => data.familias.filter((f) => !datosDelSeed().familias.has(f.id)).length;

export async function registrar(cuerpo: unknown, ahora: Date, db: Db = dbReal): Promise<RespuestaSesion> {
  const { data } = await leer(ahora, db);
  const datos = validarRegistro(cuerpo, data);
  if (emailRegistrado(data, datos.email)) throw new ErrorHttp(409, "Ya existe una cuenta con este email.", "email_duplicado");
  if (registradas(data) >= MAX_FAMILIAS_REGISTRADAS) throw new ErrorHttp(409, "La demo está llena.", "demo_llena");
  const conHash = { ...datos, password: await hashClave(datos.password) };
  let usuarioId = "";
  let duplicado = false;
  let llena = false;
  await mutar(
    ahora,
    (d) => {
      if (registradas(d) >= MAX_FAMILIAS_REGISTRADAS) {
        llena = true;
        return { data: d };
      }
      const r = registrarFamilia(d, conHash, ahora);
      if (!r.ok) {
        duplicado = true;
        return { data: d };
      }
      usuarioId = r.usuarioId;
      return { data: r.data };
    },
    db,
  );
  if (llena) throw new ErrorHttp(409, "La demo está llena.", "demo_llena");
  if (duplicado) throw new ErrorHttp(409, "Ya existe una cuenta con este email.", "email_duplicado");
  return { token: crearToken(usuarioId, ahora.getTime()), usuarioId };
}

// --- POST /api/qr ---

/** Texto firmado del QR de un colegio: para su admin, o para una familia que aún puede pedir acceso (modo presentación). */
export function permisoQr(data: DemoData, usuarioId: string | null, colegioId: string): boolean {
  const u = usuarioActual(data, usuarioId);
  if (!u) return false;
  if (u.rol === "admin") return u.colegioId === colegioId;
  const f = familiaDeUsuario(data, u);
  return f?.estado === "sin_solicitud" || f?.estado === "rechazada";
}

export async function textoQr(cuerpo: unknown, usuarioId: string | null, ahora: Date, db: Db = dbReal): Promise<{ texto: string }> {
  if (!usuarioId) throw new ErrorHttp(401, "Inicia sesión para continuar.");
  const colegioId = texto(objeto(cuerpo).colegioId, "El colegio", 120, 1);
  const { data } = await leer(ahora, db);
  if (!permisoQr(data, usuarioId, colegioId)) throw new ErrorHttp(403, "No tienes permiso para ver este código.");
  const colegio = data.colegios.find((c) => c.id === colegioId);
  if (!colegio) throw new ErrorHttp(400, "El colegio no existe.");
  return { texto: await firmarQr(colegio) };
}

// --- POST /api/reiniciar ---

const hash = (s: string) => createHash("sha256").update(s).digest();

export async function reiniciar(cuerpo: unknown, db: Db = dbReal, espera: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<{ ok: true }> {
  const esperado = process.env.RESET_CODE;
  if (!esperado) throw new ErrorConfig("Falta la variable de entorno RESET_CODE.");
  const codigo = objeto(cuerpo).codigo;
  if (typeof codigo !== "string" || !timingSafeEqual(hash(codigo), hash(esperado))) {
    await espera(500);
    throw new ErrorHttp(403, "Código incorrecto.");
  }
  for (let i = 0; i < 5; i++) {
    const doc = await db.leerEstado();
    if ((await db.guardarEstado(crearSeed(), doc?.version ?? 0)) !== null) return { ok: true };
  }
  throw new ErrorHttp(409, "Otro dispositivo guardó a la vez. Inténtalo de nuevo.");
}
