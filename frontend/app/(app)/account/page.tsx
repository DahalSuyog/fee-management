"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { GoogleButton } from "@/components/google-button";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormAlert } from "@/components/ui/form-alert";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { useAuth } from "@/lib/auth-context";
import {
  connectGoogle,
  disconnectGoogle,
  googleErrorMessage,
  listGoogleAccounts,
  type LinkedAccount,
} from "@/lib/google-account";

export default function AccountPage() {
  // useSearchParams needs a Suspense boundary in a production build.
  return (
    <Suspense fallback={<LoadingState />}>
      <Account />
    </Suspense>
  );
}

function Account() {
  const { admin } = useAuth();
  const params = useSearchParams();
  const [accounts, setAccounts] = useState<LinkedAccount[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // A failed connect comes back from Google as /account?error=...
  const [actionError, setActionError] = useState(
    googleErrorMessage(params.get("error")),
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(
    () =>
      listGoogleAccounts().then(
        (list) => {
          setAccounts(list);
          setLoadError(null);
        },
        (err: Error) => setLoadError(err.message),
      ),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  async function disconnect(account: LinkedAccount) {
    const name = account.email ?? "this Google account";
    if (!window.confirm(`Stop signing in with ${name}?`)) return;
    setActionError(null);
    setBusyId(account.id);
    try {
      await disconnectGoogle(account.id);
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Disconnect failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Account"
        description={`How you sign in as ${admin?.email ?? "admin"}`}
      />

      <Card title="Google" className="max-w-xl">
        <div className="space-y-4 p-5">
          <FormAlert messages={actionError ? [actionError] : []} />

          {loadError && <ErrorState message={loadError} onRetry={load} />}
          {!accounts && !loadError && <LoadingState />}

          {accounts?.length === 0 && (
            <>
              <p className="text-sm text-slate-600">
                Connect your Gmail to sign in with Google. Your password keeps
                working too.
              </p>
              <GoogleButton
                label="Connect Google"
                onStart={connectGoogle}
                onError={setActionError}
              />
            </>
          )}

          {accounts?.map((account) => (
            <div
              key={account.id}
              className="flex items-center justify-between gap-4"
            >
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium text-slate-800">
                  {account.email ?? "Google account"}
                </p>
                <p className="text-slate-500">
                  You can sign in with this account.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={busyId === account.id}
                onClick={() => disconnect(account)}
              >
                Disconnect
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
