"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createAuthClient } from "better-auth/react";
import type { Plan } from "./types";

export const authClient = createAuthClient();

export class ApiError extends Error { constructor(message: string, public status: number, public fields: { path: string; message: string }[] = []) { super(message); } }
export async function call<T>(url: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  let r: Response;
  try { r = await fetch(url, { method, signal, headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch (e) { if (signal?.aborted) throw e; throw new ApiError("You seem to be offline. Check your connection and try again.", 0); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(data.fields?.[0]?.message ?? data.error ?? "Something went wrong. Try again.", r.status, data.fields);
  return data as T;
}
/** GET with loading and error state. Pass null to wait. */
export function useApi<T>(url: string | null) {
  const [state, set] = useState<{ url: string | null; n: number; data?: T; error?: ApiError }>({ url: null, n: -1 }), [n, setN] = useState(0);
  useEffect(() => {
    if (!url) return;
    const c = new AbortController();
    call<T>(url, "GET", undefined, c.signal).then((data) => set({ url, n, data }), (error) => { if (!c.signal.aborted) set({ url, n, error }); });
    return () => c.abort();
  }, [url, n]);
  const current = state.url === url;
  return { data: current ? state.data : undefined, error: current ? state.error : undefined, loading: !!url && (!current || state.n !== n), reload: () => setN((x) => x + 1) };
}

/** The unsaved plan and recent destinations live in this browser until someone saves a trip. */
function stored<T>(key: string) {
  const listeners = new Set<() => void>();
  let raw: string | null | undefined, value: T | null = null;
  const read = () => { let now: string | null = null; try { now = localStorage.getItem(key); } catch {} if (now !== raw) { raw = now; try { value = now ? JSON.parse(now) : null; } catch { value = null; } } return value; };
  const set = (v: T | null) => { try { if (v) localStorage.setItem(key, JSON.stringify(v)); else localStorage.removeItem(key); } catch {} listeners.forEach((l) => l()); };
  const use = () => useSyncExternalStore((l) => { listeners.add(l); addEventListener("storage", l); return () => { listeners.delete(l); removeEventListener("storage", l); }; }, read, () => null);
  return { read, set, use };
}
export const draft = stored<Plan>("tripsphere.draft.v1");
export const recent = stored<{ slug: string; name: string }[]>("tripsphere.recent.v1");

/** The plan on screen (draft or saved trip), so the assistant can talk about it and change it. */
let open: { plan: Plan; change: (p: Plan) => void } | null = null;
export const openPlan = { get: () => open, set: (v: typeof open) => { open = v; } };
export const askAssistant = (text?: string) => dispatchEvent(new CustomEvent("tripsphere:ask", { detail: text }));
