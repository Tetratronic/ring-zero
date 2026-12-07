"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Plus, Search, X } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import TeamCard from "./components/TeamCard";
import { teamApi } from "./_lib/team-api";
import type { TeamSummary } from "./_lib/types";

type TeamFilter = "all" | "open" | "closed" | "mine";

const TEAM_FILTERS: ReadonlyArray<{ value: TeamFilter; label: string }> = [
  { value: "all", label: "All teams" },
  { value: "open", label: "Open teams" },
  { value: "closed", label: "Closed teams" },
  { value: "mine", label: "My teams" },
];

const SEARCH_DEBOUNCE_MS = 300;
const SKELETON_COUNT = 6;
const GRID_CLASSES =
  "grid grid-cols-[minmax(0,1fr)] gap-6 sm:grid-cols-[repeat(2,minmax(0,1fr))]";

function fetchTeamsByFilter(filter: TeamFilter, signal: AbortSignal) {
  if (filter === "open") return teamApi.listByStatus(true, signal);
  if (filter === "closed") return teamApi.listByStatus(false, signal);
  if (filter === "mine") return teamApi.listMine(signal);
  return teamApi.listAll(signal);
}

export default function TeamsPage() {
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [filter, setFilter] = useState<TeamFilter>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const trimmed = query.trim();
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      try {
        const data = trimmed
          ? await teamApi.search(trimmed, controller.signal)
          : await fetchTeamsByFilter(filter, controller.signal);

        if (controller.signal.aborted) return;
        setTeams(data);
        setError(null);
      } catch (err) {
        if (controller.signal.aborted || (err as Error)?.name === "AbortError") return;
        setError(trimmed ? "Unable to search teams." : "Unable to load teams. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    // Debounce search typing, but apply tab filter changes immediately.
    const timer = setTimeout(() => void load(), trimmed ? SEARCH_DEBOUNCE_MS : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, filter, reloadKey]);

  const handleFilterChange = useCallback((value: string) => {
    setQuery("");
    setFilter(value as TeamFilter);
  }, []);

  const retry = () => setReloadKey((count) => count + 1);

  return (
    <main className="min-h-screen overflow-x-hidden bg-gray-950 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-6xl space-y-8">
        {/* Header */}
        <section className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">COMMUNITY / TEAMS</p>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Find your team</h1>
              <p className="max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
                Discover cybersecurity teams, find players with similar interests, and join a team
                for your next challenge.
              </p>
            </div>

            <Button
              render={<Link href="/team/create" />}
              nativeButton={false}
              size="lg"
              className="w-full gap-2 sm:w-auto"
            >
              <Plus className="size-4" />
              Create team
            </Button>
          </div>
        </section>

        {/* Search + filters */}
        <Card>
          <CardContent className="space-y-4 p-4 sm:p-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Search teams"
                placeholder="Search by team name..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9 pr-9"
              />
              {query && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute right-1 top-1/2 size-7 -translate-y-1/2"
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>

            <Tabs value={filter} onValueChange={handleFilterChange}>
              <TabsList className="h-auto flex-wrap">
                {TEAM_FILTERS.map((item) => (
                  <TabsTrigger key={item.value} value={item.value}>
                    {item.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </CardContent>
        </Card>

        {/* Results */}
        <section>
          {error ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertTitle>Something went wrong</AlertTitle>
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{error}</span>
                <Button variant="outline" size="sm" onClick={retry}>
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          ) : loading && teams.length === 0 ? (
            <div className={GRID_CLASSES}>
              {Array.from({ length: SKELETON_COUNT }).map((_, index) => (
                <Skeleton key={index} className="h-40 rounded-xl" />
              ))}
            </div>
          ) : teams.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="mx-auto max-w-md space-y-3 px-6 py-12 text-center">
                <h2 className="text-lg font-semibold">
                  {filter === "mine" && !query.trim()
                    ? "You haven't joined any teams yet"
                    : "No teams found"}
                </h2>
                <p className="text-sm leading-6 text-muted-foreground">
                  {filter === "mine" && !query.trim()
                    ? "Join an open team or create a new team and start building your own cybersecurity community."
                    : "Try another search or create a new team and start building your own cybersecurity community."}
                </p>
                <Button
                  variant="outline"
                  render={<Link href="/team/create" />}
                  nativeButton={false}
                >
                  Create a team
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Teams</h2>
                <Badge variant="secondary">
                  {teams.length} {teams.length === 1 ? "team" : "teams"}
                </Badge>
              </div>

              <div className={`${GRID_CLASSES} transition-opacity ${loading ? "opacity-60" : ""}`}>
                {teams.map((team) => (
                  <div key={team.id} className="min-w-0 overflow-hidden rounded-xl">
                    <TeamCard
                      name={team.name}
                      imageUrl={team.imageUrl}
                      category={team.category}
                      status={team.status}
                      country={team.country}
                      slug={team.slug}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
