import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';

interface ErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
  path: string;
  timestamp: string;
}

/** Maps a Prisma error code to an HTTP status and a readable message. */
export function mapPrismaError(
  error: Prisma.PrismaClientKnownRequestError,
): { status: HttpStatus; message: string } | null {
  switch (error.code) {
    case 'P2002': {
      const target = describeTarget(error.meta);
      return {
        status: HttpStatus.CONFLICT,
        message: target
          ? `A record with this ${target} already exists`
          : 'A record with these values already exists',
      };
    }
    case 'P2003':
      return {
        status: HttpStatus.CONFLICT,
        message:
          'This record is linked to other records and cannot be changed or deleted',
      };
    case 'P2025':
      return { status: HttpStatus.NOT_FOUND, message: 'Record not found' };
    default:
      return null;
  }
}

function describeTarget(meta: Record<string, unknown> | undefined) {
  const target = meta?.target;
  if (Array.isArray(target)) return target.join(', ');
  if (typeof target === 'string') return target;
  return null;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { statusCode, message } = this.resolve(exception);
    const body: ErrorBody = {
      statusCode,
      message,
      error: this.errorName(statusCode),
      path: request.originalUrl ?? request.url,
      timestamp: new Date().toISOString(),
    };

    response.status(statusCode).json(body);
  }

  private resolve(exception: unknown): {
    statusCode: number;
    message: string | string[];
  } {
    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      const message =
        typeof res === 'string'
          ? res
          : ((res as { message?: string | string[] }).message ??
            exception.message);
      return { statusCode: exception.getStatus(), message };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const mapped = mapPrismaError(exception);
      if (mapped) return { statusCode: mapped.status, message: mapped.message };
    }

    this.logger.error(exception);
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    };
  }

  private errorName(statusCode: number): string {
    const name = HttpStatus[statusCode] as string | undefined;
    if (!name) return 'Error';
    return name
      .split('_')
      .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
      .join(' ');
  }
}
