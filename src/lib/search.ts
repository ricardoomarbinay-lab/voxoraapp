import type { PluginRecord, SortMode } from "../types";
import { collectionOf } from "./collections";
import { fileTypeLabel, normalize } from "./utils";

const SYNONYM_GROUPS: string[][] = [
    [
        "mensaje",
        "mensajes",
        "message",
        "messages",
        "chat",
        "chats",
        "dm",
        "dms",
        "conversacion",
        "conversaciones",
        "conversation",
        "conversations",
        "texto",
        "text"
    ],
    [
        "moderacion",
        "moderacion",
        "moderation",
        "moderar",
        "mod",
        "mods",
        "mute",
        "mutear",
        "silenciar",
        "ban",
        "banear",
        "kick",
        "timeout",
        "sancion",
        "sanciones",
        "automod",
        "spam"
    ],
    [
        "utilidad",
        "utilidades",
        "utility",
        "utilities",
        "herramienta",
        "herramientas",
        "tool",
        "tools",
        "helper",
        "helpers"
    ],
    [
        "automatizacion",
        "automation",
        "automatico",
        "automatica",
        "auto",
        "programar",
        "programado",
        "schedule",
        "scheduler",
        "timer",
        "temporizador",
        "cron",
        "recordatorio",
        "recordatorios",
        "reminder",
        "reminders",
        "trigger"
    ],
    [
        "multimedia",
        "media",
        "imagen",
        "imagenes",
        "image",
        "images",
        "foto",
        "fotos",
        "photo",
        "photos",
        "video",
        "videos",
        "audio",
        "sonido",
        "sonidos",
        "sound",
        "sounds",
        "musica",
        "music",
        "emoji",
        "emojis",
        "sticker",
        "stickers",
        "gif",
        "gifs",
        "captura",
        "capturas",
        "screenshot",
        "screenshots"
    ],
    [
        "privacidad",
        "privacy",
        "seguridad",
        "security",
        "seguro",
        "secure",
        "token",
        "tokens",
        "rastreo",
        "tracking",
        "tracker",
        "bloqueo",
        "block",
        "phishing",
        "estafa",
        "scam"
    ],
    [
        "productividad",
        "productivity",
        "pomodoro",
        "focus",
        "enfoque",
        "concentracion",
        "tarea",
        "tareas",
        "task",
        "tasks",
        "nota",
        "notas",
        "note",
        "notes",
        "bookmark",
        "bookmarks",
        "marcador",
        "marcadores",
        "favorito",
        "favoritos",
        "favorite",
        "favorites",
        "calendario",
        "calendar",
        "recordatorio"
    ],
    [
        "desarrollo",
        "developer",
        "dev",
        "debug",
        "depurar",
        "inspector",
        "inspeccionar",
        "logger",
        "consola",
        "console",
        "codigo",
        "code",
        "source",
        "webpack",
        "typescript",
        "javascript",
        "plugin",
        "plugins"
    ],
    [
        "interfaz",
        "interface",
        "ui",
        "tema",
        "temas",
        "theme",
        "themes",
        "apariencia",
        "appearance",
        "personalizacion",
        "customization",
        "estilo",
        "estilos",
        "style",
        "styles",
        "visual",
        "diseno",
        "design",
        "barra",
        "menus",
        "menus",
        "avatar",
        "avatares"
    ],
    [
        "comando",
        "comandos",
        "command",
        "commands",
        "slash"
    ],
    [
        "descarga",
        "descargar",
        "descargas",
        "download",
        "downloads",
        "exportar",
        "export",
        "importar",
        "import",
        "zip",
        "archivo",
        "archivos",
        "file",
        "files"
    ],
    [
        "analisis",
        "analizar",
        "analysis",
        "analyze",
        "escanear",
        "scan",
        "ficha",
        "detalles",
        "details"
    ]
];

const tokenToGroup = new Map<string, number>();
SYNONYM_GROUPS.forEach((group, index) => {
    for (const term of group) {
        tokenToGroup.set(term, index);
        if (term.endsWith("s") && term.length > 4) {
            tokenToGroup.set(term.slice(0, -1), index);
        }
    }
});

