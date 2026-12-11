import { z } from 'zod';

/** Variables de entorno, validadas al arrancar: la app no inicia si falta alguna o es inválida. */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // HS256 necesita una clave de al menos 32 bytes.
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  JWT_REFRESH_ABSOLUTE_TTL: z.string().default('30d'),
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
  // SOLO DESARROLLO: las peticiones sin token entran como SUPER_ADMIN (ver dev-bypass-auth.provider.ts).
  AUTH_DEV_BYPASS: z.stringbool().default(false),
}).refine((env) => !(env.AUTH_DEV_BYPASS && env.NODE_ENV === 'production'), {
  path: ['AUTH_DEV_BYPASS'],
  message: 'AUTH_DEV_BYPASS no se permite con NODE_ENV=production',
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
