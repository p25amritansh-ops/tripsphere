"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ORIGINS } from "@/data/curated";
import { ApiError, authClient, call, useApi } from "@/lib/client";
import { STYLES, TAGS, type Style, type Tag } from "@/lib/types";
import { STYLE_NAME } from "./budget-table";
import { Notice, Skeleton } from "./ui";
interface Data { name: string; email: string; preferences: { style?: Style; interests?: Tag[]; food?: string; pace?: string; homeCity?: string; emailReminders?: boolean } }
export function ProfileForm({ email }: { email: boolean }) {
  const { data, error, reload } = useApi<Data>("/api/profile"), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), [password, setPassword] = useState(""), router = useRouter();
  if (error) return <div className="wrap py-14"><Notice kind="error">{error.message} <button className="underline" onClick={reload}>Try again</button></Notice></div>;
  if (!data) return <div className="wrap py-10"><Skeleton className="h-96" /></div>;
  const p = data.preferences;
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const d = new FormData(e.currentTarget), name = String(d.get("name")).trim();
    try { if (name && name !== data.name) { const r = await authClient.updateUser({ name }); if (r.error) throw new Error(r.error.message); } await call("/api/profile", "PUT", { style: d.get("style"), interests: d.getAll("interests"), food: d.get("food"), pace: d.get("pace"), homeCity: d.get("homeCity"), emailReminders: d.get("emailReminders") === "on" }); setMsg({ ok: true, text: "Preferences saved. New plans start from these." }); } catch (x) { setMsg({ ok: false, text: (x as ApiError).message }); }
  };
  return (
    <div className="wrap max-w-3xl! py-10"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-5xl">Profile</h1><button type="button" className="btn btn-line" onClick={async () => { await authClient.signOut(); router.push("/"); router.refresh(); }}>Log out</button></div><p className="mt-2 text-soft">{data.email}</p>
      <form onSubmit={save} className="mt-8 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2"><label><span className="label">Name</span><input name="name" className="field" defaultValue={data.name} required maxLength={80} /></label><label><span className="label">Home city</span><select name="homeCity" className="field" defaultValue={p.homeCity ?? ""}><option value="">Not set</option>{ORIGINS.map((o) => <option key={o.name}>{o.name}</option>)}</select></label>
          <label><span className="label">Food</span><select name="food" className="field" defaultValue={p.food ?? "any"}><option value="any">Anything</option><option value="veg">Vegetarian</option></select></label><label><span className="label">Pace</span><select name="pace" className="field" defaultValue={p.pace ?? "balanced"}><option value="relaxed">Relaxed</option><option value="balanced">Balanced</option><option value="packed">Packed</option></select></label></div>
        <fieldset><legend className="label">Travel style</legend><div className="flex flex-wrap gap-2">{STYLES.map((s) => <label key={s} className="chip"><input type="radio" className="sr-only" name="style" value={s} defaultChecked={(p.style ?? "balanced") === s} />{STYLE_NAME[s]}</label>)}</div></fieldset>
        <fieldset><legend className="label">Interests</legend><div className="flex flex-wrap gap-2">{TAGS.map((t) => <label key={t} className="chip capitalize"><input type="checkbox" className="sr-only" name="interests" value={t} defaultChecked={p.interests?.includes(t)} />{t}</label>)}</div></fieldset>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="emailReminders" className="size-5 accent-coach" defaultChecked={p.emailReminders} disabled={!email} /><span>Email me trip reminders{!email && <span className="small block">Email isn&apos;t set up on this site yet. Reminders still appear in the app.</span>}</span></label>
        {msg && <Notice kind={msg.ok ? "info" : "error"}>{msg.text}</Notice>}<button className="btn btn-go">Save preferences</button>
      </form>
      <section className="mt-14 border-t border-line pt-7"><h2 className="text-2xl">Delete account</h2><p className="mt-1 text-soft">This removes your profile, trips, bookings, saved places and reminders for good.</p>
        <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); if (!confirm("Delete your account and everything in it? This can't be undone.")) return; const r = await authClient.deleteUser({ password }); if (r.error) setMsg({ ok: false, text: r.error.message ?? "Your account wasn't deleted. Try again." }); else { router.push("/"); router.refresh(); } }}><label><span className="label">Your password</span><input type="password" className="field" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label><button className="btn border border-stop text-stop hover:bg-[#fdecea]">Delete account</button></form></section>
    </div>
  );
}
