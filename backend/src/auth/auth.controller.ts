import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import {
  ApiAuthErrors,
  ApiValidationError,
} from '../common/swagger/api-errors.decorator.js';
import { AuthService } from './auth.service.js';
import type { AuthenticatedAdmin } from './auth.types.js';
import { CurrentAdmin } from './decorators/current-admin.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { AdminDto, LoginResponseDto } from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in as an admin and get an access token' })
  @ApiOkResponse({ type: LoginResponseDto })
  @ApiValidationError()
  @ApiUnauthorizedResponse({
    description: 'Invalid email or password',
    type: ErrorResponseDto,
  })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the logged-in admin' })
  @ApiOkResponse({ type: AdminDto })
  @ApiAuthErrors()
  me(@CurrentAdmin() admin: AuthenticatedAdmin) {
    return this.authService.getProfile(admin.id);
  }
}
