"use client";

import { cn } from "@/lib/utils";

export type FeedCategory = string | null;

type Tab = { label: string; value: FeedCategory };

const TABS: Tab[] = [
  { label: "All", value: null },
  { label: "Team", value: "team" },
  { label: "CTF", value: "ctf" },
  { label: "News", value: "news" },
  { label: "General", value: "general" },
  { label: "Learning", value: "learning" },
];

type CategoryTabsProps = {
  value: FeedCategory;
  onChange: (value: FeedCategory) => void;
  className?: string;
};

export function CategoryTabs({ value, onChange, className }: CategoryTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Feed categories"
      className={cn(
        "sticky top-16 z-20 flex h-14 border-b border-gray-800 bg-gray-950",
        className,
      )}
    >
      {TABS.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.label}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "flex flex-1 items-center justify-center border-b-2 border-transparent text-base text-gray-400 hover:bg-gray-900",
              active && "border-red-500 font-bold text-white",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}