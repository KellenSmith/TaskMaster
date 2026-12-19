import crypto from "crypto";

// Crockford-style alphabet without ambiguous characters (0/O, 1/I/L)
const USER_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const generateUserCode = (): string => {
    const randomChars = Array.from(crypto.randomBytes(8)).map(
        (byte) => USER_CODE_ALPHABET[byte % USER_CODE_ALPHABET.length],
    );
    return `${randomChars.slice(0, 4).join("")}-${randomChars.slice(4).join("")}`;
};
