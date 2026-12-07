import type {
    CategoryId,
    PluginAnalysis,
    PluginCommand,
    PluginDependency,
    PluginOption,
    SecurityWarning
} from "../../types";
import {
    MAX_ANALYSIS_CHARS,
    extensionOf,
    normalize,
    truncate
} from "../utils";
import { inferCategory } from "./categorize";
import { scanSecurity } from "./security";
import {
    arrayBodyFromRaw,
    entriesToMap,
    extractImports,
    findCallObjects,
    findFirstJSDoc,
    findJSDocBefore,
    findTopLevelEntries,
    objectBodyFromRaw,
    readPropertyString,
    readStringAt,
    splitTopLevel,
    type JSDocInfo,
    type TopLevelEntry
} from "./scan";

export const ANALYZER_VERSION = "1.0.0";

const OPTION_TYPE_LABELS: Record<string, string> = {
    STRING: "Texto",
    NUMBER: "Número",
    BIGINT: "Número grande",
    BOOLEAN: "Interruptor",
    SELECT: "Selección",
    SLIDER: "Deslizador",
    COMPONENT: "Componente personalizado",
    CUSTOM: "Personalizado"
};

const API_LABELS: Record<string, string> = {
    Settings: "Ajustes del plugin",
    Commands: "Comandos de barra",
    MessageEvents: "Eventos de mensajes",
    MessageAccessories: "Accesorios de mensajes",
    MessageDecorations: "Decoraciones de mensajes",
    MessagePopover: "Menú emergente de mensajes",
    HeaderBar: "Barra superior",
    ChatInputButton: "Botón del cuadro de mensaje",
    ContextMenu: "Menús contextuales",
    MemberListDecorators: "Lista de miembros",
    ServerList: "Lista de servidores",
    Badges: "Insignias de perfil",
    Notices: "Avisos del cliente",
    Alerts: "Alertas nativas",
    Modals: "Ventanas modales",
    DataStore: "Almacenamiento local",
    Themes: "Temas y estilos",
    Notifications: "Notificaciones",
    Menu: "Menús",
    UserSettings: "Ajustes de usuario"
};

const API_FEATURES: Record<string, string> = {
    HeaderBar: "Añade controles a la barra superior del cliente.",
    ContextMenu: "Agrega acciones a los menús contextuales.",
    MessageEvents: "Reacciona al envío, edición o borrado de mensajes.",
    MessageAccessories: "Añade contenido adicional debajo de los mensajes.",
    MessageDecorations: "Añade elementos junto a los mensajes.",
    MessagePopover: "Amplía el menú de acciones de los mensajes.",
    ChatInputButton: "Añade un botón junto al cuadro de mensaje.",
    MemberListDecorators: "Añade decoraciones en la lista de miembros.",
    ServerList: "Modifica la lista de servidores.",
    Badges: "Añade insignias a los perfiles.",
    Notices: "Muestra avisos dentro del cliente.",
    Alerts: "Muestra alertas nativas del cliente.",
    Modals: "Abre ventanas modales.",
    Themes: "Inyecta estilos personalizados.",
    DataStore: "Guarda datos del plugin de forma persistente.",
    Commands: "Registra comandos de barra.",
    Notifications: "Gestiona notificaciones.",
    UserSettings: "Añade opciones a los ajustes de usuario.",
    Menu: "Añade entradas a menús."
};

const PATCH_AREA_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
    { label: "mensajes", pattern: /\b(message|messagecontent|mensaje)\b/ },
    { label: "perfiles", pattern: /\b(profile|userpopout|bio|perfil)\b/ },
    { label: "avatares", pattern: /\b(avatar)\b/ },
    { label: "miembros", pattern: /\b(member|miembro)\b/ },
    { label: "canales", pattern: /\b(channel|canal)\b/ },
    { label: "servidores", pattern: /\b(guild|server|servidor)\b/ },
    { label: "barra de herramientas", pattern: /\b(toolbar|titlebar|headerbar|barra)\b/ },
    { label: "menús", pattern: /\b(menu|menus|contextmenu)\b/ },
    { label: "notificaciones", pattern: /\b(notification|notificacion)\b/ },
    { label: "ajustes", pattern: /\b(settings|setting|ajustes)\b/ },
    { label: "adjuntos", pattern: /\b(upload|attachment|adjunto)\b/ },
    { label: "emojis", pattern: /\b(emoji|expression|sticker)\b/ },
    { label: "voz", pattern: /\b(voice|call|voz|llamada)\b/ },
    { label: "indicador de escritura", pattern: /\b(typing|escribiendo)\b/ },
    { label: "estilos", pattern: /\b(theme|css|style|estilo)\b/ },
    { label: "buscador", pattern: /\b(search|buscador)\b/ },
    { label: "bandeja de entrada", pattern: /\b(inbox|bandeja)\b/ },
    { label: "amistades", pattern: /\b(friend|amistad)\b/ }
];

