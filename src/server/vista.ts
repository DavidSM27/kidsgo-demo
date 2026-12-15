// Vista por usuario: copia de DemoData con solo lo que ese usuario puede ver, de modo que los selectores
// de src/lib den en el cliente el mismo resultado que sobre los datos completos.
import { familiaDeUsuario, familiasVisibles, gruposVisibles, miFamilia, usuarioActual } from "@/lib/acceso";
import { puedeVerConversacion } from "@/lib/chat";
import type { Aviso, DemoData, Familia, Grupo, Mensaje, SolicitudGrupo, Turno, Valoracion } from "@/lib/types";

/**
 * Qué se recorta:
 * - colegios sin `qrSecret`; usuarios solo el propio y sin hash.
 * - familias: la propia, las visibles (el admin no recibe las de baja), los miembros de mis grupos y las de mis solicitudes.
 *   Los hijos (nombre y curso) solo se conservan para mi familia, los miembros de mis grupos y, si soy admin, mi colegio;
 *   en el resto se deja el nº de hijos con nombre y curso vacíos (FamiliaCard usa `hijos.length`). El email solo lo ve la propia familia.
 *   Las que solo están por firmar un mensaje o conducir un turno y no son visibles van reducidas a id, colegio y nombre.
 * - grupos: los de `gruposVisibles` (en bruto, para que `comparteGrupo` y `puedeConducir` den lo mismo) más, para las invitaciones recibidas,
 *   un resguardo del grupo (solo id, colegio y nombre) para mostrar su nombre.
 * - turnos, mensajes y avisos: solo los que devuelven los selectores. De los turnos simulados se conservan todos los avisos
 *   (`estadoViaje` los necesita para el progreso); `avisosVisibles` sigue filtrando por destinatario.
 * - valoraciones: las de las familias incluidas. Las de grupos que no son míos quedan en `{id: "v<i>", aFamiliaId, estrellas}`
 *   (el id real delata el turno y la familia que valora).
 */
/** Solo se sabe quién es (para mostrar su nombre): el resto, vacío o neutro. */
function reducida(f: Familia): Familia {
  return {
    id: f.id,
    colegioId: f.colegioId,
    progenitor: { nombre: f.progenitor.nombre, email: "" },
    hijos: [],
    casa: { lat: 0, lng: 0 },
    barrio: "",
    horarios: { lun: null, mar: null, mie: null, jue: null, vie: null },
    coche: { tiene: false, plazasLibres: 0 },
    estado: "baja",
    verificaciones: { identidad: "no_enviado", vehiculo: "no_enviado", certificado: "no_enviado" },
    valoracionMedia: 0,
    numValoraciones: 0,
    creadaEn: "",
  };
}

