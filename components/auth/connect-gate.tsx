"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { callbackErrorMessage } from "@/lib/kite/messages";

export function ConnectGate({ configured, expired }: { configured: boolean; expired: boolean }) {
  return (
    <Suspense fallback={<GateFrame configured={configured} expired={expired} authError={null} />}>
      <GateWithQuery configured={configured} expired={expired} />
    </Suspense>
  );
}

function GateWithQuery({ configured, expired }: { configured: boolean; expired: boolean }) {
  const params = useSearchParams();
  return <GateFrame configured={configured} expired={expired} authError={callbackErrorMessage(params.get("auth_error"))} />;
}

function GateFrame({
  configured,
  expired,
  authError,
}: {
  configured: boolean;
  expired: boolean;
  authError: string | null;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-teal-800 dark:text-teal-300/80">Zerodha</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">NIFTY Risk Lab</h1>
        </div>
        <ThemeToggle />
      </div>
      <p className="text-sm text-muted-foreground">Sign in with Zerodha to open this desk. Nothing on the site is shown until that login is in place.</p>
      {expired ? (
        <p className="text-sm text-amber-800 dark:text-amber-200">
          The Zerodha session expired at 06:00 IST, was invalidated, or the login cookie could not be opened. Connect again. There is no refresh token.
        </p>
      ) : null}
      {authError ? <p className="text-sm text-amber-800 dark:text-amber-200">{authError}</p> : null}
      {configured ? (
        <Button asChild>
          <a href="/api/kite/login">Connect Zerodha</a>
        </Button>
      ) : (
        <Button disabled>Connect Zerodha</Button>
      )}
    </main>
  );
}
