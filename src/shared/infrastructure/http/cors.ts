/** Hosts de esta máquina y de la red local (192.168.x.x, 10.x.x.x, 172.16-31.x.x). */
const LOCAL_HOST =
  /^(localhost|127(?:\.\d{1,3}){3}|\[::1\]|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/;

/** `http://localhost:4200/` → `http://localhost:4200` (el navegador envía el Origin sin / final). */
export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '').toLowerCase();
}

/**
 * Decide si un Origin puede llamar a la API.
 * - Sin Origin (curl, Postman, misma página): permitido; CORS solo aplica a navegadores.
 * - Los de `CORS_ORIGINS`: siempre.
 * - En desarrollo, además, cualquier puerto de esta máquina o de la red local,
 *   para abrir los fronts como 127.0.0.1, por IP o desde el celular sin tocar el .env.
 */
export function isAllowedOrigin(
  origin: string | undefined,
  allowed: readonly string[],
  development: boolean,
): boolean {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (allowed.some((o) => normalizeOrigin(o) === normalized)) return true;
  if (!development) return false;
  try {
    const url = new URL(normalized);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      LOCAL_HOST.test(url.hostname)
    );
  } catch {
    return false;
  }
}
