import { useEffect } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { StoredImage } from "../../types";
import { PluginImage } from "../ui/PluginImage";
import { cn } from "../../lib/utils";

export function Lightbox({
    images,
    index,
    pluginName,
    onIndexChange,
    onClose
}: {
    images: StoredImage[];
    index: number;
    pluginName: string;
    onIndexChange: (index: number) => void;
    onClose: () => void;
}) {
    const current = images[index];

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
            if (event.key === "ArrowLeft" && images.length > 1) {
                onIndexChange((index - 1 + images.length) % images.length);
            }
            if (event.key === "ArrowRight" && images.length > 1) {
                onIndexChange((index + 1) % images.length);
            }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [index, images.length, onClose, onIndexChange]);

    if (!current) return null;

    return createPortal(
        <div
            className="lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`Galería de ${pluginName}`}
            onMouseDown={event => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div className="lightbox__top">
                <div>
                    <strong>{pluginName}</strong>
                    <span>
                        Imagen {index + 1} de {images.length}
                    </span>
                </div>
                <button
                    type="button"
                    className="lightbox__close"
                    onClick={onClose}
                    aria-label="Cerrar galería"
                >
                    <X size={20} />
                </button>
            </div>

            <div className="lightbox__stage">
                {images.length > 1 ? (
                    <button
                        type="button"
                        className="lightbox__nav lightbox__nav--prev"
                        onClick={() =>
                            onIndexChange((index - 1 + images.length) % images.length)
                        }
                        aria-label="Imagen anterior"
                    >
                        <ChevronLeft size={22} />
                    </button>
                ) : null}
                <div className="lightbox__image">
                    <PluginImage
                        image={current}
                        alt={current.caption || `Imagen de ${pluginName}`}
                        showLabel
                        placeholderTitle="La imagen ya no está disponible"
                        placeholderHint="El enlace remoto no se pudo cargar."
                    />
                </div>
                {images.length > 1 ? (
                    <button
                        type="button"
                        className="lightbox__nav lightbox__nav--next"
                        onClick={() => onIndexChange((index + 1) % images.length)}
                        aria-label="Imagen siguiente"
                    >
                        <ChevronRight size={22} />
                    </button>
                ) : null}
            </div>

            <div className="lightbox__bottom">
                <p>{current.caption}</p>
                {images.length > 1 ? (
                    <div className="lightbox__thumbs">
                        {images.map((image, imageIndex) => (
                            <button
                                key={image.id}
                                type="button"
                                className={cn(
                                    "lightbox__thumb",
                                    imageIndex === index && "lightbox__thumb--active"
                                )}
                                onClick={() => onIndexChange(imageIndex)}
                                aria-label={`Ver imagen ${imageIndex + 1}`}
                            >
                                <PluginImage image={image} alt="" />
                            </button>
                        ))}
                    </div>
                ) : null}
            </div>
        </div>,
        document.body
    );
}
