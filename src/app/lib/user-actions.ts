"use server";

import { prisma, TransactionClient } from "../../prisma/prisma-client";
import GlobalConstants from "../GlobalConstants";
import { revalidateTag } from "next/cache";
import {
    BlacklistEntryCreateSchema,
    LoginSchema,
    LoginWithOtpSchema,
    MembershipApplicationSchema,
    UserCreateSchema,
    UserUpdateSchema,
    UuidSchema,
} from "./zod-schemas";
import { sendMail } from "./mail-service/mail-service";
import { signIn, signOut } from "./auth/auth";
import { AuthError } from "next-auth";
import { getOrganizationSettings } from "./organization-settings-helpers";
import { getRelativeUrl, isMemberBlacklisted, isUserAdmin, serverRedirect } from "./utils";
import { getMembershipProduct } from "./user-membership-helpers";
import { createElement } from "react";
import MembershipApplicationTemplate from "./mail-service/mail-templates/MembershipApplicationTemplate";
import MailTemplate from "./mail-service/mail-templates/MailTemplate";
import { getPostLoginRoute } from "./auth/auth-utils";
import { UserRole, UserStatus } from "../../prisma/generated/enums";
import { Prisma } from "../../prisma/generated/client";
import LanguageTranslations from "./LanguageTranslations";
import { getLoggedInUser, getUserCacheTag, getUserLanguage } from "./user-helpers";
import { getUniqueConstraintFields, prismaErrorCodes } from "../../prisma/prisma-error-codes";
import { connection } from "next/server";
import dayjs from "dayjs";

export const createUser = async (formData: FormData): Promise<void> => {
    // Allow all users to create new accounts (submit membership applications) - no need to check for admin privileges here

    // Revalidate input with zod schema - don't trust the client
    const validatedData = UserCreateSchema.parse(Object.fromEntries(formData.entries()));

    // If this user is the first user, make them an admin and validate their membership
    const userCount = await prisma.user.count();

    const { skill_badges: skill_badge_ids, ...userData } = validatedData;
    await connection();
    await prisma.$transaction(async (tx: TransactionClient) => {
        const newUser = await tx.user.create({
            data: {
                ...userData,
                ...(skill_badge_ids && {
                    skill_badges: {
                        createMany: {
                            data: skill_badge_ids.map((badgeId) => ({
                                skill_badge_id: badgeId,
                            })),
                        },
                    },
                }),
            },
        });
        if (userCount === 0) {
            const membershipProduct = await getMembershipProduct();
            await tx.user.update({
                where: { id: newUser.id },
                data: {
                    status: UserStatus.validated,
                    role: UserRole.admin,
                    user_membership: {
                        create: {
                            membership_id: membershipProduct.id,
                            expires_at: dayjs
                                .utc()
                                .add(membershipProduct.membership!.duration, "d")
                                .toDate(),
                        },
                    },
                },
            });
        }
        revalidateTag(GlobalConstants.USER, "max");
        revalidateTag(await getUserCacheTag(newUser.id), "max");
    });
};

