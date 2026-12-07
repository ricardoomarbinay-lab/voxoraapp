import { useEffect, useState, type FormEvent } from "react";
import {
    Loader2,
    Pencil,
    Save,
    Sparkles,
    Wand2
} from "lucide-react";
import type { PluginRecord } from "../../types";
import { useLibrary } from "../../state/LibraryContext";
import { useToast } from "../../state/ToastContext";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";

type GeneratedSource = "analysis" | "manual" | "ai" | "local";

function sourceLabel(source: GeneratedSource, model?: string): string {
    if (source === "ai") return model ? `Descripción generada con IA · ${model}` : "Descripción generada con IA";
    if (source === "local") return "Descripción local generada desde el análisis estático";
    if (source === "analysis") return "Generada por el análisis estático del archivo";
    return "Descripción escrita o revisada manualmente";
}

export function EditPluginModal({
    open,
    plugin,
    onClose
}: {
    open: boolean;
    plugin: PluginRecord | null;
    onClose: () => void;
}) {
    const { updatePluginInfo, generatePluginDescription } = useLibrary();
    const toast = useToast();
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [features, setFeatures] = useState("");
    const [problem, setProblem] = useState("");
    const [usage, setUsage] = useState("");
    const [keywords, setKeywords] = useState("");
    const [source, setSource] = useState<GeneratedSource>("manual");
    const [model, setModel] = useState<string | undefined>(undefined);
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!open || !plugin) return;
        setName(plugin.name);
        setDescription(plugin.description || plugin.analysis.summary);
        setFeatures(plugin.analysis.features.join("\n"));
        setProblem(plugin.analysis.problem);
        setUsage(plugin.analysis.usage);
        setKeywords(plugin.analysis.keywords.join(", "));
        setSource(plugin.descriptionSource ?? "analysis");
        setModel(plugin.aiModel);
        setError(null);
        setGenerating(false);
        setSaving(false);
    }, [open, plugin]);

    const handleGenerate = async () => {
        if (!plugin) return;
        setGenerating(true);
        setError(null);
        const result = await generatePluginDescription(plugin.id);
        setGenerating(false);
        if (!result.ok || !result.plugin) {
            const message = result.error ?? "No se pudo generar la descripción.";
            setError(message);
            toast.error("No se pudo generar la descripción", message);
            return;
        }
        const updated = result.plugin;
        setDescription(updated.description);
        setFeatures(updated.analysis.features.join("\n"));
        setProblem(updated.analysis.problem);
        setUsage(updated.analysis.usage);
        setKeywords(updated.analysis.keywords.join(", "));
        setSource("local");
        setModel(undefined);
        toast.success(
            "Ficha redactada",
            "Basada solo en el análisis estático. Revisa el texto y guarda los cambios que quieras conservar."
        );
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (!plugin) return;
        if (!name.trim()) {
            setError("El nombre no puede estar vacío.");
            return;
        }
        setSaving(true);
        setError(null);
        const updated = await updatePluginInfo(plugin.id, {
            name,
            description,
            category: plugin.category,
            features: features.split("\n"),
            problem,
            usage,
            keywords: keywords.split(/[,\n]/),
            descriptionSource: source,
            aiModel: model
        });
        setSaving(false);
        if (!updated) {
            setError("No se pudo guardar la ficha. Inténtalo de nuevo.");
            return;
        }
        toast.success("Ficha actualizada", "El archivo original no se ha modificado.");
        onClose();
    };

    const busy = saving || generating !== null;

    return (
        <Modal
            open={open}
            onClose={onClose}
            title="Editar información"
            subtitle="Los cambios afectan a la ficha, nunca al archivo original."
            icon={<Pencil size={19} />}
            size="lg"
            footer={
                <>
                    <Button variant="ghost" onClick={onClose} disabled={busy}>
                        Cancelar
                    </Button>
                    <Button
                        variant="primary"
                        icon={<Save size={16} />}
                        onClick={() => {
                            const form = document.getElementById(
                                "edit-plugin-form"
                            ) as HTMLFormElement | null;
                            form?.requestSubmit();
                        }}
                        loading={saving}
                        disabled={generating !== null}
                    >
                        Guardar cambios
                    </Button>
                </>
            }
        >
            <form id="edit-plugin-form" className="form-grid" onSubmit={handleSubmit}>
                <div className="ai-generate-bar field--full">
                    <div className="ai-generate-bar__text">
                        <span className="ai-generate-bar__icon">
                            <Sparkles size={16} />
                        </span>
                        <div>
                            <strong>Descripción y viñetas</strong>
                            <small>{sourceLabel(source, model)}</small>
                        </div>
                    </div>
                    <div className="ai-generate-bar__actions">
                        <Button
                            variant="secondary"
                            size="sm"
                            icon={
                                generating ? (
                                    <Loader2 size={14} className="spin" />
                                ) : (
                                    <Wand2 size={14} />
                                )
                            }
                            onClick={handleGenerate}
                            disabled={busy}
                            title="Redacta la ficha usando solo el análisis estático"
                        >
                            Redactar de nuevo
                        </Button>
                    </div>
                </div>

                <label className="field field--full">
                    <span>Nombre visible</span>
                    <input
                        data-autofocus
                        type="text"
                        value={name}
                        onChange={event => setName(event.target.value)}
                        maxLength={120}
                        required
                    />
                </label>

                <label className="field field--full">
                    <span>Descripción breve</span>
                    <textarea
                        rows={3}
                        value={description}
                        onChange={event => {
                            setDescription(event.target.value);
                            setSource("manual");
                            setModel(undefined);
                        }}
                        maxLength={1200}
                    />
                    <small>{description.length}/1200 caracteres</small>
                </label>

                <label className="field">
                    <span>Palabras clave</span>
                    <input
                        type="text"
                        value={keywords}
                        onChange={event => setKeywords(event.target.value)}
                        placeholder="mensajes, privacidad, comandos"
                    />
                    <small>Separadas por comas.</small>
                </label>

                <label className="field">
                    <span>Funcionalidades</span>
                    <textarea
                        rows={5}
                        value={features}
                        onChange={event => setFeatures(event.target.value)}
                        placeholder="Una funcionalidad por línea"
                    />
                    <small>Una por línea. Se muestran como viñetas en la ficha.</small>
                </label>

                <label className="field field--full">
                    <span>Qué problema soluciona</span>
                    <textarea
                        rows={3}
                        value={problem}
                        onChange={event => setProblem(event.target.value)}
                    />
                </label>

                <label className="field field--full">
                    <span>Cómo se utiliza</span>
                    <textarea
                        rows={3}
                        value={usage}
                        onChange={event => setUsage(event.target.value)}
                    />
                </label>

                {error ? <p className="form-error field--full">{error}</p> : null}
                <p className="form-note field--full">
                    El nombre del archivo, su contenido y la huella de integridad no se
                    modifican desde este formulario. Usa «Reemplazar archivo» si quieres
                    cambiar el plugin en sí. La ficha se redacta con el análisis
                    estático: ningún archivo se envía a un servicio externo.
                </p>
            </form>
        </Modal>
    );
}
