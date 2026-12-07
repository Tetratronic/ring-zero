import assert from "node:assert/strict";
import test from "node:test";
import { toast } from "sonner";
import { withMutationToast } from "../lib/mutation-notifications.ts";

test("notifies once after a mutation succeeds and returns its result", async () => {
  const before = toast.getHistory().length;
  const { promise, resolve } = Promise.withResolvers();
  const result = withMutationToast(promise, "Post published.");
  assert.equal(toast.getHistory().length, before);

  const post = { id: "post-1" };
  resolve(post);
  assert.equal(await result, post);
  const added = toast.getHistory().slice(before);
  assert.equal(added.length, 1);
  assert.equal(added[0].type, "success");
  assert.equal(added[0].title, "Post published.");
});

test("reports the API error and preserves it for the caller", async () => {
  const before = toast.getHistory().length;
  const error = new Error("Transfer your teams first.");
  await assert.rejects(withMutationToast(Promise.reject(error), "Account deleted."), (caught) => caught === error);
  const added = toast.getHistory().slice(before);
  assert.equal(added.length, 1);
  assert.equal(added[0].type, "error");
  assert.equal(added[0].title, error.message);
});
