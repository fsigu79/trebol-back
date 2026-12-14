import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Ip,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { CurrentUser, Public, SignInService } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { normalizeEmail } from '../../users/domain/user.js';
import { ValidateCredentialsUseCase } from '../application/validate-credentials.use-case.js';
import type { AuthUser } from '../domain/auth-user.js';
import {
  AUTH_USER_REPOSITORY,
  type AuthUserRepository,
} from '../domain/auth-user.repository.js';
import { LoginAttemptLimiter } from './login-attempt.limiter.js';

const loginSchema = z.strictObject({
  email: z.email().max(255),
  password: z.string().min(1).max(4096),
});
type Login = z.infer<typeof loginSchema>;

/**
 * Sesión del admin con cookie: `__Host-sid` (HttpOnly, Secure, SameSite=Strict). El navegador la
 * envía solo; ningún token queda al alcance de JavaScript.
 */
@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly validateCredentials: ValidateCredentialsUseCase,
    private readonly signInService: SignInService,
    private readonly attempts: LoginAttemptLimiter,
    @Inject(AUTH_USER_REPOSITORY) private readonly users: AuthUserRepository,
  ) {}

  /**
   * Abre la sesión (Set-Cookie) y devuelve { user }. Límites: 5 intentos por minuto por IP, y
   * por cuenta 5 fallos por IP y 20 en total cada 15 minutos (429 con Retry-After).
   */
  @Public()
  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Body({ schema: loginSchema }) body: Login,
    @Ip() ip: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const email = normalizeEmail(body.email);
    const waitMs = this.attempts.retryAfterMs(email, ip);
    if (waitMs > 0) {
      response.setHeader('Retry-After', String(Math.ceil(waitMs / 1000)));
      throw new HttpException(
        'Demasiados intentos fallidos. Espera unos minutos e inténtalo de nuevo.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const userId = await this.validateCredentials.execute(email, body.password);
    if (!userId) {
      this.attempts.recordFailure(email, ip);
      throw new UnauthorizedException('Email o contraseña incorrectos');
    }
    this.attempts.recordSuccess(email, ip);
    await this.signInService.signIn(userId, { method: 'password' });
    return { user: await this.users.findActiveById(userId) };
  }

  /** Cierra la sesión de este navegador y borra la cookie. Sin sesión, responde igual. */
  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout() {
    await this.signInService.signOut();
  }

  /** El usuario actual con sus roles y permisos: el frontend arma el menú y los guards con esto. */
  @ApiCookieAuth()
  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
