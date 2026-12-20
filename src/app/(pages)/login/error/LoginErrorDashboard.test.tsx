import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { clientRedirect } from "../../../lib/utils";
import LoginErrorDashboard from "./LoginErrorDashboard";

vi.mock("../../../lib/utils", () => ({
    clientRedirect: vi.fn(),
}));

describe("LoginErrorDashboard", () => {
    it("explains that a used or expired link no longer works", () => {
        render(<LoginErrorDashboard isLinkInvalid />);

        expect(screen.getByText("This sign-in link no longer works")).toBeInTheDocument();
        expect(screen.getByText(/has already been used/i)).toBeInTheDocument();
    });

    it("shows a general sign-in failure for other errors", () => {
        render(<LoginErrorDashboard isLinkInvalid={false} />);

        expect(screen.getByText("Sign-in failed")).toBeInTheDocument();
        expect(screen.queryByText("This sign-in link no longer works")).not.toBeInTheDocument();
    });

    it("goes back to the login page", async () => {
        render(<LoginErrorDashboard isLinkInvalid />);

        await userEvent.click(screen.getByRole("button", { name: "Back to login" }));

        expect(vi.mocked(clientRedirect)).toHaveBeenCalledWith(expect.anything(), ["login"]);
    });
});
