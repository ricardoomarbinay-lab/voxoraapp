/**
 * Escáner estático y seguro de JavaScript.
 * No evalúa ni ejecuta el contenido analizado: solo recorre texto,
 * respetando cadenas, plantillas, comentarios y expresiones regulares.
 */

export interface ValueSpan {
    start: number;
    end: number;
}

export interface TopLevelEntry {
    key: string;
    valueStart: number;
    valueEnd: number;
    raw: string;
}

export interface CallObject {
    callStart: number;
    openBrace: number;
    closeBrace: number;
    body: string;
}

function isIdentifierStart(char: string | undefined): boolean {
    return !!char && /[A-Za-z_$]/.test(char);
}

function isIdentifierPart(char: string | undefined): boolean {
    return !!char && /[A-Za-z0-9_$]/.test(char);
}

export function skipWhitespace(text: string, index: number): number {
    let i = index;
    while (i < text.length && /\s/.test(text[i])) i++;
    return i;
}

export function skipString(text: string, start: number): number {
    const quote = text[start];
    let i = start + 1;
    while (i < text.length) {
        const char = text[i];
        if (char === "\\") {
            i += 2;
            continue;
        }
        if (quote === "`" && char === "$" && text[i + 1] === "{") {
            const end = findMatching(text, i + 1);
            if (end === -1) return text.length;
            i = end;
            continue;
        }
        if (char === quote) return i + 1;
        i++;
    }
    return text.length;
}

function skipLineComment(text: string, start: number): number {
    const end = text.indexOf("\n", start + 2);
    return end === -1 ? text.length : end + 1;
}

function skipBlockComment(text: string, start: number): number {
    const end = text.indexOf("*/", start + 2);
    return end === -1 ? text.length : end + 2;
}

function previousSignificant(text: string, index: number): { char: string; word: string } {
    let i = index - 1;
    while (i >= 0 && /\s/.test(text[i])) i--;
    if (i < 0) return { char: "", word: "" };
    const char = text[i];
    if (isIdentifierPart(char)) {
        let j = i;
        while (j >= 0 && isIdentifierPart(text[j])) j--;
        return { char, word: text.slice(j + 1, i + 1) };
    }
    return { char, word: "" };
}

export function canStartRegex(text: string, index: number): boolean {
    const { char, word } = previousSignificant(text, index);
    if (!char) return true;
    if ("([{=,:;!&|?+-*%^~<>".includes(char)) return true;
    if ([")", "]", "}", "'", '"', "`"].includes(char)) return false;
    return [
        "return",
        "typeof",
        "instanceof",
        "case",
        "delete",
        "void",
        "new",
        "in",
        "of",
        "yield",
        "await",
        "do",
        "else"
    ].includes(word);
}

export function skipRegex(text: string, start: number): number {
    let i = start + 1;
    let inClass = false;
    while (i < text.length) {
        const char = text[i];
        if (char === "\\") {
            i += 2;
            continue;
        }
        if (char === "[") inClass = true;
        else if (char === "]") inClass = false;
        else if (char === "/" && !inClass) {
            i++;
            while (i < text.length && /[a-z]/i.test(text[i])) i++;
            return i;
        } else if (char === "\n") {
            return i;
        }
        i++;
    }
    return text.length;
}

export function skipNonCode(text: string, index: number): number | null {
    const char = text[index];
    if (char === '"' || char === "'" || char === "`") return skipString(text, index);
    if (char === "/" && text[index + 1] === "/") return skipLineComment(text, index);
    if (char === "/" && text[index + 1] === "*") return skipBlockComment(text, index);
    if (char === "/" && canStartRegex(text, index)) return skipRegex(text, index);
    return null;
}

/** Devuelve el índice justo después del cierre del bloque abierto en openIndex. */
export function findMatching(text: string, openIndex: number): number {
    const open = text[openIndex];
    const close = open === "{" ? "}" : open === "[" ? "]" : open === "(" ? ")" : "";
    if (!close) return -1;
    let depth = 0;
    let i = openIndex;
    while (i < text.length) {
        const skipped = skipNonCode(text, i);
        if (skipped !== null) {
            i = skipped;
            continue;
        }
        const char = text[i];
        if (char === open) depth++;
        else if (char === close) {
            depth--;
            if (depth === 0) return i + 1;
        }
        i++;
    }
    return -1;
}

function findValueEnd(text: string, start: number): number {
    let i = start;
    let depth = 0;
    while (i < text.length) {
        const skipped = skipNonCode(text, i);
        if (skipped !== null) {
            i = skipped;
            continue;
        }
        const char = text[i];
        if (char === "{" || char === "[" || char === "(") depth++;
        else if (char === "}" || char === "]" || char === ")") {
            if (depth === 0) return i;
            depth--;
        } else if (char === "," && depth === 0) {
            return i;
        }
        i++;
    }
    return text.length;
}

