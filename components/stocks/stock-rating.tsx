"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { QUALITATIVE_POINTS, rateStock, ratingStars, type RatingPoint, type StockRating } from "@/lib/stocks/rating";
import type { QualitativeId, StockChange, StockFile } from "@/lib/stocks/types";

interface Payload {
  file: StockFile;
  versusPrevious: StockChange[];
}

function ScoreLine({ rating }: { rating: StockRating }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="text-2xl font-semibold tabular-nums">{rating.score == null ? "—" : rating.score.toFixed(1)}</span>
      <span className="text-sm text-muted-foreground">/ 10</span>
      <span className="text-amber-500" aria-hidden>
        {ratingStars(rating.score)}
      </span>
      <span className="text-xs text-muted-foreground">
        {rating.scored} of {rating.total} points scored. Unscored points are left out of the average. Market cap is shown and left out of the average.
      </span>
    </p>
  );
}

function PointRow({ point }: { point: RatingPoint }) {
  return (
    <div className="border-t border-border py-3 first:border-t-0">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-medium">{point.label}</p>
        {point.rated ? (
          <p className="tabular-nums text-sm">
            {point.score == null ? "—" : point.score}
            <span className="text-muted-foreground"> / 10</span>
          </p>
        ) : (
          <p className={`text-xs ${point.caution ? "font-medium text-rose-700 dark:text-rose-400" : "text-muted-foreground"}`}>
            {point.caution ?? "Not scored"}
          </p>
        )}
      </div>
      <p className={`mt-1 text-sm ${point.caution ? "text-rose-700 dark:text-rose-400" : ""}`}>{point.reading}</p>
      <p className="mt-1 text-xs text-muted-foreground">{point.standard}</p>
    </div>
  );
}

export function StockRatingPanel({ file, onSaved }: { file: StockFile; onSaved: (body: Payload) => void }) {
  const rating = rateStock(file);
  const quantitative = rating.points.filter((point) => point.group === "quantitative");
  const qualitative = rating.points.filter((point) => point.group === "qualitative");
  const [drafts, setDrafts] = useState<Record<string, { score: string; note: string }>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const next: Record<string, { score: string; note: string }> = {};
    for (const point of QUALITATIVE_POINTS) {
      const mark = file.ratings?.[point.id];
      next[point.id] = { score: mark?.score == null ? "" : String(mark.score), note: mark?.note ?? "" };
    }
    setDrafts(next);
  }, [file]);

  async function save(id: QualitativeId) {
    const draft = drafts[id] ?? { score: "", note: "" };
    const trimmed = draft.score.trim();
    const score = trimmed === "" ? null : Number(trimmed);
    setSaving(id);
    setError(null);
    try {
      const response = await fetch(`/api/stocks/${encodeURIComponent(file.symbol)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ratings: { [id]: { score, note: draft.note } } }),
      });
      const body = (await response.json()) as Payload & { error?: string };
      if (!response.ok) {
        setError(body.error ?? "The rating could not be saved.");
        return;
      }
      onSaved(body);
    } catch {
      setError("The rating could not be saved.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rating</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ScoreLine rating={rating} />
        <p className="text-xs text-muted-foreground">
          Each point is scored against the standard under it. The combined figure is the average of the points that have a number. This is a checklist, not a buy or sell call.
        </p>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Quantitative</p>
          {quantitative.map((point) => (
            <PointRow key={point.id} point={point} />
          ))}
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Qualitative</p>
          <p className="mt-1 text-xs text-muted-foreground">These three stay blank until you set them. A refresh keeps the score and the note.</p>
          {qualitative.map((point) => {
            const draft = drafts[point.id] ?? { score: "", note: "" };
            return (
              <div key={point.id} className="border-t border-border py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium">{point.label}</p>
                  <p className="tabular-nums text-sm">
                    {point.score == null ? "—" : point.score}
                    <span className="text-muted-foreground"> / 10</span>
                  </p>
                </div>
                <p className="mt-1 text-sm">{point.reading}</p>
                <p className="mt-1 text-xs text-muted-foreground">{point.standard}</p>
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <label className="text-xs text-muted-foreground">
                    Score
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step={1}
                      value={draft.score}
                      onChange={(event) =>
                        setDrafts((current) => ({ ...current, [point.id]: { ...draft, score: event.target.value } }))
                      }
                      className="mt-1 flex h-9 w-20 rounded-md border border-input bg-background px-2 text-sm tabular-nums"
                    />
                  </label>
                  <Button size="sm" variant="outline" disabled={saving === point.id} onClick={() => void save(point.id as QualitativeId)}>
                    {saving === point.id ? "Saving" : "Save"}
                  </Button>
                </div>
                <Textarea
                  value={draft.note}
                  onChange={(event) => setDrafts((current) => ({ ...current, [point.id]: { ...draft, note: event.target.value } }))}
                  placeholder="Why this score"
                  className="mt-2 min-h-[72px]"
                />
              </div>
            );
          })}
        </div>
        {error ? <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
      </CardContent>
    </Card>
  );
}
