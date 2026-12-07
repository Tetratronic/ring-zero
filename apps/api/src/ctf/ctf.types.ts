/** Raw event shape returned by https://ctftime.org/api/v1/events/ (only fields we use). */
export interface CtftimeEvent {
  id: number;
  title: string;
  url?: string | null;
  ctftime_url: string;
  start: string;
  finish: string;
  format?: string | null;
  onsite?: boolean;
  location?: string | null;
  weight?: number | string | null;
  participants?: number | null;
  logo?: string | null;
  organizers?: { id: number; name: string }[] | null;
  restrictions?: string | null;
  description?: string | null;
}

export type CtfStatus = 'live' | 'upcoming';

/** Sanitized event returned by our API. */
export interface CtfEvent {
  id: number;
  title: string;
  url: string | null;
  ctftimeUrl: string;
  start: string;
  finish: string;
  status: CtfStatus;
  format: string;
  onsite: boolean;
  location: string | null;
  weight: number;
  participants: number;
  logo: string | null;
  organizers: string[];
  restrictions: string;
  durationHours: number;
  description: string;
}

export interface CtfListResponse {
  source: 'CTFtime';
  fetchedAt: string;
  /** True when CTFtime was unreachable and a previously cached list is served. */
  stale: boolean;
  events: CtfEvent[];
}
