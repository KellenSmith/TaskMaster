import { defineConfig, devices } from "@playwright/test";
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
process.env.E2E_MAIL_DIR ??= resolve(root, ".e2e-mail", randomUUID());
process.env.ACCELERATE_DATABASE_URL = "";

export const webServer = {
    command:
        "pnpm exec tsx e2e/support/reset-db.ts && pnpm exec next dev --hostname 127.0.0.1 --port 3001",
    cwd: root,
    url: "http://localhost:3001",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
        ...process.env,
        AUTH_URL: "http://localhost:3001",
        AUTH_TRUST_HOST: "true",
        NEXT_PUBLIC_E2E_BASE_URL: "http://localhost:3001",
        E2E_MAIL_DIR: process.env.E2E_MAIL_DIR,
        E2E_NEXT_DIST_DIR: ".next-e2e",
    },
};

export const baseConfig = defineConfig({
    testDir: ".",
    testMatch: "**/*.spec.ts",
    fullyParallel: false,
    workers: 1,
    reporter: "list",
    outputDir: "../test-results",
    use: {
        baseURL: "http://localhost:3001",
        trace: "retain-on-failure",
    },
    projects: [
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] },
        },
    ],
});

export default defineConfig(baseConfig, {
    testIgnore: "**/*.missing-swedbank-token.spec.ts",
    webServer,
});
