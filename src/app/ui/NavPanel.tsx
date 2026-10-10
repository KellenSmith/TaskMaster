"use client";

import { use, useMemo, useState } from "react";
import {
    AppBar,
    Toolbar,
    Box,
    List,
    ListItem,
    Button,
    Divider,
    IconButton,
    SwipeableDrawer,
    ListSubheader,
    Stack,
    useTheme,
    useMediaQuery,
    Link,
    Typography,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import LogoutIcon from "@mui/icons-material/Logout";
import LoginIcon from "@mui/icons-material/Login";
import GlobalConstants from "../GlobalConstants";
import { useUserContext } from "../context/UserContext";
import { isUserAdmin, clientRedirect, getRelativeUrl, getAbsoluteUrl } from "../lib/utils";
import { useMembershipState } from "../context/use-membership-state";
import { isMembershipActive } from "../lib/membership/membership-utils";
import { Cancel, ChevronLeft, Delete, Edit } from "@mui/icons-material";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOrganizationSettingsContext } from "../context/OrganizationSettingsContext";
import { useNotificationContext } from "../context/NotificationContext";
import LanguageMenu from "./LanguageMenu";
import AppBarActions, { AppBarActionsSkeleton } from "./AppBarActions";
import ErrorBoundarySuspense from "./ErrorBoundarySuspense";
import LanguageTranslations from "./LanguageTranslations";
import LoginLanguageTranslations from "../(pages)/login/LanguageTranslations";
import OrderLanguageTranslations from "../(pages)/order/LanguageTranslations";
import ApplyLanguageTranslations from "../(pages)/apply/LanguageTranslations";
import Image from "next/image";
import { isUserAuthorized, routeTreeConfig } from "../lib/auth/auth-utils";
import { logOut } from "../lib/user-actions";
import Form from "./form/Form";
import FormDialog from "./form/FormDialog";
import { InfoPageCreateSchema } from "../lib/zod-schemas";
import { createInfoPage, deleteInfoPage, updateInfoPage } from "../lib/info-page-actions";
import GlobalLanguageTranslations from "../GlobalLanguageTranslations";
import {
    allowRedirectException,
    getPrivacyPolicyUrl,
    getTermsOfMembershipUrl,
    getTermsOfPurchaseUrl,
} from "./utils";
import ConfirmButton from "./ConfirmButton";
import { Prisma } from "../../prisma/generated/browser";

