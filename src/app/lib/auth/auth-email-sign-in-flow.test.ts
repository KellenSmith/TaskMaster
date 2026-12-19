// Drives the real @auth/core request handler with TaskMaster's Auth.js config, the way an
// anonymous client would hit /api/auth/* directly (CSRF token from /csrf, then POST). This
// guards the gap where Auth.js's built-in email endpoint bypasses the `login` server action:
// without a `signIn` callback it mails a link to any address and the adapter creates a brand
// new user when the link is opened, skipping the application flow and the blacklist.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash, randomUUID } from "node:crypto";
import { Auth, type AuthConfig } from "@auth/core";
import type { Adapter, AdapterUser, VerificationToken } from "@auth/core/adapters";
import dayjs from "dayjs";
import { prisma } from "../../../prisma/prisma-client";
import { UserRole, UserStatus } from "../../../prisma/generated/enums";

let nextAuthOptions: AuthConfig | undefined;

vi.mock("next-auth", () => ({
    default: vi.fn((options: AuthConfig) => {
        nextAuthOptions = options;
        return { handlers: {}, auth: {}, signIn: vi.fn(), signOut: vi.fn() };
    }),
}));

vi.mock("@auth/prisma-adapter", () => ({
    PrismaAdapter: vi.fn(() => ({})),
}));

const sendMailMock = vi.fn().mockResolvedValue(undefined);
vi.mock("../mail-service/mail-service", () => ({
    sendMail: sendMailMock,
}));

const ORIGIN = "https://taskmaster.test";
const BASE_PATH = "/api/auth";
const SECRET = "test-auth-secret-that-is-long-enough-0123456789";

const memberEmail = "member@example.com";
const strangerEmail = "stranger@example.com";
const blacklistedEmail = "blacklisted@example.com";

/** Minimal in-memory stand-in for the Prisma adapter, enough for the email flow. */
const createFakeAdapter = (users: AdapterUser[]) => {
    const tokens = new Map<string, VerificationToken>();
    const adapter = {
        createUser: vi.fn(async (user: AdapterUser) => {
            const created = { ...user, id: user.id ?? randomUUID() };
            users.push(created);
            return created;
        }),
        getUser: vi.fn(async (id: string) => users.find((u) => u.id === id) ?? null),
        getUserByEmail: vi.fn(
            async (email: string) => users.find((u) => u.email === email) ?? null,
        ),
        getUserByAccount: vi.fn(async () => null),
        updateUser: vi.fn(async (user: Partial<AdapterUser> & { id: string }) => {
            const existing = users.find((u) => u.id === user.id)!;
            Object.assign(existing, user);
            return existing;
        }),
        linkAccount: vi.fn(async () => undefined),
        createSession: vi.fn(),
        getSessionAndUser: vi.fn(async () => null),
        updateSession: vi.fn(),
        deleteSession: vi.fn(),
        createVerificationToken: vi.fn(async (token: VerificationToken) => {
            tokens.set(token.identifier, token);
            return token;
        }),
        useVerificationToken: vi.fn(
            async ({ identifier, token }: { identifier: string; token: string }) => {
                const stored = tokens.get(identifier);
                if (!stored || stored.token !== token) return null;
                tokens.delete(identifier);
                return stored;
            },
        ),
    } satisfies Adapter;
    /** Seeds a valid magic-link token, as if one had been mailed before. Returns the raw token. */
    const seedToken = (identifier: string) => {
        const rawToken = randomUUID();
        tokens.set(identifier, {
            identifier,
            token: createHash("sha256").update(`${rawToken}${SECRET}`).digest("hex"),
            expires: dayjs().add(1, "hour").toDate(),
        });
        return rawToken;
    };
    return { adapter, seedToken };
};

const loadAuthConfig = async (adapter: Adapter): Promise<AuthConfig> => {
    process.env.EMAIL = "org@example.com";
    vi.resetModules();
    await import("./auth");
    if (!nextAuthOptions) throw new Error("NextAuth options not initialized");
    return { ...nextAuthOptions, adapter, secret: SECRET, basePath: BASE_PATH, trustHost: true };
};

const cookieHeader = (response: Response) =>
    response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(";")[0])
        .join("; ");

/** POST /api/auth/signin/email exactly as an anonymous client could, with a real CSRF token. */
const postSignInEmail = async (config: AuthConfig, email: string) => {
    const csrfResponse = await Auth(new Request(`${ORIGIN}${BASE_PATH}/csrf`), config);
    const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };
    return Auth(
        new Request(`${ORIGIN}${BASE_PATH}/signin/email`, {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                cookie: cookieHeader(csrfResponse),
            },
            body: new URLSearchParams({ email, csrfToken, callbackUrl: `${ORIGIN}/` }),
        }),
        config,
    );
};

