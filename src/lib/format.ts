export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
export const range = (lo: number, hi: number) => (Math.round(lo) === Math.round(hi) ? inr(lo) : `${inr(lo)}–${Math.round(hi).toLocaleString("en-IN")}`);
export const hm = (m: number) => `${Math.floor(m / 60) ? Math.floor(m / 60) + " h" : ""}${m % 60 ? ` ${Math.round(m % 60)} min` : ""}`.trim() || "0 min";
export const clock = (m: number) => {
  const t = ((Math.round(m) % 1440) + 1440) % 1440, h = Math.floor(t / 60);
  return `${h % 12 || 12}:${String(t % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
export const toTimeInput = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`;
export const fromTimeInput = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };

export const tripTitle = (p: { inputs: { days: number }; destination: { name: string } }) => `${p.inputs.days} day${p.inputs.days === 1 ? "" : "s"} in ${p.destination.name}`;

// Dates are calendar days (YYYY-MM-DD) handled in UTC, so no time zone can shift them.
export const addDays = (iso: string, n: number) => new Date(+new Date(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const weekday = (iso: string) => new Date(iso + "T00:00:00Z").getUTCDay();
export const day = (iso: string, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  new Date(iso.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-IN", { ...o, timeZone: "UTC" });
export const todayIST = () => new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const stamp = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