const STOP_WORDS = new Set([
    "the",
    "and",
    "for",
    "with",
    "this",
    "that",
    "from",
    "into",
    "your",
    "you",
    "are",
    "can",
    "will",
    "add",
    "adds",
    "added",
    "using",
    "use",
    "used",
    "plugin",
    "plugins",
    "vencord",
    "discord",
    "para",
    "con",
    "por",
    "una",
    "uno",
    "unos",
    "unas",
    "del",
    "las",
    "los",
    "que",
    "como",
    "mas",
    "muy",
    "sin",
    "sobre",
    "este",
    "esta",
    "estos",
    "estas",
    "desde",
    "hasta",
    "entre",
    "cuando",
    "donde",
    "tambien",
    "puede",
    "puedes",
    "permite",
    "plugin de",
    "archivo",
    "code",
    "codigo",
    "file",
    "archivo",
    "option",
    "options",
    "setting",
    "settings",
    "type",
    "default",
    "description",
    "true",
    "false",
    "null",
    "undefined",
    "string",
    "number",
    "boolean",
    "component",
    "select"
]);

function nameFromFileName(fileName: string): string {
    const base = fileName.replace(/\\/g, "/").split("/").pop() ?? fileName;
    const withoutExtension = base.replace(/\.[^.]+$/, "");
    const cleaned = withoutExtension.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    return cleaned || "Plugin sin nombre";
}

function getEntry(
    entries: TopLevelEntry[],
    key: string
): TopLevelEntry | undefined {
    return entries.find(entry => entry.key === key);
}

function descriptionFromEntry(
    body: string,
    entries: TopLevelEntry[],
    key: string
): string | undefined {
    const entry = getEntry(entries, key);
    if (!entry) return undefined;
    const result = readStringAt(body, entry.valueStart);
    if (!result) return undefined;
    if (result.dynamic) return "Descripción dinámica no evaluable estáticamente.";
    return result.value;
}

function readableDefault(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return "Sin valor";
    if (trimmed.length > 90 || trimmed.includes("\n")) return "Definido en código";
    const stringValue = readStringAt(trimmed, 0);
    if (stringValue && !stringValue.dynamic && stringValue.end >= trimmed.length - 2) {
        return truncate(stringValue.value, 80);
    }
    if (/^(true|false|null|undefined|-?\d+(?:\.\d+)?)$/.test(trimmed)) return trimmed;
    if (/^OptionType\.[A-Z_]+$/.test(trimmed)) return trimmed.replace("OptionType.", "");
    return "Definido en código";
}

function parseOptions(settingsBody: string): PluginOption[] {
    const options: PluginOption[] = [];
    for (const entry of findTopLevelEntries(settingsBody)) {
        const objectBody = objectBodyFromRaw(entry.raw);
        if (!objectBody) {
            const typeMatch = /OptionType\.([A-Z_]+)/.exec(entry.raw);
            if (!typeMatch) continue;
            const type = typeMatch[1];
            options.push({
                key: entry.key,
                type,
                typeLabel: OPTION_TYPE_LABELS[type] ?? type,
                description: "Sin descripción declarada."
            });
            continue;
        }
        const innerEntries = findTopLevelEntries(objectBody);
        const typeEntry = getEntry(innerEntries, "type");
        let type = "DESCONOCIDO";
        if (typeEntry) {
            const match = /OptionType\.([A-Z_]+)/.exec(typeEntry.raw);
            if (match) type = match[1];
            else {
                const stringType = readStringAt(typeEntry.raw, 0);
                if (stringType && !stringType.dynamic) type = stringType.value.toUpperCase();
            }
        }
        const description =
            descriptionFromEntry(objectBody, innerEntries, "description") ??
            "Sin descripción declarada.";
        const defaultEntry = getEntry(innerEntries, "default");
        options.push({
            key: entry.key,
            type,
            typeLabel: OPTION_TYPE_LABELS[type] ?? type,
            description,
            defaultValue: defaultEntry ? readableDefault(defaultEntry.raw) : undefined
        });
        if (options.length >= 50) break;
    }
    return options;
}

function parseCommands(arrayContent: string): PluginCommand[] {
    const commands: PluginCommand[] = [];
    for (const element of splitTopLevel(arrayContent)) {
        const body = objectBodyFromRaw(element);
        if (!body) continue;
        const entries = findTopLevelEntries(body);
        let name = readPropertyString(body, "name", entries);
        if (!name) continue;
        name = name.replace(/^\/+/, "").trim();
        if (!name) continue;
        const description =
            descriptionFromEntry(body, entries, "description") ?? "Sin descripción declarada.";
        const optionNames: string[] = [];
        const optionsEntry = getEntry(entries, "options");
        if (optionsEntry) {
            const optionsArray = arrayBodyFromRaw(optionsEntry.raw);
            if (optionsArray) {
                for (const optionElement of splitTopLevel(optionsArray)) {
                    const optionBody = objectBodyFromRaw(optionElement);
                    if (!optionBody) continue;
                    const optionName = readPropertyString(
                        optionBody,
                        "name",
                        findTopLevelEntries(optionBody)
                    );
                    if (optionName) optionNames.push(optionName);
                }
            }
        }
        commands.push({
            name,
            description,
            options: optionNames
        });
        if (commands.length >= 20) break;
    }
    return commands;
}

