import { afterEach, describe, expect, it } from "vitest";
import { listPnlDays, readFlowDoc } from "@/lib/storage/documents";

const previous = process.env.MONGODB_URI;

afterEach(() => {
  if (previous === undefined) delete process.env.MONGODB_URI;
  else process.env.MONGODB_URI = previous;
});

describe("saved data without MongoDB", () => {
  it("serves the seeded P&L and the cash series from the repo", async () => {
    delete process.env.MONGODB_URI;
    const days = await listPnlDays();
    expect(days.find((day) => day.date === "2026-12-10")).toMatchObject({
      pnl: -21.77,
      accounts: { NW0560: -10.26, SG3752: -11.51 },
    });
    expect(days.find((day) => day.date === "2026-12-11")).toMatchObject({
      pnl: -22.64,
      accounts: { NW0560: -11.20, SG3752: -11.44 },
    });
    expect(days.find((day) => day.date === "2026-12-14")).toMatchObject({
      pnl: -22.79,
      accounts: { NW0560: -11.31, SG3752: -11.48 },
    });
    expect(days.find((day) => day.date === "2026-12-15")).toMatchObject({
      pnl: -22.54,
      accounts: { NW0560: -11.56, SG3752: -10.98 },
    });
    expect(days.find((day) => day.date === "2026-12-16")).toMatchObject({
      pnl: -23.39,
      accounts: { NW0560: -11.66, SG3752: -11.73 },
    });
    expect(days.find((day) => day.date === "2026-12-17")).toMatchObject({
      pnl: -23.19,
      accounts: { NW0560: -11.41, SG3752: -11.78 },
    });
    expect(days.find((day) => day.date === "2026-12-18")).toMatchObject({
      pnl: -22.36,
      accounts: { NW0560: -11.15, SG3752: -11.21 },
    });
    expect(days.find((day) => day.date === "2026-12-21")).toMatchObject({
      pnl: -22.84,
      accounts: { NW0560: -11.36, SG3752: -11.48 },
    });
    expect(days.find((day) => day.date === "2026-12-22")).toMatchObject({
      pnl: -23.18,
      accounts: { NW0560: -11.40, SG3752: -11.78 },
    });
    expect(days.find((day) => day.date === "2026-12-23")).toMatchObject({
      pnl: -22.96,
      accounts: { NW0560: -11.36, SG3752: -11.60 },
    });
    expect(days.find((day) => day.date === "2026-12-24")).toMatchObject({
      pnl: -23.69,
      accounts: { NW0560: -11.46, SG3752: -12.23 },
    });
    expect(days.find((day) => day.date === "2026-12-28")).toMatchObject({
      pnl: -23.29,
      accounts: { NW0560: -11.30, SG3752: -11.99 },
    });
    expect(days.find((day) => day.date === "2026-12-29")).toMatchObject({
      pnl: -23.43,
      accounts: { NW0560: -11.34, SG3752: -12.09 },
    });
    expect(days.find((day) => day.date === "2026-12-30")).toMatchObject({
      pnl: -24.48,
      accounts: { NW0560: -11.46, SG3752: -13.02 },
    });
    expect(days.find((day) => day.date === "2026-12-31")).toMatchObject({
      pnl: -24.26,
      accounts: { NW0560: -11.41, SG3752: -12.85 },
    });
    expect(days.find((day) => day.date === "2027-01-01")).toMatchObject({
      pnl: -23.84,
      accounts: { NW0560: -11.38, SG3752: -12.46 },
    });
    expect(days.find((day) => day.date === "2026-12-08")?.capitalAdjustment).toBe(-1.43);
    const flows = await readFlowDoc();
    expect(flows?.entries["2026-12-09"]).toEqual({ fii: 3412.23, dii: -654.44 });
    expect(flows?.entries["2026-12-10"]).toEqual({ fii: 4985.56, dii: 3944.39 });
    expect(flows?.entries["2026-12-15"]).toEqual({ fii: 1068.2, dii: -2475.95 });
    expect(flows?.missed).not.toContain("2026-12-15");
    expect(flows?.entries["2026-12-18"]).toEqual({ fii: 4126.17, dii: -150.79 });
    expect(flows?.missed).not.toContain("2026-12-18");
    expect(flows?.entries["2026-12-31"]).toEqual({ fii: 1492.62, dii: 1282.5 });
    expect(flows?.missed).not.toContain("2026-12-31");
  });
});
