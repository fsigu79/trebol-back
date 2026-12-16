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

/** Maximum size of a JSON or urlencoded body. */
export const BODY_LIMIT = '100kb';

/**
 * Shared HTTP configuration of the app. Used by main.ts and the e2e tests,
 * so the tests exercise exactly what runs in production.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  const express = app as NestExpressApplication;
  // Real client IP behind a proxy (for per-IP limits and the session). 0 = no proxy.
  const proxyHops = config.get('TRUST_PROXY_HOPS', { infer: true });
  express.set('trust proxy', proxyHops > 0 ? proxyHops : false);

  app.use(helmet());
  // CSRF: rejects POST/PUT/PATCH/DELETE a browser sends from another origin, except the admin
  // (ADMIN_ORIGINS). The trebol-web quote form is public and doesn't use the cookie.
  app.enableCsrfProtection({
    trustedOrigins: config.get('ADMIN_ORIGINS', { infer: true }),
    exclude: [{ path: 'quote-requests', method: RequestMethod.POST }],
  });
  // JSON and form bodies: 100 kB max (Express's default limit, set on purpose).
  // Image uploads are multipart and handled by multer with its own limit.
  // Registering the parsers here keeps Nest from adding its own (same names).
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
  // /health and /media/* (public images) stay outside the /api prefix.
  app.setGlobalPrefix('api', { exclude: ['health', 'media/*key'] });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
}
