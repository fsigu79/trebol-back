import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { CurrentUser, Public, TokenService } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { ValidateCredentialsUseCase } from '../application/validate-credentials.use-case.js';
import type { AuthUser } from '../domain/auth-user.js';
import {
  AUTH_USER_REPOSITORY,
  type AuthUserRepository,
} from '../domain/auth-user.repository.js';

const loginSchema = z.strictObject({
  email: z.email(),
  password: z.string().min(1).max(4096),
});
type Login = z.infer<typeof loginSchema>;

const refreshSchema = z.strictObject({ refreshToken: z.string().min(1) });
type Refresh = z.infer<typeof refreshSchema>;

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly validateCredentials: ValidateCredentialsUseCase,
    private readonly tokens: TokenService,
    @Inject(AUTH_USER_REPOSITORY) private readonly users: AuthUserRepository,
  ) {}

  /** Devuelve { accessToken, expiresIn, refreshToken, user }. */
  @Public()
  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } }) // 5 intentos por minuto por IP
  async login(@Body({ schema: loginSchema }) body: Login) {
    const userId = await this.validateCredentials.execute(
      body.email,
      body.password,
    );
    if (!userId)
      throw new UnauthorizedException('Email o contraseña incorrectos');
    const tokens = await this.tokens.issue(userId, { method: 'password' });
    return { ...tokens, user: await this.users.findActiveById(userId) };
  }

  /** Cambia un refresh token por un par nuevo. Cada refresh token sirve una sola vez. */
  @Public()
  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  refresh(@Body({ schema: refreshSchema }) body: Refresh) {
    return this.tokens.refresh(body.refreshToken); // inválido, vencido o reutilizado => 401
  }

  /** Cierra la sesión de este dispositivo. Responde igual aunque el token no exista (RFC 7009). */
  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Body({ schema: refreshSchema }) body: Refresh) {
    await this.tokens.revoke(body.refreshToken);
  }

  /** El usuario actual con sus roles y permisos: el frontend arma el menú y los guards con esto. */
  @ApiBearerAuth()
  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
