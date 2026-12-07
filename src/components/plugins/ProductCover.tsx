import type { ShowcaseProduct } from "../../lib/showcase";
import { cn } from "../../lib/utils";

/**
 * Portada abstracta de respaldo. No simula una captura del producto: es una
 * pieza de marca para cuando todavía no hay imágenes subidas por la persona.
 */
export function ProductCover({
    product,
    className,
    compact = false
}: {
    product: ShowcaseProduct;
    className?: string;
    compact?: boolean;
}) {
    return (
        <div
            className={cn(
                "product-cover",
                `product-cover--${product.accent}`,
                compact && "product-cover--compact",
                className
            )}
            aria-hidden="true"
        >
            <span className="product-cover__beam" />
            <span className="product-cover__grid" />
            <span className="product-cover__ring product-cover__ring--one" />
            <span className="product-cover__ring product-cover__ring--two" />
            <span className="product-cover__monogram">{product.initials}</span>
            <span className="product-cover__footer">
                <span className="product-cover__label">{product.coverLabel}</span>
                <span className="product-cover__meta">Vencord · Producto digital</span>
            </span>
        </div>
    );
}
