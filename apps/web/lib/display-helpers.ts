import { API_URL } from "@/lib/api";

const ABSOLUTE_OR_ROOT_URL = /^(https?:\/\/|\/(?!\/))/;
const FLAG_CDN_BASE_URL = "https://flagcdn.com/w40";

/**
 * Turns a stored avatar filename (e.g. "abc.png") into a full image URL.
 * Already-complete URLs ("https://..." or "/...") are returned unchanged.
 */
export function getAvatarUrl(imageUrl?: string | null): string | undefined {
  const value = imageUrl?.trim();
  if (!value) return undefined;
  if (ABSOLUTE_OR_ROOT_URL.test(value)) return value;
  return `${API_URL}/avatar/${encodeURIComponent(value)}`;
}

/** Builds a small country flag image URL from a 2-letter ISO code (e.g. "MA"). */
export function getCountryFlagUrl(countryCode: string): string {
  return `${FLAG_CDN_BASE_URL}/${encodeURIComponent(countryCode.toLowerCase())}.png`;
}

/** Joins first and last name cleanly, falling back when both are missing. */
export function getFullName(
  firstName?: string | null,
  lastName?: string | null,
  fallback = "Unnamed user",
): string {
  const full = [firstName, lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  return full || fallback;
}

/** Builds a unified 2-letter uppercase fallback from a person's name. */
export function getInitials(
  firstName?: string | null,
  lastName?: string | null,
  fallback = "?",
): string {
  return getShortInitials(getFullName(firstName, lastName, ""), fallback);
}

/** Builds a 2-letter uppercase fallback from a single label (e.g. name or team). */
export function getShortInitials(label?: string | null, fallback = "?"): string {
  return label?.trim().slice(0, 2).toUpperCase() || fallback;
}

/**
 * Validates that a string is a safe http(s) URL using the browser's built-in URL parser.
 * Blocks unsafe schemes like "javascript:" and returns null for invalid values.
 */
export function getSafeHttpUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Extracts "YYYY-MM-DD" from an ISO timestamp string. */
export function formatShortDate(isoDate?: string | null): string {
  return isoDate ? isoDate.slice(0, 10) : "";
}

/** Safely decodes a Next.js dynamic route parameter (which may be encoded or an array). */
export function safeDecodeParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : (value ?? "");
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}
