import { describe, expect, it, vi } from "vitest";
import { crearSeed } from "@/data/seed";
import { firmarQr, SinContextoSeguro, verificarQr } from "./qr";

const { colegios } = crearSeed();
const [a, b] = colegios;

describe("qr", () => {
  it("un QR válido de su colegio es ok", async () => {
    const r = await verificarQr(await firmarQr(a), colegios, a.id);
    expect(r).toEqual({ ok: true, colegio: a });
  });
  it("firma manipulada", async () => {
    const qr = await firmarQr(a);
    const mal = qr.slice(0, -2) + (qr.endsWith("A") ? "BB" : "AA");
    expect(await verificarQr(mal, colegios, a.id)).toEqual({ ok: false, motivo: "firma" });
  });
  it("QR de otro colegio", async () => {
    expect(await verificarQr(await firmarQr(b), colegios, a.id)).toEqual({ ok: false, motivo: "otro_colegio" });
  });
  it("QR anterior tras regenerar es caducado", async () => {
    const viejo = await firmarQr(a);
    const nuevos = colegios.map((c) => (c.id === a.id ? { ...c, qrVersion: c.qrVersion + 1 } : c));
    expect(await verificarQr(viejo, nuevos, a.id)).toEqual({ ok: false, motivo: "caducado" });
  });
  it("versión alterada con firma vieja es firma inválida", async () => {
    const partes = (await firmarQr(a)).split(":");
    partes[3] = "2";
    expect(await verificarQr(partes.join(":"), colegios, a.id)).toEqual({ ok: false, motivo: "firma" });
  });
  it("la versión debe ser solo dígitos", async () => {
    const partes = (await firmarQr(a)).split(":");
    partes[3] = "1e0";
    expect(await verificarQr(partes.join(":"), colegios, a.id)).toEqual({ ok: false, motivo: "formato" });
  });
  it("sin crypto.subtle lanza SinContextoSeguro", async () => {
    vi.stubGlobal("crypto", {});
    await expect(firmarQr(a)).rejects.toBeInstanceOf(SinContextoSeguro);
    vi.unstubAllGlobals();
  });
  it("texto basura es formato; colegio inexistente es desconocido", async () => {
    expect(await verificarQr("hola", colegios, a.id)).toEqual({ ok: false, motivo: "formato" });
    expect(await verificarQr("kidsgo:1:nadie:1:xx", colegios, a.id)).toEqual({ ok: false, motivo: "colegio_desconocido" });
  });
});
