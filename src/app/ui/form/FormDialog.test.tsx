import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FormDialog from "./FormDialog";
import Form from "./Form";
import GlobalConstants from "../../GlobalConstants";
import { useNotificationContext } from "../../context/NotificationContext";
import { useUserContext } from "../../context/UserContext";
import { useRouter } from "next/navigation";
import { Language } from "../../../prisma/generated/enums";

vi.mock("../../context/NotificationContext", () => ({
    useNotificationContext: vi.fn(),
}));

const ORIGINAL_NICKNAME = "Johnny";

// A real Form inside, so dirtiness comes from actual field values, not a stub
const renderDialog = (onClose = vi.fn()) => {
    render(
        <FormDialog open onClose={onClose}>
            <Form
                name="form-under-test"
                buttonLabel="Submit"
                action={vi.fn(async () => "Saved")}
                customIncludedFields={[GlobalConstants.NICKNAME]}
                defaultValues={{ [GlobalConstants.NICKNAME]: ORIGINAL_NICKNAME }}
                readOnly={false}
                editable={false}
            />
        </FormDialog>,
    );
    return onClose;
};

const nickname = () => screen.getByRole("textbox", { name: /nickname/i });
const cancel = () => screen.getByRole("button", { name: "Cancel" });
const pressEscape = () => fireEvent.keyDown(screen.getAllByRole("dialog")[0], { key: "Escape" });
const clickBackdrop = () => fireEvent.click(document.querySelector(".MuiBackdrop-root")!);
const discardPrompt = () => screen.queryByText("Discard changes?");

const makeDirty = async () => {
    await userEvent.type(nickname(), "!");
    expect(nickname()).toHaveValue(`${ORIGINAL_NICKNAME}!`);
};

describe("FormDialog", () => {
    beforeEach(() => {
        vi.mocked(useUserContext).mockReturnValue({ language: Language.english } as any);
        vi.mocked(useRouter).mockReturnValue({ push: vi.fn(), refresh: vi.fn() } as any);
        vi.mocked(useNotificationContext).mockReturnValue({ addNotification: vi.fn() } as any);
    });

    describe("pristine form", () => {
        it("closes on Cancel", async () => {
            const onClose = renderDialog();
            await userEvent.click(cancel());
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(discardPrompt()).not.toBeInTheDocument();
        });

        it("closes on Escape", () => {
            const onClose = renderDialog();
            pressEscape();
            expect(onClose).toHaveBeenCalledTimes(1);
        });

        it("closes on backdrop click", () => {
            const onClose = renderDialog();
            clickBackdrop();
            expect(onClose).toHaveBeenCalledTimes(1);
        });
    });

    describe("form with unsaved input", () => {
        it("asks before closing on Cancel", async () => {
            const onClose = renderDialog();
            await makeDirty();
            await userEvent.click(cancel());
            expect(onClose).not.toHaveBeenCalled();
            expect(discardPrompt()).toBeInTheDocument();
        });

        it("asks before closing on Escape", async () => {
            const onClose = renderDialog();
            await makeDirty();
            pressEscape();
            expect(onClose).not.toHaveBeenCalled();
            expect(discardPrompt()).toBeInTheDocument();
        });

        it("asks before closing on backdrop click", async () => {
            const onClose = renderDialog();
            await makeDirty();
            clickBackdrop();
            expect(onClose).not.toHaveBeenCalled();
            expect(discardPrompt()).toBeInTheDocument();
        });

        it("keeps the form and its input on 'Keep editing'", async () => {
            const onClose = renderDialog();
            await makeDirty();
            await userEvent.click(cancel());
            await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));

            await waitFor(() => expect(discardPrompt()).not.toBeInTheDocument());
            expect(onClose).not.toHaveBeenCalled();
            expect(nickname()).toHaveValue(`${ORIGINAL_NICKNAME}!`);
        });

        it("closes on 'Discard'", async () => {
            const onClose = renderDialog();
            await makeDirty();
            await userEvent.click(cancel());
            await userEvent.click(screen.getByRole("button", { name: "Discard" }));
            expect(onClose).toHaveBeenCalledTimes(1);
        });

        it("is pristine again once the input is reverted", async () => {
            const onClose = renderDialog();
            await makeDirty();
            await userEvent.type(nickname(), "{Backspace}");
            expect(nickname()).toHaveValue(ORIGINAL_NICKNAME);

            await userEvent.click(cancel());
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(discardPrompt()).not.toBeInTheDocument();
        });

        it("is pristine again after a successful submit", async () => {
            const onClose = renderDialog();
            await makeDirty();
            await userEvent.click(screen.getByRole("button", { name: "Submit" }));
            // editable={false} forms leave edit mode after saving, so nothing is left to lose
            await waitFor(() =>
                expect(screen.queryByRole("button", { name: "Submit" })).not.toBeInTheDocument(),
            );

            await userEvent.click(cancel());
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(discardPrompt()).not.toBeInTheDocument();
        });
    });
});
