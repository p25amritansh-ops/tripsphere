"use client";
import { Link2, Link2Off, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, call, useApi } from "@/lib/client";
import { tripTitle } from "@/lib/format";
import type { Plan } from "@/lib/types";
import { Bookings, type Booking } from "./bookings";
import { Empty, Notice, Skeleton } from "./ui";
import { Workspace } from "./workspace";
interface Trip { id: string; title: string; plan: Plan; shareToken: string | null; bookings: Booking[] }

export function SavedTrip({ id }: { id: string }) {
  const { data, error, reload } = useApi<Trip>(`/api/trips/${id}`);
  if (error && !data) return <div className="wrap py-14"><Empty title={error.status === 404 ? "Trip not found" : "Your trip didn't load"} action={error.status === 404 ? <Link className="btn btn-go" href="/trips">My trips</Link> : <button className="btn btn-go" onClick={reload}>Try again</button>}>{error.status === 404 ? "It may have been deleted." : error.message}</Empty></div>;
  return data ? <Editor key={id} trip={data} reload={reload} /> : <div className="wrap space-y-4 py-10"><Skeleton className="h-48" /><Skeleton className="h-96" /></div>;
}

function Editor({ trip, reload }: { trip: Trip; reload: () => void }) {
  const [plan, setPlan] = useState(trip.plan), [title, setTitle] = useState(trip.title), [state, setState] = useState<"saved" | "saving" | "error">("saved"), [message, setMessage] = useState(""), [share, setShare] = useState(trip.shareToken), router = useRouter();
  const pending = useRef<{ title: string; plan: Plan } | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined), busy = useRef(false);
  // One save at a time, always sending the newest version, so slow requests can't overwrite later edits.
  const flush = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    while (pending.current) {
      const body = pending.current; pending.current = null;
      try { await call(`/api/trips/${trip.id}`, "PUT", body); if (!pending.current) { setState("saved"); setMessage(""); } }
      catch (e) { pending.current ??= body; setState("error"); setMessage((e as ApiError).message); break; }
    }
    busy.current = false;
  }, [trip.id]);
  const queue = (t: string, p: Plan) => { pending.current = { title: t, plan: p }; setState("saving"); clearTimeout(timer.current); timer.current = setTimeout(flush, 700); };
  useEffect(() => { const warn = (e: BeforeUnloadEvent) => { if (pending.current || busy.current) e.preventDefault(); }; addEventListener("beforeunload", warn); return () => { removeEventListener("beforeunload", warn); clearTimeout(timer.current); void flush(); }; }, [flush]);
  const rename = () => { const t = prompt("Trip name", title)?.trim().slice(0, 100); if (t) { setTitle(t); queue(t, plan); } };
  const run = async (f: () => Promise<void>) => { try { await f(); } catch (e) { setState("error"); setMessage((e as ApiError).message); } };
  const link = share && typeof location !== "undefined" ? `${location.origin}/share/${share}` : "";
  const ghost = "btn border border-white/60 bg-black/30 text-white hover:bg-black/50";
  return (
    <>
      {(state === "error" || share) && <div className="wrap no-print space-y-2 py-3">{state === "error" && <Notice kind="error">{message} Your latest changes aren&apos;t saved. <button className="underline" onClick={() => { setState("saving"); void flush(); }}>Save again</button></Notice>}{share && <Notice>Anyone with this link can view the plan, without your bookings: <a className="font-medium break-all text-coach underline" href={link}>{link}</a> <button className="btn-text" onClick={() => navigator.clipboard.writeText(link)}>Copy</button></Notice>}</div>}
      <Workspace plan={plan} title={title} onChange={(p) => { const t = title === tripTitle(plan) ? tripTitle(p) : title; setTitle(t); setPlan(p); queue(t, p); }} bookings={<Bookings tripId={trip.id} bookings={trip.bookings} reload={reload} start={plan.inputs.start} />}
        actions={<><span role="status" className="self-center text-[0.95rem]">{state === "saving" ? "Saving" : state === "saved" ? "Saved" : "Not saved"}</span><button type="button" className={ghost} onClick={rename}><Pencil aria-hidden className="size-4" />Rename</button>
          <button type="button" className={ghost} onClick={() => run(async () => setShare((await call<{ shareToken: string | null }>(`/api/trips/${trip.id}/share`, share ? "DELETE" : "POST", {})).shareToken))}>{share ? <Link2Off aria-hidden className="size-4" /> : <Link2 aria-hidden className="size-4" />}{share ? "Stop sharing" : "Share"}</button>
          <button type="button" className={ghost} onClick={() => confirm("Delete this trip with its bookings and reminders? This can't be undone.") && run(async () => { pending.current = null; clearTimeout(timer.current); await call(`/api/trips/${trip.id}`, "DELETE"); router.push("/trips"); router.refresh(); })}><Trash2 aria-hidden className="size-4" />Delete</button></>} />
    </>
  );
}
