import js from "@eslint/js";
import tseslint from "typescript-eslint";
import { noComments } from "./no-comments.js";

const crafter = { rules: { "no-comments": noComments } };

export const config = tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "**/.turbo/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { crafter },
    rules: {
      "crafter/no-comments": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
);

export default config;
