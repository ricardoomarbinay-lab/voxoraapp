import type { CategoryId, PluginDependency } from "../../types";
import { normalize } from "../utils";

interface CategoryRule {
    id: CategoryId;
    terms: string[];
}

const RULES: CategoryRule[] = [
    {
        id: "interfaz",
        terms: [
            "interfaz",
            "ui",
            "theme",
            "tema",
            "temas",
            "estilo",
            "style",
            "css",
            "apariencia",
            "appearance",
            "diseno",
            "design",
            "layout",
            "barra",
            "toolbar",
            "header",
            "sidebar",
            "icono",
            "icon",
            "animacion",
            "animation",
            "visual",
            "personalizacion",
            "customiz",
            "avatar",
            "decoracion",
            "decoration",
            "popout",
            "menu",
            "context menu",
            "tamano",
            "font",
            "tipografia"
        ]
    },
    {
        id: "moderacion",
        terms: [
            "moderacion",
            "moderation",
            "moderar",
            "moderator",
            "ban",
            "banear",
            "kick",
            "expulsar",
            "mute",
            "silenciar",
            "timeout",
            "warn",
            "warning",
            "sancion",
            "punishment",
            "automod",
            "raid",
            "spam",
            "roles",
            "permisos",
            "permissions",
            "miembro",
            "member",
            "guild",
            "servidor"
        ]
    },
    {
        id: "utilidades",
        terms: [
            "utilidad",
            "utilidades",
            "utility",
            "utilities",
            "herramienta",
            "tool",
            "helper",
            "comando",
            "comandos",
            "command",
            "commands",
            "slash",
            "calculadora",
            "calculator",
            "convertidor",
            "converter",
            "clipboard",
            "portapapeles",
            "encuesta",
            "poll",
            "ordenar",
            "sort",
            "buscar",
            "search",
            "qr",
            "timestamp",
            "id"
        ]
    },
    {
        id: "automatizacion",
        terms: [
            "automatizacion",
            "automation",
            "automatico",
            "automatic",
            "schedule",
            "scheduler",
            "programar",
            "temporizador",
            "timer",
            "cron",
            "trigger",
            "disparador",
            "recordatorio",
            "reminder",
            "tarea programada",
            "repetir",
            "repeat",
            "intervalo",
            "interval",
            "loop",
            "cada hora",
            "cada dia"
        ]
    },
    {
        id: "multimedia",
        terms: [
            "multimedia",
            "media",
            "imagen",
            "imagenes",
            "image",
            "images",
            "foto",
            "photo",
            "video",
            "audio",
            "sonido",
            "sound",
            "musica",
            "music",
            "reproductor",
            "player",
            "screenshot",
            "captura",
            "emoji",
            "sticker",
            "gif",
            "adjunto",
            "attachment",
            "stream",
            "camara",
            "camera",
            "voz",
            "voice",
            "volumen",
            "volume",
            "lyrics",
            "letra",
            "reproductor"
        ]
    },
    {
        id: "mensajes",
        terms: [
            "mensaje",
            "mensajes",
            "message",
            "messages",
            "chat",
            "dm",
            "dms",
            "conversacion",
            "conversation",
            "texto",
            "text",
            "editar mensaje",
            "edit message",
            "reaccion",
            "reaction",
            "responder",
            "reply",
            "reenviar",
            "forward",
            "historial",
            "history",
            "transcript",
            "canal",
            "channel",
            "hilo",
            "thread",
            "mencion",
            "mention",
            "notificacion",
            "notification",
            "enviar",
            "send",
            "composer",
            "redactor",
            "typing",
            "escribiendo",
            "presencia",
            "presence"
        ]
    },
    {
        id: "seguridad",
        terms: [
            "seguridad",
            "security",
            "privacidad",
            "privacy",
            "privado",
            "private",
            "token",
            "contrasena",
            "password",
            "cifrar",
            "encrypt",
            "descifrar",
            "decrypt",
            "rastreo",
            "tracking",
            "tracker",
            "bloquear",
            "block",
            "redact",
            "ocultar",
            "hide",
            "filtro",
            "filter",
            "phishing",
            "scam",
            "estafa",
            "malware",
            "proteccion",
            "protection",
            "verificar",
            "verify",
            "cookie",
            "webhook"
        ]
    },
    {
        id: "productividad",
        terms: [
            "productividad",
            "productivity",
            "pomodoro",
            "focus",
            "enfoque",
            "concentracion",
            "tarea",
            "task",
            "todo",
            "lista de tareas",
            "nota",
            "note",
            "notes",
            "bookmark",
            "marcador",
            "favorito",
            "favorite",
            "calendario",
            "calendar",
            "agenda",
            "planificar",
            "planner",
            "habito",
            "habit",
            "descanso",
            "break",
            "estudio",
            "study"
        ]
    },
    {
        id: "desarrollo",
        terms: [
            "desarrollo",
            "developer",
            "devtool",
            "debug",
            "depurar",
            "inspector",
            "inspeccionar",
            "consola",
            "console",
            "logger",
            "logging",
            "codigo",
            "code",
            "source",
            "fuente",
            "stack trace",
            "webpack",
            "modulo interno",
            "testing",
            "test unitario",
            "typescript",
            "patches",
            "patch"
        ]
    }
];

