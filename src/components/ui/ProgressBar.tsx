import { cn } from "../../lib/utils";

export function ProgressBar({
    value,
    label,
    tone = "violet",
    indeterminate = false,
    compact = false,
    className
}: {
    value?: number;
    label?: string;
    tone?: "violet" | "green" | "pink" | "amber";
    indeterminate?: boolean;
    compact?: boolean;
    className?: string;
}) {
    const clamped = Math.max(0, Math.min(100, value ?? 0));
    return (
        <div className={cn("progress", compact && "progress--compact", className)}>
            {label ? (
                <div className="progress__meta">
                    <span>{label}</span>
                    {!indeterminate ? <span>{Math.round(clamped)}%</span> : null}
                </div>
            ) : null}
            <div
                className={cn(
                    "progress__track",
                    indeterminate && "is-indeterminate",
                    `progress__track--${tone}`
                )}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={indeterminate ? undefined : Math.round(clamped)}
                aria-label={label ?? "Progreso"}
            >
                <span
                    className="progress__fill"
                    style={indeterminate ? undefined : { width: `${clamped}%` }}
                />
            </div>
        </div>
    );
}
