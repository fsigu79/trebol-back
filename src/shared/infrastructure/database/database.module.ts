import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Env } from '../../../config/env.js';

/**
 * PostgreSQL connection with Drizzle. The schema (schema.ts) is applied as a separate
 * step (`npm run db:push`), not at startup.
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
