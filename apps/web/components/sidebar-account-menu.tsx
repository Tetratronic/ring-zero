"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { LogOut, MoreHorizontal, Settings, ShieldCheck, UserRound } from "lucide-react";
import { useRealtime } from "@/components/realtime-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { logoutSession } from "@/lib/api-client";
import { getAvatarUrl, getShortInitials } from "@/lib/display-helpers";
import { withMutationToast } from "@/lib/mutation-notifications";
import { cn } from "@/lib/utils";

const MENU_ITEM_CLASS =
  "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm outline-none data-highlighted:bg-white/10";

export function SidebarAccountMenu({
  mobile = false,
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const { user, refreshUser } = useRealtime();
  const [signingOut, setSigningOut] = useState(false);
  const logoutPending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();

  const name =
    [user?.profile?.name, user?.profile?.lastName].filter(Boolean).join(" ") ||
    user?.username ||
    "My account";
  const initials = getShortInitials(name);
  const avatarUrl = getAvatarUrl(user?.profile?.imageUrl);

  async function logout() {
    if (logoutPending.current) return;
    logoutPending.current = true;
    setSigningOut(true);
    setError(null);
    try {
      await withMutationToast(logoutSession(), "Signed out.");
      onNavigate?.();
      router.replace("/login");
      router.refresh();
    } catch {
      setError("Could not sign out. Try again.");
      logoutPending.current = false;
      setSigningOut(false);
    }
  }

  return (
    <Menu.Root onOpenChange={(open) => { if (open) void refreshUser(); }}>
      <Menu.Trigger
        aria-label={`Open account menu for ${name}`}
        className="flex w-full min-w-0 items-center gap-3 rounded-full p-2 text-left transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-ring data-open:bg-white/10"
      >
        <Avatar size="lg">
          {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
          <AvatarFallback>
            {user ? initials : <UserRound aria-hidden="false" className="size-5" />}
          </AvatarFallback>
        </Avatar>
        <span className={cn("min-w-0 flex-1", !mobile && "md:hidden xl:block")}>
          <span className="block truncate text-sm font-semibold">{name}</span>
          {user ? (
            <span className="block truncate text-xs text-muted-foreground">@{user.username}</span>
          ) : null}
        </span>
        <MoreHorizontal
          aria-hidden="true"
          className={cn("size-4 shrink-0 text-muted-foreground", !mobile && "md:hidden xl:block")}
        />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="top" align="start" sideOffset={8} className="dark app-theme isolate z-60">
          <Menu.Popup
            aria-label="Account"
            className="w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/15 bg-popover/95 p-2 text-popover-foreground shadow-xl outline-none backdrop-blur-xl"
          >
            <div className="border-b border-border px-3 py-2">
              <p className="truncate text-sm font-semibold">{name}</p>
              {user ? <p className="truncate text-xs text-muted-foreground">@{user.username}</p> : null}
            </div>
            <Menu.Item
              render={<Link href="/profile" prefetch={false} />}
              onClick={onNavigate}
              className={cn(MENU_ITEM_CLASS, "mt-1")}
            >
              <UserRound aria-hidden="true" className="size-4" />
              Profile
            </Menu.Item>
            <Menu.Item
              render={<Link href="/profile/settings" prefetch={false} />}
              onClick={onNavigate}
              className={MENU_ITEM_CLASS}
            >
              <Settings aria-hidden="true" className="size-4" />
              Settings
            </Menu.Item>
            {user?.role === "ADMIN" || user?.role === "MODERATOR" ? (
              <Menu.Item
                render={<Link href="/dashboard/admin/users" prefetch={false} />}
                onClick={onNavigate}
                className={cn(MENU_ITEM_CLASS, "mt-1")}
              >
                <ShieldCheck aria-hidden="true" className="size-4" />
                User management
              </Menu.Item>
            ) : null}
            <Menu.Item
              disabled={signingOut}
              closeOnClick={false}
              onClick={logout}
              aria-describedby={error ? errorId : undefined}
              className={cn(
                MENU_ITEM_CLASS,
                "mt-1 data-disabled:cursor-wait data-disabled:opacity-50",
              )}
            >
              <LogOut aria-hidden="true" className="size-4" />
              {signingOut ? "Signing out…" : "Sign out"}
            </Menu.Item>
            {error ? (
              <p id={errorId} role="alert" className="px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
