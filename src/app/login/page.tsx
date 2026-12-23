import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { emailReady } from "@/server/email";
export const metadata: Metadata = { title: "Log in" };
export const dynamic = "force-dynamic";
export default async function Login({ searchParams }: PageProps<"/login">) { const { next } = await searchParams; return <AuthForm next={typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : "/trips"} canReset={emailReady() || process.env.NODE_ENV !== "production"} />; }
