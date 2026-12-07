import {
    useEffect,
    useId,
    useRef,
    type ReactNode
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";

const FOCUSABLE =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
    open,
    onClose,
    title,
    subtitle,
    icon,
    children,
    footer,
    size = "md",
    className,
    bodyClassName
}: {
    open: boolean;
    onClose: () => void;
    title: ReactNode;
    subtitle?: ReactNode;
    icon?: ReactNode;
    children: ReactNode;
    footer?: ReactNode;
    size?: "sm" | "md" | "lg" | "xl";
    className?: string;
    bodyClassName?: string;
}) {
    const titleId = useId();
    const panelRef = useRef<HTMLDivElement>(null);
    const closeRef = useRef(onClose);
    closeRef.current = onClose;

    useEffect(() => {
        if (!open) return;
        const previousFocus = document.activeElement as HTMLElement | null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                closeRef.current();
                return;
            }
            if (event.key !== "Tab" || !panelRef.current) return;
            const focusable = Array.from(
                panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
            ).filter(element => element.offsetParent !== null);
            if (focusable.length === 0) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", onKeyDown);
        const timer = window.setTimeout(() => {
            const target =
                panelRef.current?.querySelector<HTMLElement>(
                    "[data-autofocus], input:not([type=hidden]), textarea, select, button"
                ) ?? panelRef.current;
            target?.focus();
        }, 40);

        return () => {
            document.removeEventListener("keydown", onKeyDown);
            window.clearTimeout(timer);
            document.body.style.overflow = previousOverflow;
            previousFocus?.focus?.();
        };
    }, [open]);

    if (!open) return null;

    return createPortal(
        <div
            className="modal-overlay"
            onMouseDown={event => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                ref={panelRef}
                className={cn("modal", `modal--${size}`, className)}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
            >
                <header className="modal__header">
                    {icon ? <span className="modal__icon">{icon}</span> : null}
                    <div className="modal__heading">
                        <h2 id={titleId}>{title}</h2>
                        {subtitle ? <p>{subtitle}</p> : null}
                    </div>
                    <button
                        type="button"
                        className="modal__close"
                        onClick={onClose}
                        aria-label="Cerrar"
                    >
                        <X size={18} />
                    </button>
                </header>
                <div className={cn("modal__body", bodyClassName)}>{children}</div>
                {footer ? <footer className="modal__footer">{footer}</footer> : null}
            </div>
        </div>,
        document.body
    );
}
