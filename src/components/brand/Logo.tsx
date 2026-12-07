import { useId } from "react";

export function Logo({ compact = false }: { compact?: boolean }) {
    const gradientId = useId().replace(/:/g, "");
    return (
        <span className="brand" aria-label="Plugins">
            <span className="brand__mark">
                <svg viewBox="0 0 48 48" role="img" aria-hidden="true">
                    <defs>
                        <linearGradient
                            id={gradientId}
                            x1="4"
                            y1="4"
                            x2="44"
                            y2="44"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop stopColor="#c4b5fd" />
                            <stop offset="0.5" stopColor="#8b5cf6" />
                            <stop offset="1" stopColor="#e879f9" />
                        </linearGradient>
                    </defs>
                    <path
                        d="M24 4.5 41 14.7v18.6L24 43.5 7 33.3V14.7L24 4.5Z"
                        fill="none"
                        stroke={`url(#${gradientId})`}
                        strokeWidth="2.4"
                    />
                    <path
                        d="m26.3 12.5-9.6 13h6.6l-.8 10 9.8-13.2h-6.8l.8-9.8Z"
                        fill={`url(#${gradientId})`}
                    />
                </svg>
            </span>
            {!compact ? (
                <span className="brand__word">
                    Plug<span>ins</span>
                </span>
            ) : null}
        </span>
    );
}
