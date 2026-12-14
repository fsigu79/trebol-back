import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../auth/domain/auth-user.js';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import {
  CreateRoleUseCase,
  DeleteRoleUseCase,
  GetRoleUseCase,
  ListRolesUseCase,
  SetRolePermissionsUseCase,
  UpdateRoleUseCase,
} from '../application/roles.use-cases.js';
import {
  createRoleSchema,
  roleIdSchema,
  setRolePermissionsSchema,
  updateRoleSchema,
  type CreateRole,
  type SetRolePermissions,
  type UpdateRole,
} from './roles.schemas.js';

@ApiTags('Roles')
@ApiCookieAuth()
@Controller('roles')
export class RolesController {
  constructor(
    private readonly listRoles: ListRolesUseCase,
    private readonly getRole: GetRoleUseCase,
    private readonly createRole: CreateRoleUseCase,
    private readonly updateRole: UpdateRoleUseCase,
    private readonly setRolePermissions: SetRolePermissionsUseCase,
    private readonly deleteRole: DeleteRoleUseCase,
  ) {}

  @Get()
  @RequirePermission(PERMISSIONS.ROLES_READ)
  list() {
    return this.listRoles.execute();
  }

  @Get(':id')
  @RequirePermission(PERMISSIONS.ROLES_READ)
  get(@Param('id', { schema: roleIdSchema }) id: string) {
    return this.getRole.execute(id);
  }

  @Post()
  @RequirePermission(PERMISSIONS.ROLES_CREATE)
  create(@CurrentUser() actor: AuthUser, @Body({ schema: createRoleSchema }) body: CreateRole) {
    return this.createRole.execute(actor, body);
  }

  @Patch(':id')
  @RequirePermission(PERMISSIONS.ROLES_UPDATE)
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: roleIdSchema }) id: string,
    @Body({ schema: updateRoleSchema }) body: UpdateRole,
  ) {
    return this.updateRole.execute(actor, id, body);
  }

  @Put(':id/permissions')
  @RequirePermission(PERMISSIONS.ROLES_ASSIGN_PERMISSIONS)
  setPermissions(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: roleIdSchema }) id: string,
    @Body({ schema: setRolePermissionsSchema }) body: SetRolePermissions,
  ) {
    return this.setRolePermissions.execute(actor, id, body.permissions);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(PERMISSIONS.ROLES_DELETE)
  async remove(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: roleIdSchema }) id: string,
  ) {
    await this.deleteRole.execute(actor, id);
  }
}
