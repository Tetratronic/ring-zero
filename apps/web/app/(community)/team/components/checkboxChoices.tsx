"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const SPECIALIZATION_GROUPS = [
  {
    category: "Offensive Security",
    items: [
      { name: "Penetration Testing", short: "PenTest" },
      { name: "Red Teaming", short: "Red Team" },
      { name: "Bug Bounty / Vulnerability Research", short: "Bug Bounty" },
    ],
  },
  {
    category: "Defensive Security",
    items: [
      { name: "Security Operations (SOC Analyst)", short: "SOC" },
      { name: "Incident Response", short: "IR" },
      { name: "Threat Intelligence", short: "CTI" },
      { name: "Blue Team Engineering", short: "Blue Team" },
    ],
  },
  {
    category: "Application & Product Security",
    items: [
      { name: "Application Security (AppSec)", short: "AppSec" },
      { name: "Cloud Security", short: "CloudSec" },
      { name: "DevSecOps", short: "DevSecOps" },
    ],
  },
  {
    category: "Identity & Infrastructure",
    items: [
      { name: "Identity and Access Management (IAM)", short: "IAM" },
      { name: "Network Security", short: "NetSec" },
      { name: "Endpoint Security", short: "EDR" },
    ],
  },
  {
    category: "Governance & Human-Facing",
    items: [
      { name: "GRC (Governance, Risk, and Compliance)", short: "GRC" },
      { name: "Security Awareness / Social Engineering Defense", short: "SocEng" },
      { name: "Digital Forensics", short: "DFIR" },
    ],
  },
  {
    category: "Specialized / Niche",
    items: [
      { name: "Cryptography", short: "Crypto" },
      { name: "IoT / Embedded Security", short: "IoT Sec" },
      { name: "ICS/OT Security", short: "ICS/OT" },
      { name: "Malware Analysis / Reverse Engineering", short: "RevEng" },
    ],
  },
] as const;

const SHORT_LABELS: Record<string, string> = Object.fromEntries(
  SPECIALIZATION_GROUPS.flatMap((group) => group.items.map((item) => [item.name, item.short])),
);

function getShortLabel(name: string): string {
  return SHORT_LABELS[name] ?? name;
}

type Props = {
  value: string[];
  onChange: (next: string[]) => void;
  label?: string;
  id?: string;
  required?: boolean;
  invalid?: boolean;
};

export default function SpecializationMultiSelect({
  value,
  onChange,
  label = "Specializations",
  id = "specializations",
  required = false,
  invalid = false,
}: Props) {
  const [open, setOpen] = useState(false);

  function toggle(itemName: string) {
    const next = value.includes(itemName)
      ? value.filter((item) => item !== itemName)
      : [...value, itemName];
    onChange(next);
  }

  return (
    <div className="w-full space-y-3">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>

      <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
      render={
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          className="w-full justify-between font-normal"
        />
      }
    >
      <span className={cn(value.length === 0 && "text-muted-foreground")}>
        {value.length === 0 ? "Select specializations..." : `${value.length} selected`}
      </span>
      <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
    </PopoverTrigger>

        <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
          <Command>
            <CommandInput placeholder="Search specializations..." />
            <CommandList className="max-h-72">
              <CommandEmpty>No specialization found.</CommandEmpty>
              {SPECIALIZATION_GROUPS.map((group) => (
                <CommandGroup key={group.category} heading={group.category}>
                  {group.items.map((item) => {
                    const checked = value.includes(item.name);
                    return (
                      <CommandItem
                        key={item.name}
                        value={item.name}
                        keywords={[item.short]}
                        onSelect={() => toggle(item.name)}
                      >
                        <span
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded-sm border",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "opacity-60",
                          )}
                        >
                          {checked && <Check className="size-3" />}
                        </span>
                        {item.name}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((itemName) => (
            <Badge key={itemName} variant="secondary" className="gap-1 pr-1" title={itemName}>
              {getShortLabel(itemName)}
              <button
                type="button"
                aria-label={`Remove ${itemName}`}
                className="rounded-sm p-0.5 hover:bg-foreground/10"
                onClick={() => toggle(itemName)}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
