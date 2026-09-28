import { Language, UserRole } from "../../prisma/generated/enums";
import GlobalConstants from "../GlobalConstants";

const LanguageTranslations = {
    failedToLogOut: {
        [Language.english]: "Failed to log out",
        [Language.swedish]: "Kunde inte logga ut",
    },
    restrictedRoute: {
        [UserRole.member]: {
            [Language.english]: "Members only",
            [Language.swedish]: "För medlemmar",
        },
        [UserRole.admin]: {
            [Language.english]: "Admins only",
            [Language.swedish]: "För administratörer",
        },
    },
    roleLabels: {
        [UserRole.member]: {
            [Language.english]: "For you",
            [Language.swedish]: "För dig",
        },
        [UserRole.admin]: {
            [Language.english]: "Administration",
            [Language.swedish]: "Administration",
        },
    },
    appBarCta: {
        joinUs: {
            [Language.english]: "Join us",
            [Language.swedish]: "Bli medlem",
        },
        applicationStatus: {
            [Language.english]: "Application status",
            [Language.swedish]: "Ansökningsstatus",
        },
        myTicket: {
            [Language.english]: "My ticket",
            [Language.swedish]: "Min biljett",
        },
        myTickets: {
            [Language.english]: "My tickets",
            [Language.swedish]: "Mina biljetter",
        },
        whatsOn: {
            [Language.english]: "What's on",
            [Language.swedish]: "På gång",
        },
    },
    routeLabel: {
        [GlobalConstants.HOME]: {
            [Language.english]: "Home",
            [Language.swedish]: "Hem",
        },
        [GlobalConstants.APPLY]: {
            [Language.english]: "Apply for membership",
            [Language.swedish]: "Ansök om medlemskap",
        },
        [GlobalConstants.CONTACT]: {
            [Language.english]: "Contact",
            [Language.swedish]: "Kontakt",
        },
        [GlobalConstants.PROFILE]: {
            [Language.english]: "Profile",
            [Language.swedish]: "Profil",
        },
        [GlobalConstants.DASHBOARD]: {
            [Language.english]: "Dashboard",
            [Language.swedish]: "Översikt",
        },
        [GlobalConstants.MY_TICKETS]: {
            [Language.english]: "My tickets",
            [Language.swedish]: "Mina biljetter",
        },
        [GlobalConstants.CALENDAR]: {
            [Language.english]: "Calendar",
            [Language.swedish]: "Kalender",
        },
        [GlobalConstants.SHOP]: {
            [Language.english]: "Shop",
            [Language.swedish]: "Butik",
        },
        [GlobalConstants.LOCATIONS]: {
            [Language.english]: "Locations",
            [Language.swedish]: "Lokaler",
        },
        [GlobalConstants.TASKS]: {
            [Language.english]: "To do",
            [Language.swedish]: "Att göra",
        },
        [GlobalConstants.YEAR_WHEEL]: {
            [Language.english]: "Year Wheel",
            [Language.swedish]: "Årshjul",
        },
        [GlobalConstants.SKILL_BADGES]: {
            [Language.english]: "Skill Badges",
            [Language.swedish]: "Kompetensdiplom",
        },
        [GlobalConstants.SENDOUT]: {
            [Language.english]: "Sendout",
            [Language.swedish]: "Utskick",
        },
        [GlobalConstants.MEMBERS]: {
            [Language.english]: "Members",
            [Language.swedish]: "Medlemmar",
        },
        [GlobalConstants.VOLUNTEER_LEADERBOARD]: {
            [Language.english]: "Volunteer Leaderboard",
            [Language.swedish]: "Volontärtopplista",
        },
        [GlobalConstants.PRODUCTS]: {
            [Language.english]: "Products",
            [Language.swedish]: "Produkter",
        },
        [GlobalConstants.ORDERS]: {
            [Language.english]: "Orders",
            [Language.swedish]: "Beställningar",
        },
        [GlobalConstants.ORGANIZATION_SETTINGS]: {
            [Language.english]: "Settings",
            [Language.swedish]: "Inställningar",
        },
    },
    toggleAdminEditMode: {
        [Language.english]: (editMode: boolean) =>
            `${editMode ? "Disable" : "Enable"} admin edit mode`,
        [Language.swedish]: (editMode: boolean) =>
            `${editMode ? "Slå av" : "Aktivera"} redigeringsläge`,
    },
    toggleLoggedIn: {
        [Language.english]: (loggedIn: boolean) => (loggedIn ? "Log out" : "Log in"),
        [Language.swedish]: (loggedIn: boolean) => (loggedIn ? "Logga ut" : "Logga in"),
    },
    addInfoPage: {
        [Language.english]: "Add Info Page",
        [Language.swedish]: "Lägg till informationssida",
    },
    errorInField: {
        [Language.english]: "Error in field",
        [Language.swedish]: "Fel i fältet",
    },
    unknownValidationError: {
        [Language.english]: "The form could not be validated",
        [Language.swedish]: "Formuläret kunde inte valideras",
    },
    formActionUnavailable: {
        [Language.english]: "The form could not be submitted. Please try again.",
        [Language.swedish]: "Formuläret kunde inte skickas. Försök igen.",
    },
    fileUploadFailed: {
        [Language.english]: "File upload failed",
        [Language.swedish]: "Filuppladdningen misslyckades",
    },
    fileTooLarge: {
        [Language.english]: (maxMb: number) => `The file is too large. Maximum size is ${maxMb} MB`,
        [Language.swedish]: (maxMb: number) =>
            `Filen är för stor. Största tillåtna storlek är ${maxMb} MB`,
    },
    fileTypeNotAllowed: {
        [Language.english]: (allowed: string) => `File type not allowed. Allowed types: ${allowed}`,
        [Language.swedish]: (allowed: string) =>
            `Filtypen är inte tillåten. Tillåtna typer: ${allowed}`,
    },
    fileExtensionNotAllowed: {
        [Language.english]: (allowed: string) =>
            `File extension not allowed. Allowed extensions: ${allowed}`,
        [Language.swedish]: (allowed: string) =>
            `Filändelsen är inte tillåten. Tillåtna filändelser: ${allowed}`,
    },
    confirm: {
        [Language.english]: "Confirm",
        [Language.swedish]: "Bekräfta",
    },
    areYouSure: {
        [Language.english]: "Are you sure?",
        [Language.swedish]: "Är du säker?",
    },
    discardChangesTitle: {
        [Language.english]: "Discard changes?",
        [Language.swedish]: "Kasta ändringarna?",
    },
    discardChangesBody: {
        [Language.english]: "You have unsaved changes. Close without saving?",
        [Language.swedish]: "Du har osparade ändringar. Stäng utan att spara?",
    },
    keepEditing: {
        [Language.english]: "Keep editing",
        [Language.swedish]: "Fortsätt redigera",
    },
    discard: {
        [Language.english]: "Discard",
        [Language.swedish]: "Kasta",
    },
    proceed: {
        [Language.english]: "Proceed",
        [Language.swedish]: "Fortsätt",
    },
    addNew: {
        [Language.english]: "Add New",
        [Language.swedish]: "Lägg till ny",
    },
    before: {
        [Language.english]: "Before",
        [Language.swedish]: "Före",
    },
    after: {
        [Language.english]: "After",
        [Language.swedish]: "Efter",
    },
    unexpectedError: {
        [Language.english]: "An unexpected error occurred",
        [Language.swedish]: "Ett oväntat fel inträffade",
    },
    noUpdateActionProvided: {
        [Language.english]: "No update action provided",
        [Language.swedish]: "Ingen uppdateringsfunktion angiven",
    },
    noRowSelected: {
        [Language.english]: "No row selected",
        [Language.swedish]: "Ingen rad vald",
    },
    codeCharacterLabel: {
        [Language.swedish]: (position: number, total: number) =>
            `Inloggningskod, tecken ${position} av ${total}`,
        [Language.english]: (position: number, total: number) =>
            `Sign-in code, character ${position} of ${total}`,
    },
    codeHelp: {
        [Language.swedish]:
            "Skriv eller klistra in de 8 tecknen från mejlet. Stora eller små bokstäver spelar ingen roll.",
        [Language.english]:
            "Type or paste the 8 characters from the email. Upper or lower case both work.",
    },
    codeIncomplete: {
        [Language.swedish]: "Fyll i alla 8 tecknen från mejlet.",
        [Language.english]: "Fill in all 8 characters from the email.",
    },
};

export default LanguageTranslations;
