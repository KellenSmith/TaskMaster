import dayjs from "dayjs";
import { redirect } from "next/navigation";
import { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { UserRole } from "../../prisma/generated/enums";
import { Prisma } from "../../prisma/generated/client";
import GlobalConstants from "../GlobalConstants";

// Convention: "path"=`/${route}`

export const getRelativeUrl = (
    pathSegments: string[] = [],
    searchParams: { [key: string]: string } = {},
): string => {
    // Use a relative path so redirects preserve cookies and work the same
    // whether running locally, on a custom domain, or on Vercel.
    const pathname = `/${pathSegments.filter(Boolean).join("/")}`.replace(/\/+/g, "/");
    // Use the URL class to build search params safely. Use a dummy base so
    // URL can parse the pathname, then return the relative path + search.
    const url = new URL(pathname, "http://localhost");
    for (const [key, value] of Object.entries(searchParams)) {
        url.searchParams.set(key, value);
    }
    // url.search contains the leading '?' when non-empty
    return url.search ? `${url.pathname}${url.search}` : url.pathname;
};

export const getAbsoluteUrl = (
    pathSegments: string[] = [],
    searchParams: { [key: string]: string } = {},
): string => {
    let baseUrl = "";

    if (process.env.NODE_ENV !== GlobalConstants.PRODUCTION && process.env.NEXT_PUBLIC_E2E_BASE_URL)
        baseUrl = process.env.NEXT_PUBLIC_E2E_BASE_URL;
    else if (
        process.env.NODE_ENV === GlobalConstants.PRODUCTION &&
        process.env.VERCEL_PROJECT_PRODUCTION_URL
    )
        baseUrl = "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL;
    else if (process.env.VERCEL_URL) baseUrl = "https://" + process.env.VERCEL_URL;
    if (!baseUrl) baseUrl = window?.location?.origin;
    if (!baseUrl) throw new Error("Base URL not found");

    return baseUrl + getRelativeUrl(pathSegments, searchParams);
};

/**
 * @throws Will throw a redirect exception that Next.js will catch and handle.
 */
export const serverRedirect = (
    pathSegments: string[],
    searchParams: { [key: string]: string } = {},
) => {
    redirect(getRelativeUrl(pathSegments, searchParams));
};

export const clientRedirect = (
    router: AppRouterInstance,
    pathSegments: string[],
    searchParams: { [key: string]: string } = {},
) => {
    router.push(getRelativeUrl(pathSegments, searchParams));
};

// Full page load, for when server-rendered state must be fetched again (e.g. right after
// sign-in, since the root layout's session was read before signing in). Client-only.
export const browserRedirect = (
    pathSegments: string[],
    searchParams: { [key: string]: string } = {},
) => {
    window.location.assign(getRelativeUrl(pathSegments, searchParams));
};

export const isMemberBlacklisted = (
    user: Prisma.UserGetPayload<{
        select: { blacklist_entry: true };
    }> | null,
): boolean => {
    if (!user) return false;
    if (!user.blacklist_entry) return false;
    if (!user.blacklist_entry.expires_at) return true;
    return dayjs.utc().isBefore(dayjs.utc(user.blacklist_entry.expires_at));
};

export const isMembershipExpired = (
    user: Prisma.UserGetPayload<{
        select: { user_membership: true; blacklist_entry: true };
    }> | null,
): boolean => {
    if (!user) return true;
    if (isMemberBlacklisted(user)) return true;
    const membershipExpiresAt = user.user_membership?.expires_at;
    return !membershipExpiresAt || dayjs.utc().isAfter(dayjs.utc(membershipExpiresAt));
};

export const isUserAdmin = (
    user: Prisma.UserGetPayload<{
        select: { role: true; user_membership: true; blacklist_entry: true };
    }> | null,
): boolean => {
    if (!user || isMembershipExpired(user)) return false;
    if (user.role === UserRole.admin) return true;
    return false;
};

export const isUserHost = (
    user: Prisma.UserGetPayload<{ select: { id: true } }> | null,
    event: Prisma.EventGetPayload<true> | null,
): boolean => {
    if (!user || !event) return false;
    return user.id === event.host_id;
};