const NavPanel = () => {
    const [drawerOpen, setDrawerOpen] = useState(false);
    const isIOSDevice = useMemo(
        () => typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent),
        [],
    );
    const { user, editMode, setEditMode, language } = useUserContext();
    const { state: membershipState } = useMembershipState();
    const { organizationSettings, infopagesPromise } = useOrganizationSettingsContext();
    const { addNotification } = useNotificationContext();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [addInfoPageDialogOpen, setAddInfoPageDialogOpen] = useState(false);
    const [updateInfoPageId, setUpdateInfoPageId] = useState<string | null>(null);
    const theme = useTheme();
    const isSmallScreen = useMediaQuery(theme.breakpoints.down("md"));
    const infoPages = use(infopagesPromise);

    const toggleDrawerOpen = () => {
        setDrawerOpen((prev) => !prev);
    };

    const logOutAction = async () => {
        try {
            await logOut();
            // If logout is successful, redirect exception is thrown
            // We do not expect to run this line
            addNotification(LanguageTranslations.failedToLogOut[language], "error");
            setDrawerOpen(false);
        } catch (error) {
            try {
                allowRedirectException(error);
                // If we reach here, it was not a redirect exception
                throw error;
            } catch (redirectError) {
                // Close drawer before redirecting
                setDrawerOpen(false);
                throw redirectError;
            }
        }
    };

    const hiddenRoutes = [
        GlobalConstants.LOGIN,
        GlobalConstants.ORDER,
        GlobalConstants.TASK,
        GlobalConstants.APPLY,
        GlobalConstants.CALENDAR_POST,
        GlobalConstants.TICKET,
        GlobalConstants.INFO_PAGE,
        GlobalConstants.YEAR_WHEEL,
    ];
    !user && hiddenRoutes.push(GlobalConstants.HOME);

    const createInfoPageAction = async (formData: FormData) => {
        try {
            await createInfoPage(formData);
            setAddInfoPageDialogOpen(false);
            return GlobalLanguageTranslations.successfulSave[language];
        } catch (error) {
            allowRedirectException(error);
            throw new Error(GlobalLanguageTranslations.failedSave[language], { cause: error });
        }
    };

    const updateInfoPageAction = async (formData: FormData) => {
        if (!updateInfoPageId) {
            throw new Error("No InfoPage ID provided for update");
        }
        try {
            await updateInfoPage(formData, updateInfoPageId, language);
            setUpdateInfoPageId(null);
            return GlobalLanguageTranslations.successfulSave[language];
        } catch (error) {
            allowRedirectException(error);
            throw new Error(GlobalLanguageTranslations.failedSave[language], { cause: error });
        }
    };

    const deleteInfoPageAction = async (infoPageId: string) => {
        if (!infoPageId) {
            throw new Error("No InfoPage ID provided for delete");
        }
        try {
            // Convert search params to key-value pairs
            const objectSearchParams = {} as { [key: string]: string };
            searchParams.forEach((value, key) => {
                objectSearchParams[key] = value;
            });
            const requestUrl = getAbsoluteUrl([pathname], objectSearchParams);
            await deleteInfoPage(infoPageId, requestUrl);
            addNotification(GlobalLanguageTranslations.successfulDelete[language], "success");

            // If currently viewing the deleted info page, redirect to dashboard
            if (
                pathname === getRelativeUrl([GlobalConstants.INFO_PAGE]) &&
                searchParams.get(GlobalConstants.INFO_PAGE_ID) === infoPageId
            )
                clientRedirect(router, [GlobalConstants.DASHBOARD]);
        } catch (error) {
            allowRedirectException(error);
            addNotification(GlobalLanguageTranslations.failedDelete[language], "error");
        }
    };

    const getInfoPageNavButton = (
        infoPage: Prisma.InfoPageGetPayload<{
            include: { titleText: { include: { translations: true } } };
        }>,
    ) => {
        return (
            <ListItem key={infoPage.id} dense>
                <Button
                    fullWidth
                    sx={{ justifyContent: "flex-start" }}
                    onClick={() => {
                        setDrawerOpen(false);
                        clientRedirect(router, [GlobalConstants.INFO_PAGE], {
                            [GlobalConstants.INFO_PAGE_ID]: infoPage.id,
                        });
                    }}
                >
                    {getInfoPageTitle(infoPage)}
                </Button>
                {editMode && (
                    <Stack direction="row">
                        <Button
                            sx={{ minWidth: "20px" }}
                            onClick={() => setUpdateInfoPageId(infoPage.id)}
                        >
                            {<Edit fontSize="small" />}
                        </Button>
                        <ConfirmButton
                            buttonProps={{ sx: { minWidth: "20px" } }}
                            aria-label="delete info page"
                            onClick={() => deleteInfoPageAction(infoPage.id)}
                        >
                            <Delete fontSize="small" />
                        </ConfirmButton>
                    </Stack>
                )}
            </ListItem>
        );
    };

    const getInfoPageTitle = (
        infoPage: Prisma.InfoPageGetPayload<{
            include: { titleText: { include: { translations: true } } };
        }>,
    ) => {
        const titleTextContent = infoPage?.titleText;
        if (!titleTextContent) return "No title";
        const titleInLanguage = titleTextContent.translations.find((t) => t.language === language);

        if (titleInLanguage && titleInLanguage.text.trim() !== "") return titleInLanguage.text;

        if (!infoPage.titleText) return "No title found";
        return infoPage.titleText.translations.find((t) => t.language === language)?.text || "";
    };

    const getInfoPageDefaultValues = (infoPageId: string | null) => {
        if (!infoPageId) return {};
        const infoPage = infoPages.find((ip) => ip.id === infoPageId);
        if (!infoPage) return {};
        return {
            [GlobalConstants.TITLE]: getInfoPageTitle(infoPage),
            ...infoPage,
        };
    };

    // Logo click: anonymous users go home, active members to the dashboard,
    // everyone else to their membership status on the profile page.
    const logoTarget = !user
        ? GlobalConstants.HOME
        : isMembershipActive(membershipState)
          ? GlobalConstants.DASHBOARD
          : GlobalConstants.PROFILE;

    return (
        <>
            <AppBar position="static">
                <Toolbar sx={{ gap: 1 }}>
                    <IconButton
                        edge="start"
                        color="inherit"
                        aria-label="open navigation"
                        onClick={toggleDrawerOpen}
                    >
                        <MenuIcon />
                    </IconButton>
                    <Box
                        sx={{
                            flexGrow: 1,
                            display: "flex",
                            justifyContent: { xs: "flex-start", md: "center" },
                            alignItems: "center",
                            // Lets a wide logo shrink instead of pushing the CTAs off screen
                            minWidth: 0,
                            overflow: "hidden",
                        }}
                    >
                        {organizationSettings?.logo_url ? (
                            <Image
                                priority={true}
                                src={organizationSettings.logo_url}
                                alt={process.env.NEXT_PUBLIC_ORG_NAME || "TaskMaster"}
                                title={process.env.NEXT_PUBLIC_ORG_NAME || "TaskMaster"}
                                height={40}
                                width={200}
                                style={{
                                    cursor: "pointer",
                                    height: "auto",
                                    width: "auto",
                                    // Shrink a wide logo to fit beside the CTAs instead of cropping it
                                    maxWidth: "100%",
                                }}
                                onClick={() => clientRedirect(router, [logoTarget])}
                            />
                        ) : (
                            <Typography variant="h5">
                                {process.env.NEXT_PUBLIC_ORG_NAME || "TaskMaster"}
                            </Typography>
                        )}
                    </Box>
                    {/* A failed tickets fetch just hides the CTAs rather than breaking the bar */}
                    <ErrorBoundarySuspense
                        fallback={<AppBarActionsSkeleton />}
                        errorFallback={null}
                    >
                        <AppBarActions />
                    </ErrorBoundarySuspense>
                    <LanguageMenu />
                </Toolbar>
            </AppBar>
            <SwipeableDrawer
                anchor="left"
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                onOpen={() => setDrawerOpen(true)}
                disableBackdropTransition={isIOSDevice}
                disableDiscovery={isIOSDevice}
                slotProps={{
                    paper: {
                        sx: {
                            width: { xs: "85vw", sm: 320 },
                            height: "100vh",
                            display: "flex",
                            flexDirection: "column",
                        },
                    },
                }}
            >
                <IconButton
                    sx={{ alignSelf: "flex-end", m: 1 }}
                    onClick={toggleDrawerOpen}
                    aria-label="close navigation"
                >
                    <ChevronLeft />
                </IconButton>
                <Divider />
                <List sx={{ flex: 1, display: "flex", flexDirection: "column", overflow: "auto" }}>
                    {user ? (
                        <Button
                            variant="outlined"
                            onClick={logOutAction}
                            endIcon={<LogoutIcon />}
                            fullWidth
                        >
                            {LoginLanguageTranslations.logout[language]}
                        </Button>
                    ) : (
                        <Button
                            variant="outlined"
                            onClick={() => {
                                setDrawerOpen(false);
                                clientRedirect(router, [GlobalConstants.LOGIN]);
                            }}
                            endIcon={<LoginIcon />}
                            fullWidth
                        >
                            {LoginLanguageTranslations.login[language]}
                        </Button>
                    )}
                    <Stack sx={{ flexShrink: 1 }}>
                        {/* Group routes by role and render sections with headers for each role */}
                        {[...new Set(routeTreeConfig.map((route) => route.role))].map((role) => {
                            // Get routes for this role, then filter to only those the user is authorized to see
                            const routesToShow = routeTreeConfig.filter(
                                (route) =>
                                    !hiddenRoutes.includes(route.name) &&
                                    route.role === role &&
                                    isUserAuthorized(user, `/${route.name}`),
                            );
                            if (routesToShow.length === 0) return null;
                            return (
                                <Stack key={role} spacing={1} sx={{ mb: 2, height: "100%" }}>
                                    {role && (
                                        <ListSubheader>
                                            {LanguageTranslations.roleLabels[role][language]}
                                        </ListSubheader>
                                    )}
                                    {routesToShow.map((route) => (
                                        <ListItem key={route.name} dense>
                                            <Button
                                                fullWidth
                                                sx={{ justifyContent: "flex-start" }}
                                                onClick={() => {
                                                    setDrawerOpen(false);
                                                    clientRedirect(router, [route.name]);
                                                }}
                                                disabled={pathname === `/${route.name}`} // Disable button for current route
                                            >
                                                {
                                                    LanguageTranslations.routeLabel[route.name][
                                                        language
                                                    ]
                                                }
                                            </Button>
                                        </ListItem>
                                    ))}
                                    {infoPages
                                        .filter(
                                            (infoPage) =>
                                                infoPage.lowest_allowed_user_role === role,
                                        )
                                        .map((infoPage) => getInfoPageNavButton(infoPage))}
                                </Stack>
                            );
                        })}
                        <Stack spacing={1}>
                            {editMode && (
                                <Button
                                    fullWidth
                                    aria-label="add info page"
                                    variant="outlined"
                                    onClick={() => setAddInfoPageDialogOpen(true)}
                                >
                                    {LanguageTranslations.addInfoPage[language]}
                                </Button>
                            )}
                            {isUserAdmin(user) && (
                                <Button
                                    fullWidth
                                    aria-label={editMode ? "exit edit mode" : "enter edit mode"}
                                    variant="outlined"
                                    endIcon={editMode ? <Cancel /> : <Edit />}
                                    onClick={() => setEditMode((prev: boolean) => !prev)}
                                >
                                    {LanguageTranslations.toggleAdminEditMode[language](editMode)}
                                </Button>
                            )}
                        </Stack>
                    </Stack>
                    <Stack sx={{ mt: "auto", pb: 2 }}>
                        <ListItem>
                            <Link
                                href={
                                    getTermsOfMembershipUrl(organizationSettings, language) ??
                                    undefined
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                sx={{
                                    textTransform: "capitalize",
                                }}
                            >
                                {ApplyLanguageTranslations.termsOfMembership[language]}
                            </Link>
                        </ListItem>
                        <ListItem>
                            <Link
                                href={
                                    getPrivacyPolicyUrl(organizationSettings, language) ?? undefined
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                sx={{
                                    textTransform: "capitalize",
                                }}
                            >
                                {OrderLanguageTranslations.privacyPolicy[language]}
                            </Link>
                        </ListItem>
                        <ListItem>
                            <Link
                                href={
                                    getTermsOfPurchaseUrl(organizationSettings, language) ??
                                    undefined
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                sx={{
                                    textTransform: "capitalize",
                                }}
                            >
                                {OrderLanguageTranslations.termsOfPurchase[language]}
                            </Link>
                        </ListItem>
                    </Stack>
                </List>
            </SwipeableDrawer>
            <FormDialog
                fullScreen={isSmallScreen}
                open={addInfoPageDialogOpen || !!updateInfoPageId}
                onClose={() => {
                    setAddInfoPageDialogOpen(false);
                    setUpdateInfoPageId(null);
                }}
                maxWidth="xl"
            >
                <Form
                    name={GlobalConstants.INFO_PAGE}
                    validationSchema={InfoPageCreateSchema}
                    defaultValues={getInfoPageDefaultValues(updateInfoPageId)}
                    action={updateInfoPageId ? updateInfoPageAction : createInfoPageAction}
                    editable={true}
                    readOnly={false}
                />
            </FormDialog>
        </>
    );
};

export default NavPanel;
