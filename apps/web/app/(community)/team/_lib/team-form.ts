import * as z from "zod";
import type { Team } from "./types";

/* ------------------------------------------------------------------ */
/* Form types, defaults & limits (mirrors CreateTeamDto on backend)   */
/* ------------------------------------------------------------------ */

export interface TeamFormValues {
  name: string;
  slug: string;
  tagline: string;
  bio: string;
  requirement: string;
  ranking: string;
  country: string;
  category: string[];
  website: string;
  github: string;
  discord: string;
  ctftimeUrl: string;
  imageUrl: string;
  status: boolean;
}

export type TeamTextField =
  | "tagline"
  | "bio"
  | "requirement"
  | "ranking"
  | "website"
  | "github"
  | "discord"
  | "ctftimeUrl";

export type TeamFormErrors = Partial<Record<keyof TeamFormValues, string>>;

export const TEAM_FORM_LIMITS = {
  nameMin: 2,
  nameMax: 50,
  slugMin: 2,
  slugMax: 50,
  bioMin: 1,
  bioMax: 2000,
  taglineMax: 160,
  requirementMax: 1000,
  rankingMax: 50,
  countryMin: 2,
  countryMax: 56,
  categoryMin: 1,
  categoryMax: 10,
} as const;

export const TEAM_IMAGE_RULES = {
  maxMb: 4,
  maxBytes: 4 * 1024 * 1024,
  allowedTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"] as readonly string[],
  accept: "image/jpeg,image/png,image/webp,image/gif",
} as const;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const EMPTY_TEAM_FORM: TeamFormValues = {
  name: "",
  slug: "",
  tagline: "",
  bio: "",
  requirement: "",
  ranking: "",
  country: "",
  category: [],
  website: "",
  github: "",
  discord: "",
  ctftimeUrl: "",
  imageUrl: "",
  status: false,
};

export const TEAM_LINK_FIELDS = [
  { name: "website", label: "Website", placeholder: "https://example.com" },
  { name: "github", label: "GitHub", placeholder: "https://github.com/your-team" },
  { name: "discord", label: "Discord", placeholder: "https://discord.gg/your-invite" },
  { name: "ctftimeUrl", label: "CTFtime", placeholder: "https://ctftime.org/team/1234" },
] as const;

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

/** Converts a Team from the API into form values (null/undefined -> ""). */
export function teamToFormValues(team: Team): TeamFormValues {
  return {
    name: team.name ?? "",
    slug: team.slug ?? "",
    tagline: team.tagline ?? "",
    bio: team.bio ?? "",
    requirement: team.requirement ?? "",
    ranking: team.ranking ?? "",
    country: team.country ?? "",
    category: team.category ?? [],
    website: team.website ?? "",
    github: team.github ?? "",
    discord: team.discord ?? "",
    ctftimeUrl: team.ctftimeUrl ?? "",
    imageUrl: team.imageUrl ?? "",
    status: team.status ?? false,
  };
}

/** Turns a team name into a URL-friendly slug (e.g. "My Cool Team!" -> "my-cool-team"). */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, TEAM_FORM_LIMITS.slugMax);
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(value: unknown): string | undefined {
  return cleanText(value) || undefined;
}

/** Trims all fields and drops empty optional fields before sending to the API. */
export function buildTeamPayload(values: TeamFormValues) {
  return {
    name: cleanText(values.name),
    slug: cleanText(values.slug),
    bio: cleanText(values.bio),
    category: Array.isArray(values.category) ? values.category : [],
    tagline: optionalText(values.tagline),
    requirement: optionalText(values.requirement),
    ranking: optionalText(values.ranking),
    country: optionalText(values.country),
    website: optionalText(values.website),
    github: optionalText(values.github),
    discord: optionalText(values.discord),
    ctftimeUrl: optionalText(values.ctftimeUrl),
    status: values.status,
  };
}

/* ------------------------------------------------------------------ */
/* Validation (using Zod)                                             */
/* ------------------------------------------------------------------ */

function requiredText(min: number, max: number, label: string) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);
}

function optionalMaxText(max: number, label: string) {
  return z.string().trim().max(max, `${label} must be at most ${max} characters`);
}

function optionalHttpUrl(label: string) {
  return z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      if (!value) return;
      try {
        const parsed = new URL(value);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          ctx.addIssue({
            code: "custom",
            message: `${label} must start with http:// or https://`,
          });
        }
      } catch {
        ctx.addIssue({
          code: "custom",
          message: `${label} must be a valid URL, e.g. https://example.com`,
        });
      }
    });
}

const teamFormSchema = z.object({
  name: requiredText(TEAM_FORM_LIMITS.nameMin, TEAM_FORM_LIMITS.nameMax, "Team name"),
  slug: requiredText(TEAM_FORM_LIMITS.slugMin, TEAM_FORM_LIMITS.slugMax, "Slug").regex(
    SLUG_PATTERN,
    "Slug can only use lowercase letters, numbers and single hyphens",
  ),
  bio: requiredText(TEAM_FORM_LIMITS.bioMin, TEAM_FORM_LIMITS.bioMax, "Bio"),
  tagline: optionalMaxText(TEAM_FORM_LIMITS.taglineMax, "Tagline"),
  requirement: optionalMaxText(TEAM_FORM_LIMITS.requirementMax, "Requirements"),
  ranking: optionalMaxText(TEAM_FORM_LIMITS.rankingMax, "Achievement"),
  country: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" ||
        (value.length >= TEAM_FORM_LIMITS.countryMin &&
          value.length <= TEAM_FORM_LIMITS.countryMax),
      `Country must be between ${TEAM_FORM_LIMITS.countryMin} and ${TEAM_FORM_LIMITS.countryMax} characters`,
    ),
  category: z
    .array(z.string())
    .min(TEAM_FORM_LIMITS.categoryMin, "Pick at least one specialization")
    .max(TEAM_FORM_LIMITS.categoryMax, `Pick at most ${TEAM_FORM_LIMITS.categoryMax} specializations`),
  website: optionalHttpUrl("Website"),
  github: optionalHttpUrl("GitHub link"),
  discord: optionalHttpUrl("Discord link"),
  ctftimeUrl: optionalHttpUrl("CTFtime link"),
  imageUrl: z.string(),
  status: z.boolean(),
});

/** Validates team form values and returns a flat map of field -> error message. */
export function validateTeamForm(values: TeamFormValues): TeamFormErrors {
  const result = teamFormSchema.safeParse(values);
  if (result.success) return {};

  const errors: TeamFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof TeamFormValues | undefined;
    if (field && !errors[field]) {
      errors[field] = issue.message;
    }
  }
  return errors;
}
