import { spawnSync } from "node:child_process";

// Applies Prisma migrations as part of `pnpm build`.
//
// Vercel Preview builds share one preview database per customer across every PR and `dev`, and
// it holds no data worth keeping. A branch's migrations can't always be applied on top of what
// other branches left there (or were edited after being applied), so on Preview only, the
// database is reset whenever it can't be brought in line with this branch's migrations.
// Every other build, including production, only ever runs `prisma migrate deploy`.

const prisma = (...args) =>
    spawnSync("pnpm", ["exec", "prisma", ...args], {
        stdio: "inherit",
        shell: process.platform === "win32", // pnpm is a .cmd shim on Windows
    }).status;

// VERCEL_ENV is set by Vercel itself, so this can't be true for a production deployment
const isVercelPreview = process.env.VERCEL_ENV === "preview";

const deployStatus = prisma("migrate", "deploy");
if (!isVercelPreview) process.exit(deployStatus ?? 1);

// Catches what `migrate deploy` doesn't: migrations edited after they were applied, and tables
// left behind by other branches' migrations. --exit-code: 0 matches, 2 differs, 1 error.
const matchesSchema = () =>
    prisma(
        "migrate",
        "diff",
        "--from-config-datasource",
        "--to-schema",
        "src/prisma/schema.prisma",
        "--exit-code",
    ) === 0;

if (deployStatus === 0 && matchesSchema()) process.exit(0);

console.warn("Preview database doesn't match this branch's migrations. Resetting it.");
const resetStatus = prisma("migrate", "reset", "--force");
if (resetStatus !== 0) process.exit(resetStatus ?? 1);

if (!matchesSchema()) {
    // The database now holds exactly this branch's migrations, so the branch itself is out of
    // sync: schema.prisma was changed without a matching migration. Production would drift too.
    console.error(
        "schema.prisma doesn't match this branch's migrations. Create a migration for the change.",
    );
    process.exit(1);
}
