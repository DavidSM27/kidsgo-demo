// Las fechas ("hoy", franjas horarias) se calculan con la hora local del servidor: que sea la de España y no la UTC de Vercel.
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") process.env.TZ = "Europe/Madrid";
}
