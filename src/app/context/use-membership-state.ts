"use client";

import { useUserContext } from "./UserContext";
import { useOrganizationSettingsContext } from "./OrganizationSettingsContext";
import { getDaysUntilExpiry, getMembershipState } from "../lib/membership/membership-utils";

/**
 * Single source of truth for "what state is the logged-in user's membership in".
 * Derives the state from UserContext and OrganizationSettingsContext.
 */
export const useMembershipState = () => {
    const { user } = useUserContext();
    const { organizationSettings } = useOrganizationSettingsContext();
    return {
        state: getMembershipState(user, organizationSettings?.remind_membership_expires_in_days),
        daysLeft: getDaysUntilExpiry(user),
        user,
    };
};
