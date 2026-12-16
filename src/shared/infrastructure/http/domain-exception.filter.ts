import {
  type ArgumentsHost,
  Catch,
  ConflictException,
  type ExceptionFilter,
  ForbiddenException,
  HttpStatus,
  NotFoundException,
  UnprocessableEntityException,
  HttpException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import {
  BusinessRuleError,
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
} from '../../domain/domain.error.js';

/**
 * Maps domain errors to HTTP responses. Everything else
 * (HttpException, unexpected errors) follows Nest's normal handling.
 */
@Catch()
export class DomainExceptionFilter
  extends BaseExceptionFilter
  implements ExceptionFilter
{
  catch(exception: unknown, host: ArgumentsHost) {
    super.catch(
      exception instanceof DomainError ? toHttp(exception) : exception,
      host,
    );
  }
}

function toHttp(error: DomainError): HttpException {
  const http =
    error instanceof NotFoundError
      ? new NotFoundException(error.message)
      : error instanceof ConflictError
        ? new ConflictException(error.message)
        : error instanceof BusinessRuleError
          ? new UnprocessableEntityException(error.message)
          : error instanceof ForbiddenError
            ? new ForbiddenException(error.message)
            : new HttpException(error.message, HttpStatus.BAD_REQUEST);
  if (!error.details) return http;
  // Same Nest body ({ statusCode, message, error }) plus the error's extra fields.
  return new HttpException(
    { ...(http.getResponse() as object), ...error.details },
    http.getStatus(),
  );
}
