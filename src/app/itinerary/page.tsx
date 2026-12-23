import type { Metadata } from "next";
import { DraftPlan } from "@/components/draft-plan";
export const metadata: Metadata = { title: "Itinerary" };
export default function Page() { return <DraftPlan />; }
