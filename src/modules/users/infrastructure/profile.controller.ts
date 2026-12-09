import { Body, Controller, Get, HttpCode, Patch, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ChangeMyPasswordUseCase,
  UpdateMyProfileUseCase,
} from '../application/profile.use-cases.js';
import { GetUserUseCase } from '../application/users.use-cases.js';
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePassword,
  type UpdateProfile,
} from './users.schemas.js';

/** Mi perfil: cualquier usuario autenticado, siempre sobre su propio registro. */
@ApiTags('Mi perfil')
@ApiBearerAuth()
@Can.Anyone()
@Controller('profile')
export class ProfileController {
  constructor(
    private readonly getUser: GetUserUseCase,
    private readonly updateMyProfile: UpdateMyProfileUseCase,
    private readonly changeMyPassword: ChangeMyPasswordUseCase,
  ) {}

  @Get()
  get(@CurrentUser('id') userId: string) {
    return this.getUser.execute(userId);
  }

  @Patch()
  update(
    @CurrentUser('id') userId: string,
    @Body({ schema: updateProfileSchema }) body: UpdateProfile,
  ) {
    return this.updateMyProfile.execute(userId, body);
  }

  @Put('password')
  @HttpCode(204)
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body({ schema: changePasswordSchema }) body: ChangePassword,
  ) {
    await this.changeMyPassword.execute(
      userId,
      body.currentPassword,
      body.newPassword,
    );
  }
}
