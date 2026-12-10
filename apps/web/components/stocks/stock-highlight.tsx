"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { nextHighlight, shownHighlight } from "@/lib/stocks/parse";
import { HIGHLIGHT_HEX, type StockHighlight } from "@/lib/stocks/types";

const LABEL: Record<StockHighlight, string> = {
  green: "Green highlight",
  lime: "Lime highlight",
  amber: "Amber highlight",
  orange: "Orange highlight",
  offwhite: "Off-white highlight",
  red: "Red highlight",
};

export function StockHighlightPicker({
  value,
  disabled = false,
  onChange,
}: {
  value: StockHighlight | null | undefined;
  disabled?: boolean;
  onChange: (next: StockHighlight) => void;
}) {
  const [tone, setTone] = useState<StockHighlight>(shownHighlight(value));
  const toneRef = useRef<StockHighlight>(shownHighlight(value));

  useEffect(() => {
    const next = shownHighlight(value);
    toneRef.current = next;
    setTone(next);
  }, [value]);

  function cycle() {
    const next = nextHighlight(toneRef.current);
    toneRef.current = next;
    setTone(next);
    onChange(next);
  }

  return (
    <button
      type="button"
      aria-label={`${LABEL[tone]}. Click for the next colour.`}
      disabled={disabled}
      onClick={cycle}
      className="relative isolate flex h-4 w-4 items-center justify-center overflow-visible rounded-full disabled:opacity-50"
      style={{ "--nrl-highlight": HIGHLIGHT_HEX[tone] } as CSSProperties}
    >
      <span
        className={cn(
          "h-2.5 w-2.5 rounded-full transition-[background-color,box-shadow,border-color] duration-300 nrl-highlight-dot",
          tone === "offwhite" && "ring-1 ring-stone-500/70",
        )}
      />
    </button>
  );
}
