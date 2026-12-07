import {
    Boxes,
    Code2,
    Image as ImageIcon,
    LockKeyhole,
    MessagesSquare,
    Palette,
    ShieldCheck,
    Timer,
    Workflow,
    Wrench,
    type LucideIcon
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
    palette: Palette,
    "shield-check": ShieldCheck,
    wrench: Wrench,
    workflow: Workflow,
    image: ImageIcon,
    messages: MessagesSquare,
    lock: LockKeyhole,
    timer: Timer,
    code: Code2,
    boxes: Boxes
};

export function CategoryIcon({
    name,
    size = 18,
    className
}: {
    name: string;
    size?: number;
    className?: string;
}) {
    const Icon = ICONS[name] ?? Boxes;
    return <Icon size={size} className={className} aria-hidden="true" />;
}

export { ICONS as CATEGORY_ICONS };
