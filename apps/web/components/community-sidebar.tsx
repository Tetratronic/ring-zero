"use client";

import Link from "next/link";
import { memo, useMemo } from "react";
import { ArrowRight, ArrowUpRight, CalendarDays, Flag, ShieldCheck, Users } from "lucide-react";
import { useApiResource } from "@/hooks/use-api-resource";
import { getShortInitials } from "@/lib/display-helpers";
import { LegalLinks } from "@/components/legal-links";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

type Event = { id: number; title: string; start: string; status: "live" | "upcoming"; format: string; ctftimeUrl: string };
type EventsResponse = { events: Event[]; stale: boolean };
type Team = { id: string; name: string; category: string[]; status: boolean; slug: string };

const UTC_LONG_DATE = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });
const UTC_SHORT_MONTH = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });

const LOADING_ROWS = (
  <div role="status" className="flex flex-col gap-5">
    <span className="sr-only">Loading community updates…</span>
    {[0, 1, 2].map((index) => (
      <div key={index} className="flex items-center gap-3" aria-hidden="true">
        <Skeleton className="size-10 shrink-0 rounded-lg" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3 w-4/5" />
          <Skeleton className="h-3 w-3/5" />
        </div>
      </div>
    ))}
  </div>
);

export function useCommunityOverview() {
  const events = useApiResource<EventsResponse>("/ctfs?status=all&days=90&limit=3");
  const teams = useApiResource<Team[]>("/team/all");
  return { events, teams };
}

function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Alert>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
      <Button size="sm" variant="outline" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}

export const CommunitySidebar = memo(function CommunitySidebar({
  events,
  teams,
}: ReturnType<typeof useCommunityOverview>) {
  const recruiting = useMemo(
    () => (Array.isArray(teams.data) ? teams.data.filter((team) => team.status).slice(0, 3) : []),
    [teams.data],
  );

  return (
    <div className="flex min-h-full flex-1 flex-col gap-5">
      <Card className="border-primary/50 bg-card/40">
        <CardHeader>
          <CardTitle><h2>CTF calendar</h2></CardTitle>
          <CardDescription>Live &amp; upcoming CTFs</CardDescription>
          <CardAction><CalendarDays aria-hidden="true" className="size-5 text-muted-foreground" /></CardAction>
        </CardHeader>
        <CardContent>
          {events.loading ? (
            LOADING_ROWS
          ) : events.error ? (
            <LoadError message={events.error} retry={events.reload} />
          ) : events.data && events.data.events.length > 0 ? (
            <div className="flex flex-col gap-4">
              {events.data.events.map((event) => {
                const date = new Date(event.start);
                return (
                  <a
                    key={event.id}
                    href={event.ctftimeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <time
                      dateTime={event.start}
                      className="flex size-11 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-muted/50"
                      aria-label={UTC_LONG_DATE.format(date)}
                    >
                      <span className="text-base font-semibold leading-tight">{date.getUTCDate()}</span>
                      <span className="font-mono text-[10px] uppercase text-muted-foreground">
                        {UTC_SHORT_MONTH.format(date)}
                      </span>
                    </time>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium group-hover:underline">{event.title}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {event.status === "live" ? "Live now" : event.format}
                      </p>
                    </div>
                    <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                  </a>
                );
              })}
              {events.data.stale ? <Badge variant="outline">Last saved calendar</Badge> : null}
            </div>
          ) : (
            <Empty className="p-0">
              <EmptyHeader>
                <EmptyMedia variant="icon"><Flag /></EmptyMedia>
                <EmptyTitle>A quiet calendar</EmptyTitle>
                <EmptyDescription>Check back for the next round of challenges.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </CardContent>
        <CardFooter>
          <Button variant="ghost" size="sm" render={<Link href="/ctfs" />} nativeButton={false} className="w-full justify-between">
            Explore all CTFs
            <ArrowRight data-icon="inline-end" />
          </Button>
        </CardFooter>
      </Card>

      <Card className="border-primary/50 bg-card/40">
        <CardHeader>
          <CardTitle><h2>Find a team</h2></CardTitle>
          <CardDescription>Teams welcoming new members</CardDescription>
          <CardAction><Users aria-hidden="true" className="size-5 text-muted-foreground" /></CardAction>
        </CardHeader>
        <CardContent>
          {teams.loading ? (
            LOADING_ROWS
          ) : teams.error ? (
            <LoadError message={teams.error} retry={teams.reload} />
          ) : recruiting.length > 0 ? (
            <div className="flex flex-col gap-5">
              {recruiting.map((team) => (
                <Link
                  key={team.id}
                  href={`/team/${encodeURIComponent(team.id)}`}
                  className="group flex items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Avatar size="lg">
                    <AvatarFallback>{getShortInitials(team.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium group-hover:underline">{team.name}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {team.category.join(" · ") || "All skill sets welcome"}
                    </p>
                  </div>
                  <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
          ) : (
            <Empty className="p-0">
              <EmptyHeader>
                <EmptyMedia variant="icon"><Users /></EmptyMedia>
                <EmptyTitle>Make the first move</EmptyTitle>
                <EmptyDescription>
                  No teams are recruiting right now. <Link href="/team/create">Create a team.</Link>
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </CardContent>
        <CardFooter>
          <Button variant="ghost" size="sm" render={<Link href="/team" />} nativeButton={false} className="w-full justify-between">
            Browse teams
            <ArrowRight data-icon="inline-end" />
          </Button>
        </CardFooter>
      </Card>

      <Card size="sm" className="border-primary/90 bg-card/60">
        <CardHeader>
          <CardTitle>
            <h2 className="flex items-center gap-2">
              <ShieldCheck aria-hidden="true" className="size-4" />
              Keep your account secure
            </h2>
          </CardTitle>
          <CardDescription>Setup your profile and security preferences</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" render={<Link href="/profile/settings" />} nativeButton={false}>
            Profile settings
            <ArrowUpRight data-icon="inline-end" />
          </Button>
        </CardContent>
      </Card>

      <div className="mt-auto pt-2">
        <LegalLinks />
      </div>
    </div>
  );
});
