import {
  type INestApplication,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import type { Env } from './config/env.js';
import { isAllowedOrigin } from './shared/infrastructure/http/cors.js';

/**
 * Configuración HTTP común de la app. La usan main.ts y los tests e2e,
 * para que los tests prueben exactamente lo mismo que corre en producción.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.use(helmet());
  const allowed = config.get('CORS_ORIGINS', { infer: true });
  const development = config.get('NODE_ENV', { infer: true }) !== 'production';
  app.enableCors({
    origin: (
      origin: string | undefined,
      done: (error: Error | null, allow?: boolean) => void,
    ) =>
      done(null, isAllowedOrigin(origin, allowed, development)),
    credentials: true,
  });
  // /health y /media/* (imágenes públicas) quedan fuera del prefijo /api.
  app.setGlobalPrefix('api', { exclude: ['health', 'media/*key'] });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
}