export function vistaPara(data: DemoData, usuarioId: string | null): DemoData {
  const vacia: DemoData = {
    seedVersion: data.seedVersion,
    semanaBase: data.semanaBase,
    municipios: data.municipios,
    colegios: data.colegios.map((c) => ({ ...c, qrSecret: "" })),
    usuarios: [],
    familias: [],
    solicitudes: [],
    grupos: [],
    turnos: [],
    mensajes: [],
    avisos: [],
    valoraciones: [],
  };
  const u = usuarioActual(data, usuarioId);
  if (!u) return vacia;
  const yo = familiaDeUsuario(data, u);
  const activa = miFamilia(data, u.id); // familia validada (nunca el admin)

  const visibles = familiasVisibles(data, u.id).filter((f) => !(u.rol === "admin" && f.estado === "baja"));
  const gv = gruposVisibles(data, u.id);
  const idsGrupo = new Set(gv.map((g) => g.id));
  const miembros = new Set(gv.flatMap((g) => g.familiaIds));
  const grupos: Grupo[] = data.grupos.filter((g) => idsGrupo.has(g.id));

  // Solicitudes pendientes que me afectan (con la otra familia validada de mi colegio, como las de los selectores).
  const solicitudes: SolicitudGrupo[] = activa
    ? data.solicitudes.filter((s) => {
        if (s.estado !== "pendiente" || (s.deFamiliaId !== activa.id && s.aFamiliaId !== activa.id)) return false;
        const otra = data.familias.find((f) => f.id === (s.deFamiliaId === activa.id ? s.aFamiliaId : s.deFamiliaId));
        return otra?.estado === "validada" && otra.colegioId === activa.colegioId;
      })
    : [];
  for (const s of solicitudes) {
    const g = s.grupoId && !idsGrupo.has(s.grupoId) ? data.grupos.find((x) => x.id === s.grupoId) : undefined;
    if (g && !grupos.some((x) => x.id === g.id)) grupos.push({ id: g.id, colegioId: g.colegioId, nombre: g.nombre, dias: [], horaIda: "", horaVuelta: "", familiaIds: [], puntos: [] });
  }

  const turnos: Turno[] = activa ? data.turnos.filter((t) => idsGrupo.has(t.grupoId)) : [];
  const idsTurno = new Set(turnos.map((t) => t.id));
  const simulados = new Set(turnos.filter((t) => t.simulado).map((t) => t.id));

  let mensajes: Mensaje[] = [];
  if (activa) {
    const dmOk = new Map<string, boolean>();
    mensajes = data.mensajes.filter((m) => {
      if (m.conversacionId.startsWith("grupo:")) return idsGrupo.has(m.conversacionId.slice(6));
      if (!dmOk.has(m.conversacionId)) dmOk.set(m.conversacionId, m.conversacionId.startsWith("dm:") && puedeVerConversacion(data, u.id, m.conversacionId));
      return dmOk.get(m.conversacionId)!;
    });
  }

  const avisos: Aviso[] = activa
    ? data.avisos.filter((a) => {
        if (!idsGrupo.has(a.grupoId) || !idsTurno.has(a.turnoId)) return false;
        const t = turnos.find((x) => x.id === a.turnoId)!;
        return simulados.has(a.turnoId) || !a.familiaId || a.familiaId === activa.id || t.conductorFamiliaId === activa.id;
      })
    : [];

  // Familias incluidas: `ids` con sus datos y `soloNombre` (autoras o conductoras no visibles) reducidas.
  const ids = new Set<string>([...visibles.map((f) => f.id), ...miembros]);
  if (yo) ids.add(yo.id);
  for (const s of solicitudes) {
    ids.add(s.deFamiliaId);
    ids.add(s.aFamiliaId);
  }
  const soloNombre = new Set<string>();
  for (const id of [...turnos.map((t) => t.conductorFamiliaId), ...mensajes.map((m) => m.autorFamiliaId)]) if (!ids.has(id)) soloNombre.add(id);
  for (const id of soloNombre) ids.add(id);
  const completas = new Set([...ids].filter((id) => !soloNombre.has(id)));

  const propios = activa ? idsGrupo : new Set<string>();
  const valoraciones: Valoracion[] = data.valoraciones
    .filter((v) => ids.has(v.aFamiliaId))
    .map((v, i): Valoracion => (propios.has(v.grupoId) ? v : { id: `v${i}`, aFamiliaId: v.aFamiliaId, estrellas: v.estrellas, turnoId: "", grupoId: "", fecha: "", deFamiliaId: "", comentario: "" }));
  for (const v of valoraciones) {
    if (!v.deFamiliaId || ids.has(v.deFamiliaId)) continue;
    ids.add(v.deFamiliaId);
    soloNombre.add(v.deFamiliaId);
  }

  const recorta = (f: Familia): Familia => {
    if (soloNombre.has(f.id) && !completas.has(f.id)) return reducida(f);
    const completa = (u.rol === "admin" && f.colegioId === u.colegioId) || f.id === yo?.id || miembros.has(f.id);
    return {
      ...f,
      progenitor: f.id === yo?.id ? f.progenitor : { ...f.progenitor, email: "" },
      hijos: completa ? f.hijos : f.hijos.map((h) => ({ id: h.id, nombre: "", curso: "" })),
    };
  };

  return {
    ...vacia,
    usuarios: [{ ...u, password: "" }],
    familias: data.familias.filter((f) => ids.has(f.id)).map(recorta),
    solicitudes,
    grupos,
    turnos,
    mensajes,
    avisos,
    valoraciones,
  };
}
