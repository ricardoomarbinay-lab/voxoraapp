import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode
} from "react";
import type {
    CategoryId,
    DescriptionSource,
    HistoryEvent,
    HistoryEventType,
    ImportResult,
    PluginAnalysis,
    PluginCommand,
    PluginDependency,
    PluginImageMeta,
    PluginOption,
    PluginRecord,
    SecurityWarning,
    StoredFile,
    StoredImage
} from "../types";
import { analyzeFile } from "../lib/analysis/analyze";
import { generateLocally } from "../lib/describe";
import { CATEGORY_IDS } from "../lib/categories";
import { groupPluginsByCollection, type UploadCollection } from "../lib/collections";
import {
    addHistoryEvent,
    deleteImage as dbDeleteImage,
    deletePluginCascade,
    getAllFiles,
    getAllHistory,
    getAllImages,
    getAllPlugins,
    getFile,
    saveBundle,
    saveImage,
    saveNewPlugin,
    setCoverImage as dbSetCoverImage,
    updatePlugin as dbUpdatePlugin
} from "../lib/db";
import { DEMO_FILES } from "../lib/demo";
import { buildBackupZip, buildPluginsZip, parseBackupZip } from "../lib/zip";
import {
    MAX_FILE_SIZE,
    MAX_IMAGE_SIZE,
    clamp,
    downloadBlob,
    extensionOf,
    isImageFile,
    isSupportedFile,
    mimeForExtension,
    sha256Hex,
    sleep,
    uid
} from "../lib/utils";

export type UploadStage = "reading" | "analyzing" | "saving";

export interface IngestOptions {
    isDemo?: boolean;
    collection?: UploadCollection;
    onStage?: (stage: UploadStage) => void;
}

export interface IngestResult {
    status: "added" | "duplicate" | "error" | "unsupported";
    plugin?: PluginRecord;
    existing?: PluginRecord;
    message?: string;
}

export interface EditPluginInput {
    name: string;
    description: string;
    category: CategoryId;
    features: string[];
    problem: string;
    usage: string;
    keywords: string[];
    descriptionSource?: DescriptionSource;
    aiModel?: string;
}

export interface AddImageInput {
    file?: File;
    url?: string;
    caption?: string;
}

export interface AddImageResult {
    image?: StoredImage;
    warning?: string;
    error?: string;
}

export interface StorageUsage {
    usage: number;
    quota: number;
}

export interface DescriptionGenerationResult {
    ok: boolean;
    plugin?: PluginRecord;
    error?: string;
}

export interface DescriptionBatchResult {
    updated: number;
    failed: number;
    errors: string[];
}

