import { useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Event } from '@/lib/types';
import { GENERIC_ERROR, toDatetimeLocalParts } from '@/lib/helpers';

interface FormState {
  title: string;
  description: string;
  location: string;
  date: string;
  time: string;
  capacity: string;
}

export function emptyEventForm(): FormState {
  return { title: '', description: '', location: '', date: '', time: '', capacity: '50' };
}

function fromEvent(event: Event): FormState {
  const { date, time } = toDatetimeLocalParts(event.starts_at);
  return {
    title: event.title,
    description: event.description ?? '',
    location: event.location ?? '',
    date,
    time,
    capacity: String(event.capacity),
  };
}

function validate(form: FormState): string | null {
  if (!form.title.trim()) return 'Please give your event a title.';
  if (!form.date || !form.time) return 'Please pick a date and time.';
  const when = new Date(`${form.date}T${form.time}`);
  if (Number.isNaN(when.getTime())) return 'That date and time look invalid.';
  const capacity = Number(form.capacity);
  if (!Number.isInteger(capacity) || capacity < 1) return 'Capacity must be a whole number of at least 1.';
  return null;
}

export default function EventForm({
  existing,
  onDone,
  onCancel,
}: {
  existing?: Event;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<FormState>(existing ? fromEvent(existing) : emptyEventForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validate(form);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      location: form.location.trim() || null,
      starts_at: new Date(`${form.date}T${form.time}`).toISOString(),
      capacity: Number(form.capacity),
    };
    try {
      const { error: dbError } = existing
        ? await supabase.from('events').update(payload).eq('id', existing.id)
        : await supabase.from('events').insert(payload);
      if (dbError) throw dbError;
      onDone();
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setSaving(false);
    }
  };

  const set = (key: keyof FormState, value: string) => setForm({ ...form, [key]: value });
  const inputCls =
    'w-full rounded-lg border border-stone-300 px-3 py-2 text-sm outline-none transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20';

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="event-title" className="mb-1 block text-sm font-medium text-stone-700">
          Title
        </label>
        <input
          id="event-title"
          type="text"
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder="Team game night"
          className={inputCls}
        />
      </div>
      <div>
        <label htmlFor="event-desc" className="mb-1 block text-sm font-medium text-stone-700">
          Description <span className="font-normal text-stone-400">(optional)</span>
        </label>
        <textarea
          id="event-desc"
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          rows={2}
          placeholder="What should guests know?"
          className={`${inputCls} resize-none`}
        />
      </div>
      <div>
        <label htmlFor="event-location" className="mb-1 block text-sm font-medium text-stone-700">
          Location <span className="font-normal text-stone-400">(optional)</span>
        </label>
        <input
          id="event-location"
          type="text"
          value={form.location}
          onChange={(e) => set('location', e.target.value)}
          placeholder="Community Hall, 12 Oak Ave"
          className={inputCls}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="event-date" className="mb-1 block text-sm font-medium text-stone-700">
            Date
          </label>
          <input
            id="event-date"
            type="date"
            value={form.date}
            onChange={(e) => set('date', e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="event-time" className="mb-1 block text-sm font-medium text-stone-700">
            Time
          </label>
          <input
            id="event-time"
            type="time"
            value={form.time}
            onChange={(e) => set('time', e.target.value)}
            className={inputCls}
          />
        </div>
      </div>
      <div>
        <label htmlFor="event-capacity" className="mb-1 block text-sm font-medium text-stone-700">
          Capacity
        </label>
        <input
          id="event-capacity"
          type="number"
          min={1}
          value={form.capacity}
          onChange={(e) => set('capacity', e.target.value)}
          className={inputCls}
        />
      </div>

      {error && (
        <p className="flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-4 py-2.5 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {existing ? 'Save changes' : 'Create event'}
        </button>
      </div>
    </form>
  );
}
