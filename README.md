# TripSphere AI

A travel planner for India. Enter a starting city, destination, dates and budget. You get a day-by-day itinerary on a map, train, flight and road options side by side, places to stay, a cost breakdown, and one place for your bookings and reminders.

It doesn't sell tickets or rooms. It links to IRCTC, airlines, bus operators and hotel sites, where their prices and terms apply.

## Run it

You need Node 22 or later. No accounts or keys are needed.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The app creates its own database in `.data/`. Without an email provider, password reset links are printed in the terminal.

To add real providers, copy `.env.example` to `.env.local` and fill in what you have.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` | The four checks CI runs |
| `npm run db:generate` | Create a migration after changing `src/server/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run data:refresh goa` | Fetch a destination's sights, restaurants and stays again |
| `npm run data:trains` | Fetch the Vande Bharat routes and running days again |

## How the app labels information

| Label | Meaning |
| --- | --- |
| Live | Returned by a provider just now, with its time |
| Estimate | Calculated from the rates in `src/lib/transport.ts` or `src/lib/budget.ts` |
| Listed | From OpenStreetMap or Wikipedia, with no price or availability |
| Sandbox | A provider's test data. Never used in budgets |

## Documents

- [Project overview](docs/PROJECT_OVERVIEW.md) and [product requirements](docs/PRODUCT_REQUIREMENTS.md)
- [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md) and [database schema](docs/DATABASE_SCHEMA.md)
- [API integration matrix](docs/API_INTEGRATION_MATRIX.md)
- [Security plan](docs/SECURITY_PLAN.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Development roadmap](docs/DEVELOPMENT_ROADMAP.md), including known limitations and revenue notes
- [Test and development report](docs/DEVELOPMENT_REPORT.md)

Privacy policy and terms drafts are pages in the app, at `/privacy` and `/terms`. A lawyer should review both before launch.