function extractPatchInfo(
    arrayContent: string
): { count: number; areas: string[] } {
    const elements = splitTopLevel(arrayContent);
    let count = 0;
    const combined: string[] = [];
    for (const element of elements) {
        if (!element) continue;
        if (/\bfind\s*:/.test(element) || /\breplacement\s*:/.test(element)) {
            count++;
            combined.push(element.slice(0, 8_000));
        }
    }
    if (count === 0) {
        const finds = arrayContent.match(/\bfind\s*:/g);
        count = finds?.length ?? 0;
        combined.push(arrayContent.slice(0, 12_000));
    }
    const normalized = normalize(combined.join(" "));
    const areas = PATCH_AREA_PATTERNS.filter(item => item.pattern.test(normalized)).map(
        item => item.label
    );
    return { count, areas };
}

function normalizeDependency(specifier: string): PluginDependency | null {
    if (!specifier) return null;
    if (specifier.startsWith("@api/")) {
        const api = specifier.slice(5);
        return {
            name: specifier,
            kind: "vencord",
            note: API_LABELS[api] ?? "API de Vencord"
        };
    }
    if (specifier === "@components" || specifier.startsWith("@components/")) {
        return {
            name: specifier,
            kind: "vencord",
            note: "Componentes React de Vencord"
        };
    }
    if (specifier === "@webpack/common") {
        return {
            name: specifier,
            kind: "vencord",
            note: "Stores y módulos internos de Discord"
        };
    }
    if (specifier === "@webpack" || specifier.startsWith("@webpack/")) {
        return {
            name: specifier,
            kind: "vencord",
            note: "Buscador de módulos internos"
        };
    }
    if (specifier.startsWith("@utils/")) {
        const util = specifier.slice(7);
        const notes: Record<string, string> = {
            types: "Tipos y definePlugin",
            discord: "Utilidades de Discord",
            react: "Utilidades de React",
            logger: "Registro de errores",
            margins: "Estilos de márgenes",
            lazy: "Carga diferida",
            onceDefined: "Utilidad de espera"
        };
        return {
            name: specifier,
            kind: "vencord",
            note: notes[util] ?? "Utilidades de Vencord"
        };
    }
    if (specifier.startsWith("@vencord/")) {
        return { name: specifier, kind: "vencord", note: "SDK de Vencord" };
    }
    if (specifier.startsWith(".") || specifier.startsWith("/")) {
        return { name: specifier, kind: "local", note: "Módulo local del plugin" };
    }
    const root = specifier.startsWith("@")
        ? specifier.split("/").slice(0, 2).join("/")
        : specifier.split("/")[0];
    return { name: root, kind: "external", note: "Dependencia externa" };
}

function collectDependencies(imports: string[]): PluginDependency[] {
    const seen = new Set<string>();
    const dependencies: PluginDependency[] = [];
    for (const specifier of imports) {
        const dependency = normalizeDependency(specifier);
        if (!dependency) continue;
        const key = `${dependency.kind}:${dependency.name}`;
        if (seen.has(key)) continue;
        seen.add(key);
        dependencies.push(dependency);
        if (dependencies.length >= 25) break;
    }
    return dependencies;
}

