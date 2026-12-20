import GlobalConstants from "../../../GlobalConstants";
import ProtectedPage from "../../../ProtectedPage";
import { getPostLoginRoute } from "../../../lib/auth/auth-utils";
import { getLoggedInUser } from "../../../lib/user-helpers";
import { serverRedirect } from "../../../lib/utils";
import LoginErrorDashboard from "./LoginErrorDashboard";

interface LoginErrorPageProps {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

// Auth.js sends failed sign-ins here as /login/error?error=<type> (pages.error in auth.ts)
const LoginErrorPage = async ({ searchParams }: LoginErrorPageProps) => {
    // Nothing to fix for a member who is already signed in
    const loggedInUser = await getLoggedInUser();
    if (loggedInUser) serverRedirect([getPostLoginRoute(loggedInUser)]);

    const authError = (await searchParams)[GlobalConstants.AUTH_ERROR];

    return (
        <ProtectedPage name={GlobalConstants.LOGIN}>
            <LoginErrorDashboard
                isLinkInvalid={authError === GlobalConstants.AUTH_ERROR_VERIFICATION}
            />
        </ProtectedPage>
    );
};

export default LoginErrorPage;
