import {
    ArrowUpRight,
    Download,
    Images,
    Package
} from "lucide-react";
import type { CSSProperties } from "react";
import type { StoredImage } from "../../types";
import type { CollectionSummary } from "../../lib/collections";
import {
    productCover,
    productImages,
    showcaseForCollection
} from "../../lib/showcase";
import { formatBytes, formatDate, isRecent, plural } from "../../lib/utils";
import { Badge } from "../ui/Badge";
import { PluginImage } from "../ui/PluginImage";
import { ProductCover } from "./ProductCover";

export function CollectionCard({
    collection,
    images,
    index = 0,
    onOpen,
    onDownload
}: {
    collection: CollectionSummary;
    images: StoredImage[];
    index?: number;
    onOpen: (collection: CollectionSummary) => void;
    onDownload: (collection: CollectionSummary) => void;
}) {
    const product = showcaseForCollection(collection);
    const cover = productCover(collection, images);
    const gallery = productImages(collection, images);
    const fileCount = collection.plugins.length;

    return (
        <article
            className={`product-card product-card--${product.accent} reveal`}
            style={{ "--i": index } as CSSProperties}
        >
            <button
                type="button"
                className="product-card__cover"
                onClick={() => onOpen(collection)}
                aria-label={`Abrir el producto ${product.name}`}
            >
                <span className="product-card__media">
                    {cover ? (
                        <PluginImage
                            image={cover}
                            alt={`Portada de ${product.name}`}
                        />
                    ) : (
                        <ProductCover product={product} />
                    )}
                    <span className="product-card__scrim" aria-hidden="true" />
                    <span className="product-card__topline">
                        <span className="product-card__type">
                            <Package size={12} />
                            {product.kicker}
                        </span>
                        <span className="product-card__count">
                            {fileCount}{" "}
                            {plural(fileCount, "archivo", "archivos")}
                        </span>
                    </span>
                    <span className="product-card__title">
                        <strong>{product.name}</strong>
                        <span>{product.tagline}</span>
                    </span>
                    <span className="product-card__badges">
                        {collection.isDemo ? <Badge tone="demo">DEMO</Badge> : null}
                        {isRecent(collection.updatedAt) ? (
                            <Badge tone="violet">Nuevo</Badge>
                        ) : null}
                        {gallery.length > 0 ? (
                            <span className="product-card__shots">
                                <Images size={12} />
                                {gallery.length}{" "}
                                {plural(gallery.length, "captura", "capturas")}
                            </span>
                        ) : null}
                    </span>
                </span>
            </button>

            <div className="product-card__body">
                <p>{product.summary}</p>
                <ul className="product-card__bullets">
                    {product.bullets.slice(0, 3).map(item => (
                        <li key={item}>
                            <span aria-hidden="true" />
                            {item}
                        </li>
                    ))}
                </ul>
            </div>

            <footer className="product-card__footer">
                <span className="product-card__meta">
                    {formatBytes(collection.totalSize)}
                    <span aria-hidden="true">·</span>
                    {formatDate(collection.updatedAt)}
                </span>
                <span className="product-card__actions">
                    <button
                        type="button"
                        className="icon-button"
                        title={`Descargar ${product.name} en ZIP`}
                        aria-label={`Descargar ${product.name}`}
                        onClick={() => onDownload(collection)}
                    >
                        <Download size={14} />
                    </button>
                    <button
                        type="button"
                        className="card-link"
                        onClick={() => onOpen(collection)}
                    >
                        Ver producto
                        <ArrowUpRight size={14} />
                    </button>
                </span>
            </footer>
        </article>
    );
}
