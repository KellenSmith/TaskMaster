import crypto from "crypto";
import { prisma } from "../../../prisma/prisma-client";
import { Prisma } from "../../../prisma/generated/client";
import { prismaErrorCodes } from "../../../prisma/prisma-error-codes";
import { isMemberBlacklisted } from "../utils";
import { formatLoginOtp, LOGIN_OTP_ALPHABET, LOGIN_OTP_LENGTH } from "./login-otp-format";

// NOTE: This module must never become a "use server" file. issueLoginOtp returns the
// plaintext code, so exposing it as a server action would let anyone request a code
// for any account and read it straight from the response. Likewise, redeemLoginOtp must
// only be reachable through the Auth.js credentials provider, which issues the session.

export const LOGIN_OTP_TTL_MINUTES = 15;

// Minimum time between sign-in emails to one account, so nobody can flood a member's inbox
export const LOGIN_OTP_REISSUE_COOLDOWN_SECONDS = 60;

// Guesses allowed per code. With at most one new code a minute, that's 5 guesses a minute
// against ~8.5 * 10^11 possible codes.
export const LOGIN_OTP_MAX_ATTEMPTS = 5;

export class LoginOtpCooldownError extends Error {
    constructor() {
        super("A sign-in email was sent to this account less than a minute ago");
        this.name = "LoginOtpCooldownError";
    }
}

export const generateLoginOtp = (): string => {
    // crypto.randomInt is uniform over the alphabet, unlike `randomByte % alphabet.length`,
    // which skews towards the first characters.
    const randomChars = Array.from(
        { length: LOGIN_OTP_LENGTH },
        () => LOGIN_OTP_ALPHABET[crypto.randomInt(LOGIN_OTP_ALPHABET.length)],
    );
    return formatLoginOtp(randomChars.join(""));
};

/**
 * Keyed hash of a code in its canonical "XXXX-XXXX" form. Keyed with AUTH_SECRET so a
 * leaked database row can't be brute-forced offline against the small code space.
 */
export const hashLoginOtp = (code: string): string => {
    const secret = process.env.AUTH_SECRET;
    if (!secret) throw new Error("AUTH_SECRET is not set");
    return crypto.createHmac("sha256", secret).update(code).digest("hex");
};

/**
 * Issues a new login OTP for the account with this email, replacing any earlier one, and
 * returns the plaintext code for the sign-in email. Returns null if there's no eligible
 * account. Throws LoginOtpCooldownError if the current code was issued within the cooldown.
 */
export const issueLoginOtp = async (email: string): Promise<string | null> => {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, blacklist_entry: true },
    });
    if (!user || isMemberBlacklisted(user)) return null;

    const code = generateLoginOtp();
    const now = Date.now();
    const data = {
        code_hash: hashLoginOtp(code),
        failed_attempts: 0,
        expires_at: new Date(now + LOGIN_OTP_TTL_MINUTES * 60 * 1000),
    };

    try {
        await prisma.loginOtp.create({ data: { user_id: user.id, ...data } });
        return code;
    } catch (error) {
        const alreadyHasCode =
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === prismaErrorCodes.uniqueConstraintViolation;
        if (!alreadyHasCode) throw error;
    }

    // Replace the existing code only if it was issued before the cooldown (worked out from its
    // expiry). One conditional update, so concurrent requests can't both get through.
    const latestAllowedExpiry = new Date(
        now + (LOGIN_OTP_TTL_MINUTES * 60 - LOGIN_OTP_REISSUE_COOLDOWN_SECONDS) * 1000,
    );
    const replaced = await prisma.loginOtp.updateMany({
        where: { user_id: user.id, expires_at: { lte: latestAllowedExpiry } },
        data,
    });
    if (replaced.count !== 1) throw new LoginOtpCooldownError();
    return code;
};

/** Deletes the member's code, e.g. once the magic link from the same email has been used. */
export const deleteLoginOtp = async (user_id: string): Promise<void> => {
    await prisma.loginOtp.deleteMany({ where: { user_id } });
};

const loginOtpMatches = (code: string, code_hash: string): boolean => {
    const expected = Buffer.from(code_hash, "hex");
    const actual = Buffer.from(hashLoginOtp(code), "hex");
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
};

export type LoginOtpUser = Prisma.UserGetPayload<{
    select: { id: true; email: true; status: true; role: true; user_membership: true };
}>;

/**
 * Checks a typed code against the account's code. On success the code is deleted, the magic
 * link from the same email stops working, and the user is returned for Auth.js to start a
 * session. Every failure returns null, so callers can't tell why.
 * A code that runs out of attempts is kept until it expires: deleting it early would let a
 * new sign-in email skip the cooldown.
 * `code` must already be in canonical "XXXX-XXXX" form (see LoginWithOtpSchema).
 */
export const redeemLoginOtp = async (email: string, code: string): Promise<LoginOtpUser | null> => {
    const user = await prisma.user.findUnique({
        where: { email },
        select: {
            id: true,
            email: true,
            status: true,
            role: true,
            user_membership: true,
            blacklist_entry: true,
        },
    });
    if (!user || isMemberBlacklisted(user)) return null;

    const otp = await prisma.loginOtp.findUnique({
        where: { user_id: user.id },
        select: { code_hash: true },
    });
    if (!otp) return null;

    // Use up an attempt atomically *before* comparing, so parallel guesses can't all pass a
    // previously read count. Matching code_hash means a code replaced meanwhile isn't charged.
    const attempt = await prisma.loginOtp.updateMany({
        where: {
            user_id: user.id,
            code_hash: otp.code_hash,
            expires_at: { gt: new Date() },
            failed_attempts: { lt: LOGIN_OTP_MAX_ATTEMPTS },
        },
        data: { failed_attempts: { increment: 1 } },
    });
    if (attempt.count !== 1) return null;

    if (!loginOtpMatches(code, otp.code_hash)) return null;

    // Claim it by deleting it, so a concurrent redemption or magic-link sign-in can't also win
    const claimed = await prisma.loginOtp.deleteMany({
        where: { user_id: user.id, code_hash: otp.code_hash },
    });
    if (claimed.count !== 1) return null;

    // One email, one sign-in: the magic link from the same email stops working too
    await prisma.verificationToken.deleteMany({ where: { identifier: email } });

    return {
        id: user.id,
        email: user.email,
        status: user.status,
        role: user.role,
        user_membership: user.user_membership,
    };
};
