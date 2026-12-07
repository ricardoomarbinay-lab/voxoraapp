import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode
} from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import type { Toast, ToastVariant } from "../types";
import { uid } from "../lib/utils";

interface ToastApi {
    push: (variant: ToastVariant, title: string, message?: string) => void;
    success: (title: string, message?: string) => void;
    error: (title: string, message?: string) => void;
    info: (title: string, message?: string) => void;
    warning: (title: string, message?: string) => void;
    dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const ICONS = {
    success: CheckCircle2,
    error: XCircle,
    warning: AlertTriangle,
    info: Info
} satisfies Record<ToastVariant, typeof Info>;

const TITLES: Record<ToastVariant, string> = {
    success: "Listo",
    error: "Error",
    warning: "Atención",
    info: "Información"
};

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const timers = useRef(new Map<string, number>());

    const dismiss = useCallback((id: string) => {
        setToasts(current => current.filter(toast => toast.id !== id));
        const timer = timers.current.get(id);
        if (timer) {
            window.clearTimeout(timer);
            timers.current.delete(id);
        }
    }, []);

    const push = useCallback(
        (variant: ToastVariant, title: string, message?: string) => {
            const id = uid("toast");
            const toast: Toast = {
                id,
                title: title || TITLES[variant],
                message,
                variant
            };
            setToasts(current => [...current.slice(-3), toast]);
            const timer = window.setTimeout(() => dismiss(id), 5200);
            timers.current.set(id, timer);
        },
        [dismiss]
    );

    useEffect(() => {
        const currentTimers = timers.current;
        return () => {
            for (const timer of currentTimers.values()) window.clearTimeout(timer);
            currentTimers.clear();
        };
    }, []);

    const api = useMemo<ToastApi>(
        () => ({
            push,
            success: (title, message) => push("success", title, message),
            error: (title, message) => push("error", title, message),
            info: (title, message) => push("info", title, message),
            warning: (title, message) => push("warning", title, message),
            dismiss
        }),
        [push, dismiss]
    );

    return (
        <ToastContext.Provider value={api}>
            {children}
            <div className="toast-stack" aria-live="polite" aria-atomic="false">
                {toasts.map(toast => {
                    const Icon = ICONS[toast.variant];
                    return (
                        <div
                            key={toast.id}
                            className={`toast toast--${toast.variant}`}
                            role="status"
                        >
                            <span className="toast__icon" aria-hidden="true">
                                <Icon size={18} />
                            </span>
                            <div className="toast__content">
                                <strong>{toast.title}</strong>
                                {toast.message ? <p>{toast.message}</p> : null}
                            </div>
                            <button
                                type="button"
                                className="toast__close"
                                onClick={() => dismiss(toast.id)}
                                aria-label="Cerrar notificación"
                            >
                                <X size={15} />
                            </button>
                            <span className="toast__progress" aria-hidden="true" />
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast(): ToastApi {
    const context = useContext(ToastContext);
    if (!context) throw new Error("useToast debe usarse dentro de ToastProvider");
    return context;
}
