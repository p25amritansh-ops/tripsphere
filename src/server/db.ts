import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;
const migrationsFolder = path.join(process.cwd(), "drizzle");

/** Postgres when DATABASE_URL is set. Otherwise an embedded Postgres in .data/, so the app runs with no setup. */
async function open(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const [{ default: postgres }, { drizzle }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js")]);
    return drizzle(postgres(url, { prepare: false, max: 5, connect_timeout: 8, idle_timeout: 20, max_lifetime: 300 }), { schema }) as unknown as DB; // prepare:false suits Supabase's transaction pooler
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set. A hosted deployment needs a real Postgres database.");
  const [{ PGlite }, { drizzle }, { migrate }, { mkdirSync }] = await Promise.all([import("@electric-sql/pglite"), import("drizzle-orm/pglite"), import("drizzle-orm/pglite/migrator"), import("node:fs")]);
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pg");
  if (!dir.startsWith("memory://")) mkdirSync(dir, { recursive: true });
  const db = drizzle(await PGlite.create(dir), { schema });
  await migrate(db, { migrationsFolder });
  return db as unknown as DB;
}

const store = globalThis as unknown as { __tripsphereDb?: Promise<DB> };
/**
 * Limits how long a query may take. A paused server can wake with a dead connection that never answers,
 * so on a timeout the pool is dropped and the next query opens a new one.
 */
export async function quick<T>(run: (db: DB) => PromiseLike<T>, ms = 4000): Promise<T> {
  const pool = getDb();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([pool.then(run), new Promise<never>((_, no) => { timer = setTimeout(() => { if (process.env.DATABASE_URL && store.__tripsphereDb === pool) store.__tripsphereDb = undefined; no(new Error("The database took too long")); }, ms); })]); }
  finally { clearTimeout(timer); }
}
export const getDb = () => (store.__tripsphereDb ??= open().catch((e) => { store.__tripsphereDb = undefined; throw e; }));
