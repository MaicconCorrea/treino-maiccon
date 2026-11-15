// Endereço público do app (https://host) para montar links de volta (Strava, Supabase).
// Fora da Vercel (servidor próprio, Next "standalone" atrás do Caddy) o request.url vem com o endereço interno
// (https://0.0.0.0:3000), então: APP_URL manda; sem ele, o host que o proxy repassou; por último, o request.url.
export function origemPublica(request: Request): string {
  const fixo = (process.env.APP_URL || "").trim().replace(/\/$/, "");
  if (fixo) return fixo;
  const h = request.headers;
  const host = (h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim();
  const proto = (h.get("x-forwarded-proto") || "https").split(",")[0].trim();
  if (host && !/^(0\.0\.0\.0|localhost|127\.0\.0\.1)(:|$)/.test(host)) return `${proto}://${host}`;
  return new URL(request.url).origin;
}
