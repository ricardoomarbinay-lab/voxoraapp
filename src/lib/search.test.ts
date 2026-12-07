import { describe, expect, it } from "vitest";
import type { PluginAnalysis, PluginRecord } from "../types";
import { searchPlugins, scorePlugin, sortPlugins, tokenizeQuery } from "./search";

function analysis(overrides: Partial<PluginAnalysis> = {}): PluginAnalysis {
    return {
        fileType: "vencord-plugin",
        status: "analyzed",
        confidence: 80,
        summary: "Plugin de Vencord con funciones descritas por el autor.",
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
        analyzerVersion: "1.0.0",
        ...overrides
    };
}

function plugin(
    id: string,
    name: string,
    overrides: Partial<PluginRecord> = {}
): PluginRecord {
    return {
        id,
        name,
        description: `Descripción de ${name}.`,
        category: "otros",
        categorySource: "auto",
        favorite: false,
        fileName: `${id}.ts`,
        filePath: `${id}.ts`,
        extension: "ts",
        mime: "text/typescript",
        size: 100,
        hash: `hash-${id}`,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        analysis: analysis(),
        ...overrides
    };
}

const foco = plugin("foco", "Foco de Mensajes", {
    description: "Atenúa los mensajes que no te mencionan.",
    category: "mensajes",
    analysis: analysis({
        keywords: ["mensajes", "chat", "conversación"],
        features: ["Atenúa mensajes no relevantes", "Botón de enfoque"]
    })
});

const guardado = plugin("guardado", "Guardado Rápido", {
    description: "Permite guardar mensajes en una colección local y consultarlos cuando quieras.",
    category: "productividad",
    createdAt: "2026-02-01T00:00:00.000Z"
});

const escudo = plugin("escudo", "Escudo de Enlaces", {
    description: "Elimina parámetros de seguimiento de los enlaces.",
    category: "seguridad",
    createdAt: "2026-03-01T00:00:00.000Z"
});

describe("tokenizeQuery", () => {
    it("expande sinónimos en español e inglés", () => {
        const groups = tokenizeQuery("chat");

        expect(groups).toHaveLength(1);
        expect(groups[0]).toEqual(expect.arrayContaining(["chat", "mensaje", "mensajes", "message"]));
    });

    it("ignora términos demasiado cortos y signos", () => {
        expect(tokenizeQuery("  a, -- b!  ")).toEqual([]);
    });
});

describe("searchPlugins", () => {
    it("encuentra por sinónimos aunque la palabra no esté en el nombre", () => {
        const results = searchPlugins([foco, guardado, escudo], "chat");

        expect(results.map(item => item.id)).toContain("foco");
        expect(results[0].id).toBe("foco");
    });

    it("busca en la descripción y ordena por relevancia", () => {
        const results = searchPlugins([foco, guardado, escudo], "guardar");

        expect(results).toHaveLength(1);
        expect(results[0].id).toBe("guardado");
        expect(scorePlugin(guardado, "guardar")).toBeGreaterThan(0);
    });

    it("exige que se cumplan todos los grupos de la consulta", () => {
        expect(searchPlugins([foco, guardado, escudo], "escudo guardar")).toEqual([]);
        expect(searchPlugins([foco, guardado, escudo], "mensajes foco").map(item => item.id)).toEqual([
            "foco"
        ]);
        expect(searchPlugins([foco, guardado, escudo], "mensajes guardar").map(item => item.id)).toEqual([
            "guardado"
        ]);
    });

    it("devuelve todos los plugins si la consulta está vacía", () => {
        expect(searchPlugins([foco, guardado], "   ")).toHaveLength(2);
    });

    it("no devuelve resultados para términos inexistentes", () => {
        expect(searchPlugins([foco, guardado, escudo], "zzzzzz")).toEqual([]);
    });
});

describe("sortPlugins", () => {
    const plugins = [guardado, escudo, foco];

    it("ordena por fecha, de más reciente a más antiguo y viceversa", () => {
        expect(sortPlugins(plugins, "recent").map(item => item.id)).toEqual([
            "escudo",
            "guardado",
            "foco"
        ]);
        expect(sortPlugins(plugins, "oldest").map(item => item.id)).toEqual([
            "foco",
            "guardado",
            "escudo"
        ]);
    });

    it("ordena por nombre en ambos sentidos sin mutar el arreglo original", () => {
        const original = [...plugins];

        expect(sortPlugins(plugins, "name-asc").map(item => item.name)).toEqual([
            "Escudo de Enlaces",
            "Foco de Mensajes",
            "Guardado Rápido"
        ]);
        expect(sortPlugins(plugins, "name-desc").map(item => item.name)).toEqual([
            "Guardado Rápido",
            "Foco de Mensajes",
            "Escudo de Enlaces"
        ]);
        expect(plugins).toEqual(original);
    });
});
