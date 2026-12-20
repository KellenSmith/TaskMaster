import { describe, expect, it, vi } from "vitest";
import { prisma } from "../../../prisma/prisma-client";
import { Prisma } from "../../../prisma/generated/client";
import { UserRole, UserStatus } from "../../../prisma/generated/enums";
import { prismaErrorCodes } from "../../../prisma/prisma-error-codes";
import {
    deleteLoginOtp,
    generateLoginOtp,
    hashLoginOtp,
    issueLoginOtp,
    redeemLoginOtp,
    LOGIN_OTP_MAX_ATTEMPTS,
    LOGIN_OTP_REISSUE_COOLDOWN_SECONDS,
    LoginOtpCooldownError,
} from "./login-otp-helpers";
import { LOGIN_OTP_TTL_MINUTES } from "./login-otp-format";

const NOW = new Date("2026-12-19T12:00:00.000Z");
const secondsFromNow = (seconds: number) => new Date(NOW.getTime() + seconds * 1000);

const alreadyHasCodeError = () =>
    new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: prismaErrorCodes.uniqueConstraintViolation,
        clientVersion: "7.8.0",
    });

describe("login-otp-helpers", () => {
    describe("generateLoginOtp", () => {
        it("generates an 8-character code split into two groups of 4 with an unambiguous alphabet", () => {
            const code = generateLoginOtp();
            expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
            expect(code).not.toMatch(/[0O1IL]/);
        });

        it("generates different codes across calls", () => {
            const codes = new Set(Array.from({ length: 20 }, () => generateLoginOtp()));
            expect(codes.size).toBeGreaterThan(1);
        });
    });

    describe("hashLoginOtp", () => {
        it("produces a deterministic hex SHA-256 HMAC", () => {
            const hash = hashLoginOtp("ABCD-EFGH");
            expect(hash).toMatch(/^[0-9a-f]{64}$/);
            expect(hashLoginOtp("ABCD-EFGH")).toBe(hash);
        });

        it("differs per code", () => {
            expect(hashLoginOtp("ABCD-EFGH")).not.toBe(hashLoginOtp("ABCD-EFGJ"));
        });

        it("is keyed with AUTH_SECRET", () => {
            const hash = hashLoginOtp("ABCD-EFGH");
            process.env.AUTH_SECRET = "a-different-secret";
            expect(hashLoginOtp("ABCD-EFGH")).not.toBe(hash);
        });

        it("throws when AUTH_SECRET is not set", () => {
            delete process.env.AUTH_SECRET;
            expect(() => hashLoginOtp("ABCD-EFGH")).toThrow("AUTH_SECRET is not set");
        });
    });

    describe("issueLoginOtp", () => {
        const givenMember = () =>
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: "user-1",
                blacklist_entry: null,
            } as any);

        it("returns null and issues nothing for an unknown email", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            await expect(issueLoginOtp("nobody@example.com")).resolves.toBeNull();

            expect(prisma.user.findUnique).toHaveBeenCalledWith({
                where: { email: "nobody@example.com" },
                select: { id: true, blacklist_entry: true },
            });
            expect(prisma.loginOtp.create).not.toHaveBeenCalled();
        });

        it("returns null and issues nothing for a blacklisted user", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: "user-1",
                blacklist_entry: { expires_at: null },
            } as any);

            await expect(issueLoginOtp("user@example.com")).resolves.toBeNull();

            expect(prisma.loginOtp.create).not.toHaveBeenCalled();
        });

        it("creates the member's code, storing only the hash, and returns the plaintext code", async () => {
            vi.useFakeTimers();
            vi.setSystemTime(NOW);
            givenMember();

            const code = await issueLoginOtp("user@example.com");

            expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
            expect(prisma.loginOtp.create).toHaveBeenCalledWith({
                data: {
                    user_id: "user-1",
                    code_hash: hashLoginOtp(code!),
                    failed_attempts: 0,
                    expires_at: secondsFromNow(LOGIN_OTP_TTL_MINUTES * 60),
                },
            });
            const storedData = vi.mocked(prisma.loginOtp.create).mock.calls[0][0].data;
            expect(JSON.stringify(storedData)).not.toContain(code);
            expect(prisma.loginOtp.updateMany).not.toHaveBeenCalled();
        });

        it("replaces an existing code only if it was issued before the cooldown", async () => {
            vi.useFakeTimers();
            vi.setSystemTime(NOW);
            givenMember();
            vi.mocked(prisma.loginOtp.create).mockRejectedValue(alreadyHasCodeError());
            vi.mocked(prisma.loginOtp.updateMany).mockResolvedValue({ count: 1 });

            const code = await issueLoginOtp("user@example.com");

            expect(prisma.loginOtp.updateMany).toHaveBeenCalledWith({
                where: {
                    user_id: "user-1",
                    // A code issued exactly one cooldown ago expires this long from now
                    expires_at: {
                        lte: secondsFromNow(
                            LOGIN_OTP_TTL_MINUTES * 60 - LOGIN_OTP_REISSUE_COOLDOWN_SECONDS,
                        ),
                    },
                },
                data: {
                    code_hash: hashLoginOtp(code!),
                    failed_attempts: 0,
                    expires_at: secondsFromNow(LOGIN_OTP_TTL_MINUTES * 60),
                },
            });
        });

        it("throws LoginOtpCooldownError when the current code was issued within the cooldown", async () => {
            givenMember();
            vi.mocked(prisma.loginOtp.create).mockRejectedValue(alreadyHasCodeError());
            vi.mocked(prisma.loginOtp.updateMany).mockResolvedValue({ count: 0 });

            await expect(issueLoginOtp("user@example.com")).rejects.toBeInstanceOf(
                LoginOtpCooldownError,
            );
        });

        it("rethrows other database errors without trying to replace a code", async () => {
            givenMember();
            const dbError = new Error("Database down");
            vi.mocked(prisma.loginOtp.create).mockRejectedValue(dbError);

            await expect(issueLoginOtp("user@example.com")).rejects.toBe(dbError);
            expect(prisma.loginOtp.updateMany).not.toHaveBeenCalled();
        });
    });

    describe("deleteLoginOtp", () => {
        it("deletes the user's code", async () => {
            await deleteLoginOtp("user-1");

            expect(prisma.loginOtp.deleteMany).toHaveBeenCalledWith({
                where: { user_id: "user-1" },
            });
        });
    });

    describe("redeemLoginOtp", () => {
        const CODE = "ABCD-EFGH";
        // Hashed per test: AUTH_SECRET is only set once the test setup has run
        const codeHash = () => hashLoginOtp(CODE);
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
        const givenCode = () =>
            vi
                .mocked(prisma.loginOtp.findUnique)
                .mockResolvedValue({ code_hash: codeHash() } as any);
        const givenAttempt = (count: number) =>
            vi.mocked(prisma.loginOtp.updateMany).mockResolvedValue({ count });
        const givenClaim = (count: number) =>
            vi.mocked(prisma.loginOtp.deleteMany).mockResolvedValue({ count });

        it("returns null for an unknown email without looking up codes", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            await expect(redeemLoginOtp("nobody@example.com", CODE)).resolves.toBeNull();
            expect(prisma.loginOtp.findUnique).not.toHaveBeenCalled();
        });

        it("returns null for a blacklisted user without looking up codes", async () => {
            givenUser({ expires_at: null });

            await expect(redeemLoginOtp("user@example.com", CODE)).resolves.toBeNull();
            expect(prisma.loginOtp.findUnique).not.toHaveBeenCalled();
        });

        it("returns null when the user has no code", async () => {
            givenUser();
            vi.mocked(prisma.loginOtp.findUnique).mockResolvedValue(null);

            await expect(redeemLoginOtp("user@example.com", CODE)).resolves.toBeNull();
            expect(prisma.loginOtp.findUnique).toHaveBeenCalledWith({
                where: { user_id: "user-1" },
                select: { code_hash: true },
            });
            expect(prisma.loginOtp.updateMany).not.toHaveBeenCalled();
        });

        it("uses up an attempt on that exact code before comparing, and rejects a wrong code", async () => {
            vi.useFakeTimers();
            vi.setSystemTime(NOW);
            givenUser();
            givenCode();
            givenAttempt(1);

            await expect(redeemLoginOtp("user@example.com", "ABCD-EFGJ")).resolves.toBeNull();

            expect(prisma.loginOtp.updateMany).toHaveBeenCalledWith({
                where: {
                    user_id: "user-1",
                    code_hash: codeHash(),
                    expires_at: { gt: NOW },
                    failed_attempts: { lt: LOGIN_OTP_MAX_ATTEMPTS },
                },
                data: { failed_attempts: { increment: 1 } },
            });
            expect(prisma.loginOtp.deleteMany).not.toHaveBeenCalled();
            expect(prisma.verificationToken.deleteMany).not.toHaveBeenCalled();
        });

        it("rejects even the right code once it's out of attempts or expired, and keeps it", async () => {
            givenUser();
            givenCode();
            givenAttempt(0);

            await expect(redeemLoginOtp("user@example.com", CODE)).resolves.toBeNull();

            // Kept until it expires, so it still holds back a new sign-in email for the cooldown
            expect(prisma.loginOtp.deleteMany).not.toHaveBeenCalled();
            expect(prisma.verificationToken.deleteMany).not.toHaveBeenCalled();
        });

        it("deletes the code, removes the email's magic link and returns the user", async () => {
            givenUser();
            givenCode();
            givenAttempt(1);
            givenClaim(1);

            await expect(redeemLoginOtp("user@example.com", CODE)).resolves.toEqual(signedInUser);

            expect(prisma.loginOtp.deleteMany).toHaveBeenCalledWith({
                where: { user_id: "user-1", code_hash: codeHash() },
            });
            expect(prisma.verificationToken.deleteMany).toHaveBeenCalledWith({
                where: { identifier: "user@example.com" },
            });
        });

        it("returns null when a concurrent sign-in claimed the code first", async () => {
            givenUser();
            givenCode();
            givenAttempt(1);
            givenClaim(0);

            await expect(redeemLoginOtp("user@example.com", CODE)).resolves.toBeNull();
            expect(prisma.verificationToken.deleteMany).not.toHaveBeenCalled();
        });
    });
});
