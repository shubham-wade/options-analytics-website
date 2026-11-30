import type { ReactNode } from "react";
import { CapitalLine } from "@/components/dashboard/capital-line";
import { HeaderActions } from "@/components/dashboard/header-actions";
import { LiveDot } from "@/components/dashboard/live-dot";

export function LabHeader({
  kicker,
  live,
  refreshing = false,
  reminder = false,
  children,
}: {
  kicker: string;
  live: boolean;
  refreshing?: boolean;
  reminder?: boolean;
  children: ReactNode;
}) {
  return (
    <header className="lab-header">
      {refreshing ? <span className="lab-refresh-bar" aria-hidden="true" /> : null}
      {reminder ? <CapitalLine /> : null}
      <div className="relative mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2 md:px-6 md:py-3">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-medium uppercase tracking-[0.28em] text-teal-800 dark:text-teal-300/80">{kicker}</p>
          <h1 className="flex items-center gap-2 truncate text-lg font-semibold tracking-tight md:text-3xl">
            NIFTY Risk Lab
            <LiveDot live={live} />
          </h1>
        </div>
        <HeaderActions>{children}</HeaderActions>
      </div>
    </header>
  );
}
