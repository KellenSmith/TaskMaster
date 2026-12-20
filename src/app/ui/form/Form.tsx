"use client";

import {
    Alert,
    Button,
    Card,
    CardContent,
    Checkbox,
    CircularProgress,
    Divider,
    FormControl,
    FormControlLabel,
    FormHelperText,
    IconButton,
    Stack,
    TextField,
    Typography,
    useTheme,
} from "@mui/material";
import type { AlertColor } from "@mui/material/Alert";
import {
    useState,
    FC,
    useTransition,
    FormEvent,
    useMemo,
    ReactNode,
    useRef,
    useContext,
    useEffect,
} from "react";
import {
    FieldLabels,
    RenderedFields,
    selectFieldOptions,
    RequiredFields,
    datePickerFields,
    richTextFields,
    checkboxFields,
    priceFields,
    multiLineTextFields,
    explanatoryTexts,
    fileUploadFields,
    loginOtpFields,
} from "./FieldCfg";
import { Cancel, Edit, Info } from "@mui/icons-material";
import FileUploadField from "./FileUploadField";
import LoginOtpField from "./LoginOtpField";
import RichTextField from "./RichTextField";
import AutocompleteWrapper, { CustomOptionProps } from "./AutocompleteWrapper";
import { useNotificationContext } from "../../context/NotificationContext";
import z, { ZodType } from "zod";
import { allowRedirectException, formatPrice } from "../utils";
import dayjs, { Dayjs } from "dayjs";
import { useUserContext } from "../../context/UserContext";
import GlobalLanguageTranslations from "../../GlobalLanguageTranslations";
import LanguageTranslations from "../LanguageTranslations";
import { upload } from "@vercel/blob/client";
import LocalizedDateTimePicker from "./LocalizedDateTimePicker";
import { localTimeZone } from "../../lib/localization/date-constants";
import { useRouter } from "next/navigation";
import { FormDirtyContext } from "./FormDialog";
import ConfirmDialog from "../ConfirmDialog";

// Stable string of every submittable value, for change detection.
// Files compare by name and size rather than identity.
const serializeFormData = (form: HTMLFormElement): string =>
    [...new FormData(form).entries()]
        .map(
            ([key, value]) =>
                `${key}=${value instanceof File ? `${value.name}:${value.size}` : value}`,
        )
        .join("&");

interface FormProps {
    name: string;
    buttonLabel?: string;
    action?: (formData: FormData) => Promise<string>; // eslint-disable-line no-unused-vars
    validationSchema?: ZodType<object>;
    // Allowed to be any because FormData can contain different types of values
    // from any entity which use the Form component
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    defaultValues?: { [key: string]: any };
    customOptions?: { [key: string]: CustomOptionProps[] }; // Additional options for Autocomplete field , if needed
    customReadOnlyFields?: string[]; // Fields that should be read-only even if editMode is true
    customIncludedFields?: string[]; // Include extra fields which are not preconfigured in FieldCfg.ts
    customRequiredFields?: string[]; // Include extra fields which are required but not preconfigured in FieldCfg.ts
    customInfoTexts?: { [key: string]: string }; // Include extra information texts for specific fields
    customCheckboxLabels?: { [key: string]: ReactNode }; // Replace checkbox labels, e.g. to include a link
    readOnly?: boolean;
    editable?: boolean;
    // "toast" (default) shows outcomes as toasts. "alert" shows them in the form as an alert
    // that stays until the next submit: use it where a fading toast is easy to miss.
    notificationType?: "toast" | "alert";
    // Called with the action's result instead of showing it, for pages that change view on success
    onSuccess?: (result: string) => void; // eslint-disable-line no-unused-vars
    // When set, submitting first asks "Are you sure?" with this text and only runs
    // the action on Proceed. For actions that can't be undone, like a mass email.
    confirmText?: string;
}

