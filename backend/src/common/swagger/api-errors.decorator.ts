import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../dto/error-response.dto.js';

/** Documents a 401 for routes that need a JWT. */
export const ApiAuthErrors = () =>
  ApiUnauthorizedResponse({
    description: 'Missing, invalid or expired access token',
    type: ErrorResponseDto,
  });

export const ApiValidationError = (description = 'Validation failed') =>
  ApiBadRequestResponse({ description, type: ErrorResponseDto });

export const ApiNotFound = (description: string) =>
  ApiNotFoundResponse({ description, type: ErrorResponseDto });

export const ApiConflict = (description: string) =>
  ApiConflictResponse({ description, type: ErrorResponseDto });

/** 400 for a malformed :id and 404 when no record has that id. */
export const ApiIdErrors = (resource: string) =>
  applyDecorators(
    ApiValidationError('The id is not a valid UUID'),
    ApiNotFound(`${resource} not found`),
  );
