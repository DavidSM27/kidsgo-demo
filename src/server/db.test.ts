import { afterEach, describe, expect, it, vi } from "vitest";
import { dbReal } from "./db";

const cuerpos: Record<string, unknown>[] = [];
function fingir(respuesta: Response = Response.json(null)) {
  vi.stubGlobal("fetch", async (_u: string, init: RequestInit) => {
    cuerpos.push(JSON.parse(init.body as string));
    return respuesta.clone();
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  cuerpos.length = 0;
});

function entorno(doc?: string) {
  vi.stubEnv("SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "k");
  vi.stubEnv("DEMO_DB_SECRET", "s");
  if (doc !== undefined) vi.stubEnv("DEMO_DOC", doc);
  else delete process.env.DEMO_DOC;
}

describe("db: documento por entorno", () => {
  it("sin DEMO_DOC no envía p_doc", async () => {
    entorno();
    fingir();
    await dbReal.versionEstado();
    expect(cuerpos[0]).toEqual({ p_secreto: "s" });
  });
  it("con DEMO_DOC=2 envía p_doc", async () => {
    entorno("2");
    fingir();
    await dbReal.versionEstado();
    expect(cuerpos[0]).toEqual({ p_secreto: "s", p_doc: 2 });
  });
  it("un valor no válido es un error de configuración", async () => {
    entorno("7");
    fingir();
    await expect(dbReal.versionEstado()).rejects.toThrow("DEMO_DOC");
  });
  it("si la RPC no acepta p_doc, avisa de la migración en el log", async () => {
    entorno("2");
    fingir(Response.json({ code: "PGRST202" }, { status: 404 }));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(dbReal.leerEstado()).rejects.toThrow();
    expect(log).toHaveBeenCalledWith(expect.stringContaining("0002_documento_por_entorno.sql"));
    log.mockRestore();
  });
  it("falta una variable: error claro que nombra la variable", async () => {
    entorno();
    vi.stubEnv("DEMO_DB_SECRET", "");
    await expect(dbReal.versionEstado()).rejects.toThrow("DEMO_DB_SECRET");
  });
});
