import type { PluginRecord } from "../types";
import { normalize, uid } from "./utils";

export interface UploadCollection {
    id: string;
    name: string;
}

export interface CollectionSummary {
    id: string;
    name: string;
    plugins: PluginRecord[];
    totalSize: number;
    createdAt: string;
    updatedAt: string;
    isDemo: boolean;
    hasAI: boolean;
    features: string[];
    extensions: string[];
}

export function slugify(value: string): string {
    const slug = normalize(value)
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48);
    return slug || "carpeta";
}

function folderOfPath(filePath: string): string | null {
    const normalized = (filePath || "").replace(/\\/g, "/").replace(/^\/+/, "");
    if (!normalized.includes("/")) return null;
    const top = normalized.split("/")[0]?.trim();
    return top || null;
}

/**
 * Devuelve la carpeta lógica de un plugin. Los registros antiguos no guardan
 * colección, así que se deduce de la ruta original para no perder información.
 */
export function collectionOf(plugin: PluginRecord): UploadCollection {
    if (plugin.collectionId && plugin.collectionName) {
        return { id: plugin.collectionId, name: plugin.collectionName };
    }
    const folder = folderOfPath(plugin.filePath || plugin.fileName);
    if (folder) {
        return { id: `folder:${slugify(folder)}`, name: folder };
    }
    return { id: "folder:archivos-sueltos", name: "Archivos sueltos" };
}

export function groupPluginsByCollection(
    plugins: PluginRecord[]
): CollectionSummary[] {
    const groups = new Map<string, CollectionSummary>();

    for (const plugin of plugins) {
        const collection = collectionOf(plugin);
        let group = groups.get(collection.id);
        if (!group) {
            group = {
                id: collection.id,
                name: collection.name,
                plugins: [],
                totalSize: 0,
                createdAt: plugin.createdAt,
                updatedAt: plugin.updatedAt,
                isDemo: false,
                hasAI: false,
                features: [],
                extensions: []
            };
            groups.set(collection.id, group);
        }
        group.plugins.push(plugin);
        group.totalSize += plugin.size;
        group.isDemo = group.isDemo || plugin.isDemo === true;
        group.hasAI =
            group.hasAI ||
            plugin.descriptionSource === "ai" ||
            plugin.descriptionSource === "local";
        if (new Date(plugin.createdAt) < new Date(group.createdAt)) {
            group.createdAt = plugin.createdAt;
        }
        if (new Date(plugin.updatedAt) > new Date(group.updatedAt)) {
            group.updatedAt = plugin.updatedAt;
        }
        const extension = plugin.extension || "js";
        if (!group.extensions.includes(extension)) group.extensions.push(extension);
    }

    for (const group of groups.values()) {
        group.plugins.sort(
            (a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const features = new Set<string>();
        for (const plugin of group.plugins) {
            for (const feature of plugin.analysis.features) {
                const clean = feature.trim();
                if (clean && !clean.toLowerCase().startsWith("no se")) {
                    features.add(clean);
                }
            }
        }
        group.features = [...features].slice(0, 5);
        group.extensions.sort((a, b) => a.localeCompare(b));
    }

    return [...groups.values()].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
}

/** Ficha completa de la colección a la que pertenece un plugin. */
export function collectionForPlugin(
    plugins: PluginRecord[],
    plugin: PluginRecord
): CollectionSummary {
    const target = collectionOf(plugin);
    return (
        groupPluginsByCollection(plugins).find(
            item => item.id === target.id
        ) ?? {
            id: target.id,
            name: target.name,
            plugins: [plugin],
            totalSize: plugin.size,
            createdAt: plugin.createdAt,
            updatedAt: plugin.updatedAt,
            isDemo: plugin.isDemo === true,
            hasAI: false,
            features: [],
            extensions: [plugin.extension || "js"]
        }
    );
}

export function collectionById(
    plugins: PluginRecord[],
    collectionId: string | undefined
): CollectionSummary | null {
    if (!collectionId) return null;
    return (
        groupPluginsByCollection(plugins).find(group => group.id === collectionId) ??
        null
    );
}

export interface UploadCollectionPlan {
    groups: UploadCollection[];
    forPath: (path: string) => UploadCollection;
}

/**
 * Agrupa los archivos de una carga:
 * - Si vienen dentro de una carpeta, todos comparten la carpeta superior.
 * - Si son archivos sueltos, se guardan juntos bajo una carpeta con la fecha.
 */
export function planUploadCollections(paths: string[]): UploadCollectionPlan {
    const folders = new Map<string, UploadCollection>();
    for (const path of paths) {
        const folder = folderOfPath(path);
        if (!folder) continue;
        const id = `folder:${slugify(folder)}`;
        if (!folders.has(id)) folders.set(id, { id, name: folder });
    }

    const stamp = new Intl.DateTimeFormat("es-ES", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
    }).format(new Date());
    const loose: UploadCollection = {
        id: uid("col"),
        name: `Carga del ${stamp}`
    };

    const forPath = (path: string): UploadCollection => {
        const folder = folderOfPath(path);
        if (!folder) return loose;
        return folders.get(`folder:${slugify(folder)}`) ?? loose;
    };

    return { groups: [...folders.values(), loose], forPath };
}
