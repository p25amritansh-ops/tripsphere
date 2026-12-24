"use client";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Plan } from "@/lib/types";
import { PlanForm } from "./plan-form";

/** Dates, places and people of an open plan, in a dialog over it. */
export function EditTrip({ plan, hasBookings, onDone, onClose }: { plan: Plan; hasBookings: boolean; onDone: (p: Plan) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), { destination: d, inputs } = plan;
  useEffect(() => { const el = box.current; el?.showModal(); return () => el?.close(); }, []);
  return (
    <dialog ref={box} aria-labelledby="edit-trip" onCancel={(e) => { e.preventDefault(); onClose(); }} className="m-auto max-h-[92dvh] w-[min(46rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl bg-white p-5 text-ink shadow-2xl backdrop:bg-black/60 sm:p-7">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div><h2 id="edit-trip" className="text-3xl">Edit trip</h2><p className="mt-1 text-soft">We keep your stay and stops where they still fit. A new destination gets a new itinerary.{hasBookings && " Bookings you added keep their own dates."}</p></div>
        <button type="button" onClick={onClose} aria-label="Close without changes" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-mist"><X aria-hidden className="size-5" /></button>
      </div>
      {/* A reply that arrives after closing is ignored, because closing means "leave my trip alone". */}
      <PlanForm compact defaults={{ ...inputs, destination: { name: d.name, slug: d.slug, state: d.state, lat: d.lat, lon: d.lon } }} edit={{ plan, onDone: (p) => { if (box.current) onDone(p); } }} />
    </dialog>
  );
}
