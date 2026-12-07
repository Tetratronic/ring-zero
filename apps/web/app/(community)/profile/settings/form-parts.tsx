"use client";

import { useState, type ReactNode } from "react";
import { X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/* ---------- Field: label + input slot + optional error ---------- */
type FieldProps = {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: ReactNode;
};

export function Field({ id, label, hint, error, className, children }: FieldProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>

      {children}

      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- TextField: Field + Input shorthand ---------- */
type TextFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  type?: string;
  autoComplete?: string;
  className?: string;
  required?: boolean;
};

export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  placeholder,
  type,
  autoComplete,
  className,
  required,
}: TextFieldProps) {
  return (
    <Field id={id} label={label} error={error} className={className}>
      <Input
        id={id}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

/* ---------- TagInput: type a word, press Enter or comma, get a removable badge ---------- */
type TagInputProps = {
  id: string;
  value: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  invalid?: boolean;
};

export function TagInput({ id, value, onChange, placeholder, invalid }: TagInputProps) {
  const [draft, setDraft] = useState("");

  function addDraft() {
    const tag = draft.trim();
    const alreadyExists = value.some((item) => item.toLowerCase() === tag.toLowerCase());
    if (tag && !alreadyExists) onChange([...value, tag]);
    setDraft("");
  }

  function removeTag(tag: string) {
    onChange(value.filter((item) => item !== tag));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addDraft();
    } else if (e.key === "Backspace" && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="space-y-2">
      <Input
        id={id}
        value={draft}
        placeholder={placeholder}
        aria-invalid={invalid}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={addDraft}
        onKeyDown={handleKeyDown}
      />

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <Badge key={tag} variant="secondary" className="gap-1 pr-1">
              {tag}
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                className="rounded-sm p-0.5 hover:bg-foreground/10"
                onClick={() => removeTag(tag)}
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
