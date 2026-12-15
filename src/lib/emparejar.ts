// Emparejamiento: candidatas del mismo colegio y zona. Parte siempre de familiasVisibles.
import { familiaDeUsuario, familiasVisibles, estaVerificada, usuarioActual } from "./acceso";
import { distanciaKm } from "./geo";
import { DIAS_LABORABLES } from "./types";
import type { DemoData, Dia, Familia } from "./types";

export interface DiaCompatible {
  dia: Dia;
  entrada: boolean;
  salida: boolean;
}

export interface Filtros {
  maxKm: number; // 0.5–5
  coche: "todas" | "tiene_coche" | "necesita_plaza";
  soloHorarioCompatible: boolean;
  soloVerificadas: boolean;
}

export const FILTROS_POR_DEFECTO: Filtros = { maxKm: 2, coche: "todas", soloHorarioCompatible: false, soloVerificadas: false };

export interface Candidata {
  familia: Familia;
  distanciaKm: number;
  dias: DiaCompatible[];
}

const minutos = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const TOLERANCIA_MIN = 15;
const coincide = (a: string, b: string) => Math.abs(minutos(a) - minutos(b)) <= TOLERANCIA_MIN;

/** Días laborables en que las dos tienen horario y coincide la entrada o la salida (≤15 min). */
export function diasCompatibles(a: Familia, b: Familia): DiaCompatible[] {
  return DIAS_LABORABLES.flatMap((dia) => {
    const ha = a.horarios[dia];
    const hb = b.horarios[dia];
    if (!ha || !hb) return [];
    const entrada = coincide(ha.entrada, hb.entrada);
    const salida = coincide(ha.salida, hb.salida);
    return entrada || salida ? [{ dia, entrada, salida }] : [];
  });
}

export function candidatas(data: DemoData, usuarioId: string | null, filtros: Partial<Filtros> = {}): Candidata[] {
  const f = { ...FILTROS_POR_DEFECTO, ...filtros };
  const yo = familiaDeUsuario(data, usuarioActual(data, usuarioId));
  if (!yo || yo.estado !== "validada") return [];
  return familiasVisibles(data, usuarioId)
    .map((familia) => ({ familia, distanciaKm: distanciaKm(yo.casa, familia.casa), dias: diasCompatibles(yo, familia) }))
    .filter(
      (c) =>
        c.distanciaKm <= f.maxKm &&
        (f.coche === "todas" || (f.coche === "tiene_coche") === c.familia.coche.tiene) &&
        (!f.soloHorarioCompatible || c.dias.length > 0) &&
        (!f.soloVerificadas || estaVerificada(c.familia)),
    )
    .sort((x, y) => x.distanciaKm - y.distanciaKm);
}
