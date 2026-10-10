"use client";

import { Error } from "@mui/icons-material";
import { CircularProgress, Stack, Typography } from "@mui/material";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { allowRedirectException } from "./utils";
import LanguageTranslations from "./LanguageTranslations";
import { Language } from "../../prisma/generated/enums";

const Container = ({ children }: { children: React.ReactNode }) => (
    <Stack
        direction="row"
        sx={{
            height: "100%",
            width: "100%",
            justifyContent: "center",
            alignItems: "center",
        }}
    >
        {children}
    </Stack>
);

export const ErrorFallback = () => {
    return (
        <Container>
            <Error />
            <Typography variant="h6" sx={{ marginLeft: 1 }}>
                {LanguageTranslations.unexpectedError[Language.english]}
            </Typography>
        </Container>
    );
};

export const LoadingFallback = () => {
    return (
        <Container>
            <CircularProgress color="primary" />
        </Container>
    );
};

interface ErrorBoundarySuspenseProps {
    children: React.ReactNode;
    /** Shown while children suspend. Defaults to a centered spinner. */
    fallback?: React.ReactNode;
    /** Shown when children throw. Defaults to an "unexpected error" message; pass null to render nothing. */
    errorFallback?: React.ReactNode;
}

const ErrorBoundarySuspense = ({
    children,
    fallback = <LoadingFallback />,
    errorFallback = <ErrorFallback />,
}: ErrorBoundarySuspenseProps) => {
    return (
        <ErrorBoundary
            fallbackRender={({ error }) => {
                console.error(error);
                allowRedirectException(error);
                return errorFallback;
            }}
        >
            <Suspense fallback={fallback}>{children}</Suspense>
        </ErrorBoundary>
    );
};

export default ErrorBoundarySuspense;
