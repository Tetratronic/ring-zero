import * as z from "zod";
import { getSafeHttpUrl } from "@/lib/display-helpers";

/* ------------------------------------------------------------------ */
/* Endpoints (relative paths for apiFetch, which adds API_URL)        */
/* ------------------------------------------------------------------ */

export const PROFILE_ENDPOINTS = {
  me: "/profile/me",
  byUsername: (username: string) => `/profile/${encodeURIComponent(username)}`,
  uploadAvatar: "/avatar",
  deleteAvatar: "/avatar/me",
} as const;

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export type Level = "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXPERT";

export type LinkKey =
  | "github"
  | "twitter"
  | "linkedin"
  | "website"
  | "blog"
  | "discord"
  | "hackthebox"
  | "tryhackme"
  | "ctftime";

export type TagKey = "skills" | "interests" | "tools";

/** Normalized profile returned by GET /profile/me or GET /profile/:username. */
export type Profile = {
  id_user: string | null;
  username: string | null;
  imageUrl: string | null;
  name: string | null;
  lastName: string | null;
  email: string | null;
  headline: string | null;
  bio: string | null;
  country: string | null;
  skills: string[];
  interests: string[];
  tools: string[];
  level: Level | null;
} & Record<LinkKey, string | null>;

/** Editable profile settings form state (empty fields are "" instead of null). */
export type ProfileForm = {
  imageUrl: string;
  username: string;
  name: string;
  lastName: string;
  email: string;
  headline: string;
  bio: string;
  country: string;
  skills: string[];
  interests: string[];
  tools: string[];
  level: Level;
} & Record<LinkKey, string>;

export type ProfileFormErrors = Partial<Record<keyof ProfileForm, string>>;

/* ------------------------------------------------------------------ */
/* Shared configuration & limits (keep in sync with UpdateProfileDto) */
/* ------------------------------------------------------------------ */

export const LEVELS: ReadonlyArray<{ value: Level; label: string }> = [
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
  { value: "EXPERT", label: "Expert" },
];

export const LEVEL_LABELS: Record<Level, string> = Object.fromEntries(
  LEVELS.map(({ value, label }) => [value, label]),
) as Record<Level, string>;

export const PROFILE_LINKS: ReadonlyArray<{
  key: LinkKey;
  label: string;
  placeholder: string;
}> = [
  { key: "github", label: "GitHub", placeholder: "https://github.com/username" },
  { key: "twitter", label: "X / Twitter", placeholder: "https://x.com/username" },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/in/username" },
  { key: "website", label: "Website", placeholder: "https://example.com" },
  { key: "blog", label: "Blog", placeholder: "https://blog.example.com" },
  { key: "discord", label: "Discord", placeholder: "username" },
  { key: "hackthebox", label: "Hack The Box", placeholder: "https://app.hackthebox.com/users/..." },
  { key: "tryhackme", label: "TryHackMe", placeholder: "https://tryhackme.com/p/username" },
  { key: "ctftime", label: "CTFtime", placeholder: "https://ctftime.org/user/..." },
];

export const TAG_FIELDS: ReadonlyArray<{
  key: TagKey;
  label: string;
  placeholder: string;
}> = [
  { key: "skills", label: "Skills", placeholder: "web, reverse engineering, OSINT" },
  { key: "interests", label: "Interests", placeholder: "red team, bug bounty, hardware" },
  { key: "tools", label: "Tools", placeholder: "Burp Suite, Ghidra, Nmap" },
];

export const PROFILE_LIMITS = {
  usernameMin: 3,
  username: 32,
  name: 50,
  lastName: 50,
  email: 254,
  headline: 120,
  bio: 500,
  country: 100,
  link: 200,
  handle: 100,
  tags: 30,
  tagLength: 40,
} as const;

export const PROFILE_IMAGE_RULES = {
  maxMb: 4,
  maxBytes: 4 * 1024 * 1024,
  allowedTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"] as readonly string[],
  accept: "image/jpeg,image/png,image/webp,image/gif",
} as const;

export const EMPTY_PROFILE_FORM: ProfileForm = {
  imageUrl: "",
  username: "",
  name: "",
  lastName: "",
  email: "",
  headline: "",
  bio: "",
  country: "",
  skills: [],
  interests: [],
  tools: [],
  level: "BEGINNER",
  github: "",
  twitter: "",
  linkedin: "",
  website: "",
  blog: "",
  discord: "",
  hackthebox: "",
  tryhackme: "",
  ctftime: "",
};

/* ------------------------------------------------------------------ */
/* Data normalizers & mappers                                         */
/* ------------------------------------------------------------------ */

function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function cleanStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function toLevel(value: unknown): Level | null {
  const text = cleanText(value);
  return text && text in LEVEL_LABELS ? (text as Level) : null;
}

