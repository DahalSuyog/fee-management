import type { Request } from 'express';

export interface AuthenticatedAdmin {
  id: string;
  name: string;
  email: string;
}

/** A request that has passed through SessionAuthGuard. */
export type AuthenticatedRequest = Request & { user?: AuthenticatedAdmin };