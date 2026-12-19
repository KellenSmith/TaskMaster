import crypto from "crypto";
import { prisma, TransactionClient } from "../../prisma/prisma-client";
import { Prisma } from "../../prisma/generated/client";
import { isMemberBlacklisted } from "./utils";

// NOTE: This module must never become a "use server" file. issueSignInCode returns the
// plaintext code, so exposing it as a server action would let anyone request a code
// for any account and read it straight from the response. Likewise, redeemSignInCode must
// only be reachable through the Auth.js credentials provider, which issues the session.

// Crockford-style alphabet without ambiguous characters (0/O, 1/I/L)
const SIGN_IN_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const SIGN_IN_CODE_TTL_MINUTES = 15;

// Guesses allowed per code. With SIGN_IN_EMAIL_RATE_LIMIT_MAX codes per window, that's at most
// 25 guesses per account per 15 minutes against ~8.5 * 10^11 possible codes.
export const SIGN_IN_CODE_MAX_ATTEMPTS = 5;

// Max sign-in emails (and therefore codes) per account within the window. Also caps how
// many codes an attacker can make us issue, and so how many guesses they get.
export const SIGN_IN_EMAIL_RATE_LIMIT_MAX = 5;
export const SIGN_IN_EMAIL_RATE_LIMIT_WINDOW_MINUTES = 15;

export class SignInRateLimitError extends Error {
    constructor() {
        super("Too many sign-in emails requested for this account");
        this.name = "SignInRateLimitError";
    }
}

export const generateSignInCode = (): string => {
    // crypto.randomInt is uniform over the alphabet, unlike `randomByte % alphabet.length`,
    // which skews towards the first characters.
    const randomChars = Array.from(
        { length: 8 },
        () => SIGN_IN_CODE_ALPHABET[crypto.randomInt(SIGN_IN_CODE_ALPHABET.length)],
    );
    return `${randomChars.slice(0, 4).join("")}-${randomChars.slice(4).join("")}`;
};

/**
 * Keyed hash of a code in its canonical "XXXX-XXXX" form. Keyed with AUTH_SECRET so a
 * leaked database row can't be brute-forced offline against the small code space.
 */
export const hashSignInCode = (code: string): string => {
    const secret = process.env.AUTH_SECRET;
    if (!secret) throw new Error("AUTH_SECRET is not set");
    return crypto.createHmac("sha256", secret).update(code).digest("hex");
};

export const isSignInEmailRateLimited = async (user_id: string): Promise<boolean> => {
    // Counts every code issued in the window, including used and superseded ones. Rows in
    // the window are never purged by cron, since they can't have expired yet.
    const recentCodeCount = await prisma.signInCode.count({
        where: {
            user_id,
            created_at: {
                gt: new Date(Date.now() - SIGN_IN_EMAIL_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000),
            },
        },
    });
    return recentCodeCount >= SIGN_IN_EMAIL_RATE_LIMIT_MAX;
};

/**
 * Issues a new one-time sign-in code for the account with this email and returns the
 * plaintext code for the sign-in email. Any earlier unused code is superseded, so only the
 * newest code works. Returns null if there's no eligible account, so no code is offered.
 * Throws SignInRateLimitError if too many emails were requested recently.
 */
export const issueSignInCode = async (email: string): Promise<string | null> => {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, blacklist_entry: true },
    });
    if (!user || isMemberBlacklisted(user)) return null;

    if (await isSignInEmailRateLimited(user.id)) throw new SignInRateLimitError();

    const code = generateSignInCode();
    const now = new Date();
    await prisma.$transaction(async (tx) => {
        await cancelSignInCodes(user.id, now, tx);
        await tx.signInCode.create({
            data: {
                user_id: user.id,
                code_hash: hashSignInCode(code),
                expires_at: new Date(now.getTime() + SIGN_IN_CODE_TTL_MINUTES * 60 * 1000),
            },
        });
    });
    return code;
};

/**
 * Makes every unused code for the user unusable. consumed_at marks a code as no longer
 * usable, whether it was used, superseded by a newer email, or cancelled by a magic link.
 */
export const cancelSignInCodes = async (
    user_id: string,
    now: Date = new Date(),
    client: Pick<TransactionClient, "signInCode"> = prisma,
): Promise<void> => {
    await client.signInCode.updateMany({
        where: { user_id, consumed_at: null },
        data: { consumed_at: now },
    });
};

const signInCodeMatches = (code: string, code_hash: string): boolean => {
    const expected = Buffer.from(code_hash, "hex");
    const actual = Buffer.from(hashSignInCode(code), "hex");
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
};

export type SignInCodeUser = Prisma.UserGetPayload<{
    select: { id: true; email: true; status: true; role: true; user_membership: true };
}>;

/**
 * Checks a typed code against the newest active code for the account. On success the code
 * is used up, the magic link from the same email stops working, and the user is returned
 * for Auth.js to start a session. Every failure returns null, so callers can't tell why.
 * `code` must already be in canonical "XXXX-XXXX" form (see SignInWithCodeSchema).
 */
export const redeemSignInCode = async (
    email: string,
    code: string,
): Promise<SignInCodeUser | null> => {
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

    const now = new Date();
    // Issuing a code cancels the older ones, so at most one can be active
    const activeCode = await prisma.signInCode.findFirst({
        where: { user_id: user.id, consumed_at: null, expires_at: { gt: now } },
        orderBy: { created_at: "desc" },
        select: { id: true, code_hash: true },
    });
    if (!activeCode) return null;

    // Use up an attempt atomically *before* comparing. Checking a previously read count
    // instead would let many parallel guesses all pass the check before any were counted.
    // The successful attempt is counted too, which doesn't matter as the code is then used.
    const attempt = await prisma.signInCode.updateMany({
        where: {
            id: activeCode.id,
            consumed_at: null,
            expires_at: { gt: now },
            failed_attempts: { lt: SIGN_IN_CODE_MAX_ATTEMPTS },
        },
        data: { failed_attempts: { increment: 1 } },
    });
    if (attempt.count !== 1) return null;

    if (!signInCodeMatches(code, activeCode.code_hash)) return null;

    // Claim it atomically, so a concurrent redemption or magic-link sign-in can't also win
    const claimed = await prisma.signInCode.updateMany({
        where: { id: activeCode.id, consumed_at: null },
        data: { consumed_at: now },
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
