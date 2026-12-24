# Database schema

Defined in `src/server/schema.ts`. Migrations are in `drizzle/`. Deleting a user deletes everything below that belongs to them.

| Table | Holds | Notes |
| --- | --- | --- |
| `user`, `session`, `account`, `verification` | Accounts, managed by Better Auth | Passwords are hashed. Sessions store IP address and browser |
| `rate_limit` | Request counters | |
| `profile` | Travel preferences | One per user |
| `trip` | Title, dates, `plan` JSON, `share_token` | The plan holds inputs, days, stops, transport, stay and budget changes |
| `booking` | Type, provider, reference, times, last status seen | `reference` is encrypted (AES-256-GCM) |
| `saved_place` | Saved destinations, sights, restaurants and stays | Key is user and place |
| `notification` | Reminders with due, read and emailed times | One per trip and reminder key |
| `api_cache` | Provider answers with fetch and expiry times, and plans shared without an account (`share:` keys, 90 days) | Purged a week after expiry |
| `price_observation` | Live prices seen, without user details | Empty until a live fare or hotel key is used. Meant for a future price trend |

## Entities from the brief kept outside tables

| Entity | Where it lives |
| --- | --- |
| Destinations, attractions, restaurants, hotels | `src/data/` for destinations with a guide, `api_cache` for the rest |
| Itineraries, itinerary days, activities, budgets, transport options | Inside `trip.plan` |
| News and events, weather | `api_cache` |
| Shared trips | `trip.share_token` |
| AI conversations | Not stored on the server |
