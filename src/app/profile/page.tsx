import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { currentUser } from "@/server/auth";
import { emailReady } from "@/server/email";
export const metadata: Metadata = { title: "Profile" };
export default async function Page() { if (!(await currentUser())) redirect("/login?next=/profile"); return <ProfileForm email={emailReady()} />; }
