const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const mins = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };

/**
 * Opening intervals (minutes) for a weekday from an OpenStreetMap opening_hours string.
 * [] means closed. null means the string uses rules we don't read, so callers must treat it as unknown.
 */
export function openOn(hours: string | undefined, dow: number): [number, number][] | null {
  if (!hours) return null;
  if (hours.trim() === "24/7") return [[0, 1440]];
  let result: [number, number][] | null = null;
  let matchedAny = false;
  for (const raw of hours.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)[a-z]+\b/g, "$1").replace(/sunrise/g, "06:00").replace(/sunset/g, "18:00").split(";")) {
    const rule = raw.trim();
    if (!rule || /^PH\b/.test(rule)) continue;
    const m = rule.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?\s*)*)(off|closed|(?:\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2},?\s*)+)$/);
    if (!m) return null;
    matchedAny = true;
    const applies = !m[1].trim() || m[1].split(",").some((part) => {
      const [a, b] = part.trim().split("-").map((d) => DAYS.indexOf(d));
      if (a < 0) return false;
      if (b === undefined) return a === dow;
      return a <= b ? dow >= a && dow <= b : dow >= a || dow <= b;
    });
    if (!applies) continue;
    result = /off|closed/.test(m[2]) ? [] : [...m[2].matchAll(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g)].map(([, a, b]) => [mins(a), mins(b) <= mins(a) ? mins(b) + 1440 : mins(b)] as [number, number]);
  }
  return result ?? (matchedAny ? [] : null);
}
