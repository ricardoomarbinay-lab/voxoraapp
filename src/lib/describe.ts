import type { PluginRecord } from "../types";
import { plural, truncate } from "./utils";

export interface LocalDescription {
    description: string;
    features: string[];
    problem: string;
    usage: string;
    keywords: string[];
    model: string;
    source: "local";
}

/**
 * Redacta una ficha a partir de los datos que el analizador estático ya
 * extrajo. No hay proveedor externo ni envío de código a ningún servicio.
 */
export function generateLocally(plugin: PluginRecord): LocalDescription {
    const analysis = plugin.analysis;
    const features = analysis.features
        .map(feature => feature.trim())
        .filter(Boolean)
        .slice(0, 6);
    const commands = analysis.commands.map(command => `Comando /${command.name}`);
    const optionCount = analysis.options.length;
    const patchCount = analysis.patchCount;

    const sentences: string[] = [];
    const summary = analysis.summary.trim();
    if (summary && !/^no se (pudo|ha podido)/i.test(summary)) {
        sentences.push(summary.endsWith(".") ? summary : `${summary}.`);
    }
    if (features.length > 0) {
        sentences.push(
            `El análisis detectó ${features.length} ${plural(
                features.length,
                "función concreta",
                "funciones concretas"
            )}: ${features.slice(0, 2).join("; ")}.`
        );
    }
    if (commands.length > 0) {
        sentences.push(
            `Incluye ${commands.length} ${plural(
                commands.length,
                "comando de barra",
                "comandos de barra"
            )}: ${commands.slice(0, 3).join(", ")}.`
        );
    }
    if (optionCount > 0) {
        sentences.push(
            `Ofrece ${optionCount} ${plural(
                optionCount,
                "opción configurable",
                "opciones configurables"
            )} en los ajustes del plugin.`
        );
    }
    if (patchCount > 0) {
        sentences.push(
            `Aplica ${patchCount} ${plural(
                patchCount,
                "parche sobre la interfaz",
                "parches sobre la interfaz"
            )} del cliente.`
        );
    }
    if (sentences.length === 0) {
        sentences.push(
            `Archivo ${plugin.fileName} incorporado a la biblioteca. El análisis no encontró suficiente información para describir su comportamiento.`
        );
    }

    const localFeatures = [
        ...features,
        ...commands,
        ...(optionCount > 0
            ? [
                  `${optionCount} ${plural(
                      optionCount,
                      "opción de configuración",
                      "opciones de configuración"
                  )}`
              ]
            : []),
        ...(patchCount > 0
            ? [
                  `${patchCount} ${plural(
                      patchCount,
                      "parche de interfaz",
                      "parches de interfaz"
                  )}`
              ]
            : [])
    ].slice(0, 8);

    return {
        description: truncate(sentences.join(" "), 1_200),
        features: localFeatures,
        problem: analysis.problem,
        usage: analysis.usage,
        keywords: analysis.keywords.slice(0, 10),
        model: "análisis local",
        source: "local"
    };
}
