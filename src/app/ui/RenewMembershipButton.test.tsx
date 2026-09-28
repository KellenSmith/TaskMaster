import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RenewMembershipButton from "./RenewMembershipButton";
import { useUserContext } from "../context/UserContext";
import { useNotificationContext } from "../context/NotificationContext";
import {
    MembershipProduct,
    useMembershipProductsContext,
} from "../context/MembershipProductsContext";
import { useRouter } from "next/navigation";
import { startMembershipRenewal } from "../lib/membership-actions";
import { allowRedirectException } from "./utils";
import { Language } from "../../prisma/generated/enums";
import { MembershipState } from "../lib/membership/membership-utils";
import LanguageTranslations from "../lib/membership/LanguageTranslations";

vi.mock("../context/UserContext", () => ({
    useUserContext: vi.fn(),
}));
vi.mock("../context/NotificationContext", () => ({
    useNotificationContext: vi.fn(),
}));
vi.mock("../context/MembershipProductsContext", () => ({
    useMembershipProductsContext: vi.fn(),
}));
vi.mock("../lib/membership-actions", () => ({
    startMembershipRenewal: vi.fn(),
}));
vi.mock("./utils", async (importOriginal) => ({
    ...((await importOriginal()) as object),
    allowRedirectException: vi.fn(),
}));

const addNotificationMock = vi.fn();

const standard = {
    product_id: "m-standard",
    duration: 365,
    product: { id: "m-standard", name: "Standard", price: 20000 },
} as MembershipProduct;
const supporter = {
    product_id: "m-supporter",
    duration: 365,
    product: { id: "m-supporter", name: "Supporter", price: 50000 },
} as MembershipProduct;

const givenProducts = (...products: MembershipProduct[]) =>
    vi.mocked(useMembershipProductsContext).mockReturnValue({
        membershipProductsPromise: Promise.resolve(products),
    });

const clickRenew = async () =>
    userEvent.click(
        screen.getByRole("button", {
            name: LanguageTranslations.renewMembership[Language.english],
        }),
    );

describe("RenewMembershipButton", () => {
    beforeEach(() => {
        vi.mocked(useUserContext).mockReturnValue({ language: Language.english } as any);
        givenProducts(standard);
        vi.mocked(useNotificationContext).mockReturnValue({
            addNotification: addNotificationMock,
        } as any);
    });

    it("labels the button 'activate' for users who never held a membership", () => {
        render(<RenewMembershipButton state={MembershipState.awaitingPayment} />);
        expect(
            screen.getByRole("button", {
                name: LanguageTranslations.activateMembership[Language.english],
            }),
        ).toBeInTheDocument();
    });

    it("labels the button 'renew' for every other state", () => {
        render(<RenewMembershipButton state={MembershipState.expired} />);
        expect(
            screen.getByRole("button", {
                name: LanguageTranslations.renewMembership[Language.english],
            }),
        ).toBeInTheDocument();
    });

    describe("with a single membership product", () => {
        it("goes straight to the renewal action", async () => {
            vi.mocked(startMembershipRenewal).mockResolvedValue(undefined);
            render(<RenewMembershipButton state={MembershipState.expired} />);

            await clickRenew();

            await waitFor(() => expect(startMembershipRenewal).toHaveBeenCalledTimes(1));
            expect(addNotificationMock).not.toHaveBeenCalled();
        });

        it("surfaces the action's returned error message as a notification", async () => {
            vi.mocked(startMembershipRenewal).mockResolvedValue("Not eligible");
            render(<RenewMembershipButton state={MembershipState.expired} />);

            await clickRenew();

            await waitFor(() =>
                expect(addNotificationMock).toHaveBeenCalledWith("Not eligible", "error"),
            );
        });

        it("shows a generic failure when the action throws an ordinary error", async () => {
            vi.mocked(startMembershipRenewal).mockRejectedValue(new Error("boom"));
            render(<RenewMembershipButton state={MembershipState.expired} />);

            await clickRenew();

            await waitFor(() =>
                expect(addNotificationMock).toHaveBeenCalledWith(
                    LanguageTranslations.failedStartRenewal[Language.english],
                    "error",
                ),
            );
        });

        it("passes a thrown redirect through the redirect gate instead of swallowing it", async () => {
            const redirectError = Object.assign(new Error("NEXT_REDIRECT"), {
                digest: "NEXT_REDIRECT;replace;/order?order_id=1;307;",
            });
            vi.mocked(startMembershipRenewal).mockRejectedValue(redirectError);
            render(<RenewMembershipButton state={MembershipState.expired} />);

            await clickRenew();

            await waitFor(() => expect(allowRedirectException).toHaveBeenCalledWith(redirectError));
        });
    });

    it("sends the member to the shop to choose between several membership products", async () => {
        const push = vi.fn();
        vi.mocked(useRouter).mockReturnValue({ push } as any);
        givenProducts(standard, supporter);
        render(<RenewMembershipButton state={MembershipState.expired} />);

        await clickRenew();

        await waitFor(() => expect(push).toHaveBeenCalledWith("/shop"));
        expect(startMembershipRenewal).not.toHaveBeenCalled();
    });

    it("renders a compact icon button named by its label when given an icon", () => {
        render(<RenewMembershipButton state={MembershipState.expired} icon={<span>icon</span>} />);
        const button = screen.getByRole("button", {
            name: LanguageTranslations.renewMembership[Language.english],
        });
        expect(button).toHaveClass("MuiIconButton-root");
        expect(button).toHaveTextContent("icon");
    });

    it("forwards extra button props", () => {
        render(
            <RenewMembershipButton state={MembershipState.expired} data-testid="renew" fullWidth />,
        );
        expect(screen.getByTestId("renew")).toHaveClass("MuiButton-fullWidth");
    });
});
