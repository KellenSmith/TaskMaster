import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, User } from "next-auth";
import type { JWT } from "@auth/core/jwt";
import dayjs from "dayjs";
import { UserRole, UserStatus } from "../../../prisma/generated/enums";
import { prisma } from "../../../prisma/prisma-client";

type NextAuthOptions = {
    session: { strategy: string };
    providers: Array<{
        sendVerificationRequest: (args: { identifier: string; url: string }) => Promise<void>;
        // The Credentials() factory keeps the user-supplied config under `options`. Auth.js
        // only merges it into the provider at request time, which never runs here since
        // `next-auth` itself is mocked.
        options?: {
            id: string;
            authorize: (
                credentials: Partial<Record<"email" | "code", unknown>>,
            ) => Promise<unknown>;
        };
    }>;
    events: {
        signIn: (params: {
            user: Partial<User>;
            account?: { provider: string } | null;
        }) => Promise<void>;
    };
    callbacks: {
        signIn: (params: { user: Partial<User> }) => Promise<boolean>;
        jwt: (params: { token: JWT; user?: User | null }) => Promise<JWT>;
        session: (params: { session: Session; token: JWT }) => Promise<Session>;
    };
};

let nextAuthOptions: NextAuthOptions | undefined;

vi.mock("next-auth", () => ({
    default: vi.fn((options: NextAuthOptions) => {
        nextAuthOptions = options;
        return {
            handlers: {},
            auth: {},
            signIn: vi.fn(),
            signOut: vi.fn(),
        };
    }),
}));

vi.mock("@auth/prisma-adapter", () => ({
    PrismaAdapter: vi.fn(() => ({ adapter: "prisma" })),
}));

vi.mock("../../../../prisma/prisma-client", () => ({
    prisma: {},
}));

const sendMailMock = vi.fn().mockResolvedValue(undefined);
vi.mock("../mail-service/mail-service", () => ({
    sendMail: sendMailMock,
}));

const issueLoginOtpMock = vi.hoisted(() => vi.fn());
const redeemLoginOtpMock = vi.hoisted(() => vi.fn());
const deleteLoginOtpMock = vi.hoisted(() => vi.fn());
vi.mock("./login-otp-helpers", () => ({
    issueLoginOtp: issueLoginOtpMock,
    redeemLoginOtp: redeemLoginOtpMock,
    deleteLoginOtp: deleteLoginOtpMock,
}));