export const submitMemberApplication = async (formData: FormData): Promise<string | undefined> => {
    // Revalidate input with zod schema - don't trust the client
    const validatedData = MembershipApplicationSchema.parse(Object.fromEntries(formData.entries()));

    const blacklistedUser = await prisma.user.findUnique({
        where: {
            email: validatedData.email,
        },
        include: {
            blacklist_entry: true,
        },
    });
    if (blacklistedUser && isMemberBlacklisted(blacklistedUser))
        throw new Error(
            `Blacklisted user ${blacklistedUser.nickname} with email ${blacklistedUser.email} tried to submit an application.`,
        );

    const organizationSettings = await getOrganizationSettings();
    const language = await getUserLanguage();

    // Don't allow submitting an application if a message is prompted but not provided
    if (organizationSettings?.member_application_prompt && !validatedData.member_application_prompt)
        return LanguageTranslations.motivationRequired[language];

    const userFieldValues = UserCreateSchema.parse(validatedData);

    try {
        await createUser(formData);
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            if (error.code === prismaErrorCodes.uniqueConstraintViolation) {
                const fields = getUniqueConstraintFields(error.meta);
                if (fields.includes(GlobalConstants.EMAIL)) {
                    // Log in (send login link) instead of showing a duplicate email error message
                    await login(formData);
                    return;
                }
                if (fields.includes(GlobalConstants.NICKNAME))
                    return LanguageTranslations.nicknameAlreadyExists[language];
            }
        }
        throw error;
    }

    await signIn("email", {
        email: userFieldValues.email,
        redirect: false,
        callback: getRelativeUrl([GlobalConstants.APPLY]),
        redirectTo: getRelativeUrl([GlobalConstants.PROFILE]),
    });

    // Send membership application to organization email
    try {
        const mailContent = createElement(MembershipApplicationTemplate, {
            parsedFieldValues: validatedData,
        });

        await sendMail(
            [process.env.EMAIL as string],
            `New membership application received`,
            mailContent,
            userFieldValues.email,
        );
    } catch (error) {
        console.error(error);
        // Submit the membership application despite failed notification
    }

    revalidateTag(GlobalConstants.USER, "max");
};

export const updateUser = async (userId: string, formData: FormData): Promise<undefined> => {
    // Validate user ID format
    const validatedUserId = UuidSchema.parse(userId);
    // Only allow users to update their own profile unless they are admins
    const loggedInUser = await getLoggedInUser();
    if (!isUserAdmin(loggedInUser) || loggedInUser?.id === validatedUserId)
        throw new Error("Unauthorized");

    // Revalidate input with zod schema - don't trust the client
    const validatedData = UserUpdateSchema.parse(Object.fromEntries(formData.entries()));

    const { skill_badges: skill_badge_ids, ...userData } = validatedData;
    await connection();
    await prisma.$transaction(async (tx: TransactionClient) => {
        await tx.user.update({
            where: {
                id: validatedUserId,
            },
            data: userData,
        });
        // Update skill badges
        if (skill_badge_ids && skill_badge_ids.length > 0) {
            await tx.userSkillBadge.deleteMany({
                where: {
                    user_id: validatedUserId,
                },
            });
            await tx.userSkillBadge.createMany({
                data: skill_badge_ids.map((badgeId) => ({
                    user_id: validatedUserId,
                    skill_badge_id: badgeId,
                })),
            });
        }
    });

    revalidateTag(GlobalConstants.USER, "max");
    revalidateTag(await getUserCacheTag(validatedUserId), "max");
};

export const deleteUser = async (userId: string): Promise<void> => {
    const validatedUserId = UuidSchema.parse(userId);
    // Only allow users to delete their own profile unless they are admins
    const loggedInUser = await getLoggedInUser();
    if (!isUserAdmin(loggedInUser) && loggedInUser?.id !== validatedUserId)
        throw new Error("Unauthorized");

    const admins = await prisma.user.findMany({
        where: {
            role: UserRole.admin,
        },
    });

    if (admins.length <= 1) {
        if (admins[0].id === validatedUserId) {
            throw new Error("You are the last admin standing. Find an heir before leaving.");
        }
    }

    await prisma.user.delete({
        where: {
            id: validatedUserId,
        } as unknown as Prisma.UserWhereUniqueInput,
    });

    // TODO: Check revalidation tags for all caches
    revalidateTag(GlobalConstants.USER, "max");
    revalidateTag(await getUserCacheTag(validatedUserId), "max");
    revalidateTag(GlobalConstants.USER_MEMBERSHIP, "max");
    revalidateTag(GlobalConstants.PARTICIPANT_USERS, "max");
    revalidateTag(GlobalConstants.EVENT, "max");
};

