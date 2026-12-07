export interface DemoFile {
    fileName: string;
    filePath: string;
    content: string;
}

/**
 * Plugins de demostración, claramente identificados como DEMO en la interfaz.
 * Sirven para explorar la biblioteca sin datos del usuario. Se pueden eliminar
 * en cualquier momento y nunca se presentan como plugins reales.
 */
export const DEMO_FILES: DemoFile[] = [
    {
        fileName: "foco-de-mensajes.js",
        filePath: "ejemplos/foco-de-mensajes.js",
        content: `/**
 * Reduce el ruido visual mientras lees un canal.
 * - Atenúa los mensajes que no te mencionan
 * - Añade un botón de enfoque en la barra superior
 * - Permite ajustar la opacidad de los mensajes atenuados
 */
import { definePlugin, OptionType } from "@utils/types";
import { definePluginSettings } from "@api/Settings";
import { addHeaderBarButton } from "@api/HeaderBar";
import { ApplicationCommandOptionType } from "@api/Commands";
import { FluxDispatcher, UserStore } from "@webpack/common";
import { Button } from "@components/Button";

const settings = definePluginSettings({
    dimOpacity: {
        type: OptionType.SLIDER,
        description: "Opacidad de los mensajes que no están en foco",
        default: 35,
        markers: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
    },
    onlyMentions: {
        type: OptionType.BOOLEAN,
        description: "Atenuar únicamente cuando haya menciones pendientes",
        default: false
    },
    focusChannel: {
        type: OptionType.SELECT,
        description: "Canal que se mantiene siempre visible",
        options: [
            { label: "Ninguno", value: "none", default: true },
            { label: "Canal actual", value: "current" }
        ]
    }
});

export default definePlugin({
    name: "Foco de Mensajes",
    description: "Atenúa los mensajes que no te mencionan para concentrarte en la conversación importante.",
    authors: [{ name: "Demo", id: 0n }],
    settings,
    commands: [
        {
            name: "focus",
            description: "Activa o desactiva el modo de enfoque en el canal actual",
            options: [
                {
                    name: "canal",
                    description: "Canal donde aplicar el enfoque",
                    type: ApplicationCommandOptionType.Channel
                }
            ]
        }
    ],
    patches: [
        {
            find: "messageContent",
            replacement: {
                match: /className:(\\i\\.messageContent)/,
                replace: "className:$1 + ' vc-focus-dim'"
            }
        }
    ],
    start() {
        this.listener = () => this.refreshFocus();
        FluxDispatcher.subscribe("MESSAGE_CREATE", this.listener);
    },
    stop() {
        FluxDispatcher.unsubscribe("MESSAGE_CREATE", this.listener);
    },
    refreshFocus() {
        const currentUser = UserStore.getCurrentUser();
        return currentUser != null;
    }
});`
    },
    {
        fileName: "guardado-rapido.js",
        filePath: "ejemplos/guardado-rapido.js",
        content: `/**
 * Guarda mensajes en una colección local para consultarlos después.
 * - Añade "Guardar mensaje" al menú contextual
 * - Comando /guardados para abrir la colección
 * - Almacenamiento local mediante DataStore
 */
import { definePlugin, OptionType } from "@utils/types";
import { definePluginSettings } from "@api/Settings";
import { addContextMenuPatch } from "@api/ContextMenu";
import { ApplicationCommandOptionType } from "@api/Commands";
import { DataStore } from "@api/index";
import { openModal } from "@api/Modals";

const settings = definePluginSettings({
    maxItems: {
        type: OptionType.NUMBER,
        description: "Número máximo de mensajes guardados",
        default: 200
    },
    notifyOnSave: {
        type: OptionType.BOOLEAN,
        description: "Mostrar una notificación al guardar",
        default: true
    }
});

export default definePlugin({
    name: "Guardado Rápido",
    description: "Permite guardar mensajes en una colección local y consultarlos cuando quieras.",
    authors: [{ name: "Demo", id: 0n }],
    settings,
    commands: [
        {
            name: "guardados",
            description: "Abre tu colección de mensajes guardados",
            options: [
                {
                    name: "buscar",
                    description: "Texto para filtrar la colección",
                    type: ApplicationCommandOptionType.String
                }
            ]
        }
    ],
    start() {
        addContextMenuPatch("message", children => {
            children.push({
                label: "Guardar mensaje",
                action: () => this.saveMessage()
            });
        });
    },
    saveMessage() {
        const items = DataStore.get("demo-saved-messages") ?? [];
        if (items.length >= settings.store.maxItems) items.shift();
        items.push({ at: Date.now() });
        DataStore.set("demo-saved-messages", items);
        if (settings.store.notifyOnSave) openModal(() => null);
    }
});`
    },
    {
        fileName: "escudo-de-enlaces.js",
        filePath: "ejemplos/escudo-de-enlaces.js",
        content: `/**
 * Limpia parámetros de seguimiento de los enlaces antes de abrirlos.
 * - Elimina utm_*, fbclid y gclid
 * - Añade una acción "Copiar enlace limpio" al menú contextual
 * - Permite previsualizar el dominio de destino
 */
import { definePlugin, OptionType } from "@utils/types";
import { definePluginSettings } from "@api/Settings";
import { addContextMenuPatch } from "@api/ContextMenu";
import { showToast } from "@api/Notices";

const TRACKING_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "fbclid", "gclid"];

const settings = definePluginSettings({
    copyToClipboard: {
        type: OptionType.BOOLEAN,
        description: "Copiar el enlace limpio al portapapeles",
        default: true
    },
    showDomain: {
        type: OptionType.BOOLEAN,
        description: "Mostrar el dominio de destino antes de abrir",
        default: true
    }
});

function cleanUrl(url) {
    const parsed = new URL(url);
    for (const param of TRACKING_PARAMS) parsed.searchParams.delete(param);
    return parsed.toString();
}

export default definePlugin({
    name: "Escudo de Enlaces",
    description: "Elimina parámetros de seguimiento de los enlaces y ayuda a revisar el dominio de destino antes de abrirlos.",
    authors: [{ name: "Demo", id: 0n }],
    settings,
    start() {
        addContextMenuPatch("message", children => {
            children.push({
                label: "Copiar enlace limpio",
                action: () => this.copyCleanLink()
            });
        });
    },
    copyCleanLink() {
        const url = "https://example.com/?utm_source=discord";
        const clean = cleanUrl(url);
        if (settings.store.copyToClipboard) navigator.clipboard.writeText(clean);
        if (settings.store.showDomain) {
            showToast({ message: new URL(clean).hostname });
        }
    }
});`
    }
];
