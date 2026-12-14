import {
  type INestApplication,
  RequestMethod,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import type { Env } from './config/env.js';
import { isAllowedOrigin } from './shared/infrastructure/http/cors.js';

/** Tamaño máximo de un cuerpo JSON o urlencoded. */
export const BODY_LIMIT = '100kb';

/**
 * Configuración HTTP común de la app. La usan main.ts y los tests e2e,
 * para que los tests prueben exactamente lo mismo que corre en producción.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  const express = app as NestExpressApplication;
  // IP real del cliente detrás de un proxy (para los límites por IP y la sesión). 0 = sin proxy.
  const proxyHops = config.get('TRUST_PROXY_HOPS', { infer: true });
  express.set('trust proxy', proxyHops > 0 ? proxyHops : false);

  app.use(helmet());
  // CSRF: rechaza POST/PUT/PATCH/DELETE que un navegador manda desde otro origen, salvo el admin
  // (ADMIN_ORIGINS). El formulario de cotización de trebol-web es público y no usa la cookie.
  app.enableCsrfProtection({
    trustedOrigins: config.get('ADMIN_ORIGINS', { infer: true }),
    exclude: [{ path: 'quote-requests', method: RequestMethod.POST }],
  });
  // Cuerpos JSON y de formulario: 100 kB como máximo (el límite por defecto de Express, fijado a
  // propósito). Las subidas de imágenes son multipart y las maneja multer con su propio límite.
  // Registrar los parsers aquí hace que Nest no agregue los suyos (mismos nombres).
  express.useBodyParser('json', { limit: BODY_LIMIT });
  express.useBodyParser('urlencoded', { limit: BODY_LIMIT, extended: true });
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
