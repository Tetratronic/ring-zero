"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ExternalLink, Mail, MapPin } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getAvatarUrl,
  getFullName,
  getSafeHttpUrl,
  getShortInitials,
} from "@/lib/display-helpers";
import { findCountry } from "@/app/(community)/team/components/countrySelection";
import { LEVEL_LABELS, PROFILE_LINKS, TAG_FIELDS, type Profile } from "../_lib/profile-config";

/** Loading placeholder shown while a profile is being fetched. */
export function ProfileSkeleton() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-10">
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-48 w-full" />
    </main>
  );
}

/** Simple message card for "not found" or "could not load" states. */
export function ProfileStatusCard({
  title,
  description,
  backHref,
  backLabel,
}: {
  title: string;
  description: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        {backHref && backLabel && (
          <CardContent>
            <Link href={backHref} className="text-sm font-medium hover:underline">
              {backLabel}
            </Link>
          </CardContent>
        )}
      </Card>
    </main>
  );
}

function TagGroup({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Badge key={item} variant="secondary">
            {item}
          </Badge>
        ))}
      </div>
    </div>
  );
}

type ProfileViewProps = {
  profile: Profile;
  showEmail?: boolean;
  showUsername?: boolean;
  actionSlot?: ReactNode;
  children?: ReactNode;
};

/**
 * Shared profile presentation used by both `/profile` (your own profile)
 * and `/profile/[username]` (another member's public profile).
 */
export function ProfileView({
  profile,
  showEmail = false,
  showUsername = false,
  actionSlot,
  children,
}: ProfileViewProps) {
  const fallbackName = showUsername && profile.username ? profile.username : "Unnamed user";
  const fullName = getFullName(profile.name, profile.lastName, fallbackName);
  const initials = getShortInitials(fullName);
  const avatarSrc = getAvatarUrl(profile.imageUrl);
  const visibleLinks = PROFILE_LINKS.filter(({ key }) => Boolean(profile[key]));
  const hasExpertise =
    Boolean(profile.level) ||
    TAG_FIELDS.some(({ key }) => profile[key].length > 0);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
      {/* Identity */}
      <Card>
        <CardContent className="flex flex-col items-center gap-5 pt-6 text-center sm:flex-row sm:items-start sm:text-left">
          <Avatar className="size-24">
            <AvatarImage src={avatarSrc} alt={`${fullName}'s profile photo`} />
            <AvatarFallback className="text-xl">{initials}</AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h1 className="text-2xl font-semibold tracking-tight">{fullName}</h1>
                {profile.level && <Badge>{LEVEL_LABELS[profile.level]}</Badge>}
              </div>
              {showUsername && profile.username && (
                <p className="text-sm text-muted-foreground">@{profile.username}</p>
              )}
              {profile.headline && <p className="text-muted-foreground">{profile.headline}</p>}
            </div>

            <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-muted-foreground sm:justify-start">
              {profile.country && (
                <li className="flex items-center gap-1.5">
                  <MapPin className="size-4" />
                  {findCountry(profile.country)?.name ?? profile.country}
                </li>
              )}
              {showEmail && profile.email && (
                <li className="flex items-center gap-1.5">
                  <Mail className="size-4" />
                  {profile.email}
                </li>
              )}
            </ul>
          </div>

          {actionSlot}
        </CardContent>
      </Card>

      {/* About */}
      {profile.bio && (
        <Card>
          <CardHeader>
            <CardTitle>About</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{profile.bio}</p>
          </CardContent>
        </Card>
      )}

      {/* Expertise */}
      {hasExpertise && (
        <Card>
          <CardHeader>
            <CardTitle>Expertise</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {TAG_FIELDS.map(({ key, label }) => (
              <TagGroup key={key} title={label} items={profile[key]} />
            ))}
          </CardContent>
        </Card>
      )}

      {/* Links */}
      {visibleLinks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Links</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3 sm:grid-cols-2">
              {visibleLinks.map(({ key, label }) => {
                const value = profile[key] as string;
                const href = getSafeHttpUrl(value);

                return (
                  <li key={key} className="flex flex-col gap-0.5 text-sm">
                    <span className="text-muted-foreground">{label}</span>
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 truncate font-medium hover:underline"
                      >
                        <span className="truncate">{value}</span>
                        <ExternalLink className="size-3 shrink-0" />
                      </a>
                    ) : (
                      <span className="truncate font-medium">{value}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {children}
    </main>
  );
}
