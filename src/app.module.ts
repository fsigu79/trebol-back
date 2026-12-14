import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { validateEnv, type Env } from './config/env.js';
import { DatabaseModule } from './shared/infrastructure/database/database.module.js';
import { DomainExceptionFilter } from './shared/infrastructure/http/domain-exception.filter.js';
import { HealthModule } from './shared/infrastructure/http/health.module.js';
import { RateLimitModule } from './shared/infrastructure/http/rate-limit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { ProductOptionsModule } from './modules/product-options/product-options.module.js';
import { PermissionsModule } from './modules/permissions/permissions.module.js';
import { RolesModule } from './modules/roles/roles.module.js';
import { SiteContentModule } from './modules/site-content/site-content.module.js';
import { QuoteRequestsModule } from './modules/quote-requests/quote-requests.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    DatabaseModule,
    // El orden importa: los guards globales corren en el orden en que se importan.
    // 1) autenticación (401), 2) autorización por permisos (403), 3) límite de peticiones.
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        session: {
          idleTtl: config.get('SESSION_IDLE_TTL', { infer: true }),
          absoluteTtl: config.get('SESSION_ABSOLUTE_TTL', { infer: true }),
          // Strict: la cookie no viaja en ninguna petición que empiece en otro sitio.
          cookie: { sameSite: 'strict' },
          trustedOrigins: config.get('ADMIN_ORIGINS', { infer: true }),
          metadata: (request) => ({
            userAgent: String(request.headers['user-agent'] ?? '').slice(0, 300),
            ip: request.ip,
          }),
        },
      }),
    }),
    AuthorizationModule.forRoot(),
    RateLimitModule,
    HealthModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    SiteContentModule,
    CategoriesModule,
    ProductOptionsModule,
    ProductsModule,
    QuoteRequestsModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: DomainExceptionFilter }],
})
export class AppModule {}
