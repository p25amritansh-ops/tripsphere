import { claude } from "./claude";
import { rules } from "./rules";
import type { AiContext, Reply, Turn } from "./tools";

export const aiReady = () => !!process.env.ANTHROPIC_API_KEY;
/** Language model when configured. The rule-based assistant answers otherwise, or if the model call fails. */
export async function ask(turns: Turn[], ctx: AiContext): Promise<Reply> {
  if (aiReady()) try { return await claude.reply(turns, ctx); } catch (e) { console.warn("[ai]", (e as Error).message); }
  try { return await rules.reply(turns, ctx); } catch (e) { return { text: (e as Error).message.startsWith("No ") || (e as Error).message.startsWith("The starting") ? (e as Error).message : "I couldn't look that up just now. Try again in a minute.", actions: [], sources: [], engine: "rules" }; }
}
