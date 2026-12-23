import { z } from 'zod';

/** Environment variables, validated at startup: the app won't start if any is missing or invalid. */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // Admin session: ends after this much inactivity, and always once the absolute TTL is reached.
  SESSION_IDLE_TTL: z.string().default('2h'),
  SESSION_ABSOLUTE_TTL: z.string().default('12h'),
  // Admin origins (comma-separated) allowed to use the session cookie and send
  // POST/PUT/PATCH/DELETE from another origin. In production, with the admin on the same domain
  // as the API (/api), leave it empty.
  ADMIN_ORIGINS: z
    .string()
    .default('http://localhost:4201')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  // Behind a proxy (nginx, load balancer): how many proxy hops to trust when reading the real
  // client IP from X-Forwarded-For. 0 = no proxy. Without this, every user shares the proxy's
  // IP and per-IP limits are useless.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  // Public URL of this API (without /api): used to build the URLs of uploaded images.
  APP_URL: z
    .url()
    .default('http://localhost:3000')
    .transform((url) => url.replace(/\/+$/, '')),
  // Folder where uploaded files are stored (relative to the startup directory).
  STORAGE_ROOT: z.string().min(1).default('storage'),
  // Origins allowed for CORS, comma-separated (trebol-web, admin-web).
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:4200,http://localhost:4201')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  // Encrypts the settings kept in the database (SMTP server, user and password). At least 32
  // characters; generate one with:
  //   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
  // Changing it makes the saved SMTP settings unreadable: they have to be entered again.
  // Without it the app starts, but email settings can't be saved and no email is sent.
  SETTINGS_ENCRYPTION_KEY: z.string().min(32).optional(),
  // Admin panel URL, for the links in notification emails (e.g. https://admin.example.com).
  // Without it the emails carry no link.
  ADMIN_URL: z
    .url()
    .optional()
    .transform((url) => url?.replace(/\/+$/, '')),
  // Quote form submissions per IP every 10 minutes (POST /quote-requests).
  QUOTE_REQUESTS_RATE_LIMIT: z.coerce.number().int().positive().default(5),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  return result.data;
}
