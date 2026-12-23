import { BRAND } from "@/lib/brand";
export const metadata = { title: "Terms of service" };
export default function Terms() {
  return <article className="wrap max-w-3xl! space-y-4 py-10 [&_h2]:pt-5 [&_h2]:text-2xl"><h1 className="text-5xl">Terms of service</h1><p className="rounded-lg bg-[#fff4d6] px-4 py-3 font-medium">Draft for legal review. Add the operating company and governing law before launch.</p>
    <h2>What {BRAND.name} does</h2><p>It helps you plan. It doesn&apos;t sell tickets, rooms or tours, and isn&apos;t an agent of IRCTC, any airline or any hotel. Bookings are contracts between you and the company you book with.</p>
    <h2>Estimates and accuracy</h2><p>Prices marked Estimate are calculated from distance and typical rates. Prices marked Live were correct when fetched and can change at any time. Opening hours, routes and place details come from public sources and may be wrong. Confirm anything important before you travel or pay.</p>
    <h2>Safety</h2><p>Follow official advice on weather, roads and sea conditions. The absence of an alert here doesn&apos;t mean conditions are safe.</p>
    <h2>Your account</h2><p>Keep your password private and use the service lawfully. Don&apos;t try to overload it or access other people&apos;s data. We may suspend accounts that do.</p>
    <h2>Third-party content</h2><p>Photos, maps and place data belong to their owners and are used under the licences on the credits page.</p></article>;
}
