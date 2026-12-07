import { useRef, useState } from "react";
import {
    Database,
    Download,
    HardDrive,
    Heart,
    History,
    Home,
    LayoutGrid,
    PanelLeftClose,
    PanelLeftOpen,
    ShieldCheck,
    Upload,
    UploadCloud,
    X
} from "lucide-react";
import type { Route } from "../../types";
import { useLibrary } from "../../state/LibraryContext";
import { useToast } from "../../state/ToastContext";
import { Logo } from "../brand/Logo";
import { formatBytes, cn } from "../../lib/utils";
import { ProgressBar } from "../ui/ProgressBar";

interface SidebarProps {
    collapsed: boolean;
    onToggleCollapsed: () => void;
    mobileOpen: boolean;
    onCloseMobile: () => void;
    route: Route;
    onNavigate: (route: Route) => void;
}

const MAIN_ITEMS = [
    { id: "home", label: "Inicio", icon: Home, route: { name: "home" } as Route },
    {
        id: "library",
        label: "Todos los archivos",
        icon: LayoutGrid,
        route: { name: "library" } as Route
    },
    {
        id: "favorites",
        label: "Favoritos",
        icon: Heart,
        route: { name: "favorites" } as Route
    }
];

const TOOL_ITEMS = [
    {
        id: "upload",
        label: "Cargar archivo",
        icon: UploadCloud,
        route: { name: "upload" } as Route
    },
    {
        id: "history",
        label: "Historial",
        icon: History,
        route: { name: "history" } as Route
    }
];

function isActive(item: string, route: Route): boolean {
    switch (item) {
        case "home":
            return route.name === "home";
        case "library":
            return (
                route.name === "library" ||
                route.name === "plugin" ||
                route.name === "folder"
            );
        case "favorites":
            return route.name === "favorites";
        case "upload":
            return route.name === "upload";
        case "history":
            return route.name === "history";
        default:
            return false;
    }
}

