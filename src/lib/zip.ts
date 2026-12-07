import JSZip from "jszip";
import type {
    BackupManifest,
    HistoryEvent,
    PluginImageMeta,
    PluginRecord,
    StoredFile,
    StoredImage
} from "../types";
import { ANALYZER_VERSION } from "./analysis/analyze";
import { safeFileName, safeZipPath, uniqueZipPath } from "./utils";

interface BackupImage extends PluginImageMeta {
    backupFile?: string;
}

interface ExportedManifest extends Omit<BackupManifest, "images"> {
    images: BackupImage[];
}

function extensionForMime(mime: string | undefined): string {
    switch (mime) {
        case "image/png":
            return "png";
        case "image/jpeg":
            return "jpg";
        case "image/webp":
            return "webp";
        case "image/gif":
            return "gif";
        case "image/avif":
            return "avif";
        case "image/svg+xml":
            return "svg";
        default:
            return "img";
    }
}

export async function buildBackupZip(
    plugins: PluginRecord[],
    files: StoredFile[],
    images: StoredImage[],
    history: HistoryEvent[]
): Promise<Blob> {
    const zip = new JSZip();
    const fileMap = new Map(files.map(file => [file.pluginId, file]));
    const exportedImages: BackupImage[] = [];

    for (const plugin of plugins) {
        const file = fileMap.get(plugin.id);
        if (!file) continue;
        const path = `files/${plugin.id}/${safeZipPath(plugin.filePath || plugin.fileName)}`;
        zip.file(path, file.blob);
    }

    for (const image of images) {
        const meta: BackupImage = {
            id: image.id,
            pluginId: image.pluginId,
            caption: image.caption,
            kind: image.kind,
            url: image.url,
            mime: image.mime,
            size: image.size,
            isCover: image.isCover,
            createdAt: image.createdAt
        };
        if (image.blob) {
            const path = `images/${image.id}.${extensionForMime(image.mime)}`;
            zip.file(path, image.blob);
            meta.backupFile = path;
        }
        exportedImages.push(meta);
    }

    const manifest: ExportedManifest = {
        app: "Plugins",
        schema: 1,
        exportedAt: new Date().toISOString(),
        analyzerVersion: ANALYZER_VERSION,
        plugins,
        images: exportedImages,
        history
    };

    zip.file("plugins-backup.json", JSON.stringify(manifest, null, 2));
    zip.file(
        "LEEME.txt",
        [
            "Plugins — copia de seguridad",
            "",
            "Este ZIP contiene la biblioteca completa:",
            "- plugins-backup.json: metadatos, análisis e historial.",
            "- files/: los archivos originales de cada plugin, sin modificaciones.",
            "- images/: las imágenes de referencia guardadas localmente.",
            "",
            "Puedes restaurar esta copia desde la sección «Cargar plugin» de la app.",
            "Los archivos se analizan de forma estática: nunca se ejecutan.",
            `Exportado: ${new Date().toLocaleString("es-ES")}`
        ].join("\n")
    );

    return zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 }
    });
}

export async function buildPluginsZip(
    plugins: PluginRecord[],
    files: StoredFile[]
): Promise<Blob> {
    const zip = new JSZip();
    const fileMap = new Map(files.map(file => [file.pluginId, file]));
    const usedPaths = new Set<string>();
    const manifest: Array<Record<string, unknown>> = [];

    for (const plugin of plugins) {
        const file = fileMap.get(plugin.id);
        if (!file) continue;
        const desired = safeZipPath(plugin.filePath || plugin.fileName);
        const path = uniqueZipPath(desired, usedPaths);
        zip.file(path, file.blob);
        manifest.push({
            name: plugin.name,
            fileName: plugin.fileName,
            originalPath: plugin.filePath,
            zipPath: path,
            category: plugin.category,
            format: plugin.extension,
            size: plugin.size,
            addedAt: plugin.createdAt,
            description: plugin.description
        });
    }

    zip.file(
        "plugins-manifest.json",
        JSON.stringify(
            {
                app: "Plugins",
                exportedAt: new Date().toISOString(),
                count: manifest.length,
                plugins: manifest
            },
            null,
            2
        )
    );

    return zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 }
    });
}

