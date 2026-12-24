import { api } from "@/server/http";
import { shareDraft } from "@/server/trips";
/** A read-only link to a plan, with no account needed. */
export const POST = api(async (req) => shareDraft(await req.json()), { name: "share", max: 6 });
