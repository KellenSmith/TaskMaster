import { describe, expect, it, vi } from "vitest";
import { prisma } from "../../prisma/prisma-client";
import {
    generateSignInCode,
    hashSignInCode,
    isSignInEmailRateLimited,
    issueSignInCode,
    SIGN_IN_CODE_TTL_MINUTES,
    SIGN_IN_EMAIL_RATE_LIMIT_MAX,
    SIGN_IN_EMAIL_RATE_LIMIT_WINDOW_MINUTES,
    SignInRateLimitError,
} from "./sign-in-code-helpers";

const NOW = new Date("2026-12-19T12:00:00.000Z");
const minutesFromNow = (minutes: number) => new Date(NOW.getTime() + minutes * 60 * 1000);

describe("sign-in-code-helpers", () => {
    describe("generateSignInCode", () => {
        it("generates an 8-character code split into two groups of 4 with an unambiguous alphabet", () => {
            const code = generateSignInCode();
            expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
            expect(code).not.toMatch(/[0O1IL]/);
        });

        it("generates different codes across calls", () => {
            const codes = new Set(Array.from({ length: 20 }, () => generateSignInCode()));
            expect(codes.size).toBeGreaterThan(1);
        });
    });

    describe("hashSignInCode", () => {
        it("produces a deterministic hex SHA-256 HMAC", () => {
            const hash = hashSignInCode("ABCD-EFGH");
            expect(hash).toMatch(/^[0-9a-f]{64}$/);
            expect(hashSignInCode("ABCD-EFGH")).toBe(hash);
        });

        it("differs per code", () => {
            expect(hashSignInCode("ABCD-EFGH")).not.toBe(hashSignInCode("ABCD-EFGJ"));
        });

        it("is keyed with AUTH_SECRET", () => {
            const hash = hashSignInCode("ABCD-EFGH");
            process.env.AUTH_SECRET = "a-different-secret";
            expect(hashSignInCode("ABCD-EFGH")).not.toBe(hash);
        });

        it("throws when AUTH_SECRET is not set", () => {
            delete process.env.AUTH_SECRET;
            expect(() => hashSignInCode("ABCD-EFGH")).toThrow("AUTH_SECRET is not set");
        });
    });

    describe("isSignInEmailRateLimited", () => {
        it("counts codes issued to the user within the window", async () => {
            vi.useFakeTimers();
            vi.setSystemTime(NOW);
            vi.mocked(prisma.signInCode.count).mockResolvedValue(0);

            await isSignInEmailRateLimited("user-1");

            expect(prisma.signInCode.count).toHaveBeenCalledWith({
                where: {
                    user_id: "user-1",
                    created_at: { gt: minutesFromNow(-SIGN_IN_EMAIL_RATE_LIMIT_WINDOW_MINUTES) },
                },
            });
        });

        it("is not limited below the maximum", async () => {
            vi.mocked(prisma.signInCode.count).mockResolvedValue(SIGN_IN_EMAIL_RATE_LIMIT_MAX - 1);
            await expect(isSignInEmailRateLimited("user-1")).resolves.toBe(false);
        });

        it("is limited at the maximum", async () => {
            vi.mocked(prisma.signInCode.count).mockResolvedValue(SIGN_IN_EMAIL_RATE_LIMIT_MAX);
            await expect(isSignInEmailRateLimited("user-1")).resolves.toBe(true);
        });
    });

    describe("issueSignInCode", () => {
        it("returns null and issues nothing for an unknown email", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            await expect(issueSignInCode("nobody@example.com")).resolves.toBeNull();

            expect(prisma.user.findUnique).toHaveBeenCalledWith({
                where: { email: "nobody@example.com" },
                select: { id: true, blacklist_entry: true },
            });
            expect(prisma.signInCode.create).not.toHaveBeenCalled();
        });

        it("returns null and issues nothing for a blacklisted user", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: "user-1",
                blacklist_entry: { expires_at: null },
            } as any);

            await expect(issueSignInCode("user@example.com")).resolves.toBeNull();

            expect(prisma.signInCode.create).not.toHaveBeenCalled();
        });

        it("throws SignInRateLimitError and issues nothing when rate limited", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: "user-1",
                blacklist_entry: null,
            } as any);
            vi.mocked(prisma.signInCode.count).mockResolvedValue(SIGN_IN_EMAIL_RATE_LIMIT_MAX);

            await expect(issueSignInCode("user@example.com")).rejects.toBeInstanceOf(
                SignInRateLimitError,
            );

            expect(prisma.signInCode.create).not.toHaveBeenCalled();
        });

        it("supersedes earlier codes, stores only the hash and returns the plaintext code", async () => {
            vi.useFakeTimers();
            vi.setSystemTime(NOW);
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: "user-1",
                blacklist_entry: null,
            } as any);
            vi.mocked(prisma.signInCode.count).mockResolvedValue(0);

            const code = await issueSignInCode("user@example.com");

            expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
            expect(prisma.signInCode.updateMany).toHaveBeenCalledWith({
                where: { user_id: "user-1", consumed_at: null },
                data: { consumed_at: NOW },
            });
            expect(prisma.signInCode.create).toHaveBeenCalledWith({
                data: {
                    user_id: "user-1",
                    code_hash: hashSignInCode(code!),
                    expires_at: minutesFromNow(SIGN_IN_CODE_TTL_MINUTES),
                },
            });
            const storedData = vi.mocked(prisma.signInCode.create).mock.calls[0][0].data;
            expect(JSON.stringify(storedData)).not.toContain(code);
            // Supersede must happen before the new code is created
            expect(
                vi.mocked(prisma.signInCode.updateMany).mock.invocationCallOrder[0],
            ).toBeLessThan(vi.mocked(prisma.signInCode.create).mock.invocationCallOrder[0]);
        });
    });
});
