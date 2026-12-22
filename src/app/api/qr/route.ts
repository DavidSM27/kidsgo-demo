import { cuerpoJson, responder } from "@/server/http";
import { textoQr } from "@/server/rutas";
import { tokenDeCabecera, verificarToken } from "@/server/sesion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(req: Request) {
  return responder(async () => textoQr(await cuerpoJson(req), verificarToken(tokenDeCabecera(req.headers.get("authorization"))), new Date()));
}
