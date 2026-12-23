"use client";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as M, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { clsx } from "@/lib/clsx";

export interface Pin { id: string; lat: number; lon: number; label: string; kind: "sight" | "food" | "stay"; n?: number }
const COLOUR = { sight: "bg-board text-ink", food: "bg-stop text-white", stay: "bg-coach text-white" };

export function TripMap({ pins, line, selected, onSelect, className }: { pins: Pin[]; line?: [number, number][] | null; selected?: string | null; onSelect?: (id: string) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<M | null>(null), markers = useRef(new Map<string, Marker>()), pick = useRef(onSelect);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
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

  if (failed) return <div className={clsx("grid place-items-center rounded-xl bg-mist p-6 text-center", className)}>The map could not load in this browser. Every place still has a link to its location.</div>;
  return <div ref={box} role="region" aria-label="Map" className={clsx("overflow-hidden rounded-xl bg-mist", className)} />;
}
