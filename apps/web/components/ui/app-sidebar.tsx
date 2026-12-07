"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flag, House, MessagesCircle, Search, UserRoundGroup, Users } from "lucide-react";
import { BrandLogo } from "@/components/brand-mark";
import { LegalLinks } from "@/components/legal-links";
import { SidebarAccountMenu } from "@/components/sidebar-account-menu";
import { cn } from "@/lib/utils";

const NAVIGATION = [
  { label: "Home", href: "/dashboard", icon: House },
  { label: "Search", href: "/search", icon: Search },
  { label: "Friends", href: "/friends", icon: Users },
  { label: "Chat", href: "/chat", icon: MessagesCircle },
  { label: "CTF events", href: "/ctfs", icon: Flag },
  { label: "Teams", href: "/team", icon: UserRoundGroup },
] as const;

export function AppSidebar({
  mobile = false,
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const labelClass = cn(!mobile && "md:hidden xl:inline");
  const sectionClass = cn(!mobile && "md:hidden xl:flex");

  return (
    <div className="flex h-full w-full flex-col bg-gray-950 text-white">
      <div className="flex flex-col gap-2 px-3 pt-6 pb-5">
        <Link
          href="/dashboard"
          aria-label="Ring Zero home"
          onClick={onNavigate}
          className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-base font-bold text-white hover:bg-gray-800"
        >
          <BrandLogo />
          <span className={labelClass}>Ring Zero</span>
        </Link>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-auto">
        <div className="flex w-full min-w-0 flex-col px-3 py-2">
          <div
            className={cn(
              "mb-2 flex h-6 shrink-0 items-center px-2 text-xs font-bold uppercase text-gray-500",
              sectionClass,
            )}
          >
            Menu
          </div>
          <nav aria-label="Primary navigation" className="w-full text-sm">
            <ul className="flex w-full min-w-0 flex-col gap-1.5">
              {NAVIGATION.map(({ label, href, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={href} className="relative">
                    <Link
                      href={href}
                      data-active={active || undefined}
                      aria-current={active ? "page" : undefined}
                      aria-label={label}
                      title={label}
                      onClick={onNavigate}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left",
                        active
                          ? "bg-red-800 font-bold text-white"
                          : "text-gray-400 hover:bg-gray-800 hover:text-white",
                      )}
                    >
                      <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                      <span className={cn(labelClass, "truncate")}>{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-3 py-6">
        <SidebarAccountMenu mobile={mobile} onNavigate={onNavigate} />
        {mobile ? (
          <div className="px-2 pt-1" onClick={onNavigate}>
            <LegalLinks />
          </div>
        ) : null}
      </div>
    </div>
  );
}
