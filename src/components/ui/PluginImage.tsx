import { useEffect, useState } from "react";
import { ImageOff, Sparkles } from "lucide-react";
import type { StoredImage } from "../../types";
import { useObjectUrl } from "../../hooks/useMedia";
import { cn } from "../../lib/utils";

export function PluginImage({
    image,
    alt,
    className,
    showLabel = false,
    placeholderTitle = "Sin imágenes verificables",
    placeholderHint = "Añade una captura real del plugin en funcionamiento.",
    onClick
}: {
    image?: StoredImage | null;
    alt: string;
    className?: string;
    showLabel?: boolean;
    placeholderTitle?: string;
    placeholderHint?: string;
    onClick?: () => void;
}) {
    const blobUrl = useObjectUrl(image?.blob);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setFailed(false);
    }, [image?.id]);

    const source = image?.blob ? blobUrl : image?.url;
    const hasImage = !!source && !failed;

    return (
        <div
            className={cn(
                "plugin-image",
                hasImage && "plugin-image--loaded",
                showLabel && "plugin-image--labelled",
                className
            )}
            onClick={onClick}
        >
            {hasImage ? (
                <img
                    src={source}
                    alt={alt}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => setFailed(true)}
                />
            ) : (
                <div className="plugin-image__empty">
                    <span className="plugin-image__orb" aria-hidden="true" />
                    <span className="plugin-image__icon">
                        {showLabel ? <ImageOff size={26} /> : <Sparkles size={20} />}
                    </span>
                    {showLabel ? (
                        <span className="plugin-image__copy">
                            <strong>{placeholderTitle}</strong>
                            <span>{placeholderHint}</span>
                        </span>
                    ) : null}
                </div>
            )}
        </div>
    );
}
