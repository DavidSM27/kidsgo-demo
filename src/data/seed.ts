import { CURSOS } from "@/lib/cursos";
import type {
  Aviso,
  Colegio,
  DemoData,
  Dia,
  Familia,
  Grupo,
  Mensaje,
  Municipio,
  MunicipioId,
  SolicitudGrupo,
  Turno,
  Usuario,
  Valoracion,
  EstadoVerificacion,
} from "@/lib/types";
import { aproximarPunto } from "@/lib/geo";
import { fechaLocal, leerFecha, lunesDeSemana, sumarDias } from "@/lib/fechas";
import { avisosDeViaje } from "@/lib/viaje";

// Todos los datos son ficticios.

/** Súbela cada vez que cambie DemoData o el seed: descarta los datos guardados antiguos (cliente y servidor). */
export const SEED_VERSION = 14;

/**
 * Hash scrypt (formato scrypt$sal$hash, ver server/claves.ts) de la contraseña pública de las cuentas de la demo, "demo1234"
 * (está en el README). Precalculado para no hacer decenas de scrypt en cada seed.
 */
export const HASH_DEMO1234 = "scrypt$6b6964736b69647367302d64656d6f31$5f2e3ececf4f6def6956d4833ce28ca4ef3434258bbabb837ef073e3025d7e1eb1a775eac8e4d01f9f50eed10ec08f16512392fa829058e0c17c938147be8d03";

function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIAS: Dia[] = ["lun", "mar", "mie", "jue", "vie"];
const NOMBRES = ["Laura", "Carlos", "Marta", "Javier", "Elena", "Pablo", "Lucía", "David", "Sara", "Alberto", "Cristina", "Miguel", "Raquel", "Sergio", "Patricia", "Andrés", "Nuria", "Rubén", "Irene", "Óscar", "Beatriz", "Hugo", "Ana", "Diego"];
const APELLIDOS = ["García", "Martínez", "López", "Sánchez", "Pérez", "Gómez", "Fernández", "Ruiz", "Díaz", "Moreno", "Muñoz", "Álvarez", "Romero", "Navarro", "Torres", "Domínguez", "Gil", "Vázquez", "Serrano", "Ramos", "Blanco", "Molina", "Castro", "Ortega"];
/** Más nombres que hijos por colegio (16 familias x 3): así no se repite ninguno dentro de un mismo colegio. */
const NOMBRES_HIJOS = ["Lucas", "Martina", "Hugo", "Sofía", "Daniel", "Valeria", "Mateo", "Julia", "Álex", "Carla", "Leo", "Emma", "Pau", "Noa", "Adrián", "Alba", "Izan", "Lola", "Gael", "Vera", "Bruno", "Aitana", "Marco", "Candela", "Nico", "Irene", "Dani", "Triana", "Jon", "Ainhoa", "Biel", "Olivia", "Rodrigo", "Abril", "Saúl", "Chloe", "Ian", "Lía", "Pol", "Mía", "Dario", "Nerea", "Enzo", "Paula", "Marc", "Zoe", "Aarón", "Gala", "Ismael", "Uma", "Telmo", "Jana", "Oliver", "Maya", "Rafa", "Elsa", "Gonzalo", "Alma", "Hector", "Aya", "Samuel", "Paola", "Yago", "Lucía", "Eric", "Nora", "Bastian", "Cloe", "Iker", "Ariadna", "Joel", "Berta", "Luca", "Sira", "Cris", "Mara"];

const MUNICIPIOS: Municipio[] = [
  { id: "collado-villalba", nombre: "Collado Villalba", centro: { lat: 40.634, lng: -4.005 } },
  { id: "torrelodones", nombre: "Torrelodones", centro: { lat: 40.576, lng: -3.929 } },
  { id: "galapagar", nombre: "Galapagar", centro: { lat: 40.578, lng: -4.003 } },
  { id: "las-rozas", nombre: "Las Rozas", centro: { lat: 40.493, lng: -3.873 } },
];

