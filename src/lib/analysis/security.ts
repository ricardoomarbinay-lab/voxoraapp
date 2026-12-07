import type { SecurityWarning } from "../../types";

function add(
    list: SecurityWarning[],
    level: SecurityWarning["level"],
    title: string,
    detail: string
): void {
    if (list.some(warning => warning.title === title)) return;
    list.push({ level, title, detail });
}

export function scanSecurity(text: string): SecurityWarning[] {
    const warnings: SecurityWarning[] = [];
    if (!text) return warnings;

    if (/\beval\s*\(/.test(text) || /\bnew\s+Function\s*\(/.test(text)) {
        add(
            warnings,
            "warn",
            "Ejecución dinámica de código",
            "El archivo usa eval() o new Function(). Puede ejecutar cadenas como código; revisa su origen antes de usarlo."
        );
    }

    if (/discord(?:app)?\.com\/api\/webhooks\//i.test(text)) {
        add(
            warnings,
            "danger",
            "Webhook de Discord detectado",
            "El código contiene una URL de webhook. Comprueba el destino y los permisos antes de activar el plugin."
        );
    }

    if (/mfa\.[\w-]{60,}/.test(text) || /[A-Za-z0-9_-]{24,}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{25,}/.test(text)) {
        add(
            warnings,
            "danger",
            "Posible credencial incrustada",
            "Se detectó una cadena con forma de token de Discord. No compartas ni publiques este archivo sin revisarlo."
        );
    }

    if (/document\s*\.\s*cookie/.test(text)) {
        add(
            warnings,
            "warn",
            "Acceso a cookies del documento",
            "El código lee o escribe document.cookie, lo que puede exponer datos de sesión del cliente."
        );
    }

    if (/\b(localStorage|sessionStorage)\b/.test(text)) {
        add(
            warnings,
            "info",
            "Uso de almacenamiento del navegador",
            "El plugin guarda o lee datos en localStorage/sessionStorage. Es habitual, pero conviene saberlo."
        );
    }

    if (
        /\brequire\s*\(\s*['"](?:node:)?(?:fs|child_process|os|path)['"]\s*\)/.test(text) ||
        /\bfrom\s*['"](?:node:)?(?:fs|child_process|os)['"]/.test(text) ||
        /\bchild_process\b/.test(text)
    ) {
        add(
            warnings,
            "warn",
            "Acceso al sistema de archivos o procesos",
            "El archivo referencia módulos de Node (fs, child_process u os). En Vencord se ejecuta dentro de Electron, así que revisa qué hace con ellos."
        );
    }

    if (/\bprocess\s*\.\s*env\b/.test(text)) {
        add(
            warnings,
            "info",
            "Lectura de variables de entorno",
            "El código accede a process.env, que puede contener rutas o credenciales del sistema."
        );
    }

    if (/\b(fetch|XMLHttpRequest|WebSocket)\b/.test(text)) {
        add(
            warnings,
            "info",
            "Comunicación de red",
            "El plugin realiza peticiones de red. El análisis no puede verificar qué datos envía ni a qué servidor."
        );
    }

    if (/\batob\s*\(/.test(text)) {
        add(
            warnings,
            "info",
            "Decodificación Base64",
            "Se usa atob() para decodificar cadenas. A veces se emplea para ocultar URLs o cargas útiles; revisa el contexto."
        );
    }

    const longBase64 = /['"`][A-Za-z0-9+/]{180,}={0,2}['"`]/.test(text);
    const hexEscapes = (text.match(/\\x[0-9a-fA-F]{2}/g) ?? []).length;
    const obfuscatedNames = (text.match(/_0x[0-9a-fA-F]{4,}/g) ?? []).length;
    if (longBase64 || hexEscapes > 20 || obfuscatedNames > 3) {
        add(
            warnings,
            "warn",
            "Posible código ofuscado",
            "El archivo contiene cadenas largas codificadas o nombres ofuscados. Dificulta la revisión manual del plugin."
        );
    }

    if (/\bnavigator\s*\.\s*clipboard\b/.test(text)) {
        add(
            warnings,
            "info",
            "Acceso al portapapeles",
            "El plugin puede leer o escribir en el portapapeles del sistema."
        );
    }

    if (/\b(innerHTML|outerHTML|insertAdjacentHTML)\b/.test(text)) {
        add(
            warnings,
            "info",
            "Manipulación directa del DOM",
            "El plugin inyecta o modifica HTML. Comprueba que no introduzca contenido no confiable."
        );
    }

    const domains = new Set<string>();
    const urlPattern = /https?:\/\/([a-z0-9.-]+\.[a-z]{2,})(?::\d+)?/gi;
    let match: RegExpExecArray | null;
    while ((match = urlPattern.exec(text)) !== null) {
        const domain = match[1].toLowerCase();
        if (
            domain === "discord.com" ||
            domain === "discordapp.com" ||
            domain === "discord.gg" ||
            domain === "localhost" ||
            domain.endsWith(".discord.com")
        ) {
            continue;
        }
        domains.add(domain);
        if (domains.size >= 5) break;
    }
    if (domains.size > 0) {
        add(
            warnings,
            "info",
            "Dominios externos referenciados",
            `El código menciona: ${[...domains].join(", ")}. El análisis no comprueba si esas URLs están activas o son seguras.`
        );
    }

    return warnings.slice(0, 8);
}
