# Security plan

## In place

| Risk | Control |
| --- | --- |
| Stolen passwords | Hashed by Better Auth, 10 character minimum, sign-in limits in production, all sessions end after a reset |
| One user reading another's trip | Every query filters by user. Tested with two accounts |
| Database exposed through Supabase's public API | Row-level security on every table, no policies |
| Leaked booking references | Encrypted at rest, never in shared trips |
| Cross-site requests | Same-origin check on every write, plus Better Auth's own check |
| Script injection | React escaping, content security policy, saved links limited to https |
| Bad input | Zod checks on every route, 400 KB limit on a plan |
| Abuse of paid providers | Limits per address, stricter on planning and the assistant |
| Leaked keys | Environment variables only, `.env*` ignored by git, no keys sent to the browser |
| Hostile text reaching the AI | Its tools only read data. Changes need the user to press a button |
| Forged reminder runs | `CRON_SECRET`, compared in constant time |

The app never asks for card numbers, identity documents, or IRCTC or hotel passwords.

## Known gaps

- The content security policy allows inline scripts, which Next.js needs without per-request nonces.
- Email addresses aren't verified at sign-up. Turn this on in `src/server/auth.ts` once email works.
- No two-factor sign-in.
- Share links made without an account can't be withdrawn. They use an 18-byte random token, hold no name or email, and expire after 90 days.
- If the database does not answer within 4 seconds, request limits are skipped so planning still works. Sign-in has its own limiter.
- Rate limits use the `x-forwarded-for` address. Vercel sets it reliably. Another host must overwrite it at its proxy.
- `npm audit` reports 4 moderate issues in `drizzle-kit`'s bundled esbuild. It is a development tool and isn't deployed.
- No outside security review has been done.

## Before launch

1. Generate new secrets for production and keep `DATA_ENCRYPTION_KEY` somewhere safe. Losing it makes saved references unreadable.
2. Turn on GitHub secret scanning and require CI on the main branch.
3. Have a lawyer check the privacy policy and terms against the DPDP Act, and name a grievance contact.
4. Decide how long logs and inactive accounts are kept.
5. Write down who acts, and how users are told, if data leaks.
