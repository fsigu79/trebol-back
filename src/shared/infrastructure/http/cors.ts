/** Hosts of this machine and the local network (192.168.x.x, 10.x.x.x, 172.16-31.x.x). */
const LOCAL_HOST =
  /^(localhost|127(?:\.\d{1,3}){3}|\[::1\]|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/;

/** `http://localhost:4200/` → `http://localhost:4200` (the browser sends the Origin without a trailing /). */
export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '').toLowerCase();
}

/**
 * Decides whether an Origin may call the API.
 * - No Origin (curl, Postman, same page): allowed; CORS only applies to browsers.
 * - Those in `CORS_ORIGINS`: always.
 * - In development, also any port on this machine or the local network,
 *   to open the frontends as 127.0.0.1, by IP or from a phone without touching .env.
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
