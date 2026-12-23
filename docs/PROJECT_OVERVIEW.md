# Project overview

**TripSphere AI** (working name, set in `src/lib/brand.ts`) plans a whole Indian trip in one place.

## The problem

Planning a trip in India means moving between IRCTC, airline sites, hotel sites, maps, weather and a notes app. None of them know about each other, so nobody checks whether the day fits the distance, the opening hours or the money.

## Who it is for

- Families and couples planning a 2 to 7 day holiday
- Students and groups splitting a fixed budget
- Pilgrims and weekend travellers who start from smaller cities such as Nagpur

## What it does

It takes a starting city, destination, dates, group and budget, then builds a plan that accounts for travel time between stops, opening hours where they are known, weather and cost. Everything in the plan can be changed.

## Principles

1. Say where each fact comes from. A price is live, an estimate or missing, never guessed and shown as real.
2. Send people to the official seller to book.
3. Work without keys. Each paid provider is optional and its absence is stated on screen.
4. Keep little personal data. No card numbers, identity documents or third-party passwords.

## Design

The look comes from Indian railways: yellow station boards with the local script and height above sea level, a coach window with moving scenery, and a pinned route line that a train follows as you scroll. The scroll-told journey was inspired by [Columbus Travel](https://columbus-travel.com). No code, images or text were copied from it. Motion stops for people who ask their device for reduced motion.
