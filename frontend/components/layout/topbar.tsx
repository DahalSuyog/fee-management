"use client";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

export function Topbar() {
  const { admin, logout } = useAuth();

  return (
    <header className="flex h-14 items-center justify-end gap-4 border-b border-slate-200 bg-white px-6">
      {admin && (
        <div className="text-right text-sm leading-tight">
          <p className="font-medium text-slate-800">{admin.name}</p>
          <p className="text-xs text-slate-500">{admin.email}</p>
        </div>
      )}
      <Button variant="secondary" size="sm" onClick={logout}>
        Logout
      </Button>
    </header>
  );
}
