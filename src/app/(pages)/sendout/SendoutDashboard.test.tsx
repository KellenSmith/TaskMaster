import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/navigation";
import SendoutDashboard from "./SendoutDashboard";
import NotificationContextProvider from "../../context/NotificationContext";
import { useUserContext } from "../../context/UserContext";
import { getEmailRecipientCount, sendMassEmail } from "../../lib/mail-service/mail-service";
import { Language } from "../../../prisma/generated/enums";

vi.mock("../../lib/mail-service/mail-service", () => ({
    sendMassEmail: vi.fn(),
    getEmailRecipientCount: vi.fn(),
}));
vi.mock("../../lib/mail-service/newsletter-actions", () => ({
    deleteNewsletterJob: vi.fn(),
}));

const RECIPIENTS = 42;

const renderDashboard = async () => {
    await act(async () => {
        render(
            <NotificationContextProvider>
                <SendoutDashboard newsLetterJobsPromise={Promise.resolve([])} />
            </NotificationContextProvider>,
        );
    });
    // Recipient count is fetched in an effect; wait for it so tests are deterministic
    await screen.findByText(`Send to ${RECIPIENTS} recipients.`);
};

const CONFIRM_TEXT = `Are you sure you want to send this email to ${RECIPIENTS} recipients?`;

// Fills in and submits the form; the confirmation is left open for the caller
const requestSend = async () => {
    await userEvent.type(screen.getByRole("textbox", { name: /subject/i }), "Hello members");
    fireEvent.submit(document.querySelector("form") as HTMLFormElement);
    await screen.findByText(CONFIRM_TEXT);
};

const submitSendout = async () => {
    await requestSend();
    await userEvent.click(screen.getByRole("button", { name: "Proceed" }));
    await waitFor(() => expect(sendMassEmail).toHaveBeenCalledTimes(1));
};

const subjectField = () => screen.queryByRole("textbox", { name: /subject/i });

describe("SendoutDashboard", () => {
    beforeEach(() => {
        vi.mocked(useUserContext).mockReturnValue({ language: Language.english } as any);
        vi.mocked(useRouter).mockReturnValue({ push: vi.fn(), refresh: vi.fn() } as any);
        vi.mocked(getEmailRecipientCount).mockResolvedValue(RECIPIENTS);
        vi.mocked(sendMassEmail).mockReset();
    });

    it("shows the compose form with the live recipient count", async () => {
        await renderDashboard();
        expect(subjectField()).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
    });

    it("asks for confirmation naming the recipient count before sending anything", async () => {
        await renderDashboard();

        await requestSend();

        expect(screen.getByRole("dialog")).toHaveTextContent(CONFIRM_TEXT);
        expect(sendMassEmail).not.toHaveBeenCalled();
    });

    it("sends nothing and keeps the composed email when the confirmation is cancelled", async () => {
        await renderDashboard();
        await requestSend();

        await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(sendMassEmail).not.toHaveBeenCalled();
        expect(subjectField()).toHaveValue("Hello members");
    });

    it("replaces the form with a persistent confirmation after an immediate send", async () => {
        vi.mocked(sendMassEmail).mockResolvedValue({ accepted: 40, rejected: 2 });
        await renderDashboard();

        await submitSendout();

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(`Sent to ${RECIPIENTS} recipients`);
        expect(alert).toHaveTextContent("40 accepted, 2 rejected");
        // Not a toast: the form itself is gone, so Send can't be pressed again
        expect(subjectField()).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Send" })).not.toBeInTheDocument();
    });

    it("says the sendout is queued and points at the job list when rate limited", async () => {
        vi.mocked(sendMassEmail).mockResolvedValue({
            accepted: 0,
            rejected: 0,
            fallbackJobId: "job-1",
        });
        await renderDashboard();

        await submitSendout();

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(`Queued for ${RECIPIENTS} recipients`);
        expect(alert).toHaveTextContent(/sendout queued/i);
        expect(alert).toHaveTextContent(/follow its progress/i);
    });

    it("brings back an empty form on 'Compose another sendout'", async () => {
        vi.mocked(sendMassEmail).mockResolvedValue({ accepted: 42, rejected: 0 });
        await renderDashboard();
        await submitSendout();
        await screen.findByRole("alert");

        await userEvent.click(screen.getByRole("button", { name: /compose another/i }));

        expect(subjectField()).toHaveValue("");
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("shows the failure inline and keeps the composed email", async () => {
        vi.mocked(sendMassEmail).mockRejectedValue(new Error("smtp down"));
        await renderDashboard();

        await submitSendout();

        expect(await screen.findByText("Failed to send mail")).toBeInTheDocument();
        expect(screen.queryByText("smtp down")).not.toBeInTheDocument();
        // The page is aria-hidden until the confirm dialog has finished closing
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(subjectField()).toHaveValue("Hello members");
    });
});
