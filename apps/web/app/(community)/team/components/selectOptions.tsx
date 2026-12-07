"use client";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TEAM_STATUS_OPTIONS = [
  { value: "closed", label: "Closed" },
  { value: "opened", label: "Opened" },
] as const;

type Props = {
  /** true = opened, false = closed */
  status: boolean;
  onChange: (isOpen: boolean) => void;
  label?: string;
  id?: string;
};

export default function SelectOption({
  status,
  onChange,
  label = "Status",
  id = "status",
}: Props) {
  return (
    <div className="w-full space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={status ? "opened" : "closed"}
        onValueChange={(next) => onChange(next === "opened")}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TEAM_STATUS_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
