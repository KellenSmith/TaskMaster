import { defineConfig } from "@playwright/test";
import { baseConfig, webServer } from "./playwright.default.config";

export default defineConfig(baseConfig, {
    testMatch: "**/*.missing-swedbank-token.spec.ts",
    webServer: {
        ...webServer,
        env: {
            ...webServer.env,
            SWEDBANK_PAY_ACCESS_TOKEN: "",
        },
    },
});
