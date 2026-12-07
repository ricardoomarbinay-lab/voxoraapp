import { useCallback, useEffect, useState } from "react";
import type { Route, RouteName } from "../types";

function parseHash(hash: string): Route {
    const clean = hash.replace(/^#\/?/, "").split("?")[0].replace(/\/+$/, "");
    const [segment, param] = clean.split("/");
    switch (segment) {
        case "":
        case "inicio":
        case "home":
            return { name: "home" };
        case "library":
        case "plugins":
            return { name: "library" };
        case "favorites":
            return { name: "favorites" };
        case "upload":
            return { name: "upload" };
        case "history":
            return { name: "history" };
        case "plugin":
            return param ? { name: "plugin", param } : { name: "library" };
        case "folder":
            return param
                ? { name: "folder", param: decodeURIComponent(param) }
                : { name: "library" };
        default:
            return { name: "home" };
    }
}

const PATHS: Record<Exclude<RouteName, "plugin" | "folder">, string> = {
    home: "/",
    library: "/library",
    favorites: "/favorites",
    upload: "/upload",
    history: "/history"
};

export function routePath(route: Route): string {
    if (route.name === "plugin") return `/plugin/${route.param}`;
    if (route.name === "folder") {
        return `/folder/${encodeURIComponent(route.param ?? "")}`;
    }
    return PATHS[route.name];
}

export function useHashRoute(): {
    route: Route;
    navigate: (path: string) => void;
    go: (route: Route) => void;
} {
    const [route, setRoute] = useState<Route>(() =>
        parseHash(typeof window === "undefined" ? "" : window.location.hash)
    );

    useEffect(() => {
        const onChange = () => setRoute(parseHash(window.location.hash));
        window.addEventListener("hashchange", onChange);
        return () => window.removeEventListener("hashchange", onChange);
    }, []);

    const navigate = useCallback((path: string) => {
        const normalized = path.startsWith("#")
            ? path
            : `#${path.startsWith("/") ? path : `/${path}`}`;
        if (window.location.hash === normalized) {
            setRoute(parseHash(normalized));
            return;
        }
        window.location.hash = normalized;
    }, []);

    const go = useCallback(
        (next: Route) => {
            navigate(routePath(next));
        },
        [navigate]
    );

    return { route, navigate, go };
}
