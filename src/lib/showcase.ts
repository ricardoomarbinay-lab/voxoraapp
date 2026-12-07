import type { PluginRecord, StoredImage } from "../types";
import type { CollectionSummary } from "./collections";
import { normalize } from "./utils";

export type ShowcaseAccent = "ember" | "azure" | "violet";

export interface ShowcaseFeature {
    title: string;
    detail: string;
}

/**
 * Contenido de presentación por producto. No sustituye nada en IndexedDB:
 * es una capa de copy y estética para las fichas de la vitrina.
 */
export interface ShowcaseProduct {
    slug: string;
    name: string;
    shortName: string;
    kicker: string;
    tagline: string;
    summary: string;
    description: string;
    bullets: string[];
    features: ShowcaseFeature[];
    stack: string[];
    command?: string;
    license: string;
    disclaimer: string;
    install: string[];
    accent: ShowcaseAccent;
    initials: string;
    coverLabel: string;
    featured: boolean;
    curated: boolean;
    aliases: string[];
}

const PRODUCTS: ShowcaseProduct[] = [
    {
        slug: "imperio-weapon-db",
        name: "Imperio RP Weapon Database",
        shortName: "Imperio Weapon DB",
        kicker: "Catálogo de armas · GTA V RP",
        tagline: "Todas las armas custom de tu servidor, dentro de Discord.",
        summary:
            "Catálogo visual conectado a la tienda oficial: armas, vehículos y addons con imagen y precio; modelo y spawn cuando la tienda los publica. Sincronización automática, historial de cambios y editor propio.",
        description:
            "Una base de datos visual para las armas custom de Imperio RP. Reúne las fichas de la tienda oficial en un panel cómodo dentro de Discord, conserva el historial de cada cambio y te deja corregir o ampliar la información sin perder los datos originales. También cubre la sección Addons: premium, blindados, toy cars y motos.",
        bullets: [
            "Armas custom y Addons en un solo panel",
            "Sincronización automática cada 10 minutos",
            "Historial de altas, bajas y renombres",
            "Editor de fichas e imágenes propio",
            "Spawn publicado, de referencia o derivado",
            "Comando /armas y botón en el chat"
        ],
        features: [
            {
                title: "Catálogo visual",
                detail:
                    "Vista de cuadrícula o lista, buscador, filtros y ficha de detalle. Cada arma muestra imagen, precio, tipo y etiquetas; los Addons tienen su propio espacio con tema celeste."
            },
            {
                title: "Sincronización inteligente",
                detail:
                    "Consulta la tienda con solicitudes condicionales: si el contenido no cambió, no vuelve a analizarlo. Los errores nunca borran el catálogo guardado y las bajas masivas se bloquean."
            },
            {
                title: "Spawn y modelo con criterio",
                detail:
                    "Prioriza lo que editaste, después lo que publica la tienda y, por último, la referencia del staff o un valor derivado marcado como tal. Los datos estimados nunca se mezclan con los verificados."
            },
            {
                title: "Historial de cambios",
                detail:
                    "Altas, modificaciones, bajas y restauraciones con detección de renombres. El historial se puede revisar por sección y limpiar cuando ya no lo necesitas."
            },
            {
                title: "Editor y armas propias",
                detail:
                    "Cambia nombre, tipo, modelo, spawn, precio, etiquetas, enlace, nota e imagen. Agrega armas que la tienda aún no publicó y restaura los valores originales cuando quieras."
            },
            {
                title: "Privado por diseño",
                detail:
                    "El HTML se analiza con DOMParser inerte, solo se aceptan URLs HTTPS del dominio oficial y no se usan cookies ni tokens. Todo se guarda en el DataStore de Vencord."
            }
        ],
        stack: ["TypeScript", "React", "Vencord", "Electron", "DOMParser"],
        command: "/armas",
        license: "No especificada",
        disclaimer:
            "Herramienta no oficial. Usa únicamente datos públicos de tienda.imperiorp.net y no accede a tu cuenta de Discord.",
        install: [
            "Copia la carpeta del plugin en Vencord/src/userplugins/.",
            "Compila con pnpm build y ejecuta pnpm inject.",
            "Activa ImperioWeaponDb en Ajustes → Vencord → Plugins.",
            "Abre el catálogo con /armas o el botón de la barra del chat."
        ],
        accent: "ember",
        initials: "IW",
        coverLabel: "WEAPON DATABASE",
        featured: true,
        curated: true,
        aliases: [
            "tiendaimperio",
            "imperio",
            "imperio-rp",
            "imperio-weapon-db",
            "imperio-weapon-database",
            "imperio-weapondb",
            "imperio weapon db"
        ]
    },
    {
        slug: "banhistory",
        name: "BanHistory",
        shortName: "BanHistory",
        kicker: "Moderación · Scanner de historial",
        tagline: "Toda la historia de un jugador, a un clic derecho.",
        summary:
            "Scanner para staff que cruza baneos, unbans, sesiones, tickets y VPN por Discord ID, licencia, Steam, HWID e IP. Detecta multicuentas y abre la ficha completa desde el menú de usuario.",
        description:
            "Una ficha 360° para moderación. BanHistory lee los canales de logs y cruza la actividad de una cuenta con baneos, unbans, conexiones, tickets, consultas de auditoría y datos de VPN. Todo se abre desde el menú contextual del usuario, sin salir de Discord, con caché local para que las consultas repetidas sean instantáneas.",
        bullets: [
            "Click derecho sobre cualquier usuario",
            "Baneos, unbans, sesiones y tickets",
            "Búsqueda inversa por nombre, Steam, IP o ID",
            "Detección de multicuentas y relevos",
            "SS pendiente / SS detected",
            "24 opciones de configuración"
        ],
        features: [
            {
                title: "Ficha 360°",
                detail:
                    "Reconstruye la historia de una cuenta cruzando baneos, unbans, sanciones AC, conexiones, tickets y logs de auditoría. Cada sección conserva su origen y su fecha."
            },
            {
                title: "Búsqueda inversa",
                detail:
                    "Encuentra cuentas por nombre, Steam, IP o Discord ID. Descubre vínculos por IP, licencia, HWID o sesiones compartidas y revisa los resultados en una sola vista."
            },
            {
                title: "Multicuentas y sesiones",
                detail:
                    "Compara sesiones conectadas a la vez, marca tramos superpuestos y detecta relevos sospechosos entre cuentas que comparten IP, licencia o hardware."
            },
            {
                title: "SS y tickets",
                detail:
                    "Revisa SS pendientes y SS detectadas según roles y canales configurados, y busca tickets archivados en los transcripts sin salir de Discord."
            },
            {
                title: "txAdmin y VPN",
                detail:
                    "Consulta jugadores online y logs de txAdmin, y clasifica cada IP con país, ciudad, proveedor y detección de VPN, proxy, Tor o hosting."
            },
            {
                title: "Rendimiento medido",
                detail:
                    "Caché en disco de los mensajes leídos, resultados en memoria y modos de scan rápido o completo. Las consultas repetidas no vuelven a descargar el historial."
            }
        ],
        stack: ["TypeScript", "React", "Vencord", "Discord API", "txAdmin"],
        license: "No especificada",
        disclaimer:
            "Pensado para equipos de moderación. Requiere canales de logs, roles y permisos de lectura correctamente configurados.",
        install: [
            "Copia la carpeta del plugin en Vencord/src/userplugins/.",
            "Compila Vencord e inyecta el plugin en Discord.",
            "Activa BanHistory y configura canales, roles y credenciales de txAdmin.",
            "Abre el historial desde el clic derecho sobre un usuario."
        ],
        accent: "azure",
        initials: "BH",
        coverLabel: "BAN HISTORY",
        featured: false,
        curated: true,
        aliases: [
            "historial",
            "banhistory",
            "ban-history",
            "ban history",
            "scanner"
        ]
    },
    {
        slug: "laboratorio-demo",
        name: "Laboratorio DEMO",
        shortName: "Laboratorio",
        kicker: "Ejemplos · 3 archivos",
        tagline: "Tres plugins de muestra para explorar la biblioteca.",
        summary:
            "Escudo de Enlaces, Foco de Mensajes y Guardado Rápido: tres archivos de ejemplo para probar el análisis, las fichas y las descargas.",
        description:
            "Una colección de ejemplo creada para conocer la biblioteca. Incluye tres plugins pequeños con opciones, comandos y menús contextuales, suficientes para ver cómo se analiza un archivo, cómo se redacta su ficha y cómo se descarga el original.",
        bullets: [
            "Escudo de Enlaces",
            "Foco de Mensajes",
            "Guardado Rápido",
            "Análisis estático completo",
            "Fichas de ejemplo",
            "Se pueden eliminar cuando quieras"
        ],
        features: [],
        stack: ["JavaScript", "Vencord"],
        license: "Ejemplos de demostración",
        disclaimer:
            "Contenido de ejemplo, no plugins reales de tu biblioteca. Está marcado como DEMO y puedes eliminarlo en cualquier momento.",
        install: [],
        accent: "violet",
        initials: "DX",
        coverLabel: "DEMO LAB",
        featured: false,
        curated: true,
        aliases: ["ejemplos", "demo", "demos", "laboratorio-demo"]
    }
];

