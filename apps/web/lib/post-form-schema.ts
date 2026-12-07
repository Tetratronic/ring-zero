import * as z from "zod";

export const POST_CONTENT_MAX = 50_000;
export const COMMENT_CONTENT_MAX = 500;
export const POST_ID_MAX = 100;

export const POST_IMAGE_RULES = {
  maxBytes: 5 * 1024 * 1024,
  maxMb: 5,
  allowedTypes: ["image/png", "image/jpeg", "image/gif", "image/webp"],
  allowedExtensions: [".png", ".jpg", ".jpeg", ".gif", ".webp"],
} as const;

export const postContentSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z
      .string()
      .min(1, "Write something before posting.")
      .max(
        POST_CONTENT_MAX,
        `Posts must contain at most ${POST_CONTENT_MAX.toLocaleString("en-US")} characters.`,
      ),
  );

export const postCategoryIdSchema = z.string().min(1, "Choose a category.");

export const commentContentSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z
      .string()
      .min(1, "Write a reply before posting.")
      .max(COMMENT_CONTENT_MAX, `Replies must contain at most ${COMMENT_CONTENT_MAX} characters.`),
  );

export const postIdSchema = z.string().min(1).max(POST_ID_MAX);

function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

export const postImageFileSchema = z
  .instanceof(File)
  .refine(
    (file) => POST_IMAGE_RULES.allowedTypes.includes(file.type as (typeof POST_IMAGE_RULES.allowedTypes)[number]),
    "Use a JPG, PNG, GIF, or WebP image.",
  )
  .refine(
    (file) => POST_IMAGE_RULES.allowedExtensions.includes(fileExtension(file.name) as (typeof POST_IMAGE_RULES.allowedExtensions)[number]),
    "Use a JPG, PNG, GIF, or WebP image.",
  )
  .refine(
    (file) => file.size <= POST_IMAGE_RULES.maxBytes,
    `The image must be ${POST_IMAGE_RULES.maxMb} MB or smaller.`,
  );

export function validatePostImage(file: File): string | null {
  const result = postImageFileSchema.safeParse(file);
  return result.success ? null : (result.error.issues[0]?.message ?? "Invalid image.");
}