/** GET the magic-link callback, as when the emailed link is opened. */
const openMagicLink = (config: AuthConfig, email: string, rawToken: string) =>
    Auth(
        new Request(
            `${ORIGIN}${BASE_PATH}/callback/email?${new URLSearchParams({
                callbackUrl: `${ORIGIN}/`,
                token: rawToken,
                email,
            })}`,
        ),
        config,
    );

const hasSessionCookie = (response: Response) =>
    response.headers.getSetCookie().some((cookie) => cookie.includes("session-token="));

describe("Auth.js email endpoint called directly", () => {
    let users: AdapterUser[];

    beforeEach(() => {
        sendMailMock.mockClear();
        // auth-types.ts makes status, role and user_membership required on Auth.js users
        const memberFields = {
            emailVerified: null,
            status: UserStatus.validated,
            role: UserRole.member,
            user_membership: null,
        };
        users = [
            { id: "member-id", email: memberEmail, ...memberFields },
            { id: "blacklisted-id", email: blacklistedEmail, ...memberFields },
        ];
        // The signIn callback looks members up through Prisma, not the adapter
        vi.mocked(prisma.user.findUnique).mockImplementation((async ({ where }: any) => {
            const user = users.find((u) => u.email === where.email);
            if (!user) return null;
            return {
                ...user,
                blacklist_entry:
                    user.email === blacklistedEmail
                        ? { user_id: user.id, reason: "test", expires_at: null }
                        : null,
            };
        }) as any);
        vi.spyOn(console, "error").mockImplementation(() => undefined);
    });

    it("sends a magic link to an existing member", async () => {
        const { adapter } = createFakeAdapter(users);
        const config = await loadAuthConfig(adapter);

        const response = await postSignInEmail(config, memberEmail);

        expect(response.headers.get("Location")).toContain(`${BASE_PATH}/verify-request`);
        expect(sendMailMock).toHaveBeenCalledTimes(1);
        expect(sendMailMock.mock.calls[0][0]).toEqual([memberEmail]);
        expect(adapter.createVerificationToken).toHaveBeenCalledTimes(1);
    });

    it("does not send a magic link to an unknown address", async () => {
        const { adapter } = createFakeAdapter(users);
        const config = await loadAuthConfig(adapter);

        const response = await postSignInEmail(config, strangerEmail);

        expect(response.headers.get("Location")).toContain("error=AccessDenied");
        expect(sendMailMock).not.toHaveBeenCalled();
        expect(adapter.createVerificationToken).not.toHaveBeenCalled();
    });

    it("does not send a magic link to a blacklisted member", async () => {
        const { adapter } = createFakeAdapter(users);
        const config = await loadAuthConfig(adapter);

        const response = await postSignInEmail(config, blacklistedEmail);

        expect(response.headers.get("Location")).toContain("error=AccessDenied");
        expect(sendMailMock).not.toHaveBeenCalled();
        expect(adapter.createVerificationToken).not.toHaveBeenCalled();
    });

    it("does not create a user when a link for an unknown address is opened", async () => {
        const { adapter, seedToken } = createFakeAdapter(users);
        const config = await loadAuthConfig(adapter);

        const response = await openMagicLink(config, strangerEmail, seedToken(strangerEmail));

        expect(response.headers.get("Location")).toContain("error=AccessDenied");
        expect(adapter.createUser).not.toHaveBeenCalled();
        expect(users.some((u) => u.email === strangerEmail)).toBe(false);
        expect(hasSessionCookie(response)).toBe(false);
    });

    it("does not sign in a member blacklisted after the link was sent", async () => {
        const { adapter, seedToken } = createFakeAdapter(users);
        const config = await loadAuthConfig(adapter);

        const response = await openMagicLink(config, blacklistedEmail, seedToken(blacklistedEmail));

        expect(response.headers.get("Location")).toContain("error=AccessDenied");
        expect(hasSessionCookie(response)).toBe(false);
    });

    it("signs in a member who opens a valid link, e.g. right after applying", async () => {
        // The apply flow creates the user before calling signIn("email"), so by the time the
        // link is opened the applicant is an existing (pending) user
        const { adapter, seedToken } = createFakeAdapter(users);
        const config = await loadAuthConfig(adapter);

        const response = await openMagicLink(config, memberEmail, seedToken(memberEmail));

        expect(response.headers.get("Location")).toBe(`${ORIGIN}/`);
        expect(adapter.createUser).not.toHaveBeenCalled();
        expect(hasSessionCookie(response)).toBe(true);
    });
});
