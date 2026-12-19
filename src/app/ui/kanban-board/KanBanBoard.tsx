"use client";

import { use, useState } from "react";
import { Grid, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import DroppableColumn from "./DroppableColumn";
import KanBanBoardMenu from "./KanBanBoardMenu";
import LanguageTranslations from "./LanguageTranslations";
import { useUserContext } from "../../context/UserContext";
import z from "zod";
import { TaskFilterSchema } from "../../lib/zod-schemas";
import GlobalConstants from "../../GlobalConstants";
import { isUserAdmin, isUserHost } from "../../lib/utils";
import { TaskStatus } from "../../../prisma/generated/enums";
import { Prisma } from "../../../prisma/generated/browser";

interface KanBanBoardProps {
    readOnly: boolean;
    eventPromise?: Promise<
        Prisma.EventGetPayload<{
            include: { tickets: { include: { event_participants: true } } };
        }>
    >;
    tasksPromise: Promise<
        Prisma.TaskGetPayload<{
            include: { assignee: { select: { id: true; nickname: true } }; skill_badges: true };
        }>[]
    >;
    activeMembersPromise?: Promise<
        Prisma.UserGetPayload<{
            select: { id: true; nickname: true; skill_badges: true };
        }>[]
    >;
    skillBadgesPromise: Promise<
        Prisma.SkillBadgeGetPayload<{ select: { id: true; name: true } }>[]
    >;
}

const KanBanBoard = ({
    readOnly = true,
    eventPromise,
    tasksPromise,
    activeMembersPromise,
    skillBadgesPromise,
}: KanBanBoardProps) => {
    const theme = useTheme();
    const isSmallScreen = useMediaQuery(theme.breakpoints.down("md"));
    const { user, language } = useUserContext();
    const [draggedTask, setDraggedTask] = useState<Prisma.TaskGetPayload<{
        include: { assignee: { select: { id: true; nickname: true } } };
    }> | null>(null);
    const [draggedOverColumn, setDraggedOverColumn] = useState<TaskStatus | null>(null);
    const event = eventPromise ? use(eventPromise) : null;
    // Default to "booked for me" and not "unbooked" if kanbanboard seen from profile page
    const [appliedFilter, setAppliedFilter] = useState<z.infer<typeof TaskFilterSchema> | null>(
        !(isUserHost(user, event) || isUserAdmin(user))
            ? {
                  unassigned: true,
                  [GlobalConstants.STATUS]: event ? [TaskStatus.toDo] : Object.values(TaskStatus),
              }
            : null,
    );

    return (
        <Stack
            spacing={2}
            sx={{
                justifyContent: "center",
            }}
        >
            <Typography
                variant="h4"
                color="primary"
                sx={{
                    paddingTop: 2,
                    textAlign: "center",
                }}
            >
                {event
                    ? LanguageTranslations.assignYourselfEventPrompt[language]
                    : LanguageTranslations.assignYourselfPrompt[language]}
            </Typography>
            <Stack direction="row">
                <Grid
                    key={appliedFilter ? JSON.stringify(appliedFilter) : "all-tasks"}
                    container
                    spacing={2}
                    columns={isSmallScreen ? 1 : appliedFilter?.status?.length || 4}
                    sx={{
                        width: "100%",
                    }}
                >
                    {(appliedFilter?.status && appliedFilter.status.length > 0
                        ? (appliedFilter.status as TaskStatus[])
                        : Object.values(TaskStatus)
                    ).map((status) => (
                        <Grid size={1} key={status}>
                            <DroppableColumn
                                readOnly={readOnly}
                                eventPromise={eventPromise}
                                status={status}
                                tasksPromise={tasksPromise}
                                appliedFilter={appliedFilter}
                                activeMembersPromise={activeMembersPromise}
                                skillBadgesPromise={skillBadgesPromise}
                                draggedTask={draggedTask}
                                setDraggedTask={setDraggedTask}
                                draggedOverColumn={draggedOverColumn}
                                setDraggedOverColumn={setDraggedOverColumn}
                            />
                        </Grid>
                    ))}
                </Grid>
                <KanBanBoardMenu
                    eventPromise={eventPromise}
                    tasksPromise={tasksPromise}
                    appliedFilter={appliedFilter}
                    setAppliedFilter={setAppliedFilter}
                />
            </Stack>
        </Stack>
    );
};

export default KanBanBoard;
