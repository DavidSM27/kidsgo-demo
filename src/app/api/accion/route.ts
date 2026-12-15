import { ejecutarAccion } from "@/server/acciones";
import { cuerpoJson, responder } from "@/server/http";
import { tokenDeCabecera, verificarToken } from "@/server/sesion";
import { vistaPara } from "@/server/vista";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(req: Request) {
  return responder(async () => {
    const usuarioId = verificarToken(tokenDeCabecera(req.headers.get("authorization")));
    const { resultado, version, data } = await ejecutarAccion(await cuerpoJson(req), usuarioId, new Date());
    return { resultado, version, vista: vistaPara(data, usuarioId) };
  });
}