export const upsertUserBlacklistEntry = async (userId: string, formData: FormData) => {
    const loggedInUser = await getLoggedInUser();
    if (!isUserAdmin(loggedInUser)) throw new Error("Unauthorized");

    const parsedUserId = UuidSchema.parse(userId);
    const parsedBlacklistEntryData = BlacklistEntryCreateSchema.parse(
        Object.fromEntries(formData.entries()),
    );

    await prisma.blacklistEntry.upsert({
        where: {
            user_id: parsedUserId,
        },
        create: {
            user_id: parsedUserId,
            created_by_id: loggedInUser!.id,
            reason: parsedBlacklistEntryData.reason,
            expires_at: parsedBlacklistEntryData.expires_at || null,
        },
        update: {
            created_by_id: loggedInUser!.id,
            reason: parsedBlacklistEntryData.reason,
            expires_at: parsedBlacklistEntryData.expires_at || null,
        },
    });

    revalidateTag(GlobalConstants.USER, "max");
    revalidateTag(await getUserCacheTag(parsedUserId), "max");
};

export const deleteUserBlacklistEntry = async (userId: string) => {
    const loggedInUser = await getLoggedInUser();
    if (!isUserAdmin(loggedInUser)) throw new Error("Unauthorized");

    const parsedUserId = UuidSchema.parse(userId);

    await prisma.blacklistEntry.delete({
        where: {
            user_id: parsedUserId,
        },
    });

    revalidateTag(GlobalConstants.USER, "max");
    revalidateTag(await getUserCacheTag(parsedUserId), "max");
};

export const login = async (formData: FormData): Promise<string | undefined> => {
    // Revalidate input with zod schema - don't trust the client
    const validatedData = LoginSchema.parse(Object.fromEntries(formData.entries()));

    // Only let existing members log in from this route
    try {
        const existingUser = await prisma.user.findUniqueOrThrow({
            where: { email: validatedData.email },
            include: { user_membership: true, blacklist_entry: true },
        });
        if (isMemberBlacklisted(existingUser))
            throw new Error(
                `Blacklisted user ${existingUser.nickname} - ${existingUser.id} tried to log in.`,
            );
        await signIn("email", {
            email: existingUser.email,
            callback: getRelativeUrl([GlobalConstants.LOGIN]),
            redirectTo: getRelativeUrl([getPostLoginRoute(existingUser)]),
            redirect: false,
        });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            if (error.code === prismaErrorCodes.resultNotFound) {
                const language = await getUserLanguage();
                // Don't reveal whether the email exists for security, just show a generic message
                return LanguageTranslations.failedLogin[language];
            }
        }
        throw error;
    }
};

export const loginWithOtp = async (formData: FormData): Promise<string | undefined> => {
    // Revalidate input with zod schema - don't trust the client
    const validatedData = LoginWithOtpSchema.parse(Object.fromEntries(formData.entries()));

    try {
        await signIn(GlobalConstants.LOGIN_OTP, { ...validatedData, redirect: false });
    } catch (error) {
        // A wrong, expired or used-up code, or a member who may no longer sign in
        if (
            error instanceof AuthError &&
            ["CredentialsSignin", "AccessDenied"].includes(error.type)
        ) {
            const language = await getUserLanguage();
            return LanguageTranslations.loginOtpRejected[language];
        }
        throw error;
    }
    // The login page sends the member on to their landing page
    serverRedirect([GlobalConstants.LOGIN]);
};

export const logOut = async (): Promise<void> => {
    await signOut({ redirectTo: getRelativeUrl([GlobalConstants.HOME]), redirect: true });
};

export const validateUserMembership = async (userId: string): Promise<void> => {
    const loggedInUser = await getLoggedInUser();
    if (!isUserAdmin(loggedInUser)) throw new Error("Unauthorized");

    // Validate user ID format
    const validatedUserId = UuidSchema.parse(userId);

    await connection();
    await prisma.$transaction(async (tx: TransactionClient) => {
        const validatedUser = await tx.user.update({
            where: { id: validatedUserId },
            data: { status: UserStatus.validated },
        });

        // Notify the new member of their validated status
        const mailContent = createElement(MailTemplate, {
            html: `Your membership has been validated. Log in again to use your new permissions and access member features.`,
        });
        await sendMail([validatedUser.email], `Your membership has been validated`, mailContent);
    });

    revalidateTag(GlobalConstants.USER, "max");
    revalidateTag(await getUserCacheTag(validatedUserId), "max");
};
