"use client";

import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogProps,
    DialogTitle,
} from "@mui/material";
import {
    createContext,
    FC,
    ReactNode,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useUserContext } from "../../context/UserContext";
import GlobalLanguageTranslations from "../../GlobalLanguageTranslations";
import LanguageTranslations from "../LanguageTranslations";

type IsDirty = () => boolean;

interface FormDirtyContextValue {
    // Returns the matching unregister function
    register: (isDirty: IsDirty) => () => void; // eslint-disable-line no-unused-vars
}

// Form reads this with useContext and gets null when rendered outside a FormDialog
export const FormDirtyContext = createContext<FormDirtyContextValue | null>(null);

interface FormDialogProps {
    open: boolean;
    // Called once the dialog may actually close. Clear every piece of state
    // that opened it here; the Cancel button, backdrop and Escape all route through it.
    onClose: () => void;
    children: ReactNode;
    fullScreen?: boolean;
    fullWidth?: boolean;
    maxWidth?: DialogProps["maxWidth"];
}

/**
 * Dialog wrapper for Form. Owns the dismissal policy so no call site has to:
 * a pristine form closes on Cancel, backdrop or Escape like any modal, but a
 * form with unsaved input asks "Discard changes?" first. Forms inside register
 * their own dirty check through FormDirtyContext.
 */
const FormDialog: FC<FormDialogProps> = ({
    open,
    onClose,
    children,
    fullScreen,
    fullWidth = true,
    maxWidth,
}) => {
    const { language } = useUserContext();
    const dirtyChecks = useRef(new Set<IsDirty>());
    const [confirmOpen, setConfirmOpen] = useState(false);

    const register = useCallback((isDirty: IsDirty) => {
        dirtyChecks.current.add(isDirty);
        return () => {
            dirtyChecks.current.delete(isDirty);
        };
    }, []);
    const contextValue = useMemo(() => ({ register }), [register]);

    // A parent closing the dialog on success should also drop a pending prompt
    useEffect(() => {
        if (!open) setConfirmOpen(false);
    }, [open]);

    const requestClose = () => {
        const dirty = [...dirtyChecks.current].some((isDirty) => isDirty());
        if (dirty) setConfirmOpen(true);
        else onClose();
    };

    const discard = () => {
        setConfirmOpen(false);
        onClose();
    };

    return (
        <FormDirtyContext.Provider value={contextValue}>
            <Dialog
                open={open}
                onClose={requestClose}
                fullScreen={fullScreen}
                fullWidth={fullWidth}
                maxWidth={maxWidth}
            >
                {children}
                <Button onClick={requestClose}>
                    {GlobalLanguageTranslations.cancel[language]}
                </Button>
            </Dialog>
            <Dialog
                open={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle>{LanguageTranslations.discardChangesTitle[language]}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {LanguageTranslations.discardChangesBody[language]}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmOpen(false)}>
                        {LanguageTranslations.keepEditing[language]}
                    </Button>
                    <Button color="error" variant="contained" onClick={discard}>
                        {LanguageTranslations.discard[language]}
                    </Button>
                </DialogActions>
            </Dialog>
        </FormDirtyContext.Provider>
    );
};

export default FormDialog;
