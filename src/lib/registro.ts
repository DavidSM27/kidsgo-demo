// Alta de una familia nueva: función pura (la usan el servidor y, de momento, el almacén del cliente).
import { emailRegistrado } from "./acceso";
import { aproximarPunto } from "./geo";
import { nuevoId } from "./util";
import type { DemoData, Familia, Hijo, LatLng, Usuario } from "./types";

/** Máximo de hijos por familia (el formulario no deja añadir más). */
export const MAX_HIJOS = 5;
export const MIN_PASSWORD = 8;
export const EMAIL = /^\S+@\S+\.\S+$/;

export interface DatosRegistro {
  nombre: string;
  email: string;
  /** Lo que se guarda en `Usuario.password`: en el servidor, el hash; en el almacén local, la clave tal cual. */
  password: string;
  colegioId: string;
  barrio: string;
  hijos: Omit<Hijo, "id">[];
  horarios: Familia["horarios"];
  coche: Familia["coche"];
  casa: LatLng;
}

export type ResultadoRegistro = { ok: true; data: DemoData; usuarioId: string } | { ok: false; error: "email_duplicado" };

export function registrarFamilia(data: DemoData, d: DatosRegistro, ahora: Date): ResultadoRegistro {
  const email = d.email.trim().toLowerCase();
  if (emailRegistrado(data, email)) return { ok: false, error: "email_duplicado" };
  const id = nuevoId("fam", data.familias.map((f) => f.id));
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
    creadaEn: ahora.toISOString(),
  };
  const usuario: Usuario = { id: `usr-${id}`, email, password: d.password, rol: "familia", colegioId: d.colegioId, familiaId: id, nombre: familia.progenitor.nombre };
  return { ok: true, data: { ...data, familias: [...data.familias, familia], usuarios: [...data.usuarios, usuario] }, usuarioId: usuario.id };
}
