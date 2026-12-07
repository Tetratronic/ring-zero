import * as z from "zod";

export const SEARCH_QUERY_MAX = 200;
export const SEARCH_CATEGORY_MAX = 64;

export type SearchTab = "posts" | "people" | "teams";

export const searchTabSchema = z.enum(["posts", "people", "teams"]);
export const searchSourceSchema = z.enum(["all", "user", "team"]);
export const searchSortSchema = z.enum(["newest", "oldest", "liked", "commented"]);

export const searchQueryTextSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z.string().max(SEARCH_QUERY_MAX, `Search text must be at most ${SEARCH_QUERY_MAX} characters.`),
  );

export const searchCategorySchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z.string().max(SEARCH_CATEGORY_MAX, "Choose a valid category."),
  );

export const searchFiltersSchema = z
  .object({
    tab: searchTabSchema,
    q: searchQueryTextSchema,
    category: searchCategorySchema,
    source: searchSourceSchema,
    sort: searchSortSchema,
    hasImage: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.tab !== "posts" && values.q === "") {
      ctx.addIssue({
        code: "custom",
        path: ["q"],
        message: "Type something to search.",
      });
    }
  });

export type SearchFilters = z.infer<typeof searchFiltersSchema>;

export function parseSearchSource(value: string): z.infer<typeof searchSourceSchema> {
  const result = searchSourceSchema.safeParse(value);
  return result.success ? result.data : "all";
}

export function parseSearchSort(value: string): z.infer<typeof searchSortSchema> {
  const result = searchSortSchema.safeParse(value);
  return result.success ? result.data : "newest";
}