const Form: FC<FormProps> = ({
    name,
    buttonLabel,
    action,
    validationSchema,
    defaultValues,
    customOptions = {},
    customReadOnlyFields = [],
    customIncludedFields = [],
    customRequiredFields = [],
    customInfoTexts = {},
    customCheckboxLabels = {},
    readOnly = true,
    editable = true,
    notificationType = "toast",
    onSuccess,
    confirmText,
}) => {
    const theme = useTheme();
    const { language } = useUserContext();
    // Issues that could not be anchored to a rendered field
    const [validationError, setValidationError] = useState<string | null>(null);
    // First issue per field, shown as that field's helper text
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    // Submission parked while the confirmation dialog is open
    const [pendingFormData, setPendingFormData] = useState<FormData | null>(null);
    const [isPending, startTransition] = useTransition();
    const [editMode, setEditMode] = useState(!readOnly);
    const { addNotification } = useNotificationContext();
    // The last submit's outcome, when notificationType is "alert"
    const [outcome, setOutcome] = useState<{ severity: AlertColor; message: string } | null>(null);
    const notify = (message: string, severity: AlertColor) => {
        if (notificationType === "alert") setOutcome({ severity, message });
        else addNotification(message, severity);
    };
    const renderedFields = useMemo(
        () => [...(RenderedFields?.[name] || []), ...(customIncludedFields || [])],
        [name, customIncludedFields],
    );
    const requiredFields = useMemo(
        () => [
            ...(name in RequiredFields ? RequiredFields[name] : []),
            ...(customRequiredFields || []),
        ],
        [name, customRequiredFields],
    );
    const router = useRouter();

    // Dirty tracking for FormDialog. Comparing FormData snapshots also catches hidden
    // inputs that Autocomplete, date pickers and rich text set without input events.
    const formRef = useRef<HTMLFormElement>(null);
    const snapshotRef = useRef<string | null>(null);
    const dirtyContext = useContext(FormDirtyContext);

    useEffect(() => {
        if (editMode && formRef.current) snapshotRef.current = serializeFormData(formRef.current);
    }, [editMode]);

    const isDirty = () =>
        editMode &&
        snapshotRef.current !== null &&
        !!formRef.current &&
        serializeFormData(formRef.current) !== snapshotRef.current;
    // Registered once; reads the latest closure through the ref
    const isDirtyRef = useRef(isDirty);
    isDirtyRef.current = isDirty;
    useEffect(() => dirtyContext?.register(() => isDirtyRef.current()), [dirtyContext]);

    const uploadFileAndGetUrl = async (file: File): Promise<string> => {
        // ✅ SECURITY: Client-side file validation
        const maxSize = 5 * 1024 * 1024; // 5MB
        const allowedTypes = [
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "application/pdf",
        ];

        // Validate file size
        if (file.size > maxSize) {
            throw new Error(
                LanguageTranslations.fileTooLarge[language](Math.round(maxSize / 1024 / 1024)),
            );
        }

        // Validate file type
        if (!allowedTypes.includes(file.type)) {
            throw new Error(
                LanguageTranslations.fileTypeNotAllowed[language](allowedTypes.join(", ")),
            );
        }

        // Validate file extension
        const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp", ".pdf"];
        const extension = file.name.toLowerCase().match(/\.[^.]+$/)?.[0];
        if (!extension || !allowedExtensions.includes(extension)) {
            throw new Error(
                LanguageTranslations.fileExtensionNotAllowed[language](
                    allowedExtensions.join(", "),
                ),
            );
        }

        // Sanitize filename
        const sanitizedName = file.name
            .replace(/[/\\]/g, "")
            // eslint-disable-next-line no-control-regex
            .replace(/[\x00-\x1f\x80-\x9f]/g, "")
            .replace(/[<>:"|?*]/g, "")
            .substring(0, 100);

        const newBlob = await upload(`${name}/${sanitizedName}`, file, {
            access: "public",
            handleUploadUrl: "/api/file-upload",
            clientPayload: JSON.stringify({
                type: file.type,
                name: file.name,
                size: file.size,
            }),
        });
        return newBlob.url;
    };

    // Replaces each chosen file with its uploaded URL. Throws with a localized
    // message; the caller reports it, so nothing is toasted from here.
    const uploadFiles = async (formData: FormData): Promise<FormData> => {
        // Use a copy of the keys to avoid iterator issues when modifying FormData
        for (const fieldId of [...formData.keys()]) {
            if (!fileUploadFields.includes(fieldId)) continue;
            const file = formData.get(fieldId) as File;
            if (!file?.name || file.size === 0) {
                // Remove empty file entries to avoid overwriting existing data with empty values
                formData.delete(fieldId);
                continue;
            }
            try {
                formData.set(fieldId, await uploadFileAndGetUrl(file));
            } catch (error) {
                const detail = error instanceof Error ? `: ${error.message}` : "";
                throw new Error(`${LanguageTranslations.fileUploadFailed[language]}${detail}`, {
                    cause: error,
                });
            }
        }
        return formData;
    };

    // File fields still hold a File, not the URL the schema expects, so skip them here:
    // uploadFileAndGetUrl checks the file and the server re-validates the URL.
    const withoutFiles = (formData: FormData): FormData => {
        const copy = new FormData();
        for (const [key, value] of formData.entries())
            if (!(value instanceof File)) copy.append(key, value);
        return copy;
    };

    const validateFormData = (formData: FormData): z.infer<typeof validationSchema> | null => {
        const formDataObject = Object.fromEntries(withoutFiles(formData));
        if (!validationSchema) return formDataObject;
        const result = validationSchema.safeParse(formDataObject);
        if (result.success) {
            setFieldErrors({});
            setValidationError(null);
            return result.data;
        }

        // Anchor each issue to its field. Issues on something that is not rendered
        // (a form-level refine, a field outside renderedFields) fall back to a summary line.
        const nextFieldErrors: Record<string, string> = {};
        const unanchored: string[] = [];
        for (const issue of result.error.issues) {
            const fieldId = issue.path.length > 0 ? String(issue.path[0]) : null;
            if (fieldId && renderedFields.includes(fieldId)) {
                nextFieldErrors[fieldId] ??= issue.message;
                continue;
            }
            const label = fieldId ? (FieldLabels[fieldId]?.[language] as string) : undefined;
            unanchored.push(
                label
                    ? `${LanguageTranslations.errorInField[language]} ${label}: ${issue.message}`
                    : issue.message,
            );
        }
        setFieldErrors(nextFieldErrors);
        if (unanchored.length > 0) setValidationError(unanchored.join(". "));
        else if (Object.keys(nextFieldErrors).length === 0)
            setValidationError(LanguageTranslations.unknownValidationError[language]);
        else setValidationError(null);

        // On a long form the failing field may be off-screen from the submit button
        const firstErrorField = Object.keys(nextFieldErrors)[0];
        if (firstErrorField)
            formRef.current
                ?.querySelector(`[data-field-id="${firstErrorField}"]`)
                ?.scrollIntoView?.({ block: "center", behavior: "smooth" });
        return null;
    };

    const submitForm = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        // Ensure action is available before proceeding
        if (!action || typeof action !== "function") {
            addNotification(LanguageTranslations.formActionUnavailable[language], "error");
            return;
        }

        // Read the fields now; the event target is gone by the time a confirmation resolves
        const formData = new FormData(event.currentTarget);
        if (confirmText) setPendingFormData(formData);
        else runSubmit(formData);
    };

    const confirmSubmit = () => {
        if (!pendingFormData) return;
        setPendingFormData(null);
        runSubmit(pendingFormData);
    };

    const runSubmit = (formData: FormData) => {
        if (!action) return;
        setOutcome(null);
        startTransition(async () => {
            // Validate first: a typo in another field should not cost the user the
            // upload wait, nor leave an orphaned blob in storage
            if (!validateFormData(formData)) return;
            try {
                const formDataWithFileUrls = await uploadFiles(formData);
                const submitResult = await action(formDataWithFileUrls);
                // What was just saved is the new baseline
                if (formRef.current) snapshotRef.current = serializeFormData(formRef.current);
                if (onSuccess) onSuccess(submitResult);
                else notify(submitResult, "success");
                if (!(editable && !readOnly)) setEditMode(false);
                router.refresh();
            } catch (error) {
                allowRedirectException(error);
                if (error && typeof error === "object" && "message" in error)
                    notify(error.message as string, "error");
                else throw error;
            }
        });
    };

    // Make the Form rerender fields when default values change
    const getFieldCompKey = (fieldId: string): string => `${fieldId}-${defaultValues?.[fieldId]}`;

    const getDefaultValue = (fieldId: string) => {
        if (defaultValues?.[fieldId]) {
            if (priceFields.includes(fieldId)) return formatPrice(defaultValues[fieldId] as number);
            if (datePickerFields.includes(fieldId))
                return dayjs.utc(
                    dayjs(defaultValues[fieldId] as Dayjs)
                        .tz(localTimeZone)
                        .minute(0)
                        .second(0)
                        .millisecond(0),
                );

            return defaultValues[fieldId];
        }

        if (datePickerFields.includes(fieldId))
            return requiredFields.includes(fieldId)
                ? dayjs.utc(dayjs().tz(localTimeZone).hour(18).minute(0).second(0).millisecond(0))
                : null;
        if (checkboxFields.includes(fieldId)) return false;
        return null;
    };

    const getFieldComp = (fieldId: string) => {
        if (fieldId in selectFieldOptions || customOptions[fieldId]) {
            return (
                <AutocompleteWrapper
                    key={getFieldCompKey(fieldId)}
                    fieldId={fieldId}
                    label={FieldLabels[fieldId][language] as string}
                    editMode={editMode}
                    defaultValue={defaultValues?.[fieldId] as string | string[]}
                    customReadOnlyFields={customReadOnlyFields}
                    customOptions={customOptions[fieldId]}
                    required={requiredFields.includes(fieldId)}
                    error={!!fieldErrors[fieldId]}
                    helperText={fieldErrors[fieldId]}
                />
            );
        }
        if (datePickerFields.includes(fieldId)) {
            return (
                <LocalizedDateTimePicker
                    key={getFieldCompKey(fieldId)}
                    fieldId={fieldId}
                    disabled={!editMode || customReadOnlyFields.includes(fieldId)}
                    label={FieldLabels[fieldId][language] as string}
                    defaultValue={getDefaultValue(fieldId) as Dayjs}
                    required={requiredFields.includes(fieldId)}
                    error={!!fieldErrors[fieldId]}
                    helperText={fieldErrors[fieldId]}
                />
            );
        }
        if (checkboxFields.includes(fieldId))
            return (
                <FormControl key={getFieldCompKey(fieldId)} error={!!fieldErrors[fieldId]}>
                    <FormControlLabel
                        required={requiredFields.includes(fieldId)}
                        control={
                            <Checkbox
                                name={fieldId}
                                disabled={!editMode || customReadOnlyFields.includes(fieldId)}
                                defaultChecked={(getDefaultValue(fieldId) as boolean) || false}
                            />
                        }
                        label={
                            customCheckboxLabels[fieldId] ??
                            (FieldLabels[fieldId][language] as string)
                        }
                    />
                    {fieldErrors[fieldId] && (
                        <FormHelperText>{fieldErrors[fieldId]}</FormHelperText>
                    )}
                </FormControl>
            );
        if (richTextFields.includes(fieldId)) {
            return (
                <RichTextField
                    key={getFieldCompKey(fieldId)}
                    fieldId={fieldId}
                    editMode={editMode || customReadOnlyFields.includes(fieldId)}
                    defaultValue={(defaultValues?.[fieldId] as string) || ""}
                    error={!!fieldErrors[fieldId]}
                    helperText={fieldErrors[fieldId]}
                />
            );
        }
        if (loginOtpFields.includes(fieldId))
            return (
                <LoginOtpField
                    key={getFieldCompKey(fieldId)}
                    fieldId={fieldId}
                    label={FieldLabels[fieldId][language] as string}
                    error={!!fieldErrors[fieldId]}
                />
            );
        if (fileUploadFields.includes(fieldId)) {
            // FileUploadField renders the file button + filename. It includes the input named by fieldId
            return (
                <FileUploadField
                    key={getFieldCompKey(fieldId)}
                    fieldId={fieldId}
                    editMode={editMode}
                    customReadOnlyFields={customReadOnlyFields}
                    error={!!fieldErrors[fieldId]}
                    helperText={fieldErrors[fieldId]}
                />
            );
        }
        return (
            <TextField
                disabled={!editMode || customReadOnlyFields.includes(fieldId)}
                key={getFieldCompKey(fieldId)}
                label={FieldLabels[fieldId][language] as string}
                name={fieldId}
                defaultValue={getDefaultValue(fieldId)}
                required={requiredFields.includes(fieldId)}
                multiline={multiLineTextFields.includes(fieldId)}
                error={!!fieldErrors[fieldId]}
                helperText={fieldErrors[fieldId]}
            />
        );
    };

    const getInfoTextComp = (fieldId: string) => {
        const infoText = customInfoTexts[fieldId] || explanatoryTexts[fieldId]?.[language];
        if (!infoText) return null;
        return (
            <Stack key={getFieldCompKey(fieldId) + "-infotext"}>
                <Divider />
                <Card sx={{ py: 1 }}>
                    <Stack direction="row" spacing={1}>
                        {<Info sx={{ color: theme.palette.primary.main }} />}
                        {infoText.split("\n").map((line, index) => (
                            <Typography key={index} variant="subtitle2" color="primary">
                                {line}
                            </Typography>
                        ))}
                    </Stack>
                </Card>
            </Stack>
        );
    };

    return (
        <>
            {/* Outside the form element so Proceed can never double as a submit button */}
            {confirmText && (
                <ConfirmDialog
                    open={pendingFormData !== null}
                    text={confirmText}
                    onProceed={confirmSubmit}
                    onCancel={() => setPendingFormData(null)}
                />
            )}
            <Card
                component="form"
                ref={formRef}
                onSubmit={submitForm}
                sx={{ overflowY: "auto", width: "100%" }}
            >
                {editable && (
                    <Stack
                        direction="row"
                        sx={{
                            justifyContent: "flex-end",
                            alignItems: "center",
                        }}
                    >
                        {editable && (
                            <IconButton
                                sx={{ marginRight: 2 }}
                                onClick={() => setEditMode(!editMode)}
                            >
                                {editMode && editable ? <Cancel /> : <Edit />}
                            </IconButton>
                        )}
                    </Stack>
                )}
                <CardContent sx={{ display: "flex", flexDirection: "column", rowGap: 2 }}>
                    <Stack spacing={2}>
                        {renderedFields.map((fieldId) => (
                            <Stack key={fieldId} data-field-id={fieldId}>
                                {getInfoTextComp(fieldId)}
                                {getFieldComp(fieldId)}
                            </Stack>
                        ))}
                        {validationError && (
                            <Typography color="error">{validationError}</Typography>
                        )}
                    </Stack>
                    {editMode && (
                        <Button type="submit" variant="contained" disabled={isPending}>
                            {buttonLabel || GlobalLanguageTranslations.save[language]}
                            {isPending && <CircularProgress size={20} sx={{ marginLeft: 2 }} />}
                        </Button>
                    )}
                    {outcome && <Alert severity={outcome.severity}>{outcome.message}</Alert>}
                </CardContent>
            </Card>
        </>
    );
};

export default Form;
