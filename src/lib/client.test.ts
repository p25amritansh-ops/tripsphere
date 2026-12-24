import { afterEach, expect, it, vi } from "vitest";
import { call } from "./client";

const reply = (status: number, body: string) => new Response(body, { status });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const run = async (url: string, method: string, ...answers: (() => Promise<Response>)[]) => {
  vi.useFakeTimers(); vi.stubGlobal("navigator", { onLine: true });
  const f = vi.fn(); answers.forEach((a) => f.mockImplementationOnce(a)); vi.stubGlobal("fetch", f);
  const out = call(url, method, method === "GET" ? undefined : {}).then((v) => ({ v }), (e: Error) => ({ e: e.message }));
  await vi.advanceTimersByTimeAsync(70_000);
  return { out: await out, calls: f.mock.calls.length };
};
const hangs = (_: string, init?: RequestInit) => new Promise<Response>((_ok, no) => init!.signal!.addEventListener("abort", () => no(new Error("aborted"))));

it("plans again by itself when the host answers with an error page", async () => {
  expect(await run("/api/plan", "POST", async () => reply(504, "<html>timeout"), async () => reply(200, '{"a":1}'))).toEqual({ out: { v: { a: 1 } }, calls: 2 });
});
it("gives up on a server that never answers, and says so", async () => {
  const r = await run("/api/plan", "POST", hangs as never, hangs as never);
  expect(r.calls).toBe(2); expect((r.out as { e: string }).e).toMatch(/taking too long/);
});
it("never repeats a save, or a request the server refused", async () => {
  expect((await run("/api/trips", "POST", async () => reply(500, "{}"))).calls).toBe(1);
  expect(await run("/api/plan", "POST", async () => reply(400, '{"error":"Bad date"}'))).toEqual({ out: { e: "Bad date" }, calls: 1 });
});
