import type { CategoryId } from "../types";

export interface CategoryMeta {
    id: CategoryId;
    label: string;
    shortLabel: string;
    description: string;
    icon: string;
    accent: string;
    accentSoft: string;
}

export const CATEGORIES: CategoryMeta[] = [
    {
        id: "interfaz",
        label: "Interfaz y personalización",
        shortLabel: "Interfaz",
        description: "Temas, barras, menús y apariencia del cliente.",
        icon: "palette",
        accent: "#a78bfa",
        accentSoft: "rgba(167, 139, 250, 0.16)"
    },
    {
        id: "moderacion",
        label: "Moderación",
        shortLabel: "Moderación",
        description: "Herramientas para gestionar comunidades y sanciones.",
        icon: "shield-check",
        accent: "#f472b6",
        accentSoft: "rgba(244, 114, 182, 0.14)"
    },
    {
        id: "utilidades",
        label: "Utilidades",
        shortLabel: "Utilidades",
        description: "Funciones prácticas para el día a día en Discord.",
        icon: "wrench",
        accent: "#818cf8",
        accentSoft: "rgba(129, 140, 248, 0.14)"
    },
    {
        id: "automatizacion",
        label: "Automatización",
        shortLabel: "Automatización",
        description: "Tareas programadas, recordatorios y disparadores.",
        icon: "workflow",
        accent: "#c084fc",
        accentSoft: "rgba(192, 132, 252, 0.14)"
    },
    {
        id: "multimedia",
        label: "Multimedia",
        shortLabel: "Multimedia",
        description: "Imágenes, audio, vídeo, emojis y adjuntos.",
        icon: "image",
        accent: "#f0abfc",
        accentSoft: "rgba(240, 171, 252, 0.14)"
    },
    {
        id: "mensajes",
        label: "Mensajes y conversaciones",
        shortLabel: "Mensajes",
        description: "Chat, DMs, reacciones, historial y notificaciones.",
        icon: "messages",
        accent: "#8b5cf6",
        accentSoft: "rgba(139, 92, 246, 0.16)"
    },
    {
        id: "seguridad",
        label: "Seguridad y privacidad",
        shortLabel: "Seguridad",
        description: "Protección, tokens, rastreadores y bloqueo.",
        icon: "lock",
        accent: "#34d399",
        accentSoft: "rgba(52, 211, 153, 0.12)"
    },
    {
        id: "productividad",
        label: "Productividad",
        shortLabel: "Productividad",
        description: "Enfoque, notas, marcadores y organización.",
        icon: "timer",
        accent: "#60a5fa",
        accentSoft: "rgba(96, 165, 250, 0.12)"
    },
    {
        id: "desarrollo",
        label: "Herramientas para desarrolladores",
        shortLabel: "Desarrollo",
        description: "Debug, inspección y utilidades técnicas.",
        icon: "code",
        accent: "#2dd4bf",
        accentSoft: "rgba(45, 212, 191, 0.12)"
    },
    {
        id: "otros",
        label: "Otros",
        shortLabel: "Otros",
        description: "Todo lo que no encaja en el resto de categorías.",
        icon: "boxes",
        accent: "#94a3b8",
        accentSoft: "rgba(148, 163, 184, 0.12)"
    }
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = Object.fromEntries(
    CATEGORIES.map(category => [category.id, category])
) as Record<CategoryId, CategoryMeta>;

export const CATEGORY_IDS = CATEGORIES.map(category => category.id);

export function getCategory(id: string | undefined): CategoryMeta {
    return CATEGORY_MAP[(id as CategoryId) ?? "otros"] ?? CATEGORY_MAP.otros;
}