function buildFeatures(params: {
    text: string;
    options: PluginOption[];
    commands: PluginCommand[];
    patchCount: number;
    patchAreas: string[];
    dependencies: PluginDependency[];
    jsdoc: JSDocInfo | null;
}): string[] {
    const features: string[] = [];
    const seen = new Set<string>();
    const add = (feature: string) => {
        const trimmed = feature.trim();
        if (!trimmed) return;
        const key = normalize(trimmed).replace(/[^a-z0-9]+/g, " ").trim();
        if (!key || seen.has(key)) return;
        seen.add(key);
        features.push(trimmed);
    };

    if (params.options.length > 0) {
        add(
            `Expone ${params.options.length} ${
                params.options.length === 1 ? "opción configurable" : "opciones configurables"
            } en los ajustes del plugin.`
        );
    }

    for (const command of params.commands) {
        add(
            `Registra el comando /${command.name}${
                command.description !== "Sin descripción declarada."
                    ? ` — ${command.description}`
                    : ""
            }`
        );
    }

    if (params.patchCount > 0) {
        const areaText =
            params.patchAreas.length > 0
                ? ` en ${params.patchAreas.slice(0, 5).join(", ")}`
                : "";
        add(
            `Modifica ${params.patchCount} ${
                params.patchCount === 1 ? "fragmento interno" : "fragmentos internos"
            } del cliente${areaText}.`
        );
    }

    for (const dependency of params.dependencies) {
        if (dependency.kind !== "vencord") continue;
        const api = dependency.name.replace(/^@api\//, "");
        const feature = API_FEATURES[api];
        if (feature) add(feature);
    }

    const text = params.text;
    if (/\bFluxDispatcher\b/.test(text)) {
        add("Escucha eventos internos del cliente mediante FluxDispatcher.");
    }
    if (/\b(findByProps|findComponentByCode|findByCode|waitFor)\b/.test(text)) {
        add("Localiza módulos internos de Discord a través del sistema Webpack.");
    }
    if (/\bRestAPI\b/.test(text)) {
        add("Realiza solicitudes a la API REST de Discord.");
    }
    if (/\bopenModal\b/.test(text)) {
        add("Abre ventanas modales dentro del cliente.");
    }
    if (/\bshowToast\b/.test(text)) {
        add("Muestra notificaciones tipo toast.");
    }
    if (/\bnew\s+Audio\b|\bAudio\s*\(/.test(text)) {
        add("Reproduce audio.");
    }
    if (/\bsetInterval\b|\bsetTimeout\b/.test(text)) {
        add("Programa acciones mediante temporizadores.");
    }
    if (/\bMutationObserver\b/.test(text)) {
        add("Observa cambios en la interfaz del cliente.");
    }
    if (/\bclipboard\b/i.test(text)) {
        add("Interactúa con el portapapeles.");
    }
    if (/\bBlob\b/.test(text) && /\bdownload\b/i.test(text)) {
        add("Genera archivos descargables.");
    }

    if (params.jsdoc) {
        for (const bullet of params.jsdoc.bullets) {
            if (bullet.length < 4) continue;
            add(bullet);
            if (features.length >= 12) break;
        }
    }

    return features.slice(0, 12);
}

function extractProblem(...texts: Array<string | undefined>): string {
    const combined = texts.filter(Boolean).join(" ").trim();
    if (!combined) {
        return "No determinado: el archivo no declara explícitamente qué problema resuelve.";
    }
    const sentences = combined
        .split(/(?<=[.!?])\s+/)
        .map(sentence => sentence.trim())
        .filter(sentence => sentence.length > 8);
    const marker =
        /(soluciona|resuelve|evita|permite|ayuda|sirve para|en lugar de|instead of|so you can|lets you|allows you to|helps you|prevents|avoids|makes it possible)/i;
    const found = sentences.find(sentence => marker.test(sentence));
    if (!found) {
        return "No determinado: el archivo no declara explícitamente qué problema resuelve.";
    }
    return truncate(found, 320);
}

function buildUsage(params: {
    name: string;
    isVencord: boolean;
    options: PluginOption[];
    commands: PluginCommand[];
    dependencies: PluginDependency[];
    patchCount: number;
    fileType: PluginAnalysis["fileType"];
}): string {
    if (params.fileType === "documentation") {
        return "Documento de referencia: ábrelo o consúltalo para conocer el plugin; no se ejecuta.";
    }
    if (params.fileType === "configuration") {
        return "No aplica: es un archivo de configuración, no un plugin ejecutable.";
    }
    if (!params.isVencord) {
        return "No se detectó una forma de uso como plugin de Vencord.";
    }

    const parts: string[] = [`Actívalo en Ajustes → Plugins → ${params.name}.`];
    if (params.options.length > 0) {
        parts.push(
            `Configura sus ${params.options.length} ${
                params.options.length === 1 ? "opción" : "opciones"
            } desde ese mismo panel.`
        );
    }
    if (params.commands.length > 0) {
        parts.push(
            `Usa ${params.commands.map(command => `/${command.name}`).join(", ")} en el chat.`
        );
    }

    const locations = new Set<string>();
    for (const dependency of params.dependencies) {
        const api = dependency.name.replace(/^@api\//, "");
        if (api === "HeaderBar") locations.add("la barra superior");
        if (api === "ContextMenu") locations.add("los menús contextuales");
        if (api === "ChatInputButton") locations.add("el cuadro de mensaje");
        if (api === "MessagePopover") locations.add("el menú de los mensajes");
        if (api === "MemberListDecorators") locations.add("la lista de miembros");
        if (api === "Badges") locations.add("los perfiles");
        if (api === "Notices") locations.add("los avisos del cliente");
        if (api === "UserSettings") locations.add("los ajustes de usuario");
    }
    if (locations.size > 0) {
        parts.push(`Interactúa desde ${[...locations].join(", ")}.`);
    } else if (params.options.length === 0 && params.commands.length === 0) {
        parts.push(
            params.patchCount > 0
                ? "Funciona automáticamente al activarlo; no se detectó una interfaz de uso adicional."
                : "No se detectó una interfaz de uso explícita en el archivo."
        );
    }
    return parts.join(" ");
}

function buildCompatibility(params: {
    fileType: PluginAnalysis["fileType"];
    dependencies: PluginDependency[];
    patchCount: number;
    extension: string;
}): string[] {
    const compatibility: string[] = [];
    if (params.fileType === "vencord-plugin") {
        compatibility.push("Cliente: Vencord (se detectó definePlugin).");
        const vencordApis = params.dependencies.filter(
            dependency => dependency.kind === "vencord" && dependency.name.startsWith("@api/")
        );
        if (vencordApis.length > 0) {
            compatibility.push(
                `Usa ${vencordApis.length} ${
                    vencordApis.length === 1 ? "API interna" : "APIs internas"
                } de Vencord; puede requerir una versión reciente del cliente.`
            );
        }
        if (params.patchCount > 0) {
            compatibility.push(
                `Aplica ${params.patchCount} ${
                    params.patchCount === 1 ? "parche" : "parches"
                } sobre el cliente: puede romperse tras actualizaciones de Discord.`
            );
        }
        if (params.extension === "ts" || params.extension === "tsx") {
            compatibility.push("Fuente TypeScript: debe compilarse o integrarse en Vencord.");
        } else if (["js", "jsx", "mjs", "cjs"].includes(params.extension)) {
            compatibility.push("Archivo JavaScript: puede ser un build o un plugin de usuario.");
        }
        compatibility.push("Versión mínima de Vencord: no determinable desde el archivo.");
    } else if (params.fileType === "javascript") {
        compatibility.push(
            "No se detectó compatibilidad con Vencord: no hay una llamada definePlugin reconocible."
        );
    } else if (params.fileType === "documentation") {
        compatibility.push("Documento de referencia; no es un plugin ejecutable.");
    } else if (params.fileType === "configuration") {
        compatibility.push("Archivo de configuración; no es un plugin ejecutable.");
    } else {
        compatibility.push("Tipo de archivo no reconocido para Vencord.");
    }
    return compatibility;
}

function extractKeywords(parts: string[], limit = 10): string[] {
    const weights = new Map<string, number>();
    const addText = (text: string, weight: number) => {
        const tokens = normalize(text)
            .replace(/[^a-z0-9áéíóúñü@/._-]+/g, " ")
            .split(/\s+/);
        for (const rawToken of tokens) {
            const token = rawToken.replace(/^[._@/-]+|[._@/-]+$/g, "");
            if (token.length < 3 || token.length > 28) continue;
            if (/^\d+$/.test(token)) continue;
            if (STOP_WORDS.has(token)) continue;
            if (token.includes("optiontype")) continue;
            weights.set(token, (weights.get(token) ?? 0) + weight);
        }
    };
    parts.forEach((part, index) => addText(part, index === 0 ? 3 : index < 3 ? 2 : 1));
    return [...weights.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, limit)
        .map(([word]) => word);
}

function computeConfidence(params: {
    hasDefinePlugin: boolean;
    hasName: boolean;
    hasDescription: boolean;
    hasVencordImport: boolean;
    optionCount: number;
    patchCount: number;
    commandCount: number;
    featureCount: number;
    category: CategoryId;
}): number {
    if (!params.hasDefinePlugin) {
        return Math.min(
            45,
            15 +
                (params.hasName ? 5 : 0) +
                (params.hasVencordImport ? 10 : 0) +
                (params.featureCount > 0 ? 5 : 0)
        );
    }
    let confidence = 30;
    if (params.hasName) confidence += 15;
    if (params.hasDescription) confidence += 15;
    if (params.hasVencordImport) confidence += 10;
    if (params.optionCount > 0) confidence += 10;
    if (params.patchCount > 0) confidence += 10;
    if (params.commandCount > 0) confidence += 5;
    if (params.featureCount >= 3) confidence += 5;
    if (params.category !== "otros") confidence += 5;
    return Math.min(98, confidence);
}

interface ParsedPlugin {
    analysis: PluginAnalysis;
    name: string;
    description: string;
    category: CategoryId;
}

function analyzeJavaScript(
    fileName: string,
    text: string,
    truncated: boolean,
    lineCount: number
): ParsedPlugin {
    const extension = extensionOf(fileName);
    const calls = findCallObjects(text, "definePlugin");
    const call = calls[0];
    const hasDefinePlugin = !!call;
    const entries = call ? findTopLevelEntries(call.body) : [];
    const nameProperty = call ? readPropertyString(call.body, "name", entries) : undefined;
    const descriptionProperty = call
        ? descriptionFromEntry(call.body, entries, "description")
        : undefined;
    const jsdoc = call ? findJSDocBefore(text, call.callStart) ?? findFirstJSDoc(text) : findFirstJSDoc(text);

    const imports = extractImports(text);
    const dependencies = collectDependencies(imports);
    const hasVencordImport = dependencies.some(dependency => dependency.kind === "vencord");

    const settingsCalls = findCallObjects(text, "definePluginSettings");
    let options: PluginOption[] = [];
    if (settingsCalls[0]) {
        options = parseOptions(settingsCalls[0].body);
    } else if (call) {
        const settingsEntry = getEntry(entries, "settings");
        if (settingsEntry) {
            const inlineBody = objectBodyFromRaw(settingsEntry.raw);
            if (inlineBody && /OptionType\./.test(inlineBody)) {
                options = parseOptions(inlineBody);
            }
        }
    }

    let commands: PluginCommand[] = [];
    let commandsExternal = false;
    if (call) {
        const commandsEntry = getEntry(entries, "commands");
        if (commandsEntry) {
            const arrayContent = arrayBodyFromRaw(commandsEntry.raw);
            if (arrayContent !== null) commands = parseCommands(arrayContent);
            else commandsExternal = true;
        }
    }

    let patchCount = 0;
    let patchAreas: string[] = [];
    let patchesExternal = false;
    if (call) {
        const patchesEntry = getEntry(entries, "patches");
        if (patchesEntry) {
            const arrayContent = arrayBodyFromRaw(patchesEntry.raw);
            if (arrayContent !== null) {
                const info = extractPatchInfo(arrayContent);
                patchCount = info.count;
                patchAreas = info.areas;
            } else {
                patchesExternal = true;
            }
        }
    }

    const name = nameProperty ?? nameFromFileName(fileName);
    const description =
        descriptionProperty ??
        (jsdoc?.description ? jsdoc.description : undefined) ??
        "";
    const features = buildFeatures({
        text,
        options,
        commands,
        patchCount,
        patchAreas,
        dependencies,
        jsdoc
    });

    const categoryResult = inferCategory({
        name,
        description,
        features,
        optionDescriptions: options.map(option => option.description),
        commandText: commands.map(command => `${command.name} ${command.description}`).join(" "),
        keywords: extractKeywords([name, description, ...features, ...commands.map(c => c.name)]),
        dependencies,
        patchAreas,
        jsdocBullets: jsdoc?.bullets ?? []
    });

    const confidence = computeConfidence({
        hasDefinePlugin,
        hasName: !!nameProperty,
        hasDescription: !!descriptionProperty,
        hasVencordImport,
        optionCount: options.length,
        patchCount,
        commandCount: commands.length,
        featureCount: features.length,
        category: categoryResult.category
    });

    let summary: string;
    if (description) {
        summary = description;
    } else if (hasDefinePlugin) {
        const counts: string[] = [];
        if (options.length) counts.push(`${options.length} ${options.length === 1 ? "ajuste" : "ajustes"}`);
        if (commands.length) counts.push(`${commands.length} ${commands.length === 1 ? "comando" : "comandos"}`);
        if (patchCount) counts.push(`${patchCount} ${patchCount === 1 ? "parche" : "parches"}`);
        summary = `Plugin de Vencord sin descripción declarada.${
            counts.length ? ` Se detectaron ${counts.join(", ")}.` : ""
        }`;
    } else if (hasVencordImport) {
        summary =
            "Archivo JavaScript con referencias a APIs de Vencord, pero sin una llamada definePlugin detectable. La ficha puede estar incompleta.";
    } else {
        summary =
            "Archivo JavaScript sin estructura de plugin de Vencord detectable. No se pudo generar una ficha funcional a partir del código.";
    }

    const fileType: PluginAnalysis["fileType"] = hasDefinePlugin
        ? "vencord-plugin"
        : "javascript";
    const isVencord = hasDefinePlugin;
    const status: PluginAnalysis["status"] =
        hasDefinePlugin && confidence >= 55 && !!nameProperty ? "analyzed" : "needs-review";

    const usage = buildUsage({
        name,
        isVencord,
        options,
        commands,
        dependencies,
        patchCount,
        fileType
    });

    const compatibility = buildCompatibility({
        fileType,
        dependencies,
        patchCount,
        extension
    });
    if (!hasDefinePlugin && hasVencordImport) {
        compatibility.push(
            "Se encontraron imports de Vencord, pero falta definePlugin: el archivo puede ser un fragmento, un módulo auxiliar o un plugin incompleto."
        );
    }

    const warnings = scanSecurity(text);
    const keywords = extractKeywords(
        [
            name,
            description,
            ...features,
            ...options.map(option => `${option.key} ${option.description}`),
            ...commands.map(command => `${command.name} ${command.description}`),
            ...patchAreas
        ],
        10
    );

    const evidence: string[] = [];
    evidence.push(
        hasDefinePlugin
            ? "definePlugin(...) encontrado"
            : "No se encontró definePlugin(...)"
    );
    if (nameProperty) evidence.push(`name: "${truncate(nameProperty, 80)}"`);
    else if (hasDefinePlugin) evidence.push("Nombre derivado del archivo");
    if (descriptionProperty) evidence.push("description declarada por el autor");
    else if (jsdoc?.description) evidence.push("Descripción extraída de JSDoc");
    if (jsdoc) evidence.push("Bloque JSDoc analizado");
    if (settingsCalls[0]) evidence.push(`definePluginSettings (${options.length} opciones)`);
    else if (call && getEntry(entries, "settings")) evidence.push("settings referenciado (definición externa)");
    if (commands.length) evidence.push(`${commands.length} comando(s) declarados`);
    else if (commandsExternal) evidence.push("commands referenciado (definición externa)");
    if (patchCount) evidence.push(`${patchCount} parche(s) find/replacement`);
    else if (patchesExternal) evidence.push("patches referenciado (definición externa)");
    if (hasVencordImport) evidence.push(`${dependencies.filter(d => d.kind === "vencord").length} import(s) de Vencord`);
    if (truncated) {
        evidence.push(
            `Análisis limitado a los primeros ${Math.round(MAX_ANALYSIS_CHARS / 1000)} mil caracteres`
        );
    }
    if (warnings.length) evidence.push(`${warnings.length} advertencia(s) de seguridad estática`);

    const problem = extractProblem(description, jsdoc?.description);

    return {
        name,
        description: summary,
        category: categoryResult.category,
        analysis: {
            fileType,
            status,
            confidence,
            summary,
            features,
            problem,
            usage,
            options,
            commands,
            dependencies,
            compatibility,
            warnings,
            keywords,
            evidence,
            patchCount,
            lineCount,
            truncated,
            analyzedAt: new Date().toISOString(),
            analyzerVersion: ANALYZER_VERSION
        }
    };
}

function markdownAnalysis(
    fileName: string,
    text: string,
    truncated: boolean,
    lineCount: number
): ParsedPlugin {
    const lines = text.split(/\r?\n/);
    const titleLine = lines.find(line => /^#\s+\S/.test(line));
    const title = titleLine
        ? titleLine.replace(/^#\s+/, "").replace(/[*_`]/g, "").trim()
        : nameFromFileName(fileName);

    let description = "";
    const paragraph: string[] = [];
    let inCode = false;
    for (const line of lines) {
        const trimmed = line.trim();
        if (/^```/.test(trimmed)) {
            inCode = !inCode;
            continue;
        }
        if (inCode) continue;
        if (!trimmed) {
            if (paragraph.length > 0) break;
            continue;
        }
        if (
            /^(#{1,6}\s|[-*+]\s|\d+\.\s|>|!\[|<|\||---)/.test(trimmed) ||
            /^\[!\[/.test(trimmed)
        ) {
            continue;
        }
        paragraph.push(trimmed.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_`]/g, ""));
    }
    description = paragraph.join(" ").replace(/\s+/g, " ").trim();

    const sections: string[] = [];
    const bullets: string[] = [];
    for (const line of lines) {
        const trimmed = line.trim();
        const heading = /^#{2,3}\s+(.+)$/.exec(trimmed);
        if (heading) {
            const value = heading[1].replace(/[*_`]/g, "").trim();
            if (value && sections.length < 10) sections.push(value);
            continue;
        }
        const bullet = /^[-*+]\s+(.+)$/.exec(trimmed);
        if (bullet) {
            const value = bullet[1].replace(/[*_`]/g, "").trim();
            if (value && value.length >= 4 && bullets.length < 8) bullets.push(value);
        }
    }

    const features = [...sections, ...bullets].slice(0, 12);
    const mentionsVencord = /\bvencord\b/i.test(text);
    const summary =
        description ||
        (mentionsVencord
            ? "Documento relacionado con Vencord. No incluye un párrafo descriptivo inicial."
            : "Documento sin descripción textual inicial.");

    const keywords = extractKeywords([title, description, ...features]);
    const category = inferCategory({
        name: title,
        description,
        features,
        optionDescriptions: [],
        commandText: "",
        keywords,
        dependencies: [],
        patchAreas: [],
        jsdocBullets: []
    }).category;

    const evidence = ["Documento de texto (Markdown)"];
    if (titleLine) evidence.push("Título H1 detectado");
    if (sections.length) evidence.push(`${sections.length} sección(es) con encabezado`);
    if (bullets.length) evidence.push(`${bullets.length} elemento(s) de lista`);
    if (mentionsVencord) evidence.push("El texto menciona Vencord");
    if (truncated) evidence.push("Documento truncado para el análisis");

    return {
        name: title,
        description: summary,
        category,
        analysis: {
            fileType: "documentation",
            status: "analyzed",
            confidence: description ? 72 : 55,
            summary,
            features,
            problem: "No aplica directamente: es un documento de referencia, no un plugin.",
            usage: "Documento de referencia: ábrelo o consúltalo para conocer el plugin; no se ejecuta.",
            options: [],
            commands: [],
            dependencies: [],
            compatibility: [
                "Documento de referencia; no es un plugin ejecutable.",
                ...(mentionsVencord ? ["El contenido menciona Vencord."] : [])
            ],
            warnings: [],
            keywords,
            evidence,
            patchCount: 0,
            lineCount,
            truncated,
            analyzedAt: new Date().toISOString(),
            analyzerVersion: ANALYZER_VERSION
        }
    };
}

function configurationAnalysis(
    fileName: string,
    text: string,
    truncated: boolean,
    lineCount: number
): ParsedPlugin {
    const extension = extensionOf(fileName);
    const baseName = nameFromFileName(fileName);
    let name = baseName;
    let description = "";
    let features: string[] = [];
    let dependencies: PluginDependency[] = [];
    let category: CategoryId = "otros";
    let confidence = 60;
    const evidence = ["Archivo de configuración"];

    if (extension === "json") {
        try {
            const parsed = JSON.parse(text) as Record<string, unknown>;
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                if (typeof parsed.name === "string") name = parsed.name;
                if (typeof parsed.description === "string") description = parsed.description;
                const keys = Object.keys(parsed);
                features.push(`Claves de nivel superior: ${keys.slice(0, 10).join(", ")}.`);
                const dependencyNames = new Set<string>();
                for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
                    const value = parsed[field];
                    if (value && typeof value === "object" && !Array.isArray(value)) {
                        for (const dependency of Object.keys(value)) dependencyNames.add(dependency);
                    }
                }
                if (dependencyNames.size > 0) {
                    dependencies = [...dependencyNames].slice(0, 20).map(dependency => ({
                        name: dependency,
                        kind: "external" as const,
                        note: "Declarada en el archivo de configuración"
                    }));
                    features.push(
                        `Declara ${dependencyNames.size} dependencia(s): ${[...dependencyNames]
                            .slice(0, 8)
                            .join(", ")}${dependencyNames.size > 8 ? "…" : ""}.`
                    );
                }
                if (parsed.scripts && typeof parsed.scripts === "object") {
                    const scripts = Object.keys(parsed.scripts as Record<string, unknown>);
                    if (scripts.length) features.push(`Scripts disponibles: ${scripts.join(", ")}.`);
                }
                category = dependencyNames.size > 0 || fileName === "package.json" ? "desarrollo" : "otros";
                confidence = 75;
                evidence.push(`JSON válido con ${keys.length} clave(s)`);
            } else {
                description = "El JSON es válido, pero su raíz no es un objeto.";
                confidence = 55;
            }
        } catch {
            description = "El archivo tiene extensión JSON pero su contenido no es un JSON válido.";
            confidence = 30;
            evidence.push("JSON inválido");
        }
    } else if (extension === "yml" || extension === "yaml") {
        const keys = [...text.matchAll(/^([A-Za-z0-9_.-]+)\s*:/gm)].map(match => match[1]);
        features = keys.length
            ? [`Claves detectadas: ${[...new Set(keys)].slice(0, 12).join(", ")}.`]
            : ["No se detectaron claves de nivel superior."];
        description = "Archivo de configuración YAML.";
        category = "desarrollo";
        confidence = 55;
    } else if (extension === "css") {
        const blocks = (text.match(/\{/g) ?? []).length;
        features = [`Contiene ${blocks} bloque(s) de estilo.`];
        description = "Hoja de estilos CSS.";
        category = "interfaz";
        confidence = 60;
    }

    if (!description) description = "Archivo de configuración sin descripción declarada.";
    const summary = `${description}${
        features.length ? ` ${features[0]}` : ""
    }`.trim();

    return {
        name,
        description: summary,
        category,
        analysis: {
            fileType: "configuration",
            status: confidence >= 45 ? "analyzed" : "needs-review",
            confidence,
            summary,
            features,
            problem: "No aplica directamente: es un archivo de configuración, no un plugin.",
            usage: "No aplica: es un archivo de configuración, no un plugin ejecutable.",
            options: [],
            commands: [],
            dependencies,
            compatibility: [
                "Archivo de configuración; no es un plugin ejecutable.",
                "No se ejecuta durante el análisis."
            ],
            warnings: [],
            keywords: extractKeywords([name, description, ...features]),
            evidence,
            patchCount: 0,
            lineCount,
            truncated,
            analyzedAt: new Date().toISOString(),
            analyzerVersion: ANALYZER_VERSION
        }
    };
}

function plainTextAnalysis(
    fileName: string,
    text: string,
    truncated: boolean,
    lineCount: number
): ParsedPlugin {
    const lines = text.split(/\r?\n/).map(line => line.trim());
    const title = lines.find(Boolean) ?? nameFromFileName(fileName);
    const paragraph = lines.filter(Boolean).slice(1, 4).join(" ");
    const description = paragraph || "Documento de texto sin descripción.";
    const features = lines
        .filter(line => /^[-*•]\s+/.test(line))
        .slice(0, 10)
        .map(line => line.replace(/^[-*•]\s+/, "").trim());
    const category = inferCategory({
        name: title,
        description,
        features,
        optionDescriptions: [],
        commandText: "",
        keywords: extractKeywords([title, description, ...features]),
        dependencies: [],
        patchAreas: [],
        jsdocBullets: []
    }).category;
    return {
        name: truncate(title, 100),
        description,
        category,
        analysis: {
            fileType: "documentation",
            status: "analyzed",
            confidence: 50,
            summary: description,
            features,
            problem: "No aplica directamente: es un documento de texto, no un plugin.",
            usage: "Documento de referencia; no se ejecuta.",
            options: [],
            commands: [],
            dependencies: [],
            compatibility: ["Documento de texto; no es un plugin ejecutable."],
            warnings: [],
            keywords: extractKeywords([title, description, ...features]),
            evidence: ["Archivo de texto plano"],
            patchCount: 0,
            lineCount,
            truncated,
            analyzedAt: new Date().toISOString(),
            analyzerVersion: ANALYZER_VERSION
        }
    };
}

export interface AnalyzeInput {
    fileName: string;
    text: string;
    size?: number;
}

export interface AnalyzeOutput {
    name: string;
    description: string;
    category: CategoryId;
    analysis: PluginAnalysis;
}

export function analyzeFile(input: AnalyzeInput): AnalyzeOutput {
    const fullText = input.text.replace(/^\uFEFF/, "");
    const truncated = fullText.length > MAX_ANALYSIS_CHARS;
    const text = truncated ? fullText.slice(0, MAX_ANALYSIS_CHARS) : fullText;
    const lineCount = fullText.split(/\r?\n/).length;
    const extension = extensionOf(input.fileName);

    if (["js", "jsx", "ts", "tsx", "mjs", "cjs"].includes(extension)) {
        return analyzeJavaScript(input.fileName, text, truncated, lineCount);
    }
    if (extension === "md") {
        return markdownAnalysis(input.fileName, text, truncated, lineCount);
    }
    if (["json", "yml", "yaml", "css"].includes(extension)) {
        return configurationAnalysis(input.fileName, text, truncated, lineCount);
    }
    if (extension === "txt") {
        return plainTextAnalysis(input.fileName, text, truncated, lineCount);
    }

    const name = nameFromFileName(input.fileName);
    return {
        name,
        description: "Tipo de archivo no reconocido por el analizador.",
        category: "otros",
        analysis: {
            fileType: "unknown",
            status: "failed",
            confidence: 5,
            summary: "No se pudo analizar el archivo: su extensión no es compatible.",
            features: [],
            problem: "No determinado.",
            usage: "No aplica.",
            options: [],
            commands: [],
            dependencies: [],
            compatibility: ["Tipo de archivo no reconocido para Vencord."],
            warnings: [],
            keywords: [],
            evidence: [`Extensión .${extension || "(sin extensión)"} no soportada`],
            patchCount: 0,
            lineCount,
            truncated,
            analyzedAt: new Date().toISOString(),
            analyzerVersion: ANALYZER_VERSION
        }
    };
}