export function Sidebar({
    collapsed,
    onToggleCollapsed,
    mobileOpen,
    onCloseMobile,
    route,
    onNavigate
}: SidebarProps) {
    const {
        plugins,
        history,
        storageUsage,
        setQuery,
        exportBackup,
        importBackup
    } = useLibrary();
    const toast = useToast();
    const importInputRef = useRef<HTMLInputElement>(null);
    const [exporting, setExporting] = useState(false);
    const [importing, setImporting] = useState(false);

    const favorites = plugins.filter(plugin => plugin.favorite).length;
    const usagePercent =
        storageUsage && storageUsage.quota > 0
            ? (storageUsage.usage / storageUsage.quota) * 100
            : 0;

    const navigate = (target: Route) => {
        setQuery("");
        onNavigate(target);
        onCloseMobile();
    };

    const handleExport = async () => {
        if (exporting) return;
        setExporting(true);
        try {
            const ok = await exportBackup();
            if (ok) {
                toast.success(
                    "Copia de seguridad exportada",
                    "Se descargó un ZIP con plugins, imágenes e historial."
                );
            }
        } catch (error) {
            toast.error(
                "No se pudo exportar",
                error instanceof Error ? error.message : "Inténtalo de nuevo."
            );
        } finally {
            setExporting(false);
        }
    };

    const handleImport = async (file: File) => {
        if (importing) return;
        setImporting(true);
        try {
            const result = await importBackup(file);
            toast.success(
                "Copia importada",
                `${result.added} añadidos · ${result.skipped} omitidos · ${result.failed} fallidos.`
            );
            navigate({ name: "library" });
        } catch (error) {
            toast.error(
                "No se pudo importar",
                error instanceof Error ? error.message : "El ZIP no es válido."
            );
        } finally {
            setImporting(false);
            if (importInputRef.current) importInputRef.current.value = "";
        }
    };

    return (
        <aside
            className={cn(
                "sidebar",
                collapsed && "sidebar--collapsed",
                mobileOpen && "sidebar--mobile-open"
            )}
        >
            <div className="sidebar__top">
                <button
                    type="button"
                    className="sidebar__brand"
                    onClick={() => navigate({ name: "home" })}
                    aria-label="Ir al inicio"
                >
                    <Logo compact={collapsed} />
                </button>
                <button
                    type="button"
                    className="sidebar__collapse"
                    onClick={onToggleCollapsed}
                    aria-label={collapsed ? "Expandir barra lateral" : "Contraer barra lateral"}
                    title={collapsed ? "Expandir" : "Contraer"}
                >
                    {collapsed ? (
                        <PanelLeftOpen size={17} />
                    ) : (
                        <PanelLeftClose size={17} />
                    )}
                </button>
                <button
                    type="button"
                    className="sidebar__mobile-close"
                    onClick={onCloseMobile}
                    aria-label="Cerrar menú"
                >
                    <X size={19} />
                </button>
            </div>

            <nav className="sidebar__nav" aria-label="Navegación principal">
                <span className="sidebar__label">Biblioteca</span>
                {MAIN_ITEMS.map(item => {
                    const Icon = item.icon;
                    const active = isActive(item.id, route);
                    const count =
                        item.id === "library"
                            ? plugins.length
                            : item.id === "favorites"
                              ? favorites
                              : undefined;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            className={cn("nav-item", active && "nav-item--active")}
                            onClick={() => navigate(item.route)}
                            aria-current={active ? "page" : undefined}
                            title={collapsed ? item.label : undefined}
                        >
                            <span className="nav-item__icon">
                                <Icon size={18} strokeWidth={1.9} />
                            </span>
                            <span className="nav-item__label">{item.label}</span>
                            {count !== undefined ? (
                                <span className="nav-item__count">{count}</span>
                            ) : null}
                        </button>
                    );
                })}

                <span className="sidebar__label sidebar__label--spaced">Herramientas</span>
                {TOOL_ITEMS.map(item => {
                    const Icon = item.icon;
                    const active = isActive(item.id, route);
                    const count =
                        item.id === "history" ? history.length : undefined;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            className={cn("nav-item", active && "nav-item--active")}
                            onClick={() => navigate(item.route)}
                            aria-current={active ? "page" : undefined}
                            title={collapsed ? item.label : undefined}
                        >
                            <span className="nav-item__icon">
                                <Icon size={18} strokeWidth={1.9} />
                            </span>
                            <span className="nav-item__label">{item.label}</span>
                            {count !== undefined && count > 0 ? (
                                <span className="nav-item__count">{count}</span>
                            ) : null}
                        </button>
                    );
                })}
            </nav>

            <div className="sidebar__bottom">
                <div className="storage-card" title={collapsed ? "Almacenamiento local" : undefined}>
                    <div className="storage-card__head">
                        <span className="storage-card__icon">
                            <HardDrive size={15} />
                        </span>
                        <span className="storage-card__label">Almacenamiento</span>
                        <span className="storage-card__value">
                            {storageUsage ? formatBytes(storageUsage.usage) : "—"}
                        </span>
                    </div>
                    <ProgressBar
                        value={usagePercent}
                        compact
                        className="storage-card__bar"
                    />
                    <span className="storage-card__hint">
                        {storageUsage && storageUsage.quota > 0
                            ? `de ${formatBytes(storageUsage.quota)} disponibles`
                            : "IndexedDB local"}
                    </span>
                </div>

                <div className="sidebar__backup">
                    <button
                        type="button"
                        className="backup-btn"
                        onClick={handleExport}
                        disabled={exporting}
                        title={collapsed ? "Exportar copia de seguridad" : undefined}
                    >
                        <Download size={15} />
                        <span>{exporting ? "Exportando…" : "Exportar copia"}</span>
                    </button>
                    <button
                        type="button"
                        className="backup-btn"
                        onClick={() => importInputRef.current?.click()}
                        disabled={importing}
                        title={collapsed ? "Importar copia de seguridad" : undefined}
                    >
                        <Upload size={15} />
                        <span>{importing ? "Importando…" : "Importar copia"}</span>
                    </button>
                    <input
                        ref={importInputRef}
                        type="file"
                        accept=".zip,application/zip"
                        hidden
                        onChange={event => {
                            const file = event.target.files?.[0];
                            if (file) void handleImport(file);
                        }}
                    />
                </div>

                <div className="sidebar__foot">
                    <span className="status-dot" aria-hidden="true" />
                    <Database size={12} />
                    <span>100% local · IndexedDB</span>
                </div>
                <div className="sidebar__foot sidebar__foot--muted">
                    <ShieldCheck size={12} />
                    <span>Análisis estático, sin ejecución</span>
                </div>
            </div>
        </aside>
    );
}
