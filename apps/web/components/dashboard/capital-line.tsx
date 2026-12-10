const QUOTES = [
  "Protect your capital. Opportunities never run out—the market will be open tomorrow, but your capital won't if you blow it today.",
  "Making zero today is a win, as long as you don't lose.",
  "Cash is a position. Sometimes the best trade you can make is no trade at all. - Mark Minervini",
  "Amateurs think about how much money they can make. Professionals think about how much money they could lose. - Jack Schwager",
  "Money is made by sitting, not trading. - Edwin Lefèvre",
  "There is time to go long, time to go short, and time to go fishing. - Jesse Livermore",
  "Rule No. 1: Never lose money. Rule No. 2: Never forget rule No. 1. - Warren Buffett",
  "Don't focus on making money; focus on protecting what you have. - Paul Tudor Jones",
  "There are old traders and there are bold traders, but there are very few old, bold traders. - Ed Seykota",
];

function QuoteSet({ copy }: { copy: string }) {
  return (
    <div className="nrl-capital-set">
      {QUOTES.map((quote) => (
        <span key={`${copy}-${quote}`}>{quote}</span>
      ))}
    </div>
  );
}

export function CapitalLine() {
  return (
    <div className="nrl-capital-line" role="note">
      <p className="sr-only">{QUOTES.join(" ")}</p>
      <div className="nrl-capital-track" style={{ ["--nrl-run" as string]: `${QUOTES.length * 18}s` }} aria-hidden="true">
        <QuoteSet copy="a" />
        <QuoteSet copy="b" />
      </div>
    </div>
  );
}
