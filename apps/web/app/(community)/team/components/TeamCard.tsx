import Link from "next/link";
import { Globe } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAvatarUrl, getCountryFlagUrl, getShortInitials } from "@/lib/display-helpers";
import { cn } from "@/lib/utils";
import type { TeamSummary } from "../_lib/types";

type TeamCardProps = Pick<TeamSummary, "name" | "imageUrl" | "category" | "status" | "country" | "slug"> & {
  teamId?: string | number;
};

export default function TeamCard({
  name,
  imageUrl,
  category = [],
  status,
  country,
  slug,
}: TeamCardProps) {
  return (
    <Link
      href={`/team/${encodeURIComponent(slug)}`}
      className="group block w-full rounded-xl outline-none sm:w-72"
      aria-label={`View ${name} team`}
    >
      <Card
        className={cn(
          "h-full gap-4 py-4 transition-all duration-200",
          "group-hover:-translate-y-1 group-hover:bg-accent group-hover:shadow-md",
          "group-focus-visible:ring-2 group-focus-visible:ring-ring",
        )}
      >
        <CardHeader className="flex flex-row items-center gap-3 px-4">
          <Avatar className="size-12 shrink-0">
            <AvatarImage src={getAvatarUrl(imageUrl)} alt={`${name} logo`} />
            <AvatarFallback>{getShortInitials(name)}</AvatarFallback>
          </Avatar>

          <div className="flex min-w-0 items-center gap-2">
            {country ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={getCountryFlagUrl(country)}
                alt={`${country} flag`}
                width={28}
                height={20}
                loading="lazy"
                className="h-5 w-7 shrink-0 rounded-sm border object-cover"
              />
            ) : (
              <Globe className="size-5 shrink-0 text-muted-foreground" aria-label="No country" />
            )}

            <CardTitle className="truncate text-base">{name}</CardTitle>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 px-4">
          {category.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {category.map((item) => (
                <Badge key={item} variant="secondary" className="whitespace-nowrap">
                  {item}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex justify-center">
            <Badge
              variant="outline"
              className={cn(
                "gap-1.5 px-5",
                status ? "text-green-600 dark:text-green-500" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "size-2 rounded-full",
                  status ? "bg-green-500" : "bg-muted-foreground",
                )}
              />
              {status ? "Open" : "Closed"}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
