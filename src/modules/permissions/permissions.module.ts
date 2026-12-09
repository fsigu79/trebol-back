import { Module } from '@nestjs/common';
import { ListPermissionsUseCase } from './application/list-permissions.use-case.js';
import { PERMISSION_REPOSITORY } from './domain/permission.js';
import { DrizzlePermissionRepository } from './infrastructure/drizzle-permission.repository.js';
import { PermissionsController } from './infrastructure/permissions.controller.js';

@Module({
  controllers: [PermissionsController],
  providers: [
    ListPermissionsUseCase,
    { provide: PERMISSION_REPOSITORY, useClass: DrizzlePermissionRepository },
  ],
})
export class PermissionsModule {}
