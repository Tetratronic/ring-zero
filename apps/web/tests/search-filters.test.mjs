import assert from "node:assert/strict";
import test from "node:test";
import {
  parseSearchSort,
  parseSearchSource,
  SEARCH_QUERY_MAX,
  searchFiltersSchema,
} from "../app/(community)/search/_lib/search-filters.ts";

const baseFilters = {
  tab: "posts",
  q: "",
  category: "",
  source: "all",
  sort: "newest",
  hasImage: false,
};

test("search filters trim the query and category before applying", () => {
  const result = searchFiltersSchema.safeParse({
    ...baseFilters,
    q: "  exploit  ",
    category: " ctf ",
  });
  assert.ok(result.success);
  assert.equal(result.data.q, "exploit");
  assert.equal(result.data.category, "ctf");
});

test("posts tab allows an empty query", () => {
  assert.ok(searchFiltersSchema.safeParse(baseFilters).success);
});

test("people and teams tabs reject an empty query", () => {
  for (const tab of ["people", "teams"]) {
    const result = searchFiltersSchema.safeParse({ ...baseFilters, tab });
    assert.equal(result.success, false);
    assert.equal(result.error.issues[0]?.message, "Type something to search.");
  }
});

test("search text longer than the cap is rejected", () => {
  const result = searchFiltersSchema.safeParse({
    ...baseFilters,
    q: "a".repeat(SEARCH_QUERY_MAX + 1),
  });
  assert.equal(result.success, false);
});

test("filter selects fall back to defaults for unexpected values", () => {
  assert.equal(parseSearchSource("team"), "team");
  assert.equal(parseSearchSource("bogus"), "all");
  assert.equal(parseSearchSort("liked"), "liked");
  assert.equal(parseSearchSort("bogus"), "newest");
});

test("unknown tabs and sorts fail validation", () => {
  assert.equal(searchFiltersSchema.safeParse({ ...baseFilters, tab: "bogus" }).success, false);
  assert.equal(searchFiltersSchema.safeParse({ ...baseFilters, sort: "bogus" }).success, false);
  assert.equal(searchFiltersSchema.safeParse({ ...baseFilters, source: "bogus" }).success, false);
});
