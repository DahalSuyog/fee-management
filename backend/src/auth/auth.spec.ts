import type { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createAuth } from './auth.js';

type Row = Record<string, unknown>;

// Better Auth runs for real, on an in-memory database instead of Prisma.
const db = vi.hoisted(() => ({ current: {} as Record<string, Row[]> }));
vi.mock('better-auth/adapters/prisma', async () => {
  const { memoryAdapter } = await import('better-auth/adapters/memory');
  return { prismaAdapter: () => memoryAdapter(db.current) };
});

const API = 'http://localhost:4000/api/auth';
const APP = 'http://localhost:3000';
const ENV: Record<string, string> = {
  BETTER_AUTH_SECRET: 'test-secret-that-is-at-least-32-characters',
  BETTER_AUTH_URL: 'http://localhost:4000',
  CORS_ORIGIN: APP,
  GOOGLE_CLIENT_ID: 'client-id',
  GOOGLE_CLIENT_SECRET: 'client-secret',
};

function setup(env = ENV) {
  const config = {
    get: (key: string, fallback?: string) => env[key] ?? fallback,
    getOrThrow: (key: string) => env[key],
  } as unknown as ConfigService;
  return createAuth({} as PrismaService, config);
}

/** A tiny browser: keeps cookies between requests. */
function browser(auth: ReturnType<typeof setup>) {
  const cookies = new Map<string, string>();

  async function send(path: string, body?: unknown) {
    const response = await auth.handler(
      new Request(path.startsWith('http') ? path : `${API}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: {
          origin: APP,
          'content-type': 'application/json',
          cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
    );
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const at = pair.indexOf('=');
      cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return response;
  }

  /** Starts a Google redirect, "approves" it, and returns the final URL. */
  async function google(path: '/sign-in/social' | '/link-social') {
    const started = await send(path, {
      provider: 'google',
      callbackURL: `${APP}/done`,
      errorCallbackURL: `${APP}/failed`,
    });
    const { url } = (await started.json()) as { url: string };
    const state = new URL(url).searchParams.get('state');
    const finished = await send(`/callback/google?code=abc&state=${state}`);
    return finished.headers.get('location');
  }

  return {
    send,
    google,
    login: (email = 'admin@school.com') =>
      send('/sign-in/email', { email, password: 'secret-password' }),
    session: async () =>
      (await (await send('/get-session')).json()) as {
        user: { email: string };
      } | null,
  };
}

/** What Google says about the person who just signed in there. */
function mockGoogle(profile: Row) {
  const encode = (value: Row) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const idToken = `${encode({ alg: 'RS256' })}.${encode(profile)}.signature`;
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    expect(url).toBe('https://oauth2.googleapis.com/token');
    return Response.json({
      access_token: 'google-access-token',
      id_token: idToken,
      expires_in: 3600,
      token_type: 'Bearer',
    });
  });
}

async function addAdmin(id: string, email: string) {
  const now = new Date();
  db.current.user.push({
    id,
    name: 'Admin',
    email,
    emailVerified: true,
    createdAt: now,
    updatedAt: now,
  });
  db.current.account.push({
    id: `password-${id}`,
    accountId: id,
    providerId: 'credential',
    userId: id,
    password: await bcrypt.hash('secret-password', 4),
    createdAt: now,
    updatedAt: now,
  });
}

const GMAIL = {
  sub: 'google-1',
  email: 'someone@gmail.com',
  email_verified: true,
  name: 'Someone',
};

describe('Google sign-in', () => {
  beforeEach(async () => {
    db.current = { user: [], account: [], session: [], verification: [] };
    await addAdmin('admin-1', 'admin@school.com');
    mockGoogle(GMAIL);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('rejects an unknown Google account and creates no user', async () => {
    const visitor = browser(setup());

    expect(await visitor.google('/sign-in/social')).toBe(
      `${APP}/failed?error=signup_disabled`,
    );
    expect(await visitor.session()).toBeNull();
    expect(db.current.user).toHaveLength(1);
  });

  it('does not connect a Gmail just because it matches an admin email', async () => {
    mockGoogle({ ...GMAIL, email: 'admin@school.com' });
    const visitor = browser(setup());

    expect(await visitor.google('/sign-in/social')).toBe(
      `${APP}/failed?error=account_not_linked`,
    );
    expect(await visitor.session()).toBeNull();
    expect(db.current.account).toHaveLength(1);
  });

  it('needs a login before connecting Google', async () => {
    const response = await browser(setup()).send('/link-social', {
      provider: 'google',
    });
    expect(response.status).toBe(401);
  });

  it('lets an admin connect a Gmail, then sign in with it', async () => {
    const auth = setup();
    const admin = browser(auth);
    await admin.login();
    expect(await admin.google('/link-social')).toBe(`${APP}/done`);

    const accounts = await (await admin.send('/list-accounts')).json();
    expect(accounts).toContainEqual(
      expect.objectContaining({
        providerId: 'google',
        email: 'someone@gmail.com',
      }),
    );

    const later = browser(auth);
    expect(await later.google('/sign-in/social')).toBe(`${APP}/done`);
    // Still the same admin, under the school email.
    expect((await later.session())?.user.email).toBe('admin@school.com');
  });

  it('stops working once the Gmail is disconnected', async () => {
    const auth = setup();
    const admin = browser(auth);
    await admin.login();
    await admin.google('/link-social');
    const google = db.current.account.find((a) => a.providerId === 'google');
    const removed = await admin.send('/unlink-account', {
      accountId: google?.id,
    });
    expect(removed.status).toBe(200);

    expect(await browser(auth).google('/sign-in/social')).toBe(
      `${APP}/failed?error=signup_disabled`,
    );
  });

  it('does not connect one Gmail to two admins', async () => {
    await addAdmin('admin-2', 'second@school.com');
    const auth = setup();
    const first = browser(auth);
    await first.login();
    await first.google('/link-social');

    const second = browser(auth);
    await second.login('second@school.com');
    expect(await second.google('/link-social')).toBe(
      `${APP}/failed?error=account_already_linked_to_different_user`,
    );
  });

  it('is off without credentials, and passwords still work', async () => {
    const visitor = browser(setup({ ...ENV, GOOGLE_CLIENT_ID: '' }));

    const response = await visitor.send('/sign-in/social', {
      provider: 'google',
    });
    expect(response.status).toBe(404);
    expect((await visitor.login()).status).toBe(200);
  });
});
