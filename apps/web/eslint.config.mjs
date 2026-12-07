import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    name: "web/existing-effect-state-updates",
    files: [
      "app/(community)/dashboard/page.tsx",
      "app/(community)/dashboard/posts/\\[id\\]/page.tsx",
      "app/(community)/search/page.tsx",
      "components/ui/comments.tsx",
      "components/ui/create-post.tsx",
    ],
    rules: { "react-hooks/set-state-in-effect": "warn" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
