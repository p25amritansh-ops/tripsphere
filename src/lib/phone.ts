/** Reads the first usable Indian number from an OpenStreetMap phone tag. Numbers with a digit too many or too few give null, so they are never shown. */
export function phoneOf(raw?: string): { href: string; text: string } | null {
  for (const part of raw?.split(/[;,/]/) ?? []) {
    let d = part.replace(/\D/g, "").replace(/^0+/, "");
    if (/^1800\d{6,7}$/.test(d)) return { href: `tel:${d}`, text: `1800 ${d.slice(4)}` };
    if (d.length > 10 && d.startsWith("91")) d = d.slice(2).replace(/^0/, "");
    if (/^[1-9]\d{9}$/.test(d)) return { href: `tel:+91${d}`, text: `+91 ${d.slice(0, 5)} ${d.slice(5)}` };
  }
  return null;
}
