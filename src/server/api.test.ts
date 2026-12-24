import { beforeAll, describe, expect, it, vi } from "vitest";
import { getDestination } from "./destinations";
import type { Inputs, Plan } from "@/lib/types";

let cookie = "";
vi.mock("next/headers", () => ({ headers: async () => new Headers({ cookie }) }));

const base = "http://localhost:3000", ctx = (params: Record<string, string>) => ({ params: Promise.resolve(params) }) as never;
const req = (path: string, method = "GET", body?: unknown, extra: Record<string, string> = {}) => new Request(base + path, { method, headers: { "content-type": "application/json", host: "localhost:3000", origin: base, cookie, ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
const signUp = async (email: string) => { cookie = ""; const { getAuth } = await import("./auth"); const r = await (await getAuth()).handler(req("/api/auth/sign-up/email", "POST", { email, name: "Test Person", password: "correct-horse-battery" })); expect(r.status).toBe(200); return r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "); };

let alice = "", bob = "", plan: Plan, id = "";
beforeAll(async () => {
  process.env.PGLITE_DIR = "memory://"; delete process.env.DATABASE_URL;
  alice = await signUp("alice@example.test"); bob = await signUp("bob@example.test");
  const { buildItinerary } = await import("@/lib/planner"), d = (await getDestination("goa"))!;
  const inputs: Inputs = { origin: { name: "Pune", lat: 18.52, lon: 73.86, iata: "PNQ", station: "PUNE" }, destination: "goa", start: "2027-02-10", days: 2, adults: 2, children: 0, rooms: 1, style: "budget", interests: [], pace: "balanced", food: "any", arriveAt: 720, leaveAt: 1020 };
  const { attractions: _a, restaurants: _r, hotels: _h, ...destination } = d; void _a; void _r; void _h;
  plan = { version: 1, inputs, destination, ...buildItinerary({ dest: d, inputs, base: d.hotels[0], weather: [] }), weather: [], transport: [], transportId: "", hotel: { ...d.hotels[0] }, notes: [], overrides: {}, createdAt: new Date().toISOString() } as Plan;
}, 60_000);

describe("accounts and trips", () => {
  it("refuses signed-out requests and cross-site writes", async () => {
    const { GET, POST } = await import("@/app/api/trips/route"); cookie = "";
    expect((await GET(req("/api/trips"), ctx({}))).status).toBe(401);
    cookie = alice; expect((await POST(req("/api/trips", "POST", {}, { origin: "https://evil.example" }), ctx({}))).status).toBe(403);
    expect((await POST(req("/api/trips", "POST", { title: "x" }), ctx({}))).status).toBe(400);
  });
  it("saves a trip that only its owner can read, change, share or delete", async () => {
    cookie = alice; const { POST } = await import("@/app/api/trips/route"), one = await import("@/app/api/trips/[id]/route"), share = await import("@/app/api/trips/[id]/share/route"), bookings = await import("@/app/api/trips/[id]/bookings/route");
    const r = await POST(req("/api/trips", "POST", { title: "Goa", plan }), ctx({})), out = await r.json(); expect(r.status, JSON.stringify(out)).toBe(200); id = out.id;
    const train = { type: "train", provider: "Indian Railways", reference: "1234567890", startsAt: "2027-02-10T06:00:00+05:30", details: { number: "12780" } };
    expect((await POST(req("/x", "POST", { title: "Goa", plan: { ...plan, hotel: { ...plan.hotel, url: "javascript:alert(1)" } } }), ctx({}))).status).toBe(400);
    cookie = bob;
    expect((await one.GET(req("/x"), ctx({ id }))).status).toBe(404);
    expect((await one.PUT(req("/x", "PUT", { title: "Mine", plan }), ctx({ id }))).status).toBe(404);
    expect((await one.DELETE(req("/x", "DELETE"), ctx({ id }))).status).toBe(404);
    expect((await share.POST(req("/x", "POST", {}), ctx({ id }))).status).toBe(404);
    expect((await bookings.POST(req("/x", "POST", train), ctx({ id }))).status).toBe(404);
    cookie = alice;
    expect((await bookings.POST(req("/x", "POST", { ...train, reference: "123" }), ctx({ id }))).status).toBe(400);
    expect((await bookings.POST(req("/x", "POST", train), ctx({ id }))).status).toBe(200);
    const mine = await (await one.GET(req("/x"), ctx({ id }))).json();
    expect(mine.bookings[0].reference).toBe("1234567890");
  });
  it("encrypts booking references and never shares them", async () => {
    const { getDb } = await import("./db"), { booking, notification } = await import("./schema"), db = await getDb();
    const [b] = await db.select().from(booking); expect(b.reference).not.toContain("1234567890");
    expect((await db.select().from(notification)).map((n) => n.key)).toEqual(expect.arrayContaining(["week", "tomorrow", `${b.id}-24h`]));
    cookie = alice; const { POST, DELETE } = await import("@/app/api/trips/[id]/share/route"), { getShared } = await import("./trips");
    const { shareToken } = await (await POST(req("/x", "POST", {}), ctx({ id }))).json();
    const seen = await getShared(shareToken); expect(seen?.title).toBe("Goa"); expect(JSON.stringify(seen)).not.toContain("1234567890");
    await DELETE(req("/x", "DELETE"), ctx({ id })); expect(await getShared(shareToken)).toBeNull();
  });
  it("shares an unsaved plan without an account, and stops when the link expires", async () => {
    cookie = ""; const { POST } = await import("@/app/api/share/route"), { getShared } = await import("./trips"), { getDb } = await import("./db"), { apiCache } = await import("./schema");
    const r = await (await POST(req("/api/share", "POST", { title: "Goa", plan }), ctx({}))).json();
    expect((await getShared(r.token))?.plan.destination.name).toBe("Goa"); expect(await getShared("nope")).toBeNull();
    expect((await POST(req("/api/share", "POST", { title: "Goa", plan: { ...plan, hotel: { ...plan.hotel, url: "javascript:alert(1)" } } }), ctx({}))).status).toBe(400);
    await (await getDb()).update(apiCache).set({ expiresAt: new Date(0) }); expect(await getShared(r.token)).toBeNull();
  });
  it("another person cannot change or delete a booking", async () => {
    const { getDb } = await import("./db"), { booking } = await import("./schema"), [b] = await (await getDb()).select().from(booking), { DELETE } = await import("@/app/api/bookings/[id]/route");
    cookie = bob; expect((await DELETE(req("/x", "DELETE"), ctx({ id: b.id }))).status).toBe(404);
    cookie = alice; expect((await DELETE(req("/x", "DELETE"), ctx({ id: b.id }))).status).toBe(200);
  });
  it("deleting an account removes everything it owned", async () => {
    cookie = alice; const { getAuth } = await import("./auth"), { getDb } = await import("./db"), { trip, notification } = await import("./schema");
    expect((await (await getAuth()).handler(req("/api/auth/delete-user", "POST", { password: "correct-horse-battery" }))).status).toBe(200);
    expect(await (await getDb()).select().from(trip)).toHaveLength(0); expect(await (await getDb()).select().from(notification)).toHaveLength(0);
  });
  it("gives up on a database that never answers", async () => {
    const { quick } = await import("./db"); await expect(quick(() => new Promise(() => {}), 30)).rejects.toThrow(/too long/);
  });
  it("runs reminders only with the right secret", async () => {
    const { GET } = await import("@/app/api/cron/reminders/route"); delete process.env.CRON_SECRET;
    expect((await GET(req("/x", "GET", undefined, { authorization: "Bearer undefined" }))).status).toBe(401);
    process.env.CRON_SECRET = "test-only"; expect((await GET(req("/x", "GET", undefined, { authorization: "Bearer nope-only" }))).status).toBe(401);
    expect((await GET(req("/x", "GET", undefined, { authorization: "Bearer test-only" }))).status).toBe(200);
  });
});

describe("towns that share a name", () => {
  it("opens the town that was picked, not the biggest one", async () => {
    const town = (name: string, admin1: string, latitude: number, longitude: number, population: number) => ({ name, admin1, latitude, longitude, population, feature_code: "PPL" });
    const all = [town("Bil\u0101spur", "Chhattisgarh", 22.08, 82.155, 330_000), town("Bilaspur", "Himachal Pradesh", 31.33, 76.757, 13_000), town("Aurangabad", "Bihar", 24.752, 84.374, 100_000), town("Srinagar", "Jammu and Kashmir", 34.09, 74.81, 1_000_000)];
    vi.stubGlobal("fetch", async (u: string | URL) => { const url = new URL(String(u)), q = url.searchParams.get("name")?.toLowerCase(); return Response.json(q ? { results: all.filter((x) => x.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() === q) } : { query: { pages: [] }, elements: [] }); });
    try {
      const { searchPlaces } = await import("./destinations"), find = async (q: string, state: string) => (await searchPlaces(q)).find((x) => x.state === state)!.slug;
      const slugs = (await searchPlaces("bilaspur")).map((x) => x.slug); expect(new Set(slugs).size).toBe(2);
      expect(await getDestination(await find("bilaspur", "Himachal Pradesh"))).toMatchObject({ state: "Himachal Pradesh", lat: 31.33 });
      expect((await getDestination("bilaspur"))!.state).toBe("Chhattisgarh"); // links and trips saved before towns had their own names
      expect((await getDestination(await find("aurangabad", "Bihar")))!.state).toBe("Bihar");
      expect(await find("srinagar", "Jammu and Kashmir")).toBe("kashmir");
      expect(await getDestination("bilaspur_10.00_77.00")).toBeNull();
    } finally { vi.unstubAllGlobals(); }
  });
});
