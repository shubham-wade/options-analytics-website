import { describe, expect, it } from "vitest";
import { databaseName } from "@/lib/storage/mongo";

describe("databaseName", () => {
  it("reads the database in the URI and defaults when the path is empty", () => {
    expect(databaseName("mongodb://127.0.0.1:27017/nifty-risk-lab")).toBe("nifty-risk-lab");
    expect(databaseName("mongodb://127.0.0.1:27017/nifty-risk-lab?retryWrites=true")).toBe("nifty-risk-lab");
    expect(databaseName("mongodb://127.0.0.1:27017")).toBe("nifty-risk-lab");
  });
});
