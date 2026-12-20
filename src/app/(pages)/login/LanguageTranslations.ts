import { Language } from "../../../prisma/generated/enums";

const LanguageTranslations = {
    login: {
        [Language.swedish]: "Logga in",
        [Language.english]: "Login",
    },
    logout: {
        [Language.swedish]: "Logga ut",
        [Language.english]: "Logout",
    },
    loggingIn: {
        [Language.swedish]: "En inloggningslänk skickas till din e-post inom kort",
        [Language.english]: "A sign-in link will be sent to your email shortly",
    },
    failedLogin: {
        [Language.swedish]:
            "Kund inte logga in. Om du inte redan är medlem kan du ansöka om medlemskap.",
        [Language.english]:
            "Failed to log in. If you are not already a member, you can apply for membership.",
    },
    applyForMembership: {
        [Language.swedish]: "Ansök om medlemskap",
        [Language.english]: "Apply for Membership",
    },
    checkYourEmail: {
        [Language.swedish]: "Kolla din e-post",
        [Language.english]: "Check your email",
    },
    codeSentBody: {
        [Language.swedish]: (email: string) =>
            `Vi har skickat en inloggningslänk och en kod till ${email}. Öppna länken på valfri enhet, eller ange koden nedan för att logga in här.`,
        [Language.english]: (email: string) =>
            `We have sent a sign-in link and a code to ${email}. Open the link on any device, or enter the code below to sign in here.`,
    },
    enterCode: {
        [Language.swedish]: "Inloggningskod",
        [Language.english]: "Sign-in code",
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
    loginWithOtp: {
        [Language.swedish]: "Logga in med kod",
        [Language.english]: "Sign in with code",
    },
    codeRejected: {
        [Language.swedish]:
            "Koden fungerade inte. Kontrollera den och försök igen, eller skicka ett nytt mejl.",
        [Language.english]: "That code didn't work. Check it and try again, or send a new email.",
    },
    sendNewEmail: {
        [Language.swedish]: "Skicka ett nytt mejl",
        [Language.english]: "Send a new email",
    },
    linkInvalidTitle: {
        [Language.swedish]: "Inloggningslänken fungerar inte längre",
        [Language.english]: "This sign-in link no longer works",
    },
    linkInvalidBody: {
        [Language.swedish]:
            "Länken har redan använts (till exempel genom att koden angavs) eller har gått ut. Gå tillbaka till inloggningen för att få en ny.",
        [Language.english]:
            "The link has already been used (for example by entering the code) or has expired. Go back to login to get a new one.",
    },
    signInFailedTitle: {
        [Language.swedish]: "Inloggningen misslyckades",
        [Language.english]: "Sign-in failed",
    },
    signInFailedBody: {
        [Language.swedish]: "Gå tillbaka till inloggningen för att försöka igen.",
        [Language.english]: "Go back to login to try again.",
    },
    backToLogin: {
        [Language.swedish]: "Tillbaka till inloggningen",
        [Language.english]: "Back to login",
    },
};

export default LanguageTranslations;
