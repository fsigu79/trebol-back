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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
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
@ApiBearerAuth()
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
  create(@Body({ schema: createRoleSchema }) body: CreateRole) {
    return this.createRole.execute(body);
  }

  @Patch(':id')
  @RequirePermission(PERMISSIONS.ROLES_UPDATE)
  update(
    @Param('id', { schema: roleIdSchema }) id: string,
    @Body({ schema: updateRoleSchema }) body: UpdateRole,
  ) {
    return this.updateRole.execute(id, body);
  }

  @Put(':id/permissions')
  @RequirePermission(PERMISSIONS.ROLES_ASSIGN_PERMISSIONS)
  setPermissions(
    @Param('id', { schema: roleIdSchema }) id: string,
    @Body({ schema: setRolePermissionsSchema }) body: SetRolePermissions,
  ) {
    return this.setRolePermissions.execute(id, body.permissions);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(PERMISSIONS.ROLES_DELETE)
  async remove(@Param('id', { schema: roleIdSchema }) id: string) {
    await this.deleteRole.execute(id);
  }
}
