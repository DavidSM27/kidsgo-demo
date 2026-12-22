import { responder } from "@/server/http";
import { estadoParaCliente } from "@/server/rutas";
import { tokenDeCabecera } from "@/server/sesion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return responder(() => {
    const v = new URL(req.url).searchParams.get("v");
    return estadoParaCliente(tokenDeCabecera(req.headers.get("authorization")), v !== null && /^\d{1,15}$/.test(v) ? Number(v) : null, new Date());
  });
}
