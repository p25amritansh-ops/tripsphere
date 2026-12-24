import { CURATED, ORIGINS } from "@/data/curated";
import { MONTHS, todayIST } from "@/lib/format";
import { parseRequest } from "@/lib/nlu";
import type { Tag } from "@/lib/types";
import { ALIAS } from "../destinations";
import { photosOf } from "@/lib/photo";
import { climate, editReply, need, planAction, restaurants, stays, suggestions, transportSummary, type Action, type AiProvider, type Reply } from "./tools";

const PLACES = new Map<string, string>([
  ...CURATED.map((c) => [c.slug, c.slug] as [string, string]), ...Object.entries(ALIAS),
]);
const nextDate = (month?: number) => { const t = todayIST(); if (!month) return undefined; const y = +t.slice(0, 4) + (month < +t.slice(5, 7) ? 1 : 0), d = `${y}-${String(month).padStart(2, "0")}-15`; return d >= t ? d : `${y + 1}${d.slice(4)}`; };
const OSM = { label: "OpenStreetMap", url: "https://www.openstreetmap.org/copyright" }, METEO = { label: "Open-Meteo", url: "https://open-meteo.com/" };

/** Works with no AI key: reads the request with patterns and answers only from provider data. */
export const rules: AiProvider = {
  async reply(turns, { plan, homeCity }) {
    const text = turns.at(-1)!.content, p = parseRequest(text, PLACES);
    // A bare city name answers our own "where from?" question.
    const asked = turns.at(-2)?.role === "assistant" && /starting from|start from/i.test(turns.at(-2)!.content) ? turns.at(-3)?.content : undefined;
    if (asked && text.trim().split(/\s+/).length <= 4) Object.assign(p, { ...parseRequest(asked, PLACES), origin: text.replace(/^from\s+/i, "").replace(/[.!?]/g, "").trim() });
    const origin = p.origin ?? homeCity ?? plan?.inputs.origin.name, dest = p.destinations[0] ?? plan?.destination.slug;
    const say = (t: string, actions: Action[] = [], sources: Reply["sources"] = []): Reply => ({ text: t, actions, sources, engine: "rules" });
    const askOrigin = () => say("Which city are you starting from?");
    const month = p.month ?? +todayIST().slice(5, 7);

    if (plan && !(p.intent === "replan-day" && p.compact)) { const e = await editReply(text, plan); if (e) return { ...e, sources: [], engine: "rules" }; }

    switch (p.intent) {
      case "replan-day": {
        if (!plan) return say("Build or open a trip first, then I can change a day in it.");
        if (p.dayIndex! < 0 || p.dayIndex! >= plan.days.length) return say(`This trip has ${plan.days.length} day${plan.days.length === 1 ? "" : "s"}. Which one should I change?`);
        return say(`I can rebuild day ${p.dayIndex! + 1}${p.compact ? " with stops close together, so you drive less" : p.interests.length ? ` around ${p.interests.join(" and ")}` : ""}. Your other days stay as they are.`, [{ type: "replan-day", label: `Rebuild day ${p.dayIndex! + 1}`, index: p.dayIndex!, interests: p.interests, compact: p.compact }]);
      }
      case "plan": {
        if (!origin) return askOrigin();
        const a = await planAction({ origin, destination: dest!, days: p.days, budgetPerPerson: p.budget, start: nextDate(p.month), interests: p.interests, food: p.veg ? "veg" : "any" });
        const i = a.inputs;
        return say(`Ready to plan ${i.days} days from ${i.origin.name}${p.budget ? `, keeping to ₹${p.budget.toLocaleString("en-IN")} per person` : ""}. I've assumed 2 adults starting ${new Date(i.start).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}. You can change both on the plan.`, [a]);
      }
      case "compare": {
        const start = nextDate(p.month) ?? todayIST(), [a, b] = await Promise.all(p.destinations.slice(0, 2).map((d) => (p.month ? climate(d, `${start.slice(0, 7)}-01`, 28) : climate(d, start))));
        const line = (x: typeof a) => `${x.name}: about ${x.high}°C by day and ${x.low}°C at night, ${x.rainPerDayMm} mm rain a day. ${x.bestMonths.includes(month) ? `${MONTHS[month - 1]} is one of its best months.` : `Its best months are ${x.bestMonths.map((m) => MONTHS[m - 1]).join(", ") || "not known"}.`}${month === 12 || month < 3 ? ` ${x.seasonNote?.winter ?? ""}` : ""}`;
        const win = [a, b].filter((x) => x.bestMonths.includes(month));
        return say(`${line(a)}\n\n${line(b)}\n\n${win.length === 1 ? `For general sightseeing in ${MONTHS[month - 1]}, ${win[0].name} is the easier choice.` : "Neither is clearly better on season alone, so choose by what you want to do there."} Temperatures are the ${a.kind}.`, [], [METEO]);
      }
      case "transport": {
        if (!dest) return say("Where do you want to go?");
        if (!origin) return askOrigin();
        const t = await transportSummary(origin, dest, nextDate(p.month));
        const person = t.options.filter((o) => o.unit === "person" && o.status !== "test").sort((a, b) => a.low - b.low).slice(0, 4);
        if (!person.length) return say(`${t.from} and ${t.to} are close enough to go by local transport.`);
        return say(`Cheapest ways from ${t.from} to ${t.to}, one way per person:\n\n${person.map((o) => `• ${o.option}: ${o.price}, about ${o.time}`).join("\n")}\n\n${person.every((o) => o.status === "estimate") ? "These are planning estimates, not fares. Check IRCTC, an airline or a bus site before you decide." : "Prices marked live come from the provider."}`);
      }
      case "restaurants": {
        if (!dest) return say("Which city should I look in?");
        const near = plan?.destination.slug === dest && /hotel|stay|near me/.test(text.toLowerCase()) ? plan.hotel : null, r = await restaurants(dest, p.veg, near ?? undefined);
        if (!r.length) return say(`OpenStreetMap has no ${p.veg ? "places tagged vegetarian" : "restaurants"} there. That doesn't mean none exist, so ask your hotel or check a maps app.`, [], [OSM]);
        return say(`${near ? `Closest to ${near.name}` : `In ${(await need(dest)).name}`}${p.veg ? ", serving vegetarian food" : ""}:\n\n${r.map((x) => `• ${x.name}${x.cuisine ? ` (${x.cuisine})` : ""}, ${x.kmAway} km`).join("\n")}\n\nI don't have verified ratings for these.`, [], [OSM]);
      }
      case "hotels": {
        if (!dest) return say("Which city do you want to stay in?");
        const beach = /beach|sea/i.test(text), h = await stays(dest, beach);
        if (!h.length) return say("I couldn't find listed places to stay there.", [], [OSM]);
        return say(`${beach ? "Listed stays closest to a beach" : "Listed stays that score well on location and detail"}:\n\n${h.map((x) => `• ${x.name}${x.kmToBeach != null ? `, ${x.kmToBeach} km from the beach` : ""}`).join("\n")}\n\nNo prices or ratings here because I don't have verified ones. The Hotels page links to booking sites for your dates.`, [], [OSM]);
      }
      case "weather": {
        if (!dest) return say("Which destination do you mean?");
        const from = nextDate(p.month) ?? todayIST(), c = p.month ? await climate(dest, `${from.slice(0, 7)}-01`, 28) : await climate(dest, from); // one stormy week must not stand for a month
        return say(`${c.name}, ${c.dates}: around ${c.high}°C by day, ${c.low}°C at night and ${c.rainPerDayMm} mm of rain a day (${c.kind}).${c.bestMonths.length ? ` The best months are ${c.bestMonths.map((m) => MONTHS[m - 1]).join(", ")}.` : ""}`, [], [METEO]);
      }
      case "suggest": {
        const s = suggestions(month, p.interests);
        return { ...say(`${p.interests.length ? `For a ${p.interests.join(", ")} trip in ${MONTHS[month - 1]}` : `For ${MONTHS[month - 1]}`}, look at:\n\n${s.map((d) => `• ${d.name}: ${d.tagline}. Allow ${p.days ?? d.idealDays[0]} days.`).join("\n")}\n\nTell me which one and where you start, for example “plan ${s[0].name} from ${origin ?? ORIGINS[0].name}”.`), photos: photosOf(s) };
      }
      case "destination": {
        const d = await need(dest!), like: Tag[] = p.interests.filter((t) => t !== "food"), match = d.attractions.filter((a) => a.tags.some((t) => like.includes(t)));
        const list = like.length && match.length ? match : d.attractions, asksPlaces = /place|see|visit|sight|attraction|famous|explore|things to do|spots?/i.test(text) || (like.length > 0 && match.length > 0);
        const top = list.slice(0, 6), first = (s?: string) => s?.match(/^.{20,150}?[.!?](?=\s|$)/)?.[0] ?? "";
        const intro = asksPlaces ? `${like.length && match.length ? `For ${like.join(" and ")} in` : "Places to visit in"} ${d.name}:\n\n${top.map((a) => `• ${a.name}${first(a.about) ? `: ${first(a.about)}` : ""}`).join("\n")}` : `${d.about}\n\n${top.length ? `Start with ${top.slice(0, 4).map((a) => a.name).join(", ")}.` : ""}`;
        return { ...say(`${intro}${d.seasons ? `\n\nAllow ${d.idealDays[0]} to ${d.idealDays[1]} days.` : ""}`, [], [{ label: "Wikipedia", url: d.url }]), photos: photosOf(top) };
      }
      default:
        return say("I can plan trips, compare ways to travel, check weather and find places to stay or eat. Try “Plan a three-day trip to Goa from Nagpur under ₹20,000”.");
    }
  },
};
