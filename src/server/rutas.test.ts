import { beforeAll, describe, expect, it } from "vitest";
import { crearSeed } from "@/data/seed";
import { comprobarClave } from "./claves";
import { dbFalsa } from "./dbFalsa";
import { datosDelSeed } from "@/data/seed";
import { MAX_FAMILIAS_REGISTRADAS } from "./limites";
import { cuentasDeLaDemo, estadoParaCliente, iniciarSesion, permisoQr, registrar, reiniciar, textoQr, validarRegistro } from "./rutas";
import { crearToken } from "./sesion";
import { ErrorHttp } from "./validar";

const ahora = new Date();
const nuevaDb = () => dbFalsa({ data: crearSeed(), version: 1 });

beforeAll(() => {
  process.env.SESSION_SECRET = "x";
  process.env.RESET_CODE = "codigo-bueno";
});

describe("permiso del QR", () => {
  const d = crearSeed();
  it("el admin solo de su colegio", () => {
    expect(permisoQr(d, "usr-admin-1", "colegio-lospinos")).toBe(true);
    expect(permisoQr(d, "usr-admin-1", "colegio-sierraazul")).toBe(false);
  });
  it("una familia sin_solicitud o rechazada, de cualquier colegio", () => {
    expect(d.familias.find((f) => f.id === "fam-1-16")!.estado).toBe("sin_solicitud");
    expect(permisoQr(d, "usr-fam-1-16", "colegio-sierraazul")).toBe(true);
    const r = { ...d, familias: d.familias.map((f) => (f.id === "fam-1-16" ? { ...f, estado: "rechazada" as const } : f)) };
    expect(permisoQr(r, "usr-fam-1-16", "colegio-lospinos")).toBe(true);
  });
  it("pendiente, validada, sin sesión o desconocido: no", () => {
    expect(permisoQr(d, "usr-fam-1-14", "colegio-lospinos")).toBe(false);
    expect(permisoQr(d, "usr-fam-1-1", "colegio-lospinos")).toBe(false);
    expect(permisoQr(d, null, "colegio-lospinos")).toBe(false);
    expect(permisoQr(d, "nadie", "colegio-lospinos")).toBe(false);
  });
  it("textoQr devuelve el texto firmado o 403/401", async () => {
    const db = nuevaDb();
    const r = await textoQr({ colegioId: "colegio-lospinos" }, "usr-admin-1", ahora, db);
    expect(r.texto).toMatch(/^kidsgo:1:colegio-lospinos:1:/);
    expect(r.texto).not.toContain("kg-");
    await expect(textoQr({ colegioId: "colegio-lospinos" }, "usr-fam-1-1", ahora, db)).rejects.toMatchObject({ status: 403 });
    await expect(textoQr({ colegioId: "colegio-lospinos" }, null, ahora, db)).rejects.toMatchObject({ status: 401 });
  });
});

describe("reiniciar", () => {
  it("con el código bueno guarda un seed nuevo, aun con conflicto", async () => {
    const db = nuevaDb();
    db.doc!.data.mensajes = [];
    let n = 0;
    db.antesDeGuardar = () => {
      if (n++ === 0) db.doc = { ...db.doc!, version: db.doc!.version + 1 };
    };
    await expect(reiniciar({ codigo: "codigo-bueno" }, db, async () => {})).resolves.toEqual({ ok: true });
    expect(db.doc!.data.mensajes.length).toBeGreaterThan(0);
  });
  it("con uno malo: 403 tras esperar 500 ms y sin guardar", async () => {
    const db = nuevaDb();
    const esperas: number[] = [];
    for (const codigo of ["malo", "", undefined, 5]) {
      await expect(reiniciar({ codigo }, db, async (ms) => void esperas.push(ms))).rejects.toMatchObject({ status: 403 });
    }
    expect(esperas).toEqual([500, 500, 500, 500]);
    expect(db.guardados).toBe(0);
  });
});

describe("sesión", () => {
  it("modo demo: solo cuentas del seed", async () => {
    const db = nuevaDb();
    expect((await iniciarSesion({ modo: "demo", usuarioId: "usr-fam-1-1" }, ahora, db)).usuarioId).toBe("usr-fam-1-1");
    await expect(iniciarSesion({ modo: "demo", usuarioId: "usr-fam-nueva" }, ahora, db)).rejects.toMatchObject({ status: 403 });
  });
  it("modo clave: demo1234 sirve en las cuentas del seed, y el error es genérico", async () => {
    const db = nuevaDb();
    const u = db.doc!.data.usuarios.find((x) => x.id === "usr-fam-1-1")!;
    expect((await iniciarSesion({ modo: "clave", email: u.email.toUpperCase(), password: "demo1234" }, ahora, db)).usuarioId).toBe(u.id);
    const a = await iniciarSesion({ modo: "clave", email: u.email, password: "mala" }, ahora, db).catch((e) => e);
    const b = await iniciarSesion({ modo: "clave", email: "nadie@x.com", password: "mala" }, ahora, db).catch((e) => e);
    expect([a.status, a.message]).toEqual([b.status, b.message]);
    expect(a.status).toBe(401);
  });
  it("no se puede entrar en modo demo con una cuenta registrada", async () => {
    const db = nuevaDb();
    const s = await registrar(REGISTRO, ahora, db);
    await expect(iniciarSesion({ modo: "demo", usuarioId: s.usuarioId }, ahora, db)).rejects.toMatchObject({ status: 403 });
    expect((await cuentasDeLaDemo(ahora, db)).some((c) => c.usuarioId === s.usuarioId)).toBe(false);
  });
});

