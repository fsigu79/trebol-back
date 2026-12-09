import {
  type ArgumentsHost,
  Catch,
  ConflictException,
  type ExceptionFilter,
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
  NotFoundError,
} from '../../domain/domain.error.js';

/**
 * Traduce los errores del dominio a respuestas HTTP. Todo lo demás
 * (HttpException, errores inesperados) sigue el manejo normal de Nest.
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
  if (error instanceof NotFoundError)
    return new NotFoundException(error.message);
  if (error instanceof ConflictError)
    return new ConflictException(error.message);
  if (error instanceof BusinessRuleError)
    return new UnprocessableEntityException(error.message);
  return new HttpException(error.message, HttpStatus.BAD_REQUEST);
}
