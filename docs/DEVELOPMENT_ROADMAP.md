# Development roadmap

## Known limitations

- Train, bus, cab and road prices are estimates from the rates in `src/lib/transport.ts`, last reviewed December 2026. Review them every few months.
- Train options don't name actual trains. The app has no timetable.
- Flight options outside the listed cities depend on the nearest airport known to the app.
- The ten original destinations have hand-checked content. The other guides share season and transport advice by climate, and their food, crafts and welcome lines need a local reader's check. Others depend on what Wikipedia and OpenStreetMap hold, which can be thin for small towns.
- Opening hours and fees are missing for many sights. The app says so, and plans forts, museums and parks as if they close at 5 pm.
- OpenStreetMap stays have no price or rating, so the score and the budget use a labelled guess from stars, chain or type until someone types the real rate.
- Reminders arrive in the app and by email. There are no push, SMS or WhatsApp messages.
- English only.

## Next

| Order | Work | Why |
| --- | --- | --- |
| 1 | Deploy, connect email, test with 10 to 20 real travellers | Finds what planning gets wrong |
| 2 | Try Duffel and LiteAPI sandbox keys and fix what breaks | Turns two estimates into prices |
| 3 | Commercial weather and routing | Required before earning money |
| 4 | More checked destinations: Rishikesh, Amritsar, Ladakh, Hampi, Darjeeling | Common trips with weak automatic data |
| 5 | A paid news source, or GDELT from a dedicated address | News is the weakest section |
| 6 | Hindi, then Marathi, Telugu and Tamil | Reaches people starting from smaller cities |
| 7 | Installable app with offline itinerary | Signal is poor on trains and in the hills |
| 8 | Group trips with shared editing and expense splitting | Families and friends plan together |
| 9 | IRCTC partner application | Only route to live train data |

## Revenue options

1. **Affiliate commission** on hotels and flights. Lowest effort. Needs programme approval and "sponsored" labels. Ranking must not depend on commission.
2. **Premium plan** for unlimited AI planning, group trips and offline use. The AI cost per user sets the lowest workable price.
3. **Business accounts** for travel agents to send branded itineraries.
4. **Tourism board sponsorship**, labelled as such.

Selling tickets or holding customer money brings payment, GST, refund and licensing duties. Take legal and tax advice first.
