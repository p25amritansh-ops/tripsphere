import { addDays, clock, day } from "./format";
import type { Plan } from "./types";

export interface Reminder { key: string; title: string; body: string; dueAt: Date }
export interface BookingTimes { id: string; type: "train" | "flight" | "hotel" | "bus" | "cab"; provider: string; number?: string; from?: string; startsAt: Date; endsAt: Date | null }

const ist = (date: string, hour: number) => new Date(`${date}T${String(hour).padStart(2, "0")}:00:00+05:30`);
const when = (d: Date) => d.toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const NAME = { train: "Train", flight: "Flight", bus: "Bus", cab: "Cab", hotel: "Hotel" };

/** Every reminder a trip should have. Ones already in the past are dropped. */
export function remindersFor(trip: { title: string; startDate: string }, plan: Pick<Plan, "days">, bookings: BookingTimes[], now = new Date()): Reminder[] {
  const out: Reminder[] = [
    { key: "week", title: `${trip.title} is a week away`, body: "Check your tickets, hotel and the weather forecast.", dueAt: ist(addDays(trip.startDate, -7), 9) },
    { key: "documents", title: "Pack your documents", body: "Carry a government photo ID for every traveller, plus tickets and hotel confirmations.", dueAt: ist(addDays(trip.startDate, -2), 18) },
    { key: "tomorrow", title: `${trip.title} starts tomorrow`, body: "Reconfirm your departure time and how you will get there.", dueAt: ist(addDays(trip.startDate, -1), 9) },
  ];
  plan.days.forEach((d, i) => {
    const first = d.items.find((x) => x.kind === "sight");
    if (first) out.push({ key: `day-${i}`, title: `Day ${i + 1}: ${day(d.date)}`, body: `First stop: ${first.title} at ${clock(first.start)}.`, dueAt: ist(d.date, 7) });
  });
  for (const b of bookings) {
    const name = [NAME[b.type], b.number].filter(Boolean).join(" ");
    if (b.type === "hotel") {
      out.push({ key: `${b.id}-in`, title: `Check in today: ${b.provider}`, body: `Check-in is from ${when(b.startsAt)}. Keep your confirmation and photo ID handy.`, dueAt: new Date(+b.startsAt - 4 * 36e5) });
      if (b.endsAt) out.push({ key: `${b.id}-out`, title: `Check out today: ${b.provider}`, body: `Checkout is by ${when(b.endsAt)}.`, dueAt: new Date(+b.endsAt - 3 * 36e5) });
    } else {
      const body = `Leaves ${b.from ? `${b.from} ` : ""}${when(b.startsAt)}. Check the live status with ${b.provider} before you set off.`;
      out.push({ key: `${b.id}-24h`, title: `${name} departs tomorrow`, body, dueAt: new Date(+b.startsAt - 24 * 36e5) });
      out.push({ key: `${b.id}-4h`, title: `${name} departs in 4 hours`, body, dueAt: new Date(+b.startsAt - 4 * 36e5) });
    }
  }
  return out.filter((r) => r.dueAt > now);
}
