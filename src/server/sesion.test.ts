import { beforeAll, describe, expect, it } from "vitest";
import { crearToken, DURACION_MS, tokenDeCabecera, verificarToken } from "./sesion";

beforeAll(() => {
  process.env.SESSION_SECRET = "secreto-de-prueba";
});

describe("token de sesión", () => {
  it("un token válido devuelve el usuario", () => {
    expect(verificarToken(crearToken("usr-1"))).toBe("usr-1");
  });
  it("caduca a los 7 días", () => {
    const t = crearToken("usr-1", 1000);
    expect(verificarToken(t, 1000 + DURACION_MS - 1)).toBe("usr-1");
    expect(verificarToken(t, 1000 + DURACION_MS + 1)).toBeNull();
  });
  it("rechaza tokens manipulados", () => {
    const [c, f] = crearToken("usr-1").split(".");
    const otro = Buffer.from(JSON.stringify({ u: "usr-admin-1", exp: Date.now() + 1e9 })).toString("base64url");
    expect(verificarToken(`${otro}.${f}`)).toBeNull();
    expect(verificarToken(`${c}.${f.slice(0, -2)}aa`)).toBeNull();
  });
  it("rechaza un token firmado con otro secreto", () => {
    const t = crearToken("usr-1");
    process.env.SESSION_SECRET = "otro";
    expect(verificarToken(t)).toBeNull();
    process.env.SESSION_SECRET = "secreto-de-prueba";
  });
  it("rechaza formatos malos", () => {
    for (const t of ["", "abc", "a.b.c", ".", "a.", ".b", null, undefined]) expect(verificarToken(t)).toBeNull();
  });
  it("lee la cabecera Bearer", () => {
    expect(tokenDeCabecera("Bearer xyz")).toBe("xyz");
    expect(tokenDeCabecera("Basic xyz")).toBeNull();
    expect(tokenDeCabecera(null)).toBeNull();
  });
});
