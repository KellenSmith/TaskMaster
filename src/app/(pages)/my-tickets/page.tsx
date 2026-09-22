import { connection } from "next/server";
import GlobalConstants from "../../GlobalConstants";
import ProtectedPage from "../../ProtectedPage";
import { getLoggedInUser } from "../../lib/user-helpers";
import { getUpcomingEventParticipants } from "../../lib/event-participant-helpers";
import MyTicketsDashboard from "./MyTicketsDashboard";

const getLoggedInUserTickets = async () => {
    const loggedInUser = await getLoggedInUser();
    return getUpcomingEventParticipants(loggedInUser!.id);
};

const MyTicketsPage = async () => {
    await connection();

    const ticketsPromise = getLoggedInUserTickets();

    return (
        <ProtectedPage name={GlobalConstants.MY_TICKETS}>
            <MyTicketsDashboard ticketsPromise={ticketsPromise} />
        </ProtectedPage>
    );
};

export default MyTicketsPage;
