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
    expect(days.find((day) => day.date === "2026-12-08")?.capitalAdjustment).toBe(-1.43);
    const flows = await readFlowDoc();
    expect(flows?.entries["2026-12-09"]).toEqual({ fii: 3412.23, dii: -654.44 });
    expect(flows?.entries["2026-12-10"]).toEqual({ fii: 4985.56, dii: 3944.39 });
  });
});
