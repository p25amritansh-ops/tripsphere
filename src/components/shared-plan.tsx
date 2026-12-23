"use client";
import { useRouter } from "next/navigation";
import { draft } from "@/lib/client";
import type { Plan } from "@/lib/types";
import { Workspace } from "./workspace";
export function SharedPlan({ plan, title }: { plan: Plan; title: string }) {
  const router = useRouter();
  return <Workspace plan={plan} title={title} readOnly onChange={() => {}} actions={<button type="button" className="btn btn-go" onClick={() => { if (draft.read() && !confirm("This replaces the unsaved plan you have open. Continue?")) return; draft.set(plan); router.push("/itinerary"); }}>Make my own copy</button>} />;
}
