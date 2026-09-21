import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NotificationContextProvider, {
    NotificationBanners,
    useNotificationContext,
} from "./NotificationContext";
import type { AlertColor } from "@mui/material/Alert";
import { useUserContext } from "./UserContext";
import { Language } from "../../prisma/generated/enums";

let context: ReturnType<typeof useNotificationContext>;
const rendered = vi.fn();
const Consumer = () => {
    context = useNotificationContext();
    rendered();
    return null;
};

const renderProvider = () =>
    render(
        <NotificationContextProvider>
            <NotificationBanners />
            <Consumer />
        </NotificationContextProvider>,
    );

describe("NotificationContext", () => {
    beforeEach(() => {
        vi.mocked(useUserContext).mockReturnValue({ language: Language.english } as any);
        renderProvider();
    });

    it("shows every toast added in the same tick, each removable on its own", async () => {
        act(() => {
            context.addNotification("First", "success");
            context.addNotification("Second", "error");
        });
        await userEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
        expect(screen.queryByText("First")).not.toBeInTheDocument();
        expect(screen.getByText("Second")).toBeInTheDocument();
    });

    it("shows a banner with its action, and no dismiss button by default", () => {
        act(() =>
            context.showBanner({
                id: "a",
                severity: "info",
                message: "Hello",
                action: <button>Do it</button>,
            }),
        );
        expect(screen.getByRole("alert")).toHaveTextContent("Hello");
        expect(screen.getAllByRole("button")).toEqual([
            screen.getByRole("button", { name: "Do it" }),
        ]);
    });

    it("updates the banner with the same id and keeps others", () => {
        act(() => {
            context.showBanner({ id: "a", severity: "info", message: "Old" });
            context.showBanner({ id: "b", severity: "info", message: "Other" });
            context.showBanner({ id: "a", severity: "error", message: "New" });
        });
        expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual([
            "New",
            "Other",
        ]);
        act(() => context.removeBanner("a"));
        expect(screen.getByRole("alert")).toHaveTextContent("Other");
    });

    it("removes a dismissed banner and tells its owner", async () => {
        const onDismiss = vi.fn();
        act(() => context.showBanner({ id: "a", severity: "info", message: "Hello", onDismiss }));
        await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it("doesn't rerender components that notify, so effects can't loop", () => {
        rendered.mockClear();
        act(() => {
            context.addNotification("Toast", "info");
            context.showBanner({ id: "a", severity: "info", message: "Banner" });
        });
        expect(rendered).not.toHaveBeenCalled();
    });

    describe("toast timing", () => {
        beforeEach(() => vi.useFakeTimers());

        const showToast = (msg: string, severity: AlertColor) =>
            act(() => context.addNotification(msg, severity));

        it("auto-dismisses a short success toast after 5s", () => {
            showToast("Saved", "success");

            act(() => vi.advanceTimersByTime(4999));
            expect(screen.getByRole("alert")).toBeInTheDocument();

            act(() => vi.advanceTimersByTime(1));
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        it("gives a long success toast 8s", () => {
            showToast("A sign-in link will be sent to your email shortly", "success");

            act(() => vi.advanceTimersByTime(5000));
            expect(screen.getByRole("alert")).toBeInTheDocument();

            act(() => vi.advanceTimersByTime(3000));
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        it("keeps an error toast until the user dismisses it", () => {
            showToast("Failed to save", "error");

            act(() => vi.advanceTimersByTime(60_000));
            expect(screen.getByRole("alert")).toBeInTheDocument();

            fireEvent.click(screen.getByRole("button", { name: "Close" }));
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });
    });
});
