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
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../auth/domain/auth-user.js';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import {
  AssignUserRolesUseCase,
  CreateUserUseCase,
  DeleteUserUseCase,
  GetUserUseCase,
  ListUsersUseCase,
  ResetUserPasswordUseCase,
  UpdateUserUseCase,
} from '../application/users.use-cases.js';
import {
  assignRolesSchema,
  createUserSchema,
  listUsersQuerySchema,
  resetPasswordSchema,
  updateUserSchema,
  userIdSchema,
  type AssignRoles,
  type CreateUser,
  type ListUsersQuery,
  type ResetPassword,
  type UpdateUser,
} from './users.schemas.js';

@ApiTags('Usuarios')
@ApiCookieAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly listUsers: ListUsersUseCase,
    private readonly getUser: GetUserUseCase,
    private readonly createUser: CreateUserUseCase,
    private readonly updateUser: UpdateUserUseCase,
    private readonly assignRoles: AssignUserRolesUseCase,
    private readonly resetPassword: ResetUserPasswordUseCase,
    private readonly deleteUser: DeleteUserUseCase,
  ) {}

  @Get()
  @RequirePermission(PERMISSIONS.USERS_READ)
  list(@Query({ schema: listUsersQuerySchema }) query: ListUsersQuery) {
    return this.listUsers.execute(query);
  }

  @Get(':id')
  @RequirePermission(PERMISSIONS.USERS_READ)
  get(@Param('id', { schema: userIdSchema }) id: string) {
    return this.getUser.execute(id);
  }

  @Post()
  @RequirePermission(PERMISSIONS.USERS_CREATE)
  create(@CurrentUser() actor: AuthUser, @Body({ schema: createUserSchema }) body: CreateUser) {
    return this.createUser.execute(actor, body);
  }

  @Patch(':id')
  @RequirePermission(PERMISSIONS.USERS_UPDATE)
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: userIdSchema }) id: string,
    @Body({ schema: updateUserSchema }) body: UpdateUser,
  ) {
    return this.updateUser.execute(actor, id, body);
  }

  @Put(':id/roles')
  @RequirePermission(PERMISSIONS.USERS_ASSIGN_ROLES)
  setRoles(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: userIdSchema }) id: string,
    @Body({ schema: assignRolesSchema }) body: AssignRoles,
  ) {
    return this.assignRoles.execute(actor, id, body.roleIds);
  }

  @Put(':id/password')
  @HttpCode(204)
  @RequirePermission(PERMISSIONS.USERS_RESET_PASSWORD)
  async setPassword(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: userIdSchema }) id: string,
    @Body({ schema: resetPasswordSchema }) body: ResetPassword,
  ) {
    await this.resetPassword.execute(actor, id, body.password);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(PERMISSIONS.USERS_DELETE)
  async remove(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: userIdSchema }) id: string,
  ) {
    await this.deleteUser.execute(actor, id);
  }
}
