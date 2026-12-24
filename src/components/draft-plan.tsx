"use client";
import { Link2, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { ApiError, authClient, call, draft } from "@/lib/client";
import type { Plan } from "@/lib/types";
import { Empty, Notice, Skeleton } from "./ui";
import { Workspace } from "./workspace";
export function DraftPlan() {
  const plan = draft.use(), router = useRouter(), { data: session } = authClient.useSession(), [busy, setBusy] = useState(false), [error, setError] = useState(""), [shared, setShared] = useState<{ plan: Plan; link: string; days: number; copied: boolean } | null>(null), mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  if (!mounted) return <div className="wrap space-y-4 py-10"><Skeleton className="h-48" /><Skeleton className="h-96" /></div>;
  if (!plan) return <div className="wrap py-14"><Empty title="No itinerary yet" action={<div className="flex flex-wrap justify-center gap-3"><Link href="/plan" className="btn btn-go">Plan a trip</Link><Link href="/trips" className="btn btn-line">Open a saved trip</Link></div>}>Tell us where and when, and your day-by-day plan will open here.</Empty></div>;
  const save = async () => {
    if (!session) return router.push("/login?next=/itinerary");
    setBusy(true); setError("");
    try { const { id } = await call<{ id: string }>("/api/trips", "POST", { title: `${plan.inputs.days} days in ${plan.destination.name}`, plan }); draft.set(null); router.push(`/trips/${id}`); } catch (e) { setError((e as ApiError).message); setBusy(false); }
  };
  const share = async () => {
    setBusy(true); setError("");
    try {
      const { token, days } = await call<{ token: string; days: number }>("/api/share", "POST", { title: `${plan.inputs.days} days in ${plan.destination.name}`, plan }), link = `${location.origin}/share/${token}`;
      setShared({ plan, link, days, copied: await navigator.clipboard.writeText(link).then(() => true, () => false) });
    } catch (e) { setError((e as ApiError).message); }
    setBusy(false);
  };
  return <>{shared && <div className="wrap no-print py-3"><Notice>{shared.copied ? "Link copied. " : ""}Anyone with this link can view the plan for {shared.days} days, including your dates and starting city: <a className="font-medium break-all text-coach underline" href={shared.link}>{shared.link}</a> <button type="button" className="btn-text" onClick={() => navigator.clipboard.writeText(shared.link).then(() => setShared({ ...shared, copied: true }), () => {})}>Copy</button> <a className="btn-text" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Our trip plan: ${shared.link}`)}`}>Send on WhatsApp</a>{shared.plan !== plan && <span className="block font-medium">You&apos;ve changed the plan since. Share again to send the new version.</span>}</Notice></div>}{error && <div className="wrap py-3"><Notice kind="error">{error}</Notice></div>}<Workspace plan={plan} onChange={draft.set} actions={<><button type="button" className="btn border border-white/60 bg-black/30 text-white hover:bg-black/50" disabled={busy} onClick={share}><Link2 aria-hidden className="size-4" />Share link</button><button type="button" className="btn btn-go" disabled={busy} onClick={save}><Save aria-hidden className="size-4" />{session ? "Save trip" : "Log in to save"}</button></>} /></>;
}
