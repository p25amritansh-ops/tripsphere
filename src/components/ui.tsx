import { clsx } from "@/lib/clsx";
import type { Greeting } from "@/data/states";
import type { Photo as P, Provenance } from "@/lib/types";

const LAMP: Record<Provenance, [string, string]> = { live: ["Live", "bg-go"], estimate: ["Estimate", "bg-[#f0920a]"], snapshot: ["Listed", "bg-coach"], test: ["Sandbox", "bg-stop"] };
/** Signal lamp: says at a glance whether a number is live, an estimate or a dated listing. */
export function Lamp({ kind, children, dark }: { kind: Provenance; children?: React.ReactNode; dark?: boolean }) {
  const [label, colour] = LAMP[kind];
  return <span className={clsx("inline-flex items-center gap-1.5 text-[0.9rem] font-medium", dark ? "text-white" : "text-ink")}><span aria-hidden className={clsx("size-2.5 shrink-0 rounded-full ring-2 ring-ink/80", colour, kind === "live" && "lamp-live")} />{children ?? label}</span>;
}

/** A welcome in the local language, followed by how to say it. */
export const Welcome = ({ greeting: g, name, className }: { greeting: Greeting; name: string; className?: string }) => <p className={className}><span lang={g.lang} dir="auto" className="font-deva font-semibold">{g.text}</span>{g.roman && <span className="text-[0.75em]"> ({g.roman})</span>}<span className="block text-[0.6em] font-medium">Welcome to {name}, in {g.language}</span></p>;

/** An Indian Railways style name board. */
export function Board({ name, hindi, local, elevation, size = "md", as: Tag = "div", className }: { name: string; hindi?: string; local?: string; elevation?: number; size?: "sm" | "md" | "lg"; as?: "div" | "h1" | "h2" | "h3"; className?: string }) {
  const second = local ?? hindi;
  return (
    <div className={clsx("station inline-block", size === "sm" ? "px-4 py-1.5" : size === "md" ? "px-7 py-3" : "px-8 py-4 sm:px-12 sm:py-6", className)}>
      {second && <span lang={local ? undefined : "hi"} className={clsx("block font-deva leading-tight font-semibold", size === "lg" ? "text-xl sm:text-3xl" : size === "md" ? "text-lg" : "text-sm")}>{second}</span>}
      <Tag className={clsx("block leading-none font-extrabold tracking-normal uppercase [font-stretch:80%]", size === "lg" ? "text-4xl sm:text-6xl lg:text-7xl" : size === "md" ? "text-3xl" : "text-lg")}>{name}</Tag>
      {elevation != null && size === "lg" && <span className="mt-2 block text-sm font-semibold sm:text-base">MSL {Math.round(elevation)} m</span>}
    </div>
  );
}

/* Wikimedia files are already resized and served from a CDN, so they skip the Next.js optimiser. */
export function Photo({ image, alt, className, credit = true, eager }: { image?: P; alt: string; className?: string; credit?: boolean; eager?: boolean }) {
  if (!image) return <div role="img" aria-label={`No photo of ${alt} yet`} className={clsx("coach-side grid place-items-center", className)}><span className="rails w-2/3 text-white/25" /></div>;
  return (
    <div className={clsx("relative overflow-hidden bg-mist", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" className="size-full object-cover" />
      {credit && image.license && <span className="absolute right-0 bottom-0 max-w-full truncate bg-black/65 px-1.5 text-[0.7rem] text-white">{image.author}, {image.license}</span>}
    </div>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "wait"; children: React.ReactNode }) {
  return <div role={kind === "error" ? "alert" : "status"} className={clsx("rounded-lg px-4 py-3", kind === "error" ? "bg-[#fdecea] text-[#7d1a10]" : kind === "wait" ? "bg-[#fff4d6] text-[#5c3700]" : "bg-mist text-ink")}>{children}</div>;
}
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={clsx("animate-pulse rounded-lg bg-mist", className)} />;
export function Empty({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-[#8b95a9] px-6 py-12 text-center"><h2 className="text-2xl">{title}</h2>{children && <p className="mx-auto mt-2 max-w-md text-soft">{children}</p>}{action && <div className="mt-5">{action}</div>}</div>;
}
