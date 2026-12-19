import { describe, expect, it } from "vitest";
import GlobalConstants from "../../GlobalConstants";
import testdata from "../../../test/testdata";
import { getPostLoginRoute, isUserAuthorized, userHasRolePrivileges } from "./auth-utils";
import { UserRole, UserStatus } from "../../../prisma/generated/enums";

const makeUser = (overrides: Partial<typeof testdata.user> = {}): typeof testdata.user => ({
    ...testdata.user,
    status: UserStatus.pending,
    ...overrides,
});

describe("userHasRolePrivileges", () => {
    it("returns true when no role is required", () => {
        expect(userHasRolePrivileges(undefined, null)).toBe(true);
        expect(userHasRolePrivileges(undefined, undefined)).toBe(true);
    });

    it("returns false when user is missing and a role is required", () => {
        expect(userHasRolePrivileges(null, UserRole.member)).toBe(false);
        expect(userHasRolePrivileges(undefined, UserRole.admin)).toBe(false);
    });

    it("allows equal role", () => {
        const user = makeUser({ role: UserRole.member });
        expect(userHasRolePrivileges(user, UserRole.member)).toBe(true);
    });

    it("allows higher role", () => {
        const admin = makeUser({ role: UserRole.admin });
        expect(userHasRolePrivileges(admin, UserRole.member)).toBe(true);
    });

    it("denies lower role", () => {
        const member = makeUser({ role: UserRole.member });
        expect(userHasRolePrivileges(member, UserRole.admin)).toBe(false);
    });
});

describe("isUserAuthorized", () => {
    it("allows public routes for unauthenticated users", () => {
        expect(isUserAuthorized(null, GlobalConstants.LOGIN)).toBe(true);
        expect(isUserAuthorized(null, GlobalConstants.APPLY)).toBe(true);
    });

    it("denies restricted routes for unauthenticated null users", () => {
        expect(isUserAuthorized(null, GlobalConstants.PROFILE)).toBe(false);
    });

    it("denies access when user has no status but route requires one", () => {
        const userWithoutStatus = makeUser({ status: undefined as unknown as UserStatus });
        expect(isUserAuthorized(userWithoutStatus, GlobalConstants.PROFILE)).toBe(false);
    });

    it("allows members with membership for membership-required routes", () => {
        const member = makeUser({ status: UserStatus.validated });
        expect(isUserAuthorized(member, GlobalConstants.TASK)).toBe(true);
    });

    it("denies blacklisted members for membership-required routes", () => {
        const blacklistedMember = makeUser({
            status: UserStatus.validated,
            user_membership: {
                membership_id: "membership-1",
                user_id: "user-1",
                expires_at: new Date("2099-01-01T00:00:00.000Z"),
            },
            blacklist_entry: {
                user_id: "user-1",
                created_at: new Date("2023-01-01T00:00:00.000Z"),
                expires_at: null,
                reason: "Violation of rules",
                created_by_id: "admin-1",
            },
        });

        expect(isUserAuthorized(blacklistedMember, GlobalConstants.TASK)).toBe(false);
    });

    it("denies members without membership for membership-required routes", () => {
        const memberWithoutMembership = makeUser({
            status: UserStatus.validated,
            user_membership: null,
        });
        expect(isUserAuthorized(memberWithoutMembership, GlobalConstants.TASK)).toBe(false);
    });

    it("allows routes that do not require membership", () => {
        const memberWithoutMembership = makeUser({
            status: UserStatus.validated,
            user_membership: null,
        });
        expect(isUserAuthorized(memberWithoutMembership, GlobalConstants.SHOP)).toBe(true);
    });

    it("allows blacklisted members on routes where membership is not required", () => {
        const blacklistedMember = makeUser({
            status: UserStatus.validated,
            blacklist_entry: {
                user_id: "user-1",
                created_at: new Date("2023-01-01T00:00:00.000Z"),
                expires_at: null,
                reason: "Violation of rules",
                created_by_id: "admin-1",
            },
        });

        expect(isUserAuthorized(blacklistedMember, GlobalConstants.SHOP)).toBe(true);
    });

    it("denies member access to admin routes", () => {
        const member = makeUser({ status: UserStatus.validated, role: UserRole.member });
        expect(isUserAuthorized(member, GlobalConstants.MEMBERS)).toBe(false);
    });

    it("allows admin access to admin routes", () => {
        const admin = makeUser({ status: UserStatus.validated, role: UserRole.admin });
        expect(isUserAuthorized(admin, GlobalConstants.MEMBERS)).toBe(true);
    });

    it("allows higher status to access lower-status routes", () => {
        const validatedMember = makeUser({ status: UserStatus.validated });
        expect(isUserAuthorized(validatedMember, "/profile")).toBe(true);
    });

    it("denies when route configuration is missing for a path", () => {
        const user = makeUser();
        expect(isUserAuthorized(user, "missing")).toBe(false);
    });
});

describe("getPostLoginRoute", () => {
    it("sends validated members with a membership to the dashboard", () => {
        expect(getPostLoginRoute(makeUser({ status: UserStatus.validated }))).toBe(
            GlobalConstants.DASHBOARD,
        );
    });

    it("sends pending members to their profile", () => {
        expect(getPostLoginRoute(makeUser({ status: UserStatus.pending }))).toBe(
            GlobalConstants.PROFILE,
        );
    });

    it("sends validated members without a membership to their profile", () => {
        expect(
            getPostLoginRoute(makeUser({ status: UserStatus.validated, user_membership: null })),
        ).toBe(GlobalConstants.PROFILE);
    });

    it("falls back to the home page for a user without a status", () => {
        expect(getPostLoginRoute(makeUser({ status: undefined as unknown as UserStatus }))).toBe(
            GlobalConstants.HOME,
        );
    });
});
