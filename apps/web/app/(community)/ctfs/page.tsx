"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { CircleAlert, Clock3, RefreshCw, Search, X } from "lucide-react";
import { useApiResource } from "@/hooks/use-api-resource";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EventCard, EventSkeleton } from "./event-card";
import type { CtfListResponse } from "./types";

type Status = "upcoming" | "live" | "all";

const WINDOWS = [
  { value: "7", label: "Next 7 days" },
  { value: "30", label: "Next 30 days" },
  { value: "90", label: "Next 90 days" },
];

const EVENT_SKELETONS = [0, 1, 2, 3].map((index) => <EventSkeleton key={index} />);

export default function CtfsPage() {
  const [days, setDays] = useState("30");
  const [status, setStatus] = useState<Status>("upcoming");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const { data, error, loading, reload } = useApiResource<CtfListResponse>(
    `/ctfs?status=all&days=${days}&limit=200`,
  );

  const { indexedEvents, liveCount, upcomingCount } = useMemo(() => {
    const events = data?.events ?? [];
    let live = 0;
    const indexed: Array<{ event: (typeof events)[number]; searchText: string }> = [];
    for (const event of events) {
      if (event.status === "live") live += 1;
      indexed.push({
        event,
        searchText: [event.title, event.format, event.location ?? "", ...event.organizers]
          .join("\n")
          .toLowerCase(),
      });
    }
    return {
      indexedEvents: indexed,
      liveCount: live,
      upcomingCount: events.length - live,
    };
  }, [data?.events]);

  const visible = useMemo(() => {
    const search = deferredQuery.trim().toLowerCase();
    return indexedEvents
      .filter(
        ({ event, searchText }) =>
          (status === "all" || event.status === status) &&
          (!search || searchText.includes(search)),
      )
      .map(({ event }) => event);
  }, [indexedEvents, status, deferredQuery]);

  const ready = !loading && !error;

  const resetFilters = () => {
    setQuery("");
    setStatus("all");
  };

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">CTF Calendar</h2>
          <p className="text-sm text-muted-foreground">
            Live and upcoming competitions from CTFtime.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      </header>

      <div className="flex flex-col gap-3">
        <div className="border-b border-border/80 pb-0.5">
          <Tabs
            value={status}
            onValueChange={(next) => {
              if (next === "upcoming" || next === "live" || next === "all") {
                setStatus(next);
              }
            }}
          >
            <TabsList variant="line" className="h-9">
              <TabsTrigger value="upcoming" className="gap-1.5 px-2.5 after:bg-primary">
                Upcoming
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {ready ? upcomingCount : "—"}
                </span>
              </TabsTrigger>
              <TabsTrigger value="live" className="gap-1.5 px-2.5 after:bg-primary">
                Live
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {ready ? liveCount : "—"}
                </span>
              </TabsTrigger>
              <TabsTrigger value="all" className="gap-1.5 px-2.5 after:bg-primary">
                All
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {ready ? indexedEvents.length : "—"}
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <InputGroup className="flex-1">
            <InputGroupInput
              type="search"
              aria-label="Search events"
              placeholder="Search title, organizer, format, or city…"
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <InputGroupAddon>
              <Search aria-hidden="true" />
            </InputGroupAddon>
            {query ? (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                >
                  <X />
                </InputGroupButton>
              </InputGroupAddon>
            ) : null}
          </InputGroup>

          <Select
            items={WINDOWS}
            value={days}
            onValueChange={(next) => {
              if (next !== null) setDays(next);
            }}
          >
            <SelectTrigger aria-label="Time window" className="w-full sm:w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false} className="dark app-theme">
              <SelectGroup>
                {WINDOWS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      <section aria-busy={loading} className="flex flex-col gap-2.5">
        {ready && data?.stale ? (
          <Alert role="status">
            <Clock3 />
            <AlertTitle>Showing the last saved calendar</AlertTitle>
            <AlertDescription>
              CTFtime did not respond. Events may be out of date.
            </AlertDescription>
          </Alert>
        ) : null}

        {loading ? EVENT_SKELETONS : null}

        {error ? (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertTitle>Couldn’t load events</AlertTitle>
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button variant="outline" size="xs" onClick={reload}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {ready && visible.length === 0 ? (
          <Empty className="border py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Search />
              </EmptyMedia>
              <EmptyTitle>No events match</EmptyTitle>
              <EmptyDescription>
                Try another status, clear your search, or widen the time window.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" size="sm" onClick={resetFilters}>
                Reset filters
              </Button>
            </EmptyContent>
          </Empty>
        ) : null}

        {ready
          ? visible.map((event) => <EventCard key={event.id} event={event} />)
          : null}
      </section>
    </main>
  );
}
