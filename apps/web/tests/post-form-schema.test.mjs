import assert from "node:assert/strict";
import test from "node:test";
import {
  COMMENT_CONTENT_MAX,
  commentContentSchema,
  postContentSchema,
  postIdSchema,
  POST_CONTENT_MAX,
  POST_IMAGE_RULES,
  validatePostImage,
} from "../lib/post-form-schema.ts";

test("post content is trimmed and whitespace-only content is rejected", () => {
  const result = postContentSchema.safeParse("  hello world  ");
  assert.ok(result.success);
  assert.equal(result.data, "hello world");
  assert.equal(postContentSchema.safeParse("   ").success, false);
});

test("post content longer than the limit is rejected", () => {
  assert.equal(postContentSchema.safeParse("a".repeat(POST_CONTENT_MAX)).success, true);
  assert.equal(postContentSchema.safeParse("a".repeat(POST_CONTENT_MAX + 1)).success, false);
});

test("comments are trimmed and capped at the limit", () => {
  const result = commentContentSchema.safeParse(" nice writeup ");
  assert.ok(result.success);
  assert.equal(result.data, "nice writeup");
  assert.equal(commentContentSchema.safeParse("   ").success, false);
  assert.equal(commentContentSchema.safeParse("a".repeat(COMMENT_CONTENT_MAX)).success, true);
  assert.equal(commentContentSchema.safeParse("a".repeat(COMMENT_CONTENT_MAX + 1)).success, false);
});

test("post route ids must be non-empty and bounded", () => {
  assert.equal(postIdSchema.safeParse("cmax9x2qz0000abcdwxyz1234").success, true);
  assert.equal(postIdSchema.safeParse("").success, false);
  assert.equal(postIdSchema.safeParse("a".repeat(101)).success, false);
});

test("post images are checked for type, extension, and size", () => {
  const valid = new File(["image"], "photo.png", { type: "image/png" });
  assert.equal(validatePostImage(valid), null);

  assert.match(validatePostImage(new File(["x"], "a.png", { type: "text/plain" })), /JPG, PNG, GIF, or WebP/);
  assert.match(
    validatePostImage(new File(["x"], "a.exe", { type: "image/png" })),
    /JPG, PNG, GIF, or WebP/,
  );

  const tooBig = new File([new Uint8Array(POST_IMAGE_RULES.maxBytes + 1)], "big.png", {
    type: "image/png",
  });
  assert.match(validatePostImage(tooBig), /MB or smaller/);
});
