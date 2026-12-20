// The format and lifetime of the login OTPs, shared by the server (generating and hashing),
// the Zod schema, the login page and the E2E tests. Imported by client
// code, so it must stay free of server-only imports.

export const LOGIN_OTP_TTL_MINUTES = 15;

// Crockford-style alphabet without ambiguous characters (0/O, 1/I/L)
export const LOGIN_OTP_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const LOGIN_OTP_GROUP_LENGTH = 4;
export const LOGIN_OTP_LENGTH = LOGIN_OTP_GROUP_LENGTH * 2;

/** Upper-cases the input and keeps only characters that can appear in a code. */
export const toLoginOtpCharacters = (value: string): string =>
    Array.from(value.toUpperCase())
        .filter((char) => LOGIN_OTP_ALPHABET.includes(char))
        .join("");

/** Canonical "XXXX-XXXX" form, which is what gets hashed and shown in the email. */
export const formatLoginOtp = (characters: string): string =>
    `${characters.slice(0, LOGIN_OTP_GROUP_LENGTH)}-${characters.slice(LOGIN_OTP_GROUP_LENGTH)}`;
