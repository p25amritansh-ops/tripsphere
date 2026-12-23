# Test and development report

24 December 2026, version 0.1.0.

## Result

The MVP works on a local machine and as a production build. It is live at https://tripsphere-henna.vercel.app, on Vercel and Supabase in Mumbai.

## Completed

All nine main sections, 10 checked destinations plus live lookup of other Indian cities, itinerary planning and editing, travel comparison, stays, budgets, maps, saved and shared trips, bookings, in-app reminders, accounts, the rules-based assistant, privacy and terms drafts, CI and deployment files.

## Partly completed

- **Local news**: the source refused every request during development. The page links to a news search.
- **Opening hours, fees and accessibility**: shown only where OpenStreetMap has them.
- **Buses and cabs**: estimates and links only.

## Needs API credentials (code written, never tested with the provider)

Live flights (Duffel), live hotel rates (LiteAPI), AI conversation (Anthropic), email reminders and reset emails (Resend).

## Needs commercial approval

Live train fares, seats and PNR status (IRCTC), Booking.com, redBus.

## Not built

Restaurant and sight ratings, ticketed events, price trends, push or SMS messages, payments, languages other than English.

## Checks

| Check | Result |
| --- | --- |
| Type check, lint | Pass |
| Automated tests | 88 passed, 0 failed. Planner, budget, transport, text parsing, alerts feed, encryption, reminders, account isolation, blocked cross-site writes, sharing, account deletion |
| Production build | Pass, with no secrets set |
| Production server on the `postgres` driver | 27 of 27 pass: health, 12 pages, sign-up, planning, saving, booking, reminders, scheduled route, deletion, sign-in limit. The database was a local Postgres-compatible server (PGlite), not Supabase |
| Live site | 13 page addresses, health, planning for Goa and Rishikesh, weather, city search, assistant and signed-out access all answer as expected. Registering an account on the live site was not tested |
| Production build against Supabase | 27 of 27 pass, run from a local machine |
| GitHub checks | Lint, type check, tests and build pass |
| Browser, desktop | Planning, drag, add, remove, rebuild a day, autosave, share, bookings, reminders, travel and stay search, saved places, preferences, password reset, assistant changing a day |
| Printed PDF | All days print, checked in Chrome on a 3-day trip |
| Accessibility scan (axe, WCAG 2.1 AA) | No issues left on 9 pages and the 4 itinerary tabs. A scan can't replace testing with a screen reader |
| Tablet width | No sideways scrolling on 9 pages |
| Browser, phone width | No sideways scrolling on 9 pages after a fix to the home page |

## Not checked

Safari and Firefox, a real phone, screen readers, load, and the scheduled reminders workflow. IRCTC, redBus, IndiGo, Air India, Uber and Booking.com did not give a normal answer to an automated link check, so open those links by hand.

## Problems found and fixed in testing

Saving a trip with a hotel was rejected. Dragging a stop moved it only one place. Old city names such as Pondicherry weren't found. The build failed without a secret. Animated buttons made the phone home page too wide. The assistant misread "second day". The printed PDF held only one day. The home page scroll section broke for people who use reduced motion.

## Next steps

See the [deployment guide](DEPLOYMENT.md) and [roadmap](DEVELOPMENT_ROADMAP.md).
