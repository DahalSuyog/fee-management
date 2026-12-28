import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedAdmin,AuthenticatedRequest } from '../auth.types.js';


/** The admin attached to the request by JwtStrategy. */
export const CurrentAdmin = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedAdmin => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.user as AuthenticatedAdmin;
  },
);
