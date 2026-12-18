# Week 9 Writeup: The Software Factory — Generate & Critique

**Student: Tassnim ghellab — ID 2309115423**

## 1. What was generated, and the prompts

The submitted app is in `event-rsvp/`. It was generated on **bolt.new** from the spec in `starter/PROMPT.md`.

| Step | Prompt | Result |
|---|---|---|
| 1 | "Build a small Event RSVP web app." | Bolt built an app named "Gatherly", with events, RSVPs, and seeded data. |
| 2 | The full spec from `PROMPT.md` (entities, CRUD, RSVP, capacity, validation, UI, deliverable). | Bolt added an event detail page, inline RSVP form, event editing, yes/no responses, and server-side capacity enforcement. This is the version submitted. |

**Iterations: 2 prompts.** No other prompts were sent. Each prompt was pasted as written.

`event-rsvp-handbuilt/` holds an earlier version that I wrote by hand from the same spec. It is not part of the submission. It is kept only for comparison.

## 2. Verification

- `npm ci` completed without errors.
- `npm run build` completed (Vite production build).
- `npm run typecheck` passed (`tsc --noEmit`).
- **Database check (read-only, against the student's Supabase project):** the `events` and `rsvps` tables respond over the REST API, and `events` contains data. The `submit_rsvp` function exists: a test call with a nonexistent event returns the app's own "Event not found" error, not a missing-function error.
- **Not yet done:** a full browser test of create, RSVP, and the capacity count on `localhost:5173`. This is the student's next check before submission.

## 3. Issues found and what was done

| # | Issue | How it was found | Action |
|---|---|---|---|
| 1 | Second migration comments contradicted each other (for example, about DELETE on `rsvps`). | Reading `supabase/migrations/20261218143320_...sql`. | **Fixed.** The comment block now matches the SQL. The SQL itself is unchanged. |
| 2 | RLS policies let anonymous visitors create, update, and delete events. | Reading the first migration's policies. There is no sign-in. | **Not fixed.** Fixing it needs an auth system (for example, per-host accounts). Documented in `event-rsvp/README.md`. |
| 3 | Bolt's status summary said the form has "Going / Maybe / Can't go". The code has Yes / No only. | Comparing the Bolt summary text with `src/components/RsvpForm.tsx`. | **No code change.** The code matches the spec (yes/no). The summary text was out of date. |
| 4 | Bolt reported a password authentication error during a database migration in its cloud. | Bolt's own status message. | **Not resolved here.** The migrations need to be run on the student's own Supabase project, and the tables and `submit_rsvp` function must be checked before use. |
| 5 | Capacity race: two guests could take the last spot at once. | Reading `submit_rsvp`. The check runs inside the same function call that writes. | **No issue found.** The function does the check and write in one transaction, as Bolt described. |

## 4. How to run

See `event-rsvp/README.md`: install with `npm ci`, copy `.env.example` to `.env` with your Supabase values, run the migrations in order, then `npm run dev`.

## 5. What I learned

Generating the app took two prompts, and the second prompt needed the full spec. Writing it by hand took much longer, but I understood every line I wrote. With generated code, the work moved to reading and checking: the migration comments disagreed with the SQL, and the generator's own summary disagreed with the code. Two things would break first if this app improved itself with little human input: the open RLS policies (any agent that can call the API can delete events) and the migration step (the cloud error shows that generated infrastructure can fail silently). The guardrails I would add are: a review step that checks database policies against the spec before deploy, and a test that runs the migrations on a fresh database and then exercises `submit_rsvp` with a full event.
