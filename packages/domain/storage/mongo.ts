import { MongoClient, type Db } from "mongodb";
import { ConfigError } from "@/lib/config";

const globalMongo = globalThis as typeof globalThis & {
  __nrlMongo?: Promise<MongoClient>;
  __nrlMongoUri?: string;
};

/** Database name in the URI path. A URI with no path uses nifty-risk-lab. */
export function databaseName(uri: string): string {
  const path = uri.split("?")[0]?.replace(/^mongodb(\+srv)?:\/\/[^/]*/, "") ?? "";
  const name = path.replace(/^\//, "").split("/")[0]?.trim() ?? "";
  return name || "nifty-risk-lab";
}

export function mongoConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.MONGODB_URI?.trim());
}

export function mongoUri(env: NodeJS.ProcessEnv = process.env): string {
  const uri = env.MONGODB_URI?.trim() ?? "";
  if (!uri) throw new ConfigError("Set MONGODB_URI in the server environment.");
  return uri;
}

export async function closeMongo(): Promise<void> {
  const pending = globalMongo.__nrlMongo;
  globalMongo.__nrlMongo = undefined;
  globalMongo.__nrlMongoUri = undefined;
  if (!pending) return;
  const client = await pending;
  await client.close();
}

export async function getDb(): Promise<Db> {
  const uri = mongoUri();
  if (!globalMongo.__nrlMongo || globalMongo.__nrlMongoUri !== uri) {
    globalMongo.__nrlMongoUri = uri;
    const client = new MongoClient(uri, { ignoreUndefined: true });
    globalMongo.__nrlMongo = client.connect().catch((error: unknown) => {
      globalMongo.__nrlMongo = undefined;
      throw error;
    });
  }
  const client = await globalMongo.__nrlMongo;
  return client.db(databaseName(uri));
}
