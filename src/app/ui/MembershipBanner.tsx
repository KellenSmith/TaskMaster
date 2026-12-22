"use client";

import { Alert, AlertColor, Button, IconButton, Stack } from "@mui/material";
import { Close } from "@mui/icons-material";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import GlobalConstants from "../GlobalConstants";
import { useUserContext } from "../context/UserContext";
import { useMembershipState } from "../context/use-membership-state";
import { MembershipState } from "../lib/membership/membership-utils";
import LanguageTranslations from "../lib/membership/LanguageTranslations";
import RenewMembershipButton from "./RenewMembershipButton";
import { formatUtcDateToTimezone } from "./utils";
import { dateOnlyDisplayFormat } from "../context/LocalizationContext";

// Pages where the banner would get in the way of what the user is already doing
const HIDDEN_PATHS = [GlobalConstants.ORDER, GlobalConstants.APPLY, GlobalConstants.LOGIN].map(
    (path) => `/${path}`,
);

// Matches whole segments, so "/order" doesn't also match "/orders"
const isPathWithin = (pathname: string | null, path: string) =>
    pathname === path || !!pathname?.startsWith(`${path}/`);

const PROFILE_PATH = `/${GlobalConstants.PROFILE}`;
const SHOP_PATH = `/${GlobalConstants.SHOP}`;

export const getDismissalKey = (expiresAt: Date | string | null | undefined) =>
    `membership-banner-dismissed:${expiresAt ? new Date(expiresAt).toISOString() : "none"}`;

// Warns before a membership lapses, explains a lapsed one and nudges approved applicants to pay.
// Renders nothing for active, anonymous and blacklisted users.
const MembershipBanner = () => {
    const { language } = useUserContext();
    const { state, daysLeft, user } = useMembershipState();
    const pathname = usePathname();
    // Set by ProtectedPage when it bounces a lapsed member here
    const membershipRequired =
        useSearchParams()?.get(GlobalConstants.MEMBERSHIP_REQUIRED) === "true";
    // Start dismissed so nothing flashes before sessionStorage has been read
    const [dismissed, setDismissed] = useState(true);

    // Keyed on the expiry date so the banner comes back for the next membership period
    const dismissalKey = getDismissalKey(user?.user_membership?.expires_at);
    useEffect(() => {
        setDismissed(sessionStorage.getItem(dismissalKey) === "true");
    }, [dismissalKey]);

    const dismiss = () => {
        sessionStorage.setItem(dismissalKey, "true");
        setDismissed(true);
    };

    if (HIDDEN_PATHS.some((path) => isPathWithin(pathname, path))) return null;

    let severity: AlertColor;
    let message: string;
    let action: ReactNode;
    let dismissible: boolean;

    // Memberships expire on a day, so the time of day is noise here
    const expiresAt = user?.user_membership
        ? formatUtcDateToTimezone(user.user_membership.expires_at, dateOnlyDisplayFormat)
        : "";

    // The shop already lists the memberships to buy
    const renewAction = isPathWithin(pathname, SHOP_PATH) ? null : (
        <RenewMembershipButton state={state} size="small" />
    );

    switch (state) {
        case MembershipState.expiringSoon:
            severity = "warning";
            message = LanguageTranslations.bannerExpiringSoon[language](daysLeft ?? 0, expiresAt);
            action = renewAction;
            dismissible = true;
            break;
        case MembershipState.expired:
            severity = "error";
            message = LanguageTranslations.bannerExpired[language](expiresAt);
            action = renewAction;
            dismissible = false;
            break;
        case MembershipState.awaitingPayment:
            severity = "info";
            message = LanguageTranslations.bannerAwaitingPayment[language];
            action = renewAction;
            dismissible = false;
            break;
        case MembershipState.awaitingValidation:
            severity = "info";
            message = LanguageTranslations.bannerAwaitingValidation[language];
            action = pathname?.startsWith(PROFILE_PATH) ? null : (
                <Button component={Link} href={PROFILE_PATH} size="small" color="inherit">
                    {LanguageTranslations.viewStatus[language]}
                </Button>
            );
            dismissible = true;
            break;
        default:
            // active, anonymous, blacklisted
            return null;
    }

    // A redirected user always gets the explanation, even if they dismissed the banner earlier
    if (dismissible && dismissed && !membershipRequired) return null;

    if (membershipRequired)
        message = `${LanguageTranslations.bannerMembershipRequired[language]} ${message}`;

    return (
        <Alert
            severity={severity}
            sx={{ borderRadius: 0, alignItems: "center" }}
            action={
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    {action}
                    {dismissible && (
                        <IconButton
                            size="small"
                            color="inherit"
                            aria-label={LanguageTranslations.dismiss[language]}
                            onClick={dismiss}
                        >
                            <Close fontSize="small" />
                        </IconButton>
                    )}
                </Stack>
            }
        >
            {message}
        </Alert>
    );
};

export default MembershipBanner;
