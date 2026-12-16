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
 * Admin session with a cookie: `__Host-sid` (HttpOnly, Secure, SameSite=Strict). The browser sends
 * it on its own; no token is ever reachable from JavaScript.
 */
@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly validateCredentials: ValidateCredentialsUseCase,
    private readonly signInService: SignInService,
    private readonly attempts: LoginAttemptLimiter,
    @Inject(AUTH_USER_REPOSITORY) private readonly users: AuthUserRepository,
  ) {}

  /**
   * Opens the session (Set-Cookie) and returns { user }. Limits: 5 attempts per minute per IP, and
   * per account 5 failures per IP and 20 in total every 15 minutes (429 with Retry-After).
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
        'Too many failed attempts. Wait a few minutes and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const userId = await this.validateCredentials.execute(email, body.password);
    if (!userId) {
      this.attempts.recordFailure(email, ip);
      throw new UnauthorizedException('Incorrect email or password');
    }
    this.attempts.recordSuccess(email, ip);
    await this.signInService.signIn(userId, { method: 'password' });
    return { user: await this.users.findActiveById(userId) };
  }

  /** Ends this browser's session and clears the cookie. Responds the same without a session. */
  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout() {
    await this.signInService.signOut();
  }

  /** The current user with their roles and permissions: the frontend builds the menu and guards from this. */
  @ApiCookieAuth()
  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
