# Technical architecture

Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Motion, MapLibre, Drizzle with Postgres, Better Auth and Zod. One application, no separate backend.

```
Browser ── pages and API routes (src/app)
              ├─ src/lib       pure logic: planner, budget, transport, hotel score, reminders, text parsing
              └─ src/server    database, accounts, cache, providers, assistant
                    ├─ Postgres (or embedded PGlite in .data/)
                    └─ weather, routing, alerts, news, currency, flights, hotels, AI, email
```

## Main pieces

- **Planner** (`src/lib/planner.ts`): groups sights by area, orders them by distance, fits them into the day around opening hours, meals and travel time, and warns when something doesn't fit. It gives the same result for the same input and has no AI dependency.
- **Destination data**: `src/data/curated.ts` is written by hand. `src/data/snapshot.json` is fetched by `scripts/fetch-data.ts` from Wikipedia, Commons and OpenStreetMap. Other cities are fetched when asked for and cached for a week.
- **Cache** (`src/server/cache.ts`): provider answers are stored in Postgres with a fetch time and an expiry. If a provider fails, an older copy is served and marked as such.
- **Assistant** (`src/server/ai`): one `AiProvider` interface with two versions. Claude runs when `ANTHROPIC_API_KEY` is set. Otherwise, or if that call fails, a rules engine answers from the same tools. The assistant suggests a change, and the user presses a button to apply it.
- **Reminders** (`src/lib/reminders.ts`): worked out from the trip and bookings, stored, and shown in the app. The scheduled route emails them.
- **Sharing**: a random token gives read access to the plan. Bookings are never included.

## Choices worth knowing

- The brief suggested shadcn/ui. The app uses native controls and a few small components instead, because it needed few complex widgets.
- An itinerary is stored as one JSON document per trip, validated on every save. It is always read and written whole.
- Trips, bookings and accounts are checked against the logged-in user in every query. Row-level security is also on, with no policies, so Supabase's public API can't read any table.
- The default routing, map tile, Overpass and weather services are free public ones for light use. Each has an environment variable, or a one-line URL, to replace it.