interface LibraryContextValue {
    plugins: PluginRecord[];
    images: StoredImage[];
    history: HistoryEvent[];
    loading: boolean;
    error: string | null;
    query: string;
    storageUsage: StorageUsage | null;
    setQuery: (query: string) => void;
    reload: () => Promise<void>;
    addPluginFromFile: (
        file: File,
        filePath: string,
        options?: IngestOptions
    ) => Promise<IngestResult>;
    updatePluginInfo: (id: string, input: EditPluginInput) => Promise<PluginRecord | null>;
    generatePluginDescription: (
        id: string
    ) => Promise<DescriptionGenerationResult>;
    generatePluginDescriptions: (
        ids: string[],
        options?: {
            onProgress?: (
                done: number,
                total: number,
                plugin: PluginRecord | null,
                error?: string
            ) => void;
        }
    ) => Promise<DescriptionBatchResult>;
    replacePluginFile: (id: string, file: File) => Promise<IngestResult>;
    reanalyzePlugin: (id: string) => Promise<PluginRecord | null>;
    toggleFavorite: (id: string) => Promise<boolean | null>;
    deletePlugin: (id: string) => Promise<boolean>;
    addImage: (pluginId: string, input: AddImageInput) => Promise<AddImageResult>;
    removeImage: (imageId: string) => Promise<boolean>;
    replaceImage: (imageId: string, file: File) => Promise<boolean>;
    setCover: (imageId: string) => Promise<boolean>;
    downloadPlugin: (id: string) => Promise<boolean>;
    downloadAll: () => Promise<boolean>;
    downloadCollection: (collectionId: string) => Promise<boolean>;
    exportBackup: () => Promise<boolean>;
    importBackup: (file: File) => Promise<ImportResult>;
    loadDemos: () => Promise<number>;
    removeDemos: () => Promise<number>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

const VALID_FILE_TYPES = [
    "vencord-plugin",
    "javascript",
    "documentation",
    "configuration",
    "unknown"
] as const;

const VALID_STATUSES = ["analyzed", "needs-review", "failed"] as const;

function asString(value: unknown, fallback = ""): string {
    return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
    return Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [];
}

function asNumber(value: unknown, fallback = 0): number {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function validIso(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function isCategoryId(value: unknown): value is CategoryId {
    return typeof value === "string" && (CATEGORY_IDS as string[]).includes(value);
}

function normalizeAnalysis(raw: unknown, fallbackSummary: string): PluginAnalysis {
    const source =
        raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const now = new Date().toISOString();
    const fileType = VALID_FILE_TYPES.includes(
        source.fileType as (typeof VALID_FILE_TYPES)[number]
    )
        ? (source.fileType as PluginAnalysis["fileType"])
        : "unknown";
    const status = VALID_STATUSES.includes(
        source.status as (typeof VALID_STATUSES)[number]
    )
        ? (source.status as PluginAnalysis["status"])
        : "needs-review";

    const options: PluginOption[] = Array.isArray(source.options)
        ? source.options
              .map((value): PluginOption | null => {
                  if (!value || typeof value !== "object") return null;
                  const item = value as Record<string, unknown>;
                  const key = asString(item.key);
                  const type = asString(item.type, "DESCONOCIDO");
                  if (!key) return null;
                  return {
                      key,
                      type,
                      typeLabel: asString(item.typeLabel, type),
                      description: asString(item.description, "Sin descripción declarada."),
                      defaultValue:
                          typeof item.defaultValue === "string"
                              ? item.defaultValue
                              : undefined
                  };
              })
              .filter((item): item is PluginOption => item !== null)
        : [];

    const commands: PluginCommand[] = Array.isArray(source.commands)
        ? source.commands
              .map(value => {
                  if (!value || typeof value !== "object") return null;
                  const item = value as Record<string, unknown>;
                  const name = asString(item.name);
                  if (!name) return null;
                  return {
                      name,
                      description: asString(item.description, "Sin descripción declarada."),
                      options: asStringArray(item.options)
                  } satisfies PluginCommand;
              })
              .filter((item): item is PluginCommand => item !== null)
        : [];

    const dependencies: PluginDependency[] = Array.isArray(source.dependencies)
        ? source.dependencies
              .map((value): PluginDependency | null => {
                  if (!value || typeof value !== "object") return null;
                  const item = value as Record<string, unknown>;
                  const name = asString(item.name);
                  if (!name) return null;
                  const kind = ["vencord", "external", "local", "unknown"].includes(
                      asString(item.kind)
                  )
                      ? (item.kind as PluginDependency["kind"])
                      : "unknown";
                  return {
                      name,
                      kind,
                      note: typeof item.note === "string" ? item.note : undefined
                  };
              })
              .filter((item): item is PluginDependency => item !== null)
        : [];

    const warnings: SecurityWarning[] = Array.isArray(source.warnings)
        ? source.warnings
              .map(value => {
                  if (!value || typeof value !== "object") return null;
                  const item = value as Record<string, unknown>;
                  const title = asString(item.title);
                  if (!title) return null;
                  const level = ["info", "warn", "danger"].includes(asString(item.level))
                      ? (item.level as SecurityWarning["level"])
                      : "info";
                  return {
                      level,
                      title,
                      detail: asString(item.detail)
                  } satisfies SecurityWarning;
              })
              .filter((item): item is SecurityWarning => item !== null)
        : [];

    return {
        fileType,
        status,
        confidence: clamp(asNumber(source.confidence, 40), 0, 100),
        summary: asString(source.summary, fallbackSummary),
        features: asStringArray(source.features),
        problem: asString(source.problem, "No determinado."),
        usage: asString(source.usage, "No determinado."),
        options,
        commands,
        dependencies,
        compatibility: asStringArray(source.compatibility),
        warnings,
        keywords: asStringArray(source.keywords),
        evidence: asStringArray(source.evidence),
        patchCount: asNumber(source.patchCount),
        lineCount: asNumber(source.lineCount),
        truncated: source.truncated === true,
        analyzedAt: validIso(source.analyzedAt) ?? now,
        analyzerVersion: asString(source.analyzerVersion, "importado")
    };
}

function normalizeImportedPlugin(raw: PluginRecord, newId: string): PluginRecord {
    const now = new Date().toISOString();
    const fileName = asString(raw.fileName, "archivo");
    const description = asString(raw.description);
    return {
        ...raw,
        id: newId,
        name: asString(raw.name, fileName.replace(/\.[^.]+$/, "")) || fileName,
        description,
        category: isCategoryId(raw.category) ? raw.category : "otros",
        categorySource: raw.categorySource === "manual" ? "manual" : "auto",
        favorite: raw.favorite === true,
        isDemo: raw.isDemo === true,
        fileName,
        filePath: asString(raw.filePath, fileName) || fileName,
        extension: asString(raw.extension, extensionOf(fileName)),
        mime: asString(raw.mime, "application/octet-stream"),
        size: asNumber(raw.size),
        hash: asString(raw.hash),
        createdAt: validIso(raw.createdAt) ?? now,
        updatedAt: now,
        collectionId:
            typeof raw.collectionId === "string" && raw.collectionId
                ? raw.collectionId
                : undefined,
        collectionName:
            typeof raw.collectionName === "string" && raw.collectionName
                ? raw.collectionName
                : undefined,
        descriptionSource: ["analysis", "manual", "ai", "local"].includes(
            raw.descriptionSource ?? ""
        )
            ? raw.descriptionSource
            : "analysis",
        aiModel: typeof raw.aiModel === "string" ? raw.aiModel : undefined,
        analysis: normalizeAnalysis(raw.analysis, description)
    };
}

function normalizeImportedImage(
    image: StoredImage,
    pluginId: string,
    newId: string,
    isCover: boolean
): StoredImage | null {
    if (!image.blob && !image.url) return null;
    return {
        id: newId,
        pluginId,
        caption: asString(image.caption, "Imagen de referencia"),
        kind: image.blob ? "upload" : "url",
        url: image.url,
        mime: image.mime,
        size: image.size,
        isCover,
        createdAt: validIso(image.createdAt) ?? new Date().toISOString(),
        blob: image.blob
    };
}

function makeEvent(
    type: HistoryEventType,
    pluginName: string,
    detail: string,
    pluginId?: string
): HistoryEvent {
    return {
        id: uid("evt"),
        type,
        pluginName,
        detail,
        pluginId,
        createdAt: new Date().toISOString()
    };
}

function byCreatedDesc(a: { createdAt: string }, b: { createdAt: string }): number {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

function dateStamp(): string {
    return new Date().toISOString().slice(0, 10);
}

function imageMimeFromName(name: string): string {
    const extension = extensionOf(name);
    switch (extension) {
        case "png":
            return "image/png";
        case "jpg":
        case "jpeg":
            return "image/jpeg";
        case "webp":
            return "image/webp";
        case "gif":
            return "image/gif";
        case "avif":
            return "image/avif";
        case "svg":
            return "image/svg+xml";
        default:
            return "image/png";
    }
}

async function fetchRemoteImage(
    url: string
): Promise<{ blob?: Blob; error?: string; remoteFallback?: boolean }> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
        const response = await fetch(url, {
            mode: "cors",
            credentials: "omit",
            signal: controller.signal
        });
        if (!response.ok) {
            return { error: `La URL respondió con HTTP ${response.status}.` };
        }
        const contentType = response.headers.get("content-type") ?? "";
        if (contentType && !contentType.startsWith("image/")) {
            return {
                error: `La URL no devuelve una imagen (Content-Type: ${contentType}).`
            };
        }
        const contentLength = Number(response.headers.get("content-length") ?? 0);
        if (contentLength > MAX_IMAGE_SIZE) {
            return { error: "La imagen supera el límite de 10 MB." };
        }
        const blob = await response.blob();
        if (blob.size > MAX_IMAGE_SIZE) {
            return { error: "La imagen supera el límite de 10 MB." };
        }
        if (!(blob.type || contentType).startsWith("image/")) {
            return { error: "La URL no devuelve un tipo de imagen reconocible." };
        }
        return { blob };
    } catch {
        return { remoteFallback: true };
    } finally {
        window.clearTimeout(timer);
    }
}

export function LibraryProvider({ children }: { children: ReactNode }) {
    const [plugins, setPluginsState] = useState<PluginRecord[]>([]);
    const [images, setImagesState] = useState<StoredImage[]>([]);
    const [history, setHistoryState] = useState<HistoryEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [storageUsage, setStorageUsage] = useState<StorageUsage | null>(null);

    const pluginsRef = useRef<PluginRecord[]>([]);
    const imagesRef = useRef<StoredImage[]>([]);
    const historyRef = useRef<HistoryEvent[]>([]);
    const persistenceRequested = useRef(false);
    const initialLoad = useRef(false);

    const commitPlugins = useCallback((next: PluginRecord[]) => {
        pluginsRef.current = next;
        setPluginsState(next);
    }, []);

    const commitImages = useCallback((next: StoredImage[]) => {
        imagesRef.current = next;
        setImagesState(next);
    }, []);

    const commitHistory = useCallback((next: HistoryEvent[]) => {
        historyRef.current = next;
        setHistoryState(next);
    }, []);

    const refreshStorage = useCallback(async () => {
        if (typeof navigator === "undefined" || !navigator.storage?.estimate) return;
        try {
            const estimate = await navigator.storage.estimate();
            setStorageUsage({
                usage: estimate.usage ?? 0,
                quota: estimate.quota ?? 0
            });
        } catch {
            // La estimación no está disponible; no es un error crítico.
        }
    }, []);

    const requestPersistence = useCallback(() => {
        if (persistenceRequested.current) return;
        persistenceRequested.current = true;
        if (typeof navigator !== "undefined" && navigator.storage?.persist) {
            void navigator.storage.persist().catch(() => undefined);
        }
    }, []);

    const reload = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [storedPlugins, storedImages, storedHistory] = await Promise.all([
                getAllPlugins(),
                getAllImages(),
                getAllHistory()
            ]);
            const sortedPlugins = [...storedPlugins].sort(byCreatedDesc);
            const sortedHistory = [...storedHistory].sort(byCreatedDesc);
            pluginsRef.current = sortedPlugins;
            imagesRef.current = storedImages;
            historyRef.current = sortedHistory;
            setPluginsState(sortedPlugins);
            setImagesState(storedImages);
            setHistoryState(sortedHistory);
            await refreshStorage();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "No se pudo abrir la base de datos local."
            );
        } finally {
            setLoading(false);
        }
    }, [refreshStorage]);

    useEffect(() => {
        if (initialLoad.current) return;
        initialLoad.current = true;
        void reload();
    }, [reload]);

    const appendHistoryBestEffort = useCallback((event: HistoryEvent) => {
        const next = [event, ...historyRef.current].slice(0, 3_000);
        historyRef.current = next;
        setHistoryState(next);
        void addHistoryEvent(event).catch(err => console.error(err));
    }, []);

    const addPluginFromFile = useCallback(
        async (
            file: File,
            filePath: string,
            options: IngestOptions = {}
        ): Promise<IngestResult> => {
            if (!isSupportedFile(file.name)) {
                return {
                    status: "unsupported",
                    message: `Extensión no compatible (.${extensionOf(file.name) || "sin extensión"}).`
                };
            }
            if (file.size > MAX_FILE_SIZE) {
                return {
                    status: "error",
                    message: "El archivo supera el límite de 10 MB."
                };
            }

            options.onStage?.("reading");
            await sleep(90);

            let buffer: ArrayBuffer;
            try {
                buffer = await file.arrayBuffer();
            } catch {
                return { status: "error", message: "No se pudo leer el archivo." };
            }

            let hash: string;
            try {
                hash = await sha256Hex(buffer);
            } catch {
                return { status: "error", message: "No se pudo calcular la huella del archivo." };
            }

            const existing = pluginsRef.current.find(plugin => plugin.hash === hash);
            if (existing) {
                return {
                    status: "duplicate",
                    existing,
                    message: `Ya existe en la biblioteca como «${existing.name}».`
                };
            }

            options.onStage?.("analyzing");
            await sleep(150);

            let analysis;
            try {
                const text = new TextDecoder("utf-8").decode(buffer);
                analysis = analyzeFile({ fileName: file.name, text, size: file.size });
            } catch {
                return {
                    status: "error",
                    message: "El analizador no pudo procesar el archivo."
                };
            }

            options.onStage?.("saving");
            await sleep(110);

            const now = new Date().toISOString();
            const extension = extensionOf(file.name);
            const mime = file.type || mimeForExtension(extension);
            const plugin: PluginRecord = {
                id: uid("plg"),
                name: analysis.name,
                description: analysis.description,
                category: analysis.category,
                categorySource: "auto",
                favorite: false,
                ...(options.isDemo ? { isDemo: true } : {}),
                ...(options.collection
                    ? {
                          collectionId: options.collection.id,
                          collectionName: options.collection.name
                      }
                    : {}),
                descriptionSource: "analysis",
                fileName: file.name,
                filePath: filePath || file.name,
                extension,
                mime,
                size: file.size,
                hash,
                createdAt: now,
                updatedAt: now,
                analysis: analysis.analysis
            };
            const storedFile: StoredFile = {
                pluginId: plugin.id,
                blob: file,
                name: file.name,
                type: mime,
                lastModified: file.lastModified
            };
            const event = makeEvent(
                options.isDemo ? "demo" : "added",
                plugin.name,
                options.isDemo
                    ? "Plugin de ejemplo añadido y marcado como DEMO."
                    : `Archivo «${file.name}» analizado e incorporado.`,
                plugin.id
            );

            try {
                await saveNewPlugin(plugin, storedFile, event);
            } catch (err) {
                return {
                    status: "error",
                    message:
                        err instanceof Error
                            ? err.message
                            : "No se pudo guardar el plugin en IndexedDB."
                };
            }

            commitPlugins([plugin, ...pluginsRef.current]);
            commitHistory([event, ...historyRef.current]);
            requestPersistence();
            void refreshStorage();
            return { status: "added", plugin };
        },
        [
            commitHistory,
            commitPlugins,
            refreshStorage,
            requestPersistence
        ]
    );

    const updatePluginInfo = useCallback(
        async (id: string, input: EditPluginInput): Promise<PluginRecord | null> => {
            const current = pluginsRef.current.find(plugin => plugin.id === id);
            if (!current) return null;
            const name = input.name.trim();
            if (!name) return null;
            const description = input.description.trim() || current.analysis.summary;
            const now = new Date().toISOString();
            const evidence = current.analysis.evidence.includes("Ficha editada manualmente")
                ? current.analysis.evidence
                : [...current.analysis.evidence, "Ficha editada manualmente"];
            const updated: PluginRecord = {
                ...current,
                name,
                description,
                category: input.category,
                categorySource: "manual",
                descriptionSource: input.descriptionSource ?? "manual",
                aiModel:
                    input.descriptionSource === "ai" ? input.aiModel : undefined,
                updatedAt: now,
                analysis: {
                    ...current.analysis,
                    summary: description,
                    features: input.features.map(feature => feature.trim()).filter(Boolean),
                    problem: input.problem.trim() || "No determinado.",
                    usage: input.usage.trim() || "No determinado.",
                    keywords: input.keywords.map(keyword => keyword.trim()).filter(Boolean),
                    status:
                        current.analysis.fileType === "unknown"
                            ? "needs-review"
                            : "analyzed",
                    evidence
                }
            };
            const event = makeEvent(
                "updated",
                updated.name,
                "Se editó la información de la ficha.",
                updated.id
            );
            try {
                await dbUpdatePlugin(updated, event);
            } catch {
                return null;
            }
            commitPlugins(
                pluginsRef.current.map(plugin => (plugin.id === id ? updated : plugin))
            );
            commitHistory([event, ...historyRef.current]);
            return updated;
        },
        [commitHistory, commitPlugins]
    );

    const generatePluginDescription = useCallback(
        async (id: string): Promise<DescriptionGenerationResult> => {
            const current = pluginsRef.current.find(plugin => plugin.id === id);
            if (!current) return { ok: false, error: "Plugin no encontrado." };

            const generated = generateLocally(current);
            const now = new Date().toISOString();
            const keywords = [
                ...new Set(
                    [...current.analysis.keywords, ...generated.keywords]
                        .map(keyword => keyword.trim())
                        .filter(Boolean)
                )
            ].slice(0, 16);
            const evidence = [
                ...current.analysis.evidence.filter(
                    item =>
                        !item.startsWith("Descripción generada") &&
                        item !==
                            "Descripción local generada desde el análisis estático."
                ),
                "Descripción local generada desde el análisis estático."
            ];
            const updated: PluginRecord = {
                ...current,
                description: generated.description,
                descriptionSource: "local",
                aiModel: undefined,
                updatedAt: now,
                analysis: {
                    ...current.analysis,
                    summary: generated.description,
                    features:
                        generated.features.length > 0
                            ? generated.features
                            : current.analysis.features,
                    problem: generated.problem || current.analysis.problem,
                    usage: generated.usage || current.analysis.usage,
                    keywords,
                    evidence,
                    status:
                        current.analysis.fileType === "unknown"
                            ? "needs-review"
                            : "analyzed"
                }
            };
            const event = makeEvent(
                "updated",
                updated.name,
                "Descripción y viñetas redactadas localmente desde el análisis estático.",
                updated.id
            );
            try {
                await dbUpdatePlugin(updated, event);
            } catch {
                return { ok: false, error: "No se pudo guardar la descripción." };
            }
            commitPlugins(
                pluginsRef.current.map(plugin =>
                    plugin.id === id ? updated : plugin
                )
            );
            commitHistory([event, ...historyRef.current]);
            return { ok: true, plugin: updated };
        },
        [commitHistory, commitPlugins]
    );

    const generatePluginDescriptions = useCallback(
        async (
            ids: string[],
            options: {
                onProgress?: (
                    done: number,
                    total: number,
                    plugin: PluginRecord | null,
                    error?: string
                ) => void;
            } = {}
        ): Promise<DescriptionBatchResult> => {
            let updated = 0;
            let failed = 0;
            const errors: string[] = [];
            for (let index = 0; index < ids.length; index++) {
                const result = await generatePluginDescription(ids[index]);
                if (result.ok) {
                    updated++;
                } else {
                    failed++;
                    if (result.error) errors.push(result.error);
                }
                options.onProgress?.(
                    index + 1,
                    ids.length,
                    result.plugin ?? null,
                    result.error
                );
            }
            return { updated, failed, errors };
        },
        [generatePluginDescription]
    );

    const replacePluginFile = useCallback(
        async (id: string, file: File): Promise<IngestResult> => {
            const current = pluginsRef.current.find(plugin => plugin.id === id);
            if (!current) return { status: "error", message: "Plugin no encontrado." };
            if (!isSupportedFile(file.name)) {
                return { status: "unsupported", message: "Extensión no compatible." };
            }
            if (file.size > MAX_FILE_SIZE) {
                return { status: "error", message: "El archivo supera el límite de 10 MB." };
            }
            let buffer: ArrayBuffer;
            try {
                buffer = await file.arrayBuffer();
            } catch {
                return { status: "error", message: "No se pudo leer el archivo." };
            }
            const hash = await sha256Hex(buffer);
            const duplicate = pluginsRef.current.find(
                plugin => plugin.id !== id && plugin.hash === hash
            );
            if (duplicate) {
                return {
                    status: "duplicate",
                    existing: duplicate,
                    message: `El archivo ya existe como «${duplicate.name}».`
                };
            }
            let analysis;
            try {
                analysis = analyzeFile({
                    fileName: file.name,
                    text: new TextDecoder("utf-8").decode(buffer),
                    size: file.size
                });
            } catch {
                return { status: "error", message: "No se pudo analizar el archivo." };
            }

            const now = new Date().toISOString();
            const extension = extensionOf(file.name);
            const folder = current.filePath.includes("/")
                ? current.filePath.slice(0, current.filePath.lastIndexOf("/") + 1)
                : "";
            const updated: PluginRecord = {
                ...current,
                name: analysis.name,
                description: analysis.description,
                category:
                    current.categorySource === "manual" ? current.category : analysis.category,
                fileName: file.name,
                filePath: `${folder}${file.name}`,
                extension,
                mime: file.type || mimeForExtension(extension),
                size: file.size,
                hash,
                descriptionSource: "analysis",
                aiModel: undefined,
                updatedAt: now,
                analysis: analysis.analysis
            };
            const storedFile: StoredFile = {
                pluginId: updated.id,
                blob: file,
                name: file.name,
                type: updated.mime,
                lastModified: file.lastModified
            };
            const event = makeEvent(
                "updated",
                updated.name,
                `Archivo reemplazado: «${current.fileName}» → «${file.name}». El análisis se actualizó.`,
                updated.id
            );
            try {
                await saveNewPlugin(updated, storedFile, event);
            } catch {
                return { status: "error", message: "No se pudo guardar el archivo nuevo." };
            }
            commitPlugins(
                pluginsRef.current.map(plugin => (plugin.id === id ? updated : plugin))
            );
            commitHistory([event, ...historyRef.current]);
            requestPersistence();
            void refreshStorage();
            return { status: "added", plugin: updated };
        },
        [commitHistory, commitPlugins, refreshStorage, requestPersistence]
    );

    const reanalyzePlugin = useCallback(
        async (id: string): Promise<PluginRecord | null> => {
            const current = pluginsRef.current.find(plugin => plugin.id === id);
            if (!current) return null;
            const stored = await getFile(id).catch(() => undefined);
            if (!stored) return null;
            let text: string;
            try {
                text = await stored.blob.text();
            } catch {
                return null;
            }
            let analysis;
            try {
                analysis = analyzeFile({ fileName: current.fileName, text });
            } catch {
                return null;
            }
            const now = new Date().toISOString();
            const updated: PluginRecord = {
                ...current,
                name: analysis.name,
                description: analysis.description,
                category:
                    current.categorySource === "manual" ? current.category : analysis.category,
                descriptionSource: "analysis",
                aiModel: undefined,
                updatedAt: now,
                analysis: analysis.analysis
            };
            const event = makeEvent(
                "analyzed",
                updated.name,
                "Análisis estático regenerado a partir del archivo original.",
                updated.id
            );
            try {
                await dbUpdatePlugin(updated, event);
            } catch {
                return null;
            }
            commitPlugins(
                pluginsRef.current.map(plugin => (plugin.id === id ? updated : plugin))
            );
            commitHistory([event, ...historyRef.current]);
            return updated;
        },
        [commitHistory, commitPlugins]
    );

    const toggleFavorite = useCallback(
        async (id: string): Promise<boolean | null> => {
            const current = pluginsRef.current.find(plugin => plugin.id === id);
            if (!current) return null;
            const updated: PluginRecord = {
                ...current,
                favorite: !current.favorite,
                updatedAt: new Date().toISOString()
            };
            const event = makeEvent(
                "favorite",
                updated.name,
                updated.favorite
                    ? "Marcado como favorito."
                    : "Eliminado de favoritos.",
                updated.id
            );
            try {
                await dbUpdatePlugin(updated, event);
            } catch {
                return null;
            }
            commitPlugins(
                pluginsRef.current.map(plugin => (plugin.id === id ? updated : plugin))
            );
            commitHistory([event, ...historyRef.current]);
            return updated.favorite;
        },
        [commitHistory, commitPlugins]
    );

    const deletePlugin = useCallback(
        async (id: string): Promise<boolean> => {
            const current = pluginsRef.current.find(plugin => plugin.id === id);
            if (!current) return false;
            const pluginImages = imagesRef.current.filter(image => image.pluginId === id);
            const event = makeEvent(
                "deleted",
                current.name,
                `Plugin eliminado de la biblioteca (${current.fileName}).`,
                current.id
            );
            try {
                await deletePluginCascade(
                    id,
                    pluginImages.map(image => image.id),
                    event
                );
            } catch {
                return false;
            }
            commitPlugins(pluginsRef.current.filter(plugin => plugin.id !== id));
            commitImages(imagesRef.current.filter(image => image.pluginId !== id));
            commitHistory([event, ...historyRef.current]);
            void refreshStorage();
            return true;
        },
        [commitHistory, commitImages, commitPlugins, refreshStorage]
    );

    const addImage = useCallback(
        async (pluginId: string, input: AddImageInput): Promise<AddImageResult> => {
            const plugin = pluginsRef.current.find(item => item.id === pluginId);
            if (!plugin) return { error: "Plugin no encontrado." };

            let blob: Blob | undefined;
            let kind: "upload" | "url" = "upload";
            let url: string | undefined;
            let mime: string | undefined;
            let size: number | undefined;
            let warning: string | undefined;

            if (input.file) {
                if (!isImageFile(input.file)) {
                    return { error: "El archivo seleccionado no es una imagen compatible." };
                }
                if (input.file.size > MAX_IMAGE_SIZE) {
                    return { error: "La imagen supera el límite de 10 MB." };
                }
                blob = input.file;
                mime = input.file.type || imageMimeFromName(input.file.name);
                size = input.file.size;
            } else if (input.url?.trim()) {
                const candidate = input.url.trim();
                let parsed: URL;
                try {
                    parsed = new URL(candidate);
                } catch {
                    return { error: "La URL no es válida." };
                }
                if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
                    return { error: "Solo se admiten URLs http:// o https://." };
                }
                const result = await fetchRemoteImage(candidate);
                if (result.error) return { error: result.error };
                if (result.blob) {
                    blob = result.blob;
                    mime = result.blob.type;
                    size = result.blob.size;
                } else {
                    kind = "url";
                    url = candidate;
                    warning =
                        "No se pudo descargar la imagen (CORS o red). Se guardó como enlace remoto; si el enlace deja de funcionar, la imagen no se verá.";
                }
            } else {
                return { error: "Selecciona un archivo o introduce una URL." };
            }

            const currentImages = imagesRef.current.filter(
                image => image.pluginId === pluginId
            );
            const image: StoredImage = {
                id: uid("img"),
                pluginId,
                caption:
                    input.caption?.trim() ||
                    (blob ? "Captura de referencia" : "Referencia externa"),
                kind,
                url,
                mime,
                size,
                isCover: currentImages.length === 0,
                createdAt: new Date().toISOString(),
                blob
            };
            const event = makeEvent(
                "image",
                plugin.name,
                `Imagen añadida${blob ? "" : " como enlace externo"}${
                    image.isCover ? " y establecida como portada" : ""
                }.`,
                plugin.id
            );
            try {
                await saveImage(image, event);
            } catch {
                return { error: "No se pudo guardar la imagen en la base de datos." };
            }
            commitImages([...imagesRef.current, image]);
            commitHistory([event, ...historyRef.current]);
            requestPersistence();
            void refreshStorage();
            return { image, warning };
        },
        [commitHistory, commitImages, refreshStorage, requestPersistence]
    );

    const removeImage = useCallback(
        async (imageId: string): Promise<boolean> => {
            const image = imagesRef.current.find(item => item.id === imageId);
            if (!image) return false;
            const plugin = pluginsRef.current.find(item => item.id === image.pluginId);
            const event = makeEvent(
                "image",
                plugin?.name ?? "Plugin",
                "Imagen eliminada de la galería.",
                image.pluginId
            );
            try {
                await dbDeleteImage(imageId, event);
            } catch {
                return false;
            }
            let remaining = imagesRef.current.filter(item => item.id !== imageId);
            if (image.isCover) {
                const nextCover = remaining.find(item => item.pluginId === image.pluginId);
                if (nextCover) {
                    try {
                        await dbSetCoverImage(image.pluginId, nextCover.id);
                        remaining = remaining.map(item =>
                            item.id === nextCover.id ? { ...item, isCover: true } : item
                        );
                    } catch {
                        // La imagen se eliminó; la portada puede quedar vacía.
                    }
                }
            }
            commitImages(remaining);
            commitHistory([event, ...historyRef.current]);
            void refreshStorage();
            return true;
        },
        [commitHistory, commitImages, refreshStorage]
    );

    const replaceImage = useCallback(
        async (imageId: string, file: File): Promise<boolean> => {
            const image = imagesRef.current.find(item => item.id === imageId);
            if (!image) return false;
            if (!isImageFile(file)) return false;
            if (file.size > MAX_IMAGE_SIZE) return false;
            const plugin = pluginsRef.current.find(item => item.id === image.pluginId);
            const updated: StoredImage = {
                ...image,
                blob: file,
                kind: "upload",
                url: undefined,
                mime: file.type || imageMimeFromName(file.name),
                size: file.size
            };
            const event = makeEvent(
                "image",
                plugin?.name ?? "Plugin",
                "Imagen de la galería reemplazada.",
                image.pluginId
            );
            try {
                await saveImage(updated, event);
            } catch {
                return false;
            }
            commitImages(
                imagesRef.current.map(item => (item.id === imageId ? updated : item))
            );
            commitHistory([event, ...historyRef.current]);
            void refreshStorage();
            return true;
        },
        [commitHistory, commitImages, refreshStorage]
    );

    const setCover = useCallback(
        async (imageId: string): Promise<boolean> => {
            const image = imagesRef.current.find(item => item.id === imageId);
            if (!image) return false;
            const plugin = pluginsRef.current.find(item => item.id === image.pluginId);
            const event = makeEvent(
                "image",
                plugin?.name ?? "Plugin",
                "Portada de la galería actualizada.",
                image.pluginId
            );
            let updated: StoredImage[];
            try {
                updated = await dbSetCoverImage(image.pluginId, imageId, event);
            } catch {
                return false;
            }
            commitImages([
                ...imagesRef.current.filter(item => item.pluginId !== image.pluginId),
                ...updated
            ]);
            commitHistory([event, ...historyRef.current]);
            return true;
        },
        [commitHistory, commitImages]
    );

    const downloadPlugin = useCallback(
        async (id: string): Promise<boolean> => {
            const plugin = pluginsRef.current.find(item => item.id === id);
            if (!plugin) return false;
            const stored = await getFile(id).catch(() => undefined);
            if (!stored) return false;
            downloadBlob(stored.blob, plugin.fileName);
            appendHistoryBestEffort(
                makeEvent(
                    "download",
                    plugin.name,
                    `Descarga del archivo original «${plugin.fileName}».`,
                    plugin.id
                )
            );
            return true;
        },
        [appendHistoryBestEffort]
    );

    const downloadAll = useCallback(async (): Promise<boolean> => {
        const files = await getAllFiles();
        if (files.length === 0) return false;
        const blob = await buildPluginsZip(pluginsRef.current, files);
        downloadBlob(blob, `plugins-${dateStamp()}.zip`);
        appendHistoryBestEffort(
            makeEvent(
                "download",
                "Biblioteca completa",
                `Descarga de ${files.length} ${
                    files.length === 1 ? "archivo" : "archivos"
                } en un ZIP, conservando nombres y carpetas.`
            )
        );
        return true;
    }, [appendHistoryBestEffort]);

    const downloadCollection = useCallback(
        async (collectionId: string): Promise<boolean> => {
            const group = groupPluginsByCollection(pluginsRef.current).find(
                item => item.id === collectionId
            );
            if (!group || group.plugins.length === 0) return false;
            const allFiles = await getAllFiles();
            const pluginIds = new Set(group.plugins.map(plugin => plugin.id));
            const files = allFiles.filter(file => pluginIds.has(file.pluginId));
            if (files.length === 0) return false;
            const blob = await buildPluginsZip(group.plugins, files);
            downloadBlob(blob, `${group.name}-${dateStamp()}.zip`);
            appendHistoryBestEffort(
                makeEvent(
                    "download",
                    group.name,
                    `Descarga de la carpeta «${group.name}» con ${files.length} ${
                        files.length === 1 ? "archivo" : "archivos"
                    }, conservando nombres y estructura.`
                )
            );
            return true;
        },
        [appendHistoryBestEffort]
    );

    const exportBackup = useCallback(async (): Promise<boolean> => {
        const [files, allImages, allHistory] = await Promise.all([
            getAllFiles(),
            getAllImages(),
            getAllHistory()
        ]);
        const blob = await buildBackupZip(
            pluginsRef.current,
            files,
            allImages,
            allHistory
        );
        downloadBlob(blob, `plugins-backup-${dateStamp()}.zip`);
        appendHistoryBestEffort(
            makeEvent(
                "export",
                "Copia de seguridad",
                `Copia exportada con ${pluginsRef.current.length} ${
                    pluginsRef.current.length === 1 ? "plugin" : "plugins"
                }, archivos e imágenes.`
            )
        );
        return true;
    }, [appendHistoryBestEffort]);

    const importBackup = useCallback(
        async (file: File): Promise<ImportResult> => {
            if (file.size > 250 * 1024 * 1024) {
                throw new Error("La copia supera el límite de 250 MB.");
            }
            const parsed = await parseBackupZip(file);
            const existingHashes = new Set(
                pluginsRef.current.map(plugin => plugin.hash)
            );
            const existingPluginIds = new Set(
                pluginsRef.current.map(plugin => plugin.id)
            );
            const existingImageIds = new Set(imagesRef.current.map(image => image.id));
            const idMap = new Map<string, string>();
            const newPlugins: PluginRecord[] = [];
            const newFiles: StoredFile[] = [];
            const newImages: StoredImage[] = [];
            let skipped = 0;
            let failed = 0;

            for (const rawPlugin of parsed.plugins) {
                if (existingHashes.has(rawPlugin.hash)) {
                    skipped++;
                    continue;
                }
                const sourceFile = parsed.files.get(rawPlugin.id);
                if (!sourceFile) {
                    failed++;
                    continue;
                }
                let newId = rawPlugin.id;
                if (!newId || existingPluginIds.has(newId)) newId = uid("plg");
                existingPluginIds.add(newId);
                existingHashes.add(rawPlugin.hash);
                const plugin = normalizeImportedPlugin(rawPlugin, newId);
                idMap.set(rawPlugin.id, newId);
                newPlugins.push(plugin);
                newFiles.push({
                    ...sourceFile,
                    pluginId: newId,
                    name: plugin.fileName,
                    type: plugin.mime,
                    lastModified:
                        new Date(plugin.createdAt).getTime() || Date.now()
                });

                const sourceImages = parsed.images.filter(
                    image => image.pluginId === rawPlugin.id
                );
                let coverAssigned = false;
                for (const sourceImage of sourceImages) {
                    let imageId = sourceImage.id || uid("img");
                    if (existingImageIds.has(imageId)) imageId = uid("img");
                    existingImageIds.add(imageId);
                    const wantsCover = sourceImage.isCover && !coverAssigned;
                    if (wantsCover) coverAssigned = true;
                    const image = normalizeImportedImage(
                        sourceImage,
                        newId,
                        imageId,
                        wantsCover
                    );
                    if (image) newImages.push(image);
                }
                if (!coverAssigned) {
                    const first = newImages.find(image => image.pluginId === newId);
                    if (first) first.isCover = true;
                }
            }

            const importedHistory: HistoryEvent[] = [];
            for (const event of parsed.history) {
                if (event.pluginId && !idMap.has(event.pluginId)) continue;
                importedHistory.push({
                    id: uid("evt"),
                    type: event.type,
                    pluginId: event.pluginId ? idMap.get(event.pluginId) : undefined,
                    pluginName: event.pluginName,
                    detail: event.detail,
                    createdAt: validIso(event.createdAt) ?? new Date().toISOString()
                });
            }

            const result: ImportResult = {
                added: newPlugins.length,
                skipped,
                failed,
                images: newImages.length
            };
            const importEvent = makeEvent(
                "import",
                "Copia de seguridad",
                `Importación completada: ${result.added} añadidos, ${result.skipped} omitidos y ${result.failed} fallidos; ${result.images} imágenes restauradas.`
            );

            if (newPlugins.length > 0) {
                try {
                    await saveBundle(newPlugins, newFiles, newImages, [
                        ...importedHistory,
                        importEvent
                    ]);
                } catch (err) {
                    throw new Error(
                        err instanceof Error
                            ? err.message
                            : "No se pudo guardar la copia importada."
                    );
                }
                commitPlugins(
                    [...newPlugins, ...pluginsRef.current].sort(byCreatedDesc)
                );
                commitImages([...imagesRef.current, ...newImages]);
                commitHistory(
                    [...importedHistory, importEvent, ...historyRef.current].sort(
                        byCreatedDesc
                    )
                );
            } else {
                await addHistoryEvent(importEvent).catch(() => undefined);
                commitHistory([importEvent, ...historyRef.current]);
            }
            requestPersistence();
            void refreshStorage();
            return result;
        },
        [
            commitHistory,
            commitImages,
            commitPlugins,
            refreshStorage,
            requestPersistence
        ]
    );

    const loadDemos = useCallback(async (): Promise<number> => {
        let added = 0;
        for (const demo of DEMO_FILES) {
            const file = new File([demo.content], demo.fileName, {
                type: "text/javascript",
                lastModified: Date.now()
            });
            const result = await addPluginFromFile(file, demo.filePath, {
                isDemo: true
            });
            if (result.status === "added") added++;
        }
        return added;
    }, [addPluginFromFile]);

    const removeDemos = useCallback(async (): Promise<number> => {
        const demos = pluginsRef.current.filter(plugin => plugin.isDemo);
        if (demos.length === 0) return 0;
        const deletedIds = new Set<string>();
        for (const demo of demos) {
            const imageIds = imagesRef.current
                .filter(image => image.pluginId === demo.id)
                .map(image => image.id);
            try {
                await deletePluginCascade(demo.id, imageIds);
                deletedIds.add(demo.id);
            } catch {
                // Continúa con el resto.
            }
        }
        if (deletedIds.size === 0) return 0;
        const event = makeEvent(
            "demo",
            "Biblioteca de ejemplo",
            `Se eliminaron ${deletedIds.size} ${
                deletedIds.size === 1 ? "plugin de ejemplo" : "plugins de ejemplo"
            } y sus imágenes.`
        );
        await addHistoryEvent(event).catch(() => undefined);
        commitPlugins(
            pluginsRef.current.filter(plugin => !deletedIds.has(plugin.id))
        );
        commitImages(
            imagesRef.current.filter(image => !deletedIds.has(image.pluginId))
        );
        commitHistory([event, ...historyRef.current]);
        void refreshStorage();
        return deletedIds.size;
    }, [commitHistory, commitImages, commitPlugins, refreshStorage]);

    const value: LibraryContextValue = {
        plugins,
        images,
        history,
        loading,
        error,
        query,
        storageUsage,
        setQuery,
        reload,
        addPluginFromFile,
        updatePluginInfo,
        generatePluginDescription,
        generatePluginDescriptions,
        replacePluginFile,
        reanalyzePlugin,
        toggleFavorite,
        deletePlugin,
        addImage,
        removeImage,
        replaceImage,
        setCover,
        downloadPlugin,
        downloadAll,
        downloadCollection,
        exportBackup,
        importBackup,
        loadDemos,
        removeDemos
    };

    return (
        <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
    );
}

export function useLibrary(): LibraryContextValue {
    const context = useContext(LibraryContext);
    if (!context) throw new Error("useLibrary debe usarse dentro de LibraryProvider");
    return context;
}
