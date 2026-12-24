# Product requirements

Status: **Done** works and was checked. **Partial** works with a stated gap. **Needs key** has code that no real provider has tested yet. **Not built** is on the roadmap.

| Area | Requirement | Status |
| --- | --- | --- |
| Home | Search, planning form, destinations, season guide, experiences, recently viewed, assistant | Done |
| Destination | Overview, sights, food, stays, local transport, season advice, weather | Done for about 100 destinations, covering every state and union territory. Other Indian cities are assembled live from Wikipedia and OpenStreetMap, with less detail |
| Destination | Filters: free, family, adventure, romantic, historical, religious, nature, food and shopping | Done |
| Destination | Entry fees, opening hours, accessibility | Partial. Shown only where OpenStreetMap has them |
| Destination | Restaurant and sight ratings | Not built. No free licensed source |
| Travel | Compare train, flight and road by time and cost | Done, using estimates |
| Travel | Live train fares, seats and PNR status | Not built. Needs an IRCTC partner. PNRs are entered by hand and link to the official enquiry page |
| Travel | Live flight fares | Needs key (Duffel) |
| Travel | Buses, cabs, self-drive | Partial. Estimates and links. No phone numbers are listed |
| Hotels | Listings, filters, comparison table, score with reasons | Done |
| Hotels | Live prices and ratings | Needs key (LiteAPI) |
| Itinerary | Create, drag, add, remove, retime, regenerate a day or all, save, share, print to PDF, map | Done |
| Budget | Total, per person, per day, three tiers, editable lines | Done |
| News | Official disaster and weather alerts | Done (NDMA) |
| News | Local news | Partial. GDELT is often busy, and the page then links to a news search |
| News | Ticketed local events | Not built. No open provider found |
| Maps | Sights, food, stays, day route, directions | Done |
| Trips | Upcoming and completed trips, bookings, saved places, reminders in the app | Done |
| Trips | Email reminders | Needs key (Resend) |
| Accounts | Register, log in and out, reset password, preferences, delete account | Done. Reset emails need Resend |
| Assistant | Plans, comparisons, stays, food, weather, changing a day | Done with built-in rules |
| Assistant | Free conversation | Needs key (Anthropic) |

## Limits

Trips of 1 to 14 days, up to 12 adults and 8 children, 200 saved trips per account. English only.
