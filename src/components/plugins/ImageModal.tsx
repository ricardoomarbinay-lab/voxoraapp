import { useEffect, useRef, useState, type FormEvent } from "react";
import { ImagePlus, Link2, UploadCloud } from "lucide-react";
import type { PluginRecord } from "../../types";
import { useLibrary } from "../../state/LibraryContext";
import { useToast } from "../../state/ToastContext";
import { useObjectUrl } from "../../hooks/useMedia";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";

export function ImageModal({
    open,
    plugin,
    onClose
}: {
    open: boolean;
    plugin: PluginRecord | null;
    onClose: () => void;
}) {
    const { addImage } = useLibrary();
    const toast = useToast();
    const [tab, setTab] = useState<"file" | "url">("file");
    const [file, setFile] = useState<File | null>(null);
    const [url, setUrl] = useState("");
    const [caption, setCaption] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const preview = useObjectUrl(file);

    useEffect(() => {
        if (!open) return;
        setTab("file");
        setFile(null);
        setUrl("");
        setCaption("");
        setError(null);
        setLoading(false);
    }, [open]);

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (!plugin) return;
        if (tab === "file" && !file) {
            setError("Selecciona una imagen.");
            return;
        }
        if (tab === "url" && !url.trim()) {
            setError("Introduce una URL de imagen.");
            return;
        }
        setLoading(true);
        setError(null);
        const result = await addImage(plugin.id, {
            file: tab === "file" ? file ?? undefined : undefined,
            url: tab === "url" ? url.trim() : undefined,
            caption
        });
        setLoading(false);
        if (result.error) {
            setError(result.error);
            return;
        }
        if (result.warning) {
            toast.warning("Imagen guardada como enlace", result.warning);
        } else {
            toast.success(
                "Imagen añadida",
                "La galería se guardó en la base de datos local."
            );
        }
        onClose();
    };

    return (
        <Modal
            open={open}
            onClose={onClose}
            title="Añadir imagen de referencia"
            subtitle="Usa capturas reales del plugin en funcionamiento. No se generan imágenes falsas."
            icon={<ImagePlus size={19} />}
            size="md"
            footer={
                <>
                    <Button variant="ghost" onClick={onClose} disabled={loading}>
                        Cancelar
                    </Button>
                    <Button
                        variant="primary"
                        icon={<ImagePlus size={16} />}
                        onClick={() => {
                            const form = document.getElementById(
                                "add-image-form"
                            ) as HTMLFormElement | null;
                            form?.requestSubmit();
                        }}
                        loading={loading}
                    >
                        Añadir imagen
                    </Button>
                </>
            }
        >
            <form id="add-image-form" className="image-form" onSubmit={handleSubmit}>
                <div className="tabs" role="tablist" aria-label="Origen de la imagen">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "file"}
                        className={cn("tab", tab === "file" && "tab--active")}
                        onClick={() => setTab("file")}
                    >
                        <UploadCloud size={15} />
                        Subir archivo
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "url"}
                        className={cn("tab", tab === "url" && "tab--active")}
                        onClick={() => setTab("url")}
                    >
                        <Link2 size={15} />
                        Desde URL
                    </button>
                </div>

                {tab === "file" ? (
                    <div className="image-form__drop">
                        {preview ? (
                            <img src={preview} alt="Vista previa" />
                        ) : (
                            <span className="image-form__placeholder">
                                <ImagePlus size={28} />
                                <strong>Selecciona una captura</strong>
                                <span>PNG, JPG, WebP, GIF, AVIF o SVG · máx. 10 MB</span>
                            </span>
                        )}
                        <div className="image-form__drop-actions">
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => fileInputRef.current?.click()}
                            >
                                {file ? "Cambiar imagen" : "Elegir archivo"}
                            </Button>
                            {file ? (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setFile(null)}
                                >
                                    Quitar
                                </Button>
                            ) : null}
                        </div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={event => {
                                const selected = event.target.files?.[0] ?? null;
                                setFile(selected);
                                setError(null);
                            }}
                        />
                    </div>
                ) : (
                    <label className="field">
                        <span>URL de la imagen</span>
                        <input
                            data-autofocus
                            type="url"
                            value={url}
                            onChange={event => setUrl(event.target.value)}
                            placeholder="https://ejemplo.com/captura.png"
                        />
                        <small>
                            Se intentará descargar y guardar localmente. Si el servidor
                            bloquea CORS, se conservará como enlace remoto.
                        </small>
                    </label>
                )}

                <label className="field">
                    <span>Descripción (opcional)</span>
                    <input
                        type="text"
                        value={caption}
                        onChange={event => setCaption(event.target.value)}
                        placeholder="Ej.: Ajustes del plugin en Discord"
                        maxLength={160}
                    />
                </label>

                {error ? <p className="form-error">{error}</p> : null}
            </form>
        </Modal>
    );
}