/** Safely converts a raw API JSON response into a typed Profile object. */
export function normalizeProfile(data: Record<string, unknown>): Profile {
  const auth =
    typeof data.auth === "object" && data.auth !== null
      ? (data.auth as Record<string, unknown>)
      : null;

  return {
    id_user: cleanText(data.id_user),
    username: cleanText(auth?.username) ?? cleanText(data.username),
    imageUrl: cleanText(data.imageUrl),
    name: cleanText(data.name),
    lastName: cleanText(data.lastName),
    email: cleanText(data.email),
    headline: cleanText(data.headline),
    bio: cleanText(data.bio),
    country: cleanText(data.country),
    skills: cleanStringList(data.skills),
    interests: cleanStringList(data.interests),
    tools: cleanStringList(data.tools),
    level: toLevel(data.level),
    github: cleanText(data.github),
    twitter: cleanText(data.twitter),
    linkedin: cleanText(data.linkedin),
    website: cleanText(data.website),
    blog: cleanText(data.blog),
    discord: cleanText(data.discord),
    hackthebox: cleanText(data.hackthebox),
    tryhackme: cleanText(data.tryhackme),
    ctftime: cleanText(data.ctftime),
  };
}

/** Converts a raw API profile response into editable form values (null -> ""). */
export function profileToForm(data: Record<string, unknown>): ProfileForm {
  const profile = normalizeProfile(data);
  return {
    imageUrl: profile.imageUrl ?? "",
    username: profile.username ?? "",
    name: profile.name ?? "",
    lastName: profile.lastName ?? "",
    email: profile.email ?? "",
    headline: profile.headline ?? "",
    bio: profile.bio ?? "",
    country: profile.country ?? "",
    skills: profile.skills,
    interests: profile.interests,
    tools: profile.tools,
    level: profile.level ?? "BEGINNER",
    github: profile.github ?? "",
    twitter: profile.twitter ?? "",
    linkedin: profile.linkedin ?? "",
    website: profile.website ?? "",
    blog: profile.blog ?? "",
    discord: profile.discord ?? "",
    hackthebox: profile.hackthebox ?? "",
    tryhackme: profile.tryhackme ?? "",
    ctftime: profile.ctftime ?? "",
  };
}

/**
 * Converts editable form values into the PATCH /profile/me request body.
 * Trims strings, turns blank text into null, and omits imageUrl (handled by /avatar).
 */
export function formToProfilePayload(form: ProfileForm): Record<string, unknown> {
  const {
    imageUrl: _ignoredImage,
    username,
    level,
    skills,
    interests,
    tools,
    ...textFields
  } = form;
  void _ignoredImage;

  const trimmedTextFields = Object.fromEntries(
    Object.entries(textFields).map(([key, value]) => [key, value.trim() || null]),
  );

  return {
    ...trimmedTextFields,
    username: username.trim(),
    level,
    skills,
    interests,
    tools,
  };
}

/* ------------------------------------------------------------------ */
/* Validation (using Zod, matching UpdateProfileDto on the backend)   */
/* ------------------------------------------------------------------ */

const maxText = (max: number) =>
  z.string().trim().max(max, `Maximum ${max} characters.`);

const optionalEmail = z
  .string()
  .trim()
  .max(PROFILE_LIMITS.email, `Maximum ${PROFILE_LIMITS.email} characters.`)
  .refine(
    (value) => value === "" || z.email().safeParse(value).success,
    "Enter a valid email address, like you@example.com.",
  );

const optionalHttpUrl = z
  .string()
  .trim()
  .max(PROFILE_LIMITS.link, `Maximum ${PROFILE_LIMITS.link} characters.`)
  .refine((value) => {
    if (value === "") return true;
    const safe = getSafeHttpUrl(value);
    return safe !== null && new URL(safe).hostname.includes(".");
  }, "Enter a full URL, like https://example.com/you");

const tagListSchema = z
  .array(z.string().max(PROFILE_LIMITS.tagLength, `Each tag can be at most ${PROFILE_LIMITS.tagLength} characters.`))
  .max(PROFILE_LIMITS.tags, `Maximum ${PROFILE_LIMITS.tags} tags.`);

const usernameSchema = z
  .string()
  .trim()
  .min(
    PROFILE_LIMITS.usernameMin,
    `Username must contain at least ${PROFILE_LIMITS.usernameMin} characters.`,
  )
  .max(
    PROFILE_LIMITS.username,
    `Username must contain at most ${PROFILE_LIMITS.username} characters.`,
  )
  .regex(/^[a-zA-Z0-9_-]+$/, "Use letters, numbers, underscores, or hyphens.");

const profileFormSchema = z.object({
  imageUrl: z.string(),
  username: usernameSchema,
  name: maxText(PROFILE_LIMITS.name),
  lastName: maxText(PROFILE_LIMITS.lastName),
  email: optionalEmail,
  headline: maxText(PROFILE_LIMITS.headline),
  bio: maxText(PROFILE_LIMITS.bio),
  country: maxText(PROFILE_LIMITS.country),
  skills: tagListSchema,
  interests: tagListSchema,
  tools: tagListSchema,
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"]),
  github: optionalHttpUrl,
  twitter: optionalHttpUrl,
  linkedin: optionalHttpUrl,
  website: optionalHttpUrl,
  blog: optionalHttpUrl,
  discord: maxText(PROFILE_LIMITS.handle),
  hackthebox: optionalHttpUrl,
  tryhackme: optionalHttpUrl,
  ctftime: optionalHttpUrl,
});

/** Validates the profile form and returns a flat map of field -> error message. */
export function validateProfileForm(form: ProfileForm): ProfileFormErrors {
  const result = profileFormSchema.safeParse(form);
  if (result.success) return {};

  const errors: ProfileFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof ProfileForm | undefined;
    if (field && !errors[field]) {
      errors[field] = issue.message;
    }
  }
  return errors;
}
