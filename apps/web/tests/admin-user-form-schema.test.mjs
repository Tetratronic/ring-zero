import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMIN_SEARCH_QUERY_MAX,
  adminSearchQuerySchema,
  createAdminUserSchema,
  editAdminUserSchema,
  parseAdminRole,
} from "../lib/admin-user-form-schema.ts";

const validCreate = {
  email: "Admin@Example.com",
  username: " admin ",
  password: "SecurePass12345",
  role: "MODERATOR",
};

test("create mode trims email and username and accepts valid values", () => {
  const result = createAdminUserSchema.safeParse(validCreate);
  assert.ok(result.success);
  assert.equal(result.data.email, "Admin@Example.com");
  assert.equal(result.data.username, "admin");
  assert.equal(result.data.role, "MODERATOR");
});

test("create mode rejects invalid usernames", () => {
  for (const username of ["ab", "x".repeat(33), "has space", "bad!char"]) {
    assert.equal(createAdminUserSchema.safeParse({ ...validCreate, username }).success, false);
  }
});

test("create mode rejects invalid emails and roles", () => {
  assert.equal(createAdminUserSchema.safeParse({ ...validCreate, email: "not-an-email" }).success, false);
  assert.equal(createAdminUserSchema.safeParse({ ...validCreate, role: "SUPERADMIN" }).success, false);
});

test("passwords must be 12-128 characters and at most 72 UTF-8 bytes", () => {
  assert.equal(createAdminUserSchema.safeParse({ ...validCreate, password: "short12345" }).success, false);
  assert.equal(createAdminUserSchema.safeParse({ ...validCreate, password: "a".repeat(129) }).success, false);
  assert.equal(createAdminUserSchema.safeParse({ ...validCreate, password: "é".repeat(37) }).success, false);
  assert.equal(createAdminUserSchema.safeParse({ ...validCreate, password: "a".repeat(12) }).success, true);
});

test("edit mode allows omitting email and password but still validates the rest", () => {
  assert.ok(editAdminUserSchema.safeParse({ username: "admin", role: "USER" }).success);
  assert.equal(editAdminUserSchema.safeParse({ username: "admin", role: "USER", email: "bad" }).success, false);
  assert.equal(editAdminUserSchema.safeParse({ username: "admin", role: "USER", password: "short" }).success, false);
});

test("unknown role select values fall back to USER", () => {
  assert.equal(parseAdminRole("ADMIN"), "ADMIN");
  assert.equal(parseAdminRole("bogus"), "USER");
});

test("admin search text is trimmed and capped", () => {
  const trimmed = adminSearchQuerySchema.safeParse("  ali  ");
  assert.ok(trimmed.success);
  assert.equal(trimmed.data, "ali");
  assert.equal(adminSearchQuerySchema.safeParse("a".repeat(ADMIN_SEARCH_QUERY_MAX)).success, true);
  assert.equal(adminSearchQuerySchema.safeParse("a".repeat(ADMIN_SEARCH_QUERY_MAX + 1)).success, false);
});
