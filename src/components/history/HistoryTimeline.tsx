import {
    Download,
    Heart,
    Image as ImageIcon,
    Package,
    Pencil,
    Plus,
    ScanSearch,
    Sparkles,
    Trash2,
    Upload,
    type LucideIcon
} from "lucide-react";
import type { HistoryEvent, HistoryEventType } from "../../types";
import { cn, formatDate, formatDateTime, formatRelative } from "../../lib/utils";

const EVENT_META: Record<
    HistoryEventType,
    { icon: LucideIcon; tone: string; label: string }
> = {
    added: { icon: Plus, tone: "violet", label: "Alta" },
    updated: { icon: Pencil, tone: "blue", label: "Edición" },
    deleted: { icon: Trash2, tone: "danger", label: "Eliminación" },
    analyzed: { icon: ScanSearch, tone: "blue", label: "Análisis" },
    image: { icon: ImageIcon, tone: "pink", label: "Galería" },
    favorite: { icon: Heart, tone: "pink", label: "Favorito" },
    download: { icon: Download, tone: "green", label: "Descarga" },
    import: { icon: Upload, tone: "green", label: "Importación" },
    export: { icon: Package, tone: "amber", label: "Exportación" },
    demo: { icon: Sparkles, tone: "violet", label: "Demo" }
};

function dayLabel(value: string): string {
    const date = new Date(value);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diff = Math.round((today.getTime() - target.getTime()) / 86_400_000);
    if (diff === 0) return "Hoy";
    if (diff === 1) return "Ayer";
    return formatDate(date);
}

export function HistoryTimeline({
    events,
    limit,
    compact = false,
    onOpenPlugin,
    className
}: {
    events: HistoryEvent[];
    limit?: number;
    compact?: boolean;
    onOpenPlugin?: (pluginId: string) => void;
    className?: string;
}) {
    const shown = typeof limit === "number" ? events.slice(0, limit) : events;
    const groups: Array<{ label: string; events: HistoryEvent[] }> = [];
    for (const event of shown) {
        const label = dayLabel(event.createdAt);
        const current = groups[groups.length - 1];
        if (current && current.label === label) current.events.push(event);
        else groups.push({ label, events: [event] });
    }

    return (
        <div className={cn("timeline", compact && "timeline--compact", className)}>
            {groups.map(group => (
                <section key={group.label} className="timeline__group">
                    <h4 className="timeline__day">{group.label}</h4>
                    <ol className="timeline__list">
                        {group.events.map(event => {
                            const meta = EVENT_META[event.type] ?? EVENT_META.updated;
                            const Icon = meta.icon;
                            const clickable =
                                !!event.pluginId &&
                                event.type !== "deleted" &&
                                !!onOpenPlugin;
                            return (
                                <li
                                    key={event.id}
                                    className={cn(
                                        "timeline__item",
                                        clickable && "timeline__item--clickable"
                                    )}
                                    onClick={
                                        clickable
                                            ? () => onOpenPlugin?.(event.pluginId!)
                                            : undefined
                                    }
                                >
                                    <span
                                        className={cn(
                                            "timeline__icon",
                                            `timeline__icon--${meta.tone}`
                                        )}
                                        aria-hidden="true"
                                    >
                                        <Icon size={14} />
                                    </span>
                                    <div className="timeline__content">
                                        <div className="timeline__head">
                                            <strong>{event.pluginName}</strong>
                                            <span
                                                className="timeline__time"
                                                title={formatDateTime(event.createdAt)}
                                            >
                                                {formatRelative(event.createdAt)}
                                            </span>
                                        </div>
                                        <p>{event.detail}</p>
                                    </div>
                                    <span className="timeline__type">{meta.label}</span>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            ))}
        </div>
    );
}
