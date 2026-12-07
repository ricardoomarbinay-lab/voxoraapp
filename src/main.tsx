import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { LibraryProvider } from "./state/LibraryContext";
import { ToastProvider } from "./state/ToastContext";
import "./styles/index.css";

const container = document.getElementById("root");
if (!container) throw new Error("No se encontró el contenedor #root");

createRoot(container).render(
    <StrictMode>
        <ToastProvider>
            <LibraryProvider>
                <App />
            </LibraryProvider>
        </ToastProvider>
    </StrictMode>
);
