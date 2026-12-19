import { spawnSync } from "node:child_process";

// Runs both Playwright configs even if the first fails; exits non-zero if either failed.
const runs = [
    ["-c", "e2e/playwright.default.config.ts"],
    ["-c", "e2e/playwright.missing-swedbank-token.config.ts", "--output=test-results/manual-payment"],
];

const failed = runs
    .map((args) => spawnSync("pnpm", ["exec", "playwright", "test", ...args], { stdio: "inherit", shell: true }).status)
    .some((status) => status !== 0);

process.exit(failed ? 1 : 0);