const BARRIOS: Record<MunicipioId, string[]> = {
  "collado-villalba": ["El Espinar Norte", "Los Valles", "La Colonia", "Centro"],
  torrelodones: ["Los Peñascales", "El Gasco", "Centro", "Las Marías"],
  galapagar: ["La Navata", "Centro", "Los Almendros", "El Pinar"],
  "las-rozas": ["El Abajón", "Monterrozas", "Centro", "La Marazuela"],
};

const COLEGIOS_BASE: { nombre: string; municipioId: MunicipioId; dir: string; secret: string; dlat: number; dlng: number; slug: string }[] = [
  { nombre: "CEIP Los Pinos", municipioId: "collado-villalba", dir: "Calle de los Pinos 12", secret: "kg-7f3a9c21e84b6d05", dlat: 0.004, dlng: -0.003, slug: "lospinos" },
  { nombre: "Colegio Sierra Azul", municipioId: "torrelodones", dir: "Avenida de la Sierra 5", secret: "kg-b2d81f46a07c3e99", dlat: -0.003, dlng: 0.004, slug: "sierraazul" },
  { nombre: "Colegio El Mirlo Azul", municipioId: "galapagar", dir: "Calle del Mirlo 3", secret: "kg-4e60c7d3912fa8b1", dlat: 0.002, dlng: 0.005, slug: "elmirloazul" },
  { nombre: "Colegio Monte del Fresno", municipioId: "las-rozas", dir: "Paseo del Fresno 20", secret: "kg-93a5be08d7126c4f", dlat: -0.004, dlng: -0.002, slug: "montedelfresno" },
];

// Nombres de pila cambiados a mano para que "Entrar como…" no repita ninguno (el azar no se altera: se sustituye tras elegirlo).
const RENOMBRES: Record<string, string> = { "fam-1-14": "Natalia", "fam-1-16": "Iván", "fam-3-1": "Mónica", "fam-4-2": "Teresa" };

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const r1 = (n: number) => Math.round(n * 10) / 10;

// shortcut: los datos se desplazan a la semana actual para la demo; en producción vendrían del servidor
/**
 * Desplaza turnos, avisos, valoraciones y mensajes las semanas transcurridas desde semanaBase y recalcula
 * el estado de los turnos (pasados: completado; el resto: pendiente). Avisos (con su `familiaId`) y valoraciones
 * de turnos que ya no están completados se eliminan, y los turnos simulados desaparecen con sus avisos.
 * Con `soloIds` (servidor, datos compartidos) solo se tocan los elementos cuyo id está en ese conjunto (los del seed, ver `datosDelSeed`);
 * lo que crean las personas (turnos, mensajes, avisos, valoraciones, simulaciones) no se mueve, ni se cambia, ni se borra.
 */
export function alinearSemana(data: DemoData, hoy: Date, soloIds?: ReadonlySet<string>): DemoData {
  const lunes = lunesDeSemana(hoy);
  const dias = Math.round((lunes.getTime() - leerFecha(data.semanaBase).getTime()) / 86400000);
  if (dias === 0) return data;
  const hoyTxt = fechaLocal(hoy);
  // Instantes ISO: se conserva la hora local de reloj aunque cambie el horario de verano.
  const moverIso = (iso: string) => {
    const d = new Date(iso);
    d.setDate(d.getDate() + dias);
    return d.toISOString();
  };
  const delSeed = (id: string) => !soloIds || soloIds.has(id);
  const turnos = data.turnos.filter((t) => soloIds || !t.simulado).map((t): Turno => {
    if (!delSeed(t.id)) return t;
    const fecha = sumarDias(t.fecha, dias);
    return { ...t, fecha, estado: fecha < hoyTxt ? "completado" : "pendiente" };
  });
  const hechos = new Set(turnos.filter((t) => delSeed(t.id) && t.estado === "completado").map((t) => t.id));
  // Un turno pendiente que pasa a hecho al avanzar los días no traía avisos: se generan para que Inicio y Avisos cuenten lo mismo.
  const conAvisos = new Set(data.avisos.map((a) => a.turnoId));
  const nuevos = turnos.flatMap((t) => {
    const g = data.grupos.find((x) => x.id === t.grupoId);
    if (!hechos.has(t.id) || t.simulado || conAvisos.has(t.id) || !g) return [];
    const fams = g.familiaIds.flatMap((fid) => data.familias.find((f) => f.id === fid) ?? []);
    return fams.length ? avisosDeViaje(g.id, t.id, t.fecha, t.tramo, fams) : [];
  });
  return {
    ...data,
    semanaBase: fechaLocal(lunes),
    turnos,
    avisos: [...data.avisos.filter((a) => !delSeed(a.id) || hechos.has(a.turnoId)).map((a) => (delSeed(a.id) ? { ...a, fecha: moverIso(a.fecha) } : a)), ...nuevos],
    valoraciones: data.valoraciones.filter((v) => !delSeed(v.id) || hechos.has(v.turnoId)).map((v) => (delSeed(v.id) ? { ...v, fecha: moverIso(v.fecha) } : v)),
    mensajes: data.mensajes.map((m) => (delSeed(m.id) ? { ...m, fecha: moverIso(m.fecha) } : m)),
  };
}