export function tokenizeQuery(query: string): string[][] {
    const tokens = normalize(query)
        .replace(/[^a-z0-9áéíóúñü@/._-]+/g, " ")
        .split(/\s+/)
        .map(token => token.replace(/^[._@/-]+|[._@/-]+$/g, ""))
        .filter(token => token.length >= 2);

    const groups = new Map<string, Set<string>>();
    for (const token of tokens) {
        const groupIndex = tokenToGroup.get(token);
        if (groupIndex !== undefined) {
            groups.set(`g${groupIndex}`, new Set(SYNONYM_GROUPS[groupIndex]));
        } else {
            groups.set(`t${token}`, new Set([token]));
        }
    }
    return [...groups.values()].map(group => [...group]);
}

interface Field {
    text: string;
    weight: number;
}

function fieldsFor(plugin: PluginRecord): Field[] {
    const analysis = plugin.analysis;
    const collection = collectionOf(plugin);
    return [
        { text: normalize(plugin.name), weight: 7 },
        { text: normalize(plugin.description), weight: 2.6 },
        { text: normalize(analysis.features.join(" ")), weight: 2.1 },
        { text: normalize(analysis.keywords.join(" ")), weight: 3.6 },
        { text: normalize(collection.name), weight: 2.8 },
        { text: normalize(plugin.filePath), weight: 1.6 },
        { text: normalize(analysis.summary), weight: 1.8 },
        {
            text: normalize(
                analysis.options
                    .map(option => `${option.key} ${option.description} ${option.typeLabel}`)
                    .join(" ")
            ),
            weight: 1.5
        },
        {
            text: normalize(
                analysis.commands
                    .map(command => `${command.name} ${command.description} ${command.options.join(" ")}`)
                    .join(" ")
            ),
            weight: 1.8
        },
        {
            text: normalize(analysis.dependencies.map(dependency => dependency.name).join(" ")),
            weight: 1.2
        },
        { text: normalize(plugin.fileName), weight: 1.1 },
        { text: normalize(fileTypeLabel(analysis.fileType)), weight: 1.1 },
        { text: normalize(analysis.problem), weight: 1 },
        { text: normalize(analysis.usage), weight: 1 }
    ];
}

function countOccurrences(haystack: string, needle: string): number {
    if (!needle) return 0;
    let count = 0;
    let index = 0;
    while ((index = haystack.indexOf(needle, index)) !== -1) {
        count++;
        index += needle.length;
        if (count >= 5) break;
    }
    return count;
}

export function scorePlugin(plugin: PluginRecord, query: string): number {
    const groups = tokenizeQuery(query);
    if (groups.length === 0) return 1;
    const fields = fieldsFor(plugin);
    const fullQuery = normalize(query).trim();
    let total = 0;

    for (const group of groups) {
        let groupScore = 0;
        for (const field of fields) {
            for (const term of group) {
                const occurrences = countOccurrences(field.text, term);
                if (occurrences > 0) {
                    groupScore += field.weight * (1 + Math.log1p(occurrences - 1));
                }
            }
        }
        if (groupScore === 0) return 0;
        total += groupScore;
    }

    if (fullQuery) {
        const name = normalize(plugin.name);
        if (name === fullQuery) total += 30;
        else if (name.startsWith(fullQuery)) total += 14;
        else if (name.includes(fullQuery)) total += 8;
    }

    return total;
}

export function searchPlugins(plugins: PluginRecord[], query: string): PluginRecord[] {
    const trimmed = query.trim();
    if (!trimmed) return plugins;
    return plugins
        .map(plugin => ({ plugin, score: scorePlugin(plugin, trimmed) }))
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(item => item.plugin);
}

export function sortPlugins(plugins: PluginRecord[], mode: SortMode): PluginRecord[] {
    const copy = [...plugins];
    switch (mode) {
        case "oldest":
            return copy.sort(
                (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
            );
        case "name-asc":
            return copy.sort((a, b) => a.name.localeCompare(b.name, "es"));
        case "name-desc":
            return copy.sort((a, b) => b.name.localeCompare(a.name, "es"));
        case "recent":
        default:
            return copy.sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
    }
}
