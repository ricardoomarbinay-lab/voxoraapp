import type { CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import { useCountUp } from "../../hooks/useMedia";
import { cn } from "../../lib/utils";

export function StatCard({
    icon: Icon,
    label,
    value,
    hint,
    tone = "violet",
    index = 0
}: {
    icon: LucideIcon;
    label: string;
    value: number;
    hint: string;
    tone?: "violet" | "pink" | "blue" | "amber";
    index?: number;
}) {
    const display = useCountUp(value);
    return (
        <article
            className={cn("stat-card reveal", `stat-card--${tone}`)}
            style={{ "--i": index } as CSSProperties}
        >
            <div className="stat-card__top">
                <span className="stat-card__icon">
                    <Icon size={19} strokeWidth={1.8} />
                </span>
                <span className="stat-card__spark" aria-hidden="true" />
            </div>
            <strong className="stat-card__value" aria-label={`${label}: ${value}`}>
                {display.toLocaleString("es-ES")}
            </strong>
            <span className="stat-card__label">{label}</span>
            <span className="stat-card__hint">{hint}</span>
        </article>
    );
}
