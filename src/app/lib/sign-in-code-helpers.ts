import crypto from "crypto";
import { prisma } from "../../prisma/prisma-client";
import { isMemberBlacklisted } from "./utils";

// NOTE: This module must never become a "use server" file. issueSignInCode returns the
// plaintext code, so exposing it as a server action would let anyone request a code
// for any account and read it straight from the response.

// Crockford-style alphabet without ambiguous characters (0/O, 1/I/L)
const SIGN_IN_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const SIGN_IN_CODE_TTL_MINUTES = 15;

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
        // consumed_at marks a code as no longer usable, whether used or superseded
        await tx.signInCode.updateMany({
            where: { user_id: user.id, consumed_at: null },
            data: { consumed_at: now },
        });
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
