import { z } from "zod";
import { currentUser } from "./auth";
import { allow } from "./cache";

export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }

/** Wraps a route: same-origin check on writes, rate limit, and errors that never leak internals. */
export function api<C>(fn: (req: Request, ctx: C) => Promise<unknown>, limit: { name: string; max: number; seconds?: number } = { name: "api", max: 120 }) {
  return async (req: Request, ctx: C) => {
    try {
      const origin = req.headers.get("origin");
      if (req.method !== "GET" && origin && new URL(origin).host !== (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))) throw new HttpError(403, "Request blocked");
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
      if (!(await allow(`${limit.name}:${ip}`, limit.max, limit.seconds ?? 60))) throw new HttpError(429, "Too many requests. Wait a minute and try again.");
      const out = await fn(req, ctx);
      return out instanceof Response ? out : Response.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof z.ZodError) return Response.json({ error: "Some details need fixing", fields: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, { status: 400 });
      if (e instanceof SyntaxError) return Response.json({ error: "The request was not valid JSON" }, { status: 400 });
      console.error("[api]", new URL(req.url).pathname, e);
      return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
    }
  };
}
export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Log in to continue");
  return u;
}
export const uuid = (s: string) => { if (!z.uuid().safeParse(s).success) throw new HttpError(404, "Not found"); return s; };
