import { Pool } from "pg";

const globalForDb = globalThis as typeof globalThis & { communityPool?: Pool };

export const db = globalForDb.communityPool ?? new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
});

if (process.env.NODE_ENV !== "production") {
  globalForDb.communityPool = db;
}
