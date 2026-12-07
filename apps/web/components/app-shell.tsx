"use client";

import { usePathname } from "next/navigation";
import { Compass, PanelLeft } from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";
import { CommunitySidebar, useCommunityOverview } from "@/components/community-sidebar";
import { NotificationBell } from "@/components/notification-bell";
import { AppSidebar } from "@/components/ui/app-sidebar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

type AppShellProps = {
  children: ReactNode;
};

const PAGE_TITLES: ReadonlyArray<readonly [prefix: string, title: string]> = [
  ["/chat", "Chat"],
  ["/friends", "Friends"],
  ["/ctfs", "CTF events"],
  ["/team", "Teams"],
  ["/profile/settings", "Settings"],
  ["/profile", "Profile"],
  ["/search", "Search"],
  ["/dashboard/admin", "Admin"],
  ["/dashboard/posts", "Post"],
  ["/dashboard", "Home"],
];

function resolvePageTitle(pathname: string) {
  const match = PAGE_TITLES.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  return match?.[1] ?? "Home";
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const community = useCommunityOverview();
  const pageTitle = resolvePageTitle(pathname);
  const closeNav = useCallback(() => setNavOpen(false), []);

  return (
    <div className="dark app-theme relative isolate min-h-screen bg-gray-950 font-sans text-white">
      <a
        href="#app-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <div className="app-shell-grid w-full">
        <aside className="app-shell-navigation" aria-label="Main navigation">
          <AppSidebar />
        </aside>

        <Sheet open={navOpen} onOpenChange={setNavOpen}>
          <SheetContent side="left" className="dark app-theme w-72 max-w-full border-r border-gray-800 bg-gray-950 p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>Navigation</SheetTitle>
              <SheetDescription>Find your feed, CTFs, teams, and profile.</SheetDescription>
            </SheetHeader>
            <AppSidebar mobile onNavigate={closeNav} />
          </SheetContent>
        </Sheet>

        <div
          id="app-content"
          tabIndex={-1}
          className="flex min-w-0 flex-col border-x border-gray-800 bg-gray-950 outline-none"
        >
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-gray-800 bg-gray-950 px-4 sm:px-6">
            <Button
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              aria-label="Open navigation"
              onClick={() => setNavOpen(true)}
            >
              <PanelLeft aria-hidden="true" />
            </Button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-bold text-white">{pageTitle}</h1>
            </div>
            <NotificationBell />
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Explore CTFs and teams"
              onClick={() => setExploreOpen(true)}
            >
              <Compass aria-hidden="true" />
            </Button>
          </header>
          {children}
        </div>

        <aside className="app-shell-discovery" aria-label="Community discovery">
          <CommunitySidebar events={community.events} teams={community.teams} />
        </aside>

        <Sheet open={exploreOpen} onOpenChange={setExploreOpen}>
          <SheetContent className="dark app-theme w-96 max-w-full overflow-y-auto border-l border-gray-800 bg-gray-950">
            <SheetHeader>
              <SheetTitle className="font-display">Explore the community</SheetTitle>
              <SheetDescription>Your next challenge. Your next crew.</SheetDescription>
            </SheetHeader>
            <div className="px-4 pb-6">
              <CommunitySidebar events={community.events} teams={community.teams} />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
