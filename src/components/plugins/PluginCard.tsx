import {
    ArrowUpRight,
    Download,
    FileCode2,
    FileJson,
    FileText,
    Heart,
    Pencil,
    Trash2
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import type { PluginRecord, StoredImage } from "../../types";
import { collectionOf } from "../../lib/collections";
import { showcaseForCollection } from "../../lib/showcase";
import {
    cn,
    fileTypeLabel,
    formatBytes,
    formatDate,
    isRecent,
    plural,
    truncate
} from "../../lib/utils";
import { Badge } from "../ui/Badge";
import { PluginImage } from "../ui/PluginImage";

function iconFor(plugin: PluginRecord): ReactNode {
    if (plugin.extension === "json") return <FileJson size={20} />;
    if (["md", "txt"].includes(plugin.extension)) return <FileText size={20} />;
    return <FileCode2 size={20} />;
}

function highlightsFor(plugin: PluginRecord): string[] {
    const analysis = plugin.analysis;
    const items: string[] = [];
    for (const feature of analysis.features) {
        const clean = feature.trim();
        if (!clean || /^no se/i.test(clean)) continue;
        items.push(clean);
        if (items.length >= 3) break;
    }
    if (items.length < 4 && analysis.commands.length > 0) {
        const commands = analysis.commands
            .slice(0, 2)
            .map(command => `/${command.name}`)
            .join(", ");
        items.push(
            `${analysis.commands.length} ${plural(
                analysis.commands.length,
                "comando",
                "comandos"
            )}: ${commands}`
        );
    }
    if (items.length < 4 && analysis.options.length > 0) {
        items.push(
            `${analysis.options.length} ${plural(
                analysis.options.length,
                "opción configurable",
                "opciones configurables"
            )}`
        );
    }
    if (items.length < 4 && analysis.patchCount > 0) {
        items.push(
            `${analysis.patchCount} ${plural(
                analysis.patchCount,
                "parche de interfaz",
                "parches de interfaz"
            )}`
        );
    }
    if (items.length === 0) {
        if (analysis.lineCount > 0) {
            items.push(`${analysis.lineCount} líneas analizadas`);
        }
        items.push(fileTypeLabel(analysis.fileType));
    }
    return items.slice(0, 4);
}

export function PluginCard({
    plugin,
    images,
    index = 0,
    onOpen,
    onEdit,
    onDelete,
    onDownload,
    onFavorite
}: {
    plugin: PluginRecord;
    images: StoredImage[];
    index?: number;
    onOpen: (plugin: PluginRecord) => void;
    onEdit: (plugin: PluginRecord) => void;
    onDelete: (plugin: PluginRecord) => void;
    onDownload: (plugin: PluginRecord) => void;
    onFavorite: (plugin: PluginRecord) => void;
}) {
    const collection = collectionOf(plugin);
    const product = showcaseForCollection({
        id: collection.id,
        name: collection.name,
        plugins: [plugin],
        totalSize: plugin.size,
        createdAt: plugin.createdAt,
        updatedAt: plugin.updatedAt,
        isDemo: plugin.isDemo === true,
        hasAI: false,
        features: plugin.analysis.features,
        extensions: [plugin.extension || "js"]
    });
    const pluginImages = images.filter(image => image.pluginId === plugin.id);
    const cover = pluginImages.find(image => image.isCover) ?? pluginImages[0];
    const description = plugin.description || plugin.analysis.summary;
    const highlights = highlightsFor(plugin);
    const isLocal = plugin.descriptionSource === "local";
    const isManual = plugin.descriptionSource === "manual";

    return (
        <article
            className={cn("file-card reveal", plugin.isDemo && "file-card--demo")}
            style={{ "--i": index } as CSSProperties}
            tabIndex={0}
            role="link"
            aria-label={`Ver detalles de ${plugin.name}`}
            onClick={() => onOpen(plugin)}
            onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpen(plugin);
                }
            }}
        >
            <span className="file-card__edge" aria-hidden="true" />
            <div className="file-card__head">
                <span className="file-card__icon">{iconFor(plugin)}</span>
                <div className="file-card__identity">
                    <span className="file-card__kicker">
                        {product.shortName}
                    </span>
                    <h3 title={plugin.name}>{plugin.name}</h3>
                    <span className="file-card__filename" title={plugin.filePath}>
                        {plugin.filePath}
                    </span>
                </div>
                {cover ? (
                    <span className="file-card__thumb">
                        <PluginImage image={cover} alt={`Referencia de ${plugin.name}`} />
                    </span>
                ) : null}
                <button
                    type="button"
                    className={cn(
                        "favorite-button favorite-button--inline",
                        plugin.favorite && "favorite-button--active"
                    )}
                    aria-label={
                        plugin.favorite
                            ? `Quitar ${plugin.name} de favoritos`
                            : `Añadir ${plugin.name} a favoritos`
                    }
                    aria-pressed={plugin.favorite}
                    onClick={event => {
                        event.stopPropagation();
                        onFavorite(plugin);
                    }}
                >
                    <Heart
                        size={16}
                        fill={plugin.favorite ? "currentColor" : "none"}
                    />
                </button>
            </div>

            <div className="file-card__badges">
                <span className="file-chip file-chip--type">
                    .{(plugin.extension || "js").toUpperCase()}
                </span>
                {isLocal ? (
                    <span className="file-chip file-chip--local">
                        Ficha local
                    </span>
                ) : null}
                {isManual ? (
                    <span className="file-chip file-chip--manual">
                        Ficha manual
                    </span>
                ) : null}
                {plugin.isDemo ? <Badge tone="demo">DEMO</Badge> : null}
                {isRecent(plugin.createdAt) ? (
                    <Badge tone="violet">Nuevo</Badge>
                ) : null}
            </div>

            <p className="file-card__description">
                {truncate(description || "Sin descripción disponible.", 240)}
            </p>

            <ul className="file-card__bullets" aria-label="Qué hace este archivo">
                {highlights.map((item, itemIndex) => (
                    <li key={`${item}-${itemIndex}`}>
                        <span className="file-card__bullet" aria-hidden="true" />
                        {truncate(item, 120)}
                    </li>
                ))}
            </ul>

            <footer className="file-card__footer">
                <span className="file-card__meta">
                    <span>{formatBytes(plugin.size)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                        {plugin.analysis.lineCount}{" "}
                        {plural(plugin.analysis.lineCount, "línea", "líneas")}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDate(plugin.createdAt)}</span>
                </span>
                <div className="file-card__actions">
                    <button
                        type="button"
                        className="card-link"
                        onClick={event => {
                            event.stopPropagation();
                            onOpen(plugin);
                        }}
                    >
                        Abrir
                        <ArrowUpRight size={14} />
                    </button>
                    <button
                        type="button"
                        className="icon-button"
                        title="Descargar archivo original"
                        aria-label={`Descargar ${plugin.fileName}`}
                        onClick={event => {
                            event.stopPropagation();
                            onDownload(plugin);
                        }}
                    >
                        <Download size={14} />
                    </button>
                    <button
                        type="button"
                        className="icon-button"
                        title="Editar información"
                        aria-label={`Editar ${plugin.name}`}
                        onClick={event => {
                            event.stopPropagation();
                            onEdit(plugin);
                        }}
                    >
                        <Pencil size={14} />
                    </button>
                    <button
                        type="button"
                        className="icon-button icon-button--danger"
                        title="Eliminar plugin"
                        aria-label={`Eliminar ${plugin.name}`}
                        onClick={event => {
                            event.stopPropagation();
                            onDelete(plugin);
                        }}
                    >
                        <Trash2 size={14} />
                    </button>
                </div>
            </footer>
        </article>
    );
}
