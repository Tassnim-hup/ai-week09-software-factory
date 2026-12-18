import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  Clock,
  MapPin,
  Users,
  Loader2,
  AlertCircle,
  Plus,
  ChevronRight,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { EventWithRsvps } from '@/lib/types';
import {
  formatDateShort,
  formatTime,
  isUpcoming,
  isFull,
  yesCount,
  myRsvp,
  GENERIC_ERROR,
} from '@/lib/helpers';
import EventForm from '@/components/EventForm';

function EventCard({
  event,
  myEmail,
  onOpen,
  onDelete,
  deleting,
}: {
  event: EventWithRsvps;
  myEmail: string | null;
  onOpen: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  const going = yesCount(event);
  const full = isFull(event);
  const mine = myRsvp(event, myEmail);

  return (
    <button
      onClick={onOpen}
      className="group flex flex-col rounded-2xl border border-stone-200 bg-white text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-teal-700">
              {formatDateShort(event.starts_at)}
            </span>
            {!isUpcoming(event.starts_at) && (
              <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-500">Past</span>
            )}
            {full && isUpcoming(event.starts_at) && (
              <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">Event full</span>
            )}
          </div>
          {mine && (
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                mine.status === 'yes'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-stone-200 bg-stone-50 text-stone-500'
              }`}
            >
              {mine.status === 'yes' ? 'You\u2019re going' : 'You can\u2019t go'}
            </span>
          )}
        </div>

        <h3 className="mt-3 text-lg font-semibold leading-snug text-stone-900">{event.title}</h3>
        {event.description && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-stone-600">
            {event.description}
          </p>
        )}

        <div className="mt-4 space-y-1.5 text-sm text-stone-500">
          <p className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-stone-400" />
            {formatTime(event.starts_at)}
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-stone-400" />
            {event.location ?? 'Location TBD'}
          </p>
          <p className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-stone-400" />
            {going} of {event.capacity} going
            {full ? ' · Full' : ` · ${event.capacity - going} spots left`}
          </p>
        </div>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              full ? 'bg-rose-500' : event.capacity - going <= 5 ? 'bg-amber-500' : 'bg-teal-600'
            }`}
            style={{ width: `${Math.min(100, (going / event.capacity) * 100)}%` }}
          />
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-stone-100 p-4">
        <span className="text-sm font-semibold text-teal-700 transition-colors group-hover:text-teal-900">
          View & RSVP
        </span>
        <span className="flex items-center gap-2">
          <span
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            role="button"
            aria-label="Delete event"
            className="rounded-lg border border-transparent p-2 text-stone-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
          >
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
          </span>
          <ChevronRight className="h-4 w-4 text-stone-300 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

export default function EventList({
  events,
  loading,
  loadError,
  myEmail,
  onRetry,
  onOpen,
  onDeleted,
  onCreated,
}: {
  events: EventWithRsvps[];
  loading: boolean;
  loadError: string | null;
  myEmail: string | null;
  onRetry: () => void;
  onOpen: (id: string) => void;
  onDeleted: (id: string) => void;
  onCreated: () => void;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const deleteEvent = async (id: string) => {
    if (!window.confirm('Delete this event and all its RSVPs?')) return;
    setDeletingId(id);
    try {
      const { error: deleteError } = await supabase.from('events').delete().eq('id', id);
      if (deleteError) throw deleteError;
      onDeleted(id);
    } catch {
      window.alert(GENERIC_ERROR);
    } finally {
      setDeletingId(null);
    }
  };

  const upcoming = events.filter((e) => isUpcoming(e.starts_at));
  const past = events.filter((e) => !isUpcoming(e.starts_at));
  const visible = tab === 'upcoming' ? upcoming : past;
  const totalGoing = events.reduce((sum, e) => sum + yesCount(e), 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-stone-900">
            {tab === 'upcoming' ? 'Upcoming events' : 'Past events'}
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            {upcoming.length} upcoming · {totalGoing} total RSVPs
          </p>
        </div>
        <div className="flex rounded-lg border border-stone-200 bg-white p-1">
          {(['upcoming', 'past'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-4 py-1.5 text-sm font-medium capitalize transition-colors ${
                tab === t ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-12 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        </div>
      ) : loadError ? (
        <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
          <AlertCircle className="h-8 w-8 text-rose-600" />
          <p className="text-sm font-medium text-rose-700">{loadError}</p>
          <button
            onClick={onRetry}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700"
          >
            Try again
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <CalendarDays className="h-10 w-10 text-stone-300" />
          <p className="text-sm font-medium text-stone-600">No {tab} events yet.</p>
          <button
            onClick={() => setShowCreate(true)}
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
          >
            Create the first one
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              myEmail={myEmail}
              onOpen={() => onOpen(event.id)}
              onDelete={() => deleteEvent(event.id)}
              deleting={deletingId === event.id}
            />
          ))}
        </div>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/50 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold text-stone-900">Create an event</h2>
            <div className="mt-5">
              <EventForm
                onDone={() => {
                  setShowCreate(false);
                  onCreated();
                }}
                onCancel={() => setShowCreate(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppHeader({ onNewEvent }: { onNewEvent: () => void }) {
  return (
    <header className="border-b border-stone-200 bg-white/80 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600">
            <CalendarDays className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight text-stone-900">Gatherly</h1>
            <p className="text-xs text-stone-500">Event RSVPs, made simple</p>
          </div>
        </div>
        <button
          onClick={onNewEvent}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          New event
        </button>
      </div>
    </header>
  );
}

export function useEvents() {
  const [events, setEvents] = useState<EventWithRsvps[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoadError(null);
      const { data, error: fetchError } = await supabase
        .from('events')
        .select('*, rsvps(*)')
        .order('starts_at', { ascending: true });
      if (fetchError) throw fetchError;
      setEvents(data ?? []);
    } catch {
      setLoadError(GENERIC_ERROR);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { events, loading, loadError, load };
}
