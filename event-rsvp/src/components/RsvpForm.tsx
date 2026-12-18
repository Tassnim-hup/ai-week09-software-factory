import { useState } from 'react';
import { Check, X, Loader2, AlertCircle, UserCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { EventWithRsvps, RsvpStatus } from '@/lib/types';
import { formatDate, formatTime, myRsvp, isFull, toFriendlyError, isValidEmail } from '@/lib/helpers';

const options: { value: RsvpStatus; label: string; icon: typeof Check; active: string }[] = [
  { value: 'yes', label: 'Yes, count me in', icon: Check, active: 'bg-emerald-600 border-emerald-600 text-white' },
  { value: 'no', label: "No, can't make it", icon: X, active: 'bg-stone-700 border-stone-700 text-white' },
];

export default function RsvpForm({
  event,
  myEmail,
  onSaved,
}: {
  event: EventWithRsvps;
  myEmail: string | null;
  onSaved: (email: string) => void;
}) {
  const existing = myRsvp(event, myEmail);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<RsvpStatus>('yes');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const full = isFull(event);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    if (!name.trim()) {
      setError('Please tell us your name.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address (e.g. alex@example.com).');
      return;
    }
    if (status === 'yes' && full && existing?.status !== 'yes') {
      setError('Event full — all spots have been taken.');
      return;
    }
    setSaving(true);
    try {
      const { error: rpcError } = await supabase.rpc('submit_rsvp', {
        p_event_id: event.id,
        p_guest_name: name.trim(),
        p_guest_email: email.trim().toLowerCase(),
        p_status: status,
      });
      if (rpcError) throw rpcError;
      const savedEmail = email.trim().toLowerCase();
      localStorage.setItem('rsvp:email', savedEmail);
      onSaved(savedEmail);
      setSuccess(true);
    } catch (err) {
      setError(toFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  if (existing) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
          <UserCheck className="h-5 w-5" />
          You're on the list as {existing.status === 'yes' ? 'going' : 'not going'} ({myEmail})
        </p>
        <p className="mt-1 text-sm text-emerald-700">
          Need to change your response? Update your details below.
        </p>
        {success && (
          <p className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-medium text-emerald-700">
            Your response has been saved.
          </p>
        )}
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              aria-label="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Updated name"
              className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
            <input
              type="email"
              aria-label="Your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={myEmail ?? 'Your email'}
              className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {options.map((opt) => {
              const Icon = opt.icon;
              const selected = status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatus(opt.value)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                    selected ? opt.active : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {opt.label}
                </button>
              );
            })}
          </div>
          {error && (
            <p className="flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Update response
          </button>
        </form>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="rsvp-name" className="mb-1 block text-sm font-medium text-stone-700">
            Your name
          </label>
          <input
            id="rsvp-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm outline-none transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>
        <div>
          <label htmlFor="rsvp-email" className="mb-1 block text-sm font-medium text-stone-700">
            Email
          </label>
          <input
            id="rsvp-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@example.com"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm outline-none transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Will you attend?</span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {options.map((opt) => {
            const Icon = opt.icon;
            const selected = status === opt.value;
            const disabled = opt.value === 'yes' && full;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatus(opt.value)}
                disabled={disabled}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  selected ? opt.active : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                {opt.value === 'yes' && full ? 'Event full' : opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
          You're all set — see you there!
        </p>
      )}

      <button
        type="submit"
        disabled={saving || (status === 'yes' && full)}
        className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
      >
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        Send RSVP
      </button>
    </form>
  );
}

export function EventMeta({ event }: { event: EventWithRsvps }) {
  return (
    <p className="text-sm text-stone-500">
      {formatDate(event.starts_at)} · {formatTime(event.starts_at)}
      {event.location ? ` · ${event.location}` : ''}
    </p>
  );
}
