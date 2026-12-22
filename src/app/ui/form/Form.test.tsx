import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Form from "./Form";
import GlobalConstants from "../../GlobalConstants";
import { useNotificationContext } from "../../context/NotificationContext";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import z from "zod";

vi.mock("../../context/NotificationContext", () => ({
    useNotificationContext: vi.fn(),
}));
vi.mock("@vercel/blob/client", () => ({
    upload: vi.fn(),
}));

const addNotificationMock = vi.fn();
const SUCCESS_MESSAGE = "Saved";

// An unconfigured form name renders only the custom fields we ask for
const renderForm = (props: Partial<React.ComponentProps<typeof Form>> = {}) =>
    render(
        <Form
            name="form-under-test"
            buttonLabel="Submit"
            action={vi.fn(async () => SUCCESS_MESSAGE)}
            customIncludedFields={[GlobalConstants.NICKNAME]}
            readOnly={false}
            editable={false}
            {...props}
        />,
    );

const submit = async () => {
    await userEvent.type(screen.getByRole("textbox", { name: /nickname/i }), "Johnny");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
};

describe("Form success handling", () => {
    beforeEach(() => {
        addNotificationMock.mockClear();
        // The global next/navigation mock has no refresh(), which Form calls after success
        vi.mocked(useRouter).mockReturnValue({ push: vi.fn(), refresh: vi.fn() } as any);
        vi.mocked(useNotificationContext).mockReturnValue({
            addNotification: addNotificationMock,
        } as any);
    });

    it("shows the action result as a success toast by default", async () => {
        renderForm();
        await submit();
        await waitFor(() =>
            expect(addNotificationMock).toHaveBeenCalledWith(SUCCESS_MESSAGE, "success"),
        );
    });

    it("hands the result to onSuccess instead of toasting when provided", async () => {
        const onSuccess = vi.fn();
        renderForm({ onSuccess });
        await submit();
        await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(SUCCESS_MESSAGE));
        expect(addNotificationMock).not.toHaveBeenCalled();
    });

    it("still toasts errors when onSuccess is provided", async () => {
        const onSuccess = vi.fn();
        renderForm({
            onSuccess,
            action: vi.fn(async () => {
                throw new Error("Nope");
            }),
        });
        await submit();
        await waitFor(() => expect(addNotificationMock).toHaveBeenCalledWith("Nope", "error"));
        expect(onSuccess).not.toHaveBeenCalled();
    });
});

describe("Form alert notifications", () => {
    const failingAction = () =>
        vi.fn(async () => {
            throw new Error("Nope");
        });

    beforeEach(() => {
        addNotificationMock.mockClear();
        vi.mocked(useRouter).mockReturnValue({ push: vi.fn(), refresh: vi.fn() } as any);
        vi.mocked(useNotificationContext).mockReturnValue({
            addNotification: addNotificationMock,
        } as any);
    });

    it("shows the result as a success alert in the form instead of a toast", async () => {
        renderForm({ notificationType: "alert" });
        await submit();

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(SUCCESS_MESSAGE);
        expect(alert).toHaveClass("MuiAlert-colorSuccess");
        expect(addNotificationMock).not.toHaveBeenCalled();
    });

    it("shows an error as an error alert in the form instead of a toast", async () => {
        renderForm({ notificationType: "alert", action: failingAction() });
        await submit();

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent("Nope");
        expect(alert).toHaveClass("MuiAlert-colorError");
        expect(addNotificationMock).not.toHaveBeenCalled();
    });

    it("clears the previous outcome while submitting again", async () => {
        // Resolved at the end: React keeps every later transition pending while one is open
        let resolveSecond: (result: string) => void = () => {};
        const action = vi
            .fn()
            .mockRejectedValueOnce(new Error("Nope"))
            .mockImplementationOnce(() => new Promise<string>((r) => (resolveSecond = r)));
        renderForm({ notificationType: "alert", action });
        await submit();
        await screen.findByRole("alert");

        await userEvent.click(screen.getByRole("button", { name: "Submit" }));

        await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        resolveSecond(SUCCESS_MESSAGE);
        expect(await screen.findByRole("alert")).toHaveTextContent(SUCCESS_MESSAGE);
    });

    it("hands the result to onSuccess and still shows errors as an alert", async () => {
        const onSuccess = vi.fn();
        renderForm({ notificationType: "alert", onSuccess, action: failingAction() });
        await submit();

        expect(await screen.findByRole("alert")).toHaveTextContent("Nope");
        expect(onSuccess).not.toHaveBeenCalled();
    });
});

