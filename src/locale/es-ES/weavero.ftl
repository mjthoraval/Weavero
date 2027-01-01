# Weavero -- Spanish (es-ES).
# Machine-assisted translation; corrections by native speakers welcome.
# Source: locale/en-US/weavero.ftl. Terms Weavero shares with Zotero follow
# Zotero's own es-ES translation.

weavero-backlinks-header =
    .label = { $count ->
        [one] { $count } Retroenlace
        [many] { $count } Retroenlaces
       *[other] { $count } Retroenlaces
    }
weavero-backlinks-sidenav =
    .tooltiptext = Retroenlaces (Weavero)
weavero-links-header =
    .label = { $count ->
        [one] { $count } Enlace a elemento
        [many] { $count } Enlaces a elementos
       *[other] { $count } Enlaces a elementos
    }
weavero-links-sidenav =
    .tooltiptext = Enlaces a elementos (Weavero)

weavero-pref-links-mode-title = Modo de visualización
weavero-pref-links-mode-desc = <strong>En línea</strong> da formato; si no, el texto queda plano. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-links-mode-inline =
    .label = En línea
weavero-pref-links-mode-icon =
    .label = Icono y ventana emergente
weavero-pref-links-show = Mostrar:
weavero-pref-links-show-urls =
    .label = URL
weavero-pref-links-show-zotero =
    .label = Enlaces de Zotero
weavero-pref-links-show-app =
    .label = Enlaces de aplicaciones
weavero-pref-links-show-markdown =
    .label = Markdown en los comentarios
weavero-pref-links-markdown-desc = Markdown: <strong>**negrita**</strong>, <em>*cursiva*</em>, ~~tachado~~, <span data-l10n-name="mono">`code`</span>, <span data-l10n-name="mono2">[label](url)</span>.
# The shared link settings (DEC-47): comments AND notes; greyed only when both are off.
weavero-pref-links-shared-title = Enlaces en comentarios y notas
weavero-pref-links-shared-desc = Para comentarios y notas; atenuado solo si ambos están desactivados.

weavero-pref-links-schemes-title = Esquemas de enlaces de aplicaciones
weavero-pref-links-schemes-desc = Esquemas como enlaces; requieren <strong>Enlaces de aplicaciones</strong>.
weavero-pref-links-schemes-no-confirm =
    .label = Abrir sin diálogo de confirmación
weavero-pref-links-schemes-no-confirm-desc = Un enlace de una biblioteca de grupo pregunta igualmente la primera vez.
weavero-pref-links-scheme-magnet =
    .label = magnet:
    .tooltiptext = Enlaces magnet de torrent
weavero-pref-links-scheme-mailto =
    .label = mailto:
    .tooltiptext = Direcciones de correo electrónico
weavero-pref-links-scheme-skype =
    .label = skype:
    .tooltiptext = Llamadas / chats de Skype
weavero-pref-links-scheme-sms =
    .label = sms:
    .tooltiptext = Mensajes SMS
weavero-pref-links-scheme-spotify =
    .label = spotify:
    .tooltiptext = Pistas / listas de reproducción de Spotify
weavero-pref-links-scheme-tel =
    .label = tel:
    .tooltiptext = Números de teléfono
weavero-pref-links-scheme-discord =
    .label = discord://
    .tooltiptext = Servidores de Discord
weavero-pref-links-scheme-evernote =
    .label = evernote://
    .tooltiptext = Notas de Evernote
weavero-pref-links-scheme-figma =
    .label = figma://
    .tooltiptext = Archivos de Figma
weavero-pref-links-scheme-file =
    .label = file://
    .tooltiptext = Archivos locales (pide confirmación antes de abrir)
weavero-pref-links-remote-file =
    .label = Permitir enlaces a archivos de otros ordenadores (recursos compartidos de red)
weavero-pref-links-remote-file-desc = Cada enlace pregunta una vez; al desactivar, se olvidan.
weavero-pref-links-scheme-ftp =
    .label = ftp://
    .tooltiptext = Servidores FTP
weavero-pref-links-scheme-msteams =
    .label = msteams://
    .tooltiptext = Reuniones de Microsoft Teams
weavero-pref-links-scheme-notion =
    .label = notion://
    .tooltiptext = Páginas de Notion
weavero-pref-links-scheme-obsidian =
    .label = obsidian://
    .tooltiptext = Notas de Obsidian
weavero-pref-links-scheme-slack =
    .label = slack://
    .tooltiptext = Canales de Slack
weavero-pref-links-scheme-vscode =
    .label = vscode://
    .tooltiptext = Espacios de trabajo / archivos de VS Code
weavero-pref-links-scheme-zoom =
    .label = zoommtg://
    .tooltiptext = Reuniones de Zoom

weavero-pref-links-view-icons =
    .label = Iconos sobre las anotaciones en la vista del documento
weavero-pref-links-view-icons-desc = Distintivos en anotaciones con enlace o relacionados. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-links-apply-title = Aplicar a
weavero-pref-links-apply-library = Biblioteca:
weavero-pref-links-apply-items-list =
    .label = Lista de elementos
weavero-pref-links-apply-annotations-panel =
    .label = Panel de anotaciones
weavero-pref-links-apply-reader = Lector:
weavero-pref-links-apply-reader-sidebar =
    .label = Barra lateral
weavero-pref-links-apply-document-view =
    .label = Vista del documento
weavero-pref-links-apply-notes = Notas:
weavero-pref-links-apply-note-editor =
    .label = Editor de notas
    .tooltiptext = Enlaces y markdown en el editor de notas
weavero-pref-links-apply-notes-pane =
    .label = Panel de notas
    .tooltiptext = Enlaces en la lista de notas del panel contextual (Todas las notas)
weavero-pref-links-apply-notes-list =
    .label = Lista de elementos
    .tooltiptext = Enlaces en los títulos de las notas en la lista de elementos
weavero-pref-links-apply-desc = Dónde Weavero muestra los enlaces y el markdown de las anotaciones.
weavero-pref-links-internal-title = Navegación por enlaces internos
weavero-pref-links-internal-desc = <strong>Ctrl/Cmd+clic</strong> abre un enlace interno en vista dividida:
weavero-pref-links-internal-horizontal =
    .label = División horizontal
weavero-pref-links-internal-vertical =
    .label = División vertical

weavero-pref-uri-enable =
    .aria-label = Activar las utilidades de URI
weavero-pref-uri-desc = Opciones del menú que copian enlaces <span data-l10n-name="mono">zotero://</span>. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-uri-copy-item =
    .label = «Copiar enlace zotero://select» / «Copiar enlace zotero://open» en los menús de elementos
weavero-pref-uri-copy-item-desc = Copia un enlace <span data-l10n-name="mono">zotero://select/…</span> al elemento.
weavero-pref-uri-copy-collection =
    .label = «Copiar enlace de la colección» / «Copiar enlace de la búsqueda guardada»
weavero-pref-uri-copy-collection-desc = Clic derecho en una colección: una entrada para copiar su enlace.

weavero-pref-relations-add-related =
    .label = «Añadir relacionado…» en el menú de la lista de elementos
weavero-pref-relations-add-related-desc = Relaciona elementos de un diálogo con la selección. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-relations-chain-badge =
    .label = Distintivo de cadena en las filas de anotaciones con elementos relacionados
weavero-pref-relations-chain-badge-desc = En la lista de elementos: una cadena junto a anotaciones con relacionados.
weavero-pref-relations-backlinks =
    .label = «Retroenlaces» en el panel de elementos
weavero-pref-relations-backlinks-desc = Los comentarios y notas que enlazan al elemento seleccionado.
weavero-pref-relations-item-links =
    .label = «Enlaces a elementos» en el panel de elementos
weavero-pref-relations-item-links-desc = Los elementos a los que enlazan sus notas y comentarios.
weavero-pref-relations-children-scope =
    .label = Contar y listar las etiquetas y los elementos relacionados de los subordinados en las secciones Etiquetas y Relacionado
weavero-pref-relations-children-scope-desc = Cifras junto a Etiquetas y Relacionado; un clic filtra. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-relations-open-related =
    .label = Submenú «Abrir elemento relacionado» en el lector
weavero-pref-relations-open-related-desc = Abre cada relacionado en el lector o en una ventana nueva.
weavero-pref-relations-libraries-tint =
    .label = Colorear las filas de bibliotecas vinculadas en el panel de elementos
weavero-pref-relations-libraries-tint-desc = Resalta la biblioteca del elemento en Bibliotecas y colecciones.

weavero-pref-filters-ann-sort =
    .label = Ordenación de anotaciones en el lector
weavero-pref-filters-ann-sort-desc = Por posición o fecha, desde el menú de Anotaciones. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-filters-card-date-added =
    .label = Mostrar la fecha de adición en las tarjetas de anotación
weavero-pref-filters-card-date-modified =
    .label = Mostrar la fecha de modificación en las tarjetas de anotación
weavero-pref-filters-card-dates-desc = Fechas bajo cada anotación; por documento, desde el menú.
weavero-pref-filters-items-tree =
    .label = Panel de filtros del árbol de elementos
weavero-pref-filters-items-tree-desc = El botón ▾ junto a la búsqueda, con los filtros. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-filters-read-status =
    .label = Filtro de estado de lectura
weavero-pref-filters-read-status-desc = Una fila Estado de lectura, con una extensión de lecturas.
weavero-pref-filters-item-count =
    .label = Recuento detallado de elementos
weavero-pref-filters-item-count-desc = Elementos · adjuntos · notas · anotaciones, aparte. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-filters-selection-target =
    .label = Destino de la selección en tres estados
weavero-pref-filters-selection-target-desc = Casillas: Ctrl+A solo para elementos principales, adjuntos o anotaciones.
weavero-pref-filters-collapse-advanced =
    .label = Al contraer la búsqueda avanzada, volver a la búsqueda rápida
weavero-pref-filters-collapse-advanced-desc = Contraer la búsqueda avanzada vuelve a la rápida si se puede.
weavero-pref-filters-tabs-library =
    .label = Filtro por biblioteca en el menú de pestañas
weavero-pref-filters-tabs-library-desc = Una casilla por biblioteca oculta sus pestañas. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-filters-tabs-file-type =
    .label = Filtro de embudo en el menú de pestañas
weavero-pref-filters-tabs-file-type-desc = Un embudo filtra la lista por tipo, biblioteca y etiqueta.

weavero-pref-bookmarks-library =
    .label = Marcadores de la biblioteca
weavero-pref-bookmarks-library-desc = Un menú Marcadores en la barra de colecciones. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-bookmarks-library-autohide =
    .label = Ocultar automáticamente el botón de marcadores de la biblioteca cuando esté vacío
weavero-pref-bookmarks-collection-scroll-title = Dónde aparece una colección marcada
weavero-pref-bookmarks-collection-scroll-desc = Adónde desplaza el panel de colecciones una colección marcada:
weavero-pref-bookmarks-collection-scroll-top =
    .label = La parte superior del panel (predeterminado)
weavero-pref-bookmarks-collection-scroll-native =
    .label = El comportamiento propio de Zotero: desplazar solo lo necesario
weavero-pref-bookmarks-document =
    .label = Marcadores del documento
weavero-pref-bookmarks-document-desc = Una pestaña Marcadores en el lector; suelte ahí una anotación.
weavero-pref-bookmarks-document-autohide =
    .label = Ocultar automáticamente la pestaña de marcadores del documento cuando esté vacía
weavero-pref-bookmarks-library-in-reader =
    .label = Mostrar la pestaña de marcadores de la biblioteca en el lector
weavero-pref-bookmarks-library-in-reader-desc = Marcadores de biblioteca también en el lector; Ctrl+clic, ambos.
weavero-pref-bookmarks-page-numbers =
    .label = Mostrar los números de página junto a los marcadores del documento
weavero-pref-bookmarks-page-numbers-desc = Para un documento: clic derecho en la pestaña Marcadores.

weavero-pref-tabs-groups =
    .label = Grupos de pestañas en la barra de pestañas
weavero-pref-tabs-groups-desc = Clic derecho → «Agrupar pestaña». <a data-l10n-name="guide-link">Más información</a>
weavero-pref-tabs-split-view =
    .label = Vista dividida
weavero-pref-tabs-split-view-desc = Clic derecho → «Añadir vista dividida». <a data-l10n-name="guide-link">Más información</a>
weavero-pref-tabs-split-dock-desc = Clic derecho → «Bloquear pestaña» para tenerla a la izquierda.
weavero-pref-tabs-split-footer =
    .label = Mostrar un rótulo en cada lado cuyo panel de elementos esté cerrado
weavero-pref-tabs-split-footer-desc = Un lado sin panel de elementos muestra su título en una esquina.
weavero-pref-tabs-library-pin-name =
    .label = Mostrar el nombre de la pestaña de la biblioteca cuando esté fijada
weavero-pref-tabs-library-pin-name-desc = Pestañas de biblioteca fijadas con su nombre; cada una elige.
weavero-pref-tabs-sessions =
    .label = Sesiones de pestañas
weavero-pref-tabs-sessions-desc = Conjuntos de pestañas con nombre, en «Listar todas las pestañas».
weavero-pref-tabs-session-bm-confirm =
    .label = Preguntar antes de que un marcador de sesión cambie de sesión
weavero-pref-tabs-session-bm-confirm-desc = Pregunta antes de que un marcador de sesión cambie las pestañas.
weavero-pref-tabs-window-icons =
    .label = Iconos de la barra de tareas por ventana (Windows)
weavero-pref-tabs-window-icons-desc = Cada ventana extra recibe su propio icono. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-tabs-window-icons-desc-native = Cada ventana extra recibe su propio icono. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-tabs-windows-only = Solo Windows: no tiene efecto en este sistema.
weavero-pref-tabs-taskbar-buttons =
    .label = Un botón de la barra de tareas por ventana (Windows)
weavero-pref-tabs-taskbar-buttons-desc = Cada ventana extra tiene su botón en la barra de tareas.
weavero-pref-tabs-taskbar-buttons-desc-native = Cada ventana extra tiene su botón en la barra de tareas.
weavero-pref-tabs-progress-window =
    .label = Botones de minimizar y maximizar en la ventana «Buscar texto completo»
weavero-pref-tabs-progress-window-desc = La ventana de «Buscar texto completo» se minimiza y maximiza.
weavero-pref-tabs-title-glyphs =
    .label = Glifo del tipo de ventana en los títulos de las ventanas
weavero-pref-tabs-title-glyphs-desc = En el título: ⚓ primera, ■ principal, ● lector. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-tabs-title-glyphs-desc-native = En el título: ⚓ la primera, ■ las demás. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-tabs-window-name-title = Nombre de la ventana en su título
weavero-pref-tabs-window-name-desc = El nombre de la ventana renombrada en la barra y en Alt+Tab.
weavero-pref-tabs-window-name-off =
    .label = Desactivado
weavero-pref-tabs-window-name-prefix =
    .label = Antes del título
weavero-pref-tabs-window-name-replace =
    .label = Reemplazar el título

weavero-pref-titlebar-title = Ocultar la barra de título
weavero-pref-titlebar-enable =
    .aria-label = Ocultar la barra de título (al estilo de Firefox)
weavero-pref-titlebar-desc = Una barra de navegador sustituye la de título; Alt para los menús.
weavero-pref-titlebar-apply = Aplicar a:
weavero-pref-titlebar-main =
    .label = Ventana principal
weavero-pref-titlebar-reader =
    .label = Ventana del lector
weavero-pref-titlebar-note =
    .label = Ventana de nota
weavero-pref-titlebar-plugins-manager =
    .label = Administrador de extensiones
weavero-pref-titlebar-note-deck =
    .label = Abrir las notas en una ventana que admite pestañas
weavero-pref-titlebar-note-deck-desc = Notas en una ventana de lector que acepta pestañas.

weavero-pref-mainwin-native-note = Este Zotero abre sus ventanas; opciones de Weavero desactivadas.
weavero-pref-mainwin-enable =
    .label = Abrir nuevas ventanas principales
weavero-pref-mainwin-enable-desc = Una segunda ventana principal: Ctrl+N o ⌘N. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-mainwin-restore =
    .label = Restaurar las ventanas adicionales al reiniciar
weavero-pref-mainwin-restore-desc = Al reiniciar Zotero, vuelve a abrir las ventanas adicionales.
weavero-pref-mainwin-adv-shortcut =
    .label = Ctrl+Mayús+F / ⇧⌘F abre la búsqueda avanzada en una nueva ventana
weavero-pref-mainwin-adv-shortcut-desc = El atajo de búsqueda avanzada abre una ventana nueva.
weavero-pref-mainwin-adv-hide-panes =
    .label = Ocultar los paneles laterales en la ventana de búsqueda avanzada
weavero-pref-mainwin-adv-hide-panes-desc = La ventana muestra solo la búsqueda y sus resultados.

weavero-pref-reader-pane-title = Panel de elementos en las ventanas independientes del lector
weavero-pref-reader-pane-enable =
    .label = Mostrar un panel de elementos junto al lector en las ventanas independientes
weavero-pref-reader-pane-desc = Un panel de elementos junto al lector en sus propias ventanas.

weavero-pref-columns-desc = Actívelas desde el menú del encabezado de columnas. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-columns-annotations =
    .label = Columna «Anotaciones»
weavero-pref-columns-annotations-desc = Cuántas anotaciones tienen los adjuntos del elemento.
weavero-pref-columns-tags-auto =
    .label = Columna «Etiquetas»: añadir el recuento de etiquetas automáticas
weavero-pref-columns-tags-auto-desc = Suma las etiquetas automáticas; cada ventana puede elegir.
weavero-pref-columns-related =
    .label = Columna «Relacionado»
weavero-pref-columns-related-desc = Número de elementos relacionados por fila.
weavero-pref-columns-backlinks =
    .label = Columna «Retroenlaces»
weavero-pref-columns-backlinks-desc = Cuántos comentarios y notas enlazan al elemento.
weavero-pref-columns-item-links =
    .label = Columna «Enlaces a elementos»
weavero-pref-columns-item-links-desc = A cuántos elementos enlazan sus notas y comentarios.
weavero-pref-columns-ext-links =
    .label = Columna «Enlaces externos»
weavero-pref-columns-ext-links-desc = Enlaces web y de aplicaciones en las notas y comentarios de la fila.

weavero-pref-itemslist-title-lines = Títulos en la lista de elementos
weavero-pref-itemslist-title-lines-off =
    .label = Una línea
weavero-pref-itemslist-title-lines-fixed =
    .label = Altura fija
weavero-pref-itemslist-title-lines-adaptive =
    .label = Ajustar a cada título
weavero-pref-itemslist-title-lines-lead = { $mode ->
        [fixed] Altura de
       *[other] Hasta
    }
weavero-pref-itemslist-title-lines-unit = { $count ->
        [one] línea
        [many] líneas
       *[other] líneas
    }
weavero-pref-itemslist-title-lines-desc = Filas de esta altura, o la que pida cada título, hasta ella.
weavero-pref-itemslist-added-by =
    .label = Mostrar «Añadido por» en las anotaciones
weavero-pref-itemslist-added-by-desc = En bibliotecas de grupo, el autor de la anotación junto a su fila.
weavero-pref-itemslist-added-by-colors =
    .label = Usar un color distinto por usuario en «Añadido por»
weavero-pref-itemslist-added-by-colors-desc = Cada nombre en un color propio.
weavero-pref-itemslist-group-glyph =
    .label = Glifo de biblioteca de grupo + descripción emergente en las pestañas
weavero-pref-itemslist-group-glyph-desc = Una marca en las pestañas de elementos de un grupo.
weavero-pref-itemslist-tab-ring =
    .label = Pestañas al estilo de Firefox: redondeadas, con un contorno en la pestaña seleccionada
weavero-pref-itemslist-tab-ring-desc = Pestañas redondeadas con contorno en la elegida, como en Firefox.
weavero-pref-itemslist-layout-menu =
    .label = Ver → Composición sigue a la pestaña
weavero-pref-itemslist-layout-menu-desc = En el lector, <em>Ver → Composición</em> muestra sus paneles.
weavero-pref-itemslist-layout-menu-desc-native = En el lector, <em>Ver → Composición</em> muestra sus paneles.

weavero-pref-collections-pane-toggle =
    .label = Botón para contraer / expandir el panel de colecciones
weavero-pref-collections-pane-toggle-desc = Un botón en el extremo izquierdo de la barra. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-collections-tag-selector-handle =
    .label = Asa en el selector de etiquetas: haga clic para contraerlo o expandirlo
weavero-pref-collections-tag-selector-handle-desc = Una píldora en el selector de etiquetas lo pliega y lo despliega.
weavero-pref-collections-no-collapse =
    .label = Al redimensionar un panel lateral, detenerse en su ancho mínimo
weavero-pref-collections-no-collapse-desc = Al arrastrar el borde de un panel lateral, se detiene en su ancho mínimo.
weavero-pref-collections-no-collapse-desc-native = Al arrastrar el borde de un panel lateral, se detiene en su ancho mínimo.
weavero-pref-collections-sticky-parents =
    .label = Mantener las colecciones superiores fijadas arriba al desplazarse
weavero-pref-collections-sticky-lead = Hasta
weavero-pref-collections-sticky-unit = { $count ->
        [one] nivel
        [many] niveles
       *[other] niveles
    }
weavero-pref-collections-sticky-parents-desc = Las colecciones superiores quedan fijadas arriba. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-collections-search-folders =
    .label = Carpetas para las búsquedas guardadas
weavero-pref-collections-search-folders-names =
    .label = Leer también carpetas en los nombres de las búsquedas (Personas/Estudiantes/…)
weavero-pref-collections-search-folders-desc = Búsquedas guardadas en carpetas: arrastre una a una carpeta.
weavero-sf-move-to =
    .label = Mover a carpeta
weavero-sf-unfiled =
    .label = Fuera de carpeta
weavero-sf-new-folder =
    .label = Nueva carpeta…
weavero-sf-new-subfolder =
    .label = Nueva subcarpeta…
weavero-sf-new-search-folder =
    .label = Nueva carpeta de búsquedas…
weavero-sf-rename-folder =
    .label = Renombrar carpeta…
weavero-sf-move-folder =
    .label = Mover carpeta a
weavero-sf-top-level =
    .label = Nivel superior
weavero-sf-delete-folder =
    .label = Eliminar carpeta
weavero-sf-folder-name-title = Carpeta de búsquedas guardadas
weavero-sf-folder-name-prompt = Nombre de la carpeta:
weavero-sf-delete-confirm = ¿Eliminar la carpeta «{ $name }» y { $count ->
        [one] su subcarpeta
       *[other] sus { $count } subcarpetas
    }? Las búsquedas guardadas que contienen permanecen en su biblioteca, fuera de toda carpeta.
weavero-sf-name-folder = Según los nombres de las búsquedas: { $path }
weavero-bmpane-fold-tip = { $folded ->
        [yes] Desplegar los marcadores
       *[other] Plegar los marcadores
    }
weavero-pref-bm-layout = Disposición de los marcadores en el panel de colecciones (prueba)
weavero-pref-bm-layout-desc = Disposiciones de prueba, en todas las ventanas a la vez. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-bm-layout-v125 =
    .label = Como en v1.2.5
weavero-pref-bm-layout-tree =
    .label = En el árbol de colecciones
weavero-pref-bm-layout-button =
    .label = Botón y sección
# The layout "Button and Section" (bm-layout-button.ts): the Bookmarks dropdown's own entries, the section's menus.
weavero-bm-popup-bookmark = Añadir «{ $name }» a marcadores
weavero-bm-popup-bookmarked-tip = «{ $name }» ya está en los marcadores
# The collections pane's Collections tab (left-tabs.ts), its tooltip.
weavero-lt-tab-collections = Colecciones
# Row 1's Home button (left-tabs.ts, the header redesign 2026-12-06): its tooltip, and its checkbox in the bar's right-click menu.
weavero-lt-home = Inicio
weavero-lt-menu-show-home =
    .label = Inicio
# Row 1's section jumps, layout D (left-jumps.ts, 2026-12-07): a jump's tooltip, and the bar menu's entries; $section is Zotero's own name of the section (My Library, Group Libraries, Feeds).
weavero-lt-jump-menu-goto = Ir a { $section }
weavero-lt-jump-menu-only = Mostrar solo { $section }
weavero-lt-jump-menu-all = Mostrar todas las secciones
# A locked left-pane part's twisty (left-tabs-lock.ts), Zotero's section twisty words.
weavero-ltk-collapse = Contraer sección
weavero-ltk-expand = Expandir sección
# The left-pane tabs' order: a strip button's right-click menu (left-tabs.ts _wvLtMenuFill; Zotero's "Move Column Left", "Reset Section Order").
weavero-lt-menu-move-left =
    .label = Mover pestaña a la izquierda
weavero-lt-menu-move-right =
    .label = Mover pestaña a la derecha
weavero-lt-menu-reset =
    .label = Restablecer el orden de las pestañas
# The bookmarks list's empty text in the dock and tree layouts (bm-layouts.ts emptyL10n; the tabs layout says the reader tab's hint).
weavero-lt-bm-empty = Aún no hay marcadores. Haga clic derecho aquí para añadir uno.
weavero-pref-left-tab-feeds =
    .label = Pestaña de canales en el panel de colecciones
weavero-pref-left-tab-feeds-desc = Una pestaña Canales junto a Colecciones, que ya no los lista.
weavero-lt-feeds-unread = { $count } sin leer
weavero-lt-feeds-error =
    { $count ->
        [one] Un canal no se pudo actualizar
       *[other] { $count } canales no se pudieron actualizar
    }
weavero-lt-feeds-empty = Aún no hay canales
weavero-bmpane-current = Actual
weavero-bmpane-now-tip = Mostrando: { $name }. Haga clic para mostrar el árbol de colecciones con ello.
weavero-bmpane-now-add = Añadir a marcadores
weavero-bmpane-folder-holds = Contiene «{ $name }», que se muestra ahora
# The funnel above the collections pane (coll-funnel.ts): Settings.
weavero-pref-collections-funnel =
    .label = Embudo sobre el panel de colecciones
weavero-pref-collections-funnel-desc = Un embudo que filtra lo que muestra el panel de colecciones.
weavero-pref-collfunnel-defaults-title = Mostrado por defecto
weavero-pref-collfunnel-show-collections =
    .label = Colecciones
weavero-pref-collfunnel-show-searches =
    .label = Búsquedas guardadas
weavero-pref-collfunnel-show-feeds =
    .label = Canales
weavero-pref-collfunnel-show-special =
    .label = Filas especiales
weavero-pref-collfunnel-show-folders =
    .label = Carpetas de búsquedas guardadas
# The libraries the default leaves out. $mode: hidden, only or none; $names: the libraries.
weavero-pref-collfunnel-libs = { $mode ->
        [hidden] Bibliotecas ocultas por defecto: { $names }
        [only] Bibliotecas mostradas por defecto: solo { $names }
       *[none] Todas las bibliotecas se muestran por defecto.
    }
weavero-pref-collfunnel-libs-reset = Restablecer
# The funnel's button. $active: yes when it filters; $parts: what it filters.
weavero-cf-tb-tip = { $active ->
        [yes] Filtro del panel de colecciones: { $parts }
       *[no] Filtrar el panel de colecciones
    }
weavero-cf-kind-collections = Colecciones
weavero-cf-kind-searches = Búsquedas guardadas
weavero-cf-kind-feeds = Canales
weavero-cf-kind-special = Filas especiales
weavero-cf-kind-special-tip = Elementos duplicados, Elementos sin archivar, Leído recientemente, Elementos retirados, Mis publicaciones y Papelera
weavero-cf-sec-folders = Carpetas de búsquedas guardadas
weavero-cf-title = Filtrar colecciones
weavero-cf-tile-collections = Colecciones — clic para mostrar solo las colecciones.
weavero-cf-tile-searches = Búsquedas guardadas — clic para mostrar solo las búsquedas guardadas.
weavero-cf-tile-feeds = Canales — clic para mostrar solo los canales.
weavero-cf-tile-special = Filas especiales (Elementos duplicados, Elementos sin archivar, Leído recientemente, Elementos retirados, Mis publicaciones y Papelera) — clic para mostrar solo estas.
weavero-cf-tile-folders = Carpetas de búsquedas guardadas — clic para mostrar solo estas.
weavero-cf-groups-field = Bibliotecas de grupo
weavero-cf-groups-tip = Escriba para encontrar una biblioteca de grupo
weavero-cf-groups-hidden-tip = { $hidden } de { $total } grupos ocultos en esta ventana
weavero-cf-groups-kind = Biblioteca de grupo
weavero-cf-groups-any = Cualquier biblioteca de grupo
weavero-cf-groups-none-match = No hay bibliotecas de grupo que coincidan
weavero-cf-groups-none-left = Todas las bibliotecas de grupo están elegidas
# What a row filters, in the button's tooltip. $mode: only or hide; $names: the chips.
weavero-cf-part = { $mode ->
        [only] solo { $names }
       *[hide] sin { $names }
    }
# The footer's line. $scope: window (this window's own filter) or default.
weavero-cf-scope = { $scope ->
        [window] Filtro propio de esta ventana
       *[default] Sigue el predeterminado
    }
    .title = { $scope ->
        [window] Esta ventana se aparta del filtro predeterminado; «Volver al predeterminado» lo sigue de nuevo.
       *[default] Esta ventana muestra el filtro predeterminado, que «Usar como predeterminado» cambia.
    }
weavero-cf-use-default = Usar como predeterminado
    .title = Hacer de este filtro, tal como está, el filtro con el que empieza cada ventana
weavero-cf-reset-default = Volver al predeterminado
    .title = Volver al filtro predeterminado en esta ventana
# Where the funnel leaves nothing in the tree.
weavero-cf-empty = Nada coincide con el embudo.
weavero-cf-empty-clear = Limpiar
# A group library pinned as a tile beside My Library (right-click a group in the panel).
weavero-cf-pin =
    .label = Fijar biblioteca
weavero-cf-unpin =
    .label = Desfijar biblioteca
# A pinned group's tile. $name: the group's name.
weavero-cf-pin-tile = { $name } — clic para mostrar solo esta biblioteca, clic derecho para desfijarla.
weavero-pref-collections-sticky-headers =
    .label = Mantener los encabezados de sección fijados arriba en el panel de elementos al desplazarse
weavero-pref-collections-sticky-headers-desc = El encabezado de cada sección queda arriba del panel al desplazarse.
weavero-pref-abstract-lines =
    .label = Mostrar solo las cuatro primeras líneas de los resúmenes largos
weavero-pref-abstract-lines-desc = «Más» muestra el resto. Desactivado: el resumen completo, como en Zotero.
weavero-pref-collections-path-tooltip =
    .label = Mostrar la ruta completa de una colección al pasar el puntero por encima
weavero-pref-collections-indent-guides =
    .label = Guías de sangría en el panel de colecciones
weavero-pref-collections-indent-guides-desc = Una línea tenue por nivel: las colecciones hermanas quedan alineadas.

weavero-pref-plugins-title = Administrador de extensiones
weavero-pref-plugins-extras =
    .label = Extras del administrador de extensiones (cuadro de búsqueda, detalles en las tarjetas, ventana normal)
weavero-pref-plugins-extras-desc = Búsqueda y más en Herramientas → Extensiones. <a data-l10n-name="guide-link">Más información</a>

weavero-pref-merge-newest =
    .label = Poner primero el elemento añadido más recientemente y usarlo como elemento maestro
weavero-pref-merge-newest-desc = Al fusionar, el más reciente va primero y se conserva. <a data-l10n-name="guide-link">Más información</a>
## Not Duplicates in Duplicate Items (nondup.ts).
weavero-nondup-button = No son duplicados
weavero-nondup-remove-mark = Quitar marca
weavero-nondup-menu =
    .label = No son duplicados
weavero-nondup-menu-remove-mark =
    .label = Quitar marca
weavero-nondup-notice-title = No son duplicados
weavero-unsaved-read = Weavero no pudo leer esta lista al iniciar Zotero, por lo que los cambios hechos ahora no se guardan. El archivo está intacto. Reinicie Zotero para volver a intentarlo.
weavero-unsaved-write = Weavero no pudo guardar este cambio: no se pudo escribir su archivo. El cambio dura hasta que cierre Zotero.
weavero-unsaved-undone = Weavero no pudo guardar este cambio: no se pudo escribir su archivo. Todo sigue como antes.
weavero-unsaved-newer = Una versión más reciente de Weavero guardó esta lista, por lo que los cambios hechos ahora no se guardan. El archivo está intacto. Actualice Weavero para cambiar la lista.
weavero-unsaved-setting = Zotero no aceptó este cambio, por lo que no se ha guardado. Reinicie Zotero y vuelva a hacerlo.
weavero-unsaved-rights = Este cambio no se ha guardado: no tiene permiso para editar este elemento en su grupo.
weavero-unsaved-moved = La anotación convertida estaba relacionada con:
weavero-rights-tip =
    { $where ->
        [feed] Los elementos de un canal no se pueden editar.
       *[group] No tiene permiso para editar este elemento en su grupo.
    }
weavero-unsaved-title-pins = Pestañas fijadas
weavero-nondup-marked =
    { $count ->
        [one] { $count } elemento marcado como no duplicado.
       *[other] { $count } elementos marcados como no duplicados.
    }
weavero-nondup-undo = Deshacer
weavero-nondup-pairs-marked =
    { $count ->
        [one] { $count } par marcado como no duplicado
       *[other] { $count } pares marcados como no duplicados
    }
weavero-nondup-mode-title = Elementos duplicados
weavero-nondup-mode-dup = Duplicados
weavero-nondup-mode-not = No son duplicados
weavero-nondup-mode-both = Ambos
weavero-pref-nondup-title = No son duplicados
weavero-pref-nondup-desc = Weavero guarda «No son duplicados»; los elementos no cambian.
weavero-pref-nondup-count =
    { $count ->
        [0] Ningún par marcado como no duplicado.
        [one] { $count } par marcado como no duplicado.
       *[other] { $count } pares marcados como no duplicados.
    }
weavero-pref-nondup-waiting = { $count } esperan elementos que no están en este equipo.
weavero-pref-nondup-import = Importar…
weavero-pref-nondup-export = Exportar…
weavero-pref-nondup-imported = { $added } pares importados; { $already } ya estaban; { $waiting } esperan elementos que no están en este equipo; { $missing } bibliotecas no encontradas.
weavero-pref-nondup-import-failed = Este archivo no es un archivo de lista «no duplicados».

weavero-pref-defatt-title = Adjunto predeterminado
weavero-pref-defatt-enable =
    .label = Abrir el adjunto o la nota elegidos en lugar de la elección automática de Zotero
weavero-pref-defatt-desc = Clic derecho: <b>▶️ Establecer como adjunto predeterminado</b>.
weavero-pref-defatt-sort-default =
    .label = Mostrar primero el adjunto predeterminado en la lista de adjuntos
weavero-pref-defatt-sort-auto =
    .label = Mostrar primero la elección automática de Zotero cuando no hay ninguno predeterminado
weavero-pref-defatt-mark-auto =
    .label = Marcar la elección automática con un ▷ atenuado en la lista de elementos
weavero-pref-defatt-sort-desc = Lo que se abre va primero; un <b>▷</b> atenuado marca la de Zotero.
weavero-pref-defatt-import = Las elecciones de otra extensión en Mi biblioteca se pueden importar.

weavero-pref-ext-viewer-title = Visor externo
weavero-pref-ext-viewer-enable =
    .label = «Abrir en un visor externo» en los menús de elemento / pestaña
weavero-pref-ext-viewer-desc = Abre el mejor adjunto en la aplicación del sistema.

weavero-pref-undo-title = Deshacer
weavero-pref-undo-buttons =
    .label = Flechas Deshacer / Rehacer en la barra de herramientas del lector
weavero-pref-undo-buttons-desc = Deshacer o rehacer el último paso del lector. <a data-l10n-name="guide-link">Más información</a>

weavero-pref-link-preview-title = Vistas previas de enlaces
weavero-pref-link-preview-entry =
    .label = Marcar la referencia completa en las vistas previas de enlaces
weavero-pref-link-preview-entry-desc = Colorea cada línea de la entrada citada en la vista previa.

weavero-pref-outline-highlight =
    .label = Resaltar el texto del encabezado al hacer clic en una entrada del esquema
weavero-pref-outline-highlight-desc = Destaca el encabezado en la página al hacer clic. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-outline-page-numbers =
    .label = Mostrar los números de página junto a las entradas del esquema
weavero-pref-outline-page-numbers-desc = Para un documento: clic derecho en la pestaña Esquema del lector.
weavero-pref-outline-size-title = Tamaño del texto del esquema
weavero-pref-outline-size-desc = Salvo <strong>Fijo</strong>, el tamaño sigue <em>Ver → Tamaño de fuente</em>.
weavero-pref-outline-size-zotero =
    .label = Esquema de Zotero (predeterminado)
weavero-pref-outline-size-item-pane =
    .label = Panel de elementos de Zotero
weavero-pref-outline-size-zotero-px =
    .label = Esquema de Zotero, { $px } px (predeterminado)
weavero-pref-outline-size-item-pane-px =
    .label = Panel de elementos de Zotero, { $px } px
weavero-pref-outline-size-fixed =
    .label = Fijo:
weavero-pref-outline-size-px =
    .label = { $px } px

weavero-pref-outline-keys-title = Atajos de teclado para añadir entradas
weavero-pref-outline-keys-desc = Haga clic en un campo y pulse las teclas; valen en el lector.
weavero-pref-outline-key-selection = Añadir el texto seleccionado
weavero-pref-outline-key-remove = Quitar
weavero-pref-outline-key-pin = Fijar un punto
weavero-pref-outline-key-page-top = Parte superior de la página (PDF)
weavero-pref-outline-key-page-bottom = Parte inferior de la página (PDF)

weavero-pref-notes-outline =
    .label = Esquema junto a las notas
weavero-pref-notes-outline-desc = Los títulos de la nota, en un panel a su izquierda. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-notes-folding =
    .label = Flechas de plegado en los encabezados y listas de las notas
weavero-pref-notes-folding-desc = Flechas ante títulos y listas pliegan lo que hay debajo.

weavero-pref-annpane-reader-funnel =
    .label = Embudo encima del lector
weavero-pref-annpane-reader-funnel-desc = Filtra las anotaciones en la página y el panel: color, etiqueta…
weavero-pref-annpane-funnel =
    .label = Embudo junto al cuadro de búsqueda del panel
weavero-pref-annpane-funnel-desc = Filtra solo el panel; la página lo muestra todo. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-annpane-selector-handle =
    .label = Asa en el selector de colores y etiquetas de Zotero al pie del panel
weavero-pref-annpane-selector-handle-desc = Una píldora en el borde del selector lo pliega y lo despliega.
weavero-pref-annpane-types-title = Tipos de anotación mostrados en el panel
weavero-pref-annpane-types-desc = Un tipo sin marcar sale del panel, pero no de la página.
weavero-pref-annpane-type-highlight =
    .label = Resaltados
weavero-pref-annpane-type-underline =
    .label = Subrayados
weavero-pref-annpane-type-note =
    .label = Notas
weavero-pref-annpane-type-image =
    .label = Imágenes
weavero-pref-annpane-type-ink =
    .label = Tinta
weavero-pref-annpane-type-text =
    .label = Texto

weavero-pref-about-title = Acerca de
weavero-pref-about-homepage = Página principal — GitHub
weavero-pref-about-bug-report = Informar de un error / solicitar una función

# ---- Menus (localisation slice 2, 2026-11-11) ---------------------------

weavero-menu-copy-as =
    .label = Copiar como
weavero-menu-copy-as-citation =
    .label = Cita
weavero-menu-copy-as-bibliography =
    .label = Bibliografía
weavero-menu-copy-as-citation-key =
    .label = Clave de cita
weavero-menu-copy-as-select-link =
    .label = { $collection ->
        [yes] Enlace zotero://select (incluir la colección)
       *[no] Enlace zotero://select
    }
weavero-menu-copy-as-select-links-separate =
    .label = { $collection ->
        [yes] Enlaces zotero://select (un enlace por elemento) (incluir la colección)
       *[no] Enlaces zotero://select (un enlace por elemento)
    }
weavero-menu-copy-as-open-links-separate =
    .label = { $target ->
        [note] Enlaces zotero://note (un enlace por elemento)
       *[open] Enlaces zotero://open (un enlace por elemento)
    }
weavero-menu-copy-as-open-link =
    .label = { $target ->
        [external] Enlace zotero://open (aplicación externa)
        [note] Enlace zotero://note
       *[open] Enlace zotero://open
    }
weavero-menu-copy-as-online-link =
    .label = Enlace a la biblioteca en línea
weavero-menu-copy-as-bbt-bibtex =
    .label = [BBT] BibTeX
weavero-menu-copy-as-bbt-biblatex =
    .label = [BBT] BibLaTeX
weavero-menu-copy-as-tip-formatted = Se pega con formato si el programa lo admite; si no, como texto sin formato.
weavero-menu-copy-as-tip-more = y { $count } más

weavero-menu-items-add-related =
    .label = { $count ->
        [one] Añadir relacionado…
        [many] Añadir relacionado…  ({ $count } elementos)
       *[other] Añadir relacionado…  ({ $count } elementos)
    }
weavero-menu-open-external-viewer =
    .label = Abrir en un visor externo
weavero-menu-items-open-in =
    .label = { $type ->
        [pdf] { $count ->
            [one] Abrir PDF en
           *[other] Abrir PDFs en
        }
        [epub] { $count ->
            [one] Abrir EPUB en
           *[other] Abrir EPUBs en
        }
        [snapshot] { $count ->
            [one] Abrir instantánea en
           *[other] Abrir instantáneas en
        }
        [image] { $count ->
            [one] Abrir imagen en
           *[other] Abrir imágenes en
        }
        [video] { $count ->
            [one] Abrir vídeo en
           *[other] Abrir vídeos en
        }
        [audio] Abrir audio en
        [text] Abrir texto en
        [file] { $count ->
            [one] Abrir archivo en
           *[other] Abrir archivos en
        }
        [note] { $count ->
            [one] Abrir nota en
           *[other] Abrir notas en
        }
       *[mixed] Abrir en
    }
weavero-menu-items-open-several =
    .label = Abrir { $count } { $kind ->
        [pdf] { $count ->
            [one] PDF
           *[other] PDFs
        }
        [epub] { $count ->
            [one] EPUB
           *[other] EPUBs
        }
        [snapshot] { $count ->
            [one] instantánea
           *[other] instantáneas
        }
        [note] { $count ->
            [one] nota
           *[other] notas
        }
        [attachment] { $count ->
            [one] adjunto
           *[other] adjuntos
        }
       *[item] { $count ->
            [one] elemento
           *[other] elementos
        }
    } { $where ->
        [tabs] { $count ->
            [one] en una nueva pestaña
           *[other] en nuevas pestañas
        }
        [window] { $count ->
            [one] en una nueva ventana
           *[other] en una sola ventana nueva
        }
       *[windows] { $count ->
            [one] en una nueva ventana
           *[other] en ventanas separadas
        }
    }
weavero-menu-group-unnamed =
    .label = Grupo
weavero-menu-new-group =
    .label = Nuevo grupo

weavero-menu-collection-open-new-window =
    .label = Abrir en una nueva ventana
    .acceltext = Clic central
weavero-menu-collection-copy-link =
    .label = Copiar enlace de la colección
weavero-menu-collection-copy-search-link =
    .label = Copiar enlace de la búsqueda guardada
weavero-menu-collection-copy-links =
    .label = Copiar enlaces de las colecciones
weavero-menu-collection-copy-search-links =
    .label = Copiar enlaces de las búsquedas guardadas

weavero-menu-colpick-show-column =
    .label = Mostrar columna
weavero-menu-colpick-auto-tag-count =
    .label = Recuento de etiquetas automáticas

weavero-menu-file-new-tab =
    .label = Nueva pestaña…
weavero-menu-file-new-reader-window =
    .label = Nueva ventana del lector…
weavero-menu-file-new-main-window =
    .label = Nueva ventana principal
weavero-menu-file-people =
    .label = Investigadores
weavero-menu-file-suggested =
    .label = Artículos sugeridos
weavero-menu-edit-advanced-search-new-window =
    .label = Búsqueda avanzada en una nueva ventana
    .acceltext = Mayús+clic

weavero-menu-advsearch-open =
    .label = Abrir la búsqueda avanzada
weavero-menu-advsearch-open-new-window =
    .label = Abrir en una nueva ventana
    .acceltext = Mayús+clic / clic central
weavero-menu-advsearch-open-new-tab =
    .label = Abrir en una nueva pestaña
    .acceltext = { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    }

weavero-menu-hid-hide-several =
    .label = { $what ->
        [collections] Ocultar { $count } colecciones
        [searches] Ocultar { $count } búsquedas guardadas
        [collections-searches] Ocultar { $count } colecciones y búsquedas guardadas
        [feeds] Ocultar { $count } canales
        [groups] Ocultar { $count } bibliotecas de grupo
       *[libraries] Ocultar { $count } bibliotecas
    }
weavero-menu-hid-manage =
    .label = Gestionar ocultos…
weavero-menu-hid-show =
    .label = { $what ->
        [collections-libraries] Mostrar colecciones y bibliotecas ocultas
        [libraries] Mostrar bibliotecas ocultas
        [groups] Mostrar bibliotecas de grupo ocultas
        [feeds] Mostrar canales ocultos
       *[collections] Mostrar colecciones ocultas
    }
weavero-menu-hid-show-all =
    .label = Mostrar todo ({ $count })
weavero-menu-hid-saved-search =
    .label = { $name } (búsqueda guardada)
weavero-menu-hid-all-windows =
    .label = { $name } (todas las ventanas)

weavero-menu-hidmgr-new-subcollection =
    .label = Nueva subcolección…
weavero-menu-hidmgr-rename =
    .label = Renombrar
weavero-menu-hidmgr-hide =
    .label = { $count ->
        [0] Ocultar →
        [one] Ocultar →
        [many] Ocultar { $count } →
       *[other] Ocultar { $count } →
    }
weavero-menu-hidmgr-show =
    .label = { $count ->
        [0] ← Mostrar
        [one] ← Mostrar
        [many] ← Mostrar { $count }
       *[other] ← Mostrar { $count }
    }
weavero-menu-hidmgr-delete-collections =
    .label = { $count ->
        [one] Eliminar colección…
       *[other] Eliminar colecciones…
    }
weavero-menu-hidmgr-delete-searches =
    .label = { $count ->
        [one] Eliminar búsqueda…
       *[other] Eliminar búsquedas…
    }
weavero-menu-hidmgr-delete-collections-items =
    .label = { $count ->
        [one] Eliminar colección y elementos…
       *[other] Eliminar colecciones y elementos…
    }
weavero-menu-hidmgr-export =
    .label = Exportar…

weavero-menu-reader-ann-add-to-bookmarks =
    .label = { $count ->
        [one] Añadir a marcadores
        [many] Añadir a marcadores  ({ $count } anotaciones)
       *[other] Añadir a marcadores  ({ $count } anotaciones)
    }
weavero-menu-reader-ann-copy-text =
    .label = { $type ->
        [highlight] { $count ->
            [one] Copiar texto resaltado
           *[other] Copiar texto resaltado  ({ $count } anotaciones)
        }
        [underline] { $count ->
            [one] Copiar texto subrayado
           *[other] Copiar texto subrayado  ({ $count } anotaciones)
        }
       *[mixed] { $count ->
            [one] Copiar texto de la anotación
           *[other] Copiar texto de las anotaciones  ({ $count } anotaciones)
        }
    }
weavero-menu-reader-ann-copy-select-link =
    .label = { $count ->
        [one] Copiar enlace zotero://select
        [many] Copiar enlaces zotero://select  ({ $count } anotaciones)
       *[other] Copiar enlaces zotero://select  ({ $count } anotaciones)
    }
weavero-menu-reader-ann-copy-open-link =
    .label = { $count ->
        [one] Copiar enlace zotero://open
        [many] Copiar enlaces zotero://open  ({ $count } anotaciones)
       *[other] Copiar enlaces zotero://open  ({ $count } anotaciones)
    }
weavero-menu-reader-ann-add-related =
    .label = { $count ->
        [one] Añadir relacionado…
        [many] Añadir relacionado…  ({ $count } anotaciones)
       *[other] Añadir relacionado…  ({ $count } anotaciones)
    }

weavero-menu-reader-copy-link-selection =
    .label = Copiar enlace al texto seleccionado
weavero-menu-reader-copy-link-page =
    .label = Copiar enlace a esta página
weavero-menu-reader-copy-link-position =
    .label = Copiar enlace a esta posición
weavero-menu-reader-copy-link-location =
    .label = Copiar enlace a esta ubicación

weavero-menu-tab-view-online =
    .label = Ver en línea
weavero-menu-tab-show-file =
    .label = { $platform ->
        [mac] Mostrar en el buscador
       *[other] Mostrar archivo
    }
weavero-menu-tab-pin =
    .label = { $action ->
        [unpin] { $count ->
            [one] Desfijar pestaña
           *[other] Desfijar { $count } pestañas
        }
       *[pin] { $count ->
            [one] Fijar pestaña
           *[other] Fijar { $count } pestañas
        }
    }
weavero-menu-tab-pin-name =
    .label = Mostrar el nombre de la pestaña
weavero-menu-tab-move-tabs =
    .label = Mover pestañas
weavero-menu-tab-close =
    .label = { $count ->
        [one] Cerrar pestaña
        [many] Cerrar { $count } pestañas
       *[other] Cerrar { $count } pestañas
    }
weavero-menu-tab-duplicate =
    .label = { $count ->
        [one] Duplicar pestaña
        [many] Duplicar { $count } pestañas
       *[other] Duplicar { $count } pestañas
    }
weavero-menu-tab-group-tabs =
    .label = { $count ->
        [one] Agrupar pestaña
       *[other] Agrupar pestañas
    }
weavero-menu-tab-reopen-closed-group =
    .label = Reabrir grupo cerrado
weavero-menu-tab-reopen-closed-window =
    .label = { $count ->
        [0] Reabrir ventana cerrada
        [one] Reabrir ventana cerrada
        [many] Reabrir ventana cerrada ({ $count } pestañas)
       *[other] Reabrir ventana cerrada ({ $count } pestañas)
    }

weavero-menu-window-rename =
    .label = Renombrar ventana…
weavero-menu-window-convert =
    .label = { $to ->
        [main] Convertir en ventana principal
       *[reader] Convertir en ventana del lector
    }
weavero-menu-window-save-close =
    .label = Guardar y cerrar ventana
weavero-menu-window-move-to =
    .label = Mover ventana a
weavero-menu-tab-move-to-session =
    .label = Mover a una sesión
weavero-menu-window-reopen =
    .label = Reabrir ventana
weavero-menu-window-delete-saved =
    .label = Eliminar ventana guardada
weavero-menu-session-unnamed =
    .label = Sesión
weavero-menu-window-delete-from-session =
    .label = Eliminar ventana de la sesión

weavero-menu-session-switch =
    .label = Cambiar a esta sesión
weavero-menu-session-rename =
    .label = Renombrar…
weavero-menu-session-delete =
    .label = Eliminar
weavero-menu-session-rename-current =
    .label = Renombrar sesión…
weavero-menu-session-sort =
    .label = { $sort ->
        [name] Nombre
        [lastUsed] Último uso
       *[created] Creación
    }
weavero-menu-default-hint = (predeterminado)

weavero-menu-move-target-here =
    .label = { $name }  (aquí)
weavero-menu-group-target-window =
    .label = { $where ->
        [group-home] { $name }  (el grupo está aquí)
       *[this-window] { $name }  (esta ventana)
    }
weavero-menu-move-new-window =
    .label = Nueva ventana
weavero-menu-group-rename =
    .label = Renombrar grupo…
weavero-menu-group-move-to =
    .label = { $saved ->
        [yes] Abrir grupo en
       *[no] Mover grupo a
    }
weavero-menu-group-save-close =
    .label = Guardar y cerrar grupo
weavero-menu-group-delete =
    .label = Eliminar grupo
weavero-menu-tab-remove-from-group =
    .label = { $count ->
        [0] Quitar del grupo de pestañas
        [one] Quitar del grupo de pestañas
        [many] Quitar { $count } pestañas del grupo
       *[other] Quitar { $count } pestañas del grupo
    }
weavero-menu-groupeditor-move-to =
    .label = Mover grupo a
weavero-menu-groupeditor-copy-links =
    .label = { $count ->
        [one] Copiar { $count } enlace del grupo
        [many] Copiar { $count } enlaces del grupo
       *[other] Copiar { $count } enlaces del grupo
    }
weavero-menu-groupeditor-save-close =
    .label = Guardar y cerrar grupo
weavero-menu-groupeditor-ungroup =
    .label = Desagrupar pestañas
weavero-menu-groupeditor-delete =
    .label = Eliminar grupo

weavero-reader-toolbar-more =
    .label = Más herramientas

weavero-menu-split-add =
    .label = Añadir vista dividida
weavero-menu-split-open =
    .label = Abrir en vista dividida
weavero-menu-split-separate =
    .label = Separar vista dividida
weavero-menu-split-reverse =
    .label = Invertir pestañas
weavero-menu-split-separate-tabs =
    .label = Separar pestañas
weavero-menu-split-close-both =
    .label = Cerrar ambas pestañas
weavero-menu-items-open-split =
    .label = { $type ->
        [pdf] Abrir PDF en vista dividida
        [epub] Abrir EPUB en vista dividida
        [snapshot] Abrir instantánea en vista dividida
       *[note] Abrir nota en vista dividida
    }

weavero-menu-split-follow =
    .label = Seguir el elemento seleccionado
weavero-menu-split-keep =
    .label = Mantener el documento en una nueva pestaña
weavero-split-follow-open = Abrir
    .title = Abrir en el lector de Zotero, aquí, para leer y anotar (o haga doble clic en la vista previa)
weavero-split-follow-failed = No hay vista previa para este documento. Haga clic en su pestaña para abrirlo.

weavero-menu-lock-tab =
    .label = { $action ->
        [unlock] Desbloquear pestaña
       *[lock] Bloquear pestaña
    }
weavero-menu-lock-collapse =
    .label = { $collapsed ->
        [yes] Expandir pestaña bloqueada
       *[no] Contraer pestaña bloqueada
    }
weavero-dock-tab-tip = { $collapsed ->
        [yes] Pestaña bloqueada, contraída. Haga clic para expandirla.
       *[no] Pestaña bloqueada. Haga clic para contraerla.
    }

weavero-menu-note-fold-section =
    .label = { $folded ->
        [yes] Desplegar sección
       *[no] Plegar sección
    }
weavero-menu-note-fold-all =
    .label = Plegar todo
weavero-menu-note-unfold-all =
    .label = Desplegar todo
weavero-menu-note-heading-link =
    .label = { $kind ->
        [open] Copiar enlace zotero://note al encabezado
       *[select] Copiar enlace zotero://select al encabezado
    }
weavero-menu-note-heading-link-readonly =
    .label = { $kind ->
        [open] Copiar enlace zotero://note al encabezado
       *[select] Copiar enlace zotero://select al encabezado
    }
    .tooltiptext = Esta nota es de solo lectura y el encabezado aún no tiene un ancla de enlace.
weavero-menu-outline-toggle =
    .label = { $shut ->
        [yes] Expandir
       *[no] Contraer
    }
weavero-menu-outline-expand-all =
    .label = Expandir todo
weavero-menu-outline-collapse-all =
    .label = Contraer todo

weavero-open-card-foot = Clic para abrir · { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    }: al lado · Mayús+clic: nueva ventana · Clic central: pestaña en segundo plano (una nota: en primer plano) · Clic derecho para más opciones
weavero-open-card-foot-library = Clic: abrir en la biblioteca · { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    }: al lado · Mayús+clic: nueva ventana · Clic central: pestaña en segundo plano (una nota: en primer plano)

weavero-menu-notelink-open-split =
    .label = Abrir enlace en vista dividida
weavero-menu-notelink-copy =
    .label = Copiar enlace
weavero-menu-notelink-edit =
    .label = Editar enlace…
weavero-menu-notelink-unlink =
    .label = Desvincular

weavero-menu-ref-copy-link =
    .label = Copiar enlace
weavero-menu-ref-show-in-source =
    .label = Mostrar en el origen
weavero-menu-ref-add-related =
    .label = Añadir como relacionado

weavero-menu-open-type-in =
    .label = { $type ->
        [pdf] { $where ->
            [window] Abrir PDF en una nueva ventana
           *[tab] Abrir PDF en una nueva pestaña
        }
        [epub] { $where ->
            [window] Abrir EPUB en una nueva ventana
           *[tab] Abrir EPUB en una nueva pestaña
        }
        [snapshot] { $where ->
            [window] Abrir instantánea en una nueva ventana
           *[tab] Abrir instantánea en una nueva pestaña
        }
        [note] { $where ->
            [window] Abrir nota en una nueva ventana
           *[tab] Abrir nota en una nueva pestaña
        }
       *[attachment] { $where ->
            [window] Abrir adjunto en una nueva ventana
           *[tab] Abrir adjunto en una nueva pestaña
        }
    }
weavero-menu-open-annotation-in =
    .label = { $type ->
        [pdf] { $where ->
            [window] Abrir en el PDF, en una nueva ventana
           *[tab] Abrir en el PDF, en una nueva pestaña
        }
        [epub] { $where ->
            [window] Abrir en el EPUB, en una nueva ventana
           *[tab] Abrir en el EPUB, en una nueva pestaña
        }
        [snapshot] { $where ->
            [window] Abrir en la instantánea, en una nueva ventana
           *[tab] Abrir en la instantánea, en una nueva pestaña
        }
        [note] { $where ->
            [window] Abrir en la nota, en una nueva ventana
           *[tab] Abrir en la nota, en una nueva pestaña
        }
       *[other] { $where ->
            [window] Abrir en el lector, en una nueva ventana
           *[tab] Abrir en el lector, en una nueva pestaña
        }
    }

weavero-menu-related-show-file =
    .label = Mostrar archivo
weavero-menu-related-copy-select-link =
    .label = Copiar enlace zotero://select
weavero-menu-related-copy-open-link =
    .label = { $target ->
        [external] Copiar enlace zotero://open (aplicación externa)
        [note] Copiar enlace zotero://note
       *[open] Copiar enlace zotero://open
    }
weavero-menu-related-add-related =
    .label = Añadir relacionado…
weavero-menu-related-remove-relation =
    .label = Quitar relación

weavero-menu-bm-pick-item =
    .label = Elegir un elemento de la biblioteca…
weavero-menu-bm-add-link =
    .label = Añadir enlace…
weavero-menu-bm-add-bookmark =
    .label = Añadir marcador
weavero-menu-bm-sort-manual =
    .label = Orden manual
weavero-menu-bm-sort-name =
    .label = Nombre
weavero-menu-bm-sort-date =
    .label = Fecha de adición
weavero-menu-bm-sort-ascending =
    .label = Ascendente
weavero-menu-bm-sort-descending =
    .label = Descendente
weavero-menu-bm-edit =
    .label = Editar marcador…
weavero-menu-bm-reset-name =
    .label = Restablecer el nombre predeterminado
weavero-menu-bm-delete =
    .label = Eliminar marcador
weavero-menu-bm-new-folder =
    .label = Nueva carpeta…
weavero-menu-bm-rename-folder =
    .label = Renombrar carpeta…
weavero-menu-bm-new-subfolder =
    .label = Nueva subcarpeta…
weavero-menu-bm-delete-folder =
    .label = Eliminar carpeta
weavero-menu-bm-collection =
    .label = { $what ->
        [library] { $bookmarked ->
            [yes] Quitar el marcador de la biblioteca
           *[no] Añadir la biblioteca a marcadores
        }
        [session] { $bookmarked ->
            [yes] Quitar el marcador de la sesión
           *[no] Añadir la sesión a marcadores
        }
       *[collection] { $bookmarked ->
            [yes] Quitar el marcador de la colección
           *[no] Añadir la colección a marcadores
        }
    }
weavero-menu-bm-collections =
    .label = { $what ->
        [library] { $bookmarked ->
            [yes] Quitar los marcadores de las bibliotecas
           *[no] Añadir las bibliotecas a marcadores
        }
       *[collection] { $bookmarked ->
            [yes] Quitar los marcadores de las colecciones
           *[no] Añadir las colecciones a marcadores
        }
    }
weavero-menu-bm-bookmark-session =
    .label = Añadir sesión a marcadores
weavero-menu-bm-session-current =
    .label = Sesión actual

weavero-menu-items-default-attachment =
    .label = { $marked ->
        [yes] { $glyph }Quitar adjunto predeterminado
       *[no] { $glyph }Establecer como adjunto predeterminado
    }

weavero-menu-section-reset-filters =
    .label = Restablecer los filtros predeterminados

weavero-menu-tab-add-to-group =
    .label = { $count ->
        [0] Añadir pestaña a un grupo
        [one] Añadir pestaña a un grupo
        [many] Añadir { $count } pestañas a un grupo
       *[other] Añadir { $count } pestañas a un grupo
    }
weavero-menu-tab-open-notes =
    .label = Abrir notas
weavero-menu-tab-move-to-main-window =
    .label = Mover a la ventana principal
weavero-menu-group-unnamed-add =
    .label = Grupo sin nombre
weavero-menu-group-saved-hint = guardado

weavero-menu-reader-copy-citation =
    .label = Copiar cita
weavero-menu-reader-copy-bibliography =
    .label = Copiar bibliografía

weavero-menu-hamburger-new-tab =
    .label = Nueva pestaña

weavero-menu-reader-add-selection-outline =
    .label = Añadir el texto seleccionado al esquema
weavero-menu-reader-add-selection-bookmarks =
    .label = Añadir el texto seleccionado a marcadores
weavero-menu-reader-add-position-bookmarks =
    .label = { $scope ->
        [library] Añadir esta posición a los marcadores de la biblioteca
       *[document] Añadir esta posición a marcadores
    }
weavero-menu-reader-add-page-bookmarks =
    .label = { $scope ->
        [library] Añadir esta página a los marcadores de la biblioteca
       *[document] Añadir esta página a marcadores
    }
weavero-menu-reader-add-position-outline =
    .label = Añadir esta posición al esquema…
weavero-menu-reader-page-anchor =
    .label = { $anchor ->
        [bottom] Parte inferior de la página { $page }
       *[top] Parte superior de la página { $page }
    }

weavero-menu-ctx-open =
    .label = Abrir
weavero-menu-ctx-open-new-window =
    .label = Abrir en una nueva ventana
weavero-menu-ctx-rename =
    .label = Renombrar…
weavero-menu-ctx-delete =
    .label = Eliminar
weavero-menu-ctx-edit-region =
    .label = Editar región…
weavero-menu-ctx-select-text =
    .label = Seleccionar texto…
weavero-menu-ctx-pin-spot =
    .label = Fijar un punto…
weavero-menu-bm-sort-location =
    .label = Ubicación
weavero-menu-outline-redetect-region =
    .label = Volver a detectar la región a partir del título
weavero-menu-outline-fix-spacing =
    .label = Corregir el espaciado
weavero-menu-outline-spacing-correct =
    .label = El espaciado es correcto
weavero-menu-outline-edit-position-pages =
    .label = Editar posición…
weavero-menu-outline-edit-position =
    .label = Editar posición
weavero-menu-outline-reset-original =
    .label = Restablecer el nombre y la región originales
weavero-menu-outline-not-box =
    .label = No es un recuadro (sección)
weavero-menu-outline-mark-box =
    .label = Marcar como recuadro / barra lateral
weavero-menu-outline-delete-entries =
    .label = Eliminar { $count } entradas
weavero-menu-outline-export-pdf =
    .label = Exportar PDF con el esquema…
weavero-menu-outline-delete-weavero =
    .label = Eliminar el esquema editado…

weavero-menu-bm-copy-to-outline =
    .label = { $count ->
        [0] Copiar al esquema
        [one] Copiar al esquema
        [many] Copiar { $count } al esquema
       *[other] Copiar { $count } al esquema
    }
weavero-menu-bm-show-parent =
    .label = Mostrar el elemento principal en la biblioteca

weavero-menu-maxspan-pair =
    .label = Maximizar en { $first } + { $second }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
weavero-menu-maxspan-all =
    .label = { $count ->
        [3] Maximizar en los tres
       *[other] Maximizar en los { $count } monitores
    }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
weavero-menu-maxspan-range =
    .label = Maximizar de { $first } a { $last }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
weavero-maxspan-monitor = { $position ->
        [left] Izquierdo
        [middle] Central
        [right] Derecho
        [top] Superior
        [bottom] Inferior
       *[number] Monitor { $number }
    }
weavero-maxspan-tip = La ventana ocupa estos monitores y deja libre la barra de tareas. Restaurar, o un doble clic en la barra de título, la devuelve a su sitio.
weavero-maxspan-tip-mixed = La ventana ocupa estos monitores y deja libre la barra de tareas. Restaurar, o un doble clic en la barra de título, la devuelve a su sitio. Estos monitores usan escalas de pantalla diferentes: la ventana se dibuja a la escala de uno de ellos.

# ---- Shared words (all interface text into Fluent, 2026-11-19) -----------
weavero-common-cancel = Cancelar
weavero-common-save = Guardar
weavero-common-close = Cerrar
weavero-common-done = Hecho
weavero-common-loading = Cargando…
weavero-common-untitled = (sin título)
weavero-common-clear-search = Borrar la búsqueda
weavero-common-alt-click-exclude = Alt+clic para excluir
weavero-key-ctrl = Ctrl
weavero-key-shift = Mayús
weavero-key-alt = Alt
weavero-key-win = Win
weavero-key-left = Izquierda
weavero-key-right = Derecha
weavero-key-up = Arriba
weavero-key-down = Abajo
weavero-key-page-up = Re Pág
weavero-key-page-down = Av Pág
weavero-reader-tip-key = { $words } ({ $key })

# ---- Backlinks and Item Links (backlinks.ts, links.ts) ----
weavero-bl-ref-title = { $kind ->
        [links] { $count ->
            [one] { $count } Enlace a elemento
           *[other] { $count } Enlaces a elementos
        }
       *[backlinks] { $count ->
            [one] { $count } Retroenlace
           *[other] { $count } Retroenlaces
        }
    }
weavero-bl-internal-tip = Enlace interno: ambos extremos están en «{ $title }»
weavero-bl-page = p. { $page }
weavero-bl-note-pos = { $at ->
        [line] línea { $value }
        [section] #{ $value }
       *[heading] encabezado
    }
weavero-bl-att-kind = { $kind ->
        [pdf] PDF
        [epub] EPUB
        [snapshot] instantánea
        [file] archivo
       *[attachment] adjunto
    }
weavero-bl-row-label = { $ref ->
        [citation] { $paged ->
            [yes] Cita en nota p. { $page }
           *[no] Cita en nota
        }
        [quote] { $paged ->
            [yes] Cita en nota, anotación p. { $page }{ $file }
           *[no] Cita en nota, anotación{ $file }
        }
       *[link] Enlace de Zotero
    }
weavero-bl-kind = { $kind ->
        [cite] Cita en nota
       *[zotero] Enlace de Zotero
    }
weavero-bl-action = { $action ->
        [select] Mostrar en la biblioteca
        [annotation] Abrir en la anotación
        [page] Abrir en la página { $page }
       *[open] Abrir
    }
weavero-bl-action-open-note = { $at ->
        [line] Abrir la nota en la línea { $value }
        [section] Abrir la nota en la sección { $value }
        [heading] Abrir la nota en el encabezado
       *[none] Abrir la nota
    }
weavero-bl-action-quote = { $form ->
        [page-cited] anotación p. { $page }, citada p. { $cited }
        [page] anotación p. { $page }
        [cited] anotación, citada p. { $cited }
        [gone] anotación, p. { $page }
       *[plain] anotación
    }
weavero-bl-chip = { $to ->
        [here] → { weavero-bl-note-pos }
        [annotation] → anotación{ $file }
        [annotation-page] → anotación p. { $page }{ $file }
        [note] → nota
        [note-pos] → nota { weavero-bl-note-pos }
        [attachment-page] → { weavero-bl-att-kind } p. { $page }
       *[attachment] → { weavero-bl-att-kind }
    }
weavero-bl-broken = { $why ->
        [library] La biblioteca no está en este perfil
       *[item] Elemento no encontrado
    }
weavero-bl-broken-why = { $why ->
        [library] El enlace nombra una biblioteca de grupo que no está en este perfil.
       *[item] Ningún elemento de la biblioteca tiene esta clave: se ha eliminado o el enlace es incorrecto.
    }
weavero-bl-card-page = Página
weavero-bl-card-comment = comentario: { $text }
weavero-bl-card-note = Nota

# ---- Hover cards (backlinks.ts) ----
weavero-card-side-source = Origen
weavero-card-side-target = Destino
weavero-card-side-item = Elemento
weavero-card-side-related = Relacionado
weavero-coll-card-items = { $count ->
        [0] Sin elementos
        [one] { $count } elemento
       *[other] { $count } elementos
    }
weavero-coll-card-foot = Haga clic para mostrarla en la biblioteca

# ---- Annotation comments (annotation.ts) ----
weavero-ann-comment-popup = Ventana emergente del comentario

# ---- Default attachment (attachments.ts) ----
weavero-defatt-legacy-title = Se han encontrado adjuntos predeterminados
weavero-defatt-legacy-running = { $count ->
        [one] La extensión Default Attachment de PikaPei está en ejecución y tiene { $count } adjunto predeterminado guardado en Mi biblioteca.
        [many] La extensión Default Attachment de PikaPei está en ejecución y tiene { $count } adjuntos predeterminados guardados en Mi biblioteca.
       *[other] La extensión Default Attachment de PikaPei está en ejecución y tiene { $count } adjuntos predeterminados guardados en Mi biblioteca.
    }
weavero-defatt-legacy-running-offer = Weavero puede hacer lo mismo, también para enlaces y notas, con una etiqueta propia.
weavero-defatt-legacy-leftover = { $count ->
        [one] Se ha encontrado { $count } adjunto predeterminado en Mi biblioteca que queda de la extensión Default Attachment de PikaPei, que no está en ejecución.
        [many] Se han encontrado { $count } adjuntos predeterminados en Mi biblioteca que quedan de la extensión Default Attachment de PikaPei, que no está en ejecución.
       *[other] Se han encontrado { $count } adjuntos predeterminados en Mi biblioteca que quedan de la extensión Default Attachment de PikaPei, que no está en ejecución.
    }
weavero-defatt-legacy-leftover-offer = Weavero puede hacerse cargo de ellos y guardar cada uno como una etiqueta propia, o dejarlos como están.
weavero-defatt-legacy-question = ¿Qué desea hacer?
weavero-defatt-legacy-import = Importar a Weavero
weavero-defatt-legacy-skip = No importar
weavero-defatt-legacy-keep = Seguir usando la extensión Default Attachment
weavero-defatt-result-title = Adjuntos predeterminados
weavero-defatt-imported = { $count ->
        [one] Se ha importado { $count } elección como la etiqueta { $tag }.
        [many] Se han importado { $count } elecciones como la etiqueta { $tag }.
       *[other] Se han importado { $count } elecciones como la etiqueta { $tag }.
    }
weavero-defatt-imported-note = Los datos propios de la extensión Default Attachment no se han tocado. Cómo eliminarlos a mano: https://mjthoraval.github.io/Weavero/features/default-attachment
weavero-defatt-other-off = La función de adjunto predeterminado de Weavero está ahora desactivada.
weavero-defatt-other-keeps = La extensión Default Attachment sigue funcionando exactamente igual que antes; Weavero nunca ha modificado ninguno de sus datos.
weavero-defatt-other-back = Puede volver a activar la versión de Weavero en Ajustes → Weavero → Enlaces y archivos → Archivos y adjuntos.
weavero-defatt-skipped = Los datos de la extensión Default Attachment se han dejado como estaban.
weavero-defatt-skipped-hint = Puede establecer un predeterminado en cualquier momento haciendo clic derecho en un elemento subordinado.

# ---- Split view (tab-split.ts) ----
weavero-split-splitter-label = Redimensionar las pestañas de la vista dividida
weavero-split-footer-more =
    .title = Vista dividida
    .aria-label = Menú de la vista dividida
weavero-split-picker-title = Añadir vista dividida
weavero-split-picker-desc = Elija una pestaña para mostrarla junto a esta.
weavero-split-picker-search = Buscar en las pestañas abiertas
weavero-split-picker-empty = No hay ninguna otra pestaña abierta.
weavero-split-tab-tip = { $side ->
        [left] { $label }, vista dividida a la izquierda
       *[right] { $label }, vista dividida a la derecha
    }

# ---- Settings pane, written by its script (prefs/index.ts) ----
weavero-pref-section-toggle = Contraer o expandir esta sección
weavero-pref-outline-key-none = Ninguno
weavero-pref-outline-key-press = Pulse las teclas…
weavero-pref-outline-key-esc-hint = Esc para cancelar
weavero-pref-outline-key-taken = { $keys } ya lo usa { $owner }.
weavero-pref-outline-key-saved = Guardado.
weavero-pref-outline-key-removed = Eliminado.

# ---- misc (index.ts, pane.ts) ----
weavero-notice-label = Weavero
weavero-notice-name = Añadido por Weavero
weavero-dialog-title = Weavero
weavero-misc-toast-dismiss = Haga clic para cerrar
weavero-misc-link-toast-title = Enlace roto
weavero-misc-link-group-no-access = Este enlace apunta a una biblioteca de grupo a la que no tiene acceso (grupo n.º { $group }).
weavero-misc-link-group-unresolved = Este enlace apunta a una biblioteca de grupo que no se ha podido resolver.
weavero-misc-link-collection-missing = La colección enlazada ya no existe (clave { $key }).
weavero-misc-link-collection-trashed = La colección enlazada está en la papelera (clave { $key }).
weavero-misc-link-search-missing = La búsqueda guardada enlazada ya no existe (clave { $key }).
weavero-misc-link-scope-collection-missing = La colección de este enlace ya no existe (clave { $key }): se seleccionan los elementos sin ella.
weavero-misc-link-scope-collection-trashed = La colección de este enlace está en la papelera (clave { $key }): se seleccionan los elementos sin ella.
weavero-misc-link-scope-search-missing = La búsqueda guardada de este enlace ya no existe (clave { $key }): se seleccionan los elementos sin ella.
weavero-misc-link-items-missing-all = Ya no existe ninguno de los { $count } elementos enlazados ({ $keys }).
weavero-misc-link-item-missing = El elemento enlazado ya no existe (clave { $key }).
weavero-misc-link-items-missing-some = { $count } de los { $total } elementos enlazados ya no existen ({ $keys }); se han seleccionado los demás.
weavero-misc-link-items-trashed = { $count } de los elementos enlazados están en la papelera ({ $keys }).
weavero-misc-link-item-trashed = El elemento enlazado está en la papelera (clave { $key }).
weavero-misc-link-file-missing = El archivo al que apunta este enlace ya no existe (clave { $key }).
weavero-misc-link-file-trashed = El adjunto del archivo enlazado está en la papelera (clave { $key }); se ha abierto de todos modos.
weavero-misc-link-note-missing = La nota a la que apunta este enlace ya no existe (clave { $key }).
weavero-misc-link-note-trashed = La nota enlazada está en la papelera (clave { $key }); se ha abierto de todos modos.
weavero-misc-link-refused-zotero = Este tipo de enlace de Zotero no se abre desde una nota ni desde un comentario: { $url }
weavero-misc-link-refused-remote-file = No se ha abierto un enlace a un archivo de otro ordenador ({ $host }).
weavero-misc-open-remote-file-title = ¿Abrir un archivo de otro ordenador?
weavero-misc-open-remote-file-message = Este enlace lleva a otro ordenador, «{ $host }»:

    { $target }

    Abrirlo conecta con ese ordenador. Ábralo solo si confía en la procedencia del enlace. Weavero no volverá a preguntar por este enlace.
weavero-misc-open-remote-file-button = Abrir
weavero-misc-open-local-file-title = ¿Abrir un archivo de este ordenador?
weavero-misc-open-local-file-message = Este enlace abre un archivo de este ordenador:

    { $target }

    Se abrirá en la aplicación que su ordenador usa para este tipo de archivo. Ábralo solo si confía en la procedencia del enlace. Weavero no volverá a preguntar por este enlace.
weavero-misc-open-local-file-button = Abrir
weavero-misc-open-app-link-title = ¿Abrir un enlace en otra aplicación?
weavero-misc-open-app-link-from-group = Este enlace procede de la biblioteca de grupo «{ $library }»:
weavero-misc-open-app-link-from-feed = Este enlace procede del canal «{ $library }»:
weavero-misc-open-app-link-from-unknown = Weavero no puede saber de qué biblioteca procede este enlace:
weavero-misc-open-app-link-readable = Más legible: { $link }
weavero-misc-open-app-link-with = Se abrirá en { $app }.
weavero-misc-open-app-link-with-default = Se abrirá en la aplicación que su ordenador usa para los enlaces «{ $scheme }».
weavero-misc-open-app-link-trust = Ábralo solo si confía en la procedencia del enlace. Weavero no volverá a preguntar por este enlace.
weavero-misc-open-app-link-button = Abrir
weavero-misc-link-local-file-not-opened = «{ $name }» no se ha abierto.
weavero-misc-link-local-file-missing = «{ $name }» no se ha abierto: ese archivo no existe en este ordenador.
weavero-misc-link-local-file-failed = «{ $name }» no se ha podido abrir.
weavero-misc-item-gone = Este elemento ya no está en sus bibliotecas.
weavero-misc-reference-not-found = No se ha encontrado esta referencia en el PDF.
weavero-misc-link-refused-title = Enlace no abierto
weavero-misc-link-refused-runnable = «{ $name }» no se ha abierto: los archivos de este tipo pueden ejecutar programas en su ordenador.
weavero-misc-open-external-title = ¿Abrir en otra aplicación?
weavero-misc-open-external-message = Zotero no puede mostrar «{ $name }», así que se abriría en la aplicación que su ordenador usa para este tipo de archivo. Ábralo solo si confía en su procedencia.
weavero-misc-open-external-button = Abrir
weavero-misc-reader-window = { $number ->
        [1] Ventana del lector
       *[other] Ventana del lector { $number }
    }
weavero-misc-update-installed = Instalado actualmente: Zotero { $version }
weavero-misc-update-other-instance = Hay otro Zotero de esta instalación abierto (otro perfil u otro usuario). Zotero espera a que se cierre para buscar e instalar actualizaciones.

# ---- count (count-popups.ts, index.ts, pane.ts) ----
weavero-count-related = { $count } Relacionado
weavero-count-title-tags = { $count ->
        [one] { $count } Etiqueta
        [many] { $count } Etiquetas
       *[other] { $count } Etiquetas
    }
weavero-count-title-manual-tags = { $count ->
        [one] { $count } Etiqueta manual
        [many] { $count } Etiquetas manuales
       *[other] { $count } Etiquetas manuales
    }
weavero-count-title-auto-tags = { $count ->
        [one] { $count } Etiqueta automática
        [many] { $count } Etiquetas automáticas
       *[other] { $count } Etiquetas automáticas
    }
weavero-count-title-backlinks = { $count ->
        [one] { $count } Retroenlace
        [many] { $count } Retroenlaces
       *[other] { $count } Retroenlaces
    }
weavero-count-title-item-links = { $count ->
        [one] { $count } Enlace a elemento
        [many] { $count } Enlaces a elementos
       *[other] { $count } Enlaces a elementos
    }
weavero-count-title-ext-links = { $count ->
        [one] { $count } Enlace externo
        [many] { $count } Enlaces externos
       *[other] { $count } Enlaces externos
    }
weavero-count-this-item = Este elemento
weavero-count-page = p. { $page }
weavero-count-tag-filter-tip = Filtrar la lista por esta etiqueta
weavero-count-empty = Ya no hay nada aquí.

# ---- scope (pane-scope.ts) ----
weavero-scope-toggle-hint = { $state ->
        [only] Solo se muestran estos · vuelva a hacer clic: mostrar todos
        [hidden] Estos están ocultos · clic: mostrarlos
       *[off] Clic: mostrar solo estos · Alt+clic: ocultar estos
    }
weavero-type-row-more = Más
weavero-type-row-more-tip = Todos los tipos y cuántos hay de cada uno
weavero-type-row-all = Todos los tipos
weavero-type-row-add = { $platform ->
        [mac] ⌘-clic
       *[other] Ctrl+clic
    }: mostrar también este, o quitarlo de nuevo
weavero-type-row-box = Un clic en su casilla hace lo mismo
weavero-type-row-todo-tip = Lo que falta y en cuántos artículos
weavero-scope-count-own = { $prep ->
        [in] En este elemento: { $count }
        [to] Hacia este elemento: { $count }
       *[on] En este elemento: { $count }
    }
weavero-scope-count-att = { $prep ->
        [in] En sus adjuntos: { $count }
        [to] Hacia sus adjuntos: { $count }
       *[on] En sus adjuntos: { $count }
    }
weavero-scope-count-note = { $prep ->
        [in] En sus notas: { $count }
        [to] Hacia sus notas: { $count }
       *[on] En sus notas: { $count }
    }
weavero-scope-count-ann = { $prep ->
        [in] En sus anotaciones: { $count }
        [to] Hacia sus anotaciones: { $count }
       *[on] En sus anotaciones: { $count }
    }
weavero-scope-count-zotero-links = Enlaces de Zotero: { $count }
weavero-scope-count-note-citations = Citas en notas: { $count }
weavero-scope-count-internal = { $what ->
        [backlinks] Retroenlaces internos: { $count } de { $total } (ambos extremos en el mismo elemento)
       *[links] Enlaces internos: { $count } de { $total } (ambos extremos en el mismo elemento)
    }
weavero-scope-count-broken = Enlaces rotos: { $count } (el elemento ya no existe o su biblioteca de grupo no está en este perfil)

# ---- hid (pane.ts, hidden collections) ----
weavero-hid-hide = Ocultar
weavero-hid-section = { $section ->
        [feeds] Canales
       *[groups] Bibliotecas de grupo
    }
weavero-hid-dot-collections = { $count ->
        [one] { $count } colección o búsqueda guardada oculta
        [many] { $count } colecciones o búsquedas guardadas ocultas
       *[other] { $count } colecciones o búsquedas guardadas ocultas
    }
weavero-hid-dot-groups = { $count ->
        [one] { $count } biblioteca de grupo oculta
        [many] { $count } bibliotecas de grupo ocultas
       *[other] { $count } bibliotecas de grupo ocultas
    }
weavero-hid-dot-libraries = { $count ->
        [one] { $count } biblioteca oculta
        [many] { $count } bibliotecas ocultas
       *[other] { $count } bibliotecas ocultas
    }
weavero-hid-dot-feeds = { $count ->
        [one] { $count } canal oculto
        [many] { $count } canales ocultos
       *[other] { $count } canales ocultos
    }
weavero-hid-dot-section = la sección { $section }
weavero-hid-dot-here = En esta ventana: { $list }
weavero-hid-dot-everywhere = { $count } entradas ocultas en todas las ventanas (ajuste de Zotero)
weavero-hid-dot-tip = { $list } — clic derecho para mostrar
weavero-hid-mgr-title = Administrador de colecciones y bibliotecas
weavero-hid-mgr-title-window = Administrador de colecciones y bibliotecas — { $window }
weavero-hid-mgr-filter = Filtrar colecciones
weavero-hid-mgr-shown = Visibles
weavero-hid-mgr-hidden = Ocultos
weavero-hid-mgr-hide-button = Ocultar →
weavero-hid-mgr-show-button = ← Mostrar
weavero-hid-mgr-show-all-button = ← Mostrar todo
weavero-hid-mgr-show-all-tip = Mostrar todo lo oculto en esta ventana (y lo que oculta el propio ajuste de Zotero)
weavero-hid-mgr-empty = Nada oculto
weavero-hid-mgr-why-groups-section = La sección Bibliotecas de grupo solo se puede ocultar mientras Mi biblioteca está visible
weavero-hid-mgr-why-last-library = La última biblioteca visible no se puede ocultar: muestre primero otra biblioteca
weavero-hid-mgr-why-heading-hide = Un encabezado: seleccione las bibliotecas que hay debajo para ocultarlas
weavero-hid-mgr-why-heading-show = Un encabezado: seleccione las bibliotecas ocultas que hay debajo para mostrarlas
weavero-hid-mgr-why-not-hidden = No está oculto: se muestra aquí por las entradas ocultas que contiene
weavero-hid-mgr-hint-groups-section = Oculto con la sección Bibliotecas de grupo: Mostrar recupera la sección
weavero-hid-mgr-hint-feeds-section = Oculto con la sección Canales: Mostrar recupera la sección
weavero-hid-mgr-hint-library = Oculto con su biblioteca: Mostrar recupera la biblioteca
weavero-hid-mgr-hint-parent = Oculto con su colección superior: Mostrar recupera la colección superior
weavero-hid-mgr-global-tip = Oculto en todas las ventanas por el propio ajuste de Zotero: Mostrar lo recupera en todas partes
weavero-hid-mgr-all-windows = (todas las ventanas)

# ---- pane (pane.ts) ----
weavero-pane-open-in-new-main-window = Nueva ventana principal
weavero-pane-open-in-new-group-window = Un nuevo grupo en una nueva ventana principal
weavero-pane-toggle-collections = Alternar panel de colecciones
weavero-pane-tags-handle-expand = Expandir el selector de etiquetas
weavero-pane-tags-handle-expand-tag = Expandir el selector de etiquetas (la lista está filtrada por la etiqueta «{ $tag }»)
weavero-pane-tags-handle-expand-tags = Expandir el selector de etiquetas (la lista está filtrada por { $count } etiquetas)
weavero-pane-tags-handle-collapse = Contraer el selector de etiquetas (arrastre para cambiar el tamaño)
weavero-pane-added-by = Añadido por { $name }
weavero-pane-url-menu-copy-link = Copiar enlace
weavero-pane-url-menu-open-split = Abrir enlace en vista dividida
weavero-pane-related-card-foot = Clic: mostrar en la biblioteca · Clic derecho para más opciones

# ---- col (pane.ts, items-list columns) ----
weavero-col-annotations = Anotaciones
weavero-col-tags = Etiquetas
weavero-col-related = Relacionado
weavero-col-backlinks = Retroenlaces
weavero-col-item-links = Enlaces a elementos
weavero-col-ext-links = Enlaces externos

# ---- pm (pane.ts, Plugins Manager) ----
weavero-pm-window-title = Administrador de extensiones
weavero-pm-search-placeholder = Buscar en las extensiones instaladas  ({ $shortcut })
weavero-pm-search-clear = Borrar
weavero-pm-time-unknown = desconocido
weavero-pm-time-just-now = ahora mismo
weavero-pm-time-minutes = hace { $count } min
weavero-pm-time-hours = { $count ->
        [one] hace { $count } hora
        [many] hace { $count } horas
       *[other] hace { $count } horas
    }
weavero-pm-time-days = { $count ->
        [one] hace { $count } día
        [many] hace { $count } días
       *[other] hace { $count } días
    }
weavero-pm-card-meta = v{ $version } · actualizada { $when }
weavero-pm-recent-frame-tip = Hasta cuándo se remonta Actualizaciones recientes
weavero-pm-recent-frame = { $days ->
        [0] Todo
        [one] Último día
       *[other] Últimos { $days } días
    }
weavero-pm-recent-frame-default = { $frame } (predeterminado)
weavero-pm-recent-heading = Actualizaciones recientes

# ---- Items-list filter: toolbar, chip bar, rows (filter.ts) ----
weavero-filter-tb-button-tip = Filtrar elementos
weavero-filter-chevron-revealed-tip = Se muestran todos los subordinados de este contenedor. Haga clic para volver a aplicar el filtro.
weavero-filter-chevron-hidden-tip = { $count ->
        [one] { $count } elemento más oculto por el filtro. Haga clic para mostrarlo.
        [many] { $count } elementos más ocultos por el filtro. Haga clic para mostrarlos.
       *[other] { $count } elementos más ocultos por el filtro. Haga clic para mostrarlos.
    }

weavero-filter-added-by-tip = Añadido por { $name }

weavero-filter-chip-order = { $field } { $op } { $value }
weavero-filter-chip-op-is = es
weavero-filter-chip-op-is-not = no es
weavero-filter-chip-op-includes = incluye
weavero-filter-chip-op-includes-all = incluye todos
weavero-filter-chip-op-includes-any = incluye alguno
weavero-filter-chip-op-excludes-any = excluye cualquiera
weavero-filter-chip-op-has = tiene
weavero-filter-chip-op-has-none-of = no tiene ninguno de
weavero-filter-chip-op-has-any-of = tiene alguno de
weavero-filter-chip-op-has-no = sin
weavero-filter-chip-source-embedded = Incrustada en el PDF
weavero-filter-chip-source-zotero = Creada en Zotero
weavero-filter-chip-tip = Haga clic para editar: abre la ventana emergente de filtros centrada en este grupo.
weavero-filter-chip-remove-tip = Quitar filtro
weavero-filter-bar-or = O
weavero-filter-bar-add = + Filtro
weavero-filter-bar-add-tip = Añadir un filtro al grupo actual (Y con los chips existentes de este grupo).
weavero-filter-bar-add-group = + Grupo O
weavero-filter-bar-add-group-tip = Iniciar un nuevo grupo O: sus filtros se combinan internamente con Y, y los resultados del grupo se suman a los de los demás.
weavero-filter-bar-clear-all = Borrar todo
weavero-filter-bar-clear-all-tip = Quitar todos los filtros activos y volver a un único grupo vacío.

weavero-filter-dim-annotation-color = Color de anotación
weavero-filter-dim-annotation-type = Tipo de anotación
weavero-filter-dim-has-comment = Tiene comentario
weavero-filter-dim-annotation-source = Origen de la anotación
weavero-filter-dim-tag = Etiqueta
weavero-filter-dim-author = Autor
weavero-filter-dim-item-type = Tipo de elemento
weavero-filter-dim-attachment-file-type = Tipo de fichero adjunto
weavero-filter-dim-added-by = Añadido por
weavero-filter-dim-has-related = Tiene relacionados
weavero-filter-dim-has-external-link = Tiene enlace externo
weavero-filter-dim-has-item-links = Tiene enlaces a elementos
weavero-filter-dim-has-bookmarks = Tiene marcadores
weavero-filter-dim-has-backlinks = Tiene retroenlaces
weavero-filter-dim-has-tag = Tiene etiqueta
weavero-filter-dim-item-note = Nota de elemento
weavero-filter-dim-standalone-note = Nota independiente
weavero-filter-dim-standalone-attachment = Adjunto independiente
weavero-filter-dim-has-abstract = Tiene resumen
weavero-filter-dim-has-doi = Tiene DOI
weavero-filter-dim-has-pmid = Tiene PMID
weavero-filter-dim-has-pmcid = Tiene PMCID
weavero-filter-dim-retracted = Retirado
weavero-filter-dim-has-url = Tiene URL
weavero-filter-dim-has-attachment = Tiene archivo adjunto
weavero-filter-dim-item-files = Elemento
weavero-filter-dim-has-annotations = Tiene anotaciones
weavero-filter-dim-has-outline = Tiene esquema editado
weavero-filter-dim-has-embedded-annotations = Tiene anotaciones incrustadas
weavero-filter-dim-publication = Publicación
weavero-filter-dim-read-status = Estado de lectura
weavero-filter-dim-in-other-library = En varias bibliotecas

weavero-filter-color-yellow = Amarillo
weavero-filter-color-red = Rojo
weavero-filter-color-green = Verde
weavero-filter-color-blue = Azul
weavero-filter-color-purple = Púrpura
weavero-filter-color-magenta = Magenta
weavero-filter-color-orange = Naranja
weavero-filter-color-gray = Gris
weavero-filter-color-black = Negro

weavero-filter-ann-type-highlight = Resaltado
weavero-filter-ann-type-underline = Subrayado
weavero-filter-ann-type-note = Nota
weavero-filter-ann-type-image = Imagen
weavero-filter-ann-type-ink = Tinta
weavero-filter-ann-type-text = Texto

weavero-filter-file-type-snapshot = Instantánea
weavero-filter-file-type-image = Imagen
weavero-filter-file-type-video = Vídeo
weavero-filter-file-type-web-link = Enlace web
weavero-filter-file-type-linked-file = Archivo enlazado
weavero-filter-file-type-other-file = Otro archivo
weavero-filter-file-type-pdf-tip = PDF: adjuntos PDF. Alt+clic: adjuntos de cualquier otro tipo. Para los elementos sin PDF, use la línea situada bajo el clip.

weavero-filter-read-status-none = Sin estado
weavero-filter-read-status-tip = { $status }

# ---- Collection set (filter.ts): several collections selected ----
weavero-filter-collset-header = { $header } — { $mode ->
        [all] en todas
       *[not-all] no en todas
    }
weavero-filter-collset-tip-all = { $kind ->
        [collections] Se muestran los elementos que están en TODAS las colecciones seleccionadas: haga clic para volver a mostrarlos todos (unión)
        [searches] Se muestran los elementos que están en TODAS las búsquedas guardadas seleccionadas: haga clic para volver a mostrarlos todos (unión)
       *[sources] Se muestran los elementos que están en TODAS las fuentes seleccionadas: haga clic para volver a mostrarlos todos (unión)
    }
weavero-filter-collset-tip-not-all = { $kind ->
        [collections] Se muestran los elementos que están en algunas, pero NO en todas las colecciones seleccionadas: haga clic para volver a mostrarlos todos (unión)
        [searches] Se muestran los elementos que están en algunas, pero NO en todas las búsquedas guardadas seleccionadas: haga clic para volver a mostrarlos todos (unión)
       *[sources] Se muestran los elementos que están en algunas, pero NO en todas las fuentes seleccionadas: haga clic para volver a mostrarlos todos (unión)
    }
weavero-filter-collset-tip-off = { $kind ->
        [collections] Mostrar solo los elementos que están en TODAS las colecciones seleccionadas (intersección). Alt+clic: los que están en algunas, pero no en todas.
        [searches] Mostrar solo los elementos que están en TODAS las búsquedas guardadas seleccionadas (intersección). Alt+clic: los que están en algunas, pero no en todas.
       *[sources] Mostrar solo los elementos que están en TODAS las fuentes seleccionadas (intersección). Alt+clic: los que están en algunas, pero no en todas.
    }
weavero-filter-collset-tip-counts = En todas: { $all ->
        [one] { $all } elemento
       *[other] { $all } elementos
    } · en algunas, pero no en todas: { $some ->
        [one] { $some } elemento
       *[other] { $some } elementos
    }

# ---- Filter popup (filter.ts) ----
weavero-filter-popup-title = Filtrar biblioteca
weavero-filter-popup-clear = Borrar
weavero-filter-popup-clear-tip = Borrar todos los filtros (mantener esta ventana abierta)
weavero-filter-popup-clear-aria = Borrar todos los filtros
weavero-filter-popup-clear-close = Borrar y cerrar

weavero-filter-kind-parent = Principal
weavero-filter-kind-attachment = Adjunto
weavero-filter-kind-note = Nota
weavero-filter-kind-annotation = Anotación
weavero-filter-kind-standalone-note-text = Texto de nota independiente
weavero-filter-kind-item-note-text = Texto de nota de elemento
weavero-filter-kind-annotation-comment = Comentario de la anotación

weavero-filter-seltarget-label = Destino de la selección:
weavero-filter-seltarget-tip = Qué tipos de fila selecciona Ctrl+A (las filas fuera del ámbito se atenúan). Déjelo vacío para el valor predeterminado inteligente: todos los tipos, o solo el tipo o tipos a los que apuntan sus filtros activos (filtros de anotación → anotaciones; filtros de tipo de elemento → elementos; ambos → ambos). Haga clic en un tipo para cambiarlo.
weavero-filter-seltarget-parent-tip = Los elementos normales se podrán seleccionar con Ctrl+A.
weavero-filter-seltarget-attachment-tip = Las filas de adjuntos (incluidos los independientes) se podrán seleccionar con Ctrl+A.
weavero-filter-seltarget-note-tip = Las notas (independientes y de elemento) se podrán seleccionar con Ctrl+A.
weavero-filter-seltarget-annotation-tip = Las filas de anotaciones se podrán seleccionar con Ctrl+A.
weavero-filter-seltarget-auto-tip = { $tip }  •  Automático: sus filtros activos solo apuntan a este tipo, así que es lo que selecciona Ctrl+A. Haga clic en cualquier tipo para establecerlo manualmente.

weavero-filter-show-nonmatching-annotations = Mostrar anotaciones que no coinciden
weavero-filter-show-nonmatching-annotations-tip = Refleja «Ocultar anotaciones que no coinciden» de Zotero (menú Ver). Si está desactivado, bajo los archivos coincidentes solo aparecen las anotaciones que coinciden con la búsqueda o el filtro actual.
weavero-filter-show-nonmatching-attachments = Mostrar adjuntos que no coinciden
weavero-filter-show-nonmatching-attachments-tip = Si está desactivado, bajo los elementos principales coincidentes solo aparecen los adjuntos que coinciden con la búsqueda o el filtro actual. Los adjuntos ocultos se llevan consigo sus anotaciones.

weavero-filter-mode-trigger-tip = Elegir qué filtrar
weavero-filter-tag-empty-all = No hay etiquetas en esta biblioteca
weavero-filter-tag-empty-match = No hay etiquetas que coincidan
weavero-filter-publication-empty-all = No hay publicaciones en esta biblioteca
weavero-filter-publication-empty-match = No hay publicaciones que coincidan
weavero-filter-author-empty-all = No hay autores de anotaciones en esta biblioteca
weavero-filter-author-empty-match = No hay autores que coincidan
weavero-filter-added-by-empty-all = No hay creadores registrados en esta biblioteca
weavero-filter-added-by-empty-match = No hay usuarios que coincidan
weavero-filter-collection-empty-all = No hay colecciones en esta biblioteca
weavero-filter-collection-empty-match = No hay colecciones que coincidan
weavero-filter-saved-search-empty-all = No hay búsquedas guardadas en esta biblioteca
weavero-filter-saved-search-empty-match = No hay búsquedas guardadas que coincidan
weavero-filter-suggest-more = +{ $count } más
weavero-filter-collection-collapse = Contraer
weavero-filter-collection-expand = Expandir

weavero-filter-pill-tip = { $exclude ->
        [yes] No { $kind }: { $value }
       *[no] { $kind }: { $value }
    }
weavero-filter-pill-kind = { $exclude ->
        [yes] No { $kind }:
       *[no] { $kind }:
    }
weavero-filter-pill-remove = Quitar
weavero-filter-tag-scope-tip = Elegir a qué categorías se aplica el filtro de etiquetas: elementos principales, adjuntos, notas, anotaciones (compartido con Tiene etiqueta).
weavero-filter-line-all-of = Todos estos
weavero-filter-line-any-publication = Cualquier publicación
weavero-filter-line-any-added-by = Cualquier «Añadido por»

weavero-filter-itype-trigger = Tipo de elemento
weavero-filter-itype-trigger-tip = Tipo de elemento: haga clic para elegir
weavero-filter-itype-not = No { $type }
weavero-filter-itype-empty = No hay tipos de elemento disponibles
weavero-filter-itype-mru-tip = { $type }: usado recientemente.

weavero-filter-qs-scope-tip = Restringir la búsqueda rápida a: elija qué tipos de fila puede mostrar la búsqueda rápida de la barra de herramientas en los resultados. Todo activado (predeterminado) significa sin restricción.
weavero-filter-qs-scope-aria = Restringir la búsqueda rápida a
weavero-filter-scope-apply-to = Aplicar a
weavero-filter-scope-arrow-tip = Elegir a qué categorías se aplica este filtro: elementos principales, adjuntos, notas, anotaciones

weavero-filter-has-tag-tip = Tiene etiqueta: elementos con al menos una etiqueta. ▾ para acotar por tipo de fila.
weavero-filter-has-related-tip = Tiene relacionados: elementos con al menos un enlace a un elemento relacionado. ▾ para acotar por tipo de fila.
weavero-filter-has-external-link-tip = Tiene enlace externo: elementos cuyo comentario de anotación o texto de nota contiene un enlace que sale de Zotero (https://, mailto:, enlaces de aplicaciones). Un enlace zotero:// corresponde a Tiene enlaces a elementos. ▾ para elegir qué textos examinar.
weavero-filter-has-item-links-tip = Tiene enlaces a elementos: elementos cuyas notas o comentarios de anotación enlazan a otro elemento de Zotero (enlaces de Zotero y citas en notas), en el propio elemento, en una nota o en una anotación. Una URL web sola corresponde a Tiene enlace externo. ▾ para elegir dónde está escrito el enlace.
weavero-filter-has-backlinks-tip = Tiene retroenlaces: elementos enlazados desde otro comentario de anotación o nota (enlaces de Zotero y citas en notas), en el propio elemento, en un subordinado o en una anotación. ▾ para elegir qué está enlazado: el elemento, sus adjuntos, notas o anotaciones.
weavero-filter-in-other-library-tip = En varias bibliotecas: elementos normales que también pertenecen a otra biblioteca (existe una copia vinculada, p. ej., arrastrada a un grupo o desde él). La sección Bibliotecas y colecciones del panel de elementos muestra cuáles.
weavero-filter-retracted-tip = Retirado: elementos normales que Zotero marca como retirados (aviso rojo de retractación en el panel de elementos), dentro de la colección o búsqueda actual.
weavero-filter-has-doi-tip = Tiene DOI: elementos normales con un DOI.
weavero-filter-has-pmid-tip = Tiene PMID: elementos normales con un PMID (campo propio o Adicional).
weavero-filter-has-pmcid-tip = Tiene PMCID: elementos normales con un PMCID (campo propio o Adicional).
weavero-filter-has-url-tip = Tiene URL: elementos normales con un campo URL.
weavero-filter-has-abstract-tip = Tiene resumen: elementos normales con un resumen no vacío.
weavero-filter-has-attachment-tip = Tiene archivo adjunto: elementos normales con al menos un archivo adjunto (PDF, EPUB, instantánea, etc.). Distinto de Nota de elemento: las notas de elemento también son filas del nivel de los adjuntos, pero tienen su propio icono en el grupo Adjunto.
weavero-filter-itemhas-label = El elemento tiene:
weavero-filter-itemhas-label-tip = Clic: el elemento tiene alguno de estos. Alt+clic: el elemento no tiene ninguno de estos.
weavero-filter-itemhas-show-tip = Mostrar la línea que filtra por los tipos de archivo que tiene un elemento
weavero-filter-itemhas-hide-tip = Ocultar esta línea
weavero-filter-itemhas-on-tip = Activo: { $filters }. Haga clic para mostrar la línea.
weavero-filter-itemhas-pdf-tip = PDF: elementos con al menos un archivo PDF. Alt+clic: elementos sin ningún archivo PDF.
weavero-filter-itemhas-epub-tip = EPUB: elementos con al menos un archivo EPUB. Alt+clic: elementos sin ningún archivo EPUB.
weavero-filter-itemhas-snapshot-tip = Instantánea: elementos con al menos una instantánea. Alt+clic: elementos sin ninguna instantánea.
weavero-filter-itemhas-image-tip = Imagen: elementos con al menos un archivo de imagen. Alt+clic: elementos sin ningún archivo de imagen.
weavero-filter-itemhas-video-tip = Vídeo: elementos con al menos un archivo de vídeo. Alt+clic: elementos sin ningún archivo de vídeo.
weavero-filter-itemhas-other-tip = Otro archivo: elementos con al menos un archivo de otro tipo. Alt+clic: elementos sin ningún archivo de otro tipo.
weavero-filter-linked-file-tip = Archivo enlazado: adjuntos guardados como enlaces a archivos externos (cualquier tipo de contenido).
weavero-filter-standalone-attachment-tip = Adjunto independiente: mostrar solo los adjuntos de primer nivel (sin elemento principal).
weavero-filter-has-bookmarks-tip = Tiene marcadores: elementos cuyos adjuntos tienen marcadores del lector guardados.
weavero-filter-has-annotations-tip = Tiene anotaciones: adjuntos de archivo con al menos una anotación.
weavero-filter-has-embedded-annotations-tip = Tiene anotaciones incrustadas: adjuntos de archivo con al menos una anotación incrustada en el PDF por un lector externo.
weavero-filter-has-outline-tip = Tiene esquema editado: adjuntos con un esquema que usted ha editado en la pestaña Esquema del lector (entradas renombradas, sus propias adiciones). NO el esquema incrustado o extraído del propio documento: eso solo se puede saber abriendo cada archivo.
weavero-filter-has-comment-tip = Tiene comentario: anotaciones con un texto de comentario no vacío.
weavero-filter-annotation-source-tip = Origen de la anotación: incrustada en el PDF por un lector externo (importada cuando Zotero abre el archivo por primera vez). Alt+clic: creada en el lector de Zotero.
weavero-filter-standalone-note-tip = Nota independiente: mostrar solo las notas de primer nivel (sin elemento principal). Junto con Nota de elemento: cualquiera de los dos tipos de nota (O).
weavero-filter-item-note-tip = Nota de elemento: mostrar solo las notas adjuntas a un elemento normal. Junto con Nota independiente: cualquiera de los dos tipos de nota (O).

# ---- Item count breakdown in the item pane (filter.ts) ----
weavero-filter-count-top-level = Primer nivel
weavero-filter-count-children = Subordinados
weavero-filter-count-annotations = Anotaciones
weavero-filter-count-unread = No leídos
weavero-filter-count-read = Leídos
weavero-filter-count-match = Coinciden
weavero-filter-count-context = Contexto
weavero-filter-count-rows = Filas
weavero-filter-count-narrowed = acotado por { $sources }
weavero-filter-count-source = { $source ->
        [filter] filtro
        [quick] búsqueda rápida
       *[advanced] búsqueda avanzada
    }

# ---- Filter popup search box menu (filter.ts) ----
weavero-menu-filter-mode-tag =
    .label = Etiqueta
weavero-menu-filter-mode-publication =
    .label = Publicación
weavero-menu-filter-mode-author =
    .label = Autor
weavero-menu-filter-mode-added-by =
    .label = Añadido por
weavero-menu-filter-mode-collection =
    .label = Colección
weavero-menu-filter-mode-saved-search =
    .label = Búsqueda guardada

# ---- Bookmarks, shared by the reader's Bookmarks pane and the library's Bookmarks dropdown (bookmarks.ts, reader-panels.ts) ----
weavero-bm-title = Marcadores
weavero-bm-search-tip = Buscar marcadores
weavero-bm-search-placeholder = Buscar marcadores…
weavero-bm-filter-tip = Filtrar marcadores
# The same button's tooltip while a chip of that popup is on (the bookmarks
# tools of the library window). $parts: what is filtered, one part per row of
# the popup, each worded by weavero-cf-part and joined with " · ".
weavero-bm-filter-tip-on = Filtro de marcadores: { $parts }
# A bookmark kind's name in that tooltip. $kind: as in
# weavero-bm-filter-kind-tip below, the same names.
weavero-bm-filter-kind-name = { $kind ->
        [library] Bibliotecas
        [collection] Colecciones
        [search] Búsquedas guardadas
        [special] Filas especiales
        [pin] Puntos fijados
        [page] Marcadores de página
        [text] Selecciones de texto
        [annotation] Anotaciones
        [item] Elementos
        [session] Sesiones
       *[link] Enlaces
    }
weavero-bm-search-no-match = Ningún marcador coincide con «{ $query }».
weavero-bm-filter-no-match = Ningún marcador coincide con el filtro actual.
weavero-bm-sort-tip = { $field ->
        [location] { $dir ->
            [asc] Ordenados por ubicación (ascendente): haga clic para cambiar (se conserva el orden manual)
           *[desc] Ordenados por ubicación (descendente): haga clic para cambiar (se conserva el orden manual)
        }
        [alpha] { $dir ->
            [asc] Ordenados por nombre (ascendente): haga clic para cambiar (se conserva el orden manual)
           *[desc] Ordenados por nombre (descendente): haga clic para cambiar (se conserva el orden manual)
        }
        [date] { $dir ->
            [asc] Ordenados por fecha de adición (ascendente): haga clic para cambiar (se conserva el orden manual)
           *[desc] Ordenados por fecha de adición (descendente): haga clic para cambiar (se conserva el orden manual)
        }
       *[manual] Ordenar marcadores
    }
weavero-bm-sort-short = { $field ->
        [location] Ubicación
        [date] Fecha
       *[alpha] Nombre
    }
weavero-bm-sort-reverse = Invertir el orden
weavero-bm-filter-title = Filtrar marcadores
weavero-bm-filter-none = No hay filtros disponibles para la lista de marcadores actual.
weavero-bm-filter-chip-ann-tip = { $count ->
        [one] { $name } — { $count } anotación — Alt+clic para excluir
        [many] { $name } — { $count } anotaciones — Alt+clic para excluir
       *[other] { $name } — { $count } anotaciones — Alt+clic para excluir
    }
weavero-bm-filter-chip-tag-tip = { $count ->
        [one] { $tag } — { $count } marcador — Alt+clic para excluir
        [many] { $tag } — { $count } marcadores — Alt+clic para excluir
       *[other] { $tag } — { $count } marcadores — Alt+clic para excluir
    }
weavero-bm-filter-type-tip = { $type ->
        [highlight] Resaltados
        [underline] Subrayados
        [note] Notas
        [text] Anotaciones de texto
        [image] Anotaciones de imagen
       *[ink] Anotaciones de tinta
    } — { $count } — Alt+clic para excluir
weavero-bm-filter-kind-tip = { $kind ->
        [library] Bibliotecas
        [collection] Colecciones
        [search] Búsquedas guardadas
        [special] Filas especiales
        [pin] Puntos fijados
        [page] Marcadores de página
        [text] Selecciones de texto
        [annotation] Anotaciones
        [item] Elementos
        [session] Sesiones
       *[link] Enlaces
    } — { $count } — Alt+clic para excluir
weavero-bm-filter-place-tip = { $count ->
        [one] { $name } — { $count } marcador — Alt+clic para excluir
        [many] { $name } — { $count } marcadores — Alt+clic para excluir
       *[other] { $name } — { $count } marcadores — Alt+clic para excluir
    }

weavero-bm-page-name = { $anchor ->
        [bottom] Página { $page } (parte inferior)
       *[top] Página { $page }
    }
weavero-bm-library-fallback = Biblioteca { $id }
weavero-bm-unnamed = Marcador
weavero-bm-folder-unnamed = Carpeta
weavero-bm-folder-default-name = Nueva carpeta

weavero-bm-prompt-new-folder = Nueva carpeta
weavero-bm-prompt-new-subfolder = Nueva subcarpeta
weavero-bm-prompt-rename-folder = Renombrar carpeta
weavero-bm-prompt-new-bookmark = Nuevo marcador
weavero-bm-prompt-name = Nombre:

weavero-bm-delete-folder-title = Eliminar carpeta
weavero-bm-delete-folder-confirm = { $count ->
        [one] ¿Eliminar «{ $name }» y su { $count } entrada?
        [many] ¿Eliminar «{ $name }» y sus { $count } entradas?
       *[other] ¿Eliminar «{ $name }» y sus { $count } entradas?
    }

weavero-bm-sublabel-in = {" "}— en { $title }

weavero-bm-edit-title = Editar marcador
weavero-bm-edit-comment-caption = Comentario

# ---- Bookmarks, the library's dropdown (bookmarks.ts) ----
weavero-bm-add-bookmarks-tip = Añadir marcadores…
weavero-bm-new-folder-tip = Nueva carpeta…
weavero-bm-empty-library = Aún no hay marcadores. Use ＋ Añadir marcadores…
weavero-bm-folder-empty = (vacía)
weavero-bm-row-in-tip = { $label } — en { $title }
weavero-bm-missing-tip-library = El destino de este marcador ya no existe. Clic derecho → Eliminar marcador para quitarlo.
weavero-bm-missing-suffix = { $text } — el destino ya no existe

weavero-bm-edit-title-caption = Título
weavero-bm-edit-default-title = Título predeterminado:
weavero-bm-edit-reset-default = Restablecer el predeterminado
weavero-bm-comment-kept = Su texto sigue en la ventana «Editar marcador»: cópielo antes de cerrarla.
weavero-bm-add-link-title = Añadir marcador de enlace
weavero-bm-unsaved = Weavero no pudo leer sus marcadores al iniciar Zotero, por lo que los cambios hechos ahora no se guardan. El archivo está intacto. Reinicie Zotero para volver a intentarlo.
weavero-outline-unsaved = Weavero no pudo leer sus esquemas al iniciar Zotero, por lo que los cambios hechos ahora no se guardan. El archivo está intacto. Reinicie Zotero para volver a intentarlo.
weavero-ann-order-unsaved = Weavero no pudo leer la clasificación, el orden, el filtro y las fechas elegidos para sus anotaciones, por lo que los cambios hechos ahora no se guardan. El archivo está intacto. Reinicie Zotero para volver a intentarlo.

# ---- Bookmarks, the reader's Bookmarks pane (reader-panels.ts) ----
weavero-bm-scope = { $scope ->
        [document] Documento
       *[library] Biblioteca
    }
weavero-bm-scope-tip = Clic: cambiar de ámbito. Ctrl+clic: combinar ambos ámbitos (mostrarlos juntos).

weavero-bm-section = { $section ->
        [local] Este documento
        [global] En otros lugares
       *[library] Global
    }
weavero-bm-empty-section = { $section ->
        [local] Haga clic derecho en la página o arrastre aquí una anotación.
        [global] Use + para añadir a marcadores un elemento, una colección o un enlace.
       *[library] Use + para añadir a marcadores un elemento, una colección, una biblioteca o una búsqueda guardada: aparecen aquí en todos los documentos.
    }
weavero-bm-add-tip = Añadir marcador
weavero-bm-new-folder-section-tip = Nueva carpeta en esta sección
weavero-bm-add-library-tip = Añadir marcador a la biblioteca
weavero-bm-new-folder-library-tip = Nueva carpeta en la biblioteca

weavero-bm-missing-tip-reader = El destino de este marcador ya no existe. Clic derecho → Eliminar para quitarlo.

weavero-bm-delete-selected-confirm = { $count ->
        [one] ¿Eliminar { $count } marcador seleccionado? Las carpetas se eliminan con su contenido.
        [many] ¿Eliminar { $count } marcadores seleccionados? Las carpetas se eliminan con su contenido.
       *[other] ¿Eliminar { $count } marcadores seleccionados? Las carpetas se eliminan con su contenido.
    }

weavero-bm-link-dialog-text = Texto
weavero-bm-link-dialog-apply = Aplicar

weavero-bm-hover-kind = { $kind ->
        [location] Ubicación
        [text] Texto seleccionado
        [collection] Colección
        [library] Biblioteca
        [search] Búsqueda guardada
        [missing] Elemento (no encontrado)
        [session] Sesión
       *[item] Elemento
    }
weavero-bm-hover-page = Página { $page }
weavero-bm-hover-source = en: { $title }
weavero-bm-hover-expand = { $state ->
        [expanded] Contraer ▴
       *[collapsed] Expandir ▾
    }
weavero-bm-hover-meta = { $what ->
        [default] Predeterminado: { $value }
        [created] Creado: { $value }
       *[bookmarked] Añadido a marcadores: { $value }
    }

weavero-bm-note-pinned-page = Marcador fijado en la página { $page }. Arrastre la chincheta para ajustarlo.
weavero-bm-note-pinned = Marcador fijado. Arrastre la chincheta para ajustarlo.
weavero-bm-note-added-pin = Marcador añadido. Arrastre la chincheta para ajustarlo.
weavero-bm-note-added-selection = Marcador añadido a partir de la selección.
weavero-bm-note-text-not-located = No se ha podido localizar el texto del marcador.
weavero-bm-note-no-text-stayed = No hay texto ahí: el marcador se ha quedado donde estaba.
weavero-bm-note-copy-nothing = Nada que copiar: el marcador no tiene región de selección.
weavero-bm-note-copied-outline = { $count ->
        [one] Se ha copiado { $count } marcador al esquema.
        [many] Se han copiado { $count } marcadores al esquema.
       *[other] Se han copiado { $count } marcadores al esquema.
    }

weavero-menu-bm-add-bookmark-more =
    .label = Añadir marcador…
weavero-menu-bm-add-library-bookmark =
    .label = Añadir marcador de biblioteca…
weavero-menu-bm-thumb-add-pages =
    .label = { $count ->
        [one] Añadir esta página a marcadores
        [many] Añadir estas { $count } páginas a marcadores
       *[other] Añadir estas { $count } páginas a marcadores
    }

# ---- Reader panels, shared words (reader-panels.ts) ----
weavero-rpanel-selection-default = Selección
weavero-rpanel-pinned-spot = Punto fijado
weavero-rpanel-anchor = { $anchor ->
        [point] Punto fijado
        [bottom] Parte inferior de la página
       *[top] Parte superior de la página
    }
weavero-rpanel-page-short = p. { $page }
weavero-rpanel-pin-drag-tip = Arrastre para mover

weavero-rpanel-page-numbers = Números de página
weavero-rpanel-page-numbers-show = Mostrar
weavero-rpanel-page-numbers-hide = Ocultar
weavero-rpanel-sort-by = Ordenar por

weavero-rpanel-filter-clear = Borrar
    .title = Borrar todos los filtros (mantener esta ventana abierta)
    .aria-label = Borrar todos los filtros
weavero-rpanel-filter-clear-close = Borrar y cerrar

weavero-rpanel-note-select-text = Seleccione texto en el documento (Esc para cancelar).
weavero-rpanel-note-cancelled = Cancelado.
weavero-rpanel-note-drop-pin = Vaya a un punto y haga clic para colocar la chincheta (Esc para cancelar).
weavero-rpanel-note-pin-cancelled = Chincheta cancelada.
weavero-rpanel-note-no-text = No hay texto en ese punto.
weavero-rpanel-note-no-position = No se ha podido leer esa posición.
weavero-rpanel-note-rm-jump = Desactive el modo lectura para saltar a esta ubicación.

weavero-rpanel-ann-kind = { $type ->
        [highlight] Resaltado
        [underline] Subrayado
        [note] Nota
        [text] Anotación de texto
        [image] Anotación de imagen
        [ink] Anotación de tinta
       *[other] Anotación
    }

weavero-rpanel-dialog-name = Nombre
weavero-rpanel-dialog-reset-name = Restablecer
weavero-rpanel-dialog-position = Posición
weavero-rpanel-dialog-ok = Aceptar
weavero-rpanel-dialog-page = { $count ->
        [0] Página
       *[other] Página (1–{ $max })
    }
weavero-rpanel-dialog-default-name = Nombre predeterminado: { $name }

weavero-rpanel-layout-sidebar =
    .label = Barra lateral
weavero-rpanel-layout-outline =
    .label = Panel de esquema
weavero-rpanel-layout-context-pane =
    .label = Panel contextual
weavero-rpanel-layout-selector =
    .label = Selector de colores y etiquetas
weavero-rpanel-layout-menu =
    .label = Composición

weavero-rpanel-selector-handle-tip = { $state ->
        [folded-marked] Mostrar el selector de colores y etiquetas (hay una selección activa: filtra el panel y el documento)
        [folded-out] Mostrar el selector de colores y etiquetas (hay algo excluido: oculto en el panel y en el documento)
        [folded-both] Mostrar el selector de colores y etiquetas (hay una selección activa y algo excluido: filtran el panel y el documento)
        [folded] Mostrar el selector de colores y etiquetas
       *[open] Ocultar el selector de colores y etiquetas
    }
weavero-annstrip-out = excluido
weavero-annstrip-out-tip = { $name }: excluido, oculto en el panel y en el documento · clic: volver a mostrar
weavero-annstrip-hint = Clic: mostrar solo esto · Alt+clic: excluirlo
weavero-annstrip-menu-exclude = { $kind ->
        [colors] Excluir color
        [tags] Excluir etiqueta
       *[authors] Excluir persona
    }
weavero-annstrip-menu-clear = Borrar exclusiones

weavero-rpanel-thumb-copy-links =
    .label = { $count ->
        [one] Copiar enlace a esta página
        [many] Copiar enlaces a { $count } páginas
       *[other] Copiar enlaces a { $count } páginas
    }

# ---- Annotations pane: sort and dates (reader-panels.ts) ----
weavero-rpanel-ann-title = Anotaciones
weavero-rpanel-ann-sort-tip = Ordenación de anotaciones
weavero-rpanel-ann-sort-direction = Alternar el sentido de la ordenación
weavero-rpanel-ann-sort-field = { $field ->
        [position] Posición
        [dateAdded] Fecha de adición
        [dateModified] Fecha de modificación
        [manual] Manual
       *[other] { $field }
    }
weavero-rpanel-ann-sort-manual-row = Manual (arrastre para reordenar)
weavero-rpanel-ann-show-on-cards = Mostrar en las tarjetas
weavero-rpanel-ann-date-added = Añadida: { $date }
weavero-rpanel-ann-date-modified = Modificada: { $date }
weavero-rpanel-ann-date-added-full = Fecha de adición: { $date }
weavero-rpanel-ann-date-modified-full = Fecha de modificación: { $date }

# ---- Annotation filters: the reader's funnel and the annotations pane's (reader-panels.ts) ----
weavero-annfilter-toolbar-tip = Filtrar anotaciones
weavero-annfilter-popup-title = { $kind ->
        [list] Filtrar el panel de anotaciones
       *[reader] Filtrar anotaciones
    }
weavero-annfilter-empty = No hay anotaciones en este documento.

weavero-annfilter-pane-tip-head = Filtrar el panel de anotaciones (el documento conserva todas las anotaciones)
weavero-annfilter-pane-tip-state = { $state ->
        [departs] { $hidden ->
            [0] Este documento se aparta del predeterminado: se muestran todas las anotaciones
            [one] Este documento se aparta del predeterminado: oculta aquí { $hidden } anotación
           *[other] Este documento se aparta del predeterminado: oculta aquí { $hidden } anotaciones
        }
       *[default] { $hidden ->
            [0] Sigue el predeterminado: se muestran todas las anotaciones
            [one] Sigue el predeterminado: oculta aquí { $hidden } anotación
           *[other] Sigue el predeterminado: oculta aquí { $hidden } anotaciones
        }
    }

weavero-annfilter-clear-all = Borrar todo
    .title = Mostrar todas las anotaciones de este documento. Es una elección propia de este documento: el predeterminado sigue igual; Restablecer vuelve a seguirlo.
weavero-annfilter-reset = Restablecer
    .title = Volver al predeterminado
weavero-annfilter-back-close = Volver al predeterminado y cerrar

weavero-annfilter-count = { $hidden ->
        [0] Se muestran todas las anotaciones
        [one] { $hidden } de { $total } oculta en el panel
       *[other] { $hidden } de { $total } ocultas en el panel
    }
    .title = El documento sigue conteniendo todas las anotaciones; solo se filtra este panel.
weavero-annfilter-scope = { $scope ->
        [document] Solo este documento
       *[default] Predeterminado para todos los documentos
    }
    .title = { $scope ->
        [document] Este documento tiene su propio filtro; los demás documentos siguen el predeterminado.
       *[default] Este filtro es el predeterminado con el que empiezan todos los documentos.
    }
weavero-annfilter-default-note = { $all ->
        [yes] { $hidden ->
            [0] Predeterminado: todo · aquí no oculta ninguna
           *[other] Predeterminado: todo · aquí oculta { $hidden }
        }
       *[no] { $hidden ->
            [0] Predeterminado: { $parts } · aquí no oculta ninguna
           *[other] Predeterminado: { $parts } · aquí oculta { $hidden }
        }
    }
weavero-annfilter-default-note-tip = El filtro predeterminado, que este documento no usa:
weavero-annfilter-default-shows-everything = (muestra todo)
weavero-annfilter-default-note-reset = Restablecer lo aplica aquí.
weavero-annfilter-use-default = Usar como predeterminado
    .title =
        Hacer de este filtro, tal como está, el predeterminado para todos los documentos
        Alt+clic para AÑADIR sus chips al predeterminado existente en lugar de sustituirlo
weavero-annfilter-clear-default = Borrar el predeterminado
    .title = Volver a mostrar todas las anotaciones en todos los documentos (borra el predeterminado, no este documento)
weavero-annfilter-part-of-default = Forma parte del filtro predeterminado

weavero-annfilter-desc-not = no { $name }
weavero-annfilter-desc-person = { $who ->
        [added] añadida por { $name }
       *[modified] modificada por { $name }
    }
weavero-annfilter-flag = { $flag ->
        [comment] { $has ->
            [yes] Tiene comentario
           *[no] Sin comentario
        }
        [tag] { $has ->
            [yes] Tiene etiqueta
           *[no] Sin etiqueta
        }
        [related] { $has ->
            [yes] Tiene relacionados
           *[no] Sin relacionados
        }
        [link] { $has ->
            [yes] Tiene enlace externo
           *[no] Sin enlace externo
        }
        [itemLinks] { $has ->
            [yes] Tiene enlaces a elementos
           *[no] Sin enlaces a elementos
        }
       *[backlinks] { $has ->
            [yes] Tiene retroenlaces
           *[no] Sin retroenlaces
        }
    }
weavero-annfilter-unit-short = { $unit ->
        [m] min
        [h] h
        [y] a
       *[d] d
    }
weavero-annfilter-desc-date-last = { $field ->
        [added] { $neg ->
            [yes] Añadida: fuera de los últimos { $count } { weavero-annfilter-unit-short }
           *[no] Añadida: últimos { $count } { weavero-annfilter-unit-short }
        }
       *[modified] { $neg ->
            [yes] Modificada: fuera de los últimos { $count } { weavero-annfilter-unit-short }
           *[no] Modificada: últimos { $count } { weavero-annfilter-unit-short }
        }
    }
weavero-annfilter-desc-date-range = { $field ->
        [added] { $neg ->
            [yes] Añadida: fuera de { $from } a { $to }
           *[no] Añadida: de { $from } a { $to }
        }
       *[modified] { $neg ->
            [yes] Modificada: fuera de { $from } a { $to }
           *[no] Modificada: de { $from } a { $to }
        }
    }

weavero-annfilter-chip-tip = { $name }
weavero-annfilter-color-black = Negro
weavero-annfilter-tag-tip = Etiqueta: { $tag }
weavero-annfilter-tile-tip = { $tile ->
        [comment] Tiene comentario: anotaciones con un texto de comentario no vacío.
        [tag] Tiene etiqueta: anotaciones con al menos una etiqueta.
        [related] Tiene relacionados: anotaciones con al menos un enlace a un elemento relacionado.
        [link] Tiene enlace externo: anotaciones cuyo comentario contiene un enlace que sale de Zotero (https://, mailto:, enlaces de aplicaciones); un enlace zotero:// corresponde a Tiene enlaces a elementos.
        [itemLinks] Tiene enlaces a elementos: anotaciones cuyo comentario enlaza a otro elemento de Zotero.
       *[backlinks] Tiene retroenlaces: anotaciones a las que enlaza otro comentario o nota.
    }
weavero-annfilter-head = { $head ->
        [addedBy] Añadida por
        [modifiedBy] Modificada por
       *[date] Fecha
    }
weavero-annfilter-person-tip = { $who ->
        [added] Añadida por { $name }
       *[modified] Modificada por { $name }
    }

weavero-annfilter-date-field = { $field ->
        [added] Añadida
       *[modified] Modificada
    }
weavero-annfilter-unit = { $unit ->
        [m] minutos
        [h] horas
        [y] años
       *[d] días
    }
weavero-annfilter-date-last = Últimos
weavero-annfilter-date-last-tip = { $field ->
        [added] Añadida en los últimos N { weavero-annfilter-unit }
       *[modified] Modificada en los últimos N { weavero-annfilter-unit }
    }
weavero-annfilter-date-window-aria = { $field ->
        [added] Tamaño del intervalo de adición
       *[modified] Tamaño del intervalo de modificación
    }
weavero-annfilter-unit-tip = Unidad del intervalo
weavero-annfilter-date-custom = Personalizado
weavero-annfilter-date-custom-tip = { $field ->
        [added] Intervalo personalizado de fechas de adición
       *[modified] Intervalo personalizado de fechas de modificación
    }
weavero-annfilter-bound = { $bound ->
        [from] desde
       *[to] hasta
    }
weavero-annfilter-range-aria = { $field ->
        [added] { $bound ->
            [from] Intervalo de adición desde
           *[to] Intervalo de adición hasta
        }
       *[modified] { $bound ->
            [from] Intervalo de modificación desde
           *[to] Intervalo de modificación hasta
        }
    }
weavero-annfilter-cal-head = { $field ->
        [added] { $bound ->
            [from] Añadida — desde
           *[to] Añadida — hasta
        }
       *[modified] { $bound ->
            [from] Modificada — desde
           *[to] Modificada — hasta
        }
    }
weavero-annfilter-bound-invalid = { $bound ->
        [from] No se aplica: es posterior a la fecha «hasta»
       *[to] No se aplica: es anterior a la fecha «desde»
    }
weavero-annfilter-bound-applied = { $bound ->
        [from] Filtrando desde el { $date }
       *[to] Filtrando hasta el { $date }
    }
weavero-annfilter-bound-clear = { $bound ->
        [from] Borrar «desde»
       *[to] Borrar «hasta»
    }
weavero-annfilter-cal-conflict = Entraría en conflicto con el otro límite

weavero-annfilter-hide-reader = Ocultar las anotaciones en el lector
    .title = Ocultar las marcas de anotación en la vista del documento (la lista de la barra lateral no se ve afectada).

# ---- Outline: the reader's Outline pane (reader-panels.ts) ----
weavero-outline-title = Esquema
weavero-outline-entry-tip = Esquema (Weavero)
weavero-outline-add-tip = Añadir una nueva entrada al esquema
weavero-outline-source = { $source ->
        [embedded] Incrustado
        [weavero] Editado
        [zotero] Zotero
        [none] Ninguno
        [readingMode] Modo lectura
       *[extracted] Extraído
    }
weavero-outline-source-head = { $switch ->
        [yes] Origen del esquema (clic para cambiarlo):
        [menu] Origen del esquema (clic para abrir el menú):
       *[no] Origen del esquema:
    }
weavero-outline-source-meaning = { $source ->
        [embedded] el esquema guardado dentro del archivo del documento
        [weavero] su copia editada de este esquema
        [zotero] el esquema extraído por el propio Zotero, sin cambios
        [zoteroSame] el esquema extraído por el propio Zotero, sin cambios; la extracción de Weavero es idéntica para este PDF
        [embeddedSame] el esquema guardado dentro del archivo del documento; la extracción de Weavero es idéntica para este PDF
        [embeddedFirst] el esquema guardado dentro del archivo del documento; se muestra primero: la extracción de Weavero no coincide con él
        [none] no se encontró ningún esquema en este documento
        [readingMode] los encabezados del texto del modo lectura (solo en modo lectura)
       *[extracted] el esquema de Weavero, creado a partir de los datos de estructura de Zotero para este PDF
    }
weavero-outline-source-line = { $current ->
        [yes] ✓ { $label }: { $meaning }
       *[no] { $label }: { $meaning }
    }
weavero-outline-source-actions-hint = { $can ->
        [export] Clic derecho para exportar un PDF con este esquema.
        [both] Clic derecho para exportar un PDF con este esquema o para eliminar el esquema editado.
       *[delete] Clic derecho para eliminar el esquema editado.
    }
weavero-outline-pdf-ask-title = Exportar un PDF con este esquema
weavero-outline-pdf-ask-new-file = Weavero escribe un PDF nuevo en la carpeta que usted elija. El PDF de Zotero no se modifica.
weavero-outline-pdf-ask-entries = { $count ->
        [one] El esquema tiene { $count } entrada.
       *[other] El esquema tiene { $count } entradas.
    }
weavero-outline-pdf-ask-no-place = { $count ->
        [one] { $count } entrada no tiene un lugar en el PDF: se exporta sin enlace.
       *[other] { $count } entradas no tienen un lugar en el PDF: se exportan sin enlace.
    }
weavero-outline-pdf-ask-past-end = { $count ->
        [one] { $count } entrada apunta a una página que este PDF no tiene: lleva a la última página.
       *[other] { $count } entradas apuntan a páginas que este PDF no tiene: llevan a la última página.
    }
weavero-outline-pdf-ask-replaces = Este PDF ya tiene un esquema propio. En el PDF nuevo, este esquema lo sustituye.
weavero-outline-pdf-ask-names = Las anotaciones de una biblioteca de grupo llevan los nombres de los miembros que las hicieron.
weavero-outline-pdf-ask-annotations = Incluir las anotaciones de Zotero ({ $count })
weavero-outline-pdf-ask-ok = Elegir ubicación…
weavero-outline-pdf-untitled = Sin título
weavero-outline-pdf-working = Exportando el PDF…
weavero-outline-pdf-done = Exportado: { $name }
weavero-outline-pdf-refused = No se puede añadir un esquema a este PDF de forma segura.
weavero-outline-pdf-reason = { $why ->
        [encrypted] Está cifrado: lo protegen una contraseña o restricciones.
        [signed] Está firmado digitalmente. Tras cualquier añadido, los lectores de PDF podrían indicar que se modificó después de la firma.
        [certified] Está certificado por su autor, que limitó los cambios permitidos.
        [xfa] Es un formulario XFA, cuyas páginas no se guardan como en los demás PDF.
        [damaged] Su estructura está dañada. Los lectores de PDF solo pueden abrirlo haciendo suposiciones, y cada uno puede suponer algo distinto.
        [not-pdf] El archivo no es un PDF o le falta el final.
        [too-large] Es demasiado grande, o su construcción impediría a algunos lectores de PDF abrir el archivo nuevo.
        [missing] Su archivo no está en este ordenador.
       *[unsupported] Usa una función de PDF que Weavero aún no admite.
    }
weavero-outline-pdf-failed = No se pudo exportar el PDF.
weavero-outline-pdf-not-written = { $why ->
        [full] No hay suficiente espacio libre en este disco.
        [access] Weavero no tiene permiso para escribir en esta carpeta.
       *[busy] No se pudo reemplazar «{ $name }». Puede que esté abierto en otro programa.
    }
weavero-outline-pdf-unchanged = No se exportó ningún PDF y el PDF original no ha cambiado.
weavero-outline-pdf-place = { $why ->
        [original] Este es el PDF original. Weavero nunca lo sobrescribe.
        [linked] Este archivo está enlazado en Zotero. Weavero nunca lo sobrescribe.
        [linked-folder] Esta carpeta está en el directorio base de sus archivos enlazados, donde Weavero no escribe nada.
        [zotero-folder] Esta carpeta está en el directorio de datos de Zotero, donde Weavero no escribe nada.
        [unsure] Weavero no pudo comprobar si este archivo está enlazado en Zotero, así que no lo sobrescribe.
       *[exists] Ya hay allí un archivo llamado «{ $name }».
    }
weavero-outline-pdf-place-again = Elija otra ubicación u otro nombre. No se ha escrito nada.
weavero-outline-references = Referencias

weavero-outline-empty = { $state ->
        [curated] Su esquema está vacío.
        [extracting] Extrayendo el esquema…
       *[none] No hay esquema para este documento.
    }
weavero-outline-empty-hint = Seleccione texto en el documento y luego clic derecho → { weavero-menu-reader-add-selection-outline.label }.
weavero-outline-create-button = Crear un esquema
    .title = Iniciar un esquema editable para este documento
weavero-outline-search-no-match = Ninguna entrada del esquema coincide con la búsqueda.

weavero-olv-views = Vistas del esquema
weavero-olv-view = { $kind ->
    [figure] Figuras
    [table] Tablas
    [equation] Ecuaciones
   *[section] Secciones
 }
weavero-olv-view-tip = { $kind ->
    [figure] Figuras ({ $count })
    [table] Tablas ({ $count })
    [equation] Ecuaciones ({ $count })
   *[section] Secciones ({ $count })
 }
weavero-olv-tile-hint = { $state ->
    [on] Estos se muestran · vuelva a hacer clic: quitarlos
   *[off] Clic: mostrar también estos · Alt+clic: ocultar estos
 }
weavero-olv-view-none = { $kind ->
    [figure] No se encontraron figuras en este documento
    [table] No se encontraron tablas en este documento
    [equation] No se encontraron ecuaciones numeradas en este documento
   *[section] No se encontraron secciones en este documento
 }
weavero-olv-no-match = { $kind ->
    [figure] Ninguna figura coincide con la búsqueda.
    [table] Ninguna tabla coincide con la búsqueda.
    [several] Nada coincide con la búsqueda.
   *[equation] Ninguna ecuación coincide con la búsqueda.
 }
weavero-menu-olv-copy-caption =
    .label = Copiar leyenda
weavero-menu-olv-mentions = Menciones encontradas en el texto
weavero-olv-mentions-tip = Menciones encontradas en el texto
weavero-olv-mentions-head = Menciones · { $count }
weavero-olv-came = Volver al lugar de donde vino
weavero-olv-pages = { $count ->
    [1] p. { $pages }
   *[other] pp. { $pages }
 }
weavero-looks-layers = Marcas, enlaces y colores en el PDF
weavero-looks-layers-tip = Las marcas del margen, los enlaces que Weavero añade en las palabras, los colores y los distintivos de las anotaciones. Los enlaces que vienen con Referencias se quedan.
weavero-looks-colors = Colores de secciones, figuras, tablas y ecuaciones
weavero-looks-colors-tip = Los colores de las palabras que nombran una sección, una figura, una tabla o una ecuación
weavero-looks-previews = Vistas previas al pasar el ratón
weavero-looks-previews-tip = Zotero abre estas ventanas emergentes al señalar una cita, una figura, una ecuación o un enlace. Weavero añade las figuras y ecuaciones enteras, la entrada citada resaltada y las tarjetas de las referencias. Desactivado, no se abre ninguna
weavero-looks-own = Añadido por Weavero
weavero-looks-zotero = Integrado en Zotero, mejorado por Weavero
weavero-olv-caption-more = { $state ->
    [less] Mostrar menos
   *[more] Mostrar más
 }
weavero-olv-source-tip = { $to ->
    [paper] Abrir el artículo citado
    [library] Mostrar el artículo citado en la biblioteca
   *[entry] Mostrar en la lista de referencias
 }
weavero-olv-modes = Presentación del esquema
weavero-olv-mode-tip = { $mode ->
    [graph] Vista gráfica
   *[text] Vista de texto
 }
weavero-olv-mode-none = No se encontraron figuras, tablas ni ecuaciones numeradas en este documento
weavero-olv-size-tip = { $platform ->
    [mac] ⌘
   *[other] Ctrl
 }+rueda cambia el tamaño de las figuras
weavero-olv-all-hidden = Todo está oculto.
weavero-olv-show-all = Mostrar todo

weavero-outline-row-tip = Doble clic para renombrar, clic derecho para más opciones
weavero-outline-kind-box-tip = Barra lateral / recuadro
weavero-outline-pin-title = Punto fijado de la página { $page }

weavero-outline-entries-tree = Árbol de entradas
weavero-outline-hint-dblclick = Doble clic, { $key }
weavero-outline-text-size = Tamaño del texto
weavero-outline-size = { $size ->
        [zotero] Esquema de Zotero
        [itemPane] Panel de elementos de Zotero
       *[fixed] Fijo
    }
weavero-outline-size-label = { $size ->
        [zotero] Esquema de Zotero, { $px } px
       *[itemPane] Panel de elementos de Zotero, { $px } px
    }

weavero-outline-reset-original-tip = { $exact ->
        [yes] El nombre y la región vuelven a los originales: «{ $name }».
       *[no] El nombre vuelve a «{ $name }»; la región se detecta de nuevo a partir de ese nombre.
    }

weavero-outline-revert-question = ¿Eliminar el esquema editado de este documento?
weavero-outline-revert-detail = { $accel ->
        [none] Su esquema editado ({ $what }) se elimina; Deshacer en esta pestaña lo recupera. El esquema propio del documento no cambia.
       *[other] Su esquema editado ({ $what }) se elimina; Deshacer ({ $accel }) en esta pestaña lo recupera. El esquema propio del documento no cambia.
    }
weavero-outline-revert-count = { $what ->
        [renamed] { $count } renombradas
        [added] { $count } añadidas por usted
       *[entries] { $count } entradas
    }

weavero-outline-prompt-new-title = Título de la nueva entrada del esquema:
weavero-outline-edit-position-title = Editar posición

weavero-outline-region-save-text = Guardar región y texto
weavero-outline-region-save = Guardar región
weavero-outline-note-region-editor = { $what ->
        [label] Arrastre las asas para cambiar la forma de la región: { weavero-outline-region-save-text } también recarga el rótulo; { weavero-outline-region-save } lo conserva. (Enter = { weavero-outline-region-save-text }, Esc = cancelar.)
       *[title] Arrastre las asas para cambiar la forma de la región: { weavero-outline-region-save-text } también recarga el título; { weavero-outline-region-save } lo conserva. (Enter = { weavero-outline-region-save-text }, Esc = cancelar.)
    }

weavero-outline-note-added-selection = Se ha añadido «{ $title }» a partir de la selección.
weavero-outline-note-added-selection-text = Se ha añadido «{ $title }» a partir de la selección ({ $text }).
weavero-outline-note-added-selection-plain = Se ha añadido «{ $title }» a partir de la selección.
weavero-outline-note-added-anchor = { $anchor ->
        [bottom] Se ha añadido «{ $title }» → parte inferior de la página { $page }.
       *[top] Se ha añadido «{ $title }» → parte superior de la página { $page }.
    }
weavero-outline-note-position = { $anchor ->
        [bottom] Posición: parte inferior de la página { $page }.
       *[top] Posición: parte superior de la página { $page }.
    }
weavero-outline-note-pinned = Fijado. Escriba su título (Enter para conservarlo); arrastre la chincheta para ajustarlo.
weavero-outline-note-target-pinned-page = Destino fijado en la página { $page }. Arrastre la chincheta para ajustarlo.
weavero-outline-note-target-pinned = Destino fijado. Arrastre la chincheta para ajustarlo.
weavero-outline-note-pin-saved = Posición de la chincheta guardada.
weavero-outline-note-target-selection = Destino establecido a partir de la selección.
weavero-outline-note-no-pin-rm = No se pueden colocar chinchetas en el modo lectura.
weavero-outline-note-anchor-pdf-only = Los anclajes de página solo son para PDF.
weavero-outline-note-pin-gone = El destino de esta chincheta ya no está en el documento: la página se ha representado de otra forma. Arrastre una nueva chincheta para volver a anclarla.
weavero-outline-note-entry-gone = El destino de esta entrada ya no está en el documento.
weavero-outline-note-outline-changed = El esquema acaba de cambiar: no se ha editado nada.
weavero-outline-note-rm-not-found = No se ha podido localizar esta entrada en el texto del modo lectura.
weavero-outline-note-rm-not-ready = La vista del modo lectura no está lista.
weavero-outline-note-rm-unmapped = No se ha podido trasladar esa selección al documento.
weavero-outline-note-text-not-found-doc = No se ha encontrado ese texto en el documento: la región no cambia.
weavero-outline-note-text-not-found-page = No se ha encontrado ese texto en la página: la región no cambia.
weavero-outline-note-no-anchor = No se ha podido anclar a ese texto.
weavero-outline-note-open-pdf-view = Abra la vista PDF para editar la región.
weavero-outline-note-no-selectable-text = Esta página no tiene texto seleccionable al que ajustarse.
weavero-outline-note-title-updated = Título actualizado. Para mover el resaltado en consecuencia, clic derecho → { weavero-menu-outline-redetect-region.label }.
weavero-outline-note-spacing-cleaned = { $count ->
        [one] Se ha corregido el espaciado de { $count } título.
        [many] Se ha corregido el espaciado de { $count } títulos.
       *[other] Se ha corregido el espaciado de { $count } títulos.
    }
weavero-outline-note-spacing-unchanged = No ha cambiado nada: si un título ya es correcto, use «{ weavero-menu-outline-spacing-correct.label }» para descartar el aviso.

weavero-outline-key-action = { $action ->
        [selection] Añadir el texto seleccionado al esquema
        [pin] Fijar un punto en el esquema
        [anchorTop] Añadir la parte superior de la página al esquema
       *[anchorBottom] Añadir la parte inferior de la página al esquema
    }
weavero-outline-key-space = Espacio
weavero-outline-key-owner = { $owner ->
        [hand] la herramienta de mano del lector (y el resaltado de Leer en voz alta)
        [select] la herramienta de selección del lector
        [read-aloud] Leer en voz alta (subrayado)
        [next-page] página siguiente
        [previous-page] página anterior
        [rotate] girar páginas
        [pdf-sidebar] la barra lateral del PDF
        [colors] los colores de anotación
        [navigation] la lectura y la navegación en el lector
        [text-selection] la selección de texto en el lector
        [annotation-tools] las herramientas de anotación del lector
        [back-forward] Atrás / Adelante en el lector
        [redo] Rehacer
        [find-previous] Buscar anterior
        [reopen-tab] Reabrir pestaña cerrada
        [select-all] Seleccionar todo
        [undo] Deshacer
        [find] Buscar
        [find-next] Buscar siguiente
        [print] Imprimir
        [copy] Copiar
        [cut] Cortar
        [paste] Pegar
        [close-tab] Cerrar pestaña
        [new-main-window] Nueva ventana principal
        [zoom-in] Ampliar zum
        [zoom-out] Reducir zum
        [reset-zoom] Restablecer zum
        [back] Atrás
        [forward] Adelante
        [next-tab] la pestaña siguiente
        [switch-tabs] el cambio de pestañas
       *[menu] un atajo de menú de Zotero
    }
weavero-outline-key-owner-zotero = el atajo «{ $command }» de Zotero (Ajustes → Avanzadas → Atajos)
weavero-outline-key-owner-menu-item = la entrada de menú «{ $label }»
weavero-outline-key-owner-action = «{ $label }»

# ---- Undo: steps and the History menu (bookmarks.ts, reader-panels.ts) ----
weavero-undo-outline-entries = { $action ->
        [add] { $count ->
            [one] Añadir entrada del esquema
           *[other] Añadir { $count } entradas del esquema
        }
        [delete] { $count ->
            [one] Eliminar entrada del esquema
           *[other] Eliminar { $count } entradas del esquema
        }
        [rename] { $count ->
            [one] Renombrar entrada del esquema
           *[other] Renombrar { $count } entradas del esquema
        }
        [move] { $count ->
            [one] Mover entrada del esquema
           *[other] Mover { $count } entradas del esquema
        }
       *[edit] { $count ->
            [one] Editar entrada del esquema
           *[other] Editar { $count } entradas del esquema
        }
    }
weavero-undo-outline-mixed = Editar esquema
weavero-undo-refs-choose = Elegir elemento para la referencia
weavero-undo-refs-decide = Dejar que Weavero decida
weavero-undo-outline-create = Crear esquema editado
weavero-undo-outline-remove = Eliminar esquema editado
weavero-undo-bm-bookmarks = { $action ->
        [add] { $count ->
            [one] Añadir marcador
           *[other] Añadir { $count } marcadores
        }
        [delete] { $count ->
            [one] Eliminar marcador
           *[other] Eliminar { $count } marcadores
        }
        [rename] { $count ->
            [one] Renombrar marcador
           *[other] Renombrar { $count } marcadores
        }
        [move] { $count ->
            [one] Mover marcador
           *[other] Mover { $count } marcadores
        }
       *[edit] { $count ->
            [one] Editar marcador
           *[other] Editar { $count } marcadores
        }
    }
weavero-undo-bm-folders = { $action ->
        [add] { $count ->
            [one] Añadir carpeta
           *[other] Añadir { $count } carpetas
        }
        [delete] { $count ->
            [one] Eliminar carpeta
           *[other] Eliminar { $count } carpetas
        }
        [rename] { $count ->
            [one] Renombrar carpeta
           *[other] Renombrar { $count } carpetas
        }
        [move] { $count ->
            [one] Mover carpeta
           *[other] Mover { $count } carpetas
        }
       *[edit] { $count ->
            [one] Editar carpeta
           *[other] Editar { $count } carpetas
        }
    }
weavero-undo-bm-mixed = Editar marcadores

weavero-undo-ann-kind = { $type ->
        [highlight] { $count ->
            [one] anotación de resaltado
           *[other] anotaciones de resaltado
        }
        [underline] { $count ->
            [one] anotación de subrayado
           *[other] anotaciones de subrayado
        }
        [note] { $count ->
            [one] anotación de nota
           *[other] anotaciones de nota
        }
        [text] { $count ->
            [one] anotación de texto
           *[other] anotaciones de texto
        }
        [image] { $count ->
            [one] anotación de imagen
           *[other] anotaciones de imagen
        }
        [ink] { $count ->
            [one] anotación de tinta
           *[other] anotaciones de tinta
        }
       *[other] { $count ->
            [one] anotación
           *[other] anotaciones
        }
    }
weavero-undo-ann-step = { $action ->
        [add] { $count ->
            [one] Añadir { weavero-undo-ann-kind }
           *[other] Añadir { $count } { weavero-undo-ann-kind }
        }
        [delete] { $count ->
            [one] Eliminar { weavero-undo-ann-kind }
           *[other] Eliminar { $count } { weavero-undo-ann-kind }
        }
        [convert] { $count ->
            [one] Convertir { weavero-undo-ann-kind }
           *[other] Convertir { $count } { weavero-undo-ann-kind }
        }
        [merge] { $count ->
            [one] Fusionar { weavero-undo-ann-kind }
           *[other] Fusionar { $count } { weavero-undo-ann-kind }
        }
        [move] { $count ->
            [one] Mover { weavero-undo-ann-kind }
           *[other] Mover { $count } { weavero-undo-ann-kind }
        }
        [resize] { $count ->
            [one] Redimensionar { weavero-undo-ann-kind }
           *[other] Redimensionar { $count } { weavero-undo-ann-kind }
        }
       *[edit] { $count ->
            [one] Editar { weavero-undo-ann-kind }
           *[other] Editar { $count } { weavero-undo-ann-kind }
        }
    }
weavero-undo-ann-field = { $field ->
        [comment] comentario
        [tags] etiquetas
        [text] texto
        [pageNumber] número de página
        [fontSize] tamaño de fuente
       *[position] posición
    }
weavero-undo-ann-edit-field = { $count ->
        [one] Editar { weavero-undo-ann-field } de la { weavero-undo-ann-kind }
       *[other] Editar { weavero-undo-ann-field } de { $count } { weavero-undo-ann-kind }
    }
weavero-undo-ann-change-color = { $count ->
        [one] Cambiar el color de la { weavero-undo-ann-kind }
       *[other] Cambiar el color de { $count } { weavero-undo-ann-kind }
    }
weavero-undo-ann-change = Cambio de anotación

weavero-undo-plain = { $dir ->
        [undo] Deshacer
       *[redo] Rehacer
    }
weavero-undo-action = { $dir ->
        [undo] Deshacer { $label }
       *[redo] Rehacer { $label }
    }
weavero-undo-button-tip =
    { $action } ({ $accel })
    Clic derecho: historial

weavero-undo-elsewhere = { $place ->
        [paper] { $label } («{ $title }»)
        [paper-library] { $label } («{ $title }», { $library })
       *[library] { $label } ({ $library })
    }
weavero-undo-note-done = { $dir ->
        [undo] Deshecho: { $label }
       *[redo] Rehecho: { $label }
    }
weavero-undo-note-stopped = { $dir ->
        [undo] { $done ->
            [0] Detenido: no se ha podido deshacer { $label }
           *[other] Detenido: no se ha podido deshacer { $label } ({ $done } hechos)
        }
       *[redo] { $done ->
            [0] Detenido: no se ha podido rehacer { $label }
           *[other] Detenido: no se ha podido rehacer { $label } ({ $done } hechos)
        }
    }
weavero-undo-note-blocked = { $dir ->
        [undo] { $place ->
            [library] Todavía no se puede deshacer { $label }. Deshaga primero { $later } en los marcadores de la biblioteca.
            [hidden] Todavía no se puede deshacer { $label }. Haga clic primero en Biblioteca, en la parte superior de la pestaña Marcadores, y deshaga allí { $later }.
            [off] Todavía no se puede deshacer { $label }. Active primero «Mostrar la pestaña de marcadores de la biblioteca en el lector» en los ajustes de Weavero y luego deshaga { $later } en los marcadores de la biblioteca.
            [document] Todavía no se puede deshacer { $label }. Deshaga primero { $later } en los marcadores de este documento.
            [other] Todavía no se puede deshacer { $label }. Deshaga primero { $later } en los marcadores de «{ $title }».
           *[none] Todavía no se puede deshacer { $label }. Deshaga primero { $later }.
        }
       *[redo] { $place ->
            [library] Todavía no se puede rehacer { $label }. Rehaga primero { $later } en los marcadores de la biblioteca.
            [hidden] Todavía no se puede rehacer { $label }. Haga clic primero en Biblioteca, en la parte superior de la pestaña Marcadores, y rehaga allí { $later }.
            [off] Todavía no se puede rehacer { $label }. Active primero «Mostrar la pestaña de marcadores de la biblioteca en el lector» en los ajustes de Weavero y luego rehaga { $later } en los marcadores de la biblioteca.
            [document] Todavía no se puede rehacer { $label }. Rehaga primero { $later } en los marcadores de este documento.
            [other] Todavía no se puede rehacer { $label }. Rehaga primero { $later } en los marcadores de «{ $title }».
           *[none] Todavía no se puede rehacer { $label }. Rehaga primero { $later }.
        }
    }
weavero-undo-note-steps = { $dir ->
        [undo] Deshechos: { $count } pasos
       *[redo] Rehechos: { $count } pasos
    }

weavero-undo-history = Historial
weavero-undo-history-list = { $dir ->
        [undo] Historial de deshacer
       *[redo] Historial de rehacer
    }
weavero-undo-stack = { $stack ->
        [zotero] Biblioteca
        [reader] Anotaciones
        [bookmarks-lib] Marcadores (biblioteca)
        [bookmarks-doc] Marcadores (este documento)
        [refs] Referencias
       *[outline] Esquema
    }
weavero-undo-ago = { $unit ->
        [now] ahora mismo
        [min] hace { $count } min
        [h] hace { $count } h
       *[d] hace { $count } d
    }
weavero-undo-row-reach = { $dir ->
        [undo] { $count ->
            [0] Deshacer este paso
            [one] Deshacer este paso y { $count } más que lo acompaña
           *[other] Deshacer este paso y { $count } más que lo acompañan
        }
       *[redo] { $count ->
            [0] Rehacer este paso
            [one] Rehacer este paso y { $count } más que lo acompaña
           *[other] Rehacer este paso y { $count } más que lo acompañan
        }
    }
weavero-undo-row-tip =
    { $stack } — { $reach }
    Ctrl+clic o la casilla: marcarlo
weavero-undo-row-tip-plain =
    { $reach }
    Ctrl+clic o la casilla: marcarlo
weavero-undo-row-dependent = { $kind ->
        [zotero] Zotero sigue el orden de sus pasos: primero los de arriba
        [reader] { $count ->
            [one] El paso de arriba cambió la misma anotación
           *[other] Los pasos de arriba cambiaron las mismas anotaciones
        }
       *[other] { $count ->
            [one] El paso de arriba modificó las mismas entradas
           *[other] Los pasos de arriba modificaron las mismas entradas
        }
    }
weavero-undo-tick-tip = { $state ->
        [auto] { $dir ->
            [undo] Necesario para su selección: se deshacen juntos
           *[redo] Necesario para su selección: se rehacen juntos
        }
        [on] Marcado
       *[off] { $dir ->
            [undo] Marcar para deshacer junto con otros
           *[redo] Marcar para rehacer junto con otros
        }
    }
weavero-undo-show-older = { $count ->
        [one] Mostrar { $count } paso anterior
        [many] Mostrar { $count } pasos anteriores
       *[other] Mostrar { $count } pasos anteriores
    }
weavero-undo-more = { $count } más
weavero-undo-run-selected = { $dir ->
        [undo] Deshacer { $count } seleccionados
       *[redo] Rehacer { $count } seleccionados
    }
weavero-undo-run-tip = { $dir ->
        [undo] Deshacer todos los pasos marcados, en orden
       *[redo] Rehacer todos los pasos marcados, en orden
    }

# ---- Reader: comment popup, badges, standalone reader windows (reader.ts) ----
weavero-reader-copy-url = Copiar
weavero-reader-copy-url-tip = Copiar la URL al portapapeles
weavero-reader-comment-extra-links = Enlaces adicionales en el comentario:

weavero-reader-open-comment-tip = Abrir el comentario

weavero-reader-am-add-comment = Añadir comentario…

weavero-reader-move-to-tab-tip = Mover este lector a una pestaña de la ventana principal de Zotero

weavero-reader-newtab = Nueva pestaña
weavero-reader-newtab-tip = Nueva pestaña: abrir un elemento de la biblioteca ({ $shortcut })

weavero-reader-tablist-settings = Ajustes del menú de pestañas
weavero-reader-tablist-filetype-tip = Filtrar las pestañas por tipo de archivo adjunto. Haga clic en la ventana emergente para filtrar, Alt+clic para excluir.

weavero-reader-window-minimize = Minimizar
weavero-reader-window-maximize = Maximizar
weavero-reader-window-restore = Restaurar
weavero-reader-window-close = Cerrar

weavero-reader-app-menu = Abrir el menú de la aplicación

weavero-reader-convert-last-main-window = Esta es la última ventana principal. Abra primero otra ventana principal y luego convierta esta.
weavero-reader-convert-no-documents = No hay pestañas de documentos que mover: una ventana del lector necesita al menos una pestaña abierta de PDF, EPUB o instantánea.

# ---- Related items popup in the reader (reader.ts) ----
weavero-related-add-label = Añadir elemento relacionado
weavero-related-add-tip = Añadir elemento relacionado…
weavero-related-empty = No hay elementos relacionados.
weavero-related-remove = Quitar
weavero-related-different-libraries = No se pueden relacionar elementos de bibliotecas diferentes.

# ---- Notes: note tabs in reader windows, link editor (reader.ts, note-editor.ts) ----
weavero-note-tab-fallback-title = Nota

weavero-note-link-edit-text = Texto
weavero-note-link-edit-text-locked = El texto se queda como está: contiene algo más que el texto sin formato de un párrafo (por ejemplo, una cita, una imagen o un pasaje citado).
weavero-note-link-edit-url = URL
weavero-note-link-edit-apply = Aplicar
weavero-note-link-edit-not-written = No se ha escrito el enlace: puede que la nota haya cambiado mientras este panel estaba abierto. Copie la dirección y vuelva a seleccionar el texto.

# ---- Note outline (note-nav.ts) ----
weavero-notenav-title = Esquema
weavero-notenav-filter = Filtrar encabezados
weavero-notenav-toggle = Alternar esquema
weavero-notenav-empty = No hay encabezados en esta nota.
weavero-notenav-no-match = Ningún encabezado coincide con la búsqueda.
weavero-notenav-heading-link-readonly = Esta nota es de solo lectura, así que su encabezado no puede recibir un ancla de enlace.
weavero-notenav-heading-link-failed = No se ha podido copiar el enlace a este encabezado. Vuelva a intentarlo dentro de un momento.
weavero-notenav-heading-missing = El encabezado al que apunta este enlace ya no está en la nota.

# ---- List All Tabs: libraries, filters, settings (tabs.ts) ----
weavero-tabs-tab-count = { $count ->
        [one] { $count } pestaña
        [many] { $count } pestañas
       *[other] { $count } pestañas
    }

weavero-tabs-annotation-count = { $count ->
        [one] { $count } anotación
        [many] { $count } anotaciones
       *[other] { $count } anotaciones
    }

weavero-tabs-library-other = Otras
weavero-tabs-library-fallback = Biblioteca { $id }
weavero-tabs-library-unnamed = Biblioteca
weavero-tabs-library-tick = Haga clic para filtrar por esta biblioteca, Alt+clic para excluirla. Vuelva a hacer clic para borrar.

weavero-tabs-filetype-button = Filtrar las pestañas por tipo de archivo adjunto. Haga clic en la ventana emergente para filtrar, Alt+clic para excluir.
weavero-tabs-settings-button = Ajustes del menú de pestañas
weavero-tabs-filter-clear = Borrar el filtro

weavero-tabs-filter-hint = Alt+clic para excluir
weavero-tabs-filter-clear-all = Borrar
    .title = Borrar todos los filtros de pestañas (mantener esta ventana abierta)
    .aria-label = Borrar todos los filtros de pestañas
weavero-tabs-filter-clear-close = Borrar y cerrar
weavero-tabs-filetype-option = { $type } — clic para incluir.
weavero-tabs-filetype-note = Nota
weavero-tabs-library-chip = { $name } — clic para mostrar solo esta biblioteca.
weavero-tabs-tag-chip = { $tag } ({ $count }) — clic para mostrar solo las pestañas con esta etiqueta.
weavero-tabs-tag-chip-colors = Colores, de izquierda a derecha: { $libraries }
weavero-tabs-tag-field =
    .placeholder = Filtrar etiquetas

weavero-tabs-settings-sort-by-library = Ordenar las pestañas por biblioteca
weavero-tabs-settings-annotation-count = Mostrar el número de anotaciones
weavero-tabs-settings-search-all-sessions = Buscar en todas las sesiones
weavero-tabs-settings-search-saved = Buscar en ventanas y grupos guardados
weavero-tabs-settings-filter-tab-bar = Filtrar también la barra de pestañas

weavero-tabs-why-more = +{ $count }
weavero-tabs-why-listed-for = Mostrado por: { $labels }
weavero-tabs-why-separator = { ", " }
weavero-tabs-why-tag = etiqueta «{ $name }»
weavero-tabs-why-tag-parent = etiqueta «{ $name }» del elemento principal
weavero-tabs-why-tag-both = etiqueta «{ $name }» (elemento y elemento principal)
weavero-tabs-why-creator = creador { $name }
weavero-tabs-why-year = año { $year }
weavero-tabs-why-title = título «{ $text }»
weavero-tabs-count-filtered = { $shown } de { $total }

# ---- Windows: names, Manage Window, rename (tabs.ts, sessions.ts) ----
weavero-window-default-name = Ventana { $number }
weavero-window-reader-default-name = Ventana del lector
weavero-window-reader-default-name-numbered = Ventana del lector { $number }
weavero-window-anchor-name = { $name } (ancla)
weavero-window-count = { $count ->
        [one] { $count } ventana
        [many] { $count } ventanas
       *[other] { $count } ventanas
    }

weavero-window-editor-title = Gestionar ventana
weavero-window-editor-kind = { $kind ->
        [reader] Ventana del lector
        [anchor] Ventana principal (ancla)
       *[main] Ventana principal
    }
weavero-window-editor-active = Activa
weavero-window-editor-name = Nombre
weavero-window-editor-reset = Usar el nombre predeterminado ({ $name })

weavero-window-rename-title = Renombrar ventana
weavero-window-rename-default-title = Renombrar
weavero-window-rename-ok = Aceptar

weavero-window-save-no-tabs = Esta ventana no tiene pestañas que guardar.
weavero-window-save-last-main = Esta es la última ventana principal: abra primero otra ventana principal y luego guarde esta.
weavero-window-save-no-documents = Esta ventana no tiene pestañas de documentos que guardar.
weavero-window-move-no-tabs = Esta ventana no tiene pestañas que mover.
weavero-window-move-last-main = Esta es la última ventana principal: no se puede mover a otra sesión.
weavero-window-move-no-documents = Esta ventana no tiene pestañas de documentos que mover.
weavero-tab-move-session-last-window = Esta es la única ventana: su última pestaña no se puede mover a otra sesión.
weavero-tab-move-session-read-only = No se pudo escribir el archivo de sesiones de pestañas: no se ha movido nada.
weavero-sessions-unsaved = Weavero no pudo leer sus sesiones de pestañas al iniciar Zotero, por lo que los cambios hechos ahora no se guardan y las pestañas que se cierran al cambiar de sesión solo se conservan hasta que cierre Zotero. El archivo está intacto. Reinicie Zotero para volver a intentarlo.
weavero-windows-unread = Weavero no pudo leer qué ventanas estaban abiertas la última vez que se cerró Zotero, por lo que no se han vuelto a abrir. Su lista se conserva. Reinicie Zotero para volver a intentarlo.
weavero-windows-unsaved = Weavero no pudo guardar qué ventanas y pestañas están abiertas: no se pudo escribir su archivo. Mientras siga así, es posible que el próximo inicio de Zotero no las vuelva a abrir todas.
weavero-session-coming = Todavía se están restaurando ventanas y pestañas. La sesión cambiará en cuanto estén todas.
weavero-session-not-changed = No se ha cambiado de sesión: todavía se están restaurando algunas ventanas o pestañas. No se ha cerrado nada. Vuelva a intentarlo dentro de un momento.
weavero-session-not-recorded = No se ha cambiado de sesión: Weavero no pudo registrar todas las pestañas abiertas. No se ha cerrado nada. Vuelva a intentarlo dentro de un momento.
weavero-session-not-whole = No se ha podido abrir la sesión por completo. No se ha perdido nada de ella: Weavero la conserva tal como estaba guardada. Vuelva a abrirla para intentarlo de nuevo.
weavero-window-stays-open = No se pudo cerrar esta ventana, por lo que sigue abierta. Sus pestañas también están donde las movió o guardó. Para cerrarla, vuelva a intentarlo.
weavero-reader-doc-not-open = { $known ->
        [yes] No se pudo abrir «{ $title }» al restaurar sus ventanas. Weavero lo conserva con su ventana y volverá a intentarlo la próxima vez que esta se restaure.
       *[no] No se pudo abrir un documento al restaurar sus ventanas. Weavero lo conserva con su ventana y volverá a intentarlo la próxima vez que esta se restaure.
    }
weavero-reader-newtab-none = Nada que Zotero pueda abrir en una pestaña: { $titles }

# ---- Saved windows (tabs.ts) ----
weavero-savedwin-header = Ventanas guardadas
weavero-savedwin-reopen = Reabrir esta ventana guardada
weavero-savedwin-remove-tab = Quitar esta pestaña de la ventana guardada
weavero-savedwin-default-name = { $kind ->
        [reader] Ventana del lector
       *[main] Ventana
    }
weavero-savedwin-rename-title = Renombrar ventana guardada
weavero-savedwin-tab-gone = { $named ->
        [yes] { $title } (no encontrado)
       *[no] Documento no encontrado
    }
weavero-savedwin-reopen-gone = Ya no existe ninguno de los documentos de esta ventana guardada.
weavero-savedwin-reopen-notes-only = Esta ventana guardada solo contiene notas: una ventana del lector necesita al menos una pestaña de documento.
weavero-savedwin-reopen-open = Todos los documentos de esta ventana guardada ya están abiertos en su propia ventana. La ventana guardada sigue en la lista.
weavero-savedwin-reopen-failed = No se ha podido abrir esta ventana guardada. Sigue en la lista.
weavero-newreaderwin-nothing = Nada que abrir en una ventana del lector: elija al menos un elemento con un PDF, un EPUB o una instantánea.

weavero-menu-view-recently-closed-windows =
    .label = Ventanas cerradas recientemente
weavero-recently-closed-header = Cerrados recientemente
weavero-recently-closed-reopen = Reabrir esta ventana o grupo
weavero-menu-recently-closed-reopen-before-quit =
    .label = Reabrir las { $count } ventanas cerradas antes de salir
weavero-menu-recently-closed-remove =
    .label = Quitar de Cerrados recientemente
weavero-menu-recently-closed-clear =
    .label = Vaciar Cerrados recientemente

# ---- Tab sessions (sessions.ts) ----
weavero-session-default-name = Sesión { $date }
weavero-session-unnamed = Sesión
weavero-session-dot = S

weavero-session-current = Sesión actual
weavero-session-current-tip = Clic derecho para renombrar esta sesión
weavero-bm-session-switch-title = Cambiar de sesión
weavero-bm-session-switch-confirm = ¿Cambiar a «{ $to }»? Las pestañas y ventanas abiertas se cierran; quedan guardadas en «{ $from }».
weavero-bm-session-switch-button = Cambiar
weavero-bm-session-current-tip = Sesión actual
weavero-bm-session-off-tip = Las sesiones de pestañas están desactivadas
weavero-bm-session-unreadable = No se pudieron leer las sesiones guardadas; ahora no se puede cambiar de sesión.
weavero-session-created = Creada: { $date }
weavero-session-last-used = Último uso: { $date }

weavero-session-header = Sesiones
weavero-session-sort-button = Ordenar sesiones
weavero-session-sort-direction = { $order } (clic para invertir)
weavero-session-sort-order = { $order ->
        [oldest] Más antiguas primero
        [newest] Más recientes primero
        [az] De la A a la Z
        [za] De la Z a la A
        [leastRecent] Usadas hace más tiempo primero
        [mostRecent] Usadas más recientemente primero
        [ascending] Ascendente
       *[descending] Descendente
    }
weavero-session-new = Nueva sesión
    .title = Abrir un espacio de trabajo nuevo y vacío como nueva sesión (la sesión actual queda guardada abajo)
weavero-session-row-current = Sesión actual: se actualiza automáticamente al abrir y cerrar pestañas
weavero-session-row-switch = Cambiar a esta sesión
weavero-session-twisty = { $state ->
        [expanded] Contraer
       *[collapsed] Mostrar pestañas
    }
weavero-session-untitled = Sesión sin título
weavero-session-date-line = { $sort ->
        [created] Creada: { $date }
       *[lastUsed] Último uso: { $date }
    }
weavero-session-tab-untitled = Sin título
weavero-session-auto-tag = automática

weavero-session-rename-title = Renombrar sesión
weavero-session-rename-label = Nombre de la sesión:
weavero-session-delete-title = Eliminar sesión
weavero-session-delete-confirm = { $saved ->
        [0] ¿Eliminar la sesión guardada «{ $name }»?
        [one] ¿Eliminar la sesión guardada «{ $name }»? Su ventana guardada se conserva y se muestra con la sesión actual.
        [many] ¿Eliminar la sesión guardada «{ $name }»? Sus { $saved } ventanas guardadas se conservan y se muestran con la sesión actual.
       *[other] ¿Eliminar la sesión guardada «{ $name }»? Sus { $saved } ventanas guardadas se conservan y se muestran con la sesión actual.
    }
weavero-session-remove-window-confirm = { $count ->
        [one] ¿Quitar esta ventana ({ $count } pestaña) de «{ $name }»?
        [many] ¿Quitar esta ventana ({ $count } pestañas) de «{ $name }»?
       *[other] ¿Quitar esta ventana ({ $count } pestañas) de «{ $name }»?
    }

# ---- Tab groups (tab-groups.ts) ----
weavero-tabgroup-move-new-reader-window = Mover a una nueva ventana del lector
weavero-tabgroup-move-new-group-reader-window = Mover a un nuevo grupo en una nueva ventana del lector
weavero-tabgroup-move-new-main-window = Mover a una nueva ventana principal
weavero-tabgroup-move-new-group-main-window = Mover a un nuevo grupo en una nueva ventana principal
weavero-tabgroup-new-reader-window = Nueva ventana del lector
weavero-tabgroup-new-main-window = Nueva ventana principal
weavero-tabgroup-unnamed-short = Grupo
weavero-tabgroup-unnamed = Grupo sin nombre

weavero-tabgroup-rename-title = Renombrar grupo de pestañas
weavero-tabgroup-rename-placeholder = Nombre del grupo
weavero-tabgroup-name-placeholder = Ejemplo: Revisión bibliográfica
weavero-tabgroup-status = { $state ->
        [active] Activo
       *[saved] Guardado
    }
weavero-tabgroup-home-window = en { $name }
weavero-tabgroup-color = { $color ->
        [purple] púrpura
        [cyan] cian
        [orange] naranja
        [yellow] amarillo
        [pink] rosa
        [green] verde
        [gray] gris
        [red] rojo
       *[blue] azul
    }

weavero-tabgroup-saved-header = Grupos de pestañas guardados
weavero-tabgroup-reopen = Reabrir este grupo guardado

## ---- Added at the merge of refs, l10n and notecite into main (2026-11-20):
## references in your library, the split corner's Close Tab, the default
## attachment's marks, citations after Zotero links in notes.

weavero-pref-relations-references =
    .label = Marcar en las ventanas de citas de un PDF las referencias que tiene
weavero-pref-relations-references-desc = Marca las referencias que tiene, con botones para abrirlas.
weavero-pref-relations-references-marks =
    .label = Marcar las entradas de la lista de referencias
weavero-pref-relations-references-marks-desc = Un punto en cada referencia que tiene, un anillo en las demás.
weavero-pref-relations-references-author =
    .label = Mostrar la afiliación y las referencias de un autor en la primera página
weavero-pref-relations-references-author-desc = Apunte a un nombre bajo el título, o a su marca.
# The card on the mark beside an author's name. $names: "A. Lostrel, B. Mirov"; $n: how many are not named (2 or more).
weavero-mark-card-shared = Compartido con { $names }
weavero-mark-card-shared-more = Compartido con { $names } y otros { $n }
# The card on an author's name under the title: the paper's references by that name. $n: how many, $total: the whole list.
weavero-author-card-count = { $n } de { $total } referencias con este nombre
weavero-author-card-none = Ninguna referencia con este nombre en la lista de este artículo.
# $n: references that print the last name alone.
weavero-author-card-maybe = { $n } posible(s), solo el apellido
# $n: references whose list of authors is cut.
weavero-author-card-cut =
    { $n ->
        [one] { $n } más termina en «et al.» y puede incluir a este autor.
       *[other] { $n } más terminan en «et al.» y pueden incluir a este autor.
    }
# $n: references that print the name where no author was read (an editor, a title, a list read in part).
weavero-author-card-unread =
    { $n ->
        [one] { $n } más menciona este nombre fuera de los autores que Weavero pudo leer.
       *[other] { $n } más mencionan este nombre fuera de los autores que Weavero pudo leer.
    }
weavero-pref-relations-references-section =
    .label = «Referencias» en el panel de elementos del lector
weavero-pref-relations-references-section-desc = La lista de referencias del artículo y cuántas tiene.
weavero-pref-relations-references-citedby =
    .label = «Artículos que lo citan» en el panel de elementos
weavero-pref-relations-references-citedby-desc = Artículos que lo citan; su DOI se envía a OpenAlex. <a data-l10n-name="guide-link">Más información</a>
# The section's name until 1.4.0-beta.3, for the search of Zotero's Settings only: never shown.
weavero-pref-relations-references-citedby-search = Citado por
weavero-pref-relations-references-setlists =
    .label = Listas para una colección o varios elementos
weavero-pref-relations-references-setlists-desc = Panel de elementos: obras en común, que los citan y que faltan.
weavero-pref-relations-references-citedby-auto =
    .label = Preguntar automáticamente a OpenAlex qué artículos lo citan
weavero-pref-relations-references-citedby-auto-desc = También artículos similares, citas, preprints y referencias de OpenAlex.
weavero-pref-relations-references-card-buttons = Botones de la ficha de referencia:
weavero-pref-relations-references-card-tab =
    .label = Nueva pestaña
weavero-pref-relations-references-card-split =
    .label = Vista dividida
weavero-pref-relations-references-card-window =
    .label = Nueva ventana
weavero-pref-relations-references-card-external =
    .label = Visor externo
weavero-pref-relations-references-card-online =
    .label = Ver en línea
weavero-pref-relations-references-card-buttons-desc = Los botones de la tarjeta, en Referencias y en Canales.
# Build Zotero's structure data for all PDFs (modules/sdt-build.ts, citations M5).
weavero-pref-relations-references-sdt-build =
    .label = Crear los datos de estructura de Zotero para todos los PDF
weavero-pref-relations-references-sdt-build-desc = Crea datos de estructura de los PDF si usted no está. <a data-l10n-name="guide-link">Más información</a>
weavero-sdt-build-warn-title = ¿Crear los datos de estructura de todos sus PDF?
weavero-sdt-build-warn-intro =
    { $count ->
        [0] Todos los PDF ya tienen sus datos de estructura.
        [one] Zotero creará los datos de estructura de { $count } PDF que aún no los tiene.
       *[other] Zotero creará los datos de estructura de los { $count } PDF que aún no los tienen.
    }
weavero-sdt-build-warn-time = Tiempo: aproximadamente { $time } de trabajo en segundo plano, solo mientras no usa el ordenador.
weavero-sdt-build-warn-disk = Disco: unos { $disk } más, en un archivo junto a cada PDF.
weavero-sdt-build-warn-sync = No se sincroniza ni se sube nada: cada ordenador crea los suyos.
weavero-sdt-build-warn-cache = La propia caché de Zotero (.zotero-sdt-cache), que se puede borrar en cualquier momento.
weavero-sdt-build-warn-ok = Crear
weavero-sdt-build-dur =
    { $unit ->
        [minutes] { $lo }–{ $hi } minutos
        [days] { $lo }–{ $hi } días
       *[hours] { $lo }–{ $hi } horas
    }
weavero-sdt-build-dur-one =
    { $unit ->
        [minutes] { $n ->
            [0] { $n } minutos
            [one] { $n } minuto
           *[other] { $n } minutos
        }
        [days] { $n ->
            [0] { $n } días
            [one] { $n } día
           *[other] { $n } días
        }
       *[hours] { $n ->
            [0] { $n } horas
            [one] { $n } hora
           *[other] { $n } horas
        }
    }
weavero-sdt-build-size =
    { $lo }–{ $hi } { $unit ->
        [GB] GB
       *[MB] MB
    }
weavero-sdt-build-size-one =
    { $n } { $unit ->
        [KB] KB
        [GB] GB
       *[MB] MB
    }
weavero-sdt-build-status-counting = Contando sus PDF: { $done } de { $total }…
weavero-sdt-build-status-run =
    { $wait ->
        [reader] Esperando mientras se abre un PDF: { $done } de { $total } PDF, quedan aproximadamente { $left }.
        [busy] Esperando mientras Zotero lee otro PDF: { $done } de { $total } PDF, quedan aproximadamente { $left }.
        [memory] Esperando mientras hay poca memoria: { $done } de { $total } PDF, quedan aproximadamente { $left }.
        [active] Esperando mientras usa el ordenador: { $done } de { $total } PDF, quedan aproximadamente { $left }.
       *[none] Creando: { $done } de { $total } PDF, quedan aproximadamente { $left }.
    }
weavero-sdt-build-status-start = Esperando para empezar.
weavero-sdt-build-status-paused = En pausa.
weavero-sdt-build-status-zotero = Zotero crea por sí mismo los datos de estructura de sus PDF.
weavero-sdt-build-pause = Pausa
weavero-sdt-build-resume = Reanudar
weavero-sdt-build-stop = Detener
weavero-sdt-build-status-uptodate = Los datos de estructura están al día
weavero-sdt-build-status-later =
    { $n ->
        [one] Queda { $n } PDF para la próxima pasada.
       *[other] Quedan { $n } PDF para la próxima pasada.
    }
weavero-sdt-build-details = Detalles…
weavero-sdt-stats-title = Sus bibliotecas
weavero-sdt-stats-pdfs = PDF: { $n }
weavero-sdt-stats-built = Con datos de estructura: { $n }
weavero-sdt-stats-failed = Zotero no pudo leerlos: { $n }
weavero-sdt-stats-other = No creados por otro motivo: { $n }
weavero-sdt-stats-todo = Aún no creados: { $n }
weavero-sdt-stats-disk = Espacio en disco usado: { $size }
weavero-sdt-stats-missing = PDF sin datos de estructura: { $n }
weavero-sdt-stats-time = Tiempo estimado para crearlos: { $time }
weavero-sdt-stats-space = Espacio en disco estimado: { $size }
weavero-sdt-det-title = Creación de los datos de estructura
weavero-sdt-det-progress = Progreso
weavero-sdt-det-off = La creación está desactivada.
weavero-sdt-det-run = Esta pasada: { $done } de { $total } PDF revisados, { $built } creados.
weavero-sdt-det-current = Creando ahora: { $title }
weavero-sdt-det-left = Tiempo restante: aproximadamente { $left }
weavero-sdt-det-failed-title = PDF que Zotero no pudo leer
weavero-sdt-det-other-title = PDF no creados por otro motivo
weavero-sdt-det-none = Ninguno.
weavero-sdt-det-more =
    { $n ->
        [one] … y { $n } PDF más.
       *[other] … y { $n } PDF más.
    }
weavero-sdt-det-why =
    { $why ->
        [file] su archivo no está en este ordenador
        [library] en una biblioteca excluida de la creación
        [slow] no creado en { $min } minutos
       *[other] aún no creado
    }
weavero-sdt-det-why-after = { " " }— { $why }
weavero-sdt-det-show = Mostrar en la biblioteca
# Remove Built Data (modules/sdt-build.ts): see en-US.
weavero-pref-relations-references-sdt-clean-desc = Borra datos creados y cachés; se rehacen cuando hacen falta.
weavero-sdt-clean-measuring = Midiendo los datos creados…
weavero-sdt-clean-size =
    { $index ->
        [yes] { $count ->
            [0] Datos creados: { $size } («Artículos que lo citan»)
            [1] Datos creados: { $size } ({ $count } documento, «Artículos que lo citan»)
           *[other] Datos creados: { $size } ({ $count } documentos, «Artículos que lo citan»)
        }
       *[no] { $count ->
            [0] Datos creados: { $size }
            [1] Datos creados: { $size } ({ $count } documento)
           *[other] Datos creados: { $size } ({ $count } documentos)
        }
    }
weavero-sdt-clean-button = Eliminar los datos creados…
weavero-sdt-clean-running = Eliminando los datos creados: { $done } de { $total } documentos…
weavero-sdt-clean-done =
    { $count ->
        [0] Datos creados eliminados: { $size }.
        [1] Datos creados eliminados: { $size } ({ $count } documento).
       *[other] Datos creados eliminados: { $size } ({ $count } documentos).
    }
weavero-sdt-clean-done-failed =
    { $failed ->
        [1] Datos creados eliminados: { $size }. { $failed } archivo no se pudo eliminar: puede que otro programa lo esté usando. Vuelva a intentarlo más tarde.
       *[other] Datos creados eliminados: { $size }. { $failed } archivos no se pudieron eliminar: puede que otro programa los esté usando. Vuelva a intentarlo más tarde.
    }
weavero-sdt-clean-warn-title = ¿Eliminar los datos creados?
weavero-sdt-clean-warn-intro =
    { $count ->
        [0] Se eliminarán { $size }: las cachés de Weavero y el índice «Artículos que lo citan».
        [1] Se eliminarán { $size }: el archivo .zotero-sdt-cache de { $count } documento y el índice «Artículos que lo citan».
       *[other] Se eliminarán { $size }: los archivos .zotero-sdt-cache de { $count } documentos y el índice «Artículos que lo citan».
    }
weavero-sdt-clean-warn-back = No se pierde nada: se vuelve a crear cuando lo abre en su lector.
weavero-sdt-clean-warn-off = Se desactiva «Crear los datos de estructura de Zotero para todos los PDF».
weavero-sdt-clean-warn-kept = Sus propios datos se quedan: esquemas, marcadores, grupos de pestañas, sesiones.
weavero-sdt-clean-warn-ok = Eliminar
# Cited by paused for the free space on the disk of Zotero's data directory ($free,
# $min: sizes as Settings writes them), or writes of its index that failed lately
# ($count files): Settings' note under Remove Built Data (cited-by.ts
# _wvCbDiskNoteL10n; code review safety-5).
weavero-citedby-low-disk = «Artículos que lo citan» está en pausa: { $free } libres, menos de { $min }.
weavero-citedby-write-failed =
    { $count ->
        [one] «Artículos que lo citan» no pudo guardar últimamente { $count } archivo de su índice. Compruebe el espacio libre y los permisos del directorio de datos de Zotero.
       *[other] «Artículos que lo citan» no pudo guardar últimamente { $count } archivos de su índice. Compruebe el espacio libre y los permisos del directorio de datos de Zotero.
    }
weavero-menu-split-close-tab =
    .label = Cerrar pestaña
weavero-refs-act-tab =
    .title = Abrir en una nueva pestaña
weavero-refs-act-window =
    .title = Abrir en una nueva ventana
weavero-refs-act-split =
    .title = Abrir en vista dividida
# New Tab / Split View greyed: Zotero is set to open this kind of file in another
# application (Settings > General > Reader, "Open PDFs using"); a tab cannot show it.
weavero-refs-act-external =
    .title = Zotero abre este archivo en otra aplicación (Ajustes → General → Lector)
weavero-refs-act-library =
    .title = Mostrar en la biblioteca
weavero-refs-act-viewer =
    .title = Abrir en visualizador externo
weavero-refs-act-online =
    .title = Ver en línea
weavero-refs-act-more =
    .title = Más
weavero-open-go-tab = Ir a la pestaña abierta «{ $title }»
weavero-open-go-tab-in = Ir a la pestaña abierta «{ $title }» en { $window }
weavero-open-go-reader-window = Ir a su ventana de lectura, { $window }
weavero-open-beside-go = Mostrado junto a este artículo: ir a «{ $title }»
weavero-open-split-move = Mover la pestaña abierta «{ $title }» junto a este artículo
weavero-open-also = También abierto en { $places }
weavero-open-this-window = esta ventana
weavero-menu-refs-show-in =
    .label = Mostrar en { $library }
weavero-menu-refs-show-in-current =
    .label = Mostrar en { $library } (la biblioteca de este artículo)
weavero-refs-bibmark =
    .title = { $where ->
        [other] { $others ->
            [0] Solo en { $library }
            [1] Solo en { $library } y en otra biblioteca
           *[other] Solo en { $library } y en { $others } bibliotecas más
        }
       *[here] En sus bibliotecas ({ $library })
    }, { $pdf ->
        [yes] { $file ->
            [epub] con un EPUB
           *[pdf] con un PDF
        }.{ "\u000A" }Haga clic para ver sus detalles y dónde abrirla.
       *[no] sin PDF.{ "\u000A" }Haga clic para ver sus detalles.
    }
weavero-menu-refs-more =
    .label = Mostrar { $count } más
weavero-menu-refs-attachments =
    .label = { $count ->
        [one] Adjunto
       *[other] Adjuntos
    }
weavero-menu-refs-notes =
    .label = { $count ->
        [one] Nota
       *[other] Notas
    }
weavero-refs-att-missing = Archivo no encontrado
weavero-refs-header =
    .label = { $state ->
        [counted] { $total ->
            [one] { $total } Referencia
           *[other] { $total } Referencias
        }
       *[none] Referencias
    }
weavero-refs-sidenav =
    .tooltiptext = Referencias (Weavero)
weavero-refs-sec-fulltext = Del texto completo del PDF. Abra el PDF para obtener la lista exacta.
weavero-refs-sec-fulltext-open = Del texto completo del PDF. Haga clic para abrir el PDF y obtener la lista exacta.
weavero-refs-sec-notext = El texto de este PDF no se puede leer, por lo que no se pueden listar sus referencias.
weavero-refs-sec-reading = Zotero está leyendo este PDF…
weavero-refs-sec-reading-percent = Zotero está leyendo este PDF: { $percent } %…
weavero-refs-sec-library = Las referencias de este PDF se mostrarán aquí cuando Weavero haya leído su biblioteca.
weavero-refs-sec-library-failed = Weavero no pudo leer su biblioteca, por lo que no se pueden mostrar las referencias de este PDF. Seleccione o abra de nuevo el artículo dentro de un minuto para volver a intentarlo.
weavero-refs-online-nopdf = Este elemento no tiene ningún PDF del que leer sus referencias.
weavero-refs-online-get = Obtener las referencias de Crossref
weavero-refs-online-busy = Preguntando a Crossref…
weavero-refs-online-get-tip = Envía a Crossref el DOI del elemento y luego los DOI de sus referencias, para obtener sus títulos y autores.
weavero-refs-online-failed =
    { $why ->
        [http] Crossref ha respondido con un error (HTTP { $status }).
        [timeout] Crossref no ha respondido a tiempo.
        [offline] No se puede acceder a Crossref.
       *[other] Crossref no ha respondido.
    }
weavero-refs-online-notitles = Crossref no ha enviado los títulos que faltan.
weavero-refs-online-unsure = Algunos DOI no se han podido comprobar y se han omitido.
weavero-refs-online-kept = De Crossref, { $date }.
weavero-refs-online-none = Crossref no lista ninguna referencia de este artículo ({ $date }).
weavero-refs-online-unknown = Crossref no tiene este artículo ({ $date }).
weavero-refs-online-again-tip = La lista de Crossref se conserva 30 días. Haga clic para volver a preguntar ahora.
weavero-refs-cited-on = { $count ->
        [one] Citada en p.
       *[other] Citada en pp.
    }
weavero-refs-cited-page = Mostrar la p. { $page } en el PDF
weavero-refs-cites-col =
    .title = Dónde cita este artículo esta referencia: los lugares del texto que Zotero enlaza con ella
weavero-refs-cites-col-head = Citada en · { $count }
weavero-refs-cites-col-place = { $n ->
        [1] p. { $page }
       *[other] p. { $page } ({ $n })
    }
weavero-refs-cites-row-place = { $n ->
        [1] { $page }
       *[other] { $page } ({ $n })
    }
weavero-refs-cites-more-place = { $place } · { $sentence }
weavero-refs-web-tip =
    .title = { $how ->
        [link] No se ha encontrado en sus bibliotecas.{ "\u000A" }Haga clic para abrirla en su navegador: { $url }
       *[lookup] No se ha encontrado en sus bibliotecas.{ "\u000A" }Haga clic para buscarla en línea (Crossref o, si no, una búsqueda en Google Scholar).
    }
weavero-citedby-header =
    .label = { $state ->
        [counted] { $count ->
            [one] { $count } artículo que lo cita
           *[other] { $count } artículos que lo citan
        }
       *[none] Artículos que lo citan
    }
weavero-citedby-part = Recuento de OpenAlex: { $count }. Cargados en esta lista: { $listed }.
weavero-citedby-sidenav =
    .tooltiptext = Artículos que lo citan (Weavero)
weavero-conn-header =
    .label = Conexiones
weavero-conn-sidenav =
    .tooltiptext = Conexiones (Weavero)
weavero-conn-window =
    .tooltiptext = Abrir la ventana Conexiones
weavero-conn-menu-four =
    .label = Mostrar como cuatro secciones
weavero-conn-menu-one =
    .label = Mostrar como una sección
weavero-conn-unknown = { $state ->
        [reading] { $kind ->
            [references] … Referencias
            [citing] … Artículos que lo citan
            [links] … Enlaces a elementos
           *[backlinks] … Retroenlaces
        }
       *[failed] { $kind ->
            [references] Referencias
            [citing] Artículos que lo citan
            [links] Enlaces a elementos
           *[backlinks] Retroenlaces
        }
    }
weavero-conn-note = { $what ->
        [noindex] aún no está lista
        [off] desactivado
        [reading] leyendo el PDF
        [part] por ahora
        [yours] de sus PDF
       *[failed] no se pudo leer
    }
weavero-conn-note-why = { $why ->
        [pdfs] Puede haber más: Weavero todavía está leyendo sus PDF ({ $done } de { $total }).
        [asking] Puede haber más: la lista de OpenAlex de los artículos que lo citan todavía se está cargando.
        [asked] Faltan más: la lista de OpenAlex de los artículos que lo citan todavía se está cargando ({ $done } de { $total }).
       *[list] Hay más: se han cargado { $done } de los { $total } artículos que lo citan.
    }
weavero-conn-page = { $more ->
        [yes] En la página { $page }: { $shown } de { $count }
       *[no] En la página { $page }
    }
weavero-conn-nothing = Sin referencias, artículos que lo citen ni enlaces.
weavero-conn-all = Mostrar los { $count }
weavero-conn-suggested =
    { $count ->
        [1] 1 sugerencia
       *[other] { $count } sugerencias
    }
weavero-conn-suggested-base =
    { $alone ->
        [yes] Solo este artículo
       *[no] { $count ->
            [1] Este artículo y el suyo vinculado a él
           *[other] Este artículo y sus { $count } vinculados a él
        }
    }
weavero-conn-suggested-all-tip = Los muestra todos en la pestaña de sugerencias
weavero-conn-suggested-tab = Abrir en la pestaña de sugerencias
weavero-conn-less = Mostrar menos
weavero-conn-links-order = { $kind ->
        [links] En este orden: los de sus notas y luego los de sus anotaciones
       *[backlinks] En este orden: los que llevan al propio elemento, luego a sus archivos y las anotaciones de estos, y luego a sus notas
    }
weavero-conn-over-refs =
    { $count ->
        [1] 1 referencia
       *[other] { $count } referencias
    }
weavero-conn-over-citing =
    { $count ->
        [1] 1 artículo que lo cita
       *[other] { $count } artículos que lo citan
    }
weavero-conn-over-papers =
    { $count ->
        [1] 1 artículo
       *[other] { $count } artículos
    }
weavero-conn-over-of = de { $what }
weavero-conn-over-list =
    { $kind ->
        [references] referencias
       *[citing] artículos que lo citan
    }
weavero-conn-over-way =
    { $kind ->
        [references] citados
       *[citing] lo citan
    }
weavero-conn-over-this = { $year }, este artículo
weavero-conn-over-before =
    { $form ->
        [short] < { $year }
       *[long] antes de { $year }
    }
weavero-conn-over-part =
    { $part ->
        [journal] Revistas
       *[author] Autores
    }
weavero-conn-over-more = { $count } más
weavero-conn-over-lacks = Se desconoce: { $what }
weavero-conn-over-lack =
    { $part ->
        [year] el año de { $count }
        [journal] la revista de { $count }
       *[author] los autores de { $count }
    }
weavero-conn-over-gone =
    { $count ->
        [1] 1 artículo retirado, contado también entre los demás.
       *[other] { $count } artículos retirados, contados también entre los demás.
    }
weavero-conn-over-early =
    { $count ->
        [1] 1 artículo que lo cita tiene fecha anterior a { $year }
       *[other] { $count } artículos que lo citan tienen fecha anterior a { $year }
    }
weavero-conn-over-partly = No figuran todos los artículos que lo citan: { $shown } de { $count }
weavero-conn-shown = { $shown } de { $name }
weavero-conn-from = { $where ->
        [comment-page] { $mine ->
            [yes] de su comentario en la p. { $page }
           *[no] de un comentario en la p. { $page }
        }
        [comment] { $mine ->
            [yes] de su comentario
           *[no] de un comentario
        }
        [here] de esta nota
       *[note] de la nota «{ $note }»
    }
weavero-conn-back = { $what ->
        [note-to] una nota, enlaza con { $to }
        [comment] un comentario en { $paper }
       *[note] una nota
    }
weavero-pref-connections-window =
    .label = Ventana Conexiones
weavero-pref-connections-window-desc = Mapa de citas entre artículos; los DOI van a OpenAlex. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-suggested-tab =
    .label = Pestaña Sugerencias
weavero-pref-suggested-tab-desc = Artículos cercanos a los suyos; los DOI van a OpenAlex solo al hacer clic.
weavero-pref-library-overview =
    .label = Pestaña Vista general (prueba)
weavero-pref-library-overview-desc = Nueva, aún puede cambiar; se cuenta en su equipo. <a data-l10n-name="guide-link">Envíe sus comentarios</a>
weavero-pref-connections-title = Referencias, artículos que lo citan y enlaces en el panel de elementos
weavero-pref-connections-one =
    .label = Una sección: Conexiones
weavero-pref-connections-one-desc = Resumen de las cuatro; cada lista completa, a un clic.
weavero-pref-connections-four =
    .label = Cuatro secciones
weavero-pref-connections-four-desc = Las cuatro listas completas, cada una en su sección.
weavero-citedby-row = { $title }
    Haga clic para abrir este artículo en su referencia al elemento.
weavero-citedby-uncertain = Varios elementos de sus bibliotecas podrían ser el que cita este artículo. Elíjalo en la referencia, dentro del artículo.
# Citing Papers of a book: the paper cites a chapter of it, not the book. A line of the tooltips and of the card.
weavero-citedby-chapter = Cita un capítulo de este libro
weavero-citedby-building = Leyendo todavía las listas de referencias de sus PDF: { $done } de { $total }…
weavero-citedby-more = Mostrar { $count } más
weavero-citedby-more-yours = Mostrar { $count } más (quedan { $left }, { $mine } en sus bibliotecas)
weavero-citedby-online-find = Mostrar los artículos que lo citan que solo están en línea
weavero-citedby-online-busy = Buscando en OpenAlex artículos que lo citan…
weavero-citedby-online-next = Obtener los { $count } siguientes de OpenAlex
weavero-citedby-kept = De { $source }, { $date }.
weavero-citedby-kept-part = De { $source }, { $date }: { $read } de { $count }.
weavero-citedby-again = Volver a preguntar
weavero-citedby-asking = Preguntando…
weavero-citedby-again-tip = La respuesta de OpenAlex se conserva 30 días. Haga clic para volver a preguntar ahora.
weavero-citedby-online-nodoi = Sin DOI, por lo que no se ha comparado con OpenAlex.
# SciX, the new name of NASA ADS, asked with the user's own key after OpenAlex: the line that asks it by a press; what it gave or why not, after OpenAlex's own words
# in the last line ($count: how many papers it alone lists).
weavero-citedby-ads-find = Preguntar también a SciX (NASA ADS)
weavero-citedby-ads =
    { $state ->
        [more] SciX (NASA ADS): { $count } más ({ $date }).
        [key] SciX (NASA ADS) rechazó su clave: compruébela en los ajustes.
        [budget] SciX (NASA ADS): las consultas de hoy se han agotado.
        [rate] SciX (NASA ADS) está ocupado: inténtelo más tarde.
        [busy] Preguntando a SciX (NASA ADS)…
       *[failed] SciX (NASA ADS) no respondió.
    }
weavero-citedby-source-pdf = Listas de referencias de sus PDF
weavero-citedby-source-tip =
    { $source ->
        [pdf] Artículos cuya lista de referencias, leída en un PDF de sus bibliotecas, contiene este ítem
        [ads] Artículos que, según SciX (NASA ADS), citan este elemento
       *[openalex] Artículos que citan este ítem según OpenAlex
    }
weavero-citedby-sources =
    { $count ->
        [1] Fuente: { $sources }
       *[other] Fuentes: { $sources }
    }
weavero-citedby-online-failed =
    { $why ->
        [http] OpenAlex ha respondido con un error (HTTP { $status }).
        [timeout] OpenAlex no ha respondido a tiempo.
        [offline] No se puede acceder a OpenAlex.
       *[other] OpenAlex no ha respondido.
    }
weavero-citedby-online-capped = Sin clave, OpenAlex solo da los primeros { $read } de estos { $count } artículos que lo citan.
weavero-citedby-online-unknown = OpenAlex no tiene este artículo ({ $date }).
weavero-citedby-online-zero = OpenAlex no lista ningún artículo que lo cite ({ $date }).
weavero-citedby-online-allyours = Todos los artículos de OpenAlex que lo citan están en sus bibliotecas ({ $date }).
weavero-citedby-online-limit = OpenAlex está ocupado o ha alcanzado su límite diario. Inténtelo más tarde.
weavero-citedby-oa-lag = Por ahora OpenAlex lista { $listed } de estos { $cited } artículos que lo citan: su lista va por detrás de su recuento.
weavero-citedby-oa-more =
    { $listed ->
        [0] Hoy OpenAlex no lista ningún artículo que lo cite.
        [one] Hoy OpenAlex lista un artículo que lo cita.
       *[other] Hoy OpenAlex lista { $listed } artículos que lo citan.
    }
weavero-citedby-also = también en { $libraries }
weavero-citedby-also-label = También en
weavero-setlists-head = { $kind ->
        [common] { $state ->
            [counted] { $count } en común
           *[none] En común
        }
        [missing] { $state ->
            [counted] { $count ->
                [one] Falta { $count }
               *[other] Faltan { $count }
            }
           *[none] Faltan en esta colección
        }
       *[citers] { $state ->
            [counted] { $count ->
                [one] { $count } artículo que los cita
               *[other] { $count } artículos que los citan
            }
           *[none] Artículos que los citan
        }
    }
weavero-setlists-busy = Contando…
# In the one section Connections: the start of the tooltip of a list’s name; after “28 Suggested”, muted.
weavero-setlists-conn-tip = { $kind ->
        [common] Trabajos que citan al menos dos de estos { $count } artículos.
       *[citers] Artículos que citan al menos uno de estos { $count } artículos.
    }
weavero-setlists-conn-from = a partir de estos { $count }
weavero-setlists-group = { $which ->
        [in] En sus bibliotecas: { $count }
       *[out] No están en sus bibliotecas: { $count }
    }
weavero-setlists-citedby = Citado por { $count } de { $total }
weavero-setlists-cites = Cita { $count } de { $total }
weavero-setlists-member = Uno de estos artículos
weavero-setlists-in-collection = En esta colección
weavero-setlists-names-more = y { $count } más
weavero-setlists-read = Referencias leídas en { $count } de { $total }
weavero-setlists-asked = { $nodoi ->
        [0] OpenAlex consultado por { $count } de { $total }
        [1] OpenAlex consultado por { $count } de { $total }, 1 no tiene DOI
       *[other] OpenAlex consultado por { $count } de { $total }, { $nodoi } no tienen DOI
    }
weavero-setlists-inside = { $state ->
        [shown] { $count } en esta colección
       *[hidden] { $count } más en esta colección
    }
weavero-setlists-inside-tip = { $state ->
        [shown] Haga clic para ocultar las obras que están en «{ $name }»
       *[hidden] Citadas por varios de estos artículos y ya en «{ $name }». Haga clic para mostrarlas también.
    }
weavero-setlists-citers-pdf = { $count ->
        [one] Las listas de referencias de sus PDF dan { $count } artículo que los cita.
       *[other] Las listas de referencias de sus PDF dan { $count } artículos que los citan.
    }
weavero-setlists-citers-day = { $count ->
        [one] Se conserva la respuesta de OpenAlex sobre { $count } artículo, del { $date }.
       *[other] Se conservan las respuestas de OpenAlex sobre { $count } artículos, la más antigua del { $date }.
    }
weavero-setlists-citers-part = { $count ->
        [one] De { $count } artículo solo se ha leído la primera página de citas de OpenAlex.
       *[other] De { $count } artículos solo se ha leído la primera página de citas de OpenAlex.
    }
weavero-setlists-citers-unknown = OpenAlex no tiene { $count } de estos artículos.
weavero-setlists-citers-nodoi = { $count ->
        [one] { $count } artículo no tiene DOI, así que no se puede preguntar a OpenAlex por él.
       *[other] { $count } artículos no tienen DOI, así que no se puede preguntar a OpenAlex por ellos.
    }
weavero-setlists-unsure = { $count ->
        [one] { $count } referencia corresponde a varios de sus elementos y no se cuenta.
       *[other] { $count } referencias corresponden a varios de sus elementos y no se cuentan.
    }
weavero-setlists-unread = { $why ->
        [nopdf] { $count ->
                [one] { $count } no tiene PDF.
               *[other] { $count } no tienen PDF.
            }
        [nolist] { $count ->
                [one] { $count } tiene un PDF sin lista de referencias legible.
               *[other] { $count } tienen un PDF sin lista de referencias legible.
            }
       *[wait] { $count ->
                [one] { $count } tiene un PDF que aún no se ha leído.
               *[other] { $count } tienen un PDF que aún no se ha leído.
            }
    }
weavero-setlists-ask = { $state ->
        [first] { $count ->
                [one] Preguntar a OpenAlex por { $count } artículo
               *[other] Preguntar a OpenAlex por { $count } artículos
            }
       *[more] { $count ->
            [1] Preguntar por el otro
           *[other] Preguntar por los otros { $count }
        }
    }
weavero-setlists-ask-tip = Pregunta qué artículos citan cada uno. Solo se envían sus DOI. Las respuestas se conservan 30 días, 7 cuando ningún artículo lo cita.
weavero-setlists-ask-most = Se pregunta a OpenAlex por { $count } artículos como máximo: Weavero no conserva más respuestas.
weavero-setlists-stop = Detener
weavero-setlists-floor = Citados por { $count } o más
weavero-setlists-floor-tip = Elegir cuántos de estos artículos deben citar una obra para que aparezca
weavero-setlists-floor-item =
    .label = { $count } o más
weavero-setlists-read-none = No se han leído referencias en ninguno de estos { $total } artículos.
weavero-setlists-common-none = Ninguna obra es citada por dos o más de estos artículos.
weavero-setlists-missing-none = Todas estas obras están en «{ $name }».
weavero-setlists-citers-none = { $asked ->
        [yes] No se ha encontrado ningún artículo que los cite, ni en sus bibliotecas ni en OpenAlex.
       *[no] Ningún artículo de sus bibliotecas cita estos artículos. No se ha preguntado a OpenAlex.
    }
weavero-setlists-file-menu = { $state ->
        [out] { $count ->
            [1] Quitar de «{ $name }»
           *[other] Quitar { $count } artículos de «{ $name }»
        }
       *[in] { $count ->
            [1] Añadir a «{ $name }»
           *[other] Añadir { $count } artículos a «{ $name }»
        }
    }
weavero-setlists-file-tip = { $state ->
        [file] Añadir este artículo a la colección «{ $name }»
        [copy] Copiar este artículo a la biblioteca de la colección «{ $name }» y añadirlo a ella
       *[filed] Añadido a la colección «{ $name }». Haga clic para volver a sacarlo.
    }
weavero-setlists-menu-collection =
    .label = Artículos en común, que citan, que faltan
weavero-setlists-menu-items =
    .label = Artículos en común, que citan
weavero-lf-toggle =
    .tooltiptext = Buscar
weavero-lf-filter-toggle =
    .tooltiptext = Ordenar y filtrar
weavero-lf-placeholder =
    .placeholder = { $kind ->
        [references] { $count ->
            [one] Buscar en { $count } referencia…
           *[other] Buscar en { $count } referencias…
        }
        [citedBy] { $count ->
            [one] Buscar en { $count } artículo…
           *[other] Buscar en { $count } artículos…
        }
       *[other] Buscar en { $count } filas…
    }
weavero-lf-count = { $shown } de { $total }
weavero-lf-busy = Filtrando…
weavero-lf-source-tip = Filtrar por fuente
weavero-lf-sort-short = { $field ->
        [mine] Los suyos
        [paper] Artículo
        [set] Número
        [year] Año
        [cited] Por los suyos
        [total] Por todos
        [relevance] Relevancia
        [title] Título
        [author] Autor
       *[added] Añadido
    }
weavero-lf-sort-button =
    .title = Orden
weavero-lf-sort-heading =
    .label = Ordenar por
weavero-lf-sort =
    .label = { $field ->
        [mine] En sus bibliotecas primero, luego más recientes primero
        [paper] Orden en el artículo
        [set] Número
        [year] Año
        [cited] Citado en sus bibliotecas
        [total] Citado en total (OpenAlex)
        [relevance] Relevancia
        [title] Título
        [author] Primer autor
       *[added] Fecha de adición
    }
weavero-lf-sort-dir =
    .title = { $order ->
        [mostset] Mayor número primero
        [fewset] Menor número primero
        [newest] Más recientes primero
        [oldest] Más antiguos primero
        [most] Más citados primero
        [least] Menos citados primero
        [morerel] Más relevantes primero
        [lessrel] Menos relevantes primero
        [az] De la A a la Z
       *[za] De la Z a la A
    }
weavero-lf-n-yours =
    { $state ->
        [none] No está en sus bibliotecas: no se cuenta cuántos de sus artículos lo citan.
       *[counted] { $count ->
            [one] Citado por { $count } artículo de sus bibliotecas
           *[other] Citado por { $count } artículos de sus bibliotecas
        }
    }
weavero-lf-n-total =
    { $count ->
        [one] Citado una vez en total (OpenAlex, { $date })
       *[other] Citado { $count } veces en total (OpenAlex, { $date })
    }
weavero-lf-n-why =
    { $why ->
        [failed] Citas en total: OpenAlex no ha respondido.
        [old] Citas en total: aún no se conocen para esta lista. «Volver a preguntar» las obtiene.
       *[list] Citas en total: no se conocen, no está en la lista de OpenAlex de los artículos que citan.
    }
weavero-lf-n-order = La lista está en el orden del artículo.
weavero-lf-n-again =
    { $why ->
        [failed] Vuelva a elegir «Citado en total (OpenAlex)» para preguntar de nuevo.
       *[click] Vuelva a elegir «Citado en total (OpenAlex)» para preguntar por este artículo: «Preguntar automáticamente a OpenAlex qué artículos lo citan» está desactivado.
    }
weavero-lf-relevance-busy = Calculando la relevancia de cada artículo…
weavero-lf-relevance-failed = No se ha podido calcular la relevancia. Vuelva a elegir «Relevancia» para intentarlo de nuevo.
weavero-lf-relevance-part = Ordena solo los artículos cargados aquí: { $listed } de { $count }.
weavero-lf-relevance-title = { $count ->
        [one] { $count } artículo está puntuado sin su resumen.
       *[other] { $count } artículos están puntuados sin su resumen.
    }{ $again ->
        [yes] { " " }«Volver a preguntar» obtiene lo que falta.
       *[no] { "" }
    }
weavero-lf-relevance-row = Relevancia: { $score }
weavero-lf-chip = { $chip ->
        [since] Desde { $year }
        [pdf] Con PDF
        [in] En sus bibliotecas
       *[out] No se ha encontrado en sus bibliotecas
    }
weavero-lf-chip-tip =
    .title = { $on ->
        [yes] Haga clic para volver a mostrar todo
       *[no] Haga clic para mostrar solo estos
    }
weavero-lf-none = { $kind ->
        [references] Ninguna referencia coincide con el filtro.
        [citedBy] Ningún artículo coincide con el filtro.
       *[other] Nada coincide con el filtro.
    }
weavero-refs-chip =
    .title = { $kind ->
        [pdf] En sus bibliotecas, con un PDF o un EPUB: { $count }
        [nopdf] En sus bibliotecas, sin PDF: { $count }
        [away] Solo en una biblioteca distinta de la de este artículo: { $count }
       *[web] No se han encontrado en sus bibliotecas: { $count }
    }
weavero-refs-act-web-busy =
    .title = Buscando la referencia en línea…
weavero-menu-refs-web =
    .label = Abrir en el navegador
weavero-refs-ring-tip =
    .title = { $places ->
        [yes] No se ha encontrado en sus bibliotecas.{ "\u000A" }Haga clic para ver dónde se cita.
       *[no] No se ha encontrado en sus bibliotecas.{ "\u000A" }Haga clic para ver los detalles.
    }
weavero-refs-card-notlib = No se ha encontrado en sus bibliotecas
# A reference to a chapter, matched to the book it is in: a line of the mark's and the row's tooltip, and of the card.
weavero-refs-inbook = Tiene el libro al que pertenece este capítulo.
# One of several works under one number, its authors printed once, before the first: a line of the row's tooltip. $text: its words in the paper.
weavero-refs-printed = El artículo imprime este trabajo sin sus autores: «{ $text }»
# A retracted paper: the line of its card, and the tooltip of its mark (when, replaced, who says so, what a click does).
weavero-retracted-line =
    { $dated ->
        [yes] Retirado el { $date }
       *[no] Retirado
    }
# On the card of an item of the user, when the reference cites another version of it (its preprint, its published version).
weavero-retracted-cited =
    { $dated ->
        [yes] La versión citada aquí fue retirada el { $date }
       *[no] La versión citada aquí fue retirada
    }
weavero-retracted-tip =
    { $dated ->
        [yes] Este artículo fue retirado el { $date }.
       *[no] Este artículo fue retirado.
    }
weavero-retracted-replaced = Retirado y reemplazado: se publica una nueva versión en la misma revista.
weavero-retracted-source = Fuente: Retraction Watch, a través de Zotero
weavero-retracted-open = Haga clic para abrir el aviso de retractación.
weavero-pubver-line = Versión publicada: { $place }
weavero-pubver-tip = Este preprint tiene una versión publicada: { $place }
weavero-pubver-source = Fuente: OpenAlex
weavero-pubver-open = Haga clic para abrir la versión publicada.
weavero-pubver-retracted = La versión publicada fue retirada.
weavero-pubver-cites = La referencia cita el preprint de este artículo
weavero-pubver-mine = El ítem de sus bibliotecas es la versión publicada.
weavero-menu-refs-web-lookup = busca en Crossref y, si no, en Google Scholar
weavero-menu-refs-web-many =
    .label = { $count ->
        [0] Abrir en el navegador
       *[other] Abrir { $count } en el navegador
    }
weavero-menu-refs-web-many-lookup = { $count } por buscar en Crossref
weavero-refs-web-many-ask = { $kind ->
        [upto] ¿Abrir hasta { $count } páginas en el navegador?
       *[all] ¿Abrir { $count } páginas en el navegador?
    }
weavero-refs-web-many-done = Páginas abiertas: { $opened }{ $none ->
        [0] { "" }
       *[other] { ";" } sin página: { $none }
    }{ $down ->
        [0] { "" }
       *[other] { ";" } sin buscar porque Crossref no respondió: { $down }
    }
weavero-menu-search-in =
    .label = Buscar en
weavero-search-in-site = { $site ->
        [cnki] CNKI
        [wanfang] Wanfang
        [vip] VIP
       *[baidu] Baidu Scholar
    }
weavero-menu-refs-goto =
    .label = Ir a la referencia en «{ $paper }»
weavero-menu-refs-report =
    .label = Informar de un problema con esta referencia…
weavero-refs-report-tip =
    .title = Abre en su navegador un formulario de GitHub con esta referencia, el artículo que la cita y sus versiones de Zotero y Weavero ya rellenados. Puede cambiar o borrar cualquier cosa antes de enviarlo.
weavero-refs-card-et-al = et al.
weavero-refs-card-library = { $where ->
        [other] Solo en { $library }
       *[here] En { $library }
    }
weavero-refs-card-library-more = { $where ->
        [other] Solo en { $library } y en { $others }
       *[here] En { $library } y en { $others }
    }
weavero-refs-card-library-others = { $count ->
        [one] { $count } biblioteca más
        [many] { $count } bibliotecas más
       *[other] { $count } bibliotecas más
    }
# The library button's second part, with several libraries (DEC-55): how many more.
weavero-refs-card-libs-more = +{ $count }
# The heading of that part's menu of the libraries.
weavero-refs-card-libs-caption =
    .label = Mostrar en la biblioteca
weavero-refs-card-libs-current = esta biblioteca
weavero-refs-libname = “{ $name }”
weavero-refs-uncertain = Varios elementos de sus bibliotecas podrían ser esta referencia; Weavero muestra el primero:
weavero-refs-uncertain-item = { $year ->
        [none] “{ $title }” ({ $type })
       *[other] “{ $title }” ({ $type }, { $year })
    }
weavero-refs-choice-hint = { $count ->
        [one] { $count } elemento posible en sus bibliotecas – elija el que nombra esta referencia
       *[other] { $count } elementos posibles en sus bibliotecas – elija el que nombra esta referencia
    }
weavero-refs-choice-hint-change = Elegido por usted – elija otro elemento o deje que Weavero decida
weavero-refs-choice-use =
    .label = Usar este elemento
weavero-refs-choice-by-you = Elegido por usted
weavero-refs-choice-by-you-tip = Elegido por usted en este equipo. En otro equipo se muestran de nuevo los elementos posibles.
weavero-refs-choice-not-saved = No se pudo guardar su elección en el disco. Se mantiene hasta que cierre Zotero.
weavero-refs-choice-change =
    .label = Cambiar
weavero-refs-choice-decide =
    .label = Dejar que Weavero decida
weavero-refs-choice-chosen = ✓ Elegido
weavero-refs-choice-more = { $count ->
        [one] { $count } elemento posible más
       *[other] { $count } elementos posibles más
    }
weavero-refs-card-more = Más
weavero-refs-card-less = Menos
weavero-refs-card-image =
    .title = { $title }: haga clic para abrir
weavero-defatt-mark-pick =
    .title = Adjunto predeterminado: se abre con doble clic
weavero-defatt-mark-auto =
    .title = Elección automática: lo que Zotero abre cuando no hay ningún adjunto predeterminado
weavero-pref-notes-citations =
    .label = Citas tras los enlaces de Zotero en las notas
weavero-pref-notes-citations-desc = Clic derecho en un enlace <code data-l10n-name="scheme">zotero://</code> de una nota para añadir su cita.
weavero-menu-note-cite-link =
    .label = Añadir cita tras el enlace
weavero-menu-note-cite-sel =
    .label = Añadir citas tras los enlaces de la selección ({ $n })
weavero-menu-note-cite-all =
    .label = Añadir citas tras todos los enlaces ({ $n })
weavero-menu-note-addr-plain =
    .label = Mantener como texto sin formato
weavero-menu-note-addr-clickable =
    .label = Hacer clicable
weavero-menu-note-addr-sel-plain =
    .label = Mantener las direcciones de la selección como texto sin formato ({ $n })
weavero-menu-note-addr-sel-clickable =
    .label = Hacer clicables las direcciones de la selección ({ $n })
weavero-note-addr-unsaved = Weavero no pudo leer la lista de direcciones que mantiene como texto sin formato al iniciar Zotero, por lo que los cambios hechos ahora no se guardan. El archivo está intacto. Reinicie Zotero para volver a intentarlo.
weavero-note-addr-unsaved-newer = La lista de direcciones que mantiene como texto sin formato la escribió una versión más reciente de Weavero, por lo que los cambios hechos ahora no se guardan. El archivo está intacto. Actualice Weavero para cambiar la lista.
weavero-note-cite-why-readonly = Esta nota es de solo lectura.
weavero-note-cite-why-noitem = Este enlace no remite a ningún elemento.
weavero-note-cite-why-note = Una nota no se puede citar.
weavero-note-cite-why-nolibrary = La biblioteca enlazada no está en este Zotero.
weavero-note-cite-why-otherlibrary = Una nota solo cita elementos de su propia biblioteca, como «Añadir cita» de Zotero.
weavero-note-cite-why-missing = El elemento enlazado no está en la biblioteca.
weavero-note-cite-why-noparent = Un archivo sin elemento principal no se puede citar.
weavero-note-cite-why-notcitable = Este elemento no se puede citar.
weavero-note-cite-why-cited = Ya citado justo después del enlace.
weavero-note-cite-why-notloaded = No se ha podido cargar la biblioteca enlazada.
weavero-note-cite-not-added =
    { $n ->
        [one] La cita no se ha añadido
       *[other] { $n } citas no se han añadido
    }

## Canales (modules/feeds.ts): columna Relevancia, sección «Por qué es relevante»,
## marca y filtro «en su biblioteca», Ajustes -> Weavero -> Canales.

weavero-feeds-col = Relevancia
weavero-feeds-libcol = En sus bibliotecas
weavero-feeds-header =
    .label = Por qué es relevante
weavero-feeds-sidenav =
    .tooltiptext = Por qué es relevante (Weavero)
weavero-feeds-inlib-tip = Ya está en sus bibliotecas
weavero-feeds-inlib = Ya está en sus bibliotecas
weavero-feeds-card-tip = Ya está en { $library } — haga clic para ver su ficha
weavero-feeds-scoring = Aún sin puntuar…
weavero-feeds-related = Relacionados, en sus bibliotecas
weavero-feeds-reason-lib = { $count ->
        [0] Cercano a artículos de sus bibliotecas
        [one] Cercano a { $count } artículo de sus bibliotecas
       *[other] Cercano a { $count } artículos de sus bibliotecas
    }
weavero-feeds-reason-near-row = { $level ->
        [strong] Muy cercano a un artículo de sus bibliotecas
        [moderate] Cercano a un artículo de sus bibliotecas
       *[weak] Algo relacionado con un artículo de sus bibliotecas
    }
weavero-feeds-reason-own-row = Cercano a uno de sus artículos
weavero-feeds-reltag-near = { $level ->
        [strong] Muy cercano
        [moderate] Cercano
       *[weak] Algo relacionado
    }
weavero-feeds-reltag-own = Su artículo
weavero-feeds-relscore-tip = Cercanía del texto a este elemento del canal (0 a 99)
weavero-feeds-reason-author = Autores presentes en sus bibliotecas: { $names }
weavero-feeds-reason-followed = Autor seguido: { $names }
weavero-feeds-reason-cited = Alerta de citas: { $names }
weavero-feeds-reason-watched = Un artículo que usted vigila
weavero-feeds-reason-watched-row = Cercano a un artículo que usted vigila
weavero-feeds-reltag-watched = Artículo vigilado
weavero-feeds-reason-alert = Alerta: { $queries }
weavero-feeds-reason-journal = { $count ->
        [one] Una revista que lee: { $journal } ({ $count } artículo)
       *[other] Una revista que lee: { $journal } ({ $count } artículos)
    }
weavero-feeds-kind-followed = Seguido
weavero-feeds-kind-cited = Alerta de citas
weavero-feeds-kind-author = En sus bibliotecas
weavero-feeds-kind-lib = { $count ->
        [one] Artículo que tiene
       *[other] Artículos que tiene
    }
weavero-feeds-kind-alert = Alerta de palabras clave
weavero-feeds-kind-watched = Vigilado
weavero-feeds-why-this = Este artículo
weavero-feeds-kind-journal = { $count ->
        [one] { $count } artículo
       *[other] { $count } artículos
    }
weavero-feeds-why-head = { $count ->
        [one] Relevancia { $score }, { $count } motivo
       *[other] Relevancia { $score }, { $count } motivos
    }
weavero-feeds-why-doc = Cómo se calcula la relevancia: abrir la guía en línea
weavero-feeds-why-weight = { $level ->
        [most] Es lo que más cuenta en la relevancia
        [much] Cuenta mucho en la relevancia
       *[little] Cuenta poco en la relevancia
    }
weavero-feeds-why-go = { $to ->
        [page] Haga clic para abrir su página en Investigadores
        [papers] Haga clic para mostrar sus artículos en su biblioteca
        [alerts] Haga clic para ver las alertas de palabras clave
       *[below] Haga clic para encontrarlo en la lista de abajo
    }
weavero-ga-header =
    .label = Resumen gráfico
weavero-ga-sidenav =
    .tooltiptext = Resumen gráfico (Weavero)
weavero-ga-failed = No se pudo cargar la imagen.
weavero-ga-open =
    .title = Haga clic para ver la imagen a tamaño completo
weavero-ga-close =
    .title = Haga clic o pulse Esc para cerrar
weavero-filter-dim-feed-not-in-library = No se ha encontrado en sus bibliotecas
weavero-filter-feed-not-in-library-tip = No se ha encontrado en sus bibliotecas: elementos de canal que aún no contiene ninguna de sus bibliotecas (mismo DOI o, si no, mismo título). Haga clic para ocultar los que ya tiene. Alt+clic para mostrar solo esos.
weavero-pref-feeds-enable =
    .aria-label = Activar la relevancia en los canales
weavero-pref-info-feeds = Elementos de canal, por cercanía a sus bibliotecas.
weavero-pref-feeds-journals =
    .label = Las revistas que más lee cuentan en la puntuación
# Feeds: the right-click of the Feeds row and the Feeds tab (DEC-48, SE1).
weavero-feeds-menu-rank =
    .label = Ordenar por relevancia
weavero-feeds-menu-features =
    .label = Criterios de relevancia
weavero-feeds-menu-journals =
    .label = Revistas que lee
weavero-feeds-menu-followed =
    .label = Investigadores seguidos
weavero-feeds-menu-own =
    .label = Sus artículos
weavero-feeds-menu-keywords =
    .label = Alertas de palabras clave
# The Feeds row's and Feeds tab's right-click (DEC-48, page state SE1): the window, the alerts file.
weavero-feeds-menu-alerts =
    .label = Alertas de palabras clave y artículos vigilados…
# An item's right-click (DEC-48 Q12): a checkbox entry, ticked when the item is a watched paper.
weavero-feeds-menu-watch =
    .label = Vigilar las citas
weavero-feeds-menu-file =
    .label = Archivo de alertas
weavero-feeds-menu-file-import =
    .label = Importar…
weavero-feeds-menu-file-export =
    .label = Exportar como…
# The Keyword Alerts and Watched Papers window (DEC-48 Q8, Q12, Q13). The placeholder shows the alert syntax
# as it is typed (straight quotes, a minus): keep it as it is.
weavero-fd-aw-title = Alertas de palabras clave y artículos vigilados
weavero-fd-aw-alerts = Alertas de palabras clave
weavero-fd-aw-watched = Artículos vigilados
weavero-fd-aw-alert-in =
    .placeholder = palabras "una frase" -excluida
weavero-fd-aw-watched-in =
    .placeholder = Añadir un DOI o un título
# $count: the feed items of the last 30 days an alert matches.
weavero-fd-aw-month = { $count } este mes
weavero-fd-aw-live = { $count ->
        [1] Coincide con 1 elemento de canal este mes
       *[other] Coincide con { $count } elementos de canal este mes
    }
weavero-fd-aw-quote = Hay unas comillas sin cerrar
weavero-fd-aw-nothing = Añada al menos una palabra que buscar: las exclusiones solas no coinciden con nada
weavero-fd-aw-remove = Quitar
weavero-fd-aw-cancel = Cancelar
weavero-fd-aw-save = Guardar
weavero-pref-feeds-journals-desc = Las revistas con muchos artículos en sus bibliotecas puntúan más.
weavero-feeds-export-as-title = Exportar archivo de alertas
weavero-feeds-import-title = Importar alertas de Google Scholar
weavero-feeds-alerts-exported = Escrito: { $path }
weavero-feeds-alerts-export-failed = No se ha escrito: { $path } ({ $reason })
weavero-feeds-alerts-imported = { $count ->
        [0] Nada nuevo que añadir.
        [one] { $count } entrada añadida.
       *[other] { $count } entradas añadidas.
    }
weavero-pref-feeds-failed = No ha funcionado: { $error }
# Why a move to Researchers, its Undo or the answer to a "Which one?" was refused: $why = newer (a newer Weavero's file),
# unreadable, write ($file, the file's name) or gone (the researcher was renamed or removed meanwhile).
weavero-pref-feeds-refused =
    { $why ->
        [newer] No se ha hecho: estos investigadores los guardó una versión más reciente de Weavero. Actualice Weavero para editarlos.
        [unreadable] No se ha hecho: no se pudieron leer los investigadores del disco.
        [write] No se ha hecho: no se pudo escribir el archivo { $file }.
       *[gone] No se ha hecho: este investigador ya no corresponde a ese nombre.
    }
# The one Feeds band (DEC-48 Q6, page state SE4): the switches that act on the score (checkbox labels).
weavero-pref-feeds-followed-on =
    .label = Los investigadores seguidos cuentan en la puntuación
weavero-pref-feeds-own-on =
    .label = Sus propios artículos cuentan en la puntuación
weavero-pref-feeds-keywords-on =
    .label = Las alertas de palabras clave cuentan en la puntuación
# Who "you" are for Feeds: the record marked This Is Me in Researchers. $name: its name, "Last, First".
weavero-pref-feeds-you = Usted: { $name } (Soy yo, en Investigadores)
weavero-pref-feeds-you-none = Usted: ningún investigador está marcado como «Soy yo». Sus propios artículos cuentan en cuanto marque su ficha en Investigadores.
weavero-pref-feeds-you-later = Usted: { $name } (Soy yo, en Investigadores). Sus propios artículos cuentan a partir de ella en cuanto los nombres que escribió pasen a Investigadores.
weavero-pref-feeds-you-typed = Usted: { $names } (escritos en una versión anterior)
weavero-pref-feeds-you-none-off = Usted: ningún investigador está marcado como «Soy yo». Active Investigadores para marcar su ficha.
weavero-pref-feeds-people-off = { $count ->
        [one] Investigadores está desactivado: el investigador que sigue sigue contando en la puntuación.
       *[other] Investigadores está desactivado: los { $count } investigadores que sigue siguen contando en la puntuación.
    }
weavero-pref-feeds-people-on = Activar Investigadores
# Before the buttons that open where the lists live.
weavero-pref-feeds-lists = Listas:
weavero-pref-feeds-manage = Gestionar en Investigadores
weavero-pref-feeds-alerts-open = Alertas de palabras clave y artículos vigilados…
# The one-time move of the names typed in earlier versions to Researchers. $follow, $create, $ask, $forms,
# $starred, $created: counts; $date: the day of the move; $names: names, separated by semicolons; $why: the reason.
weavero-pref-feeds-move-due = Los nombres que escribió aún no están en Investigadores. A seguir: { $follow }. Investigadores nuevos, por revisar: { $create }. Por elegir: { $ask }. Sus otros nombres: { $forms }.
weavero-pref-feeds-move-apply = Pasar a Investigadores
weavero-pref-feeds-move-done = Pasados a Investigadores el { $date }. Seguidos: { $starred }. Investigadores nuevos, por revisar: { $created }. Sus otros nombres: { $forms }.
weavero-pref-feeds-move-done-reviewed = Pasados a Investigadores el { $date }. Se revisaron sus nombres escritos; no se siguió ni se añadió a nadie.
weavero-pref-feeds-move-undo = Deshacer
weavero-pref-feeds-move-ask = Por elegir en Investigadores, varios investigadores tienen estos nombres: { $names }
weavero-pref-feeds-move-ask-open = ¿Cuál de ellos? Por responder en Investigadores, Por revisar: { $names }
weavero-pref-feeds-move-ask-lost = Ningún investigador tiene ya estos nombres; cuentan como nombres escritos: { $names }
weavero-pref-feeds-move-blocked =
    { $why ->
        [newer] No se puede escribir en Investigadores (lo guardó una versión más reciente de Weavero): los nombres que escribió cuentan tal como están.
       *[other] No se puede escribir en Investigadores (no se puede leer del disco): los nombres que escribió cuentan tal como están.
    }
weavero-pref-feeds-moved = Pasados a Investigadores.
weavero-pref-feeds-undone = Deshecho: los nombres que escribió cuentan como antes.
weavero-pref-feeds-move-list-follow = A seguir: { $names }
weavero-pref-feeds-move-list-create = Investigadores nuevos, seguidos y por revisar: { $names }
weavero-pref-feeds-move-list-forms = Sus otros nombres, añadidos a «Soy yo»: { $names }
weavero-pref-feeds-move-list-noself = Los nombres que escribió, que dejan de contar tras el paso (ningún investigador está marcado como «Soy yo»): { $names }
weavero-pref-feeds-move-list-joins = Seguidos en Investigadores pero nunca escritos, que también cuentan: { $names }
weavero-pref-feeds-move-more = y { $count } más
weavero-pref-feeds-move-changed = Investigadores cambió desde que se mostró esta revisión: no se ha pasado nada. Revísela de nuevo y luego pase los nombres.
weavero-pref-feeds-line = Relevancia de cada elemento de canal; imágenes descargadas de editoriales.
weavero-pref-feeds-move-names-show = Mostrar nombres
weavero-pref-feeds-move-names-hide = Ocultar nombres
weavero-feeds-file-title = Archivo de alertas
weavero-fd-aw-cited = Alertas de citas de una persona
weavero-fd-aw-cited-hint = Se escriben en el archivo de alertas, para una herramienta que busca los artículos nuevos que citan a esta persona.
weavero-fd-aw-cited-in =
    .placeholder = Añadir el nombre de una persona

weavero-panelock-button-unlock =
    .tooltiptext = Desbloquear
    .aria-label = Desbloquear
weavero-panelock-pill-collapse =
    .tooltiptext = Contraer sección (arrastre para cambiar el tamaño)
weavero-panelock-pill-expand =
    .tooltiptext = Ampliar sección
weavero-panelock-menu-lock-top =
    .label = Bloquear arriba
weavero-panelock-menu-lock =
    .label = Bloquear abajo
weavero-panelock-menu-unlock =
    .label = Desbloquear

weavero-people-tab-title = Investigadores
weavero-people-move-typed = Esta pestaña se queda en su ventana: la pestaña Investigadores de la otra ventana contiene algo que ha escrito y no ha guardado. Guárdelo o cancélelo allí primero.
weavero-people-menu-show =
    .label = Mostrar investigador
weavero-people-cmark-tip = { $name } está en Investigadores. Haga clic para abrir su página.
weavero-people-cmark-tip-maybe = Probablemente { $name }, en Investigadores (mismo apellido, mismas iniciales). Haga clic para abrir su página.
weavero-people-tb-hide =
    .label = Ocultar el botón Investigadores
weavero-people-menu-add =
    .label = Añadir investigador
# Follow ▸ on an author's right-click (DEC-48 Q7): one entry per record of that name. $name: the record's name;
# $detail: what tells it apart (its institution, or the To check mark), "none" when there is nothing to add.
weavero-people-menu-follow-pick =
    .label = { $detail ->
            [none] { $name }
           *[other] { $name } ({ $detail })
        }
weavero-people-menu-follow-new =
    .label = Nuevo investigador…
weavero-people-search =
    .placeholder = Buscar
weavero-people-chip-check = Por revisar
weavero-people-chip-followed = Seguidas
weavero-people-chip-all = Todas
weavero-people-list-empty = Todavía nadie. Añada un investigador desde los autores de un elemento (clic derecho en un autor de la sección Info), o construya la lista a partir de los autores que sigue.
weavero-people-list-none = Nadie coincide.
# rnotes140 (MJT 2026-12-22 08:12-08:14): the Researchers search's modes, as Zotero's quick search's
# ("Title, Creator, Year", "All Fields & Tags"); $mode: name (the names and their other forms), all (every
# field and the notes). The mode's name is the field's placeholder, as in Zotero.
weavero-people-search-mode =
    { $mode ->
        [name] Nombres
       *[all] Todos los campos y notas
    }
weavero-people-found-in =
    { $kind ->
        [event] Evento { $label }:
        [name] Otro nombre:
        [own] { $field } ({ $label }):
       *[field] { $field }:
    }
weavero-people-search-mode-btn =
    .aria-label = Modo de búsqueda
# The list when the search finds nobody: $q the words searched, $mode as weavero-people-search-mode; then the
# button that searches every field and the notes instead (the name mode found nobody).
weavero-people-list-none-q = Nadie coincide con «{ $q }» en { $mode ->
        [name] Nombres
       *[all] Todos los campos y notas
    }.
weavero-people-list-none-broad = Buscar en todos los campos y notas
# The left pane's With notes view, its tooltip; the right pane's Notes section with nothing written yet.
weavero-people-notes-tip = Los investigadores sobre los que escribió una nota.
weavero-people-pane-notes =
    .placeholder = Añadir una nota…
weavero-people-build = Construir desde los autores seguidos
weavero-people-build-tip = Una ficha por cada autor del archivo de alertas de la carpeta de datos de Weavero y por cada nombre escrito en Ajustes → Weavero → Literatura → Canales por una versión anterior y aún no movido a Investigadores, marcada Por revisar; después se busca en línea a cada uno con un perfil de OpenAlex, de uno en uno.
weavero-people-build-file = Desde un archivo…
weavero-people-build-file-tip = Lo mismo desde un archivo de alertas que elija
weavero-people-build-file-title = Elegir un archivo de alertas
weavero-people-build-stop = Detener
weavero-people-build-progress = Buscando investigadores: { $done } de { $total }…
weavero-people-build-done = Nuevas: { $added } · Ahora seguidas: { $followed } · En búsqueda: { $queued }
weavero-people-build-none = Ningún autor seguido que añadir. Construya desde un archivo de alertas, o siga a investigadores con la estrella.
weavero-people-which-one = ¿Cuál de ellos? Sigue a «{ $name }».
weavero-people-which-this = Seguir a este
weavero-people-which-none = Ninguno de ellos
weavero-people-select = Elija un investigador a la izquierda.
weavero-people-refresh = Actualizar
weavero-people-refresh-tip = Busca a este investigador en { $sources }. Se envían su nombre y sus identificadores, o el DOI del artículo desde el que se añadió.
weavero-people-refreshing = Buscando…
weavero-people-looked-up = Buscado el { $date }
weavero-people-looked-never = Aún no buscado en línea
weavero-people-refreshed = { $count ->
        [0] Nada nuevo ({ $date }).
        [one] { $count } valor nuevo encontrado ({ $date }).
       *[other] { $count } valores nuevos encontrados ({ $date }).
    }
weavero-people-refreshed-works =
    { $alone ->
        [yes]
            { $count ->
                [one] { $count } publicación más de OpenAlex ({ $date }).
               *[other] { $count } publicaciones más de OpenAlex ({ $date }).
            }
       *[no]
            { $count ->
                [one] { $count } publicación más de OpenAlex.
               *[other] { $count } publicaciones más de OpenAlex.
            }
    }
weavero-people-error = No se pudo acceder a { $source }: { $error }.
weavero-people-error-busy = { $source }: demasiadas solicitudes, inténtelo más tarde.
# A source that refuses until $time (a clock time, or a date and a time) and is not asked before: $why "busy" (too many
# requests) or "down" (its server does not answer for now).
weavero-people-error-until = { $why ->
        [busy] { $source }: demasiadas solicitudes. Próximo intento posible: { $time }.
       *[down] { $source } no responde por ahora. Próximo intento posible: { $time }.
    }
# OpenAlex refusing (oakey140): its daily limit reached -- $keyed "yes" when the user's own key was sent,
# "no" without one (then where to add one) --, or the key in Settings refused.
weavero-openalex-limit = { $keyed ->
        [yes] Se alcanzó el límite diario de OpenAlex para su clave. Se renueva en menos de un día.
       *[no] Se alcanzó el límite diario de OpenAlex. Añada su propia clave gratuita en Ajustes → Weavero → Literatura → Investigadores.
    }
weavero-key-refused = { $service } rechazó la clave: compruebe que la copió entera.
weavero-key-open = Revisar la clave en Ajustes.
weavero-people-mirror = { $why ->
        [busy] { $source }: demasiadas solicitudes; su réplica respondió.
       *[other] No se pudo acceder a { $source }; su réplica respondió.
    }
weavero-people-store-newer = Estos investigadores los guardó una versión más reciente de Weavero, así que esta pestaña es de solo lectura y lo que cambie aquí no se guarda: actualice Weavero para editarlos.
weavero-people-store-unreadable = No se pudieron leer los investigadores del disco, así que esta pestaña es de solo lectura y lo que cambie aquí no se guarda en esta sesión.
weavero-people-theses-none = IdRef no tiene a nadie con este ORCID iD.
weavero-people-followed = Seguida
weavero-people-mark-checked = Marcar como revisada
weavero-people-mark-check = Marcar por revisar
weavero-people-remove = Quitar…
weavero-people-remove-title = Quitar de Investigadores
weavero-people-remove-confirm = ¿Quitar a { $name } de Investigadores? Lo que guardó, rechazó y escribió sobre este investigador se va también.
weavero-people-added-from =
    .label = Añadida desde: { $title }
weavero-people-no-ids = Aún no hay identificador. Buscar en línea encuentra a este investigador por el artículo desde el que se añadió, o enumera los perfiles con su nombre para que elija.
weavero-people-no-profile = Ningún perfil de OpenAlex tiene este nombre.
weavero-people-pick = { $count ->
        [one] Un perfil de OpenAlex tiene este nombre. ¿Es este investigador? Haga clic en él para confirmarlo.
       *[other] { $count } perfiles de OpenAlex tienen este nombre. ¿Cuál es este investigador? Haga clic en él.
    }
weavero-people-cand-works = { $count ->
        [0] ninguna publicación
        [one] { $count } publicación
       *[other] { $count } publicaciones
    }
weavero-people-sec-ids = Identificadores y perfiles
weavero-people-sec-facts = Datos
weavero-people-sec-grants = Subvenciones
weavero-people-grants-kind =
    { $group ->
        [sure] Suyas
        [probable] Por comprobar
        [now] En curso
       *[papers] En sus artículos
    }
weavero-people-grants-mean =
    { $group ->
        [sure] las dirige, es titular o las indica, o las conservó usted
        [probable] algo lo indica, sin confirmar
       *[papers] citada en sus artículos, quizá de un coautor
    }
weavero-people-grants-kind-tip =
    { $group ->
        [now] Sus años incluyen { $year }, en las tres secciones. Una subvención cuyo final no se conoce no se cuenta.
       *[sure] Es responsable según OpenAlex o la ANR, figura como titular, la indica en ORCID, o usted la conservó.
    }
weavero-people-grants-field =
    { $field ->
        [part] Sección
       *[now] Años
    }
weavero-people-grants-tab-own = El número cuenta las de «Suyas»
weavero-people-grants-why =
    { $why ->
        [lead] es responsable
        [part] responsable de una parte
        [listed] indicada por esta persona
        [kept] conservada por usted
       *[co] forma parte del equipo
    }
weavero-people-grants-tab-tip = { $count } más por comprobar
weavero-people-grants-none = Aún no se conoce ninguna subvención. Una búsqueda en línea consulta ORCID, OpenAlex y la ANR.
weavero-people-grants-nomatch = Ninguna subvención coincide.
weavero-people-grants-search =
    .placeholder = Filtrar por título, financiador o número
weavero-people-grants-funnel-tip = Filtrar las subvenciones
weavero-people-gcol =
    { $col ->
        [title] Título
        [by] Financiador
        [no] Número
        [years] Años
       *[conn] Vínculo
    }
weavero-people-gcol-menu =
    .label = { $col ->
            [title] Título
            [by] Financiador
            [no] Número
            [years] Años
           *[conn] Vínculo
        }
weavero-people-grants-untitled = Sin título
weavero-people-grants-papers-tip = OpenAlex encontró estas subvenciones citadas en sus artículos. Una subvención puede ser de un coautor.
weavero-people-grants-signs = firma { $n } de sus { $of } artículos
weavero-people-grants-holder = indicada como titular
weavero-people-grants-under = a nombre de { $name }
weavero-people-grants-sign =
    { $sign ->
        [lab] mismo laboratorio que otra de sus ayudas
        [paper] nombrada en un artículo suyo
        [coauthor] con un coautor suyo
        [placepaper] en una institución que nombran sus artículos
       *[place] en una de sus instituciones
    }
weavero-people-grants-anrname-tip = La ANR tiene estas ayudas con este nombre, sin ORCID iD. Cada fila dice qué apunta a esta persona; aun así puede ser otra del mismo nombre.
weavero-people-grants-named =
    { $count ->
        [one] nombrada en { $count } artículo suyo
       *[other] nombrada en { $count } artículos suyos
    }
weavero-people-grants-next = el siguiente autor firma { $n }
weavero-people-grants-said = suya según los agradecimientos
weavero-people-grants-coauthor = de un coautor, según los agradecimientos de un artículo
weavero-people-grants-probable-tip = Algo lo indica, pero no es seguro: la lista de subvenciones de una persona contiene las de todo el equipo, y un artículo puede citar la de un coautor. Cada fila dice lo que se sabe. Conserve las que sean suyas.
weavero-people-grants-in =
    { $count ->
        [one] en { $count } artículo
       *[other] en { $count } artículos
    }
weavero-people-sec-links = Vínculos
weavero-people-sec-tree = Árbol genealógico académico
weavero-people-sec-family = Mentores y discípulos
weavero-people-sec-works = Publicaciones
weavero-people-sec-map = Conexiones
weavero-people-sec-overview = Resumen
weavero-people-sec-notes = Notas
# The tooltip of the page's Sources disagree tab, under its name: the facts to check ($count); then, in the tab, the line once every
# one is settled, the button that takes a choice back, the link to the Data Sources page.
weavero-people-disagree-tip =
    { $count ->
        [one] 1 dato por comprobar
       *[other] { $count } datos por comprobar
    }
weavero-people-disagree-none = No queda nada por decidir.
weavero-people-disagree-undo = Deshacer
weavero-people-disagree-all = Todas las fuentes de datos
# Researchers: dated events (MJT 2026-11-25). $where: the place; $field: date, what, where, link,
# note; $kind: seminar, visit, talk (a talk at a conference), jury; $what, $date: the event's.
weavero-people-sec-events = Eventos
weavero-people-event-add = Añadir un evento
weavero-people-events-none = Aún no hay eventos: un seminario que dio, una visita, un tribunal…
weavero-people-event-at = en { $where }
weavero-people-event-announcement = anuncio
weavero-people-event-remove = Eliminar
weavero-people-event-cancel = Cancelar
weavero-people-event-field =
    { $field ->
        [date] Fecha
        [what] Qué
        [where] Dónde
        [link] Enlace
       *[note] Nota
    }
weavero-people-event-ph =
    { $field ->
        [date] 2026-11-25, o 2026-11, o 2026
        [what] Seminario, visita…
        [where] Lugar o institución
        [link] Dirección del anuncio
       *[note] Lo que conviene recordar
    }
weavero-people-event-kind =
    { $kind ->
        [seminar] Seminario
        [visit] Visita
        [talk] Ponencia en congreso
       *[jury] Tribunal
    }
weavero-people-event-bad-date = Escriba la fecha como 2026-11-25, 2026-11 o 2026.
weavero-people-event-need-what = Indique qué fue el evento.
weavero-people-event-bad-link = El enlace debe ser una dirección web.
weavero-people-event-remove-confirm = ¿Eliminar el evento «{ $what }» ({ $date })?
# The researchers table (the centre pane with no researcher open). $col: name, institution, country,
# papers (their items in your libraries), phd (the year of their PhD).
weavero-people-back =
    { $view ->
        [queue] Volver a los vínculos sugeridos
        [dupes] Volver a los duplicados
       *[other] Volver a los investigadores
    }
weavero-people-table-count =
    { $count ->
        [one] Un investigador
       *[other] { $count } investigadores
    }
weavero-people-table-col =
    { $col ->
        [name] Nombre
        [disagree] Desacuerdo
        [institution] Institución
        [country] País
        [papers] En sus bibliotecas
        [papersMine] Mi biblioteca
        [papersGroups] Bibliotecas de grupo
        [advisor] Director de tesis
       *[phd] Año del doctorado
    }
weavero-people-table-coltip =
    { $col ->
        [papersMine] Artículos en Mi biblioteca
        [papersGroups] Artículos en las bibliotecas de grupo
       *[papers] Artículos en sus bibliotecas, cada uno contado una sola vez
    }
weavero-people-table-both = { $count } en ambas
weavero-people-table-sort-tip = Ordenar por esta columna; vuelva a hacer clic para invertir
# Researchers: the Contact card and the custom fields (MJT 2026-11-25). $kind: email, phone, address, web;
# $label: work, home, mobile (a phone), other; $field: kind, label, value -- and for the placeholders the
# kind, or custom (the user's own label); $why: why a value is refused; $what: the line removed.
weavero-people-sec-contact = Contacto
weavero-people-contact-add = Añadir datos de contacto
weavero-people-contact-none = Aún no hay correo, teléfono ni dirección.
weavero-people-contact-kind =
    { $kind ->
        [email] Correo
        [phone] Teléfono
        [address] Dirección
       *[web] Sitio web
    }
weavero-people-contact-label =
    { $label ->
        [work] Trabajo
        [home] Casa
        [mobile] Móvil
       *[other] Otro
    }
weavero-people-contact-label-custom = Su propia etiqueta…
weavero-people-contact-field =
    { $field ->
        [kind] Tipo
        [label] Etiqueta
       *[value] Valor
    }
weavero-people-contact-ph =
    { $field ->
        [email] nombre@ejemplo.org
        [phone] +34 912 345 678
        [address] Calle, ciudad, país: en varias líneas
        [web] Dirección del sitio web
       *[custom] Una etiqueta propia
    }
weavero-people-contact-map = mapa
weavero-people-contact-map-tip = Buscar esta dirección en OpenStreetMap (la dirección se envía a openstreetmap.org)
weavero-people-contact-bad =
    { $why ->
        [label] Indique una etiqueta.
        [email] No es una dirección de correo.
        [phone] Un número de teléfono tiene cifras, con + ( ) - . / y espacios.
        [web] No es una dirección web.
       *[empty] Escriba un valor.
    }
weavero-people-sec-custom = Campos personalizados
weavero-people-custom-add = Añadir un campo personalizado
weavero-people-custom-none = Aún no hay campos personalizados.
weavero-people-custom-field =
    { $field ->
        [label] Etiqueta
       *[value] Valor
    }
weavero-people-custom-bad = Un campo personalizado necesita una etiqueta y un valor.
weavero-people-card-remove-confirm = ¿Eliminar «{ $what }»?
weavero-people-row-edit =
    .label = Editar
weavero-people-row-remove =
    .label = Eliminar
weavero-people-row-keep =
    .label = Conservar
weavero-people-row-reject =
    .label = Rechazar
weavero-people-row-restore =
    .label = Restaurar
# The researcher page's Edit pencil: on, every field shows (the empty ones with their Add).
weavero-people-page-edit = ✎ Editar
weavero-people-page-edit-tip = Mostrar todos los campos, los vacíos con su Añadir
weavero-people-sec-empty = Aún no se sabe nada. Editar (✎) muestra todos los campos, para añadir un valor.
weavero-people-add-researcher = Añadir un investigador
weavero-people-add-researcher-tip = Añadir un investigador por su nombre: OpenAlex lista los perfiles con ese nombre para que elija (la red, solo con este clic)
weavero-people-add-researcher-prompt = Nombre del investigador (Nombre Apellido, o Apellido, Nombre):
# The menu of the left pane's add button (MJT 2026-12-02: the actions out of the views list). $act: new (a
# researcher by name), build (from the authors you follow), file (the same from an alerts file).
weavero-people-add-menu =
    .label = { $act ->
            [new] Nuevo investigador…
            [build] Construir desde los autores seguidos
           *[file] Importar desde un archivo…
        }
    .tooltiptext = { $act ->
            [new] { weavero-people-add-researcher-tip }
            [build] { weavero-people-build-tip }
           *[file] { weavero-people-build-file-tip }
        }
# The "Suggested links" queue: every link a source suggested, for all researchers. $count: how many;
# $fact: the link kind (advisor, coadvisor, postdoc, lab, student, linked); $other: the linked researcher; $name: the researcher whose record holds the link.
weavero-people-queue-btn =
    { $count ->
        [0] Vínculos sugeridos
       *[other] Vínculos sugeridos ({ $count })
    }
weavero-people-queue-tip = Cada vínculo que una fuente sugirió y que aún no ha conservado ni rechazado, para todos sus investigadores
weavero-people-queue-title = Vínculos sugeridos
weavero-people-queue-count =
    { $count ->
        [1] 1 vínculo por revisar
       *[other] { $count } vínculos por revisar
    }
weavero-people-queue-none = Ningún vínculo sugerido le espera.
weavero-people-queue-q =
    { $fact ->
        [advisor] ¿Fue { $other } el director de tesis de { $name }?
        [coadvisor] ¿Fue { $other } codirector de la tesis de { $name }?
        [postdoc] ¿Acogió { $other } a { $name } como posdoc?
        [lab] ¿Trabajó { $other } en el mismo laboratorio que { $name }?
        [student] ¿Hizo { $other } su tesis con { $name }?
       *[linked] ¿Está { $other } vinculado a { $name }?
    }
# The Suggested links screen as pictures (MJT 2026-12-02), one group of cards per researcher. -group: what a
# screen reader calls a group ($name: the researcher). -card-tip: a suggested card's tooltip, with its two keys
# (the letters K and R, the same in every language).
weavero-people-queue-group = Vínculos sugeridos de { $name }
weavero-people-queue-card-tip = Vínculo sugerido: pulse K para conservarlo, R para rechazarlo
# Dates that do not fit in the academic family. $kind: advisor (an advisor's PhD not before the
# student's), years (the student's PhD outside the link's years); $advisor, $student: names; $ay, $sy:
# their PhD years; $years: the link's years, as the record writes them; $text: one issue in words.
weavero-people-date-issue =
    { $kind ->
        [advisor] El doctorado de { $advisor } ({ $ay }) no es anterior al de { $student } ({ $sy }), a quien dirigió.
       *[years] El doctorado de { $student } ({ $sy }) queda fuera de los años de su vínculo con { $advisor } ({ $years }).
    }
weavero-people-date-title =
    { $count ->
        [1] 1 fecha por comprobar
       *[other] { $count } fechas por comprobar
    }
weavero-people-date-confirm-title = Una fecha no encaja
weavero-people-date-confirm = { $text } ¿Añadir este vínculo de todos modos?
# A link's name typed anew, when the link has ids and it may be another person. $was: the name before, $name: the one typed. The last two
# are the question's buttons, beside Cancel.
weavero-people-link-who-title = ¿La misma persona?
weavero-people-link-who = Ha cambiado «{ $was }» por «{ $name }». Este vínculo tiene los identificadores de «{ $was }». Se conservan si es la misma persona y se quitan si es otra.
weavero-people-link-who-same = Misma persona
weavero-people-link-who-other = Otra persona
# Possible duplicates: two records that may be one researcher. $count: how many; $reason: id-orcid,
# id-openalex, id-idref, id-wikidata, name, form, initials, institution; $name, $keep, $drop: names.
weavero-people-dupe-btn = Posibles duplicados ({ $count })
weavero-people-dupe-title =
    { $count ->
        [1] 1 posible duplicado
       *[other] { $count } posibles duplicados
    }
weavero-people-dupe-items =
    { $count ->
        [0] Ningún elemento en sus bibliotecas
        [1] 1 elemento en sus bibliotecas
       *[other] { $count } elementos en sus bibliotecas
    }
weavero-people-dupe-reason =
    { $reason ->
        [id-orcid] mismo ORCID iD
        [id-openalex] mismo perfil de OpenAlex
        [id-idref] mismo IdRef
        [id-wikidata] mismo elemento de Wikidata
        [name] mismo nombre
        [form] el nombre de uno es otra forma del otro
        [initials] mismas iniciales
       *[institution] misma institución
    }
weavero-people-dupe-merge = Fusionar en { $name }
weavero-people-dupe-notsame = No es la misma persona
weavero-people-dupe-confirm-title = Fusionar dos investigadores
weavero-people-dupe-confirm = ¿Fusionar { $drop } en { $keep }? Todo lo que se sabe de { $drop } pasa a { $keep }, y { $drop } se elimina.
weavero-people-merge-held = { $why ->
        [newer] Lo que marcó como visto en «Artículos que le citan» lo guardó una versión más reciente de Weavero, así que estos dos investigadores no se han fusionado: actualice Weavero.
       *[unreadable] No se pudo leer del disco lo que marcó como visto en «Artículos que le citan», así que estos dos investigadores no se han fusionado. Vuelva a intentarlo más tarde.
    }
# Evidence on the user's own value: an item of a library, its page, a quote. $field: link (the item), quote;
# $title: the item's title; $page: its page label, or none; $quote: the words, or none.
weavero-people-ev-act = Prueba…
weavero-people-row-evidence =
    .label = Prueba…
weavero-people-ev-field =
    { $field ->
        [link] Elemento
       *[quote] Cita
    }
weavero-people-ev-ph = Un enlace zotero:// al elemento, o elija uno de los PDF abiertos abajo
weavero-people-ev-tab =
    { $page ->
        [none] { $title }
       *[other] { $title }, p. { $page }
    }
weavero-people-ev-tip = Prueba: { $title }{ $page ->
        [none] {""}
       *[other] , p. { $page }
    }{ $quote ->
        [none] {""}
       *[other] {" "}“{ $quote }”
    } Haga clic para abrirla.
weavero-people-ev-bad = Pegue un enlace zotero:// a un elemento, o elija uno de los PDF abiertos.
weavero-people-ev-remove = Quitar la prueba
weavero-people-fact-position = Puesto
weavero-people-fact-institution = Institución
# The list of the places a researcher worked at, with their years, in place of Institution and Country (affdates140).
weavero-people-fact-place = Afiliaciones
# Before the years of the place where they took their PhD.
weavero-people-place-phd = Doctorado
# The tooltip of the "+N" under them.
weavero-people-places-more = { $count } más
# In the tooltip of a place the user kept that only papers name. $years: "2012–2025". The next line says where from (OpenAlex) and when.
weavero-people-place-read = Primer y último año de los artículos que nombran esta institución ({ $years }), no las fechas de un puesto.
weavero-people-fact-phd = Institución del doctorado
weavero-people-fact-phd-year = Año del doctorado
weavero-people-fact-phd-thesis = Tesis
weavero-people-fact-web = Página web
weavero-people-fact-topics = Temas de investigación
# The main fields zbMATH Open gives for a researcher, among their research topics: the classes of the Mathematics Subject
# Classification in short words ($code: c and the class's two digits; the last one is only Fluent's required default).
weavero-people-msc =
    { $code ->
        [c01] Historia de las matemáticas
        [c03] Lógica matemática
        [c05] Combinatoria
        [c06] Estructuras ordenadas
        [c08] Sistemas algebraicos generales
        [c11] Teoría de números
        [c12] Teoría de cuerpos y polinomios
        [c13] Álgebra conmutativa
        [c14] Geometría algebraica
        [c15] Álgebra lineal
        [c16] Anillos y álgebras asociativos
        [c17] Anillos y álgebras no asociativos
        [c18] Teoría de categorías
        [c19] Teoría K
        [c20] Teoría de grupos
        [c22] Grupos de Lie
        [c26] Funciones reales
        [c28] Medida e integración
        [c30] Análisis complejo
        [c31] Teoría del potencial
        [c32] Varias variables complejas
        [c33] Funciones especiales
        [c34] Ecuaciones diferenciales ordinarias
        [c35] Ecuaciones en derivadas parciales
        [c37] Sistemas dinámicos
        [c39] Ecuaciones en diferencias y funcionales
        [c40] Sucesiones y series
        [c41] Teoría de la aproximación
        [c42] Análisis de Fourier
        [c43] Análisis armónico abstracto
        [c44] Transformadas integrales
        [c45] Ecuaciones integrales
        [c46] Análisis funcional
        [c47] Teoría de operadores
        [c49] Cálculo de variaciones y control óptimo
        [c51] Geometría
        [c52] Geometría convexa y discreta
        [c53] Geometría diferencial
        [c54] Topología general
        [c55] Topología algebraica
        [c57] Variedades
        [c58] Análisis global
        [c60] Teoría de la probabilidad
        [c62] Estadística
        [c65] Análisis numérico
        [c68] Informática
        [c70] Mecánica de partículas y sistemas
        [c74] Mecánica de sólidos deformables
        [c76] Mecánica de fluidos
        [c78] Óptica y electromagnetismo
        [c80] Termodinámica y transferencia de calor
        [c81] Teoría cuántica
        [c82] Mecánica estadística
        [c83] Relatividad y gravitación
        [c85] Astronomía y astrofísica
        [c86] Geofísica
        [c90] Investigación operativa
        [c91] Teoría de juegos y economía
        [c92] Biología matemática
        [c93] Teoría de sistemas y control
        [c94] Información y comunicación
       *[c97] Educación matemática
    }
weavero-people-link-advisor = Director de tesis
weavero-people-link-coadvisor = Codirector
weavero-people-link-postdoc = Anfitrión posdoctoral
weavero-people-link-lab = Mismo laboratorio
weavero-people-link-linked = Vinculado a
weavero-people-link-student = Doctorando
weavero-people-source-me = usted
weavero-people-keep = Conservar
weavero-people-reject = Rechazar
weavero-people-restore = Restaurar
weavero-people-edit = Editar
weavero-people-add-value = Añadir…
weavero-people-save = Guardar
weavero-people-agree = { $count } fuentes coinciden
weavero-people-new = nuevo
weavero-people-conflict = { $count } valores: las fuentes no coinciden
weavero-people-conflict-new = Una fuente dio un valor nuevo
# The mark at the end of a fact's row whose sources differ (people-values.ts; keep it short): values ($count values given for a fact that has
# one, 2 or more), new ($count values that came since, for a fact that takes several), more ($count
# other values true at the same time, a second institution); then the button on each value, when they are open.
weavero-people-values =
    { $kind ->
        [new] { $count ->
            [one] { $count } nuevo
           *[other] { $count } nuevos
        }
        [more] { $count } más
       *[values] { $count } valores
    }
weavero-people-values-use = Usar este
weavero-people-values-shown = mostrado
# The tooltip of the years beside a value ("2023–"). $kind: papers, paper (OpenAlex: the years of the papers signed at
# that institution, one year alone), since, span, year (the job's own dates). $from, $to: years.
weavero-people-values-years =
    { $kind ->
        [papers] En artículos de { $from } a { $to }
        [paper] En artículos de { $from }
        [since] Desde { $from }
        [span] De { $from } a { $to }
       *[year] En { $from }
    }
# The first line of the tooltip of "2 more", the values under it ($fact: institution, country or position).
weavero-people-values-others =
    { $fact ->
        [institution] Otras instituciones:
        [country] Otros países:
       *[position] Otros puestos:
    }
# The Disagreement column of the Sources disagree view, and the same list at the top of the details pane (MJT
# 2026-12-02): one value with the sources that give it ($value, $sources: their names, comma-separated; $new: yes
# for a value that arrived after the others), then a fact with its values ($fact: its label; $values: the values,
# " · " between them).
weavero-people-disagree-value =
    { $new ->
        [yes] { $value } { $sources } (nuevo)
       *[no] { $value } { $sources }
    }
weavero-people-disagree-fact = { $fact }: { $values }
# The Disagreement column's punctuation (string literals, spaces kept): between the sources of one value, between the values of one fact, between the facts.
weavero-people-disagree-sep =
    .sources = {", "}
    .values = {" · "}
    .facts = {"; "}
weavero-people-status-chosen = conservado por usted
weavero-people-status-confirmed = confirmado
weavero-people-status-suggested = sugerido
weavero-people-status-alternative = otro valor
weavero-people-status-rejected = rechazado
weavero-people-open-person = Abrir { $name }
weavero-people-add-person = { $name } no está en Investigadores: haga clic para añadirlo
# A link whose name several researchers in the list have (people-which.ts): beside the name, its tooltip ($count: at least 2), and
# the last entry of the menu that asks.
weavero-people-several-mark = ¿cuál de ellos?
weavero-people-several-tip = { $count } investigadores tienen este nombre: { $name }. Haga clic para indicar cuál.
weavero-people-several-new =
    .label = Añadir otro investigador
weavero-people-from-record = según su propia ficha
weavero-people-links-none = Aún no hay vínculos.
weavero-people-link-name =
    .placeholder = Nombre del investigador
weavero-people-link-add = Añadir vínculo
weavero-people-tree-empty = Aún no se conoce ningún director ni doctorando.
weavero-people-tree-label = Árbol genealógico académico de { $name }
# The lineage tree's academic siblings (the other PhD students of the focus's advisors). $name: an advisor.
weavero-people-lt-sibs-of = Otros doctorandos de { $name }
weavero-people-lt-sibs-tip = Hermanos académicos: los otros doctorandos de los mismos directores. Un nombre centra el árbol en esa persona.
weavero-people-works-count = { $inlib } de { $total } publicaciones encontradas en sus bibliotecas
weavero-people-works-count-short = { $inlib } de { $total } en sus bibliotecas
weavero-people-works-extra-short = + { $count } no en OpenAlex
weavero-people-works-none = Buscar en línea enumera sus publicaciones desde OpenAlex.
weavero-people-works-openalex-off = Sus publicaciones vienen de OpenAlex, que está desactivado en Ajustes.
weavero-people-works-extra-tip = Sus elementos con un autor de este nombre (como los cuenta «En sus bibliotecas, por nombre de autor») que no coinciden con ninguna obra de OpenAlex: aparecen después, marcados «No en OpenAlex»
weavero-people-works-nooa = No en OpenAlex
weavero-people-works-nooa-tip = Encontrado en sus bibliotecas por el nombre del autor; OpenAlex no tiene esta publicación para este investigador
weavero-people-works-unread = No comparado con OpenAlex
weavero-people-works-unread-tip = Encontrado en sus bibliotecas por el nombre del autor. De las { $total } obras de este investigador en OpenAlex se leyeron las { $read } más recientes; este artículo es anterior
weavero-people-works-epmc = + { $count } no en OpenAlex
weavero-people-works-epmc-tip = Publicaciones que llevan su ORCID iD en Europe PMC y no coinciden con ninguna obra de OpenAlex: aparecen después, marcadas «No en OpenAlex»
weavero-people-works-nooa-tip-epmc = De Europe PMC, donde lleva su ORCID iD; OpenAlex no tiene esta publicación para este investigador
weavero-people-works-unread-tip-epmc = De Europe PMC, donde lleva su ORCID iD. De las { $total } obras de este investigador en OpenAlex se leyeron las { $read } más recientes; esta puede estar entre las demás
weavero-people-works-unread-some =
    { $from ->
        [epmc] De Europe PMC, donde lleva su ORCID iD. No se leyeron todas las obras de este investigador en OpenAlex; esta puede estar entre las demás
       *[name] Encontrado en sus bibliotecas por el nombre del autor. No se leyeron todas las obras de este investigador en OpenAlex; esta puede estar entre las demás
    }
weavero-people-works-epmc-part = + { $count } junto a las { $read } obras más recientes leídas
weavero-people-works-part-tip =
    { $from ->
        [epmc] De Europe PMC, donde llevan el ORCID iD de este investigador. No se leyeron todas las obras de OpenAlex; algunas de estas pueden estar entre las demás
       *[name] Encontradas en sus bibliotecas por el nombre del autor. No se leyeron todas las obras de OpenAlex; algunas de estas pueden estar entre las demás
    }
weavero-people-wtable-show-lib =
    .label = Mostrar en la biblioteca
weavero-people-works-offline = Aún no buscado. Elementos de sus bibliotecas con un autor de este nombre:
weavero-people-works-more = { $count } más
weavero-people-works-search =
    .placeholder = Filtrar por título, autor o revista
# The Publications table's column titles, also the column menu's entries (ppcols140 part 7; $col: lib, year,
# title, authors, venue, cited). lib: the References' mark (in your libraries, with or without a PDF).
weavero-people-wcol =
    { $col ->
        [lib] En sus bibliotecas
        [year] Año
        [title] Título
        [authors] Creador
        [venue] Publicación
        [volume] Volumen
        [pages] Páginas
        [issue] Número
        [attach] Adjuntos
        [annots] Anotaciones
       *[cited] Citas
    }
weavero-people-wcol-menu =
    .label =
        { $col ->
            [lib] En sus bibliotecas
            [year] Año
            [title] Título
            [authors] Creador
            [venue] Publicación
            [volume] Volumen
            [pages] Páginas
            [issue] Número
            [attach] Adjuntos
            [annots] Anotaciones
           *[cited] Citas
        }
weavero-people-works-funnel-tip = Filtrar las publicaciones
weavero-people-works-mark =
    { $kind ->
        [pdf] En sus bibliotecas, con su PDF
        [nopdf] En sus bibliotecas, sin PDF
        [lib] En sus bibliotecas; Zotero aún no ha cargado esa biblioteca
       *[web] No se ha encontrado en sus bibliotecas
    }
weavero-people-wtable-open-tip =
    { $how ->
        [pdf] Doble clic para abrir el PDF
        [epub] Doble clic para abrir el EPUB
        [snapshot] Doble clic para abrir la instantánea
        [online] Doble clic para ver en línea
        [doi] Doble clic para abrir en doi.org
        [openalex] Doble clic para abrir en OpenAlex
        [lookup] Doble clic para buscarla en línea
       *[file] Doble clic para abrir el adjunto
    }
weavero-people-works-filter =
    { $filter ->
        [kind] Biblioteca
        [type] Tipo
        [venue] Revista
        [year] Año
        [coauthor] Coautor
        [coll] Colección
       *[decade] Década
    }
# Researcher page overview as Publications filters (people-wfilter.ts): see en-US.
weavero-people-wf-open-page =
    .label = Abrir página del investigador
weavero-people-wf-show-lib =
    .label = Mostrar en la biblioteca
weavero-people-wf-state =
    { $state ->
        [hidden] Estos están ocultos
       *[only] Solo se muestran estos
    }
# The ⓘ at the end of the "In your libraries, by author name" heading on a researcher page (people-wfilter.ts,
# MJT 2026-12-20 22:44): the gestures of the parts above the Publications, said once -- its first line, then one
# gesture a line; a click opens the online guide.
weavero-people-wf-help = Filtrar las publicaciones de abajo
weavero-people-wf-h-click = Clic: mostrar solo estas publicaciones (otra vez: mostrar todo)
weavero-people-wf-h-alt = Alt+clic: ocultar estas publicaciones (un clic en las ocultas: volver a mostrarlas)
# $platform: mac or other.
weavero-people-wf-h-accel = { $platform ->
        [mac] ⌘-clic
       *[other] Ctrl+clic
    }: añadir estas publicaciones a las mostradas, o quitarlas
weavero-people-wf-h-shift = Mayús+clic en el gráfico: todos los años desde el último pulsado
weavero-people-wf-h-menu = Clic derecho: la página de un coautor, una colección en la biblioteca
weavero-people-wf-coll-in = En { $library }
weavero-people-works-nomatch = Ninguna publicación coincide.
# The researcher's citation figures: $h, $i10, $cites (numbers); the tooltip says where they come
# from ($from: openalex, or works = computed from the $works works listed) and when ($date).
weavero-people-metrics = índice h { $h } · índice i10 { $i10 } · { $cites } citas
weavero-people-metrics-tip =
    { $from ->
        [works] Calculado a partir de las { $works } publicaciones listadas, con sus recuentos de OpenAlex ({ $date }).
       *[openalex] OpenAlex, { $date }. Otras fuentes cuentan de otro modo.
    }
weavero-tip-head = { $name }:
weavero-people-stat-group = Las cifras del investigador
weavero-people-stat-h = Índice h
weavero-people-stat-i10 = Índice i10
weavero-people-stat-cites = Citas
weavero-people-stat-h-tip = { $value } de sus publicaciones se citan al menos { $value } veces cada una.
weavero-people-stat-i10-tip = El número de sus publicaciones citadas al menos 10 veces cada una.
weavero-people-stat-cites-tip = Cuántas veces se citan sus publicaciones en total.
weavero-people-stat-other = { $source }: { $value } ({ $date })
weavero-people-stat-src =
    { $from ->
        [works] Calculado a partir de { $works } publicaciones (OpenAlex) · { $date }
        [s2] De Semantic Scholar · { $date }
        [scholar] De Google Scholar · { $date }
       *[openalex] De OpenAlex · { $date }
    }
weavero-people-ann-count =
    { $count ->
        [one] { $count } anotación
       *[other] { $count } anotaciones
    }
weavero-people-ann-page = p. { $page }
weavero-people-ann-open = Abrir la anotación
weavero-people-ann-open-tip = Haga doble clic para abrir la anotación en su archivo
weavero-people-note-twice = Esta nota también está abierta en otro lugar. Edítela allí.
weavero-people-note-twice-go = Ir allí
weavero-people-note-twice-go-tip = Mostrar la nota donde se puede editar
# A publication's times cited (OpenAlex's count at the last Refresh; its tooltip names it and the day).
weavero-people-work-cited =
    { $count ->
        [one] Citado una vez
       *[other] Citado { $count } veces
    }
weavero-people-scope-part =
    { $part ->
        [all] Todas
        [listed] En la lista
        [unread] No leídas de OpenAlex
        [lib] En sus bibliotecas
       *[oa] Solo en línea
    }
weavero-people-scope-tip =
    { $part ->
        [all] Todas las publicaciones: { $count }
        [listed] Publicaciones en la lista: { $count }
        [lib] En sus bibliotecas: { $count }
       *[oa] Solo en línea: { $count }
    }
weavero-people-scope-from =
    { $source ->
        [oa] De OpenAlex
        [epmc] De Europe PMC
       *[both] { $oa } de OpenAlex, { $epmc } de Europe PMC
    }
weavero-people-scope-all-hint = Clic: mostrar todas las publicaciones
weavero-people-scope-now = Se muestran ahora: { $shown } de { $count }
weavero-people-scope-nothing = Ninguna publicación con los filtros actuales
weavero-people-scope-group = Publicaciones mostradas
weavero-people-scope-share = { $lib } en sus bibliotecas + { $online } solo en línea
weavero-people-scope-of = { $lib } de { $count } publicaciones
weavero-people-scope-how = Las publicaciones de la lista, cada una contada una vez
weavero-people-scope-source =
    { $part ->
        [oa] { $count } de OpenAlex
       *[lib] { $count } en sus bibliotecas
    }
weavero-people-scope-sum =
    { $part ->
        [oalib] De OpenAlex y en sus bibliotecas: { $count }
        [oa] Solo de OpenAlex: { $count }
        [lib] Solo en sus bibliotecas: { $count }
        [epmclib] De Europe PMC y en sus bibliotecas: { $count }
       *[epmc] Solo de Europe PMC: { $count }
    }
weavero-people-scope-listed = De las { $total } publicaciones de OpenAlex se leyeron { $read }, hasta { $year }: las anteriores no se cuentan aquí.
weavero-people-scope-least = { $count }+ publicaciones
weavero-people-scope-since = { $percent } desde { $year }
weavero-people-scope-of-since = { $lib } de { $count } publicaciones desde { $year }
weavero-people-scope-unread =
    { $part ->
        [none] Sin leer de OpenAlex: puede haber más
       *[some] Leído en parte de OpenAlex: puede haber más
    }
weavero-people-scope-read = (publicaciones leídas)
weavero-people-read-busy =
    { $kind ->
        [grants] Leyendo OpenAlex: { $read } de { $total } subvenciones…
        [epmc] Leyendo Europe PMC: { $read } de { $total } publicaciones…
       *[works] Leyendo OpenAlex: { $read } de { $total } publicaciones…
    }
weavero-people-read-cut =
    { $kind ->
        [grants] { $year ->
            [none] { $read } de { $total } subvenciones leídas de OpenAlex
           *[other] { $read } de { $total } subvenciones leídas de OpenAlex, hasta { $year }
        }
        [epmc] { $read } de { $total } publicaciones leídas de Europe PMC, hasta { $year }
       *[works] { $read } de { $total } publicaciones leídas de OpenAlex, hasta { $year }
    }
weavero-people-read-tip =
    { $kind ->
        [grants] { $year ->
            [none] Las anteriores faltan aquí.
           *[other] Las anteriores faltan aquí. De { $year } también pueden faltar algunas.
        }
        [epmc] Las anteriores faltan en la lista y en todos los recuentos, salvo si OpenAlex también las tiene. De { $year } también pueden faltar algunas.
       *[works] Las anteriores faltan en la lista, el gráfico y todos los recuentos. De { $year } también pueden faltar algunas.
    }
weavero-people-read-open =
    { $kind ->
        [lack] { $read } publicaciones leídas de OpenAlex, pero aún no de todos los perfiles
        [grants] { $read } subvenciones leídas de OpenAlex: puede haber más
       *[works] { $read } publicaciones leídas de OpenAlex: puede haber más
    }
weavero-people-read-open-tip =
    { $kind ->
        [lack] Este investigador tiene un perfil de OpenAlex cuyas publicaciones no se leyeron. Faltan en la lista, el gráfico y todos los recuentos.
        [grants] OpenAlex no indicó cuántas tiene. Pueden faltar aquí algunas anteriores.
       *[works] OpenAlex no indicó cuántas tiene. Pueden faltar algunas anteriores en la lista, el gráfico y todos los recuentos.
    }
weavero-people-read-why =
    { $why ->
        [max] Weavero lee { $max } como máximo
        [off] OpenAlex está desactivado en los ajustes de Weavero
        [offepmc] Europe PMC está desactivado en los ajustes de Weavero
        [limit] Se alcanzó el límite diario de OpenAlex: podrá continuar después de { $time }
       *[failed] un error interrumpió la lectura
    }
weavero-people-read-rest = Leer el resto
weavero-people-scope-first =
    { $count ->
        [1] 1 publicación cuenta solo con sus tres primeros autores. «Buscar en línea» la completa.
       *[other] { $count } publicaciones cuentan solo con sus tres primeros autores. «Buscar en línea» las completa.
    }
weavero-people-scope-coauthors = Coautores
weavero-people-scope-collections = En sus colecciones
weavero-people-scope-career = Toda la carrera
weavero-people-pane-lib-title = En sus bibliotecas, por nombre de autor
weavero-people-pane-wk-items =
    { $count ->
        [one] { $count } elemento
       *[other] { $count } elementos
    }
weavero-people-ip-label = Publicación seleccionada
weavero-people-ip-empty = Seleccione una publicación para ver sus detalles
weavero-people-ip-count =
    { $count ->
        [0] No hay publicaciones en esta vista
        [1] 1 publicación en esta vista
       *[other] { $count } publicaciones en esta vista
    }
weavero-people-ip-selected =
    { $count ->
        [1] 1 publicación seleccionada
       *[other] { $count } publicaciones seleccionadas
    }
weavero-people-ip-doi = DOI
weavero-people-ip-preprint = Preimpresión
weavero-people-ip-preprint-how = mismo título y autores
weavero-people-ip-cited =
    { $count ->
        [one] Citado una vez (OpenAlex, { $date })
       *[other] Citado { $count } veces (OpenAlex, { $date })
    }
weavero-people-ip-more = { $count } más
weavero-people-ip-why-note = { $name } figura como autor en todas las publicaciones de esta lista y no cuenta en la puntuación.
weavero-people-ip-short-add = Añadir
weavero-people-ip-short-show = Mostrar
weavero-people-ip-children = Adjuntos y notas
weavero-people-ip-colltags = Colecciones y etiquetas
weavero-people-ip-notinlib = No se ha encontrado en sus bibliotecas
weavero-people-ip-abstract = Resumen
weavero-people-ip-abstract-from =
    { $date ->
        [none] De { $source ->
            [aps] la página del congreso de la APS
           *[other] { $source }
        }
       *[other] De { $source ->
            [aps] la página del congreso de la APS
           *[other] { $source }
        } · { $date }
    }
weavero-people-ip-matched =
    { $how ->
        [doi] Encontrado por DOI
        [pmid] Encontrado por PMID
        [volpage] Encontrado por revista, volumen y página
        [approx] Encontrado por un título parecido
       *[title] Encontrado por título y primer autor
    }
# Semantic Scholar's figures, asked for on a click: $h, $cites (numbers), $date, $url (the profile);
# why it failed: $why = nodoi, nomatch, error ($error: the error).
weavero-people-oa-figures = OpenAlex: índice h { $h } · índice i10 { $i10 } · { $cites } citas
weavero-people-fig-profiles = Para sus { $count } perfiles de OpenAlex en conjunto.
weavero-people-s2-figures = Semantic Scholar: índice h { $h } · { $cites } citas
weavero-people-s2-tip = Semantic Scholar, { $date }: { $url }
weavero-people-s2-how =
    { $of ->
        [0] Encontrado a través de sus publicaciones con DOI.
       *[other] Encontrado a través de sus publicaciones con DOI: { $shared } de { $of } llevan este número de autor.
    }
weavero-people-s2-others =
    { $n ->
        [one] Otro número de autor lleva allí su nombre, en menos publicaciones.
       *[other] Otros { $n } números de autor llevan allí su nombre, cada uno en menos publicaciones.
    }
weavero-people-last-try = Último intento, { $date }: { $why }
weavero-people-s2-failed =
    { $why ->
        [nodoi] Ninguna de sus publicaciones tiene un DOI para buscarlo.
        [nomatch] Semantic Scholar no tiene ninguna ficha que sea claramente la suya.
        [busy] Semantic Scholar está ocupado. Inténtelo de nuevo dentro de un minuto.
        [busyNoKey] Semantic Scholar rechaza la mayoría de las solicitudes hechas sin clave.
       *[error] No se pudo conectar con Semantic Scholar.
    }
weavero-people-s2-addkey = Añada su propia clave gratuita en Ajustes.
weavero-people-s2-failed-tip = Respuesta de Semantic Scholar: { $error }
# Google Scholar: the researcher's public profile, read on a click. $h, $i10, $cites (numbers), $date,
# $url (the profile); why reading failed: $why = refused (a refusal or a robot check), error ($error).
weavero-people-gs-add = Añadir perfil de Google Scholar
weavero-people-gs-add-tip = Indicar la dirección de su perfil público de Google Scholar: su primera página se lee una vez, para sus cifras y para comprobar que es el suyo
weavero-people-gs-add-prompt = Pegue la dirección de su perfil de Google Scholar (scholar.google.com/citations?user=…):
weavero-people-id-bad = Este identificador está incompleto o no es de este tipo.
# Beside a field with unsaved text, when another value is to be edited: this one stays open.
weavero-people-edit-first = Guarde o cancele primero este valor.
weavero-people-gs-bad = No es la dirección de un perfil de Google Scholar.
weavero-people-gs-find = Buscar en Google Scholar
weavero-people-gs-find-tip = Buscar { $name } en Google Scholar en su navegador (Google pide iniciar sesión). Allí puede acortar o cambiar la búsqueda. Copie la dirección de su perfil: se rellena aquí cuando vuelva.
weavero-people-gs-pasted = Rellenado desde el portapapeles. Guardar lo conserva.
weavero-people-prof-add = Añadir perfil…
weavero-people-prof-add-tip = Añadir su página en otro sitio, a partir de su dirección
weavero-people-prof-prompt = Pegue la dirección de su perfil ({ $sites }):
weavero-people-prof-bad =
    { $site ->
        [none] No es la dirección de un perfil en uno de estos sitios.
       *[other] Es una página de { $site }, pero no de un perfil.
    }
weavero-people-fact-other-profiles = Otros perfiles
weavero-people-gs-read-on = Cifras de Google Scholar leídas el { $date }
weavero-people-gs-figures = Google Scholar: índice h { $h } · índice i10 { $i10 } · { $cites } citas
weavero-people-gs-tip = Google Scholar, { $date } – { $url }
weavero-people-gs-failed =
    { $why ->
        [refused] Google Scholar rechazó la página (puede pedir demostrar que no es un robot): abra el perfil en su navegador.
       *[error] Google Scholar no respondió: { $error }
    }
weavero-people-gsq-title = ¿Es este su perfil de Google Scholar?
weavero-people-gsq-line =
    { $kind ->
        [unread] Sus publicaciones aún no se han comparado.
        [refused] Google Scholar no mostró esta página (puede pedirle que demuestre que no es un robot): no se ha comprobado.
        [error] No se pudo leer la página: no se ha comprobado.
        [name] El nombre del perfil no coincide con el de aquí.
        [empty] No incluye ninguna publicación que comparar.
        [nothing] Aquí no se conoce ninguna publicación suya para compararla con las { $of } que aparecen.
        [none] Ninguna de las { $of } publicaciones que aparecen se conoce aquí.
        [titles] Las primeras que aparecen:
       *[some] Publicaciones conocidas aquí: { $count } de las { $of } que aparecen.
    }
weavero-people-gsq-act =
    { $act ->
        [open] Abrir perfil
        [no] No
        [short] Sí
       *[yes] Sí, es el suyo
    }
# On the profile's line in the Identifiers and Profiles, after its id; and the question's short form where there is no such line.
weavero-people-gsq-mark =
    { $kind ->
        [not] probablemente no es el suyo
        [busy] comprobando…
       *[open] sin confirmar
    }
weavero-people-gsq-ask = ¿Perfil de Google Scholar?
weavero-people-gsq-show = Mostrar esta línea en «Identificadores y perfiles»
weavero-people-gsq-busy = Comprobando el perfil de Google Scholar…
weavero-people-gsq-sure = { $count } de las { $of } publicaciones que aparecen en él son suyas
weavero-people-notes =
    .placeholder = Sus notas sobre este investigador
weavero-people-note-unsaved = No se pudo guardar esta nota. Weavero lo intenta de nuevo cada pocos segundos: mantenga Zotero abierto.
weavero-people-pane-note-open = Haga clic para editar esta nota con formato en la pestaña Notas
weavero-people-fact-country = País
weavero-people-fact-phd-country = País del doctorado
weavero-people-fact-birth-year = Año de nacimiento
weavero-people-sort-tip = Criterio de orden. Los investigadores cuyo valor aún no se conoce van al final.
weavero-people-sort-heading =
    .label = Ordenar por
weavero-people-sort =
    .label = { $sort ->
            [first] Nombre
            [added] Fecha de adición (más recientes primero)
            [modified] Última modificación (más recientes primero)
            [items] Elementos en sus bibliotecas (más primero)
            [institution] Institución (A–Z)
            [phdYear] Año del doctorado (más antiguos primero)
            [birthYear] Año de nacimiento (más antiguos primero)
           *[last] Apellido
        }
weavero-people-filter = { $filter ->
        [noOrcid] Sin ORCID iD
        [noIds] Sin identificadores
        [inLib] En sus bibliotecas
        [thesis] Tesis en sus bibliotecas
        [advisor] Con directores de tesis
        [student] Con doctorandos
        [web] Con página web
        [conflict] Fuentes en desacuerdo
        [position] Puesto
        [institution] Institución
        [country] País
        [phdCountry] País del doctorado
        [birth] Década de nacimiento
       *[phd] Década del doctorado
    }
weavero-people-filter-tip = { $filter ->
        [noOrcid] Solo los investigadores sin ORCID iD.
        [noIds] Solo los investigadores sin ningún identificador (ORCID, OpenAlex, IdRef, Wikidata): Buscar en línea enumera los perfiles con su nombre.
        [inLib] Solo los investigadores autores de al menos un elemento de sus bibliotecas (por su nombre).
        [thesis] Solo los investigadores autores de una tesis de sus bibliotecas (por su nombre).
        [advisor] Solo los investigadores con un vínculo a un director o codirector de tesis.
        [student] Solo los investigadores con un doctorando: un vínculo de doctorando propio, o el vínculo de director de tesis de otro investigador hacia ellos.
        [web] Solo los investigadores con una página web.
        [conflict] Solo los investigadores con un dato cuyas fuentes no coinciden, o un valor nuevo por revisar.
        [position] Solo los investigadores con este puesto.
        [institution] Solo los investigadores de esta institución.
        [country] Solo los investigadores cuya institución actual está en este país.
        [phdCountry] Solo los investigadores que obtuvieron el doctorado en este país.
        [birth] Solo los investigadores nacidos en esta década (Wikidata).
       *[phd] Solo los investigadores que obtuvieron el doctorado en esta década.
    }
weavero-people-filter-unknown = Desconocido
weavero-people-decade = Años { $decade }
# people4 (MJT 2026-11-24): a researcher's name edited in place, the other forms of the name,
# the sort's label, the filter funnel. The title's tooltip: a click edits the name.
weavero-people-name-edit-tip = Haga clic para editar el nombre
# Tooltip of the "you" mark beside a name the user typed.
weavero-people-name-mine-tip = Nombre escrito por usted: una búsqueda en línea nunca lo cambia
# The two fields of the name being edited, as Zotero edits a creator.
weavero-people-name-last =
    .placeholder = Apellido
    .aria-label = Apellido
weavero-people-name-first =
    .placeholder = Nombre
    .aria-label = Nombre
weavero-people-name-empty = Un investigador necesita un apellido: el nombre no se ha cambiado.
# The row of the other forms of the name (ORCID, OpenAlex, Wikidata, the user's items, the user's own).
weavero-people-fact-other-names = Otros nombres
# A source of a form of the name: how the creators of the user's libraries write it.
weavero-people-source-items = sus elementos
# A source of a value: the alerts file (Settings → Feeds), whose followed authors a Build reads, with their ids.
weavero-people-source-radar = archivo de alertas
# The plain label before the sort button; the button shows the order alone ($sort as in weavero-people-sort).
weavero-people-sort-label = Orden:
weavero-people-sort-current = { $sort ->
        [first] Nombre
        [added] Fecha de adición
        [modified] Última modificación
        [items] Elementos en sus bibliotecas
        [institution] Institución
        [phdYear] Año del doctorado
        [birthYear] Año de nacimiento
       *[last] Apellido
    }
# The funnel beside the sort: its tooltip and spoken name, and its popup's name.
weavero-people-funnel-tip = Filtrar investigadores
# The funnel's popup: the hint at the top left; Clear (the popup stays open); the red × (Clear and Close).
weavero-people-filter-hint = Alt+clic para excluir
weavero-people-filter-hint-tags = Alt+clic para excluir; las etiquetas no se pueden excluir
weavero-people-filter-clear-all = Borrar
    .title = Borrar todos los filtros de investigadores (mantener esta ventana abierta)
    .aria-label = Borrar todos los filtros de investigadores
weavero-people-filter-clear-close = Borrar y cerrar
# Tooltip of a value's chip. $value: the value (a position, a country, a decade, Unknown...); $count: the researchers with it.
weavero-people-filter-value-tip =
    { $value } ({ $count })
    Clic: solo esto. { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    }: añadir. Alt+clic: excluir.
# The last line of the tooltip of an entry of the Researchers page's left pane. $platform: mac or other.
weavero-people-pick-tip = Clic: solo esto. { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    }: añadir.
weavero-people-filter-tile-tip = { $value } ({ $count })
# Researchers, the right pane (see en-US).
weavero-people-pane-none = Ningún investigador seleccionado
weavero-people-pane-count =
    { $count ->
        [one] { $count } investigador seleccionado
       *[other] { $count } investigadores seleccionados
    }
weavero-people-pane-open = Abrir
# A researcher's page (ppcols140): the accessible names of the drag handles between its two tracks and
# between its Publications and their item pane (a drag resizes, a double-click resets).
weavero-people-split-label = Cambiar el ancho de las columnas
weavero-people-ip-split-label = Cambiar el ancho del panel del elemento
weavero-people-psplit-label = Cambiar la altura de las publicaciones
weavero-people-psplit-views = Lo que muestra la página
weavero-people-psplit-view =
    { $show ->
        [fold] Solo detalles
        [both] Detalles y { $tab }
       *[max] Solo { $tab }
    }
weavero-people-psplit-pill = { $view } · arrastre para cambiar el tamaño
weavero-people-pane-toggle =
    { $state ->
        [open] Ocultar el panel de detalles
       *[closed] Mostrar el panel de detalles
    }
# The tooltip of the left pane's toggle, as weavero-pane-toggle-collections in the library tab (the details
# pane's toggle says Zotero's own toggle-item-pane; weavero-people-pane-toggle only where Zotero lacks it).
weavero-people-side-toggle = Alternar panel de navegación
# The right pane's part on a researcher's items in your libraries (MJT 2026-12-02, people-pane.ts). A "work" is
# one publication: its copies in several libraries (the same DOI, or the same title and year) count once. The
# section's title stays weavero-people-dupe-items (how many items).
# $count: the works.
weavero-people-pane-wk-count =
    { $count ->
        [1] 1 publicación
       *[other] { $count } publicaciones
    }
# $mine, $groups: how many of the works have a copy in My Library, in a group library (a work in both counts in both).
weavero-people-pane-wk-split = { $mine } en Mi biblioteca · { $groups } en bibliotecas de grupo
# The bar chart's tooltip on one year, or on a group of years. $year: "2003" or "1990–1994"; $count: its works.
weavero-people-pane-wk-year =
    { $count ->
        [1] { $year }: 1 publicación
       *[other] { $year }: { $count } publicaciones
    }
# The chart's name for screen readers. $list: each year with its works, as weavero-people-pane-wk-year writes them.
weavero-people-pane-wk-chart = Publicaciones por año: { $list }
# The parts' headings.
weavero-people-pane-wk-coauthors = Coautores en sus bibliotecas
weavero-people-pane-wk-venues = Publicado en
weavero-people-pane-wk-collections = En colecciones
weavero-people-pane-wk-latest =
    { $source ->
        [openalex] Publicaciones más recientes
       *[library] Publicaciones más recientes en sus bibliotecas
    }
# A co-author's chip tooltip. $name: the co-author; $count: the works they share with the researcher.
weavero-people-pane-wk-coauthor-tip =
    { $count ->
        [1] 1 publicación en común
       *[other] { $count } publicaciones en común
    }
# Its line for the publications that bear the co-author's name under another OpenAlex profile, not in the count.
weavero-people-pane-wk-coauthor-also =
    { $count ->
        [1] 1 publicación más con el mismo nombre: puede ser otra persona u otro perfil de OpenAlex de la misma
       *[other] { $count } publicaciones más con el mismo nombre: puede ser otra persona u otro perfil de OpenAlex de la misma
    }
# Its second line when the co-author is a researcher of the tab.
weavero-people-pane-wk-coauthor-open = Haga clic para abrir su página.
# A collection's tooltip. $library: the library that holds it.
weavero-people-pane-wk-collection-tip = Mostrar esta colección en { $library }
weavero-people-pane-wk-more-coauthors =
    { $count ->
        [one] { $count } coautor más sin mostrar
        [many] { $count } coautores más sin mostrar
       *[other] { $count } coautores más sin mostrar
    }
weavero-people-pane-wk-more-venues =
    { $count ->
        [one] { $count } revista o editorial más sin mostrar
        [many] { $count } revistas o editoriales más sin mostrar
       *[other] { $count } revistas o editoriales más sin mostrar
    }
weavero-people-pane-wk-more-collections =
    { $count ->
        [one] { $count } colección más sin mostrar
        [many] { $count } colecciones más sin mostrar
       *[other] { $count } colecciones más sin mostrar
    }
# The "×2" badge after a latest work, for screen readers. $count: its copies.
weavero-people-pane-wk-copies = { $count } copias en sus bibliotecas
# The button under the part, and its tooltip. $library: the library it searches; $name: the researcher's last name.
# Researchers, page modes and family-tree dates (see en-US).
weavero-people-page-done = Listo
weavero-people-lt-when =
    { $kind ->
        [range] { $type } { $from }–{ $to }
        [from] { $type } desde { $from }
        [until] { $type } hasta { $to }
        [unknown] { $type } ¿{ $from }?
       *[end] { $type } { $to }
    }
weavero-people-lt-when-tip = { $date }: la fuente no indica si el vínculo empezó o terminó ese año.
weavero-people-lt-edge-of = { $label } ({ $mentor })
# Researchers, the Google Contacts design, step 2 (see en-US).
weavero-people-nav =
    { $view ->
        [followed] Seguidas
        [check] Por revisar
        [queue] Vínculos sugeridos
        [dupes] Duplicados
        [conflict] Fuentes en desacuerdo
        [noOrcid] Sin ORCID
        [notes] Con notas
       *[all] Investigadores
    }
weavero-people-nav-head =
    { $group ->
        [manage] Corregir y gestionar
       *[browse] Explorar por
    }
weavero-people-dupe-none = No hay posibles duplicados.
weavero-people-fchip =
    { $state ->
        [out] { $filter }: no { $value }
       *[in] { $filter }: { $value }
    }
weavero-people-fchip-toggle =
    { $state ->
        [out] No: { $filter }
       *[in] { $filter }
    }
weavero-people-fchip-remove = Quitar este filtro
weavero-people-sel =
    { $act ->
        [follow] Seguir
        [unfollow] Dejar de seguir
        [merge] Fusionar
       *[all] Seleccionar todo
    }
weavero-people-sel-count =
    { $count ->
        [one] { $count } seleccionado
       *[other] { $count } seleccionados
    }
weavero-people-sel-merge-tip = Marque exactamente dos investigadores para fusionarlos
weavero-people-sel-merge-into =
    .label = Fusionar en { $name }
weavero-people-sel-row = Seleccionar a { $name }
weavero-people-row-act =
    { $act ->
        [follow] Seguir
        [unfollow] Dejar de seguir
        [edit] Editar
       *[more] Más acciones
    }
weavero-people-row-menu =
    .label = { $act ->
            [open] Abrir
            [edit] Editar
            [follow] Seguir
            [unfollow] Dejar de seguir
            [check] Marcar por revisar
            [checked] Marcar como revisada
            [refresh] Volver a buscar en línea
            [self] Soy yo
            [notself] No soy yo
            [guide] Guía en línea: filtros
           *[remove] Quitar…
        }
weavero-people-table-colmenu =
    .label = { $col ->
            [name] Nombre
            [disagree] Desacuerdo
            [institution] Institución
            [country] País
            [papers] En sus bibliotecas
            [papersMine] Mi biblioteca
            [papersGroups] Bibliotecas de grupo
            [advisor] Director de tesis
           *[phd] Año del doctorado
        }
weavero-people-table-colreset =
    .label = Restablecer las columnas predeterminadas
# Researchers' tags (see en-US).
weavero-people-tags = Etiquetas
weavero-people-tags-col =
    .label = Etiquetas
weavero-people-tagsel-none = No hay etiquetas para mostrar
weavero-people-tagsel-actions =
    .title = Acciones
weavero-people-tagsel-deselect =
    .label = Deseleccionar todo
weavero-people-tag-menu =
    .label = { $act ->
            [color] Asignar color
            [nocolor] Quitar el color
            [position] Posición
            [rename] Renombrar etiqueta…
           *[delete] Eliminar etiqueta…
        }
weavero-people-tag-add =
    .placeholder = Añadir una etiqueta
weavero-people-tag-remove = Quitar { $name }
weavero-people-bulk-tag = Etiqueta
weavero-people-bulk-tag-new =
    .label = Nueva etiqueta…
weavero-people-tag-new-prompt = Etiquetar a los investigadores seleccionados con:
weavero-people-tag-rename-prompt = Renombrar «{ $name }» para todos los investigadores:
weavero-people-tag-delete-ask =
    { $count ->
        [one] ¿Quitar la etiqueta «{ $name }» de { $count } investigador?
       *[other] ¿Quitar la etiqueta «{ $name }» de { $count } investigadores?
    }
weavero-people-tag-colors-full = Como máximo nueve etiquetas tienen color.
weavero-pref-people-enable =
    .aria-label = Activar Investigadores
weavero-pref-people-desc = Lo que sabe de los investigadores, con sus fuentes. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-people-toolbar-button =
    .label = Botón Investigadores en la barra de herramientas del panel de colecciones
weavero-pref-people-toolbar-button-desc = Abre la pestaña Investigadores; <strong>Ctrl/Cmd+clic</strong>, al lado.
weavero-pref-people-map =
    .label = Pestaña Conexiones en la página de un investigador
weavero-pref-people-map-desc = Un mapa de su familia académica y de sus coautores.
weavero-pref-people-names-desc = Cómo escribe un nombre cada parte de Investigadores. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-sources-desc = Lo que Weavero pide en línea. Detalles: clic en un nombre. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-source-gives =
    { $source ->
        [openalex] Publicaciones, citas, artículos que citan
        [orcid] Puestos, instituciones, doctorado, webs
        [hal] Identificador HAL (archivo francés)
        [zbmath] Campos e ids., en matemáticas y mecánica
        [thesesfr] Tesis francesas: directores y estudiantes
        [idref] Id. de bibliotecas francesas, nacimiento
        [wikidata] Directores, doctorandos, otros perfiles
        [s2key] Citas, resúmenes. Su clave: puesta
        [s2] Citas, resúmenes; sin clave, casi nada
        [epmc] Ciencias de la vida: artículos y resúmenes
        [inspire] Física de altas energías: puestos, doctorado
        [anr] Ayudas francesas, por ORCID iD o nombre
        [ads] Astronomía, física. <a data-l10n-name="key-field">Necesita su clave</a>
        [adskey] Astronomía, física. <a data-l10n-name="key-field">Con su clave</a>
       *[scholar] Las citas de un perfil, solo si hace clic
    }
weavero-pref-source-today =
    { $n ->
        [0] hoy ninguna
       *[other] hoy { $n }
    }
    .title = Solicitudes enviadas hoy
# As above, for a service that says how many requests are left today.
weavero-pref-source-left = { $n } hoy, quedan { $left }
weavero-pref-ads-key = Clave de SciX (NASA ADS):
weavero-pref-ads-key-desc = Artículos citantes y referencias en astronomía y física. <a data-l10n-name="key-page">Obtener clave</a> <a data-l10n-name="guide-link" title="Más información">Más información</a>
weavero-pref-sources-links = Solo enlaces (se abren en el navegador)
weavero-pref-sources-links-desc = CNKI, Baidu Scholar, ResearchGate, Scopus…: Weavero nunca los lee.
# The user's own OpenAlex key (oakey140): the field's label, then one line with a link to
# OpenAlex's key page (<a data-l10n-name="key-page">; its address is in prefs.html).
weavero-pref-people-openalex-key = Clave de OpenAlex:
weavero-pref-people-openalex-key-desc = Unas 10 000 solicitudes al día; sin clave, 1000. <a data-l10n-name="key-page">Obtener clave gratuita</a> <a data-l10n-name="guide-link" title="Más información">Más información</a>
weavero-pref-people-s2-key = Clave de Semantic Scholar:
weavero-pref-people-s2-key-desc = 1 solicitud por segundo; sin clave, un límite común. <a data-l10n-name="key-page">Solicitar una clave</a> <a data-l10n-name="guide-link" title="Más información">Más información</a>
# Data Sources: the user's own email address, sent to Crossref alone (lib/crossref-mail.ts). One line each.
weavero-pref-crossref-mail = Correo para Crossref:
weavero-pref-crossref-mail-desc = Opcional. Con una dirección, Crossref acepta más solicitudes a la vez.
weavero-pref-crossref-mail-sent = Solo para Crossref, que puede asociarle las solicitudes. <a data-l10n-name="guide-link" title="Más información">Más información</a>
weavero-pref-crossref-mail-bad = No es una dirección de correo electrónico. No se usa.
weavero-pref-key-state =
    { $state ->
        [checking] Comprobando…
        [ok] Clave aceptada.
        [left] { $left ->
            [one] Clave aceptada: queda { $left } solicitud hoy.
           *[other] Clave aceptada: quedan { $left } solicitudes hoy.
        }
        [inactive] { $service } aún no ha activado esta clave: consulte allí su cuenta.
        [busy] No se puede comprobar ahora: { $service } está ocupado. Inténtelo de nuevo en un minuto.
        [shape] Esto no puede ser una clave: compruebe que la copió entera.
       *[unreachable] No se pudo conectar con { $service }. Inténtelo más tarde.
    }
weavero-pref-key-checked = { $said } Comprobado: { $date }.
weavero-pref-key-check = Comprobar
weavero-key-kept =
    { $state ->
        [lost] La clave guardada no se puede abrir en este equipo: escríbala de nuevo.
       *[session] No guardada: esta clave se usa hasta que cierre Zotero.
    }
weavero-pref-people-names-list = Lista de investigadores
weavero-pref-people-names-heading = Título de la página de un investigador
weavero-pref-people-names-links = Vínculos (directores de tesis, doctorandos…)
weavero-pref-people-names-tree = Árbol genealógico académico
weavero-pref-people-names-last =
    .label = Apellido, Nombre
weavero-pref-people-names-first =
    .label = Nombre Apellido
# Copias de seguridad de los datos de Weavero (modules/backups.ts).
weavero-pref-backups-title = Copias de seguridad
weavero-pref-backups-desc = Las copias de Zotero omiten Weavero: hace las suyas. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-backups-auto =
    .label = Hacer copias automáticamente
weavero-pref-backups-auto-desc = A diario y antes de cada actualización, copia de datos y ajustes.
weavero-pref-backups-keep-lead = Conservar las últimas
weavero-pref-backups-keep-unit = { $count ->
        [one] copia diaria
       *[other] copias diarias
    }
weavero-pref-backups-keep-desc = De las demás copias se guardan las 5 últimas de cada tipo.
weavero-pref-backups-actions-title = Sus copias
weavero-pref-backups-now = Copiar ahora
weavero-pref-backups-restore = Restaurar…
weavero-pref-backups-export = Exportar…
weavero-pref-backups-import = Importar…
weavero-pref-backups-open = Abrir carpeta
weavero-pref-backups-where = Las copias se guardan en { $path }
weavero-pref-backups-last = Última copia: { $date } ({ $reason }). { $count ->
        [one] { $count } copia
       *[other] { $count } copias
    }, { $size } en total.
weavero-pref-backups-none = Todavía no hay ninguna copia.
weavero-pref-backups-last-error = La última copia falló ({ $date }): { $error }
weavero-pref-backups-restored = { $kind ->
        [import] Importado el { $date } desde el archivo copiado como { $from }. Para deshacerlo, restaure la copia «Antes de una importación» del { $pre }.
       *[other] Restaurado el { $date } desde la copia del { $from }. Para deshacerlo, restaure la copia «Antes de una restauración» del { $pre }.
    }
weavero-pref-backups-pending = { $kind ->
        [import] Una importación espera a que Zotero vuelva a iniciarse.
       *[other] Una restauración de la copia del { $date } espera a que Zotero vuelva a iniciarse.
    } Weavero la escribe antes de leer sus datos, de modo que nada de lo que aún tiene en memoria puede sobrescribirla.
weavero-pref-backups-pending-restart = Reiniciar Zotero ahora
weavero-pref-backups-pending-cancel = Cancelar la restauración
weavero-pref-backups-working = Copiando…
weavero-pref-backups-backed-up = Copiado: { $date }.
weavero-pref-backups-exported = Escrito: { $path }
weavero-pref-backups-staged = Hecho: Weavero la restaura la próxima vez que se inicie Zotero.
weavero-pref-backups-cancel-failed = La restauración no se canceló: Weavero no pudo eliminar su archivo. Haga clic de nuevo en «Cancelar la restauración» antes de reiniciar Zotero.
weavero-pref-backups-cancel-starting = La restauración no se canceló: Weavero todavía se está iniciando. Vuelva a intentarlo dentro de un momento.
weavero-pref-backups-failed = No ha funcionado: { $error }
weavero-pref-backups-checking = Comprobando la copia…
weavero-pref-backups-held = Otro programa tiene bloqueado uno de los archivos de Weavero, así que ahora no se puede mostrar qué cambiaría. Inténtelo más tarde.
weavero-pref-backups-pick = Elija una copia: debajo se muestra lo que cambiaría al restaurarla.
weavero-pref-backups-no-backups = Todavía no hay ninguna copia que restaurar.
weavero-pref-backups-from-file = Desde el archivo { $file }, creado el { $date } por Weavero { $version }. Lo que cambiaría al importarlo:
weavero-pref-backups-opt-data =
    .label = Datos
weavero-pref-backups-opt-settings =
    .label = Configuración
weavero-pref-backups-go-restore = Restaurar esta copia…
weavero-pref-backups-go-import = Importar este archivo…
weavero-pref-backups-cancel = Cancelar
weavero-backups-ask-title = Restaurar una copia de Weavero
weavero-backups-ask-restore = ¿Restaurar { $what ->
        [data] los datos de Weavero
        [settings] la configuración de Weavero
       *[both] los datos y la configuración de Weavero
    } desde la copia del { $date }? Lo que tiene ahora se copia antes.
weavero-backups-ask-import-title = Importar datos de Weavero
weavero-backups-ask-import = ¿Reemplazar { $what ->
        [data] los datos de Weavero
        [settings] la configuración de Weavero
       *[both] los datos y la configuración de Weavero
    } por los de { $file }? Lo que tiene ahora se copia antes.
weavero-backups-ask-restart = Reiniciar Zotero ahora
weavero-backups-ask-later = En el próximo inicio
weavero-backups-export-title = Exportar los datos de Weavero
weavero-backups-import-title = Importar datos de Weavero
# Reset All Settings to Default, Restore Settings from a Saved Copy (modules/prefs-reset.ts): see en-US.
weavero-pref-prefs-reset-title = Restablecer la configuración
weavero-pref-prefs-reset-desc = Cada ajuste de Weavero a su valor predeterminado; sus datos se quedan.
weavero-pref-prefs-reset-button = Restablecer toda la configuración predeterminada…
weavero-pref-prefs-restore-button = Restaurar la configuración desde una copia guardada…
weavero-prefs-reset-warn-title = ¿Restablecer la configuración de Weavero?
weavero-prefs-reset-warn-intro =
    { $count ->
        [1] El ajuste de Weavero que cambió vuelve a su valor predeterminado.
       *[other] Los { $count } ajustes de Weavero que cambió vuelven a sus valores predeterminados.
    }
weavero-prefs-reset-warn-data = Sus datos se quedan como están.
weavero-prefs-reset-warn-state = Sus ventanas, pestañas y paneles se quedan como están.
weavero-prefs-reset-warn-saved = Su configuración actual se guarda primero en { $path }.
weavero-prefs-reset-warn-restart = Algunos ajustes cambian solo después de reiniciar Zotero.
weavero-prefs-reset-warn-ok = Restablecer la configuración
weavero-prefs-reset-failed-title = La configuración de Weavero no se restableció
weavero-prefs-reset-failed = Su configuración actual no se pudo guardar en { $path }, así que no se restableció nada. Compruebe que se puede escribir en la carpeta y que el disco no está lleno, y vuelva a intentarlo.
weavero-prefs-reset-done-title = La configuración de Weavero está restablecida
weavero-prefs-reset-done = { $count ->
        [1] { $count } ajuste volvió a su valor predeterminado.
       *[other] { $count } ajustes volvieron a sus valores predeterminados.
    } Su configuración anterior está guardada en { $path }.
weavero-prefs-reset-done-failed = { $count ->
        [1] { $count } ajuste no se pudo restablecer: { $keys }.
       *[other] { $count } ajustes no se pudieron restablecer: { $keys }.
    }
weavero-prefs-reset-done-restart = Algunos ajustes solo cambian después de reiniciar Zotero.
weavero-prefs-reset-later = Más tarde
weavero-prefs-reset-status-nothing = Todos los ajustes de Weavero ya tienen sus valores predeterminados.
weavero-prefs-reset-status = { $failed ->
        [0] { $count ->
            [1] Restablecido: { $count } ajuste volvió a su valor predeterminado.
           *[other] Restablecido: { $count } ajustes volvieron a sus valores predeterminados.
        }
       *[other] Restablecido: { $count } ajustes volvieron a sus valores predeterminados, { $failed } no se pudieron restablecer.
    } Configuración anterior: { $path }
weavero-prefs-restore-pick-title = Restaurar la configuración de Weavero
weavero-prefs-restore-warn-title = ¿Restaurar la configuración de Weavero?
weavero-prefs-restore-warn-intro = { $count ->
        [1] { $count } ajuste vuelve al valor guardado en { $file } el { $date }.
       *[other] { $count } ajustes vuelven a los valores guardados en { $file } el { $date }.
    }
weavero-prefs-restore-warn-kept = Sus datos, ventanas, pestañas y paneles se quedan como están.
weavero-prefs-restore-warn-saved = Su configuración actual se guarda primero en { $path }.
weavero-prefs-restore-warn-ok = Restaurar la configuración
weavero-prefs-restore-failed-title = La configuración de Weavero no se restauró
weavero-prefs-restore-failed = Su configuración actual no se pudo guardar en { $path }, así que no se restauró nada. Compruebe que se puede escribir en la carpeta y que el disco no está lleno, y vuelva a intentarlo.
weavero-prefs-restore-partial-title = Algunos ajustes esperan un reinicio
weavero-prefs-restore-partial = { $count ->
        [1] { $count } ajuste no se pudo devolver en esta sesión: { $keys }. Reinicie Zotero y restaure de nuevo la misma copia.
       *[other] { $count } ajustes no se pudieron devolver en esta sesión: { $keys }. Reinicie Zotero y restaure de nuevo la misma copia.
    }
weavero-prefs-restore-status = { $failed ->
        [0] { $count ->
            [1] Restaurado desde { $file }: { $count } ajuste cambiado.
           *[other] Restaurado desde { $file }: { $count } ajustes cambiados.
        }
       *[other] Restaurado desde { $file }: { $count } ajustes cambiados, { $failed } esperan a que Zotero se reinicie.
    }
weavero-prefs-restore-status-nothing = Los ajustes de esa copia son los que ya tiene: nada que restaurar.
weavero-prefs-restore-unreadable = No se pudo leer ese archivo.
weavero-prefs-restore-not-settings = Ese archivo no es una copia de la configuración de Weavero.
weavero-prefs-restore-newer = Esa copia la hizo una versión más reciente de Weavero: actualice Weavero para restaurarla.
weavero-prefs-restore-damaged = Esa copia está dañada: no se restauró nada.
weavero-backups-row = { $date } — { $reason } — { $size }
weavero-backups-reason-daily = diaria
weavero-backups-reason-manual = Copiar ahora
weavero-backups-reason-pre-restore = antes de una restauración
weavero-backups-reason-pre-import = antes de una importación
weavero-backups-reason-import = importada de { $file }
weavero-backups-reason-update = antes de la actualización a { $to }
weavero-backups-reason-update-from = antes de la actualización de { $from } a { $to }
weavero-backups-reason-other = automática ({ $reason })
weavero-backups-store-bookmarks = Marcadores
weavero-backups-store-outlines = Esquemas
weavero-backups-store-ann-order = Orden de las anotaciones
weavero-backups-store-note-view = Esquemas y plegados de las notas
weavero-backups-store-sessions = Sesiones de pestañas
weavero-backups-store-saved-windows = Ventanas guardadas
weavero-backups-store-tab-groups-file = Grupos de pestañas (copia en archivo)
weavero-backups-store-tab-groups-bak = Grupos de pestañas (copia anterior)
weavero-backups-store-outline-eval = Evaluaciones de los esquemas
weavero-backups-store-feeds = Listas de canales
weavero-backups-store-suggested = Artículos que no le interesan
weavero-backups-store-feeds-export = Archivo de alertas
weavero-backups-store-tab-groups = Grupos de pestañas
weavero-backups-store-settings = Configuración
weavero-backups-diff-line = { $store }: { $changes }
weavero-backups-diff-added = { $count ->
        [one] { $count } añadido
       *[other] { $count } añadidos
    }
weavero-backups-diff-removed = { $count ->
        [one] { $count } eliminado
       *[other] { $count } eliminados
    }
weavero-backups-diff-changed = { $count ->
        [one] { $count } modificado
       *[other] { $count } modificados
    }
weavero-backups-diff-file-added = añadido (no está aquí ahora)
weavero-backups-diff-file-removed = eliminado (no está en esta copia)
weavero-backups-diff-file-changed = reemplazado
weavero-backups-diff-file-not-copied = está aquí ahora, pero no puede ir en la copia que Weavero hace antes (demasiado grande, o demasiados archivos): mientras siga ahí, los datos de Weavero no se pueden reemplazar
weavero-backups-diff-none = Nada cambiaría: esto contiene los datos y la configuración que tiene ahora.
weavero-backups-not-taken = No se toman del archivo: { $names }. Se quedan como los tiene ahora; puede cambiarlos en la configuración.
weavero-backups-not-taken-updates = ajustes de actualización
weavero-backups-not-taken-app-links = enlaces de aplicaciones y sus esquemas
weavero-backups-not-taken-skip-confirm = «Abrir sin diálogo de confirmación»
weavero-backups-not-taken-file-links = enlaces a archivos
weavero-backups-failed-title = Weavero no pudo copiar sus datos
weavero-backups-failed-kept = Sus copias anteriores se conservan.
weavero-backups-failed-disk-full = El disco está lleno.
weavero-backups-failed-locked = Otro programa tiene bloqueado uno de los archivos de Weavero. Weavero lo intenta de nuevo en la próxima copia.
weavero-backups-failed-too-large = Los datos de Weavero superan el tamaño que puede tener una copia (256 MB).
weavero-backups-failed-other = Algo salió mal: { $error }
weavero-backups-damaged = Esta copia está dañada (un archivo no coincide con su registro) y se ha eliminado.
weavero-backups-damaged-kept = Esta copia está dañada (un archivo no coincide con su registro). Su carpeta se conserva: contiene lo que usted tenía antes de una restauración que se detuvo a medias.
weavero-backups-unreadable = Esta copia no se puede usar ahora: puede que otro programa tenga bloqueado uno de sus archivos. Inténtelo más tarde o después de reiniciar el ordenador.
weavero-backups-starting = Weavero todavía se está iniciando. Vuelva a intentarlo dentro de un momento.
weavero-backups-import-newer = Este archivo lo creó una versión más reciente de Weavero. Actualice Weavero y después impórtelo.
weavero-backups-import-not-weavero = Este no es un archivo exportado por Weavero.
weavero-backups-restored-title = Weavero restauró una copia
weavero-backups-restored = Los datos y la configuración de Weavero son los de la copia del { $date }. Para deshacerlo, restaure la copia hecha justo antes, en Ajustes → Weavero → Copias de seguridad.
weavero-backups-restored-sessions = Las ventanas abiertas se han dejado como están: elija la sesión que quiere abrir en «Listar todas las pestañas», en Sesiones.
weavero-backups-restore-failed-title = Weavero no restauró la copia
weavero-backups-restore-failed = La copia del { $date } no se restauró: sus datos y su configuración están como estaban.
weavero-backups-restore-file = El archivo «{ $file }» de esa copia falta, no se puede leer o ya no está como se escribió.
weavero-backups-restore-too-large = La copia del { $date } no se restauró: el archivo «{ $file }» es demasiado grande para la copia que Weavero hace antes. No se ha cambiado nada.
weavero-backups-restore-half = La restauración de la copia del { $date } se detuvo a medias y no se pudo recuperar lo que había antes: una parte de los datos de Weavero puede ser ahora la de esa copia.
weavero-backups-restore-half-kept = Lo que usted tenía está en la carpeta «{ $folder }», con las demás copias. Ajustes → Weavero → Copias de seguridad indica dónde están.
# Researchers: the lineage tree (peoplenet, 2026-11-25).
weavero-people-lt-back = Atrás
weavero-people-lt-forward = Adelante
weavero-people-lt-home = Volver a { $name }
weavero-people-lt-zoom-in = Ampliar
weavero-people-lt-zoom-out = Reducir
weavero-people-lt-fit = Ajustar todo el árbol
weavero-people-lt-export = Exportar
weavero-people-lt-export-svg =
    .label = Imagen SVG…
weavero-people-lt-export-png =
    .label = Imagen PNG…
weavero-people-lt-export-csv =
    .label = Tabla CSV…
weavero-people-lt-export-title = Exportar el árbol de filiación
weavero-people-lt-edge =
    { $type ->
        [phd] Doctorado
        [coadvisor] Codirección
        [postdoc] Posdoctorado
        [research] Investigador
        [ra] Asistente de investigación
       *[other] Otro
    }
weavero-people-lt-more-up =
    { $count ->
        [one] { $count } mentor más sin mostrar
        [many] { $count } mentores más sin mostrar
       *[other] { $count } mentores más sin mostrar
    }
weavero-people-lt-more-down =
    { $count ->
        [one] { $count } discípulo más sin mostrar
        [many] { $count } discípulos más sin mostrar
       *[other] { $count } discípulos más sin mostrar
    }
weavero-people-lt-fewer = Mostrar menos
weavero-people-lt-phd = Doctorado { $year }
weavero-people-lt-tree-inst = la institución que indica el { $source }, quizá una anterior
weavero-people-lt-aft-tip = La página de esta persona en el { $source } ({ $licence })
weavero-people-lt-open-tip = Abrir a esta persona en Investigadores
weavero-people-lt-follow-tip = Añadir a Investigadores y seguir
weavero-people-lt-card-tip = Haga clic para centrar el árbol en esta persona
weavero-people-lt-grants = Subvenciones de los NIH: { $list }
# The line under the family tree, under the Mentors and Trainees card and in the picture's foot: "Sources: Wikidata (CC0) ·
# Academic Family Tree (CC BY 4.0, export of 2026-04)". weavero-people-lt-open-in: the right-click menu of a person there.
weavero-people-lt-sources = Fuentes: { $sources }
weavero-people-lt-export-of = exportación de { $version }
weavero-people-lt-open-in =
    .label = Abrir en { $source }
weavero-people-lt-chip-from = De: { $sources }
# Where a value comes from, in its tooltip (srctip140): weavero-people-lt-chip-from without a day; with one,
# "From: OpenAlex and ORCID, read on 2026-12-10" when every source was read that day, else each source with its own
# (weavero-people-from-dated), inside the list of weavero-people-lt-chip-from. $sources a list of names; $date a day.
# weavero-people-from-years: the years beside a name ("Ada Kumquat (1998-2002)"), when only some of its sources give them.
# weavero-people-from-byname: the figures of "In your libraries, by author name".
weavero-people-from-read = De: { $sources }, leído el { $date }
weavero-people-from-dated = { $source } ({ $date })
weavero-people-from-years = Años de: { $sources }
weavero-people-from-byname = Contado a partir de sus elementos, por el nombre del autor
# The researcher header's Data Sources button: its tooltip.
weavero-people-src-button = Fuentes de datos
weavero-people-srcf-tip = Filtrar toda la página por fuente de datos
weavero-people-srcf-field = Fuente
weavero-people-srcf-values =
    { $count ->
        [one] { $count } valor
       *[other] { $count } valores
    }
weavero-people-srcf-none =
    { $how ->
        [hidden] Solo de { $sources }, oculto
       *[only] Nada de { $sources }
    }
weavero-people-srcf-open = Mostrar solo lo que dio { $source }, en la página del investigador
# The Academic Family Tree's credit on that page: $name the site, $licence its licence,
# $version the date of the export Weavero reads.
weavero-people-src-aft = { $name }, { $licence }, exportación de { $version }
# The Data Sources page's line on where the citation figures (h-index, i10-index, citations) come from: $how
# "works" when Weavero computed them from the OpenAlex works listed, else $source names the source (a proper name);
# $date the day they were read, "none" when unknown.
weavero-people-src-metrics =
    .label = { $how ->
        [works] { $date ->
            [none] Métricas de citas: calculadas a partir de las publicaciones de OpenAlex listadas
           *[other] Métricas de citas: calculadas a partir de las publicaciones de OpenAlex listadas, { $date }
        }
       *[other] { $date ->
            [none] Métricas de citas: { $source }
           *[other] Métricas de citas: { $source }, { $date }
        }
    }
# A researcher's Data Sources page (srcpage140, MJT 2026-12-22), opened by the header's info button. Its title.
weavero-people-ds-for = Fuentes sobre { $name }
weavero-source-off =
    { $how ->
        [list] { $source } (desactivado)
       *[alone] { $source }, desactivado
    }
weavero-people-openalex-off = OpenAlex está desactivado en Ajustes: no se puede buscar a nadie solo por el nombre.
weavero-people-ds-gap-off = Solo podrían darlo fuentes desactivadas en Ajustes.
# The page's three headings ($part).
weavero-people-ds-part =
    { $part ->
        [here] Lo que dio cada fuente
        [gaps] Lo que podría completarlo
       *[all] Acerca de las fuentes
    }
weavero-people-ds-same = Igual para todos los investigadores
weavero-people-ds-their = Su página en { $source }
weavero-people-ds-about-open = Acerca de { $source }, abajo
weavero-people-ds-view =
    { $show ->
        [fold] Solo las fuentes de esta persona
        [both] Las dos partes
       *[max] Solo «Acerca de las fuentes»
    }
weavero-people-ds-split-label = Cambiar la altura de «Acerca de las fuentes»
# What a source gave, listed after its name: $count values of a kind ($kind): ids identifiers; names forms of the
# name; jobs positions, institutions and countries; phd the PhD's institution, country, year and title; birth the year
# of birth; web web pages; topics research topics; links advisors, students and other linked people; works publications; abstracts their
# abstracts; figures citation figures (h-index...).
weavero-people-ds-kind =
    { $kind ->
        [ids] { $count ->
            [one] { $count } identificador
           *[other] { $count } identificadores
        }
        [names] { $count ->
            [one] { $count } forma del nombre
           *[other] { $count } formas del nombre
        }
        [jobs] { $count ->
            [one] { $count } puesto o institución
           *[other] { $count } puestos e instituciones
        }
        [phd] { $count ->
            [one] { $count } dato del doctorado
           *[other] { $count } datos del doctorado
        }
        [birth] { $count ->
            [one] año de nacimiento
           *[other] { $count } años de nacimiento
        }
        [web] { $count ->
            [one] { $count } página web
           *[other] { $count } páginas web
        }
        [topics] { $count ->
            [one] { $count } tema de investigación
           *[other] { $count } temas de investigación
        }
        [grants] { $count ->
            [0] { $count } subvenciones
            [one] { $count } subvención
           *[other] { $count } subvenciones
        }
        [links] { $count ->
            [one] { $count } director o estudiante
           *[other] { $count } directores y estudiantes
        }
        [typed] { $count ->
            [one] { $count } detalle que ha escrito
           *[other] { $count } detalles que ha escrito
        }
        [works] { $count ->
            [one] { $count } publicación
           *[other] { $count } publicaciones
        }
        [preprints] { $count ->
            [0] { $count } preprints de un artículo de la lista
            [one] { $count } preprint de un artículo de la lista
           *[other] { $count } preprints de un artículo de la lista
        }
        [abstracts] { $count ->
            [one] { $count } resumen
           *[other] { $count } resúmenes
        }
        [figures] { $count ->
            [one] { $count } métrica de citas
           *[other] { $count } métricas de citas
        }
       *[other] { $count ->
            [one] { $count } otro valor
           *[other] { $count } otros valores
        }
    }
# When a source last gave something ($date, YYYY-MM-DD); $how export: the date of the file Weavero reads; own: the user's
# own values.
weavero-people-ds-read =
    { $how ->
        [own] Conservado el { $date }
        [export] Exportación de { $date }
       *[read] Leído el { $date }
    }
# No source at all yet; then the outside sources that gave nothing ($sources: their names, a list).
weavero-people-ds-nothing = Ninguna fuente ha dado nada todavía.
weavero-people-ds-empty = Consultados el { $date }, nada encontrado: { $sources }
weavero-people-ds-silent = Aún sin consultar: { $sources }
# The totals, each after its number: $kind values (all), confirmed, suggested, chosen (kept or typed by the user),
# items (from the user's items alone), aside (another value was kept), rejected; works, then those with a DOI, with an
# abstract, in the user's libraries.
weavero-people-ds-total =
    { $kind ->
        [confirmed] { $count ->
            [one] confirmado
           *[other] confirmados
        }
        [suggested] { $count ->
            [one] sugerido
           *[other] sugeridos
        }
        [chosen] { $count ->
            [one] elegido por usted
           *[other] elegidos por usted
        }
        [items] { $count ->
            [one] solo de sus elementos
           *[other] solo de sus elementos
        }
        [aside] { $count ->
            [one] apartado por otro valor
           *[other] apartados por otro valor
        }
        [rejected] { $count ->
            [one] rechazado
           *[other] rechazados
        }
        [works] { $count ->
            [one] publicación
           *[other] publicaciones
        }
        [doi] { $count ->
            [one] con DOI
           *[other] con DOI
        }
        [abs] { $count ->
            [one] con resumen
           *[other] con resumen
        }
        [inLib] { $count ->
            [one] en sus bibliotecas
           *[other] en sus bibliotecas
        }
       *[values] { $count ->
            [one] valor en total
           *[other] valores en total
        }
    }
weavero-people-ds-once = Un valor que dan varias fuentes cuenta una sola vez aquí.
weavero-people-ds-complete = No falta nada.
# What is missing ($gap), one line each. $count: publications; $date: the last lookup.
weavero-people-ds-gap =
    { $gap ->
        [never] Nunca buscado en línea
        [old] Última búsqueda el { $date }, hace más de seis meses
        [openalex] Sin perfil de OpenAlex, por tanto sin lista de publicaciones
        [orcid] Sin ORCID iD
        [idref] Sin identificador IdRef
        [wikidata] Sin elemento de Wikidata
        [job] Sin puesto ni institución
        [phd] Sin doctorado
        [birth] Sin año de nacimiento
        [advisor] Sin director de tesis
        [works] Ninguna publicación leída de OpenAlex
        [scholar] Sin perfil de Google Scholar
        [scholarCheck] Perfil de Google Scholar sin confirmar
        [scholarFigures] Métricas de Google Scholar no leídas
        [s2Figures] Métricas de Semantic Scholar no leídas
        [worksLack] Publicaciones no leídas de todos los perfiles de OpenAlex
        [worksOpen] OpenAlex puede tener publicaciones más antiguas que no aparecen
        [abstracts] { $count ->
            [one] { $count } publicación sin resumen
           *[other] { $count } publicaciones sin resumen
        }
       *[worksMore] { $count ->
            [one] { $count } publicación más antigua de OpenAlex no aparece
           *[other] { $count } publicaciones más antiguas de OpenAlex no aparecen
        }
    }
# Under a missing piece: the sources that could give it ($sources). $act add: the last lookup, a recent one, gave nothing.
weavero-people-ds-gap-from =
    { $act ->
        [add] Nada de { $sources } en la última búsqueda
       *[other] Podría venir de: { $sources }
    }
weavero-people-ds-gap-aft = { $source }: { $value }
# Under a missing piece nothing in Weavero can fill.
weavero-people-ds-gap-none =
    { $gap ->
        [abstracts] { $some ->
            [none] OpenAlex no los da, y no hay DOI con el que preguntar a Semantic Scholar.
            [all] Ninguna fuente los tiene: ni OpenAlex ni { $sources }.
           *[some] Ninguna fuente tiene el de { $count } de ellas: ni OpenAlex ni { $sources }. Por las demás no se puede preguntar.
        }
       *[worksMore] Weavero lee { NUMBER(5000) } como máximo.
    }
# The one button beside a missing piece ($act); first: a lookup when there was none before.
weavero-people-ds-act =
    { $act ->
        [first] Buscar en línea
        [add] Añadir…
        [scholar] Añadir perfil de Google Scholar…
        [scholarRead] Leer Google Scholar
        [s2] Consultar Semantic Scholar
        [s2abs] Consultar Semantic Scholar
        [rest] Leer el resto
       *[lookup] Volver a buscar en línea
    }
weavero-people-ds-complete-all = Buscar lo que falta
weavero-people-ds-complete-tip = Consultar, con un clic, todas las fuentes que pueden completar lo que falta abajo
weavero-people-ds-asking =
    { $wait ->
        [yes] { $source } está ocupado: nuevo intento en { $seconds } s…
        [refused] { $source } rechazó la solicitud: un intento más en { $seconds } s…
       *[no] { $source ->
            [none] Consultando…
           *[other] Consultando { $source }…
        }
    }
weavero-people-ds-asking-talks = Consultando { $source }: charla { $count } de { $of }…
weavero-people-ds-gave-head = Lo que dio cada fuente el { $date }:
weavero-people-ds-gave =
    { $what ->
        [values] { $count ->
            [one] { $count } valor nuevo
           *[other] { $count } valores nuevos
        }
        [works] { $count ->
            [one] { $count } publicación nueva
           *[other] { $count } publicaciones nuevas
        }
        [same] nada nuevo
        [noid] sin consultar: no hay identificador para hacerlo
        [picks] { $count ->
            [one] { $count } perfil con este nombre, arriba: ¿es el suyo?
           *[other] { $count } perfiles con este nombre, para elegir arriba
        }
        [busy] ocupado, inténtelo de nuevo dentro de un minuto
        [busyAt] ocupado; próximo intento posible: { $time }
        [limit] límite diario alcanzado; próximo intento posible: { $time }
        [busyNoKey] sin respuesta: rechaza la mayoría de las solicitudes hechas sin clave.
        [badkey] clave rechazada: compruebe que la copió entera
        [failed] no se pudo conectar
        [figures] métricas de citas leídas
        [norecord] ninguna ficha que sea claramente la suya
        [abstracts] { $count ->
            [one] { $count } resumen, de { $of } pedidos
           *[other] { $count } resúmenes, de { $of } pedidos
        }
        [noabstracts] ningún resumen, de { $of } pedidos
        [checked] { $count } de las { $of } publicaciones del perfil son suyas
        [profile] un perfil por confirmar, abajo
        [refused] página rechazada: abra el perfil en su navegador
        [reststopped] detenido antes del final; se conserva lo leído
        [stopped] { $count ->
            [one] detenido: { $count } página sin leer
           *[other] detenido: { $count } páginas sin leer
        }
        [talksrefused] { $count ->
            [one] el sitio se negó: { $count } página sin leer, inténtelo más tarde
           *[other] el sitio se negó: { $count } páginas sin leer, inténtelo más tarde
        }
       *[none] nada encontrado
    }
weavero-people-ds-cand = Dado por { $sources }.
weavero-people-ds-gap-abs =
    { $count ->
        [one] Semantic Scholar quizá lo tenga: { $count } tiene un DOI con el que preguntar.
       *[other] Semantic Scholar quizá tenga algunos: { $count } tienen un DOI con el que preguntar.
    }
weavero-people-ds-gap-talks =
    { $count ->
        [one] { $count } es una charla con página en los sitios de congresos de la APS, que quizá lo tenga: Buscar lo que falta la lee.
       *[other] { $count } son charlas con página en los sitios de congresos de la APS, que quizá lo tenga: Buscar lo que falta las lee una por una.
    }
weavero-people-ds-gap-epmc =
    { $count ->
        [1] Europe PMC tiene { $count } en su lista y puede tenerlo: Buscar lo que falta lo pide.
       *[other] Europe PMC tiene { $count } en su lista y puede tener algunos: Buscar lo que falta los pide.
    }
weavero-people-ds-busy = Consultando…
weavero-people-ds-private = Abrir esta página no consulta nada en línea. Lo que se envía a cada fuente, y cuándo, se dice aquí.
# The Sources: one card per source ($source). What it is; "other": a source with no words of its own yet.
weavero-people-ds-about =
    { $source ->
        [openalex] Un índice abierto de investigadores, publicaciones e instituciones.
        [orcid] El registro donde los investigadores mantienen su propia ficha.
        [thesesfr] El catálogo francés de tesis doctorales.
        [idref] Los identificadores de personas en los catálogos de las bibliotecas francesas.
        [hal] El archivo abierto francés de artículos científicos.
        [epmc] Un índice abierto de artículos de ciencias de la vida, los de PubMed entre ellos, con sus preprints.
        [zbmath] Un índice abierto de publicaciones de matemáticas y sus aplicaciones, incluida la mecánica.
        [inspire] La base de datos de artículos y personas de la física de altas energías.
        [anr] Los datos abiertos de la Agencia Nacional de Investigación francesa (ANR) sobre los proyectos que financia.
        [wikidata] Una base de conocimiento abierta que cualquiera puede editar.
        [academictree] El Academic Family Tree: quién formó a quién.
        [s2] Un buscador de artículos científicos.
        [aps] Las páginas de las charlas de los congresos de la American Physical Society, en dos sitios: meetings.aps.org y meetings-archive.aps.org.
        [scholar] El buscador de artículos científicos de Google.
        [crossref] El registro de los DOI de las publicaciones. Se usa para las referencias, nunca para un investigador.
        [radar] Los autores que sigue, en un archivo de este ordenador.
        [items] Los elementos de sus bibliotecas.
        [me] Lo que usted escribió o conservó.
        [ads] El índice de la NASA de artículos de astronomía y física. Se usa para artículos citantes y referencias, nunca para un investigador.
       *[other] Una fuente de datos sobre investigadores.
    }
# The labels of a card's lines.
weavero-people-ds-field =
    { $field ->
        [takes] Da
        [when] Se consulta
        [sent] Se envía
        [trust] Fiabilidad
        [limits] Límites
        [also] También se usa para
       *[licence] Licencia
    }
# What Weavero takes from the source.
weavero-people-ds-takes =
    { $source ->
        [openalex] Identificadores, formas del nombre; sus publicaciones con resúmenes y número de citas; índice h, índice i10 y citas; las subvenciones que le atribuye y las citadas en sus artículos.
        [orcid] Puestos, instituciones y países actuales, el doctorado (institución, país, año), páginas web, formas del nombre, las subvenciones que indica.
        [thesesfr] De su propia tesis: institución, año, título y directores. También los estudiantes cuyas tesis dirigió.
        [idref] Año de nacimiento, el puesto más reciente fechado por sus catalogadores, su identificador IdRef, y el ORCID iD, el elemento de Wikidata y los perfiles (Scopus, HAL, zbMATH Open) vinculados.
        [hal] Su identificador HAL (IdHAL) y el identificador IdRef que lo acompaña.
        [epmc] Las publicaciones que llevan su ORCID iD: las que OpenAlex no tiene, los números de PubMed, los preprints de un artículo de la lista y los resúmenes que ninguna otra fuente tiene.
        [zbmath] Su identificador zbMATH, los campos principales de sus trabajos, su nombre en sus propios caracteres, su página web y sus identificadores ORCID, IdRef, Wikidata, Google Scholar y DBLP.
        [inspire] Su identificador INSPIRE, sus puestos con los años, su doctorado y quién lo dirigió, su nombre en sus propios caracteres, su página web y sus identificadores ORCID, Wikidata y Google Scholar.
        [anr] Sus ayudas: los proyectos en los que dirige a uno de los socios, con el título, el número y el año de inicio.
        [wikidata] Año de nacimiento, directores de tesis y doctorandos, formas del nombre, sus identificadores ORCID, IdRef y OpenAlex, y sus perfiles en otros sitios (Google Scholar, Scopus, HAL…).
        [academictree] Mentores y estudiantes, el tipo de vínculo y el año en que terminó, para el árbol genealógico.
        [s2] Índice h, citas y número de artículos; los resúmenes que OpenAlex no tiene.
        [aps] El resumen de una charla que ninguna otra fuente tiene.
        [scholar] Índice h, índice i10 y citas; el puesto, la institución, la página web y los temas de investigación que da su perfil. Nunca el dominio del correo.
        [crossref] Las referencias de un artículo sin PDF legible y el DOI de una referencia, o de un artículo suyo que no lo tiene.
        [radar] Nombres e identificadores de OpenAlex.
        [items] Cómo escriben el nombre sus elementos, y las publicaciones que OpenAlex no tiene.
       *[me] Cualquier valor: va antes que todas las fuentes.
    }
# When Weavero asks it. The button names are Weavero's own.
weavero-people-ds-when =
    { $source ->
        [s2] Cuando pulsa Buscar en línea para este investigador, después de las demás fuentes; aquí, también Consultar Semantic Scholar o Buscar lo que falta. Nunca para varios investigadores a la vez.
        [aps] Solo cuando pulsa Buscar lo que falta.
        [scholar] Cuando usted da su perfil, o cuando una búsqueda en la que hizo clic lo encuentra a través de ORCID o Wikidata: una vez, para comprobar que es el suyo. Después, cuando pulsa Buscar en línea para este investigador; aquí, también Leer Google Scholar o Buscar lo que falta. Nunca para varios investigadores a la vez.
        [crossref] En Referencias, cuando pulsa Abrir en el navegador o Añadir en una referencia sin DOI ni enlace, u Obtener las referencias de Crossref. En la ventana Conexiones, cuando pulsa Obtener sus referencias o Buscar sus DOI.
        [zbmath] Cuando añade un investigador, o pulsa Volver a buscar en línea o Buscar lo que falta. No cuando crea la lista a partir de los autores que sigue.
        [inspire] Cuando añade un investigador, o pulsa Volver a buscar en línea o Buscar lo que falta. No cuando crea la lista a partir de los autores que sigue.
        [anr] Cuando añade un investigador, o pulsa Volver a buscar en línea o Buscar lo que falta. No cuando crea la lista a partir de los autores que sigue.
        [epmc] La lista: cuando añade un investigador, o pulsa Volver a buscar en línea o Buscar lo que falta. Los resúmenes: solo cuando pulsa Buscar lo que falta. No cuando crea la lista a partir de los autores que sigue.
        [academictree] Nunca en línea: Weavero lee un archivo de este ordenador.
        [radar] Cuando crea la lista a partir de los autores que sigue.
        [items] En cada búsqueda y cuando se muestra una lista de publicaciones. Nunca en línea.
        [me] Nunca.
        [ads] Solo con su propia clave. Una vez por cada artículo cuyos artículos citantes están a la vista, después de OpenAlex; en la ventana Conexiones, para las referencias que OpenAlex no tiene. Sus respuestas se guardan 30 días en este ordenador.
       *[other] Cuando añade un investigador, pulsa Volver a buscar en línea o Buscar lo que falta, o crea la lista a partir de los autores que sigue.
    }
# What is sent to it.
weavero-people-ds-sent =
    { $source ->
        [openalex] Su identificador de OpenAlex u ORCID iD; si no hay, el DOI del artículo desde el que se añadió, o su nombre. También su propia clave de OpenAlex, si ha puesto una.
        [orcid] Su ORCID iD.
        [thesesfr] Su identificador IdRef; si no hay, su nombre.
        [idref] Su identificador IdRef o su ORCID iD.
        [hal] Su ORCID iD.
        [epmc] Su ORCID iD; para los resúmenes, los números de esas publicaciones allí, 25 cada vez.
        [zbmath] Su ORCID iD, o su identificador zbMATH una vez que usted lo ha conservado.
        [inspire] Su ORCID iD, o su identificador INSPIRE una vez que usted lo ha conservado. La consulta nombra lo que quiere: no se pide ninguna dirección de correo.
        [anr] Su ORCID iD y su nombre, y después los números de los proyectos encontrados, a data.gouv.fr, el sitio de datos abiertos del Estado francés donde la ANR los publica.
        [wikidata] Su elemento de Wikidata u ORCID iD. Si Wikidata no responde, la misma pregunta va a su réplica, qlever.dev. La solicitud nombra a Weavero y su versión, como Wikidata pide a todo programa.
        [s2] Los DOI de hasta 100 de sus publicaciones y de las que no tienen resumen, y luego el identificador de autor encontrado. También su propia clave de Semantic Scholar, si ha puesto una.
        [aps] La dirección de cada charla, tal como la da OpenAlex, una por una.
        [scholar] La dirección de ese perfil. Solo se lee su primera página.
        [crossref] El texto de la referencia, hasta 500 caracteres. Para las referencias de un artículo: su DOI y luego hasta 200 DOI de esas referencias; para muchos artículos a la vez, sus DOI y luego los de sus referencias, hasta 100 en una solicitud. Para encontrar el DOI de un artículo suyo: su título, primer autor y año. También su dirección de correo electrónico, si ha dado una para Crossref en los ajustes.
        [ads] El DOI del artículo, o de los artículos que lo rodean en el mapa, y su propia clave de SciX (NASA ADS).
       *[other] Nada.
    }
# How sure its values are: Weavero's Confirmed and Suggested.
weavero-people-ds-trust =
    { $how ->
        [confirmed] Confirmado: la ficha es suya por su identificador, y sus valores se toman tal cual.
        [idref] Confirmado, pues la ficha es suya por su identificador: los identificadores. Sugerido, hasta que los conserve o los rechace: el año de nacimiento y el puesto.
        [chosen] Suyo: ninguna búsqueda lo cambia.
        [figures] Se muestra junto a las métricas de OpenAlex, nunca mezclado con ellas. Un resumen se muestra con el nombre de su fuente y nunca se añade a sus elementos.
        [talk] La página es la de la propia charla. El resumen se muestra con su fuente y nunca se añade a sus elementos.
        [works] Junto a las publicaciones de OpenAlex, cuyo título, año y revista se mantienen. Una publicación que OpenAlex no tiene se marca «No en OpenAlex». Un resumen se muestra con el nombre de su fuente y nunca se añade a sus elementos.
        [tree] Se muestra en el árbol genealógico, no se añade a los valores. Una persona se reconoce por su ORCID iD, por artículos en común con sus elementos o por un nombre completo que solo tiene una persona allí.
        [match] Se usa solo cuando coinciden la puntuación, el primer autor y el año.
       *[suggested] Sugerido: se muestra hasta que lo conserve o lo rechace.
    }
# Its limits.
weavero-people-ds-limits =
    { $source ->
        [openalex] Una persona puede tener varios perfiles, y un perfil puede contener artículos de otra. Weavero lee los datos y las subvenciones de hasta 3 perfiles, y hasta 5000 publicaciones de todos ellos, o las 600 más recientes de los 3 primeros cuando un clic busca a muchos investigadores. OpenAlex tiene un límite diario.
        [orcid] Solo lo que el investigador hizo público. No tiene campo para el director de tesis.
        [thesesfr] Solo tesis defendidas en Francia. No se consulta sin identificador IdRef u ORCID iD.
        [idref] Una solicitud cada 5 segundos como máximo, como pide. Al crear la lista solo se pide el identificador.
        [hal] No se consulta sin ORCID iD. Solo cuentan las fichas de autor que llevan ese mismo ORCID iD.
        [epmc] No se consulta sin un ORCID iD. Solo cuentan las publicaciones que llevan ese mismo iD, 1000 al principio y 5000 como máximo (Leer el resto). Un preprint se une a un artículo de la lista solo si el título es el mismo, hay un autor en común y los años concuerdan. Un clic pide 200 resúmenes como máximo.
        [zbmath] No se consulta sin ORCID iD ni un identificador zbMATH conservado por usted. Solo cuenta la ficha de autor que lleva ese mismo identificador. Un campo principal reúne al menos una décima parte de sus trabajos allí.
        [inspire] No se consulta sin ORCID iD ni un identificador INSPIRE conservado por usted. Solo cuenta la ficha de autor que lleva ese mismo identificador. Sus nombres abreviados de instituciones solo se usan si ninguna otra fuente nombra una, y sus puestos solo para quien no indica ninguno en ORCID.
        [anr] Solo figura quien dirige la parte de cada socio, no los equipos. Una ayuda con su ORCID iD se sugiere. Una que solo lleva su nombre se muestra aparte, y solo si algo más apunta a esta persona: el laboratorio de otra de sus ayudas, una de sus instituciones, un artículo suyo que la nombra, o un coautor que dirige otra parte. Las ayudas de France 2030 no se leen: ese archivo no tiene ORCID iD. La ANR actualiza sus datos cada mes; los proyectos de 2005–2009 ya no cambian.
        [wikidata] No se consulta sin elemento de Wikidata u ORCID iD. De una fecha de nacimiento solo se toma el año.
        [academictree] Solo las personas del archivo, a la fecha en que se hizo.
        [s2] El autor se elige por las publicaciones en común, no se busca por el nombre. Muchas editoriales no le dan resúmenes. Sin una clave propia rechaza la mayoría de las solicitudes: Buscar lo que falta lo consulta entonces en último lugar, sin insistir.
        [aps] Solo las charlas cuyo propio enlace en OpenAlex está en uno de estos dos sitios. Un resumen se conserva solo cuando el título de la página es el de la charla. Weavero espera entre dos páginas y se detiene cuando el sitio se niega.
        [scholar] Puede negarse y pedirle que demuestre que no es un robot. Weavero nunca busca allí a un investigador.
        [crossref] Una respuesta que no es segura no se usa.
       *[other] No se conocen.
    }
# Where else Weavero uses it.
weavero-people-ds-also =
    { $source ->
        [scholar] Referencias: cuando Crossref no tiene una respuesta segura, Abrir en el navegador abre una búsqueda de Google Scholar en su navegador. Weavero no la lee.
       *[openalex] Artículos que lo citan y Conexiones: el DOI del elemento, para listar los artículos que lo citan y que usted no tiene. Referencias: los DOI de los preprints que hay entre ellas, para encontrar su versión publicada. Ventana Conexiones: los DOI de sus artículos cuyas referencias Weavero no ha leído, los números que OpenAlex da a los artículos similares y, si elige ver los números de citas, los DOI de los artículos del mapa. Todo esto sin un clic solo mientras esté marcada «Preguntar automáticamente a OpenAlex qué artículos lo citan». Sugerencias, y las listas de una colección o de varios elementos: los DOI de esos artículos, solo cuando hace clic. Referencias: cuando pulsa Añadir y Crossref no tiene ninguna coincidencia, se envía el título de la referencia para buscar una versión en arXiv.
    }
# The licence of its data, or what its terms ask for.
weavero-people-ds-licence =
    { $source ->
        [orcid] ORCID pide que se le nombre como fuente, con un enlace.
        [s2] Sus condiciones piden nombrar a Semantic Scholar.
        [epmc] Los resúmenes y los textos siguen bajo los derechos de autor de sus editores o autores.
        [inspire] CC0 (dominio público) para la mayoría de sus datos. Sus condiciones prohíben descargar direcciones de correo; Weavero no pide ninguna.
        [openalex] CC0 (dominio público).
       *[wikidata] CC0 (dominio público).
    }
# The link to the source's own terms, after its licence ("FIZ Karlsruhe, CC BY-SA 4.0").
weavero-people-ds-terms = Condiciones de uso
# The Academic Family Tree's licence line when its file is not on this computer.
weavero-people-ds-noaft = Su archivo no está en este ordenador.
weavero-people-lt-mentors = Mentores
weavero-people-lt-trainees = Discípulos
weavero-people-lt-window-title = Árbol genealógico académico — { $name }
# The pane at the tree's left (people-lt-pane.ts, ltpane140; MJT 2026-12-22): its button's tooltip, its splitter's name for a
# screen reader, how many of the trainees listed are in Researchers. The page's Facts: the trainees not among the latest.
weavero-people-lt-pane-toggle =
    { $state ->
        [open] Ocultar los mentores y discípulos
       *[closed] Mostrar los mentores y discípulos
    }
weavero-people-lt-pane-split = Cambiar el ancho de la lista de mentores y discípulos
weavero-people-lt-in-list = { $count } en Investigadores
weavero-people-lt-earlier =
    { $count ->
        [one] +{ $count } anterior
       *[other] +{ $count } anteriores
    }
weavero-people-pubs-window-open = Mover a una nueva ventana
weavero-people-pubs-window-pane = Mover a una nueva ventana, con el panel del elemento
weavero-people-pubs-window-menu =
    .label = Mover a una nueva ventana
weavero-people-pubs-window-title = { $name } — Publicaciones
weavero-people-pubs-window-none = Abra la página de un investigador en la pestaña Investigadores: sus publicaciones aparecen aquí.
weavero-people-pubs-away = Las publicaciones están en su propia ventana.
weavero-people-pubs-show = Mostrar ventana
weavero-people-pubs-show-tip = Traer al frente la ventana de las publicaciones
weavero-people-pubs-back = Traer de vuelta
weavero-people-pubs-back-tip = Cerrar la ventana y volver a mostrar aquí las publicaciones
weavero-people-lt-chip-tree-tip = Mostrar a esta persona en el árbol genealógico
# The tabs of the page’s bottom pane (people-ptabs.ts, treetab140; MJT 2026-12-22): the switch’s name for a screen
# reader; the family tree’s own line, tooltips of Show Window and Bring Back; the tooltip of a "+N" that only counts.
weavero-people-ptabs-label =
    { $map ->
        [yes] Publicaciones, árbol genealógico, conexiones y subvenciones
       *[no] Publicaciones, árbol genealógico y subvenciones
    }
weavero-people-utabs-label = Resumen y notas
weavero-people-lt-away = El árbol genealógico está en su propia ventana.
weavero-people-lt-show-tip = Traer al frente la ventana del árbol genealógico
weavero-people-lt-back-tip = Cerrar la ventana y volver a mostrar aquí el árbol genealógico
# The Connections tab of a researcher's page (people-map.ts).
weavero-people-map-window-title = { $name } — Conexiones
weavero-people-map-away = Las conexiones están en su propia ventana.
weavero-people-map-show-tip = Traer al frente la ventana de las conexiones
weavero-people-map-back-tip = Cerrar la ventana y volver a mostrar aquí las conexiones
weavero-people-map-part =
    { $part ->
        [family] Mentores y discípulos
        [co] Coautores
        [with] Ha firmado con
        [color] Color
        [found] Encontrados
       *[left] Fuera del mapa
    }
weavero-people-map-papers =
    { $count ->
        [1] 1 artículo juntos
       *[other] { $count } artículos juntos
    }
weavero-people-map-nopaper = Ningún artículo juntos en este mapa
weavero-people-map-label =
    { $count ->
        [1] Las personas en torno a { $name }: 1 en el mapa
       *[other] Las personas en torno a { $name }: { $count } en el mapa
    }
weavero-people-map-none = Nadie que mostrar con estas opciones
weavero-people-map-group-tip =
    { $count ->
        [1] 1 persona
       *[other] { $count } personas que firman juntas
    }
weavero-people-map-group-links =
    { $here ->
        [0] { $count ->
            [1] Su único enlace en el mapa no está en «{ $group }»
           *[other] Ninguno de sus { $count } enlaces en el mapa está en «{ $group }»
        }
        [1] 1 de sus { $count } enlaces en el mapa está en «{ $group }»
       *[other] { $here } de sus { $count } enlaces en el mapa están en «{ $group }»
    }
weavero-people-map-rel =
    { $rel ->
        [mentor] Mentor de { $name }
       *[student] Discípulo de { $name }
    }
weavero-people-map-folded =
    { $rel ->
        [same] Otros discípulos de { $name }: { $count }
       *[student] Más discípulos de { $name }: { $count }
    }
weavero-people-map-co =
    { $count ->
        [1] 1 coautor
       *[other] { $count } coautores
    }
weavero-people-map-act =
    { $act ->
        [page] Abrir página del investigador
        [center] Poner en el centro
        [add] Añadir a Investigadores
        [seed] Añadir a los puntos de partida
        [unseed] Quitar de los puntos de partida
        [read] Buscar en línea
        [cancel] Cancelar
       *[copy] Copiar nombre
    }
weavero-people-map-show-papers =
    { $count ->
        [1] Mostrar el artículo que firmaron juntos
       *[other] Mostrar los { $count } artículos que firmaron juntos
    }
weavero-people-map-show =
    { $count ->
        [1] Mostrarlo
       *[other] Mostrarlos
    }
weavero-people-map-years =
    { $n ->
        [0] Todos los años
       *[other] Últimos { $n } años
    }
weavero-people-map-search =
    { $count ->
        [1] Buscar en 1 persona…
       *[other] Buscar entre { $count } personas…
    }
weavero-people-map-tile =
    { $kind ->
        [kept] Entre mis investigadores: { $count }
       *[ring] No están entre mis investigadores: { $count }
    }
weavero-people-map-tile-hint =
    { $on ->
        [yes] Haga clic para volver a mostrar a todos
       *[no] Haga clic para mostrar solo a estos
    }
weavero-people-map-of =
    { $how ->
        [part] { $shown } de { $total }
       *[all] { $total }
    }
weavero-people-map-more = Mostrar { $count } más
weavero-people-map-cursor-tip =
    { $start ->
        [person] Muestra más o menos coautores, los más próximos primero. La familia siempre está. La búsqueda encuentra a los demás.
        [several] Muestra más o menos personas alrededor de los puntos de partida, por turnos para cada uno. Estos y sus familias siempre están. La búsqueda encuentra a los demás.
       *[whole] Muestra más o menos personas. Sus investigadores siempre están. La búsqueda encuentra a los demás.
    }
weavero-people-map-left =
    { $count ->
        [1] 1 persona no está: solo se conocen iniciales que corresponden a varias.
       *[other] { $count } personas no están: solo se conocen iniciales que corresponden a varias.
    }
weavero-people-map-left-show =
    { $open ->
        [yes] Ocultar sus nombres
       *[no] Mostrar sus nombres
    }
weavero-people-map-nofamily = No se conoce ningún mentor ni discípulo de { $name }: solo coautores.
weavero-people-map-legend =
    { $what ->
        [pill] más discípulos, sin dibujar
        [near] más cerca = más artículos juntos, sobre todo con pocos autores
        [groups] los vecinos firman juntos; palabras = el tema de sus artículos
        [point] Señale a una persona: sus mentores, sus discípulos y quién firma con ella.
        [size] artículos juntos
        [kept] entre mis investigadores
        [team] más cerca = firman juntos
        [mesh] línea más gruesa = más artículos juntos
        [library] artículos en mis bibliotecas
        [onelib] artículos en «{ $name }»
        [seed] punto de partida del mapa
       *[ring] no está entre mis investigadores
    }
weavero-people-map-line =
    { $what ->
        [mentors]
            { $count ->
                [0] ningún mentor conocido
                [1] 1 mentor
               *[other] { $count } mentores
            }
        [students]
            { $count ->
                [0] ningún discípulo conocido
                [1] 1 discípulo
               *[other] { $count } discípulos
            }
        [with]
            { $count ->
                [0] nadie firma con esta persona
                [1] 1 firma con esta persona
               *[other] { $count } firman con esta persona
            }
        [kin] del mentor al discípulo
       *[signed] han firmado juntos
    }
weavero-people-map-line-of = { $name }, en este mapa:
weavero-people-map-word =
    { $rel ->
        [mentor] mentor
        [student] discípulo
        [mentorof] mentor de { $name }
       *[studentof] discípulo de { $name }
    }
weavero-people-map-onmap = { $count } en el mapa
weavero-people-map-start =
    { $what ->
        [whole] Toda la biblioteca
        [several] { $count } investigadores
        [tip] De qué parte el mapa
       *[add] Añadir un investigador…
    }
weavero-people-map-full = Un mapa parte como máximo de { $count } investigadores: quite uno para añadir otro.
weavero-people-map-n =
    { $what ->
        [papers]
            { $count ->
                [1] 1 artículo
               *[other] { $count } artículos
            }
        [library]
            { $count ->
                [1] 1 artículo en sus bibliotecas
               *[other] { $count } artículos en sus bibliotecas
            }
        [onelib]
            { $count ->
                [1] 1 artículo en «{ $name }»
               *[other] { $count } artículos en «{ $name }»
            }
       *[with]
            { $count ->
                [1] 1 artículo junto con { $name }
               *[other] { $count } artículos junto con { $name }
            }
    }
weavero-people-map-heading =
    { $part ->
        [seeds] Puntos de partida
        [several] Firma con varios puntos de partida
        [with] Con { $name }
        [family] Familia de { $name }
        [beside] Firma con alguien de una familia
        [alone] Sin vínculo con una familia
       *[all] En el mapa
    }
weavero-people-map-weaker =
    { $count ->
        [1] 1 vínculo más débil no está dibujado.
       *[other] { $count } vínculos más débiles no están dibujados.
    }
weavero-people-map-unread = Las publicaciones de { $name } nunca se han leído: aquí solo están los artículos de sus bibliotecas.
weavero-people-map-label-all =
    { $count ->
        [1] Las personas de { $name }: 1 en el mapa
       *[other] Las personas de { $name }: { $count } en el mapa
    }
weavero-people-map-open =
    { $what ->
        [whole] Mostrar las personas de sus bibliotecas y sus vínculos
        [person] Mostrar las personas en torno a { $name }
       *[several] Mostrar las personas en torno a los { $count } investigadores elegidos
    }
weavero-people-note-window-title = Notas - { $name }
weavero-people-note-away = La nota está en su propia ventana.
weavero-people-note-show-tip = Traer al frente la ventana de la nota
weavero-people-note-back-tip = Cerrar la ventana y volver a mostrar aquí la nota
weavero-people-lt-more-tree-tip = Mostrar el árbol genealógico
# Researchers: the strip above the items list (peoplenet, 2026-11-25).
weavero-people-strip-label = Investigadores que nombra su búsqueda
weavero-people-strip-counts =
    { $here ->
        [one] { $here } elemento aquí
        [many] { $here } elementos aquí
       *[other] { $here } elementos aquí
    } · { $shown } en estos resultados
weavero-people-strip-only = Solo los suyos
weavero-people-strip-only-tip = Mostrar solo los elementos con el autor { $form } (filtro Autores de Weavero)
weavero-people-strip-close = Ocultar para esta búsqueda
weavero-people-strip-open-tip = Abrir en Investigadores
## Citas de mis trabajos (citing.ts).
weavero-citing-sec = Artículos que le citan
weavero-citing-count = { $count } · { $new } { $new ->
        [one] nuevo
       *[other] nuevos
    }
weavero-citing-asof = según los PDF de sus bibliotecas
weavero-citing-new-tip = { $count ->
        [one] { $count } artículo nuevo que le cita
       *[other] { $count } artículos nuevos que le citan
    }
weavero-citing-counted = { $counted } contados como sus artículos, de { $total }
weavero-citing-refresh-hint = Actualice para aplicar los tipos por defecto
weavero-citing-out = no contado
weavero-citing-out-tip = Usted indicó que este artículo no es suyo. Para volver a contarlo, haga clic derecho en él y elija «Contar como mi artículo»
weavero-citing-menu-count =
    .label = Contar como mi artículo
weavero-citing-menu-uncount =
    .label = No es mi artículo
weavero-citing-menu-count-many =
    .label = { $count ->
        [1] Contar como mi artículo ({ $count })
       *[other] Contar como mis artículos ({ $count })
    }
weavero-citing-menu-uncount-many =
    .label = { $count ->
        [1] No es mi artículo ({ $count })
       *[other] No son mis artículos ({ $count })
    }
weavero-citing-empty = { $state ->
        [off] Active «Artículos que lo citan» en Ajustes para ver los artículos que citan sus artículos.
        [reading] «Artículos que lo citan» está leyendo los PDF de sus bibliotecas por primera vez…
        [nocounted] Ninguno de sus artículos está aún en sus bibliotecas.
        [nomatch] Ningún artículo que le cita coincide.
       *[none] Ningún artículo de sus bibliotecas cita aún sus artículos.
    }
weavero-citing-sort = { $sort ->
        [old] Más antiguos primero
        [seen] Vistos recientemente
        [title] Título
       *[new] Más recientes primero
    }
weavero-citing-sort-tip = Ordenar los artículos que le citan
weavero-citing-funnel-tip = Filtrar los artículos que le citan
weavero-citing-filter = { $filter ->
        [new] Nuevos
        [self] Autocitas
        [type] Tipo
       *[since] Publicados en los últimos
    }
weavero-citing-since = { $days ->
        [30] 30 días
        [90] 90 días
       *[365] 12 meses
    }
weavero-citing-seen = { $seen ->
        [true] Marcar como no visto
       *[false] Marcar como visto
    }
weavero-citing-mark-all =
    .label = Marcar todo como visto
weavero-citing-held = { $why ->
        [newer] Lo que marcó aquí como visto lo guardó una versión más reciente de Weavero, así que no se puede marcar nada: actualice Weavero.
       *[unreadable] No se pudo leer del disco lo que marcó aquí como visto, así que por ahora no se puede marcar nada.
    }
weavero-citing-self = autocita
weavero-citing-cites = cita: { $titles }
weavero-citing-you = Usted · { $name }
weavero-citing-undated = Sin fecha

## Row 1's Bookmarks Toolbar, layout D (left-pins.ts)
weavero-bm-toolbar-folder = Barra de marcadores
weavero-bm-pin-to-toolbar =
    .label = Fijar en la barra
weavero-bm-remove-from-toolbar =
    .label = Quitar de la barra
weavero-lt-menu-restore-default-bookmarks =
    .label = Restaurar marcadores predeterminados
weavero-lt-menu-bookmarks-toolbar =
    .label = Barra de marcadores
weavero-lt-menu-researchers-button =
    .label = Botón Investigadores
weavero-pref-bm-toolbar-shown =
    .label = Barra de marcadores en la parte superior del panel de colecciones
weavero-pref-bm-toolbar-shown-desc = En «Botón y sección»: marcadores fijados y saltos a bibliotecas.

## Typed relations (relations.ts): the Related section's group headings, the row menu, Add Relation
weavero-tr-part-of = Parte de
weavero-tr-contains = Contiene
weavero-tr-related = Relacionado
weavero-tr-pages = págs. { $pages }
weavero-tr-inferred = deducido
weavero-tr-inferred-tip = { $by ->
        [isbn] Deducido del ISBN compartido; clic derecho para confirmar o rechazar.
       *[title] Deducido del título del libro; clic derecho para confirmar o rechazar.
    }
weavero-tr-menu-confirm =
    .label = Confirmar tipo
weavero-tr-menu-reject =
    .label = Rechazar tipo
weavero-tr-menu-set-type =
    .label = Establecer tipo
weavero-tr-menu-remove-type =
    .label = Quitar tipo
weavero-tr-menu-type-part-of =
    .label = Parte de
weavero-tr-menu-type-contains =
    .label = Contiene
weavero-tr-menu-type-related =
    .label = Relacionado
weavero-tr-menu-add-relation =
    .label = Añadir relación
weavero-tr-menu-add-part-of =
    .label = Parte de…
weavero-tr-menu-add-contains =
    .label = Contiene…
weavero-tr-read-only-tip = Los tipos no se pueden cambiar en esta biblioteca.
weavero-tr-store-read-only-tip = No se pudieron leer las relaciones tipificadas del disco; no se cambia nada en esta sesión.
weavero-tr-cycle = «{ $part }» no puede ser parte de «{ $whole }», que ya es parte de él.

# ---- Updates: the beta channel (modules/updates.ts, MJT 2026-12-09) ----------
weavero-pref-updates-title = Actualizaciones
weavero-pref-updates-desc = Actualizaciones por Zotero; aquí también las betas. <a data-l10n-name="guide-link">Más información</a>
weavero-pref-updates-beta =
    .label = Recibir versiones beta
weavero-pref-updates-beta-desc = Lo nuevo primero; una beta puede cambiar o fallar.
weavero-pref-updates-check = Comprobar ahora
weavero-pref-updates-feedback-title = Comentarios sobre una beta
weavero-pref-updates-report = Informar de un problema de la beta en GitHub
weavero-pref-updates-report-desc = Abre una incidencia de GitHub con su beta; requiere cuenta de GitHub.
weavero-pref-updates-never = Tiene Weavero { $version }. Weavero aún no ha buscado actualizaciones.
weavero-pref-updates-uptodate = Weavero { $version } está al día. Última comprobación: { $date }.
weavero-pref-updates-checking = Buscando actualizaciones…
weavero-pref-updates-latest-beta = Tiene la última beta, { $version }. Weavero vuelve a comprobar cada hora.
weavero-pref-updates-beta-available = La beta { $version } está disponible. Zotero está configurado para no actualizar Weavero por sí solo, así que le espera a usted.
weavero-pref-updates-release-available = Weavero { $version } está disponible. Zotero está configurado para no actualizar Weavero por sí solo, así que le espera a usted.
weavero-pref-updates-installing = Instalando Weavero { $version }…
weavero-pref-updates-install-failed = No se pudo instalar Weavero { $version }. Compruebe su conexión a Internet e inténtelo de nuevo.
weavero-pref-updates-off-on-beta = Las betas están desactivadas. Conserva { $version } hasta que salga una versión más reciente, y luego solo recibe versiones estables; Weavero nunca vuelve a una versión anterior.
weavero-pref-updates-failed = No se pudieron comprobar las actualizaciones (sin conexión con GitHub). Weavero lo intentará de nuevo dentro de una hora.
weavero-pref-updates-test-build = Esta es una versión de prueba, { $version }: Weavero nunca la reemplaza por sí solo, y las betas están desactivadas mientras esté instalada.
weavero-pref-updates-test-release = Ha salido Weavero { $version }.
weavero-updates-ask-title = ¿Recibir las versiones beta de Weavero?
weavero-updates-ask-body = Weavero instalará cada nueva beta en menos de una hora, igual que Zotero actualiza Weavero por usted.

    Una beta no está terminada: una función aún puede cambiar antes de la versión estable, y algo puede fallar. { $backups ->
        [on] Weavero hace una copia de sus datos cada día y antes de cada actualización, así que puede volver atrás.
       *[off] Active primero «Hacer copias automáticamente» en Ajustes → Weavero → Copias de seguridad, para poder volver atrás si algo falla.
    }

    Sus comentarios son muy útiles: deciden qué entra en la versión estable. Díganos qué funciona y qué falla en una incidencia de GitHub que indique que usa una beta: «Informar de un problema de la beta en GitHub», en Ajustes → Weavero → Actualizaciones, abre una con su versión ya indicada.

    Para dejarlo, desmarque «Recibir versiones beta»: conserva la beta hasta la próxima versión estable, y luego solo recibe versiones estables. Para volver a una versión anterior, desmárquelo primero, desactive las actualizaciones automáticas de Weavero en Herramientas → Extensiones y luego instale la versión anterior: si no, la beta se vuelve a instalar sola.
weavero-updates-ask-ok = Recibir betas
weavero-updates-updated-title = Weavero actualizado a { $version }
weavero-updates-updated-beta = Hay una nueva beta instalada. Díganos qué funciona y qué falla: sus comentarios deciden qué entra en la versión estable.
weavero-updates-updated-release = La beta que probó es ahora la versión estable. Gracias por sus comentarios.
weavero-updates-whats-new = Novedades
weavero-updates-report = Informar de un problema de la beta
weavero-updates-done = Hecho
weavero-updates-later = Recordármelo más tarde
weavero-updates-install = Instalar
weavero-updates-install-version = Instalar Weavero { $version }
weavero-updates-beta-available-title = La beta { $version } está disponible
weavero-updates-release-out-title = Ha salido Weavero { $version }
weavero-updates-test-build = Usa una versión de prueba, { $version }. Weavero nunca reemplaza una versión de prueba por sí solo.
weavero-updates-offer-manual = Zotero está configurado para no actualizar Weavero por sí solo, así que la actualización le espera a usted.

## G5 Settings (2026-12-09): the five groups, their sub-headings, the ten new feature
## switches, the info button and its first popup (Default Attachment).
weavero-pref-intro-g5 = La casilla activa el grupo; su flecha muestra sus funciones.
weavero-pref-g5-reading =
    .label = Lectura
weavero-pref-g5-reading-desc = El lector, su esquema y sus anotaciones; las notas.
weavero-pref-g5-linksfiles =
    .label = Enlaces y archivos
weavero-pref-g5-linksfiles-desc = Enlaces clicables, relacionados, enlaces a elementos, archivos, adjuntos.
weavero-pref-g5-literature =
    .label = Literatura
weavero-pref-g5-literature-desc = Referencias y citas; Conexiones y sugerencias; canales e investigadores.
weavero-pref-g5-library =
    .label = Biblioteca
weavero-pref-g5-library-desc = Elementos, duplicados, panel de colecciones y del elemento, marcadores.
weavero-pref-g5-tabswin =
    .label = Pestañas y ventanas
weavero-pref-g5-tabswin-desc = Grupos de pestañas, vista dividida, sesiones, ventanas, barras de título.
weavero-pref-g11-notes = Notas
weavero-pref-g11-links = Enlaces clicables
weavero-pref-g11-related = Elementos relacionados y enlaces a elementos
weavero-pref-g11-files = Archivos y adjuntos
weavero-pref-g11-bookmarks = Marcadores
weavero-pref-g11-annreader = Anotaciones en el lector
weavero-pref-g11-annpane = Panel de anotaciones
weavero-pref-g11-outline = Esquema del lector
weavero-pref-g11-readerkeys = Teclas del lector y deshacer
weavero-pref-g11-linknav = Navegación y vistas previas de enlaces
weavero-pref-g11-copylinks = Copiar enlaces
weavero-pref-g11-references = Referencias
weavero-pref-g11-citedby = Artículos que lo citan
weavero-pref-g11-connections = Conexiones y sugerencias
weavero-pref-g11-sdtdata = Datos de estructura
weavero-pref-g11-feeds = Canales
weavero-pref-g11-researchers = Investigadores
weavero-pref-g11-peoplenames = Nombres de investigadores
weavero-pref-g11-sources = Fuentes de datos
weavero-pref-g11-itemslist = Lista de elementos
weavero-pref-g11-filters = Filtros
weavero-pref-g11-columns = Columnas
weavero-pref-g11-merge = Fusión de duplicados
weavero-pref-g11-panelayout = Disposición de los paneles
weavero-pref-g11-colltree = Árbol de colecciones
weavero-pref-g11-bmlayouts = Disposiciones de marcadores
weavero-pref-g11-tabsmenu = Menú de pestañas
weavero-pref-g11-tabbar = Barra de pestañas
weavero-pref-g11-splitsessions = Vista dividida y sesiones
weavero-pref-g11-taskbar = Barra de tareas
weavero-pref-g11-wintitles = Títulos de ventana
weavero-pref-g11-mainwin = Varias ventanas principales
weavero-pref-sw-commentLinks =
    .label = Enlaces clicables y markdown en los comentarios de las anotaciones
weavero-pref-sw-expandScroll =
    .label = Al expandir una fila cerca del final de la lista, desplazarse para mostrar sus subordinados
weavero-pref-sw-hiddenCollections =
    .label = Ocultar colecciones, búsquedas guardadas, grupos y canales en cada ventana
weavero-pref-sw-readerCtrlF =
    .label = Ctrl+F en una pestaña del lector
weavero-pref-sw-outlineOptions =
    .label = Números de página, tamaño del texto y atajos de teclado del esquema
weavero-pref-sw-titleLines =
    .label = Títulos en varias líneas
weavero-pref-sw-itemsTreeColumns =
    .label = Columnas de la lista de elementos: Anotaciones, Etiquetas, Relacionado, Retroenlaces, Enlaces a elementos, Enlaces externos
weavero-pref-sw-bookmarksLayouts =
    .label = Disposiciones de marcadores en el panel de colecciones
weavero-pref-sw-windowIdentity =
    .label = Distinguir las ventanas: iconos y botones de la barra de tareas, signos en el título, nombre de la ventana en el título
weavero-pref-sw-tabsMenu =
    .label = Menú de pestañas: agrupación por biblioteca, filtro por biblioteca, embudo, interruptores del engranaje
weavero-pref-info-button = Qué hace esto
weavero-pref-info-defatt = Doble clic: su elección, una etiqueta sincronizada.
weavero-pref-info-more = Más en la guía →
weavero-dialog-learn-more = Más información

## Add to My Library (add-missing.ts).
# The entry and the button; $target is a library or collection name.
weavero-addmiss-entry =
    .label = Añadir a “{ $target }”
# The submenu of the libraries and collections in the right-click menu of a row whose paper is in none of your libraries (row-menu.ts).
weavero-row-add-to =
    .label = Añadir a
weavero-addmiss-panel = Añadir a Zotero
weavero-addmiss-saving-to = Guardando en
weavero-addmiss-saved-to = Guardado en
weavero-addmiss-already-in = Ya está en
weavero-addmiss-target-tip =
    .title = Elegir dónde se guarda el artículo
# The button beside the place, the tree of libraries and collections it unfolds, and its filter: the Zotero Connector's words.
weavero-addmiss-tree-show = Ver detalles
weavero-addmiss-tree-hide = Ocultar detalles
weavero-addmiss-tree-filter = Filtrar colecciones
weavero-addmiss-tree = Selector de colección de destino
# $kind is DOI, arXiv, ISBN or PMID; $id the identifier.
weavero-addmiss-looking-up = Buscando { $kind } { $id }…
weavero-addmiss-finding = Buscando en Crossref…
weavero-addmiss-pub-line = Versión publicada del preprint citado aquí
weavero-addmiss-pub-instead = Añadir el preprint en su lugar
weavero-addmiss-pub-kept = La versión publicada permanece en su biblioteca.
weavero-addmiss-entry-pub =
    .label = Añadir la versión publicada a “{ $target }”
weavero-addmiss-entry-cited =
    .label = Añadir el preprint a “{ $target }”
weavero-addmiss-batch-pub = { $count } en la versión publicada
weavero-addmiss-nomatch = No se encontró ninguna coincidencia en Crossref
weavero-addmiss-ax-finding = No está en Crossref, buscando una versión en arXiv…
weavero-addmiss-ax = No se encontró ninguna coincidencia en Crossref. Versión de arXiv: «{ $title }», { $by }
weavero-addmiss-ax-add = Añadir la versión de arXiv
weavero-addmiss-crossref-down = { $who } no respondió: no se añadió nada
weavero-addmiss-cr-slow = { $who } está lento, seguimos esperando…
weavero-addmiss-cr-wait = { $who } pide esperar: se volverá a intentar en breve…
weavero-addmiss-cr-again = { $who } no respondió: se volverá a intentar en breve…
weavero-addmiss-cr-refused = { $who } rechazó la solicitud por ahora: no se añadió nada
weavero-addmiss-cr-until = { $who } pide esperar hasta esta hora: { $time }. No se añadió nada
weavero-addmiss-cr-rest = Sin consultar: { $who } no respondía
weavero-addmiss-cancelled = Cancelado: no se añadió
weavero-addmiss-again = Reintentar
weavero-addmiss-batch-cancelled =
    { $count ->
        [one] { $count } cancelado
       *[other] { $count } cancelados
    }
weavero-addmiss-batch-nomatch = { $count ->
        [one] { $count } no encontrado en Crossref
       *[other] { $count } no encontrados en Crossref
    }
weavero-addmiss-notfound = Zotero no puede encontrar un registro para { $kind } { $id }.
weavero-addmiss-other = El DOI impreso es de otro artículo, «{ $title }»: no se añadió nada
weavero-addmiss-other-arxiv = El número de arXiv impreso es de otro artículo, «{ $title }»: no se añadió nada
weavero-addmiss-like = Ya está en esta biblioteca sin DOI, «{ $title }»: no se añadió nada
weavero-addmiss-like-maybe = Podría ser «{ $title }», en esta biblioteca sin DOI: no se añadió nada
weavero-addmiss-maybe = Quizás sea otro artículo: «{ $paper }». No se añadió nada
weavero-addmiss-like-show = Mostrarlo
weavero-addmiss-like-anyway = Añadir de todos modos
weavero-addmiss-batch-asked = { $count } por decidir
weavero-addmiss-failed = Zotero no pudo guardar { $kind } { $id }.
weavero-people-ip-early = Zotero aún no ha terminado de iniciarse; esta entrada todavía no se puede mostrar en su estilo de cita.
weavero-addmiss-early = Zotero aún no ha terminado de iniciarse y todavía no puede buscar artículos: no se añadió nada
weavero-addmiss-dup-note = Este artículo ya está en esta biblioteca: no se añadió nada.
weavero-addmiss-dup-kept = Ya está en esta biblioteca, así que no se ha movido: la copia recién guardada se queda en «{ $first }».
weavero-addmiss-not-moved = No se ha podido mover a «{ $target }»: el artículo sigue en «{ $place }».
weavero-addmiss-tags = Etiquetas
weavero-addmiss-done = Hecho
# The PDF after an Add (addpdf140): Zotero's own Find Full Text words where it has them (zotero.properties
# findPDF.*; these are the fallbacks), the browser button, and the fold of the browser's copy into the item.
weavero-addmiss-pdf-looking = Búsqueda de archivos disponibles…
weavero-addmiss-pdf-attached = PDF adjuntado
weavero-addmiss-pdf-none = No se ha encontrado ningún archivo
weavero-addmiss-pdf-browser = Obtener el PDF en el navegador
weavero-addmiss-pdf-connector = Guárdelo allí con Zotero Connector: Weavero le ofrece después fusionar esa copia con este elemento.
weavero-addmiss-twice = Este artículo está ahora dos veces en su biblioteca
weavero-addmiss-twice-merge = Fusionar
weavero-addmiss-twice-keep = Conservar ambos
weavero-addmiss-twice-no = No se ha fusionado nada: los dos elementos han cambiado entretanto.
weavero-addmiss-twice-wait = Aún no se ha fusionado nada: todavía se está guardando un archivo en la copia. Se le preguntará de nuevo.
weavero-addmiss-fold = Fusionado con la copia guardada desde su navegador
weavero-addmiss-fold-undo = Deshacer
weavero-addmiss-fold-undone = Deshecho: los dos elementos vuelven a estar separados.
weavero-addmiss-fold-gone = Esta fusión ya no se puede deshacer desde aquí.
weavero-addmiss-entry-many =
    .label = Añadir { $count } a “{ $target }”
weavero-addmiss-batch-progress = { $done } de { $total }…
weavero-addmiss-batch-added = { $count ->
        [one] { $count } añadido
       *[other] { $count } añadidos
    }
weavero-addmiss-batch-already = { $count } ya en esta biblioteca
weavero-addmiss-batch-failed = { $count ->
        [one] { $count } fallido
       *[other] { $count } fallidos
    }
weavero-addmiss-batch-skipped = { $count ->
        [one] { $count } omitido: datos insuficientes para buscar
       *[other] { $count } omitidos: datos insuficientes para buscar
    }

# The tooltip of a splitter of the Researchers tab (lib/split-handle.ts; MJT 2026-12-20 22:53, "It should be more
# clear which lines can be moved to resize the panes"). $dbl: reset (a double-click puts the default back), collapse
# (it collapses the pane), none.
weavero-split-tip =
    { $dbl ->
        [reset] Arrastre para cambiar el tamaño · doble clic para restablecer
        [collapse] Arrastre para cambiar el tamaño · doble clic para contraer
        [expand] Arrastre para cambiar el tamaño · doble clic para expandir
       *[none] Arrastre para cambiar el tamaño
    }

weavero-conn-window-title = Conexiones
weavero-conn-menu-show =
    .label = Mostrar las conexiones
weavero-conn-kind =
    { $kind ->
        [references] Referencias
        [citing] Artículos que lo citan
        [links] Enlaces a elementos
       *[backlinks] Retroenlaces
    }
weavero-conn-map-label = Mapa de { $name }: { $lists }
weavero-conn-source-off-tip = Solo se muestran los artículos encontrados en sus PDF: OpenAlex está desactivado en los ajustes de Weavero.
weavero-conn-more = { $count } más…
weavero-conn-tip-unsure =
    { $kind ->
        [references] Varias obras de sus bibliotecas encajan con esta referencia: la correspondencia no es segura.
       *[citing] Varias obras de sus bibliotecas encajan con la cita: no es seguro que este artículo cite el elemento.
    }
weavero-conn-state =
    { $state ->
        [reading] Leyendo…
        [failed] { $kind ->
            [references] No se pudo leer la lista de referencias
            [citing] OpenAlex no ha respondido
           *[other] No se pudo leer
        }
        [offer] { $kind ->
            [references] No se encontró ninguna lista de referencias
           *[other] No se ha preguntado a OpenAlex
        }
       *[none] { $kind ->
            [references] No se encontraron referencias
           *[other] No se encontró nada
        }
    }
weavero-conn-map = Mapa
weavero-conn-cursor =
    Mostrar { $shown } de { $total } { $what ->
        [people] personas
        [coauthors] otros coautores
        [missing] obras que no están en mis bibliotecas
        [suggested] sugerencias
       *[papers] artículos
    }
weavero-conn-cursor-short = { $shown } de { $total }
weavero-conn-cursor-all =
    { $what ->
        [people] { $total ->
            [one] { $total } persona
           *[other] Las { $total } personas
        }
        [coauthors] { $total ->
            [one] { $total } coautor más
           *[other] Los otros { $total } coautores
        }
        [missing] { $total ->
            [one] { $total } obra que no está en mis bibliotecas
           *[other] Las { $total } obras que no están en mis bibliotecas
        }
        [suggested] { $total ->
            [one] { $total } sugerencia
           *[other] Las { $total } sugerencias
        }
       *[papers] { $total ->
            [one] { $total } artículo
           *[other] Los { $total } artículos
        }
    }
weavero-conn-cursor-apart = Los artículos cuyas referencias no se conocen aparecen con los que los citan y también se cuentan.
weavero-conn-nearest-tip = Muestra más o menos artículos: primero los vinculados directamente, después los más conectados. Los demás están en la lista.
weavero-conn-nearest-tip-missing = Muestra más o menos obras que no están en sus bibliotecas: primero las vinculadas directamente, después las más conectadas. Las demás están en la lista. Los puntos pálidos son algunos artículos de sus bibliotecas, para orientarse.
weavero-conn-cursor-direct = , { $count } vinculados directamente sin dibujar
weavero-conn-direct-tip =
    { $count ->
        [one] { $count } artículo vinculado directamente no está dibujado: su vínculo es débil, y como máximo 1 punto de cada 4 se reserva para artículos así.
       *[other] { $count } artículos vinculados directamente no están dibujados: sus vínculos son débiles, y como máximo 1 punto de cada 4 se reserva para artículos así.
    }
weavero-conn-sight = , { $count } a la vista
weavero-conn-pale-tip = Los puntos pálidos son algunos artículos de sus bibliotecas, para orientarse.
weavero-conn-view =
    { $view ->
        [matters] Lo que más importa aquí
        [time] A lo largo del tiempo
        [missing] Lo que me falta
       *[worked] Lo que he trabajado
    }
weavero-conn-view-asks =
    { $view ->
        [matters] ¿Qué artículos son los más cercanos a este, y de qué tema?
        [time] ¿Qué vino primero, y qué salió de ello?
        [missing] ¿Qué obras citan mis artículos y no tengo?
       *[worked] ¿Qué he leído a fondo, y qué hay cerca sin leer?
    }
weavero-conn-view-lacks =
    { $view ->
        [matters] Un artículo nuevo queda lejos: todavía pocos lo citan.
        [time] No se muestra: cuán conectado está un artículo.
        [missing] No se muestra: las obras citadas por menos de 3 de sus artículos, salvo si este artículo está vinculado a ellas.
       *[worked] No se muestra: lo que leyó sin dejar una nota ni una anotación.
    }
weavero-conn-view-own = Elección propia
# Under the views, in one line: what the chosen one shows and where the eye lands. “my” is the user, as in the names of the views.
weavero-conn-view-line =
    { $view ->
        [matters] Cerca del centro = muy vinculado; grande = citado por muchos de mis artículos
        [time] De izquierda a derecha = los años; grande = citado por muchos de mis artículos
        [missing] Anillos = obras que no tengo; grande = citado por muchos de mis artículos
        [worked] De los artículos más cercanos: grande = muchas de mis notas y anotaciones, tenue = ninguna
       *[own] Mi propia elección de tamaño, distancia y posición
    }
weavero-conn-legend =
    { $row ->
        [size] Tamaño
        [color] Color
        [distance] Distancia
        [position] Posición
        [edge] Borde
       *[lines] Líneas
    }
weavero-conn-legend-show = Leyenda
weavero-conn-display = Visualización
weavero-conn-display-tip = Elegir qué significan el tamaño, la distancia y la posición de los puntos
weavero-conn-size-said =
    { $size ->
        [cited] citado por mis artículos
        [total] citado en total (OpenAlex)
        [shown] vinculado a artículos mostrados
        [notes] mis notas y anotaciones
       *[same] el tamaño no significa nada
    }
weavero-conn-size =
    { $size ->
        [cited] Citado por mis artículos
        [total] Citado en total (OpenAlex)
        [shown] Vinculado a cuántos artículos mostrados
        [notes] Mis notas y anotaciones
       *[same] Todos iguales
    }
weavero-conn-size-tip =
    { $size ->
        [cited] Cuántos artículos de sus bibliotecas lo citan. No puede mostrar cuánto lo citan los demás.
        [total] Cuántas veces lo citan todos los artículos, según OpenAlex. Los artículos antiguos tienen más. No se conoce sin DOI. Cada número se conserva 30 días; su fecha se muestra en el artículo.
        [shown] Citas en ambos sentidos con los artículos que hay ahora en el mapa. Cambia con el control deslizante.
        [notes] Sus notas y anotaciones de PDF. No puede mostrar lo que leyó sin dejar rastro.
       *[same] Todos los puntos del mismo tamaño.
    }
weavero-conn-dist =
    { $dist ->
        [ways] Todos los caminos al centro
        [years] Años de diferencia
       *[none] Ninguna
    }
weavero-conn-dist-said =
    { $dist ->
        [ways] más cerca = vinculado por más artículos, en menos pasos
        [years] más cerca = publicado en fechas más próximas
       *[none] la distancia no significa nada
    }
weavero-conn-dist-tip =
    { $dist ->
        [ways] Cuenta toda cadena de 1, 2 o 3 citas hasta el centro. Las más cortas cuentan más; una cadena que pasa por un artículo vinculado a todo cuenta menos. Un artículo nuevo queda lejos.
        [years] No puede mostrar si dos artículos están conectados.
       *[none] Solo habla la posición: los grupos toman el espacio que necesitan.
    }
weavero-conn-pos =
    { $pos ->
        [linked] Artículos vinculados lado a lado
        [together] Citados juntos por mis artículos
        [time] Antiguos a la izquierda, nuevos a la derecha, por grupo
       *[collection] Misma colección
    }
weavero-conn-pos-said =
    { $pos ->
        [linked] los vecinos se citan entre sí; palabras = su tema
        [together] a los vecinos los citan los mismos artículos míos
        [time] izquierda = antiguo, derecha = nuevo; filas = grupos
       *[collection] los vecinos están en la misma colección
    }
weavero-conn-pos-tip =
    { $pos ->
        [linked] Los artículos que se citan entre sí, o que citan los mismos, forman un grupo. Dos puntos en el límite de dos grupos pueden estar cerca por casualidad.
        [together] Dos artículos se vinculan aquí cuando al menos 2 de sus artículos citan ambos.
        [time] Un punto solo tiene un lugar, así que aquí la distancia no significa nada.
       *[collection] Un artículo en varias colecciones va a la que tiene más artículos en el mapa.
    }
weavero-conn-color =
    { $dot ->
        [green] en mis bibliotecas, con un PDF
        [blue] en mis bibliotecas, sin PDF
       *[ring] en ninguna
    }
weavero-conn-legend-edge = mis artículos, referencias no conocidas
weavero-conn-edge-tip =
    { $part ->
        [some] Mis artículos, referencias no conocidas: { $count }, { $shown } de ellos en el mapa
        [hidden] Mis artículos, referencias no conocidas: { $count }
       *[all] Mis artículos, referencias no conocidas: { $count }, en el mapa
    }
weavero-conn-legend-dist-tip =
    { $from ->
        [center] Más cerca del centro: más fuertemente vinculado a él. «Más cerca que { $count } de { $total }» compara un artículo con los { $total } artículos vinculados directamente al centro.
       *[seeds] Más cerca de los puntos de partida: más fuertemente vinculado a ellos. «Más cerca que { $count } de { $total }» compara un artículo con los { $total } artículos vinculados directamente a un punto de partida.
    }
weavero-conn-lines-cites =
    { $state ->
        [unknown] no se sabe qué cita { $name }
        [part] { $name } cita { $center }; el resto no se conoce
        [some] { $name } cita { $count } aquí; su propia lista de referencias no se conoce
        [short] cita { $count } aquí; su lista no se conoce
       *[known] { $name } cita { $count }
    }
weavero-conn-lines-citing =
    { $count ->
        [one] { $count } cita { $name }
       *[other] { $count } citan { $name }
    }
weavero-conn-lines-here = ({ $count } aquí)
weavero-conn-lines-links = mis enlaces, notas
weavero-conn-lines-among = , { $name } entre ellos
weavero-conn-lines-only =
    { $part ->
        [short] { $who } lo cita
       *[full] { $who } cita { $name }
    }
weavero-conn-legend-hint = Señale un artículo para ver sus líneas
weavero-conn-list-center = en el centro
weavero-conn-empty =
    { $state ->
        [none] Aún no se conoce ninguna cita
       *[wait] Leyendo…
    }
weavero-conn-notes-none = Aún no tiene notas ni anotaciones sobre estos artículos.
weavero-conn-wait =
    { $step ->
        [start] Leyendo las listas de referencias de sus bibliotecas…
        [read] Leyendo las listas de referencias de sus bibliotecas: { $done } de { $all }
        [link] Buscando los vínculos entre los artículos: { $done } de { $all }
       *[end] Buscando los vínculos entre los artículos…
    }
weavero-conn-own-only = Solo lo que este artículo cita y lo que lo cita: no se pudieron leer las demás listas de referencias de sus bibliotecas.
weavero-conn-list-own =
    { $count ->
        [one] { $count } artículo citado por { $name } o que lo cita
       *[other] { $count } artículos citados por { $name } o que lo citan
    }
weavero-conn-total-unknown =
    { $why ->
        [nodoi] Citas en total: no se conocen, no tiene DOI.
        [none] Citas en total: no se conocen, OpenAlex no lo tiene.
        [busy] Citas en total: preguntando a OpenAlex…
       *[unasked] Citas en total: no se conocen, no se ha preguntado a OpenAlex.
    }
weavero-conn-total-none = no se conoce
weavero-conn-total-asking = Preguntando a OpenAlex los números de citas…
weavero-conn-total-offer = No se han preguntado a OpenAlex los números de citas.
weavero-conn-total-ask = Preguntar a OpenAlex
weavero-conn-total-off = OpenAlex está desactivado en los ajustes de Weavero.
weavero-conn-total-failed =
    { $state ->
        [size] { $why } El tamaño queda como estaba.
        [sort] { $why } El orden queda como estaba.
       *[some] { $why } Faltan algunos números de citas.
    }
weavero-conn-scale-tip =
    { $size ->
        [total] Diez veces más citas agrandan un punto siempre en el mismo paso. El mayor es para { $top } o más, un número que alcanzan pocos de los artículos alrededor del centro.
       *[other] El área de un punto sigue su número. El mayor es para { $top } o más, un número que alcanzan pocos de los artículos alrededor del centro.
    }
weavero-conn-list = Lista
weavero-conn-list-head =
    { $count ->
        [one] { $count } artículo en el mapa
       *[other] { $count } artículos en el mapa
    }
weavero-conn-list-kind =
    { $kind ->
        [similar] { $count ->
            [one] { $count } artículo similar a { $name }
           *[other] { $count } artículos similares a { $name }
        }
        [references] { $count ->
            [one] { $count } obra citada por { $name }
           *[other] { $count } obras citadas por { $name }
        }
        [citing] { $count ->
            [one] { $count } artículo cita { $name }
           *[other] { $count } artículos citan { $name }
        }
        [links] { $count ->
            [one] { $count } enlace a elementos en { $name }
           *[other] { $count } enlaces a elementos en { $name }
        }
        [backlinks] { $count ->
            [one] { $count } retroenlace a { $name }
           *[other] { $count } retroenlaces a { $name }
        }
       *[both] { $count ->
            [one] { $count } enlace o nota de { $name }
           *[other] { $count } enlaces y notas de { $name }
        }
    }
weavero-conn-list-missing =
    { $count ->
        [one] { $count } obra que no está en mis bibliotecas
       *[other] { $count } obras que no están en mis bibliotecas
    }
weavero-conn-list-own-only =
    { $which ->
        [single] Este filtro solo deja artículos que están en mis bibliotecas.
        [named] El filtro { $name } solo deja artículos que están en mis bibliotecas.
       *[more] Juntos, estos filtros solo dejan artículos que están en mis bibliotecas.
    }
weavero-conn-list-own-remove = Quitar filtro
weavero-conn-list-missing-near =
    { $count ->
        [one] La obra más cercana que no está en mis bibliotecas
       *[other] Las { $count } obras más cercanas que no están en mis bibliotecas
    }
weavero-conn-list-more = { $count } más, más lejos
weavero-conn-list-show = Mostrar { $count } más
weavero-conn-list-sort =
    { $sort ->
        [near] Los más cercanos primero
        [new] Los más recientes primero
        [cited] Los más citados por mis artículos
        [total] Los más citados en total (OpenAlex)
        [notes] Con más notas y anotaciones
       *[title] Título
    }
weavero-conn-list-state = { $kind }: { $text }
weavero-conn-word =
    { $way ->
        [cited] citado por { $name }
       *[cites] cita { $name }
    }
# The buttons in the corner of the Connections map; -center: the arrow at its side while the center is out of sight ($name: “Norwood 2014”).
weavero-conn-zoom =
    { $act ->
        [in] Acercar
        [out] Alejar
        [fit] Mostrar todo el mapa
       *[center] Volver a { $name }, el centro
    }
# Under “Zoom In” in its tooltip.
weavero-conn-zoom-tip = La rueda acerca alrededor del puntero; arrastre para mover el mapa.
# The two tabs over the list of the Connections window, each with a number after it. "Suggested": the similar papers (connections-similar.ts).
weavero-conn-tab =
    { $tab ->
        [map] En el mapa
       *[similar] Sugerencias
    }
# In that tab, a button over them: shows those in the libraries. $more: yes when others are listed, else no.
weavero-conn-similar-mine =
    { $more ->
        [yes] { $count } más en mis bibliotecas
       *[no] { $count } en mis bibliotecas
    }
# Instead of them.
weavero-conn-similar-state =
    { $state ->
        [nodoi] Este artículo no tiene DOI, necesario para pedir los artículos similares.
        [failed] OpenAlex no respondió
        [cited] Todos los artículos similares lo citan o son citados por él.
        [filter] Ningún artículo similar pasa estos filtros.
       *[none] No se encontraron artículos similares
    }
# A button: asks OpenAlex for them.
weavero-conn-similar-show = Mostrar los artículos similares
# Tooltips. -parts: how many there are of each part; the three numbers add up to $total.
weavero-conn-similar-tip = Cercanos a este artículo por su significado, según su título, resumen y revista: una estimación de OpenAlex, no una cita. No da puntuación, y su lista no está ordenada por cercanía: aquí, los más recientes primero.
weavero-conn-similar-parts = De { $total } encontrados: { $others } en ninguna de mis bibliotecas, { $mine } en mis bibliotecas, { $cited } que citan este artículo o son citados por él.
# On the card of a similar paper; -also: on the card of a paper on the map that is similar too; -word: in its row, after a diamond.
weavero-conn-similar-note = Similar al artículo del centro, según una estimación. No se conoce ninguna cita entre los dos.
weavero-conn-similar-also = También entre los artículos similares.
weavero-conn-similar-word = similar
weavero-conn-similar-abstract-tip = Resumen, de OpenAlex
weavero-conn-ways =
    { $way ->
        [cited] { $count ->
            [0] Citado por { $name }
            [one] Citado por { $name }, y vinculado por { $count } artículo
           *[other] Citado por { $name }, y vinculado por { $count } artículos
        }
        [cites] { $count ->
            [0] Cita { $name }
            [one] Cita { $name }, y vinculado por { $count } artículo
           *[other] Cita { $name }, y vinculado por { $count } artículos
        }
        [both] { $count ->
            [0] Cita { $name } y es citado por él
            [one] Cita { $name } y es citado por él, y vinculado por { $count } artículo
           *[other] Cita { $name } y es citado por él, y vinculado por { $count } artículos
        }
       *[none] { $count ->
            [0] Vinculado solo en más pasos
            [one] Vinculado por { $count } artículo
           *[other] Vinculado por { $count } artículos
        }
    }
weavero-conn-notdirect = No es una cita directa.
weavero-conn-way-more = +{ $count }
weavero-conn-way-line =
    { $how ->
        [cited-cited] Citado por { $name }, que es citado por { $center }
        [cited-cites] Citado por { $name }, que cita { $center }
        [cites-cited] Cita { $name }, que es citado por { $center }
       *[cites-cites] Cita { $name }, que cita { $center }
    }
weavero-conn-way-others =
    { $count ->
        [one] y { $count } más
       *[other] y { $count } más
    }
weavero-conn-way-short = Camino más corto: { $names }
weavero-conn-topic-links =
    { $here ->
        [0] { $count ->
            [1] Su único enlace en el mapa no está en «{ $topic }»
           *[other] Ninguno de sus { $count } enlaces en el mapa está en «{ $topic }»
        }
        [1] 1 de sus { $count } enlaces en el mapa está en «{ $topic }»
       *[other] { $here } de sus { $count } enlaces en el mapa están en «{ $topic }»
    }
weavero-conn-closer =
    { $place ->
        [first] El más cercano de los { $total } artículos vinculados a { $name }.
        [all] Más cerca que los { $total } artículos vinculados directamente a { $name }.
       *[some] Más cerca que { $count } de los { $total } artículos vinculados directamente a { $name }.
    }
weavero-conn-box-lib =
    { $dot ->
        [green] PDF
        [blue] sin PDF
       *[ring] no está en mis bibliotecas
    }
weavero-conn-box-person =
    { $dot ->
        [green] entre mis investigadores
       *[ring] no está entre mis investigadores
    }
weavero-conn-box-seeds =
    { $way ->
        [cited] citado por { $n } de los { $all }: { $names }
       *[cites] cita { $n } de los { $all }: { $names }
    }
weavero-conn-box-through =
    { $to ->
        [them] { $count ->
            [one] { $n } artículo los vincula
           *[other] { $n } artículos los vinculan
        }
        [many] { $count ->
            [one] { $n } artículo lo vincula a los puntos de partida
           *[other] { $n } artículos lo vinculan a los puntos de partida
        }
       *[center] { $count ->
            [one] { $n } artículo lo vincula a { $name }
           *[other] { $n } artículos lo vinculan a { $name }
        }
    }
weavero-conn-box-far = vinculado solo en más pasos
weavero-conn-box-size =
    { $size ->
        [cited] { $count ->
            [0] ninguno de mis artículos lo cita
            [one] { $n } de mis artículos lo cita
           *[other] { $n } de mis artículos lo citan
        }
        [shown] vinculado a { $n } de los artículos mostrados
        [notes] { $n } de mis notas y anotaciones
       *[total] { $count ->
            [one] citado { $n } vez (OpenAlex, { $date })
           *[other] citado { $n } veces (OpenAlex, { $date })
        }
    }
weavero-conn-box-near =
    { $place ->
        [first] el más cercano de { $total }
        [all] más cerca que los { $total }
        [last] entre los más alejados de los { $total }
       *[some] más cerca que { $n } de { $total }
    }
weavero-conn-box-cites =
    { $from ->
        [crossref] cita { $n }, según Crossref
        [ads] cita { $n }, según SciX (NASA ADS)
        [openalex] cita { $n }, según OpenAlex (lista quizá incompleta)
       *[pdf] cita { $n }
    }
weavero-conn-box-apart =
    { $dist ->
        [ways] Distancia desconocida. { $why }
       *[other] { $why }
    }
weavero-conn-box-together =
    { $count ->
        [one] { $n } artículo juntos
       *[other] { $n } artículos juntos
    }
weavero-conn-size-of =
    { $size ->
        [cited] Tamaño: citado por { $count } de mis artículos
        [shown] Tamaño: vinculado a { $count } de los artículos mostrados
       *[notes] Tamaño: { $count } de mis notas y anotaciones
    }
# At the end of a paper's row in the list, muted: the number its order or its size is about.
weavero-conn-row-n =
    { $by ->
        [cited] citado por { $count } de mis artículos
        [total]
            { $count ->
                [1] citado una vez
               *[other] citado { $count } veces
            }
        [shown] vinculado a { $count } de los mostrados
       *[notes]
            { $count ->
                [1] { $count } nota o anotación
               *[other] { $count } notas y anotaciones
            }
    }
weavero-conn-norefs = Sus propias referencias no se conocen.
weavero-conn-norefs-far = Sus propias referencias no se conocen: su distancia proviene de los artículos que lo citan.
weavero-conn-apart = Referencias no conocidas
weavero-conn-apart-here = { $count } de { $total } en el mapa
weavero-conn-apart-tip =
    { $count ->
        [0] Artículos de sus bibliotecas cuyas referencias Weavero no ha leído y que no tienen ningún vínculo directo con el centro. Su distancia no se conoce, por eso están aparte, junto a los artículos que los citan.
        [one] { $count } artículo de sus bibliotecas cuyas referencias Weavero no ha leído y que no tiene ningún vínculo directo con el centro. Su distancia no se conoce, por eso está aparte, junto a los artículos que lo citan.
       *[other] { $count } artículos de sus bibliotecas cuyas referencias Weavero no ha leído y que no tienen ningún vínculo directo con el centro. Su distancia no se conoce, por eso están aparte, junto a los artículos que los citan.
    }
weavero-conn-apart-one =
    { $dist ->
        [ways] Weavero no ha leído las referencias de este artículo, por eso su distancia no se conoce.
       *[other] Weavero no ha leído las referencias de este artículo.
    }
# Why the references of one of your papers are not known, on hover and on its card; then, when they are, who gave them: no PDF did.
weavero-conn-refs-why =
    { $why ->
        [nodoi] Sin DOI: no se conocen sus referencias.
        [none] OpenAlex no tiene referencias de este artículo.
        [busy] Preguntando a OpenAlex por sus referencias…
        [empty] No se encontraron referencias en su PDF.
        [noneads] Ni OpenAlex ni SciX (NASA ADS) tienen referencias de este artículo.
       *[later] Aún no se conocen sus referencias: se le pedirán a OpenAlex más tarde.
    }
weavero-conn-refs-from =
    { $from ->
        [crossref] Referencias de Crossref
        [ads] Referencias de SciX (NASA ADS)
       *[openalex] Referencias de OpenAlex (lista quizá incompleta)
    }
weavero-conn-refs-group =
    { $group ->
        [part] Aún incompletas · { $count }
        [now] Completándose · { $count }
        [ask] Aún sin preguntar · { $count }
        [none] Sin lista en OpenAlex · { $count }
        [found] DOI encontrado · { $count }
        [empty] Sin referencias en el PDF · { $count }
        [unread] PDF aún sin leer · { $count }
        [nodoi] Sin DOI · { $count }
        [nofound] Ningún DOI encontrado · { $count }
        [notext] PDF sin texto · { $count }
        [far] Más lejos · { $count }
       *[nowhere] Ninguna lista encontrada · { $count }
    }
weavero-conn-refs-note =
    { $group ->
        [part] { $count ->
            [one] OpenAlex dio sus listas; falta por nombrar 1 de las obras que citan.
           *[other] OpenAlex dio sus listas; faltan por nombrar { $count } de las obras que citan.
        }
        [ask] Se puede preguntar a Crossref y luego a OpenAlex por sus DOI.
        [none] Se puede preguntar a Crossref por sus DOI.
        [found] Compruebe cada uno: nada cambia en sus elementos hasta que haga clic.
        [empty] Tienen su lugar en el mapa. Se puede preguntar a OpenAlex por sus DOI. Weavero vuelve a leer un PDF por sí mismo cuando cambia el archivo o su texto.
        [unread] Weavero los lee por sí mismo; no se pregunta nada en línea.
        [nodoi] No hay con qué preguntar. Los libros y las tesis rara vez tienen una lista en alguna parte.
        [nofound] Crossref no tiene una coincidencia segura para su título, primer autor y año.
        [notext] Nadie tiene sus listas en línea, y Zotero no tiene el texto de estos PDF. Abra uno para que se lea; un escaneo necesita antes reconocimiento de texto.
        [far] Están más lejos del centro de lo que el mapa muestra ahora.
       *[nowhere] Ni OpenAlex ni Crossref tienen sus listas. Se les pregunta de nuevo pasados 7 días.
    }
weavero-conn-refs-go =
    { $what ->
        [stop] Detener
        [send] Enviarlas
        [cancel] Cancelar
       *[get] Obtener sus referencias
    }
weavero-conn-refs-go-tip = Preguntar a Crossref y luego a OpenAlex por las listas de referencias de estos artículos, con sus DOI. Sus elementos no cambian.
weavero-conn-refs-cost =
    { $papers ->
        [one] Para 1 artículo, unas { $count } solicitudes
       *[other] Para { $papers } artículos, unas { $count } solicitudes
    }
weavero-conn-refs-asking =
    { $about ->
        [no] Preguntando a { $from }… { $sent } de { $all } artículos
       *[yes] Preguntando a { $from }… { $sent } de unas { $all } solicitudes
    }
weavero-conn-refs-many =
    { $to ->
        [dois] Esto envía { $count } solicitudes a Crossref, una por artículo: su título, primer autor y año.
       *[refs] Esto envía unas { $count } solicitudes. OpenAlex permite unas 1000 al día sin clave, para toda su red.
    }
weavero-conn-refs-off = OpenAlex está desactivado en los ajustes de Weavero.
weavero-conn-refs-got =
    { $count ->
        [0] No se encontraron referencias.
        [one] 1 artículo obtuvo sus referencias ({ $by }).
       *[other] { $count } artículos obtuvieron sus referencias ({ $by }).
    }
weavero-conn-refs-end =
    { $end ->
        [stop] Detenido.
        [hold] OpenAlex no permite más solicitudes por ahora.
       *[failed] Un servicio no respondió: inténtelo más tarde.
    }
weavero-conn-refs-dois = Buscar sus DOI
weavero-conn-refs-dois-tip =
    { $count ->
        [one] Preguntar a Crossref por 1 artículo, con su título, primer autor y año
       *[other] Preguntar a Crossref por { $count } artículos, con su título, primer autor y año
    }
weavero-conn-refs-dois-end =
    { $count ->
        [one] Crossref encontró un DOI para 1 de { $all } artículos.
       *[other] Crossref encontró un DOI para { $count } de { $all } artículos.
    }
weavero-conn-refs-doi-add = Añadir DOI al elemento
weavero-conn-refs-doi-no = No es este artículo
weavero-conn-refs-doi-maybe = Quizás sea otro artículo: compárelo antes con su elemento.
weavero-conn-refs-doi-has = El elemento ya tiene un DOI: no se ha cambiado nada.
weavero-conn-card-list =
    { $kind ->
        [references] { $count ->
            [0] No cita ningún artículo conocido aquí
           *[other] Cita { $count }
        }
       *[citing] { $count ->
            [0] Ningún artículo conocido aquí lo cita
            [one] { $count } lo cita
           *[other] { $count } lo citan
        }
    }
weavero-conn-card-here = { $count } en el mapa
weavero-conn-card-back = Volver a la lista
weavero-conn-word-tip = «{ $word }»: en { $count } de los { $total } títulos de este grupo
weavero-conn-group-none = En ninguna colección
weavero-conn-lane-other = Otros
weavero-conn-group-hint = Clic: solo estos en la lista
weavero-conn-list-group =
    { $group }: { $count ->
        [0] ningún artículo en el mapa
        [one] { $count } artículo
       *[other] { $count } artículos
    }
weavero-conn-around = En torno a { $name }
weavero-conn-why =
    { $pos ->
        [together] { $count } artículos, citados juntos más a menudo que con el resto del mapa
       *[other] { $count } artículos, vinculados entre sí por citas más a menudo que con el resto del mapa
    }
weavero-conn-why-cited = Citan sobre todo: { $names }
weavero-conn-why-one = { $name } ({ $count })
weavero-conn-why-comma = ,{ " " }
weavero-conn-why-hub = { $name } está vinculado a { $count } de ellos
weavero-conn-year-to = hasta { $year }
weavero-conn-year-none = Sin año
weavero-conn-act =
    { $act ->
        [open] Abrir PDF
        [goto] Ir a la referencia
        [show] Mostrar en la biblioteca
        [seed] Añadir a los puntos de partida
        [unseed] Quitar de los puntos de partida
       *[center] Poner en el centro
    }
weavero-conn-goto-tip =
    { $kind ->
        [references] Mostrarla en la lista de referencias de { $name }
       *[citing] Mostrar { $name } en la lista de referencias de este artículo
    }
weavero-conn-center-tip = Mostrar el mapa de este artículo solo
weavero-conn-seed-tip = Conservar los artículos del centro y añadir este a su lado
weavero-conn-unseed-tip = Quitarlo del centro; los demás se quedan
weavero-conn-seeds-n =
    { $count ->
        [one] { $count } punto de partida
       *[other] { $count } puntos de partida
    }
weavero-conn-seeds-more = +{ $count } más
weavero-conn-seeds-full = { $count } puntos de partida como máximo. Quite uno para añadir otro.
weavero-conn-seeds-cut = { $count } de { $total } artículos, los últimos añadidos
weavero-conn-seeds-least = al menos { $count }
weavero-conn-seeds-lines =
    { $kind ->
        [references] los puntos de partida citan { $count }
        [citing] { $count ->
            [one] { $count } cita un punto de partida
           *[other] { $count } citan un punto de partida
        }
        [references-short] citan { $count }
       *[citing-short] { $count ->
            [one] { $count } los cita
           *[other] { $count } los citan
        }
    }
weavero-conn-seeds-list =
    { $kind ->
        [references] { $count ->
            [one] { $count } obra citada por los puntos de partida
           *[other] { $count } obras citadas por los puntos de partida
        }
        [citing] { $count ->
            [one] { $count } artículo cita un punto de partida
           *[other] { $count } artículos citan un punto de partida
        }
        [similar] { $count ->
            [one] { $count } artículo similar a un punto de partida
           *[other] { $count } artículos similares a un punto de partida
        }
       *[own] { $count ->
            [one] { $count } artículo citado por los puntos de partida o que los cita
           *[other] { $count } artículos citados por los puntos de partida o que los citan
        }
    }
weavero-conn-seeds-closer = Más cerca que { $count } de los { $total } artículos vinculados directamente a un punto de partida.
weavero-conn-seeds-through =
    { $count ->
        [one] Vinculado a { $name } por { $count } artículo
       *[other] Vinculado a { $name } por { $count } artículos
    }
weavero-conn-seeds-ways =
    { $count ->
        [one] y { $count } punto de partida más
       *[other] y { $count } puntos de partida más
    }
weavero-conn-filter-tip = Filtrar el mapa y la lista
weavero-conn-filter-find-tip = Palabras del título, los autores, la revista y el año. 2015-2020: estos años. -palabra: sin esta palabra.
weavero-conn-filter-kind =
    { $kind ->
        [similar] { $count ->
            [0] Artículos similares: ninguno que mostrar para { $name }
           *[other] Artículos similares: { $count } en ninguna de mis bibliotecas
        }
        [references] { $count ->
            [0] Referencias: ninguna conocida de { $name }
            [one] Referencias: { $name } cita { $count }
           *[other] Referencias: { $name } cita { $count }
        }
        [citing] { $count ->
            [0] Artículos que lo citan: ninguno conocido de { $name }
            [one] Artículos que lo citan: { $count } cita { $name }
           *[other] Artículos que lo citan: { $count } citan { $name }
        }
        [links] { $count ->
            [0] Enlaces a elementos: ninguno en { $name }
            [one] Enlaces a elementos: { $count } en { $name }
           *[other] Enlaces a elementos: { $count } en { $name }
        }
       *[backlinks] { $count ->
            [0] Retroenlaces: ninguno a { $name }
            [one] Retroenlaces: { $count } a { $name }
           *[other] Retroenlaces: { $count } a { $name }
        }
    }
weavero-conn-filter-count = { $shown } de { $total } artículos
weavero-conn-filter-chip =
    { $out ->
        [yes] Ocultos: { $name }
       *[no] Mostrados: { $name }
    }
weavero-conn-tile-tip =
    { $kind ->
        [pdf] { $filters ->
            [yes] Artículos de sus bibliotecas con un PDF o un EPUB que las citas vinculan a { $name }, directamente o a través de otros, y que pasan los filtros: { $total }.
           *[no] Artículos de sus bibliotecas con un PDF o un EPUB que las citas vinculan a { $name }, directamente o a través de otros: { $total }.
        }
        [nopdf] { $filters ->
            [yes] Artículos de sus bibliotecas sin PDF que las citas vinculan a { $name }, directamente o a través de otros, y que pasan los filtros: { $total }.
           *[no] Artículos de sus bibliotecas sin PDF que las citas vinculan a { $name }, directamente o a través de otros: { $total }.
        }
       *[web] { $filters ->
            [yes] Trabajos que no están en sus bibliotecas y que las citas vinculan a { $name }, directamente o a través de otros, y que pasan los filtros: { $total }.
           *[no] Trabajos que no están en sus bibliotecas y que las citas vinculan a { $name }, directamente o a través de otros: { $total }.
        }
    }
weavero-conn-tile-on =
    { $part ->
        [all] Todos están en el mapa.
        [back] { $back } están en el mapa, pálidos y sin contar.
       *[some] { $shown } están en el mapa.
    }
weavero-conn-tile-hint = Clic: solo los más cercanos de estos · Alt+clic: ocultar estos
weavero-conn-filter-clear-tip = Mostrar de nuevo todos los artículos
weavero-conn-let = Borrar: mostrar de nuevo los { $count }
weavero-conn-filter-none = Ningún artículo cumple estos filtros.
weavero-conn-filter-least = Citado por ≥ { $count }
weavero-conn-filter-group =
    { $group ->
        [journal] Revista
        [collection] Colección
        [least] Citado por al menos … de sus artículos
        [mine] Anotaciones y notas
       *[unsure] Citas
    }
weavero-conn-filter-value =
    { $value ->
        [ann] Con anotaciones
        [note] Con nota
       *[unsure] Citas inciertas
    }
weavero-conn-filter-author-tip = Se distinguen por el apellido y la inicial del nombre: dos personas pueden compartir una entrada.
weavero-conn-filter-known =
    { $known ->
        [lib] Solo se conoce para los artículos de sus bibliotecas: elegir uno oculta los demás artículos, excluir uno los conserva.
       *[names] No se conoce para todos los artículos: elegir uno oculta los que no lo tienen, excluir uno los conserva.
    }
weavero-conn-filter-least-tip = Solo se cuentan los artículos cuyas referencias ha leído Weavero.
weavero-conn-filter-year-tip = Clic: solo estos años. Mayús+clic: hasta aquí. Alt+clic: ocultar estos años.
weavero-conn-filter-year-end =
    { $end ->
        [from] Desde el año
       *[to] Hasta el año
    }

# ---- The Suggested tab (suggested.ts, 2026-12-26): papers in none of the user's libraries that a set of theirs leads to. ----
# "These papers" are the papers the suggestions are based on; a paper "leads to" a work that it cites, that cites it, or that
# OpenAlex finds similar to it. $way: "cited" (these papers cite the work), "citing" (it cites them), "near" (similar).
weavero-suggested-menu-show =
    .label = Mostrar artículos sugeridos
weavero-suggested-tab-title = Sugerencias
weavero-suggested-tb-hide =
    .label = Ocultar el botón Sugerencias
weavero-lt-menu-suggested-button =
    .label = Botón Sugerencias
weavero-suggested-tb-tip =
    { $kind ->
        [items] Artículos sugeridos para { $count } artículos seleccionados
       *[place] Artículos sugeridos para «{ $name }»
    }
weavero-suggested-tb-instead = Las sugerencias no pueden basarse en «{ $name }»: estas son para toda la biblioteca
weavero-suggested-based-on = A partir de
weavero-suggested-search = Buscar en las sugerencias
weavero-suggested-base-tip = Elegir en cuáles de sus artículos se basan las sugerencias
weavero-suggested-base-sub = Incluir subcolecciones
weavero-suggested-base-linked = Incluir sus artículos vinculados a este
weavero-suggested-base-linked-tip =
    { $known ->
        [no] Los artículos de sus bibliotecas que cita o que lo citan
       *[yes] { $count ->
            [0] Ninguno de sus artículos lo cita ni es citado por él, según las listas de referencias conocidas.
            [one] 1 de sus artículos lo cita o es citado por él.
           *[other] { $count } de sus artículos lo citan o son citados por él.
        }
    }
weavero-suggested-base-selection = Selección en la biblioteca: { $name }
weavero-suggested-base-gone = Ya no existe
weavero-suggested-base-tag = Con la etiqueta «{ $tag }»
weavero-suggested-base-tags =
    { $any ->
        [yes] { $more ->
            [0] Con las etiquetas «{ $first }» o «{ $second }»
            [one] Con las etiquetas «{ $first }», «{ $second }» o 1 más
           *[other] Con las etiquetas «{ $first }», «{ $second }» o { $more } más
        }
       *[no] { $more ->
            [0] Con las etiquetas «{ $first }» y «{ $second }»
            [one] Con las etiquetas «{ $first }», «{ $second }» y 1 más
           *[other] Con las etiquetas «{ $first }», «{ $second }» y { $more } más
        }
    }
weavero-suggested-base-tags-whole =
    { $any ->
        [yes] Con alguna de estas etiquetas: { $tags }
       *[no] Con todas estas etiquetas: { $tags }
    }
weavero-suggested-base-tags-menu = Etiquetas…
weavero-suggested-base-tags-menu-tip = Los artículos con una o varias etiquetas de esta biblioteca
weavero-suggested-tags-title = Basado en etiquetas
weavero-suggested-tags-go = Mostrar sugerencias
weavero-suggested-tags-counts-tip = Una etiqueta en un archivo, una nota o una anotación cuenta para su artículo.
weavero-suggested-tags-how =
    { $any ->
        [yes] Alguna de estas
       *[no] Todas estas
    }
weavero-suggested-tags-how-tip =
    { $any ->
        [yes] Los artículos con al menos una de las etiquetas marcadas
       *[no] Los artículos con todas las etiquetas marcadas
    }
weavero-suggested-tags-none =
    { $typed ->
        [yes] Ninguna etiqueta encontrada
       *[no] No hay etiquetas en esta biblioteca
    }
weavero-suggested-base-recent = Añadidos o anotados en los últimos { $days } días
weavero-suggested-base-note = Citados en «{ $title }»
weavero-suggested-base-person = Artículos de { $name }
weavero-suggested-ask = Consultar OpenAlex…
weavero-suggested-ask-tip = Buscar más sugerencias en OpenAlex (openalex.org). No se envía nada antes de que elija.
weavero-suggested-reasons = Motivo de la sugerencia
weavero-suggested-reason =
    { $reason ->
        [citing] Cita a los suyos
        [similar] Similar a los suyos
       *[references] Citado por los suyos
    }
weavero-suggested-reason-ask =
    { $can ->
        [never] No se puede consultar OpenAlex: estos artículos no tienen DOI, o está desactivado en los ajustes de Weavero.
        [now] Consulta en curso: el número llega con las sugerencias.
       *[no] Aún no consultado: elija Consultar OpenAlex…
    }
weavero-suggested-show-tip = Haga clic para mostrarlo en la biblioteca
weavero-suggested-no-tip = No me interesa: no volver a sugerir este artículo en esta biblioteca (Supr)
weavero-suggested-undo = Deshacer
weavero-suggested-again = Volver a sugerir
weavero-suggested-reading-first = Leyendo las listas de referencias…
weavero-suggested-reading = Leyendo las listas de referencias: { $done } de { $count }…
weavero-oaask-line =
    { $step ->
        [adding] Añadiendo las respuestas a la lista…
        [stopping] Deteniendo…
       *[asking] Consultando OpenAlex: { $done } de { $count }…
    }
weavero-oaask-what =
    { $way ->
        [citing] Pregunta qué artículos citan a { $papers } de sus artículos.
       *[near] Pregunta qué artículos son similares a { $papers } de sus artículos (solicitudes: { $count }).
    }
weavero-oaask-sent = Se envían DOI, identificadores propios de OpenAlex y su clave de OpenAlex si tiene una. Nada más.
weavero-oaask-stop = Detener conserva las respuestas recibidas.
weavero-oaask-then =
    { $step ->
        [adding] Las respuestas han llegado. Sus artículos se comparan con sus bibliotecas y se añaden a la lista.
       *[stopping] Espera lo que ya se ha consultado. Las respuestas recibidas se conservan.
    }
weavero-suggested-added =
    { $count ->
        [0] Ninguna sugerencia nueva de OpenAlex
        [one] 1 sugerencia añadida de OpenAlex
       *[other] { $count } sugerencias añadidas de OpenAlex
    }
weavero-suggested-stopped = Detenido: { $done } de { $count } respuestas
weavero-suggested-added-way =
    { $way ->
        [citing] Cita a los suyos: { $count }. Artículos suyos para los que OpenAlex respondió: { $papers }.
       *[near] Similar a los suyos: { $count }. Artículos suyos para los que OpenAlex respondió: { $papers }.
    }
weavero-suggested-kept = Respuestas del { $date }, conservadas hasta el { $until }.
weavero-suggested-kept-none = Respuestas del { $date } sin ningún artículo que cite: { $count }, conservadas hasta el { $until }.
weavero-suggested-took =
    { $unit ->
        [minutes] Duración: { $count } min
       *[seconds] Duración: { $count } s
    }
weavero-suggested-ask-all = Ya se ha consultado OpenAlex para todos estos artículos que tienen DOI.
weavero-suggested-ask-from = La primera respuesta caduca el { $date }. Después, se podrá volver a consultar OpenAlex tras reiniciar Zotero.
weavero-suggested-reading-tip = Proceden de las listas de referencias de los PDF de sus artículos. No se envía nada.
weavero-suggested-base-items =
    { $count ->
        [one] 1 artículo seleccionado
       *[other] { $count } artículos seleccionados
    }
weavero-suggested-papers =
    { $count ->
        [one] 1 artículo
       *[other] { $count } artículos
    }
weavero-suggested-count =
    { $count ->
        [one] 1 sugerencia
       *[other] { $count } sugerencias
    }
weavero-suggested-count-of =
    { $count ->
        [one] { $shown } de 1 sugerencia
       *[other] { $shown } de { $count } sugerencias
    }
weavero-suggested-unread =
    { $count ->
        [one] No se conoce la lista de referencias de 1 de estos artículos.
       *[other] No se conocen las listas de referencias de { $count } de estos artículos.
    }
weavero-suggested-view =
    { $view ->
        [new] Novedades
        [classics] Clásicos
        [beaten] Fuera de lo habitual
        [hidden] No me interesa
       *[best] Mejores coincidencias
    }
weavero-suggested-view-tip =
    { $view ->
        [new] Publicados en los últimos { $recent } años naturales, incluido el actual
        [classics] De hace al menos { $old } años, y al menos { $least } de estos artículos llevan a ellos
        [beaten] Similares a estos artículos según la estimación de OpenAlex, sin ninguna cita encontrada entre ellos
        [hidden] Artículos que no quiere que se sugieran en esta biblioteca
       *[best] Todas las sugerencias: primero aquellas a las que llevan varios de estos artículos, y por más de una vía
    }
weavero-suggested-mode =
    { $mode ->
        [both] Ambos
        [map] Mapa
       *[list] Lista
    }
weavero-suggested-source-lists = Referencias: leídas en los PDF de { $read } de { $count } artículos.
weavero-suggested-source-near =
    { $count ->
        [one] Artículos similares: de OpenAlex, para 1 artículo.
       *[other] Artículos similares: de OpenAlex, para { $count } artículos.
    }
weavero-suggested-source-citing =
    { $count ->
        [one] Artículos que citan: de OpenAlex, para 1 artículo.
       *[other] Artículos que citan: de OpenAlex, para { $count } artículos.
    }
weavero-suggested-source-day = Respuesta más antigua de OpenAlex: { $date }.
weavero-suggested-source-own =
    { $count ->
        [one] Se omite 1 trabajo que este artículo cita o que lo cita.
       *[other] Se omiten { $count } trabajos que este artículo cita o que lo citan.
    }
weavero-suggested-source-left =
    { $alone ->
        [yes] Se omiten los artículos de sus bibliotecas y las obras a las que lleva un solo artículo, salvo que OpenAlex las considere similares.
       *[no] Se omiten los artículos de sus bibliotecas.
    }
weavero-suggested-ask-way =
    { $way ->
        [citing] Buscar artículos que los citan
       *[near] Buscar artículos similares
    }
weavero-suggested-ask-way-tip =
    { $way ->
        [citing] Añade los artículos que citan a estos. Unas { $count } solicitudes a OpenAlex; solo se envían DOI, identificadores propios de OpenAlex y su clave de OpenAlex si tiene una. Las respuestas se conservan 30 días, 7 cuando no hay ninguno.
       *[near] Añade los artículos que OpenAlex considera similares a estos. Hasta { $count } solicitudes a OpenAlex; solo se envían DOI, identificadores propios de OpenAlex y su clave de OpenAlex si tiene una. Las respuestas se conservan 30 días.
    }
weavero-suggested-why =
    { $way ->
        [citing] { $one ->
            [yes] Cita a { $name }
           *[no] Cita { $count } de estos artículos
        }
        [near] { $one ->
            [yes] Similar a { $name }
           *[no] Similar a { $count } de estos artículos
        }
       *[cited] { $one ->
            [yes] Citado por { $name }
           *[no] Citado por { $count } de estos artículos
        }
    }
weavero-suggested-why-tip =
    { $way ->
        [citing] De OpenAlex. Haga clic para ver qué artículos.
        [near] Estimación de OpenAlex. Haga clic para ver qué artículos.
       *[cited] De las listas de referencias de los PDF. Haga clic para ver qué artículos.
    }
weavero-suggested-empty =
    { $state ->
        [hidden] No hay ningún artículo descartado en esta biblioteca.
        [off] Las sugerencias necesitan los artículos que citan, desactivados en la configuración de Weavero.
        [noindex] La lista de sus artículos aún no está lista. Vuelva a abrir esta pestaña en un momento.
        [noindex1] La lista de sus artículos aún no está lista.
        [failed] Algo ha fallado y no se han podido crear sugerencias.
        [nopapers] Aquí no hay artículos en los que basar sugerencias.
        [search] Ninguna sugerencia coincide con la búsqueda.
        [searchmany] Ninguna sugerencia coincide con la búsqueda. Se han buscado los títulos de las primeras { $count }; en las demás, el primer autor y el año.
        [nolists] Aún no se conoce ninguna lista de referencias de estos artículos. Las sugerencias proceden de las listas de referencias de sus PDF o de OpenAlex.
        [nodoi] Aún no se conoce ninguna lista de referencias de estos artículos. Tampoco se puede preguntar por ellos a OpenAlex: ninguno tiene DOI.
        [view] Ninguna sugerencia en esta vista.
        [nolists1] Aún no se conoce la lista de referencias de este artículo. Las sugerencias vienen de la lista de referencias de su PDF o de OpenAlex.
        [nodoi1] Aún no se conoce la lista de referencias de este artículo. Tampoco se puede preguntar a OpenAlex: no tiene DOI.
        [own] Sin sugerencias aparte de los trabajos que este artículo cita o que lo citan.
        [none1] Sin sugerencias: este artículo no lleva a ningún trabajo que falte en sus bibliotecas.
       *[none] Sin sugerencias: estos artículos no llevan a ninguna obra que falte en sus bibliotecas.
    }
weavero-suggested-legend-color =
    { $dot ->
        [green] Suyo, con PDF
        [blue] Suyo, sin PDF
       *[ring] Sugerido
    }
weavero-suggested-legend =
    { $row ->
        [size] artículos suyos que llevan a él
       *[distance] Más cerca del centro: más arriba en Mejores coincidencias
    }
weavero-suggested-legend-tip =
    { $row ->
        [size] El área del círculo de un artículo sugerido depende de cuántos de estos artículos llevan a él. Sus propios artículos tienen todos el mismo tamaño.
        [color] Los anillos son artículos sugeridos, que no están en ninguna de sus bibliotecas. Los puntos rellenos son sus propios artículos.
        [edge] Para los tamaños y el orden cuentan todos los artículos en los que se basan las sugerencias. El mapa dibuja como máximo 60 de los que llevan a las sugerencias que muestra: los que llevan a más de ellas. Cada uno está en la dirección de las sugerencias a las que lleva; su distancia no significa nada.
        [shown] Las primeras en el orden de Mejores coincidencias. El control deslizante muestra más o menos, hasta 600. Amplíe el mapa para distinguirlas y ver más nombres. La lista las tiene todas.
       *[distance] Solo para los artículos sugeridos: el orden de Mejores coincidencias, del centro hacia fuera. Sus propios artículos están alrededor, cerca de aquellos a los que llevan; su distancia no significa nada.
    }
weavero-suggested-legend-row =
    { $row ->
        [shown] Mostradas
       *[edge] Borde
    }
# A sample circle that stands for every number up to this one.
weavero-suggested-legend-upto = hasta { $count }
weavero-suggested-legend-edge =
    { $part ->
        [all] { $all ->
            [one] Su artículo que lleva a estas sugerencias, junto a aquellas a las que lleva
           *[other] Sus { $all } artículos que llevan a estas sugerencias, cada uno junto a aquellas a las que lleva
        }
       *[some] { $count } de sus { $all } artículos que llevan a estas sugerencias, cada uno junto a aquellas a las que lleva
    }
# $why: “Cited by 229 of these papers”.
weavero-suggested-why-map =
    { $count ->
        [0] { $why }, ninguno en el mapa
       *[other] { $why }, { $count } en el mapa
    }
weavero-suggested-middle =
    { $count ->
        [one] El artículo en el que se basan las sugerencias
       *[other] Los { $count } artículos en los que se basan las sugerencias
    }
weavero-suggested-leads =
    { $count ->
        [one] Lleva a 1 sugerencia del mapa
       *[other] Lleva a { $count } sugerencias del mapa
    }

weavero-lo-tab-title = Vista general
weavero-lo-menu-show =
    .label = Mostrar la vista general de la biblioteca
weavero-lo-file =
    .label = Vista general de la biblioteca
weavero-lo-scope-tip = Elegir una biblioteca o una colección
weavero-lo-all-libs = Todas las bibliotecas
weavero-lo-sub = Incluir subcolecciones
weavero-lo-gone = Ya no existe
weavero-lo-view-tip = Vista
weavero-lo-arr-whole = Todo a la vista
weavero-lo-arr-dense = Compacto
weavero-lo-lay-above = Artículos debajo
weavero-lo-lay-right = Artículos a la derecha
weavero-lo-lay-left = Filtros a la izquierda
weavero-lo-place = Dónde están los artículos
weavero-lo-small-charts = Gráficos pequeños por año
weavero-lo-said = Cada número cuenta artículos. Para una persona, un libro cuenta una vez con sus capítulos. Un clic en un bloque vuelve a contar los demás.
weavero-lo-split-tip = Cambiar el tamaño del resumen
weavero-lo-years = Años
weavero-lo-legend = Los colores de las barras, cada uno un filtro
weavero-lo-published = Publicados
weavero-lo-added = Añadidos
weavero-lo-modified = Modificados
weavero-lo-no-date = Sin fecha
weavero-lo-before = Antes de { $year }
weavero-lo-span-added = Añadidos { $years }
weavero-lo-span-modified = Modificados { $years }
weavero-lo-since = Desde { $year }
weavero-lo-since-added = Añadidos desde { $year }
weavero-lo-since-modified = Modificados desde { $year }
weavero-lo-year-tip =
    { $n ->
        [one] { $years }: { $n } artículo publicado
       *[other] { $years }: { $n } artículos publicados
    }
weavero-lo-year-tip-added =
    { $n ->
        [one] { $years }: { $n } artículo añadido
       *[other] { $years }: { $n } artículos añadidos
    }
weavero-lo-year-tip-modified =
    { $n ->
        [one] { $years }: { $n } artículo modificado
       *[other] { $years }: { $n } artículos modificados
    }
weavero-lo-year-tip-nopdf = { $n } sin PDF
weavero-lo-click-tip = Clic: solo esto. Clic en otro: ambos. Alt+clic: ocultar. Arrastrar: un período.
weavero-lo-word-tip = «{ $word }» está en { $n } de los { $all } títulos añadidos en { $month }. Es una pista, no una clasificación. Clic: los artículos añadidos en { $year } con estas palabras.
weavero-lo-one-year = Todos se añadieron en { $year }
weavero-lo-big =
    { $n ->
        [one] { $n } de estos artículos se modificó el { $day }
       *[other] { $n } de estos artículos se modificaron el { $day }
    }
weavero-lo-aside = Dejar aparte
weavero-lo-aside-chip = Sin el { $day }
weavero-lo-au = Investigadores
weavero-lo-jo = Revistas
weavero-lo-co = Colecciones
weavero-lo-tag = Etiquetas
weavero-lo-find-au = Buscar un investigador
weavero-lo-find-jo = Buscar una revista
weavero-lo-find-co = Buscar una colección
weavero-lo-find-tag = Buscar una etiqueta
weavero-lo-found-none = Sin resultados
weavero-lo-order-tip = Orden
weavero-lo-by-n = Artículos
weavero-lo-by-cited = Citados aquí
weavero-lo-by-name = Nombre
weavero-lo-cited-tip = Cuántos artículos de esta biblioteca citan estos, según las listas de referencias de sus PDF
weavero-lo-pos-first = Primer autor
weavero-lo-pos-last = Último autor
weavero-lo-pos-both = Primer o último autor
weavero-lo-pos-not-first = No primer autor
weavero-lo-pos-not-last = No último autor
weavero-lo-pos-neither = Ni primer ni último autor
weavero-lo-pos-short-first = Primero
weavero-lo-pos-short-last = Último
weavero-lo-more = +{ $n }
weavero-lo-less = Mostrar menos
weavero-lo-n-of = { $n } de { $all }
weavero-lo-row-tip =
    { $all ->
        [one] { $n } de { $all } artículo en { $library }
       *[other] { $n } de { $all } artículos en { $library }
    }
weavero-lo-books-tip =
    { $books ->
        [one] { $chapters ->
            [one] { $books } libro, { $chapters } capítulo; un libro cuenta una vez
           *[other] { $books } libro, { $chapters } capítulos; un libro cuenta una vez
        }
       *[other] { $chapters ->
            [one] { $books } libros, { $chapters } capítulo; un libro cuenta una vez
           *[other] { $books } libros, { $chapters } capítulos; un libro cuenta una vez
        }
    }
weavero-lo-forms-tip = También escrito: { $names }
weavero-lo-order-tip-tag = Orden, y qué etiquetas
weavero-lo-tags-own = Manuales
weavero-lo-tags-auto = Automáticas
weavero-lo-tags-not-own = No manuales
weavero-lo-tags-not-auto = No automáticas
weavero-lo-tag-own = Etiqueta manual
weavero-lo-tag-auto = Etiqueta automática
weavero-lo-tag-tip = Manual en { $own }, automática en { $auto }
weavero-lo-tag-tip-all = En { $library }: manual en { $own }, automática en { $auto }
weavero-lo-tags-hidden = El selector de etiquetas de Zotero oculta las etiquetas automáticas
weavero-lo-tags-none-own = Aquí no hay etiquetas manuales
weavero-lo-tags-none-auto = Aquí ninguna etiqueta es solo automática
weavero-lo-tags-none-both = Se excluyen tanto las etiquetas manuales como las automáticas
weavero-lo-left-none-au = { $n } sin investigador
weavero-lo-left-only = { $n } con un solo autor
weavero-lo-left-two = { $n } con dos autores
weavero-lo-left-none-jo =
    { $n ->
        [one] { $n } artículo sin revista
       *[other] { $n } artículos sin revista
    }
weavero-lo-left-pre = { $n } en servidores de preimpresiones
weavero-lo-left-other = { $n } fuera de una revista
weavero-lo-left-none-co = { $n } en ninguna colección
weavero-lo-left-none-part = { $n } en ninguna de sus partes
weavero-lo-left-none-tag = { $n } sin etiqueta
weavero-lo-left-more = Qué más deja fuera esta lista
weavero-lo-pdf-yes = Con PDF
weavero-lo-pdf-no = Sin PDF
weavero-lo-hint =
    { $what ->
        [with] Se muestran con los demás elegidos · vuelva a hacer clic: quitar estos
       *[add] Clic: mostrar también estos · Alt+clic: ocultar estos
    }
weavero-lo-types = Tipos de elemento
weavero-lo-reviews = Artículos de revisión
weavero-lo-reviews-tip = Artículos cuyo título los llama revisión («review»), o de una revista de revisiones. Zotero no tiene ningún campo que lo diga.
weavero-lo-others = Otros
weavero-lo-others-tip = Artículos de revista que no son de revisión: { $n }
weavero-lo-review = Revisión
weavero-lo-why-title = Artículo de revisión: lo dice su título
weavero-lo-why-journal = Artículo de revisión: está en una revista de revisiones
weavero-lo-ann = Anotados
weavero-lo-ann-legend = El segundo verde de las barras
weavero-lo-n-ann = { $n } anotados
weavero-lo-todo = Por completar
weavero-lo-todo-doi = Sin DOI
weavero-lo-todo-year = Sin año
weavero-lo-todo-author = Sin creador
weavero-lo-todo-journal = Sin revista
weavero-lo-todo-articles = Solo de artículos de revista
weavero-lo-todo-files = Solo de artículos, artículos de congreso, preprints, secciones de libro, tesis e informes
weavero-lo-todo-dated = De todos salvo páginas web y programas
weavero-lo-todo-none = A estos artículos no les falta nada
weavero-lo-search = Buscar en los artículos
weavero-lo-papers =
    { $n ->
        [one] { $n } artículo
       *[other] { $n } artículos
    }
weavero-lo-papers-of =
    { $all ->
        [one] { $n } de { $all } artículo
       *[other] { $n } de { $all } artículos
    }
weavero-lo-clear-tip = Quitar todo lo elegido
weavero-lo-chosen-more =
    { $n ->
        [one] { $n } más elegido
       *[other] { $n } más elegidos
    }
weavero-lo-chip-first = { $name }, primer autor
weavero-lo-chip-last = { $name }, último autor
weavero-lo-chip-both = { $name }, primer o último autor
weavero-lo-chip-not-first = { $name }, no primer autor
weavero-lo-chip-not-last = { $name }, no último autor
weavero-lo-chip-neither = { $name }, ni primer ni último autor
weavero-lo-col-cited = Citados aquí
weavero-lo-all-papers = Todos los artículos
weavero-lo-all-papers-tip = Vuelve a mostrar todos los artículos
weavero-lo-col-lacks = Falta
weavero-lo-lacks = Falta: { $what }
weavero-lo-lack-pdf = PDF
weavero-lo-lack-doi = DOI
weavero-lo-lack-year = Año
weavero-lo-lack-author = Creador
weavero-lo-lack-journal = Revista
weavero-lo-no-title = [Sin título]
weavero-lo-reading = Leyendo { $done } de { $all } ítems…
weavero-lo-updating = Actualizando…
weavero-lo-failed = No se pudo leer la biblioteca
weavero-lo-again = Reintentar
weavero-lo-empty = Ningún artículo aquí
weavero-lo-empty-lib = Esta biblioteca aún no tiene artículos
weavero-lo-none = Ningún artículo cumple todo esto
weavero-lo-nothing-au = Aquí no hay investigadores
weavero-lo-nothing-jo = Aquí no hay revistas
weavero-lo-nothing-co = Aquí no hay colecciones
weavero-lo-nothing-tag = Aquí no hay etiquetas
weavero-lo-facts = Datos
weavero-lo-facts-lib = de toda la biblioteca, se elija lo que se elija
weavero-lo-facts-lib-short = de toda la biblioteca
weavero-lo-facts-coll = de toda la colección, se elija lo que se elija
weavero-lo-facts-coll-short = de toda la colección
weavero-lo-facts-own = de esta colección sin sus subcolecciones, se elija lo que se elija
weavero-lo-facts-own-short = solo de esta colección
weavero-lo-facts-all = de todas las bibliotecas, se elija lo que se elija
weavero-lo-facts-all-short = de todas las bibliotecas
weavero-lo-facts-hide = Ocultar los datos
weavero-lo-facts-show = Mostrar los datos
weavero-lo-facts-split = Cambiar el ancho de los datos
weavero-lo-facts-papers = Artículos
weavero-lo-facts-contents = Contenido
weavero-lo-facts-contents-sum = investigadores, revistas, etiquetas
weavero-lo-facts-marks = Hitos
weavero-lo-facts-marks-sum = el más antiguo, el más citado, el último añadido
weavero-lo-facts-topics = Temas añadidos
weavero-lo-facts-topics-tip = De los meses en que se añadieron muchos más artículos que en los de alrededor: las palabras que destacan en sus títulos. El número: los artículos añadidos ese mes con estas palabras.
weavero-lo-topics-fewer = Mostrar menos
weavero-lo-topic-in = { $month }: { $word }, { $n } de { $all } artículos
weavero-lo-fact-items = Elementos
weavero-lo-fact-items-tip = La página cuenta un artículo una vez; sus copias se unen
weavero-lo-fact-copies =
    { $n ->
        [one] { $t } duplicado
       *[other] { $t } duplicados
    }
weavero-lo-fact-copies-tip = Duplicados: el mismo artículo más de una vez en una biblioteca, con el mismo tipo de elemento. Un preprint y su artículo no son duplicados.
weavero-lo-fact-half = la mitad desde { $year }
weavero-lo-fact-half-tip = { $year } es el año central de los artículos con fecha
weavero-lo-fact-in = En { $year }
weavero-lo-fact-now =
    { $n ->
        [one] { $t } añadido · { $past } en { $before }
       *[other] { $t } añadidos · { $past } en { $before }
    }
weavero-lo-fact-pdf = PDF
weavero-lo-fact-pages =
    { $n ->
        [one] { $files ->
            [one] { $t } página en { $f } archivo
           *[other] { $t } página en { $f } archivos
        }
       *[other] { $files ->
            [one] { $t } páginas en { $f } archivo
           *[other] { $t } páginas en { $f } archivos
        }
    }
weavero-lo-fact-files =
    { $n ->
        [one] { $t } archivo
       *[other] { $t } archivos
    }
weavero-lo-fact-no-pages =
    { $n ->
        [one] { $t } PDF sin número de páginas en Zotero
       *[other] { $t } PDF sin número de páginas en Zotero
    }
weavero-lo-fact-ann = Anotaciones
weavero-lo-fact-notes = Notas
weavero-lo-fact-on =
    { $n ->
        [one] { $t } en { $p } artículo
       *[other] { $t } en { $p } artículos
    }
weavero-lo-fact-papers =
    { $n ->
        [one] { $t } artículo
       *[other] { $t } artículos
    }
weavero-lo-fact-lacking = Incompletos
weavero-lo-fact-lacking-tip = Artículos sin PDF, año, creador, DOI o revista cuando su tipo de elemento debería tenerlo. Un libro sin DOI o una presentación sin PDF no están incompletos.
weavero-lo-fact-lacking-go = Muestra solo estos artículos, con lo que falta a cada uno. «Todos los artículos», sobre la lista, los muestra todos de nuevo.
weavero-lo-fact-gone = Retirados
weavero-lo-fact-gone-go = Sale de esta página: abre { $name } en { $library }
weavero-lo-fact-show = Mostrar
weavero-lo-fact-open = Abrir
weavero-lo-fact-open-tip = Abre la página Investigadores
weavero-lo-fact-people-tip = Las grafías de un mismo nombre cuentan una vez
weavero-lo-fact-kept = { $t } con página
weavero-lo-fact-top = { $n } en la raíz
weavero-lo-fact-bare = { $t } más ahí sin artículos
weavero-lo-fact-bare-coll = { $t } de ellas sin artículos
weavero-lo-fact-inside = { $t } dentro
weavero-lo-fact-direct = { $t } directamente en esta colección
weavero-lo-fact-own =
    { $n ->
        [one] { $t } puesta a mano
       *[other] { $t } puestas a mano
    }
weavero-lo-fact-tags-tip = Las grafías de una misma etiqueta cuentan una vez
weavero-lo-fact-cites = Citas
weavero-lo-fact-cites-lib = { $t } entre estos artículos
weavero-lo-fact-cites-coll = { $t } desde esta biblioteca
weavero-lo-fact-cites-tip = Cuántas veces los artículos de { $library } citan estos, como en «Citados aquí»
weavero-lo-fact-oldest = Más antiguo
weavero-lo-fact-cited = Más citado
weavero-lo-fact-cited-tip = Por los artículos de { $library }, como en «Citados aquí»
weavero-lo-fact-times =
    { $n ->
        [one] { $t } vez
       *[other] { $t } veces
    }
weavero-lo-fact-most = Más anotado
weavero-lo-fact-n-ann =
    { $n ->
        [one] { $t } anotación
       *[other] { $t } anotaciones
    }
weavero-lo-fact-newest = Último añadido
weavero-lo-fact-month = Mes más activo
weavero-lo-fact-month-n =
    { $n ->
        [one] { $t } artículo añadido
       *[other] { $t } artículos añadidos
    }
weavero-lo-fact-pick = Selecciona este artículo; no se filtra nada
weavero-lo-fact-away =
    { $n ->
        [0] No se muestra ningún artículo
        [one] No es el artículo mostrado
       *[other] No está entre los { $t } artículos mostrados
    }
weavero-lo-fact-away-close = Cerrar
weavero-lo-ip-label = Artículo seleccionado
weavero-lo-ip-count =
    { $n ->
        [0] No hay artículos en esta vista
        [one] { $t } artículo en esta vista
       *[other] { $t } artículos en esta vista
    }
weavero-lo-ip-selected =
    { $n ->
        [one] { $t } artículo seleccionado
       *[other] { $t } artículos seleccionados
    }
weavero-lo-fact-l-items =
    { $n ->
        [one] { $t } elemento
       *[other] { $t } elementos
    }
weavero-lo-fact-l-years = publicados { $years }
weavero-lo-fact-l-now =
    { $n ->
        [one] { $t } añadido en { $year }
       *[other] { $t } añadidos en { $year }
    }
weavero-lo-fact-l-lacking =
    { $n ->
        [one] { $t } incompleto
       *[other] { $t } incompletos
    }
weavero-lo-fact-l-pages =
    { $n ->
        [one] { $t } página de PDF
       *[other] { $t } páginas de PDF
    }
weavero-lo-fact-l-people =
    { $n ->
        [one] { $t } investigador
       *[other] { $t } investigadores
    }
weavero-lo-fact-l-journals =
    { $n ->
        [one] { $t } revista
       *[other] { $t } revistas
    }
weavero-lo-fact-l-colls =
    { $n ->
        [one] { $t } colección
       *[other] { $t } colecciones
    }
weavero-lo-fact-l-tags =
    { $n ->
        [one] { $t } etiqueta
       *[other] { $t } etiquetas
    }
