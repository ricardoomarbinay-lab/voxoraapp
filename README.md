# Plugins

**Tu biblioteca personal de extensiones para Vencord.**

Aplicación web local para cargar, analizar estáticamente, organizar en carpetas, describir y presentar plugins de Vencord. Cada carpeta se convierte en una ficha de producto con portada, capturas y textos de venta. No hay backend: todo se guarda en el navegador mediante IndexedDB y el código analizado nunca se ejecuta.

## Características

- **Carga múltiple** por archivos o carpetas, con arrastrar y soltar, cola de progreso, validación de formato y tamaño (máximo 10 MB por archivo).
- **Análisis estático real** con un escáner propio de texto: detecta `definePlugin`, opciones, comandos, dependencias, parches, documentación y posibles riesgos. No usa `eval` ni ejecuta el plugin.
- **Ficha generada solo con datos verificables**. Lo que no puede determinarse se indica expresamente; los archivos que no son plugins se clasifican como tales.
- **Biblioteca organizada como archivos y carpetas**: cada carga se agrupa en una carpeta lógica y cada archivo muestra nombre, formato, tamaño, ruta, descripción y viñetas de lo que hace. Vistas de Carpetas y Archivos, breadcrumb y descarga de una carpeta completa.
- **Vitrina de productos**: cada carpeta se presenta como una ficha de venta con nombre de producto, tagline, descripción larga, funciones destacadas, instalación, stack y licencia. Los textos se redactan a partir del código y se guardan en una capa de presentación local, sin llamar a ninguna IA.
- **Portadas y capturas reales**: las imágenes las sube la persona desde la ficha del producto o del archivo. Si todavía no hay imágenes, se muestra una portada de marca neutra; nunca una captura simulada.
- **Descripciones con origen explícito**: análisis estático, edición manual o generación local (heurística, sin IA). La interfaz indica siempre qué origen tiene cada texto. Los registros antiguos marcados como `ai` se conservan y se muestran como tales.
- **Búsqueda en español e inglés** por nombre, función, ruta, carpeta y sinónimos, con orden, favoritos e historial de actividad. La clasificación interna del analizador se conserva para buscar, pero no se muestra como categoría.
- **Galería de imágenes** con subida local, URL remota, portada, visor, reemplazo y eliminación. Si no hay imágenes verificables se muestra un marcador, nunca capturas inventadas.
- **Descargas fieles**: el archivo individual se entrega byte a byte como se subió; el ZIP de la biblioteca o de una carpeta conserva nombres y estructura.
- **Copias de seguridad** en ZIP con manifiesto, archivos, imágenes e historial, con importación que omite duplicados por huella SHA-256.
- **Interfaz oscura con morados**, fondo limpio, animaciones fluidas y adaptación a movimiento reducido.
- **Diseño responsive** con navegación lateral colapsable y menú móvil.

## Inicio rápido

```bash
npm install
npm run dev
```

Abre la dirección que muestra Vite (por defecto `http://localhost:5173`).

```bash
npm run build    # Comprueba TypeScript y genera dist/
npm run preview  # Sirve la compilación de producción
npm test         # Ejecuta las pruebas con Vitest
```

## Cómo funciona el análisis

El analizador recorre el texto del archivo y extrae evidencias mediante cadenas, comentarios, expresiones regulares y llaves balanceadas:

- nombre y descripción declarados por el autor, o deducidos de JSDoc;
- opciones de `definePluginSettings` con su tipo, descripción y valor por defecto;
- comandos y sus opciones;
- dependencias de Vencord, locales y externas;
- parches `find`/`replacement` y áreas afectadas;
- advertencias de seguridad (ejecución dinámica, webhooks, credenciales, acceso a Node, HTML dinámico, etc.);
- nivel de confianza y evidencias que respaldan cada dato.

Límites: 600 000 caracteres analizados por archivo y 10 MB por archivo cargado. Los archivos mayores se marcan como truncados.

## Carpetas, fichas y vitrina

- Los archivos cargados en una misma operación comparten una carpeta de lote; los registros antiguos se agrupan por el primer segmento de su ruta original. Los archivos sin ruta van a «Archivos sueltos».
- Cada archivo recibe viñetas a partir de funciones, comandos, opciones, dependencias y parches detectados por el analizador.
- Cada carpeta tiene una página de producto. El archivo principal (`index.*`) aporta la portada y las capturas; la ficha cruza las imágenes de todos los archivos de la carpeta.
- `src/lib/showcase.ts` contiene el copy curado de los productos conocidos. Las carpetas nuevas reciben una ficha generada automáticamente a partir de sus archivos, formato y tamaño. No se guarda nada nuevo en IndexedDB por esta capa: es solo presentación.
- La descripción puede venir de tres fuentes activas: `analysis` (analizador), `manual` (edición) y `local` (generador heurístico sin IA). La ficha, la tarjeta y la edición muestran la fuente. Los valores `ai` de versiones anteriores se siguen leyendo, pero la aplicación ya no llama a ningún proveedor.

## Privacidad y almacenamiento

- La aplicación no tiene backend. Plugins, archivos, imágenes, fichas e historial viven en **IndexedDB** dentro del navegador.
- Ningún archivo, fragmento de código o descripción se envía a un servicio externo. La generación de fichas usa exclusivamente el análisis estático local.
- La aplicación solicita almacenamiento persistente cuando el navegador lo permite. Las copias de seguridad son la forma recomendada de trasladar la biblioteca a otro navegador o equipo.

## Estructura

```
src/
  components/     UI base, layout, tarjetas, portadas y modales
  lib/            IndexedDB, analizador, búsqueda, colecciones, vitrina, ZIP, demos
  state/          Contextos de biblioteca y notificaciones
  styles/         Tokens, layout, componentes, vistas, ficha de producto y responsive
  views/          Inicio, biblioteca, producto, carga, historial y detalle
  types.ts        Modelo central de datos
public/
  fonts/          Sora e Inter servidas localmente
  favicon.svg
```

## Pruebas

La suite cubre el analizador (incluida la garantía de no ejecución), el buscador con sinónimos y la base de datos con `fake-indexeddb`:

```bash
npm test
```

## Demos

Los tres plugins de ejemplo están marcados con la insignia **DEMO**, se cargan solo bajo una acción explícita y pueden eliminarse desde la interfaz. No se presentan como plugins reales.

## Tecnología

React 19, TypeScript, Vite 6, CSS propio, `lucide-react` y `jszip`. Fuentes Sora e Inter (SIL Open Font License) servidas localmente.