describe("Form submit confirmation", () => {
    const CONFIRM_TEXT = "Really send this to everyone?";
    const confirmDialog = () => screen.getByRole("dialog");

    beforeEach(() => {
        vi.mocked(useRouter).mockReturnValue({ push: vi.fn(), refresh: vi.fn() } as any);
        vi.mocked(useNotificationContext).mockReturnValue({
            addNotification: addNotificationMock,
        } as any);
    });

    it("asks before running the action when confirmText is set", async () => {
        const action = vi.fn(async () => SUCCESS_MESSAGE);
        renderForm({ action, confirmText: CONFIRM_TEXT });

        await submit();

        expect(confirmDialog()).toHaveTextContent(CONFIRM_TEXT);
        expect(action).not.toHaveBeenCalled();
    });

    it("runs the action with the values as submitted on Proceed", async () => {
        let submitted: FormData | null = null;
        const action = vi.fn(async (formData: FormData) => {
            submitted = formData;
            return SUCCESS_MESSAGE;
        });
        renderForm({ action, confirmText: CONFIRM_TEXT });
        await submit();

        await userEvent.click(within(confirmDialog()).getByRole("button", { name: "Proceed" }));

        await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
        expect(submitted!.get(GlobalConstants.NICKNAME)).toBe("Johnny");
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("runs nothing and keeps the input on Cancel", async () => {
        const action = vi.fn(async () => SUCCESS_MESSAGE);
        renderForm({ action, confirmText: CONFIRM_TEXT });
        await submit();

        await userEvent.click(within(confirmDialog()).getByRole("button", { name: "Cancel" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(action).not.toHaveBeenCalled();
        expect(screen.getByRole("textbox", { name: /nickname/i })).toHaveValue("Johnny");
    });
});

describe("Form file uploads", () => {
    const BLOB_URL = "https://blob.example/form-under-test/logo.png";

    const renderUploadForm = (props: Partial<React.ComponentProps<typeof Form>> = {}) =>
        renderForm({
            customIncludedFields: [GlobalConstants.NICKNAME, GlobalConstants.IMAGE_URL],
            ...props,
        });

    // jsdom's FormData reads files from an internal list that userEvent.upload never
    // fills, so push the file there for `new FormData(form)` to see it.
    const jsdomImpl = (wrapper: object) => {
        const implSymbol = Object.getOwnPropertySymbols(wrapper).find(
            (symbol) => symbol.description === "impl",
        );
        if (!implSymbol) throw new Error("Not a jsdom wrapper object");
        return (wrapper as any)[implSymbol];
    };

    const chooseFile = () => {
        const input = document.querySelector('input[type="file"]') as HTMLInputElement;
        const file = new File(["png"], "logo.png", { type: "image/png" });
        jsdomImpl(input).files.push(jsdomImpl(file));
        fireEvent.change(input);
    };

    beforeEach(() => {
        addNotificationMock.mockClear();
        vi.mocked(upload).mockReset();
        vi.mocked(useRouter).mockReturnValue({ push: vi.fn(), refresh: vi.fn() } as any);
        vi.mocked(useNotificationContext).mockReturnValue({
            addNotification: addNotificationMock,
        } as any);
    });

    it("validates the other fields before uploading anything", async () => {
        const action = vi.fn(async () => SUCCESS_MESSAGE);
        renderUploadForm({
            action,
            // "Johnny" is too short, so validation fails on a field unrelated to the file
            validationSchema: z.object({
                [GlobalConstants.NICKNAME]: z.string().min(10, "Too short"),
            }),
        });
        chooseFile();

        await submit();

        expect(await screen.findByText("Too short")).toBeInTheDocument();
        expect(upload).not.toHaveBeenCalled();
        expect(action).not.toHaveBeenCalled();
    });

    it("uploads the chosen file and hands its URL to the action", async () => {
        vi.mocked(upload).mockResolvedValue({ url: BLOB_URL } as any);
        let submitted: FormData | null = null;
        const action = vi.fn(async (formData: FormData) => {
            submitted = formData;
            return SUCCESS_MESSAGE;
        });
        renderUploadForm({
            action,
            validationSchema: z.object({
                [GlobalConstants.NICKNAME]: z.string(),
                [GlobalConstants.IMAGE_URL]: z.url().optional(),
            }),
        });
        chooseFile();

        await submit();

        await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
        expect(upload).toHaveBeenCalledTimes(1);
        expect(submitted!.get(GlobalConstants.IMAGE_URL)).toBe(BLOB_URL);
    });

    it("reports a failed upload once, abandons the submit and allows a retry", async () => {
        vi.mocked(upload).mockRejectedValue(new Error("quota exceeded"));
        const action = vi.fn(async () => SUCCESS_MESSAGE);
        renderUploadForm({ action });
        chooseFile();

        await submit();

        await waitFor(() =>
            expect(addNotificationMock).toHaveBeenCalledWith(
                "File upload failed: quota exceeded",
                "error",
            ),
        );
        expect(addNotificationMock).toHaveBeenCalledTimes(1);
        expect(action).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled();
        expect(screen.getByRole("textbox", { name: /nickname/i })).toHaveValue("Johnny");
    });

    it("shows the upload failure as an alert in alert mode", async () => {
        vi.mocked(upload).mockRejectedValue(new Error("quota exceeded"));
        renderUploadForm({ notificationType: "alert" });
        chooseFile();

        await submit();

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "File upload failed: quota exceeded",
        );
        expect(addNotificationMock).not.toHaveBeenCalled();
    });
});

describe("Form client validation", () => {
    const nicknameField = () => screen.getByRole("textbox", { name: /nickname/i });

    beforeEach(() => {
        addNotificationMock.mockClear();
        vi.mocked(useRouter).mockReturnValue({ push: vi.fn(), refresh: vi.fn() } as any);
        vi.mocked(useNotificationContext).mockReturnValue({
            addNotification: addNotificationMock,
        } as any);
    });

    it("anchors the issue to its field instead of a summary line", async () => {
        const action = vi.fn(async () => SUCCESS_MESSAGE);
        renderForm({
            action,
            validationSchema: z.object({
                [GlobalConstants.NICKNAME]: z.string().min(10, "Too short"),
            }),
        });

        await submit();

        expect(await screen.findByText("Too short")).toBeInTheDocument();
        expect(nicknameField()).toBeInvalid();
        expect(nicknameField()).toHaveAccessibleDescription("Too short");
        expect(screen.queryByText(/Error in field/)).not.toBeInTheDocument();
        expect(action).not.toHaveBeenCalled();
    });

    it("keeps a summary line for issues that have no rendered field", async () => {
        renderForm({
            validationSchema: z
                .object({ [GlobalConstants.NICKNAME]: z.string() })
                .refine(() => false, { message: "Whole form rejected" }),
        });

        await submit();

        expect(await screen.findByText("Whole form rejected")).toBeInTheDocument();
        expect(nicknameField()).not.toBeInvalid();
    });

    it("clears the field error once the corrected form validates", async () => {
        const action = vi.fn(async () => SUCCESS_MESSAGE);
        renderForm({
            action,
            editable: true,
            validationSchema: z.object({
                [GlobalConstants.NICKNAME]: z.string().min(10, "Too short"),
            }),
        });

        await submit();
        expect(await screen.findByText("Too short")).toBeInTheDocument();

        await userEvent.type(nicknameField(), " Appleseed");
        await userEvent.click(screen.getByRole("button", { name: "Submit" }));

        await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
        expect(screen.queryByText("Too short")).not.toBeInTheDocument();
        expect(nicknameField()).not.toBeInvalid();
    });
});
