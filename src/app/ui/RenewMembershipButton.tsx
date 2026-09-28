"use client";

import { Button, ButtonProps, IconButton, Tooltip } from "@mui/material";
import { ReactNode, useTransition } from "react";
import { useRouter } from "next/navigation";
import GlobalConstants from "../GlobalConstants";
import { clientRedirect } from "../lib/utils";
import { startMembershipRenewal } from "../lib/membership-actions";
import { allowRedirectException } from "./utils";
import { useNotificationContext } from "../context/NotificationContext";
import { useUserContext } from "../context/UserContext";
import { useMembershipProductsContext } from "../context/MembershipProductsContext";
import LanguageTranslations from "../lib/membership/LanguageTranslations";
import { MembershipState, MembershipStateType } from "../lib/membership/membership-utils";

interface RenewMembershipButtonProps extends ButtonProps {
    state: MembershipStateType;
    /** Renders a compact icon button instead, with the label as its accessible name */
    icon?: ReactNode;
}

// Straight to checkout with a single membership product. With several, the shop shows the choice.
const RenewMembershipButton = ({ state, icon, ...buttonProps }: RenewMembershipButtonProps) => {
    const { language } = useUserContext();
    const { membershipProductsPromise } = useMembershipProductsContext();
    const { addNotification } = useNotificationContext();
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const label =
        state === MembershipState.awaitingPayment
            ? LanguageTranslations.activateMembership[language]
            : LanguageTranslations.renewMembership[language];

    const renew = () =>
        startTransition(async () => {
            let errorMsg: string | undefined;
            try {
                const products = await membershipProductsPromise;
                if (products.length > 1) return clientRedirect(router, [GlobalConstants.SHOP]);
                errorMsg = await startMembershipRenewal();
                if (!errorMsg) return;
            } catch (error) {
                allowRedirectException(error); // rethrows NEXT_REDIRECT
                errorMsg = LanguageTranslations.failedStartRenewal[language];
            }
            addNotification(errorMsg, "error");
        });

    if (icon)
        return (
            // Tooltips do not fire on touch, so the aria-label is the real accessible name
            <Tooltip title={label}>
                <span>
                    <IconButton
                        color="warning"
                        aria-label={label}
                        disabled={isPending}
                        onClick={renew}
                    >
                        {icon}
                    </IconButton>
                </span>
            </Tooltip>
        );

    return (
        <Button
            variant="contained"
            color="warning"
            disabled={isPending}
            onClick={renew}
            {...buttonProps}
        >
            {label}
        </Button>
    );
};

export default RenewMembershipButton;
