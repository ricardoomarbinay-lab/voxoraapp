import { useEffect, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useHashRoute } from "./hooks/useHashRoute";
import { useLibrary } from "./state/LibraryContext";
import { Logo } from "./components/brand/Logo";
import { Sidebar } from "./components/layout/Sidebar";
import { Topbar } from "./components/layout/Topbar";
import { Button } from "./components/ui/Button";
import { HomeView } from "./views/HomeView";
import { LibraryView } from "./views/LibraryView";
import { ProductView } from "./views/ProductView";
import { HistoryView } from "./views/HistoryView";
import { UploadView } from "./views/UploadView";
import { PluginDetailView } from "./views/PluginDetailView";

const COLLAPSE_KEY = "plugins.sidebar.collapsed";

function readCollapsed(): boolean {
    try {
        return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
        return false;
    }
}

export default function App() {
    const { route, navigate, go } = useHashRoute();
    const { loading, error, reload } = useLibrary();
    const [collapsed, setCollapsed] = useState(readCollapsed);
    const [mobileOpen, setMobileOpen] = useState(false);

    useEffect(() => {
        try {
            localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
        } catch {
            // localStorage puede no estar disponible en modo privado.
        }
    }, [collapsed]);

    useEffect(() => {
        setMobileOpen(false);
        window.scrollTo({ top: 0, behavior: "auto" });
    }, [route.name, route.param]);

    useEffect(() => {
        const titles: Record<string, string> = {
            home: "Inicio",
            library: "Biblioteca",
            favorites: "Favoritos",
            upload: "Cargar archivo",
            history: "Historial",
            plugin: "Detalle",
            folder: "Producto"
        };
        document.title = `Plugins · ${titles[route.name] ?? "Biblioteca"}`;
    }, [route.name]);

    useEffect(() => {
        if (!mobileOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setMobileOpen(false);
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [mobileOpen]);

    const renderView = () => {
        switch (route.name) {
            case "home":
                return <HomeView onNavigate={go} />;
            case "library":
                return <LibraryView mode="all" onNavigate={go} />;
            case "favorites":
                return <LibraryView mode="favorites" onNavigate={go} />;
            case "folder":
                return <ProductView collectionId={route.param} onNavigate={go} />;
            case "upload":
                return <UploadView onNavigate={go} />;
            case "history":
                return <HistoryView onNavigate={go} />;
            case "plugin":
                return route.param ? (
                    <PluginDetailView pluginId={route.param} onNavigate={go} />
                ) : (
                    <LibraryView mode="all" onNavigate={go} />
                );
            default:
                return <HomeView onNavigate={go} />;
        }
    };

    return (
        <div
            className={`app-shell ${collapsed ? "app-shell--collapsed" : ""} ${
                mobileOpen ? "app-shell--mobile-open" : ""
            }`}
        >
            <Sidebar
                collapsed={collapsed}
                onToggleCollapsed={() => setCollapsed(value => !value)}
                mobileOpen={mobileOpen}
                onCloseMobile={() => setMobileOpen(false)}
                route={route}
                onNavigate={go}
            />
            <div
                className="sidebar-scrim"
                aria-hidden="true"
                onClick={() => setMobileOpen(false)}
            />
            <div className="app-main">
                <Topbar
                    route={route}
                    onNavigate={go}
                    onOpenMobile={() => setMobileOpen(true)}
                />
                <main className="app-content">
                    {error ? (
                        <div className="boot-screen">
                            <span className="boot-screen__icon boot-screen__icon--error">
                                <AlertTriangle size={26} />
                            </span>
                            <Logo />
                            <h1>No se pudo abrir la biblioteca</h1>
                            <p>{error}</p>
                            <p className="boot-screen__hint">
                                Comprueba que el navegador permite IndexedDB en este
                                contexto (por ejemplo, fuera del modo privado).
                            </p>
                            <Button
                                variant="primary"
                                icon={<RefreshCw size={16} />}
                                onClick={() => void reload()}
                            >
                                Reintentar
                            </Button>
                        </div>
                    ) : loading ? (
                        <div className="boot-screen" aria-live="polite">
                            <Logo />
                            <span className="boot-screen__loader" aria-hidden="true" />
                            <h1>Preparando tu biblioteca</h1>
                            <p>Leyendo plugins, imágenes e historial de IndexedDB…</p>
                        </div>
                    ) : (
                        <div key={`${route.name}-${route.param ?? ""}`} className="route-stage">
                            {renderView()}
                        </div>
                    )}
                </main>
                <footer className="app-footer">
                    <span>Plugins · Biblioteca personal para Vencord</span>
                    <span className="app-footer__dot" aria-hidden="true" />
                    <span>Análisis estático local · sin ejecutar código</span>
                    <span className="app-footer__dot" aria-hidden="true" />
                    <button type="button" onClick={() => navigate("/history")}>
                        Historial
                    </button>
                </footer>
            </div>
        </div>
    );
}
