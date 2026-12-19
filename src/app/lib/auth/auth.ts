import NextAuth from "next-auth";
import type { Session, User } from "next-auth";
import type { JWT } from "@auth/core/jwt";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "../../../prisma/prisma-client";
import { sendMail } from "../mail-service/mail-service";
import "./auth-types";
import { createElement } from "react";
import SignInEmailTemplate from "../mail-service/mail-templates/SignInEmailTemplate";
import { UserRole, UserStatus } from "../../../prisma/generated/enums";
import { cancelSignInCodes, issueSignInCode, redeemSignInCode } from "../sign-in-code-helpers";
import { isMemberBlacklisted } from "../utils";
import { SignInWithCodeSchema } from "../zod-schemas";
import GlobalConstants from "../../GlobalConstants";

const EMAIL_FROM = process.env.EMAIL;
if (!EMAIL_FROM) {
    throw new Error("EMAIL is not set");
}

export const { handlers, auth, signIn, signOut } = NextAuth({
    adapter: PrismaAdapter(prisma),
    providers: [
        {
            id: "email",
            type: "email",
            name: "Email",
            server: "", // Not used since we handle sending ourselves
            from: process.env.EMAIL as string,
            sendVerificationRequest: async ({
                identifier: email,
                url,
            }: {
                identifier: string;
                url: string;
            }) => {
                // Issued here rather than in the login action because every sign-in email
                // goes through this function, including ones requested directly through
                // Auth.js's own sign-in endpoint. So the per-account rate limit always
                // applies: a SignInRateLimitError propagates and no email is sent.
                const code = await issueSignInCode(email);
                try {
                    const mailContent = createElement(SignInEmailTemplate, {
                        email,
                        url,
                        code,
                    });
                    await sendMail(
                        [email],
                        `Sign in to ${process.env.NEXT_PUBLIC_ORG_NAME as string}`,
                        mailContent,
                    );
                } catch (error) {
                    console.error("Failed to send sign-in email:", error);
                    throw new Error("Failed to send verification email", { cause: error });
                }
            },
        },
        // Sign in on the device that requested the email, by typing the code from it
        Credentials({
            id: GlobalConstants.EMAIL_CODE,
            name: "Email code",
            credentials: {
                email: { label: "Email", type: "email" },
                code: { label: "Code", type: "text" },
            },
            authorize: async (credentials) => {
                // Revalidate input with zod schema - don't trust the client
                const parsed = SignInWithCodeSchema.safeParse(credentials);
                if (!parsed.success) return null;
                // Returns the user including `email`, which the signIn callback requires
                return redeemSignInCode(parsed.data.email, parsed.data.code);
            },
        }),
    ],
    events: {
        // One email, one sign-in: using the magic link cancels the code from the same email.
        // (Redeeming the code removes the magic link, see redeemSignInCode.)
        async signIn({ user, account }) {
            if (account?.provider === "email" && user.id) await cancelSignInCodes(user.id);
        },
    },
    session: { strategy: "jwt" },
    callbacks: {
        // Only existing, non-blacklisted members may sign in. The `login` and
        // `submitMemberApplication` actions check this too, but Auth.js's own
        // POST /api/auth/signin/email can be called directly with a CSRF token from
        // /api/auth/csrf. Without this check it would mail a link to any address, and the
        // adapter would create a brand-new user when the link is opened, skipping the
        // application flow and the blacklist. Auth.js runs this both before sending the link
        // and when it is redeemed, so a member blacklisted in between is also refused.
        // The apply flow creates the user before calling signIn("email"), so it passes.
        // Rejections (including a failed lookup) redirect to the error page with ?error=AccessDenied.
        async signIn({ user }) {
            if (!user.email) return false;
            const existingUser = await prisma.user.findUnique({
                where: { email: user.email },
                select: { blacklist_entry: true },
            });
            return !!existingUser && !isMemberBlacklisted(existingUser);
        },
        async jwt({ token, user }: { token: JWT; user?: User | null }) {
            // Hydrate token once at login. For subsequent requests, keep token as-is
            // to avoid repeated database reads.
            if (!user?.id) return token;

            token.id = user.id;
            token.status = user.status;
            token.role = user.role;
            token.user_membership = user.user_membership;

            return token;
        },
        async session({ session, token }: { session: Session; token: JWT }) {
            // Build session from token only to avoid per-request DB operations.
            if (!token.id || !token.status || !token.role) return session;

            session.user.id = token.id;
            session.user.status = token.status as UserStatus;
            session.user.role = token.role as UserRole;
            session.user.user_membership = token.user_membership ?? null;

            return session;
        },
    },
    pages: {
        // Failed sign-ins land on our login page (/login?error=<type>) instead of Auth.js's
        // default error page, so the member can request a new email there. Used links are
        // more common now, since redeeming the code from the same email cancels its link.
        error: `/${GlobalConstants.LOGIN}`,
    },
});
