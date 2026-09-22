import { connection } from "next/server";
import { getLoggedInUser } from "../../lib/user-helpers";
import { getUpcomingEventParticipants } from "../../lib/event-participant-helpers";
import Dashboard from "./Dashboard";
import ProtectedPage from "../../ProtectedPage";
import GlobalConstants from "../../GlobalConstants";

const getLoggedInUserTickets = async () => {
    const loggedInUser = await getLoggedInUser();
    if (!loggedInUser) {
        throw new Error("Unauthorized");
    }
    return getUpcomingEventParticipants(loggedInUser.id);
};

const DashboardPage = async () => {
    await connection();

    const ticketInfoPromise = getLoggedInUserTickets();

    return (
        <ProtectedPage name={GlobalConstants.DASHBOARD}>
            <Dashboard ticketInfoPromise={ticketInfoPromise} />
        </ProtectedPage>
    );
};

export default DashboardPage;
