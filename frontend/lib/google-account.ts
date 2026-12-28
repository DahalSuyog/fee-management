import { authClient } from "./auth-client";

export interface LinkedAccount {
  id: string;
  providerId: string;
  /** The Gmail address (null for the password account). */
  email?: string | null;
}

interface AuthError {
  code?: string;
  message?: string;
}

const UNREACHABLE = {
  data: null,
  error: {
    message: "Cannot reach the server. Check that the API is running.",
  } as AuthError,
};

// Codes from a failed request (upper case) and from the ?error= that Google
// redirects come back with (lower case).
const MESSAGES: Record<string, string> = {
  PROVIDER_NOT_FOUND: "Google sign-in is not set up on the server.",
  SESSION_NOT_FRESH:
    "For security, log out and log in again before disconnecting Google.",
  signup_disabled:
    "This Google account is not connected to an admin. Log in with your password, then connect it on the Account page.",
  account_not_linked:
    "This Google account is not connected yet. Log in with your password, then connect it on the Account page.",
  account_already_linked_to_different_user:
    "This Google account is already connected to another admin.",
  access_denied: "Google sign-in was cancelled.",
};

/** The message for a failed Google redirect, or null when nothing failed. */
export function googleErrorMessage(code: string | null): string | null {
  if (!code) return null;
  return MESSAGES[code] ?? "Google sign-in failed. Please try again.";
}

function toError({ code, message }: AuthError) {
  return new Error(
    (code && MESSAGES[code]) || message || "Something went wrong",
  );
}

/** Both leave the app for Google, which then sends the browser back. */
export async function signInWithGoogle() {
  const { error } = await authClient.signIn
    .social({
      provider: "google",
      callbackURL: `${window.location.origin}/dashboard`,
      errorCallbackURL: `${window.location.origin}/login`,
    })
    .catch(() => UNREACHABLE);
  if (error) throw toError(error);
}

export async function connectGoogle() {
  const { error } = await authClient
    .linkSocial({
      provider: "google",
      callbackURL: `${window.location.origin}/account`,
      errorCallbackURL: `${window.location.origin}/account`,
    })
    .catch(() => UNREACHABLE);
  if (error) throw toError(error);
}

export async function listGoogleAccounts(): Promise<LinkedAccount[]> {
  const { data, error } = await authClient
    .listAccounts()
    .catch(() => UNREACHABLE);
  if (error || !data) throw toError(error ?? {});
  const accounts: LinkedAccount[] = data;
  return accounts.filter((account) => account.providerId === "google");
}

export async function disconnectGoogle(accountId: string) {
  const { error } = await authClient
    .unlinkAccount({ accountId })
    .catch(() => UNREACHABLE);
  if (error) throw toError(error);
}
