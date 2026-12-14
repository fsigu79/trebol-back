import { z } from 'zod';

/** Variables de entorno, validadas al arrancar: la app no inicia si falta alguna o es inválida. */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // Sesión del admin: se cierra tras este tiempo sin actividad, y siempre al cumplir la absoluta.
  SESSION_IDLE_TTL: z.string().default('2h'),
  SESSION_ABSOLUTE_TTL: z.string().default('12h'),
  // Orígenes del admin (separados por coma) que pueden usar la cookie de sesión y hacer
  // POST/PUT/PATCH/DELETE desde otro origen. En producción, con el admin en el mismo dominio
  // que la API (/api), se deja vacío.
  ADMIN_ORIGINS: z
    .string()
    .default('http://localhost:4201')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  // Detrás de un proxy (nginx, balanceador): cuántos saltos de proxy creer para leer la IP real
  // del cliente en X-Forwarded-For. 0 = sin proxy. Sin esto, todos los usuarios comparten la IP
  // del proxy y los límites por IP no sirven.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  // URL pública de esta API (sin /api): con ella se arman las URLs de las imágenes subidas.
  APP_URL: z
    .url()
    .default('http://localhost:3000')
    .transform((url) => url.replace(/\/+$/, '')),
  // Carpeta donde se guardan los archivos subidos (relativa al directorio de arranque).
  STORAGE_ROOT: z.string().min(1).default('storage'),
  // Orígenes permitidos para CORS, separados por coma (trebol-web, admin-web).
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:4200,http://localhost:4201')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  // Envíos del formulario de cotización por IP cada 10 minutos (POST /quote-requests).
  QUOTE_REQUESTS_RATE_LIMIT: z.coerce.number().int().positive().default(5),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Variables de entorno inválidas:\n${issues}`);
  }
  return result.data;
}
