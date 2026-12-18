import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  MapPin,
  Users,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { EventWithRsvps } from '@/lib/types';
import {
  formatDate,
  formatTime,
  isUpcoming,
  isFull,
  yesCount,
  myRsvp,
  GENERIC_ERROR,
} from '@/lib/helpers';
import RsvpForm from '@/components/RsvpForm';
import EventForm from '@/components/EventForm';

export default function EventDetail({
  eventId,
  myEmail,
  onBack,
  onChanged,
  onDeleted,
}: {
  eventId: string;
  myEmail: string | null;
  onBack: () => void;
  onChanged: (email?: string) => void;
  onDeleted: () => void;
}) {
  const [event, setEvent] = useState<EventWithRsvps | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setEditing(false);
    (async () => {
      try {
        setLoadError(null);
        const { data, error: fetchError } = await supabase
          .from('events')
          .select('*, rsvps(*)')
          .eq('id', eventId)
          .maybeSingle();
        if (fetchError) throw fetchError;
        if (!cancelled) setEvent(data);
      } catch {
        if (!cancelled) setLoadError(GENERIC_ERROR);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId, onChanged]);

  const deleteEvent = async () => {
    if (!window.confirm('Delete this event and all its RSVPs?')) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const { error: deleteError } = await supabase.from('events').delete().eq('id', eventId);
      if (deleteError) throw deleteError;
      onDeleted();
    } catch {
      setDeleteError(GENERIC_ERROR);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
        <AlertCircle className="h-10 w-10 text-stone-300" />
        <p className="text-sm font-medium text-stone-600">
          {loadError ?? "We couldn't find this event. It may have been deleted."}
        </p>
        <button
          onClick={onBack}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
        >
          Back to events
        </button>
      </div>
    );
  }

  const going = event.rsvps.filter((r) => r.status === 'yes');
  const notGoing = event.rsvps.filter((r) => r.status === 'no');
  const full = isFull(event);
  const upcoming = isUpcoming(event.starts_at);
  const mine = myRsvp(event, myEmail);
  const canEdit = upcoming || event.rsvps.length === 0;

  return (
    <div className="mx-auto max-w-3xl">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 transition-colors hover:text-stone-900"
      >
        <ArrowLeft className="h-4 w-4" />
        All events
      </button>

      <div className="mt-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-teal-700">
              {formatDate(event.starts_at)}
            </span>
            {!upcoming && (
              <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-500">Past event</span>
            )}
            {full && upcoming && (
              <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">Event full</span>
            )}
          </div>
          {canEdit && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setEditing((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-medium text-stone-600 transition-colors hover:border-teal-300 hover:text-teal-700"
              >
                <Pencil className="h-3.5 w-3.5" />
                {editing ? 'Close editor' : 'Edit'}
              </button>
              <button
                onClick={deleteEvent}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-medium text-stone-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
              >
                {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                Delete
              </button>
            </div>
          )}
        </div>

        {editing ? (
          <div className="mt-5">
            <h2 className="mb-4 text-lg font-semibold text-stone-900">Edit event</h2>
            <EventForm
              existing={event}
              onDone={() => {
                setEditing(false);
                onChanged();
              }}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : (
          <>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
              {event.title}
            </h1>
            {event.description && (
              <p className="mt-2 leading-relaxed text-stone-600">{event.description}</p>
            )}

            <div className="mt-5 grid gap-2.5 text-sm text-stone-600 sm:grid-cols-3">
              <p className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 shrink-0 text-stone-400" />
                {formatDate(event.starts_at)}
              </p>
              <p className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-stone-400" />
                {formatTime(event.starts_at)}
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-stone-400" />
                {event.location ?? 'Location TBD'}
              </p>
            </div>

            <div className="mt-6 rounded-xl border border-stone-100 bg-stone-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <p className="flex items-center gap-2 font-semibold text-stone-800">
                  <Users className="h-4 w-4 text-stone-400" />
                  {going.length} of {event.capacity} going
                </p>
                <p className={full ? 'font-medium text-rose-600' : 'text-stone-500'}>
                  {full ? 'Event full' : `${event.capacity - going.length} spots left`}
                </p>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    full ? 'bg-rose-500' : event.capacity - going.length <= 5 ? 'bg-amber-500' : 'bg-teal-600'
                  }`}
                  style={{ width: `${Math.min(100, (going.length / event.capacity) * 100)}%` }}
                />
              </div>
              {event.rsvps.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">Guests</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {going.map((r) => (
                      <li
                        key={r.id}
                        className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700"
                      >
                        {r.guest_name}
                      </li>
                    ))}
                    {notGoing.map((r) => (
                      <li
                        key={r.id}
                        className="inline-flex items-center rounded-full border border-stone-200 bg-white px-2.5 py-1 text-xs text-stone-500 line-through"
                      >
                        {r.guest_name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {upcoming ? (
              <div className="mt-6">
                <h2 className="text-lg font-semibold text-stone-900">
                  {mine ? 'Your response' : 'RSVP to this event'}
                </h2>
                <p className="mb-4 mt-0.5 text-sm text-stone-500">
                  {full
                    ? mine?.status === 'yes'
                      ? 'This event is full — your spot is saved.'
                      : 'This event is full, but you can still let us know you can\u2019t make it.'
                    : 'Let the host know if you can make it.'}
                </p>
                <RsvpForm event={event} myEmail={myEmail} onSaved={(email) => onChanged(email)} />
              </div>
            ) : (
              <p className="mt-6 rounded-xl bg-stone-100 px-4 py-3 text-sm text-stone-500">
                This event has already taken place, so RSVPs are closed.
              </p>
            )}
          </>
        )}
      </div>

      {deleteError && (
        <p className="mt-4 flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {deleteError}
        </p>
      )}
    </div>
  );
}
