import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
  resolve: {
    alias: [
      {
        find: /^@\/lib\//,
        replacement: `${path.resolve(__dirname, "packages/domain").replace(/\\/g, "/")}/`,
      },
    ],
  },
});