describe("auth.ts", () => {
    beforeEach(() => {
        nextAuthOptions = undefined;
        sendMailMock.mockClear();
        issueLoginOtpMock.mockResolvedValue("ABCD-EFGH");
    });

    const loadAuthModule = async (): Promise<NextAuthOptions> => {
        vi.resetModules();
        await import("./auth");
        if (!nextAuthOptions) {
            throw new Error("NextAuth options not initialized");
        }
        return nextAuthOptions;
    };

    it("throws when EMAIL is not set", async () => {
        process.env.EMAIL = undefined;
        await expect(import("./auth")).rejects.toThrowError(/EMAIL is not set/);
    });

    it("configures session strategy as jwt", async () => {
        process.env.EMAIL = "test@example.com";
        const options = await loadAuthModule();
        expect(options.session.strategy).toBe("jwt");
    });

    it("sends verification email with SignInEmailTemplate", async () => {
        process.env.EMAIL = "test@example.com";
        process.env.NEXT_PUBLIC_ORG_NAME = "TaskMaster";
        const options = await loadAuthModule();

        const sendVerificationRequest = options.providers[0].sendVerificationRequest;
        await sendVerificationRequest({
            identifier: "user@example.com",
            url: "https://example.com/signin",
        });

        expect(sendMailMock).toHaveBeenCalledTimes(1);
        const [recipients, subject, content] = sendMailMock.mock.calls[0];
        expect(recipients).toEqual(["user@example.com"]);
        expect(subject).toBe("Sign in to TaskMaster");
        expect(content?.type?.name).toBe("SignInEmailTemplate");
        expect(issueLoginOtpMock).toHaveBeenCalledWith("user@example.com");
        expect(content?.props).toMatchObject({
            email: "user@example.com",
            url: "https://example.com/signin",
            code: "ABCD-EFGH",
        });
    });

    it("sends the email without a code when none was issued", async () => {
        process.env.EMAIL = "test@example.com";
        issueLoginOtpMock.mockResolvedValue(null);
        const options = await loadAuthModule();

        await options.providers[0].sendVerificationRequest({
            identifier: "unknown@example.com",
            url: "https://example.com/signin",
        });

        expect(sendMailMock).toHaveBeenCalledTimes(1);
        expect(sendMailMock.mock.calls[0][2]?.props).toMatchObject({ code: null });
    });

    it("sends no email when issuing the code fails, e.g. within the cooldown", async () => {
        process.env.EMAIL = "test@example.com";
        const cooldownError = new Error(
            "A sign-in email was sent to this account less than a minute ago",
        );
        issueLoginOtpMock.mockRejectedValue(cooldownError);
        const options = await loadAuthModule();

        await expect(
            options.providers[0].sendVerificationRequest({
                identifier: "user@example.com",
                url: "https://example.com/signin",
            }),
        ).rejects.toBe(cooldownError);

        expect(sendMailMock).not.toHaveBeenCalled();
    });

    it("throws a friendly error when email sending fails", async () => {
        process.env.EMAIL = "test@example.com";
        const options = await loadAuthModule();

        sendMailMock.mockRejectedValueOnce(new Error("boom"));
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const sendVerificationRequest = options.providers[0].sendVerificationRequest;

        await expect(
            sendVerificationRequest({ identifier: "user@example.com", url: "url" }),
        ).rejects.toThrowError("Failed to send verification email");

        expect(errorSpy).toHaveBeenCalled();
        errorSpy.mockRestore();
    });

    describe("signIn callback", () => {
        const signInAs = async (email: string | null | undefined) => {
            process.env.EMAIL = "test@example.com";
            const options = await loadAuthModule();
            return options.callbacks.signIn({ user: { id: "any-id", email } as Partial<User> });
        };

        it("allows an existing member who is not blacklisted", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({ blacklist_entry: null } as any);

            await expect(signInAs("member@example.com")).resolves.toBe(true);
            expect(prisma.user.findUnique).toHaveBeenCalledWith({
                where: { email: "member@example.com" },
                select: { blacklist_entry: true },
            });
        });

        it("rejects an address with no user, so the adapter cannot create one", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            await expect(signInAs("stranger@example.com")).resolves.toBe(false);
        });

        it("rejects a member with an open-ended blacklist entry", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                blacklist_entry: { reason: "test", expires_at: null },
            } as any);

            await expect(signInAs("blacklisted@example.com")).resolves.toBe(false);
        });

        it("rejects a member whose blacklist entry has not expired yet", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                blacklist_entry: { reason: "test", expires_at: dayjs.utc().add(1, "day").toDate() },
            } as any);

            await expect(signInAs("blacklisted@example.com")).resolves.toBe(false);
        });

        it("allows a member whose blacklist entry has expired", async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                blacklist_entry: {
                    reason: "test",
                    expires_at: dayjs.utc().subtract(1, "day").toDate(),
                },
            } as any);

            await expect(signInAs("formerly-blacklisted@example.com")).resolves.toBe(true);
        });

        it("rejects a user without an email without querying the database", async () => {
            await expect(signInAs(undefined)).resolves.toBe(false);
            expect(prisma.user.findUnique).not.toHaveBeenCalled();
        });

        it("propagates lookup failures so Auth.js denies access", async () => {
            vi.mocked(prisma.user.findUnique).mockRejectedValue(new Error("db down"));

            await expect(signInAs("member@example.com")).rejects.toThrowError("db down");
        });
    });

    describe("login-otp credentials provider", () => {
        const redeemedUser = {
            id: "user-1",
            email: "member@example.com",
            status: UserStatus.validated,
            role: UserRole.member,
            user_membership: null,
        };

        const loadAuthorize = async () => {
            process.env.EMAIL = "test@example.com";
            const options = await loadAuthModule();
            const provider = options.providers.find((p) => p.options?.id === "login-otp");
            if (!provider?.options) throw new Error("login-otp provider not configured");
            return { options, authorize: provider.options.authorize };
        };

        it.each([
            ["no credentials", {}],
            ["an invalid email", { email: "not-an-email", code: "ABCD-EFGH" }],
            ["a code that is too short", { email: "member@example.com", code: "ABCD-EFG" }],
            [
                "a code padded beyond the length limit",
                { email: "member@example.com", code: `${" ".repeat(9)}ABCD-EFGH` },
            ],
            [
                "a code with characters outside the alphabet",
                { email: "member@example.com", code: "ABCD-EFG1" },
            ],
            ["a non-string code", { email: "member@example.com", code: 12345678 }],
        ])("returns null without checking any code for %s", async (_, credentials) => {
            const { authorize } = await loadAuthorize();

            await expect(authorize(credentials)).resolves.toBeNull();
            expect(redeemLoginOtpMock).not.toHaveBeenCalled();
        });

        it("normalises the email and code before redeeming", async () => {
            redeemLoginOtpMock.mockResolvedValue(redeemedUser);
            const { authorize } = await loadAuthorize();

            await authorize({ email: "Member@Example.com", code: " abcd efgh " });

            expect(redeemLoginOtpMock).toHaveBeenCalledWith("member@example.com", "ABCD-EFGH");
        });

        it("returns the redeemed user, or null when the code is rejected", async () => {
            const { authorize } = await loadAuthorize();

            redeemLoginOtpMock.mockResolvedValueOnce(redeemedUser);
            await expect(
                authorize({ email: "member@example.com", code: "ABCD-EFGH" }),
            ).resolves.toEqual(redeemedUser);

            redeemLoginOtpMock.mockResolvedValueOnce(null);
            await expect(
                authorize({ email: "member@example.com", code: "ABCD-EFGH" }),
            ).resolves.toBeNull();
        });

        it("returns a user that passes the signIn callback", async () => {
            redeemLoginOtpMock.mockResolvedValue(redeemedUser);
            vi.mocked(prisma.user.findUnique).mockResolvedValue({ blacklist_entry: null } as any);
            const { options, authorize } = await loadAuthorize();

            const user = (await authorize({
                email: "member@example.com",
                code: "ABCD-EFGH",
            })) as Partial<User>;

            await expect(options.callbacks.signIn({ user })).resolves.toBe(true);
        });
    });

    describe("signIn event", () => {
        it("cancels outstanding codes when the magic link is used", async () => {
            process.env.EMAIL = "test@example.com";
            const options = await loadAuthModule();

            await options.events.signIn({ user: { id: "user-1" }, account: { provider: "email" } });

            expect(deleteLoginOtpMock).toHaveBeenCalledWith("user-1");
        });

        it("leaves codes alone for code sign-ins, which use up the code themselves", async () => {
            process.env.EMAIL = "test@example.com";
            const options = await loadAuthModule();

            await options.events.signIn({
                user: { id: "user-1" },
                account: { provider: "login-otp" },
            });

            expect(deleteLoginOtpMock).not.toHaveBeenCalled();
        });
    });

    it("jwt callback adds user fields to the token", async () => {
        process.env.EMAIL = "test@example.com";
        const user: User = {
            id: "user-1",
            status: UserStatus.validated,
            role: UserRole.admin,
            user_membership: {
                id: "membership-1",
                user_id: "user-1",
                membership_id: "membership-basic",
                expires_at: dayjs.utc().add(1, "month").toDate(),
                subscription_token: null,
                payeeRef: null,
            },
        } as User;

        vi.mocked(prisma.user.findUnique).mockResolvedValue(user as any);
        const options = await loadAuthModule();

        const token: JWT = {} as JWT;

        const result = await options.callbacks.jwt({ token, user });

        expect(result).toStrictEqual(user);
    });

    it("jwt callback leaves token untouched when no user or token id is provided", async () => {
        process.env.EMAIL = "test@example.com";
        const options = await loadAuthModule();

        const token = { existing: "value" } as JWT & { existing: string };
        const result = await options.callbacks.jwt({ token, user: null });

        expect(result).toEqual({ existing: "value" });
    });

    it("jwt callback does not rehydrate claims when user is not provided", async () => {
        process.env.EMAIL = "test@example.com";
        const options = await loadAuthModule();

        const token = {
            sub: "user-1",
            status: UserStatus.pending,
            role: UserRole.member,
        } as unknown as JWT;

        const result = await options.callbacks.jwt({ token, user: null });

        expect(result.id).toBeUndefined();
        expect(result.status).toBe(UserStatus.pending);
        expect(result.role).toBe(UserRole.member);
        expect(result.user_membership).toBeUndefined();
        expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it("jwt callback leaves token unchanged when resolved user id is missing", async () => {
        process.env.EMAIL = "test@example.com";
        const token: JWT = {} as JWT;
        const user = {
            id: undefined,
            status: UserStatus.validated,
            role: UserRole.member,
            user_membership: null,
        } as unknown as User;
        const options = await loadAuthModule();

        const result = await options.callbacks.jwt({ token, user });

        expect((result as JWT & { id?: string }).id).toBeUndefined();
        expect(result.status).toBeUndefined();
        expect(result.role).toBeUndefined();
        expect(result.user_membership).toBeUndefined();
    });

    it("session callback maps token fields onto session.user", async () => {
        process.env.EMAIL = "test@example.com";

        const session = { user: {} } as Session;
        const expiresAt = dayjs.utc().add(1, "month").toDate();
        const token: JWT = {
            id: "user-1",
            status: UserStatus.validated,
            role: UserRole.member,
            user_membership: {
                id: "membership-1",
                user_id: "user-1",
                membership_id: "membership-basic",
                expires_at: expiresAt,
                subscription_token: null,
                payeeRef: null,
            },
        } as JWT;

        const options = await loadAuthModule();

        const result = await options.callbacks.session({ session, token });

        expect(result.user).toEqual(token);
        expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it("session callback leaves fields unset when token has none", async () => {
        process.env.EMAIL = "test@example.com";
        const options = await loadAuthModule();

        const session = { user: {} } as Session;
        const token = {} as JWT;

        const result = await options.callbacks.session({ session, token });

        expect(result.user).toEqual({});
    });
});
