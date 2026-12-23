"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/client";
import { Notice } from "./ui";
const Field = ({ label, hint, ...p }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => <label className="block"><span className="label">{label}</span><input className="field" required {...p} />{hint && <span className="small mt-1 block">{hint}</span>}</label>;
type Mode = "login" | "register" | "forgot";
const TEXT: Record<Mode, [string, string]> = { login: ["Log in", "Log in"], register: ["Create an account", "Create account"], forgot: ["Reset your password", "Send reset link"] };
export function AuthForm({ next, canReset }: { next: string; canReset: boolean }) {
  const [mode, setMode] = useState<Mode>("login"), [error, setError] = useState(""), [done, setDone] = useState(""), [busy, setBusy] = useState(false), router = useRouter();
  const go = (m: Mode) => { setMode(m); setError(""); setDone(""); };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const d = new FormData(e.currentTarget), email = String(d.get("email")).trim(), password = String(d.get("password")); setBusy(true); setError("");
    const r = mode === "login" ? await authClient.signIn.email({ email, password }) : mode === "register" ? await authClient.signUp.email({ email, password, name: String(d.get("name")).trim() }) : await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setBusy(false);
    if (r.error) return setError(r.error.status === 429 ? "Too many attempts. Wait a minute and try again." : r.error.message ?? "That didn't work. Try again.");
    if (mode === "forgot") return setDone("If that email has an account, a reset link is on its way.");
    router.push(next); router.refresh();
  };
  return (
    <div className="wrap max-w-md! py-14"><h1 className="mb-6 text-4xl">{TEXT[mode][0]}</h1>
      <form key={mode} onSubmit={submit} className="space-y-4">{mode === "register" && <Field label="Name" name="name" autoComplete="name" maxLength={80} />}<Field label="Email" name="email" type="email" autoComplete="email" />{mode !== "forgot" && <Field label="Password" name="password" type="password" minLength={mode === "register" ? 10 : undefined} maxLength={128} autoComplete={mode === "register" ? "new-password" : "current-password"} hint={mode === "register" ? "At least 10 characters" : undefined} />}
        {error && <Notice kind="error">{error}</Notice>}{done && <Notice>{done}</Notice>}
        <button className="btn btn-go w-full" disabled={busy}>{TEXT[mode][1]}</button>
        {mode === "register" && <p className="small">By creating an account you accept the <Link className="underline" href="/terms">terms</Link> and <Link className="underline" href="/privacy">privacy policy</Link>.</p>}
      </form>
      <div className="mt-5 flex flex-wrap justify-between gap-2">{mode === "login" ? <><button type="button" className="btn-text" onClick={() => go("register")}>Create an account</button>{canReset && <button type="button" className="btn-text" onClick={() => go("forgot")}>Forgot password?</button>}</> : <button type="button" className="btn-text" onClick={() => go("login")}>Back to log in</button>}</div>
    </div>
  );
}
export function ResetForm() {
  const token = useSearchParams().get("token"), router = useRouter(), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  if (!token) return <div className="wrap max-w-md! py-14"><h1 className="mb-4 text-4xl">This link has expired</h1><Link href="/login" className="btn btn-go">Request a new one</Link></div>;
  return <div className="wrap max-w-md! py-14"><h1 className="mb-6 text-4xl">Choose a new password</h1><form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const r = await authClient.resetPassword({ newPassword: String(new FormData(e.currentTarget).get("password")), token }); setBusy(false); if (r.error) setError(r.error.message ?? "That link no longer works. Request a new one."); else router.push("/login"); }}><Field label="New password" name="password" type="password" minLength={10} maxLength={128} autoComplete="new-password" hint="At least 10 characters" />{error && <Notice kind="error">{error}</Notice>}<button className="btn btn-go w-full" disabled={busy}>Save password</button></form></div>;
}
