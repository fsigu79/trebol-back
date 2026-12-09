import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { ListPermissionsUseCase } from '../application/list-permissions.use-case.js';
import { PERMISSIONS } from '../domain/permission-catalog.js';

@ApiTags('Permisos')
@ApiBearerAuth()
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly listPermissions: ListPermissionsUseCase) {}

  @Get()
  @RequirePermission(PERMISSIONS.PERMISSIONS_READ)
  list() {
    return this.listPermissions.execute();
  }
}