const REGISTRO = {
  nombre: "Ana Prueba Gil",
  email: "Ana@Ejemplo.com",
  password: "secreta123",
  municipioId: "collado-villalba",
  colegioId: "colegio-lospinos",
  barrio: "Los Valles",
  hijos: [{ nombre: "Leo", curso: "1º Primaria" }],
  horarios: { lun: { entrada: "09:00", salida: "16:00" }, mar: null, mie: null, jue: null, vie: null },
  coche: { tiene: true, plazasLibres: 2 },
  casa: { lat: 40.63, lng: -4.0 },
};

describe("registro", () => {
  it("crea familia y usuario con la clave hasheada y devuelve token", async () => {
    const db = nuevaDb();
    const r = await registrar(REGISTRO, ahora, db);
    const u = db.doc!.data.usuarios.find((x) => x.id === r.usuarioId)!;
    expect(u.email).toBe("ana@ejemplo.com");
    expect(u.password).not.toContain("secreta123");
    expect(await comprobarClave("secreta123", u.password)).toBe(true);
    expect(db.doc!.data.familias.find((f) => f.id === u.familiaId)!.estado).toBe("sin_solicitud");
    expect(r.token).toContain(".");
  });
  it("email repetido: 409", async () => {
    const db = nuevaDb();
    await registrar(REGISTRO, ahora, db);
    await expect(registrar({ ...REGISTRO, email: "ana@ejemplo.com" }, ahora, db)).rejects.toMatchObject({ status: 409, codigo: "email_duplicado" });
  });
  it("valida todos los campos: 400", () => {
    const d = crearSeed();
    const malos: Record<string, unknown>[] = [
      { nombre: "" }, { nombre: "x".repeat(81) }, { email: "sin-arroba" }, { password: "abc" }, { password: "1234567" }, { nombre: "Ana\u202eX" }, { barrio: "a\nb" }, { colegioId: "inventado" }, { municipioId: "las-rozas" },
      { hijos: [] }, { hijos: Array(6).fill({ nombre: "A", curso: "1º Primaria" }) }, { hijos: [{ nombre: "x".repeat(41), curso: "1º Primaria" }] }, { hijos: [{ nombre: "A", curso: "Doctorado" }] },
      { horarios: { lun: { entrada: "9:00", salida: "16:00" } } }, { horarios: { lun: { entrada: "17:00", salida: "16:00" } } }, { horarios: { lun: null } },
      { coche: { tiene: "si", plazasLibres: 1 } }, { coche: { tiene: true, plazasLibres: 99 } },
      { casa: { lat: 200, lng: 0 } }, { casa: { lat: NaN, lng: 0 } }, { casa: null },
    ];
    for (const m of malos) {
      const e = (() => { try { validarRegistro({ ...REGISTRO, ...m }, d); } catch (x) { return x; } })();
      expect(e, JSON.stringify(m)).toBeInstanceOf(ErrorHttp);
      expect((e as ErrorHttp).status).toBe(400);
    }
    expect(() => validarRegistro(REGISTRO, d)).not.toThrow();
  });
});

describe("límites", () => {
  it("la demo se llena a las MAX_FAMILIAS_REGISTRADAS familias registradas", async () => {
    const db = nuevaDb();
    const base = db.doc!.data;
    const extra = Array.from({ length: MAX_FAMILIAS_REGISTRADAS }, (_, i) => ({ ...base.familias[0], id: `fam-reg-${i}` }));
    expect(extra.every((f) => !datosDelSeed().familias.has(f.id))).toBe(true);
    db.doc = { ...db.doc!, data: { ...base, familias: [...base.familias, ...extra.slice(1)] } };
    await expect(registrar(REGISTRO, ahora, db)).resolves.toHaveProperty("token"); // la 200
    await expect(registrar({ ...REGISTRO, email: "otra@ejemplo.com" }, ahora, db)).rejects.toMatchObject({ status: 409, message: "La demo está llena.", codigo: "demo_llena" });
  });
});

describe("estado", () => {
  it("sin token: vista sin sesión; con token: la del usuario; token de usuario borrado: usuarioId null", async () => {
    const db = nuevaDb();
    const sin = await estadoParaCliente(null, null, ahora, db);
    expect(sin).toMatchObject({ usuarioId: null, version: 1 });
    const con = await estadoParaCliente(crearToken("usr-fam-1-1"), null, ahora, db);
    expect("vista" in con && con.vista.grupos.length).toBeGreaterThan(0);
    const roto = await estadoParaCliente("basura", null, ahora, db);
    expect(roto).toMatchObject({ usuarioId: null });
    const fantasma = await estadoParaCliente(crearToken("usr-fantasma"), null, ahora, db);
    expect(fantasma).toMatchObject({ usuarioId: null });
  });
  it("sinCambios si la versión coincide", async () => {
    const db = nuevaDb();
    expect(await estadoParaCliente(null, 1, ahora, db)).toEqual({ sinCambios: true });
    expect(await estadoParaCliente(null, 0, ahora, db)).toHaveProperty("vista");
    expect(await estadoParaCliente(crearToken("usr-fam-1-1"), 1, ahora, db)).toEqual({ sinCambios: true });
  });
  it("con un token que no verifica nunca devuelve sinCambios", async () => {
    const db = nuevaDb();
    expect(await estadoParaCliente("basura", 1, ahora, db)).toMatchObject({ usuarioId: null, version: 1 });
    const caducado = crearToken("usr-fam-1-1", ahora.getTime() - 8 * 24 * 3600_000);
    expect(await estadoParaCliente(caducado, 1, ahora, db)).toMatchObject({ usuarioId: null });
  });
});