export interface ParsedBackup {
    plugins: PluginRecord[];
    files: Map<string, StoredFile>;
    images: StoredImage[];
    history: HistoryEvent[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === "object";
}

function isPluginRecord(value: unknown): value is PluginRecord {
    if (!isRecord(value)) return false;
    return (
        typeof value.id === "string" &&
        typeof value.name === "string" &&
        typeof value.fileName === "string" &&
        typeof value.hash === "string" &&
        isRecord(value.analysis)
    );
}

function isHistoryEvent(value: unknown): value is HistoryEvent {
    if (!isRecord(value)) return false;
    return (
        typeof value.id === "string" &&
        typeof value.type === "string" &&
        typeof value.pluginName === "string" &&
        typeof value.detail === "string" &&
        typeof value.createdAt === "string"
    );
}

function isImageMeta(value: unknown): value is BackupImage {
    if (!isRecord(value)) return false;
    return (
        typeof value.id === "string" &&
        typeof value.pluginId === "string" &&
        typeof value.caption === "string" &&
        (value.kind === "upload" || value.kind === "url")
    );
}

export async function parseBackupZip(file: File): Promise<ParsedBackup> {
    const zip = await JSZip.loadAsync(file);
    const manifestPath = Object.keys(zip.files).find(
        path => path === "plugins-backup.json" || path.endsWith("/plugins-backup.json")
    );
    if (!manifestPath) {
        throw new Error(
            "El ZIP no contiene plugins-backup.json. Asegúrate de importar una copia creada por Plugins."
        );
    }
    const manifestFile = zip.file(manifestPath);
    if (!manifestFile) throw new Error("No se pudo leer el manifiesto de la copia.");

    let manifest: unknown;
    try {
        manifest = JSON.parse(await manifestFile.async("text"));
    } catch {
        throw new Error("El manifiesto de la copia no es un JSON válido.");
    }
    if (!isRecord(manifest) || manifest.app !== "Plugins" || manifest.schema !== 1) {
        throw new Error("La copia no pertenece a Plugins o usa una versión incompatible.");
    }
    if (!Array.isArray(manifest.plugins)) {
        throw new Error("La copia no contiene una lista de plugins válida.");
    }

    const plugins = manifest.plugins.filter(isPluginRecord);
    if (plugins.length === 0) {
        throw new Error("La copia no contiene plugins válidos para importar.");
    }

    const files = new Map<string, StoredFile>();
    for (const plugin of plugins) {
        const candidates = [
            `files/${plugin.id}/${safeZipPath(plugin.filePath || plugin.fileName)}`,
            `files/${plugin.id}/${safeFileName(plugin.fileName)}`,
            `files/${plugin.id}/${safeZipPath(plugin.fileName)}`
        ];
        let zipFile: JSZip.JSZipObject | null = null;
        for (const candidate of candidates) {
            const found = zip.file(candidate);
            if (found) {
                zipFile = found;
                break;
            }
        }
        if (!zipFile) {
            const prefix = `files/${plugin.id}/`;
            const fallbackName = Object.keys(zip.files).find(
                path => path.startsWith(prefix) && !zip.files[path].dir
            );
            if (fallbackName) zipFile = zip.file(fallbackName);
        }
        if (!zipFile) continue;
        const blob = await zipFile.async("blob");
        files.set(plugin.id, {
            pluginId: plugin.id,
            blob,
            name: plugin.fileName,
            type: plugin.mime || "application/octet-stream",
            lastModified: new Date(plugin.createdAt).getTime()
        });
    }

    const rawImages = Array.isArray(manifest.images) ? manifest.images : [];
    const images: StoredImage[] = [];
    for (const value of rawImages) {
        if (!isImageMeta(value)) continue;
        const meta = value as BackupImage;
        let blob: Blob | undefined;
        if (meta.backupFile) {
            const imageFile = zip.file(meta.backupFile);
            if (imageFile) blob = await imageFile.async("blob");
        }
        if (!blob) {
            const prefix = `images/${meta.id}.`;
            const path = Object.keys(zip.files).find(
                candidate => candidate.startsWith(prefix) && !zip.files[candidate].dir
            );
            if (path) {
                const imageFile = zip.file(path);
                if (imageFile) blob = await imageFile.async("blob");
            }
        }
        if (!blob && !meta.url) continue;
        images.push({
            id: meta.id,
            pluginId: meta.pluginId,
            caption: meta.caption,
            kind: meta.kind,
            url: meta.url,
            mime: meta.mime,
            size: meta.size,
            isCover: !!meta.isCover,
            createdAt: meta.createdAt || new Date().toISOString(),
            blob
        });
    }

    const history = Array.isArray(manifest.history)
        ? manifest.history.filter(isHistoryEvent)
        : [];

    return { plugins, files, images, history };
}
