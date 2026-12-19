import { render, screen } from "@testing-library/react";
import { browserRedirect, clientRedirect } from "../../lib/utils";
import userEvent from "@testing-library/user-event";
import { signIn } from "next-auth/react";
import { login } from "../../lib/user-actions";
import NotificationContextProvider from "../../context/NotificationContext";
import { useUserContext } from "../../context/UserContext";
import LoginDashboard from "./LoginDashboard";

vi.mock("../../lib/utils", () => ({
    clientRedirect: vi.fn(),
    browserRedirect: vi.fn(),
}));
vi.mock("../../lib/user-actions", () => ({
    login: vi.fn(),
}));
vi.mock("next-auth/react", () => ({
    signIn: vi.fn(),
}));

const renderLoginPage = (authError?: string) =>
    render(
        <NotificationContextProvider>
            <LoginDashboard authError={authError} />
        </NotificationContextProvider>,
    );

const testEmail = "email@example.com";
const testFormData = new FormData();
testFormData.append("email", testEmail);

const requestEmail = async (email = testEmail) => {
    await userEvent.type(screen.getByRole("textbox", { name: /email/i }), email);
    await userEvent.click(screen.getByRole("button", { name: /login/i }));
};

// Sends the sign-in email successfully and waits for the code step
const goToCodeStep = async () => {
    renderLoginPage();
    await requestEmail();
    await screen.findByText("Check your email");
};

// Types into the first box; the code input moves along the boxes by itself
const submitCode = async (code: string) => {
    await userEvent.click(screen.getByRole("textbox", { name: "Sign-in code, character 1 of 8" }));
    await userEvent.keyboard(code);
    await userEvent.click(screen.getByRole("button", { name: /sign in with code/i }));
};

describe("LoginPage", () => {
    it("reroutes to apply page when button is clicked", async () => {
        renderLoginPage();

        const applyButton = screen.getByRole("button", { name: /apply for membership/i });
        await userEvent.click(applyButton);
        expect(vi.mocked(clientRedirect)).toHaveBeenCalledWith(expect.anything(), ["apply"]);
    });
    it("calls login action with form data when form is submitted", async () => {
        renderLoginPage();

        await requestEmail();
        expect(vi.mocked(login)).toHaveBeenCalledWith(testFormData);
    });
    it("displays error message when login fails", async () => {
        vi.mocked(login).mockRejectedValueOnce(new Error("Login failed"));

        renderLoginPage();

        await requestEmail();
        expect(await screen.findByText(/failed to log in/i)).toBeInTheDocument();
        expect(screen.queryByText("Check your email")).not.toBeInTheDocument();
    });
    it("renders swedish translations when language is set to swedish", () => {
        vi.mocked(useUserContext).mockReturnValue({ language: "swedish" } as any);

        renderLoginPage();

        expect(screen.getByRole("button", { name: /logga in/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /ansök om medlemskap/i })).toBeInTheDocument();
    });

    describe("code step", () => {
        it("asks for the code once the email has been sent", async () => {
            await goToCodeStep();

            expect(
                screen.getByText(/we have sent a sign-in link and a code to email@example.com/i),
            ).toBeInTheDocument();
            expect(screen.getByRole("group", { name: "Sign-in code" })).toBeInTheDocument();
            expect(
                screen.getByText(
                    "Type or paste the 8 characters from the email. Upper or lower case both work.",
                ),
            ).toBeInTheDocument();
            // Kept for the e2e login helper, which waits for this text
            expect(
                screen.getByText("A sign-in link will be sent to your email shortly"),
            ).toBeInTheDocument();
        });

        it("signs in with the normalised code, then reloads the login page", async () => {
            vi.mocked(signIn).mockResolvedValue({
                error: undefined,
                code: undefined,
                status: 200,
                ok: true,
                url: null,
            });
            await goToCodeStep();

            await submitCode("abcd efgh");

            expect(vi.mocked(signIn)).toHaveBeenCalledWith("email-code", {
                email: testEmail,
                code: "ABCD-EFGH",
                redirect: false,
            });
            expect(vi.mocked(browserRedirect)).toHaveBeenCalledWith(["login"]);
        });

        it("asks for all 8 characters without trying an incomplete code", async () => {
            await goToCodeStep();

            await submitCode("ABC");

            expect(vi.mocked(signIn)).not.toHaveBeenCalled();
            expect(
                screen.getByText("Fill in all 8 characters from the email."),
            ).toBeInTheDocument();
        });

        it("shows an error and stays on the page when the code is rejected", async () => {
            // Auth.js can report ok alongside an error for a rejected credential
            vi.mocked(signIn).mockResolvedValue({
                error: "CredentialsSignin",
                code: "credentials",
                status: 200,
                ok: true,
                url: null,
            });
            await goToCodeStep();

            await submitCode("ABCD-EFGH");

            expect(
                await screen.findByText(
                    "That code didn't work. Check it and try again, or send a new email.",
                ),
            ).toBeInTheDocument();
            expect(vi.mocked(browserRedirect)).not.toHaveBeenCalled();
        });

        it("shows the same error when signing in fails outright", async () => {
            vi.mocked(signIn).mockRejectedValue(new Error("network"));
            await goToCodeStep();

            await submitCode("ABCD-EFGH");

            expect(await screen.findByText(/that code didn't work/i)).toBeInTheDocument();
            expect(vi.mocked(browserRedirect)).not.toHaveBeenCalled();
        });

        it("goes back to the email form, prefilled, to send a new email", async () => {
            await goToCodeStep();

            await userEvent.click(screen.getByRole("button", { name: /send a new email/i }));

            expect(screen.getByRole("textbox", { name: /email/i })).toHaveValue(testEmail);
            expect(screen.queryByText("Check your email")).not.toBeInTheDocument();
        });
    });

    describe("errors from Auth.js", () => {
        it("explains that a used or expired link no longer works", () => {
            renderLoginPage("Verification");

            expect(screen.getByText("This sign-in link no longer works")).toBeInTheDocument();
        });

        it("shows a general sign-in failure for other errors", () => {
            renderLoginPage("AccessDenied");

            expect(screen.getByText("Sign-in failed")).toBeInTheDocument();
            expect(screen.queryByText("This sign-in link no longer works")).not.toBeInTheDocument();
        });

        it("shows no alert without an error", () => {
            renderLoginPage();

            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });
    });
});
