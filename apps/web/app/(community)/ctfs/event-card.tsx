"use client";

import { memo } from "react";
import { ArrowUpRight, Clock3, Globe, MapPin, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { getShortInitials } from "@/lib/display-helpers";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { CtfEvent } from "./types";

const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDuration(hours: number) {
  if (hours <= 0) return "—";
  if (hours < 48) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return hours % 24 ? `${days}d ${hours % 24}h` : `${days}d`;
}

export const EventCard = memo(function EventCard({ event }: { event: CtfEvent }) {
  const live = event.status === "live";
  const initials = getShortInitials(event.title, "CT");

  return (
    <Card
      size="sm"
      role="article"
      aria-labelledby={`ctf-${event.id}-title`}
      className={cn(
        "gap-0 py-0 transition-colors [content-visibility:auto] [contain-intrinsic-size:auto_96px]",
        live
          ? "bg-card/65 ring-primary/45 hover:ring-primary/70"
          : "bg-card/40 hover:bg-card/60",
      )}
    >
      <CardContent className="flex flex-col gap-2 p-3 sm:px-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar size="sm" aria-hidden="true" className="shrink-0">
              {event.logo ? (
                <AvatarImage
                  src={event.logo}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              ) : null}
              <AvatarFallback className="font-mono text-[10px]">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h3
                id={`ctf-${event.id}-title`}
                className="truncate font-heading text-sm font-semibold leading-snug"
              >
                {event.title}
              </h3>
              <p className="truncate text-xs text-muted-foreground">
                {event.organizers.length > 0
                  ? event.organizers.join(", ")
                  : "Organizer not listed"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {live ? (
              <Badge variant="default" className="font-mono text-[10px] uppercase">
                Live
              </Badge>
            ) : null}
            <time
              dateTime={event.start}
              className="font-mono text-xs text-muted-foreground tabular-nums"
            >
              {dateFormat.format(new Date(event.start))}
            </time>
          </div>
        </div>

        {event.description ? (
          <p className="line-clamp-1 text-xs text-muted-foreground">
            {event.description}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
            <Badge variant="outline" className="h-5 font-normal">
              {event.format}
            </Badge>
            <Badge variant="outline" className="h-5 font-normal">
              {event.onsite ? <MapPin aria-hidden="true" /> : <Globe aria-hidden="true" />}
              {event.onsite ? event.location || "On-site" : "Online"}
            </Badge>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
              <Clock3 className="size-3" aria-hidden="true" />
              {formatDuration(event.durationHours)}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
              <Users className="size-3" aria-hidden="true" />
              {event.participants.toLocaleString()}
            </span>
            {event.weight > 0 ? (
              <span className="font-mono text-[11px] tabular-nums">
                {event.weight.toFixed(1)} wt
              </span>
            ) : null}
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <Button
              variant="outline"
              size="xs"
              render={
                <a
                  href={event.ctftimeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
              nativeButton={false}
              role="link"
            >
              CTFtime
              <ArrowUpRight data-icon="inline-end" />
            </Button>
            {event.url ? (
              <Button
                variant={live ? "default" : "secondary"}
                size="xs"
                render={
                  <a href={event.url} target="_blank" rel="noopener noreferrer" />
                }
                nativeButton={false}
                role="link"
              >
                Site
                <ArrowUpRight data-icon="inline-end" />
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

export function EventSkeleton() {
  return (
    <Card size="sm" aria-hidden="true" className="gap-0 bg-card/40 py-0">
      <CardContent className="flex flex-col gap-2.5 p-3 sm:px-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-6 rounded-full" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="h-3.5 w-24" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-14 rounded-full" />
          </div>
          <div className="flex items-center gap-1.5">
            <Skeleton className="h-6 w-16 rounded-md" />
            <Skeleton className="h-6 w-12 rounded-md" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
