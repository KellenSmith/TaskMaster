"use client";

import { Button } from "@mui/material";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import GlobalConstants from "../GlobalConstants";
import { Banner, useNotificationContext } from "../context/NotificationContext";
import { useUserContext } from "../context/UserContext";
import { useMembershipState } from "../context/use-membership-state";
import { MembershipState } from "../lib/membership/membership-utils";
import LanguageTranslations from "../lib/membership/LanguageTranslations";
import RenewMembershipButton from "./RenewMembershipButton";
import { formatUtcDateToTimezone } from "./utils";
import { dateOnlyDisplayFormat } from "../lib/localization/date-constants";

// Pages where the banner would get in the way of what the user is already doing
const HIDDEN_PATHS = [GlobalConstants.ORDER, GlobalConstants.APPLY, GlobalConstants.LOGIN].map(
    (path) => `/${path}`,
);

// Matches whole segments, so "/order" doesn't also match "/orders"
const isPathWithin = (pathname: string | null, path: string) =>
    pathname === path || !!pathname?.startsWith(`${path}/`);

const BANNER_ID = "membership";
const PROFILE_PATH = `/${GlobalConstants.PROFILE}`;
const SHOP_PATH = `/${GlobalConstants.SHOP}`;

export const getDismissalKey = (expiresAt: Date | string | null | undefined) =>
    `membership-banner-dismissed:${expiresAt ? new Date(expiresAt).toISOString() : "none"}`;

// Warns before a membership lapses, explains a lapsed one and nudges approved applicants to pay.
// Only decides what to say; NotificationBanners renders it.
const MembershipBanner = () => {
    const { language } = useUserContext();
    const { showBanner, removeBanner } = useNotificationContext();
    const { state, daysLeft, user } = useMembershipState();
    const pathname = usePathname();
    // Set by ProtectedPage when it bounces a lapsed member here
    const membershipRequired =
        useSearchParams()?.get(GlobalConstants.MEMBERSHIP_REQUIRED) === "true";
    // Keyed on the expiry date so the banner comes back for the next membership period
    const dismissalKey = getDismissalKey(user?.user_membership?.expires_at);
    // Memberships expire on a day, so the time of day is noise here
    const expiresAt = user?.user_membership
        ? formatUtcDateToTimezone(user.user_membership.expires_at, dateOnlyDisplayFormat)
        : "";
    const isHidden = HIDDEN_PATHS.some((path) => isPathWithin(pathname, path));
    const isOnProfile = isPathWithin(pathname, PROFILE_PATH);
    const isInShop = isPathWithin(pathname, SHOP_PATH);

    useEffect(() => {
        const getBanner = (): (Omit<Banner, "id"> & { dismissible: boolean }) | null => {
            // The shop already lists the memberships to buy
            const renewAction = isInShop ? null : (
                <RenewMembershipButton state={state} size="small" />
            );
            switch (state) {
                case MembershipState.expiringSoon:
                    return {
                        severity: "warning",
                        message: LanguageTranslations.bannerExpiringSoon[language](
                            daysLeft ?? 0,
                            expiresAt,
                        ),
                        action: renewAction,
                        dismissible: true,
                    };
                case MembershipState.expired:
                    return {
                        severity: "error",
                        message: LanguageTranslations.bannerExpired[language](expiresAt),
                        action: renewAction,
                        dismissible: false,
                    };
                case MembershipState.awaitingPayment:
                    return {
                        severity: "info",
                        message: LanguageTranslations.bannerAwaitingPayment[language],
                        action: renewAction,
                        dismissible: false,
                    };
                case MembershipState.awaitingValidation:
                    return {
                        severity: "info",
                        message: LanguageTranslations.bannerAwaitingValidation[language],
                        action: isOnProfile ? null : (
                            <Button
                                component={Link}
                                href={PROFILE_PATH}
                                size="small"
                                color="inherit"
                            >
                                {LanguageTranslations.viewStatus[language]}
                            </Button>
                        ),
                        dismissible: true,
                    };
                default:
                    // active, anonymous, blacklisted
                    return null;
            }
        };

        const content = isHidden ? null : getBanner();
        if (!content) return;

        const { dismissible, message, ...banner } = content;
        const isDismissed = dismissible && sessionStorage.getItem(dismissalKey) === "true";
        // A redirected user always gets the explanation, even if they dismissed the banner earlier
        if (isDismissed && !membershipRequired) return;

        showBanner({
            ...banner,
            id: BANNER_ID,
            message: membershipRequired
                ? `${LanguageTranslations.bannerMembershipRequired[language]} ${message}`
                : message,
            onDismiss: dismissible ? () => sessionStorage.setItem(dismissalKey, "true") : undefined,
        });
        return () => removeBanner(BANNER_ID);
    }, [
        state,
        daysLeft,
        expiresAt,
        dismissalKey,
        language,
        membershipRequired,
        isHidden,
        isOnProfile,
        isInShop,
        showBanner,
        removeBanner,
    ]);

    return null;
};

export default MembershipBanner;
