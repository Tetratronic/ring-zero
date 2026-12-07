/* the default of component in Next.js is server component
but server components can't use client-side hooks like useState 
that's why we need to use "use client" directive */
"use client";

import { Suspense, useEffect, useState } from "react";
import { useRealtime } from "@/components/realtime-provider";
import { useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FriendRequests } from "./components/FriendRequests";
import { FriendsList } from "./components/FriendsList";
import { BlockedUsers } from "./components/BlockedUsers";

const sections = [
  { value: "friends", label: "Friends" },
  { value: "requests", label: "Requests" },
  { value: "blocked", label: "Blocked" },
];

export default function FriendsPage() {
  return <Suspense><FriendsContent /></Suspense>;
}

function FriendsContent() {
  const tabParam = useSearchParams().get("tab");
  const initialTab = sections.some((section) => section.value === tabParam) ? tabParam! : "friends";
  const [friendsRefreshKey, setFriendsRefreshKey] = useState(0);
  const [requestsRefreshKey, setRequestsRefreshKey] = useState(0);
  const [blockedRefreshKey, setBlockedRefreshKey] = useState(0);

  const { socket } = useRealtime();
  useEffect(() => {
    const refresh = (href?: string) => {
      if (href === "/friends?tab=requests") setRequestsRefreshKey((key) => key + 1);
      if (href === "/friends?tab=blocked") setBlockedRefreshKey((key) => key + 1);
      if (href === "/friends") {
        setFriendsRefreshKey((key) => key + 1);
        setRequestsRefreshKey((key) => key + 1);
      }
    };
    socket?.on("notifications.changed", refresh);
    return () => { socket?.off("notifications.changed", refresh); };
  }, [socket]);

  const renderSectionContent = (tabValue: string) => {
    if (tabValue === "friends") {
      return (
        <FriendsList
          refreshKey={friendsRefreshKey}
          onUserBlocked={() => setBlockedRefreshKey((key) => key + 1)}
        />
      );
    } else if (tabValue === "requests") {
      return (
        <FriendRequests
          refreshKey={requestsRefreshKey}
          onFriendAccepted={() => setFriendsRefreshKey((key) => key + 1)}
        />
      );
    } else if (tabValue === "blocked") {
      return <BlockedUsers refreshKey={blockedRefreshKey} />;
    } else {
      return null;
    }
  };

  return (
    <main className="min-w-0 flex-1">
      <header className="flex flex-col gap-2 px-4 pt-7 pb-5 sm:px-6">
        <p className="font-mono text-xs text-muted-foreground">YOUR COMMUNITY</p>
        <h2 className="text-2xl font-semibold tracking-tight">Friends</h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Find people, manage friend requests, and keep track of your connections.
        </p>
      </header>

      <Tabs key={initialTab} defaultValue={initialTab} className="gap-0">
        <div className="px-4 sm:px-6">
          <TabsList variant="line" className="h-10 min-w-full w-max">
            {sections.map((section) => (
              /* key is used by React
              value is used to identify the tab */
              <TabsTrigger key={section.value} value={section.value}>
                {section.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {sections.map((section) => (
          <TabsContent key={section.value} value={section.value} className="px-4 py-8 sm:px-6">
            {renderSectionContent(section.value)}
          </TabsContent>
        ))}
      </Tabs>
    </main>
  );
}