export function crearSeed(ahora = new Date()): DemoData {
  const rnd = mulberry32(20240915);
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const entre = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));

  const lunes = lunesDeSemana(ahora);
  const hoy = fechaLocal(ahora);
  const hace = (horas: number) => new Date(ahora.getTime() - horas * 3600_000).toISOString();

  const colegios: Colegio[] = [];
  const familias: Familia[] = [];
  const usuarios: Usuario[] = [];

  COLEGIOS_BASE.forEach((c, ci) => {
    const mun = MUNICIPIOS.find((m) => m.id === c.municipioId)!;
    const colegio: Colegio = {
      id: `colegio-${c.slug}`,
      nombre: c.nombre,
      municipioId: c.municipioId,
      ubicacion: { lat: mun.centro.lat + c.dlat, lng: mun.centro.lng + c.dlng },
      direccion: `${c.dir}, ${mun.nombre}`,
      qrSecret: c.secret,
      qrVersion: 1,
    };
    colegios.push(colegio);
    // Dos familias del mismo colegio no comparten punto tras aproximar: se desplaza una celda de la rejilla.
    const ocupadas = new Set<string>();
    const casaLibre = (p: { lat: number; lng: number }) => {
      while (ocupadas.has(`${p.lat},${p.lng}`)) p = { lat: p.lat, lng: Math.round((p.lng + 0.002) * 500) / 500 };
      ocupadas.add(`${p.lat},${p.lng}`);
      return p;
    };

    const nombresUsados = new Set<string>();
    for (let n = 1; n <= (ci === 0 ? 16 : 15); n++) {
      const id = `fam-${ci + 1}-${n}`;
      const nombreAzar = pick(NOMBRES);
      const nombre = RENOMBRES[id] ?? nombreAzar;
      const apellido = `${pick(APELLIDOS)} ${pick(APELLIDOS)}`;
      const sinSolicitud = n === 16; // solo en el primer colegio, para la demo del QR
      const pendiente = n === 14 || n === 15;
      const noValidada = n >= 14;
      const tieneCoche = rnd() < 0.6;
      const radio = 0.2 + rnd() * 1.7; // km
      const ang = rnd() * Math.PI * 2;
      const entrada = rnd() < 0.5 ? "09:00" : "08:30";
      const salida = pick(["14:00", "16:00", "17:00"]);
      const horarios = Object.fromEntries(
        DIAS.map((d) => [d, rnd() < 0.1 ? null : { entrada, salida: d === "vie" && rnd() < 0.5 ? "14:00" : salida }]),
      ) as Familia["horarios"];
      const verif = (p: number): EstadoVerificacion => (rnd() < p ? "verificado" : pick<EstadoVerificacion>(["no_enviado", "en_revision"]));
      const pv = tieneCoche && !noValidada ? 0.8 : 0.3;
      const hijos = Array.from({ length: entre(1, 3) }, (_, k) => {
        const nombreHijo = pick(NOMBRES_HIJOS.filter((x) => !nombresUsados.has(x)));
        nombresUsados.add(nombreHijo);
        return { id: `${id}-h${k + 1}`, nombre: nombreHijo, curso: pick(CURSOS) };
      });
      const email = `${sinTildes(nombre)}.${sinTildes(apellido.split(" ")[0])}${n}@ejemplo.com`;
      familias.push({
        id,
        colegioId: colegio.id,
        progenitor: { nombre: `${nombre} ${apellido}`, email },
        hijos,
        casa: casaLibre(
          aproximarPunto({
            lat: colegio.ubicacion.lat + (radio * Math.cos(ang)) / 111,
            lng: colegio.ubicacion.lng + (radio * Math.sin(ang)) / (111 * 0.76),
          }),
        ),
        barrio: pick(BARRIOS[c.municipioId]),
        horarios,
        coche: { tiene: tieneCoche, plazasLibres: tieneCoche ? entre(1, 3) : 0 },
        estado: sinSolicitud ? "sin_solicitud" : pendiente ? "pendiente" : "validada",
        verificaciones: noValidada
          ? { identidad: "no_enviado", vehiculo: "no_enviado", certificado: "no_enviado" }
          : { identidad: verif(pv + 0.1), vehiculo: tieneCoche ? verif(pv) : "no_enviado", certificado: verif(pv) },
        valoracionMedia: noValidada ? 0 : r1(3.8 + rnd() * 1.2),
        numValoraciones: noValidada ? 0 : entre(0, 12),
        creadaEn: hace(24 * entre(10, 90)),
        ...(pendiente ? { solicitadaEn: hace(24 * (n - 13)) } : {}),
      });
      usuarios.push({
        id: `usr-${id}`,
        email,
        password: HASH_DEMO1234,
        rol: "familia",
        colegioId: colegio.id,
        familiaId: id,
        nombre: `${nombre} ${apellido}`,
      });
    }
    usuarios.push({
      id: `usr-admin-${ci + 1}`,
      email: `direccion.${c.slug}@ejemplo.com`,
      password: HASH_DEMO1234,
      rol: "admin",
      colegioId: colegio.id,
      nombre: `Dirección ${c.nombre}`,
    });
  });

  // Grupos: 3 en Collado Villalba y 1 en Torrelodones. Los miembros tienen coche y verificación completa.
  const defGrupos: { id: string; ci: number; nombre: string; miembros: number[]; dias: Dia[] }[] = [
    { id: "grupo-1", ci: 1, nombre: "Los Valles - mañanas", miembros: [1, 2, 3], dias: ["lun", "mar", "mie", "jue", "vie"] },
    { id: "grupo-2", ci: 1, nombre: "Centro - lunes y miércoles", miembros: [4, 5], dias: ["lun", "mie"] },
    { id: "grupo-3", ci: 1, nombre: "La Colonia", miembros: [6, 7, 8, 9], dias: ["mar", "jue", "vie"] },
    { id: "grupo-4", ci: 2, nombre: "Peñascales juntos", miembros: [1, 2, 3], dias: ["lun", "mar", "mie", "jue", "vie"] },
  ];
  const grupos: Grupo[] = [];
  const turnos: Turno[] = [];
  const valoraciones: Valoracion[] = [];
  const avisos: Aviso[] = [];
  const mensajes: Mensaje[] = [];

  for (const g of defGrupos) {
    const colegio = colegios[g.ci - 1];
    const ids = g.miembros.map((n) => `fam-${g.ci}-${n}`);
    const fams = ids.map((id) => familias.find((f) => f.id === id)!);
    for (const f of fams) {
      f.estado = "validada";
      const hijosDeOtros = fams.filter((o) => o !== f).reduce((t, o) => t + o.hijos.length, 0);
      f.coche = { tiene: true, plazasLibres: Math.max(1, f.coche.plazasLibres, hijosDeOtros) };
      f.verificaciones = { identidad: "verificado", vehiculo: "verificado", certificado: "verificado" };
      f.valoracionMedia = Math.max(f.valoracionMedia, 4);
      f.numValoraciones = Math.max(f.numValoraciones, 3); // historial previo; las valoraciones de abajo se suman aparte
    }
    grupos.push({
      id: g.id,
      colegioId: colegio.id,
      nombre: g.nombre,
      familiaIds: ids,
      dias: g.dias,
      horaIda: "08:30",
      horaVuelta: "16:00",
      // El orden de los puntos es el de la ruta; el colegio es siempre el final y no es un punto.
      puntos: fams.map((f, k) => ({ id: `${g.id}-p${k + 1}`, nombre: `Casa de ${f.progenitor.nombre.split(" ")[0]}`, ubicacion: f.casa, familiaId: f.id })),
    });

    // Turnos de la semana anterior (hechos) y de la actual (lunes a viernes), conductor rotando.
    let k = 0;
    for (const sem of [-7, 0]) {
      for (const dia of g.dias) {
        const fecha = sumarDias(fechaLocal(lunes), sem + DIAS.indexOf(dia));
        for (const tramo of ["ida", "vuelta"] as const) {
          const rotando = ids[k++ % ids.length];
          // Si hoy es laborable, Sergio conduce el grupo 1 hoy: así "Tu viaje de hoy" sale en su Inicio.
          const conductor = g.id === "grupo-1" && fecha === hoy ? "fam-1-1" : rotando;
          const id = `${g.id}-${dia}-${tramo}${sem ? "-ant" : ""}`;
          const completado = fecha < hoy;
          turnos.push({ id, grupoId: g.id, fecha, tramo, conductorFamiliaId: conductor, estado: completado ? "completado" : "pendiente" });
          if (completado) {
            const iso = (h: string) => new Date(`${fecha}T${h}:00`).toISOString();
            const fin = tramo === "ida" ? "08:51" : "16:25";
            avisos.push(...avisosDeViaje(g.id, id, fecha, tramo, fams));
            // Sergio (fam-1-1) casi no ha valorado nada: así tiene viajes por valorar al entrar. Solo valora uno, para ver "Valorado".
            const otra = ids.find((x) => x !== conductor && x !== "fam-1-1" && id !== "grupo-1-lun-vuelta-ant") ?? ids.find((x) => x !== conductor)!;
            valoraciones.push({
              id: `${id}-v`,
              deFamiliaId: otra,
              aFamiliaId: conductor,
              grupoId: g.id,
              turnoId: id,
              estrellas: pick<1 | 2 | 3 | 4 | 5>([4, 5, 5]),
              comentario: pick(["Muy puntual, gracias.", "Todo perfecto, los niños encantados.", "Trayecto tranquilo y seguro.", "Siempre avisa al llegar."]),
              fecha: iso(fin),
            });
          }
        }
      }
    }

    // Chat del grupo
    const textos = [
      "¡Hola a todos! Ya tenemos el grupo montado.",
      "Genial, ¿empezamos esta semana?",
      "Por mí perfecto. Yo llevo el lunes por la mañana.",
      "Yo puedo recoger a las 8:30 en la puerta de casa.",
      "Os aviso cuando llegue al colegio.",
      "Mil gracias, me quitáis un peso de encima.",
      "¿Alguien puede cambiarme el jueves?",
    ];
    // Como mucho un mensaje por texto, en orden, repartidos entre anteayer y ayer en horas de día.
    const horas = ["09:10", "09:25", "14:05", "18:40", "18:55", "20:10", "20:30"];
    const n = Math.min(textos.length, 5 + (g.miembros.length % 4));
    for (let m = 0; m < n; m++) {
      const dia = sumarDias(hoy, -(2 - Math.floor((m * 2) / n)));
      mensajes.push({ id: `${g.id}-m${m + 1}`, conversacionId: `grupo:${g.id}`, autorFamiliaId: ids[m % ids.length], texto: textos[m], fecha: new Date(`${dia}T${horas[m]}:00`).toISOString() });
    }
  }

  // Conversación directa entre dos familias del primer colegio.
  const [dmA, dmB] = ["fam-1-1", "fam-1-10"].sort();
  mensajes.push(
    { id: "dm-m1", conversacionId: `dm:${dmA}:${dmB}`, autorFamiliaId: "fam-1-10", texto: "Hola, vivimos muy cerca. ¿Os interesa compartir trayecto?", fecha: new Date(`${sumarDias(hoy, -2)}T18:10:00`).toISOString() },
    { id: "dm-m2", conversacionId: `dm:${dmA}:${dmB}`, autorFamiliaId: "fam-1-1", texto: "¡Claro! Ahora mismo tenemos un grupo, pero hablamos.", fecha: new Date(`${sumarDias(hoy, -2)}T18:32:00`).toISOString() },
  );

  // Verificación (demo): solo fam-1-10, fam-1-11 y fam-1-12 (validadas, colegio 1, sin grupo) tienen documentos en revisión.
  // fam-1-10 sale en "Entrar como…" y tiene coche, para que aparezcan los 3 documentos.
  familias.find((f) => f.id === "fam-1-10")!.coche = { tiene: true, plazasLibres: 2 };
  const enRevision: Record<string, ("identidad" | "vehiculo" | "certificado")[]> = { "fam-1-10": ["identidad", "vehiculo", "certificado"], "fam-1-11": ["identidad"], "fam-1-12": ["certificado"] };
  for (const f of familias) {
    if (f.colegioId !== colegios[0].id || f.estado !== "validada" || grupos.some((g) => g.familiaIds.includes(f.id))) continue;
    for (const t of ["identidad", "vehiculo", "certificado"] as const) {
      if (f.verificaciones[t] === "en_revision") f.verificaciones[t] = "no_enviado";
      if (enRevision[f.id]?.includes(t) && (t !== "vehiculo" || f.coche.tiene)) f.verificaciones[t] = "en_revision";
    }
  }

  // Solicitudes para la demo del emparejamiento (colegio 1): dos recibidas por fam-1-1 (la primera de una familia con horario compatible) y una enviada.
  const c1 = colegios[0].id;
  const solicitudes: SolicitudGrupo[] = [
    { id: "sol-1", deFamiliaId: "fam-1-13", aFamiliaId: "fam-1-1", colegioId: c1, estado: "pendiente", creadaEn: hace(5) },
    { id: "sol-2", deFamiliaId: "fam-1-4", aFamiliaId: "fam-1-1", grupoId: "grupo-2", colegioId: c1, estado: "pendiente", creadaEn: hace(20) },
    { id: "sol-3", deFamiliaId: "fam-1-1", aFamiliaId: "fam-1-12", colegioId: c1, estado: "pendiente", creadaEn: hace(8) },
  ];

  return { seedVersion: SEED_VERSION, semanaBase: fechaLocal(lunes), municipios: MUNICIPIOS.map((m) => ({ ...m, centro: { ...m.centro } })), colegios, usuarios, familias, solicitudes, grupos, turnos, mensajes, avisos, valoraciones };
}

let delSeed: { elementos: Set<string>; familias: Set<string>; usuarios: Set<string> } | null = null;
/**
 * Ids que genera el seed. Los de turnos, mensajes y colegios no dependen de la fecha, pero sí los de avisos y valoraciones
 * (solo existen para los turnos ya pasados), así que se juntan los de un seed creado cada día de la semana.
 */
export function datosDelSeed() {
  if (!delSeed) {
    const elementos = new Set<string>();
    const familias = new Set<string>();
    const usuarios = new Set<string>();
    for (let i = 0; i < 7; i++) {
      const d = crearSeed(new Date(2026, 0, 5 + i, 12));
      for (const x of [...d.turnos, ...d.avisos, ...d.valoraciones, ...d.mensajes]) elementos.add(x.id);
      d.familias.forEach((f) => familias.add(f.id));
      d.usuarios.forEach((u) => usuarios.add(u.id));
    }
    delSeed = { elementos, familias, usuarios };
  }
  return delSeed;
}
