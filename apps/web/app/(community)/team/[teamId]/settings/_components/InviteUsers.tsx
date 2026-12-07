"use client";

import { useEffect, useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'



import { teamApi } from "../../../_lib/team-api";
import type { SearchUser } from "../../../_lib/types";
import UserAvatar from "./UserAvatar";

const MIN_SEARCH_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;

type InviteUsersProps = {
  teamId: string;
  /** User IDs already in the team (filtered out of search results). */
  memberIds: string[];
};

/** Search users by username and send them a team invitation. */
export default function InviteUsers({ teamId, memberIds }: InviteUsersProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchUser[]>([]);
  const [invitedIds, setInvitedIds] = useState<string[]>([]);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (trimmedQuery.length < MIN_SEARCH_LENGTH) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const users = await teamApi.searchUsers(trimmedQuery, controller.signal);
        if (!controller.signal.aborted) setResults(users);
      } catch (err) {
        if (controller.signal.aborted || (err as Error)?.name === "AbortError") return;
        setResults([]);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery]);

  async function invite(user: SearchUser) {
    setMessage(null);
    try {
      await teamApi.invite(teamId, user.id);
      setInvitedIds((prev) => [...prev, user.id]);
      setMessage({ text: `Invitation sent to ${user.name}.`, ok: true });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Could not send invitation.",
        ok: false,
      });
    }
  }

  const visibleUsers =
    trimmedQuery.length < MIN_SEARCH_LENGTH
      ? []
      : results.filter((user) => !memberIds.includes(user.id_user));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invite people</CardTitle>
        <CardDescription>They join the team after they accept the invitation.</CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by username"
        />

        {message && (
          <Alert variant={message.ok ? "default" : "destructive"}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        {query.trim().length >= MIN_SEARCH_LENGTH && visibleUsers.length === 0 && (
          <p className="text-sm text-muted-foreground">No users found.</p>
        )}

        <ul className="space-y-2">
          {visibleUsers.map((user) => {
            const alreadyInvited = invitedIds.includes(user.id);
            return (
              <li key={user.id} className="flex items-center gap-3">
                <UserAvatar name={user.name} imageUrl={user.imageUrl} />
                <span className="flex-1 truncate text-sm font-medium">{user.name}</span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={alreadyInvited}
                  onClick={() => void invite(user)}
                >
                  {alreadyInvited ? "Invited" : "Invite"}
                </Button>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