const API_HINTS: Record<string, CategoryId> = {
    HeaderBar: "interfaz",
    ContextMenu: "interfaz",
    ChatInputButton: "interfaz",
    MemberListDecorators: "interfaz",
    ServerList: "interfaz",
    Themes: "interfaz",
    Badges: "interfaz",
    UserSettings: "interfaz",
    MessageEvents: "mensajes",
    MessageDecorations: "mensajes",
    MessageAccessories: "mensajes",
    MessagePopover: "mensajes",
    Notifications: "mensajes",
    Commands: "utilidades",
    DataStore: "utilidades",
    Notices: "utilidades",
    Alerts: "utilidades",
    Modals: "utilidades"
};

export interface CategoryInput {
    name: string;
    description: string;
    features: string[];
    optionDescriptions: string[];
    commandText: string;
    keywords: string[];
    dependencies: PluginDependency[];
    patchAreas: string[];
    jsdocBullets: string[];
}

export interface CategoryResult {
    category: CategoryId;
    score: number;
    runnerUp?: CategoryId;
}

function countTerm(text: string, term: string): number {
    if (!term) return 0;
    let count = 0;
    let index = 0;
    while ((index = text.indexOf(term, index)) !== -1) {
        count++;
        index += term.length;
        if (count >= 6) break;
    }
    return count;
}

export function inferCategory(input: CategoryInput): CategoryResult {
    const fields: Array<{ text: string; weight: number }> = [
        { text: normalize(input.name), weight: 4.5 },
        { text: normalize(input.description), weight: 2.2 },
        { text: normalize(input.features.join(" ")), weight: 1.8 },
        { text: normalize(input.optionDescriptions.join(" ")), weight: 1.4 },
        { text: normalize(input.commandText), weight: 1.6 },
        { text: normalize(input.keywords.join(" ")), weight: 1.5 },
        { text: normalize(input.patchAreas.join(" ")), weight: 1.8 },
        { text: normalize(input.jsdocBullets.join(" ")), weight: 1.4 }
    ];

    const scores = new Map<CategoryId, number>();
    for (const rule of RULES) {
        let score = 0;
        for (const field of fields) {
            if (!field.text) continue;
            for (const term of rule.terms) {
                const occurrences = countTerm(field.text, term);
                if (occurrences > 0) {
                    score += occurrences * field.weight * (term.length >= 6 ? 1.15 : 1);
                }
            }
        }
        scores.set(rule.id, score);
    }

    for (const dependency of input.dependencies) {
        const api = dependency.name.replace(/^@api\//, "");
        const hint = API_HINTS[api];
        if (hint) scores.set(hint, (scores.get(hint) ?? 0) + 3.5);
    }

    const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
    const [best, bestScore] = ranked[0] ?? ["otros", 0];
    if (bestScore < 2.4) return { category: "otros", score: bestScore };
    return {
        category: best,
        score: bestScore,
        runnerUp: ranked[1]?.[1] ? ranked[1][0] : undefined
    };
}
