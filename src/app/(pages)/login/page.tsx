import GlobalConstants from "../../GlobalConstants";
import ProtectedPage from "../../ProtectedPage";
import { getPostLoginRoute } from "../../lib/auth/auth-utils";
import { getLoggedInUser } from "../../lib/user-helpers";
import { serverRedirect } from "../../lib/utils";
import LoginDashboard from "./LoginDashboard";

interface LoginPageProps {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

const LoginPage = async ({ searchParams }: LoginPageProps) => {
    // Already signed in, e.g. straight after signing in with a code: go to the landing page
    const loggedInUser = await getLoggedInUser();
    if (loggedInUser) serverRedirect([getPostLoginRoute(loggedInUser)]);

    // Auth.js sends failed sign-ins here as /login?error=<type> (pages.error in auth.ts)
    const errorParam = (await searchParams)[GlobalConstants.AUTH_ERROR];
    const authError = typeof errorParam === "string" ? errorParam : undefined;

    return (
        <ProtectedPage name={GlobalConstants.LOGIN}>
            <LoginDashboard authError={authError} />
        </ProtectedPage>
    );
};

export default LoginPage;
