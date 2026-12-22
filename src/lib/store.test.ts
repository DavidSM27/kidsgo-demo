import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearSeed } from "@/data/seed";
import { vistaPara } from "@/server/vista";
import { iniciarSondeo, useStore } from "./store";

const DM = "dm:fam-1-1:fam-1-10";
const USUARIO = "usr-fam-1-1";
const seed = crearSeed();
const vista = (u: string | null = USUARIO) => vistaPara(seed, u);

type Llamada = { url: string; metodo: string; auth: string | null; cuerpo: unknown };
let llamadas: Llamada[];
let rutas: Record<string, (c: Llamada) => { status?: number; json: unknown } | Error>;

const json = (j: unknown, status = 200) => ({ status, json: j });
const estado = (version: number, u: string | null = USUARIO) => json({ version, vista: vista(u), usuarioId: u });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-03-02T10:00:00Z"));
  llamadas = [];
  rutas = {};
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const h = (init.headers ?? {}) as Record<string, string>;
    const c: Llamada = { url, metodo: init.method ?? "GET", auth: h.Authorization ?? null, cuerpo: init.body ? JSON.parse(init.body as string) : undefined };
    llamadas.push(c);
    const r = rutas[url.split("?")[0]]?.(c) ?? json({ error: "sin ruta" }, 500);
    if (r instanceof Error) throw r;
    return { ok: (r.status ?? 200) < 400, status: r.status ?? 200, json: async () => r.json };
  });
  useStore.getState().salir();
  useStore.setState({ vista: null, version: 0, cargado: false, sinConexion: false });
});
afterEach(() => {
  useStore.getState().salir();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Inicia sesión con el servidor simulado: queda token y vista cargada (versión 5). */
async function entrar() {
  rutas["/api/sesion"] = () => json({ token: "tok", usuarioId: USUARIO });
  rutas["/api/estado"] = () => estado(5);
  expect((await useStore.getState().entrarComo(USUARIO)).error).toBeUndefined();
  llamadas.length = 0;
}

describe("sincronizar", () => {
  it("aplica la vista, la versión y el usuario", async () => {
    rutas["/api/estado"] = () => estado(3);
    await useStore.getState().sincronizar();
    const s = useStore.getState();
    expect(s).toMatchObject({ version: 3, cargado: true, sinConexion: false });
    expect(s.vista?.familias.length).toBeGreaterThan(0);
  });

  it("sinCambios: pregunta con ?v= y no toca la vista", async () => {
    await entrar();
    const antes = useStore.getState().vista;
    rutas["/api/estado"] = () => json({ sinCambios: true });
    vi.advanceTimersByTime(3000);
    await useStore.getState().sincronizar();
    expect(llamadas[0]).toMatchObject({ url: "/api/estado?v=5", auth: "Bearer tok" });
    expect(useStore.getState().vista).toBe(antes);
  });

  it("lectura completa (sin ?v=) si se fuerza o pasan 60 s desde la última", async () => {
    await entrar();
    rutas["/api/estado"] = () => json({ sinCambios: true });
    await useStore.getState().sincronizar();
    expect(llamadas.at(-1)!.url).toBe("/api/estado?v=5");
    await useStore.getState().sincronizar(true);
    expect(llamadas.at(-1)!.url).toBe("/api/estado");
    vi.advanceTimersByTime(59_000);
    await useStore.getState().sincronizar();
    expect(llamadas.at(-1)!.url).toBe("/api/estado?v=5");
    vi.advanceTimersByTime(2_000);
    rutas["/api/estado"] = () => estado(5);
    await useStore.getState().sincronizar();
    expect(llamadas.at(-1)!.url).toBe("/api/estado");
  });

  it("con token y usuarioId null: borra el token y cierra la sesión", async () => {
    await entrar();
    rutas["/api/estado"] = () => estado(9, null);
    await useStore.getState().sincronizar(true);
    expect(useStore.getState()).toMatchObject({ usuarioId: null, cargado: true });
    await useStore.getState().sincronizar(true);
    expect(llamadas.at(-1)!.auth).toBeNull(); // ya sin token
  });

  it("fallo de red: sinConexion, sin romper nada; se recupera solo", async () => {
    await entrar();
    rutas["/api/estado"] = () => new TypeError("fetch failed");
    await useStore.getState().sincronizar(true);
    expect(useStore.getState()).toMatchObject({ sinConexion: true, cargado: true, usuarioId: USUARIO });
    rutas["/api/estado"] = () => estado(6);
    await useStore.getState().sincronizar(true);
    expect(useStore.getState()).toMatchObject({ sinConexion: false, version: 6 });
  });

  it("nunca dos peticiones a la vez", async () => {
    let n = 0;
    rutas["/api/estado"] = () => (n++, estado(1));
    await Promise.all([useStore.getState().sincronizar(), useStore.getState().sincronizar(), useStore.getState().sincronizar()]);
    expect(n).toBe(1);
  });
});

describe("acciones", () => {
  it("aplican la vista y la versión devueltas y devuelven el resultado", async () => {
    await entrar();
    rutas["/api/accion"] = () => json({ resultado: { grupoNombre: "G" }, version: 6, vista: vista() });
    const r = await useStore.getState().responderSolicitud("s1", true);
    expect(r).toEqual({ grupoNombre: "G" });
    expect(useStore.getState().version).toBe(6);
    expect(llamadas[0]).toMatchObject({ url: "/api/accion", metodo: "POST", auth: "Bearer tok", cuerpo: { tipo: "responderSolicitud", args: { solicitudId: "s1", aceptar: true } } });
  });

  it("un error HTTP se traduce a { error } y no toca el estado", async () => {
    await entrar();
    const antes = useStore.getState().vista;
    rutas["/api/accion"] = () => json({ error: "Ya no procede." }, 409);
    expect(await useStore.getState().aprobarFamilia("f")).toEqual({ error: "Ya no procede." });
    expect(useStore.getState().vista).toBe(antes);
  });

  it("sin red: error legible", async () => {
    await entrar();
    rutas["/api/accion"] = () => new TypeError("fetch failed");
    expect((await useStore.getState().aprobarFamilia("f")).error).toMatch(/conexión/);
  });

  it("una lectura anterior a la de la acción no la pisa", async () => {
    await entrar();
    rutas["/api/accion"] = () => json({ resultado: {}, version: 8, vista: vista() });
    await useStore.getState().marcarLlegada("t");
    rutas["/api/estado"] = () => estado(7);
    await useStore.getState().sincronizar(true);
    expect(useStore.getState().version).toBe(8);
  });
});

describe("respuestas simuladas", () => {
  const respuestas = () => llamadas.filter((c) => (c.cuerpo as { tipo?: string } | undefined)?.tipo === "respuestaSimulada");
  beforeEach(async () => {
    await entrar();
    rutas["/api/accion"] = () => json({ resultado: { respondera: { usuarioId: "usr-fam-1-10", nombre: "Diego Torres" } }, version: 6, vista: vista() });
  });

  it("si el servidor dice que nadie responderá: ni indicador ni petición", async () => {
    rutas["/api/accion"] = () => json({ resultado: { respondera: null }, version: 6, vista: vista() });
    await useStore.getState().enviarMensaje(DM, "hola");
    expect(useStore.getState().escribiendo[DM]).toBeUndefined();
    await vi.advanceTimersByTimeAsync(5000);
    expect(respuestas()).toHaveLength(0);
  });

  it("enviar y esperar 1,5-3 s: pide la respuesta y quita 'escribiendo'", async () => {
    expect((await useStore.getState().enviarMensaje(DM, "hola")).error).toBeUndefined();
    expect(useStore.getState().escribiendo[DM]).toBeTruthy();
    expect(respuestas()).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(3100);
    expect(respuestas()).toHaveLength(1);
    expect(respuestas()[0].cuerpo).toEqual({ tipo: "respuestaSimulada", args: { conversacionId: DM } });
    expect(useStore.getState().escribiendo[DM]).toBeUndefined();
  });

  it("dos mensajes seguidos: una sola respuesta", async () => {
    await useStore.getState().enviarMensaje(DM, "uno");
    await vi.advanceTimersByTimeAsync(1000);
    await useStore.getState().enviarMensaje(DM, "dos");
    await vi.advanceTimersByTimeAsync(1000);
    expect(respuestas()).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(3100);
    expect(respuestas()).toHaveLength(1);
  });

  it("si el envío falla no se programa nada", async () => {
    rutas["/api/accion"] = () => json({ error: "No tienes acceso a esta conversación." }, 403);
    expect((await useStore.getState().enviarMensaje(DM, "hola")).error).toBeTruthy();
    await vi.advanceTimersByTimeAsync(5000);
    expect(respuestas()).toHaveLength(0);
    expect(useStore.getState().escribiendo[DM]).toBeUndefined();
  });

  it("salir cancela la respuesta pendiente", async () => {
    await useStore.getState().enviarMensaje(DM, "hola");
    useStore.getState().salir();
    await vi.advanceTimersByTimeAsync(5000);
    expect(respuestas()).toHaveLength(0);
    expect(useStore.getState().escribiendo[DM]).toBeUndefined();
  });
});

describe("red y sesión", () => {
  it("cada petición lleva un timeout (AbortSignal) y un timeout cuenta como sin conexión", async () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal("fetch", async (_u: string, init: RequestInit) => {
      signal = init.signal as AbortSignal;
      throw new DOMException("timeout", "TimeoutError");
    });
    await useStore.getState().sincronizar();
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(useStore.getState().sinConexion).toBe(true);
  });

  it("un 5xx marca servidorCaido; la red caída, no", async () => {
    rutas["/api/estado"] = () => json({ error: "Error del servidor." }, 500);
    await useStore.getState().sincronizar();
    expect(useStore.getState()).toMatchObject({ sinConexion: true, servidorCaido: true });
    rutas["/api/estado"] = () => new TypeError("fetch failed");
    await useStore.getState().sincronizar(true);
    expect(useStore.getState()).toMatchObject({ sinConexion: true, servidorCaido: false });
  });

  it("una respuesta que llega tras salir (otra generación) se descarta", async () => {
    await entrar();
    let soltar!: () => void;
    const espera = new Promise<void>((r) => (soltar = r));
    vi.stubGlobal("fetch", async () => {
      await espera;
      return { ok: true, status: 200, json: async () => ({ version: 50, vista: vista(), usuarioId: USUARIO }) };
    });
    const p = useStore.getState().sincronizar(true);
    useStore.getState().salir();
    soltar();
    await p;
    expect(useStore.getState()).toMatchObject({ usuarioId: null, version: 0 });
  });

  it("una acción con versión menor que la actual no se aplica", async () => {
    await entrar();
    const antes = useStore.getState().vista;
    rutas["/api/accion"] = () => json({ resultado: {}, version: 4, vista: vista() });
    await useStore.getState().marcarLlegada("t");
    expect(useStore.getState().version).toBe(5);
    expect(useStore.getState().vista).toBe(antes);
  });

  it("un 401 en una acción cierra la sesión y deja el aviso de sesión terminada", async () => {
    await entrar();
    rutas["/api/accion"] = () => json({ error: "La sesión ya no es válida." }, 401);
    rutas["/api/estado"] = () => estado(7, null);
    expect(await useStore.getState().aprobarFamilia("f")).toEqual({ error: "La sesión ya no es válida." });
    await vi.advanceTimersByTimeAsync(0);
    await useStore.getState().sincronizar(); // espera a la lectura que lanzó el 401
    expect(useStore.getState()).toMatchObject({ usuarioId: null, sesionTerminada: true });
  });

  it("un 401 al pedir el QR también cierra la sesión", async () => {
    await entrar();
    rutas["/api/qr"] = () => json({ error: "Inicia sesión para continuar." }, 401);
    rutas["/api/estado"] = () => estado(7, null);
    expect((await useStore.getState().textoQr("c")).error).toBeTruthy();
    await useStore.getState().sincronizar();
    expect(useStore.getState().usuarioId).toBeNull();
  });

  it("el registro traduce los códigos del servidor, no el texto", async () => {
    rutas["/api/registro"] = () => json({ error: "lo que sea", codigo: "email_duplicado" }, 409);
    expect(await useStore.getState().registrarFamilia({} as never)).toMatchObject({ ok: false, error: "email_duplicado" });
    rutas["/api/registro"] = () => json({ error: "otro texto", codigo: "demo_llena" }, 409);
    expect(await useStore.getState().registrarFamilia({} as never)).toMatchObject({ ok: false, error: "demo_llena" });
    rutas["/api/registro"] = () => json({ error: "Ya existe una cuenta con este email." }, 409); // sin código: no se adivina por el texto
    expect(await useStore.getState().registrarFamilia({} as never)).toMatchObject({ ok: false, error: "otro" });
  });

  it("reiniciarDemo, si sale bien, llama a salir (token y sesión fuera)", async () => {
    await entrar();
    rutas["/api/reiniciar"] = () => json({ ok: true });
    expect(await useStore.getState().reiniciarDemo("x")).toEqual({});
    expect(useStore.getState().usuarioId).toBeNull();
    rutas["/api/estado"] = () => estado(1, null);
    await useStore.getState().sincronizar(true);
    expect(llamadas.at(-1)!.auth).toBeNull();
    rutas["/api/reiniciar"] = () => json({ error: "Código incorrecto." }, 403);
    expect(await useStore.getState().reiniciarDemo("mal")).toEqual({ error: "Código incorrecto." });
  });

  it("sincronizar(true) espera a la petición en vuelo y hace la suya después", async () => {
    let soltar!: () => void;
    const espera = new Promise<void>((r) => (soltar = r));
    const orden: string[] = [];
    let n = 0;
    vi.stubGlobal("fetch", async () => {
      const mia = ++n;
      orden.push(`inicio${mia}`);
      if (mia === 1) await espera;
      orden.push(`fin${mia}`);
      return { ok: true, status: 200, json: async () => ({ version: mia, vista: vista(), usuarioId: USUARIO }) };
    });
    const a = useStore.getState().sincronizar();
    const b = useStore.getState().sincronizar(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(orden).toEqual(["inicio1"]); // la segunda no ha empezado
    soltar();
    await Promise.all([a, b]);
    expect(orden).toEqual(["inicio1", "fin1", "inicio2", "fin2"]);
  });
});

describe("sondeo", () => {
  const preparar = () => {
    const docOyentes: Record<string, () => void> = {};
    const winOyentes: Record<string, () => void> = {};
    const doc = { visibilityState: "visible", addEventListener: vi.fn((e: string, f: () => void) => (docOyentes[e] = f)), removeEventListener: vi.fn() };
    vi.stubGlobal("document", doc);
    vi.stubGlobal("window", { addEventListener: vi.fn((e: string, f: () => void) => (winOyentes[e] = f)), removeEventListener: vi.fn() });
    return { doc, docOyentes, winOyentes };
  };

  it("cada 3 s con la pestaña visible, cada 15 s oculta; se para al limpiar", async () => {
    const { doc, docOyentes } = preparar();
    rutas["/api/estado"] = () => estado(1);
    const parar = iniciarSondeo();
    await vi.advanceTimersByTimeAsync(0);
    expect(llamadas).toHaveLength(1);
    rutas["/api/estado"] = () => json({ sinCambios: true });
    await vi.advanceTimersByTimeAsync(3000);
    await vi.advanceTimersByTimeAsync(3000);
    expect(llamadas).toHaveLength(3);
    doc.visibilityState = "hidden";
    docOyentes.visibilitychange();
    await vi.advanceTimersByTimeAsync(14_000);
    expect(llamadas).toHaveLength(3); // oculta: más despacio
    await vi.advanceTimersByTimeAsync(1_000);
    expect(llamadas).toHaveLength(4); // a los 15 s sí sondea
    parar();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(llamadas).toHaveLength(4);
  });

  it("visibilitychange (al volver) y online disparan una lectura inmediata", async () => {
    const { doc, docOyentes, winOyentes } = preparar();
    rutas["/api/estado"] = () => estado(1);
    const parar = iniciarSondeo();
    await vi.advanceTimersByTimeAsync(0);
    rutas["/api/estado"] = () => json({ sinCambios: true });
    expect(llamadas).toHaveLength(1);
    doc.visibilityState = "hidden";
    docOyentes.visibilitychange();
    doc.visibilityState = "visible";
    docOyentes.visibilitychange();
    await vi.advanceTimersByTimeAsync(0);
    expect(llamadas).toHaveLength(2);
    winOyentes.online();
    await vi.advanceTimersByTimeAsync(0);
    expect(llamadas).toHaveLength(3);
    parar();
  });
});
