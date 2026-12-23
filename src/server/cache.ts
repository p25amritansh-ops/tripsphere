import { eq, lt, sql } from "drizzle-orm";
import { getDb } from "./db";
import { apiCache, rateLimit } from "./schema";

export interface Cached<T> { value: T; fetchedAt: string; stale: boolean }

/** Serves fresh cache, else calls the provider, else falls back to an expired copy marked stale. */
export async function cached<T>(key: string, minutes: number, load: () => Promise<T>): Promise<Cached<T>> {
  const db = await getDb(), now = new Date();
  const [hit] = await db.select().from(apiCache).where(eq(apiCache.key, key));
  if (hit && hit.expiresAt > now) return { value: hit.value as T, fetchedAt: hit.fetchedAt.toISOString(), stale: false };
  try {
    const value = await load(), row = { value: value as object, fetchedAt: now, expiresAt: new Date(+now + minutes * 60e3) };
    await db.insert(apiCache).values({ key, ...row }).onConflictDoUpdate({ target: apiCache.key, set: row });
    return { value, fetchedAt: now.toISOString(), stale: false };
  } catch (e) {
    console.warn(`[provider] ${key.split(":")[0]}: ${(e as Error).message}`);
    if (hit) return { value: hit.value as T, fetchedAt: hit.fetchedAt.toISOString(), stale: true };
    throw e;
  }
}
export const purgeCache = async () => (await getDb()).delete(apiCache).where(lt(apiCache.expiresAt, new Date(Date.now() - 7 * 864e5)));

/** Fixed-window counter in the database, so it holds across serverless instances. */
export async function allow(key: string, max: number, seconds: number) {
  const now = Date.now(), from = now - seconds * 1000;
  const [r] = await (await getDb()).insert(rateLimit).values({ id: `app:${key}`, key: `app:${key}`, count: 1, lastRequest: now }).onConflictDoUpdate({
    target: rateLimit.key,
    set: { count: sql`case when ${rateLimit.lastRequest} < ${from} then 1 else ${rateLimit.count} + 1 end`, lastRequest: sql`case when ${rateLimit.lastRequest} < ${from} then ${now} else ${rateLimit.lastRequest} end` },
  }).returning({ count: rateLimit.count });
  return r.count <= max;
}

export async function getJson<T = any>(url: string, init: RequestInit & { timeout?: number } = {}): Promise<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { timeout = 8000, ...rest } = init;
  const r = await fetch(url, { ...rest, cache: "no-store", signal: AbortSignal.timeout(timeout), headers: { "User-Agent": "TripSphere/0.1", ...rest.headers } });
  if (!r.ok) throw new Error(`${new URL(url).host} returned ${r.status}`);
  return r.json();
}
