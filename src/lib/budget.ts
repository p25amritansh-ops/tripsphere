import { nightlyOf } from "./hotels";
import { groupCost } from "./transport";
import type { Plan, Style } from "./types";

/** Daily spending assumptions in rupees. Users can overwrite every line in the budget table. */
export const SPEND: Record<Style, { room: number; food: number; perKm: number; minLocal: number; entry: number; activity: number; shopping: number }> = {
  budget: { room: 1200, food: 500, perKm: 13, minLocal: 200, entry: 50, activity: 75, shopping: 100 },
  balanced: { room: 3000, food: 1000, perKm: 20, minLocal: 450, entry: 80, activity: 350, shopping: 300 },
  premium: { room: 8000, food: 2400, perKm: 32, minLocal: 1200, entry: 150, activity: 1200, shopping: 1000 },
};
const CHILD = 0.6;

export interface Line { key: string; label: string; amount: number; basis: string; edited: boolean }

export function budget(plan: Pick<Plan, "inputs" | "days" | "transport" | "transportId" | "hotel" | "overrides">, style: Style = plan.inputs.style) {
  const { adults, children, rooms, days } = plan.inputs, people = adults + children, eaters = adults + children * CHILD, s = SPEND[style];
  const nights = Math.max(0, days - 1), vehicles = Math.ceil(people / 4);
  const option = plan.transport.find((o) => o.id === plan.transportId);
  const kms = plan.days.reduce((a, d) => a + d.items.reduce((b, x) => b + (x.travel?.km ?? 0), 0), 0);
  const paid = plan.days.reduce((a, d) => a + d.items.filter((x) => x.paid).length, 0);
  const sameStyle = style === plan.inputs.style;
  const room = plan.hotel && nightlyOf(plan.hotel), rate = room?.rate ?? s.room; // the chosen stay sets the rate at every spending level

  const base: [string, string, number, string][] = [
    ["travel", "Return travel", option ? groupCost(option, people) * 2 : 0, option ? `${option.title}, both ways, middle of the ${option.kind === "live" ? "fare" : "estimated"} range` : "No long-distance travel needed"],
    ["stay", "Hotel", rate * rooms * nights, `${nights} night${nights === 1 ? "" : "s"} × ${rooms} room${rooms === 1 ? "" : "s"} at ₹${Math.round(rate).toLocaleString("en-IN")}${plan.hotel ? ` for ${plan.hotel.name}` : ""} (${room?.basis ?? `our guess for a ${style === "budget" ? "budget-friendly" : style} stay`})`],
    ["food", "Food", s.food * eaters * days, `₹${s.food.toLocaleString("en-IN")} per adult per day, children at 60%`],
    ["local", "Local transport", Math.max(kms * s.perKm, s.minLocal * days) * vehicles, `${Math.round(kms)} km in your itinerary at about ₹${s.perKm} per km`],
    ["entry", "Entry tickets", paid * s.entry * people, `${paid} ticketed sight${paid === 1 ? "" : "s"} at about ₹${s.entry} each for Indian visitors`],
    ["activity", "Activities", s.activity * people * days, `₹${s.activity.toLocaleString("en-IN")} per person per day`],
    ["shopping", "Shopping", s.shopping * people * days, `₹${s.shopping.toLocaleString("en-IN")} per person per day`],
  ];
  // Hand-edited amounts belong to the chosen plan, so tier comparisons ignore them.
  const use = sameStyle ? plan.overrides : {};
  const lines: Line[] = base.map(([key, label, amount, basis]) => ({ key, label, basis: key in use ? "Your amount" : basis, amount: Math.round(use[key] ?? amount), edited: key in use }));
  const sum = lines.reduce((a, l) => a + l.amount, 0);
  lines.push({ key: "misc", label: "Miscellaneous", amount: Math.round(use.misc ?? sum * 0.07), basis: "misc" in use ? "Your amount" : "7% of the rest", edited: "misc" in use });
  const total = lines.reduce((a, l) => a + l.amount, 0);
  return { lines, total, perPerson: Math.round(total / people), perDay: Math.round(total / days) };
}

/** The most comfortable style that stays inside a per-person budget. */
export function styleForBudget(plan: Parameters<typeof budget>[0], limit: number): Style {
  return (["premium", "balanced", "budget"] as const).find((s) => budget({ ...plan, overrides: {} }, s).perPerson <= limit) ?? "budget";
}
