import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Env } from '../../../config/env.js';

/**
 * Conexión a PostgreSQL con Drizzle. El esquema (schema.ts) se aplica como paso
 * aparte (`npm run db:push`), no al arrancar.
 */
@Module({
  imports: [
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        drizzle,
        connection: {
          connectionString: config.get('DATABASE_URL', { infer: true }),
          max: 10,
        },
      }),
    }),
  ],
})
export class DatabaseModule {}
