import { Module } from '@nestjs/common';
import {
  CreateRoleUseCase,
  DeleteRoleUseCase,
  GetRoleUseCase,
  ListRolesUseCase,
  SetRolePermissionsUseCase,
  UpdateRoleUseCase,
} from './application/roles.use-cases.js';
import { ROLE_REPOSITORY } from './domain/role.repository.js';
import { DrizzleRoleRepository } from './infrastructure/drizzle-role.repository.js';
import { RolesController } from './infrastructure/roles.controller.js';

@Module({
  controllers: [RolesController],
  providers: [
    { provide: ROLE_REPOSITORY, useClass: DrizzleRoleRepository },
    ListRolesUseCase,
    GetRoleUseCase,
    CreateRoleUseCase,
    UpdateRoleUseCase,
    SetRolePermissionsUseCase,
    DeleteRoleUseCase,
  ],
})
export class RolesModule {}
