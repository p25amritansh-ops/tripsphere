"use client";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as M, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { clsx } from "@/lib/clsx";

export interface Pin { id: string; lat: number; lon: number; label: string; kind: "sight" | "food" | "stay"; n?: number }
const COLOUR = { sight: "bg-board text-ink", food: "bg-stop text-white", stay: "bg-coach text-white" };

export function TripMap({ pins, line, selected, onSelect, className }: { pins: Pin[]; line?: [number, number][] | null; selected?: string | null; onSelect?: (id: string) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<M | null>(null), markers = useRef(new Map<string, Marker>()), pick = useRef(onSelect);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [late, setLate] = useState(false);
  useEffect(() => { pick.current = onSelect; });

  useEffect(() => {
    let dead = false;
    import("maplibre-gl").then((gl) => {
      if (dead || !box.current) return;
      gl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs"); // copied to public/ by scripts/copy-map-worker.mjs
      const m = new gl.Map({ container: box.current, style: "https://tiles.openfreemap.org/styles/liberty", center: [79, 21.5], zoom: 4, cooperativeGestures: true, attributionControl: { compact: true } });
      m.addControl(new gl.NavigationControl({ showCompass: false }), "top-right");
      map.current = m;
      m.once("load", () => {
        m.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        for (const [id, color, width] of [["route-bed", "#14161c", 7], ["route-top", "#ffcb0f", 3.5]] as const) m.addLayer({ id, type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": color, "line-width": width } });
        setReady(true);
      });
    }).catch(() => setFailed(true));
    const kept = markers.current;
    return () => { dead = true; map.current?.remove(); map.current = null; kept.clear(); setReady(false); };
  }, []);

  useEffect(() => { if (ready) return; const t = setTimeout(() => setLate(true), 8000); return () => clearTimeout(t); }, [ready]);

  const key = pins.map((p) => `${p.id}:${p.n ?? ""}`).join();
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    let dead = false;
    import("maplibre-gl").then((gl) => {
      if (dead) return;
      markers.current.forEach((x) => x.remove()); markers.current.clear();
      const bounds = new gl.LngLatBounds();
      for (const p of pins) {
        const el = document.createElement("button");
        el.type = "button"; el.setAttribute("aria-label", p.label); el.title = p.label;
        el.className = clsx("grid place-items-center rounded-full border-2 border-ink font-bold shadow-md transition-[width,height] duration-200 data-[on=true]:z-10 data-[on=true]:ring-4 data-[on=true]:ring-white", COLOUR[p.kind], p.n ? "size-8 text-sm data-[on=true]:size-11" : "size-5 data-[on=true]:size-8");
        el.textContent = p.n ? String(p.n) : ""; el.onclick = (e) => { e.stopPropagation(); pick.current?.(p.id); };
        markers.current.set(p.id, new gl.Marker({ element: el }).setLngLat([p.lon, p.lat]).setPopup(new gl.Popup({ offset: 20, closeButton: false }).setText(p.label)).addTo(m));
        bounds.extend([p.lon, p.lat]);
      }
      if (!bounds.isEmpty()) m.fitBounds(bounds, { padding: 56, maxZoom: 14, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900 });
    });
    return () => { dead = true; };
  }, [key, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    markers.current.forEach((mk, id) => { mk.getElement().dataset.on = String(id === selected); if (mk.getPopup()?.isOpen() !== (id === selected)) mk.togglePopup(); });
    const p = pins.find((x) => x.id === selected);
    if (p && map.current) map.current.easeTo({ center: [p.lon, p.lat], zoom: Math.max(map.current.getZoom(), 12) });
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  // Draw the day's route progressively, like a train moving along the line.
  useEffect(() => {
    const src = ready ? (map.current?.getSource("route") as GeoJSONSource | undefined) : undefined;
    if (!src) return;
    const show = (c: [number, number][]) => src.setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: c } });
    if (!line || line.length < 2) { src.setData({ type: "FeatureCollection", features: [] }); return; }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { show(line); return; }
    let frame = 0; const t0 = performance.now();
    const step = (t: number) => { const f = Math.min(1, (t - t0) / 1400); show(line.slice(0, Math.max(2, Math.ceil(line.length * (1 - (1 - f) ** 3))))); if (f < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [line, ready]);

  // The sketch needs nothing from the network, so there is always a map to read while the real one loads, or instead of it.
  const sketch = failed || !ready;
  return (
    <div className={clsx("relative overflow-hidden rounded-xl bg-mist", className)}>
      {!failed && <div ref={box} role="region" aria-label="Map" aria-hidden={sketch} className={clsx("size-full transition-opacity duration-500", sketch && "opacity-0")} />}
      {sketch && <div role="region" aria-label="Simple map" className="absolute inset-0"><Sketch pins={pins} line={line} selected={selected} onSelect={onSelect} />{(failed || late) && <p className="small absolute inset-x-0 bottom-0 bg-white/90 px-3 py-1.5">{failed ? "Simple map. The street map can't run in this browser." : "Simple map. The street map is still loading."}</p>}</div>}
    </div>
  );
}

const FILL = { sight: "#ffcb0f", food: "#c8321f", stay: "#24409a" };
/** Stops and route drawn to scale with north at the top, with no tiles, scripts or WebGL. */
function Sketch({ pins, line, selected, onSelect }: { pins: Pin[]; line?: [number, number][] | null; selected?: string | null; onSelect?: (id: string) => void }) {
  if (!pins.length) return null;
  const squash = Math.cos((pins[0].lat * Math.PI) / 180), flat = (lon: number, lat: number) => [lon * squash, -lat] as const;
  const at = pins.map((p) => flat(p.lon, p.lat)), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]), left = Math.min(...xs), top = Math.min(...ys), span = Math.max(Math.max(...xs) - left, Math.max(...ys) - top, 0.01);
  const midX = (left + Math.max(...xs)) / 2, midY = (top + Math.max(...ys)) / 2, put = ([x, y]: readonly [number, number]) => [50 + ((x - midX) / span) * 74, 46 + ((y - midY) / span) * 74];
  const spots = at.map(put), route = (line && line.length > 1 ? line : pins.filter((p) => p.n).map((p) => [p.lon, p.lat] as [number, number])).map(([lon, lat]) => put(flat(lon, lat)).map((v) => v.toFixed(2)).join()).join(" ");
  const wide = (span * 111) / 74, scale = [0.5, 1, 2, 5, 10, 20, 50, 100].findLast((k) => k / wide <= 30) ?? 0.5, r = pins.some((p) => p.n) ? 3.6 : 2;
  return (
    <svg viewBox="0 0 100 100" className="size-full bg-[#eef1f6]">
      <defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#dbe1ec" strokeWidth="0.3" /></pattern></defs><rect x="-100" y="-100" width="300" height="300" fill="url(#grid)" />
      <polyline points={route} fill="none" stroke="#14161c" strokeWidth="1.4" strokeLinejoin="round" /><polyline points={route} fill="none" stroke="#ffcb0f" strokeWidth="0.7" strokeLinejoin="round" />
      {pins.map((p, i) => ({ p, spot: spots[i] })).sort((a, b) => Number(a.p.id === selected) - Number(b.p.id === selected)).map(({ p, spot: [x, y] }) => { const on = p.id === selected, pick = () => onSelect?.(p.id); return (
        <g key={p.id} role="button" tabIndex={0} aria-label={p.label} aria-pressed={on} className="cursor-pointer" onClick={pick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}>
          <title>{p.label}</title><circle cx={x} cy={y} r={on ? r * 1.35 : r} fill={FILL[p.kind]} stroke="#14161c" strokeWidth="0.5" />{p.n && <text x={x} y={y} dy="0.36em" textAnchor="middle" fontSize="3.8" fontWeight="700" fill={p.kind === "sight" ? "#14161c" : "#fff"}>{p.n}</text>}
          {on && <text x={Math.min(80, Math.max(20, x))} y={y > 15 ? y - r * 1.9 : y + r * 2.8} textAnchor="middle" fontSize="4" fontWeight="600" fill="#14161c" stroke="#fff" strokeWidth="1" paintOrder="stroke">{p.label.slice(0, 40)}</text>}
        </g>); })}
      <path d={`M4 5v1.5h${scale / wide}v-1.5`} fill="none" stroke="#14161c" strokeWidth="0.5" /><text x="4" y="11" fontSize="3.4" fill="#14161c">{scale} km</text>
    </svg>
  );
}
