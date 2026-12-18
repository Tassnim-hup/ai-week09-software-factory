import type { EventWithRsvps, RsvpStatus } from '@/lib/types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function isUpcoming(iso: string): boolean {
  return new Date(iso).getTime() > Date.now();
}

export function yesCount(event: EventWithRsvps): number {
  return event.rsvps.filter((r) => r.status === 'yes').length;
}

export function spotsLeft(event: EventWithRsvps): number {
  return Math.max(0, event.capacity - yesCount(event));
}

export function isFull(event: EventWithRsvps): boolean {
  return yesCount(event) >= event.capacity;
}

export function myRsvp(event: EventWithRsvps, email: string | null): { status: RsvpStatus } | undefined {
  if (!email) return undefined;
  const rsvp = event.rsvps.find((r) => r.guest_email.toLowerCase() === email.toLowerCase());
  return rsvp ? { status: rsvp.status } : undefined;
}

export function toDatetimeLocalParts(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

export const GENERIC_ERROR = 'Something went wrong. Please try again.';

export function toFriendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (msg.includes('Event is full')) return 'Event full — all spots have been taken.';
  if (msg.includes('already happened')) return 'This event has already happened.';
  if (msg.includes('Event not found')) return 'This event no longer exists.';
  return GENERIC_ERROR;
}
