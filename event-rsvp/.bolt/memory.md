# Project memory

## Product intent & audience

- **Gatherly** — small Event RSVP web app.
- Visitors browse events as cards and RSVP with Going / Maybe / Can't go; returning guests recognized by email can update their response.
- Hosts can create new events and delete existing ones.
- Shared, persistent data: all visitors see the same guest lists and live attendee counts.

## Brand personality & voice

- Friendly, casual product naming ("Gatherly", "Going / Maybe / Can't go").
- Light, welcoming tone suited to informal event planning.

## Visual design & UX direction

- Event cards showing date, time, location, and a capacity bar indicating spots left.
- RSVP flow via a modal with a simple form; live attendee counts on cards.
- Built with Tailwind CSS classes and lucide-react icons per global instructions (see `.bolt/prompt`).

## Decisions, constraints & rationale

- Stack: Vite + React (JSX), Supabase for persistence.
- Supabase client was pre-installed; schema created via skill with seeded sample events (three).
- Guest identity by email (remembered client-side) — no auth accounts; email lookup allows response edits.
- Capacity tracking per event; deletion of events supported.

## Open questions & assumptions

- No authentication: anyone can create/delete events — assumed acceptable for a small app.
- Email-based guest recognition assumes users reuse the same email; no verification.
- Event capacity is enforced only in UI display; unclear whether RSVPs beyond capacity are blocked server-side.