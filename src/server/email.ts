import { BRAND } from "@/lib/brand";

export const emailReady = () => !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function sendEmail(to: string, subject: string, text: string, link?: { label: string; url: string }) {
  if (!emailReady()) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured");
    console.info(`[email not configured] ${subject}${link ? ` -> ${link.url}` : ""}`);
    return;
  }
  const html = `<div style="font-family:sans-serif;max-width:520px"><h2>${esc(subject)}</h2><p>${esc(text)}</p>${link ? `<p><a href="${esc(link.url)}">${esc(link.label)}</a></p>` : ""}<p style="color:#666">${esc(BRAND.name)}</p></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", signal: AbortSignal.timeout(10_000), headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, html, text: link ? `${text}\n\n${link.url}` : text }),
  });
  if (!r.ok) throw new Error(`Email provider returned ${r.status}`);
}
