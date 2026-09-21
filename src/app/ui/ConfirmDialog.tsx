"use client";
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import { FC } from "react";
import LanguageTranslations from "./LanguageTranslations";
import GlobalLanguageTranslations from "../GlobalLanguageTranslations";
import { useUserContext } from "../context/UserContext";

interface ConfirmDialogProps {
    open: boolean;
    text?: string;
    onProceed: () => void;
    onCancel: () => void;
    isPending?: boolean;
}

/**
 * "Are you sure?" dialog with Proceed / Cancel, for callers that trigger a
 * confirmation from something other than a button click (e.g. a form submit).
 * ConfirmButton renders the same dialog with the trigger button built in.
 */
const ConfirmDialog: FC<ConfirmDialogProps> = ({
    open,
    text,
    onProceed,
    onCancel,
    isPending = false,
}) => {
    const { language } = useUserContext();
    const theme = useTheme();
    const isSmallScreen = useMediaQuery(theme.breakpoints.down("sm"));

    return (
        <Dialog fullScreen={isSmallScreen} open={open} onClose={onCancel} maxWidth="sm" fullWidth>
            <DialogTitle>{LanguageTranslations.confirm[language]}</DialogTitle>
            <DialogContent>
                <DialogContentText>
                    {text || LanguageTranslations.areYouSure[language]}
                </DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button variant="contained" disabled={isPending} onClick={onProceed}>
                    {LanguageTranslations.proceed[language]}
                </Button>
                <Button disabled={isPending} onClick={onCancel}>
                    {GlobalLanguageTranslations.cancel[language]}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ConfirmDialog;
