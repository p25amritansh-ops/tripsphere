import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "@/server/crypto";
import { parseSachet } from "@/server/providers/news";
import { parseRequest } from "./nlu";
import { remindersFor } from "./reminders";

const places = new Map([["goa", "goa"], ["manali", "manali"], ["kashmir", "kashmir"], ["delhi", "delhi"], ["jaipur", "jaipur"], ["visakhapatnam", "visakhapatnam"], ["vizag", "visakhapatnam"]]);
describe("assistant requests from the brief", () => {
  it.each([
    ["Plan a three-day trip to Goa from Nagpur under ₹20,000", { intent: "plan", destinations: ["goa"], origin: "nagpur", days: 3, budget: 20000 }],
    ["Which is better in January, Manali or Kashmir?", { intent: "compare", destinations: ["manali", "kashmir"], month: 1 }],
    ["Suggest a honeymoon trip for five days", { intent: "suggest", days: 5, interests: ["romantic"] }],
    ["Create a budget itinerary for Visakhapatnam", { intent: "plan", destinations: ["visakhapatnam"] }],
    ["Find vegetarian restaurants in Jaipur", { intent: "restaurants", destinations: ["jaipur"], veg: true }],
    ["Which is the cheapest way to reach Delhi?", { intent: "transport", destinations: ["delhi"] }],
    ["Replace the second day with adventure activities", { intent: "replan-day", dayIndex: 1, interests: ["adventure"] }],
    ["Plan 4 days in Vizag for 1.5 lakh", { intent: "plan", destinations: ["visakhapatnam"], days: 4 }],
  ])("%s", (text, want) => expect(parseRequest(text, places)).toMatchObject(want));
});

it("reads the NDMA alert feed and drops unsafe links", () => {
  const row = (href: string) => `<dt><a href="${href}">Thunderstorm &amp; rain over Goa</a></dt><dd><span class="comments">Wed, 23 Dec 2026 06:00:00 +0530</span></dd>`;
  const out = parseSachet(row("https://sachet.ndma.gov.in/FetchXMLFile?id=1") + row("javascript:FetchXMLFile"));
  expect(out).toEqual([{ url: "https://sachet.ndma.gov.in/FetchXMLFile?id=1", title: "Thunderstorm & rain over Goa", date: "2026-12-23T00:30:00.000Z", source: "NDMA Sachet", kind: "official" }]);
});

it("encrypts with a fresh nonce and rejects tampering", () => {
  const a = encrypt("4512345678"), b = encrypt("4512345678");
  expect(a).not.toBe(b); expect(decrypt(a)).toBe("4512345678"); expect(() => decrypt(a.slice(0, -4) + (a.endsWith("AAAA") ? "BBBB" : "AAAA"))).toThrow();
});

it("schedules reminders in Indian time and drops past ones", () => {
  const trip = { title: "Goa", startDate: "2027-02-10" }, train = { id: "b", type: "train" as const, provider: "IR", startsAt: new Date("2027-02-10T06:00:00+05:30"), endsAt: null };
  const all = remindersFor(trip, { days: [] }, [train], new Date("2027-01-01")), by = Object.fromEntries(all.map((r) => [r.key, r.dueAt.toISOString()]));
  expect(by).toEqual({ week: "2027-02-03T03:30:00.000Z", documents: "2027-02-08T12:30:00.000Z", tomorrow: "2027-02-09T03:30:00.000Z", "b-24h": "2027-02-09T00:30:00.000Z", "b-4h": "2027-02-09T20:30:00.000Z" });
  expect(remindersFor(trip, { days: [] }, [train], new Date("2027-03-01"))).toEqual([]);
});
