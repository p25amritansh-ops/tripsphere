"use client";
import { Bell, Compass, House, Luggage, Menu, Route, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "@/lib/brand";
import { authClient, call, useApi } from "@/lib/client";
import { clsx } from "@/lib/clsx";
import { stamp } from "@/lib/format";

const NAV = [["/", "Home"], ["/explore", "Explore"], ["/plan", "Plan my trip"], ["/travel", "Travel"], ["/hotels", "Hotels"], ["/itinerary", "Itinerary"], ["/trips", "My trips"], ["/saved", "Saved"]] as const;
const active = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href) || (href === "/explore" && path.startsWith("/destinations")));

export function Logo({ dark }: { dark?: boolean }) {
  return <Link href="/" className={clsx("flex items-center gap-2 text-xl font-extrabold [font-stretch:82%]", dark && "text-white")}><Image src="/icon.svg" alt="" width={36} height={36} unoptimized />{BRAND.name}</Link>;
}

export function Header() {
  const path = usePathname(), { data: session } = authClient.useSession(), [open, setOpen] = useState(false), [seen, setSeen] = useState(path);
  if (seen !== path) { setSeen(path); setOpen(false); }
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="wrap flex h-16 items-center gap-4">
          <Logo />
          <nav aria-label="Main" className="ml-auto hidden xl:block"><ul className="flex">{NAV.slice(1).map(([href, label]) => <li key={href}><Link href={href} aria-current={active(path, href) ? "page" : undefined} className="relative block px-3 py-2 font-medium text-soft hover:text-ink aria-[current=page]:text-ink">{label}{active(path, href) && <motion.span layoutId="nav" className="absolute inset-x-3 -bottom-0.5 h-1 rounded-full bg-board" />}</Link></li>)}</ul></nav>
          <div className="ml-auto flex items-center gap-1 xl:ml-2">
            {session && <Bells key={path} />}
            <Link href={session ? "/profile" : `/login${path === "/" || path === "/login" ? "" : `?next=${encodeURIComponent(path)}`}`} className="btn btn-line px-4">{session ? session.user.name.split(" ")[0].slice(0, 12) : "Log in"}</Link>
            <button type="button" className="grid size-11 place-items-center rounded-lg hover:bg-mist xl:hidden" aria-expanded={open} aria-controls="menu" aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <X aria-hidden /> : <Menu aria-hidden />}</button>
          </div>
        </div>
        <AnimatePresence>{open && <motion.nav id="menu" aria-label="All pages" initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden border-t border-line xl:hidden"><ul className="wrap grid gap-1 py-3 sm:grid-cols-2">{[...NAV, ["/profile", "Profile"] as const].map(([href, label]) => <li key={href}><Link href={href} aria-current={active(path, href) ? "page" : undefined} className="block rounded-lg px-3 py-2.5 text-lg font-medium hover:bg-mist aria-[current=page]:bg-board">{label}</Link></li>)}</ul></motion.nav>}</AnimatePresence>
      </header>
      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
        <ul className="grid grid-cols-4">{([["/", "Home", House], ["/explore", "Explore", Compass], ["/plan", "Plan", Route], ["/trips", "Trips", Luggage]] as const).map(([href, label, Icon]) => <li key={href}><Link href={href} aria-current={active(path, href) ? "page" : undefined} className="flex h-15 flex-col items-center justify-center text-[0.85rem] font-medium text-soft aria-[current=page]:text-ink"><span className={clsx("rounded-full px-4 py-0.5", active(path, href) && "bg-board")}><Icon aria-hidden className="size-5" /></span>{label}</Link></li>)}</ul>
      </nav>
    </>
  );
}

interface Note { id: string; tripId: string; title: string; body: string; dueAt: string; readAt: string | null }
function Bells() {
  const { data, reload } = useApi<{ due: Note[]; upcoming: Note[] }>("/api/notifications"), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), unread = data?.due.filter((n) => !n.readAt).length ?? 0;
  useEffect(() => { const t = setInterval(reload, 5 * 60e3); return () => clearInterval(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("pointerdown", off); addEventListener("keydown", off); return () => { removeEventListener("pointerdown", off); removeEventListener("keydown", off); };
  }, [open]);
  const list = (title: string, items: Note[]) => !!items.length && <><h3 className="px-4 pt-3 text-lg">{title}</h3><ul>{items.map((n) => <li key={n.id}><Link href={`/trips/${n.tripId}`} className="block px-4 py-2 hover:bg-mist"><span className="block font-semibold">{n.title}</span><span className="small block">{n.body}</span><span className="small num block">{stamp(n.dueAt)}</span></Link></li>)}</ul></>;
  return (
    <div ref={box} className="relative">
      <button type="button" className="relative grid size-11 place-items-center rounded-lg hover:bg-mist" aria-expanded={open} aria-label={unread ? `Reminders, ${unread} new` : "Reminders"} onClick={() => { setOpen(!open); if (!open && unread) call("/api/notifications", "POST", {}).then(reload, () => {}); }}><Bell aria-hidden className="size-5" />{unread > 0 && <span aria-hidden className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-stop text-xs font-bold text-white">{unread}</span>}</button>
      {open && <div className="fixed inset-x-3 top-18 max-h-[70dvh] overflow-auto rounded-xl border border-line bg-white pb-2 shadow-xl sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-96">{data && (data.due.length || data.upcoming.length) ? <>{list("Now", data.due)}{list("Coming up", data.upcoming)}</> : <p className="p-4 text-soft">Save a trip and your reminders will appear here.</p>}</div>}
    </div>
  );
}

export function Footer() {
  return (
    <footer className="on-dark mt-20 bg-night pb-24 text-white sm:pb-0">
      <div aria-hidden className="rails text-white/25" />
      <div className="wrap flex flex-wrap items-start justify-between gap-8 py-10">
        <div className="max-w-md"><Logo dark /><p className="mt-3 text-white/85">We don&apos;t sell tickets or rooms. Links take you to the operator or a booking site, where their prices and terms apply.</p></div>
        <ul className="grid grid-cols-2 gap-x-10 gap-y-2">{[["/plan", "Plan a trip"], ["/explore", "Destinations"], ["/credits", "Data and photo credits"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([h, l]) => <li key={h}><Link href={h} className="underline-offset-4 hover:underline">{l}</Link></li>)}</ul>
      </div>
    </footer>
  );
}
