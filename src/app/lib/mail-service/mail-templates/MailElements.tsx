import type { ComponentProps } from "react";

export function MailText({ style, ...props }: ComponentProps<"p">) {
    return (
        <p
            {...props}
            style={{ fontSize: "14px", lineHeight: "24px", margin: "16px 0", ...style }}
        />
    );
}

export function MailButton({ style, ...props }: ComponentProps<"a">) {
    return (
        <a
            target="_blank"
            {...props}
            style={{
                display: "inline-block",
                maxWidth: "100%",
                lineHeight: "100%",
                textDecoration: "none",
                ...style,
            }}
        />
    );
}

export function MailSection({ style, children }: ComponentProps<"table">) {
    return (
        <table
            role="presentation"
            align="center"
            width="100%"
            border={0}
            cellPadding={0}
            cellSpacing={0}
            style={style}
        >
            <tbody>
                <tr>
                    <td>{children}</td>
                </tr>
            </tbody>
        </table>
    );
}
