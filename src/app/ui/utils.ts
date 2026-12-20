import dayjs, { Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";
import tz from "dayjs/plugin/timezone";
import { Language } from "../../prisma/generated/enums";
import { Prisma } from "../../prisma/generated/client";
import { dateDisplayFormat, localTimeZone } from "../lib/localization/date-constants";

// Ensure all date formatting uses UTC to avoid environment-specific timezone shifts
dayjs.extend(utc);
dayjs.extend(tz);

export const formatUtcDateToTimezone = (
    date: string | Date | Dayjs,
    format: string = dateDisplayFormat,
): string => dayjs.tz(dayjs.utc(date), localTimeZone).format(format);
export const formatPrice = (price: number): number => price / 100;

export const openResourceInNewTab = (resourceUrl: string) => {
    const newWindow = window.open(resourceUrl, "_blank", "noopener,noreferrer");
    // Prevent reverse tabnabbing
    if (newWindow) newWindow.opener = null;
};

export const allowRedirectException = (error: unknown) => {
    const hasDigest = error && typeof error === "object" && error !== null && "digest" in error;
    if (hasDigest && (error as Error & { digest: string }).digest.startsWith("NEXT_REDIRECT")) {
        throw error;
    }
};

export const getPrivacyPolicyUrl = (
    organizationSettings: Prisma.OrganizationSettingsGetPayload<true>,
    language: Language,
) => {
    if (language === Language.english)
        return (
            organizationSettings.privacy_policy_english_url ||
            "documents/privacy-policy-english.pdf"
        );
    if (language === Language.swedish)
        return (
            organizationSettings.privacy_policy_swedish_url ||
            "documents/privacy-policy-swedish.pdf"
        );
};

export const getTermsOfMembershipUrl = (
    organizationSettings: Prisma.OrganizationSettingsGetPayload<true>,
    language: Language,
): string | null => {
    if (language === Language.english) return organizationSettings.terms_of_membership_english_url;
    if (language === Language.swedish) return organizationSettings.terms_of_membership_swedish_url;
    return null;
};

export const getTermsOfPurchaseUrl = (
    organizationSettings: Prisma.OrganizationSettingsGetPayload<true>,
    language: Language,
) => {
    if (language === Language.english)
        return (
            organizationSettings.terms_of_purchase_english_url ||
            "documents/terms-of-purchase-english.pdf"
        );
    if (language === Language.swedish)
        return (
            organizationSettings.terms_of_purchase_swedish_url ||
            "documents/terms-of-purchase-swedish.pdf"
        );
};

export const userHasSkillBadge = (
    user: Prisma.UserGetPayload<{
        select: { skill_badges: true };
    }> | null,
    skillBadgeId: string,
): boolean => {
    if (!user) return false;
    return user.skill_badges.some((userBadge) => userBadge.skill_badge_id === skillBadgeId);
};

/* export const userHasActiveMembershipSubscription = (
    user: Prisma.UserGetPayload<{
        select: { user_membership: true };
    }>,
) => {
    const subscriptionToken = user.user_membership?.subscription_token as SubscriptionToken;
    const expiryDate = dayjs.utc(subscriptionToken?.expiryDate, "MM/YYYY");
    return expiryDate.isValid() && expiryDate.isAfter(dayjs.utc());
}; */

export const isUserQualifiedForTask = (
    user: Prisma.UserGetPayload<{
        select: { skill_badges: true };
    }>,
    requiredTaskSkillBadges: Prisma.TaskSkillBadgeGetPayload<true>[],
) =>
    requiredTaskSkillBadges.every((taskSkillBadge) =>
        userHasSkillBadge(user, taskSkillBadge.skill_badge_id),
    );

export interface MailResult {
    accepted: number;
    rejected: number;
    fallbackJobId?: string; // Set when rate limiting triggers fallback
}
