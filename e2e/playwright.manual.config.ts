import { defineConfig } from "@playwright/test";
import manualVariantsConfig from "./playwright.missing-swedbank-token.config";

export default defineConfig(manualVariantsConfig, {
    testMatch: "**/*.spec.ts",
    testIgnore: "**/04-activate-membership.spec.ts",
});
