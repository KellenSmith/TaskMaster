import "dotenv/config";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";

if (process.env.E2E_ALLOW_DATABASE_RESET !== "1") {
    throw new Error(
        "E2E tests reset DIRECT_DATABASE_URL and erase its data. Set E2E_ALLOW_DATABASE_RESET=1 to confirm.",
    );
}
if (!process.env.DIRECT_DATABASE_URL) {
    throw new Error("DIRECT_DATABASE_URL is required for the E2E database reset.");
}
if (!process.env.E2E_MAIL_DIR) {
    throw new Error("E2E_MAIL_DIR is required for E2E mail capture.");
}

const result = spawnSync("pnpm", ["exec", "prisma", "migrate", "reset", "--force"], {
    stdio: "inherit",
    shell: process.platform === "win32", // pnpm is a .cmd shim on Windows
    env: { ...process.env, ACCELERATE_DATABASE_URL: "" },
});
if (result.error) throw result.error;
if (result.status !== 0) {
    throw new Error(`E2E database reset failed (exit code ${result.status}).`);
}
mkdirSync(process.env.E2E_MAIL_DIR, { recursive: true, mode: 0o700 });
