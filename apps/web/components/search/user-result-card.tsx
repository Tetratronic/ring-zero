import Link from "next/link";
import { MapPin } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getAvatarUrl, getShortInitials } from "@/lib/display-helpers";
import type { SearchUser } from "@/lib/search-api";

const LEVEL_LABELS: Record<string, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
  EXPERT: "Expert",
};

function displayName(user: SearchUser) {
  return (
    [user.profile?.name, user.profile?.lastName].filter(Boolean).join(" ") ||
    user.username
  );
}

export function UserResultCard({ user }: { user: SearchUser }) {
  const profile = user.profile;
  const name = displayName(user);
  const initials = getShortInitials(name);

  const card = (
    <Card className="h-full gap-3 py-4 transition-colors hover:bg-accent">
      <CardContent className="flex items-start gap-3 px-4">
        <Avatar className="size-12 shrink-0">
          <AvatarImage src={getAvatarUrl(profile?.imageUrl)} alt="" />
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate text-base font-semibold">{name}</p>
          <p className="truncate text-sm text-muted-foreground">
            @{user.username}
          </p>

          {profile?.headline && (
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {profile.headline}
            </p>
          )}

          <div className="flex flex-wrap gap-1.5 pt-1">
            {profile?.level && (
              <Badge variant="secondary">
                {LEVEL_LABELS[profile.level] ?? profile.level}
              </Badge>
            )}

            {profile?.country && (
              <Badge variant="outline" className="gap-1">
                <MapPin className="size-3" aria-hidden="true" />
                {profile.country.toUpperCase()}
              </Badge>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return profile?.id ? (
    <Link
      href={`/profile/${encodeURIComponent(profile.id)}`}
      className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {card}
    </Link>
  ) : (
    card
  );
}