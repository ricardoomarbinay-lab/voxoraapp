import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import type {
    HistoryEvent,
    PluginAnalysis,
    PluginRecord,
    StoredFile,
    StoredImage
} from "../types";
import {
    addHistoryEvent,
    clearAllData,
    deleteImage,
    deletePluginCascade,
    getAllFiles,
    getAllHistory,
    getAllImages,
    getAllPlugins,
    getFile,
    getImagesForPlugin,
    getMeta,
    resetDatabaseForTests,
    saveBundle,
    saveImage,
    saveNewPlugin,
    setCoverImage,
    setMeta,
    updatePlugin
} from "./db";

function analysis(): PluginAnalysis {
    return {
        fileType: "vencord-plugin",
        status: "analyzed",
        confidence: 80,
        summary: "Plugin de prueba.",
        features: [],
        problem: "No determinado.",
        usage: "No determinado.",
        options: [],
        commands: [],
        dependencies: [],
        compatibility: [],
        warnings: [],
        keywords: [],
        evidence: [],
        patchCount: 0,
        lineCount: 10,
        truncated: false,
        analyzedAt: "2026-01-01T00:00:00.000Z",
        analyzerVersion: "1.0.0"
    };
}

function plugin(id = "plg_test", name = "Plugin de prueba"): PluginRecord {
    return {
        id,
        name,
        description: "Plugin creado para las pruebas de IndexedDB.",
        category: "utilidades",
        categorySource: "auto",
        favorite: false,
        fileName: "prueba.ts",
        filePath: "carpeta/prueba.ts",
        extension: "ts",
        mime: "text/typescript",
        size: 24,
        hash: `hash-${id}`,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        analysis: analysis()
    };
}

function storedFile(id = "plg_test"): StoredFile {
    return {
        pluginId: id,
        blob: new Blob(["export default {};\n"], { type: "text/typescript" }),
        name: "prueba.ts",
        type: "text/typescript",
        lastModified: Date.parse("2026-01-01T00:00:00.000Z")
    };
}

function image(id: string, pluginId = "plg_test", isCover = false): StoredImage {
    return {
        id,
        pluginId,
        caption: `Imagen ${id}`,
        kind: "upload",
        mime: "image/png",
        size: 3,
        isCover,
        createdAt: "2026-01-01T00:00:00.000Z",
        blob: new Blob(["png"], { type: "image/png" })
    };
}

function event(id: string, type: HistoryEvent["type"] = "added"): HistoryEvent {
    return {
        id,
        type,
        pluginId: "plg_test",
        pluginName: "Plugin de prueba",
        detail: "Evento de prueba.",
        createdAt: "2026-01-01T00:00:00.000Z"
    };
}

beforeEach(async () => {
    await resetDatabaseForTests();
});

describe("db · plugins y archivos", () => {
    it("guarda un plugin con su archivo original y su historial", async () => {
        await saveNewPlugin(plugin(), storedFile(), event("evt_added"));

        const plugins = await getAllPlugins();
        const file = await getFile("plg_test");
        const history = await getAllHistory();

        expect(plugins).toHaveLength(1);
        expect(plugins[0].name).toBe("Plugin de prueba");
        expect(file?.name).toBe("prueba.ts");
        expect(await file?.blob.text()).toBe("export default {};\n");
        expect(history.map(item => item.id)).toEqual(["evt_added"]);
    });

    it("actualiza la ficha sin tocar el archivo original", async () => {
        await saveNewPlugin(plugin(), storedFile());
        await updatePlugin({ ...plugin(), name: "Plugin renombrado" }, event("evt_updated", "updated"));

        expect((await getAllPlugins())[0].name).toBe("Plugin renombrado");
        expect((await getFile("plg_test"))?.name).toBe("prueba.ts");
        expect((await getAllHistory())[0].type).toBe("updated");
    });

    it("elimina en cascada plugin, archivo e imágenes y conserva el evento", async () => {
        await saveNewPlugin(plugin(), storedFile());
        await saveImage(image("img_1"));
        await saveImage(image("img_2"));

        await deletePluginCascade("plg_test", ["img_1", "img_2"], event("evt_deleted", "deleted"));

        expect(await getAllPlugins()).toEqual([]);
        expect(await getAllFiles()).toEqual([]);
        expect(await getAllImages()).toEqual([]);
        expect((await getAllHistory()).map(item => item.type)).toContain("deleted");
    });
});

describe("db · imágenes", () => {
    it("guarda imágenes por plugin y permite cambiar la portada", async () => {
        await saveNewPlugin(plugin(), storedFile());
        await saveImage(image("img_1", "plg_test", true));
        await saveImage(image("img_2"));

        const updated = await setCoverImage("plg_test", "img_2", event("evt_cover", "image"));

        expect(updated.find(item => item.id === "img_1")?.isCover).toBe(false);
        expect(updated.find(item => item.id === "img_2")?.isCover).toBe(true);
        expect((await getImagesForPlugin("plg_test")).filter(item => item.isCover)).toHaveLength(1);
    });

    it("permite quitar la portada y eliminar una imagen", async () => {
        await saveImage(image("img_1", "plg_test", true));

        const cleared = await setCoverImage("plg_test", null);
        expect(cleared[0].isCover).toBe(false);

        await deleteImage("img_1");
        expect(await getAllImages()).toEqual([]);
    });
});

describe("db · copias de seguridad y metadatos", () => {
    it("restaura un lote completo y puede borrar todos los datos", async () => {
        await saveBundle(
            [plugin("plg_a"), plugin("plg_b")],
            [storedFile("plg_a"), storedFile("plg_b")],
            [image("img_a", "plg_a")],
            [event("evt_a"), event("evt_b")]
        );

        expect(await getAllPlugins()).toHaveLength(2);
        expect(await getAllFiles()).toHaveLength(2);
        expect(await getAllImages()).toHaveLength(1);
        expect(await getAllHistory()).toHaveLength(2);

        await clearAllData();

        expect(await getAllPlugins()).toEqual([]);
        expect(await getAllFiles()).toEqual([]);
        expect(await getAllImages()).toEqual([]);
        expect(await getAllHistory()).toEqual([]);
    });

    it("guarda metadatos persistentes", async () => {
        expect(await getMeta("onboarding")).toBeUndefined();

        await setMeta("onboarding", { dismissed: true });

        expect(await getMeta<{ dismissed: boolean }>("onboarding")).toEqual({ dismissed: true });
    });

    it("registra eventos de historial sueltos", async () => {
        await addHistoryEvent(event("evt_export", "export"));

        expect((await getAllHistory())[0].type).toBe("export");
    });
});
