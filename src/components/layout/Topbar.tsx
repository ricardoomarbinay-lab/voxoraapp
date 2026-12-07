import { useEffect, useRef } from "react";
import {
    Database,
    Menu,
    Search,
    UploadCloud,
    X
} from "lucide-react";
import type { Route } from "../../types";
import { useLibrary } from "../../state/LibraryContext";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";

const TITLES: Record<Route["name"], string> = {
    home: "Panel",
    library: "Biblioteca",
    favorites: "Favoritos",
    upload: "Cargar archivo",
    history: "Historial",
    plugin: "Detalle del archivo",
    folder: "Producto"
};

export function Topbar({
    route,
    onNavigate,
    onOpenMobile
}: {
    route: Route;
    onNavigate: (route: Route) => void;
    onOpenMobile: () => void;
}) {
    const { query, setQuery, plugins } = useLibrary();
    const searchRef = useRef<HTMLInputElement>(null);
    const showCount =
        route.name === "home" ||
        route.name === "library" ||
        route.name === "favorites" ||
        route.name === "folder";

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
                event.preventDefault();
                searchRef.current?.focus();
                searchRef.current?.select();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);

    const handleQuery = (value: string) => {
        setQuery(value);
        if (
            value &&
            route.name !== "library" &&
            route.name !== "favorites" &&
            route.name !== "folder"
        ) {
            onNavigate({ name: "library" });
        }
    };

    const isMac =
        typeof navigator !== "undefined" &&
        /Mac|iPhone|iPad/.test(navigator.platform || "");

    return (
        <header className="topbar">
            <div className="topbar__left">
                <button
                    type="button"
                    className="topbar__menu"
                    onClick={onOpenMobile}
                    aria-label="Abrir menú"
                >
                    <Menu size={20} />
                </button>
                <div className="topbar__crumb">
                    <span className="topbar__eyebrow">Biblioteca personal</span>
                    <span className="topbar__title">{TITLES[route.name]}</span>
                </div>
                {showCount ? (
                    <span className="topbar__count">
                        {plugins.length}{" "}
                        {plugins.length === 1 ? "archivo" : "archivos"}
                    </span>
                ) : null}
            </div>

            <div className="topbar__search">
                <Search size={17} className="topbar__search-icon" aria-hidden="true" />
                <input
                    ref={searchRef}
                    type="search"
                    value={query}
                    onChange={event => handleQuery(event.target.value)}
                    placeholder="Buscar por nombre, función, carpeta o archivo…"
                    aria-label="Buscar en la biblioteca"
                />
                {query ? (
                    <button
                        type="button"
                        className="topbar__search-clear"
                        onClick={() => {
                            setQuery("");
                            searchRef.current?.focus();
                        }}
                        aria-label="Limpiar búsqueda"
                    >
                        <X size={15} />
                    </button>
                ) : (
                    <kbd className="topbar__kbd">{isMac ? "⌘ K" : "Ctrl K"}</kbd>
                )}
            </div>

            <div className="topbar__actions">
                <span className="local-pill" title="Los datos se guardan en tu navegador">
                    <Database size={13} />
                    <span className="status-dot" />
                    <span className="local-pill__text">Local</span>
                </span>
                <Button
                    variant="primary"
                    size="sm"
                    icon={<UploadCloud size={16} />}
                    onClick={() => onNavigate({ name: "upload" })}
                    className={cn(route.name === "upload" && "is-active-route")}
                >
                    Cargar archivo
                </Button>
            </div>
        </header>
    );
}
