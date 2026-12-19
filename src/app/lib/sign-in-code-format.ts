// The format of the one-time sign-in codes, shared by the server (generating and hashing),
// the Zod schema, the code input on the login page and the E2E tests. Imported by client
// code, so it must stay free of server-only imports.

// Crockford-style alphabet without ambiguous characters (0/O, 1/I/L)
export const SIGN_IN_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const SIGN_IN_CODE_GROUP_LENGTH = 4;
export const SIGN_IN_CODE_LENGTH = SIGN_IN_CODE_GROUP_LENGTH * 2;

/** Upper-cases the input and keeps only characters that can appear in a code. */
export const toSignInCodeCharacters = (value: string): string =>
    Array.from(value.toUpperCase())
        .filter((char) => SIGN_IN_CODE_ALPHABET.includes(char))
        .join("");

/** Canonical "XXXX-XXXX" form, which is what gets hashed and shown in the email. */
export const formatSignInCode = (characters: string): string =>
    `${characters.slice(0, SIGN_IN_CODE_GROUP_LENGTH)}-${characters.slice(SIGN_IN_CODE_GROUP_LENGTH)}`;
