# API integration matrix

Checked in December 2026. "Working" means the real service answered during development. Nothing marked "Untested" has been tried against its provider.

## Working, no key

| Need | Provider | Fallback | Terms to watch |
| --- | --- | --- | --- |
| Weather, city search | Open-Meteo | Average of the last three years beyond the 16-day forecast | Free tier is non-commercial. Set `OPEN_METEO_API_KEY` for business use |
| Road distance and route line | OSRM demo server | Straight-line estimate | Demo server, light use only. Set `OSRM_URL` |
| Map tiles | OpenFreeMap | None | Credit required, shown on the map |
| Sights and photos | Wikipedia, Wikimedia Commons | Bundled data | Photographers credited on each photo and at `/credits`. Limits bursts of requests |
| Restaurants and stays | OpenStreetMap (Overpass) | Bundled data | ODbL credit required |
| Disaster and weather alerts | NDMA Sachet | Section says alerts are unavailable | Read from the public feed |
| Converting foreign-currency fares | Frankfurter | Those fares are left out | Only used with a flight or hotel key |

## Unreliable

| Need | Provider | Status |
| --- | --- | --- |
| Local news | GDELT | Every request during development was refused or failed (one request per 5 seconds, shared by address). The parser has never handled a real answer. The page links to a news search instead |

## Code written, untested, needs your key

| Need | Provider | Variable | Notes |
| --- | --- | --- | --- |
| Flight fares | [Duffel](https://duffel.com/docs/api/v2/offer-requests) | `DUFFEL_API_KEY` | Test keys return sandbox fares. Ask Duffel about IndiGo and Air India coverage |
| Hotel rates and ratings | [LiteAPI](https://docs.liteapi.travel/docs/faq) | `LITEAPI_KEY` | Free sandbox. Production needs a card or wallet |
| AI assistant | Anthropic | `ANTHROPIC_API_KEY` | Paid by use. The default model needs 30-day data retention |
| Email | Resend | `RESEND_API_KEY`, `EMAIL_FROM` | Needs a verified domain |

## Needs commercial approval

| Need | Provider | What we found | In the app now |
| --- | --- | --- | --- |
| Train fares, seats, PNR | IRCTC B2B | No open sign-up or public terms found. [Partners pay fees](https://inc42.com/buzz/irctc-revises-price-structure-for-otas-servicing-cost-may-increase-by-10-times) | Estimates, PNR typed by hand, link to the official enquiry |
| Hotels | Booking.com Demand API | [Managed Affiliate Partners only](https://developers.booking.com/demand/docs/getting-started/prerequisites) | Link |
| Flights | Amadeus | [Self-service APIs closed in July 2026](https://www.phocuswire.com/amadeus-shut-down-self-service-apis-portal-developers). Enterprise only | Not used |
| Buses | redBus / SeatSeller | No public API found. Partner access | Link |
| Hotels | Airbnb, Google Hotels | No open API used | Links |

## Deliberately not used

- Unofficial IRCTC and PNR APIs that scrape railway sites. They breach the sites' terms and can stop without notice.
- Taxi agency phone numbers. No verified source was found, so none are listed.
- Mixed ratings. A rating appears only with the name of the platform it came from.

## Affiliate links

None are active. Outbound links carry no tracking codes. If you join a programme, label the links as sponsored and update the privacy policy.
