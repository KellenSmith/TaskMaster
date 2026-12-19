import { describe, expect, it, vi } from "vitest";
import { prisma } from "../../prisma/prisma-client";
import { UserRole, UserStatus } from "../../prisma/generated/enums";
import {
    cancelSignInCodes,
    generateSignInCode,
    hashSignInCode,
    isSignInEmailRateLimited,
    issueSignInCode,
    redeemSignInCode,
    SIGN_IN_CODE_MAX_ATTEMPTS,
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

    describe("cancelSignInCodes", () => {
        it("marks all of the user's unused codes as consumed", async () => {
            await cancelSignInCodes("user-1", NOW);

            expect(prisma.signInCode.updateMany).toHaveBeenCalledWith({
                where: { user_id: "user-1", consumed_at: null },
                data: { consumed_at: NOW },
            });
        });
    });

    describe("redeemSignInCode", () => {
        const CODE = "ABCD-EFGH";
        const signedInUser = {
            id: "user-1",
            email: "user@example.com",
            status: UserStatus.validated,
            role: UserRole.member,
            user_membership: null,
        };

        const givenUser = (blacklist_entry: unknown = null) =>
            vi
                .mocked(prisma.user.findUnique)
                .mockResolvedValue({ ...signedInUser, blacklist_entry } as any);
        const givenActiveCode = () =>
            vi
                .mocked(prisma.signInCode.findFirst)
                .mockResolvedValue({ id: "code-1", code_hash: hashSignInCode(CODE) } as any);
        // First updateMany uses up an attempt, the second claims the code
        const givenUpdates = (attemptCount: number, claimCount = 1) =>
            vi
                .mocked(prisma.signInCode.updateMany)
                .mockResolvedValueOnce({ count: attemptCount })
                .mockResolvedValueOnce({ count: claimCount });

        it("returns null for an unknown email without looking up codes", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            await expect(redeemSignInCode("nobody@example.com", CODE)).resolves.toBeNull();
            expect(prisma.signInCode.findFirst).not.toHaveBeenCalled();
        });

        it("returns null for a blacklisted user without looking up codes", async () => {
            givenUser({ expires_at: null });

            await expect(redeemSignInCode("user@example.com", CODE)).resolves.toBeNull();
            expect(prisma.signInCode.findFirst).not.toHaveBeenCalled();
        });

        it("returns null when the user has no active code", async () => {
            vi.useFakeTimers();
            vi.setSystemTime(NOW);
            givenUser();
            vi.mocked(prisma.signInCode.findFirst).mockResolvedValue(null);

            await expect(redeemSignInCode("user@example.com", CODE)).resolves.toBeNull();
            expect(prisma.signInCode.findFirst).toHaveBeenCalledWith({
                where: { user_id: "user-1", consumed_at: null, expires_at: { gt: NOW } },
                orderBy: { created_at: "desc" },
                select: { id: true, code_hash: true },
            });
            expect(prisma.signInCode.updateMany).not.toHaveBeenCalled();
        });

        it("uses up an attempt before comparing, and rejects a wrong code", async () => {
            vi.useFakeTimers();
            vi.setSystemTime(NOW);
            givenUser();
            givenActiveCode();
            givenUpdates(1);

            await expect(redeemSignInCode("user@example.com", "ABCD-EFGJ")).resolves.toBeNull();

            expect(prisma.signInCode.updateMany).toHaveBeenCalledTimes(1);
            expect(prisma.signInCode.updateMany).toHaveBeenCalledWith({
                where: {
                    id: "code-1",
                    consumed_at: null,
                    expires_at: { gt: NOW },
                    failed_attempts: { lt: SIGN_IN_CODE_MAX_ATTEMPTS },
                },
                data: { failed_attempts: { increment: 1 } },
            });
            expect(prisma.verificationToken.deleteMany).not.toHaveBeenCalled();
        });

        it("rejects even the right code once the attempts are used up", async () => {
            givenUser();
            givenActiveCode();
            givenUpdates(0);

            await expect(redeemSignInCode("user@example.com", CODE)).resolves.toBeNull();

            // No claim attempted
            expect(prisma.signInCode.updateMany).toHaveBeenCalledTimes(1);
            expect(prisma.verificationToken.deleteMany).not.toHaveBeenCalled();
        });

        it("claims the code, removes the email's magic link and returns the user", async () => {
            vi.useFakeTimers();
            vi.setSystemTime(NOW);
            givenUser();
            givenActiveCode();
            givenUpdates(1, 1);

            await expect(redeemSignInCode("user@example.com", CODE)).resolves.toEqual(signedInUser);

            expect(prisma.signInCode.updateMany).toHaveBeenNthCalledWith(2, {
                where: { id: "code-1", consumed_at: null },
                data: { consumed_at: NOW },
            });
            expect(prisma.verificationToken.deleteMany).toHaveBeenCalledWith({
                where: { identifier: "user@example.com" },
            });
        });

        it("returns null when a concurrent sign-in claimed the code first", async () => {
            givenUser();
            givenActiveCode();
            givenUpdates(1, 0);

            await expect(redeemSignInCode("user@example.com", CODE)).resolves.toBeNull();
            expect(prisma.verificationToken.deleteMany).not.toHaveBeenCalled();
        });
    });
});
