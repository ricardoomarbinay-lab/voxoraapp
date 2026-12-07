import { filePathOf } from "./utils";

export interface FileWithPath {
    file: File;
    path: string;
}

async function readDirectory(
    entry: FileSystemDirectoryEntry,
    output: FileWithPath[]
): Promise<void> {
    const reader = entry.createReader();
    let batch: FileSystemEntry[] = [];
    do {
        batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
            reader.readEntries(resolve, reject)
        );
        for (const child of batch) {
            await readEntry(child, output);
        }
    } while (batch.length > 0);
}

async function readEntry(
    entry: FileSystemEntry,
    output: FileWithPath[]
): Promise<void> {
    if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) =>
            (entry as FileSystemFileEntry).file(resolve, reject)
        );
        output.push({
            file,
            path: entry.fullPath.replace(/^\/+/, "") || file.name
        });
        return;
    }
    if (entry.isDirectory) {
        await readDirectory(entry as FileSystemDirectoryEntry, output);
    }
}

export async function filesFromDataTransfer(
    dataTransfer: DataTransfer
): Promise<FileWithPath[]> {
    const items = Array.from(dataTransfer.items ?? []);
    const entries: FileSystemEntry[] = [];
    for (const item of items) {
        if (item.kind !== "file") continue;
        const getEntry = (item as DataTransferItem & {
            webkitGetAsEntry?: () => FileSystemEntry | null;
        }).webkitGetAsEntry;
        const entry = getEntry?.call(item);
        if (entry) entries.push(entry);
    }

    if (entries.length === 0) {
        return Array.from(dataTransfer.files).map(file => ({
            file,
            path: filePathOf(file)
        }));
    }

    const output: FileWithPath[] = [];
    for (const entry of entries) {
        await readEntry(entry, output);
    }
    if (output.length === 0) {
        return Array.from(dataTransfer.files).map(file => ({
            file,
            path: filePathOf(file)
        }));
    }
    return output;
}

export function filesFromInputList(files: FileList | File[]): FileWithPath[] {
    return Array.from(files).map(file => ({
        file,
        path: filePathOf(file)
    }));
}
