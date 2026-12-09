import { Module } from '@nestjs/common';
import { SecurityModule } from '../../shared/infrastructure/security/security.module.js';
import {
  ChangeMyPasswordUseCase,
  UpdateMyProfileUseCase,
} from './application/profile.use-cases.js';
import {
  AssignUserRolesUseCase,
  CreateUserUseCase,
  DeleteUserUseCase,
  GetUserUseCase,
  ListUsersUseCase,
  ResetUserPasswordUseCase,
  UpdateUserUseCase,
} from './application/users.use-cases.js';
import { USER_REPOSITORY } from './domain/user.repository.js';
import { DrizzleUserRepository } from './infrastructure/drizzle-user.repository.js';
import { ProfileController } from './infrastructure/profile.controller.js';
import { UsersController } from './infrastructure/users.controller.js';

@Module({
  imports: [SecurityModule],
  controllers: [UsersController, ProfileController],
  providers: [
    { provide: USER_REPOSITORY, useClass: DrizzleUserRepository },
    ListUsersUseCase,
    GetUserUseCase,
    CreateUserUseCase,
    UpdateUserUseCase,
    AssignUserRolesUseCase,
    ResetUserPasswordUseCase,
    DeleteUserUseCase,
    UpdateMyProfileUseCase,
    ChangeMyPasswordUseCase,
  ],
})
export class UsersModule {}
