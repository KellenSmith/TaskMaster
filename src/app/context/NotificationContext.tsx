"use client";

import {
    createContext,
    FC,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { Alert, IconButton, Portal, Stack } from "@mui/material";
import { Close } from "@mui/icons-material";
import type { AlertColor } from "@mui/material/Alert";
import { useUserContext } from "./UserContext";
import GlobalLanguageTranslations from "../GlobalLanguageTranslations";

/** Stays under the nav bar until removed, unlike a toast. */
export interface Banner {
    id: string;
    severity: AlertColor;
    message: string;
    action?: ReactNode;
    onDismiss?: () => void; // Makes the banner dismissible
}

interface NotificationContextValue {
    // eslint-disable-next-line no-unused-vars
    addNotification: (msg: string, severity: AlertColor) => void;
    // Adds the banner, or updates the one with the same id
    showBanner: (banner: Banner) => void; // eslint-disable-line no-unused-vars
    removeBanner: (id: string) => void; // eslint-disable-line no-unused-vars
}

export const NotificationContext = createContext<NotificationContextValue | null>(null);

// Separate, so showing a banner doesn't rerender every component that can notify
const BannersContext = createContext<Banner[]>([]);

export const useNotificationContext = () => {
    const context = useContext(NotificationContext);
    if (!context)
        throw new Error("useNotificationContext must be used within NotificationContextProvider");
    return context;
};

interface NotificationContextProviderProps {
    children: ReactNode;
}

interface NotificationToastProps {
    id: number;
    msg: string;
    severity: AlertColor;
    removeNotification: (id: number) => void; // eslint-disable-line no-unused-vars
}

const NotificationToast: FC<NotificationToastProps> = ({
    id,
    msg,
    severity,
    removeNotification,
}) => {
    const deleteThisNotification = useCallback(
        () => removeNotification(id),
        [id, removeNotification],
    );

    useEffect(() => {
        // Errors often carry something the user has to act on (payment failed,
        // apply for membership instead). They stay until dismissed.
        if (severity === "error") return;
        const timeoutDuration = msg.length > 30 ? 8000 : 5000;
        const timer = setTimeout(deleteThisNotification, timeoutDuration);
        return () => clearTimeout(timer);
    }, [deleteThisNotification, msg, severity]);

    return (
        <Alert severity={severity as AlertColor} onClose={deleteThisNotification}>
            {msg}
        </Alert>
    );
};

/** Renders the current banners where it is placed in the layout. */
export const NotificationBanners: FC = () => {
    const banners = useContext(BannersContext);
    const { removeBanner } = useNotificationContext();
    const { language } = useUserContext();

    return banners.map(({ id, severity, message, action, onDismiss }) => (
        <Alert
            key={id}
            severity={severity}
            sx={{ borderRadius: 0, alignItems: "center" }}
            action={
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    {action}
                    {onDismiss && (
                        <IconButton
                            size="small"
                            color="inherit"
                            aria-label={GlobalLanguageTranslations.dismiss[language]}
                            onClick={() => {
                                removeBanner(id);
                                onDismiss();
                            }}
                        >
                            <Close fontSize="small" />
                        </IconButton>
                    )}
                </Stack>
            }
        >
            {message}
        </Alert>
    ));
};

const NotificationContextProvider: FC<NotificationContextProviderProps> = ({ children }) => {
    const [notifications, setNotifications] = useState<
        { id: number; msg: string; severity: AlertColor }[]
    >([]);

    // A ref, so toasts added in the same tick never share an id
    const nextNotificationId = useRef(1);
    const [banners, setBanners] = useState<Banner[]>([]);

    const addNotification = useCallback((msg: string, severity: AlertColor) => {
        const id = nextNotificationId.current++;
        setNotifications((prev) => [...prev, { id, msg, severity }]);
    }, []);

    const removeNotification = useCallback((id: number) => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, []);

    const showBanner = useCallback((banner: Banner) => {
        setBanners((prev) =>
            prev.some((b) => b.id === banner.id)
                ? prev.map((b) => (b.id === banner.id ? banner : b))
                : [...prev, banner],
        );
    }, []);

    const removeBanner = useCallback((id: string) => {
        setBanners((prev) => prev.filter((b) => b.id !== id));
    }, []);

    // Stable, so it's safe in effect dependencies
    const contextValue = useMemo(
        () => ({ addNotification, showBanner, removeBanner }),
        [addNotification, showBanner, removeBanner],
    );

    return (
        <NotificationContext.Provider value={contextValue}>
            <BannersContext.Provider value={banners}>{children}</BannersContext.Provider>

            <Portal>
                <Stack
                    spacing={1}
                    sx={{
                        position: "fixed",
                        top: 16,
                        right: 16,
                        zIndex: 9999,
                        maxWidth: 400,
                        width: "100%",
                        "@media (max-width: 600px)": {
                            left: 16,
                            right: 16,
                            maxWidth: "none",
                        },
                    }}
                >
                    {notifications.map((notification) => (
                        <NotificationToast
                            key={notification.id}
                            id={notification.id}
                            msg={notification.msg}
                            severity={notification.severity}
                            removeNotification={removeNotification}
                        />
                    ))}
                </Stack>
            </Portal>
        </NotificationContext.Provider>
    );
};

export default NotificationContextProvider;
