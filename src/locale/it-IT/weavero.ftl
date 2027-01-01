# Weavero -- Italian (it-IT).
# Machine-assisted translation; corrections by native speakers welcome.
# Source: locale/en-US/weavero.ftl. Terms Weavero shares with Zotero follow
# Zotero's own it-IT translation.

weavero-backlinks-header =
    .label = { $count ->
        [one] { $count } Link in entrata
       *[other] { $count } Link in entrata
    }
weavero-backlinks-sidenav =
    .tooltiptext = Link in entrata (Weavero)
weavero-links-header =
    .label = { $count ->
        [one] { $count } Link a elementi
       *[other] { $count } Link a elementi
    }
weavero-links-sidenav =
    .tooltiptext = Link a elementi (Weavero)
weavero-pref-links-mode-title = Modalità di visualizzazione
weavero-pref-links-mode-desc = <strong>Nel testo</strong>: formattato; altrimenti testo semplice. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-links-mode-inline =
    .label = Nel testo
weavero-pref-links-mode-icon =
    .label = Icona e popup
weavero-pref-links-show = Mostra:
weavero-pref-links-show-urls =
    .label = URL
weavero-pref-links-show-zotero =
    .label = Link di Zotero
weavero-pref-links-show-app =
    .label = Link ad app
weavero-pref-links-show-markdown =
    .label = Markdown nei commenti
weavero-pref-links-markdown-desc = Markdown: <strong>**grassetto**</strong>, <em>*corsivo*</em>, ~~barrato~~, <span data-l10n-name="mono">`code`</span>, <span data-l10n-name="mono2">[label](url)</span>.
# The shared link settings (DEC-47): comments AND notes; greyed only when both are off.
weavero-pref-links-shared-title = Link nei commenti e nelle note
weavero-pref-links-shared-desc = Per commenti e note; in grigio solo se entrambi sono disattivati.
weavero-pref-links-schemes-title = Schemi dei link ad app
weavero-pref-links-schemes-desc = Schemi aperti come link; richiedono <strong>Link ad app</strong> sopra.
weavero-pref-links-schemes-no-confirm =
    .label = Apri senza finestra di conferma
weavero-pref-links-schemes-no-confirm-desc = Un link da una biblioteca di gruppo chiede comunque la prima volta.
weavero-pref-links-scheme-magnet =
    .label = magnet:
    .tooltiptext = Link magnet di torrent
weavero-pref-links-scheme-mailto =
    .label = mailto:
    .tooltiptext = Indirizzi email
weavero-pref-links-scheme-skype =
    .label = skype:
    .tooltiptext = Chiamate / chat Skype
weavero-pref-links-scheme-sms =
    .label = sms:
    .tooltiptext = Messaggi SMS
weavero-pref-links-scheme-spotify =
    .label = spotify:
    .tooltiptext = Brani / playlist Spotify
weavero-pref-links-scheme-tel =
    .label = tel:
    .tooltiptext = Numeri di telefono
weavero-pref-links-scheme-discord =
    .label = discord://
    .tooltiptext = Server Discord
weavero-pref-links-scheme-evernote =
    .label = evernote://
    .tooltiptext = Note Evernote
weavero-pref-links-scheme-figma =
    .label = figma://
    .tooltiptext = File Figma
weavero-pref-links-scheme-file =
    .label = file://
    .tooltiptext = File locali (chiede conferma prima di aprire)
weavero-pref-links-remote-file =
    .label = Consenti i link a file su altri computer (condivisioni di rete)
weavero-pref-links-remote-file-desc = Ogni link chiede una volta; spento, scorda i permessi.
weavero-pref-links-scheme-ftp =
    .label = ftp://
    .tooltiptext = Server FTP
weavero-pref-links-scheme-msteams =
    .label = msteams://
    .tooltiptext = Microsoft Teams
weavero-pref-links-scheme-notion =
    .label = notion://
    .tooltiptext = Pagine Notion
weavero-pref-links-scheme-obsidian =
    .label = obsidian://
    .tooltiptext = Note Obsidian
weavero-pref-links-scheme-slack =
    .label = slack://
    .tooltiptext = Canali Slack
weavero-pref-links-scheme-vscode =
    .label = vscode://
    .tooltiptext = Aree di lavoro / file di VS Code
weavero-pref-links-scheme-zoom =
    .label = zoommtg://
    .tooltiptext = Riunioni Zoom
weavero-pref-links-view-icons =
    .label = Icone sulle annotazioni nella vista del documento
weavero-pref-links-view-icons-desc = Badge sulle annotazioni con link o correlati. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-links-apply-title = Applica a
weavero-pref-links-apply-library = Biblioteca:
weavero-pref-links-apply-items-list =
    .label = Lista degli elementi
weavero-pref-links-apply-annotations-panel =
    .label = Pannello delle annotazioni
weavero-pref-links-apply-reader = Lettore:
weavero-pref-links-apply-reader-sidebar =
    .label = Barra laterale
weavero-pref-links-apply-document-view =
    .label = Vista del documento
weavero-pref-links-apply-notes = Note:
weavero-pref-links-apply-note-editor =
    .label = Editor delle note
    .tooltiptext = Link e Markdown nell’editor delle note
weavero-pref-links-apply-notes-pane =
    .label = Riquadro delle note
    .tooltiptext = Link nella lista delle note del riquadro contestuale (Tutte le note)
weavero-pref-links-apply-notes-list =
    .label = Lista degli elementi
    .tooltiptext = Link nei titoli delle note nella lista degli elementi
weavero-pref-links-apply-desc = Le superfici in cui Weavero mostra i link e il Markdown delle annotazioni.
weavero-pref-links-internal-title = Navigazione dei link interni
weavero-pref-links-internal-desc = <strong>Ctrl/Cmd+clic</strong> apre un link interno in vista divisa:
weavero-pref-links-internal-horizontal =
    .label = Divisione orizzontale
weavero-pref-links-internal-vertical =
    .label = Divisione verticale
weavero-pref-uri-enable =
    .aria-label = Attiva le utilità URI
weavero-pref-uri-desc = Voci del clic destro che copiano link <span data-l10n-name="mono">zotero://</span>. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-uri-copy-item =
    .label = “Copia link zotero://select” / “Copia link zotero://open” nei menu degli elementi
weavero-pref-uri-copy-item-desc = Copia un link <span data-l10n-name="mono">zotero://select/…</span> all’elemento.
weavero-pref-uri-copy-collection =
    .label = “Copia link della collezione” / “Copia link della ricerca salvata”
weavero-pref-uri-copy-collection-desc = Clic destro su una collezione: una voce per copiarne il link.
weavero-pref-relations-add-related =
    .label = “Aggiungi elemento correlato…” nel menu della lista degli elementi
weavero-pref-relations-add-related-desc = Collega alla selezione elementi scelti in una finestra. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-relations-chain-badge =
    .label = Badge a catena sulle righe delle annotazioni con elementi correlati
weavero-pref-relations-chain-badge-desc = Nella lista degli elementi: una catena accanto alle annotazioni con correlati.
weavero-pref-relations-backlinks =
    .label = “Link in entrata” nel riquadro degli elementi
weavero-pref-relations-backlinks-desc = I commenti e le note che rimandano all’elemento selezionato.
weavero-pref-relations-item-links =
    .label = “Link a elementi” nel riquadro degli elementi
weavero-pref-relations-item-links-desc = Gli elementi a cui rimandano le sue note e i suoi commenti.
weavero-pref-relations-children-scope =
    .label = Conta ed elenca i tag e gli elementi correlati dei figli nelle sezioni Tag e Correlazioni
weavero-pref-relations-children-scope-desc = Numeri accanto a Tag e Correlazioni; un clic filtra. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-relations-references =
    .label = Segna i riferimenti che hai nei popup delle citazioni di un PDF
weavero-pref-relations-references-desc = Segna i riferimenti che hai, con pulsanti per aprirli.
weavero-pref-relations-references-marks =
    .label = Segna le voci della lista dei riferimenti bibliografici
weavero-pref-relations-references-marks-desc = Un punto accanto ai riferimenti che hai, un anello accanto agli altri.
weavero-pref-relations-references-author =
    .label = Mostra l’affiliazione e i riferimenti di un autore nella prima pagina
weavero-pref-relations-references-author-desc = Punta un nome sotto il titolo, o il suo segno.
# The card on the mark beside an author's name. $names: "A. Lostrel, B. Mirov"; $n: how many are not named (2 or more).
weavero-mark-card-shared = In comune con { $names }
weavero-mark-card-shared-more = In comune con { $names } e altri { $n }
# The card on an author's name under the title: the paper's references by that name. $n: how many, $total: the whole list.
weavero-author-card-count = { $n } di { $total } riferimenti con questo nome
weavero-author-card-none = Nessun riferimento con questo nome nell’elenco di questo articolo.
# $n: references that print the last name alone.
weavero-author-card-maybe = { $n } possibili, solo il cognome
# $n: references whose list of authors is cut.
weavero-author-card-cut =
    { $n ->
        [one] { $n } altro finisce con “et al.” e può includere questo autore.
       *[other] { $n } altri finiscono con “et al.” e possono includere questo autore.
    }
# $n: references that print the name where no author was read (an editor, a title, a list read in part).
weavero-author-card-unread =
    { $n ->
        [one] { $n } altro riporta questo nome al di fuori degli autori che Weavero ha potuto leggere.
       *[other] { $n } altri riportano questo nome al di fuori degli autori che Weavero ha potuto leggere.
    }
weavero-pref-relations-references-section =
    .label = “Riferimenti bibliografici” nel riquadro degli elementi del lettore
weavero-pref-relations-references-section-desc = L’elenco dei riferimenti dell’articolo e quanti ne hai.
weavero-pref-relations-references-citedby =
    .label = “Articoli che lo citano” nel riquadro degli elementi
weavero-pref-relations-references-citedby-desc = Articoli che lo citano; il suo DOI va a OpenAlex. <a data-l10n-name="guide-link">Approfondisci</a>
# The section's name until 1.4.0-beta.3, for the search of Zotero's Settings only: never shown.
weavero-pref-relations-references-citedby-search = Citato da
weavero-pref-relations-references-setlists =
    .label = Liste per una collezione o più elementi
weavero-pref-relations-references-setlists-desc = Riquadro degli elementi: lavori comuni, citanti e mancanti.
weavero-pref-relations-references-citedby-auto =
    .label = Chiedi automaticamente a OpenAlex gli articoli che lo citano
weavero-pref-relations-references-citedby-auto-desc = Anche articoli simili, numeri di citazioni, preprint e riferimenti di OpenAlex.
weavero-pref-relations-references-card-buttons = Pulsanti della scheda del riferimento:
weavero-pref-relations-references-card-tab =
    .label = Nuova scheda
weavero-pref-relations-references-card-split =
    .label = Vista divisa
weavero-pref-relations-references-card-window =
    .label = Nuova finestra
weavero-pref-relations-references-card-external =
    .label = Visualizzatore esterno
weavero-pref-relations-references-card-online =
    .label = Visualizza online
weavero-pref-relations-references-card-buttons-desc = I pulsanti sotto un articolo, in Riferimenti e nei Feed.
weavero-pref-relations-references-sdt-build =
    .label = Genera i dati di struttura di Zotero per tutti i PDF
weavero-pref-relations-references-sdt-build-desc = Genera i dati di struttura dei PDF mentre sei via. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-sdt-build-warn-title = Generare i dati di struttura di tutti i tuoi PDF?
weavero-sdt-build-warn-intro =
    { $count ->
        [0] Ogni PDF ha già i suoi dati di struttura.
        [one] Zotero genererà i dati di struttura di { $count } PDF che non li ha.
       *[other] Zotero genererà i dati di struttura dei { $count } PDF che non li hanno.
    }
weavero-sdt-build-warn-time = Tempo: circa { $time } in background, solo mentre non usi il computer.
weavero-sdt-build-warn-disk = Disco: circa { $disk } in più, in un file accanto a ogni PDF.
weavero-sdt-build-warn-sync = Nulla viene sincronizzato o caricato: ogni computer genera i propri.
weavero-sdt-build-warn-cache = La cache di Zotero stesso (.zotero-sdt-cache), eliminabile in qualsiasi momento.
weavero-sdt-build-warn-ok = Genera
weavero-sdt-build-dur =
    { $unit ->
        [minutes] { $lo }–{ $hi } minuti
        [days] { $lo }–{ $hi } giorni
       *[hours] { $lo }–{ $hi } ore
    }
weavero-sdt-build-dur-one =
    { $unit ->
        [minutes] { $n ->
            [one] { $n } minuto
           *[other] { $n } minuti
        }
        [days] { $n ->
            [one] { $n } giorno
           *[other] { $n } giorni
        }
       *[hours] { $n ->
            [one] { $n } ora
           *[other] { $n } ore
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
weavero-sdt-build-status-counting = Conteggio dei tuoi PDF: { $done } di { $total }…
weavero-sdt-build-status-run =
    { $wait ->
        [reader] In attesa mentre si apre un PDF: { $done } di { $total } PDF, mancano circa { $left }.
        [busy] In attesa mentre Zotero legge un altro PDF: { $done } di { $total } PDF, mancano circa { $left }.
        [memory] In attesa finché la memoria è scarsa: { $done } di { $total } PDF, mancano circa { $left }.
        [active] In attesa mentre usi il computer: { $done } di { $total } PDF, mancano circa { $left }.
       *[none] Generazione: { $done } di { $total } PDF, mancano circa { $left }.
    }
weavero-sdt-build-status-start = In attesa di iniziare.
weavero-sdt-build-status-paused = In pausa.
weavero-sdt-build-status-zotero = Zotero genera da sé i dati di struttura dei tuoi PDF.
weavero-sdt-build-pause = Pausa
weavero-sdt-build-resume = Riprendi
weavero-sdt-build-stop = Interrompi
weavero-sdt-build-status-uptodate = I dati di struttura sono aggiornati
weavero-sdt-build-status-later =
    { $n ->
        [one] Resta { $n } PDF per il prossimo passaggio.
       *[other] Restano { $n } PDF per il prossimo passaggio.
    }
weavero-sdt-build-details = Dettagli…
weavero-sdt-stats-title = Le tue biblioteche
weavero-sdt-stats-pdfs = PDF: { $n }
weavero-sdt-stats-built = Con dati di struttura: { $n }
weavero-sdt-stats-failed = Illeggibili per Zotero: { $n }
weavero-sdt-stats-other = Non generati per un altro motivo: { $n }
weavero-sdt-stats-todo = Non ancora generati: { $n }
weavero-sdt-stats-disk = Spazio su disco usato: { $size }
weavero-sdt-stats-missing = PDF senza dati di struttura: { $n }
weavero-sdt-stats-time = Tempo stimato per generarli: { $time }
weavero-sdt-stats-space = Spazio su disco stimato: { $size }
weavero-sdt-det-title = Generazione dei dati di struttura
weavero-sdt-det-progress = Avanzamento
weavero-sdt-det-off = La generazione è disattivata.
weavero-sdt-det-run = Questo passaggio: { $done } PDF esaminati su { $total }, { $built } generati.
weavero-sdt-det-current = In generazione: { $title }
weavero-sdt-det-left = Tempo rimanente: circa { $left }
weavero-sdt-det-failed-title = PDF che Zotero non è riuscito a leggere
weavero-sdt-det-other-title = PDF non generati per un altro motivo
weavero-sdt-det-none = Nessuno.
weavero-sdt-det-more =
    { $n ->
        [one] … e { $n } altro PDF.
       *[other] … e altri { $n } PDF.
    }
weavero-sdt-det-why =
    { $why ->
        [file] il suo file non è su questo computer
        [library] in una biblioteca esclusa dalla generazione
        [slow] non generato entro { $min } minuti
       *[other] non ancora generato
    }
weavero-sdt-det-why-after = { " " }— { $why }
weavero-sdt-det-show = Mostra nella biblioteca
# Remove Built Data (modules/sdt-build.ts): see en-US.
weavero-pref-relations-references-sdt-clean-desc = Elimina i dati generati e le cache; si rigenerano quando servono.
weavero-sdt-clean-measuring = Misurazione dei dati generati…
weavero-sdt-clean-size =
    { $index ->
        [yes] { $count ->
            [0] Dati generati: { $size } (“Articoli che lo citano”)
            [1] Dati generati: { $size } ({ $count } documento, “Articoli che lo citano”)
           *[other] Dati generati: { $size } ({ $count } documenti, “Articoli che lo citano”)
        }
       *[no] { $count ->
            [0] Dati generati: { $size }
            [1] Dati generati: { $size } ({ $count } documento)
           *[other] Dati generati: { $size } ({ $count } documenti)
        }
    }
weavero-sdt-clean-button = Elimina i dati generati…
weavero-sdt-clean-running = Eliminazione dei dati generati: { $done } di { $total } documenti…
weavero-sdt-clean-done =
    { $count ->
        [0] Dati generati eliminati: { $size }.
        [1] Dati generati eliminati: { $size } ({ $count } documento).
       *[other] Dati generati eliminati: { $size } ({ $count } documenti).
    }
weavero-sdt-clean-done-failed =
    { $failed ->
        [1] Dati generati eliminati: { $size }. { $failed } file non è stato eliminato: forse un altro programma lo sta usando. Riprova più tardi.
       *[other] Dati generati eliminati: { $size }. { $failed } file non sono stati eliminati: forse un altro programma li sta usando. Riprova più tardi.
    }
weavero-sdt-clean-warn-title = Eliminare i dati generati?
weavero-sdt-clean-warn-intro =
    { $count ->
        [0] Verranno eliminati { $size }: le cache di Weavero e l’indice di “Articoli che lo citano”.
        [1] Verranno eliminati { $size }: il file .zotero-sdt-cache di { $count } documento e l’indice di “Articoli che lo citano”.
       *[other] Verranno eliminati { $size }: i file .zotero-sdt-cache di { $count } documenti e l’indice di “Articoli che lo citano”.
    }
weavero-sdt-clean-warn-back = Non si perde nulla: viene rigenerato quando lo apri nel suo lettore.
weavero-sdt-clean-warn-off = “Genera i dati di struttura di Zotero per tutti i PDF” viene disattivato.
weavero-sdt-clean-warn-kept = I tuoi dati restano: indici, segnalibri, gruppi di schede, sessioni.
weavero-sdt-clean-warn-ok = Elimina
# Cited by paused for the free space on the disk of Zotero's data directory ($free,
# $min: sizes as Settings writes them), or writes of its index that failed lately
# ($count files): Settings' note under Remove Built Data (cited-by.ts
# _wvCbDiskNoteL10n; code review safety-5).
weavero-citedby-low-disk = “Articoli che lo citano” è in pausa: { $free } liberi, meno di { $min }.
weavero-citedby-write-failed =
    { $count ->
        [one] “Articoli che lo citano” non è riuscito a salvare di recente { $count } file del suo indice. Controlla lo spazio libero e i permessi della directory dei dati di Zotero.
       *[other] “Articoli che lo citano” non è riuscito a salvare di recente { $count } file del suo indice. Controlla lo spazio libero e i permessi della directory dei dati di Zotero.
    }
weavero-pref-relations-open-related =
    .label = Sottomenu “Apri elemento correlato” nel lettore
weavero-pref-relations-open-related-desc = Apre ogni correlato nel lettore o in una nuova finestra.
weavero-pref-relations-libraries-tint =
    .label = Colora le righe delle biblioteche collegate nel riquadro degli elementi
weavero-pref-relations-libraries-tint-desc = Evidenzia la biblioteca dell’elemento tra le collezioni.
weavero-pref-filters-ann-sort =
    .label = Ordinamento delle annotazioni nel lettore
weavero-pref-filters-ann-sort-desc = Per posizione o data, dal menu delle Annotazioni. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-filters-card-date-added =
    .label = Mostra la data di inserimento sulle annotazioni
weavero-pref-filters-card-date-modified =
    .label = Mostra la data di modifica sulle annotazioni
weavero-pref-filters-card-dates-desc = Date sotto ogni annotazione; per documento, dal menu.
weavero-pref-filters-items-tree =
    .label = Pannello dei filtri della lista degli elementi
weavero-pref-filters-items-tree-desc = Il pulsante ▾ accanto alla ricerca, con i filtri. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-filters-read-status =
    .label = Filtro Stato di lettura
weavero-pref-filters-read-status-desc = Una riga Stato di lettura nel filtro, con un plugin di letture.
weavero-pref-filters-item-count =
    .label = Conteggio dettagliato degli elementi
weavero-pref-filters-item-count-desc = Elementi · allegati · note · annotazioni, separati. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-filters-selection-target =
    .label = Destinazione della selezione a tre stati
weavero-pref-filters-selection-target-desc = Caselle che limitano Ctrl+A a genitori, allegati o annotazioni.
weavero-pref-filters-collapse-advanced =
    .label = Comprimi la Ricerca avanzata tornando alla Ricerca veloce
weavero-pref-filters-collapse-advanced-desc = Comprimere la Ricerca avanzata torna alla Ricerca veloce se si può.
weavero-pref-filters-tabs-library =
    .label = Filtro per biblioteca nel menu delle schede
weavero-pref-filters-tabs-library-desc = Una casella per biblioteca ne nasconde le schede. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-filters-tabs-file-type =
    .label = Filtro a imbuto nel menu delle schede
weavero-pref-filters-tabs-file-type-desc = Un imbuto filtra l’elenco per tipo, biblioteca e tag.
weavero-pref-bookmarks-library =
    .label = Segnalibri della biblioteca
weavero-pref-bookmarks-library-desc = Un menu Segnalibri nella barra delle collezioni. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-bookmarks-library-autohide =
    .label = Nascondi automaticamente il pulsante dei segnalibri della biblioteca quando è vuoto
weavero-pref-bookmarks-collection-scroll-title = Dove appare una collezione aperta da un segnalibro
weavero-pref-bookmarks-collection-scroll-desc = Dove il riquadro delle collezioni porta una collezione salvata:
weavero-pref-bookmarks-collection-scroll-top =
    .label = In cima al riquadro (predefinito)
weavero-pref-bookmarks-collection-scroll-native =
    .label = Comportamento di Zotero: scorre solo quanto serve
weavero-pref-bookmarks-document =
    .label = Segnalibri del documento
weavero-pref-bookmarks-document-desc = Una scheda Segnalibri nel lettore; trascinaci un’annotazione.
weavero-pref-bookmarks-document-autohide =
    .label = Nascondi automaticamente la scheda dei segnalibri del documento quando è vuota
weavero-pref-bookmarks-library-in-reader =
    .label = Mostra la scheda dei segnalibri della biblioteca nel lettore
weavero-pref-bookmarks-library-in-reader-desc = Segnalibri di biblioteca nel lettore; Ctrl+clic li unisce.
weavero-pref-bookmarks-page-numbers =
    .label = Mostra i numeri di pagina accanto ai segnalibri del documento
weavero-pref-bookmarks-page-numbers-desc = Per un documento: clic destro sulla scheda Segnalibri.
weavero-pref-tabs-groups =
    .label = Gruppi di schede nella barra delle schede
weavero-pref-tabs-groups-desc = Clic destro → “Raggruppa la scheda”. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-tabs-split-view =
    .label = Vista divisa
weavero-pref-tabs-split-view-desc = Clic destro → “Aggiungi vista divisa”. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-tabs-split-dock-desc = Clic destro → “Blocca scheda” per tenerla a sinistra.
weavero-pref-tabs-split-footer =
    .label = Mostra un’etichetta su ogni lato il cui riquadro degli elementi è chiuso
weavero-pref-tabs-split-footer-desc = Un lato senza riquadro mostra il titolo della scheda in un angolo.
weavero-pref-tabs-library-pin-name =
    .label = Mostra il nome della scheda della biblioteca quando è appuntata
weavero-pref-tabs-library-pin-name-desc = Le schede di biblioteca appuntate mostrano il nome; ognuna sceglie.
weavero-pref-tabs-sessions =
    .label = Sessioni di schede
weavero-pref-tabs-sessions-desc = Insiemi di schede con nome, da “Elenca tutte le schede”.
weavero-pref-tabs-session-bm-confirm =
    .label = Chiedi prima che un segnalibro di sessione cambi sessione
weavero-pref-tabs-session-bm-confirm-desc = Chiede prima che un segnalibro di sessione sostituisca le schede.
weavero-pref-tabs-window-icons =
    .label = Icone della barra delle applicazioni per ogni finestra (Windows)
weavero-pref-tabs-window-icons-desc = Ogni finestra aggiuntiva ha la sua icona. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-tabs-window-icons-desc-native = Ogni finestra aggiuntiva ha la sua icona. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-tabs-windows-only = Solo Windows — nessun effetto su questo sistema.
weavero-pref-tabs-taskbar-buttons =
    .label = Pulsante separato nella barra delle applicazioni per ogni finestra (Windows)
weavero-pref-tabs-taskbar-buttons-desc = Ogni finestra aggiuntiva ha il suo pulsante nella barra.
weavero-pref-tabs-taskbar-buttons-desc-native = Ogni finestra aggiuntiva ha il suo pulsante nella barra.
weavero-pref-tabs-progress-window =
    .label = Pulsanti per ridurre a icona e ingrandire la finestra «Trova il full text»
weavero-pref-tabs-progress-window-desc = La finestra di «Trova il full text» si riduce e si ingrandisce.
weavero-pref-tabs-title-glyphs =
    .label = Simbolo del tipo di finestra nei titoli delle finestre
weavero-pref-tabs-title-glyphs-desc = Un segno nel titolo: ⚓ prima, ■ principale, ● lettore. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-tabs-title-glyphs-desc-native = Un segno nel titolo: ⚓ la prima, ■ le altre. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-tabs-window-name-title = Nome della finestra nel titolo della finestra
weavero-pref-tabs-window-name-desc = Il nome di una finestra rinominata nella barra e in Alt+Tab.
weavero-pref-tabs-window-name-off =
    .label = Disattivato
weavero-pref-tabs-window-name-prefix =
    .label = Prima del titolo
weavero-pref-tabs-window-name-replace =
    .label = Sostituisci il titolo
weavero-pref-titlebar-title = Nascondi la barra del titolo
weavero-pref-titlebar-enable =
    .aria-label = Nascondi la barra del titolo (stile Firefox)
weavero-pref-titlebar-desc = Una barra da browser sostituisce quella del titolo; Alt per i menu.
weavero-pref-titlebar-apply = Applica a:
weavero-pref-titlebar-main =
    .label = Finestra principale
weavero-pref-titlebar-reader =
    .label = Finestra del lettore
weavero-pref-titlebar-note =
    .label = Finestra della nota
weavero-pref-titlebar-plugins-manager =
    .label = Gestione dei plugin
weavero-pref-titlebar-note-deck =
    .label = Apri le note in una finestra che ospita schede
weavero-pref-titlebar-note-deck-desc = Note in una finestra da lettore che accetta schede trascinate.
weavero-pref-mainwin-native-note = Questo Zotero apre le sue finestre; opzioni finestra di Weavero disattivate.
weavero-pref-mainwin-enable =
    .label = Apri nuove finestre principali
weavero-pref-mainwin-enable-desc = Una seconda finestra principale: Ctrl+N o ⌘N. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-mainwin-restore =
    .label = Ripristina le finestre aggiuntive al riavvio
weavero-pref-mainwin-restore-desc = Riapre le finestre aggiuntive che avevi aperte quando Zotero si riavvia.
weavero-pref-mainwin-adv-shortcut =
    .label = Ctrl+Maiusc+F / ⇧⌘F apre la Ricerca avanzata in una nuova finestra
weavero-pref-mainwin-adv-shortcut-desc = La scorciatoia della Ricerca avanzata apre una nuova finestra.
weavero-pref-mainwin-adv-hide-panes =
    .label = Nascondi i riquadri laterali nella finestra della Ricerca avanzata
weavero-pref-mainwin-adv-hide-panes-desc = La finestra mostra solo la ricerca e i suoi risultati.
weavero-pref-reader-pane-title = Riquadro degli elementi nelle finestre separate del lettore
weavero-pref-reader-pane-enable =
    .label = Mostra un riquadro degli elementi accanto al lettore nelle finestre separate
weavero-pref-reader-pane-desc = Un riquadro degli elementi accanto al lettore nelle sue finestre.
weavero-pref-columns-desc = Attivale dal menu dell’intestazione delle colonne. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-columns-annotations =
    .label = Colonna “Annotazioni”
weavero-pref-columns-annotations-desc = Quante annotazioni hanno gli allegati dell’elemento.
weavero-pref-columns-tags-auto =
    .label = Colonna “Tag” — aggiungi il numero di tag automatici
weavero-pref-columns-tags-auto-desc = Conta anche i tag automatici; ogni finestra può scegliere.
weavero-pref-columns-related =
    .label = Colonna “Correlazioni”
weavero-pref-columns-related-desc = Numero di elementi correlati per riga.
weavero-pref-columns-backlinks =
    .label = Colonna “Link in entrata”
weavero-pref-columns-backlinks-desc = Quanti commenti e note rimandano all’elemento.
weavero-pref-columns-item-links =
    .label = Colonna “Link a elementi”
weavero-pref-columns-item-links-desc = A quanti elementi rimandano le sue note e i suoi commenti.
weavero-pref-columns-ext-links =
    .label = Colonna “Link esterni”
weavero-pref-columns-ext-links-desc = Quanti link web e ad app contengono le sue note e i commenti.
weavero-pref-itemslist-title-lines = Titoli nella lista degli elementi
weavero-pref-itemslist-title-lines-off =
    .label = Una riga
weavero-pref-itemslist-title-lines-fixed =
    .label = Altezza fissa
weavero-pref-itemslist-title-lines-adaptive =
    .label = Adatta a ogni titolo
weavero-pref-itemslist-title-lines-lead = { $mode ->
        [fixed] Altezza di
       *[other] Fino a
    }
weavero-pref-itemslist-title-lines-unit = { $count ->
        [one] riga
       *[other] righe
    }
weavero-pref-itemslist-title-lines-desc = Righe alte questo numero di linee, o quanto serve al titolo.
weavero-pref-itemslist-added-by =
    .label = Mostra Aggiunto da per le annotazioni
weavero-pref-itemslist-added-by-desc = Nelle biblioteche di gruppo, l’autore dell’annotazione accanto.
weavero-pref-itemslist-added-by-colors =
    .label = Usa un colore diverso per ogni utente in Aggiunto da
weavero-pref-itemslist-added-by-colors-desc = Ogni nome in un colore proprio.
weavero-pref-itemslist-group-glyph =
    .label = Simbolo della biblioteca di gruppo + suggerimento sulle schede
weavero-pref-itemslist-group-glyph-desc = Un simbolo sulle schede di elementi di un gruppo.
weavero-pref-itemslist-tab-ring =
    .label = Schede in stile Firefox: arrotondate, con un contorno sulla scheda selezionata
weavero-pref-itemslist-tab-ring-desc = Schede arrotondate con contorno sulla scelta, come in Firefox.
weavero-pref-itemslist-layout-menu =
    .label = Aspetto → Layout segue la scheda
weavero-pref-itemslist-layout-menu-desc = Nel lettore, <em>Aspetto → Layout</em> gestisce i suoi riquadri.
weavero-pref-itemslist-layout-menu-desc-native = Nel lettore, <em>Aspetto → Layout</em> gestisce i suoi riquadri.
weavero-pref-collections-pane-toggle =
    .label = Pulsante per comprimere / espandere il riquadro delle collezioni
weavero-pref-collections-pane-toggle-desc = Un pulsante all’estremità sinistra della barra. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-collections-tag-selector-handle =
    .label = Maniglia sul Riquadro dei tag: clicca per comprimerlo o espanderlo
weavero-pref-collections-tag-selector-handle-desc = Una pillola sul Riquadro dei tag lo ripiega e lo riapre.
weavero-pref-collections-no-collapse =
    .label = Il ridimensionamento di un riquadro laterale si ferma alla sua larghezza minima
weavero-pref-collections-no-collapse-desc = Trascinare il bordo di un riquadro si ferma alla larghezza minima.
weavero-pref-collections-no-collapse-desc-native = Trascinare il bordo di un riquadro si ferma alla larghezza minima.
weavero-pref-collections-sticky-parents =
    .label = Tieni le collezioni genitrici fissate in alto durante lo scorrimento
weavero-pref-collections-sticky-lead = Fino a
weavero-pref-collections-sticky-unit = { $count ->
        [one] livello
       *[other] livelli
    }
weavero-pref-collections-sticky-parents-desc = Le collezioni genitrici restano fissate in alto. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-collections-search-folders =
    .label = Cartelle per le ricerche salvate
weavero-pref-collections-search-folders-names =
    .label = Leggi le cartelle anche dai nomi delle ricerche (Persone/Studenti/…)
weavero-pref-collections-search-folders-desc = Ricerche salvate in cartelle: trascinane una su una cartella.
weavero-sf-move-to =
    .label = Sposta nella cartella
weavero-sf-unfiled =
    .label = Fuori dalle cartelle
weavero-sf-new-folder =
    .label = Nuova cartella…
weavero-sf-new-subfolder =
    .label = Nuova sottocartella…
weavero-sf-new-search-folder =
    .label = Nuova cartella di ricerche…
weavero-sf-rename-folder =
    .label = Rinomina cartella…
weavero-sf-move-folder =
    .label = Sposta la cartella in
weavero-sf-top-level =
    .label = Livello superiore
weavero-sf-delete-folder =
    .label = Elimina cartella
weavero-sf-folder-name-title = Cartella di ricerche salvate
weavero-sf-folder-name-prompt = Nome della cartella:
weavero-sf-delete-confirm = Eliminare la cartella «{ $name }» e { $count ->
        [one] la sua sottocartella
       *[other] le sue { $count } sottocartelle
    }? Le ricerche salvate al loro interno restano nella tua biblioteca, fuori da qualsiasi cartella.
weavero-sf-name-folder = Dai nomi delle ricerche: { $path }
weavero-bmpane-fold-tip = { $folded ->
        [yes] Espandi i segnalibri
       *[other] Comprimi i segnalibri
    }
weavero-pref-bm-layout = Disposizione dei segnalibri nel riquadro delle collezioni (prova)
weavero-pref-bm-layout-desc = Disposizioni di prova, per tutte le finestre. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-bm-layout-v125 =
    .label = Come in v1.2.5
weavero-pref-bm-layout-tree =
    .label = Nell’albero delle collezioni
weavero-pref-bm-layout-button =
    .label = Pulsante e sezione
# The layout "Button and Section" (bm-layout-button.ts): the Bookmarks dropdown's own entries, the section's menus.
weavero-bm-popup-bookmark = Aggiungi «{ $name }» ai segnalibri
weavero-bm-popup-bookmarked-tip = «{ $name }» è già nei segnalibri
# The collections pane's Collections tab (left-tabs.ts), its tooltip.
weavero-lt-tab-collections = Collezioni
# Row 1's Home button (left-tabs.ts, the header redesign 2026-12-06): its tooltip, and its checkbox in the bar's right-click menu.
weavero-lt-home = Pagina iniziale
weavero-lt-menu-show-home =
    .label = Pagina iniziale
# Row 1's section jumps, layout D (left-jumps.ts, 2026-12-07): a jump's tooltip, and the bar menu's entries; $section is Zotero's own name of the section (My Library, Group Libraries, Feeds).
weavero-lt-jump-menu-goto = Vai a { $section }
weavero-lt-jump-menu-only = Mostra solo { $section }
weavero-lt-jump-menu-all = Mostra tutte le sezioni
# A locked left-pane part's twisty (left-tabs-lock.ts), Zotero's section twisty words.
weavero-ltk-collapse = Comprimi sezione
weavero-ltk-expand = Espandi sezione
# The left-pane tabs' order: a strip button's right-click menu (left-tabs.ts _wvLtMenuFill; Zotero's "Move Column Left", "Reset Section Order").
weavero-lt-menu-move-left =
    .label = Sposta scheda a sinistra
weavero-lt-menu-move-right =
    .label = Sposta scheda a destra
weavero-lt-menu-reset =
    .label = Ripristina l’ordine delle schede
# The bookmarks list's empty text in the dock and tree layouts (bm-layouts.ts emptyL10n; the tabs layout says the reader tab's hint).
weavero-lt-bm-empty = Ancora nessun segnalibro. Fai clic destro qui per aggiungerne uno.
weavero-pref-left-tab-feeds =
    .label = Scheda Feed nel riquadro delle collezioni
weavero-pref-left-tab-feeds-desc = Una scheda Feed accanto a Collezioni, che allora non li elenca.
weavero-lt-feeds-unread = { $count } non letti
weavero-lt-feeds-error =
    { $count ->
        [one] Un feed non è stato aggiornato
       *[other] { $count } feed non sono stati aggiornati
    }
weavero-lt-feeds-empty = Ancora nessun feed
weavero-bmpane-current = Attuale
weavero-bmpane-now-tip = Visualizzato: { $name }. Fai clic per mostrare l’albero delle collezioni con questo elemento.
weavero-bmpane-now-add = Aggiungi ai segnalibri
weavero-bmpane-folder-holds = Contiene “{ $name }”, ora visualizzato
# The funnel above the collections pane (coll-funnel.ts): Settings.
weavero-pref-collections-funnel =
    .label = Imbuto sopra il riquadro delle collezioni
weavero-pref-collections-funnel-desc = Un imbuto che filtra ciò che mostra il riquadro delle collezioni.
weavero-pref-collfunnel-defaults-title = Mostrato per impostazione predefinita
weavero-pref-collfunnel-show-collections =
    .label = Collezioni
weavero-pref-collfunnel-show-searches =
    .label = Ricerche salvate
weavero-pref-collfunnel-show-feeds =
    .label = Feed
weavero-pref-collfunnel-show-special =
    .label = Righe speciali
weavero-pref-collfunnel-show-folders =
    .label = Cartelle delle ricerche salvate
# The libraries the default leaves out. $mode: hidden, only or none; $names: the libraries.
weavero-pref-collfunnel-libs = { $mode ->
        [hidden] Biblioteche nascoste: { $names }
        [only] Biblioteche mostrate: solo { $names }
       *[none] Tutte le biblioteche sono mostrate.
    }
weavero-pref-collfunnel-libs-reset = Reimposta
# The funnel's button. $active: yes when it filters; $parts: what it filters.
weavero-cf-tb-tip = { $active ->
        [yes] Filtro del riquadro delle collezioni: { $parts }
       *[no] Filtra il riquadro delle collezioni
    }
weavero-cf-kind-collections = Collezioni
weavero-cf-kind-searches = Ricerche salvate
weavero-cf-kind-feeds = Feed
weavero-cf-kind-special = Righe speciali
weavero-cf-kind-special-tip = Elementi duplicati, Elementi non collocati, Letti di recente, Elementi ritirati dalla pubblicazione, Le mie pubblicazioni e Cestino
weavero-cf-sec-folders = Cartelle delle ricerche salvate
weavero-cf-title = Filtra le collezioni
weavero-cf-tile-collections = Collezioni — clicca per mostrare solo le collezioni.
weavero-cf-tile-searches = Ricerche salvate — clicca per mostrare solo le ricerche salvate.
weavero-cf-tile-feeds = Feed — clicca per mostrare solo i feed.
weavero-cf-tile-special = Righe speciali (Elementi duplicati, Elementi non collocati, Letti di recente, Elementi ritirati dalla pubblicazione, Le mie pubblicazioni e Cestino) — clicca per mostrare solo queste.
weavero-cf-tile-folders = Cartelle delle ricerche salvate — clicca per mostrare solo queste.
weavero-cf-groups-field = Biblioteche di gruppo
weavero-cf-groups-tip = Digita per trovare una biblioteca di gruppo
weavero-cf-groups-hidden-tip = { $hidden } gruppi su { $total } nascosti in questa finestra
weavero-cf-groups-kind = Biblioteca di gruppo
weavero-cf-groups-any = Una biblioteca di gruppo qualsiasi
weavero-cf-groups-none-match = Nessuna biblioteca di gruppo corrispondente
weavero-cf-groups-none-left = Tutte le biblioteche di gruppo sono scelte
# What a row filters, in the button's tooltip. $mode: only or hide; $names: the chips.
weavero-cf-part = { $mode ->
        [only] solo { $names }
       *[hide] senza { $names }
    }
# The footer's line. $scope: window (this window's own filter) or default.
weavero-cf-scope = { $scope ->
        [window] Filtro proprio di questa finestra
       *[default] Segue il predefinito
    }
    .title = { $scope ->
        [window] Questa finestra si discosta dal filtro predefinito; «Torna al predefinito» lo segue di nuovo.
       *[default] Questa finestra mostra il filtro predefinito, che «Usa come predefinito» modifica.
    }
weavero-cf-use-default = Usa come predefinito
    .title = Rendi questo filtro, così com’è, quello da cui parte ogni finestra
weavero-cf-reset-default = Torna al predefinito
    .title = Torna al filtro predefinito in questa finestra
# Where the funnel leaves nothing in the tree.
weavero-cf-empty = Niente corrisponde all’imbuto.
weavero-cf-empty-clear = Cancella
# A group library pinned as a tile beside My Library (right-click a group in the panel).
weavero-cf-pin =
    .label = Appunta biblioteca
weavero-cf-unpin =
    .label = Rilascia biblioteca
# A pinned group's tile. $name: the group's name.
weavero-cf-pin-tile = { $name } — clic per mostrare solo questa biblioteca, clic destro per rilasciarla.
weavero-pref-collections-sticky-headers =
    .label = Tieni le intestazioni delle sezioni fissate in cima al riquadro degli elementi durante lo scorrimento
weavero-pref-collections-sticky-headers-desc = L’intestazione di ogni sezione resta in cima scorrendo il riquadro.
weavero-pref-abstract-lines =
    .label = Mostra solo le prime quattro righe degli abstract lunghi
weavero-pref-abstract-lines-desc = «Altro» mostra il resto. Disattivato: l’abstract intero, come in Zotero.
weavero-pref-collections-path-tooltip =
    .label = Mostra il percorso completo di una collezione al passaggio del puntatore
weavero-pref-collections-indent-guides =
    .label = Guide di rientro nel riquadro delle collezioni
weavero-pref-collections-indent-guides-desc = Una sottile linea verticale per livello: le collezioni sorelle si allineano.
weavero-pref-plugins-title = Gestione dei plugin
weavero-pref-plugins-extras =
    .label = Aggiunte alla Gestione dei plugin (casella di ricerca, dettagli dei riquadri, finestra normale)
weavero-pref-plugins-extras-desc = Una casella di ricerca e altro in Strumenti → Plugin. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-merge-newest =
    .label = Metti per primo l’elemento aggiunto più di recente e usalo come master
weavero-pref-merge-newest-desc = Nell’unione, il più recente va primo ed è mantenuto. <a data-l10n-name="guide-link">Approfondisci</a>
## Not Duplicates in Duplicate Items (nondup.ts).
weavero-nondup-button = Non duplicati
weavero-nondup-remove-mark = Rimuovi segno
weavero-nondup-menu =
    .label = Non duplicati
weavero-nondup-menu-remove-mark =
    .label = Rimuovi segno
weavero-nondup-notice-title = Non duplicati
weavero-unsaved-read = Weavero non ha potuto leggere questo elenco all’avvio di Zotero, quindi le modifiche fatte ora non vengono salvate. Il file è intatto. Riavviare Zotero per riprovare.
weavero-unsaved-write = Weavero non ha potuto salvare questa modifica: non è stato possibile scrivere il file. La modifica resta valida fino alla chiusura di Zotero.
weavero-unsaved-undone = Weavero non ha potuto salvare questa modifica: non è stato possibile scrivere il file. Tutto è rimasto come prima.
weavero-unsaved-newer = Questo elenco è stato salvato da una versione più recente di Weavero, quindi le modifiche fatte ora non vengono salvate. Il file è intatto. Aggiorna Weavero per modificare l’elenco.
weavero-unsaved-setting = Zotero non ha accettato questa modifica, quindi non è salvata. Riavvia Zotero, poi ripetila.
weavero-unsaved-rights = Questa modifica non è salvata: non hai il permesso di modificare questo elemento nel suo gruppo.
weavero-unsaved-moved = L’annotazione convertita era correlata a:
weavero-rights-tip =
    { $where ->
        [feed] Gli elementi di un feed non possono essere modificati.
       *[group] Non hai il permesso di modificare questo elemento nel suo gruppo.
    }
weavero-unsaved-title-pins = Schede fissate
weavero-nondup-marked =
    { $count ->
        [one] { $count } elemento segnato come non duplicato.
       *[other] { $count } elementi segnati come non duplicati.
    }
weavero-nondup-undo = Annulla
weavero-nondup-pairs-marked =
    { $count ->
        [one] { $count } coppia segnata come non duplicata
       *[other] { $count } coppie segnate come non duplicate
    }
weavero-nondup-mode-title = Elementi duplicati
weavero-nondup-mode-dup = Duplicati
weavero-nondup-mode-not = Non duplicati
weavero-nondup-mode-both = Entrambi
weavero-pref-nondup-title = Non duplicati
weavero-pref-nondup-desc = Weavero conserva “Non duplicati”; gli elementi restano invariati.
weavero-pref-nondup-count =
    { $count ->
        [0] Nessuna coppia segnata come non duplicata.
        [one] { $count } coppia segnata come non duplicata.
       *[other] { $count } coppie segnate come non duplicate.
    }
weavero-pref-nondup-waiting = { $count } attendono elementi che non sono su questo computer.
weavero-pref-nondup-import = Importa…
weavero-pref-nondup-export = Esporta…
weavero-pref-nondup-imported = { $added } coppie importate; { $already } già presenti; { $waiting } attendono elementi che non sono su questo computer; { $missing } librerie non trovate.
weavero-pref-nondup-import-failed = Questo file non è un file di elenco “non duplicati”.

weavero-pref-defatt-title = Allegato predefinito
weavero-pref-defatt-enable =
    .label = Apri un allegato o una nota scelti invece della scelta automatica di Zotero
weavero-pref-defatt-desc = Clic destro: <b>▶️ Imposta come allegato predefinito</b>.
weavero-pref-defatt-sort-default =
    .label = Mostra per primo l’allegato predefinito nella lista degli allegati
weavero-pref-defatt-sort-auto =
    .label = Mostra per prima la scelta automatica di Zotero quando non è impostato un predefinito
weavero-pref-defatt-mark-auto =
    .label = Segna la scelta automatica con un ▷ attenuato nella lista degli elementi e nel riquadro degli elementi
weavero-pref-defatt-sort-desc = Ciò che si apre va in cima; <b>▷</b> attenuato: scelta di Zotero.
weavero-pref-defatt-import = Le scelte di un altro plugin in Biblioteca personale sono importabili.
weavero-pref-ext-viewer-title = Visualizzatore esterno
weavero-pref-ext-viewer-enable =
    .label = “Apri nel visualizzatore esterno” nei menu degli elementi / delle schede
weavero-pref-ext-viewer-desc = Apre l’allegato migliore nell’app del sistema.
weavero-pref-undo-title = Annulla
weavero-pref-undo-buttons =
    .label = Frecce Annulla / Ripeti nella barra degli strumenti del lettore
weavero-pref-undo-buttons-desc = Annulla o ripeti l’ultimo passo del lettore. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-link-preview-title = Anteprime dei link
weavero-pref-link-preview-entry =
    .label = Evidenzia l’intero riferimento nelle anteprime dei link
weavero-pref-link-preview-entry-desc = Colora ogni riga della voce citata nell’anteprima.
weavero-pref-outline-highlight =
    .label = Evidenzia il testo del titolo quando clicchi una voce dell’indice
weavero-pref-outline-highlight-desc = Fa lampeggiare il titolo nella pagina al clic. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-outline-page-numbers =
    .label = Mostra i numeri di pagina accanto alle voci dell’indice
weavero-pref-outline-page-numbers-desc = Per un documento: clic destro sulla scheda Indice del lettore.
weavero-pref-outline-size-title = Dimensione del testo dell’indice
weavero-pref-outline-size-desc = Tranne <strong>Fissa</strong>, segue <em>Aspetto → Dimensione del font</em>.
weavero-pref-outline-size-zotero =
    .label = Indice di Zotero (predefinito)
weavero-pref-outline-size-item-pane =
    .label = Riquadro degli elementi di Zotero
weavero-pref-outline-size-zotero-px =
    .label = Indice di Zotero, { $px } px (predefinito)
weavero-pref-outline-size-item-pane-px =
    .label = Riquadro degli elementi di Zotero, { $px } px
weavero-pref-outline-size-fixed =
    .label = Fissa:
weavero-pref-outline-size-px =
    .label = { $px } px
weavero-pref-outline-keys-title = Scorciatoie da tastiera per aggiungere voci
weavero-pref-outline-keys-desc = Clicca una casella e premi i tasti; valgono nel lettore.
weavero-pref-outline-key-selection = Aggiungi il testo selezionato
weavero-pref-outline-key-remove = Rimuovi
weavero-pref-outline-key-pin = Fissa un punto
weavero-pref-outline-key-page-top = Inizio pagina (PDF)
weavero-pref-outline-key-page-bottom = Fine pagina (PDF)
weavero-pref-notes-outline =
    .label = Indice accanto alle note
weavero-pref-notes-outline-desc = I titoli della nota, in un riquadro a sinistra. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-notes-folding =
    .label = Frecce di ripiegamento su titoli ed elenchi delle note
weavero-pref-notes-folding-desc = Frecce davanti a titoli ed elenchi ripiegano ciò che segue.
weavero-pref-notes-citations =
    .label = Citazioni dopo i link di Zotero nelle note
weavero-pref-notes-citations-desc = Clic destro su un link <code data-l10n-name="scheme">zotero://</code> di una nota: aggiunge la citazione dopo.
weavero-pref-annpane-reader-funnel =
    .label = Imbuto sopra il lettore
weavero-pref-annpane-reader-funnel-desc = Filtra le annotazioni nella pagina e nel riquadro: colore, tag…
weavero-pref-annpane-funnel =
    .label = Imbuto accanto alla casella di ricerca del riquadro
weavero-pref-annpane-funnel-desc = Filtra solo il riquadro; la pagina mostra tutto. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-annpane-selector-handle =
    .label = Maniglia sul selettore di colori e tag di Zotero in fondo al riquadro
weavero-pref-annpane-selector-handle-desc = Una pillola sul bordo del selettore lo ripiega e lo riapre.
weavero-pref-annpane-types-title = Tipi di annotazione mostrati nel riquadro
weavero-pref-annpane-types-desc = Un tipo non selezionato esce dal riquadro, ma non dalla pagina.
weavero-pref-annpane-type-highlight =
    .label = Evidenziature
weavero-pref-annpane-type-underline =
    .label = Sottolineature
weavero-pref-annpane-type-note =
    .label = Note
weavero-pref-annpane-type-image =
    .label = Immagini
weavero-pref-annpane-type-ink =
    .label = A mano libera
weavero-pref-annpane-type-text =
    .label = Testo
weavero-pref-about-title = Informazioni
weavero-pref-about-homepage = Pagina principale — GitHub
weavero-pref-about-bug-report = Segnalazione di bug / richiesta di funzionalità

# ---- Menus (localisation slice 2, 2026-11-11) ---------------------------
weavero-menu-copy-as =
    .label = Copia come
weavero-menu-copy-as-citation =
    .label = Citazione
weavero-menu-copy-as-bibliography =
    .label = Bibliografia
weavero-menu-copy-as-citation-key =
    .label = Chiave di citazione
weavero-menu-copy-as-select-link =
    .label = { $collection ->
        [yes] Link zotero://select (includi la collezione)
       *[no] Link zotero://select
    }
weavero-menu-copy-as-select-links-separate =
    .label = { $collection ->
        [yes] Link zotero://select (un link per elemento) (includi la collezione)
       *[no] Link zotero://select (un link per elemento)
    }
weavero-menu-copy-as-open-links-separate =
    .label = { $target ->
        [note] Link zotero://note (un link per elemento)
       *[open] Link zotero://open (un link per elemento)
    }
weavero-menu-copy-as-open-link =
    .label = { $target ->
        [external] Link zotero://open (app esterna)
        [note] Link zotero://note
       *[open] Link zotero://open
    }
weavero-menu-copy-as-online-link =
    .label = Link alla biblioteca online
weavero-menu-copy-as-bbt-bibtex =
    .label = [BBT] BibTeX
weavero-menu-copy-as-bbt-biblatex =
    .label = [BBT] BibLaTeX
weavero-menu-copy-as-tip-formatted = Incollato con la formattazione se il programma la supporta, altrimenti come testo semplice.
weavero-menu-copy-as-tip-more = { $count ->
        [one] e { $count } altro
       *[other] e altri { $count }
    }
weavero-menu-items-add-related =
    .label = { $count ->
        [one] Aggiungi elemento correlato…
       *[other] Aggiungi elemento correlato…  ({ $count } elementi)
    }
weavero-menu-open-external-viewer =
    .label = Apri nel visualizzatore esterno
weavero-menu-items-open-in =
    .label = { $type ->
        [pdf] { $count ->
            [one] Apri il PDF in
           *[other] Apri i PDF in
        }
        [epub] { $count ->
            [one] Apri l’EPUB in
           *[other] Apri gli EPUB in
        }
        [snapshot] { $count ->
            [one] Apri la pagina web salvata in
           *[other] Apri le pagine web salvate in
        }
        [image] { $count ->
            [one] Apri l’immagine in
           *[other] Apri le immagini in
        }
        [video] { $count ->
            [one] Apri il video in
           *[other] Apri i video in
        }
        [audio] Apri l’audio in
        [text] Apri il testo in
        [file] { $count ->
            [one] Apri il file in
           *[other] Apri i file in
        }
        [note] { $count ->
            [one] Apri la nota in
           *[other] Apri le note in
        }
       *[mixed] Apri in
    }
weavero-menu-items-open-several =
    .label = Apri { $count } { $kind ->
        [pdf] PDF
        [epub] EPUB
        [snapshot] { $count ->
            [one] pagina web
           *[other] pagine web
        }
        [note] { $count ->
            [one] nota
           *[other] note
        }
        [attachment] { $count ->
            [one] allegato
           *[other] allegati
        }
       *[item] { $count ->
            [one] elemento
           *[other] elementi
        }
    } { $where ->
        [tabs] { $count ->
            [one] in una nuova scheda
           *[other] in nuove schede
        }
        [window] { $count ->
            [one] in una nuova finestra
           *[other] in un’unica nuova finestra
        }
       *[windows] { $count ->
            [one] in una nuova finestra
           *[other] in finestre separate
        }
    }
weavero-menu-group-unnamed =
    .label = Gruppo
weavero-menu-new-group =
    .label = Nuovo gruppo
weavero-menu-collection-open-new-window =
    .label = Apri in una nuova finestra
    .acceltext = Clic centrale
weavero-menu-collection-copy-link =
    .label = Copia link della collezione
weavero-menu-collection-copy-search-link =
    .label = Copia link della ricerca salvata
weavero-menu-collection-copy-links =
    .label = Copia link delle collezioni
weavero-menu-collection-copy-search-links =
    .label = Copia link delle ricerche salvate
weavero-menu-colpick-show-column =
    .label = Mostra colonna
weavero-menu-colpick-auto-tag-count =
    .label = Numero di tag automatici
weavero-menu-file-new-tab =
    .label = Nuova scheda…
weavero-menu-file-new-reader-window =
    .label = Nuova finestra del lettore…
weavero-menu-file-new-main-window =
    .label = Nuova finestra principale
weavero-menu-file-people =
    .label = Ricercatori
weavero-menu-file-suggested =
    .label = Articoli suggeriti
weavero-menu-edit-advanced-search-new-window =
    .label = Ricerca avanzata in una nuova finestra
    .acceltext = Maiusc+clic
weavero-menu-advsearch-open =
    .label = Apri la Ricerca avanzata
weavero-menu-advsearch-open-new-window =
    .label = Apri in una nuova finestra
    .acceltext = Maiusc+clic / Clic centrale
weavero-menu-advsearch-open-new-tab =
    .label = Apri in una nuova scheda
    .acceltext = { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    }
weavero-menu-hid-hide-several =
    .label = { $what ->
        [collections] Nascondi { $count } collezioni
        [searches] Nascondi { $count } ricerche salvate
        [collections-searches] Nascondi { $count } collezioni e ricerche salvate
        [feeds] Nascondi { $count } feed
        [groups] Nascondi { $count } biblioteche di gruppo
       *[libraries] Nascondi { $count } biblioteche
    }
weavero-menu-hid-manage =
    .label = Gestisci nascosti…
weavero-menu-hid-show =
    .label = { $what ->
        [collections-libraries] Mostra collezioni e biblioteche nascoste
        [libraries] Mostra biblioteche nascoste
        [groups] Mostra biblioteche di gruppo nascoste
        [feeds] Mostra feed nascosti
       *[collections] Mostra collezioni nascoste
    }
weavero-menu-hid-show-all =
    .label = Mostra tutto ({ $count })
weavero-menu-hid-saved-search =
    .label = { $name } (ricerca salvata)
weavero-menu-hid-all-windows =
    .label = { $name } (tutte le finestre)
weavero-menu-hidmgr-new-subcollection =
    .label = Nuova sottocollezione…
weavero-menu-hidmgr-rename =
    .label = Rinomina
weavero-menu-hidmgr-hide =
    .label = { $count ->
        [0] Nascondi →
        [one] Nascondi →
       *[other] Nascondi { $count } →
    }
weavero-menu-hidmgr-show =
    .label = { $count ->
        [0] ← Mostra
        [one] ← Mostra
       *[other] ← Mostra { $count }
    }
weavero-menu-hidmgr-delete-collections =
    .label = { $count ->
        [one] Elimina la collezione…
       *[other] Elimina le collezioni…
    }
weavero-menu-hidmgr-delete-searches =
    .label = { $count ->
        [one] Elimina ricerca…
       *[other] Elimina ricerche…
    }
weavero-menu-hidmgr-delete-collections-items =
    .label = { $count ->
        [one] Elimina la collezione e gli elementi contenuti…
       *[other] Elimina le collezioni e gli elementi contenuti…
    }
weavero-menu-hidmgr-export =
    .label = Esporta…
weavero-menu-reader-ann-add-to-bookmarks =
    .label = { $count ->
        [one] Aggiungi ai segnalibri
       *[other] Aggiungi ai segnalibri  ({ $count } annotazioni)
    }
weavero-menu-reader-ann-copy-text =
    .label = { $type ->
        [highlight] { $count ->
            [one] Copia il testo evidenziato
           *[other] Copia il testo evidenziato  ({ $count } annotazioni)
        }
        [underline] { $count ->
            [one] Copia il testo sottolineato
           *[other] Copia il testo sottolineato  ({ $count } annotazioni)
        }
       *[mixed] { $count ->
            [one] Copia il testo dell’annotazione
           *[other] Copia il testo delle annotazioni  ({ $count } annotazioni)
        }
    }
weavero-menu-reader-ann-copy-select-link =
    .label = { $count ->
        [one] Copia link zotero://select
       *[other] Copia link zotero://select  ({ $count } annotazioni)
    }
weavero-menu-reader-ann-copy-open-link =
    .label = { $count ->
        [one] Copia link zotero://open
       *[other] Copia link zotero://open  ({ $count } annotazioni)
    }
weavero-menu-reader-ann-add-related =
    .label = { $count ->
        [one] Aggiungi elemento correlato…
       *[other] Aggiungi elemento correlato…  ({ $count } annotazioni)
    }
weavero-menu-reader-copy-link-selection =
    .label = Copia link al testo selezionato
weavero-menu-reader-copy-link-page =
    .label = Copia link a questa pagina
weavero-menu-reader-copy-link-position =
    .label = Copia link a questa posizione
weavero-menu-reader-copy-link-location =
    .label = Copia link a questo punto
weavero-menu-tab-view-online =
    .label = Visualizza online
weavero-menu-tab-show-file =
    .label = { $platform ->
        [mac] Mostra nel Finder
       *[other] Mostra il file
    }
weavero-menu-tab-pin =
    .label = { $action ->
        [unpin] { $count ->
            [one] Rilascia scheda
           *[other] Rilascia { $count } schede
        }
       *[pin] { $count ->
            [one] Appunta scheda
           *[other] Appunta { $count } schede
        }
    }
weavero-menu-tab-pin-name =
    .label = Mostra il nome della scheda
weavero-menu-tab-move-tabs =
    .label = Sposta schede
weavero-menu-tab-close =
    .label = { $count ->
        [one] Chiudi scheda
       *[other] Chiudi { $count } schede
    }
weavero-menu-tab-duplicate =
    .label = { $count ->
        [one] Duplica scheda
       *[other] Duplica { $count } schede
    }
weavero-menu-tab-group-tabs =
    .label = { $count ->
        [one] Raggruppa la scheda
       *[other] Raggruppa le schede
    }
weavero-menu-tab-reopen-closed-group =
    .label = Riapri il gruppo chiuso
weavero-menu-tab-reopen-closed-window =
    .label = { $count ->
        [0] Riapri la finestra chiusa
        [one] Riapri la finestra chiusa
       *[other] Riapri la finestra chiusa ({ $count } schede)
    }
weavero-menu-window-rename =
    .label = Rinomina la finestra…
weavero-menu-window-convert =
    .label = { $to ->
        [main] Converti in finestra principale
       *[reader] Converti in finestra del lettore
    }
weavero-menu-window-save-close =
    .label = Salva e chiudi la finestra
weavero-menu-window-move-to =
    .label = Sposta la finestra in
weavero-menu-tab-move-to-session =
    .label = Sposta in una sessione
weavero-menu-window-reopen =
    .label = Riapri la finestra
weavero-menu-window-delete-saved =
    .label = Elimina la finestra salvata
weavero-menu-session-unnamed =
    .label = Sessione
weavero-menu-window-delete-from-session =
    .label = Elimina la finestra dalla sessione
weavero-menu-session-switch =
    .label = Passa a questa sessione
weavero-menu-session-rename =
    .label = Rinomina…
weavero-menu-session-delete =
    .label = Elimina
weavero-menu-session-rename-current =
    .label = Rinomina la sessione…
weavero-menu-session-sort =
    .label = { $sort ->
        [name] Nome
        [lastUsed] Ultimo utilizzo
       *[created] Data di creazione
    }
weavero-menu-default-hint = (predefinito)
weavero-menu-move-target-here =
    .label = { $name }  (qui)
weavero-menu-group-target-window =
    .label = { $where ->
        [group-home] { $name }  (il gruppo è qui)
       *[this-window] { $name }  (questa finestra)
    }
weavero-menu-move-new-window =
    .label = Nuova finestra
weavero-menu-group-rename =
    .label = Rinomina il gruppo…
weavero-menu-group-move-to =
    .label = { $saved ->
        [yes] Apri il gruppo in
       *[no] Sposta il gruppo in
    }
weavero-menu-group-save-close =
    .label = Salva e chiudi il gruppo
weavero-menu-group-delete =
    .label = Elimina il gruppo
weavero-menu-tab-remove-from-group =
    .label = { $count ->
        [0] Rimuovi dal gruppo di schede
        [one] Rimuovi dal gruppo di schede
       *[other] Rimuovi { $count } schede dal gruppo
    }
weavero-menu-groupeditor-move-to =
    .label = Sposta il gruppo in
weavero-menu-groupeditor-copy-links =
    .label = { $count ->
        [one] Copia { $count } link del gruppo
       *[other] Copia { $count } link del gruppo
    }
weavero-menu-groupeditor-save-close =
    .label = Salva e chiudi il gruppo
weavero-menu-groupeditor-ungroup =
    .label = Separa le schede
weavero-menu-groupeditor-delete =
    .label = Elimina il gruppo
weavero-reader-toolbar-more =
    .label = Altri strumenti
weavero-menu-split-add =
    .label = Aggiungi vista divisa
weavero-menu-split-open =
    .label = Apri in vista divisa
weavero-menu-split-separate =
    .label = Separa la vista divisa
weavero-menu-split-reverse =
    .label = Inverti le schede
weavero-menu-split-separate-tabs =
    .label = Separa le schede
weavero-menu-split-close-tab =
    .label = Chiudi scheda
weavero-menu-split-close-both =
    .label = Chiudi entrambe le schede
weavero-menu-items-open-split =
    .label = { $type ->
        [pdf] Apri il PDF in vista divisa
        [epub] Apri l’EPUB in vista divisa
        [snapshot] Apri la pagina web salvata in vista divisa
       *[note] Apri la nota in vista divisa
    }
weavero-menu-split-follow =
    .label = Segui l’elemento selezionato
weavero-menu-split-keep =
    .label = Tieni il documento in una nuova scheda
weavero-split-follow-open = Apri
    .title = Apri nel lettore di Zotero, qui, per leggere e annotare (oppure doppio clic sull’anteprima)
weavero-split-follow-failed = Nessuna anteprima per questo documento. Clicca la sua scheda per aprirlo.
weavero-menu-lock-tab =
    .label = { $action ->
        [unlock] Sblocca scheda
       *[lock] Blocca scheda
    }
weavero-menu-lock-collapse =
    .label = { $collapsed ->
        [yes] Espandi la scheda bloccata
       *[no] Comprimi la scheda bloccata
    }
weavero-dock-tab-tip = { $collapsed ->
        [yes] Scheda bloccata, compressa. Clicca per espanderla.
       *[no] Scheda bloccata. Clicca per comprimerla.
    }
weavero-menu-note-fold-section =
    .label = { $folded ->
        [yes] Espandi la sezione
       *[no] Ripiega la sezione
    }
weavero-menu-note-fold-all =
    .label = Ripiega tutto
weavero-menu-note-unfold-all =
    .label = Espandi tutto
weavero-menu-note-cite-link =
    .label = Aggiungi citazione dopo il link
weavero-menu-note-cite-sel =
    .label = Aggiungi citazioni dopo i link nella selezione ({ $n })
weavero-menu-note-cite-all =
    .label = Aggiungi citazioni dopo tutti i link ({ $n })
weavero-menu-note-addr-plain =
    .label = Mantieni come testo semplice
weavero-menu-note-addr-clickable =
    .label = Rendi cliccabile
weavero-menu-note-addr-sel-plain =
    .label = Mantieni gli indirizzi nella selezione come testo semplice ({ $n })
weavero-menu-note-addr-sel-clickable =
    .label = Rendi cliccabili gli indirizzi nella selezione ({ $n })
weavero-note-addr-unsaved = Weavero non è riuscito a leggere l’elenco degli indirizzi mantenuti come testo semplice all’avvio di Zotero, quindi le modifiche fatte ora non vengono salvate. Il file è intatto. Riavvia Zotero per riprovare.
weavero-note-addr-unsaved-newer = L’elenco degli indirizzi mantenuti come testo semplice è stato scritto da una versione più recente di Weavero, quindi le modifiche fatte ora non vengono salvate. Il file è intatto. Aggiorna Weavero per modificare l’elenco.
weavero-note-cite-why-readonly = Questa nota è di sola lettura.
weavero-note-cite-why-noitem = Questo link non indica alcun elemento.
weavero-note-cite-why-note = Una nota non può essere citata.
weavero-note-cite-why-nolibrary = La biblioteca collegata non è in questo Zotero.
weavero-note-cite-why-otherlibrary = Una nota cita solo elementi della propria biblioteca, come fa Aggiungi citazione di Zotero.
weavero-note-cite-why-missing = L’elemento collegato non è nella biblioteca.
weavero-note-cite-why-noparent = Un file senza elemento genitore non può essere citato.
weavero-note-cite-why-notcitable = Questo elemento non può essere citato.
weavero-note-cite-why-cited = Già citato subito dopo il link.
weavero-note-cite-why-notloaded = Non è stato possibile caricare la biblioteca collegata.
weavero-note-cite-not-added =
    { $n ->
        [one] La citazione non è stata aggiunta
       *[other] { $n } citazioni non sono state aggiunte
    }
weavero-menu-note-heading-link =
    .label = { $kind ->
        [open] Copia link zotero://note al titolo
       *[select] Copia link zotero://select al titolo
    }
weavero-menu-note-heading-link-readonly =
    .label = { $kind ->
        [open] Copia link zotero://note al titolo
       *[select] Copia link zotero://select al titolo
    }
    .tooltiptext = Questa nota è di sola lettura, e il titolo non ha ancora un ancoraggio per i link.
weavero-menu-outline-toggle =
    .label = { $shut ->
        [yes] Espandi
       *[no] Comprimi
    }
weavero-menu-outline-expand-all =
    .label = Espandi tutto
weavero-menu-outline-collapse-all =
    .label = Comprimi tutto
weavero-open-card-foot = Clic per aprire · { $platform ->
        [mac] ⌘-clic
       *[other] Ctrl+clic
    }: accanto · Maiusc+clic: nuova finestra · Clic centrale: scheda in background (una nota: in primo piano) · Clic destro per altre opzioni
weavero-open-card-foot-library = Clic: apri nella biblioteca · { $platform ->
        [mac] ⌘-clic
       *[other] Ctrl+clic
    }: accanto · Maiusc+clic: nuova finestra · Clic centrale: scheda in background (una nota: in primo piano)
weavero-menu-notelink-open-split =
    .label = Apri il link in vista divisa
weavero-menu-notelink-copy =
    .label = Copia link
weavero-menu-notelink-edit =
    .label = Modifica link…
weavero-menu-notelink-unlink =
    .label = Rimuovi link
weavero-menu-ref-copy-link =
    .label = Copia link
weavero-menu-ref-show-in-source =
    .label = Mostra nell’origine
weavero-menu-ref-add-related =
    .label = Aggiungi come correlato
weavero-refs-act-tab =
    .title = Apri in una nuova scheda
weavero-refs-act-window =
    .title = Apri in una nuova finestra
weavero-refs-act-split =
    .title = Apri in vista divisa
# New Tab / Split View greyed: Zotero is set to open this kind of file in another
# application (Settings > General > Reader, "Open PDFs using"); a tab cannot show it.
weavero-refs-act-external =
    .title = Zotero apre questo file in un’altra applicazione (Impostazioni → Generale → Lettore)
weavero-refs-act-library =
    .title = Mostra nella biblioteca
weavero-refs-act-viewer =
    .title = Apri in un visualizzatore esterno
weavero-refs-act-online =
    .title = Visualizza online
weavero-refs-act-more =
    .title = Altro
weavero-open-go-tab = Vai alla scheda aperta «{ $title }»
weavero-open-go-tab-in = Vai alla scheda aperta «{ $title }» in { $window }
weavero-open-go-reader-window = Vai alla sua finestra di lettura, { $window }
weavero-open-beside-go = Mostrato accanto a questo articolo: vai a «{ $title }»
weavero-open-split-move = Sposta la scheda aperta «{ $title }» accanto a questo articolo
weavero-open-also = Aperto anche in { $places }
weavero-open-this-window = questa finestra
weavero-menu-refs-show-in =
    .label = Mostra in { $library }
weavero-menu-refs-show-in-current =
    .label = Mostra in { $library } (la biblioteca di questo articolo)
weavero-refs-bibmark =
    .title = { $where ->
        [other] { $others ->
            [0] Solo in { $library }
            [one] Solo in { $library } e in un’altra biblioteca
           *[other] Solo in { $library } e in altre { $others } biblioteche
        }
       *[here] Nelle tue biblioteche ({ $library })
    }, { $pdf ->
        [yes] { $file ->
            [epub] con un EPUB
           *[pdf] con un PDF
        }.{ "\u000A" }Clicca per i dettagli e per scegliere dove aprirlo.
       *[no] senza PDF.{ "\u000A" }Clicca per i dettagli.
    }
weavero-menu-refs-more =
    .label = Mostra altri { $count }
weavero-menu-refs-attachments =
    .label = { $count ->
        [one] Allegato
       *[other] Allegati
    }
weavero-menu-refs-notes =
    .label = { $count ->
        [one] Nota
       *[other] Note
    }
weavero-refs-att-missing = File non trovato
weavero-refs-header =
    .label = { $state ->
        [counted] { $total ->
            [one] { $total } Riferimento bibliografico
           *[other] { $total } Riferimenti bibliografici
        }
       *[none] Riferimenti bibliografici
    }
weavero-refs-sidenav =
    .tooltiptext = Riferimenti bibliografici (Weavero)
weavero-refs-sec-fulltext = Dal full-text del PDF. Apri il PDF per la lista precisa.
weavero-refs-sec-fulltext-open = Dal full-text del PDF. Fai clic per aprire il PDF e ottenere la lista precisa.
weavero-refs-sec-notext = Il testo di questo PDF non è leggibile, quindi i suoi riferimenti non possono essere elencati.
weavero-refs-sec-reading = Zotero sta leggendo questo PDF…
weavero-refs-sec-reading-percent = Zotero sta leggendo questo PDF: { $percent }%…
weavero-refs-sec-library = I riferimenti di questo PDF verranno mostrati qui quando Weavero avrà letto la tua biblioteca.
weavero-refs-sec-library-failed = Weavero non è riuscito a leggere la tua biblioteca, quindi i riferimenti di questo PDF non possono essere mostrati. Seleziona o apri di nuovo l’articolo tra un minuto per riprovare.
weavero-refs-online-nopdf = Questo elemento non ha un PDF da cui leggere i riferimenti.
weavero-refs-online-get = Ottieni i riferimenti da Crossref
weavero-refs-online-busy = Richiesta a Crossref…
weavero-refs-online-get-tip = Invia a Crossref il DOI dell’elemento, poi i DOI dei suoi riferimenti, per i loro titoli e autori.
weavero-refs-online-failed =
    { $why ->
        [http] Crossref ha risposto con un errore (HTTP { $status }).
        [timeout] Crossref non ha risposto in tempo.
        [offline] Crossref non è raggiungibile.
       *[other] Crossref non ha risposto.
    }
weavero-refs-online-notitles = Crossref non ha inviato i titoli mancanti.
weavero-refs-online-unsure = Non è stato possibile verificare alcuni DOI, che sono stati omessi.
weavero-refs-online-kept = Da Crossref, { $date }.
weavero-refs-online-none = Crossref non elenca alcun riferimento per questo articolo ({ $date }).
weavero-refs-online-unknown = Crossref non ha questo articolo ({ $date }).
weavero-refs-online-again-tip = L’elenco di Crossref viene conservato per 30 giorni. Fai clic per chiederlo di nuovo ora.
weavero-refs-cited-on = { $count ->
        [one] Citato a p.
       *[other] Citato alle pp.
    }
weavero-refs-cited-page = Mostra p. { $page } nel PDF
weavero-refs-cites-col =
    .title = Dove questo articolo cita questo riferimento: i punti del testo che Zotero collega a esso
weavero-refs-cites-col-head = Citato in · { $count }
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
        [link] Non trovato nelle tue biblioteche.{ "\u000A" }Clicca per aprirlo nel browser: { $url }
       *[lookup] Non trovato nelle tue biblioteche.{ "\u000A" }Clicca per cercarlo online (Crossref, altrimenti una ricerca su Google Scholar).
    }
weavero-citedby-header =
    .label = { $state ->
        [counted] { $count ->
            [one] { $count } Articolo che lo cita
           *[other] { $count } Articoli che lo citano
        }
       *[none] Articoli che lo citano
    }
weavero-citedby-part = Conteggio di OpenAlex: { $count }. Caricati in questo elenco: { $listed }.
weavero-citedby-sidenav =
    .tooltiptext = Articoli che lo citano (Weavero)
weavero-conn-header =
    .label = Connessioni
weavero-conn-sidenav =
    .tooltiptext = Connessioni (Weavero)
weavero-conn-window =
    .tooltiptext = Apri la finestra Connessioni
weavero-conn-menu-four =
    .label = Mostra come quattro sezioni
weavero-conn-menu-one =
    .label = Mostra come una sola sezione
weavero-conn-unknown = { $state ->
        [reading] { $kind ->
            [references] … Riferimenti bibliografici
            [citing] … Articoli che lo citano
            [links] … Link a elementi
           *[backlinks] … Link in entrata
        }
       *[failed] { $kind ->
            [references] Riferimenti bibliografici
            [citing] Articoli che lo citano
            [links] Link a elementi
           *[backlinks] Link in entrata
        }
    }
weavero-conn-note = { $what ->
        [noindex] non ancora pronto
        [off] disattivato
        [reading] lettura del PDF
        [part] finora
        [yours] dai tuoi PDF
       *[failed] lettura non riuscita
    }
weavero-conn-note-why = { $why ->
        [pdfs] Potrebbero essercene altri: Weavero sta ancora leggendo i tuoi PDF ({ $done } di { $total }).
        [asking] Potrebbero essercene altri: l’elenco di OpenAlex degli articoli che lo citano è ancora in caricamento.
        [asked] Ne arriveranno altri: l’elenco di OpenAlex degli articoli che lo citano è ancora in caricamento ({ $done } di { $total }).
       *[list] Ce ne sono altri: sono stati caricati { $done } dei { $total } articoli che lo citano.
    }
weavero-conn-page = { $more ->
        [yes] A pagina { $page }: { $shown } di { $count }
       *[no] A pagina { $page }
    }
weavero-conn-nothing = Nessun riferimento bibliografico, articolo che lo cita o link.
weavero-conn-all = Mostra tutti ({ $count })
weavero-conn-suggested =
    { $count ->
        [1] 1 suggerimento
       *[other] { $count } suggerimenti
    }
weavero-conn-suggested-base =
    { $alone ->
        [yes] Solo questo articolo
       *[no] { $count ->
            [1] Questo articolo e il Suo collegato a esso
           *[other] Questo articolo e i Suoi { $count } collegati a esso
        }
    }
weavero-conn-suggested-all-tip = Li mostra tutti nella scheda dei suggerimenti
weavero-conn-suggested-tab = Apri nella scheda dei suggerimenti
weavero-conn-less = Mostra meno
weavero-conn-links-order = { $kind ->
        [links] In quest’ordine: quelli nelle sue note, poi quelli nelle sue annotazioni
       *[backlinks] In quest’ordine: quelli all’elemento stesso, poi ai suoi file e alle loro annotazioni, poi alle sue note
    }
weavero-conn-over-refs =
    { $count ->
        [1] 1 riferimento
       *[other] { $count } riferimenti
    }
weavero-conn-over-citing =
    { $count ->
        [1] 1 articolo che lo cita
       *[other] { $count } articoli che lo citano
    }
weavero-conn-over-papers =
    { $count ->
        [1] 1 articolo
       *[other] { $count } articoli
    }
weavero-conn-over-of = di { $what }
weavero-conn-over-list =
    { $kind ->
        [references] riferimenti
       *[citing] articoli che lo citano
    }
weavero-conn-over-way =
    { $kind ->
        [references] citati
       *[citing] lo citano
    }
weavero-conn-over-this = { $year }, questo articolo
weavero-conn-over-before =
    { $form ->
        [short] < { $year }
       *[long] prima del { $year }
    }
weavero-conn-over-part =
    { $part ->
        [journal] Riviste
       *[author] Autori
    }
weavero-conn-over-more = altri { $count }
weavero-conn-over-lacks = Non noto: { $what }
weavero-conn-over-lack =
    { $part ->
        [year] anno di { $count }
        [journal] rivista di { $count }
       *[author] autori di { $count }
    }
weavero-conn-over-gone =
    { $count ->
        [1] 1 articolo ritirato, contato anche tra gli altri.
       *[other] { $count } articoli ritirati, contati anche tra gli altri.
    }
weavero-conn-over-early =
    { $count ->
        [1] 1 articolo che lo cita ha una data anteriore al { $year }
       *[other] { $count } articoli che lo citano hanno una data anteriore al { $year }
    }
weavero-conn-over-partly = Non sono elencati tutti gli articoli che lo citano: { $shown } di { $count }
weavero-conn-shown = { $shown } di { $name }
weavero-conn-from = { $where ->
        [comment-page] { $mine ->
            [yes] dal tuo commento a p. { $page }
           *[no] da un commento a p. { $page }
        }
        [comment] { $mine ->
            [yes] dal tuo commento
           *[no] da un commento
        }
        [here] da questa nota
       *[note] dalla nota “{ $note }”
    }
weavero-conn-back = { $what ->
        [note-to] una nota, rimanda a { $to }
        [comment] un commento in { $paper }
       *[note] una nota
    }
weavero-pref-connections-window =
    .label = Finestra Connessioni
weavero-pref-connections-window-desc = Articoli citati e citanti, su una mappa; i DOI vanno a OpenAlex. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-suggested-tab =
    .label = Scheda Suggerimenti
weavero-pref-suggested-tab-desc = Articoli vicini ai tuoi che non hai; i DOI vanno a OpenAlex solo con un clic.
weavero-pref-library-overview =
    .label = Scheda Panoramica (prova)
weavero-pref-library-overview-desc = Nuova, può ancora cambiare; calcolata sul tuo computer. <a data-l10n-name="guide-link">Invia il tuo parere</a>
weavero-pref-connections-title = Riferimenti bibliografici, articoli che lo citano e link nel riquadro degli elementi
weavero-pref-connections-one =
    .label = Una sezione: Connessioni
weavero-pref-connections-one-desc = Riepilogo delle quattro; ogni elenco completo a un clic.
weavero-pref-connections-four =
    .label = Quattro sezioni
weavero-pref-connections-four-desc = I quattro elenchi completi, ognuno nella sua sezione.
weavero-citedby-row = { $title }
    Clicca per aprire questo articolo al suo riferimento all’elemento.
weavero-citedby-uncertain = Più elementi delle tue biblioteche potrebbero essere quello citato da questo articolo. Sceglilo dal riferimento, nell’articolo.
# Citing Papers of a book: the paper cites a chapter of it, not the book. A line of the tooltips and of the card.
weavero-citedby-chapter = Cita un capitolo di questo libro
weavero-citedby-building = Lettura delle liste dei riferimenti dei tuoi PDF in corso: { $done } di { $total }…
weavero-citedby-more = Mostra altri { $count }
weavero-citedby-more-yours = Mostra altri { $count } (ne restano { $left }, { $mine } nelle tue biblioteche)
weavero-citedby-online-find = Mostra gli articoli che lo citano presenti solo online
weavero-citedby-online-busy = Ricerca su OpenAlex degli articoli che lo citano…
weavero-citedby-online-next = Ottieni i prossimi { $count } da OpenAlex
weavero-citedby-kept = Da { $source }, { $date }.
weavero-citedby-kept-part = Da { $source }, { $date }: { $read } di { $count }.
weavero-citedby-again = Chiedi di nuovo
weavero-citedby-asking = Richiesta in corso…
weavero-citedby-again-tip = La risposta di OpenAlex viene conservata per 30 giorni. Fai clic per chiederla di nuovo ora.
weavero-citedby-online-nodoi = Nessun DOI, quindi nessun confronto con OpenAlex.
# SciX, the new name of NASA ADS, asked with the user's own key after OpenAlex: the line that asks it by a press; what it gave or why not, after OpenAlex's own words
# in the last line ($count: how many papers it alone lists).
weavero-citedby-ads-find = Chiedi anche a SciX (NASA ADS)
weavero-citedby-ads =
    { $state ->
        [more] SciX (NASA ADS): altri { $count } ({ $date }).
        [key] SciX (NASA ADS) ha rifiutato la chiave: controllala nelle impostazioni.
        [budget] SciX (NASA ADS): le richieste di oggi sono esaurite.
        [rate] SciX (NASA ADS) è occupato: riprova più tardi.
        [busy] Richiesta a SciX (NASA ADS)…
       *[failed] SciX (NASA ADS) non ha risposto.
    }
weavero-citedby-source-pdf = Liste dei riferimenti dei tuoi PDF
weavero-citedby-source-tip =
    { $source ->
        [pdf] Articoli la cui lista dei riferimenti, letta in un PDF delle tue biblioteche, contiene questo elemento
        [ads] Articoli che SciX (NASA ADS) indica come citanti questo elemento
       *[openalex] Articoli che citano questo elemento secondo OpenAlex
    }
weavero-citedby-sources =
    { $count ->
        [1] Fonte: { $sources }
       *[other] Fonti: { $sources }
    }
weavero-citedby-online-failed =
    { $why ->
        [http] OpenAlex ha risposto con un errore (HTTP { $status }).
        [timeout] OpenAlex non ha risposto in tempo.
        [offline] OpenAlex non è raggiungibile.
       *[other] OpenAlex non ha risposto.
    }
weavero-citedby-online-capped = Senza chiave, OpenAlex dà solo i primi { $read } di questi { $count } articoli che lo citano.
weavero-citedby-online-unknown = OpenAlex non ha questo articolo ({ $date }).
weavero-citedby-online-zero = OpenAlex non elenca alcun articolo che lo cita ({ $date }).
weavero-citedby-online-allyours = Tutti gli articoli di OpenAlex che lo citano sono nelle tue biblioteche ({ $date }).
weavero-citedby-online-limit = OpenAlex è occupato o ha raggiunto il limite giornaliero. Riprova più tardi.
weavero-citedby-oa-lag = Per ora OpenAlex elenca { $listed } di questi { $cited } articoli che lo citano: il suo elenco è in ritardo sul conteggio.
weavero-citedby-oa-more =
    { $listed ->
        [0] Oggi OpenAlex non elenca alcun articolo che lo citi.
        [one] Oggi OpenAlex elenca un articolo che lo cita.
       *[other] Oggi OpenAlex elenca { $listed } articoli che lo citano.
    }
weavero-citedby-also = anche in { $libraries }
weavero-citedby-also-label = Anche in
weavero-setlists-head = { $kind ->
        [common] { $state ->
            [counted] { $count } in comune
           *[none] In comune
        }
        [missing] { $state ->
            [counted] { $count ->
                [one] { $count } mancante
               *[other] { $count } mancanti
            }
           *[none] Mancanti in questa collezione
        }
       *[citers] { $state ->
            [counted] { $count ->
                [one] { $count } articolo che li cita
               *[other] { $count } articoli che li citano
            }
           *[none] Articoli che li citano
        }
    }
weavero-setlists-busy = Conteggio…
# In the one section Connections: the start of the tooltip of a list’s name; after “28 Suggested”, muted.
weavero-setlists-conn-tip = { $kind ->
        [common] Lavori citati da almeno due di questi { $count } articoli.
       *[citers] Articoli che citano almeno uno di questi { $count } articoli.
    }
weavero-setlists-conn-from = da questi { $count }
weavero-setlists-group = { $which ->
        [in] Nelle tue biblioteche: { $count }
       *[out] Non nelle tue biblioteche: { $count }
    }
weavero-setlists-citedby = Citato da { $count } su { $total }
weavero-setlists-cites = Cita { $count } su { $total }
weavero-setlists-member = Uno di questi articoli
weavero-setlists-in-collection = In questa collezione
weavero-setlists-names-more = e altri { $count }
weavero-setlists-read = Riferimenti letti in { $count } su { $total }
weavero-setlists-asked = { $nodoi ->
        [0] OpenAlex interrogato per { $count } su { $total }
        [1] OpenAlex interrogato per { $count } su { $total }, 1 non ha un DOI
       *[other] OpenAlex interrogato per { $count } su { $total }, { $nodoi } non hanno un DOI
    }
weavero-setlists-inside = { $state ->
        [shown] { $count } in questa collezione
       *[hidden] { $count } in più in questa collezione
    }
weavero-setlists-inside-tip = { $state ->
        [shown] Fai clic per nascondere i lavori che sono in “{ $name }”
       *[hidden] Citati da più di questi articoli e già in “{ $name }”. Fai clic per mostrare anche questi.
    }
weavero-setlists-citers-pdf = { $count ->
        [one] Le liste dei riferimenti dei tuoi PDF danno { $count } articolo che li cita.
       *[other] Le liste dei riferimenti dei tuoi PDF danno { $count } articoli che li citano.
    }
weavero-setlists-citers-day = { $count ->
        [one] La risposta di OpenAlex per { $count } articolo è conservata, del { $date }.
       *[other] Le risposte di OpenAlex per { $count } articoli sono conservate, la più vecchia del { $date }.
    }
weavero-setlists-citers-part = { $count ->
        [one] Per { $count } articolo è letta solo la prima pagina delle citazioni di OpenAlex.
       *[other] Per { $count } articoli è letta solo la prima pagina delle citazioni di OpenAlex.
    }
weavero-setlists-citers-unknown = OpenAlex non ha { $count } di questi articoli.
weavero-setlists-citers-nodoi = { $count ->
        [one] { $count } articolo non ha un DOI, quindi OpenAlex non può essere interrogato.
       *[other] { $count } articoli non hanno un DOI, quindi OpenAlex non può essere interrogato.
    }
weavero-setlists-unsure = { $count ->
        [one] { $count } riferimento corrisponde a più elementi e non è contato.
       *[other] { $count } riferimenti corrispondono a più elementi e non sono contati.
    }
weavero-setlists-unread = { $why ->
        [nopdf] { $count ->
                [one] { $count } non ha un PDF.
               *[other] { $count } non hanno un PDF.
            }
        [nolist] { $count ->
                [one] { $count } ha un PDF senza una lista di riferimenti leggibile.
               *[other] { $count } hanno un PDF senza una lista di riferimenti leggibile.
            }
       *[wait] { $count ->
                [one] { $count } ha un PDF non ancora letto.
               *[other] { $count } hanno un PDF non ancora letto.
            }
    }
weavero-setlists-ask = { $state ->
        [first] { $count ->
                [one] Interroga OpenAlex per { $count } articolo
               *[other] Interroga OpenAlex per { $count } articoli
            }
       *[more] { $count ->
            [1] Chiedi per l’altro
           *[other] Chiedi per gli altri { $count }
        }
    }
weavero-setlists-ask-tip = Chiede gli articoli che citano ciascuno. Vengono inviati solo i DOI. Le risposte sono conservate per 30 giorni, 7 quando nessun articolo lo cita.
weavero-setlists-ask-most = OpenAlex viene interrogato per { $count } articoli al massimo: Weavero non conserva più risposte.
weavero-setlists-stop = Interrompi
weavero-setlists-floor = Citati da { $count } o più
weavero-setlists-floor-tip = Scegli quanti di questi articoli devono citare un lavoro perché sia elencato
weavero-setlists-floor-item =
    .label = { $count } o più
weavero-setlists-read-none = Nessun riferimento letto in questi { $total } articoli.
weavero-setlists-common-none = Nessun lavoro è citato da due o più di questi articoli.
weavero-setlists-missing-none = Tutti questi lavori sono in “{ $name }”.
weavero-setlists-citers-none = { $asked ->
        [yes] Nessun articolo che li cita trovato, né nelle tue biblioteche né su OpenAlex.
       *[no] Nessun articolo delle tue biblioteche cita questi articoli. OpenAlex non è stato interrogato.
    }
weavero-setlists-file-menu = { $state ->
        [out] { $count ->
            [1] Togli da “{ $name }”
           *[other] Togli { $count } articoli da “{ $name }”
        }
       *[in] { $count ->
            [1] Aggiungi a “{ $name }”
           *[other] Aggiungi { $count } articoli a “{ $name }”
        }
    }
weavero-setlists-file-tip = { $state ->
        [file] Aggiungi questo articolo alla collezione “{ $name }”
        [copy] Copia questo articolo nella biblioteca della collezione “{ $name }” e aggiungilo lì
       *[filed] Aggiunto alla collezione “{ $name }”. Fai clic per toglierlo.
    }
weavero-setlists-menu-collection =
    .label = Articoli in comune, citanti, mancanti
weavero-setlists-menu-items =
    .label = Articoli in comune, citanti
weavero-lf-toggle =
    .tooltiptext = Cerca
weavero-lf-filter-toggle =
    .tooltiptext = Ordina e filtra
weavero-lf-placeholder =
    .placeholder = { $kind ->
        [references] { $count ->
            [one] Cerca in { $count } riferimento…
           *[other] Cerca in { $count } riferimenti…
        }
        [citedBy] { $count ->
            [one] Cerca in { $count } articolo…
           *[other] Cerca in { $count } articoli…
        }
       *[other] Cerca in { $count } righe…
    }
weavero-lf-count = { $shown } di { $total }
weavero-lf-busy = Filtraggio…
weavero-lf-source-tip = Filtra per fonte
weavero-lf-sort-short = { $field ->
        [mine] I tuoi
        [paper] Articolo
        [set] Numero
        [year] Anno
        [cited] Dai tuoi
        [total] Da tutti
        [relevance] Pertinenza
        [title] Titolo
        [author] Autore
       *[added] Aggiunto
    }
weavero-lf-sort-button =
    .title = Ordinamento
weavero-lf-sort-heading =
    .label = Ordina per
weavero-lf-sort =
    .label = { $field ->
        [mine] Prima nelle tue biblioteche, poi i più recenti
        [paper] Ordine nell’articolo
        [set] Numero
        [year] Anno
        [cited] Citazioni nelle tue biblioteche
        [total] Citato in tutto (OpenAlex)
        [relevance] Pertinenza
        [title] Titolo
        [author] Primo autore
       *[added] Data inserimento
    }
weavero-lf-sort-dir =
    .title = { $order ->
        [mostset] Prima il numero più alto
        [fewset] Prima il numero più basso
        [newest] Prima i più recenti
        [oldest] Prima i meno recenti
        [most] Prima i più citati
        [least] Prima i meno citati
        [morerel] Prima i più pertinenti
        [lessrel] Prima i meno pertinenti
        [az] Dalla A alla Z
       *[za] Dalla Z alla A
    }
weavero-lf-n-yours =
    { $state ->
        [none] Non è nelle tue biblioteche: quanti dei tuoi articoli lo citano non viene contato.
       *[counted] { $count ->
            [one] Citato da { $count } articolo nelle tue biblioteche
           *[other] Citato da { $count } articoli nelle tue biblioteche
        }
    }
weavero-lf-n-total =
    { $count ->
        [one] Citato una volta in tutto (OpenAlex, { $date })
       *[other] Citato { $count } volte in tutto (OpenAlex, { $date })
    }
weavero-lf-n-why =
    { $why ->
        [failed] Citazioni in tutto: OpenAlex non ha risposto.
        [old] Citazioni in tutto: non ancora note per questo elenco. “Chiedi di nuovo” le recupera.
       *[list] Citazioni in tutto: non note, non è nell’elenco di OpenAlex degli articoli che citano.
    }
weavero-lf-n-order = L’elenco è nell’ordine dell’articolo.
weavero-lf-n-again =
    { $why ->
        [failed] Scegli di nuovo “Citato in tutto (OpenAlex)” per chiedere ancora.
       *[click] Scegli di nuovo “Citato in tutto (OpenAlex)” per chiedere per questo articolo: “Chiedi automaticamente a OpenAlex gli articoli che lo citano” è disattivato.
    }
weavero-lf-relevance-busy = Calcolo della pertinenza di ogni articolo…
weavero-lf-relevance-failed = Non è stato possibile calcolare la pertinenza. Scegli di nuovo “Pertinenza” per riprovare.
weavero-lf-relevance-part = Ordina solo gli articoli caricati qui: { $listed } di { $count }.
weavero-lf-relevance-title = { $count ->
        [one] { $count } articolo è valutato senza il suo abstract.
       *[other] { $count } articoli sono valutati senza il loro abstract.
    }{ $again ->
        [yes] { " " }“Chiedi di nuovo” recupera ciò che manca.
       *[no] { "" }
    }
weavero-lf-relevance-row = Pertinenza: { $score }
weavero-lf-chip = { $chip ->
        [since] Dal { $year }
        [pdf] Con PDF
        [in] Nelle tue biblioteche
       *[out] Non trovato nelle tue biblioteche
    }
weavero-lf-chip-tip =
    .title = { $on ->
        [yes] Clicca per mostrare di nuovo tutte le righe
       *[no] Clicca per mostrare solo queste
    }
weavero-lf-none = { $kind ->
        [references] Nessun riferimento corrisponde al filtro.
        [citedBy] Nessun articolo corrisponde al filtro.
       *[other] Nulla corrisponde al filtro.
    }
weavero-refs-chip =
    .title = { $kind ->
        [pdf] Nelle tue biblioteche, con un PDF o EPUB: { $count }
        [nopdf] Nelle tue biblioteche, senza PDF: { $count }
        [away] Solo in una biblioteca diversa da quella di questo articolo: { $count }
       *[web] Non trovati nelle tue biblioteche: { $count }
    }
weavero-refs-act-web-busy =
    .title = Ricerca online del riferimento…
weavero-menu-refs-web =
    .label = Apri nel browser
weavero-refs-ring-tip =
    .title = { $places ->
        [yes] Non trovato nelle tue biblioteche.{ "\u000A" }Clicca per vedere dove è citato.
       *[no] Non trovato nelle tue biblioteche.{ "\u000A" }Clicca per i dettagli.
    }
weavero-refs-card-notlib = Non trovato nelle tue biblioteche
# A reference to a chapter, matched to the book it is in: a line of the mark's and the row's tooltip, and of the card.
weavero-refs-inbook = Hai il libro di cui fa parte questo capitolo.
# One of several works under one number, its authors printed once, before the first: a line of the row's tooltip. $text: its words in the paper.
weavero-refs-printed = L’articolo riporta questo lavoro senza i suoi autori: «{ $text }»
# A retracted paper: the line of its card, and the tooltip of its mark (when, replaced, who says so, what a click does).
weavero-retracted-line =
    { $dated ->
        [yes] Ritirato il { $date }
       *[no] Ritirato
    }
# On the card of an item of the user, when the reference cites another version of it (its preprint, its published version).
weavero-retracted-cited =
    { $dated ->
        [yes] La versione citata qui è stata ritirata il { $date }
       *[no] La versione citata qui è stata ritirata
    }
weavero-retracted-tip =
    { $dated ->
        [yes] Questo articolo è stato ritirato il { $date }.
       *[no] Questo articolo è stato ritirato.
    }
weavero-retracted-replaced = Ritirato e sostituito: una nuova versione è pubblicata nella stessa rivista.
weavero-retracted-source = Fonte: Retraction Watch, tramite Zotero
weavero-retracted-open = Fai clic per aprire l’avviso di ritiro.
weavero-pubver-line = Versione pubblicata: { $place }
weavero-pubver-tip = Questo preprint ha una versione pubblicata: { $place }
weavero-pubver-source = Fonte: OpenAlex
weavero-pubver-open = Fai clic per aprire la versione pubblicata.
weavero-pubver-retracted = La versione pubblicata è stata ritirata.
weavero-pubver-cites = Il riferimento cita il preprint di questo articolo
weavero-pubver-mine = L'elemento nelle tue biblioteche è la versione pubblicata.
weavero-menu-refs-web-lookup = cerca su Crossref, poi su Google Scholar
weavero-menu-refs-web-many =
    .label = { $count ->
        [0] Apri nel browser
       *[other] Apri { $count } nel browser
    }
weavero-menu-refs-web-many-lookup = { $count } da cercare su Crossref
weavero-refs-web-many-ask = { $kind ->
        [upto] Aprire fino a { $count } pagine nel browser?
       *[all] Aprire { $count } pagine nel browser?
    }
weavero-refs-web-many-done = Pagine aperte: { $opened }{ $none ->
        [0] { "" }
       *[other] { ";" } senza pagina: { $none }
    }{ $down ->
        [0] { "" }
       *[other] { ";" } senza risposta da Crossref: { $down }
    }
weavero-menu-search-in =
    .label = Cerca in
weavero-search-in-site = { $site ->
        [cnki] CNKI
        [wanfang] Wanfang
        [vip] VIP
       *[baidu] Baidu Scholar
    }
weavero-menu-refs-goto =
    .label = Vai al riferimento in «{ $paper }»
weavero-menu-refs-report =
    .label = Segnala un problema con questo riferimento…
weavero-refs-report-tip =
    .title = Apre nel browser un modulo di GitHub con questo riferimento, l’articolo che lo cita e le tue versioni di Zotero e Weavero già compilati. Puoi modificare o eliminare qualsiasi cosa prima di inviarlo.
weavero-refs-card-et-al = et al.
weavero-refs-card-library = { $where ->
        [other] Solo in { $library }
       *[here] Presente in { $library }
    }
weavero-refs-card-library-more = { $where ->
        [other] Solo in { $library } e in { $others }
       *[here] Presente in { $library } e in { $others }
    }
weavero-refs-card-library-others = { $count ->
        [one] un’altra biblioteca
        [many] altre { $count } biblioteche
       *[other] altre { $count } biblioteche
    }
# The library button's second part, with several libraries (DEC-55): how many more.
weavero-refs-card-libs-more = +{ $count }
# The heading of that part's menu of the libraries.
weavero-refs-card-libs-caption =
    .label = Mostra nella biblioteca
weavero-refs-card-libs-current = questa biblioteca
weavero-refs-libname = “{ $name }”
weavero-refs-uncertain = Più elementi delle tue biblioteche potrebbero essere questo riferimento; Weavero mostra il primo:
weavero-refs-uncertain-item = { $year ->
        [none] “{ $title }” ({ $type })
       *[other] “{ $title }” ({ $type }, { $year })
    }
weavero-refs-choice-hint = { $count ->
        [one] { $count } elemento possibile nelle tue biblioteche – scegli quello indicato da questo riferimento
       *[other] { $count } elementi possibili nelle tue biblioteche – scegli quello indicato da questo riferimento
    }
weavero-refs-choice-hint-change = Scelto da te – scegli un altro elemento o lascia decidere a Weavero
weavero-refs-choice-use =
    .label = Usa questo elemento
weavero-refs-choice-by-you = Scelto da te
weavero-refs-choice-by-you-tip = Scelto da te su questo computer. Su un altro computer vengono mostrati di nuovo gli elementi possibili.
weavero-refs-choice-not-saved = Impossibile salvare la scelta su disco. Resta valida fino alla chiusura di Zotero.
weavero-refs-choice-change =
    .label = Cambia
weavero-refs-choice-decide =
    .label = Lascia decidere a Weavero
weavero-refs-choice-chosen = ✓ Scelto
weavero-refs-choice-more = { $count ->
        [one] Un altro elemento possibile
       *[other] Altri { $count } elementi possibili
    }
weavero-refs-card-more = Altro
weavero-refs-card-less = Meno
weavero-refs-card-image =
    .title = { $title }: clicca per aprire
weavero-menu-open-type-in =
    .label = { $type ->
        [pdf] { $where ->
            [window] Apri il PDF in una nuova finestra
           *[tab] Apri il PDF in una nuova scheda
        }
        [epub] { $where ->
            [window] Apri l’EPUB in una nuova finestra
           *[tab] Apri l’EPUB in una nuova scheda
        }
        [snapshot] { $where ->
            [window] Apri la pagina web salvata in una nuova finestra
           *[tab] Apri la pagina web salvata in una nuova scheda
        }
        [note] { $where ->
            [window] Apri la nota in una nuova finestra
           *[tab] Apri la nota in una nuova scheda
        }
       *[attachment] { $where ->
            [window] Apri l’allegato in una nuova finestra
           *[tab] Apri l’allegato in una nuova scheda
        }
    }
weavero-menu-open-annotation-in =
    .label = { $type ->
        [pdf] { $where ->
            [window] Apri nel PDF in una nuova finestra
           *[tab] Apri nel PDF in una nuova scheda
        }
        [epub] { $where ->
            [window] Apri nell’EPUB in una nuova finestra
           *[tab] Apri nell’EPUB in una nuova scheda
        }
        [snapshot] { $where ->
            [window] Apri nella pagina web salvata in una nuova finestra
           *[tab] Apri nella pagina web salvata in una nuova scheda
        }
        [note] { $where ->
            [window] Apri nella nota in una nuova finestra
           *[tab] Apri nella nota in una nuova scheda
        }
       *[other] { $where ->
            [window] Apri nel lettore in una nuova finestra
           *[tab] Apri nel lettore in una nuova scheda
        }
    }
weavero-menu-related-show-file =
    .label = Mostra il file
weavero-menu-related-copy-select-link =
    .label = Copia link zotero://select
weavero-menu-related-copy-open-link =
    .label = { $target ->
        [external] Copia link zotero://open (app esterna)
        [note] Copia link zotero://note
       *[open] Copia link zotero://open
    }
weavero-menu-related-add-related =
    .label = Aggiungi elemento correlato…
weavero-menu-related-remove-relation =
    .label = Rimuovi correlazione
weavero-menu-bm-pick-item =
    .label = Scegli un elemento dalla biblioteca…
weavero-menu-bm-add-link =
    .label = Aggiungi link…
weavero-menu-bm-add-bookmark =
    .label = Aggiungi segnalibro
weavero-menu-bm-sort-manual =
    .label = Ordine manuale
weavero-menu-bm-sort-name =
    .label = Nome
weavero-menu-bm-sort-date =
    .label = Data di aggiunta
weavero-menu-bm-sort-ascending =
    .label = Crescente
weavero-menu-bm-sort-descending =
    .label = Decrescente
weavero-menu-bm-edit =
    .label = Modifica segnalibro…
weavero-menu-bm-reset-name =
    .label = Ripristina il nome predefinito
weavero-menu-bm-delete =
    .label = Elimina segnalibro
weavero-menu-bm-new-folder =
    .label = Nuova cartella…
weavero-menu-bm-rename-folder =
    .label = Rinomina cartella…
weavero-menu-bm-new-subfolder =
    .label = Nuova sottocartella…
weavero-menu-bm-delete-folder =
    .label = Elimina cartella
weavero-menu-bm-collection =
    .label = { $what ->
        [library] { $bookmarked ->
            [yes] Rimuovi il segnalibro della biblioteca
           *[no] Aggiungi la biblioteca ai segnalibri
        }
        [session] { $bookmarked ->
            [yes] Rimuovi il segnalibro della sessione
           *[no] Aggiungi la sessione ai segnalibri
        }
       *[collection] { $bookmarked ->
            [yes] Rimuovi il segnalibro della collezione
           *[no] Aggiungi la collezione ai segnalibri
        }
    }
weavero-menu-bm-collections =
    .label = { $what ->
        [library] { $bookmarked ->
            [yes] Rimuovi i segnalibri delle biblioteche
           *[no] Aggiungi le biblioteche ai segnalibri
        }
       *[collection] { $bookmarked ->
            [yes] Rimuovi i segnalibri delle collezioni
           *[no] Aggiungi le collezioni ai segnalibri
        }
    }
weavero-menu-bm-bookmark-session =
    .label = Aggiungi sessione ai segnalibri
weavero-menu-bm-session-current =
    .label = Sessione corrente
weavero-menu-items-default-attachment =
    .label = { $marked ->
        [yes] { $glyph }Rimuovi allegato predefinito
       *[no] { $glyph }Imposta come allegato predefinito
    }
weavero-defatt-mark-pick =
    .title = Allegato predefinito: si apre con il doppio clic
weavero-defatt-mark-auto =
    .title = Scelta automatica: ciò che Zotero apre quando non è impostato un predefinito
weavero-menu-section-reset-filters =
    .label = Ripristina i filtri predefiniti
weavero-menu-tab-add-to-group =
    .label = { $count ->
        [0] Aggiungi la scheda a un gruppo
        [one] Aggiungi la scheda a un gruppo
       *[other] Aggiungi { $count } schede a un gruppo
    }
weavero-menu-tab-open-notes =
    .label = Apri le note
weavero-menu-tab-move-to-main-window =
    .label = Sposta nella finestra principale
weavero-menu-group-unnamed-add =
    .label = Gruppo senza nome
weavero-menu-group-saved-hint = salvato
weavero-menu-reader-copy-citation =
    .label = Copia la citazione
weavero-menu-reader-copy-bibliography =
    .label = Copia la bibliografia
weavero-menu-hamburger-new-tab =
    .label = Nuova scheda
weavero-menu-reader-add-selection-outline =
    .label = Aggiungi il testo selezionato all’indice
weavero-menu-reader-add-selection-bookmarks =
    .label = Aggiungi il testo selezionato ai segnalibri
weavero-menu-reader-add-position-bookmarks =
    .label = { $scope ->
        [library] Aggiungi questa posizione ai segnalibri della biblioteca
       *[document] Aggiungi questa posizione ai segnalibri
    }
weavero-menu-reader-add-page-bookmarks =
    .label = { $scope ->
        [library] Aggiungi questa pagina ai segnalibri della biblioteca
       *[document] Aggiungi questa pagina ai segnalibri
    }
weavero-menu-reader-add-position-outline =
    .label = Aggiungi questa posizione all’indice…
weavero-menu-reader-page-anchor =
    .label = { $anchor ->
        [bottom] Fine pagina { $page }
       *[top] Inizio pagina { $page }
    }
weavero-menu-ctx-open =
    .label = Apri
weavero-menu-ctx-open-new-window =
    .label = Apri in una nuova finestra
weavero-menu-ctx-rename =
    .label = Rinomina…
weavero-menu-ctx-delete =
    .label = Elimina
weavero-menu-ctx-edit-region =
    .label = Modifica l’area…
weavero-menu-ctx-select-text =
    .label = Seleziona il testo…
weavero-menu-ctx-pin-spot =
    .label = Fissa un punto…
weavero-menu-bm-sort-location =
    .label = Posizione
weavero-menu-outline-redetect-region =
    .label = Rileva di nuovo l’area dal titolo
weavero-menu-outline-fix-spacing =
    .label = Correggi la spaziatura
weavero-menu-outline-spacing-correct =
    .label = La spaziatura è corretta
weavero-menu-outline-edit-position-pages =
    .label = Modifica la posizione…
weavero-menu-outline-edit-position =
    .label = Modifica la posizione
weavero-menu-outline-reset-original =
    .label = Ripristina nome e area originali
weavero-menu-outline-not-box =
    .label = Non è un riquadro (sezione)
weavero-menu-outline-mark-box =
    .label = Segna come riquadro / barra laterale
weavero-menu-outline-delete-entries =
    .label = Elimina { $count } voci
weavero-menu-outline-export-pdf =
    .label = Esporta PDF con l’indice…
weavero-menu-outline-delete-weavero =
    .label = Elimina l’indice modificato…
weavero-menu-bm-copy-to-outline =
    .label = { $count ->
        [0] Copia nell’indice
        [one] Copia nell’indice
       *[other] Copia { $count } nell’indice
    }
weavero-menu-bm-show-parent =
    .label = Mostra il genitore nella biblioteca
weavero-menu-maxspan-pair =
    .label = Ingrandisci su { $first } + { $second }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
weavero-menu-maxspan-all =
    .label = { $count ->
        [3] Ingrandisci su tutti e tre
       *[other] Ingrandisci su tutti i { $count } monitor
    }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
weavero-menu-maxspan-range =
    .label = Ingrandisci da { $first } a { $last }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
weavero-maxspan-monitor = { $position ->
        [left] Sinistro
        [middle] Centrale
        [right] Destro
        [top] Superiore
        [bottom] Inferiore
       *[number] Monitor { $number }
    }
weavero-maxspan-tip = La finestra occupa questi monitor, lasciando libera la barra delle applicazioni. Ripristina, o un doppio clic sulla barra del titolo, la riporta com’era.
weavero-maxspan-tip-mixed = La finestra occupa questi monitor, lasciando libera la barra delle applicazioni. Ripristina, o un doppio clic sulla barra del titolo, la riporta com’era. Questi monitor usano scale di visualizzazione diverse: la finestra è disegnata alla scala di uno di essi.

# ---- Shared words (all interface text into Fluent, 2026-11-19) -----------
weavero-common-cancel = Annulla
weavero-common-save = Salva
weavero-common-close = Chiudi
weavero-common-done = Fatto
weavero-common-loading = Caricamento in corso…
weavero-common-untitled = (senza titolo)
weavero-common-clear-search = Cancella la ricerca
weavero-common-alt-click-exclude = Alt+clic per escludere
weavero-key-ctrl = Ctrl
weavero-key-shift = Maiusc
weavero-key-alt = Alt
weavero-key-win = Win
weavero-key-left = Sinistra
weavero-key-right = Destra
weavero-key-up = Su
weavero-key-down = Giù
weavero-key-page-up = Pag su
weavero-key-page-down = Pag giù
weavero-reader-tip-key = { $words } ({ $key })

# ---- Backlinks and Item Links (backlinks.ts, links.ts) ----
weavero-bl-ref-title = { $kind ->
        [links] { $count ->
            [one] { $count } Link a elementi
           *[other] { $count } Link a elementi
        }
       *[backlinks] { $count ->
            [one] { $count } Link in entrata
           *[other] { $count } Link in entrata
        }
    }
weavero-bl-internal-tip = Link interno: entrambe le estremità sono in “{ $title }”
weavero-bl-page = p. { $page }
weavero-bl-note-pos = { $at ->
        [line] riga { $value }
        [section] #{ $value }
       *[heading] titolo
    }
weavero-bl-att-kind = { $kind ->
        [pdf] PDF
        [epub] EPUB
        [snapshot] pagina web salvata
        [file] file
       *[attachment] allegato
    }
weavero-bl-row-label = { $ref ->
        [citation] { $paged ->
            [yes] Citazione di nota p. { $page }
           *[no] Citazione di nota
        }
        [quote] { $paged ->
            [yes] Citazione di nota, annotazione p. { $page }{ $file }
           *[no] Citazione di nota, annotazione{ $file }
        }
       *[link] Link di Zotero
    }
weavero-bl-kind = { $kind ->
        [cite] Citazione di nota
       *[zotero] Link di Zotero
    }
weavero-bl-action = { $action ->
        [select] Mostra nella biblioteca
        [annotation] Apri all’annotazione
        [page] Apri a pagina { $page }
       *[open] Apri
    }
weavero-bl-action-open-note = { $at ->
        [line] Apri la nota alla riga { $value }
        [section] Apri la nota alla sezione { $value }
        [heading] Apri la nota al titolo
       *[none] Apri la nota
    }
weavero-bl-action-quote = { $form ->
        [page-cited] annotazione p. { $page }, citata p. { $cited }
        [page] annotazione p. { $page }
        [cited] annotazione, citata p. { $cited }
        [gone] annotazione, p. { $page }
       *[plain] annotazione
    }
weavero-bl-chip = { $to ->
        [here] → { weavero-bl-note-pos }
        [annotation] → annotazione{ $file }
        [annotation-page] → annotazione p. { $page }{ $file }
        [note] → nota
        [note-pos] → nota { weavero-bl-note-pos }
        [attachment-page] → { weavero-bl-att-kind } p. { $page }
       *[attachment] → { weavero-bl-att-kind }
    }
weavero-bl-broken = { $why ->
        [library] Biblioteca non presente in questo profilo
       *[item] Elemento non trovato
    }
weavero-bl-broken-why = { $why ->
        [library] Il link indica una biblioteca di gruppo che non è in questo profilo.
       *[item] Nessun elemento della biblioteca ha questa chiave: è stato eliminato, oppure il link è errato.
    }
weavero-bl-card-page = Pagina
weavero-bl-card-comment = commento: { $text }
weavero-bl-card-note = Nota

# ---- Hover cards (backlinks.ts) ----
weavero-card-side-source = Origine
weavero-card-side-target = Destinazione
weavero-card-side-item = Elemento
weavero-card-side-related = Correlato
weavero-coll-card-items = { $count ->
        [0] Nessun elemento
        [one] { $count } elemento
       *[other] { $count } elementi
    }
weavero-coll-card-foot = Fai clic per mostrarla nella biblioteca

# ---- Annotation comments (annotation.ts) ----
weavero-ann-comment-popup = Popup del commento

# ---- Default attachment (attachments.ts) ----
weavero-defatt-legacy-title = Trovati allegati predefiniti
weavero-defatt-legacy-running = { $count ->
        [one] Il plugin Default Attachment di PikaPei è in esecuzione e ha { $count } allegato predefinito salvato nella Biblioteca personale.
       *[other] Il plugin Default Attachment di PikaPei è in esecuzione e ha { $count } allegati predefiniti salvati nella Biblioteca personale.
    }
weavero-defatt-legacy-running-offer = Weavero può fare lo stesso, anche per link e note, con un tag proprio.
weavero-defatt-legacy-leftover = { $count ->
        [one] Trovato { $count } allegato predefinito nella Biblioteca personale rimasto dal plugin Default Attachment di PikaPei, che non è in esecuzione.
       *[other] Trovati { $count } allegati predefiniti nella Biblioteca personale rimasti dal plugin Default Attachment di PikaPei, che non è in esecuzione.
    }
weavero-defatt-legacy-leftover-offer = Weavero può prenderli in carico e salvarli ciascuno come un tag proprio, oppure lasciarli stare.
weavero-defatt-legacy-question = Cosa vuoi fare?
weavero-defatt-legacy-import = Importa in Weavero
weavero-defatt-legacy-skip = Non importare
weavero-defatt-legacy-keep = Continua a usare il plugin Default Attachment
weavero-defatt-result-title = Allegati predefiniti
weavero-defatt-imported = { $count ->
        [one] Importata { $count } scelta come tag { $tag }.
       *[other] Importate { $count } scelte come tag { $tag }.
    }
weavero-defatt-imported-note = I dati del plugin Default Attachment sono rimasti intatti. Come rimuoverli a mano: https://mjthoraval.github.io/Weavero/features/default-attachment
weavero-defatt-other-off = La funzionalità dell’allegato predefinito di Weavero è ora disattivata.
weavero-defatt-other-keeps = Il plugin Default Attachment continua a funzionare esattamente come prima; Weavero non ha mai modificato i suoi dati.
weavero-defatt-other-back = Puoi riattivare la versione di Weavero in Impostazioni → Weavero → Link e file → File e allegati.
weavero-defatt-skipped = I dati del plugin Default Attachment sono stati lasciati intatti.
weavero-defatt-skipped-hint = Imposta un predefinito in qualsiasi momento con un clic destro su un elemento figlio.

# ---- Split view (tab-split.ts) ----
weavero-split-splitter-label = Ridimensiona le schede della vista divisa
weavero-split-footer-more =
    .title = Vista divisa
    .aria-label = Menu della vista divisa
weavero-split-picker-title = Aggiungi vista divisa
weavero-split-picker-desc = Scegli una scheda da mostrare accanto a questa.
weavero-split-picker-search = Cerca nelle schede aperte
weavero-split-picker-empty = Nessun’altra scheda aperta.
weavero-split-tab-tip = { $side ->
        [left] { $label }, vista divisa a sinistra
       *[right] { $label }, vista divisa a destra
    }

# ---- Settings pane, written by its script (prefs/index.ts) ----
weavero-pref-section-toggle = Comprimi o espandi questa sezione
weavero-pref-outline-key-none = Nessuna
weavero-pref-outline-key-press = Premi i tasti…
weavero-pref-outline-key-esc-hint = Esc per annullare
weavero-pref-outline-key-taken = { $keys } è già usata da { $owner }.
weavero-pref-outline-key-saved = Salvata.
weavero-pref-outline-key-removed = Rimossa.

# ---- misc (index.ts, pane.ts) ----
weavero-notice-label = Weavero
weavero-notice-name = Aggiunto da Weavero
weavero-dialog-title = Weavero
weavero-misc-toast-dismiss = Clicca per chiudere
weavero-misc-link-toast-title = Link interrotto
weavero-misc-link-group-no-access = Questo link punta a una biblioteca di gruppo a cui non hai accesso (gruppo #{ $group }).
weavero-misc-link-group-unresolved = Questo link punta a una biblioteca di gruppo che non è stato possibile individuare.
weavero-misc-link-collection-missing = La collezione collegata non esiste più (chiave { $key }).
weavero-misc-link-collection-trashed = La collezione collegata è nel Cestino (chiave { $key }).
weavero-misc-link-search-missing = La ricerca salvata collegata non esiste più (chiave { $key }).
weavero-misc-link-scope-collection-missing = La collezione di questo link non esiste più (chiave { $key }) — l’elemento o gli elementi vengono selezionati senza di essa.
weavero-misc-link-scope-collection-trashed = La collezione di questo link è nel Cestino (chiave { $key }) — l’elemento o gli elementi vengono selezionati senza di essa.
weavero-misc-link-scope-search-missing = La ricerca salvata di questo link non esiste più (chiave { $key }) — l’elemento o gli elementi vengono selezionati senza di essa.
weavero-misc-link-items-missing-all = Nessuno dei { $count } elementi collegati esiste più ({ $keys }).
weavero-misc-link-item-missing = L’elemento collegato non esiste più (chiave { $key }).
weavero-misc-link-items-missing-some = { $count } dei { $total } elementi collegati non esistono più ({ $keys }) — selezionati gli altri.
weavero-misc-link-items-trashed = { $count } degli elementi collegati sono nel Cestino ({ $keys }).
weavero-misc-link-item-trashed = L’elemento collegato è nel Cestino (chiave { $key }).
weavero-misc-link-file-missing = Il file a cui punta questo link non esiste più (chiave { $key }).
weavero-misc-link-file-trashed = L’allegato del file collegato è nel Cestino (chiave { $key }) — aperto comunque.
weavero-misc-link-note-missing = La nota a cui punta questo link non esiste più (chiave { $key }).
weavero-misc-link-note-trashed = La nota collegata è nel Cestino (chiave { $key }) — aperta comunque.
weavero-misc-link-refused-zotero = Questo tipo di link di Zotero non viene aperto da una nota o da un commento: { $url }
weavero-misc-link-refused-remote-file = Un link a un file su un altro computer ({ $host }) non è stato aperto.
weavero-misc-open-remote-file-title = Aprire un file su un altro computer?
weavero-misc-open-remote-file-message = Questo link porta a un altro computer, “{ $host }”:

    { $target }

    Aprirlo stabilisce una connessione con quel computer. Aprilo solo se ti fidi della provenienza del link. Weavero non chiederà di nuovo per questo link.
weavero-misc-open-remote-file-button = Apri
weavero-misc-open-local-file-title = Aprire un file su questo computer?
weavero-misc-open-local-file-message = Questo link apre un file su questo computer:

    { $target }

    Verrà aperto nell’applicazione che il tuo computer usa per questo tipo di file. Aprilo solo se ti fidi della provenienza del link. Weavero non chiederà di nuovo per questo link.
weavero-misc-open-local-file-button = Apri
weavero-misc-open-app-link-title = Aprire un link in un’altra applicazione?
weavero-misc-open-app-link-from-group = Questo link proviene dalla biblioteca di gruppo “{ $library }”:
weavero-misc-open-app-link-from-feed = Questo link proviene dal feed “{ $library }”:
weavero-misc-open-app-link-from-unknown = Weavero non può stabilire da quale biblioteca proviene questo link:
weavero-misc-open-app-link-readable = Più leggibile: { $link }
weavero-misc-open-app-link-with = Verrà aperto in { $app }.
weavero-misc-open-app-link-with-default = Verrà aperto nell’applicazione che il tuo computer usa per i link “{ $scheme }”.
weavero-misc-open-app-link-trust = Aprilo solo se ti fidi della provenienza del link. Weavero non chiederà di nuovo per questo link.
weavero-misc-open-app-link-button = Apri
weavero-misc-link-local-file-not-opened = “{ $name }” non è stato aperto.
weavero-misc-link-local-file-missing = “{ $name }” non è stato aperto: il file non esiste su questo computer.
weavero-misc-link-local-file-failed = Impossibile aprire “{ $name }”.
weavero-misc-item-gone = Questo elemento non è più nelle tue biblioteche.
weavero-misc-reference-not-found = Questo riferimento non è stato trovato nel PDF.
weavero-misc-link-refused-title = Link non aperto
weavero-misc-link-refused-runnable = “{ $name }” non è stato aperto: i file di questo tipo possono eseguire programmi sul tuo computer.
weavero-misc-open-external-title = Aprire in un’altra applicazione?
weavero-misc-open-external-message = Zotero non può mostrare “{ $name }”, quindi verrebbe aperto nell’applicazione che il tuo computer usa per questo tipo di file. Aprilo solo se ti fidi della sua provenienza.
weavero-misc-open-external-button = Apri
weavero-misc-reader-window = { $number ->
        [1] Finestra del lettore
       *[other] Finestra del lettore { $number }
    }
weavero-misc-update-installed = Versione installata: Zotero { $version }
weavero-misc-update-other-instance = Un altro Zotero di questa installazione è aperto (un altro profilo o un altro utente). Zotero attende che venga chiuso per cercare e installare gli aggiornamenti.

# ---- count (count-popups.ts, index.ts, pane.ts) ----
weavero-count-related = { $count } Correlazioni
weavero-count-title-tags = { $count ->
        [one] { $count } Tag
       *[other] { $count } Tag
    }
weavero-count-title-manual-tags = { $count ->
        [one] { $count } Tag manuale
       *[other] { $count } Tag manuali
    }
weavero-count-title-auto-tags = { $count ->
        [one] { $count } Tag automatico
       *[other] { $count } Tag automatici
    }
weavero-count-title-backlinks = { $count ->
        [one] { $count } Link in entrata
       *[other] { $count } Link in entrata
    }
weavero-count-title-item-links = { $count ->
        [one] { $count } Link a elementi
       *[other] { $count } Link a elementi
    }
weavero-count-title-ext-links = { $count ->
        [one] { $count } Link esterno
       *[other] { $count } Link esterni
    }
weavero-count-this-item = Questo elemento
weavero-count-page = p. { $page }
weavero-count-tag-filter-tip = Filtra la lista con questo tag
weavero-count-empty = Qui non c’è più nulla.

# ---- scope (pane-scope.ts) ----
weavero-scope-toggle-hint = { $state ->
        [only] Sono mostrati solo questi · clicca di nuovo: mostra tutto
        [hidden] Questi sono nascosti · clic: mostrali
       *[off] Clic: mostra solo questi · Alt+clic: nascondi questi
    }
weavero-type-row-more = Altro
weavero-type-row-more-tip = Tutti i tipi e quanti ce ne sono
weavero-type-row-all = Tutti i tipi
weavero-type-row-add = { $platform ->
        [mac] ⌘-clic
       *[other] Ctrl+clic
    }: mostra anche questo, o toglilo di nuovo
weavero-type-row-box = Un clic sulla sua casella fa lo stesso
weavero-type-row-todo-tip = Che cosa manca e in quanti articoli
weavero-scope-count-own = { $prep ->
        [in] In questo elemento: { $count }
        [to] Verso questo elemento: { $count }
       *[on] Su questo elemento: { $count }
    }
weavero-scope-count-att = { $prep ->
        [in] Nei suoi allegati: { $count }
        [to] Verso i suoi allegati: { $count }
       *[on] Sui suoi allegati: { $count }
    }
weavero-scope-count-note = { $prep ->
        [in] Nelle sue note: { $count }
        [to] Verso le sue note: { $count }
       *[on] Sulle sue note: { $count }
    }
weavero-scope-count-ann = { $prep ->
        [in] Nelle sue annotazioni: { $count }
        [to] Verso le sue annotazioni: { $count }
       *[on] Sulle sue annotazioni: { $count }
    }
weavero-scope-count-zotero-links = Link di Zotero: { $count }
weavero-scope-count-note-citations = Citazioni di nota: { $count }
weavero-scope-count-internal = { $what ->
        [backlinks] Link in entrata interni: { $count } su { $total } (entrambe le estremità nello stesso elemento)
       *[links] Link interni: { $count } su { $total } (entrambe le estremità nello stesso elemento)
    }
weavero-scope-count-broken = Link interrotti: { $count } (l’elemento non esiste più, o la sua biblioteca di gruppo non è in questo profilo)

# ---- hid (pane.ts, hidden collections) ----
weavero-hid-hide = Nascondi
weavero-hid-section = { $section ->
        [feeds] Feed
       *[groups] Biblioteche dei gruppi
    }
weavero-hid-dot-collections = { $count ->
        [one] { $count } collezione o ricerca salvata nascosta
       *[other] { $count } collezioni o ricerche salvate nascoste
    }
weavero-hid-dot-groups = { $count ->
        [one] { $count } biblioteca di gruppo nascosta
       *[other] { $count } biblioteche di gruppo nascoste
    }
weavero-hid-dot-libraries = { $count ->
        [one] { $count } biblioteca nascosta
       *[other] { $count } biblioteche nascoste
    }
weavero-hid-dot-feeds = { $count ->
        [one] { $count } feed nascosto
       *[other] { $count } feed nascosti
    }
weavero-hid-dot-section = la sezione { $section }
weavero-hid-dot-here = In questa finestra: { $list }
weavero-hid-dot-everywhere = { $count } nascosti in tutte le finestre (impostazione di Zotero)
weavero-hid-dot-tip = { $list } — clic destro per mostrare
weavero-hid-mgr-title = Gestione di collezioni e biblioteche
weavero-hid-mgr-title-window = Gestione di collezioni e biblioteche — { $window }
weavero-hid-mgr-filter = Filtra collezioni
weavero-hid-mgr-shown = Visibili
weavero-hid-mgr-hidden = Nascosti
weavero-hid-mgr-hide-button = Nascondi →
weavero-hid-mgr-show-button = ← Mostra
weavero-hid-mgr-show-all-button = ← Mostra tutto
weavero-hid-mgr-show-all-tip = Mostra tutto ciò che è nascosto in questa finestra (e ciò che nasconde l’impostazione di Zotero)
weavero-hid-mgr-empty = Nulla di nascosto
weavero-hid-mgr-why-groups-section = La sezione Biblioteche dei gruppi può essere nascosta solo mentre è visibile la Biblioteca personale
weavero-hid-mgr-why-last-library = L’ultima biblioteca visibile non può essere nascosta: prima mostra un’altra biblioteca
weavero-hid-mgr-why-heading-hide = Un’intestazione: seleziona le biblioteche sotto di essa per nasconderle
weavero-hid-mgr-why-heading-show = Un’intestazione: seleziona le biblioteche nascoste sotto di essa per mostrarle
weavero-hid-mgr-why-not-hidden = Non nascosto: mostrato qui per le voci nascoste al suo interno
weavero-hid-mgr-hint-groups-section = Nascosto con la sezione Biblioteche dei gruppi: Mostra riporta la sezione
weavero-hid-mgr-hint-feeds-section = Nascosto con la sezione Feed: Mostra riporta la sezione
weavero-hid-mgr-hint-library = Nascosto con la sua biblioteca: Mostra riporta la biblioteca
weavero-hid-mgr-hint-parent = Nascosto con la sua collezione genitrice: Mostra riporta la genitrice
weavero-hid-mgr-global-tip = Nascosto in tutte le finestre dall’impostazione di Zotero: Mostra lo riporta ovunque
weavero-hid-mgr-all-windows = (tutte le finestre)

# ---- pane (pane.ts) ----
weavero-pane-open-in-new-main-window = Nuova finestra principale
weavero-pane-open-in-new-group-window = Un nuovo gruppo in una nuova finestra principale
weavero-pane-toggle-collections = Apri/Chiudi riquadro delle collezioni
weavero-pane-tags-handle-expand = Espandi il Riquadro dei tag
weavero-pane-tags-handle-expand-tag = Espandi il Riquadro dei tag (la lista è filtrata per il tag “{ $tag }”)
weavero-pane-tags-handle-expand-tags = Espandi il Riquadro dei tag (la lista è filtrata per { $count } tag)
weavero-pane-tags-handle-collapse = Comprimi il Riquadro dei tag (trascina per ridimensionare)
weavero-pane-added-by = Aggiunto da { $name }
weavero-pane-url-menu-copy-link = Copia link
weavero-pane-url-menu-open-split = Apri il link in vista divisa
weavero-pane-related-card-foot = Clic: mostra nella biblioteca · Clic destro per altre opzioni

# ---- col (pane.ts, items-list columns) ----
weavero-col-annotations = Annotazioni
weavero-col-tags = Tag
weavero-col-related = Correlazioni
weavero-col-backlinks = Link in entrata
weavero-col-item-links = Link a elementi
weavero-col-ext-links = Link esterni

# ---- pm (pane.ts, Plugins Manager) ----
weavero-pm-window-title = Gestione dei plugin
weavero-pm-search-placeholder = Cerca nei plugin installati  ({ $shortcut })
weavero-pm-search-clear = Cancella
weavero-pm-time-unknown = sconosciuto
weavero-pm-time-just-now = adesso
weavero-pm-time-minutes = { $count } min fa
weavero-pm-time-hours = { $count ->
        [one] { $count } ora fa
       *[other] { $count } ore fa
    }
weavero-pm-time-days = { $count ->
        [one] { $count } giorno fa
       *[other] { $count } giorni fa
    }
weavero-pm-card-meta = v{ $version } · aggiornato { $when }
weavero-pm-recent-frame-tip = Quanto indietro risalgono gli Aggiornamenti recenti
weavero-pm-recent-frame = { $days ->
        [0] Tutti
        [one] Ultimo giorno
       *[other] Ultimi { $days } giorni
    }
weavero-pm-recent-frame-default = { $frame } (predefinito)
weavero-pm-recent-heading = Aggiornamenti recenti

# ---- Items-list filter: toolbar, chip bar, rows (filter.ts) ----
weavero-filter-tb-button-tip = Filtra gli elementi
weavero-filter-chevron-revealed-tip = Sono mostrati tutti i figli di questo contenitore. Clicca per riapplicare il filtro.
weavero-filter-chevron-hidden-tip = { $count ->
        [one] Ancora { $count } elemento nascosto dal filtro. Clicca per mostrarlo.
       *[other] Ancora { $count } elementi nascosti dal filtro. Clicca per mostrarli.
    }
weavero-filter-added-by-tip = Aggiunto da { $name }
weavero-filter-chip-order = { $field } { $op } { $value }
weavero-filter-chip-op-is = è
weavero-filter-chip-op-is-not = non è
weavero-filter-chip-op-includes = include
weavero-filter-chip-op-includes-all = include tutti
weavero-filter-chip-op-includes-any = include almeno uno
weavero-filter-chip-op-excludes-any = esclude tutti
weavero-filter-chip-op-has = ha
weavero-filter-chip-op-has-none-of = non ha nessuno di
weavero-filter-chip-op-has-any-of = ha almeno uno di
weavero-filter-chip-op-has-no = senza
weavero-filter-chip-source-embedded = Incorporata nel PDF
weavero-filter-chip-source-zotero = Creata in Zotero
weavero-filter-chip-tip = Clicca per modificare — apre il popup dei filtri su questo gruppo.
weavero-filter-chip-remove-tip = Rimuovi il filtro
weavero-filter-bar-or = O
weavero-filter-bar-add = + Filtro
weavero-filter-bar-add-tip = Aggiungi un filtro al gruppo corrente (in AND con i chip già presenti in questo gruppo).
weavero-filter-bar-add-group = + Gruppo O
weavero-filter-bar-add-group-tip = Inizia un nuovo gruppo O — i suoi filtri sono combinati in AND al suo interno e i risultati del gruppo si uniscono a quelli degli altri.
weavero-filter-bar-clear-all = Cancella tutto
weavero-filter-bar-clear-all-tip = Rimuovi ogni filtro attivo e torna a un solo gruppo vuoto.
weavero-filter-dim-annotation-color = Colore dell’annotazione
weavero-filter-dim-annotation-type = Tipo di annotazione
weavero-filter-dim-has-comment = Ha un commento
weavero-filter-dim-annotation-source = Origine dell’annotazione
weavero-filter-dim-tag = Tag
weavero-filter-dim-author = Autore
weavero-filter-dim-item-type = Tipo di elemento
weavero-filter-dim-attachment-file-type = Tipo di allegato
weavero-filter-dim-added-by = Aggiunto da
weavero-filter-dim-has-related = Ha correlazioni
weavero-filter-dim-has-external-link = Ha link esterni
weavero-filter-dim-has-item-links = Ha link a elementi
weavero-filter-dim-has-bookmarks = Ha segnalibri
weavero-filter-dim-has-backlinks = Ha link in entrata
weavero-filter-dim-has-tag = Ha tag
weavero-filter-dim-item-note = Nota figlia
weavero-filter-dim-standalone-note = Nota indipendente
weavero-filter-dim-standalone-attachment = Allegato indipendente
weavero-filter-dim-has-abstract = Ha un abstract
weavero-filter-dim-has-doi = Ha DOI
weavero-filter-dim-has-pmid = Ha PMID
weavero-filter-dim-has-pmcid = Ha PMCID
weavero-filter-dim-retracted = Ritirato dalla pubblicazione
weavero-filter-dim-has-url = Ha URL
weavero-filter-dim-has-attachment = Ha un file allegato
weavero-filter-dim-item-files = Elemento
weavero-filter-dim-has-annotations = Ha annotazioni
weavero-filter-dim-has-outline = Ha un indice modificato
weavero-filter-dim-has-embedded-annotations = Ha annotazioni incorporate
weavero-filter-dim-publication = Pubblicazione
weavero-filter-dim-read-status = Stato di lettura
weavero-filter-dim-in-other-library = In più biblioteche
weavero-filter-color-yellow = Giallo
weavero-filter-color-red = Rosso
weavero-filter-color-green = Verde
weavero-filter-color-blue = Blu
weavero-filter-color-purple = Rosa
weavero-filter-color-magenta = Magenta
weavero-filter-color-orange = Arancione
weavero-filter-color-gray = Grigio
weavero-filter-color-black = Nero
weavero-filter-ann-type-highlight = Evidenzia
weavero-filter-ann-type-underline = Sottolinea
weavero-filter-ann-type-note = Nota
weavero-filter-ann-type-image = Immagine
weavero-filter-ann-type-ink = A mano libera
weavero-filter-ann-type-text = Testo
weavero-filter-file-type-snapshot = Pagina web salvata
weavero-filter-file-type-image = Immagine
weavero-filter-file-type-video = File video
weavero-filter-file-type-web-link = Link web
weavero-filter-file-type-linked-file = File collegato
weavero-filter-file-type-other-file = Altro file
weavero-filter-file-type-pdf-tip = PDF — allegati PDF. Alt+clic: allegati di qualsiasi altro tipo. Per gli elementi senza PDF, usare la riga sotto la graffetta.
weavero-filter-read-status-none = Nessuno stato
weavero-filter-read-status-tip = { $status }

# ---- Collection set (filter.ts): several collections selected ----
weavero-filter-collset-header = { $header } — { $mode ->
        [all] in tutte
       *[not-all] non in tutte
    }
weavero-filter-collset-tip-all = { $kind ->
        [collections] Sono mostrati gli elementi presenti in TUTTE le collezioni selezionate — clicca per mostrarli di nuovo tutti (unione)
        [searches] Sono mostrati gli elementi presenti in TUTTE le ricerche salvate selezionate — clicca per mostrarli di nuovo tutti (unione)
       *[sources] Sono mostrati gli elementi presenti in TUTTE le fonti selezionate — clicca per mostrarli di nuovo tutti (unione)
    }
weavero-filter-collset-tip-not-all = { $kind ->
        [collections] Sono mostrati gli elementi presenti in alcune ma NON in tutte le collezioni selezionate — clicca per mostrarli di nuovo tutti (unione)
        [searches] Sono mostrati gli elementi presenti in alcune ma NON in tutte le ricerche salvate selezionate — clicca per mostrarli di nuovo tutti (unione)
       *[sources] Sono mostrati gli elementi presenti in alcune ma NON in tutte le fonti selezionate — clicca per mostrarli di nuovo tutti (unione)
    }
weavero-filter-collset-tip-off = { $kind ->
        [collections] Mostra solo gli elementi presenti in TUTTE le collezioni selezionate (intersezione). Alt+clic: elementi presenti in alcune ma non in tutte.
        [searches] Mostra solo gli elementi presenti in TUTTE le ricerche salvate selezionate (intersezione). Alt+clic: elementi presenti in alcune ma non in tutte.
       *[sources] Mostra solo gli elementi presenti in TUTTE le fonti selezionate (intersezione). Alt+clic: elementi presenti in alcune ma non in tutte.
    }
weavero-filter-collset-tip-counts = In tutte: { $all ->
        [one] { $all } elemento
       *[other] { $all } elementi
    } · in alcune ma non in tutte: { $some ->
        [one] { $some } elemento
       *[other] { $some } elementi
    }

# ---- Filter popup (filter.ts) ----
weavero-filter-popup-title = Filtra la biblioteca
weavero-filter-popup-clear = Cancella
weavero-filter-popup-clear-tip = Cancella tutti i filtri (questa finestra resta aperta)
weavero-filter-popup-clear-aria = Cancella tutti i filtri
weavero-filter-popup-clear-close = Cancella e chiudi
weavero-filter-kind-parent = Genitore
weavero-filter-kind-attachment = Allegato
weavero-filter-kind-note = Nota
weavero-filter-kind-annotation = Annotazione
weavero-filter-kind-standalone-note-text = Testo della nota indipendente
weavero-filter-kind-item-note-text = Testo della nota figlia
weavero-filter-kind-annotation-comment = Commento dell’annotazione
weavero-filter-seltarget-label = Destinazione della selezione:
weavero-filter-seltarget-tip = Quali tipi di riga seleziona Ctrl+A (le righe escluse sono attenuate). Lascia vuoto per la scelta automatica: tutti i tipi — oppure solo il tipo o i tipi a cui mirano i filtri attivi (filtri sulle annotazioni → annotazioni; filtri sul tipo di elemento → elementi; entrambi → entrambi). Clicca un tipo per sceglierlo a mano.
weavero-filter-seltarget-parent-tip = Gli elementi normali saranno selezionabili con Ctrl+A.
weavero-filter-seltarget-attachment-tip = Le righe degli allegati (compresi quelli indipendenti) saranno selezionabili con Ctrl+A.
weavero-filter-seltarget-note-tip = Le note (indipendenti e figlie) saranno selezionabili con Ctrl+A.
weavero-filter-seltarget-annotation-tip = Le righe delle annotazioni saranno selezionabili con Ctrl+A.
weavero-filter-seltarget-auto-tip = { $tip }  •  Automatico: i filtri attivi mirano solo a questo tipo, quindi è ciò che seleziona Ctrl+A. Clicca un tipo qualsiasi per sceglierlo a mano.
weavero-filter-show-nonmatching-annotations = Mostra le annotazioni non corrispondenti
weavero-filter-show-nonmatching-annotations-tip = Rispecchia “Nascondi le annotazioni non-corrispondenti” di Zotero (menu Aspetto). Se disattivato, sotto i file trovati compaiono solo le annotazioni che corrispondono alla ricerca o al filtro corrente.
weavero-filter-show-nonmatching-attachments = Mostra gli allegati non corrispondenti
weavero-filter-show-nonmatching-attachments-tip = Se disattivato, sotto i genitori trovati compaiono solo gli allegati che corrispondono alla ricerca o al filtro corrente. Gli allegati nascosti portano con sé le loro annotazioni figlie.
weavero-filter-mode-trigger-tip = Scegli cosa filtrare
weavero-filter-tag-empty-all = Nessun tag in questa biblioteca
weavero-filter-tag-empty-match = Nessun tag corrispondente
weavero-filter-publication-empty-all = Nessuna pubblicazione in questa biblioteca
weavero-filter-publication-empty-match = Nessuna pubblicazione corrispondente
weavero-filter-author-empty-all = Nessun autore di annotazioni in questa biblioteca
weavero-filter-author-empty-match = Nessun autore corrispondente
weavero-filter-added-by-empty-all = Nessun autore registrato in questa biblioteca
weavero-filter-added-by-empty-match = Nessun utente corrispondente
weavero-filter-collection-empty-all = Nessuna collezione in questa biblioteca
weavero-filter-collection-empty-match = Nessuna collezione corrispondente
weavero-filter-saved-search-empty-all = Nessuna ricerca salvata in questa biblioteca
weavero-filter-saved-search-empty-match = Nessuna ricerca salvata corrispondente
weavero-filter-suggest-more = +{ $count } altri
weavero-filter-collection-collapse = Comprimi
weavero-filter-collection-expand = Espandi
weavero-filter-pill-tip = { $exclude ->
        [yes] Non { $kind }: { $value }
       *[no] { $kind }: { $value }
    }
weavero-filter-pill-kind = { $exclude ->
        [yes] Non { $kind }:
       *[no] { $kind }:
    }
weavero-filter-pill-remove = Rimuovi
weavero-filter-tag-scope-tip = Scegli a quali categorie si applica il filtro Tag — elementi genitori, allegati, note, annotazioni (in comune con Ha tag).
weavero-filter-line-all-of = Tutti questi
weavero-filter-line-any-publication = Una pubblicazione qualsiasi
weavero-filter-line-any-added-by = Aggiunto da uno qualsiasi
weavero-filter-itype-trigger = Tipo di elemento
weavero-filter-itype-trigger-tip = Tipo di elemento — clicca per scegliere
weavero-filter-itype-not = Non { $type }
weavero-filter-itype-empty = Nessun tipo di elemento disponibile
weavero-filter-itype-mru-tip = { $type } — usato di recente.
weavero-filter-qs-scope-tip = Limita la Ricerca veloce a: — scegli quali tipi di riga la ricerca veloce della barra degli strumenti può mostrare nei risultati. Tutti attivi (predefinito) significa nessuna limitazione.
weavero-filter-qs-scope-aria = Limita la Ricerca veloce a
weavero-filter-scope-apply-to = Applica a
weavero-filter-scope-arrow-tip = Scegli a quali categorie si applica questo filtro — elementi genitori, allegati, note, annotazioni
weavero-filter-has-tag-tip = Ha tag — elementi con almeno un tag. ▾ per limitare per tipo di riga.
weavero-filter-has-related-tip = Ha correlazioni — elementi con almeno un elemento correlato. ▾ per limitare per tipo di riga.
weavero-filter-has-external-link-tip = Ha link esterni — elementi il cui commento di annotazione o testo di nota contiene un link che esce da Zotero (https://, mailto:, link ad app). Un link zotero:// appartiene a Ha link a elementi. ▾ per scegliere quali testi esaminare.
weavero-filter-has-item-links-tip = Ha link a elementi — elementi le cui note o i cui commenti di annotazione rimandano a un altro elemento di Zotero (link di Zotero e citazioni di nota), sull’elemento, su una nota o su un’annotazione. Un semplice URL web appartiene a Ha link esterni. ▾ per scegliere dove è scritto il link.
weavero-filter-has-backlinks-tip = Ha link in entrata — elementi a cui rimanda un altro commento di annotazione o un’altra nota (link di Zotero e citazioni di nota), sull’elemento, su un figlio o su un’annotazione. ▾ per scegliere cosa è collegato: l’elemento, i suoi allegati, note o annotazioni.
weavero-filter-in-other-library-tip = In più biblioteche — elementi normali che appartengono anche a un’altra biblioteca (esiste una copia collegata, ad es. trascinata verso o da un gruppo). La sezione Biblioteche e Collezioni del riquadro degli elementi mostra quali.
weavero-filter-retracted-tip = Ritirato dalla pubblicazione — elementi normali che Zotero segna come ritirati dalla pubblicazione (avviso rosso nel riquadro degli elementi), nella collezione o nella ricerca corrente.
weavero-filter-has-doi-tip = Ha DOI — elementi normali con un DOI.
weavero-filter-has-pmid-tip = Ha PMID — elementi normali con un PMID (campo o Extra).
weavero-filter-has-pmcid-tip = Ha PMCID — elementi normali con un PMCID (campo o Extra).
weavero-filter-has-url-tip = Ha URL — elementi normali con il campo URL compilato.
weavero-filter-has-abstract-tip = Ha un abstract — elementi normali con un abstract non vuoto.
weavero-filter-has-attachment-tip = Ha un file allegato — elementi normali con almeno un file allegato (PDF, EPUB, pagina web salvata, ecc.). Diverso da Nota figlia — anche le note figlie sono righe a livello di allegato, ma hanno un proprio pulsante nel gruppo Allegato.
weavero-filter-itemhas-label = L’elemento ha:
weavero-filter-itemhas-label-tip = Clic: l’elemento ha almeno uno di questi. Alt+clic: l’elemento non ha nessuno di questi.
weavero-filter-itemhas-show-tip = Mostra la riga che filtra per tipi di file di un elemento
weavero-filter-itemhas-hide-tip = Nascondi questa riga
weavero-filter-itemhas-on-tip = Attivo: { $filters }. Clicca per mostrare la riga.
weavero-filter-itemhas-pdf-tip = PDF — elementi con almeno un file PDF. Alt+clic: elementi senza file PDF.
weavero-filter-itemhas-epub-tip = EPUB — elementi con almeno un file EPUB. Alt+clic: elementi senza file EPUB.
weavero-filter-itemhas-snapshot-tip = Pagina web salvata — elementi con almeno una pagina web salvata. Alt+clic: elementi senza pagine web salvate.
weavero-filter-itemhas-image-tip = Immagine — elementi con almeno un file immagine. Alt+clic: elementi senza file immagine.
weavero-filter-itemhas-video-tip = File video — elementi con almeno un file video. Alt+clic: elementi senza file video.
weavero-filter-itemhas-other-tip = Altro file — elementi con almeno un file di altro tipo. Alt+clic: elementi senza file di altro tipo.
weavero-filter-linked-file-tip = File collegato — allegati salvati come link a file esterni (qualsiasi tipo di contenuto).
weavero-filter-standalone-attachment-tip = Allegato indipendente — mostra solo gli allegati di primo livello (senza genitore).
weavero-filter-has-bookmarks-tip = Ha segnalibri — elementi i cui allegati hanno segnalibri del lettore salvati.
weavero-filter-has-annotations-tip = Ha annotazioni — allegati di file con almeno un’annotazione.
weavero-filter-has-embedded-annotations-tip = Ha annotazioni incorporate — allegati di file con almeno un’annotazione incorporata nel PDF da un lettore esterno.
weavero-filter-has-outline-tip = Ha un indice modificato — allegati con un indice che hai modificato nella scheda Indice del lettore (voci rinominate, aggiunte tue). NON l’indice incorporato o estratto del documento stesso: quelli si possono conoscere solo aprendo ogni file.
weavero-filter-has-comment-tip = Ha un commento — annotazioni con un testo di commento non vuoto.
weavero-filter-annotation-source-tip = Origine dell’annotazione — incorporata nel PDF da un lettore esterno (importata quando Zotero apre il file la prima volta). Alt+clic: creata nel lettore di Zotero.
weavero-filter-standalone-note-tip = Nota indipendente — mostra solo le note di primo livello (senza genitore). Insieme a Nota figlia: l’uno o l’altro tipo di nota (O).
weavero-filter-item-note-tip = Nota figlia — mostra solo le note collegate a un elemento normale. Insieme a Nota indipendente: l’uno o l’altro tipo di nota (O).

# ---- Item count breakdown in the item pane (filter.ts) ----
weavero-filter-count-top-level = Primo livello
weavero-filter-count-children = Figli
weavero-filter-count-annotations = Annotazioni
weavero-filter-count-unread = Non letti
weavero-filter-count-read = Letti
weavero-filter-count-match = Corrispondenti
weavero-filter-count-context = Contesto
weavero-filter-count-rows = Righe
weavero-filter-count-narrowed = ristretto da { $sources }
weavero-filter-count-source = { $source ->
        [filter] filtro
        [quick] ricerca veloce
       *[advanced] ricerca avanzata
    }

# ---- Filter popup search box menu (filter.ts) ----
weavero-menu-filter-mode-tag =
    .label = Tag
weavero-menu-filter-mode-publication =
    .label = Pubblicazione
weavero-menu-filter-mode-author =
    .label = Autore
weavero-menu-filter-mode-added-by =
    .label = Aggiunto da
weavero-menu-filter-mode-collection =
    .label = Collezione
weavero-menu-filter-mode-saved-search =
    .label = Ricerca salvata

# ---- Bookmarks, shared by the reader's Bookmarks pane and the library's Bookmarks dropdown (bookmarks.ts, reader-panels.ts) ----
weavero-bm-title = Segnalibri
weavero-bm-search-tip = Cerca nei segnalibri
weavero-bm-search-placeholder = Cerca nei segnalibri…
weavero-bm-filter-tip = Filtra i segnalibri
# The same button's tooltip while a chip of that popup is on (the bookmarks
# tools of the library window). $parts: what is filtered, one part per row of
# the popup, each worded by weavero-cf-part and joined with " · ".
weavero-bm-filter-tip-on = Filtro dei segnalibri: { $parts }
# A bookmark kind's name in that tooltip. $kind: as in
# weavero-bm-filter-kind-tip below, the same names.
weavero-bm-filter-kind-name = { $kind ->
        [library] Biblioteche
        [collection] Collezioni
        [search] Ricerche salvate
        [special] Righe speciali
        [pin] Puntine
        [page] Segnalibri di pagina
        [text] Selezioni di testo
        [annotation] Annotazioni
        [item] Elementi
        [session] Sessioni
       *[link] Link
    }
weavero-bm-search-no-match = Nessun segnalibro corrisponde a “{ $query }”.
weavero-bm-filter-no-match = Nessun segnalibro corrisponde al filtro corrente.
weavero-bm-sort-tip = { $field ->
        [location] { $dir ->
            [asc] Ordinati per posizione (crescente) — clicca per cambiare (l’ordine manuale è conservato)
           *[desc] Ordinati per posizione (decrescente) — clicca per cambiare (l’ordine manuale è conservato)
        }
        [alpha] { $dir ->
            [asc] Ordinati per nome (crescente) — clicca per cambiare (l’ordine manuale è conservato)
           *[desc] Ordinati per nome (decrescente) — clicca per cambiare (l’ordine manuale è conservato)
        }
        [date] { $dir ->
            [asc] Ordinati per data di aggiunta (crescente) — clicca per cambiare (l’ordine manuale è conservato)
           *[desc] Ordinati per data di aggiunta (decrescente) — clicca per cambiare (l’ordine manuale è conservato)
        }
       *[manual] Ordina i segnalibri
    }
weavero-bm-sort-short = { $field ->
        [location] Posizione
        [date] Data
       *[alpha] Nome
    }
weavero-bm-sort-reverse = Inverti l’ordinamento
weavero-bm-filter-title = Filtra i segnalibri
weavero-bm-filter-none = Nessun filtro disponibile per la lista di segnalibri corrente.
weavero-bm-filter-chip-ann-tip = { $count ->
        [one] { $name } — { $count } annotazione — Alt+clic per escludere
       *[other] { $name } — { $count } annotazioni — Alt+clic per escludere
    }
weavero-bm-filter-chip-tag-tip = { $count ->
        [one] { $tag } — { $count } segnalibro — Alt+clic per escludere
       *[other] { $tag } — { $count } segnalibri — Alt+clic per escludere
    }
weavero-bm-filter-type-tip = { $type ->
        [highlight] Evidenziature
        [underline] Sottolineature
        [note] Note
        [text] Annotazioni di testo
        [image] Annotazioni immagine
       *[ink] Annotazioni a mano libera
    } — { $count } — Alt+clic per escludere
weavero-bm-filter-kind-tip = { $kind ->
        [library] Biblioteche
        [collection] Collezioni
        [search] Ricerche salvate
        [special] Righe speciali
        [pin] Puntine
        [page] Segnalibri di pagina
        [text] Selezioni di testo
        [annotation] Annotazioni
        [item] Elementi
        [session] Sessioni
       *[link] Link
    } — { $count } — Alt+clic per escludere
weavero-bm-filter-place-tip = { $count ->
        [one] { $name } — { $count } segnalibro — Alt+clic per escludere
       *[other] { $name } — { $count } segnalibri — Alt+clic per escludere
    }
weavero-bm-page-name = { $anchor ->
        [bottom] Pagina { $page } (in basso)
       *[top] Pagina { $page }
    }
weavero-bm-library-fallback = Biblioteca { $id }
weavero-bm-unnamed = Segnalibro
weavero-bm-folder-unnamed = Cartella
weavero-bm-folder-default-name = Nuova cartella
weavero-bm-prompt-new-folder = Nuova cartella
weavero-bm-prompt-new-subfolder = Nuova sottocartella
weavero-bm-prompt-rename-folder = Rinomina cartella
weavero-bm-prompt-new-bookmark = Nuovo segnalibro
weavero-bm-prompt-name = Nome:
weavero-bm-delete-folder-title = Elimina cartella
weavero-bm-delete-folder-confirm = { $count ->
        [one] Eliminare “{ $name }” e la { $count } voce che contiene?
       *[other] Eliminare “{ $name }” e le { $count } voci che contiene?
    }
weavero-bm-sublabel-in = {" "}— in { $title }
weavero-bm-edit-title = Modifica segnalibro
weavero-bm-edit-comment-caption = Commento

# ---- Bookmarks, the library's dropdown (bookmarks.ts) ----
weavero-bm-add-bookmarks-tip = Aggiungi segnalibri…
weavero-bm-new-folder-tip = Nuova cartella…
weavero-bm-empty-library = Ancora nessun segnalibro. Usa ＋ Aggiungi segnalibri…
weavero-bm-folder-empty = (vuota)
weavero-bm-row-in-tip = { $label } — in { $title }
weavero-bm-missing-tip-library = La destinazione di questo segnalibro non esiste più. Clic destro → Elimina segnalibro per rimuoverlo.
weavero-bm-missing-suffix = { $text } — la destinazione non esiste più
weavero-bm-edit-title-caption = Titolo
weavero-bm-edit-default-title = Titolo predefinito:
weavero-bm-edit-reset-default = Ripristina il predefinito
weavero-bm-comment-kept = Il tuo testo è ancora nella finestra “Modifica segnalibro”: copialo prima di chiuderla.
weavero-bm-add-link-title = Aggiungi un link ai segnalibri
weavero-bm-unsaved = Weavero non è riuscito a leggere i tuoi segnalibri all’avvio di Zotero, quindi le modifiche fatte ora non vengono salvate. Il file è intatto. Riavvia Zotero per riprovare.
weavero-outline-unsaved = Weavero non è riuscito a leggere i tuoi indici all’avvio di Zotero, quindi le modifiche fatte ora non vengono salvate. Il file è intatto. Riavvia Zotero per riprovare.
weavero-ann-order-unsaved = Weavero non è riuscito a leggere l’ordinamento, l’ordine, il filtro e le date scelti per le tue annotazioni, quindi le modifiche fatte ora non vengono salvate. Il file è intatto. Riavvia Zotero per riprovare.

# ---- Bookmarks, the reader's Bookmarks pane (reader-panels.ts) ----
weavero-bm-scope = { $scope ->
        [document] Documento
       *[library] Biblioteca
    }
weavero-bm-scope-tip = Clic: cambia ambito. Ctrl+clic: unisci i due ambiti (mostrali insieme).
weavero-bm-section = { $section ->
        [local] Questo documento
        [global] Altrove
       *[library] Globali
    }
weavero-bm-empty-section = { $section ->
        [local] Clic destro nella pagina, oppure trascina qui un’annotazione.
        [global] Usa + per aggiungere ai segnalibri un elemento, una collezione o un link.
       *[library] Usa + per aggiungere ai segnalibri un elemento, una collezione, una biblioteca o una ricerca salvata — appaiono qui in ogni documento.
    }
weavero-bm-add-tip = Aggiungi segnalibro
weavero-bm-new-folder-section-tip = Nuova cartella in questa sezione
weavero-bm-add-library-tip = Aggiungi un segnalibro alla biblioteca
weavero-bm-new-folder-library-tip = Nuova cartella nella biblioteca
weavero-bm-missing-tip-reader = La destinazione di questo segnalibro non esiste più. Clic destro → Elimina per rimuoverlo.
weavero-bm-delete-selected-confirm = { $count ->
        [one] Eliminare { $count } segnalibro selezionato? Le cartelle vengono rimosse con il loro contenuto.
       *[other] Eliminare { $count } segnalibri selezionati? Le cartelle vengono rimosse con il loro contenuto.
    }
weavero-bm-link-dialog-text = Testo
weavero-bm-link-dialog-apply = Applica
weavero-bm-hover-kind = { $kind ->
        [location] Posizione
        [text] Testo selezionato
        [collection] Collezione
        [library] Biblioteca
        [search] Ricerca salvata
        [missing] Elemento (non trovato)
        [session] Sessione
       *[item] Elemento
    }
weavero-bm-hover-page = Pagina { $page }
weavero-bm-hover-source = in: { $title }
weavero-bm-hover-expand = { $state ->
        [expanded] Comprimi ▴
       *[collapsed] Espandi ▾
    }
weavero-bm-hover-meta = { $what ->
        [default] Predefinito: { $value }
        [created] Creato: { $value }
       *[bookmarked] Aggiunto ai segnalibri: { $value }
    }
weavero-bm-note-pinned-page = Segnalibro fissato a pagina { $page }. Trascina la puntina per regolarlo.
weavero-bm-note-pinned = Segnalibro fissato. Trascina la puntina per regolarlo.
weavero-bm-note-added-pin = Segnalibro aggiunto. Trascina la puntina per regolarlo.
weavero-bm-note-added-selection = Segnalibro aggiunto dalla selezione.
weavero-bm-note-text-not-located = Impossibile trovare il testo del segnalibro.
weavero-bm-note-no-text-stayed = Nessun testo lì — il segnalibro è rimasto al suo posto.
weavero-bm-note-copy-nothing = Nulla da copiare — nessuna area di selezione sul segnalibro.
weavero-bm-note-copied-outline = { $count ->
        [one] Copiato { $count } segnalibro nell’indice.
       *[other] Copiati { $count } segnalibri nell’indice.
    }
weavero-menu-bm-add-bookmark-more =
    .label = Aggiungi segnalibro…
weavero-menu-bm-add-library-bookmark =
    .label = Aggiungi segnalibro della biblioteca…
weavero-menu-bm-thumb-add-pages =
    .label = { $count ->
        [one] Aggiungi questa pagina ai segnalibri
       *[other] Aggiungi queste { $count } pagine ai segnalibri
    }

# ---- Reader panels, shared words (reader-panels.ts) ----
weavero-rpanel-selection-default = Selezione
weavero-rpanel-pinned-spot = Punto fissato
weavero-rpanel-anchor = { $anchor ->
        [point] Punto fissato
        [bottom] Fine pagina
       *[top] Inizio pagina
    }
weavero-rpanel-page-short = p. { $page }
weavero-rpanel-pin-drag-tip = Trascina per spostare
weavero-rpanel-page-numbers = Numeri di pagina
weavero-rpanel-page-numbers-show = Mostra
weavero-rpanel-page-numbers-hide = Nascondi
weavero-rpanel-sort-by = Ordina per
weavero-rpanel-filter-clear = Cancella
    .title = Cancella tutti i filtri (questa finestra resta aperta)
    .aria-label = Cancella tutti i filtri
weavero-rpanel-filter-clear-close = Cancella e chiudi
weavero-rpanel-note-select-text = Seleziona del testo nel documento (Esc per annullare).
weavero-rpanel-note-cancelled = Annullato.
weavero-rpanel-note-drop-pin = Spostati su un punto e clicca per fissare la puntina (Esc per annullare).
weavero-rpanel-note-pin-cancelled = Puntina annullata.
weavero-rpanel-note-no-text = Nessun testo in quel punto.
weavero-rpanel-note-no-position = Impossibile leggere quella posizione.
weavero-rpanel-note-rm-jump = Disattiva la Modalità lettura per saltare a questo punto.
weavero-rpanel-ann-kind = { $type ->
        [highlight] Evidenziatura
        [underline] Sottolineatura
        [note] Nota
        [text] Annotazione: testo
        [image] Annotazione: immagine
        [ink] Annotazione: scrittura a mano libera
       *[other] Annotazione
    }
weavero-rpanel-dialog-name = Nome
weavero-rpanel-dialog-reset-name = Ripristina
weavero-rpanel-dialog-position = Posizione
weavero-rpanel-dialog-ok = OK
weavero-rpanel-dialog-page = { $count ->
        [0] Pagina
       *[other] Pagina (1–{ $max })
    }
weavero-rpanel-dialog-default-name = Nome predefinito: { $name }
weavero-rpanel-layout-sidebar =
    .label = Barra laterale
weavero-rpanel-layout-outline =
    .label = Riquadro dell’indice
weavero-rpanel-layout-context-pane =
    .label = Riquadro contestuale
weavero-rpanel-layout-selector =
    .label = Selettore di colori e tag
weavero-rpanel-layout-menu =
    .label = Layout
weavero-rpanel-selector-handle-tip = { $state ->
        [folded-marked] Mostra il selettore di colori e tag (è attiva una selezione: filtra il riquadro e il documento)
        [folded-out] Mostra il selettore di colori e tag (qualcosa è escluso: nascosto nel riquadro e nel documento)
        [folded-both] Mostra il selettore di colori e tag (è attiva una selezione e qualcosa è escluso: filtrano il riquadro e il documento)
        [folded] Mostra il selettore di colori e tag
       *[open] Nascondi il selettore di colori e tag
    }
weavero-annstrip-out = escluso
weavero-annstrip-out-tip = { $name }: escluso, nascosto nel riquadro e nel documento · clic: mostra di nuovo
weavero-annstrip-hint = Clic: mostra solo questo · Alt+clic: escludi
weavero-annstrip-menu-exclude = { $kind ->
        [colors] Escludi colore
        [tags] Escludi tag
       *[authors] Escludi persona
    }
weavero-annstrip-menu-clear = Cancella esclusioni
weavero-rpanel-thumb-copy-links =
    .label = { $count ->
        [one] Copia link a questa pagina
       *[other] Copia i link a { $count } pagine
    }

# ---- Annotations pane: sort and dates (reader-panels.ts) ----
weavero-rpanel-ann-title = Annotazioni
weavero-rpanel-ann-sort-tip = Ordinamento delle annotazioni
weavero-rpanel-ann-sort-direction = Inverti la direzione dell’ordinamento
weavero-rpanel-ann-sort-field = { $field ->
        [position] Posizione
        [dateAdded] Data inserimento
        [dateModified] Data ultima modifica
        [manual] Manuale
       *[other] { $field }
    }
weavero-rpanel-ann-sort-manual-row = Manuale (trascina per riordinare)
weavero-rpanel-ann-show-on-cards = Mostra sulle annotazioni
weavero-rpanel-ann-date-added = Aggiunta: { $date }
weavero-rpanel-ann-date-modified = Modificata: { $date }
weavero-rpanel-ann-date-added-full = Data inserimento: { $date }
weavero-rpanel-ann-date-modified-full = Data ultima modifica: { $date }

# ---- Annotation filters: the reader's funnel and the annotations pane's (reader-panels.ts) ----
weavero-annfilter-toolbar-tip = Filtra le annotazioni
weavero-annfilter-popup-title = { $kind ->
        [list] Filtra il riquadro delle annotazioni
       *[reader] Filtra le annotazioni
    }
weavero-annfilter-empty = Nessuna annotazione in questo documento.
weavero-annfilter-pane-tip-head = Filtra il riquadro delle annotazioni (il documento mantiene ogni annotazione)
weavero-annfilter-pane-tip-state = { $state ->
        [departs] { $hidden ->
            [0] Questo documento si discosta dal predefinito — tutte le annotazioni sono mostrate
            [one] Questo documento si discosta dal predefinito — qui nasconde { $hidden } annotazione
           *[other] Questo documento si discosta dal predefinito — qui nasconde { $hidden } annotazioni
        }
       *[default] { $hidden ->
            [0] Segue il predefinito — tutte le annotazioni sono mostrate
            [one] Segue il predefinito — qui nasconde { $hidden } annotazione
           *[other] Segue il predefinito — qui nasconde { $hidden } annotazioni
        }
    }
weavero-annfilter-clear-all = Cancella tutto
    .title = Mostra ogni annotazione in questo documento. È una scelta di questo documento: il predefinito resta com’è; Ripristina torna a seguirlo.
weavero-annfilter-reset = Ripristina
    .title = Torna al predefinito
weavero-annfilter-back-close = Torna al predefinito e chiudi
weavero-annfilter-count = { $hidden ->
        [0] Tutte le annotazioni sono mostrate
       *[other] { $hidden } di { $total } nascoste dal riquadro
    }
    .title = Il documento conserva ancora ogni annotazione; viene filtrato solo questo riquadro.
weavero-annfilter-scope = { $scope ->
        [document] Solo questo documento
       *[default] Predefinito per tutti i documenti
    }
    .title = { $scope ->
        [document] Questo documento ha un proprio filtro; gli altri documenti seguono il predefinito.
       *[default] Questo filtro è il predefinito da cui parte ogni documento.
    }
weavero-annfilter-default-note = { $all ->
        [yes] { $hidden ->
            [0] Predefinito: tutto · qui non nasconde nulla
           *[other] Predefinito: tutto · qui ne nasconde { $hidden }
        }
       *[no] { $hidden ->
            [0] Predefinito: { $parts } · qui non nasconde nulla
           *[other] Predefinito: { $parts } · qui ne nasconde { $hidden }
        }
    }
weavero-annfilter-default-note-tip = Il filtro predefinito, che questo documento non usa:
weavero-annfilter-default-shows-everything = (mostra tutto)
weavero-annfilter-default-note-reset = Ripristina lo applica qui.
weavero-annfilter-use-default = Usa come predefinito
    .title =
        Rendi questo filtro, esattamente com’è, il predefinito per ogni documento
        Alt+clic per AGGIUNGERE i suoi chip al predefinito esistente invece di sostituirlo
weavero-annfilter-clear-default = Cancella il predefinito
    .title = Mostra di nuovo ogni annotazione in ogni documento (cancella il predefinito, non questo documento)
weavero-annfilter-part-of-default = Parte del filtro predefinito
weavero-annfilter-desc-not = non { $name }
weavero-annfilter-desc-person = { $who ->
        [added] aggiunta da { $name }
       *[modified] modificata da { $name }
    }
weavero-annfilter-flag = { $flag ->
        [comment] { $has ->
            [yes] Ha un commento
           *[no] Nessun commento
        }
        [tag] { $has ->
            [yes] Ha tag
           *[no] Nessun tag
        }
        [related] { $has ->
            [yes] Ha correlazioni
           *[no] Nessuna correlazione
        }
        [link] { $has ->
            [yes] Ha link esterni
           *[no] Nessun link esterno
        }
        [itemLinks] { $has ->
            [yes] Ha link a elementi
           *[no] Nessun link a elementi
        }
       *[backlinks] { $has ->
            [yes] Ha link in entrata
           *[no] Nessun link in entrata
        }
    }
weavero-annfilter-unit-short = { $unit ->
        [m] min
        [h] h
        [y] a
       *[d] g
    }
weavero-annfilter-desc-date-last = { $field ->
        [added] { $neg ->
            [yes] Aggiunta: non negli ultimi { $count } { weavero-annfilter-unit-short }
           *[no] Aggiunta: ultimi { $count } { weavero-annfilter-unit-short }
        }
       *[modified] { $neg ->
            [yes] Modificata: non negli ultimi { $count } { weavero-annfilter-unit-short }
           *[no] Modificata: ultimi { $count } { weavero-annfilter-unit-short }
        }
    }
weavero-annfilter-desc-date-range = { $field ->
        [added] { $neg ->
            [yes] Aggiunta: non dal { $from } al { $to }
           *[no] Aggiunta: dal { $from } al { $to }
        }
       *[modified] { $neg ->
            [yes] Modificata: non dal { $from } al { $to }
           *[no] Modificata: dal { $from } al { $to }
        }
    }
weavero-annfilter-chip-tip = { $name }
weavero-annfilter-color-black = Nero
weavero-annfilter-tag-tip = Tag: { $tag }
weavero-annfilter-tile-tip = { $tile ->
        [comment] Ha un commento — annotazioni con un testo di commento non vuoto.
        [tag] Ha tag — annotazioni con almeno un tag.
        [related] Ha correlazioni — annotazioni con almeno un elemento correlato.
        [link] Ha link esterni — annotazioni il cui commento contiene un link che esce da Zotero (https://, mailto:, link ad app); un link zotero:// appartiene a Ha link a elementi.
        [itemLinks] Ha link a elementi — annotazioni il cui commento rimanda a un altro elemento di Zotero.
       *[backlinks] Ha link in entrata — annotazioni a cui rimanda un altro commento o un’altra nota.
    }
weavero-annfilter-head = { $head ->
        [addedBy] Aggiunta da
        [modifiedBy] Modificata da
       *[date] Data
    }
weavero-annfilter-person-tip = { $who ->
        [added] Aggiunta da { $name }
       *[modified] Modificata da { $name }
    }
weavero-annfilter-date-field = { $field ->
        [added] Aggiunta
       *[modified] Modificata
    }
weavero-annfilter-unit = { $unit ->
        [m] minuti
        [h] ore
        [y] anni
       *[d] giorni
    }
weavero-annfilter-date-last = Ultimi
weavero-annfilter-date-last-tip = { $field ->
        [added] Aggiunta negli ultimi N { weavero-annfilter-unit }
       *[modified] Modificata negli ultimi N { weavero-annfilter-unit }
    }
weavero-annfilter-date-window-aria = { $field ->
        [added] Ampiezza dell’intervallo di aggiunta
       *[modified] Ampiezza dell’intervallo di modifica
    }
weavero-annfilter-unit-tip = Unità dell’intervallo
weavero-annfilter-date-custom = Personalizzato
weavero-annfilter-date-custom-tip = { $field ->
        [added] Intervallo personalizzato della data di aggiunta
       *[modified] Intervallo personalizzato della data di modifica
    }
weavero-annfilter-bound = { $bound ->
        [from] dal
       *[to] al
    }
weavero-annfilter-range-aria = { $field ->
        [added] { $bound ->
            [from] Intervallo di aggiunta, dal
           *[to] Intervallo di aggiunta, al
        }
       *[modified] { $bound ->
            [from] Intervallo di modifica, dal
           *[to] Intervallo di modifica, al
        }
    }
weavero-annfilter-cal-head = { $field ->
        [added] { $bound ->
            [from] Aggiunta — dal
           *[to] Aggiunta — al
        }
       *[modified] { $bound ->
            [from] Modificata — dal
           *[to] Modificata — al
        }
    }
weavero-annfilter-bound-invalid = { $bound ->
        [from] Non applicata — successiva alla data “al”
       *[to] Non applicata — precedente alla data “dal”
    }
weavero-annfilter-bound-applied = { $bound ->
        [from] Filtro dal { $date }
       *[to] Filtro al { $date }
    }
weavero-annfilter-bound-clear = { $bound ->
        [from] Cancella “dal”
       *[to] Cancella “al”
    }
weavero-annfilter-cal-conflict = Sarebbe in conflitto con l’altro estremo
weavero-annfilter-hide-reader = Nascondi le annotazioni nel lettore
    .title = Nasconde i segni delle annotazioni nella vista del documento (la lista della barra laterale non cambia).

# ---- Outline: the reader's Outline pane (reader-panels.ts) ----
weavero-outline-title = Indice
weavero-outline-entry-tip = Indice (Weavero)
weavero-outline-add-tip = Aggiungi una nuova voce all’indice
weavero-outline-source = { $source ->
        [embedded] Incorporato
        [weavero] Modificato
        [zotero] Zotero
        [none] Nessuno
        [readingMode] Modalità lettura
       *[extracted] Estratto
    }
weavero-outline-source-head = { $switch ->
        [yes] Origine dell’indice (clic per cambiarla):
        [menu] Origine dell’indice (clic per aprire il menu):
       *[no] Origine dell’indice:
    }
weavero-outline-source-meaning = { $source ->
        [embedded] l’indice salvato nel file del documento
        [weavero] la tua copia modificata di questo indice
        [zotero] l’indice estratto da Zotero stesso, senza modifiche
        [zoteroSame] l’indice estratto da Zotero stesso, senza modifiche — l’estrazione di Weavero è identica per questo PDF
        [embeddedSame] l’indice salvato nel file del documento — l’estrazione di Weavero è identica per questo PDF
        [embeddedFirst] l’indice salvato nel file del documento — mostrato per primo: l’estrazione di Weavero non vi corrisponde
        [none] nessun indice trovato in questo documento
        [readingMode] i titoli del testo della Modalità lettura (solo in Modalità lettura)
       *[extracted] l’indice di Weavero, costruito dai dati di struttura di Zotero per questo PDF
    }
weavero-outline-source-line = { $current ->
        [yes] ✓ { $label }: { $meaning }
       *[no] { $label }: { $meaning }
    }
weavero-outline-source-actions-hint = { $can ->
        [export] Clic destro per esportare un PDF con questo indice.
        [both] Clic destro per esportare un PDF con questo indice o per eliminare l’indice modificato.
       *[delete] Clic destro per eliminare l’indice modificato.
    }
weavero-outline-pdf-ask-title = Esporta un PDF con questo indice
weavero-outline-pdf-ask-new-file = Weavero scrive un nuovo PDF nella cartella che scegli. Il PDF in Zotero non viene modificato.
weavero-outline-pdf-ask-entries = { $count ->
        [one] L’indice ha { $count } voce.
       *[other] L’indice ha { $count } voci.
    }
weavero-outline-pdf-ask-no-place = { $count ->
        [one] { $count } voce non ha una posizione nel PDF: viene esportata senza collegamento.
       *[other] { $count } voci non hanno una posizione nel PDF: vengono esportate senza collegamento.
    }
weavero-outline-pdf-ask-past-end = { $count ->
        [one] { $count } voce punta a una pagina che questo PDF non ha: porta all’ultima pagina.
       *[other] { $count } voci puntano a pagine che questo PDF non ha: portano all’ultima pagina.
    }
weavero-outline-pdf-ask-replaces = Questo PDF ha già un indice proprio. Nel nuovo PDF viene sostituito da questo indice.
weavero-outline-pdf-ask-names = Le annotazioni di una biblioteca di gruppo riportano i nomi dei membri che le hanno fatte.
weavero-outline-pdf-ask-annotations = Includi le annotazioni di Zotero ({ $count })
weavero-outline-pdf-ask-ok = Scegli la posizione…
weavero-outline-pdf-untitled = Senza titolo
weavero-outline-pdf-working = Esportazione del PDF…
weavero-outline-pdf-done = Esportato: { $name }
weavero-outline-pdf-refused = Non è possibile aggiungere un indice a questo PDF in modo sicuro.
weavero-outline-pdf-reason = { $why ->
        [encrypted] È cifrato: è protetto da una password o da restrizioni.
        [signed] È firmato digitalmente. Dopo qualsiasi aggiunta, i lettori di PDF potrebbero segnalare che è stato modificato dopo la firma.
        [certified] È certificato dal suo autore, che ha limitato le modifiche consentite.
        [xfa] È un modulo XFA, le cui pagine non sono salvate come negli altri PDF.
        [damaged] La sua struttura è danneggiata. I lettori di PDF possono aprirlo solo tirando a indovinare, e ognuno può farlo in modo diverso.
        [not-pdf] Il file non è un PDF, oppure manca la parte finale.
        [too-large] È troppo grande, o costruito in modo tale che alcuni lettori di PDF non potrebbero aprire il nuovo file.
        [missing] Il suo file non è su questo computer.
       *[unsupported] Usa una funzione PDF che Weavero non supporta ancora.
    }
weavero-outline-pdf-failed = Non è stato possibile esportare il PDF.
weavero-outline-pdf-not-written = { $why ->
        [full] Non c’è abbastanza spazio libero su questo disco.
        [access] Weavero non ha il permesso di scrivere in questa cartella.
       *[busy] Non è stato possibile sostituire «{ $name }». Potrebbe essere aperto in un altro programma.
    }
weavero-outline-pdf-unchanged = Nessun PDF è stato esportato e il PDF originale è invariato.
weavero-outline-pdf-place = { $why ->
        [original] Questo è il PDF originale. Weavero non lo sovrascrive mai.
        [linked] Questo file è collegato in Zotero. Weavero non lo sovrascrive mai.
        [linked-folder] Questa cartella si trova nella cartella principale dei tuoi file collegati, dove Weavero non scrive nulla.
        [zotero-folder] Questa cartella si trova nella cartella dati di Zotero, dove Weavero non scrive nulla.
        [unsure] Weavero non ha potuto verificare se questo file è collegato in Zotero, quindi non lo sovrascrive.
       *[exists] Lì c’è già un file di nome «{ $name }».
    }
weavero-outline-pdf-place-again = Scegli un’altra posizione o un altro nome. Non è stato scritto nulla.
weavero-outline-references = Bibliografia
weavero-outline-empty = { $state ->
        [curated] Il tuo indice è vuoto.
        [extracting] Estrazione dell’indice…
       *[none] Nessun indice per questo documento.
    }
weavero-outline-empty-hint = Seleziona del testo nel documento, poi clic destro → { weavero-menu-reader-add-selection-outline.label }.
weavero-outline-create-button = Crea un indice
    .title = Avvia un indice modificabile per questo documento
weavero-outline-search-no-match = Nessuna voce dell’indice corrisponde alla ricerca.

weavero-olv-views = Viste dell’indice
weavero-olv-view = { $kind ->
    [figure] Figure
    [table] Tabelle
    [equation] Equazioni
   *[section] Sezioni
 }
weavero-olv-view-tip = { $kind ->
    [figure] Figure ({ $count })
    [table] Tabelle ({ $count })
    [equation] Equazioni ({ $count })
   *[section] Sezioni ({ $count })
 }
weavero-olv-tile-hint = { $state ->
    [on] Questi sono mostrati · clicca di nuovo: toglili
   *[off] Clic: mostra anche questi · Alt+clic: nascondi questi
 }
weavero-olv-view-none = { $kind ->
    [figure] Nessuna figura trovata in questo documento
    [table] Nessuna tabella trovata in questo documento
    [equation] Nessuna equazione numerata trovata in questo documento
   *[section] Nessuna sezione trovata in questo documento
 }
weavero-olv-no-match = { $kind ->
    [figure] Nessuna figura corrisponde alla ricerca.
    [table] Nessuna tabella corrisponde alla ricerca.
    [several] Nulla corrisponde alla ricerca.
   *[equation] Nessuna equazione corrisponde alla ricerca.
 }
weavero-menu-olv-copy-caption =
    .label = Copia didascalia
weavero-menu-olv-mentions = Menzioni trovate nel testo
weavero-olv-mentions-tip = Menzioni trovate nel testo
weavero-olv-mentions-head = Menzioni · { $count }
weavero-olv-came = Torna al punto di partenza
weavero-olv-pages = { $count ->
    [1] p. { $pages }
   *[other] pp. { $pages }
 }
weavero-looks-layers = Segni, link e colori nel PDF
weavero-looks-layers-tip = I segni a margine, i link che Weavero aggiunge sulle parole, i colori e i simboli delle annotazioni. I link che vengono con Riferimenti bibliografici restano.
weavero-looks-colors = Colori di sezioni, figure, tabelle ed equazioni
weavero-looks-colors-tip = I colori delle parole che nominano una sezione, una figura, una tabella o un’equazione
weavero-looks-previews = Anteprime al passaggio del mouse
weavero-looks-previews-tip = Zotero apre questi popup quando si punta una citazione, una figura, un’equazione o un link. Weavero aggiunge figure ed equazioni intere, la voce citata evidenziata e le schede dei riferimenti. Disattivato, non si apre nessun popup
weavero-looks-own = Aggiunto da Weavero
weavero-looks-zotero = Integrato in Zotero, arricchito da Weavero
weavero-olv-caption-more = { $state ->
    [less] Mostra meno
   *[more] Mostra di più
 }
weavero-olv-source-tip = { $to ->
    [paper] Apri l’articolo citato
    [library] Mostra l’articolo citato nella biblioteca
   *[entry] Mostra nell’elenco dei riferimenti
 }
weavero-olv-modes = Visualizzazione dell’indice
weavero-olv-mode-tip = { $mode ->
    [graph] Vista grafica
   *[text] Vista testo
 }
weavero-olv-mode-none = Nessuna figura, tabella o equazione numerata trovata in questo documento
weavero-olv-size-tip = { $platform ->
    [mac] ⌘
   *[other] Ctrl
 }+rotella cambia la dimensione delle figure
weavero-olv-all-hidden = Tutto è nascosto.
weavero-olv-show-all = Mostra tutto
weavero-outline-row-tip = Doppio clic per rinominare, clic destro per altre opzioni
weavero-outline-kind-box-tip = Barra laterale / riquadro
weavero-outline-pin-title = Puntina a pagina { $page }
weavero-outline-entries-tree = Albero delle voci
weavero-outline-hint-dblclick = Doppio clic, { $key }
weavero-outline-text-size = Dimensione del testo
weavero-outline-size = { $size ->
        [zotero] Indice di Zotero
        [itemPane] Riquadro degli elementi di Zotero
       *[fixed] Fissa
    }
weavero-outline-size-label = { $size ->
        [zotero] Indice di Zotero, { $px } px
       *[itemPane] Riquadro degli elementi di Zotero, { $px } px
    }
weavero-outline-reset-original-tip = { $exact ->
        [yes] Nome e area tornano all’originale: “{ $name }”.
       *[no] Il nome torna a “{ $name }”; l’area viene rilevata di nuovo da quel nome.
    }
weavero-outline-revert-question = Eliminare l’indice modificato di questo documento?
weavero-outline-revert-detail = { $accel ->
        [none] Il tuo indice modificato ({ $what }) viene eliminato; Annulla in questa scheda lo riporta. L’indice proprio del documento non cambia.
       *[other] Il tuo indice modificato ({ $what }) viene eliminato; Annulla ({ $accel }) in questa scheda lo riporta. L’indice proprio del documento non cambia.
    }
weavero-outline-revert-count = { $what ->
        [renamed] { $count } rinominate
        [added] { $count } aggiunte da te
       *[entries] { $count } voci
    }
weavero-outline-prompt-new-title = Titolo della nuova voce dell’indice:
weavero-outline-edit-position-title = Modifica la posizione
weavero-outline-region-save-text = Salva area e testo
weavero-outline-region-save = Salva area
weavero-outline-note-region-editor = { $what ->
        [label] Trascina le maniglie per rimodellare l’area — { weavero-outline-region-save-text } ricarica anche l’etichetta; { weavero-outline-region-save } la mantiene. (Invio = { weavero-outline-region-save-text }, Esc = annulla.)
       *[title] Trascina le maniglie per rimodellare l’area — { weavero-outline-region-save-text } ricarica anche il titolo; { weavero-outline-region-save } lo mantiene. (Invio = { weavero-outline-region-save-text }, Esc = annulla.)
    }
weavero-outline-note-added-selection = Aggiunta “{ $title }” dalla selezione.
weavero-outline-note-added-selection-text = Aggiunta “{ $title }” dalla selezione ({ $text }).
weavero-outline-note-added-selection-plain = Aggiunta “{ $title }” dalla selezione.
weavero-outline-note-added-anchor = { $anchor ->
        [bottom] Aggiunta “{ $title }” → fine di pagina { $page }.
       *[top] Aggiunta “{ $title }” → inizio di pagina { $page }.
    }
weavero-outline-note-position = { $anchor ->
        [bottom] Posizione: fine di pagina { $page }.
       *[top] Posizione: inizio di pagina { $page }.
    }
weavero-outline-note-pinned = Fissata. Scrivi il suo titolo (Invio per mantenerlo); trascina la puntina per regolarla.
weavero-outline-note-target-pinned-page = Destinazione fissata a pagina { $page }. Trascina la puntina per regolarla.
weavero-outline-note-target-pinned = Destinazione fissata. Trascina la puntina per regolarla.
weavero-outline-note-pin-saved = Posizione della puntina salvata.
weavero-outline-note-target-selection = Destinazione impostata dalla selezione.
weavero-outline-note-no-pin-rm = Non si possono mettere puntine in Modalità lettura.
weavero-outline-note-anchor-pdf-only = Gli ancoraggi di pagina sono solo per i PDF.
weavero-outline-note-pin-gone = La destinazione di questa puntina non è più nel documento — la pagina è stata resa in modo diverso. Trascina una nuova puntina per ancorarla di nuovo.
weavero-outline-note-entry-gone = La destinazione di questa voce non è più nel documento.
weavero-outline-note-outline-changed = L’indice è appena cambiato: nulla è stato modificato.
weavero-outline-note-rm-not-found = Impossibile trovare questa voce nel testo della Modalità lettura.
weavero-outline-note-rm-not-ready = La vista della Modalità lettura non è pronta.
weavero-outline-note-rm-unmapped = Impossibile ricondurre quella selezione al documento.
weavero-outline-note-text-not-found-doc = Impossibile trovare quel testo nel documento — l’area non è cambiata.
weavero-outline-note-text-not-found-page = Impossibile trovare quel testo sulla pagina — l’area non è cambiata.
weavero-outline-note-no-anchor = Impossibile ancorarsi a quel testo.
weavero-outline-note-open-pdf-view = Apri la vista PDF per modificare l’area.
weavero-outline-note-no-selectable-text = Questa pagina non ha testo selezionabile a cui agganciarsi.
weavero-outline-note-title-updated = Titolo aggiornato. Per spostare l’evidenziazione di conseguenza, clic destro → { weavero-menu-outline-redetect-region.label }.
weavero-outline-note-spacing-cleaned = { $count ->
        [one] Spaziatura corretta in { $count } titolo.
       *[other] Spaziatura corretta in { $count } titoli.
    }
weavero-outline-note-spacing-unchanged = Nulla è cambiato — se un titolo è già corretto, usa “{ weavero-menu-outline-spacing-correct.label }” per ignorare la proposta.
weavero-outline-key-action = { $action ->
        [selection] Aggiungi il testo selezionato all’indice
        [pin] Fissa un punto nell’indice
        [anchorTop] Aggiungi l’inizio della pagina all’indice
       *[anchorBottom] Aggiungi la fine della pagina all’indice
    }
weavero-outline-key-space = Spazio
weavero-outline-key-owner = { $owner ->
        [hand] lo strumento Mano del lettore (e l’evidenziazione di Leggi ad alta voce)
        [select] lo strumento Seleziona del lettore
        [read-aloud] Leggi ad alta voce (sottolineatura)
        [next-page] pagina successiva
        [previous-page] pagina precedente
        [rotate] ruota le pagine
        [pdf-sidebar] la barra laterale del PDF
        [colors] i colori delle annotazioni
        [navigation] la lettura e la navigazione nel lettore
        [text-selection] la selezione del testo nel lettore
        [annotation-tools] gli strumenti di annotazione del lettore
        [back-forward] Indietro / Avanti nel lettore
        [redo] Ripeti
        [find-previous] Trova precedente
        [reopen-tab] Riapri la scheda chiusa
        [select-all] Seleziona tutto
        [undo] Annulla
        [find] Trova
        [find-next] Trova successivo
        [print] Stampa
        [copy] Copia
        [cut] Taglia
        [paste] Incolla
        [close-tab] Chiudi scheda
        [new-main-window] Nuova finestra principale
        [zoom-in] Zoom avanti
        [zoom-out] Zoom indietro
        [reset-zoom] Ripristina zoom
        [back] Indietro
        [forward] Avanti
        [next-tab] la scheda successiva
        [switch-tabs] il cambio di scheda
       *[menu] una scorciatoia di un menu di Zotero
    }
weavero-outline-key-owner-zotero = la scorciatoia “{ $command }” di Zotero (Impostazioni → Avanzate → Tasti di scelta rapida)
weavero-outline-key-owner-menu-item = la voce di menu “{ $label }”
weavero-outline-key-owner-action = “{ $label }”

# ---- Undo: steps and the History menu (bookmarks.ts, reader-panels.ts) ----
weavero-undo-outline-entries = { $action ->
        [add] { $count ->
            [one] Aggiungi voce dell’indice
           *[other] Aggiungi { $count } voci dell’indice
        }
        [delete] { $count ->
            [one] Elimina voce dell’indice
           *[other] Elimina { $count } voci dell’indice
        }
        [rename] { $count ->
            [one] Rinomina voce dell’indice
           *[other] Rinomina { $count } voci dell’indice
        }
        [move] { $count ->
            [one] Sposta voce dell’indice
           *[other] Sposta { $count } voci dell’indice
        }
       *[edit] { $count ->
            [one] Modifica voce dell’indice
           *[other] Modifica { $count } voci dell’indice
        }
    }
weavero-undo-outline-mixed = Modifica l’indice
weavero-undo-refs-choose = Scegli l’elemento del riferimento
weavero-undo-refs-decide = Lascia decidere a Weavero
weavero-undo-outline-create = Crea indice modificato
weavero-undo-outline-remove = Elimina l’indice modificato
weavero-undo-bm-bookmarks = { $action ->
        [add] { $count ->
            [one] Aggiungi segnalibro
           *[other] Aggiungi { $count } segnalibri
        }
        [delete] { $count ->
            [one] Elimina segnalibro
           *[other] Elimina { $count } segnalibri
        }
        [rename] { $count ->
            [one] Rinomina segnalibro
           *[other] Rinomina { $count } segnalibri
        }
        [move] { $count ->
            [one] Sposta segnalibro
           *[other] Sposta { $count } segnalibri
        }
       *[edit] { $count ->
            [one] Modifica segnalibro
           *[other] Modifica { $count } segnalibri
        }
    }
weavero-undo-bm-folders = { $action ->
        [add] { $count ->
            [one] Aggiungi cartella
           *[other] Aggiungi { $count } cartelle
        }
        [delete] { $count ->
            [one] Elimina cartella
           *[other] Elimina { $count } cartelle
        }
        [rename] { $count ->
            [one] Rinomina cartella
           *[other] Rinomina { $count } cartelle
        }
        [move] { $count ->
            [one] Sposta cartella
           *[other] Sposta { $count } cartelle
        }
       *[edit] { $count ->
            [one] Modifica cartella
           *[other] Modifica { $count } cartelle
        }
    }
weavero-undo-bm-mixed = Modifica i segnalibri
weavero-undo-ann-kind = { $type ->
        [highlight] { $count ->
            [one] evidenziatura
           *[other] evidenziature
        }
        [underline] { $count ->
            [one] sottolineatura
           *[other] sottolineature
        }
        [note] { $count ->
            [one] annotazione nota
           *[other] annotazioni nota
        }
        [text] { $count ->
            [one] annotazione di testo
           *[other] annotazioni di testo
        }
        [image] { $count ->
            [one] annotazione immagine
           *[other] annotazioni immagine
        }
        [ink] { $count ->
            [one] annotazione a mano libera
           *[other] annotazioni a mano libera
        }
       *[other] { $count ->
            [one] annotazione
           *[other] annotazioni
        }
    }
weavero-undo-ann-step = { $action ->
        [add] { $count ->
            [one] Aggiungi { weavero-undo-ann-kind }
           *[other] Aggiungi { $count } { weavero-undo-ann-kind }
        }
        [delete] { $count ->
            [one] Elimina { weavero-undo-ann-kind }
           *[other] Elimina { $count } { weavero-undo-ann-kind }
        }
        [convert] { $count ->
            [one] Converti { weavero-undo-ann-kind }
           *[other] Converti { $count } { weavero-undo-ann-kind }
        }
        [merge] { $count ->
            [one] Unisci { weavero-undo-ann-kind }
           *[other] Unisci { $count } { weavero-undo-ann-kind }
        }
        [move] { $count ->
            [one] Sposta { weavero-undo-ann-kind }
           *[other] Sposta { $count } { weavero-undo-ann-kind }
        }
        [resize] { $count ->
            [one] Ridimensiona { weavero-undo-ann-kind }
           *[other] Ridimensiona { $count } { weavero-undo-ann-kind }
        }
       *[edit] { $count ->
            [one] Modifica { weavero-undo-ann-kind }
           *[other] Modifica { $count } { weavero-undo-ann-kind }
        }
    }
weavero-undo-ann-field = { $field ->
        [comment] commento
        [tags] tag
        [text] testo
        [pageNumber] numero di pagina
        [fontSize] dimensione del font
       *[position] posizione
    }
weavero-undo-ann-edit-field = { $count ->
        [one] Modifica { weavero-undo-ann-field }: { weavero-undo-ann-kind }
       *[other] Modifica { weavero-undo-ann-field } di { $count } { weavero-undo-ann-kind }
    }
weavero-undo-ann-change-color = { $count ->
        [one] Cambia colore: { weavero-undo-ann-kind }
       *[other] Cambia il colore di { $count } { weavero-undo-ann-kind }
    }
weavero-undo-ann-change = Modifica di annotazione
weavero-undo-plain = { $dir ->
        [undo] Annulla
       *[redo] Ripeti
    }
weavero-undo-action = { $dir ->
        [undo] Annulla { $label }
       *[redo] Ripeti { $label }
    }
weavero-undo-button-tip =
    { $action } ({ $accel })
    Clic destro: cronologia
weavero-undo-elsewhere = { $place ->
        [paper] { $label } («{ $title }»)
        [paper-library] { $label } («{ $title }», { $library })
       *[library] { $label } ({ $library })
    }
weavero-undo-note-done = { $dir ->
        [undo] Annullato: { $label }
       *[redo] Ripetuto: { $label }
    }
weavero-undo-note-stopped = { $dir ->
        [undo] { $done ->
            [0] Interrotto: impossibile annullare { $label }
           *[other] Interrotto: impossibile annullare { $label } ({ $done } eseguiti)
        }
       *[redo] { $done ->
            [0] Interrotto: impossibile ripetere { $label }
           *[other] Interrotto: impossibile ripetere { $label } ({ $done } eseguiti)
        }
    }
weavero-undo-note-blocked = { $dir ->
        [undo] { $place ->
            [library] Non è ancora possibile annullare { $label }. Annulla prima { $later } nei segnalibri della biblioteca.
            [hidden] Non è ancora possibile annullare { $label }. Fai prima clic su Biblioteca in alto nella scheda Segnalibri, poi annulla lì { $later }.
            [off] Non è ancora possibile annullare { $label }. Attiva prima «Mostra la scheda dei segnalibri della biblioteca nel lettore» nelle impostazioni di Weavero, poi annulla { $later } nei segnalibri della biblioteca.
            [document] Non è ancora possibile annullare { $label }. Annulla prima { $later } nei segnalibri di questo documento.
            [other] Non è ancora possibile annullare { $label }. Annulla prima { $later } nei segnalibri di «{ $title }».
           *[none] Non è ancora possibile annullare { $label }. Annulla prima { $later }.
        }
       *[redo] { $place ->
            [library] Non è ancora possibile ripetere { $label }. Ripeti prima { $later } nei segnalibri della biblioteca.
            [hidden] Non è ancora possibile ripetere { $label }. Fai prima clic su Biblioteca in alto nella scheda Segnalibri, poi ripeti lì { $later }.
            [off] Non è ancora possibile ripetere { $label }. Attiva prima «Mostra la scheda dei segnalibri della biblioteca nel lettore» nelle impostazioni di Weavero, poi ripeti { $later } nei segnalibri della biblioteca.
            [document] Non è ancora possibile ripetere { $label }. Ripeti prima { $later } nei segnalibri di questo documento.
            [other] Non è ancora possibile ripetere { $label }. Ripeti prima { $later } nei segnalibri di «{ $title }».
           *[none] Non è ancora possibile ripetere { $label }. Ripeti prima { $later }.
        }
    }
weavero-undo-note-steps = { $dir ->
        [undo] Annullati: { $count } passaggi
       *[redo] Ripetuti: { $count } passaggi
    }
weavero-undo-history = Cronologia
weavero-undo-history-list = { $dir ->
        [undo] Passaggi da annullare
       *[redo] Passaggi da ripetere
    }
weavero-undo-stack = { $stack ->
        [zotero] Biblioteca
        [reader] Annotazioni
        [bookmarks-lib] Segnalibri (biblioteca)
        [bookmarks-doc] Segnalibri (questo documento)
        [refs] Riferimenti
       *[outline] Indice
    }
weavero-undo-ago = { $unit ->
        [now] adesso
        [min] { $count } min fa
        [h] { $count } h fa
       *[d] { $count } g fa
    }
weavero-undo-row-reach = { $dir ->
        [undo] { $count ->
            [0] Annulla questo passaggio
            [one] Annulla questo passaggio e { $count } altro che lo accompagna
           *[other] Annulla questo passaggio e i { $count } che lo accompagnano
        }
       *[redo] { $count ->
            [0] Ripeti questo passaggio
            [one] Ripeti questo passaggio e { $count } altro che lo accompagna
           *[other] Ripeti questo passaggio e i { $count } che lo accompagnano
        }
    }
weavero-undo-row-tip =
    { $stack } — { $reach }
    Ctrl+clic o la casella: selezionalo
weavero-undo-row-tip-plain =
    { $reach }
    Ctrl+clic o la casella: selezionalo
weavero-undo-row-dependent = { $kind ->
        [zotero] Zotero segue l’ordre dei suoi passaggi: prima quelli sopra
        [reader] { $count ->
            [one] Il passaggio sopra ha modificato la stessa annotazione
           *[other] I passaggi sopra hanno modificato le stesse annotazioni
        }
       *[other] { $count ->
            [one] Il passaggio sopra ha toccato le stesse voci
           *[other] I passaggi sopra hanno toccato le stesse voci
        }
    }
weavero-undo-tick-tip = { $state ->
        [auto] { $dir ->
            [undo] Richiesto dalla tua scelta: annullato insieme
           *[redo] Richiesto dalla tua scelta: ripetuto insieme
        }
        [on] Selezionato
       *[off] { $dir ->
            [undo] Seleziona per annullarlo insieme ad altri
           *[redo] Seleziona per ripeterlo insieme ad altri
        }
    }
weavero-undo-show-older = { $count ->
        [one] Mostra { $count } passaggio precedente
       *[other] Mostra { $count } passaggi precedenti
    }
weavero-undo-more = altri { $count }
weavero-undo-run-selected = { $dir ->
        [undo] Annulla { $count } selezionati
       *[redo] Ripeti { $count } selezionati
    }
weavero-undo-run-tip = { $dir ->
        [undo] Annulla ogni passaggio selezionato, in ordine
       *[redo] Ripeti ogni passaggio selezionato, in ordine
    }

# ---- Reader: comment popup, badges, standalone reader windows (reader.ts) ----
weavero-reader-copy-url = Copia
weavero-reader-copy-url-tip = Copia l’URL negli appunti
weavero-reader-comment-extra-links = Altri link nel commento:
weavero-reader-open-comment-tip = Apri il commento
weavero-reader-am-add-comment = Aggiungi un commento…
weavero-reader-move-to-tab-tip = Sposta questo lettore in una scheda della finestra principale di Zotero
weavero-reader-newtab = Nuova scheda
weavero-reader-newtab-tip = Nuova scheda — apri un elemento della biblioteca ({ $shortcut })
weavero-reader-tablist-settings = Impostazioni del menu delle schede
weavero-reader-tablist-filetype-tip = Filtra le schede per tipo di allegato. Clicca nel popup per filtrare, Alt+clic per escludere.
weavero-reader-window-minimize = Riduci a icona
weavero-reader-window-maximize = Ingrandisci
weavero-reader-window-restore = Ripristina
weavero-reader-window-close = Chiudi
weavero-reader-app-menu = Apri il menu dell’applicazione
weavero-reader-convert-last-main-window = Questa è l’ultima finestra principale. Apri prima un’altra finestra principale, poi converti questa.
weavero-reader-convert-no-documents = Nessuna scheda di documento da spostare — una finestra del lettore richiede almeno una scheda PDF, EPUB o pagina web salvata aperta.

# ---- Related items popup in the reader (reader.ts) ----
weavero-related-add-label = Aggiungi elemento correlato
weavero-related-add-tip = Aggiungi elemento correlato…
weavero-related-empty = Nessun elemento correlato.
weavero-related-remove = Rimuovi
weavero-related-different-libraries = Non puoi correlare elementi di biblioteche diverse.

# ---- Notes: note tabs in reader windows, link editor (reader.ts, note-editor.ts) ----
weavero-note-tab-fallback-title = Nota
weavero-note-link-edit-text = Testo
weavero-note-link-edit-text-locked = Il testo resta com’è: contiene più del testo semplice di un solo paragrafo (per esempio una citazione, un’immagine o un passo citato).
weavero-note-link-edit-url = URL
weavero-note-link-edit-apply = Applica
weavero-note-link-edit-not-written = Il link non è stato scritto: la nota potrebbe essere cambiata mentre questo pannello era aperto. Copia l’indirizzo, poi seleziona di nuovo il testo.

# ---- Note outline (note-nav.ts) ----
weavero-notenav-title = Indice
weavero-notenav-filter = Filtra i titoli
weavero-notenav-toggle = Mostra/nascondi l’indice
weavero-notenav-empty = Nessun titolo in questa nota.
weavero-notenav-no-match = Nessun titolo corrisponde alla ricerca.
weavero-notenav-heading-link-readonly = Questa nota è di sola lettura, quindi il suo titolo non può ricevere un ancoraggio per i link.
weavero-notenav-heading-link-failed = Impossibile copiare il link a questo titolo. Riprova tra un momento.
weavero-notenav-heading-missing = Il titolo a cui punta questo link non è più nella nota.

# ---- List All Tabs: libraries, filters, settings (tabs.ts) ----
weavero-tabs-tab-count = { $count ->
        [one] { $count } scheda
       *[other] { $count } schede
    }
weavero-tabs-annotation-count = { $count ->
        [one] { $count } annotazione
       *[other] { $count } annotazioni
    }
weavero-tabs-library-other = Altro
weavero-tabs-library-fallback = Biblioteca { $id }
weavero-tabs-library-unnamed = Biblioteca
weavero-tabs-library-tick = Clicca per filtrare su questa biblioteca, Alt+clic per escluderla. Clicca di nuovo per annullare.
weavero-tabs-filetype-button = Filtra le schede per tipo di allegato. Clicca nel popup per filtrare, Alt+clic per escludere.
weavero-tabs-settings-button = Impostazioni del menu delle schede
weavero-tabs-filter-clear = Cancella il filtro
weavero-tabs-filter-hint = Alt+clic per escludere
weavero-tabs-filter-clear-all = Cancella
    .title = Cancella tutti i filtri delle schede (questa finestra resta aperta)
    .aria-label = Cancella tutti i filtri delle schede
weavero-tabs-filter-clear-close = Cancella e chiudi
weavero-tabs-filetype-option = { $type } — clicca per includere.
weavero-tabs-filetype-note = Nota
weavero-tabs-library-chip = { $name } — clicca per mostrare solo questa biblioteca.
weavero-tabs-tag-chip = { $tag } ({ $count }) — clicca per mostrare solo le schede con questo tag.
weavero-tabs-tag-chip-colors = Colori, da sinistra a destra: { $libraries }
weavero-tabs-tag-field =
    .placeholder = Filtra i tag
weavero-tabs-settings-sort-by-library = Ordina le schede per biblioteca
weavero-tabs-settings-annotation-count = Mostra il numero di annotazioni
weavero-tabs-settings-search-all-sessions = Cerca in tutte le sessioni
weavero-tabs-settings-search-saved = Cerca nelle finestre e nei gruppi salvati
weavero-tabs-settings-filter-tab-bar = Filtra anche la barra delle schede

weavero-tabs-why-more = +{ $count }
weavero-tabs-why-listed-for = Mostrato per: { $labels }
weavero-tabs-why-separator = { ", " }
weavero-tabs-why-tag = il tag “{ $name }”
weavero-tabs-why-tag-parent = il tag “{ $name }” dell’elemento genitore
weavero-tabs-why-tag-both = il tag “{ $name }” (elemento ed elemento genitore)
weavero-tabs-why-creator = autore { $name }
weavero-tabs-why-year = anno { $year }
weavero-tabs-why-title = titolo “{ $text }”
weavero-tabs-count-filtered = { $shown } di { $total }

# ---- Windows: names, Manage Window, rename (tabs.ts, sessions.ts) ----
weavero-window-default-name = Finestra { $number }
weavero-window-reader-default-name = Finestra del lettore
weavero-window-reader-default-name-numbered = Finestra del lettore { $number }
weavero-window-anchor-name = { $name } (principale)
weavero-window-count = { $count ->
        [one] { $count } finestra
       *[other] { $count } finestre
    }
weavero-window-editor-title = Gestisci la finestra
weavero-window-editor-kind = { $kind ->
        [reader] Finestra del lettore
        [anchor] Finestra principale (prima)
       *[main] Finestra principale
    }
weavero-window-editor-active = Attiva
weavero-window-editor-name = Nome
weavero-window-editor-reset = Usa il nome predefinito ({ $name })
weavero-window-rename-title = Rinomina la finestra
weavero-window-rename-default-title = Rinomina
weavero-window-rename-ok = OK
weavero-window-save-no-tabs = Questa finestra non ha schede da salvare.
weavero-window-save-last-main = Questa è l’ultima finestra principale — apri prima un’altra finestra principale, poi salva questa.
weavero-window-save-no-documents = Questa finestra non ha schede di documenti da salvare.
weavero-window-move-no-tabs = Questa finestra non ha schede da spostare.
weavero-window-move-last-main = Questa è l’ultima finestra principale — non può essere spostata in un’altra sessione.
weavero-window-move-no-documents = Questa finestra non ha schede di documenti da spostare.
weavero-tab-move-session-last-window = Questa è l’unica finestra: la sua ultima scheda non può essere spostata in un’altra sessione.
weavero-tab-move-session-read-only = Impossibile scrivere il file delle sessioni di schede: non è stato spostato nulla.
weavero-sessions-unsaved = Weavero non è riuscito a leggere le tue sessioni di schede all’avvio di Zotero, quindi le modifiche fatte ora non vengono salvate e le schede chiuse cambiando sessione restano disponibili solo fino alla chiusura di Zotero. Il file è intatto. Riavvia Zotero per riprovare.
weavero-windows-unread = Weavero non è riuscito a leggere quali finestre erano aperte all’ultima chiusura di Zotero, quindi non sono state riaperte. Il loro elenco è conservato. Riavvia Zotero per riprovare.
weavero-windows-unsaved = Weavero non ha potuto salvare quali finestre e schede sono aperte: non è stato possibile scrivere il loro file. Finché resta così, il prossimo avvio di Zotero potrebbe non riaprirle tutte.
weavero-session-coming = Finestre e schede sono ancora in fase di ripristino. La sessione cambierà appena ci saranno tutte.
weavero-session-not-changed = La sessione non è stata cambiata: alcune finestre o schede sono ancora in fase di ripristino. Non è stato chiuso nulla. Riprova tra un momento.
weavero-session-not-recorded = La sessione non è stata cambiata: Weavero non ha potuto registrare tutte le schede aperte. Non è stato chiuso nulla. Riprova tra un momento.
weavero-session-not-whole = Non è stato possibile aprire completamente la sessione. Nulla di ciò che contiene è andato perso: Weavero la conserva così come era salvata. Aprila di nuovo per riprovare.
weavero-window-stays-open = Non è stato possibile chiudere questa finestra, quindi resta aperta. Le sue schede sono anche dove le hai spostate o salvate. Per chiuderla, riprova.
weavero-reader-doc-not-open = { $known ->
        [yes] Impossibile aprire «{ $title }» durante il ripristino delle finestre. Weavero lo conserva con la sua finestra e riproverà al prossimo ripristino di quella finestra.
       *[no] Impossibile aprire un documento durante il ripristino delle finestre. Weavero lo conserva con la sua finestra e riproverà al prossimo ripristino di quella finestra.
    }
weavero-reader-newtab-none = Niente che Zotero possa aprire in una scheda: { $titles }

# ---- Saved windows (tabs.ts) ----
weavero-savedwin-header = Finestre salvate
weavero-savedwin-reopen = Riapri questa finestra salvata
weavero-savedwin-remove-tab = Rimuovi questa scheda dalla finestra salvata
weavero-savedwin-default-name = { $kind ->
        [reader] Finestra del lettore
       *[main] Finestra
    }
weavero-savedwin-rename-title = Rinomina la finestra salvata
weavero-savedwin-tab-gone = { $named ->
        [yes] { $title } (non trovato)
       *[no] Documento non trovato
    }
weavero-savedwin-reopen-gone = Nessuno dei documenti di questa finestra salvata esiste più.
weavero-savedwin-reopen-notes-only = Questa finestra salvata contiene solo note — una finestra del lettore richiede almeno una scheda di documento.
weavero-savedwin-reopen-open = Ogni documento di questa finestra salvata è già aperto in una finestra propria. La finestra salvata resta nell’elenco.
weavero-savedwin-reopen-failed = Non è stato possibile aprire questa finestra salvata. Resta nell’elenco.
weavero-newreaderwin-nothing = Niente da aprire in una finestra del lettore: scegli almeno un elemento con un PDF, un EPUB o una pagina web salvata.

weavero-menu-view-recently-closed-windows =
    .label = Finestre chiuse di recente
weavero-recently-closed-header = Chiusi di recente
weavero-recently-closed-reopen = Riapri questa finestra o questo gruppo
weavero-menu-recently-closed-reopen-before-quit =
    .label = Riapri le { $count } finestre chiuse prima di uscire
weavero-menu-recently-closed-remove =
    .label = Rimuovi da Chiusi di recente
weavero-menu-recently-closed-clear =
    .label = Svuota Chiusi di recente

# ---- Tab sessions (sessions.ts) ----
weavero-session-default-name = Sessione { $date }
weavero-session-unnamed = Sessione
weavero-session-dot = S
weavero-session-current = Sessione corrente
weavero-session-current-tip = Clic destro per rinominare questa sessione
weavero-bm-session-switch-title = Cambia sessione
weavero-bm-session-switch-confirm = Passare a “{ $to }”? Le schede e le finestre aperte si chiudono; restano salvate in “{ $from }”.
weavero-bm-session-switch-button = Cambia
weavero-bm-session-current-tip = Sessione corrente
weavero-bm-session-off-tip = Le sessioni di schede sono disattivate
weavero-bm-session-unreadable = Non è stato possibile leggere le sessioni salvate; ora non si può cambiare sessione.
weavero-session-created = Creata: { $date }
weavero-session-last-used = Ultimo utilizzo: { $date }
weavero-session-header = Sessioni
weavero-session-sort-button = Ordina le sessioni
weavero-session-sort-direction = { $order } (clicca per invertire)
weavero-session-sort-order = { $order ->
        [oldest] Prima le meno recenti
        [newest] Prima le più recenti
        [az] Dalla A alla Z
        [za] Dalla Z alla A
        [leastRecent] Prima le usate meno di recente
        [mostRecent] Prima le usate più di recente
        [ascending] Crescente
       *[descending] Decrescente
    }
weavero-session-new = Nuova sessione
    .title = Apri uno spazio di lavoro nuovo e vuoto come nuova sessione (la sessione corrente resta salvata qui sotto)
weavero-session-row-current = Sessione corrente — si aggiorna da sola mentre apri e chiudi schede
weavero-session-row-switch = Passa a questa sessione
weavero-session-twisty = { $state ->
        [expanded] Comprimi
       *[collapsed] Mostra le schede
    }
weavero-session-untitled = Sessione senza titolo
weavero-session-date-line = { $sort ->
        [created] Creata { $date }
       *[lastUsed] Ultimo utilizzo { $date }
    }
weavero-session-tab-untitled = Senza titolo
weavero-session-auto-tag = automatica
weavero-session-rename-title = Rinomina la sessione
weavero-session-rename-label = Nome della sessione:
weavero-session-delete-title = Elimina la sessione
weavero-session-delete-confirm = { $saved ->
        [0] Eliminare la sessione salvata “{ $name }”?
        [one] Eliminare la sessione salvata “{ $name }”? La sua finestra salvata resta e viene mostrata con la sessione corrente.
       *[other] Eliminare la sessione salvata “{ $name }”? Le sue { $saved } finestre salvate restano e vengono mostrate con la sessione corrente.
    }
weavero-session-remove-window-confirm = { $count ->
        [one] Rimuovere questa finestra ({ $count } scheda) da “{ $name }”?
       *[other] Rimuovere questa finestra ({ $count } schede) da “{ $name }”?
    }

# ---- Tab groups (tab-groups.ts) ----
weavero-tabgroup-move-new-reader-window = Sposta in una nuova finestra del lettore
weavero-tabgroup-move-new-group-reader-window = Sposta in un nuovo gruppo in una nuova finestra del lettore
weavero-tabgroup-move-new-main-window = Sposta in una nuova finestra principale
weavero-tabgroup-move-new-group-main-window = Sposta in un nuovo gruppo in una nuova finestra principale
weavero-tabgroup-new-reader-window = Nuova finestra del lettore
weavero-tabgroup-new-main-window = Nuova finestra principale
weavero-tabgroup-unnamed-short = Gruppo
weavero-tabgroup-unnamed = Gruppo senza nome
weavero-tabgroup-rename-title = Rinomina il gruppo di schede
weavero-tabgroup-rename-placeholder = Nome del gruppo
weavero-tabgroup-name-placeholder = Esempio: Revisione della letteratura
weavero-tabgroup-status = { $state ->
        [active] Attivo
       *[saved] Salvato
    }
weavero-tabgroup-home-window = in { $name }
weavero-tabgroup-color = { $color ->
        [purple] viola
        [cyan] ciano
        [orange] arancione
        [yellow] giallo
        [pink] rosa
        [green] verde
        [gray] grigio
        [red] rosso
       *[blue] blu
    }
weavero-tabgroup-saved-header = Gruppi di schede salvati
weavero-tabgroup-reopen = Riapri questo gruppo salvato

## Feed (modules/feeds.ts): colonna Pertinenza, sezione “Perché è pertinente”,
## segno e chip “nella tua biblioteca”, Impostazioni -> Weavero -> Feed.

weavero-feeds-col = Pertinenza
weavero-feeds-libcol = Nelle tue biblioteche
weavero-feeds-header =
    .label = Perché è pertinente
weavero-feeds-sidenav =
    .tooltiptext = Perché è pertinente (Weavero)
weavero-feeds-inlib-tip = Già nelle tue biblioteche
weavero-feeds-inlib = Già nelle tue biblioteche
weavero-feeds-card-tip = Già in { $library } — clicca per i dettagli
weavero-feeds-scoring = Non ancora valutato…
weavero-feeds-related = Correlati nelle tue biblioteche
weavero-feeds-reason-lib = { $count ->
        [0] Vicino ad articoli delle tue biblioteche
        [one] Vicino a { $count } articolo delle tue biblioteche
       *[other] Vicino a { $count } articoli delle tue biblioteche
    }
weavero-feeds-reason-near-row = { $level ->
        [strong] Molto vicino a un articolo delle tue biblioteche
        [moderate] Vicino a un articolo delle tue biblioteche
       *[weak] Vagamente correlato a un articolo delle tue biblioteche
    }
weavero-feeds-reason-own-row = Vicino a uno dei tuoi articoli
weavero-feeds-reltag-near = { $level ->
        [strong] Molto vicino
        [moderate] Vicino
       *[weak] Vagamente correlato
    }
weavero-feeds-reltag-own = Tuo articolo
weavero-feeds-relscore-tip = Vicinanza del testo a questo elemento del feed (da 0 a 99)
weavero-feeds-reason-author = Autori nelle tue biblioteche: { $names }
weavero-feeds-reason-followed = Autore seguito: { $names }
weavero-feeds-reason-cited = Avviso di citazione: { $names }
weavero-feeds-reason-watched = Un articolo che osservi
weavero-feeds-reason-watched-row = Vicino a un articolo che osservi
weavero-feeds-reltag-watched = Articolo osservato
weavero-feeds-reason-alert = Avviso: { $queries }
weavero-feeds-reason-journal = { $count ->
        [one] Una rivista che leggi: { $journal } ({ $count } articolo)
       *[other] Una rivista che leggi: { $journal } ({ $count } articoli)
    }
weavero-feeds-kind-followed = Seguito
weavero-feeds-kind-cited = Avviso di citazione
weavero-feeds-kind-author = Nelle tue biblioteche
weavero-feeds-kind-lib = { $count ->
        [one] Articolo che hai
       *[other] Articoli che hai
    }
weavero-feeds-kind-alert = Avviso per parole chiave
weavero-feeds-kind-watched = Osservato
weavero-feeds-why-this = Questo articolo
weavero-feeds-kind-journal = { $count ->
        [one] { $count } articolo
       *[other] { $count } articoli
    }
weavero-feeds-why-head = { $count ->
        [one] Pertinenza { $score }, { $count } motivo
       *[other] Pertinenza { $score }, { $count } motivi
    }
weavero-feeds-why-doc = Come viene calcolata la pertinenza: apri la guida online
weavero-feeds-why-weight = { $level ->
        [most] Conta più di tutto nella pertinenza
        [much] Conta molto nella pertinenza
       *[little] Conta poco nella pertinenza
    }
weavero-feeds-why-go = { $to ->
        [page] Fai clic per aprire la sua pagina in Ricercatori
        [papers] Fai clic per mostrare i suoi articoli nella tua biblioteca
        [alerts] Fai clic per vedere gli avvisi per parole chiave
       *[below] Fai clic per trovarlo nell’elenco qui sotto
    }
weavero-ga-header =
    .label = Abstract grafico
weavero-ga-sidenav =
    .tooltiptext = Abstract grafico (Weavero)
weavero-ga-failed = Impossibile caricare l’immagine.
weavero-ga-open =
    .title = Clicca per vedere l’immagine a grandezza naturale
weavero-ga-close =
    .title = Clicca o premi Esc per chiudere
weavero-filter-dim-feed-not-in-library = Non trovato nelle tue biblioteche
weavero-filter-feed-not-in-library-tip = Non trovato nelle tue biblioteche — elementi dei feed che nessuna delle tue biblioteche contiene ancora (stesso DOI, altrimenti stesso titolo): clicca per nascondere quelli che hai già. Alt+clic per mostrare solo quelli.
weavero-pref-feeds-enable =
    .aria-label = Attiva la pertinenza nei feed
weavero-pref-info-feeds = Feed ordinati per vicinanza alle tue biblioteche.
weavero-pref-feeds-journals =
    .label = Le riviste che leggi di più contano nel punteggio
# Feeds: the right-click of the Feeds row and the Feeds tab (DEC-48, SE1).
weavero-feeds-menu-rank =
    .label = Ordina per pertinenza
weavero-feeds-menu-features =
    .label = Criteri di pertinenza
weavero-feeds-menu-journals =
    .label = Riviste che leggi
weavero-feeds-menu-followed =
    .label = Ricercatori seguiti
weavero-feeds-menu-own =
    .label = I tuoi articoli
weavero-feeds-menu-keywords =
    .label = Avvisi per parole chiave
# The Feeds row's and Feeds tab's right-click (DEC-48, page state SE1): the window, the alerts file.
weavero-feeds-menu-alerts =
    .label = Avvisi per parole chiave e articoli osservati…
# An item's right-click (DEC-48 Q12): a checkbox entry, ticked when the item is a watched paper.
weavero-feeds-menu-watch =
    .label = Osserva le citazioni
weavero-feeds-menu-file =
    .label = File degli avvisi
weavero-feeds-menu-file-import =
    .label = Importa…
weavero-feeds-menu-file-export =
    .label = Esporta come…
# The Keyword Alerts and Watched Papers window (DEC-48 Q8, Q12, Q13). The placeholder shows the alert syntax
# as it is typed (straight quotes, a minus): keep it as it is.
weavero-fd-aw-title = Avvisi per parole chiave e articoli osservati
weavero-fd-aw-alerts = Avvisi per parole chiave
weavero-fd-aw-watched = Articoli osservati
weavero-fd-aw-alert-in =
    .placeholder = parole "una frase" -esclusa
weavero-fd-aw-watched-in =
    .placeholder = Aggiungi un DOI o un titolo
# $count: the feed items of the last 30 days an alert matches.
weavero-fd-aw-month = { $count } questo mese
weavero-fd-aw-live = { $count ->
        [1] Corrisponde a 1 elemento del feed questo mese
       *[other] Corrisponde a { $count } elementi del feed questo mese
    }
weavero-fd-aw-quote = Una virgoletta non è chiusa
weavero-fd-aw-nothing = Aggiungi almeno una parola da cercare: le sole esclusioni non trovano nulla
weavero-fd-aw-remove = Rimuovi
weavero-fd-aw-cancel = Annulla
weavero-fd-aw-save = Salva
weavero-pref-feeds-journals-desc = Le riviste con molti articoli nelle tue biblioteche contano di più.
weavero-feeds-export-as-title = Esporta file degli avvisi
weavero-feeds-import-title = Importa avvisi di Google Scholar
weavero-feeds-alerts-exported = Scritto: { $path }
weavero-feeds-alerts-export-failed = Non scritto: { $path } ({ $reason })
weavero-feeds-alerts-imported = { $count ->
        [0] Niente di nuovo da aggiungere.
        [one] { $count } voce aggiunta.
       *[other] { $count } voci aggiunte.
    }
weavero-pref-feeds-failed = Non ha funzionato: { $error }
# Why a move to Researchers, its Undo or the answer to a "Which one?" was refused: $why = newer (a newer Weavero's file),
# unreadable, write ($file, the file's name) or gone (the researcher was renamed or removed meanwhile).
weavero-pref-feeds-refused =
    { $why ->
        [newer] Non eseguito: questi ricercatori sono stati salvati da una versione più recente di Weavero. Aggiorna Weavero per modificarli.
        [unreadable] Non eseguito: impossibile leggere i ricercatori dal disco.
        [write] Non eseguito: impossibile scrivere il file { $file }.
       *[gone] Non eseguito: questo ricercatore non corrisponde più a quel nome.
    }
# The one Feeds band (DEC-48 Q6, page state SE4): the switches that act on the score (checkbox labels).
weavero-pref-feeds-followed-on =
    .label = I ricercatori seguiti contano nel punteggio
weavero-pref-feeds-own-on =
    .label = I tuoi articoli contano nel punteggio
weavero-pref-feeds-keywords-on =
    .label = Gli avvisi per parole chiave contano nel punteggio
# Who "you" are for Feeds: the record marked This Is Me in Researchers. $name: its name, "Last, First".
weavero-pref-feeds-you = Tu: { $name } (Sono io, in Ricercatori)
weavero-pref-feeds-you-none = Tu: nessun ricercatore è contrassegnato come «Sono io». I tuoi articoli contano appena contrassegni la tua scheda in Ricercatori.
weavero-pref-feeds-you-later = Tu: { $name } (Sono io, in Ricercatori). I tuoi articoli contano a partire da questa scheda appena i nomi che hai digitato sono spostati in Ricercatori.
weavero-pref-feeds-you-typed = Tu: { $names } (digitati in una versione precedente)
weavero-pref-feeds-you-none-off = Tu: nessun ricercatore è contrassegnato come «Sono io». Attiva Ricercatori per contrassegnare la tua scheda.
weavero-pref-feeds-people-off = { $count ->
        [one] Ricercatori è disattivato: il ricercatore che segui conta ancora nel punteggio.
       *[other] Ricercatori è disattivato: i { $count } ricercatori che segui contano ancora nel punteggio.
    }
weavero-pref-feeds-people-on = Attiva Ricercatori
# Before the buttons that open where the lists live.
weavero-pref-feeds-lists = Elenchi:
weavero-pref-feeds-manage = Gestisci in Ricercatori
weavero-pref-feeds-alerts-open = Avvisi per parole chiave e articoli osservati…
# The one-time move of the names typed in earlier versions to Researchers. $follow, $create, $ask, $forms,
# $starred, $created: counts; $date: the day of the move; $names: names, separated by semicolons; $why: the reason.
weavero-pref-feeds-move-due = I nomi che hai digitato non sono ancora in Ricercatori. Da seguire: { $follow }. Nuovi ricercatori, da verificare: { $create }. Da scegliere: { $ask }. I tuoi altri nomi: { $forms }.
weavero-pref-feeds-move-apply = Sposta in Ricercatori
weavero-pref-feeds-move-done = Spostati in Ricercatori il { $date }. Seguiti: { $starred }. Nuovi ricercatori, da verificare: { $created }. I tuoi altri nomi: { $forms }.
weavero-pref-feeds-move-done-reviewed = Spostati in Ricercatori il { $date }. I tuoi nomi digitati sono stati esaminati; nessuno è stato seguito o aggiunto.
weavero-pref-feeds-move-undo = Annulla
weavero-pref-feeds-move-ask = Da scegliere in Ricercatori, più ricercatori hanno questi nomi: { $names }
weavero-pref-feeds-move-ask-open = Quale? Da rispondere in Ricercatori, Da verificare: { $names }
weavero-pref-feeds-move-ask-lost = Nessun ricercatore ha più questi nomi; contano come nomi digitati: { $names }
weavero-pref-feeds-move-blocked =
    { $why ->
        [newer] Impossibile scrivere in Ricercatori (salvati da una versione più recente di Weavero): i nomi che hai digitato contano così come sono.
       *[other] Impossibile scrivere in Ricercatori (non leggibili dal disco): i nomi che hai digitato contano così come sono.
    }
weavero-pref-feeds-moved = Spostati in Ricercatori.
weavero-pref-feeds-undone = Annullato: i nomi che hai digitato contano come prima.
weavero-pref-feeds-move-list-follow = Da seguire: { $names }
weavero-pref-feeds-move-list-create = Nuovi ricercatori, seguiti e da verificare: { $names }
weavero-pref-feeds-move-list-forms = I tuoi altri nomi, aggiunti a «Sono io»: { $names }
weavero-pref-feeds-move-list-noself = I nomi che hai digitato, che smettono di contare dopo lo spostamento (nessun ricercatore è contrassegnato come «Sono io»): { $names }
weavero-pref-feeds-move-list-joins = Seguiti in Ricercatori ma mai digitati, che contano anche loro: { $names }
weavero-pref-feeds-move-more =
    { $count ->
        [one] e { $count } altro
       *[other] e altri { $count }
    }
weavero-pref-feeds-move-changed = Ricercatori è cambiato da quando questa revisione è stata mostrata: non è stato spostato nulla. Ricontrollala, poi sposta i nomi.
weavero-pref-feeds-line = Pertinenza di ogni elemento dei feed; immagini scaricate dagli editori.
weavero-pref-feeds-move-names-show = Mostra i nomi
weavero-pref-feeds-move-names-hide = Nascondi i nomi
weavero-feeds-file-title = File degli avvisi
weavero-fd-aw-cited = Avvisi di citazione per una persona
weavero-fd-aw-cited-hint = Scritti nel file degli avvisi, per uno strumento che cerca i nuovi articoli che citano questa persona.
weavero-fd-aw-cited-in =
    .placeholder = Aggiungi il nome di una persona
weavero-panelock-button-unlock =
    .tooltiptext = Sblocca
    .aria-label = Sblocca
weavero-panelock-pill-collapse =
    .tooltiptext = Comprimi sezione (trascina per ridimensionare)
weavero-panelock-pill-expand =
    .tooltiptext = Espandi sezione
weavero-panelock-menu-lock-top =
    .label = Blocca in alto
weavero-panelock-menu-lock =
    .label = Blocca in basso
weavero-panelock-menu-unlock =
    .label = Sblocca

# Ricercatori (people.ts).
weavero-people-tab-title = Ricercatori
weavero-people-move-typed = Questa scheda resta nella sua finestra: la scheda Ricercatori dell’altra finestra contiene un testo che non hai ancora salvato. Salvalo o annullalo prima lì.
weavero-people-menu-show =
    .label = Mostra ricercatore
weavero-people-cmark-tip = { $name } è in Ricercatori. Fai clic per aprire la sua pagina.
weavero-people-cmark-tip-maybe = Probabilmente { $name }, in Ricercatori (stesso cognome, stesse iniziali). Fai clic per aprire la sua pagina.
weavero-people-tb-hide =
    .label = Nascondi il pulsante Ricercatori
weavero-people-menu-add =
    .label = Aggiungi ricercatore
# Follow ▸ on an author's right-click (DEC-48 Q7): one entry per record of that name. $name: the record's name;
# $detail: what tells it apart (its institution, or the To check mark), "none" when there is nothing to add.
weavero-people-menu-follow-pick =
    .label = { $detail ->
            [none] { $name }
           *[other] { $name } ({ $detail })
        }
weavero-people-menu-follow-new =
    .label = Nuovo ricercatore…
weavero-people-search =
    .placeholder = Cerca ricercatori
weavero-people-chip-check = Da verificare
weavero-people-chip-followed = Seguiti
weavero-people-chip-all = Tutti
weavero-people-list-empty = Ancora nessuno. Aggiungi un ricercatore dagli autori di un elemento (clic destro su un autore nella sezione Informazioni), oppure crea la lista dagli autori che segui.
weavero-people-list-none = Nessun ricercatore corrisponde.
# rnotes140 (MJT 2026-12-22 08:12-08:14): the Researchers search's modes, as Zotero's quick search's
# ("Title, Creator, Year", "All Fields & Tags"); $mode: name (the names and their other forms), all (every
# field and the notes). The mode's name is the field's placeholder, as in Zotero.
weavero-people-search-mode =
    { $mode ->
        [name] Nomi
       *[all] Tutti i campi & note
    }
weavero-people-found-in =
    { $kind ->
        [event] Evento { $label }:
        [name] Altro nome:
        [own] { $field } ({ $label }):
       *[field] { $field }:
    }
weavero-people-search-mode-btn =
    .aria-label = Modalità di ricerca
# The list when the search finds nobody: $q the words searched, $mode as weavero-people-search-mode; then the
# button that searches every field and the notes instead (the name mode found nobody).
weavero-people-list-none-q = Nessun ricercatore corrisponde a «{ $q }» in { $mode ->
        [name] Nomi
       *[all] Tutti i campi & note
    }.
weavero-people-list-none-broad = Cerca in tutti i campi & note
# The left pane's With notes view, its tooltip; the right pane's Notes section with nothing written yet.
weavero-people-notes-tip = I ricercatori su cui hai scritto una nota.
weavero-people-pane-notes =
    .placeholder = Aggiungi una nota…
weavero-people-build = Crea dagli autori seguiti
weavero-people-build-tip = Una voce per ogni autore del file degli avvisi nella cartella dati di Weavero e per ogni nome digitato in Impostazioni → Weavero → Letteratura → Feed da una versione precedente e non ancora spostato in Ricercatori, segnata Da verificare; poi ognuno di quelli che hanno un profilo OpenAlex viene cercato online, uno alla volta.
weavero-people-build-file = Da un file…
weavero-people-build-file-tip = Lo stesso a partire da un file degli avvisi che scegli tu
weavero-people-build-file-title = Scegli un file degli avvisi
weavero-people-build-stop = Interrompi
weavero-people-build-progress = Ricerca online: { $done } di { $total } ricercatori…
weavero-people-build-done = Nuovi: { $added } · Ora seguiti: { $followed } · In ricerca: { $queued }
weavero-people-build-none = Nessun autore seguito da aggiungere. Crea la lista da un file degli avvisi, oppure segui dei ricercatori con la stella.
weavero-people-which-one = Quale? Segui «{ $name }».
weavero-people-which-this = Segui questo
weavero-people-which-none = Nessuno di loro
weavero-people-select = Scegli un ricercatore a sinistra.
weavero-people-refresh = Aggiorna
weavero-people-refresh-tip = Cerca questo ricercatore in { $sources }. Vengono inviati il suo nome e i suoi identificatori, o il DOI dell’articolo da cui è stato aggiunto.
weavero-people-refreshing = Ricerca in corso…
weavero-people-looked-up = Cercato il { $date }
weavero-people-looked-never = Non ancora cercato online
weavero-people-refreshed = { $count ->
        [0] Nulla di nuovo trovato ({ $date }).
        [one] { $count } nuovo valore trovato ({ $date }).
       *[other] { $count } nuovi valori trovati ({ $date }).
    }
weavero-people-refreshed-works =
    { $alone ->
        [yes]
            { $count ->
                [one] { $count } pubblicazione in più da OpenAlex ({ $date }).
               *[other] { $count } pubblicazioni in più da OpenAlex ({ $date }).
            }
       *[no]
            { $count ->
                [one] { $count } pubblicazione in più da OpenAlex.
               *[other] { $count } pubblicazioni in più da OpenAlex.
            }
    }
weavero-people-error = Impossibile raggiungere { $source }: { $error }.
weavero-people-error-busy = { $source }: troppe richieste, riprova più tardi.
# A source that refuses until $time (a clock time, or a date and a time) and is not asked before: $why "busy" (too many
# requests) or "down" (its server does not answer for now).
weavero-people-error-until = { $why ->
        [busy] { $source }: troppe richieste. Prossimo tentativo possibile: { $time }.
       *[down] { $source } al momento non risponde. Prossimo tentativo possibile: { $time }.
    }
# OpenAlex refusing (oakey140): its daily limit reached -- $keyed "yes" when the user's own key was sent,
# "no" without one (then where to add one) --, or the key in Settings refused.
weavero-openalex-limit = { $keyed ->
        [yes] Limite giornaliero di OpenAlex raggiunto per la tua chiave. Si ricarica entro un giorno.
       *[no] Limite giornaliero di OpenAlex raggiunto. Aggiungi la tua chiave gratuita in Impostazioni → Weavero → Letteratura → Ricercatori.
    }
weavero-key-refused = Chiave rifiutata da { $service }: controlla di averla copiata per intero.
weavero-key-open = Controlla la chiave nelle Impostazioni.
weavero-people-mirror = { $why ->
        [busy] { $source }: troppe richieste; il suo mirror ha risposto.
       *[other] Impossibile raggiungere { $source }; il suo mirror ha risposto.
    }
weavero-people-store-newer = Questi ricercatori sono stati salvati da una versione più recente di Weavero, quindi questa scheda è di sola lettura e le modifiche fatte qui non vengono salvate: aggiorna Weavero per modificarli.
weavero-people-store-unreadable = Impossibile leggere i ricercatori dal disco, quindi questa scheda è di sola lettura e le modifiche fatte qui non vengono salvate in questa sessione.
weavero-people-theses-none = IdRef non ha nessuno con questo ORCID iD.
weavero-people-followed = Seguito
weavero-people-mark-checked = Segna come verificato
weavero-people-mark-check = Segna da verificare
weavero-people-remove = Rimuovi…
weavero-people-remove-title = Rimuovi dai Ricercatori
weavero-people-remove-confirm = Rimuovere { $name } dai Ricercatori? Viene eliminato anche ciò che hai conservato, rifiutato e scritto su questo ricercatore.
weavero-people-added-from =
    .label = Aggiunto a partire da: { $title }
weavero-people-no-ids = Ancora nessun identificatore. Cerca online trova questo ricercatore tramite l’articolo da cui è stato aggiunto, oppure elenca i profili con il suo nome perché tu scelga.
weavero-people-no-profile = Nessun profilo OpenAlex ha questo nome.
weavero-people-pick = { $count ->
        [one] Un profilo OpenAlex ha questo nome. È questo ricercatore? Cliccalo per confermare.
       *[other] { $count } profili OpenAlex hanno questo nome. Qual è questo ricercatore? Cliccalo.
    }
weavero-people-cand-works = { $count ->
        [0] nessuna pubblicazione
        [one] { $count } pubblicazione
       *[other] { $count } pubblicazioni
    }
weavero-people-sec-ids = Identificatori e profili
weavero-people-sec-facts = Dati
weavero-people-sec-grants = Finanziamenti
weavero-people-grants-kind =
    { $group ->
        [sure] Suoi
        [probable] Da verificare
        [now] In corso
       *[papers] Nei suoi articoli
    }
weavero-people-grants-mean =
    { $group ->
        [sure] ne è responsabile, titolare o li indica, o conservati da te
        [probable] qualcosa lo indica, non confermato
       *[papers] citato nei suoi articoli, forse di un coautore
    }
weavero-people-grants-kind-tip =
    { $group ->
        [now] I loro anni comprendono il { $year }, nelle tre sezioni. Un finanziamento di cui non si conosce la fine non è contato.
       *[sure] Ne è responsabile secondo OpenAlex o l’ANR, è indicato come titolare, lo riporta su ORCID, o lo hai conservato tu.
    }
weavero-people-grants-field =
    { $field ->
        [part] Sezione
       *[now] Anni
    }
weavero-people-grants-tab-own = Il numero conta quelli di «Suoi»
weavero-people-grants-why =
    { $why ->
        [lead] ne è responsabile
        [part] responsabile di una parte
        [listed] indicato da questa persona
        [kept] conservato da te
       *[co] fa parte del gruppo
    }
weavero-people-grants-tab-tip = Altri { $count } da verificare
weavero-people-grants-none = Nessun finanziamento noto per ora. Una ricerca online interroga ORCID, OpenAlex e l’ANR.
weavero-people-grants-nomatch = Nessun finanziamento corrisponde.
weavero-people-grants-search =
    .placeholder = Filtra per titolo, finanziatore o numero
weavero-people-grants-funnel-tip = Filtra i finanziamenti
weavero-people-gcol =
    { $col ->
        [title] Titolo
        [by] Finanziatore
        [no] Numero
        [years] Anni
       *[conn] Legame
    }
weavero-people-gcol-menu =
    .label = { $col ->
            [title] Titolo
            [by] Finanziatore
            [no] Numero
            [years] Anni
           *[conn] Legame
        }
weavero-people-grants-untitled = Senza titolo
weavero-people-grants-papers-tip = OpenAlex ha trovato questi finanziamenti citati nei suoi articoli. Un finanziamento può essere di un coautore.
weavero-people-grants-signs = firma { $n } dei suoi { $of } articoli
weavero-people-grants-holder = indicato come titolare
weavero-people-grants-under = a nome di { $name }
weavero-people-grants-sign =
    { $sign ->
        [lab] stesso laboratorio di un altro suo finanziamento
        [paper] nominato in un suo articolo
        [coauthor] con un suo coautore
        [placepaper] in un’istituzione nominata nei suoi articoli
       *[place] in una sua istituzione
    }
weavero-people-grants-anrname-tip = L’ANR ha questi finanziamenti sotto questo nome, senza ORCID iD. Ogni riga dice che cosa indica questa persona; può comunque essere qualcun altro con lo stesso nome.
weavero-people-grants-named =
    { $count ->
        [one] nominato in { $count } suo articolo
       *[other] nominato in { $count } suoi articoli
    }
weavero-people-grants-next = l’autore successivo ne firma { $n }
weavero-people-grants-said = suo secondo i ringraziamenti
weavero-people-grants-coauthor = di un coautore, secondo i ringraziamenti di un articolo
weavero-people-grants-probable-tip = Qualcosa lo indica, ma non è sicuro: l’elenco dei finanziamenti di una persona contiene quelli di tutto il gruppo, e un articolo può citare quello di un coautore. Ogni riga dice che cosa si sa. Conserva quelli che sono suoi.
weavero-people-grants-in =
    { $count ->
        [one] in { $count } articolo
       *[other] in { $count } articoli
    }
weavero-people-sec-links = Legami
weavero-people-sec-tree = Albero genealogico accademico
weavero-people-sec-family = Mentori e allievi
weavero-people-sec-works = Pubblicazioni
weavero-people-sec-map = Connessioni
weavero-people-sec-overview = Panoramica
weavero-people-sec-notes = Note
# The tooltip of the page's Sources disagree tab, under its name: the facts to check ($count); then, in the tab, the line once every
# one is settled, the button that takes a choice back, the link to the Data Sources page.
weavero-people-disagree-tip =
    { $count ->
        [one] 1 dato da verificare
       *[other] { $count } dati da verificare
    }
weavero-people-disagree-none = Non resta nulla da decidere.
weavero-people-disagree-undo = Annulla
weavero-people-disagree-all = Tutte le fonti dei dati
# Researchers: dated events (MJT 2026-11-25). $where: the place; $field: date, what, where, link,
# note; $kind: seminar, visit, talk (a talk at a conference), jury; $what, $date: the event's.
weavero-people-sec-events = Eventi
weavero-people-event-add = Aggiungi un evento
weavero-people-events-none = Nessun evento: un seminario tenuto, una visita, una commissione…
weavero-people-event-at = presso { $where }
weavero-people-event-announcement = annuncio
weavero-people-event-remove = Rimuovi
weavero-people-event-cancel = Annulla
weavero-people-event-field =
    { $field ->
        [date] Data
        [what] Cosa
        [where] Dove
        [link] Link
       *[note] Nota
    }
weavero-people-event-ph =
    { $field ->
        [date] 2026-11-25, o 2026-11, o 2026
        [what] Seminario, visita…
        [where] Luogo o istituzione
        [link] Indirizzo dell’annuncio
       *[note] Cosa ricordare
    }
weavero-people-event-kind =
    { $kind ->
        [seminar] Seminario
        [visit] Visita
        [talk] Intervento a convegno
       *[jury] Commissione
    }
weavero-people-event-bad-date = Scrivi la data come 2026-11-25, 2026-11 o 2026.
weavero-people-event-need-what = Indica che cosa è stato l’evento.
weavero-people-event-bad-link = Il link deve essere un indirizzo web.
weavero-people-event-remove-confirm = Rimuovere l’evento «{ $what }» ({ $date })?
# The researchers table (the centre pane with no researcher open). $col: name, institution, country,
# papers (their items in your libraries), phd (the year of their PhD).
weavero-people-back =
    { $view ->
        [queue] Torna ai collegamenti suggeriti
        [dupes] Torna ai duplicati
       *[other] Torna ai ricercatori
    }
weavero-people-table-count =
    { $count ->
        [one] Un ricercatore
       *[other] { $count } ricercatori
    }
weavero-people-table-col =
    { $col ->
        [name] Nome
        [disagree] Disaccordo
        [institution] Istituzione
        [country] Paese
        [papers] Nelle tue biblioteche
        [papersMine] Biblioteca personale
        [papersGroups] Biblioteche dei gruppi
        [advisor] Supervisore del dottorato
       *[phd] Anno del dottorato
    }
weavero-people-table-coltip =
    { $col ->
        [papersMine] Articoli nella Biblioteca personale
        [papersGroups] Articoli nelle biblioteche dei gruppi
       *[papers] Articoli nelle tue biblioteche, ciascuno contato una sola volta
    }
weavero-people-table-both = { $count } in entrambe
weavero-people-table-sort-tip = Ordina per questa colonna; fai di nuovo clic per invertire
# Researchers: the Contact card and the custom fields (MJT 2026-11-25). $kind: email, phone, address, web;
# $label: work, home, mobile (a phone), other; $field: kind, label, value -- and for the placeholders the
# kind, or custom (the user's own label); $why: why a value is refused; $what: the line removed.
weavero-people-sec-contact = Contatti
weavero-people-contact-add = Aggiungi un contatto
weavero-people-contact-none = Nessuna e-mail, telefono o indirizzo.
weavero-people-contact-kind =
    { $kind ->
        [email] E-mail
        [phone] Telefono
        [address] Indirizzo
       *[web] Sito web
    }
weavero-people-contact-label =
    { $label ->
        [work] Lavoro
        [home] Casa
        [mobile] Cellulare
       *[other] Altro
    }
weavero-people-contact-label-custom = Un’etichetta tua…
weavero-people-contact-field =
    { $field ->
        [kind] Tipo
        [label] Etichetta
       *[value] Valore
    }
weavero-people-contact-ph =
    { $field ->
        [email] nome@esempio.org
        [phone] +39 06 1234 5678
        [address] Via, città, paese: su più righe
        [web] Indirizzo del sito web
       *[custom] Un’etichetta tua
    }
weavero-people-contact-map = mappa
weavero-people-contact-map-tip = Cerca questo indirizzo su OpenStreetMap (l’indirizzo viene inviato a openstreetmap.org)
weavero-people-contact-bad =
    { $why ->
        [label] Indica un’etichetta.
        [email] Non è un indirizzo e-mail.
        [phone] Un numero di telefono ha delle cifre, con + ( ) - . / e spazi.
        [web] Non è un indirizzo web.
       *[empty] Scrivi un valore.
    }
weavero-people-sec-custom = Campi personalizzati
weavero-people-custom-add = Aggiungi un campo personalizzato
weavero-people-custom-none = Nessun campo personalizzato.
weavero-people-custom-field =
    { $field ->
        [label] Etichetta
       *[value] Valore
    }
weavero-people-custom-bad = Un campo personalizzato richiede un’etichetta e un valore.
weavero-people-card-remove-confirm = Rimuovere «{ $what }»?
weavero-people-row-edit =
    .label = Modifica
weavero-people-row-remove =
    .label = Rimuovi
weavero-people-row-keep =
    .label = Conserva
weavero-people-row-reject =
    .label = Rifiuta
weavero-people-row-restore =
    .label = Ripristina
# The researcher page's Edit pencil: on, every field shows (the empty ones with their Add).
weavero-people-page-edit = ✎ Modifica
weavero-people-page-edit-tip = Mostra tutti i campi, quelli vuoti con il loro Aggiungi
weavero-people-sec-empty = Ancora nulla di noto. Modifica (✎) mostra tutti i campi, per aggiungere un valore.
weavero-people-add-researcher = Aggiungi un ricercatore
weavero-people-add-researcher-tip = Aggiungi un ricercatore per nome: OpenAlex elenca i profili con quel nome tra cui scegliere (la rete, solo con questo clic)
weavero-people-add-researcher-prompt = Nome del ricercatore (Nome Cognome, o Cognome, Nome):
# The menu of the left pane's add button (MJT 2026-12-02: the actions out of the views list). $act: new (a
# researcher by name), build (from the authors you follow), file (the same from an alerts file).
weavero-people-add-menu =
    .label = { $act ->
            [new] Nuovo ricercatore…
            [build] Crea dagli autori seguiti
           *[file] Importa da un file…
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
        [0] Collegamenti suggeriti
       *[other] Collegamenti suggeriti ({ $count })
    }
weavero-people-queue-tip = Ogni collegamento che una fonte ha suggerito e che non hai ancora conservato né rifiutato, per tutti i tuoi ricercatori
weavero-people-queue-title = Collegamenti suggeriti
weavero-people-queue-count =
    { $count ->
        [1] 1 collegamento da esaminare
       *[other] { $count } collegamenti da esaminare
    }
weavero-people-queue-none = Nessun collegamento suggerito ti aspetta.
weavero-people-queue-q =
    { $fact ->
        [advisor] { $other } è stato il relatore del dottorato di { $name }?
        [coadvisor] { $other } è stato correlatore del dottorato di { $name }?
        [postdoc] { $other } ha accolto { $name } come postdoc?
        [lab] { $other } ha lavorato nello stesso laboratorio di { $name }?
        [student] { $other } ha fatto il dottorato con { $name }?
       *[linked] { $other } è collegato a { $name }?
    }
# The Suggested links screen as pictures (MJT 2026-12-02), one group of cards per researcher. -group: what a
# screen reader calls a group ($name: the researcher). -card-tip: a suggested card's tooltip, with its two keys
# (the letters K and R, the same in every language).
weavero-people-queue-group = Collegamenti suggeriti di { $name }
weavero-people-queue-card-tip = Collegamento suggerito: premi K per conservarlo, R per rifiutarlo
# Dates that do not fit in the academic family. $kind: advisor (an advisor's PhD not before the
# student's), years (the student's PhD outside the link's years); $advisor, $student: names; $ay, $sy:
# their PhD years; $years: the link's years, as the record writes them; $text: one issue in words.
weavero-people-date-issue =
    { $kind ->
        [advisor] Il dottorato di { $advisor } ({ $ay }) non è anteriore a quello di { $student } ({ $sy }), di cui è stato relatore.
       *[years] Il dottorato di { $student } ({ $sy }) cade fuori dagli anni del suo collegamento con { $advisor } ({ $years }).
    }
weavero-people-date-title =
    { $count ->
        [1] 1 data da verificare
       *[other] { $count } date da verificare
    }
weavero-people-date-confirm-title = Una data non torna
weavero-people-date-confirm = { $text } Aggiungere comunque questo collegamento?
# A link's name typed anew, when the link has ids and it may be another person. $was: the name before, $name: the one typed. The last two
# are the question's buttons, beside Cancel.
weavero-people-link-who-title = La stessa persona?
weavero-people-link-who = Hai cambiato «{ $was }» in «{ $name }». Questo collegamento ha gli identificativi di «{ $was }». Restano se è la stessa persona e vengono tolti se è un’altra.
weavero-people-link-who-same = Stessa persona
weavero-people-link-who-other = Altra persona
# Possible duplicates: two records that may be one researcher. $count: how many; $reason: id-orcid,
# id-openalex, id-idref, id-wikidata, name, form, initials, institution; $name, $keep, $drop: names.
weavero-people-dupe-btn = Possibili duplicati ({ $count })
weavero-people-dupe-title =
    { $count ->
        [1] 1 possibile duplicato
       *[other] { $count } possibili duplicati
    }
weavero-people-dupe-items =
    { $count ->
        [0] Nessun elemento nelle tue biblioteche
        [1] 1 elemento nelle tue biblioteche
       *[other] { $count } elementi nelle tue biblioteche
    }
weavero-people-dupe-reason =
    { $reason ->
        [id-orcid] stesso ORCID iD
        [id-openalex] stesso profilo OpenAlex
        [id-idref] stesso IdRef
        [id-wikidata] stesso elemento Wikidata
        [name] stesso nome
        [form] il nome dell’uno è un’altra forma dell’altro
        [initials] stesse iniziali
       *[institution] stessa istituzione
    }
weavero-people-dupe-merge = Unisci in { $name }
weavero-people-dupe-notsame = Non è la stessa persona
weavero-people-dupe-confirm-title = Unire due ricercatori
weavero-people-dupe-confirm = Unire { $drop } in { $keep }? Tutto ciò che si sa di { $drop } passa a { $keep }, e { $drop } viene rimosso.
weavero-people-merge-held = { $why ->
        [newer] Ciò che hai segnato come visto in “Articoli che ti citano” è stato salvato da una versione più recente di Weavero, quindi questi due ricercatori non sono stati uniti: aggiorna Weavero.
       *[unreadable] Impossibile leggere dal disco ciò che hai segnato come visto in “Articoli che ti citano”, quindi questi due ricercatori non sono stati uniti. Riprova più tardi.
    }
# Evidence on the user's own value: an item of a library, its page, a quote. $field: link (the item), quote;
# $title: the item's title; $page: its page label, or none; $quote: the words, or none.
weavero-people-ev-act = Fonte…
weavero-people-row-evidence =
    .label = Fonte…
weavero-people-ev-field =
    { $field ->
        [link] Elemento
       *[quote] Citazione
    }
weavero-people-ev-ph = Un link zotero:// all’elemento, o scegli uno dei PDF aperti qui sotto
weavero-people-ev-tab =
    { $page ->
        [none] { $title }
       *[other] { $title }, p. { $page }
    }
weavero-people-ev-tip = Fonte: { $title }{ $page ->
        [none] {""}
       *[other] , p. { $page }
    }{ $quote ->
        [none] {""}
       *[other] {" "}“{ $quote }”
    } Fai clic per aprirla.
weavero-people-ev-bad = Incolla un link zotero:// a un elemento, o scegli uno dei PDF aperti.
weavero-people-ev-remove = Rimuovi la fonte
weavero-people-fact-position = Posizione
weavero-people-fact-institution = Istituzione
# The list of the places a researcher worked at, with their years, in place of Institution and Country (affdates140).
weavero-people-fact-place = Affiliazioni
# Before the years of the place where they took their PhD.
weavero-people-place-phd = Dottorato
# The tooltip of the "+N" under them.
weavero-people-places-more = altri { $count }
# In the tooltip of a place the user kept that only papers name. $years: "2012–2025". The next line says where from (OpenAlex) and when.
weavero-people-place-read = Primo e ultimo anno degli articoli che nominano questa istituzione ({ $years }), non le date di un incarico.
weavero-people-fact-phd = Istituzione del dottorato
weavero-people-fact-phd-year = Anno del dottorato
weavero-people-fact-phd-thesis = Tesi
weavero-people-fact-web = Pagina web
weavero-people-fact-topics = Temi di ricerca
# The main fields zbMATH Open gives for a researcher, among their research topics: the classes of the Mathematics Subject
# Classification in short words ($code: c and the class's two digits; the last one is only Fluent's required default).
weavero-people-msc =
    { $code ->
        [c01] Storia della matematica
        [c03] Logica matematica
        [c05] Combinatoria
        [c06] Strutture ordinate
        [c08] Sistemi algebrici generali
        [c11] Teoria dei numeri
        [c12] Teoria dei campi e polinomi
        [c13] Algebra commutativa
        [c14] Geometria algebrica
        [c15] Algebra lineare
        [c16] Anelli e algebre associative
        [c17] Anelli e algebre non associative
        [c18] Teoria delle categorie
        [c19] K-teoria
        [c20] Teoria dei gruppi
        [c22] Gruppi di Lie
        [c26] Funzioni reali
        [c28] Misura e integrazione
        [c30] Analisi complessa
        [c31] Teoria del potenziale
        [c32] Più variabili complesse
        [c33] Funzioni speciali
        [c34] Equazioni differenziali ordinarie
        [c35] Equazioni alle derivate parziali
        [c37] Sistemi dinamici
        [c39] Equazioni alle differenze e funzionali
        [c40] Successioni e serie
        [c41] Teoria dell’approssimazione
        [c42] Analisi di Fourier
        [c43] Analisi armonica astratta
        [c44] Trasformate integrali
        [c45] Equazioni integrali
        [c46] Analisi funzionale
        [c47] Teoria degli operatori
        [c49] Calcolo delle variazioni e controllo ottimo
        [c51] Geometria
        [c52] Geometria convessa e discreta
        [c53] Geometria differenziale
        [c54] Topologia generale
        [c55] Topologia algebrica
        [c57] Varietà
        [c58] Analisi globale
        [c60] Teoria della probabilità
        [c62] Statistica
        [c65] Analisi numerica
        [c68] Informatica
        [c70] Meccanica delle particelle e dei sistemi
        [c74] Meccanica dei solidi deformabili
        [c76] Meccanica dei fluidi
        [c78] Ottica ed elettromagnetismo
        [c80] Termodinamica e trasmissione del calore
        [c81] Teoria quantistica
        [c82] Meccanica statistica
        [c83] Relatività e gravitazione
        [c85] Astronomia e astrofisica
        [c86] Geofisica
        [c90] Ricerca operativa
        [c91] Teoria dei giochi ed economia
        [c92] Biologia matematica
        [c93] Teoria dei sistemi e del controllo
        [c94] Informazione e comunicazione
       *[c97] Didattica della matematica
    }
weavero-people-link-advisor = Supervisore del dottorato
weavero-people-link-coadvisor = Co-supervisore
weavero-people-link-postdoc = Responsabile del postdoc
weavero-people-link-lab = Stesso laboratorio
weavero-people-link-linked = Legato a
weavero-people-link-student = Dottorando
weavero-people-source-me = tu
weavero-people-keep = Conserva
weavero-people-reject = Rifiuta
weavero-people-restore = Ripristina
weavero-people-edit = Modifica
weavero-people-add-value = Aggiungi…
weavero-people-save = Salva
weavero-people-agree = { $count } fonti concordano
weavero-people-new = nuovo
weavero-people-conflict = { $count } valori: le fonti non concordano
weavero-people-conflict-new = Una fonte ha dato un nuovo valore
# The mark at the end of a fact's row whose sources differ (people-values.ts; keep it short): values ($count values given for a fact that has
# one, 2 or more), new ($count values that came since, for a fact that takes several), more ($count
# other values true at the same time, a second institution); then the button on each value, when they are open.
weavero-people-values =
    { $kind ->
        [new] { $count ->
            [one] { $count } nuovo
           *[other] { $count } nuovi
        }
        [more] { $count } in più
       *[values] { $count } valori
    }
weavero-people-values-use = Usa questo
weavero-people-values-shown = mostrato
# The tooltip of the years beside a value ("2023–"). $kind: papers, paper (OpenAlex: the years of the papers signed at
# that institution, one year alone), since, span, year (the job's own dates). $from, $to: years.
weavero-people-values-years =
    { $kind ->
        [papers] In articoli dal { $from } al { $to }
        [paper] In articoli del { $from }
        [since] Dal { $from }
        [span] Dal { $from } al { $to }
       *[year] Nel { $from }
    }
# The first line of the tooltip of "2 more", the values under it ($fact: institution, country or position).
weavero-people-values-others =
    { $fact ->
        [institution] Altre istituzioni:
        [country] Altri paesi:
       *[position] Altre posizioni:
    }
# The Disagreement column of the Sources disagree view, and the same list at the top of the details pane (MJT
# 2026-12-02): one value with the sources that give it ($value, $sources: their names, comma-separated; $new: yes
# for a value that arrived after the others), then a fact with its values ($fact: its label; $values: the values,
# " · " between them).
weavero-people-disagree-value =
    { $new ->
        [yes] { $value } { $sources } (nuovo)
       *[no] { $value } { $sources }
    }
weavero-people-disagree-fact = { $fact }: { $values }
# The Disagreement column's punctuation (string literals, spaces kept): between the sources of one value, between the values of one fact, between the facts.
weavero-people-disagree-sep =
    .sources = {", "}
    .values = {" · "}
    .facts = {"; "}
weavero-people-status-chosen = conservato da te
weavero-people-status-confirmed = confermato
weavero-people-status-suggested = suggerito
weavero-people-status-alternative = alternativo
weavero-people-status-rejected = rifiutato
weavero-people-open-person = Apri { $name }
weavero-people-add-person = { $name } non è tra i Ricercatori: clicca per aggiungerlo
# A link whose name several researchers in the list have (people-which.ts): beside the name, its tooltip ($count: at least 2), and
# the last entry of the menu that asks.
weavero-people-several-mark = quale?
weavero-people-several-tip = { $count } ricercatori hanno questo nome: { $name }. Clicca per indicare quale.
weavero-people-several-new =
    .label = Aggiungi un altro ricercatore
weavero-people-from-record = dalla sua voce
weavero-people-links-none = Ancora nessun legame.
weavero-people-link-name =
    .placeholder = Nome del ricercatore
weavero-people-link-add = Aggiungi legame
weavero-people-tree-empty = Ancora nessun supervisore o dottorando noto.
weavero-people-tree-label = Albero genealogico accademico di { $name }
# The lineage tree's academic siblings (the other PhD students of the focus's advisors). $name: an advisor.
weavero-people-lt-sibs-of = Altri dottorandi di { $name }
weavero-people-lt-sibs-tip = Fratelli accademici: gli altri dottorandi degli stessi relatori. Un nome centra l’albero su quella persona.
weavero-people-works-count = { $inlib } di { $total } pubblicazioni trovate nelle tue biblioteche
weavero-people-works-count-short = { $inlib } di { $total } nelle tue biblioteche
weavero-people-works-extra-short = + { $count } non in OpenAlex
weavero-people-works-none = Cerca online elenca le sue pubblicazioni da OpenAlex.
weavero-people-works-openalex-off = Le sue pubblicazioni vengono da OpenAlex, che è disattivato nelle impostazioni.
weavero-people-works-extra-tip = I tuoi elementi con un autore di questo nome (come li conta «Nelle tue biblioteche, per nome dell’autore») che non corrispondono a nessuna opera di OpenAlex: elencati dopo, segnati «Non in OpenAlex»
weavero-people-works-nooa = Non in OpenAlex
weavero-people-works-nooa-tip = Trovato nelle tue biblioteche dal nome dell’autore; OpenAlex non ha questa pubblicazione per questo ricercatore
weavero-people-works-unread = Non confrontato con OpenAlex
weavero-people-works-unread-tip = Trovato nelle tue biblioteche dal nome dell’autore. Delle { $total } opere di questo ricercatore su OpenAlex sono state lette le { $read } più recenti; questo articolo è precedente
weavero-people-works-epmc = + { $count } non in OpenAlex
weavero-people-works-epmc-tip = Pubblicazioni che portano il suo ORCID iD in Europe PMC e non corrispondono a nessuna opera di OpenAlex: elencate dopo, segnate «Non in OpenAlex»
weavero-people-works-nooa-tip-epmc = Da Europe PMC, dove porta il suo ORCID iD; OpenAlex non ha questa pubblicazione per questo ricercatore
weavero-people-works-unread-tip-epmc = Da Europe PMC, dove porta il suo ORCID iD. Delle { $total } opere di questo ricercatore su OpenAlex sono state lette le { $read } più recenti; questa può essere tra le altre
weavero-people-works-unread-some =
    { $from ->
        [epmc] Da Europe PMC, dove porta il suo ORCID iD. Non tutte le opere di questo ricercatore su OpenAlex sono state lette; questa può essere tra le altre
       *[name] Trovato nelle tue biblioteche dal nome dell’autore. Non tutte le opere di questo ricercatore su OpenAlex sono state lette; questa può essere tra le altre
    }
weavero-people-works-epmc-part = + { $count } accanto alle { $read } opere più recenti lette
weavero-people-works-part-tip =
    { $from ->
        [epmc] Da Europe PMC, dove portano l’ORCID iD di questo ricercatore. Non tutte le opere di OpenAlex sono state lette; alcune di queste possono essere tra le altre
       *[name] Trovate nelle tue biblioteche dal nome dell’autore. Non tutte le opere di OpenAlex sono state lette; alcune di queste possono essere tra le altre
    }
weavero-people-wtable-show-lib =
    .label = Mostra nella biblioteca
weavero-people-works-offline = Non ancora cercato. Elementi delle tue biblioteche con un autore di questo nome:
weavero-people-works-more = altri { $count }
weavero-people-works-search =
    .placeholder = Filtra per titolo, autore o rivista
# The Publications table's column titles, also the column menu's entries (ppcols140 part 7; $col: lib, year,
# title, authors, venue, cited). lib: the References' mark (in your libraries, with or without a PDF).
weavero-people-wcol =
    { $col ->
        [lib] Nelle tue biblioteche
        [year] Anno
        [title] Titolo
        [authors] Autore
        [venue] Titolo della pubblicazione
        [volume] Volume
        [pages] Pagine
        [issue] Fascicolo
        [attach] Allegati
        [annots] Annotazioni
       *[cited] Citazioni
    }
weavero-people-wcol-menu =
    .label =
        { $col ->
            [lib] Nelle tue biblioteche
            [year] Anno
            [title] Titolo
            [authors] Autore
            [venue] Titolo della pubblicazione
            [volume] Volume
            [pages] Pagine
            [issue] Fascicolo
            [attach] Allegati
            [annots] Annotazioni
           *[cited] Citazioni
        }
weavero-people-works-funnel-tip = Filtra le pubblicazioni
weavero-people-works-mark =
    { $kind ->
        [pdf] Nelle tue biblioteche, con il PDF
        [nopdf] Nelle tue biblioteche, senza PDF
        [lib] Nelle tue biblioteche; Zotero non ha ancora caricato quella biblioteca
       *[web] Non trovato nelle tue biblioteche
    }
weavero-people-wtable-open-tip =
    { $how ->
        [pdf] Doppio clic per aprire il PDF
        [epub] Doppio clic per aprire l’EPUB
        [snapshot] Doppio clic per aprire la pagina web salvata
        [online] Doppio clic per visualizzare online
        [doi] Doppio clic per aprire su doi.org
        [openalex] Doppio clic per aprire su OpenAlex
        [lookup] Doppio clic per cercarlo online
       *[file] Doppio clic per aprire l’allegato
    }
weavero-people-works-filter =
    { $filter ->
        [kind] Biblioteca
        [type] Tipo
        [venue] Rivista
        [year] Anno
        [coauthor] Coautore
        [coll] Collezione
       *[decade] Decennio
    }
# Researcher page overview as Publications filters (people-wfilter.ts): see en-US.
weavero-people-wf-open-page =
    .label = Apri la pagina del ricercatore
weavero-people-wf-show-lib =
    .label = Mostra nella biblioteca
weavero-people-wf-state =
    { $state ->
        [hidden] Questi sono nascosti
       *[only] Sono mostrati solo questi
    }
# The ⓘ at the end of the "In your libraries, by author name" heading on a researcher page (people-wfilter.ts,
# MJT 2026-12-20 22:44): the gestures of the parts above the Publications, said once -- its first line, then one
# gesture a line; a click opens the online guide.
weavero-people-wf-help = Filtra le pubblicazioni qui sotto
weavero-people-wf-h-click = Clic: mostra solo queste pubblicazioni (di nuovo: mostra tutto)
weavero-people-wf-h-alt = Alt+clic: nascondi queste pubblicazioni (un clic su quelle nascoste: mostrale)
# $platform: mac or other.
weavero-people-wf-h-accel = { $platform ->
        [mac] ⌘-clic
       *[other] Ctrl+clic
    }: aggiungi queste pubblicazioni a quelle mostrate, o toglile
weavero-people-wf-h-shift = Maiusc+clic sul grafico: tutti gli anni dall’ultimo cliccato
weavero-people-wf-h-menu = Clic destro: la pagina di un coautore, una collezione nella biblioteca
weavero-people-wf-coll-in = In { $library }
weavero-people-works-nomatch = Nessuna pubblicazione corrisponde.
# The researcher's citation figures: $h, $i10, $cites (numbers); the tooltip says where they come
# from ($from: openalex, or works = computed from the $works works listed) and when ($date).
weavero-people-metrics = indice h { $h } · indice i10 { $i10 } · { $cites } citazioni
weavero-people-metrics-tip =
    { $from ->
        [works] Calcolato dalle { $works } pubblicazioni elencate, con i loro conteggi OpenAlex ({ $date }).
       *[openalex] OpenAlex, { $date }. Altre fonti contano diversamente.
    }
weavero-tip-head = { $name }:
weavero-people-stat-group = Gli indicatori del ricercatore
weavero-people-stat-h = Indice h
weavero-people-stat-i10 = Indice i10
weavero-people-stat-cites = Citazioni
weavero-people-stat-h-tip = { $value } delle sue pubblicazioni sono citate ciascuna almeno { $value } volte.
weavero-people-stat-i10-tip = Il numero delle sue pubblicazioni citate ciascuna almeno 10 volte.
weavero-people-stat-cites-tip = Quante volte sono citate in tutto le sue pubblicazioni.
weavero-people-stat-other = { $source }: { $value } ({ $date })
weavero-people-stat-src =
    { $from ->
        [works] Calcolato su { $works } pubblicazioni (OpenAlex) · { $date }
        [s2] Da Semantic Scholar · { $date }
        [scholar] Da Google Scholar · { $date }
       *[openalex] Da OpenAlex · { $date }
    }
weavero-people-ann-count =
    { $count ->
        [one] { $count } annotazione
       *[other] { $count } annotazioni
    }
weavero-people-ann-page = p. { $page }
weavero-people-ann-open = Apri l’annotazione
weavero-people-ann-open-tip = Doppio clic per aprire l’annotazione nel suo file
weavero-people-note-twice = Questa nota è aperta anche altrove. Modificala lì.
weavero-people-note-twice-go = Vai lì
weavero-people-note-twice-go-tip = Mostra la nota dove può essere modificata
# A publication's times cited (OpenAlex's count at the last Refresh; its tooltip names it and the day).
weavero-people-work-cited =
    { $count ->
        [one] Citato una volta
       *[other] Citato { $count } volte
    }
weavero-people-scope-part =
    { $part ->
        [all] Tutte
        [listed] In elenco
        [unread] Non lette da OpenAlex
        [lib] Nelle tue biblioteche
       *[oa] Solo online
    }
weavero-people-scope-tip =
    { $part ->
        [all] Tutte le pubblicazioni: { $count }
        [listed] Pubblicazioni in elenco: { $count }
        [lib] Nelle tue biblioteche: { $count }
       *[oa] Solo online: { $count }
    }
weavero-people-scope-from =
    { $source ->
        [oa] Da OpenAlex
        [epmc] Da Europe PMC
       *[both] { $oa } da OpenAlex, { $epmc } da Europe PMC
    }
weavero-people-scope-all-hint = Clic: mostra tutte le pubblicazioni
weavero-people-scope-now = Mostrate ora: { $shown } di { $count }
weavero-people-scope-nothing = Nessuna pubblicazione con i filtri attuali
weavero-people-scope-group = Pubblicazioni mostrate
weavero-people-scope-share = { $lib } nelle tue biblioteche + { $online } solo online
weavero-people-scope-of = { $lib } pubblicazioni su { $count }
weavero-people-scope-how = Le pubblicazioni dell’elenco, ciascuna contata una volta
weavero-people-scope-source =
    { $part ->
        [oa] { $count } da OpenAlex
       *[lib] { $count } nelle tue biblioteche
    }
weavero-people-scope-sum =
    { $part ->
        [oalib] Da OpenAlex e nelle tue biblioteche: { $count }
        [oa] Solo da OpenAlex: { $count }
        [lib] Solo nelle tue biblioteche: { $count }
        [epmclib] Da Europe PMC e nelle tue biblioteche: { $count }
       *[epmc] Solo da Europe PMC: { $count }
    }
weavero-people-scope-listed = Delle { $total } pubblicazioni di OpenAlex ne sono state lette { $read }, risalendo al { $year }: le più vecchie non sono contate qui.
weavero-people-scope-least = { $count }+ pubblicazioni
weavero-people-scope-since = { $percent } dal { $year }
weavero-people-scope-of-since = { $lib } pubblicazioni su { $count } dal { $year }
weavero-people-scope-unread =
    { $part ->
        [none] Non letto da OpenAlex: possono essercene altre
       *[some] Letto in parte da OpenAlex: possono essercene altre
    }
weavero-people-scope-read = (pubblicazioni lette)
weavero-people-read-busy =
    { $kind ->
        [grants] Lettura di OpenAlex: { $read } finanziamenti su { $total }…
        [epmc] Lettura di Europe PMC: { $read } pubblicazioni su { $total }…
       *[works] Lettura di OpenAlex: { $read } pubblicazioni su { $total }…
    }
weavero-people-read-cut =
    { $kind ->
        [grants] { $year ->
            [none] { $read } finanziamenti su { $total } letti da OpenAlex
           *[other] { $read } finanziamenti su { $total } letti da OpenAlex, risalendo al { $year }
        }
        [epmc] { $read } pubblicazioni su { $total } lette da Europe PMC, risalendo al { $year }
       *[works] { $read } pubblicazioni su { $total } lette da OpenAlex, risalendo al { $year }
    }
weavero-people-read-tip =
    { $kind ->
        [grants] { $year ->
            [none] I più vecchi mancano qui.
           *[other] I più vecchi mancano qui. Anche del { $year } possono mancarne alcuni.
        }
        [epmc] Le più vecchie mancano nell’elenco e in tutti i conteggi, a meno che OpenAlex non le abbia. Anche del { $year } possono mancarne alcune.
       *[works] Le più vecchie mancano nell’elenco, nel grafico e in tutti i conteggi. Anche del { $year } possono mancarne alcune.
    }
weavero-people-read-open =
    { $kind ->
        [lack] { $read } pubblicazioni lette da OpenAlex, ma non ancora per tutti i profili
        [grants] { $read } finanziamenti letti da OpenAlex: possono essercene altri
       *[works] { $read } pubblicazioni lette da OpenAlex: possono essercene altre
    }
weavero-people-read-open-tip =
    { $kind ->
        [lack] Questo ricercatore ha un profilo OpenAlex le cui pubblicazioni non sono state lette. Mancano nell’elenco, nel grafico e in tutti i conteggi.
        [grants] OpenAlex non ha indicato quanti ne ha. Qui possono mancarne di più vecchi.
       *[works] OpenAlex non ha indicato quante ne ha. Possono mancarne di più vecchie nell’elenco, nel grafico e in tutti i conteggi.
    }
weavero-people-read-why =
    { $why ->
        [max] Weavero ne legge al massimo { $max }
        [off] OpenAlex è disattivato nelle impostazioni di Weavero
        [offepmc] Europe PMC è disattivato nelle impostazioni di Weavero
        [limit] Limite giornaliero di OpenAlex raggiunto: si può riprendere dopo { $time }
       *[failed] la lettura è stata interrotta da un errore
    }
weavero-people-read-rest = Leggi il resto
weavero-people-scope-first =
    { $count ->
        [1] 1 pubblicazione conta solo con i suoi primi tre autori. «Cerca online» la completa.
       *[other] { $count } pubblicazioni contano solo con i loro primi tre autori. «Cerca online» le completa.
    }
weavero-people-scope-coauthors = Coautori
weavero-people-scope-collections = Nelle tue collezioni
weavero-people-scope-career = Intera carriera
weavero-people-pane-lib-title = Nelle tue biblioteche, per nome dell’autore
weavero-people-pane-wk-items =
    { $count ->
        [one] { $count } elemento
       *[other] { $count } elementi
    }
weavero-people-ip-label = Pubblicazione selezionata
weavero-people-ip-empty = Seleziona una pubblicazione per vederne i dettagli
weavero-people-ip-count =
    { $count ->
        [0] Nessuna pubblicazione in questa vista
        [1] 1 pubblicazione in questa vista
       *[other] { $count } pubblicazioni in questa vista
    }
weavero-people-ip-selected =
    { $count ->
        [1] 1 pubblicazione selezionata
       *[other] { $count } pubblicazioni selezionate
    }
weavero-people-ip-doi = DOI
weavero-people-ip-preprint = Preprint
weavero-people-ip-preprint-how = stesso titolo e stessi autori
weavero-people-ip-cited =
    { $count ->
        [one] Citato una volta (OpenAlex, { $date })
       *[other] Citato { $count } volte (OpenAlex, { $date })
    }
weavero-people-ip-more = altri { $count }
weavero-people-ip-why-note = { $name } ha firmato tutte le pubblicazioni di questo elenco e non conta nel punteggio.
weavero-people-ip-short-add = Aggiungi
weavero-people-ip-short-show = Mostra
weavero-people-ip-children = Allegati e note
weavero-people-ip-colltags = Collezioni e tag
weavero-people-ip-notinlib = Non trovato nelle tue biblioteche
weavero-people-ip-abstract = Abstract
weavero-people-ip-abstract-from =
    { $date ->
        [none] Da { $source ->
            [aps] la pagina del congresso APS
           *[other] { $source }
        }
       *[other] Da { $source ->
            [aps] la pagina del congresso APS
           *[other] { $source }
        } · { $date }
    }
weavero-people-ip-matched =
    { $how ->
        [doi] Trovato tramite DOI
        [pmid] Trovato tramite PMID
        [volpage] Trovato tramite rivista, volume e pagina
        [approx] Trovato tramite un titolo simile
       *[title] Trovato tramite titolo e primo autore
    }
# Semantic Scholar's figures, asked for on a click: $h, $cites (numbers), $date, $url (the profile);
# why it failed: $why = nodoi, nomatch, error ($error: the error).
weavero-people-oa-figures = OpenAlex: indice h { $h } · indice i10 { $i10 } · { $cites } citazioni
weavero-people-fig-profiles = Per i suoi { $count } profili OpenAlex insieme.
weavero-people-s2-figures = Semantic Scholar: indice h { $h } · { $cites } citazioni
weavero-people-s2-tip = Semantic Scholar, { $date }: { $url }
weavero-people-s2-how =
    { $of ->
        [0] Trovato tramite le sue pubblicazioni con DOI.
       *[other] Trovato tramite le sue pubblicazioni con DOI: { $shared } su { $of } portano questo numero autore.
    }
weavero-people-s2-others =
    { $n ->
        [one] Un altro numero autore porta lì il suo nome, su meno pubblicazioni.
       *[other] Altri { $n } numeri autore portano lì il suo nome, ciascuno su meno pubblicazioni.
    }
weavero-people-last-try = Ultimo tentativo, { $date }: { $why }
weavero-people-s2-failed =
    { $why ->
        [nodoi] Nessuna delle sue pubblicazioni ha un DOI con cui cercarlo.
        [nomatch] Semantic Scholar non ha una scheda che sia chiaramente la sua.
        [busy] Semantic Scholar è occupato. Riprova tra un minuto.
        [busyNoKey] Semantic Scholar rifiuta la maggior parte delle richieste fatte senza chiave.
       *[error] Impossibile raggiungere Semantic Scholar.
    }
weavero-people-s2-addkey = Aggiungi la tua chiave gratuita nelle Impostazioni.
weavero-people-s2-failed-tip = Risposta di Semantic Scholar: { $error }
# Google Scholar: the researcher's public profile, read on a click. $h, $i10, $cites (numbers), $date,
# $url (the profile); why reading failed: $why = refused (a refusal or a robot check), error ($error).
weavero-people-gs-add = Aggiungi profilo Google Scholar
weavero-people-gs-add-tip = Indica l’indirizzo del suo profilo pubblico Google Scholar: la prima pagina viene letta una volta, per i dati e per verificare che sia il suo
weavero-people-gs-add-prompt = Incolla l’indirizzo del suo profilo Google Scholar (scholar.google.com/citations?user=…):
weavero-people-id-bad = Questo identificativo è incompleto o non è di questo tipo.
# Beside a field with unsaved text, when another value is to be edited: this one stays open.
weavero-people-edit-first = Salva o annulla prima questo valore.
weavero-people-gs-bad = Non è l’indirizzo di un profilo Google Scholar.
weavero-people-gs-find = Cerca su Google Scholar
weavero-people-gs-find-tip = Cerca { $name } su Google Scholar nel browser (Google chiede di accedere). Lì puoi abbreviare o cambiare la ricerca. Copia l’indirizzo del profilo: viene inserito qui al tuo ritorno.
weavero-people-gs-pasted = Inserito dagli appunti. Salva per conservarlo.
weavero-people-prof-add = Aggiungi profilo…
weavero-people-prof-add-tip = Aggiungi la sua pagina su un altro sito, dal suo indirizzo
weavero-people-prof-prompt = Incolla l’indirizzo del suo profilo ({ $sites }):
weavero-people-prof-bad =
    { $site ->
        [none] Non è l’indirizzo di un profilo su uno di questi siti.
       *[other] È una pagina di { $site }, ma non di un profilo.
    }
weavero-people-fact-other-profiles = Altri profili
weavero-people-gs-read-on = Dati di Google Scholar letti il { $date }
weavero-people-gs-figures = Google Scholar: indice h { $h } · indice i10 { $i10 } · { $cites } citazioni
weavero-people-gs-tip = Google Scholar, { $date } – { $url }
weavero-people-gs-failed =
    { $why ->
        [refused] Google Scholar ha rifiutato la pagina (può chiedere di dimostrare di non essere un robot): apri il profilo nel browser.
       *[error] Google Scholar non ha risposto: { $error }
    }
weavero-people-gsq-title = È questo il suo profilo Google Scholar?
weavero-people-gsq-line =
    { $kind ->
        [unread] Le sue pubblicazioni non sono ancora state confrontate.
        [refused] Google Scholar non ha mostrato questa pagina (può chiedere di dimostrare che non sei un robot): non è stata verificata.
        [error] Non è stato possibile leggere la pagina: non è stata verificata.
        [name] Il nome sul profilo è diverso da quello qui.
        [empty] Non elenca alcuna pubblicazione da confrontare.
        [nothing] Qui non è nota alcuna sua pubblicazione da confrontare con le { $of } elencate.
        [none] Nessuna delle { $of } pubblicazioni elencate è nota qui.
        [titles] Le prime elencate:
       *[some] Pubblicazioni note qui: { $count } delle { $of } elencate.
    }
weavero-people-gsq-act =
    { $act ->
        [open] Apri il profilo
        [no] No
        [short] Sì
       *[yes] Sì, è il suo
    }
# On the profile's line in the Identifiers and Profiles, after its id; and the question's short form where there is no such line.
weavero-people-gsq-mark =
    { $kind ->
        [not] probabilmente non è il suo
        [busy] verifica…
       *[open] non confermato
    }
weavero-people-gsq-ask = Profilo Google Scholar?
weavero-people-gsq-show = Mostra questa riga in “Identificatori e profili”
weavero-people-gsq-busy = Verifica del profilo Google Scholar…
weavero-people-gsq-sure = { $count } delle { $of } pubblicazioni elencate nel profilo sono sue
weavero-people-notes =
    .placeholder = Le tue note su questo ricercatore
weavero-people-note-unsaved = Impossibile salvare questa nota. Weavero riprova ogni pochi secondi: tieni aperto Zotero.
weavero-people-pane-note-open = Fai clic per modificare questa nota formattata nella scheda Note
weavero-people-fact-country = Paese
weavero-people-fact-phd-country = Paese del dottorato
weavero-people-fact-birth-year = Anno di nascita
weavero-people-sort-tip = Criterio di ordinamento. I ricercatori il cui valore non è ancora noto vengono per ultimi.
weavero-people-sort-heading =
    .label = Ordina per
weavero-people-sort =
    .label = { $sort ->
            [first] Nome
            [added] Data di aggiunta (più recenti prima)
            [modified] Ultima modifica (più recenti prima)
            [items] Elementi nelle tue biblioteche (più numerosi prima)
            [institution] Istituzione (A–Z)
            [phdYear] Anno del dottorato (meno recenti prima)
            [birthYear] Anno di nascita (meno recenti prima)
           *[last] Cognome
        }
weavero-people-filter = { $filter ->
        [noOrcid] Senza ORCID iD
        [noIds] Senza identificatori
        [inLib] Nelle tue biblioteche
        [thesis] Tesi nelle tue biblioteche
        [advisor] Con supervisori
        [student] Con dottorandi
        [web] Con pagina web
        [conflict] Fonti in disaccordo
        [position] Posizione
        [institution] Istituzione
        [country] Paese
        [phdCountry] Paese del dottorato
        [birth] Decennio di nascita
       *[phd] Decennio del dottorato
    }
weavero-people-filter-tip = { $filter ->
        [noOrcid] Solo i ricercatori senza ORCID iD.
        [noIds] Solo i ricercatori senza alcun identificatore (ORCID, OpenAlex, IdRef, Wikidata): Cerca online elenca i profili con il loro nome.
        [inLib] Solo i ricercatori autori di almeno un elemento delle tue biblioteche (in base al nome).
        [thesis] Solo i ricercatori autori di una tesi delle tue biblioteche (in base al nome).
        [advisor] Solo i ricercatori con un legame verso un supervisore o co-supervisore del dottorato.
        [student] Solo i ricercatori con un dottorando: un proprio legame verso un dottorando, o il legame di supervisore di un altro ricercatore verso di loro.
        [web] Solo i ricercatori con una pagina web.
        [conflict] Solo i ricercatori con un dato le cui fonti non concordano, o un nuovo valore da verificare.
        [position] Solo i ricercatori con questa posizione.
        [institution] Solo i ricercatori di questa istituzione.
        [country] Solo i ricercatori la cui istituzione attuale si trova in questo paese.
        [phdCountry] Solo i ricercatori che hanno conseguito il dottorato in questo paese.
        [birth] Solo i ricercatori nati in questo decennio (Wikidata).
       *[phd] Solo i ricercatori che hanno conseguito il dottorato in questo decennio.
    }
weavero-people-filter-unknown = Sconosciuto
weavero-people-decade = Anni { $decade }
# people4 (MJT 2026-11-24): a researcher's name edited in place, the other forms of the name,
# the sort's label, the filter funnel. The title's tooltip: a click edits the name.
weavero-people-name-edit-tip = Clicca per modificare il nome
# Tooltip of the "you" mark beside a name the user typed.
weavero-people-name-mine-tip = Nome digitato da te: una ricerca online non lo cambia mai
# The two fields of the name being edited, as Zotero edits a creator.
weavero-people-name-last =
    .placeholder = Cognome
    .aria-label = Cognome
weavero-people-name-first =
    .placeholder = Nome
    .aria-label = Nome
weavero-people-name-empty = Un ricercatore deve avere un cognome: il nome non è stato modificato.
# The row of the other forms of the name (ORCID, OpenAlex, Wikidata, the user's items, the user's own).
weavero-people-fact-other-names = Altri nomi
# A source of a form of the name: how the creators of the user's libraries write it.
weavero-people-source-items = i tuoi elementi
# A source of a value: the alerts file (Settings → Feeds), whose followed authors a Build reads, with their ids.
weavero-people-source-radar = file degli avvisi
# The plain label before the sort button; the button shows the order alone ($sort as in weavero-people-sort).
weavero-people-sort-label = Ordine:
weavero-people-sort-current = { $sort ->
        [first] Nome
        [added] Data di aggiunta
        [modified] Ultima modifica
        [items] Elementi nelle tue biblioteche
        [institution] Istituzione
        [phdYear] Anno del dottorato
        [birthYear] Anno di nascita
       *[last] Cognome
    }
# The funnel beside the sort: its tooltip and spoken name, and its popup's name.
weavero-people-funnel-tip = Filtra i ricercatori
# The funnel's popup: the hint at the top left; Clear (the popup stays open); the red × (Clear and Close).
weavero-people-filter-hint = Alt+clic per escludere
weavero-people-filter-hint-tags = Alt+clic per escludere; i tag non possono essere esclusi
weavero-people-filter-clear-all = Cancella
    .title = Cancella tutti i filtri dei ricercatori (questa finestra resta aperta)
    .aria-label = Cancella tutti i filtri dei ricercatori
weavero-people-filter-clear-close = Cancella e chiudi
# Tooltip of a value's chip. $value: the value (a position, a country, a decade, Unknown...); $count: the researchers with it.
weavero-people-filter-value-tip =
    { $value } ({ $count })
    Clic: solo questo. { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    }: aggiungi. Alt+clic: escludi.
# The last line of the tooltip of an entry of the Researchers page's left pane. $platform: mac or other.
weavero-people-pick-tip = Clic: solo questo. { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    }: aggiungi.
weavero-people-filter-tile-tip = { $value } ({ $count })
# Researchers, the right pane (see en-US).
weavero-people-pane-none = Nessun ricercatore selezionato
weavero-people-pane-count =
    { $count ->
        [one] { $count } ricercatore selezionato
       *[other] { $count } ricercatori selezionati
    }
weavero-people-pane-open = Apri
# A researcher's page (ppcols140): the accessible names of the drag handles between its two tracks and
# between its Publications and their item pane (a drag resizes, a double-click resets).
weavero-people-split-label = Ridimensiona le colonne
weavero-people-ip-split-label = Ridimensiona il riquadro degli elementi
weavero-people-psplit-label = Ridimensiona le pubblicazioni
weavero-people-psplit-views = Cosa mostra la pagina
weavero-people-psplit-view =
    { $show ->
        [fold] Solo dettagli
        [both] Dettagli e { $tab }
       *[max] Solo { $tab }
    }
weavero-people-psplit-pill = { $view } · trascina per ridimensionare
weavero-people-pane-toggle =
    { $state ->
        [open] Nascondi il riquadro dei dettagli
       *[closed] Mostra il riquadro dei dettagli
    }
# The tooltip of the left pane's toggle, as weavero-pane-toggle-collections in the library tab (the details
# pane's toggle says Zotero's own toggle-item-pane; weavero-people-pane-toggle only where Zotero lacks it).
weavero-people-side-toggle = Apri/Chiudi riquadro di navigazione
# The right pane's part on a researcher's items in your libraries (MJT 2026-12-02, people-pane.ts). A "work" is
# one publication: its copies in several libraries (the same DOI, or the same title and year) count once. The
# section's title stays weavero-people-dupe-items (how many items).
# $count: the works.
weavero-people-pane-wk-count =
    { $count ->
        [1] 1 pubblicazione
       *[other] { $count } pubblicazioni
    }
# $mine, $groups: how many of the works have a copy in My Library, in a group library (a work in both counts in both).
weavero-people-pane-wk-split = { $mine } nella Biblioteca personale · { $groups } nelle biblioteche dei gruppi
# The bar chart's tooltip on one year, or on a group of years. $year: "2003" or "1990–1994"; $count: its works.
weavero-people-pane-wk-year =
    { $count ->
        [1] { $year }: 1 pubblicazione
       *[other] { $year }: { $count } pubblicazioni
    }
# The chart's name for screen readers. $list: each year with its works, as weavero-people-pane-wk-year writes them.
weavero-people-pane-wk-chart = Pubblicazioni per anno: { $list }
# The parts' headings.
weavero-people-pane-wk-coauthors = Coautori nelle tue biblioteche
weavero-people-pane-wk-venues = Pubblicato in
weavero-people-pane-wk-collections = Nelle collezioni
weavero-people-pane-wk-latest =
    { $source ->
        [openalex] Pubblicazioni più recenti
       *[library] Pubblicazioni più recenti nelle tue biblioteche
    }
# A co-author's chip tooltip. $name: the co-author; $count: the works they share with the researcher.
weavero-people-pane-wk-coauthor-tip =
    { $count ->
        [1] 1 pubblicazione in comune
       *[other] { $count } pubblicazioni in comune
    }
# Its line for the publications that bear the co-author's name under another OpenAlex profile, not in the count.
weavero-people-pane-wk-coauthor-also =
    { $count ->
        [1] 1 altra pubblicazione con lo stesso nome: può trattarsi di un’altra persona o di un altro profilo OpenAlex della stessa
       *[other] { $count } altre pubblicazioni con lo stesso nome: può trattarsi di un’altra persona o di un altro profilo OpenAlex della stessa
    }
# Its second line when the co-author is a researcher of the tab.
weavero-people-pane-wk-coauthor-open = Fai clic per aprire la sua pagina.
# A collection's tooltip. $library: the library that holds it.
weavero-people-pane-wk-collection-tip = Mostra questa collezione in { $library }
weavero-people-pane-wk-more-coauthors =
    { $count ->
        [one] { $count } coautore in più non mostrato
       *[other] { $count } coautori in più non mostrati
    }
weavero-people-pane-wk-more-venues =
    { $count ->
        [one] { $count } rivista o editore in più non mostrato
       *[other] { $count } riviste o editori in più non mostrati
    }
weavero-people-pane-wk-more-collections =
    { $count ->
        [one] { $count } collezione in più non mostrata
       *[other] { $count } collezioni in più non mostrate
    }
# The "×2" badge after a latest work, for screen readers. $count: its copies.
weavero-people-pane-wk-copies = { $count } copie nelle tue biblioteche
# The button under the part, and its tooltip. $library: the library it searches; $name: the researcher's last name.
# Researchers, page modes and family-tree dates (see en-US).
weavero-people-page-done = Fine
weavero-people-lt-when =
    { $kind ->
        [range] { $type } { $from }–{ $to }
        [from] { $type } dal { $from }
        [until] { $type } fino al { $to }
        [unknown] { $type } { $from }?
       *[end] { $type } { $to }
    }
weavero-people-lt-when-tip = { $date }: la fonte non dice se il legame è iniziato o finito in quell’anno.
weavero-people-lt-edge-of = { $label } ({ $mentor })
# Researchers, the Google Contacts design, step 2 (see en-US).
weavero-people-nav =
    { $view ->
        [followed] Seguiti
        [check] Da verificare
        [queue] Collegamenti suggeriti
        [dupes] Duplicati
        [conflict] Fonti in disaccordo
        [noOrcid] Senza ORCID
        [notes] Con note
       *[all] Ricercatori
    }
weavero-people-nav-head =
    { $group ->
        [manage] Correggi e gestisci
       *[browse] Sfoglia per
    }
weavero-people-dupe-none = Nessun possibile duplicato.
weavero-people-fchip =
    { $state ->
        [out] { $filter }: non { $value }
       *[in] { $filter }: { $value }
    }
weavero-people-fchip-toggle =
    { $state ->
        [out] Non: { $filter }
       *[in] { $filter }
    }
weavero-people-fchip-remove = Rimuovi questo filtro
weavero-people-sel =
    { $act ->
        [follow] Segui
        [unfollow] Non seguire più
        [merge] Unisci
       *[all] Seleziona tutto
    }
weavero-people-sel-count =
    { $count ->
        [one] { $count } selezionato
       *[other] { $count } selezionati
    }
weavero-people-sel-merge-tip = Spunta esattamente due ricercatori per unirli
weavero-people-sel-merge-into =
    .label = Unisci in { $name }
weavero-people-sel-row = Seleziona { $name }
weavero-people-row-act =
    { $act ->
        [follow] Segui
        [unfollow] Non seguire più
        [edit] Modifica
       *[more] Altre azioni
    }
weavero-people-row-menu =
    .label = { $act ->
            [open] Apri
            [edit] Modifica
            [follow] Segui
            [unfollow] Non seguire più
            [check] Segna da verificare
            [checked] Segna come verificato
            [refresh] Cerca di nuovo online
            [self] Sono io
            [notself] Non sono io
            [guide] Guida in linea: filtri
           *[remove] Rimuovi…
        }
weavero-people-table-colmenu =
    .label = { $col ->
            [name] Nome
            [disagree] Disaccordo
            [institution] Istituzione
            [country] Paese
            [papers] Nelle tue biblioteche
            [papersMine] Biblioteca personale
            [papersGroups] Biblioteche dei gruppi
            [advisor] Supervisore del dottorato
           *[phd] Anno del dottorato
        }
weavero-people-table-colreset =
    .label = Ripristina le colonne predefinite
# Researchers' tags (see en-US).
weavero-people-tags = Tag
weavero-people-tags-col =
    .label = Tag
weavero-people-tagsel-none = Nessun tag da mostrare
weavero-people-tagsel-actions =
    .title = Azioni
weavero-people-tagsel-deselect =
    .label = Deseleziona tutto
weavero-people-tag-menu =
    .label = { $act ->
            [color] Assegna un colore
            [nocolor] Rimuovi il colore
            [position] Posizione
            [rename] Rinomina tag…
           *[delete] Elimina tag…
        }
weavero-people-tag-add =
    .placeholder = Aggiungi un tag
weavero-people-tag-remove = Rimuovi { $name }
weavero-people-bulk-tag = Tag
weavero-people-bulk-tag-new =
    .label = Nuovo tag…
weavero-people-tag-new-prompt = Assegna ai ricercatori selezionati il tag:
weavero-people-tag-rename-prompt = Rinomina «{ $name }» per tutti i ricercatori:
weavero-people-tag-delete-ask =
    { $count ->
        [one] Rimuovere il tag «{ $name }» da { $count } ricercatore?
       *[other] Rimuovere il tag «{ $name }» da { $count } ricercatori?
    }
weavero-people-tag-colors-full = Al massimo nove tag hanno un colore.
weavero-pref-people-enable =
    .aria-label = Attiva Ricercatori
weavero-pref-people-desc = Una scheda di ciò che sai sui ricercatori, con le fonti. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-people-toolbar-button =
    .label = Pulsante Ricercatori nella barra degli strumenti del riquadro delle collezioni
weavero-pref-people-toolbar-button-desc = Apre la scheda Ricercatori; <strong>Ctrl/Cmd+clic</strong> la apre accanto.
weavero-pref-people-map =
    .label = Scheda Connessioni nella pagina di un ricercatore
weavero-pref-people-map-desc = Una mappa della sua famiglia accademica e dei suoi coautori.
weavero-pref-people-names-desc = Come ogni parte della scheda Ricercatori scrive un nome. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-sources-desc = Ciò che Weavero chiede online. Dettagli: fai clic su un nome. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-source-gives =
    { $source ->
        [openalex] Pubblicazioni, citazioni, articoli che citano
        [orcid] Posizioni, istituzioni, dottorato, siti
        [hal] Identificatore HAL (archivio francese)
        [zbmath] Matematica, meccanica: campi e id.
        [thesesfr] Tesi francesi: relatori e studenti
        [idref] Id. biblioteche francesi, anno di nascita
        [wikidata] Relatori, dottorandi, profili su altri siti
        [s2key] Citazioni, abstract. La tua chiave: inserita
        [s2] Citazioni, abstract; senza chiave quasi mai
        [epmc] Scienze della vita: articoli e abstract
        [inspire] Alte energie: incarichi, dottorato
        [anr] Fondi francesi, per ORCID iD o nome
        [ads] Astronomia, fisica. <a data-l10n-name="key-field">Serve la tua chiave</a>
        [adskey] Astronomia, fisica. <a data-l10n-name="key-field">Con chiave</a>
       *[scholar] Le citazioni di un profilo, solo se fai clic
    }
weavero-pref-source-today =
    { $n ->
        [0] oggi nessuna
       *[other] oggi { $n }
    }
    .title = Richieste inviate oggi
# As above, for a service that says how many requests are left today.
weavero-pref-source-left = { $n } oggi, { $left } rimaste
weavero-pref-ads-key = Chiave SciX (NASA ADS):
weavero-pref-ads-key-desc = Per articoli citanti e riferimenti, in astronomia e fisica. <a data-l10n-name="key-page">Ottieni una chiave</a> <a data-l10n-name="guide-link" title="Scopri di più">Scopri di più</a>
weavero-pref-sources-links = Solo link (aperti nel browser)
weavero-pref-sources-links-desc = CNKI, Baidu Scholar, ResearchGate, Scopus…: Weavero non li legge mai.
# The user's own OpenAlex key (oakey140): the field's label, then one line with a link to
# OpenAlex's key page (<a data-l10n-name="key-page">; its address is in prefs.html).
weavero-pref-people-openalex-key = Chiave OpenAlex:
weavero-pref-people-openalex-key-desc = Circa 10.000 richieste al giorno; senza chiave, 1.000. <a data-l10n-name="key-page">Chiave gratuita</a> <a data-l10n-name="guide-link" title="Approfondisci">Approfondisci</a>
weavero-pref-people-s2-key = Chiave Semantic Scholar:
weavero-pref-people-s2-key-desc = 1 richiesta al secondo; senza chiave, un limite comune. <a data-l10n-name="key-page">Richiedi una chiave</a> <a data-l10n-name="guide-link" title="Approfondisci">Approfondisci</a>
# Data Sources: the user's own email address, sent to Crossref alone (lib/crossref-mail.ts). One line each.
weavero-pref-crossref-mail = Email per Crossref:
weavero-pref-crossref-mail-desc = Facoltativo. Con un indirizzo, Crossref accetta più richieste alla volta.
weavero-pref-crossref-mail-sent = Inviata solo a Crossref, che può collegare le richieste a te. <a data-l10n-name="guide-link" title="Approfondisci">Approfondisci</a>
weavero-pref-crossref-mail-bad = Non è un indirizzo email. Non viene usato.
weavero-pref-key-state =
    { $state ->
        [checking] Verifica in corso…
        [ok] Chiave accettata.
        [left] { $left ->
            [one] Chiave accettata: resta { $left } richiesta oggi.
           *[other] Chiave accettata: restano { $left } richieste oggi.
        }
        [inactive] { $service } non ha ancora attivato questa chiave: guarda il tuo account sul suo sito.
        [busy] Verifica impossibile ora: { $service } è occupato. Riprova tra un minuto.
        [shape] Questa non può essere una chiave: controlla di averla copiata per intero.
       *[unreachable] Impossibile raggiungere { $service }. Riprova più tardi.
    }
weavero-pref-key-checked = { $said } Verificata: { $date }.
weavero-pref-key-check = Verifica
weavero-key-kept =
    { $state ->
        [lost] Impossibile aprire la chiave salvata su questo computer: inseriscila di nuovo.
       *[session] Non salvata: questa chiave viene usata fino alla chiusura di Zotero.
    }
weavero-pref-people-names-list = Elenco dei ricercatori
weavero-pref-people-names-heading = Titolo della pagina di un ricercatore
weavero-pref-people-names-links = Legami (supervisori del dottorato, dottorandi…)
weavero-pref-people-names-tree = Albero genealogico accademico
weavero-pref-people-names-last =
    .label = Cognome, Nome
weavero-pref-people-names-first =
    .label = Nome Cognome

# Backup dei dati di Weavero (modules/backups.ts).
weavero-pref-backups-title = Backup
weavero-pref-backups-desc = I backup di Zotero escludono Weavero: fa i propri. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-backups-auto =
    .label = Esegui il backup automaticamente
weavero-pref-backups-auto-desc = Ogni giorno e prima di ogni aggiornamento, copia di dati e impostazioni.
weavero-pref-backups-keep-lead = Conserva gli ultimi
weavero-pref-backups-keep-unit = { $count ->
        [one] backup giornaliero
       *[other] backup giornalieri
    }
weavero-pref-backups-keep-desc = Degli altri backup si tengono gli ultimi 5 di ogni tipo.
weavero-pref-backups-actions-title = I tuoi backup
weavero-pref-backups-now = Esegui backup ora
weavero-pref-backups-restore = Ripristina…
weavero-pref-backups-export = Esporta…
weavero-pref-backups-import = Importa…
weavero-pref-backups-open = Apri cartella
weavero-pref-backups-where = I backup sono conservati in { $path }
weavero-pref-backups-last = Ultimo backup: { $date } ({ $reason }). { $count ->
        [one] { $count } backup
       *[other] { $count } backup
    }, { $size } in totale.
weavero-pref-backups-none = Ancora nessun backup.
weavero-pref-backups-last-error = L’ultimo backup non è riuscito ({ $date }): { $error }
weavero-pref-backups-restored = { $kind ->
        [import] Importato il { $date } dal file salvato come { $from }. Per annullare, ripristina il backup “prima di un’importazione” del { $pre }.
       *[other] Ripristinato il { $date } dal backup del { $from }. Per annullare, ripristina il backup “prima di un ripristino” del { $pre }.
    }
weavero-pref-backups-pending = { $kind ->
        [import] Un’importazione attende il riavvio di Zotero.
       *[other] Un ripristino del backup del { $date } attende il riavvio di Zotero.
    } Weavero lo scrive prima di leggere i suoi dati, così nulla di ciò che ha ancora in memoria può sovrascriverlo.
weavero-pref-backups-pending-restart = Riavvia Zotero ora
weavero-pref-backups-pending-cancel = Annulla il ripristino
weavero-pref-backups-working = Backup in corso…
weavero-pref-backups-backed-up = Backup eseguito: { $date }.
weavero-pref-backups-exported = Scritto: { $path }
weavero-pref-backups-staged = Fatto: Weavero lo ripristina al prossimo avvio di Zotero.
weavero-pref-backups-cancel-failed = Il ripristino non è stato annullato: Weavero non ha potuto rimuovere il suo file. Fai di nuovo clic su «Annulla il ripristino» prima di riavviare Zotero.
weavero-pref-backups-cancel-starting = Il ripristino non è stato annullato: Weavero è ancora in fase di avvio. Riprova tra un momento.
weavero-pref-backups-failed = Non ha funzionato: { $error }
weavero-pref-backups-checking = Verifica del backup…
weavero-pref-backups-held = Un altro programma tiene aperto uno dei file di Weavero, quindi ora non si può mostrare che cosa cambierebbe. Riprova più tardi.
weavero-pref-backups-pick = Scegli un backup: qui sotto vedi cosa cambierebbe ripristinandolo.
weavero-pref-backups-no-backups = Non c’è ancora nessun backup da ripristinare.
weavero-pref-backups-from-file = Dal file { $file }, creato il { $date } da Weavero { $version }. Cosa cambierebbe importandolo:
weavero-pref-backups-opt-data =
    .label = Dati
weavero-pref-backups-opt-settings =
    .label = Impostazioni
weavero-pref-backups-go-restore = Ripristina questo backup…
weavero-pref-backups-go-import = Importa questo file…
weavero-pref-backups-cancel = Annulla
weavero-backups-ask-title = Ripristina un backup di Weavero
weavero-backups-ask-restore = Ripristinare { $what ->
        [data] i dati di Weavero
        [settings] le impostazioni di Weavero
       *[both] i dati e le impostazioni di Weavero
    } dal backup del { $date }? Ciò che hai ora viene salvato prima.
weavero-backups-ask-import-title = Importa dati di Weavero
weavero-backups-ask-import = Sostituire { $what ->
        [data] i dati di Weavero
        [settings] le impostazioni di Weavero
       *[both] i dati e le impostazioni di Weavero
    } con il contenuto di { $file }? Ciò che hai ora viene salvato prima.
weavero-backups-ask-restart = Riavvia Zotero ora
weavero-backups-ask-later = Al prossimo avvio
weavero-backups-export-title = Esporta i dati di Weavero
weavero-backups-import-title = Importa i dati di Weavero
# Reset All Settings to Default, Restore Settings from a Saved Copy (modules/prefs-reset.ts): see en-US.
weavero-pref-prefs-reset-title = Ripristina le impostazioni
weavero-pref-prefs-reset-desc = Ogni impostazione di Weavero al predefinito; i dati restano.
weavero-pref-prefs-reset-button = Ripristina tutte le impostazioni predefinite…
weavero-pref-prefs-restore-button = Ripristina le impostazioni da una copia salvata…
weavero-prefs-reset-warn-title = Ripristinare le impostazioni di Weavero?
weavero-prefs-reset-warn-intro =
    { $count ->
        [1] L’impostazione di Weavero che hai modificato torna al valore predefinito.
       *[other] Le { $count } impostazioni di Weavero che hai modificato tornano ai valori predefiniti.
    }
weavero-prefs-reset-warn-data = I tuoi dati restano come sono.
weavero-prefs-reset-warn-state = Le tue finestre, schede e riquadri restano come sono.
weavero-prefs-reset-warn-saved = Le impostazioni attuali vengono prima salvate in { $path }.
weavero-prefs-reset-warn-restart = Alcune impostazioni cambiano solo dopo il riavvio di Zotero.
weavero-prefs-reset-warn-ok = Ripristina le impostazioni
weavero-prefs-reset-failed-title = Le impostazioni di Weavero non sono state ripristinate
weavero-prefs-reset-failed = Non è stato possibile salvare le impostazioni attuali in { $path }, quindi non è stato ripristinato nulla. Verifica che la cartella sia scrivibile e che il disco non sia pieno, poi riprova.
weavero-prefs-reset-done-title = Le impostazioni di Weavero sono state ripristinate
weavero-prefs-reset-done = { $count ->
        [1] { $count } impostazione è tornata al suo valore predefinito.
       *[other] { $count } impostazioni sono tornate ai loro valori predefiniti.
    } Le impostazioni precedenti sono salvate in { $path }.
weavero-prefs-reset-done-failed = { $count ->
        [1] Non è stato possibile ripristinare { $count } impostazione: { $keys }.
       *[other] Non è stato possibile ripristinare { $count } impostazioni: { $keys }.
    }
weavero-prefs-reset-done-restart = Alcune impostazioni cambiano solo dopo il riavvio di Zotero.
weavero-prefs-reset-later = Più tardi
weavero-prefs-reset-status-nothing = Tutte le impostazioni di Weavero hanno già i loro valori predefiniti.
weavero-prefs-reset-status = { $failed ->
        [0] { $count ->
            [1] Ripristinato: { $count } impostazione è tornata al suo valore predefinito.
           *[other] Ripristinato: { $count } impostazioni sono tornate ai loro valori predefiniti.
        }
       *[other] Ripristinato: { $count } impostazioni sono tornate ai loro valori predefiniti, { $failed } non è stato possibile ripristinarle.
    } Impostazioni precedenti: { $path }
weavero-prefs-restore-pick-title = Ripristina le impostazioni di Weavero
weavero-prefs-restore-warn-title = Ripristinare le impostazioni di Weavero da una copia?
weavero-prefs-restore-warn-intro = { $count ->
        [1] { $count } impostazione riprende il valore salvato in { $file } il { $date }.
       *[other] { $count } impostazioni riprendono i valori salvati in { $file } il { $date }.
    }
weavero-prefs-restore-warn-kept = I tuoi dati, finestre, schede e riquadri restano come sono.
weavero-prefs-restore-warn-saved = Le impostazioni attuali vengono prima salvate in { $path }.
weavero-prefs-restore-warn-ok = Ripristina dalla copia
weavero-prefs-restore-failed-title = Le impostazioni di Weavero non sono state riprese dalla copia
weavero-prefs-restore-failed = Non è stato possibile salvare le impostazioni attuali in { $path }, quindi non è stato ripreso nulla dalla copia. Verifica che la cartella sia scrivibile e che il disco non sia pieno, poi riprova.
weavero-prefs-restore-partial-title = Alcune impostazioni attendono un riavvio
weavero-prefs-restore-partial = { $count ->
        [1] Non è stato possibile rimettere { $count } impostazione in questa sessione: { $keys }. Riavvia Zotero, poi ripristina di nuovo la stessa copia.
       *[other] Non è stato possibile rimettere { $count } impostazioni in questa sessione: { $keys }. Riavvia Zotero, poi ripristina di nuovo la stessa copia.
    }
weavero-prefs-restore-status = { $failed ->
        [0] { $count ->
            [1] Ripreso da { $file }: { $count } impostazione modificata.
           *[other] Ripreso da { $file }: { $count } impostazioni modificate.
        }
       *[other] Ripreso da { $file }: { $count } impostazioni modificate, { $failed } in attesa del riavvio di Zotero.
    }
weavero-prefs-restore-status-nothing = Le impostazioni di quella copia sono già le tue: niente da ripristinare.
weavero-prefs-restore-unreadable = Non è stato possibile leggere quel file.
weavero-prefs-restore-not-settings = Quel file non è una copia delle impostazioni di Weavero.
weavero-prefs-restore-newer = Quella copia è stata creata da una versione più recente di Weavero: aggiorna Weavero per ripristinarla.
weavero-prefs-restore-damaged = Quella copia è danneggiata: non è stato ripristinato nulla.
weavero-backups-row = { $date } — { $reason } — { $size }
weavero-backups-reason-daily = giornaliero
weavero-backups-reason-manual = Esegui backup ora
weavero-backups-reason-pre-restore = prima di un ripristino
weavero-backups-reason-pre-import = prima di un’importazione
weavero-backups-reason-import = importato da { $file }
weavero-backups-reason-update = prima dell’aggiornamento a { $to }
weavero-backups-reason-update-from = prima dell’aggiornamento da { $from } a { $to }
weavero-backups-reason-other = automatico ({ $reason })
weavero-backups-store-bookmarks = Segnalibri
weavero-backups-store-outlines = Indici
weavero-backups-store-ann-order = Ordine delle annotazioni
weavero-backups-store-note-view = Indici e ripiegamenti delle note
weavero-backups-store-sessions = Sessioni di schede
weavero-backups-store-saved-windows = Finestre salvate
weavero-backups-store-tab-groups-file = Gruppi di schede (copia su file)
weavero-backups-store-tab-groups-bak = Gruppi di schede (copia precedente)
weavero-backups-store-outline-eval = Valutazioni degli indici
weavero-backups-store-feeds = Liste dei feed
weavero-backups-store-suggested = Articoli che non ti interessano
weavero-backups-store-feeds-export = File degli avvisi
weavero-backups-store-tab-groups = Gruppi di schede
weavero-backups-store-settings = Impostazioni
weavero-backups-diff-line = { $store }: { $changes }
weavero-backups-diff-added = { $count } aggiunti
weavero-backups-diff-removed = { $count } rimossi
weavero-backups-diff-changed = { $count } modificati
weavero-backups-diff-file-added = aggiunto (ora non presente)
weavero-backups-diff-file-removed = rimosso (non in questo backup)
weavero-backups-diff-file-changed = sostituito
weavero-backups-diff-file-not-copied = ora presente, ma non può andare nella copia che Weavero fa prima (troppo grande, o troppi file): finché c’è, i dati di Weavero non possono essere sostituiti
weavero-backups-diff-none = Non cambierebbe nulla: contiene i dati e le impostazioni che hai ora.
weavero-backups-not-taken = Non ripresi dal file: { $names }. Restano come li hai ora; puoi cambiarli nelle impostazioni.
weavero-backups-not-taken-updates = impostazioni di aggiornamento
weavero-backups-not-taken-app-links = link ad app e i loro schemi
weavero-backups-not-taken-skip-confirm = “Apri senza finestra di conferma”
weavero-backups-not-taken-file-links = link a file
weavero-backups-failed-title = Weavero non è riuscito a eseguire il backup dei suoi dati
weavero-backups-failed-kept = I tuoi backup precedenti sono conservati.
weavero-backups-failed-disk-full = Il disco è pieno.
weavero-backups-failed-locked = Un altro programma tiene aperto uno dei file di Weavero. Weavero riprova al prossimo backup.
weavero-backups-failed-too-large = I dati di Weavero superano la dimensione massima di un backup (256 MB).
weavero-backups-failed-other = Qualcosa è andato storto: { $error }
weavero-backups-damaged = Questo backup è danneggiato (un file non corrisponde alla sua registrazione) ed è stato rimosso.
weavero-backups-damaged-kept = Questo backup è danneggiato (un file non corrisponde alla sua registrazione). La sua cartella viene conservata: contiene ciò che avevi prima di un ripristino interrotto a metà.
weavero-backups-unreadable = Questo backup non può essere usato ora: forse un altro programma tiene aperto uno dei suoi file. Riprova più tardi o dopo aver riavviato il computer.
weavero-backups-starting = Weavero è ancora in fase di avvio. Riprova tra un momento.
weavero-backups-import-newer = Questo file è stato creato da una versione più recente di Weavero. Aggiorna Weavero, poi importalo.
weavero-backups-import-not-weavero = Questo non è un file esportato da Weavero.
weavero-backups-restored-title = Weavero ha ripristinato un backup
weavero-backups-restored = I dati e le impostazioni di Weavero sono quelli del backup del { $date }. Per annullare, ripristina la copia fatta subito prima, in Impostazioni → Weavero → Backup.
weavero-backups-restored-sessions = Le finestre aperte sono state lasciate come sono: scegli la sessione da aprire in “Elenca tutte le schede”, sotto Sessioni.
weavero-backups-restore-failed-title = Weavero non ha ripristinato il backup
weavero-backups-restore-failed = Il backup del { $date } non è stato ripristinato: i tuoi dati e le tue impostazioni sono com’erano.
weavero-backups-restore-file = Il file “{ $file }” di quel backup manca, non può essere letto o non è più com’era stato scritto.
weavero-backups-restore-too-large = Il backup del { $date } non è stato ripristinato: il file “{ $file }” è troppo grande per la copia che Weavero fa prima. Non è stato cambiato nulla.
weavero-backups-restore-half = Il ripristino del backup del { $date } si è interrotto a metà e non è stato possibile rimettere ciò che c’era prima: una parte dei dati di Weavero può ora essere quella di quel backup.
weavero-backups-restore-half-kept = Ciò che avevi è nella cartella “{ $folder }”, con gli altri backup. Impostazioni → Weavero → Backup indica dove si trovano.
# Researchers: the lineage tree (peoplenet, 2026-11-25).
weavero-people-lt-back = Indietro
weavero-people-lt-forward = Avanti
weavero-people-lt-home = Torna a { $name }
weavero-people-lt-zoom-in = Ingrandisci
weavero-people-lt-zoom-out = Riduci
weavero-people-lt-fit = Adatta tutto l’albero
weavero-people-lt-export = Esporta
weavero-people-lt-export-svg =
    .label = Immagine SVG…
weavero-people-lt-export-png =
    .label = Immagine PNG…
weavero-people-lt-export-csv =
    .label = Tabella CSV…
weavero-people-lt-export-title = Esporta l’albero genealogico
weavero-people-lt-edge =
    { $type ->
        [phd] Dottorato
        [coadvisor] Co-supervisione
        [postdoc] Postdoc
        [research] Ricercatore
        [ra] Assistente di ricerca
       *[other] Altro
    }
weavero-people-lt-more-up =
    { $count ->
        [one] { $count } mentore in più non mostrato
       *[other] { $count } mentori in più non mostrati
    }
weavero-people-lt-more-down =
    { $count ->
        [one] { $count } allievo in più non mostrato
       *[other] { $count } allievi in più non mostrati
    }
weavero-people-lt-fewer = Mostra meno
weavero-people-lt-phd = Dottorato { $year }
weavero-people-lt-tree-inst = l’istituzione indicata dall’{ $source }, forse una precedente
weavero-people-lt-aft-tip = La pagina di questa persona sull’{ $source } ({ $licence })
weavero-people-lt-open-tip = Apri questa persona in Ricercatori
weavero-people-lt-follow-tip = Aggiungi a Ricercatori e segui
weavero-people-lt-card-tip = Fai clic per centrare l’albero su questa persona
weavero-people-lt-grants = Finanziamenti NIH: { $list }
# The line under the family tree, under the Mentors and Trainees card and in the picture's foot: "Sources: Wikidata (CC0) ·
# Academic Family Tree (CC BY 4.0, export of 2026-04)". weavero-people-lt-open-in: the right-click menu of a person there.
weavero-people-lt-sources = Fonti: { $sources }
weavero-people-lt-export-of = esportazione del { $version }
weavero-people-lt-open-in =
    .label = Apri in { $source }
weavero-people-lt-chip-from = Da: { $sources }
# Where a value comes from, in its tooltip (srctip140): weavero-people-lt-chip-from without a day; with one,
# "From: OpenAlex and ORCID, read on 2026-12-10" when every source was read that day, else each source with its own
# (weavero-people-from-dated), inside the list of weavero-people-lt-chip-from. $sources a list of names; $date a day.
# weavero-people-from-years: the years beside a name ("Ada Kumquat (1998-2002)"), when only some of its sources give them.
# weavero-people-from-byname: the figures of "In your libraries, by author name".
weavero-people-from-read = Da: { $sources }, letto il { $date }
weavero-people-from-dated = { $source } ({ $date })
weavero-people-from-years = Anni da: { $sources }
weavero-people-from-byname = Contato dai tuoi elementi, per nome dell’autore
# The researcher header's Data Sources button: its tooltip.
weavero-people-src-button = Fonti dei dati
weavero-people-srcf-tip = Filtra tutta la pagina per fonte dei dati
weavero-people-srcf-field = Fonte
weavero-people-srcf-values =
    { $count ->
        [one] { $count } valore
       *[other] { $count } valori
    }
weavero-people-srcf-none =
    { $how ->
        [hidden] Solo da { $sources }, nascosto
       *[only] Niente da { $sources }
    }
weavero-people-srcf-open = Mostra solo ciò che { $source } ha fornito, nella pagina del ricercatore
# The Academic Family Tree's credit on that page: $name the site, $licence its licence,
# $version the date of the export Weavero reads.
weavero-people-src-aft = { $name }, { $licence }, esportazione del { $version }
# The Data Sources page's line on where the citation figures (h-index, i10-index, citations) come from: $how
# "works" when Weavero computed them from the OpenAlex works listed, else $source names the source (a proper name);
# $date the day they were read, "none" when unknown.
weavero-people-src-metrics =
    .label = { $how ->
        [works] { $date ->
            [none] Metriche di citazione: calcolate dalle pubblicazioni OpenAlex elencate
           *[other] Metriche di citazione: calcolate dalle pubblicazioni OpenAlex elencate, { $date }
        }
       *[other] { $date ->
            [none] Metriche di citazione: { $source }
           *[other] Metriche di citazione: { $source }, { $date }
        }
    }
# A researcher's Data Sources page (srcpage140, MJT 2026-12-22), opened by the header's info button. Its title.
weavero-people-ds-for = Fonti su { $name }
weavero-source-off =
    { $how ->
        [list] { $source } (disattivato)
       *[alone] { $source }, disattivato
    }
weavero-people-openalex-off = OpenAlex è disattivato nelle impostazioni: non si può cercare nessuno solo per nome.
weavero-people-ds-gap-off = Solo fonti disattivate nelle impostazioni potrebbero darlo.
# The page's three headings ($part).
weavero-people-ds-part =
    { $part ->
        [here] Che cosa ha dato ogni fonte
        [gaps] Che cosa potrebbe completarlo
       *[all] Informazioni sulle fonti
    }
weavero-people-ds-same = Uguale per tutti i ricercatori
weavero-people-ds-their = La sua pagina su { $source }
weavero-people-ds-about-open = Informazioni su { $source }, sotto
weavero-people-ds-view =
    { $show ->
        [fold] Solo le fonti di questa persona
        [both] Entrambe le parti
       *[max] Solo «Informazioni sulle fonti»
    }
weavero-people-ds-split-label = Ridimensiona «Informazioni sulle fonti»
# What a source gave, listed after its name: $count values of a kind ($kind): ids identifiers; names forms of the
# name; jobs positions, institutions and countries; phd the PhD's institution, country, year and title; birth the year
# of birth; web web pages; topics research topics; links advisors, students and other linked people; works publications; abstracts their
# abstracts; figures citation figures (h-index...).
weavero-people-ds-kind =
    { $kind ->
        [ids] { $count ->
            [one] { $count } identificatore
           *[other] { $count } identificatori
        }
        [names] { $count ->
            [one] { $count } forma del nome
           *[other] { $count } forme del nome
        }
        [jobs] { $count ->
            [one] { $count } posizione o istituzione
           *[other] { $count } posizioni e istituzioni
        }
        [phd] { $count ->
            [one] { $count } dato del dottorato
           *[other] { $count } dati del dottorato
        }
        [birth] { $count ->
            [one] anno di nascita
           *[other] { $count } anni di nascita
        }
        [web] { $count ->
            [one] { $count } pagina web
           *[other] { $count } pagine web
        }
        [topics] { $count ->
            [one] { $count } tema di ricerca
           *[other] { $count } temi di ricerca
        }
        [grants] { $count ->
            [0] { $count } finanziamenti
            [one] { $count } finanziamento
           *[other] { $count } finanziamenti
        }
        [links] { $count ->
            [one] { $count } relatore o studente
           *[other] { $count } relatori e studenti
        }
        [typed] { $count ->
            [one] { $count } dettaglio inserito da te
           *[other] { $count } dettagli inseriti da te
        }
        [works] { $count ->
            [one] { $count } pubblicazione
           *[other] { $count } pubblicazioni
        }
        [preprints] { $count ->
            [0] { $count } preprint di un articolo in elenco
            [one] { $count } preprint di un articolo in elenco
           *[other] { $count } preprint di un articolo in elenco
        }
        [abstracts] { $count ->
            [one] { $count } abstract
           *[other] { $count } abstract
        }
        [figures] { $count ->
            [one] { $count } metrica di citazione
           *[other] { $count } metriche di citazione
        }
       *[other] { $count ->
            [one] { $count } altro valore
           *[other] { $count } altri valori
        }
    }
# When a source last gave something ($date, YYYY-MM-DD); $how export: the date of the file Weavero reads; own: the user's
# own values.
weavero-people-ds-read =
    { $how ->
        [own] Conservato il { $date }
        [export] Esportazione del { $date }
       *[read] Letto il { $date }
    }
# No source at all yet; then the outside sources that gave nothing ($sources: their names, a list).
weavero-people-ds-nothing = Nessuna fonte ha ancora dato nulla.
weavero-people-ds-empty = Interrogati il { $date }, niente trovato: { $sources }
weavero-people-ds-silent = Non ancora interrogati: { $sources }
# The totals, each after its number: $kind values (all), confirmed, suggested, chosen (kept or typed by the user),
# items (from the user's items alone), aside (another value was kept), rejected; works, then those with a DOI, with an
# abstract, in the user's libraries.
weavero-people-ds-total =
    { $kind ->
        [confirmed] { $count ->
            [one] confermato
           *[other] confermati
        }
        [suggested] { $count ->
            [one] suggerito
           *[other] suggeriti
        }
        [chosen] { $count ->
            [one] scelto da te
           *[other] scelti da te
        }
        [items] { $count ->
            [one] solo dai tuoi elementi
           *[other] solo dai tuoi elementi
        }
        [aside] { $count ->
            [one] messo da parte per un altro valore
           *[other] messi da parte per un altro valore
        }
        [rejected] { $count ->
            [one] rifiutato
           *[other] rifiutati
        }
        [works] { $count ->
            [one] pubblicazione
           *[other] pubblicazioni
        }
        [doi] { $count ->
            [one] con un DOI
           *[other] con un DOI
        }
        [abs] { $count ->
            [one] con un abstract
           *[other] con un abstract
        }
        [inLib] { $count ->
            [one] nelle tue biblioteche
           *[other] nelle tue biblioteche
        }
       *[values] { $count ->
            [one] valore in tutto
           *[other] valori in tutto
        }
    }
weavero-people-ds-once = Un valore dato da più fonti conta una sola volta qui.
weavero-people-ds-complete = Non manca nulla.
# What is missing ($gap), one line each. $count: publications; $date: the last lookup.
weavero-people-ds-gap =
    { $gap ->
        [never] Mai cercato online
        [old] Ultima ricerca il { $date }, più di sei mesi fa
        [openalex] Nessun profilo OpenAlex, quindi nessun elenco di pubblicazioni
        [orcid] Nessun ORCID iD
        [idref] Nessun identificatore IdRef
        [wikidata] Nessun elemento Wikidata
        [job] Nessuna posizione o istituzione
        [phd] Nessun dottorato
        [birth] Nessun anno di nascita
        [advisor] Nessun relatore
        [works] Nessuna pubblicazione letta da OpenAlex
        [scholar] Nessun profilo Google Scholar
        [scholarCheck] Profilo Google Scholar non confermato
        [scholarFigures] Metriche di Google Scholar non lette
        [s2Figures] Metriche di Semantic Scholar non lette
        [worksLack] Pubblicazioni non lette per tutti i profili OpenAlex
        [worksOpen] OpenAlex può avere pubblicazioni meno recenti che non sono elencate
        [abstracts] { $count ->
            [one] { $count } pubblicazione senza abstract
           *[other] { $count } pubblicazioni senza abstract
        }
       *[worksMore] { $count ->
            [one] { $count } pubblicazione meno recente su OpenAlex non è elencata
           *[other] { $count } pubblicazioni meno recenti su OpenAlex non sono elencate
        }
    }
# Under a missing piece: the sources that could give it ($sources). $act add: the last lookup, a recent one, gave nothing.
weavero-people-ds-gap-from =
    { $act ->
        [add] Niente da { $sources } nell’ultima ricerca
       *[other] Potrebbe venire da: { $sources }
    }
weavero-people-ds-gap-aft = { $source }: { $value }
# Under a missing piece nothing in Weavero can fill.
weavero-people-ds-gap-none =
    { $gap ->
        [abstracts] { $some ->
            [none] OpenAlex non ne dà, e non c’è un DOI con cui chiedere a Semantic Scholar.
            [all] Nessuna fonte ne ha: né OpenAlex né { $sources }.
           *[some] Per { $count } di queste nessuna fonte ne ha: né OpenAlex né { $sources }. Per le altre non si può chiedere.
        }
       *[worksMore] Weavero ne legge al massimo { NUMBER(5000) }.
    }
# The one button beside a missing piece ($act); first: a lookup when there was none before.
weavero-people-ds-act =
    { $act ->
        [first] Cerca online
        [add] Aggiungi…
        [scholar] Aggiungi profilo Google Scholar…
        [scholarRead] Leggi Google Scholar
        [s2] Interroga Semantic Scholar
        [s2abs] Interroga Semantic Scholar
        [rest] Leggi il resto
       *[lookup] Cerca di nuovo online
    }
weavero-people-ds-complete-all = Cerca ciò che manca
weavero-people-ds-complete-tip = Interroga, con un clic, ogni fonte che può colmare le lacune qui sotto
weavero-people-ds-asking =
    { $wait ->
        [yes] { $source } è occupato: nuovo tentativo tra { $seconds } s…
        [refused] { $source } ha rifiutato: ancora un tentativo tra { $seconds } s…
       *[no] { $source ->
            [none] Richiesta in corso…
           *[other] Richiesta a { $source }…
        }
    }
weavero-people-ds-asking-talks = Richiesta a { $source }: presentazione { $count } di { $of }…
weavero-people-ds-gave-head = Che cosa ha dato ogni fonte il { $date }:
weavero-people-ds-gave =
    { $what ->
        [values] { $count ->
            [one] { $count } nuovo valore
           *[other] { $count } nuovi valori
        }
        [works] { $count ->
            [one] { $count } nuova pubblicazione
           *[other] { $count } nuove pubblicazioni
        }
        [same] niente di nuovo
        [noid] non interrogato: nessun identificatore per farlo
        [picks] { $count ->
            [one] { $count } profilo con questo nome, sopra: è il suo?
           *[other] { $count } profili con questo nome, da scegliere sopra
        }
        [busy] occupato, riprova tra un minuto
        [busyAt] occupato; prossimo tentativo possibile: { $time }
        [limit] limite giornaliero raggiunto; prossimo tentativo possibile: { $time }
        [busyNoKey] nessuna risposta: rifiuta la maggior parte delle richieste fatte senza chiave.
        [badkey] chiave rifiutata: controlla di averla copiata per intero
        [failed] impossibile raggiungerlo
        [figures] metriche di citazione lette
        [norecord] nessuna scheda che sia chiaramente la sua
        [abstracts] { $count } abstract, su { $of } richiesti
        [noabstracts] nessun abstract, su { $of } richiesti
        [checked] { $count } delle { $of } pubblicazioni del profilo sono sue
        [profile] un profilo da confermare, sotto
        [refused] pagina rifiutata: apri il profilo nel browser
        [reststopped] interrotto prima della fine; ciò che è stato letto viene conservato
        [stopped] { $count ->
            [one] interrotto: { $count } pagina non letta
           *[other] interrotto: { $count } pagine non lette
        }
        [talksrefused] { $count ->
            [one] il sito ha rifiutato: { $count } pagina non letta, riprova più tardi
           *[other] il sito ha rifiutato: { $count } pagine non lette, riprova più tardi
        }
       *[none] niente trovato
    }
weavero-people-ds-cand = Indicato da { $sources }.
weavero-people-ds-gap-abs =
    { $count ->
        [one] Semantic Scholar forse lo ha: { $count } ha un DOI con cui chiederlo.
       *[other] Semantic Scholar forse ne ha alcuni: { $count } hanno un DOI con cui chiederli.
    }
weavero-people-ds-gap-talks =
    { $count ->
        [one] { $count } è una presentazione con una pagina sui siti dei congressi APS, che forse lo ha: Cerca ciò che manca la legge.
       *[other] { $count } sono presentazioni con una pagina sui siti dei congressi APS, che forse lo ha: Cerca ciò che manca le legge una alla volta.
    }
weavero-people-ds-gap-epmc =
    { $count ->
        [1] Europe PMC ne elenca { $count } e potrebbe averlo: Cerca ciò che manca lo chiede.
       *[other] Europe PMC ne elenca { $count } e potrebbe averne alcuni: Cerca ciò che manca li chiede.
    }
weavero-people-ds-busy = Richiesta in corso…
weavero-people-ds-private = Aprire questa pagina non chiede nulla online. Che cosa viene inviato a ogni fonte, e quando, è detto qui.
# The Sources: one card per source ($source). What it is; "other": a source with no words of its own yet.
weavero-people-ds-about =
    { $source ->
        [openalex] Un indice aperto di ricercatori, pubblicazioni e istituzioni.
        [orcid] Il registro in cui i ricercatori tengono la propria scheda.
        [thesesfr] Il catalogo francese delle tesi di dottorato.
        [idref] Gli identificatori delle persone nei cataloghi delle biblioteche francesi.
        [hal] L’archivio aperto francese di articoli scientifici.
        [epmc] Un indice aperto di articoli delle scienze della vita, tra cui quelli di PubMed, con i loro preprint.
        [zbmath] Un indice aperto delle pubblicazioni di matematica e delle sue applicazioni, meccanica compresa.
        [inspire] Il database di articoli e persone della fisica delle alte energie.
        [anr] I dati aperti dell’Agenzia nazionale della ricerca francese (ANR) sui progetti che finanzia.
        [wikidata] Una base di conoscenza aperta che chiunque può modificare.
        [academictree] L’Academic Family Tree: chi ha formato chi.
        [s2] Un motore di ricerca di articoli scientifici.
        [aps] Le pagine delle presentazioni ai congressi dell’American Physical Society, su due siti: meetings.aps.org e meetings-archive.aps.org.
        [scholar] Il motore di ricerca di articoli scientifici di Google.
        [crossref] Il registro dei DOI delle pubblicazioni. Usato per i riferimenti, mai per un ricercatore.
        [radar] Gli autori che segui, in un file su questo computer.
        [items] Gli elementi delle tue biblioteche.
        [me] Ciò che hai scritto o conservato.
        [ads] L’indice della NASA degli articoli di astronomia e fisica. Usato per articoli citanti e riferimenti, mai per un ricercatore.
       *[other] Una fonte di dati sui ricercatori.
    }
# The labels of a card's lines.
weavero-people-ds-field =
    { $field ->
        [takes] Dà
        [when] Interrogata
        [sent] Inviato
        [trust] Affidabilità
        [limits] Limiti
        [also] Usata anche per
       *[licence] Licenza
    }
# What Weavero takes from the source.
weavero-people-ds-takes =
    { $source ->
        [openalex] Identificatori, forme del nome; le pubblicazioni con abstract e numero di citazioni; indice h, indice i10 e citazioni; i finanziamenti che gli attribuisce e quelli citati nei suoi articoli.
        [orcid] Posizioni, istituzioni e Paesi attuali, il dottorato (istituzione, Paese, anno), pagine web, forme del nome, i finanziamenti indicati.
        [thesesfr] Dalla propria tesi: istituzione, anno, titolo e relatori. Anche gli studenti di cui ha diretto la tesi.
        [idref] Anno di nascita, il posto più recente datato dai suoi catalogatori, il suo identificatore IdRef, e l’ORCID iD, l’elemento Wikidata e i profili (Scopus, HAL, zbMATH Open) collegati.
        [hal] Il suo identificatore HAL (IdHAL) e l’identificatore IdRef che lo accompagna.
        [epmc] Le pubblicazioni che portano il suo ORCID iD: quelle che OpenAlex non ha, i numeri PubMed, i preprint di un articolo in elenco e gli abstract che nessun’altra fonte ha.
        [zbmath] Il suo identificatore zbMATH, i campi principali dei suoi lavori, il suo nome nei propri caratteri, la sua pagina web e i suoi identificatori ORCID, IdRef, Wikidata, Google Scholar e DBLP.
        [inspire] Il suo identificatore INSPIRE, i suoi incarichi con gli anni, il dottorato e chi lo ha diretto, il suo nome nei propri caratteri, la sua pagina web e i suoi identificatori ORCID, Wikidata e Google Scholar.
        [anr] I suoi finanziamenti: i progetti in cui dirige uno dei partner, con il titolo, il numero e l’anno di inizio.
        [wikidata] Anno di nascita, relatori e dottorandi, forme del nome, i suoi identificatori ORCID, IdRef e OpenAlex, e i suoi profili su altri siti (Google Scholar, Scopus, HAL…).
        [academictree] Mentori e studenti, il tipo di legame e l’anno in cui è finito, per l’albero genealogico.
        [s2] Indice h, citazioni e numero di articoli; gli abstract che OpenAlex non ha.
        [aps] L’abstract di una presentazione che nessun’altra fonte ha.
        [scholar] Indice h, indice i10 e citazioni; la posizione, l’istituzione, la pagina web e i temi di ricerca indicati nel profilo. Mai il dominio dell’e-mail.
        [crossref] I riferimenti di un articolo senza PDF leggibile e il DOI di un riferimento, o di un tuo articolo che non ne ha uno.
        [radar] Nomi e identificatori OpenAlex.
        [items] Come i tuoi elementi scrivono il nome, e le pubblicazioni che OpenAlex non ha.
       *[me] Qualsiasi valore: viene prima di ogni fonte.
    }
# When Weavero asks it. The button names are Weavero's own.
weavero-people-ds-when =
    { $source ->
        [s2] Quando fai clic su Cerca online per questo ricercatore, dopo le altre fonti; qui, anche su Interroga Semantic Scholar o Cerca ciò che manca. Mai per più ricercatori insieme.
        [aps] Solo quando fai clic su Cerca ciò che manca.
        [scholar] Quando indichi il suo profilo, o quando una ricerca avviata da te con un clic lo trova tramite ORCID o Wikidata: una volta, per verificare che sia il suo. In seguito, quando fai clic su Cerca online per questo ricercatore; qui, anche su Leggi Google Scholar o Cerca ciò che manca. Mai per più ricercatori insieme.
        [crossref] In Riferimenti, quando fai clic su Apri nel browser o Aggiungi per un riferimento senza DOI né link, oppure su Ottieni i riferimenti da Crossref. Nella finestra Connessioni, quando fai clic su Ottieni i loro riferimenti o Cerca i loro DOI.
        [zbmath] Quando aggiungi un ricercatore, o fai clic su Cerca di nuovo online o Cerca ciò che manca. Non quando costruisci l’elenco dagli autori che segui.
        [inspire] Quando aggiungi un ricercatore, o fai clic su Cerca di nuovo online o Cerca ciò che manca. Non quando costruisci l’elenco dagli autori che segui.
        [anr] Quando aggiungi un ricercatore, o fai clic su Cerca di nuovo online o Cerca ciò che manca. Non quando costruisci l’elenco dagli autori che segui.
        [epmc] L’elenco: quando aggiungi un ricercatore, o fai clic su Cerca di nuovo online o Cerca ciò che manca. Gli abstract: solo quando fai clic su Cerca ciò che manca. Non quando costruisci l’elenco dagli autori che segui.
        [academictree] Mai online: Weavero legge un file su questo computer.
        [radar] Quando costruisci l’elenco dagli autori che segui.
        [items] A ogni ricerca e quando viene mostrato un elenco di pubblicazioni. Mai online.
        [me] Mai.
        [ads] Solo con la tua chiave. Una volta per ogni articolo di cui sono visibili gli articoli citanti, dopo OpenAlex; nella finestra Connessioni, per i riferimenti che OpenAlex non ha. Le risposte sono conservate per 30 giorni su questo computer.
       *[other] Quando aggiungi un ricercatore, fai clic su Cerca di nuovo online o Cerca ciò che manca, o costruisci l’elenco dagli autori che segui.
    }
# What is sent to it.
weavero-people-ds-sent =
    { $source ->
        [openalex] Il suo identificatore OpenAlex o ORCID iD; altrimenti il DOI dell’articolo da cui è stato aggiunto, o il suo nome. Anche la tua chiave OpenAlex, se ne hai data una.
        [orcid] Il suo ORCID iD.
        [thesesfr] Il suo identificatore IdRef; altrimenti il suo nome.
        [idref] Il suo identificatore IdRef o il suo ORCID iD.
        [hal] Il suo ORCID iD.
        [epmc] Il suo ORCID iD; per gli abstract, i numeri di quelle pubblicazioni, 25 alla volta.
        [zbmath] Il suo ORCID iD, o il suo identificatore zbMATH una volta che lo hai conservato.
        [inspire] Il suo ORCID iD, o il suo identificatore INSPIRE una volta che lo hai conservato. La richiesta nomina ciò che vuole: nessun indirizzo e-mail viene chiesto.
        [anr] Il suo ORCID iD e il suo nome, poi i numeri dei progetti trovati, a data.gouv.fr, il sito dei dati aperti dello Stato francese dove l’ANR li pubblica.
        [wikidata] Il suo elemento Wikidata o ORCID iD. Se Wikidata non risponde, la stessa domanda va al suo mirror, qlever.dev. La richiesta nomina Weavero e la sua versione, come Wikidata chiede a ogni programma.
        [s2] I DOI di al massimo 100 sue pubblicazioni e di quelle senza abstract, poi l’identificatore dell’autore trovato. Anche la tua chiave Semantic Scholar, se ne hai data una.
        [aps] L’indirizzo di ogni presentazione, come lo dà OpenAlex, uno alla volta.
        [scholar] L’indirizzo di quel profilo. Viene letta solo la prima pagina.
        [crossref] Il testo del riferimento, fino a 500 caratteri. Per i riferimenti di un articolo: il suo DOI, poi fino a 200 DOI di quei riferimenti; per molti articoli insieme, i loro DOI, poi quelli dei loro riferimenti, fino a 100 per richiesta. Per trovare il DOI di un tuo articolo: il titolo, il primo autore e l’anno. Anche il tuo indirizzo email, se ne hai dato uno per Crossref nelle impostazioni.
        [ads] Il DOI dell’articolo, o degli articoli che lo circondano sulla mappa, e la tua chiave SciX (NASA ADS).
       *[other] Nulla.
    }
# How sure its values are: Weavero's Confirmed and Suggested.
weavero-people-ds-trust =
    { $how ->
        [confirmed] Confermato: la scheda è sua per l’identificatore, e i suoi valori sono presi così come sono.
        [idref] Confermato, perché la scheda è sua per l’identificatore: gli identificatori. Suggerito, finché non li conservi o li rifiuti: l’anno di nascita e il ruolo.
        [chosen] Tuo: nessuna ricerca lo cambia.
        [figures] Mostrato accanto alle metriche di OpenAlex, mai mescolato con esse. Un abstract è mostrato con il nome della sua fonte e non viene mai aggiunto ai tuoi elementi.
        [talk] La pagina è quella della presentazione stessa. L’abstract è mostrato con la sua fonte e non viene mai aggiunto ai tuoi elementi.
        [works] Accanto alle pubblicazioni di OpenAlex, di cui restano titolo, anno e rivista. Una pubblicazione che OpenAlex non ha è segnata «Non in OpenAlex». Un abstract è mostrato con il nome della sua fonte e non viene mai aggiunto ai tuoi elementi.
        [tree] Mostrato nell’albero genealogico, non aggiunto ai valori. Una persona è riconosciuta dall’ORCID iD, da articoli in comune con i tuoi elementi o da un nome completo che lì ha una sola persona.
        [match] Usato solo quando punteggio, primo autore e anno concordano.
       *[suggested] Suggerito: mostrato finché non lo conservi o lo rifiuti.
    }
# Its limits.
weavero-people-ds-limits =
    { $source ->
        [openalex] Una persona può avere più profili, e un profilo può contenere articoli di altri. Weavero legge i dati e i finanziamenti di 3 profili al massimo, e fino a 5000 pubblicazioni di tutti, o le 600 più recenti dei primi 3 quando un clic cerca molti ricercatori. OpenAlex ha un limite giornaliero.
        [orcid] Solo ciò che il ricercatore ha reso pubblico. Non ha un campo per il relatore del dottorato.
        [thesesfr] Solo tesi discusse in Francia. Non interrogato senza identificatore IdRef o ORCID iD.
        [idref] Al massimo una richiesta ogni 5 secondi, come chiede. Quando si crea l’elenco si chiede solo l’identificatore.
        [hal] Non interrogato senza ORCID iD. Contano solo le schede autore con quello stesso ORCID iD.
        [epmc] Non interrogato senza un ORCID iD. Contano solo le pubblicazioni che portano proprio quell’iD, 1000 all’inizio e al massimo 5000 (Leggi il resto). Un preprint è unito a un articolo in elenco solo se il titolo è lo stesso, un autore è in comune e gli anni concordano. Un clic chiede al massimo 200 abstract.
        [zbmath] Non interrogato senza ORCID iD né un identificatore zbMATH conservato da te. Conta solo la scheda autore con quello stesso identificatore. Un campo principale riunisce almeno un decimo dei suoi lavori presenti lì.
        [inspire] Non interrogato senza ORCID iD né un identificatore INSPIRE conservato da te. Conta solo la scheda autore con quello stesso identificatore. I suoi nomi abbreviati di istituzioni sono usati solo se nessun’altra fonte ne nomina una, e i suoi incarichi solo per chi non ne indica su ORCID.
        [anr] Contiene solo chi dirige la parte di ciascun partner, non i gruppi. Un finanziamento con il suo ORCID iD viene suggerito. Uno con il solo nome è mostrato a parte, e solo se qualcos’altro indica questa persona: il laboratorio di un altro suo finanziamento, una sua istituzione, un suo articolo che lo nomina, o un coautore che dirige un’altra parte. I finanziamenti di France 2030 non sono letti: quel file non ha ORCID iD. L’ANR aggiorna i suoi dati ogni mese; i progetti del 2005–2009 non cambiano più.
        [wikidata] Non interrogato senza elemento Wikidata o ORCID iD. Di una data di nascita viene preso solo l’anno.
        [academictree] Solo le persone nel file, alla data in cui è stato fatto.
        [s2] L’autore è scelto in base alle pubblicazioni in comune, non cercato per nome. Molti editori non gli danno abstract. Senza una tua chiave rifiuta la maggior parte delle richieste: Cerca ciò che manca lo interroga allora per ultimo, senza insistere.
        [aps] Solo le presentazioni il cui link in OpenAlex porta a uno di questi due siti. Un abstract viene conservato solo se il titolo della pagina è quello della presentazione. Weavero aspetta tra una pagina e l’altra, e si ferma quando il sito rifiuta.
        [scholar] Può rifiutare e chiederti di dimostrare che non sei un robot. Weavero non vi cerca mai un ricercatore.
        [crossref] Una risposta non sicura non viene usata.
       *[other] Non noti.
    }
# Where else Weavero uses it.
weavero-people-ds-also =
    { $source ->
        [scholar] Riferimenti: quando Crossref non ha una risposta sicura, Apri nel browser apre una ricerca di Google Scholar nel tuo browser. Weavero non la legge.
       *[openalex] Articoli che lo citano e Connessioni: il DOI dell’elemento, per elencare gli articoli che lo citano e che non hai. Riferimenti: i DOI dei preprint che ne fanno parte, per trovare la versione pubblicata. Finestra Connessioni: i DOI dei tuoi articoli di cui Weavero non ha letto i riferimenti, i numeri che OpenAlex dà agli articoli simili e, se scegli di vedere i numeri di citazioni, i DOI degli articoli sulla mappa. Tutto questo senza un clic solo finché è selezionato «Chiedi automaticamente a OpenAlex gli articoli che lo citano». Suggerimenti, e gli elenchi di una collezione o di più elementi: i DOI di quegli articoli, solo quando fai clic. Riferimenti: quando fai clic su Aggiungi e Crossref non ha corrispondenze, viene inviato il titolo del riferimento, per cercare una versione arXiv.
    }
# The licence of its data, or what its terms ask for.
weavero-people-ds-licence =
    { $source ->
        [orcid] ORCID chiede di essere indicato come fonte, con un link.
        [s2] Le sue condizioni chiedono di citare Semantic Scholar.
        [epmc] Gli abstract e i testi restano sotto il diritto d’autore dei loro editori o autori.
        [inspire] CC0 (pubblico dominio) per la maggior parte dei suoi dati. Le sue condizioni vietano di scaricare indirizzi e-mail; Weavero non ne chiede.
        [openalex] CC0 (pubblico dominio).
       *[wikidata] CC0 (pubblico dominio).
    }
# The link to the source's own terms, after its licence ("FIZ Karlsruhe, CC BY-SA 4.0").
weavero-people-ds-terms = Condizioni d’uso
# The Academic Family Tree's licence line when its file is not on this computer.
weavero-people-ds-noaft = Il suo file non è su questo computer.
weavero-people-lt-mentors = Mentori
weavero-people-lt-trainees = Allievi
weavero-people-lt-window-title = Albero genealogico accademico — { $name }
# The pane at the tree's left (people-lt-pane.ts, ltpane140; MJT 2026-12-22): its button's tooltip, its splitter's name for a
# screen reader, how many of the trainees listed are in Researchers. The page's Facts: the trainees not among the latest.
weavero-people-lt-pane-toggle =
    { $state ->
        [open] Nascondi i mentori e gli allievi
       *[closed] Mostra i mentori e gli allievi
    }
weavero-people-lt-pane-split = Ridimensiona l’elenco di mentori e allievi
weavero-people-lt-in-list = { $count } in Ricercatori
weavero-people-lt-earlier =
    { $count ->
        [one] +{ $count } precedente
       *[other] +{ $count } precedenti
    }
weavero-people-pubs-window-open = Sposta in una nuova finestra
weavero-people-pubs-window-pane = Sposta in una nuova finestra, con il riquadro degli elementi
weavero-people-pubs-window-menu =
    .label = Sposta in una nuova finestra
weavero-people-pubs-window-title = { $name } — Pubblicazioni
weavero-people-pubs-window-none = Apri la pagina di un ricercatore nella scheda Ricercatori: qui compaiono le sue pubblicazioni.
weavero-people-pubs-away = Le pubblicazioni sono in una finestra a sé.
weavero-people-pubs-show = Mostra finestra
weavero-people-pubs-show-tip = Porta in primo piano la finestra delle pubblicazioni
weavero-people-pubs-back = Riporta qui
weavero-people-pubs-back-tip = Chiudi la finestra e mostra di nuovo qui le pubblicazioni
weavero-people-lt-chip-tree-tip = Mostra questa persona nell’albero genealogico
# The tabs of the page’s bottom pane (people-ptabs.ts, treetab140; MJT 2026-12-22): the switch’s name for a screen
# reader; the family tree’s own line, tooltips of Show Window and Bring Back; the tooltip of a "+N" that only counts.
weavero-people-ptabs-label =
    { $map ->
        [yes] Pubblicazioni, albero genealogico, connessioni e finanziamenti
       *[no] Pubblicazioni, albero genealogico e finanziamenti
    }
weavero-people-utabs-label = Panoramica e note
weavero-people-lt-away = L’albero genealogico è in una finestra a sé.
weavero-people-lt-show-tip = Porta in primo piano la finestra dell’albero genealogico
weavero-people-lt-back-tip = Chiudi la finestra e mostra di nuovo qui l’albero genealogico
# The Connections tab of a researcher's page (people-map.ts).
weavero-people-map-window-title = { $name } — Connessioni
weavero-people-map-away = Le connessioni sono in una finestra a sé.
weavero-people-map-show-tip = Porta in primo piano la finestra delle connessioni
weavero-people-map-back-tip = Chiudi la finestra e mostra di nuovo qui le connessioni
weavero-people-map-part =
    { $part ->
        [family] Mentori e allievi
        [co] Coautori
        [with] Ha firmato con
        [color] Colore
        [found] Trovati
       *[left] Fuori dalla mappa
    }
weavero-people-map-papers =
    { $count ->
        [1] 1 articolo insieme
       *[other] { $count } articoli insieme
    }
weavero-people-map-nopaper = Nessun articolo insieme su questa mappa
weavero-people-map-label =
    { $count ->
        [1] Le persone intorno a { $name }: 1 sulla mappa
       *[other] Le persone intorno a { $name }: { $count } sulla mappa
    }
weavero-people-map-none = Nessuno da mostrare con queste scelte
weavero-people-map-group-tip =
    { $count ->
        [1] 1 persona
       *[other] { $count } persone che firmano insieme
    }
weavero-people-map-group-links =
    { $here ->
        [0] { $count ->
            [1] Il suo unico collegamento sulla mappa non è in «{ $group }»
           *[other] Nessuno dei suoi { $count } collegamenti sulla mappa è in «{ $group }»
        }
        [1] 1 dei suoi { $count } collegamenti sulla mappa è in «{ $group }»
       *[other] { $here } dei suoi { $count } collegamenti sulla mappa sono in «{ $group }»
    }
weavero-people-map-rel =
    { $rel ->
        [mentor] Mentore di { $name }
       *[student] Allievo di { $name }
    }
weavero-people-map-folded =
    { $rel ->
        [same] Altri allievi di { $name }: { $count }
       *[student] Allievi di { $name } in più: { $count }
    }
weavero-people-map-co =
    { $count ->
        [1] 1 coautore
       *[other] { $count } coautori
    }
weavero-people-map-act =
    { $act ->
        [page] Apri la pagina del ricercatore
        [center] Metti al centro
        [add] Aggiungi ai ricercatori
        [seed] Aggiungi ai punti di partenza
        [unseed] Rimuovi dai punti di partenza
        [read] Cerca online
        [cancel] Annulla
       *[copy] Copia nome
    }
weavero-people-map-show-papers =
    { $count ->
        [1] Mostra l’articolo firmato insieme
       *[other] Mostra i { $count } articoli firmati insieme
    }
weavero-people-map-show =
    { $count ->
        [1] Mostralo
       *[other] Mostrali
    }
weavero-people-map-years =
    { $n ->
        [0] Tutti gli anni
       *[other] Ultimi { $n } anni
    }
weavero-people-map-search =
    { $count ->
        [1] Cerca in 1 persona…
       *[other] Cerca tra { $count } persone…
    }
weavero-people-map-tile =
    { $kind ->
        [kept] Tra i miei ricercatori: { $count }
       *[ring] Non tra i miei ricercatori: { $count }
    }
weavero-people-map-tile-hint =
    { $on ->
        [yes] Fai clic per mostrare di nuovo tutti
       *[no] Fai clic per mostrare solo questi
    }
weavero-people-map-of =
    { $how ->
        [part] { $shown } di { $total }
       *[all] { $total }
    }
weavero-people-map-more = Mostra altri { $count }
weavero-people-map-cursor-tip =
    { $start ->
        [person] Mostra più o meno coautori, prima i più vicini. La famiglia c’è sempre. La ricerca trova gli altri.
        [several] Mostra più o meno persone intorno ai punti di partenza, a turno per ciascuno. Questi e le loro famiglie ci sono sempre. La ricerca trova gli altri.
       *[whole] Mostra più o meno persone. I tuoi ricercatori ci sono sempre. La ricerca trova gli altri.
    }
weavero-people-map-left =
    { $count ->
        [1] 1 persona non è sulla mappa: nota con iniziali che vanno bene per più persone.
       *[other] { $count } persone non sono sulla mappa: note con iniziali che vanno bene per più persone.
    }
weavero-people-map-left-show =
    { $open ->
        [yes] Nascondi i nomi
       *[no] Mostra i nomi
    }
weavero-people-map-nofamily = Nessun mentore o allievo noto per { $name }: solo coautori.
weavero-people-map-legend =
    { $what ->
        [pill] altri allievi, non disegnati
        [near] più vicino = più articoli insieme, soprattutto con pochi autori
        [groups] i vicini firmano insieme; parole = l’argomento dei loro articoli
        [point] Indica una persona: i suoi mentori, i suoi allievi e chi firma con lei.
        [size] articoli insieme
        [kept] tra i miei ricercatori
        [team] più vicino = firmano insieme
        [mesh] linea più spessa = più articoli insieme
        [library] articoli nelle mie biblioteche
        [onelib] articoli in “{ $name }”
        [seed] punto di partenza della mappa
       *[ring] non tra i miei ricercatori
    }
weavero-people-map-line =
    { $what ->
        [mentors]
            { $count ->
                [0] nessun mentore noto
                [1] 1 mentore
               *[other] { $count } mentori
            }
        [students]
            { $count ->
                [0] nessun allievo noto
                [1] 1 allievo
               *[other] { $count } allievi
            }
        [with]
            { $count ->
                [0] nessuno firma con questa persona
                [1] 1 firma con questa persona
               *[other] { $count } firmano con questa persona
            }
        [kin] dal mentore all’allievo
       *[signed] hanno firmato insieme
    }
weavero-people-map-line-of = { $name }, su questa mappa:
weavero-people-map-word =
    { $rel ->
        [mentor] mentore
        [student] allievo
        [mentorof] mentore di { $name }
       *[studentof] allievo di { $name }
    }
weavero-people-map-onmap = { $count } sulla mappa
weavero-people-map-start =
    { $what ->
        [whole] Tutta la biblioteca
        [several] { $count } ricercatori
        [tip] Da che cosa parte la mappa
       *[add] Aggiungi un ricercatore…
    }
weavero-people-map-full = Una mappa parte da { $count } ricercatori al massimo: rimuovine uno per aggiungerne un altro.
weavero-people-map-n =
    { $what ->
        [papers]
            { $count ->
                [1] 1 articolo
               *[other] { $count } articoli
            }
        [library]
            { $count ->
                [1] 1 articolo nelle tue biblioteche
               *[other] { $count } articoli nelle tue biblioteche
            }
        [onelib]
            { $count ->
                [1] 1 articolo in “{ $name }”
               *[other] { $count } articoli in “{ $name }”
            }
       *[with]
            { $count ->
                [1] 1 articolo insieme a { $name }
               *[other] { $count } articoli insieme a { $name }
            }
    }
weavero-people-map-heading =
    { $part ->
        [seeds] Punti di partenza
        [several] Firma con più punti di partenza
        [with] Con { $name }
        [family] Famiglia di { $name }
        [beside] Firma con qualcuno di una famiglia
        [alone] Nessun legame con una famiglia
       *[all] Sulla mappa
    }
weavero-people-map-weaker =
    { $count ->
        [1] 1 legame più debole non è disegnato.
       *[other] { $count } legami più deboli non sono disegnati.
    }
weavero-people-map-unread = Le pubblicazioni di { $name } non sono mai state lette: qui ci sono solo gli articoli delle tue biblioteche.
weavero-people-map-label-all =
    { $count ->
        [1] Le persone di { $name }: 1 sulla mappa
       *[other] Le persone di { $name }: { $count } sulla mappa
    }
weavero-people-map-open =
    { $what ->
        [whole] Mostra le persone delle tue biblioteche e i loro legami
        [person] Mostra le persone intorno a { $name }
       *[several] Mostra le persone intorno ai { $count } ricercatori scelti
    }
weavero-people-note-window-title = Note - { $name }
weavero-people-note-away = La nota è in una finestra a sé.
weavero-people-note-show-tip = Porta in primo piano la finestra della nota
weavero-people-note-back-tip = Chiudi la finestra e mostra di nuovo qui la nota
weavero-people-lt-more-tree-tip = Mostra l’albero genealogico
# Researchers: the strip above the items list (peoplenet, 2026-11-25).
weavero-people-strip-label = Ricercatori nominati dalla ricerca
weavero-people-strip-counts =
    { $here ->
        [one] { $here } elemento qui
       *[other] { $here } elementi qui
    } · { $shown } in questi risultati
weavero-people-strip-only = Solo i suoi
weavero-people-strip-only-tip = Mostra solo gli elementi con l’autore { $form } (filtro Autori di Weavero)
weavero-people-strip-close = Nascondi per questa ricerca
weavero-people-strip-open-tip = Apri in Ricercatori
## Citazioni dei miei lavori (citing.ts).
weavero-citing-sec = Articoli che ti citano
weavero-citing-count = { $count } · { $new } { $new ->
        [one] nuovo
       *[other] nuovi
    }
weavero-citing-asof = dai PDF delle tue biblioteche
weavero-citing-new-tip = { $count ->
        [one] { $count } nuovo articolo che ti cita
       *[other] { $count } nuovi articoli che ti citano
    }
weavero-citing-counted = { $counted } contati come tuoi articoli, su { $total }
weavero-citing-refresh-hint = Aggiorna per applicare i tipi predefiniti
weavero-citing-out = non contato
weavero-citing-out-tip = Hai indicato che questo articolo non è tuo. Per contarlo di nuovo, fai clic destro su di esso e scegli “Conta come mio articolo”
weavero-citing-menu-count =
    .label = Conta come mio articolo
weavero-citing-menu-uncount =
    .label = Non è un mio articolo
weavero-citing-menu-count-many =
    .label = { $count ->
        [1] Conta come mio articolo ({ $count })
       *[other] Conta come miei articoli ({ $count })
    }
weavero-citing-menu-uncount-many =
    .label = { $count ->
        [1] Non è un mio articolo ({ $count })
       *[other] Non sono miei articoli ({ $count })
    }
weavero-citing-empty = { $state ->
        [off] Attiva “Articoli che lo citano” nelle impostazioni per vedere gli articoli che citano i tuoi articoli.
        [reading] “Articoli che lo citano” sta leggendo i PDF delle tue biblioteche per la prima volta…
        [nocounted] Nessuno dei tuoi articoli è ancora nelle tue biblioteche.
        [nomatch] Nessun articolo che ti cita corrisponde.
       *[none] Nessun articolo delle tue biblioteche cita ancora i tuoi articoli.
    }
weavero-citing-sort = { $sort ->
        [old] Prima i meno recenti
        [seen] Visti di recente
        [title] Titolo
       *[new] Prima i più recenti
    }
weavero-citing-sort-tip = Ordina gli articoli che ti citano
weavero-citing-funnel-tip = Filtra gli articoli che ti citano
weavero-citing-filter = { $filter ->
        [new] Nuovi
        [self] Autocitazioni
        [type] Tipo
       *[since] Pubblicati negli ultimi
    }
weavero-citing-since = { $days ->
        [30] 30 giorni
        [90] 90 giorni
       *[365] 12 mesi
    }
weavero-citing-seen = { $seen ->
        [true] Segna come non visto
       *[false] Segna come visto
    }
weavero-citing-mark-all =
    .label = Segna tutto come visto
weavero-citing-held = { $why ->
        [newer] Ciò che hai segnato qui come visto è stato salvato da una versione più recente di Weavero, quindi non si può segnare nulla: aggiorna Weavero.
       *[unreadable] Impossibile leggere dal disco ciò che hai segnato qui come visto, quindi per ora non si può segnare nulla.
    }
weavero-citing-self = autocitazione
weavero-citing-cites = cita: { $titles }
weavero-citing-you = Tu · { $name }
weavero-citing-undated = Senza data

## Row 1's Bookmarks Toolbar, layout D (left-pins.ts)
weavero-bm-toolbar-folder = Barra dei segnalibri
weavero-bm-pin-to-toolbar =
    .label = Fissa nella barra
weavero-bm-remove-from-toolbar =
    .label = Rimuovi dalla barra
weavero-lt-menu-restore-default-bookmarks =
    .label = Ripristina i segnalibri predefiniti
weavero-lt-menu-bookmarks-toolbar =
    .label = Barra dei segnalibri
weavero-lt-menu-researchers-button =
    .label = Pulsante Ricercatori
weavero-pref-bm-toolbar-shown =
    .label = Barra dei segnalibri in cima al riquadro delle collezioni
weavero-pref-bm-toolbar-shown-desc = In «Pulsante e sezione»: fissati e salti alle biblioteche.

## Typed relations (relations.ts): the Related section's group headings, the row menu, Add Relation
weavero-tr-part-of = Parte di
weavero-tr-contains = Contiene
weavero-tr-related = Correlazioni
weavero-tr-pages = pagg. { $pages }
weavero-tr-inferred = dedotto
weavero-tr-inferred-tip = { $by ->
        [isbn] Dedotto dall’ISBN condiviso; clic destro per confermare o rifiutare.
       *[title] Dedotto dal titolo del libro; clic destro per confermare o rifiutare.
    }
weavero-tr-menu-confirm =
    .label = Conferma tipo
weavero-tr-menu-reject =
    .label = Rifiuta tipo
weavero-tr-menu-set-type =
    .label = Imposta tipo
weavero-tr-menu-remove-type =
    .label = Rimuovi tipo
weavero-tr-menu-type-part-of =
    .label = Parte di
weavero-tr-menu-type-contains =
    .label = Contiene
weavero-tr-menu-type-related =
    .label = Correlato
weavero-tr-menu-add-relation =
    .label = Aggiungi relazione
weavero-tr-menu-add-part-of =
    .label = Parte di…
weavero-tr-menu-add-contains =
    .label = Contiene…
weavero-tr-read-only-tip = I tipi non possono essere modificati in questa biblioteca.
weavero-tr-store-read-only-tip = Impossibile leggere le relazioni tipizzate dal disco; nulla viene modificato in questa sessione.
weavero-tr-cycle = «{ $part }» non può far parte di «{ $whole }», che ne fa già parte.

# ---- Updates: the beta channel (modules/updates.ts, MJT 2026-12-09) ----------
weavero-pref-updates-title = Aggiornamenti
weavero-pref-updates-desc = Gli aggiornamenti arrivano da Zotero; qui anche le beta. <a data-l10n-name="guide-link">Approfondisci</a>
weavero-pref-updates-beta =
    .label = Ricevi le versioni beta
weavero-pref-updates-beta-desc = Le novità per primi; una beta può cambiare o rompersi.
weavero-pref-updates-check = Controlla ora
weavero-pref-updates-feedback-title = Pareri su una beta
weavero-pref-updates-report = Segnala un problema della beta su GitHub
weavero-pref-updates-report-desc = Apre una issue GitHub con la tua beta; serve un account GitHub.
weavero-pref-updates-never = Hai Weavero { $version }. Weavero non ha ancora cercato aggiornamenti.
weavero-pref-updates-uptodate = Weavero { $version } è aggiornato. Ultimo controllo: { $date }.
weavero-pref-updates-checking = Ricerca di aggiornamenti…
weavero-pref-updates-latest-beta = Hai l’ultima beta, { $version }. Weavero controlla di nuovo ogni ora.
weavero-pref-updates-beta-available = La beta { $version } è disponibile. Zotero è impostato per non aggiornare Weavero da solo, quindi aspetta te.
weavero-pref-updates-release-available = Weavero { $version } è disponibile. Zotero è impostato per non aggiornare Weavero da solo, quindi aspetta te.
weavero-pref-updates-installing = Installazione di Weavero { $version }…
weavero-pref-updates-install-failed = Impossibile installare Weavero { $version }. Controlla la connessione a Internet e riprova.
weavero-pref-updates-off-on-beta = Le beta sono disattivate. Mantieni { $version } finché non esce una versione più recente, poi ricevi solo le versioni stabili; Weavero non torna mai a una versione precedente.
weavero-pref-updates-failed = Impossibile controllare gli aggiornamenti (nessuna connessione a GitHub). Weavero riprova tra un’ora.
weavero-pref-updates-test-build = Questa è una versione di prova, { $version }: Weavero non la sostituisce mai da solo, e le beta sono disattivate finché è installata.
weavero-pref-updates-test-release = È uscito Weavero { $version }.
weavero-updates-ask-title = Ricevere le versioni beta di Weavero?
weavero-updates-ask-body = Weavero installerà ogni nuova beta entro un’ora, nello stesso modo in cui Zotero aggiorna Weavero per te.

    Una beta non è finita: una funzionalità può ancora cambiare prima della versione stabile, e qualcosa può rompersi. { $backups ->
        [on] Weavero fa un backup dei suoi dati ogni giorno e prima di ogni aggiornamento, quindi puoi tornare indietro.
       *[off] Attiva prima «Esegui il backup automaticamente» in Impostazioni → Weavero → Backup, per poter tornare indietro se qualcosa si rompe.
    }

    Il tuo parere è molto utile: decide cosa entra nella versione stabile. Dicci cosa funziona e cosa si rompe in una issue su GitHub che dica che usi una beta: «Segnala un problema della beta su GitHub», in Impostazioni → Weavero → Aggiornamenti, ne apre una con la tua versione già compilata.

    Per smettere, deseleziona «Ricevi le versioni beta»: mantieni la beta fino alla prossima versione stabile, poi ricevi solo le versioni stabili. Per tornare a una versione precedente, deselezionala prima, disattiva gli aggiornamenti automatici di Weavero in Strumenti → Plugin, poi installa la versione precedente: altrimenti la beta si reinstalla da sola.
weavero-updates-ask-ok = Ricevi le beta
weavero-updates-updated-title = Weavero aggiornato a { $version }
weavero-updates-updated-beta = È installata una nuova beta. Dicci cosa funziona e cosa si rompe: il tuo parere decide cosa entra nella versione stabile.
weavero-updates-updated-release = La beta che hai provato è ora la versione stabile. Grazie per il tuo parere.
weavero-updates-whats-new = Novità
weavero-updates-report = Segnala un problema della beta
weavero-updates-done = Fatto
weavero-updates-later = Ricordamelo più tardi
weavero-updates-install = Installa
weavero-updates-install-version = Installa Weavero { $version }
weavero-updates-beta-available-title = La beta { $version } è disponibile
weavero-updates-release-out-title = È uscito Weavero { $version }
weavero-updates-test-build = Stai usando una versione di prova, { $version }. Weavero non sostituisce mai da solo una versione di prova.
weavero-updates-offer-manual = Zotero è impostato per non aggiornare Weavero da solo, quindi l’aggiornamento aspetta te.

## G5 Settings (2026-12-09): the five groups, their sub-headings, the ten new feature
## switches, the info button and its first popup (Default Attachment).
weavero-pref-intro-g5 = La casella attiva il gruppo; la freccia ne mostra le funzioni.
weavero-pref-g5-reading =
    .label = Lettura
weavero-pref-g5-reading-desc = Il lettore, il suo indice e le annotazioni; le note.
weavero-pref-g5-linksfiles =
    .label = Link e file
weavero-pref-g5-linksfiles-desc = Link cliccabili, correlati, link a elementi, file e allegati.
weavero-pref-g5-literature =
    .label = Letteratura
weavero-pref-g5-literature-desc = Riferimenti e citazioni; Connessioni e suggerimenti; feed e ricercatori.
weavero-pref-g5-library =
    .label = Biblioteca
weavero-pref-g5-library-desc = Elementi, duplicati, riquadri delle collezioni e dell’elemento, segnalibri.
weavero-pref-g5-tabswin =
    .label = Schede e finestre
weavero-pref-g5-tabswin-desc = Schede appuntate, gruppi, vista divisa, sessioni, finestre, barre del titolo.
weavero-pref-g11-notes = Note
weavero-pref-g11-links = Link cliccabili
weavero-pref-g11-related = Elementi correlati e link a elementi
weavero-pref-g11-files = File e allegati
weavero-pref-g11-bookmarks = Segnalibri
weavero-pref-g11-annreader = Annotazioni nel lettore
weavero-pref-g11-annpane = Riquadro delle annotazioni
weavero-pref-g11-outline = Indice del lettore
weavero-pref-g11-readerkeys = Tasti del lettore e annullamento
weavero-pref-g11-linknav = Navigazione e anteprime dei link
weavero-pref-g11-copylinks = Copia link
weavero-pref-g11-references = Riferimenti
weavero-pref-g11-citedby = Articoli che lo citano
weavero-pref-g11-connections = Connessioni e suggerimenti
weavero-pref-g11-sdtdata = Dati di struttura
weavero-pref-g11-feeds = Feed
weavero-pref-g11-researchers = Ricercatori
weavero-pref-g11-peoplenames = Nomi dei ricercatori
weavero-pref-g11-sources = Fonti dei dati
weavero-pref-g11-itemslist = Lista degli elementi
weavero-pref-g11-filters = Filtri
weavero-pref-g11-columns = Colonne
weavero-pref-g11-merge = Unione dei duplicati
weavero-pref-g11-panelayout = Disposizione dei riquadri
weavero-pref-g11-colltree = Albero delle collezioni
weavero-pref-g11-bmlayouts = Disposizioni dei segnalibri
weavero-pref-g11-tabsmenu = Menu delle schede
weavero-pref-g11-tabbar = Barra delle schede
weavero-pref-g11-splitsessions = Vista divisa e sessioni
weavero-pref-g11-taskbar = Barra delle applicazioni
weavero-pref-g11-wintitles = Titoli delle finestre
weavero-pref-g11-mainwin = Più finestre principali
weavero-pref-sw-commentLinks =
    .label = Link cliccabili e Markdown nei commenti delle annotazioni
weavero-pref-sw-expandScroll =
    .label = Espandere una riga in fondo all’elenco scorre per mostrarne i figli
weavero-pref-sw-hiddenCollections =
    .label = Nascondi collezioni, ricerche salvate, gruppi e feed per finestra
weavero-pref-sw-readerCtrlF =
    .label = Ctrl+F in una scheda del lettore
weavero-pref-sw-outlineOptions =
    .label = Numeri di pagina, dimensione del testo e scorciatoie da tastiera dell’indice
weavero-pref-sw-titleLines =
    .label = Titoli su più righe
weavero-pref-sw-itemsTreeColumns =
    .label = Colonne della lista degli elementi: Annotazioni, Tag, Correlazioni, Link in entrata, Link a elementi, Link esterni
weavero-pref-sw-bookmarksLayouts =
    .label = Disposizioni dei segnalibri nel riquadro delle collezioni
weavero-pref-sw-windowIdentity =
    .label = Distinguere le finestre: icone e pulsanti della barra delle applicazioni, segni nel titolo, nome della finestra nel titolo
weavero-pref-sw-tabsMenu =
    .label = Menu delle schede: raggruppamento per biblioteca, filtro per biblioteca, imbuto, interruttori dell’ingranaggio
weavero-pref-info-button = Che cosa fa
weavero-pref-info-defatt = Doppio clic: la tua scelta, un tag sincronizzato.
weavero-pref-info-more = Altro nella guida →
weavero-dialog-learn-more = Approfondisci

## Add to My Library (add-missing.ts).
# The entry and the button; $target is a library or collection name.
weavero-addmiss-entry =
    .label = Aggiungi a "{ $target }"
# The submenu of the libraries and collections in the right-click menu of a row whose paper is in none of your libraries (row-menu.ts).
weavero-row-add-to =
    .label = Aggiungi a
weavero-addmiss-panel = Aggiungi a Zotero
weavero-addmiss-saving-to = Salvataggio in
weavero-addmiss-saved-to = Salvato in
weavero-addmiss-already-in = Già in
weavero-addmiss-target-tip =
    .title = Scegli dove salvare l’articolo
# The button beside the place, the tree of libraries and collections it unfolds, and its filter: the Zotero Connector's words.
weavero-addmiss-tree-show = Mostra dettagli
weavero-addmiss-tree-hide = Nascondi dettagli
weavero-addmiss-tree-filter = Filtra collezioni
weavero-addmiss-tree = Selettore collezione di destinazione
# $kind is DOI, arXiv, ISBN or PMID; $id the identifier.
weavero-addmiss-looking-up = Ricerca di { $kind } { $id }…
weavero-addmiss-finding = Ricerca su Crossref…
weavero-addmiss-pub-line = Versione pubblicata del preprint citato qui
weavero-addmiss-pub-instead = Aggiungi invece il preprint
weavero-addmiss-pub-kept = La versione pubblicata resta nella tua biblioteca.
weavero-addmiss-entry-pub =
    .label = Aggiungi la versione pubblicata a "{ $target }"
weavero-addmiss-entry-cited =
    .label = Aggiungi il preprint a "{ $target }"
weavero-addmiss-batch-pub = { $count } nella versione pubblicata
weavero-addmiss-nomatch = Nessuna corrispondenza trovata su Crossref
weavero-addmiss-ax-finding = Non è su Crossref, ricerca di una versione arXiv…
weavero-addmiss-ax = Nessuna corrispondenza trovata su Crossref. Versione arXiv: «{ $title }», { $by }
weavero-addmiss-ax-add = Aggiungi la versione arXiv
weavero-addmiss-crossref-down = { $who } non ha risposto: non è stato aggiunto nulla
weavero-addmiss-cr-slow = { $who } è lento, ancora in attesa…
weavero-addmiss-cr-wait = { $who } chiede di attendere: nuovo tentativo tra poco…
weavero-addmiss-cr-again = { $who } non ha risposto: nuovo tentativo tra poco…
weavero-addmiss-cr-refused = { $who } ha rifiutato la richiesta per ora: non è stato aggiunto nulla
weavero-addmiss-cr-until = { $who } chiede di attendere fino a quest’ora: { $time }. Non è stato aggiunto nulla
weavero-addmiss-cr-rest = Non richiesto: { $who } non rispondeva
weavero-addmiss-cancelled = Annullato: non aggiunto
weavero-addmiss-again = Riprova
weavero-addmiss-batch-cancelled =
    { $count ->
        [one] { $count } annullato
       *[other] { $count } annullati
    }
weavero-addmiss-batch-nomatch = { $count ->
        [one] { $count } non trovato su Crossref
       *[other] { $count } non trovati su Crossref
    }
weavero-addmiss-notfound = Impossibile trovare un documento per { $kind } { $id }.
weavero-addmiss-other = Il DOI stampato è di un altro articolo, «{ $title }»: non è stato aggiunto nulla
weavero-addmiss-other-arxiv = Il numero arXiv stampato è di un altro articolo, «{ $title }»: non è stato aggiunto nulla
weavero-addmiss-like = Già in questa biblioteca senza DOI, «{ $title }»: non è stato aggiunto nulla
weavero-addmiss-like-maybe = Potrebbe essere «{ $title }», in questa biblioteca senza DOI: non è stato aggiunto nulla
weavero-addmiss-maybe = Forse è un altro articolo: «{ $paper }». Non è stato aggiunto nulla
weavero-addmiss-like-show = Mostra
weavero-addmiss-like-anyway = Aggiungi comunque
weavero-addmiss-batch-asked = { $count } da decidere
weavero-addmiss-failed = Impossibile salvare { $kind } { $id }.
weavero-people-ip-early = Zotero non ha ancora finito di avviarsi; questa voce non può ancora essere mostrata nel tuo stile di citazione.
weavero-addmiss-early = Zotero non ha ancora finito di avviarsi e non può ancora cercare articoli: non è stato aggiunto nulla
weavero-addmiss-dup-note = Questo articolo è già in questa biblioteca: non è stato aggiunto nulla.
weavero-addmiss-dup-kept = Già in questa biblioteca, quindi non è stato spostato: la copia appena salvata resta in “{ $first }”.
weavero-addmiss-not-moved = Non è stato possibile spostarlo in “{ $target }”: l’articolo resta in “{ $place }”.
weavero-addmiss-tags = Tag
weavero-addmiss-done = Fatto
# The PDF after an Add (addpdf140): Zotero's own Find Full Text words where it has them (zotero.properties
# findPDF.*; these are the fallbacks), the browser button, and the fold of the browser's copy into the item.
weavero-addmiss-pdf-looking = Ricerca di file disponibili in corso…
weavero-addmiss-pdf-attached = PDF allegato
weavero-addmiss-pdf-none = Nessun file trovato
weavero-addmiss-pdf-browser = Ottieni il PDF nel browser
weavero-addmiss-pdf-connector = Salvalo lì con Zotero Connector: Weavero propone poi di unire quella copia a questo elemento.
weavero-addmiss-twice = Questo articolo è ora due volte nella tua biblioteca
weavero-addmiss-twice-merge = Unisci
weavero-addmiss-twice-keep = Mantieni entrambi
weavero-addmiss-twice-no = Non è stato unito nulla: i due elementi sono cambiati nel frattempo.
weavero-addmiss-twice-wait = Non è ancora stato unito nulla: un file è ancora in fase di salvataggio nella copia. Ti verrà chiesto di nuovo.
weavero-addmiss-fold = Unito alla copia salvata dal tuo browser
weavero-addmiss-fold-undo = Annulla
weavero-addmiss-fold-undone = Annullato: i due elementi sono di nuovo separati.
weavero-addmiss-fold-gone = Questa unione non può più essere annullata da qui.
weavero-addmiss-entry-many =
    .label = Aggiungi { $count } a "{ $target }"
weavero-addmiss-batch-progress = { $done } di { $total }…
weavero-addmiss-batch-added = { $count ->
        [one] { $count } aggiunto
       *[other] { $count } aggiunti
    }
weavero-addmiss-batch-already = { $count } già in questa biblioteca
weavero-addmiss-batch-failed = { $count ->
        [one] { $count } non riuscito
       *[other] { $count } non riusciti
    }
weavero-addmiss-batch-skipped = { $count ->
        [one] { $count } saltato: dati insufficienti per la ricerca
       *[other] { $count } saltati: dati insufficienti per la ricerca
    }

# The tooltip of a splitter of the Researchers tab (lib/split-handle.ts; MJT 2026-12-20 22:53, "It should be more
# clear which lines can be moved to resize the panes"). $dbl: reset (a double-click puts the default back), collapse
# (it collapses the pane), none.
weavero-split-tip =
    { $dbl ->
        [reset] Trascina per ridimensionare · doppio clic per ripristinare
        [collapse] Trascina per ridimensionare · doppio clic per comprimere
        [expand] Trascina per ridimensionare · doppio clic per espandere
       *[none] Trascina per ridimensionare
    }

weavero-conn-window-title = Connessioni
weavero-conn-menu-show =
    .label = Mostra le connessioni
weavero-conn-kind =
    { $kind ->
        [references] Riferimenti bibliografici
        [citing] Articoli che lo citano
        [links] Link a elementi
       *[backlinks] Link in entrata
    }
weavero-conn-map-label = Mappa di { $name }: { $lists }
weavero-conn-source-off-tip = Sono mostrati solo gli articoli trovati nei tuoi PDF: OpenAlex è disattivato nelle impostazioni di Weavero.
weavero-conn-more = Altri { $count }…
weavero-conn-tip-unsure =
    { $kind ->
        [references] Più opere nelle tue biblioteche corrispondono a questo riferimento: l’abbinamento non è certo.
       *[citing] Più opere nelle tue biblioteche corrispondono alla citazione: non è certo che questo articolo citi l’elemento.
    }
weavero-conn-state =
    { $state ->
        [reading] Lettura…
        [failed] { $kind ->
            [references] Impossibile leggere l’elenco dei riferimenti
            [citing] OpenAlex non ha risposto
           *[other] Impossibile leggere
        }
        [offer] { $kind ->
            [references] Nessun elenco di riferimenti trovato
           *[other] OpenAlex non è stato interrogato
        }
       *[none] { $kind ->
            [references] Nessun riferimento trovato
           *[other] Non è stato trovato nulla
        }
    }
weavero-conn-map = Mappa
weavero-conn-cursor =
    Mostra { $shown } di { $total } { $what ->
        [people] persone
        [coauthors] altri coautori
        [missing] opere non presenti nelle mie biblioteche
        [suggested] suggerimenti
       *[papers] articoli
    }
weavero-conn-cursor-short = { $shown } di { $total }
weavero-conn-cursor-all =
    { $what ->
        [people] { $total ->
            [one] { $total } persona
           *[other] Tutte le { $total } persone
        }
        [coauthors] { $total ->
            [one] { $total } altro coautore
           *[other] Tutti gli altri { $total } coautori
        }
        [missing] { $total ->
            [one] { $total } opera non presente nelle mie biblioteche
           *[other] Tutte le { $total } opere non presenti nelle mie biblioteche
        }
        [suggested] { $total ->
            [one] { $total } suggerimento
           *[other] Tutti i { $total } suggerimenti
        }
       *[papers] { $total ->
            [one] { $total } articolo
           *[other] Tutti i { $total } articoli
        }
    }
weavero-conn-cursor-apart = Gli articoli i cui riferimenti non sono noti compaiono con quelli che li citano e sono contati anch’essi.
weavero-conn-nearest-tip = Mostra più o meno articoli: prima quelli collegati direttamente, poi i più collegati. Gli altri sono nell’elenco.
weavero-conn-nearest-tip-missing = Mostra più o meno opere non presenti nelle tue biblioteche: prima quelle collegate direttamente, poi le più collegate. Le altre sono nell’elenco. I punti pallidi sono alcuni articoli delle tue biblioteche, per orientarti.
weavero-conn-cursor-direct = , { $count } collegati direttamente non disegnati
weavero-conn-direct-tip =
    { $count ->
        [one] { $count } articolo collegato direttamente non è disegnato: il suo legame è debole, e al massimo 1 punto su 4 è riservato ad articoli simili.
       *[other] { $count } articoli collegati direttamente non sono disegnati: i loro legami sono deboli, e al massimo 1 punto su 4 è riservato ad articoli simili.
    }
weavero-conn-sight = , { $count } in vista
weavero-conn-pale-tip = I punti pallidi sono alcuni articoli delle tue biblioteche, per orientarti.
weavero-conn-view =
    { $view ->
        [matters] Ciò che conta di più qui
        [time] Nel tempo
        [missing] Ciò che mi manca
       *[worked] Ciò su cui ho lavorato
    }
weavero-conn-view-asks =
    { $view ->
        [matters] Quali articoli sono più vicini a questo, e a quale argomento?
        [time] Che cosa è venuto prima, e che cosa ne è nato?
        [missing] Quali opere citano i miei articoli e io non ho?
       *[worked] Che cosa ho letto a fondo, e che cosa c’è vicino di non letto?
    }
weavero-conn-view-lacks =
    { $view ->
        [matters] Un articolo recente sta lontano: ancora pochi lo citano.
        [time] Non mostrato: quanto un articolo è collegato.
        [missing] Non mostrate: le opere citate da meno di 3 dei tuoi articoli, a meno che questo articolo sia collegato a esse.
       *[worked] Non mostrato: ciò che hai letto senza lasciare una nota o un’annotazione.
    }
weavero-conn-view-own = Scelta personale
# Under the views, in one line: what the chosen one shows and where the eye lands. “my” is the user, as in the names of the views.
weavero-conn-view-line =
    { $view ->
        [matters] Vicino al centro = fortemente collegato; grande = citato da molti dei miei articoli
        [time] Da sinistra a destra = gli anni; grande = citato da molti dei miei articoli
        [missing] Anelli = opere che non ho; grande = citato da molti dei miei articoli
        [worked] Tra gli articoli più vicini: grande = molte delle mie note e annotazioni, tenue = nessuna
       *[own] La mia scelta di dimensione, distanza e posizione
    }
weavero-conn-legend =
    { $row ->
        [size] Dimensione
        [color] Colore
        [distance] Distanza
        [position] Posizione
        [edge] Bordo
       *[lines] Linee
    }
weavero-conn-legend-show = Legenda
weavero-conn-display = Visualizza
weavero-conn-display-tip = Scegli che cosa significano la dimensione, la distanza e la posizione dei punti
weavero-conn-size-said =
    { $size ->
        [cited] citato dai miei articoli
        [total] citato in tutto (OpenAlex)
        [shown] collegato ad articoli mostrati
        [notes] le mie note e annotazioni
       *[same] la dimensione non ha significato
    }
weavero-conn-size =
    { $size ->
        [cited] Citato dai miei articoli
        [total] Citato in tutto (OpenAlex)
        [shown] Collegato a quanti articoli mostrati
        [notes] Le mie note e annotazioni
       *[same] Tutti uguali
    }
weavero-conn-size-tip =
    { $size ->
        [cited] Quanti articoli delle tue biblioteche lo citano. Non può mostrare quanto lo citano gli altri.
        [total] Quante volte lo citano tutti gli articoli, secondo OpenAlex. Gli articoli vecchi ne hanno di più. Non noto senza DOI. Un numero è conservato 30 giorni; la sua data è indicata sull’articolo.
        [shown] Citazioni nei due sensi con gli articoli ora sulla mappa. Cambia con il cursore.
        [notes] Le tue note e annotazioni ai PDF. Non può mostrare ciò che hai letto senza lasciare traccia.
       *[same] Tutti i punti della stessa dimensione.
    }
weavero-conn-dist =
    { $dist ->
        [ways] Tutte le vie verso il centro
        [years] Anni di distanza
       *[none] Nessuna
    }
weavero-conn-dist-said =
    { $dist ->
        [ways] più vicino = collegato da più articoli, in meno passi
        [years] più vicino = pubblicato in tempi più vicini
       *[none] la distanza non ha significato
    }
weavero-conn-dist-tip =
    { $dist ->
        [ways] Conta ogni catena di 1, 2 o 3 citazioni fino al centro. Le più corte contano di più; una catena che passa per un articolo collegato a tutto conta meno. Un articolo recente sta lontano.
        [years] Non può mostrare se due articoli sono collegati.
       *[none] Parla solo la posizione: i gruppi prendono lo spazio che serve loro.
    }
weavero-conn-pos =
    { $pos ->
        [linked] Articoli collegati fianco a fianco
        [together] Citati insieme dai miei articoli
        [time] Vecchi a sinistra, nuovi a destra, per gruppo
       *[collection] Stessa collezione
    }
weavero-conn-pos-said =
    { $pos ->
        [linked] i vicini si citano tra loro; parole = il loro argomento
        [together] i vicini sono citati dagli stessi miei articoli
        [time] sinistra = vecchio, destra = nuovo; righe = gruppi
       *[collection] i vicini sono nella stessa collezione
    }
weavero-conn-pos-tip =
    { $pos ->
        [linked] Gli articoli che si citano tra loro, o che citano gli stessi, formano un gruppo. Due punti al confine di due gruppi possono essere vicini per caso.
        [together] Due articoli sono collegati qui quando almeno 2 dei tuoi articoli li citano entrambi.
        [time] Un punto ha un solo posto, quindi qui la distanza non ha significato.
       *[collection] Un articolo in più collezioni va in quella con più articoli sulla mappa.
    }
weavero-conn-color =
    { $dot ->
        [green] nelle mie biblioteche, con un PDF
        [blue] nelle mie biblioteche, senza PDF
       *[ring] in nessuna
    }
weavero-conn-legend-edge = i miei articoli, riferimenti non noti
weavero-conn-edge-tip =
    { $part ->
        [some] I miei articoli, riferimenti non noti: { $count }, di cui { $shown } sulla mappa
        [hidden] I miei articoli, riferimenti non noti: { $count }
       *[all] I miei articoli, riferimenti non noti: { $count }, sulla mappa
    }
weavero-conn-legend-dist-tip =
    { $from ->
        [center] Più vicino al centro: più fortemente collegato a esso. «Più vicino di { $count } su { $total }» confronta un articolo con i { $total } articoli collegati direttamente al centro.
       *[seeds] Più vicino ai punti di partenza: più fortemente collegato a essi. «Più vicino di { $count } su { $total }» confronta un articolo con i { $total } articoli collegati direttamente a un punto di partenza.
    }
weavero-conn-lines-cites =
    { $state ->
        [unknown] non si sa che cosa cita { $name }
        [part] { $name } cita { $center }; il resto non è noto
        [some] { $name } ne cita { $count } qui; il suo elenco dei riferimenti non è noto
        [short] ne cita { $count } qui; il suo elenco non è noto
       *[known] { $name } ne cita { $count }
    }
weavero-conn-lines-citing =
    { $count ->
        [one] { $count } cita { $name }
       *[other] { $count } citano { $name }
    }
weavero-conn-lines-here = ({ $count } qui)
weavero-conn-lines-links = i miei link, note
weavero-conn-lines-among = , tra cui { $name }
weavero-conn-lines-only =
    { $part ->
        [short] { $who } lo cita
       *[full] { $who } cita { $name }
    }
weavero-conn-legend-hint = Indica un articolo per vedere le sue linee
weavero-conn-list-center = al centro
weavero-conn-empty =
    { $state ->
        [none] Ancora nessuna citazione nota
       *[wait] Lettura…
    }
weavero-conn-notes-none = Non hai ancora note o annotazioni su questi articoli.
weavero-conn-wait =
    { $step ->
        [start] Lettura degli elenchi dei riferimenti delle tue biblioteche…
        [read] Lettura degli elenchi dei riferimenti delle tue biblioteche: { $done } di { $all }
        [link] Ricerca dei collegamenti tra gli articoli: { $done } di { $all }
       *[end] Ricerca dei collegamenti tra gli articoli…
    }
weavero-conn-own-only = Solo ciò che questo articolo cita e ciò che lo cita: non è stato possibile leggere gli altri elenchi dei riferimenti delle tue biblioteche.
weavero-conn-list-own =
    { $count ->
        [one] { $count } articolo citato da { $name } o che lo cita
       *[other] { $count } articoli citati da { $name } o che lo citano
    }
weavero-conn-total-unknown =
    { $why ->
        [nodoi] Citazioni in tutto: non note, non ha un DOI.
        [none] Citazioni in tutto: non note, OpenAlex non lo ha.
        [busy] Citazioni in tutto: OpenAlex viene interrogato…
       *[unasked] Citazioni in tutto: non note, OpenAlex non è stato interrogato.
    }
weavero-conn-total-none = non noto
weavero-conn-total-asking = Richiesta a OpenAlex dei numeri di citazioni…
weavero-conn-total-offer = I numeri di citazioni non sono stati chiesti a OpenAlex.
weavero-conn-total-ask = Interroga OpenAlex
weavero-conn-total-off = OpenAlex è disattivato nelle impostazioni di Weavero.
weavero-conn-total-failed =
    { $state ->
        [size] { $why } La dimensione resta com’era.
        [sort] { $why } L’ordine resta com’era.
       *[some] { $why } Mancano alcuni numeri di citazioni.
    }
weavero-conn-scale-tip =
    { $size ->
        [total] Dieci volte più citazioni ingrandiscono un punto sempre dello stesso passo. Il più grande vale per { $top } e oltre, un numero che pochi degli articoli attorno al centro raggiungono.
       *[other] L’area di un punto segue il suo numero. Il più grande vale per { $top } e oltre, un numero che pochi degli articoli attorno al centro raggiungono.
    }
weavero-conn-list = Elenco
weavero-conn-list-head =
    { $count ->
        [one] { $count } articolo sulla mappa
       *[other] { $count } articoli sulla mappa
    }
weavero-conn-list-kind =
    { $kind ->
        [similar] { $count ->
            [one] { $count } articolo simile a { $name }
           *[other] { $count } articoli simili a { $name }
        }
        [references] { $count ->
            [one] { $count } opera citata da { $name }
           *[other] { $count } opere citate da { $name }
        }
        [citing] { $count ->
            [one] { $count } articolo cita { $name }
           *[other] { $count } articoli citano { $name }
        }
        [links] { $count ->
            [one] { $count } link a elementi in { $name }
           *[other] { $count } link a elementi in { $name }
        }
        [backlinks] { $count ->
            [one] { $count } link in entrata verso { $name }
           *[other] { $count } link in entrata verso { $name }
        }
       *[both] { $count ->
            [one] { $count } link o nota di { $name }
           *[other] { $count } link e note di { $name }
        }
    }
weavero-conn-list-missing =
    { $count ->
        [one] { $count } opera non presente nelle mie biblioteche
       *[other] { $count } opere non presenti nelle mie biblioteche
    }
weavero-conn-list-own-only =
    { $which ->
        [single] Questo filtro lascia solo articoli che sono nelle mie biblioteche.
        [named] Il filtro { $name } lascia solo articoli che sono nelle mie biblioteche.
       *[more] Insieme, questi filtri lasciano solo articoli che sono nelle mie biblioteche.
    }
weavero-conn-list-own-remove = Rimuovi il filtro
weavero-conn-list-missing-near =
    { $count ->
        [one] L’opera più vicina non presente nelle mie biblioteche
       *[other] Le { $count } opere più vicine non presenti nelle mie biblioteche
    }
weavero-conn-list-more = Altri { $count }, più lontani
weavero-conn-list-show = Mostra altri { $count }
weavero-conn-list-sort =
    { $sort ->
        [near] Prima i più vicini
        [new] Prima i più recenti
        [cited] I più citati dai miei articoli
        [total] I più citati in tutto (OpenAlex)
        [notes] Con più note e annotazioni
       *[title] Titolo
    }
weavero-conn-list-state = { $kind }: { $text }
weavero-conn-word =
    { $way ->
        [cited] citato da { $name }
       *[cites] cita { $name }
    }
# The buttons in the corner of the Connections map; -center: the arrow at its side while the center is out of sight ($name: “Norwood 2014”).
weavero-conn-zoom =
    { $act ->
        [in] Ingrandisci
        [out] Riduci
        [fit] Mostra tutta la mappa
       *[center] Torna a { $name }, il centro
    }
# Under “Zoom In” in its tooltip.
weavero-conn-zoom-tip = La rotella ingrandisce attorno al puntatore; trascina per spostare la mappa.
# The two tabs over the list of the Connections window, each with a number after it. "Suggested": the similar papers (connections-similar.ts).
weavero-conn-tab =
    { $tab ->
        [map] Sulla mappa
       *[similar] Suggerimenti
    }
# In that tab, a button over them: shows those in the libraries. $more: yes when others are listed, else no.
weavero-conn-similar-mine =
    { $more ->
        [yes] Altri { $count } nelle mie biblioteche
       *[no] { $count } nelle mie biblioteche
    }
# Instead of them.
weavero-conn-similar-state =
    { $state ->
        [nodoi] Questo articolo non ha un DOI, necessario per chiedere gli articoli simili.
        [failed] OpenAlex non ha risposto
        [cited] Tutti gli articoli simili lo citano o ne sono citati.
        [filter] Nessun articolo simile supera questi filtri.
       *[none] Nessun articolo simile trovato
    }
# A button: asks OpenAlex for them.
weavero-conn-similar-show = Mostra gli articoli simili
# Tooltips. -parts: how many there are of each part; the three numbers add up to $total.
weavero-conn-similar-tip = Vicini a questo articolo per significato, in base a titolo, abstract e rivista: una stima di OpenAlex, non una citazione. Non dà un punteggio e il suo elenco non è ordinato per vicinanza: qui, prima i più recenti.
weavero-conn-similar-parts = Su { $total } trovati: { $others } in nessuna delle mie biblioteche, { $mine } nelle mie biblioteche, { $cited } che citano questo articolo o ne sono citati.
# On the card of a similar paper; -also: on the card of a paper on the map that is similar too; -word: in its row, after a diamond.
weavero-conn-similar-note = Simile all’articolo al centro, secondo una stima. Non è nota alcuna citazione tra i due.
weavero-conn-similar-also = Anche tra gli articoli simili.
weavero-conn-similar-word = simile
weavero-conn-similar-abstract-tip = Abstract, da OpenAlex
weavero-conn-ways =
    { $way ->
        [cited] { $count ->
            [0] Citato da { $name }
            [one] Citato da { $name }, e collegato da { $count } articolo
           *[other] Citato da { $name }, e collegato da { $count } articoli
        }
        [cites] { $count ->
            [0] Cita { $name }
            [one] Cita { $name }, e collegato da { $count } articolo
           *[other] Cita { $name }, e collegato da { $count } articoli
        }
        [both] { $count ->
            [0] Cita { $name } ed è citato da esso
            [one] Cita { $name } ed è citato da esso, e collegato da { $count } articolo
           *[other] Cita { $name } ed è citato da esso, e collegato da { $count } articoli
        }
       *[none] { $count ->
            [0] Collegato solo in più passi
            [one] Collegato da { $count } articolo
           *[other] Collegato da { $count } articoli
        }
    }
weavero-conn-notdirect = Non è una citazione diretta.
weavero-conn-way-more = +{ $count }
weavero-conn-way-line =
    { $how ->
        [cited-cited] Citato da { $name }, a sua volta citato da { $center }
        [cited-cites] Citato da { $name }, che cita { $center }
        [cites-cited] Cita { $name }, a sua volta citato da { $center }
       *[cites-cites] Cita { $name }, che cita { $center }
    }
weavero-conn-way-others =
    { $count ->
        [one] e { $count } altro
       *[other] e altri { $count }
    }
weavero-conn-way-short = Percorso più breve: { $names }
weavero-conn-topic-links =
    { $here ->
        [0] { $count ->
            [1] Il suo unico collegamento sulla mappa non è in «{ $topic }»
           *[other] Nessuno dei suoi { $count } collegamenti sulla mappa è in «{ $topic }»
        }
        [1] 1 dei suoi { $count } collegamenti sulla mappa è in «{ $topic }»
       *[other] { $here } dei suoi { $count } collegamenti sulla mappa sono in «{ $topic }»
    }
weavero-conn-closer =
    { $place ->
        [first] Il più vicino dei { $total } articoli collegati a { $name }.
        [all] Più vicino di tutti i { $total } articoli collegati direttamente a { $name }.
       *[some] Più vicino di { $count } dei { $total } articoli collegati direttamente a { $name }.
    }
weavero-conn-box-lib =
    { $dot ->
        [green] PDF
        [blue] senza PDF
       *[ring] non nelle mie biblioteche
    }
weavero-conn-box-person =
    { $dot ->
        [green] tra i miei ricercatori
       *[ring] non tra i miei ricercatori
    }
weavero-conn-box-seeds =
    { $way ->
        [cited] citato da { $n } dei { $all }: { $names }
       *[cites] cita { $n } dei { $all }: { $names }
    }
weavero-conn-box-through =
    { $to ->
        [them] { $count ->
            [one] { $n } articolo li collega
           *[other] { $n } articoli li collegano
        }
        [many] { $count ->
            [one] { $n } articolo lo collega ai punti di partenza
           *[other] { $n } articoli lo collegano ai punti di partenza
        }
       *[center] { $count ->
            [one] { $n } articolo lo collega a { $name }
           *[other] { $n } articoli lo collegano a { $name }
        }
    }
weavero-conn-box-far = collegato solo in più passi
weavero-conn-box-size =
    { $size ->
        [cited] { $count ->
            [0] nessuno dei miei articoli lo cita
            [one] { $n } dei miei articoli lo cita
           *[other] { $n } dei miei articoli lo citano
        }
        [shown] collegato a { $n } degli articoli mostrati
        [notes] { $n } delle mie note e annotazioni
       *[total] { $count ->
            [one] citato { $n } volta (OpenAlex, { $date })
           *[other] citato { $n } volte (OpenAlex, { $date })
        }
    }
weavero-conn-box-near =
    { $place ->
        [first] il più vicino di { $total }
        [all] più vicino di tutti i { $total }
        [last] tra i più lontani dei { $total }
       *[some] più vicino di { $n } su { $total }
    }
weavero-conn-box-cites =
    { $from ->
        [crossref] ne cita { $n }, secondo Crossref
        [ads] ne cita { $n }, secondo SciX (NASA ADS)
        [openalex] ne cita { $n }, secondo OpenAlex (elenco forse incompleto)
       *[pdf] ne cita { $n }
    }
weavero-conn-box-apart =
    { $dist ->
        [ways] Distanza sconosciuta. { $why }
       *[other] { $why }
    }
weavero-conn-box-together =
    { $count ->
        [one] { $n } articolo insieme
       *[other] { $n } articoli insieme
    }
weavero-conn-size-of =
    { $size ->
        [cited] Dimensione: citato da { $count } dei miei articoli
        [shown] Dimensione: collegato a { $count } degli articoli mostrati
       *[notes] Dimensione: { $count } delle mie note e annotazioni
    }
# At the end of a paper's row in the list, muted: the number its order or its size is about.
weavero-conn-row-n =
    { $by ->
        [cited] citato da { $count } dei miei articoli
        [total]
            { $count ->
                [1] citato una volta
               *[other] citato { $count } volte
            }
        [shown] collegato a { $count } di quelli mostrati
       *[notes]
            { $count ->
                [1] { $count } nota o annotazione
               *[other] { $count } note e annotazioni
            }
    }
weavero-conn-norefs = I suoi riferimenti non sono noti.
weavero-conn-norefs-far = I suoi riferimenti non sono noti: la sua distanza deriva dagli articoli che lo citano.
weavero-conn-apart = Riferimenti non noti
weavero-conn-apart-here = { $count } di { $total } sulla mappa
weavero-conn-apart-tip =
    { $count ->
        [0] Articoli delle tue biblioteche di cui Weavero non ha letto i riferimenti e che non hanno alcun collegamento diretto con il centro. La loro distanza non è nota, perciò stanno a parte, accanto agli articoli che li citano.
        [one] { $count } articolo delle tue biblioteche di cui Weavero non ha letto i riferimenti e che non ha alcun collegamento diretto con il centro. La sua distanza non è nota, perciò sta a parte, accanto agli articoli che lo citano.
       *[other] { $count } articoli delle tue biblioteche di cui Weavero non ha letto i riferimenti e che non hanno alcun collegamento diretto con il centro. La loro distanza non è nota, perciò stanno a parte, accanto agli articoli che li citano.
    }
weavero-conn-apart-one =
    { $dist ->
        [ways] Weavero non ha letto i riferimenti di questo articolo, perciò la sua distanza non è nota.
       *[other] Weavero non ha letto i riferimenti di questo articolo.
    }
# Why the references of one of your papers are not known, on hover and on its card; then, when they are, who gave them: no PDF did.
weavero-conn-refs-why =
    { $why ->
        [nodoi] Senza DOI: i suoi riferimenti non sono noti.
        [none] OpenAlex non ha riferimenti per questo articolo.
        [busy] Richiesta dei suoi riferimenti a OpenAlex…
        [empty] Nel suo PDF non sono stati trovati riferimenti.
        [noneads] Né OpenAlex né SciX (NASA ADS) hanno riferimenti per questo articolo.
       *[later] I suoi riferimenti non sono ancora noti: saranno chiesti a OpenAlex più tardi.
    }
weavero-conn-refs-from =
    { $from ->
        [crossref] Riferimenti da Crossref
        [ads] Riferimenti da SciX (NASA ADS)
       *[openalex] Riferimenti da OpenAlex (elenco forse incompleto)
    }
weavero-conn-refs-group =
    { $group ->
        [part] Non ancora completi · { $count }
        [now] In completamento · { $count }
        [ask] Non ancora chiesti · { $count }
        [none] Nessun elenco su OpenAlex · { $count }
        [found] DOI trovato · { $count }
        [empty] Nessun riferimento trovato nel PDF · { $count }
        [unread] PDF non ancora letto · { $count }
        [nodoi] Senza DOI · { $count }
        [nofound] Nessun DOI trovato · { $count }
        [notext] PDF senza testo · { $count }
        [far] Più lontani · { $count }
       *[nowhere] Nessun elenco trovato · { $count }
    }
weavero-conn-refs-note =
    { $group ->
        [part] { $count ->
            [one] OpenAlex ha dato i loro elenchi; resta da nominare 1 delle opere che citano.
           *[other] OpenAlex ha dato i loro elenchi; restano da nominare { $count } delle opere che citano.
        }
        [ask] Si può chiedere a Crossref, poi a OpenAlex, con i loro DOI.
        [none] Si può chiedere a Crossref con i loro DOI.
        [found] Controllali uno per uno: nulla cambia nei tuoi elementi finché non fai clic.
        [empty] Hanno il loro posto sulla mappa. Si può chiedere a OpenAlex con i loro DOI. Weavero rilegge un PDF da solo quando cambia il file o il suo testo.
        [unread] Weavero li legge da solo; online non si chiede nulla.
        [nodoi] Non c’è nulla con cui chiedere. Libri e tesi hanno raramente un elenco da qualche parte.
        [nofound] Crossref non ha una corrispondenza sicura per titolo, primo autore e anno.
        [notext] Nessuno ha i loro elenchi online, e Zotero non ha il testo di questi PDF. Aprine uno perché sia letto; una scansione richiede prima il riconoscimento del testo.
        [far] Sono più lontani dal centro di quanto la mappa mostri ora.
       *[nowhere] Né OpenAlex né Crossref hanno i loro elenchi. Si chiede di nuovo dopo 7 giorni.
    }
weavero-conn-refs-go =
    { $what ->
        [stop] Interrompi
        [send] Inviale
        [cancel] Annulla
       *[get] Ottieni i loro riferimenti
    }
weavero-conn-refs-go-tip = Chiedere a Crossref, poi a OpenAlex, gli elenchi dei riferimenti di questi articoli con i loro DOI. I tuoi elementi non cambiano.
weavero-conn-refs-cost =
    { $papers ->
        [one] Per 1 articolo, circa { $count } richieste
       *[other] Per { $papers } articoli, circa { $count } richieste
    }
weavero-conn-refs-asking =
    { $about ->
        [no] Richiesta a { $from }… { $sent } di { $all } articoli
       *[yes] Richiesta a { $from }… { $sent } di circa { $all } richieste
    }
weavero-conn-refs-many =
    { $to ->
        [dois] Questo invia { $count } richieste a Crossref, una per articolo: titolo, primo autore e anno.
       *[refs] Questo invia circa { $count } richieste. OpenAlex ne permette circa 1.000 al giorno senza chiave, per tutta la tua rete.
    }
weavero-conn-refs-off = OpenAlex è disattivato nelle impostazioni di Weavero.
weavero-conn-refs-got =
    { $count ->
        [0] Nessun riferimento trovato.
        [one] 1 articolo ha ottenuto i suoi riferimenti ({ $by }).
       *[other] { $count } articoli hanno ottenuto i loro riferimenti ({ $by }).
    }
weavero-conn-refs-end =
    { $end ->
        [stop] Interrotto.
        [hold] OpenAlex per ora non permette altre richieste.
       *[failed] Un servizio non ha risposto: riprova più tardi.
    }
weavero-conn-refs-dois = Cerca i loro DOI
weavero-conn-refs-dois-tip =
    { $count ->
        [one] Chiedere a Crossref di 1 articolo, con titolo, primo autore e anno
       *[other] Chiedere a Crossref di { $count } articoli, con titolo, primo autore e anno
    }
weavero-conn-refs-dois-end =
    { $count ->
        [one] Crossref ha trovato un DOI per 1 di { $all } articoli.
       *[other] Crossref ha trovato un DOI per { $count } di { $all } articoli.
    }
weavero-conn-refs-doi-add = Aggiungi DOI all’elemento
weavero-conn-refs-doi-no = Non questo articolo
weavero-conn-refs-doi-maybe = Forse è un altro articolo: confrontalo prima con il tuo elemento.
weavero-conn-refs-doi-has = L’elemento ha ora un DOI: non è stato modificato nulla.
weavero-conn-card-list =
    { $kind ->
        [references] { $count ->
            [0] Non cita nessun articolo noto qui
           *[other] Ne cita { $count }
        }
       *[citing] { $count ->
            [0] Nessun articolo noto qui lo cita
            [one] { $count } lo cita
           *[other] { $count } lo citano
        }
    }
weavero-conn-card-here = { $count } sulla mappa
weavero-conn-card-back = Torna all’elenco
weavero-conn-word-tip = «{ $word }»: in { $count } dei { $total } titoli di questo gruppo
weavero-conn-group-none = In nessuna collezione
weavero-conn-lane-other = Altri
weavero-conn-group-hint = Clic: solo questi nell’elenco
weavero-conn-list-group =
    { $group }: { $count ->
        [0] nessun articolo sulla mappa
        [one] { $count } articolo
       *[other] { $count } articoli
    }
weavero-conn-around = Intorno a { $name }
weavero-conn-why =
    { $pos ->
        [together] { $count } articoli, citati insieme più spesso che con il resto della mappa
       *[other] { $count } articoli, legati tra loro da citazioni più spesso che al resto della mappa
    }
weavero-conn-why-cited = Citano soprattutto: { $names }
weavero-conn-why-one = { $name } ({ $count })
weavero-conn-why-comma = ,{ " " }
weavero-conn-why-hub = { $name } è legato a { $count } di essi
weavero-conn-year-to = fino al { $year }
weavero-conn-year-none = Senza anno
weavero-conn-act =
    { $act ->
        [open] Apri PDF
        [goto] Vai al riferimento
        [show] Mostra nella biblioteca
        [seed] Aggiungi ai punti di partenza
        [unseed] Rimuovi dai punti di partenza
       *[center] Metti al centro
    }
weavero-conn-goto-tip =
    { $kind ->
        [references] Mostralo nell’elenco dei riferimenti di { $name }
       *[citing] Mostra { $name } nell’elenco dei riferimenti di questo articolo
    }
weavero-conn-center-tip = Mostra la mappa di questo solo articolo
weavero-conn-seed-tip = Mantieni gli articoli al centro e aggiungi questo accanto
weavero-conn-unseed-tip = Toglilo dal centro; gli altri restano
weavero-conn-seeds-n =
    { $count ->
        [one] { $count } punto di partenza
       *[other] { $count } punti di partenza
    }
weavero-conn-seeds-more = +{ $count } altri
weavero-conn-seeds-full = Al massimo { $count } punti di partenza. Rimuoverne uno per aggiungerne un altro.
weavero-conn-seeds-cut = { $count } articoli su { $total }, gli ultimi aggiunti
weavero-conn-seeds-least = almeno { $count }
weavero-conn-seeds-lines =
    { $kind ->
        [references] i punti di partenza ne citano { $count }
        [citing] { $count ->
            [one] { $count } cita un punto di partenza
           *[other] { $count } citano un punto di partenza
        }
        [references-short] ne citano { $count }
       *[citing-short] { $count ->
            [one] { $count } li cita
           *[other] { $count } li citano
        }
    }
weavero-conn-seeds-list =
    { $kind ->
        [references] { $count ->
            [one] { $count } opera citata dai punti di partenza
           *[other] { $count } opere citate dai punti di partenza
        }
        [citing] { $count ->
            [one] { $count } articolo cita un punto di partenza
           *[other] { $count } articoli citano un punto di partenza
        }
        [similar] { $count ->
            [one] { $count } articolo simile a un punto di partenza
           *[other] { $count } articoli simili a un punto di partenza
        }
       *[own] { $count ->
            [one] { $count } articolo citato dai punti di partenza o che li cita
           *[other] { $count } articoli citati dai punti di partenza o che li citano
        }
    }
weavero-conn-seeds-closer = Più vicino di { $count } dei { $total } articoli collegati direttamente a un punto di partenza.
weavero-conn-seeds-through =
    { $count ->
        [one] Collegato a { $name } da { $count } articolo
       *[other] Collegato a { $name } da { $count } articoli
    }
weavero-conn-seeds-ways =
    { $count ->
        [one] e { $count } altro punto di partenza
       *[other] e { $count } altri punti di partenza
    }
weavero-conn-filter-tip = Filtra la mappa e l’elenco
weavero-conn-filter-find-tip = Parole di titolo, autori, rivista e anno. 2015-2020: questi anni. -parola: senza questa parola.
weavero-conn-filter-kind =
    { $kind ->
        [similar] { $count ->
            [0] Articoli simili: nessuno da mostrare per { $name }
           *[other] Articoli simili: { $count } in nessuna delle mie biblioteche
        }
        [references] { $count ->
            [0] Riferimenti bibliografici: nessuno noto per { $name }
            [one] Riferimenti bibliografici: { $name } ne cita { $count }
           *[other] Riferimenti bibliografici: { $name } ne cita { $count }
        }
        [citing] { $count ->
            [0] Articoli che lo citano: nessuno noto per { $name }
            [one] Articoli che lo citano: { $count } cita { $name }
           *[other] Articoli che lo citano: { $count } citano { $name }
        }
        [links] { $count ->
            [0] Link a elementi: nessuno in { $name }
            [one] Link a elementi: { $count } in { $name }
           *[other] Link a elementi: { $count } in { $name }
        }
       *[backlinks] { $count ->
            [0] Link in entrata: nessuno verso { $name }
            [one] Link in entrata: { $count } verso { $name }
           *[other] Link in entrata: { $count } verso { $name }
        }
    }
weavero-conn-filter-count = { $shown } di { $total } articoli
weavero-conn-filter-chip =
    { $out ->
        [yes] Nascosti: { $name }
       *[no] Mostrati: { $name }
    }
weavero-conn-tile-tip =
    { $kind ->
        [pdf] { $filters ->
            [yes] Articoli delle tue biblioteche con un PDF o EPUB che le citazioni collegano a { $name }, direttamente o tramite altri, e che passano i filtri: { $total }.
           *[no] Articoli delle tue biblioteche con un PDF o EPUB che le citazioni collegano a { $name }, direttamente o tramite altri: { $total }.
        }
        [nopdf] { $filters ->
            [yes] Articoli delle tue biblioteche senza PDF che le citazioni collegano a { $name }, direttamente o tramite altri, e che passano i filtri: { $total }.
           *[no] Articoli delle tue biblioteche senza PDF che le citazioni collegano a { $name }, direttamente o tramite altri: { $total }.
        }
       *[web] { $filters ->
            [yes] Lavori non presenti nelle tue biblioteche che le citazioni collegano a { $name }, direttamente o tramite altri, e che passano i filtri: { $total }.
           *[no] Lavori non presenti nelle tue biblioteche che le citazioni collegano a { $name }, direttamente o tramite altri: { $total }.
        }
    }
weavero-conn-tile-on =
    { $part ->
        [all] Sono tutti sulla mappa.
        [back] { $back } sono sulla mappa, pallidi e non contati.
       *[some] { $shown } sono sulla mappa.
    }
weavero-conn-tile-hint = Clic: solo i più vicini di questi · Alt+clic: nascondi questi
weavero-conn-filter-clear-tip = Mostra di nuovo tutti gli articoli
weavero-conn-let = Cancella: mostra di nuovo tutti e { $count }
weavero-conn-filter-none = Nessun articolo corrisponde a questi filtri.
weavero-conn-filter-least = Citato da ≥ { $count }
weavero-conn-filter-group =
    { $group ->
        [journal] Rivista
        [collection] Collezione
        [least] Citato da almeno … dei tuoi articoli
        [mine] Annotazioni e note
       *[unsure] Citazioni
    }
weavero-conn-filter-value =
    { $value ->
        [ann] Annotato
        [note] Con una nota
       *[unsure] Citazioni incerte
    }
weavero-conn-filter-author-tip = Distinti per cognome e iniziale del nome: due persone possono condividere una voce.
weavero-conn-filter-known =
    { $known ->
        [lib] Noto solo per gli articoli delle tue biblioteche: sceglierne uno nasconde gli altri articoli, escluderne uno li mantiene.
       *[names] Non noto per tutti gli articoli: sceglierne uno nasconde quelli che non lo riportano, escluderne uno li mantiene.
    }
weavero-conn-filter-least-tip = Si contano solo gli articoli di cui Weavero ha letto i riferimenti.
weavero-conn-filter-year-tip = Clic: solo questi anni. Maiusc+clic: fino a qui. Alt+clic: nascondi questi anni.
weavero-conn-filter-year-end =
    { $end ->
        [from] Dall’anno
       *[to] All’anno
    }

# ---- The Suggested tab (suggested.ts, 2026-12-26): papers in none of the user's libraries that a set of theirs leads to. ----
# "These papers" are the papers the suggestions are based on; a paper "leads to" a work that it cites, that cites it, or that
# OpenAlex finds similar to it. $way: "cited" (these papers cite the work), "citing" (it cites them), "near" (similar).
weavero-suggested-menu-show =
    .label = Mostra articoli suggeriti
weavero-suggested-tab-title = Suggerimenti
weavero-suggested-tb-hide =
    .label = Nascondi il pulsante Suggerimenti
weavero-lt-menu-suggested-button =
    .label = Pulsante Suggerimenti
weavero-suggested-tb-tip =
    { $kind ->
        [items] Articoli suggeriti per { $count } articoli selezionati
       *[place] Articoli suggeriti per «{ $name }»
    }
weavero-suggested-tb-instead = I suggerimenti non possono basarsi su «{ $name }»: questi sono per l’intera biblioteca
weavero-suggested-based-on = In base a
weavero-suggested-search = Cerca nei suggerimenti
weavero-suggested-base-tip = Scegli su quali dei tuoi articoli si basano i suggerimenti
weavero-suggested-base-sub = Includi sottocollezioni
weavero-suggested-base-linked = Includi i tuoi articoli collegati a questo
weavero-suggested-base-linked-tip =
    { $known ->
        [no] Gli articoli delle tue biblioteche che cita o che lo citano
       *[yes] { $count ->
            [0] Nessuno dei tuoi articoli lo cita o è citato da esso, secondo gli elenchi dei riferimenti noti.
            [one] 1 dei tuoi articoli lo cita o è citato da esso.
           *[other] { $count } dei tuoi articoli lo citano o sono citati da esso.
        }
    }
weavero-suggested-base-selection = Selezione nella biblioteca: { $name }
weavero-suggested-base-gone = Non esiste più
weavero-suggested-base-tag = Con l’etichetta «{ $tag }»
weavero-suggested-base-tags =
    { $any ->
        [yes] { $more ->
            [0] Con le etichette «{ $first }» o «{ $second }»
            [one] Con le etichette «{ $first }», «{ $second }» o 1 altra
           *[other] Con le etichette «{ $first }», «{ $second }» o altre { $more }
        }
       *[no] { $more ->
            [0] Con le etichette «{ $first }» e «{ $second }»
            [one] Con le etichette «{ $first }», «{ $second }» e 1 altra
           *[other] Con le etichette «{ $first }», «{ $second }» e altre { $more }
        }
    }
weavero-suggested-base-tags-whole =
    { $any ->
        [yes] Con almeno una di queste etichette: { $tags }
       *[no] Con tutte queste etichette: { $tags }
    }
weavero-suggested-base-tags-menu = Etichette…
weavero-suggested-base-tags-menu-tip = Gli articoli con una o più etichette di questa biblioteca
weavero-suggested-tags-title = In base alle etichette
weavero-suggested-tags-go = Mostra suggerimenti
weavero-suggested-tags-counts-tip = Un’etichetta su un file, una nota o un’annotazione conta per il suo articolo.
weavero-suggested-tags-how =
    { $any ->
        [yes] Una di queste
       *[no] Tutte queste
    }
weavero-suggested-tags-how-tip =
    { $any ->
        [yes] Gli articoli con almeno una delle etichette selezionate
       *[no] Gli articoli con tutte le etichette selezionate
    }
weavero-suggested-tags-none =
    { $typed ->
        [yes] Nessuna etichetta trovata
       *[no] Nessuna etichetta in questa biblioteca
    }
weavero-suggested-base-recent = Aggiunti o annotati negli ultimi { $days } giorni
weavero-suggested-base-note = Citati in «{ $title }»
weavero-suggested-base-person = Articoli di { $name }
weavero-suggested-ask = Chiedi a OpenAlex…
weavero-suggested-ask-tip = Cerca altri suggerimenti su OpenAlex (openalex.org). Nulla viene inviato prima della tua scelta.
weavero-suggested-reasons = Motivo del suggerimento
weavero-suggested-reason =
    { $reason ->
        [citing] Cita i tuoi
        [similar] Simile ai tuoi
       *[references] Citato dai tuoi
    }
weavero-suggested-reason-ask =
    { $can ->
        [never] Non è possibile chiedere a OpenAlex: questi articoli non hanno un DOI, oppure è disattivato nelle impostazioni di Weavero.
        [now] Richiesta in corso: il numero arriva con i suggerimenti.
       *[no] Non ancora chiesto: scegli Chiedi a OpenAlex…
    }
weavero-suggested-show-tip = Fai clic per mostrarlo nella biblioteca
weavero-suggested-no-tip = Non mi interessa: non suggerire più questo articolo in questa biblioteca (Canc)
weavero-suggested-undo = Annulla
weavero-suggested-again = Suggerisci di nuovo
weavero-suggested-reading-first = Lettura degli elenchi di riferimenti…
weavero-suggested-reading = Lettura degli elenchi di riferimenti: { $done } di { $count }…
weavero-oaask-line =
    { $step ->
        [adding] Aggiunta delle risposte all’elenco…
        [stopping] Interruzione in corso…
       *[asking] Richiesta a OpenAlex: { $done } di { $count }…
    }
weavero-oaask-what =
    { $way ->
        [citing] Chiede quali articoli citano { $papers } dei tuoi articoli.
       *[near] Chiede quali articoli sono simili a { $papers } dei tuoi articoli (richieste: { $count }).
    }
weavero-oaask-sent = Vengono inviati DOI, identificatori di OpenAlex e la tua chiave OpenAlex, se ne hai una. Nient’altro.
weavero-oaask-stop = Interrompi conserva le risposte arrivate.
weavero-oaask-then =
    { $step ->
        [adding] Le risposte sono arrivate. I loro articoli vengono confrontati con le tue biblioteche e aggiunti all’elenco.
       *[stopping] Attende ciò che è già stato chiesto. Le risposte arrivate sono conservate.
    }
weavero-suggested-added =
    { $count ->
        [0] Nessun nuovo suggerimento da OpenAlex
        [one] 1 suggerimento aggiunto da OpenAlex
       *[other] { $count } suggerimenti aggiunti da OpenAlex
    }
weavero-suggested-stopped = Interrotto: { $done } risposte su { $count }
weavero-suggested-added-way =
    { $way ->
        [citing] Cita i tuoi: { $count }. Tuoi articoli per cui OpenAlex ha risposto: { $papers }.
       *[near] Simile ai tuoi: { $count }. Tuoi articoli per cui OpenAlex ha risposto: { $papers }.
    }
weavero-suggested-kept = Risposte del { $date }, conservate fino al { $until }.
weavero-suggested-kept-none = Risposte del { $date } senza articoli che citano: { $count }, conservate fino al { $until }.
weavero-suggested-took =
    { $unit ->
        [minutes] Durata: { $count } min
       *[seconds] Durata: { $count } s
    }
weavero-suggested-ask-all = OpenAlex è già stato interrogato per tutti questi articoli che hanno un DOI.
weavero-suggested-ask-from = La prima risposta scade il { $date }. Dopo, OpenAlex potrà essere interrogato di nuovo una volta riavviato Zotero.
weavero-suggested-reading-tip = Provengono dagli elenchi di riferimenti nei PDF dei tuoi articoli. Non viene inviato nulla.
weavero-suggested-base-items =
    { $count ->
        [one] 1 articolo selezionato
       *[other] { $count } articoli selezionati
    }
weavero-suggested-papers =
    { $count ->
        [one] 1 articolo
       *[other] { $count } articoli
    }
weavero-suggested-count =
    { $count ->
        [one] 1 suggerimento
       *[other] { $count } suggerimenti
    }
weavero-suggested-count-of =
    { $count ->
        [one] { $shown } di 1 suggerimento
       *[other] { $shown } di { $count } suggerimenti
    }
weavero-suggested-unread =
    { $count ->
        [one] L’elenco dei riferimenti di 1 di questi articoli non è noto.
       *[other] Gli elenchi dei riferimenti di { $count } di questi articoli non sono noti.
    }
weavero-suggested-view =
    { $view ->
        [new] Novità
        [classics] Classici
        [beaten] Fuori dai sentieri battuti
        [hidden] Non mi interessa
       *[best] Migliori corrispondenze
    }
weavero-suggested-view-tip =
    { $view ->
        [new] Pubblicati negli ultimi { $recent } anni solari, compreso quello in corso
        [classics] Di almeno { $old } anni fa, e almeno { $least } di questi articoli vi portano
        [beaten] Simili a questi articoli secondo la stima di OpenAlex, senza alcuna citazione trovata tra loro
        [hidden] Articoli che non vuoi vedere suggeriti in questa biblioteca
       *[best] Tutti i suggerimenti: prima quelli a cui portano più articoli, e in più di un modo
    }
weavero-suggested-mode =
    { $mode ->
        [both] Entrambi
        [map] Mappa
       *[list] Elenco
    }
weavero-suggested-source-lists = Riferimenti: letti nei PDF di { $read } articoli su { $count }.
weavero-suggested-source-near =
    { $count ->
        [one] Articoli simili: da OpenAlex, per 1 articolo.
       *[other] Articoli simili: da OpenAlex, per { $count } articoli.
    }
weavero-suggested-source-citing =
    { $count ->
        [one] Articoli che citano: da OpenAlex, per 1 articolo.
       *[other] Articoli che citano: da OpenAlex, per { $count } articoli.
    }
weavero-suggested-source-day = Risposta più vecchia di OpenAlex: { $date }.
weavero-suggested-source-own =
    { $count ->
        [one] Escluso 1 lavoro che questo articolo cita o che lo cita.
       *[other] Esclusi { $count } lavori che questo articolo cita o che lo citano.
    }
weavero-suggested-source-left =
    { $alone ->
        [yes] Esclusi: gli articoli delle tue biblioteche e i lavori a cui porta un solo articolo, a meno che OpenAlex non li trovi simili.
       *[no] Esclusi: gli articoli delle tue biblioteche.
    }
weavero-suggested-ask-way =
    { $way ->
        [citing] Cerca articoli che li citano
       *[near] Cerca articoli simili
    }
weavero-suggested-ask-way-tip =
    { $way ->
        [citing] Aggiunge gli articoli che citano questi. Circa { $count } richieste a OpenAlex; vengono inviati solo DOI, identificatori di OpenAlex e la tua chiave OpenAlex, se ne hai una. Le risposte sono conservate per 30 giorni, 7 quando non ce n’è nessuno.
       *[near] Aggiunge gli articoli che OpenAlex trova simili a questi. Fino a { $count } richieste a OpenAlex; vengono inviati solo DOI, identificatori di OpenAlex e la tua chiave OpenAlex, se ne hai una. Le risposte sono conservate per 30 giorni.
    }
weavero-suggested-why =
    { $way ->
        [citing] { $one ->
            [yes] Cita { $name }
           *[no] Cita { $count } di questi articoli
        }
        [near] { $one ->
            [yes] Simile a { $name }
           *[no] Simile a { $count } di questi articoli
        }
       *[cited] { $one ->
            [yes] Citato da { $name }
           *[no] Citato da { $count } di questi articoli
        }
    }
weavero-suggested-why-tip =
    { $way ->
        [citing] Da OpenAlex. Fai clic per vedere quali articoli.
        [near] Stima di OpenAlex. Fai clic per vedere quali articoli.
       *[cited] Dagli elenchi di riferimenti dei PDF. Fai clic per vedere quali articoli.
    }
weavero-suggested-empty =
    { $state ->
        [hidden] Nessun articolo è stato scartato in questa biblioteca.
        [off] I suggerimenti richiedono gli articoli che citano, disattivati nelle impostazioni di Weavero.
        [noindex] L’elenco dei tuoi articoli non è ancora pronto. Riapri questa scheda tra un momento.
        [noindex1] L’elenco dei tuoi articoli non è ancora pronto.
        [failed] Qualcosa è andato storto e non è stato possibile creare suggerimenti.
        [nopapers] Qui non ci sono articoli su cui basare suggerimenti.
        [search] Nessun suggerimento corrisponde alla ricerca.
        [searchmany] Nessun suggerimento corrisponde alla ricerca. Sono stati cercati i titoli dei primi { $count }; per gli altri, primo autore e anno.
        [nolists] Non è ancora noto alcun elenco di riferimenti per questi articoli. I suggerimenti provengono dagli elenchi di riferimenti dei loro PDF o da OpenAlex.
        [nodoi] Non è ancora noto alcun elenco di riferimenti per questi articoli. Non si può nemmeno interrogare OpenAlex: nessuno ha un DOI.
        [view] Nessun suggerimento in questa vista.
        [nolists1] L’elenco dei riferimenti di questo articolo non è ancora noto. I suggerimenti vengono dall’elenco dei riferimenti nel suo PDF o da OpenAlex.
        [nodoi1] L’elenco dei riferimenti di questo articolo non è ancora noto. Nemmeno OpenAlex può essere interrogato: non ha un DOI.
        [own] Nessun suggerimento oltre ai lavori che questo articolo cita o che lo citano.
        [none1] Nessun suggerimento: questo articolo non porta a nessun lavoro che manchi nelle tue biblioteche.
       *[none] Nessun suggerimento: questi articoli non portano ad alcun lavoro assente dalle tue biblioteche.
    }
weavero-suggested-legend-color =
    { $dot ->
        [green] Tuo, con PDF
        [blue] Tuo, senza PDF
       *[ring] Suggerito
    }
weavero-suggested-legend =
    { $row ->
        [size] tuoi articoli che vi portano
       *[distance] Più vicino al centro: più in alto in Migliori corrispondenze
    }
weavero-suggested-legend-tip =
    { $row ->
        [size] L’area del cerchio di un articolo suggerito segue il numero di questi articoli che vi portano. I tuoi articoli hanno tutti la stessa dimensione.
        [color] Gli anelli sono articoli suggeriti, assenti dalle tue biblioteche. I punti pieni sono i tuoi articoli.
        [edge] Per le dimensioni e l’ordine contano tutti gli articoli su cui si basano i suggerimenti. La mappa ne disegna al massimo 60 tra quelli che portano ai suggerimenti che mostra: quelli che portano al maggior numero di essi. Ognuno sta nella direzione dei suggerimenti a cui porta; la sua distanza non ha significato.
        [shown] I primi nell’ordine di Migliori corrispondenze. Il cursore ne mostra di più o di meno, fino a 600. Ingrandisci la mappa per distinguerli e vedere più nomi. L’elenco li contiene tutti.
       *[distance] Solo per gli articoli suggeriti: l’ordine di Migliori corrispondenze, dal centro verso l’esterno. I tuoi articoli stanno intorno, vicino a quelli a cui portano; la loro distanza non ha significato.
    }
weavero-suggested-legend-row =
    { $row ->
        [shown] Mostrati
       *[edge] Bordo
    }
# A sample circle that stands for every number up to this one.
weavero-suggested-legend-upto = fino a { $count }
weavero-suggested-legend-edge =
    { $part ->
        [all] { $all ->
            [one] Il tuo articolo che porta a questi suggerimenti, accanto a quelli a cui porta
           *[other] I tuoi { $all } articoli che portano a questi suggerimenti, ognuno accanto a quelli a cui porta
        }
       *[some] { $count } dei tuoi { $all } articoli che portano a questi suggerimenti, ognuno accanto a quelli a cui porta
    }
# $why: “Cited by 229 of these papers”.
weavero-suggested-why-map =
    { $count ->
        [0] { $why }, nessuno sulla mappa
       *[other] { $why }, { $count } sulla mappa
    }
weavero-suggested-middle =
    { $count ->
        [one] L’articolo su cui si basano i suggerimenti
       *[other] I { $count } articoli su cui si basano i suggerimenti
    }
weavero-suggested-leads =
    { $count ->
        [one] Porta a 1 suggerimento sulla mappa
       *[other] Porta a { $count } suggerimenti sulla mappa
    }

weavero-lo-tab-title = Panoramica
weavero-lo-menu-show =
    .label = Mostra la panoramica della biblioteca
weavero-lo-file =
    .label = Panoramica della biblioteca
weavero-lo-scope-tip = Scegli una biblioteca o una collezione
weavero-lo-all-libs = Tutte le biblioteche
weavero-lo-sub = Includi le sottocollezioni
weavero-lo-gone = Non esiste più
weavero-lo-view-tip = Vista
weavero-lo-arr-whole = Tutto in vista
weavero-lo-arr-dense = Compatto
weavero-lo-lay-above = Articoli in basso
weavero-lo-lay-right = Articoli a destra
weavero-lo-lay-left = Filtri a sinistra
weavero-lo-place = Dove sono gli articoli
weavero-lo-small-charts = Piccoli grafici per anno
weavero-lo-said = Ogni numero conta gli articoli. Per una persona, un libro conta una volta con i suoi capitoli. Un clic in un blocco riconta gli altri.
weavero-lo-split-tip = Ridimensiona la panoramica
weavero-lo-years = Anni
weavero-lo-legend = I colori delle barre, ognuno un filtro
weavero-lo-published = Pubblicati
weavero-lo-added = Aggiunti
weavero-lo-modified = Modificati
weavero-lo-no-date = Senza data
weavero-lo-before = Prima del { $year }
weavero-lo-span-added = Aggiunti { $years }
weavero-lo-span-modified = Modificati { $years }
weavero-lo-since = Dal { $year }
weavero-lo-since-added = Aggiunti dal { $year }
weavero-lo-since-modified = Modificati dal { $year }
weavero-lo-year-tip =
    { $n ->
        [one] { $years }: { $n } articolo pubblicato
       *[other] { $years }: { $n } articoli pubblicati
    }
weavero-lo-year-tip-added =
    { $n ->
        [one] { $years }: { $n } articolo aggiunto
       *[other] { $years }: { $n } articoli aggiunti
    }
weavero-lo-year-tip-modified =
    { $n ->
        [one] { $years }: { $n } articolo modificato
       *[other] { $years }: { $n } articoli modificati
    }
weavero-lo-year-tip-nopdf = { $n } senza PDF
weavero-lo-click-tip = Clic: solo questo. Clic su un altro: entrambi. Alt+clic: nascondi. Trascina: un periodo.
weavero-lo-word-tip = «{ $word }» è in { $n } dei { $all } titoli aggiunti a { $month }. Un indizio, non una classificazione. Clic: gli articoli aggiunti nel { $year } con queste parole.
weavero-lo-one-year = Tutti sono stati aggiunti nel { $year }
weavero-lo-big =
    { $n ->
        [one] { $n } di questi articoli è stato modificato il { $day }
       *[other] { $n } di questi articoli sono stati modificati il { $day }
    }
weavero-lo-aside = Metti da parte
weavero-lo-aside-chip = Senza il { $day }
weavero-lo-au = Ricercatori
weavero-lo-jo = Riviste
weavero-lo-co = Collezioni
weavero-lo-tag = Tag
weavero-lo-find-au = Trova un ricercatore
weavero-lo-find-jo = Trova una rivista
weavero-lo-find-co = Trova una collezione
weavero-lo-find-tag = Trova un tag
weavero-lo-found-none = Nessun risultato
weavero-lo-order-tip = Ordine
weavero-lo-by-n = Articoli
weavero-lo-by-cited = Citati qui
weavero-lo-by-name = Nome
weavero-lo-cited-tip = Quanti articoli di questa biblioteca citano questi, secondo gli elenchi dei riferimenti dei loro PDF
weavero-lo-pos-first = Primo autore
weavero-lo-pos-last = Ultimo autore
weavero-lo-pos-both = Primo o ultimo autore
weavero-lo-pos-not-first = Non primo autore
weavero-lo-pos-not-last = Non ultimo autore
weavero-lo-pos-neither = Né primo né ultimo autore
weavero-lo-pos-short-first = Primo
weavero-lo-pos-short-last = Ultimo
weavero-lo-more = +{ $n }
weavero-lo-less = Mostra meno
weavero-lo-n-of = { $n } di { $all }
weavero-lo-row-tip =
    { $all ->
        [one] { $n } di { $all } articolo in { $library }
       *[other] { $n } di { $all } articoli in { $library }
    }
weavero-lo-books-tip =
    { $books ->
        [one] { $chapters ->
            [one] { $books } libro, { $chapters } capitolo; un libro conta una volta
           *[other] { $books } libro, { $chapters } capitoli; un libro conta una volta
        }
       *[other] { $chapters ->
            [one] { $books } libri, { $chapters } capitolo; un libro conta una volta
           *[other] { $books } libri, { $chapters } capitoli; un libro conta una volta
        }
    }
weavero-lo-forms-tip = Scritto anche: { $names }
weavero-lo-order-tip-tag = Ordine, e quali tag
weavero-lo-tags-own = Manuali
weavero-lo-tags-auto = Automatici
weavero-lo-tags-not-own = Non manuali
weavero-lo-tags-not-auto = Non automatici
weavero-lo-tag-own = Tag manuale
weavero-lo-tag-auto = Tag automatico
weavero-lo-tag-tip = Manuale su { $own }, automatico su { $auto }
weavero-lo-tag-tip-all = In { $library }: manuale su { $own }, automatico su { $auto }
weavero-lo-tags-hidden = Il selettore dei tag di Zotero nasconde i tag automatici
weavero-lo-tags-none-own = Nessun tag manuale qui
weavero-lo-tags-none-auto = Nessun tag qui è solo automatico
weavero-lo-tags-none-both = I tag manuali e quelli automatici sono entrambi esclusi
weavero-lo-left-none-au = { $n } senza ricercatore
weavero-lo-left-only = { $n } con un solo autore
weavero-lo-left-two = { $n } con due autori
weavero-lo-left-none-jo =
    { $n ->
        [one] { $n } articolo senza rivista
       *[other] { $n } articoli senza rivista
    }
weavero-lo-left-pre = { $n } su server di preprint
weavero-lo-left-other = { $n } non in una rivista
weavero-lo-left-none-co = { $n } in nessuna collezione
weavero-lo-left-none-part = { $n } in nessuna delle sue parti
weavero-lo-left-none-tag = { $n } senza tag
weavero-lo-left-more = Che cos’altro questo elenco lascia fuori
weavero-lo-pdf-yes = Con PDF
weavero-lo-pdf-no = Senza PDF
weavero-lo-hint =
    { $what ->
        [with] Mostrati con gli altri scelti · clicca di nuovo: togli questi
       *[add] Clic: mostra anche questi · Alt+clic: nascondi questi
    }
weavero-lo-types = Tipi di elemento
weavero-lo-reviews = Articoli di rassegna
weavero-lo-reviews-tip = Articoli che il titolo chiama rassegna («review»), o di una rivista di rassegne. Zotero non ha un campo che lo dica.
weavero-lo-others = Altri
weavero-lo-others-tip = Articoli di rivista che non sono rassegne: { $n }
weavero-lo-review = Rassegna
weavero-lo-why-title = Articolo di rassegna: lo dice il titolo
weavero-lo-why-journal = Articolo di rassegna: è in una rivista di rassegne
weavero-lo-ann = Annotati
weavero-lo-ann-legend = Il secondo verde delle barre
weavero-lo-n-ann = { $n } annotati
weavero-lo-todo = Da completare
weavero-lo-todo-doi = Senza DOI
weavero-lo-todo-year = Senza anno
weavero-lo-todo-author = Senza autore
weavero-lo-todo-journal = Senza rivista
weavero-lo-todo-articles = Solo per gli articoli di rivista
weavero-lo-todo-files = Solo per articoli, atti di convegno, preprint, capitoli di libro, tesi e rapporti
weavero-lo-todo-dated = Per tutti tranne pagine web e software
weavero-lo-todo-none = A questi articoli non manca nulla
weavero-lo-search = Cerca negli articoli
weavero-lo-papers =
    { $n ->
        [one] { $n } articolo
       *[other] { $n } articoli
    }
weavero-lo-papers-of =
    { $all ->
        [one] { $n } di { $all } articolo
       *[other] { $n } di { $all } articoli
    }
weavero-lo-clear-tip = Annulla tutte le scelte
weavero-lo-chosen-more =
    { $n ->
        [one] Un altro scelto
       *[other] Altri { $n } scelti
    }
weavero-lo-chip-first = { $name }, primo autore
weavero-lo-chip-last = { $name }, ultimo autore
weavero-lo-chip-both = { $name }, primo o ultimo autore
weavero-lo-chip-not-first = { $name }, non primo autore
weavero-lo-chip-not-last = { $name }, non ultimo autore
weavero-lo-chip-neither = { $name }, né primo né ultimo autore
weavero-lo-col-cited = Citati qui
weavero-lo-all-papers = Tutti gli articoli
weavero-lo-all-papers-tip = Mostra di nuovo tutti gli articoli
weavero-lo-col-lacks = Manca
weavero-lo-lacks = Manca: { $what }
weavero-lo-lack-pdf = PDF
weavero-lo-lack-doi = DOI
weavero-lo-lack-year = Anno
weavero-lo-lack-author = Autore
weavero-lo-lack-journal = Rivista
weavero-lo-no-title = [Senza titolo]
weavero-lo-reading = Lettura di { $done } elementi su { $all }…
weavero-lo-updating = Aggiornamento…
weavero-lo-failed = Impossibile leggere la biblioteca
weavero-lo-again = Riprova
weavero-lo-empty = Nessun articolo qui
weavero-lo-empty-lib = Questa biblioteca non ha ancora articoli
weavero-lo-none = Nessun articolo corrisponde a tutto questo
weavero-lo-nothing-au = Nessun ricercatore qui
weavero-lo-nothing-jo = Nessuna rivista qui
weavero-lo-nothing-co = Nessuna collezione qui
weavero-lo-nothing-tag = Nessun tag qui
weavero-lo-facts = Dati
weavero-lo-facts-lib = di tutta la biblioteca, qualunque sia la scelta
weavero-lo-facts-lib-short = di tutta la biblioteca
weavero-lo-facts-coll = di tutta la collezione, qualunque sia la scelta
weavero-lo-facts-coll-short = di tutta la collezione
weavero-lo-facts-own = di questa collezione senza le sue sottocollezioni, qualunque sia la scelta
weavero-lo-facts-own-short = solo di questa collezione
weavero-lo-facts-all = di tutte le biblioteche, qualunque sia la scelta
weavero-lo-facts-all-short = di tutte le biblioteche
weavero-lo-facts-hide = Nascondi i dati
weavero-lo-facts-show = Mostra i dati
weavero-lo-facts-split = Ridimensiona i dati
weavero-lo-facts-papers = Articoli
weavero-lo-facts-contents = Contenuto
weavero-lo-facts-contents-sum = ricercatori, riviste, tag
weavero-lo-facts-marks = Punti salienti
weavero-lo-facts-marks-sum = il più vecchio, il più citato, l’ultimo aggiunto
weavero-lo-facts-topics = Argomenti aggiunti
weavero-lo-facts-topics-tip = Per i mesi in cui sono stati aggiunti molti più articoli che in quelli vicini: le parole che spiccano nei loro titoli. Il numero: gli articoli aggiunti in quel mese con queste parole.
weavero-lo-topics-fewer = Mostra meno
weavero-lo-topic-in = { $month }: { $word }, { $n } articoli su { $all }
weavero-lo-fact-items = Elementi
weavero-lo-fact-items-tip = La pagina conta un articolo una volta; le sue copie sono unite
weavero-lo-fact-copies =
    { $n ->
        [one] { $t } duplicato
       *[other] { $t } duplicati
    }
weavero-lo-fact-copies-tip = Duplicati: lo stesso articolo più volte in una biblioteca, con lo stesso tipo di elemento. Un preprint e il suo articolo non sono duplicati.
weavero-lo-fact-half = metà dal { $year }
weavero-lo-fact-half-tip = { $year } è l’anno mediano degli articoli con data
weavero-lo-fact-in = Nel { $year }
weavero-lo-fact-now =
    { $n ->
        [one] { $t } aggiunto · { $past } nel { $before }
       *[other] { $t } aggiunti · { $past } nel { $before }
    }
weavero-lo-fact-pdf = PDF
weavero-lo-fact-pages =
    { $n ->
        [one] { $files ->
            [one] { $t } pagina in { $f } file
           *[other] { $t } pagina in { $f } file
        }
       *[other] { $files ->
            [one] { $t } pagine in { $f } file
           *[other] { $t } pagine in { $f } file
        }
    }
weavero-lo-fact-files =
    { $n ->
        [one] { $t } file
       *[other] { $t } file
    }
weavero-lo-fact-no-pages =
    { $n ->
        [one] { $t } PDF senza numero di pagine in Zotero
       *[other] { $t } PDF senza numero di pagine in Zotero
    }
weavero-lo-fact-ann = Annotazioni
weavero-lo-fact-notes = Note
weavero-lo-fact-on =
    { $n ->
        [one] { $t } su { $p } articolo
       *[other] { $t } su { $p } articoli
    }
weavero-lo-fact-papers =
    { $n ->
        [one] { $t } articolo
       *[other] { $t } articoli
    }
weavero-lo-fact-lacking = Incompleti
weavero-lo-fact-lacking-tip = Articoli senza PDF, anno, autore, DOI o rivista che il loro tipo di elemento dovrebbe avere. Un libro senza DOI o una presentazione senza PDF non è incompleto.
weavero-lo-fact-lacking-go = Mostra solo questi articoli, con ciò che manca a ciascuno. «Tutti gli articoli», sopra l’elenco, li mostra di nuovo tutti.
weavero-lo-fact-gone = Ritirati
weavero-lo-fact-gone-go = Lascia questa pagina: apre { $name } in { $library }
weavero-lo-fact-show = Mostra
weavero-lo-fact-open = Apri
weavero-lo-fact-open-tip = Apre la pagina Ricercatori
weavero-lo-fact-people-tip = Le grafie di uno stesso nome contano una volta
weavero-lo-fact-kept = { $t } con una pagina
weavero-lo-fact-top = { $n } al primo livello
weavero-lo-fact-bare =
    { $n ->
        [one] un’altra lì senza articoli
       *[other] altre { $t } lì senza articoli
    }
weavero-lo-fact-bare-coll = { $t } di esse senza articoli
weavero-lo-fact-inside = { $t } all’interno
weavero-lo-fact-direct = { $t } direttamente in questa collezione
weavero-lo-fact-own =
    { $n ->
        [one] { $t } messo a mano
       *[other] { $t } messi a mano
    }
weavero-lo-fact-tags-tip = Le grafie di uno stesso tag contano una volta
weavero-lo-fact-cites = Citazioni
weavero-lo-fact-cites-lib = { $t } tra questi articoli
weavero-lo-fact-cites-coll = { $t } da questa biblioteca
weavero-lo-fact-cites-tip = Quante volte gli articoli di { $library } citano questi, come in «Citati qui»
weavero-lo-fact-oldest = Il più vecchio
weavero-lo-fact-cited = Il più citato
weavero-lo-fact-cited-tip = Dagli articoli di { $library }, come in «Citati qui»
weavero-lo-fact-times =
    { $n ->
        [one] { $t } volta
       *[other] { $t } volte
    }
weavero-lo-fact-most = Il più annotato
weavero-lo-fact-n-ann =
    { $n ->
        [one] { $t } annotazione
       *[other] { $t } annotazioni
    }
weavero-lo-fact-newest = Ultimo aggiunto
weavero-lo-fact-month = Mese più attivo
weavero-lo-fact-month-n =
    { $n ->
        [one] { $t } articolo aggiunto
       *[other] { $t } articoli aggiunti
    }
weavero-lo-fact-pick = Seleziona questo articolo; nulla viene filtrato
weavero-lo-fact-away =
    { $n ->
        [0] Nessun articolo mostrato
        [one] Non è l’articolo mostrato
       *[other] Non è tra i { $t } articoli mostrati
    }
weavero-lo-fact-away-close = Chiudi
weavero-lo-ip-label = Articolo selezionato
weavero-lo-ip-count =
    { $n ->
        [0] Nessun articolo in questa vista
        [one] { $t } articolo in questa vista
       *[other] { $t } articoli in questa vista
    }
weavero-lo-ip-selected =
    { $n ->
        [one] { $t } articolo selezionato
       *[other] { $t } articoli selezionati
    }
weavero-lo-fact-l-items =
    { $n ->
        [one] { $t } elemento
       *[other] { $t } elementi
    }
weavero-lo-fact-l-years = pubblicati { $years }
weavero-lo-fact-l-now =
    { $n ->
        [one] { $t } aggiunto nel { $year }
       *[other] { $t } aggiunti nel { $year }
    }
weavero-lo-fact-l-lacking =
    { $n ->
        [one] { $t } incompleto
       *[other] { $t } incompleti
    }
weavero-lo-fact-l-pages =
    { $n ->
        [one] { $t } pagina di PDF
       *[other] { $t } pagine di PDF
    }
weavero-lo-fact-l-people =
    { $n ->
        [one] { $t } ricercatore
       *[other] { $t } ricercatori
    }
weavero-lo-fact-l-journals =
    { $n ->
        [one] { $t } rivista
       *[other] { $t } riviste
    }
weavero-lo-fact-l-colls =
    { $n ->
        [one] { $t } collezione
       *[other] { $t } collezioni
    }
weavero-lo-fact-l-tags =
    { $n ->
        [one] { $t } tag
       *[other] { $t } tag
    }
