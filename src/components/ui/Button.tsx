import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "../../lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "soft";
type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    icon?: ReactNode;
    iconRight?: ReactNode;
    loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
    {
        variant = "secondary",
        size = "md",
        icon,
        iconRight,
        loading = false,
        className,
        children,
        disabled,
        type = "button",
        ...props
    },
    ref
) {
    return (
        <button
            ref={ref}
            type={type}
            className={cn("btn", `btn--${variant}`, `btn--${size}`, className)}
            disabled={disabled || loading}
            {...props}
        >
            {loading ? (
                <Loader2 size={16} className="btn__spinner" aria-hidden="true" />
            ) : icon ? (
                <span className="btn__icon" aria-hidden="true">
                    {icon}
                </span>
            ) : null}
            {children ? <span className="btn__label">{children}</span> : null}
            {iconRight ? (
                <span className="btn__icon btn__icon--right" aria-hidden="true">
                    {iconRight}
                </span>
            ) : null}
        </button>
    );
});
