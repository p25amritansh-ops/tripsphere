import type { Place } from "./types";
/** A lighter copy of a Wikimedia photo. 330 and 500 are among the widths Wikimedia keeps ready. */
export const thumb = (src: string, width: 330 | 500) => src.replace(/\/960px-/, `/${width}px-`);
export interface PlacePhoto { name: string; src: string; credit: string; page: string }
export const photosOf = (places: Pick<Place, "name" | "image" | "url">[], max = 6): PlacePhoto[] => places.flatMap((p) => (p.image ? [{ name: p.name, src: thumb(p.image.src, 500), credit: [p.image.author, p.image.license].filter(Boolean).join(", ") || "Wikimedia Commons", page: p.image.page ?? p.url }] : [])).slice(0, max);
