"use client";

import { useEffect, useState } from "react";
import { LiveDot } from "@/components/dashboard/live-dot";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { GiftNiftyReading } from "@/lib/kite/gift";
import { formatIst, formatNumber, formatSigned, pnlClass } from "@/lib/format";

export function GiftNiftyCard() {
  const [reading, setReading] = useState<GiftNiftyReading | null>(null);
  const [connected, setConnected] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function tick() {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch("/api/kite/gift", { cache: "no-store" });
        if (cancelled) return;
        if (response.status === 401) {
          setConnected(false);
          setFailed(true);
          return;
        }
        if (!response.ok) {
          setFailed(true);
          return;
        }
        const body = (await response.json()) as GiftNiftyReading;
        if (cancelled) return;
        setReading(body);
        setConnected(true);
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    const start = window.setTimeout(() => void tick(), 300);
    const timer = window.setInterval(() => void tick(), 5_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearTimeout(start);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const online = Boolean(reading?.online) && connected && !failed;
  const status = !connected
    ? "Offline · Connect Zerodha"
    : reading
      ? `${online ? "Online" : "Offline"} · fetched ${formatIst(reading.fetchedAt)}`
      : "Offline";

  return (
    <Card className="relative">
      <span className="absolute right-3 top-3">
        <LiveDot live={online} />
      </span>
      <CardHeader className="flex-row flex-wrap items-baseline gap-x-2 pb-2 pr-10">
        <CardTitle className="text-xs uppercase tracking-wide text-muted-foreground">GIFT NIFTY</CardTitle>
        <span className={`font-mono text-xs tabular ${pnlClass(reading?.premium)}`}>{formatSigned(reading?.premium, 2)}</span>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-mono text-xl tabular">{formatNumber(reading?.price, 2)}</span>
          <span className={`font-mono text-sm tabular ${pnlClass(reading?.change)}`}>{formatSigned(reading?.change, 2)}</span>
        </div>
        <p className={`mt-1 text-xs ${online ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>{status}</p>
      </CardContent>
    </Card>
  );
}
