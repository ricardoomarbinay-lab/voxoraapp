import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../lib/utils";

export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
    secondary,
    compact = false,
    className
}: {
    icon: LucideIcon;
    title: string;
    description: ReactNode;
    action?: ReactNode;
    secondary?: ReactNode;
    compact?: boolean;
    className?: string;
}) {
    return (
        <div className={cn("empty-state", compact && "empty-state--compact", className)}>
            <span className="empty-state__glow" aria-hidden="true" />
            <span className="empty-state__icon">
                <Icon size={compact ? 22 : 30} strokeWidth={1.6} />
            </span>
            <h3>{title}</h3>
            <p>{description}</p>
            {action || secondary ? (
                <div className="empty-state__actions">
                    {action}
                    {secondary}
                </div>
            ) : null}
        </div>
    );
}
