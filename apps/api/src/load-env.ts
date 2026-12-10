import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

try {
  const text = readFileSync(path.join(root, ".env.local"), "utf8");
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2];
  }
} catch {
  // A missing .env.local is fine when the variables are already in the environment.
}

if (!process.env.WEB_ORIGIN && process.env.NODE_ENV !== "production") {
  process.env.WEB_ORIGIN = "http://localhost:3000";
}
if (!process.env.PORT) process.env.PORT = "4000";
