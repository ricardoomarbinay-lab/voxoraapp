import type { CSSProperties, ReactNode } from "react";
import { cn } from "../../lib/utils";

type BadgeTone =
    | "violet"
    | "pink"
    | "green"
    | "blue"
    | "neutral"
    | "danger"
    | "warning"
    | "amber"
    | "demo";

export function Badge({
    children,
    tone = "neutral",
    icon,
    className,
    style,
    title
}: {
    children: ReactNode;
    tone?: BadgeTone;
    icon?: ReactNode;
    className?: string;
    style?: CSSProperties;
    title?: string;
}) {
    return (
        <span
            className={cn("badge", `badge--${tone}`, className)}
            style={style}
            title={title}
        >
            {icon ? (
                <span className="badge__icon" aria-hidden="true">
                    {icon}
                </span>
            ) : null}
            {children}
        </span>
    );
}
