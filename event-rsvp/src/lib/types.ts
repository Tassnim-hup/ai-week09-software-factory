export type RsvpStatus = 'yes' | 'no' | 'maybe';

export interface Event {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  capacity: number;
  created_at: string;
}

export interface Rsvp {
  id: string;
  event_id: string;
  guest_name: string;
  guest_email: string;
  status: RsvpStatus;
  created_at: string;
}

export interface EventWithRsvps extends Event {
  rsvps: Rsvp[];
}
