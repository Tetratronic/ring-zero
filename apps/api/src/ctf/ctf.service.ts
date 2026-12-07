import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CtfStatusFilter } from './dto/list-ctfs.query';
import type { CtfEvent, CtfListResponse, CtftimeEvent } from './ctf.types';

const CTFTIME_EVENTS_URL = 'https://ctftime.org/api/v1/events/';
const DAY_SECONDS = 24 * 60 * 60;
/** CTFtime filters on `start >= start` AND `finish <= finish`, so we widen both edges. */
const LOOKBACK_DAYS = 21; // still-running long events
const FINISH_BUFFER_DAYS = 21; // events that start in the window but end after it
const FETCH_LIMIT = 500;
const REQUEST_TIMEOUT_MS = 8000;

type BaseEvent = Omit<CtfEvent, 'status'>;
interface CacheEntry {
  events: BaseEvent[];
  fetchedAt: number;
}

@Injectable()
export class CtfService {
  private readonly logger = new Logger(CtfService.name);
  private readonly cache = new Map<number, CacheEntry>();
  private readonly inFlight = new Map<number, Promise<CacheEntry>>();
  private readonly ttlMs: number;

  constructor(config: ConfigService) {
    const ttlSeconds = Number(config.get('CTFTIME_CACHE_TTL_SECONDS') ?? 600);
    this.ttlMs = (Number.isFinite(ttlSeconds) && ttlSeconds > 0 ? ttlSeconds : 600) * 1000;
  }

  async list(status: CtfStatusFilter = 'all', days = 30, limit = 100): Promise<CtfListResponse> {
    const { entry, stale } = await this.getEvents(days);
    const now = Date.now();
    const windowEnd = now + days * DAY_SECONDS * 1000;

    const events = entry.events
      .filter((event) => Date.parse(event.finish) > now && Date.parse(event.start) <= windowEnd)
      .map((event): CtfEvent => ({
        ...event,
        status: Date.parse(event.start) <= now ? 'live' : 'upcoming',
      }))
      .filter((event) => status === 'all' || event.status === status)
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
      .slice(0, limit);

    return { source: 'CTFtime', fetchedAt: new Date(entry.fetchedAt).toISOString(), stale, events };
  }

  private async getEvents(days: number): Promise<{ entry: CacheEntry; stale: boolean }> {
    const cached = this.cache.get(days);
    if (cached && Date.now() - cached.fetchedAt < this.ttlMs) return { entry: cached, stale: false };

    try {
      return { entry: await this.refresh(days), stale: false };
    } catch (error) {
      this.logger.warn(`CTFtime request failed: ${error instanceof Error ? error.message : String(error)}`);
      if (cached) return { entry: cached, stale: true };
      throw new ServiceUnavailableException('CTFtime is unreachable right now. Try again in a minute.');
    }
  }

  /** Deduplicates concurrent refreshes so a burst of users triggers one upstream call. */
  private refresh(days: number): Promise<CacheEntry> {
    const pending = this.inFlight.get(days);
    if (pending) return pending;

    const request = this.fetchFromCtftime(days)
      .then((events) => {
        const entry = { events, fetchedAt: Date.now() };
        this.cache.set(days, entry);
        return entry;
      })
      .finally(() => this.inFlight.delete(days));
    this.inFlight.set(days, request);
    return request;
  }

  private async fetchFromCtftime(days: number): Promise<BaseEvent[]> {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const params = new URLSearchParams({
      limit: String(FETCH_LIMIT),
      start: String(nowSeconds - LOOKBACK_DAYS * DAY_SECONDS),
      finish: String(nowSeconds + (days + FINISH_BUFFER_DAYS) * DAY_SECONDS),
    });

    const response = await fetch(`${CTFTIME_EVENTS_URL}?${params}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'RingZero/1.0 (Ring Zero)' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`CTFtime responded with HTTP ${response.status}`);

    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) throw new Error('Unexpected CTFtime payload');
    return (payload as CtftimeEvent[]).filter(isValidEvent).map(toBaseEvent);
  }
}

function isValidEvent(event: CtftimeEvent): boolean {
  return (
    typeof event?.id === 'number' &&
    typeof event.title === 'string' &&
    !Number.isNaN(Date.parse(event.start)) &&
    !Number.isNaN(Date.parse(event.finish))
  );
}

/** Only allow http(s) links so the frontend never renders javascript:/data: URLs. */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    url.pathname = url.pathname.replace(/\/{2,}/g, '/'); // CTFtime logos look like https://ctftime.org//media/...
    return url.toString();
  } catch {
    return null;
  }
}

export function toBaseEvent(event: CtftimeEvent): BaseEvent {
  const start = new Date(event.start).toISOString();
  const finish = new Date(event.finish).toISOString();
  const weight = Number(event.weight ?? 0);

  return {
    id: event.id,
    title: event.title.trim(),
    url: safeHttpUrl(event.url),
    ctftimeUrl: safeHttpUrl(event.ctftime_url) ?? `https://ctftime.org/event/${event.id}/`,
    start,
    finish,
    format: event.format?.trim() || 'Unknown',
    onsite: Boolean(event.onsite),
    location: event.location?.trim() || null,
    weight: Number.isFinite(weight) ? weight : 0,
    participants: event.participants ?? 0,
    logo: safeHttpUrl(event.logo),
    organizers: (event.organizers ?? []).map((organizer) => organizer.name).filter(Boolean),
    restrictions: event.restrictions?.trim() || 'Open',
    durationHours: Math.max(0, Math.round((Date.parse(finish) - Date.parse(start)) / 3_600_000)),
    description: (event.description ?? '').replace(/\r\n/g, '\n').trim(),
  };
}
