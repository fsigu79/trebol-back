import { Module } from '@nestjs/common';
import { ListPermissionsUseCase } from './application/list-permissions.use-case.js';
import { PermissionsController } from './infrastructure/permissions.controller.js';

@Module({
  controllers: [PermissionsController],
  providers: [ListPermissionsUseCase],
})
export class PermissionsModule {}
