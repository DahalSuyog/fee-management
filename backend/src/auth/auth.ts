import type { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import type { PrismaService } from '../prisma/prisma.service.js';

/** Injection token for the Better Auth instance. */
export const AUTH = Symbol('AUTH');

export function createAuth(prisma: PrismaService, config: ConfigService) {
  return betterAuth({
    secret: config.getOrThrow<string>('BETTER_AUTH_SECRET'),
    baseURL: config.getOrThrow<string>('BETTER_AUTH_URL'),
    basePath: '/api/auth',
    trustedOrigins: [
      config.get<string>('CORS_ORIGIN', 'http://localhost:3000'),
    ],
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true,
      // Every user is an admin, so nobody may register themselves.
      disableSignUp: true,
      // Keep bcrypt, so the existing password hashes stay valid.
      password: {
        hash: (password) => bcrypt.hash(password, 10),
        verify: ({ hash, password }) => bcrypt.compare(password, hash),
      },
    },
    session: {
      expiresIn: 60 * 60 * 24, // 1 day
      updateAge: 60 * 60, // extend an active session at most once an hour
    },
    // The id columns are @db.Uuid.
    advanced: { database: { generateId: 'uuid' } },
  });
}

export type Auth = ReturnType<typeof createAuth>;