export function findTopLevelEntries(body: string): TopLevelEntry[] {
    const entries: TopLevelEntry[] = [];
    let i = 0;
    while (i < body.length) {
        const skipped = skipNonCode(body, i);
        if (skipped !== null) {
            i = skipped;
            continue;
        }
        const char = body[i];
        if (/\s/.test(char) || char === ",") {
            i++;
            continue;
        }

        let key = "";
        let cursor = i;
        if (char === '"' || char === "'") {
            const stringValue = readStringAt(body, i);
            if (!stringValue) {
                i++;
                continue;
            }
            key = stringValue.value;
            cursor = stringValue.end;
        } else if (isIdentifierStart(char)) {
            let j = i;
            while (j < body.length && isIdentifierPart(body[j])) j++;
            key = body.slice(i, j);
            cursor = j;
        } else {
            i++;
            continue;
        }

        cursor = skipWhitespace(body, cursor);
        if (body[cursor] !== ":") {
            i = Math.max(cursor, i + 1);
            continue;
        }
        const valueStart = skipWhitespace(body, cursor + 1);
        const valueEnd = findValueEnd(body, valueStart);
        entries.push({
            key,
            valueStart,
            valueEnd,
            raw: body.slice(valueStart, valueEnd).trim()
        });
        i = valueEnd + 1;
    }
    return entries;
}

export function entriesToMap(entries: TopLevelEntry[]): Map<string, TopLevelEntry> {
    const map = new Map<string, TopLevelEntry>();
    for (const entry of entries) map.set(entry.key, entry);
    return map;
}

export interface ReadStringResult {
    value: string;
    end: number;
    dynamic: boolean;
}

function decodeEscapes(value: string): string {
    return value.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|n|r|t|b|f|v|0|\\|'|"|`)/g, match => {
        const body = match.slice(1);
        if (body.startsWith("u{")) return String.fromCodePoint(parseInt(body.slice(2, -1), 16));
        if (body.startsWith("u")) return String.fromCharCode(parseInt(body.slice(1), 16));
        if (body.startsWith("x")) return String.fromCharCode(parseInt(body.slice(1), 16));
        const map: Record<string, string> = {
            n: "\n",
            r: "\r",
            t: "\t",
            b: "\b",
            f: "\f",
            v: "\v",
            "0": "\0",
            "\\": "\\",
            "'": "'",
            '"': '"',
            "`": "`"
        };
        return map[body] ?? match;
    });
}

export function readStringAt(text: string, index: number): ReadStringResult | null {
    const start = skipWhitespace(text, index);
    const quote = text[start];
    if (quote !== '"' && quote !== "'" && quote !== "`") return null;
    let i = start + 1;
    let raw = "";
    let dynamic = false;
    while (i < text.length) {
        const char = text[i];
        if (char === "\\") {
            raw += text.slice(i, i + 2);
            i += 2;
            continue;
        }
        if (quote === "`" && char === "$" && text[i + 1] === "{") {
            dynamic = true;
            const end = findMatching(text, i + 1);
            raw += text.slice(i, end === -1 ? text.length : end);
            i = end === -1 ? text.length : end;
            continue;
        }
        if (char === quote) {
            return {
                value: decodeEscapes(raw).replace(/\r\n/g, "\n").trim(),
                end: i + 1,
                dynamic
            };
        }
        raw += char;
        i++;
    }
    return { value: decodeEscapes(raw).trim(), end: text.length, dynamic };
}

export function readPropertyString(
    body: string,
    key: string,
    entries?: TopLevelEntry[]
): string | undefined {
    const entry = (entries ?? findTopLevelEntries(body)).find(item => item.key === key);
    if (!entry) return undefined;
    const result = readStringAt(body, entry.valueStart);
    if (!result || result.dynamic) return undefined;
    return result.value;
}

export function findCallObjects(text: string, callee: string): CallObject[] {
    const results: CallObject[] = [];
    let i = 0;
    while (i < text.length) {
        const skipped = skipNonCode(text, i);
        if (skipped !== null) {
            i = skipped;
            continue;
        }
        if (!isIdentifierStart(text[i])) {
            i++;
            continue;
        }
        let j = i;
        while (j < text.length && isIdentifierPart(text[j])) j++;
        const identifier = text.slice(i, j);
        if (identifier !== callee) {
            i = j;
            continue;
        }
        let cursor = skipWhitespace(text, j);
        if (text[cursor] !== "(") {
            i = j;
            continue;
        }
        cursor = skipWhitespace(text, cursor + 1);
        if (text[cursor] !== "{") {
            i = j;
            continue;
        }
        const end = findMatching(text, cursor);
        if (end === -1) {
            i = cursor + 1;
            continue;
        }
        results.push({
            callStart: i,
            openBrace: cursor,
            closeBrace: end,
            body: text.slice(cursor + 1, end - 1)
        });
        i = end;
    }
    return results;
}

