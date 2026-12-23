import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SharedPlan } from "@/components/shared-plan";
import { getShared } from "@/server/trips";
export const metadata: Metadata = { title: "Shared trip", robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ params }: PageProps<"/share/[token]">) { const t = await getShared((await params).token); if (!t) notFound(); return <SharedPlan {...t} />; }
