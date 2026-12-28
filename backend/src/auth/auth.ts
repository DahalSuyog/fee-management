import type { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import type { PrismaService } from '../prisma/prisma.service.js';

/** Injection token for the Better Auth instance. */
export const AUTH = Symbol('AUTH');

/** Google is optional: without both credentials only passwords work. */
function googleProvider(config: ConfigService) {
  const clientId = config.get<string>('GOOGLE_CLIENT_ID');
  const clientSecret = config.get<string>('GOOGLE_CLIENT_SECRET');
  if (!clientId || !clientSecret) return {};

  return {
    google: {
      clientId,
      clientSecret,
      // Every user is an admin, so an unknown Google account gets nothing.
      disableSignUp: true,
      // Always ask which Google account to use.
      prompt: 'select_account' as const,
      // Saved on the account row, so the UI can show which Gmail is connected.
      getAccountFields: (
        _tokens: unknown,
        user: { email?: string | null },
      ) => ({
        email: user.email,
      }),
    },
  };
}

export function createAuth(prisma: PrismaService, config: ConfigService) {
  const frontendUrl = config.get<string>(
    'CORS_ORIGIN',
    'http://localhost:3000',
  );

  return betterAuth({
    secret: config.getOrThrow<string>('BETTER_AUTH_SECRET'),
    baseURL: config.getOrThrow<string>('BETTER_AUTH_URL'),
    basePath: '/api/auth',
    trustedOrigins: [frontendUrl],
    // Where a failed Google redirect lands when its own error URL is unknown.
    onAPIError: { errorURL: `${frontendUrl}/login` },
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
    socialProviders: googleProvider(config),
    account: {
      additionalFields: { email: { type: 'string', required: false } },
      encryptOAuthTokens: true,
      accountLinking: {
        // Only a logged-in admin can connect Google. Signing in with a Gmail
        // that merely matches an admin's email does not connect it.
        disableImplicitLinking: true,
        // admin@school.com may connect somebody@gmail.com.
        allowDifferentEmails: true,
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
