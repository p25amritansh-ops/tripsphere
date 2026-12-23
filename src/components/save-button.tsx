"use client";
import { Bookmark } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { authClient, call } from "@/lib/client";

interface Place { key: string; kind: "destination" | "attraction" | "restaurant" | "hotel"; name: string; destination: string; url?: string }
let keys: Set<string> | null = null, owner = "";
const listeners = new Set<() => void>(), notify = () => { keys = new Set(keys); listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

function loadKeys(user: string) {
  if (owner === user) return;
  owner = user; keys = null;
  call<{ places: Place[] }>("/api/saved").then((r) => { if (owner === user) { keys = new Set(r.places.map((p) => p.key)); notify(); } }, () => { owner = ""; });
}

export function SaveButton({ place, dark }: { place: Place; dark?: boolean }) {
  const { data: session } = authClient.useSession(), router = useRouter(), path = usePathname(), saved = useSyncExternalStore(subscribe, () => keys, () => null);
  const user = session?.user.id;
  useEffect(() => { if (user) loadKeys(user); }, [user]);
  const on = !!session && !!saved?.has(place.key);
  const toggle = async () => {
    if (!session) return router.push(`/login?next=${encodeURIComponent(path)}`);
    keys ??= new Set(); if (on) keys.delete(place.key); else keys.add(place.key); notify();
    try { if (on) await call(`/api/saved?key=${encodeURIComponent(place.key)}`, "DELETE"); else await call("/api/saved", "POST", { ...place, url: place.url?.startsWith("https://") ? place.url : undefined }); }
    catch { if (on) keys.add(place.key); else keys.delete(place.key); notify(); }
  };
  return <button type="button" aria-pressed={on} aria-label={`${on ? "Remove" : "Save"} ${place.name}`} onClick={toggle} className={dark ? "btn border border-white/60 bg-black/30 text-white hover:bg-black/50" : "btn-text"}><Bookmark aria-hidden className="size-4" fill={on ? "currentColor" : "none"} />{on ? "Saved" : "Save"}</button>;
}
