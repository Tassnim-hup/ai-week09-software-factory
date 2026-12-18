# Gatherly: Event RSVP app

Student: Tassnim ghellab — ID 2309115423

Generated on bolt.new from the spec in `../starter/PROMPT.md` (2 prompts: a short first prompt, then the full spec). Exported from the Bolt project as a zip, then copied here unchanged except for `.env` (removed) and `.env.example` (added).

## Prerequisites
- Node.js 20 or newer (tested with Node 24.19 and npm 11.17)
- A Supabase project (the app stores events and RSVPs there). The Bolt project used Bolt's cloud database. To run it on your machine you need your own Supabase project, or the Bolt project's keys.

## Install
```bash
npm ci
```

## Environment
Copy `.env.example` to `.env` and fill in your Supabase values:
```bash
cp .env.example .env
```
- `VITE_SUPABASE_URL`: your project URL (`https://<ref>.supabase.co`)
- `VITE_SUPABASE_ANON_KEY`: your project's anon (public) key

Never commit `.env`. It is in `.gitignore`.

## Database
Run the two SQL files in `supabase/migrations/` in order, in the Supabase SQL editor (or with the Supabase CLI). They create the `events` and `rsvps` tables, a unique (event, email) constraint, and the RLS policies.

## Run
```bash
npm run dev        # http://localhost:5173
npm run build      # production build into dist/
npm run typecheck  # TypeScript check (passed on the submitted version)
```

## Features
- List events as cards with date, location, and a capacity bar.
- Create, view, edit, and delete events.
- Event detail page with a live "X of Y going" count and the guest list.
- RSVP form (name, email, Yes / No). A guest who responds again with the same email updates their response.
- Capacity: RSVPs go through the `submit_rsvp` database function, which checks capacity and writes in one transaction. Once an event is full, new Yes responses are rejected with "Event is full". Guests already on the list can still switch to No.
- Validation with friendly messages (required fields, valid email).

## Known limits
- The RLS policies allow anonymous create, update, and delete on `events`. There is no sign-in, so anyone with the URL can change or delete events. This follows the "single-tenant, no auth" design in the first migration, but it is not production-safe.
- The second migration's comments contradict each other in places (for example, about DELETE on `rsvps`). The SQL is what runs: direct INSERT, UPDATE, and DELETE on `rsvps` are revoked, and writes go through `submit_rsvp`.
- The Bolt project reported a password authentication error during a database migration in its cloud. Run the migrations yourself on your Supabase project and check that the tables and the function exist before you test the app.
- The app was not tested in a browser during submission. Only `npm run build` and `npm run typecheck` were run.
