import GlobalConstants from "../../GlobalConstants";
import ProtectedPage from "../../ProtectedPage";
import { getPostLoginRoute } from "../../lib/auth/auth-utils";
import { getLoggedInUser } from "../../lib/user-helpers";
import { serverRedirect } from "../../lib/utils";
import LoginDashboard from "./LoginDashboard";

const LoginPage = async () => {
    // Already signed in, e.g. straight after signing in with a code: go to the landing page
    const loggedInUser = await getLoggedInUser();
    if (loggedInUser) serverRedirect([getPostLoginRoute(loggedInUser)]);

    return (
        <ProtectedPage name={GlobalConstants.LOGIN}>
            <LoginDashboard />
        </ProtectedPage>
    );
};

export default LoginPage;
