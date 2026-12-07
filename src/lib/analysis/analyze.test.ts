import { describe, expect, it } from "vitest";
import { analyzeFile } from "./analyze";
import { scanSecurity } from "./security";
import { DEMO_FILES } from "../demo";

const demo = DEMO_FILES.find(file => file.fileName === "foco-de-mensajes.js");

if (!demo) {
    throw new Error("No se encontró el fixture DEMO de Foco de Mensajes.");
}

describe("analyzeFile", () => {
    it("genera una ficha real a partir de un plugin de Vencord", () => {
        const result = analyzeFile({
            fileName: demo.fileName,
            text: demo.content,
            size: demo.content.length
        });

        expect(result.name).toBe("Foco de Mensajes");
        expect(result.analysis.fileType).toBe("vencord-plugin");
        expect(result.analysis.status).toBe("analyzed");
        expect(result.analysis.confidence).toBeGreaterThanOrEqual(55);
        expect(result.analysis.options.length).toBeGreaterThan(0);
        expect(result.analysis.commands.length).toBeGreaterThan(0);
        expect(
            result.analysis.dependencies.some(
                dependency => dependency.kind === "vencord" && dependency.name.startsWith("@")
            )
        ).toBe(true);
        expect(result.analysis.evidence.join(" ")).toContain("definePlugin");
        expect(result.analysis.keywords.length).toBeGreaterThan(0);
        expect(result.analysis.lineCount).toBeGreaterThan(10);
    });

    it("nunca ejecuta el código analizado, solo lo describe", () => {
        const malicious = [
            "export default definePlugin({",
            '    name: "Riesgo",',
            '    description: "Archivo de prueba con ejecución dinámica.",',
            "    start() {",
            '        eval("globalThis.__pluginsPwned = true");',
            "    }",
            "});"
        ].join("\n");

        const result = analyzeFile({ fileName: "riesgo.ts", text: malicious });

        expect((globalThis as Record<string, unknown>).__pluginsPwned).toBeUndefined();
        expect(result.analysis.warnings).toContainEqual(
            expect.objectContaining({
                level: "warn",
                title: "Ejecución dinámica de código"
            })
        );
    });

    it("detecta archivos JavaScript que no son plugins de Vencord", () => {
        const result = analyzeFile({
            fileName: "util.ts",
            text: "export function suma(a: number, b: number) {\n    return a + b;\n}\n"
        });

        expect(result.analysis.fileType).toBe("javascript");
        expect(result.analysis.status).toBe("needs-review");
        expect(result.analysis.summary).toContain("sin estructura");
        expect(result.analysis.options).toEqual([]);
        expect(result.analysis.commands).toEqual([]);
    });

    it("analiza documentación sin inventar opciones ni comandos", () => {
        const result = analyzeFile({
            fileName: "README.md",
            text: "# Mi plugin\n\nDescripción real del proyecto y sus instrucciones de instalación.\n"
        });

        expect(result.analysis.fileType).toBe("documentation");
        expect(result.analysis.status).toBe("analyzed");
        expect(result.analysis.options).toEqual([]);
        expect(result.analysis.commands).toEqual([]);
        expect(result.analysis.summary.length).toBeGreaterThan(0);
    });

    it("marca el análisis truncado y conserva el recuento de líneas", () => {
        const huge = "línea de relleno\n".repeat(40000);
        const result = analyzeFile({ fileName: "grande.txt", text: huge });

        expect(result.analysis.truncated).toBe(true);
        expect(result.analysis.lineCount).toBe(40001);
    });
});

describe("scanSecurity", () => {
    it("señala webhooks y ejecución dinámica sin modificar el texto", () => {
        const warnings = scanSecurity(
            'const url = "https://discord.com/api/webhooks/123/abc";\neval("2 + 2");'
        );

        expect(warnings.map(warning => warning.title)).toEqual(
            expect.arrayContaining([
                "Ejecución dinámica de código",
                "Webhook de Discord detectado"
            ])
        );
        expect(warnings.find(warning => warning.title === "Webhook de Discord detectado")?.level).toBe(
            "danger"
        );
    });
});
