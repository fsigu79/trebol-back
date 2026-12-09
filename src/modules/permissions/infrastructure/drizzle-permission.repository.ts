import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { permissions } from '../../../shared/infrastructure/database/schema.js';
import type { Permission, PermissionRepository } from '../domain/permission.js';

@Injectable()
export class DrizzlePermissionRepository implements PermissionRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  findAll(): Promise<Permission[]> {
    return this.db
      .select()
      .from(permissions)
      .orderBy(asc(permissions.module), asc(permissions.code));
  }
}
