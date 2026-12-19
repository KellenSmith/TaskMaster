"use client";
import { Box, FormHelperText, OutlinedInput, Stack, Typography } from "@mui/material";
import {
    ClipboardEvent,
    FC,
    Fragment,
    KeyboardEvent,
    useId,
    useRef,
    useState,
    ChangeEvent,
} from "react";
import {
    SIGN_IN_CODE_GROUP_LENGTH,
    SIGN_IN_CODE_LENGTH,
    toSignInCodeCharacters,
} from "../../lib/sign-in-code-format";

interface SignInCodeInputProps {
    label: string;
    // Accessible name for each box, e.g. "Sign-in code, character 1 of 8"
    characterLabel: (position: number, total: number) => string; // eslint-disable-line no-unused-vars
    helperText: string;
    error?: boolean;
    // Called with the characters entered so far, without the dash (fewer than 8 if incomplete)
    onChange: (characters: string) => void; // eslint-disable-line no-unused-vars
}

/**
 * One box per character, in two groups of four with a fixed dash between them, so there's no
 * question of whether to type the dash. Input is upper-cased, characters that can't be in a
 * code are ignored, and pasting or autofilling a whole code fills every box.
 */
const SignInCodeInput: FC<SignInCodeInputProps> = ({
    label,
    characterLabel,
    helperText,
    error = false,
    onChange,
}) => {
    const labelId = useId();
    const helperTextId = useId();
    const [characters, setCharacters] = useState<string[]>(() =>
        Array(SIGN_IN_CODE_LENGTH).fill(""),
    );
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    const focusBox = (index: number) => {
        const input = inputRefs.current[Math.max(0, Math.min(index, SIGN_IN_CODE_LENGTH - 1))];
        input?.focus();
        input?.select();
    };

    const update = (next: string[]) => {
        setCharacters(next);
        onChange(next.join(""));
    };

    // Writes typed, pasted or autofilled text starting at a box, then moves focus past it
    const writeFrom = (index: number, text: string) => {
        const incoming = toSignInCodeCharacters(text);
        if (!incoming) return;
        // A whole code always fills every box, wherever it was pasted
        const start = incoming.length >= SIGN_IN_CODE_LENGTH ? 0 : index;
        const next = [...characters];
        Array.from(incoming.slice(0, SIGN_IN_CODE_LENGTH - start)).forEach((char, offset) => {
            next[start + offset] = char;
        });
        update(next);
        focusBox(start + incoming.length);
    };

    const handleChange = (index: number) => (event: ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value;
        if (value === "") {
            const next = [...characters];
            next[index] = "";
            update(next);
            return;
        }
        // If the box wasn't selected when typing, the value holds the old character too
        const previous = characters[index];
        let typed = value;
        if (previous && value.length === 2) {
            if (value.startsWith(previous)) typed = value.slice(1);
            else if (value.endsWith(previous)) typed = value.slice(0, -1);
        }
        writeFrom(index, typed);
    };

    const handleKeyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Backspace" && !characters[index] && index > 0) {
            // On an empty box, Backspace clears the previous one and moves back to it
            event.preventDefault();
            const next = [...characters];
            next[index - 1] = "";
            update(next);
            focusBox(index - 1);
        } else if (event.key === "ArrowLeft" && index > 0) {
            event.preventDefault();
            focusBox(index - 1);
        } else if (event.key === "ArrowRight" && index < SIGN_IN_CODE_LENGTH - 1) {
            event.preventDefault();
            focusBox(index + 1);
        }
    };

    const handlePaste = (index: number) => (event: ClipboardEvent<HTMLInputElement>) => {
        event.preventDefault();
        writeFrom(index, event.clipboardData.getData("text"));
    };

    return (
        <Stack spacing={1}>
            <Typography id={labelId} variant="body2">
                {label}
            </Typography>
            <Box
                role="group"
                aria-labelledby={labelId}
                sx={{ display: "flex", alignItems: "center", gap: 0.75 }}
            >
                {characters.map((char, index) => (
                    <Fragment key={index}>
                        {index === SIGN_IN_CODE_GROUP_LENGTH && (
                            <Typography aria-hidden sx={{ px: 0.25, fontSize: "1.5rem" }}>
                                -
                            </Typography>
                        )}
                        <OutlinedInput
                            value={char}
                            onChange={handleChange(index)}
                            onKeyDown={handleKeyDown(index)}
                            onPaste={handlePaste(index)}
                            onFocus={(event) => event.target.select()}
                            error={error}
                            autoFocus={index === 0}
                            inputRef={(element: HTMLInputElement | null) => {
                                inputRefs.current[index] = element;
                            }}
                            sx={{ flex: "1 1 0", minWidth: 0, maxWidth: "3rem" }}
                            inputProps={{
                                "aria-label": characterLabel(index + 1, SIGN_IN_CODE_LENGTH),
                                "aria-describedby": helperTextId,
                                // Lets the OS/browser offer the code from the mail app
                                autoComplete: index === 0 ? "one-time-code" : "off",
                                autoCapitalize: "characters",
                                autoCorrect: "off",
                                spellCheck: false,
                                style: {
                                    textAlign: "center",
                                    fontFamily: "monospace",
                                    fontSize: "1.25rem",
                                    paddingLeft: 0,
                                    paddingRight: 0,
                                },
                            }}
                        />
                    </Fragment>
                ))}
            </Box>
            <FormHelperText id={helperTextId} error={error} sx={{ mx: 0 }}>
                {helperText}
            </FormHelperText>
        </Stack>
    );
};

export default SignInCodeInput;
