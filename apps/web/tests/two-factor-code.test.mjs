import assert from "node:assert/strict";
import test from "node:test";
import { twoFactorCodeField } from "../lib/auth-form-schema.ts";

test("sign-in and disable accept authenticator codes and saved recovery code formats", () => {
  for (const code of ["123456", "123 456", "ABcd-1234-EF56-7890", "abcd 1234 ef56 7890", "ABCD1234EF567890"]) {
    assert.ok(twoFactorCodeField.safeParse(code).success);
  }
  for (const code of ["12345", "123-456", "ABCD-1234-EF56-789X", "ABCD-1234-EF56-789", "-abcd1234ef567890", "abcd1234ef567890-"]) {
    assert.equal(twoFactorCodeField.safeParse(code).success, false);
  }
});
