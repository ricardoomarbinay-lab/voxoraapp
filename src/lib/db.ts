import type {
    HistoryEvent,
    PluginRecord,
    StoredFile,
    StoredImage
} from "../types";

const DB_NAME = "plugins-library";
const DB_VERSION = 1;

export const STORE_PLUGINS = "plugins";
export const STORE_FILES = "files";
export const STORE_IMAGES = "images";
export const STORE_HISTORY = "history";
export const STORE_META = "meta";

let databasePromise: Promise<IDBDatabase> | null = null;

function requestAsPromise<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("Error de IndexedDB"));
    });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = () =>
            reject(transaction.error ?? new Error("La transacción de IndexedDB falló"));
        transaction.onabort = () =>
            reject(transaction.error ?? new Error("La transacción de IndexedDB se canceló"));
    });
}

export function openDatabase(): Promise<IDBDatabase> {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
            reject(new Error("IndexedDB no está disponible en este navegador."));
            return;
        }
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_PLUGINS)) {
                const store = db.createObjectStore(STORE_PLUGINS, { keyPath: "id" });
                store.createIndex("createdAt", "createdAt");
                store.createIndex("category", "category");
                store.createIndex("hash", "hash");
            }
            if (!db.objectStoreNames.contains(STORE_FILES)) {
                db.createObjectStore(STORE_FILES, { keyPath: "pluginId" });
            }
            if (!db.objectStoreNames.contains(STORE_IMAGES)) {
                const store = db.createObjectStore(STORE_IMAGES, { keyPath: "id" });
                store.createIndex("pluginId", "pluginId");
            }
            if (!db.objectStoreNames.contains(STORE_HISTORY)) {
                const store = db.createObjectStore(STORE_HISTORY, { keyPath: "id" });
                store.createIndex("createdAt", "createdAt");
            }
            if (!db.objectStoreNames.contains(STORE_META)) {
                db.createObjectStore(STORE_META, { keyPath: "key" });
            }
        };
        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => {
                db.close();
                databasePromise = null;
            };
            resolve(db);
        };
        request.onerror = () =>
            reject(request.error ?? new Error("No se pudo abrir la base de datos."));
        request.onblocked = () =>
            reject(new Error("La base de datos está bloqueada por otra pestaña."));
    });
    return databasePromise;
}

async function withTransaction<T>(
    stores: string[],
    mode: IDBTransactionMode,
    action: (transaction: IDBTransaction) => Promise<T> | T
): Promise<T> {
    const db = await openDatabase();
    const transaction = db.transaction(stores, mode);
    const done = transactionDone(transaction);
    try {
        const result = await action(transaction);
        await done;
        return result;
    } catch (error) {
        try {
            transaction.abort();
        } catch {
            // La transacción ya pudo haber terminado.
        }
        throw error;
    }
}

async function readAll<T>(storeName: string): Promise<T[]> {
    const db = await openDatabase();
    const transaction = db.transaction(storeName, "readonly");
    const result = await requestAsPromise<T[]>(
        transaction.objectStore(storeName).getAll() as IDBRequest<T[]>
    );
    return result;
}

export async function getAllPlugins(): Promise<PluginRecord[]> {
    return readAll<PluginRecord>(STORE_PLUGINS);
}

export async function getAllFiles(): Promise<StoredFile[]> {
    return readAll<StoredFile>(STORE_FILES);
}

export async function getAllImages(): Promise<StoredImage[]> {
    return readAll<StoredImage>(STORE_IMAGES);
}

export async function getAllHistory(): Promise<HistoryEvent[]> {
    return readAll<HistoryEvent>(STORE_HISTORY);
}

export async function getFile(pluginId: string): Promise<StoredFile | undefined> {
    const db = await openDatabase();
    const transaction = db.transaction(STORE_FILES, "readonly");
    return requestAsPromise<StoredFile | undefined>(
        transaction.objectStore(STORE_FILES).get(pluginId) as IDBRequest<StoredFile | undefined>
    );
}

export async function getImagesForPlugin(pluginId: string): Promise<StoredImage[]> {
    const db = await openDatabase();
    const transaction = db.transaction(STORE_IMAGES, "readonly");
    const index = transaction.objectStore(STORE_IMAGES).index("pluginId");
    return requestAsPromise<StoredImage[]>(
        index.getAll(pluginId) as IDBRequest<StoredImage[]>
    );
}

export async function saveNewPlugin(
    plugin: PluginRecord,
    file: StoredFile,
    event?: HistoryEvent
): Promise<void> {
    await withTransaction(
        [STORE_PLUGINS, STORE_FILES, STORE_HISTORY],
        "readwrite",
        transaction => {
            transaction.objectStore(STORE_PLUGINS).put(plugin);
            transaction.objectStore(STORE_FILES).put(file);
            if (event) transaction.objectStore(STORE_HISTORY).put(event);
        }
    );
}

