import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FullScreenTicket from "./FullScreenTicket";
import { useUserContext } from "../../context/UserContext";
import { useOrganizationSettingsContext } from "../../context/OrganizationSettingsContext";
import { Language, UserStatus } from "../../../prisma/generated/enums";
import LanguageTranslations from "./LanguageTranslations";

vi.mock("../../ui/RenewMembershipButton", () => ({
    default: ({ state }: { state: string }) => <button>renew:{state}</button>,
}));

const eventParticipant = {
    id: "ep-1",
    checked_in_at: null,
    user_id: "user-1",
    ticket_id: "ticket-1",
    ticket: {
        product_id: "ticket-1",
        type: "standard",
        event_id: "event-1",
        event: {
            id: "event-1",
            title: "Spring Ball",
            start_time: new Date("2030-06-01T18:00:00Z"),
            end_time: new Date("2030-06-01T23:00:00Z"),
            location: { name: "Town Hall" },
        },
    },
} as any;

const givenMembershipExpiring = (expiresAt: string, status: UserStatus = UserStatus.validated) =>
    vi.mocked(useUserContext).mockReturnValue({
        language: Language.english,
        user: {
            id: "user-1",
            nickname: "Robin",
            status,
            blacklist_entry: null,
            user_membership: {
                membership_id: "m-1",
                expires_at: new Date(expiresAt),
            },
        },
    } as any);

const renderTicket = (onClose = vi.fn()) =>
    render(<FullScreenTicket eventParticipant={eventParticipant} open onClose={onClose} />);

const qrImage = () => screen.getByAltText(/QR code for ticket ep-1/i) as HTMLElement;

describe("FullScreenTicket", () => {
    const release = vi.fn();
    const request = vi.fn();

    beforeEach(() => {
        // The global setup resets every mock before each test, so implementations go here
        release.mockResolvedValue(undefined);
        request.mockResolvedValue({ release });
        vi.mocked(useOrganizationSettingsContext).mockReturnValue({
            organizationSettings: { remind_membership_expires_in_days: 7 },
        } as any);
        Object.defineProperty(navigator, "wakeLock", {
            value: { request },
            configurable: true,
        });
    });

    it("renders a large unoptimized QR for an active member with no warnings", () => {
        givenMembershipExpiring("2031-01-01T00:00:00Z");

        renderTicket();

        expect(qrImage().getAttribute("src")).toBe("/api/ticket-qrcode/ep-1");
        expect(qrImage().getAttribute("width")).toBe("600");
        expect(screen.getByText("Spring Ball")).toBeInTheDocument();
        expect(screen.getByText("Town Hall")).toBeInTheDocument();
        expect(screen.getByText("Robin")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(screen.queryByText(/renew:/)).not.toBeInTheDocument();
    });

    it("tells an expired member they will not be admitted, offers renewal, and keeps the QR", () => {
        givenMembershipExpiring("2020-03-14T00:00:00Z");

        renderTicket();

        expect(
            screen.getByText(LanguageTranslations.admissionRequiresMembership[Language.english]),
        ).toBeInTheDocument();
        expect(screen.getByText(/Your membership expired on 2020\/03\/14/)).toBeInTheDocument();
        expect(screen.getByText("renew:expired")).toBeInTheDocument();
        expect(qrImage()).toBeInTheDocument();
        expect(qrImage().style.opacity).toBe("0.55");
        expect(
            screen.getByText(LanguageTranslations.membershipExpiredRibbon[Language.english]),
        ).toBeInTheDocument();
    });

    it("tells an approved-but-unpaid member to activate", () => {
        vi.mocked(useUserContext).mockReturnValue({
            language: Language.english,
            user: {
                id: "user-1",
                nickname: "Robin",
                status: UserStatus.validated,
                blacklist_entry: null,
                user_membership: null,
            },
        } as any);

        renderTicket();

        expect(
            screen.getByText(LanguageTranslations.membershipNotActivated[Language.english]),
        ).toBeInTheDocument();
        expect(screen.getByText("renew:awaitingPayment")).toBeInTheDocument();
    });

    it("warns when a valid membership ends before the event starts", () => {
        // Active today (well outside the reminder window) but lapses before June 2030
        givenMembershipExpiring("2030-05-01T00:00:00Z");

        renderTicket();

        expect(screen.getByRole("alert")).toHaveTextContent(
            /Your membership expires on 2030\/05\/01, before this event starts/,
        );
        expect(screen.getByText("renew:active")).toBeInTheDocument();
        expect(qrImage().style.opacity).toBe("1");
    });

    it("renders swedish copy", () => {
        givenMembershipExpiring("2020-03-14T00:00:00Z");
        vi.mocked(useUserContext).mockReturnValue({
            ...vi.mocked(useUserContext)(),
            language: Language.swedish,
        } as any);

        renderTicket();

        expect(
            screen.getByText(LanguageTranslations.admissionRequiresMembership[Language.swedish]),
        ).toBeInTheDocument();
        expect(screen.getByAltText(/QR-kod för biljett ep-1/)).toBeInTheDocument();
    });

    it("holds a screen wake lock while open and releases it on unmount", async () => {
        givenMembershipExpiring("2031-01-01T00:00:00Z");

        const { unmount } = renderTicket();
        // Let the request promise resolve so the sentinel is stored
        await Promise.resolve();

        expect(request).toHaveBeenCalledWith("screen");
        unmount();
        expect(release).toHaveBeenCalled();
    });

    it("closes from the close button", async () => {
        givenMembershipExpiring("2031-01-01T00:00:00Z");
        const onClose = vi.fn();

        renderTicket(onClose);
        await userEvent.click(screen.getByRole("button", { name: /Close ticket/i }));

        expect(onClose).toHaveBeenCalled();
    });
});