export function splitTopLevel(text: string, delimiter = ","): string[] {
    const parts: string[] = [];
    let depth = 0;
    let start = 0;
    let i = 0;
    while (i < text.length) {
        const skipped = skipNonCode(text, i);
        if (skipped !== null) {
            i = skipped;
            continue;
        }
        const char = text[i];
        if (char === "{" || char === "[" || char === "(") depth++;
        else if (char === "}" || char === "]" || char === ")") depth--;
        else if (char === delimiter && depth === 0) {
            parts.push(text.slice(start, i).trim());
            start = i + 1;
        }
        i++;
    }
    const last = text.slice(start).trim();
    if (last) parts.push(last);
    return parts;
}

export function objectBodyFromRaw(raw: string): string | null {
    const trimmed = raw.trim();
    if (trimmed.startsWith("{")) {
        const end = findMatching(trimmed, 0);
        return end === -1 ? trimmed.slice(1) : trimmed.slice(1, end - 1);
    }
    return null;
}

export function arrayBodyFromRaw(raw: string): string | null {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[")) {
        const end = findMatching(trimmed, 0);
        return end === -1 ? trimmed.slice(1) : trimmed.slice(1, end - 1);
    }
    return null;
}

export function countOccurrences(text: string, needle: string): number {
    if (!needle) return 0;
    let count = 0;
    let index = 0;
    while ((index = text.indexOf(needle, index)) !== -1) {
        count++;
        index += needle.length;
    }
    return count;
}

export function readIdentifierAt(text: string, index: number): string | null {
    const start = skipWhitespace(text, index);
    if (!isIdentifierStart(text[start])) return null;
    let i = start + 1;
    while (i < text.length && isIdentifierPart(text[i])) i++;
    return text.slice(start, i);
}

export interface JSDocInfo {
    description: string;
    bullets: string[];
    tags: Record<string, string>;
    raw: string;
}

export function parseJSDoc(block: string): JSDocInfo {
    const inner = block
        .replace(/^\/\*\*?/, "")
        .replace(/\*\/$/, "")
        .split(/\r?\n/)
        .map(line => line.replace(/^\s*\*\s?/, "").trimEnd());
    const tags: Record<string, string> = {};
    const descriptionLines: string[] = [];
    const bullets: string[] = [];
    let currentTag: string | null = null;
    let paragraphStarted = false;

    for (const line of inner) {
        const trimmed = line.trim();
        const tagMatch = /^@([a-zA-Z]+)\s*(.*)$/.exec(trimmed);
        if (tagMatch) {
            currentTag = tagMatch[1].toLowerCase();
            tags[currentTag] = tagMatch[2].trim();
            paragraphStarted = true;
            continue;
        }
        if (currentTag && currentTag !== "description") {
            if (trimmed) tags[currentTag] = `${tags[currentTag] ?? ""} ${trimmed}`.trim();
            continue;
        }
        if (/^[-*•]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
            bullets.push(trimmed.replace(/^[-*•]\s+/, "").replace(/^\d+\.\s+/, "").trim());
            continue;
        }
        if (!trimmed) {
            if (descriptionLines.length > 0) paragraphStarted = true;
            continue;
        }
        if (currentTag === "description" || !paragraphStarted) {
            descriptionLines.push(trimmed);
        }
    }

    return {
        description: (tags.description || descriptionLines.join(" ")).replace(/\s+/g, " ").trim(),
        bullets,
        tags,
        raw: block
    };
}

export function findJSDocBefore(text: string, index: number): JSDocInfo | null {
    const prefix = text.slice(0, Math.max(0, index));
    const start = prefix.lastIndexOf("/**");
    if (start === -1) return null;
    const end = text.indexOf("*/", start + 3);
    if (end === -1 || end > index + 200) return null;
    return parseJSDoc(text.slice(start, end + 2));
}

export function findFirstJSDoc(text: string): JSDocInfo | null {
    const start = text.indexOf("/**");
    if (start === -1) return null;
    const end = text.indexOf("*/", start + 3);
    if (end === -1) return null;
    return parseJSDoc(text.slice(start, end + 2));
}

export function extractImports(text: string): string[] {
    const found = new Set<string>();
    const patterns = [
        /\bfrom\s*['"]([^'"]+)['"]/g,
        /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
        /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
        /\bimport\s*['"]([^'"]+)['"]/g
    ];
    for (const pattern of patterns) {
        let match: RegExpExecArray | null;
        while ((match = pattern.exec(text)) !== null) {
            if (match[1]) found.add(match[1]);
        }
    }
    return [...found];
}
