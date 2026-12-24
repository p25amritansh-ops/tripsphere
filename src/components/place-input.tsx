"use client";
import { useEffect, useId, useRef, useState } from "react";
import { call } from "@/lib/client";
import { clsx } from "@/lib/clsx";
import type { Point } from "@/lib/types";

export type PlaceValue = Point & { slug?: string; state?: string };
/** City search box following the ARIA combobox pattern. */
export function PlaceInput({ label, value, onPick, placeholder, invalid }: { label: string; value: PlaceValue | null; onPick: (p: PlaceValue | null) => void; placeholder?: string; invalid?: string }) {
  const id = useId(), [text, setText] = useState(value?.name ?? ""), [list, setList] = useState<PlaceValue[]>([]), [open, setOpen] = useState(false), [at, setAt] = useState(0), [state, setState] = useState<"idle" | "loading" | "none" | "error">("idle");
  const typed = useRef(false), [last, setLast] = useState(value);
  if (value !== last) { setLast(value); if (value) setText(value.name); }
  useEffect(() => {
    if (!typed.current || text.trim().length < 2) return;
    const c = new AbortController(), t = setTimeout(() => {
      setState("loading");
      call<{ places: PlaceValue[] }>(`/api/places?q=${encodeURIComponent(text.trim())}`, "GET", undefined, c.signal).then((r) => { setList(r.places); setAt(0); setOpen(true); setState(r.places.length ? "idle" : "none"); }, () => !c.signal.aborted && setState("error"));
    }, 220);
    return () => { clearTimeout(t); c.abort(); };
  }, [text]);
  const choose = (p: PlaceValue) => { typed.current = false; setText(p.name); setOpen(false); onPick(p); };
  const message = invalid ?? (state === "none" && open ? "No Indian city matches that. Check the spelling." : state === "error" ? "City search isn't responding. Try again." : undefined);
  return (
    <div className="relative" onBlur={(e) => { if (e.currentTarget.contains(e.relatedTarget)) return; setOpen(false); const exact = !value && list.find((p) => p.name.toLowerCase() === text.trim().toLowerCase()); if (exact) choose(exact); }}>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className={clsx("field", invalid && "border-stop!")} role="combobox" aria-expanded={open && !!list.length} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && list[at] ? `${id}-${at}` : undefined} aria-invalid={!!invalid} aria-describedby={message ? `${id}-msg` : undefined}
        autoComplete="off" placeholder={placeholder} value={text} onChange={(e) => { typed.current = true; setText(e.target.value); if (value) onPick(null); }}
        onKeyDown={(e) => {
          if (!open || !list.length) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((at + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length); }
          else if (e.key === "Enter") { e.preventDefault(); choose(list[at]); } else if (e.key === "Escape") { e.preventDefault(); setOpen(false); } // closes the list, not a dialog around it
        }} />
      {open && !!list.length && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} className="absolute z-40 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-line bg-white py-1 text-ink shadow-xl">
          {list.map((p, i) => <li key={`${p.name}${p.lat}`} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(p)} onMouseEnter={() => setAt(i)} className={clsx("cursor-pointer px-3 py-2", i === at && "bg-mist")}><span className="font-medium">{p.name}</span>{p.state && p.state !== p.name && <span className="text-soft">, {p.state}</span>}</li>)}
        </ul>
      )}
      {message && <p id={`${id}-msg`} className={clsx("mt-1 text-[0.9rem]", invalid ? "font-medium text-stop" : "text-soft")}>{message}</p>}
    </div>
  );
}
