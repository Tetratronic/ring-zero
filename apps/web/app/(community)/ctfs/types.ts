/** Mirrors the sanitized CTFtime response from the API. */
export type CtfEvent = {
  id: number;
  title: string;
  url: string | null;
  ctftimeUrl: string;
  start: string;
  finish: string;
  status: "live" | "upcoming";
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
};

export type CtfListResponse = {
  source: "CTFtime";
  fetchedAt: string;
  stale: boolean;
  events: CtfEvent[];
};