export async function updatePlugin(
    plugin: PluginRecord,
    event?: HistoryEvent
): Promise<void> {
    await withTransaction(
        [STORE_PLUGINS, STORE_HISTORY],
        "readwrite",
        transaction => {
            transaction.objectStore(STORE_PLUGINS).put(plugin);
            if (event) transaction.objectStore(STORE_HISTORY).put(event);
        }
    );
}

export async function deletePluginCascade(
    pluginId: string,
    imageIds: string[],
    event?: HistoryEvent
): Promise<void> {
    await withTransaction(
        [STORE_PLUGINS, STORE_FILES, STORE_IMAGES, STORE_HISTORY],
        "readwrite",
        transaction => {
            transaction.objectStore(STORE_PLUGINS).delete(pluginId);
            transaction.objectStore(STORE_FILES).delete(pluginId);
            const images = transaction.objectStore(STORE_IMAGES);
            for (const id of imageIds) images.delete(id);
            if (event) transaction.objectStore(STORE_HISTORY).put(event);
        }
    );
}

export async function saveImage(image: StoredImage, event?: HistoryEvent): Promise<void> {
    await withTransaction([STORE_IMAGES, STORE_HISTORY], "readwrite", transaction => {
        transaction.objectStore(STORE_IMAGES).put(image);
        if (event) transaction.objectStore(STORE_HISTORY).put(event);
    });
}

export async function deleteImage(imageId: string, event?: HistoryEvent): Promise<void> {
    await withTransaction([STORE_IMAGES, STORE_HISTORY], "readwrite", transaction => {
        transaction.objectStore(STORE_IMAGES).delete(imageId);
        if (event) transaction.objectStore(STORE_HISTORY).put(event);
    });
}

export async function setCoverImage(
    pluginId: string,
    coverId: string | null,
    event?: HistoryEvent
): Promise<StoredImage[]> {
    const images = await getImagesForPlugin(pluginId);
    const updated = images.map(image => ({
        ...image,
        isCover: coverId === null ? false : image.id === coverId
    }));
    await withTransaction([STORE_IMAGES, STORE_HISTORY], "readwrite", transaction => {
        const store = transaction.objectStore(STORE_IMAGES);
        for (const image of updated) store.put(image);
        if (event) transaction.objectStore(STORE_HISTORY).put(event);
    });
    return updated;
}

export async function addHistoryEvent(event: HistoryEvent): Promise<void> {
    await withTransaction([STORE_HISTORY], "readwrite", transaction => {
        transaction.objectStore(STORE_HISTORY).put(event);
    });
}

export async function saveBundle(
    plugins: PluginRecord[],
    files: StoredFile[],
    images: StoredImage[],
    history: HistoryEvent[]
): Promise<void> {
    await withTransaction(
        [STORE_PLUGINS, STORE_FILES, STORE_IMAGES, STORE_HISTORY],
        "readwrite",
        transaction => {
            const pluginStore = transaction.objectStore(STORE_PLUGINS);
            const fileStore = transaction.objectStore(STORE_FILES);
            const imageStore = transaction.objectStore(STORE_IMAGES);
            const historyStore = transaction.objectStore(STORE_HISTORY);
            for (const plugin of plugins) pluginStore.put(plugin);
            for (const file of files) fileStore.put(file);
            for (const image of images) imageStore.put(image);
            for (const event of history) historyStore.put(event);
        }
    );
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
    const db = await openDatabase();
    const transaction = db.transaction(STORE_META, "readonly");
    const record = await requestAsPromise<{ key: string; value: T } | undefined>(
        transaction.objectStore(STORE_META).get(key) as IDBRequest<
            { key: string; value: T } | undefined
        >
    );
    return record?.value;
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
    await withTransaction([STORE_META], "readwrite", transaction => {
        transaction.objectStore(STORE_META).put({ key, value });
    });
}

export async function clearAllData(): Promise<void> {
    await withTransaction(
        [STORE_PLUGINS, STORE_FILES, STORE_IMAGES, STORE_HISTORY, STORE_META],
        "readwrite",
        transaction => {
            transaction.objectStore(STORE_PLUGINS).clear();
            transaction.objectStore(STORE_FILES).clear();
            transaction.objectStore(STORE_IMAGES).clear();
            transaction.objectStore(STORE_HISTORY).clear();
            transaction.objectStore(STORE_META).clear();
        }
    );
}

export async function resetDatabaseForTests(): Promise<void> {
    if (databasePromise) {
        const db = await databasePromise.catch(() => null);
        db?.close();
    }
    databasePromise = null;
    await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase(DB_NAME);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
        request.onblocked = () => resolve();
    });
}
