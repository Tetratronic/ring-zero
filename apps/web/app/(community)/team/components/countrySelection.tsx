"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import countries from "i18n-iso-countries";
import en from "i18n-iso-countries/langs/en.json";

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

countries.registerLocale(en);

// Unicode Regional Indicator Symbol 'A' (U+1F1E6) minus ASCII 'A' (65).
const REGIONAL_INDICATOR_OFFSET = 0x1f1e6 - 65;

export const COUNTRIES = Object.entries(countries.getNames("en"))
  .map(([code, name]) => ({ code, name }))
  .sort((a, b) => a.name.localeCompare(b.name));

/** Finds a country by its 2-letter ISO code (e.g. "MA") or English name (e.g. "Morocco"). */
export function findCountry(value?: string | null) {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) return undefined;
  return COUNTRIES.find(
    (item) =>
      item.code.toLowerCase() === normalized ||
      item.name.toLowerCase() === normalized,
  );
}

/** Turns a 2-letter ISO country code like "MA" into its flag emoji. */
function codeToEmoji(code: string): string {
  return code
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(REGIONAL_INDICATOR_OFFSET + char.charCodeAt(0)));
}

type Props = {
  country: string;
  onChange: (code: string) => void;
  label?: string;
  id?: string;
};

export default function CountrySelect({
  country,
  onChange,
  label = "Country",
  id = "country",
}: Props) {
  const [open, setOpen] = useState(false);
  const selectedCountry = findCountry(country);

  function handleSelect(code: string) {
    onChange(code);
    setOpen(false);
  }

  return (
    <div className="w-full space-y-2">
      <Label htmlFor={id}>{label}</Label>

      <Popover open={open} onOpenChange={setOpen}>
       <PopoverTrigger
      render={
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        />
      }
    >
      {selectedCountry ? (
        <span className="flex items-center gap-2">
          <span>{codeToEmoji(selectedCountry.code)}</span>
          <span>{selectedCountry.name}</span>
        </span>
      ) : (
        <span className="text-muted-foreground">Select a country...</span>
      )}
      <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
    </PopoverTrigger>

        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <Command>
            <CommandInput placeholder="Search country..." />
            <CommandList className="max-h-60">
              <CommandEmpty>No results.</CommandEmpty>
              <CommandGroup>
                {COUNTRIES.map((item) => (
                  <CommandItem
                    key={item.code}
                    value={item.name}
                    keywords={[item.code]}
                    onSelect={() => handleSelect(item.code)}
                  >
                    <span>{codeToEmoji(item.code)}</span>
                    <span className="flex-1">{item.name}</span>
                    <Check
                      className={cn(
                        "size-4",
                        selectedCountry?.code === item.code ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
