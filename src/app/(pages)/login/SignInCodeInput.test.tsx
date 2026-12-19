import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SignInCodeInput from "./SignInCodeInput";

const onChange = vi.fn();

const renderInput = (error = false) =>
    render(
        <SignInCodeInput
            label="Sign-in code"
            characterLabel={(position, total) => `Sign-in code, character ${position} of ${total}`}
            helperText="Type or paste the 8 characters from the email."
            error={error}
            onChange={onChange}
        />,
    );

const box = (position: number) =>
    screen.getByRole("textbox", { name: `Sign-in code, character ${position} of 8` });
const boxValues = () =>
    Array.from({ length: 8 }, (_, index) => (box(index + 1) as HTMLInputElement).value);
const lastReported = () => onChange.mock.calls.at(-1)?.[0];

describe("SignInCodeInput", () => {
    it("renders eight labelled boxes in a group, with the help text", () => {
        renderInput();

        expect(screen.getByRole("group", { name: "Sign-in code" })).toBeInTheDocument();
        expect(screen.getAllByRole("textbox")).toHaveLength(8);
        expect(box(1)).toHaveAccessibleDescription(
            "Type or paste the 8 characters from the email.",
        );
        expect(box(1)).toHaveFocus();
    });

    it("upper-cases typed characters and moves to the next box", async () => {
        renderInput();

        await userEvent.keyboard("abcdefgh");

        expect(boxValues()).toEqual(["A", "B", "C", "D", "E", "F", "G", "H"]);
        expect(lastReported()).toBe("ABCDEFGH");
    });

    it("ignores the dash, spaces and characters that are never in a code", async () => {
        renderInput();

        await userEvent.keyboard("ab-0 1cIdLOe");

        expect(boxValues().join("")).toBe("ABCDE");
        expect(box(6)).toHaveFocus();
    });

    it("fills every box when a whole code is pasted, wherever it's pasted", async () => {
        renderInput();
        await userEvent.click(box(3));

        await userEvent.paste("hjkm-np23");

        expect(boxValues()).toEqual(["H", "J", "K", "M", "N", "P", "2", "3"]);
        expect(lastReported()).toBe("HJKMNP23");
    });

    it("fills every box when the browser autofills the code into the first box", () => {
        renderInput();

        fireEvent.change(box(1), { target: { value: "HJKM-NP23" } });

        expect(boxValues().join("")).toBe("HJKMNP23");
    });

    it("replaces a character when typing over it", async () => {
        renderInput();
        await userEvent.keyboard("abcdefgh");

        await userEvent.click(box(2));
        await userEvent.keyboard("z");

        expect(boxValues().join("")).toBe("AZCDEFGH");
        expect(box(3)).toHaveFocus();
    });

    it("clears the previous box and moves back on Backspace in an empty box", async () => {
        renderInput();
        await userEvent.keyboard("abc");
        expect(box(4)).toHaveFocus();

        await userEvent.keyboard("{Backspace}");

        expect(boxValues().join("")).toBe("AB");
        expect(box(3)).toHaveFocus();
        expect(lastReported()).toBe("AB");
    });

    it("moves between boxes with the arrow keys", async () => {
        renderInput();
        await userEvent.click(box(5));

        await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
        expect(box(3)).toHaveFocus();

        await userEvent.keyboard("{ArrowRight}");
        expect(box(4)).toHaveFocus();
    });

    it("marks every box as invalid when there's an error", () => {
        renderInput(true);

        screen.getAllByRole("textbox").forEach((input) => {
            expect(input).toHaveAttribute("aria-invalid", "true");
        });
    });
});
