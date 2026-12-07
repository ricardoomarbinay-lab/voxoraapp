export function cn(...values: Array<string | false | null | undefined>): string {
    return values.filter(Boolean).join(" ");
}

export function uid(prefix = ""): string {
    const random =
        typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    return prefix ? `${prefix}_${random}` : random;
}

export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

export function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const value = bytes / 1024 ** index;
    return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatDate(value: string | Date): string {
    const date = typeof value === "string" ? new Date(value) : value;
    if (Number.isNaN(date.getTime())) return "Fecha desconocida";
    return new Intl.DateTimeFormat("es-ES", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    }).format(date);
}

export function formatDateTime(value: string | Date): string {
    const date = typeof value === "string" ? new Date(value) : value;
    if (Number.isNaN(date.getTime())) return "Fecha desconocida";
    return new Intl.DateTimeFormat("es-ES", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }).format(date);
}

export function formatRelative(value: string | Date): string {
    const date = typeof value === "string" ? new Date(value) : value;
    const diff = date.getTime() - Date.now();
    if (Number.isNaN(diff)) return "hace un tiempo";
    const abs = Math.abs(diff);
    const formatter = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
    if (abs < 60_000) return "ahora mismo";
    if (abs < 3_600_000) return formatter.format(Math.round(diff / 60_000), "minute");
    if (abs < 86_400_000) return formatter.format(Math.round(diff / 3_600_000), "hour");
    if (abs < 2_592_000_000) return formatter.format(Math.round(diff / 86_400_000), "day");
    return formatDate(date);
}

export function isRecent(value: string | Date, days = 7): boolean {
    const date = typeof value === "string" ? new Date(value) : value;
    return Date.now() - date.getTime() < days * 86_400_000;
}

export function stripAccents(value: string): string {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function normalize(value: string): string {
    return stripAccents(value).toLowerCase();
}

export function truncate(value: string, max: number): string {
    if (value.length <= max) return value;
    return `${value.slice(0, max - 1).trimEnd()}…`;
}

export function extensionOf(name: string): string {
    const match = /\.([a-z0-9]+)$/i.exec(name);
    return match ? match[1].toLowerCase() : "";
}

export const SUPPORTED_EXTENSIONS = [
    "js",
    "jsx",
    "mjs",
    "cjs",
    "ts",
    "tsx",
    "md",
    "txt",
    "json",
    "yml",
    "yaml",
    "css"
] as const;

export const MAX_FILE_SIZE = 10 * 1024 * 1024;
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
export const MAX_ANALYSIS_CHARS = 600_000;

export function isSupportedFile(name: string): boolean {
    return (SUPPORTED_EXTENSIONS as readonly string[]).includes(extensionOf(name));
}

export function isImageFile(file: File): boolean {
    return file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(file.name);
}

export function fileTypeLabel(fileType: string): string {
    switch (fileType) {
        case "vencord-plugin":
            return "Plugin de Vencord";
        case "javascript":
            return "JavaScript";
        case "documentation":
            return "Documentación";
        case "configuration":
            return "Configuración";
        default:
            return "Desconocido";
    }
}

export function safeFileName(name: string): string {
    return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim() || "archivo";
}

export function safeZipPath(path: string): string {
    const normalized = path.replace(/\\/g, "/").replace(/^\/+/, "");
    const parts = normalized
        .split("/")
        .filter(part => part && part !== "." && part !== "..")
        .map(safeFileName);
    return parts.join("/") || "archivo";
}

export function uniqueZipPath(path: string, used: Set<string>): string {
    if (!used.has(path.toLowerCase())) {
        used.add(path.toLowerCase());
        return path;
    }
    const slash = path.lastIndexOf("/");
    const folder = slash >= 0 ? path.slice(0, slash + 1) : "";
    const base = slash >= 0 ? path.slice(slash + 1) : path;
    const dot = base.lastIndexOf(".");
    const stem = dot > 0 ? base.slice(0, dot) : base;
    const ext = dot > 0 ? base.slice(dot) : "";
    let counter = 2;
    let candidate = `${folder}${stem} (${counter})${ext}`;
    while (used.has(candidate.toLowerCase())) {
        counter++;
        candidate = `${folder}${stem} (${counter})${ext}`;
    }
    used.add(candidate.toLowerCase());
    return candidate;
}

export async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
    if (typeof crypto !== "undefined" && crypto.subtle) {
        try {
            const digest = await crypto.subtle.digest("SHA-256", buffer);
            return Array.from(new Uint8Array(digest))
                .map(byte => byte.toString(16).padStart(2, "0"))
                .join("");
        } catch {
            // Algunos contextos no seguros bloquean SubtleCrypto; se usa FNV-1a.
        }
    }
    const bytes = new Uint8Array(buffer);
    let first = 0x811c9dc5;
    let second = 0x01000193;
    for (let index = 0; index < bytes.length; index++) {
        first ^= bytes[index];
        first = Math.imul(first, 0x01000193) >>> 0;
        second ^= bytes[index] + index;
        second = Math.imul(second, 0x85ebca6b) >>> 0;
    }
    return `fnv1a-${first.toString(16).padStart(8, "0")}${second
        .toString(16)
        .padStart(8, "0")}`;
}

export function downloadBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = safeFileName(fileName);
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_500);
}

export function yieldToUi(): Promise<void> {
    return new Promise(resolve => {
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => resolve());
        } else {
            setTimeout(resolve, 0);
        }
    });
}

export function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export function filePathOf(file: File): string {
    const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
    return relative && relative.length > 0 ? relative : file.name;
}

export function mimeForExtension(extension: string): string {
    switch (extension) {
        case "js":
        case "mjs":
        case "cjs":
            return "text/javascript";
        case "ts":
            return "text/typescript";
        case "tsx":
            return "text/tsx";
        case "jsx":
            return "text/jsx";
        case "json":
            return "application/json";
        case "md":
            return "text/markdown";
        case "css":
            return "text/css";
        case "yml":
        case "yaml":
            return "text/yaml";
        default:
            return "text/plain";
    }
}

export function plural(count: number, singular: string, pluralForm: string): string {
    return count === 1 ? singular : pluralForm;
}
