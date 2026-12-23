"use client";
import { Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { ApiError, authClient, call, draft } from "@/lib/client";
import { Empty, Notice, Skeleton } from "./ui";
import { Workspace } from "./workspace";
export function DraftPlan() {
  const plan = draft.use(), router = useRouter(), { data: session } = authClient.useSession(), [busy, setBusy] = useState(false), [error, setError] = useState(""), mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  if (!mounted) return <div className="wrap space-y-4 py-10"><Skeleton className="h-48" /><Skeleton className="h-96" /></div>;
  if (!plan) return <div className="wrap py-14"><Empty title="No itinerary yet" action={<div className="flex flex-wrap justify-center gap-3"><Link href="/plan" className="btn btn-go">Plan a trip</Link><Link href="/trips" className="btn btn-line">Open a saved trip</Link></div>}>Tell us where and when, and your day-by-day plan will open here.</Empty></div>;
  const save = async () => {
    if (!session) return router.push("/login?next=/itinerary");
    setBusy(true); setError("");
    try { const { id } = await call<{ id: string }>("/api/trips", "POST", { title: `${plan.inputs.days} days in ${plan.destination.name}`, plan }); draft.set(null); router.push(`/trips/${id}`); } catch (e) { setError((e as ApiError).message); setBusy(false); }
  };
  return <>{error && <div className="wrap py-3"><Notice kind="error">{error}</Notice></div>}<Workspace plan={plan} onChange={draft.set} actions={<button type="button" className="btn btn-go" disabled={busy} onClick={save}><Save aria-hidden className="size-4" />{session ? "Save trip" : "Log in to save"}</button>} /></>;
}