function normalizeKey(value: string): string {
    return normalize(value)
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

export function findShowcaseProduct(
    collection: Pick<CollectionSummary, "id" | "name">
): ShowcaseProduct | null {
    const candidates = [collection.name, collection.id.replace(/^folder:/, "")];
    for (const candidate of candidates) {
        const key = normalizeKey(candidate);
        if (!key) continue;
        const product = PRODUCTS.find(item =>
            item.aliases.some(alias => normalizeKey(alias) === key)
        );
        if (product) return product;
    }
    return null;
}

function initialsFromName(name: string): string {
    const words = name
        .replace(/[^\p{L}\p{N}\s-]/gu, " ")
        .split(/[\s-]+/)
        .filter(Boolean);
    if (words.length === 0) return "PL";
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function prettyName(name: string): string {
    if (!name) return "Colección";
    return name
        .replace(/[_-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/\b\p{L}/gu, letter => letter.toUpperCase());
}

export function showcaseForCollection(
    collection: CollectionSummary
): ShowcaseProduct {
    const curated = findShowcaseProduct(collection);
    if (curated) return curated;

    const count = collection.plugins.length;
    const formats = collection.extensions
        .slice(0, 4)
        .map(extension => `.${extension}`)
        .join(" · ");
    const name = prettyName(collection.name);

    return {
        slug: collection.id,
        name,
        shortName: name,
        kicker: "Colección de la biblioteca",
        tagline: `${count} ${count === 1 ? "archivo analizado" : "archivos analizados"} en una sola ficha.`,
        summary:
            "Colección creada a partir de una carga de archivos. Cada pieza conserva su ficha, su original y sus imágenes.",
        description:
            "Esta colección reúne los archivos que cargaste juntos. Puedes abrir cada ficha por separado, añadir capturas reales y descargar el conjunto completo en un ZIP con su estructura original.",
        bullets: [
            `${count} ${count === 1 ? "archivo" : "archivos"}`,
            formats || "Formatos varios",
            "Originales intactos",
            "Descarga en ZIP"
        ],
        features: [],
        stack: collection.extensions
            .slice(0, 4)
            .map(extension => extension.toUpperCase()),
        license: "No especificada",
        disclaimer:
            "Contenido cargado por ti. La descarga devuelve exactamente los archivos originales.",
        install: [],
        accent: "violet",
        initials: initialsFromName(name),
        coverLabel: "COLECCIÓN",
        featured: false,
        curated: false,
        aliases: []
    };
}

function pluginPriority(plugin: PluginRecord): number {
    const fileName = plugin.fileName.toLowerCase();
    if (/^index\.(tsx?|jsx?|mjs|cjs)$/.test(fileName)) return 0;
    if (/^readme\.(md|txt)$/.test(fileName)) return 1;
    if (plugin.extension === "css") return 90;
    if (plugin.extension === "json") return 80;
    return 20;
}

/** Archivo principal del producto: el punto de entrada o el documento de referencia. */
export function primaryPluginFor(
    collection: CollectionSummary
): PluginRecord | undefined {
    return [...collection.plugins].sort(
        (a, b) => pluginPriority(a) - pluginPriority(b)
    )[0];
}

/** Todas las imágenes de la colección, ordenadas para la galería del producto. */
export function productImages(
    collection: CollectionSummary,
    images: StoredImage[]
): StoredImage[] {
    const pluginOrder = new Map(
        [...collection.plugins]
            .sort((a, b) => pluginPriority(a) - pluginPriority(b))
            .map((plugin, index) => [plugin.id, index])
    );

    return images
        .filter(image => pluginOrder.has(image.pluginId))
        .sort((a, b) => {
            if (a.isCover !== b.isCover) return a.isCover ? -1 : 1;
            const orderA = pluginOrder.get(a.pluginId) ?? 99;
            const orderB = pluginOrder.get(b.pluginId) ?? 99;
            if (orderA !== orderB) return orderA - orderB;
            return (
                new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
            );
        });
}

/** Portada del producto: una imagen marcada como portada o la primera disponible. */
export function productCover(
    collection: CollectionSummary,
    images: StoredImage[]
): StoredImage | undefined {
    return productImages(collection, images)[0];
}

export function imageOwner(
    collection: CollectionSummary,
    image: StoredImage
): PluginRecord | undefined {
    return collection.plugins.find(plugin => plugin.id === image.pluginId);
}
