# Weavero -- Italian (it-IT).
# Machine-assisted translation (Claude), to be reviewed by a native speaker.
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
weavero-pref-nav-links = Link e correlazioni
weavero-pref-nav-filters = Ordinamento e filtri
weavero-pref-nav-bookmarks = Segnalibri
weavero-pref-nav-tabs = Schede e finestre
weavero-pref-nav-extras = Varie
weavero-pref-intro = Link cliccabili nei commenti e nelle note, filtri nella lista degli elementi e nelle schede, segnalibri e colonne della lista degli elementi. La maggior parte delle funzionalità è attiva per impostazione predefinita; disattiva quelle che non usi.
weavero-pref-links-title = Link e correlazioni
weavero-pref-links-enable =
    .aria-label = Attiva i link e le correlazioni
weavero-pref-links-desc = Supporto nel testo per URI cliccabili e Markdown, icone per individuare e raggiungere gli elementi correlati, e strumenti del clic destro per copiare link di Zotero e aggiungere elementi correlati.
weavero-pref-links-mode-title = Modalità di visualizzazione
weavero-pref-links-mode-desc = Come appaiono i link e il Markdown nei commenti e nelle note — <strong>Nel testo</strong>: resa completa; <strong>Icona e popup</strong>: il testo resta semplice e si apre un popup (più leggero).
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
    .label = Markdown
weavero-pref-links-markdown-desc = Markdown: <strong>**grassetto**</strong>, <em>*corsivo*</em>, ~~barrato~~, <span data-l10n-name="mono">`code`</span>, <span data-l10n-name="mono2">[label](url)</span>. Gli schemi dei link ad app si scelgono subito sotto.
weavero-pref-links-schemes-title = Schemi dei link ad app
weavero-pref-links-schemes-desc = Gli schemi che Weavero riconosce come link ad app nei commenti. Attivo solo se <strong>Link ad app</strong> è selezionato qui sopra.
weavero-pref-links-schemes-no-confirm =
    .label = Apri senza finestra di conferma
weavero-pref-links-schemes-no-confirm-desc = Salta la domanda di Firefox “Consentire a questo sito di aprire il link …?” per gli schemi attivati.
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
weavero-pref-links-remote-file-desc = Ogni link chiede conferma una volta prima di aprirsi; Weavero ricorda i link che apri. Disattivando l’opzione vengono dimenticati.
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
weavero-pref-links-view-icons-desc = Badge di link / elementi correlati disegnati sulla pagina sopra le annotazioni che hanno un link o elementi correlati. Deseleziona per lasciare il documento senza sovrapposizioni.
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
weavero-pref-links-internal-desc = <strong>Ctrl/Cmd+clic</strong> su un link interno (figura, equazione, citazione) invia la sua destinazione in una vista divisa; <strong>Maiusc+clic</strong> la invia in una finestra separata. Se non è ancora aperta una divisione, creane una:
weavero-pref-links-internal-horizontal =
    .label = Divisione orizzontale
weavero-pref-links-internal-vertical =
    .label = Divisione verticale
weavero-pref-uri-title = Utilità URI
weavero-pref-uri-enable =
    .aria-label = Attiva le utilità URI
weavero-pref-uri-desc = Voci del clic destro che copiano negli appunti link diretti <span data-l10n-name="mono">zotero://</span>.
weavero-pref-uri-copy-item =
    .label = “Copia link zotero://select” / “Copia link zotero://open” nei menu degli elementi
weavero-pref-uri-copy-item-desc = Copia un link <span data-l10n-name="mono">zotero://select/…</span> che porta all’elemento.
weavero-pref-uri-copy-collection =
    .label = “Copia link della collezione” / “Copia link della ricerca salvata”
weavero-pref-uri-copy-collection-desc = Aggiunge una voce per copiare il link al menu contestuale del riquadro delle collezioni.
weavero-pref-relations-title = Correlazioni ed elementi collegati
weavero-pref-relations-enable =
    .aria-label = Attiva le funzionalità di correlazioni ed elementi collegati
weavero-pref-relations-desc = Funzionalità basate sulle correlazioni tra elementi di Zotero e sul meccanismo degli elementi collegati.
weavero-pref-relations-add-related =
    .label = “Aggiungi elemento correlato…” nel menu della lista degli elementi
weavero-pref-relations-add-related-desc = Apre la finestra di selezione degli elementi e collega gli elementi scelti come correlati (gestisce più annotazioni alla volta).
weavero-pref-relations-chain-badge =
    .label = Badge a catena sulle righe delle annotazioni con elementi correlati
weavero-pref-relations-chain-badge-desc = Un’icona a catena accanto alle annotazioni che hanno elementi correlati; cliccala per vederne la lista.
weavero-pref-relations-backlinks =
    .label = Sezione “Link in entrata” nel riquadro degli elementi
weavero-pref-relations-backlinks-desc = Ciò che punta qui: i commenti delle annotazioni e le note che contengono un link di Zotero (zotero://) o una citazione di nota dell’elemento selezionato, raggruppati per elemento, con il testo attorno al link. Anche nel riquadro contestuale delle schede del lettore e delle note, e nel filtro “Ha link in entrata”.
weavero-pref-relations-item-links =
    .label = Sezione “Link a elementi” nel riquadro degli elementi
weavero-pref-relations-item-links-desc = Dove punta l’elemento selezionato: i link di Zotero (zotero://) e le citazioni di nota (le citazioni e le annotazioni che l’editor delle note di Zotero aggiunge a una nota) scritti nelle sue note e nei commenti delle sue annotazioni, raggruppati per la nota o l’annotazione che li contiene, con il testo attorno a ciascuno. Un link il cui elemento non esiste più, o la cui biblioteca di gruppo non è in questo profilo, è elencato in grigio e non è contato. Anche nel riquadro contestuale delle schede del lettore e delle note, e nell’anteprima che appare quando il puntatore si ferma su un link di Zotero o su una citazione di nota in una nota, in un commento di annotazione o nella lista degli elementi.
weavero-pref-relations-children-scope =
    .label = Conta ed elenca i tag e gli elementi correlati dei figli nelle sezioni Tag e Correlazioni
weavero-pref-relations-children-scope-desc = Accanto ai titoli delle sezioni Tag e Correlazioni, quanti ne ha l’elemento stesso e quanti ne hanno i suoi allegati, note e annotazioni. Clicca un numero per mostrare solo quelli, Alt+clic per nasconderli; i tag o gli elementi correlati di un figlio sono elencati sotto quelli dell’elemento, sotto un’intestazione propria di quel figlio. Se disattivato, le due sezioni sono disegnate come fa Zotero.
weavero-pref-relations-references =
    .label = Segna i riferimenti che hai nei popup delle citazioni di un PDF
weavero-pref-relations-references-desc = Quando passi il puntatore su una citazione nel testo, Zotero elenca i riferimenti a cui rimanda. Ogni riferimento che è un elemento di una delle tue biblioteche riceve un segno — ● con un PDF, ○ senza — e pulsanti per aprire il suo PDF in una nuova scheda, in una nuova finestra o accanto all’articolo che stai leggendo (vista divisa: quell’articolo resta bloccato dal suo lato). ⋯ lo mostra nella biblioteca, apre la sua copia in un’altra biblioteca o ne copia il link. I riferimenti sono trovati tramite DOI, titolo, oppure volume e prima pagina, solo nelle biblioteche di questo computer, e nulla viene modificato nelle tue biblioteche. Nulla passa da Internet, a meno che tu non clicchi su «Apri nel browser» (o sul globo o sull’anello grigio) per un riferimento che non hai: si apre il suo link, oppure viene cercato su Crossref, altrimenti su Google Scholar.
weavero-pref-relations-references-marks =
    .label = Segna le voci della lista dei riferimenti bibliografici
weavero-pref-relations-references-marks-desc = Un piccolo segno nel margine accanto a ogni voce della lista dei riferimenti dell’articolo che hai; cliccalo per aprire il riferimento, mostrarlo nella biblioteca o copiarne il link. Non mostrato in Modalità lettura.
weavero-pref-relations-references-section =
    .label = Sezione “Riferimenti bibliografici” nel riquadro degli elementi del lettore
weavero-pref-relations-references-section-desc = La lista dei riferimenti dell’articolo, nell’ordine del documento, con gli stessi segni e pulsanti, e quanti dei suoi riferimenti hai; mostrala tutta o solo ciò che hai. Clicca un riferimento per vederlo nel PDF.
weavero-pref-relations-references-citedby =
    .label = Sezione “Citato da” nel riquadro degli elementi
weavero-pref-relations-references-citedby-desc = Gli articoli delle tue biblioteche le cui liste di riferimenti citano l’elemento, con il loro numero. Weavero legge le liste di riferimenti dei tuoi PDF in background, da ciò che Zotero conserva accanto a ogni PDF (il suo indice full-text e la struttura dei PDF che hai aperto nel lettore di Zotero). Clicca un articolo per aprirlo al suo riferimento all’elemento. Nulla passa da Internet e nulla viene modificato nelle tue biblioteche.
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
weavero-pref-relations-references-card-buttons-desc = I pulsanti sotto la scheda di un articolo, nel menu di un riferimento e nei feed, dopo il pulsante della biblioteca che lo mostra nella tua biblioteca: apri il suo PDF o EPUB in una nuova scheda, accanto all’articolo (vista divisa), in una nuova finestra o nel visualizzatore del sistema; oppure apri la sua pagina web (il suo URL, altrimenti il suo DOI, altrimenti una pagina allegata). Gli allegati elencati sotto hanno gli stessi pulsanti per il proprio file (tranne la pagina web).
weavero-pref-relations-references-sdt-build =
    .label = Genera i dati di struttura di Zotero per tutti i PDF
weavero-pref-relations-references-sdt-build-desc = Zotero genera i dati di struttura di un PDF, compresa la sua lista dei riferimenti, quando apri il PDF nel suo lettore. Con questa opzione Zotero li genera per ogni PDF delle tue biblioteche, in background, uno alla volta, a partire da quelli aggiunti più di recente, così che Riferimenti bibliografici e Citato da leggano le liste precise. Lavora solo mentre non usi il computer, e ciò che apri non lo aspetta mai. Disattivato per impostazione predefinita; qui sotto, ciò che richiede per le tue biblioteche.
weavero-sdt-build-warn-title = Generare i dati di struttura di tutti i tuoi PDF?
weavero-sdt-build-warn-intro =
    { $count ->
        [0] Ogni PDF delle tue biblioteche ha già i suoi dati di struttura. Zotero li genererà per i PDF che aggiungerai, uno alla volta.
        [one] Zotero genererà i dati di struttura di { $count } PDF che non li ha ancora, come se lo aprissi una volta nel lettore di Zotero.
       *[other] Zotero genererà i dati di struttura dei { $count } PDF che non li hanno ancora, come se aprissi ciascuno di essi una volta nel lettore di Zotero: uno alla volta, a partire da quelli aggiunti più di recente.
    }
weavero-sdt-build-warn-time = Tempo: circa { $time } di lavoro in background. Lavora solo mentre non usi il computer (nessun uso di tastiera o mouse per un minuto), quindi si distribuisce su quei momenti; un core del processore resta occupato mentre lavora. Ciò che apri in Zotero non lo aspetta mai. Riprende dopo un riavvio.
weavero-sdt-build-warn-disk = Disco: circa { $disk } in più, in un file accanto a ogni PDF.
weavero-sdt-build-warn-sync = Nulla viene sincronizzato o caricato: ogni computer genera i propri.
weavero-sdt-build-warn-cache = È la cache di Zotero stesso (.zotero-sdt-cache), come aprire ogni PDF una volta. I file possono essere eliminati in qualsiasi momento; Zotero ne genera di nuovo uno quando apre quel PDF.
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
weavero-pref-relations-references-sdt-clean-desc = I dati di struttura che Zotero conserva accanto ai tuoi documenti e le cache che Weavero genera dalle tue biblioteche, tra cui l’indice di Citato da, occupano spazio su disco. Eliminarli non fa perdere nulla: vengono rigenerati quando servono. I tuoi dati restano come sono.
weavero-sdt-clean-measuring = Misurazione dei dati generati…
weavero-sdt-clean-size =
    { $index ->
        [yes] { $count ->
            [0] Dati generati: { $size }, l’indice di Citato da.
            [1] Dati generati: { $size }, i dati di struttura di { $count } documento e l’indice di Citato da.
           *[other] Dati generati: { $size }, i dati di struttura di { $count } documenti e l’indice di Citato da.
        }
       *[no] { $count ->
            [0] Dati generati: { $size }.
            [1] Dati generati: { $size }, i dati di struttura di { $count } documento.
           *[other] Dati generati: { $size }, i dati di struttura di { $count } documenti.
        }
    }
weavero-sdt-clean-button = Elimina i dati generati…
weavero-sdt-clean-running = Eliminazione dei dati generati: { $done } di { $total } documenti…
weavero-sdt-clean-done =
    { $count ->
        [0] Dati generati eliminati: { $size }.
        [1] Dati generati eliminati: { $size }, compresi i dati di struttura di { $count } documento.
       *[other] Dati generati eliminati: { $size }, compresi i dati di struttura di { $count } documenti.
    }
weavero-sdt-clean-done-failed =
    { $failed ->
        [1] Dati generati eliminati: { $size }. { $failed } file non è stato eliminato: forse un altro programma lo sta usando. Riprova più tardi.
       *[other] Dati generati eliminati: { $size }. { $failed } file non sono stati eliminati: forse un altro programma li sta usando. Riprova più tardi.
    }
weavero-sdt-clean-warn-title = Eliminare i dati generati?
weavero-sdt-clean-warn-intro =
    { $count ->
        [0] Verranno eliminati { $size } di dati generati dalle tue biblioteche: le cache di Weavero, compreso l’indice di Citato da.
        [1] Verranno eliminati { $size } di dati generati dalle tue biblioteche: i dati di struttura di { $count } documento (il file .zotero-sdt-cache di Zotero stesso) e le cache che Weavero ne ha generato, compreso l’indice di Citato da.
       *[other] Verranno eliminati { $size } di dati generati dalle tue biblioteche: i dati di struttura di { $count } documenti (i file .zotero-sdt-cache di Zotero stesso) e le cache che Weavero ne ha generato, compreso l’indice di Citato da.
    }
weavero-sdt-clean-warn-back = Non si perde nulla: Zotero rigenera i dati di struttura di un documento quando lo apri nel suo lettore, o per ogni PDF con “Genera i dati di struttura di Zotero per tutti i PDF”, e Citato da rigenera il suo indice in background.
weavero-sdt-clean-warn-off = “Genera i dati di struttura di Zotero per tutti i PDF” viene disattivato.
weavero-sdt-clean-warn-kept = I tuoi dati restano come sono: gli indici che hai modificato, i segnalibri, i gruppi di schede e le sessioni, i Ricercatori e le impostazioni dei feed.
weavero-sdt-clean-warn-ok = Elimina
# Cited by paused for the free space on the disk of Zotero's data directory ($free,
# $min: sizes as Settings writes them), or writes of its index that failed lately
# ($count files): Settings' note under Remove Built Data (cited-by.ts
# _wvCbDiskNoteL10n; code review safety-5).
weavero-citedby-low-disk = “Citato da” è in pausa: { $free } liberi sul disco della directory dei dati di Zotero, meno di { $min }. Riprende da solo appena c’è più spazio.
weavero-citedby-write-failed =
    { $count ->
        [one] “Citato da” non è riuscito a salvare di recente { $count } file del suo indice. Controlla lo spazio libero e i permessi della directory dei dati di Zotero.
       *[other] “Citato da” non è riuscito a salvare di recente { $count } file del suo indice. Controlla lo spazio libero e i permessi della directory dei dati di Zotero.
    }
weavero-pref-relations-open-related =
    .label = Sottomenu “Apri elemento correlato” nel lettore
weavero-pref-relations-open-related-desc = Voci Apri nel lettore / In una nuova finestra per ogni elemento correlato, nel menu contestuale delle annotazioni.
weavero-pref-relations-libraries-tint =
    .label = Colora le righe delle biblioteche collegate nel riquadro degli elementi
weavero-pref-relations-libraries-tint-desc = Evidenzia la riga della biblioteca dell’elemento mostrato nella sezione Biblioteche e Collezioni.
weavero-pref-filters-title = Ordinamento e filtri
weavero-pref-filters-enable =
    .aria-label = Attiva ordinamento e filtri
weavero-pref-filters-desc = I controlli che ordinano, nascondono, attenuano o delimitano l’insieme visibile — l’ordinamento delle annotazioni nel lettore, il pannello dei filtri della lista degli elementi (il pulsante ▾ della barra degli strumenti) e i filtri per biblioteca / tipo di file nel menu delle schede.
weavero-pref-filters-ann-sort =
    .label = Ordinamento delle annotazioni nel lettore
weavero-pref-filters-ann-sort-desc = Ordina la barra laterale Annotazioni del lettore per posizione, data di inserimento o data di modifica — clic destro sull’intestazione della scheda Annotazioni per il menu; mentre è attivo un ordinamento per data compare una barra di ordinamento a un clic, e le annotazioni mostrano allora entrambe le date, prima quella dell’ordinamento.
weavero-pref-filters-card-date-added =
    .label = Mostra la data di inserimento sulle annotazioni
weavero-pref-filters-card-date-modified =
    .label = Mostra la data di modifica sulle annotazioni
weavero-pref-filters-card-dates-desc = Le date in fondo a ogni annotazione nella barra laterale Annotazioni del lettore, qualunque sia l’ordinamento; passa il puntatore su una data per vederle entrambe per intero. Clic destro sull’intestazione della scheda Annotazioni in un lettore per scegliere solo per quel documento. Le annotazioni importate da un PDF creato in un altro programma portano la data in cui Zotero le ha importate.
weavero-pref-filters-items-tree =
    .label = Pannello dei filtri della lista degli elementi
weavero-pref-filters-items-tree-desc = Il pulsante ▾ della barra degli strumenti accanto alla casella di ricerca, più il popup dei filtri (colore/tipo/tipo di file, tag, autori, collezioni, ricerche salvate).
weavero-pref-filters-read-status =
    .label = Filtro Stato di lettura (Zotero Reading List)
weavero-pref-filters-read-status-desc = Aggiunge una riga Stato di lettura al popup dei filtri della lista degli elementi quando è installato il plugin Zotero Reading List — filtra per ⭐ Nuovo / 📙 Da leggere / 📖 In corso / 📗 Letto / … (Alt+clic per escludere).
weavero-pref-filters-item-count =
    .label = Conteggio dettagliato degli elementi
weavero-pref-filters-item-count-desc = Sostituisce “N elementi in questa schermata” del riquadro degli elementi con un dettaglio — elementi · allegati · note · annotazioni — così è chiaro cosa conta il numero e perché cambia quando espandi una riga. Mentre un filtro è attivo, mostra anche quante righe corrispondono e quante sono lì solo per il contesto. Disattiva per avere il numero unico di Zotero.
weavero-pref-filters-selection-target =
    .label = Destinazione della selezione a tre stati
weavero-pref-filters-selection-target-desc = Caselle Genitore / Allegato / Annotazione che delimitano Ctrl+A e attenuano le righe fuori dalla destinazione.
weavero-pref-filters-collapse-advanced =
    .label = Comprimi la Ricerca avanzata tornando alla Ricerca veloce
weavero-pref-filters-collapse-advanced-desc = Il pulsante di compressione di Zotero nasconde l’editor della Ricerca avanzata ma lascia applicato il suo filtro, mostrando solo un’etichetta “Ricerca avanzata”. Con questa opzione, comprimere riporta invece alla casella della Ricerca veloce con la stessa query — l’inverso naturale dell’espansione con il pulsante a imbuto — ogni volta che la ricerca è esprimibile con la Ricerca veloce (parole semplici in Titolo, Autore, Anno, Tutti i campi & tag o Tutto). Una ricerca che usa altro, come una condizione sull’autore o sulla data, si comprime ancora come fa Zotero. Il pulsante di chiusura ✕ cancella e chiude sempre.
weavero-pref-filters-tabs-library =
    .label = Filtro per biblioteca nel menu delle schede
weavero-pref-filters-tabs-library-desc = Una casella accanto a ogni intestazione di biblioteca nel popup “Elenca tutte le schede”, che nasconde quelle schede.
weavero-pref-filters-tabs-file-type =
    .label = Filtro per tipo di file nel menu delle schede
weavero-pref-filters-tabs-file-type-desc = Il pulsante a imbuto nel popup “Elenca tutte le schede” per un filtro per tipo di allegato.
weavero-pref-bookmarks-title = Segnalibri
weavero-pref-bookmarks-enable =
    .aria-label = Attiva i segnalibri
weavero-pref-bookmarks-desc = Segnalibri su due ambiti — un menu a discesa nella barra degli strumenti del riquadro delle collezioni per elementi / collezioni / ricerche, e una scheda nella barra laterale del lettore per posizioni nel documento.
weavero-pref-bookmarks-sync-note = I segnalibri non si sincronizzano ancora tra computer — sono salvati in locale in <span data-l10n-name="mono">&lt;Zotero data dir&gt;/weavero/bookmarks.json</span>. (Passeranno all’archiviazione sincronizzata che Zotero gestirà per i plugin, quando sarà disponibile.)
weavero-pref-bookmarks-library =
    .label = Segnalibri della biblioteca
weavero-pref-bookmarks-library-desc = Un menu a discesa Segnalibri nella barra degli strumenti del riquadro delle collezioni per elementi / collezioni / ricerche salvate.
weavero-pref-bookmarks-library-autohide =
    .label = Nascondi automaticamente il pulsante dei segnalibri della biblioteca quando è vuoto
weavero-pref-bookmarks-collection-scroll-title = Dove appare una collezione aperta da un segnalibro
weavero-pref-bookmarks-collection-scroll-desc = Quando un segnalibro apre una collezione, una biblioteca o una ricerca salvata, il riquadro delle collezioni la fa scorrere:
weavero-pref-bookmarks-collection-scroll-top =
    .label = In cima al riquadro (predefinito)
weavero-pref-bookmarks-collection-scroll-native =
    .label = Comportamento di Zotero: scorre solo quanto serve
weavero-pref-bookmarks-document =
    .label = Segnalibri del documento
weavero-pref-bookmarks-document-desc = Una scheda Segnalibri nella barra laterale del lettore per posizioni nel documento. Trascinaci sopra un’annotazione o una selezione per aggiungerla ai segnalibri.
weavero-pref-bookmarks-document-autohide =
    .label = Nascondi automaticamente la scheda dei segnalibri del documento quando è vuota
weavero-pref-bookmarks-library-in-reader =
    .label = Mostra la scheda dei segnalibri della biblioteca nel lettore
weavero-pref-bookmarks-library-in-reader-desc = Sfoglia i segnalibri della biblioteca accanto a quelli del documento (Ctrl+clic per unire le due viste).
weavero-pref-bookmarks-page-numbers =
    .label = Mostra i numeri di pagina accanto ai segnalibri del documento
weavero-pref-bookmarks-page-numbers-desc = L’etichetta “p. N” a destra di ogni segnalibro. Clic destro sulla scheda Segnalibri in un lettore per mostrarle o nasconderle solo per quel documento. L’anteprima mostra comunque la pagina.
weavero-pref-tabs-title = Schede e finestre
weavero-pref-tabs-enable =
    .aria-label = Attiva le funzionalità di schede e finestre
weavero-pref-tabs-desc = Gruppi di schede, cornice della finestra in stile browser, più finestre principali e un riquadro degli elementi nelle finestre separate del lettore.
weavero-pref-tabs-desc-native = Gruppi di schede, cornice della finestra in stile browser e strumenti per lavorare in più finestre.
weavero-pref-tabs-groups =
    .label = Gruppi di schede nella barra delle schede
weavero-pref-tabs-groups-desc = Raggruppa le schede come in Firefox: clic destro su una scheda → “Aggiungi a un gruppo di schede…” per un gruppo con nome e colore. Clicca l’etichetta del gruppo per comprimerlo o espanderlo; clic destro sull’etichetta per rinominare il gruppo, cambiarne il colore, scioglierlo o chiuderlo. I gruppi restano dopo i riavvii.
weavero-pref-tabs-split-view =
    .label = Vista divisa
weavero-pref-tabs-split-view-desc = Mostra due schede affiancate, come in Firefox: clic destro su una scheda → “Aggiungi vista divisa”, oppure seleziona due schede e scegli “Apri in vista divisa”. Nella lista degli elementi, “Apri il PDF in vista divisa” lo apre accanto alla biblioteca; i link nelle note e nei commenti offrono “Apri il link in vista divisa”. Trascina la barra tra le due per ridimensionarle. Le divisioni restano dopo i riavvii.
weavero-pref-tabs-split-dock-desc = Per tenere in vista una scheda, clic destro su di essa → “Blocca scheda”: si sposta sul lato sinistro della finestra, e il lato destro mostra la scheda che selezioni (blocca la biblioteca, e un elemento che apri da essa si apre accanto). La scheda bloccata ha una cornice dorata e un lucchetto sulla sua icona; mentre sei su di essa, la scheda mostrata accanto è ombreggiata. Clicca la scheda bloccata per comprimere il suo lato e lasciare la finestra alla scheda in cui sei; cliccala di nuovo per riportarla. Per sbloccarla, clic destro su di essa → “Sblocca scheda”.
weavero-pref-tabs-split-footer =
    .label = Mostra un’etichetta su ogni lato il cui riquadro degli elementi è chiuso
weavero-pref-tabs-split-footer-desc = In una vista divisa, un lato con il riquadro degli elementi chiuso mostra l’icona e il titolo della sua scheda nell’angolo in basso, con un menu per la divisione (separare le schede, invertirle, chiuderle entrambe). Aprire il riquadro degli elementi di quel lato nasconde l’etichetta: l’intestazione del riquadro indica l’elemento.
weavero-pref-tabs-library-pin-name =
    .label = Mostra il nome della scheda della biblioteca quando è appuntata
weavero-pref-tabs-library-pin-name-desc = Una scheda appuntata della Biblioteca personale (o di una biblioteca di gruppo) mostra la sua icona e il suo nome, larga quanto serve al nome, anziché la sola icona. Questa opzione è l’impostazione predefinita di ogni scheda di biblioteca; “Mostra il nome della scheda”, nel menu del clic destro di una scheda appuntata, mostra o nasconde solo il nome di quella scheda, e la scelta propria della scheda prevale su questa opzione.
weavero-pref-tabs-sessions =
    .label = Sessioni di schede
weavero-pref-tabs-sessions-desc = Salva insiemi di schede con un nome e passa dall’uno all’altro dal popup “Elenca tutte le schede”. Le schede attuali sono sempre la sessione corrente; “+ Nuova sessione” apre uno spazio di lavoro nuovo, e cambiare sessione richiede un clic. Disattiva questa opzione per nascondere l’interfaccia delle sessioni e congelare le sessioni salvate — restano inattive (mai sovrascritte) e ricompaiono quando la riattivi.
weavero-pref-tabs-session-bm-confirm =
    .label = Chiedi prima che un segnalibro di sessione cambi sessione
weavero-pref-tabs-session-bm-confirm-desc = Un segnalibro di una sessione di schede chiude le schede e le finestre aperte e apre quella sessione; restano salvate nella sessione corrente. Disattiva questa opzione per cambiare senza la domanda.
weavero-pref-tabs-window-icons =
    .label = Icone della barra delle applicazioni per ogni finestra (Windows)
weavero-pref-tabs-window-icons-desc = Dà a ogni finestra aggiuntiva una propria icona — l’icona di Zotero con un badge quadrato colorato per le finestre principali e un badge rotondo colorato per le finestre del lettore (la finestra primaria mantiene l’icona semplice) — così le anteprime della barra delle applicazioni, Visualizzazione attività e Alt+Tab distinguono le finestre a colpo d’occhio, come Chrome contrassegna le finestre dei suoi profili. Solo Windows.
weavero-pref-tabs-window-icons-desc-native = Dà a ogni finestra aggiuntiva una propria icona — l’icona di Zotero con un badge quadrato colorato (la finestra primaria mantiene l’icona semplice) — così le anteprime della barra delle applicazioni, Visualizzazione attività e Alt+Tab distinguono le finestre a colpo d’occhio, come Chrome contrassegna le finestre dei suoi profili. Solo Windows.
weavero-pref-tabs-windows-only = Solo Windows — nessun effetto su questo sistema.
weavero-pref-tabs-taskbar-buttons =
    .label = Pulsante separato nella barra delle applicazioni per ogni finestra (Windows)
weavero-pref-tabs-taskbar-buttons-desc = Dà a ogni finestra aggiuntiva (principale e del lettore) un proprio pulsante nella barra delle applicazioni, con la sua icona con badge, mostrato sul monitor in cui si trova la finestra — invece di raggruppare tutte le finestre dietro un unico pulsante di Zotero. Nota: le finestre separate escono dal riquadro di anteprima condiviso. Disattivato per impostazione predefinita.
weavero-pref-tabs-taskbar-buttons-desc-native = Dà a ogni finestra aggiuntiva un proprio pulsante nella barra delle applicazioni, con la sua icona con badge, mostrato sul monitor in cui si trova la finestra — invece di raggruppare tutte le finestre dietro un unico pulsante di Zotero. Nota: le finestre separate escono dal riquadro di anteprima condiviso. Disattivato per impostazione predefinita.
weavero-pref-tabs-progress-window =
    .label = Pulsanti per ridurre a icona e ingrandire la finestra «Trova il full text»
weavero-pref-tabs-progress-window-desc = La finestra di avanzamento di «Trova il full text» e «Recupera metadati» riceve nella barra del titolo i pulsanti per ridurla a icona e ingrandirla, e il suo pulsante «Riduci a icona» la riduce a icona invece di chiuderla. Il lavoro prosegue in entrambi i casi. Attivato per impostazione predefinita.
weavero-pref-tabs-title-glyphs =
    .label = Simbolo del tipo di finestra nei titoli delle finestre
weavero-pref-tabs-title-glyphs-desc = Alternativa per i sistemi diversi da Windows (disattivata per impostazione predefinita): antepone al titolo di ogni finestra un piccolo segno del suo tipo — ⚓ per la finestra primaria, quadrati (■ □ ▣) per le altre finestre principali, cerchi (● ○ ◉) per le finestre del lettore. Ha effetto man mano che i titoli si aggiornano, ad es. al prossimo cambio di scheda.
weavero-pref-tabs-title-glyphs-desc-native = Alternativa per i sistemi diversi da Windows (disattivata per impostazione predefinita): antepone al titolo di ogni finestra un piccolo segno del suo tipo — ⚓ per la finestra primaria, quadrati (■ □ ▣) per le altre finestre. Ha effetto man mano che i titoli si aggiornano, ad es. al prossimo cambio di scheda.
weavero-pref-tabs-window-name-title = Nome della finestra nel titolo della finestra
weavero-pref-tabs-window-name-desc = Mostra il nome di una finestra rinominata nel suo titolo di sistema — anteprime della barra delle applicazioni, Alt+Tab e Visualizzazione attività — come “Assegna un nome alla finestra” di Chrome. <strong>Prima del titolo</strong> mantiene il contesto della pagina (“Principale — Azam et al.”); <strong>Sostituisci il titolo</strong> mostra solo il nome. Le finestre senza un nome personalizzato mantengono sempre il titolo normale.
weavero-pref-tabs-window-name-off =
    .label = Disattivato
weavero-pref-tabs-window-name-prefix =
    .label = Prima del titolo
weavero-pref-tabs-window-name-replace =
    .label = Sostituisci il titolo
weavero-pref-titlebar-title = Nascondi la barra del titolo
weavero-pref-titlebar-enable =
    .aria-label = Nascondi la barra del titolo (stile Firefox)
weavero-pref-titlebar-desc = Sostituisce la barra del titolo con una barra in stile browser — i menu si tolgono di mezzo (premi Alt) e i pulsanti della finestra passano nella striscia delle schede. Solo Windows / Linux.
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
weavero-pref-titlebar-note-deck-desc = Aprire una nota in una nuova finestra usa una finestra in stile lettore che può accogliere schede di PDF / note trascinate. Richiede che la barra del titolo della finestra del lettore sia sostituita, qui sopra. Una nota indipendente (senza genitore) mostra brevemente un documento segnaposto mentre la finestra si apre.
weavero-pref-mainwin-title = Più finestre principali
weavero-pref-mainwin-native-note = Questa versione di Zotero ha le sue finestre e le sue schede di biblioteca, quindi le apre, le sposta e le ripristina da sé, e le opzioni proprie delle finestre aggiuntive di Weavero sono disattivate qui. Le finestre salvate, le sessioni di schede e la finestra della Ricerca avanzata funzionano come sempre.
weavero-pref-mainwin-enable =
    .label = Apri nuove finestre principali
weavero-pref-mainwin-enable-desc = Una seconda finestra principale indipendente, con le sue schede, colonne, filtri e larghezze dei riquadri: Ctrl+N / ⌘N, <em>File → Nuova finestra principale</em>, le voci <em>Nuova finestra</em> dei menu delle schede e degli elementi, e la Ricerca avanzata in una nuova finestra. Se disattivato, nessuna di queste ne apre una.
weavero-pref-mainwin-restore =
    .label = Ripristina le finestre aggiuntive al riavvio
weavero-pref-mainwin-restore-desc = Riapre le finestre aggiuntive che avevi aperte quando Zotero si riavvia.
weavero-pref-mainwin-adv-shortcut =
    .label = Ctrl+Maiusc+F / ⇧⌘F apre la Ricerca avanzata in una nuova finestra
weavero-pref-mainwin-adv-shortcut-desc = La scorciatoia della Ricerca avanzata di Zotero apre la ricerca in questa finestra. Con questa opzione apre invece una nuova finestra sulla collezione corrente — come Maiusc+clic sull’imbuto o <em>Modifica → Ricerca avanzata in una nuova finestra</em>. Zotero 10.
weavero-pref-mainwin-adv-hide-panes =
    .label = Nascondi i riquadri laterali nella finestra della Ricerca avanzata
weavero-pref-mainwin-adv-hide-panes-desc = La finestra si apre solo con la ricerca e i suoi risultati — senza riquadro delle collezioni né riquadro degli elementi — come la finestra separata della Ricerca avanzata di Zotero 9. <em>Aspetto → Layout</em> riporta un riquadro in quella finestra.
weavero-pref-reader-pane-title = Riquadro degli elementi nelle finestre separate del lettore
weavero-pref-reader-pane-enable =
    .label = Mostra un riquadro degli elementi accanto al lettore nelle finestre separate
weavero-pref-reader-pane-desc = Aggiunge il riquadro informazioni / contestuale dell’elemento (sezioni, navigazione laterale) alle finestre indipendenti del lettore, come il riquadro destro della finestra principale.
weavero-pref-extras-title = Varie
weavero-pref-extras-enable =
    .aria-label = Attiva le aggiunte visive
weavero-pref-extras-desc = Piccole indicazioni informative aggiunte all’interfaccia esistente di Zotero — badge nella lista degli elementi, colonne della lista degli elementi e simboli nella striscia delle schede.
weavero-pref-columns-title = Colonne della lista degli elementi
weavero-pref-columns-desc = Colonne aggiuntive, nascoste finché non le attivi dal selettore delle colonne (clic destro sull’intestazione della lista degli elementi).
weavero-pref-columns-annotations =
    .label = Colonna “Annotazioni”
weavero-pref-columns-annotations-desc = Numero di annotazioni sugli allegati (sommate su tutti gli allegati per gli elementi normali).
weavero-pref-columns-tags-auto =
    .label = Colonna “Tag” — aggiungi il numero di tag automatici
weavero-pref-columns-tags-auto-desc = Mostra i tag manuali (blu) e i tag automatici. Deseleziona per mostrare solo il numero dei manuali. È l’impostazione predefinita per ogni finestra: una finestra può scegliere per conto suo dal menu del clic destro dell’intestazione della colonna (Tag › Numero di tag automatici).
weavero-pref-columns-related =
    .label = Colonna “Correlazioni”
weavero-pref-columns-related-desc = Numero di elementi correlati per riga.
weavero-pref-columns-backlinks =
    .label = Colonna “Link in entrata”
weavero-pref-columns-backlinks-desc = Numero di commenti di annotazione e di note, altrove, che rimandano all’elemento, ai suoi allegati, note o annotazioni.
weavero-pref-columns-item-links =
    .label = Colonna “Link a elementi”
weavero-pref-columns-item-links-desc = Numero degli elementi di Zotero a cui rimandano le note e i commenti di annotazione della riga, tramite link di Zotero o citazioni di nota (un link interrotto è elencato, non contato).
weavero-pref-columns-ext-links =
    .label = Colonna “Link esterni”
weavero-pref-columns-ext-links-desc = Numero dei link web e ad app scritti nelle note e nei commenti di annotazione della riga (ogni link una volta; un link zotero:// appartiene a Link a elementi). Clicca il numero per la lista.
weavero-pref-itemslist-title = Lista degli elementi e schede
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
weavero-pref-itemslist-title-lines-desc = Altezza fissa rende ogni riga alta quanto questo numero di righe di testo. Adatta a ogni titolo rende ogni riga alta quanto serve al suo titolo, fino a questo numero di righe. Le altre colonne di testo vanno a capo entro quell’altezza, e tutto si allinea in cima alla riga. Il testo più lungo termina con i puntini di sospensione, e le righe figlie restano su una sola riga.
weavero-pref-itemslist-added-by =
    .label = Mostra Aggiunto da per le annotazioni
weavero-pref-itemslist-added-by-desc = Nelle biblioteche di gruppo, un badge con l’autore dell’annotazione accanto alla sua riga.
weavero-pref-itemslist-added-by-colors =
    .label = Usa un colore diverso per ogni utente in Aggiunto da
weavero-pref-itemslist-added-by-colors-desc = Colora il testo e il badge di Aggiunto da con un colore per utente. Deseleziona per il colore del testo predefinito.
weavero-pref-itemslist-group-glyph =
    .label = Simbolo della biblioteca di gruppo + suggerimento sulle schede
weavero-pref-itemslist-group-glyph-desc = Un simbolo a grappolo sull’icona del tipo di file delle schede il cui elemento è in una biblioteca di gruppo, più un suggerimento più ricco.
weavero-pref-itemslist-tab-ring =
    .label = Schede in stile Firefox: arrotondate, con un contorno sulla scheda selezionata
weavero-pref-itemslist-tab-ring-desc = Schede a forma di pillola e un sottile contorno dal viola all’arancione attorno alla scheda selezionata, come il nuovo design delle schede di Firefox. Deseleziona per le schede di Zotero: angoli squadrati e una scheda selezionata in rilievo.
weavero-pref-itemslist-layout-menu =
    .label = Aspetto → Layout segue la scheda
weavero-pref-itemslist-layout-menu-desc = Le voci di <em>Aspetto → Layout</em> di Zotero mostrano o nascondono i riquadri della biblioteca qualunque sia la scheda in primo piano. In una scheda del lettore il sottomenu mostra invece i riquadri del lettore — <em>Barra laterale</em>, <em>Riquadro contestuale</em> e il <em>Selettore di colori e tag</em> in fondo al riquadro delle annotazioni — con il loro stato reale come segni di spunta; una scheda di nota mostra <em>Riquadro contestuale</em> (e <em>Riquadro dell’indice</em> con Better Notes); la scheda della biblioteca mantiene le voci di Zotero. Una finestra separata del lettore riceve un proprio sottomenu Layout. Se disattivato, il menu è quello di Zotero così com’è.
weavero-pref-itemslist-layout-menu-desc-native = Le voci di <em>Aspetto → Layout</em> di Zotero mostrano o nascondono i riquadri della biblioteca qualunque sia la scheda in primo piano. In una scheda del lettore il sottomenu mostra invece i riquadri del lettore — <em>Barra laterale</em>, <em>Riquadro contestuale</em> e il <em>Selettore di colori e tag</em> in fondo al riquadro delle annotazioni — con il loro stato reale come segni di spunta; una scheda di nota mostra <em>Riquadro contestuale</em> (e <em>Riquadro dell’indice</em> con Better Notes); la scheda della biblioteca mantiene le voci di Zotero. Se disattivato, il menu è quello di Zotero così com’è.
weavero-pref-collections-title = Riquadro delle collezioni
weavero-pref-collections-pane-toggle =
    .label = Pulsante per comprimere / espandere il riquadro delle collezioni
weavero-pref-collections-pane-toggle-desc = Un pulsante all’estremità sinistra della barra degli strumenti, come quelli del riquadro degli elementi e del lettore. <em>Aspetto → Layout</em> continua a funzionare accanto a esso.
weavero-pref-collections-tag-selector-handle =
    .label = Maniglia sul Riquadro dei tag: clicca per comprimerlo o espanderlo
weavero-pref-collections-tag-selector-handle-desc = Una piccola pillola sul bordo superiore del Riquadro dei tag. Un clic ripiega il riquadro su quel bordo, il successivo lo riporta; trascinare il bordo continua a ridimensionarlo. Un tag selezionato continua a filtrare la lista mentre il riquadro è ripiegato, e la pillola diventa blu per segnalarlo. <em>Aspetto → Layout → Riquadro dei tag</em> mostra lo stesso stato.
weavero-pref-collections-no-collapse =
    .label = Il ridimensionamento di un riquadro laterale si ferma alla sua larghezza minima
weavero-pref-collections-no-collapse-desc = Trascinare il bordo di un riquadro laterale si ferma alla sua larghezza minima invece di chiuderlo di scatto: il riquadro delle collezioni, il riquadro degli elementi, il riquadro contestuale delle schede del lettore e il riquadro degli elementi delle finestre del lettore. Comprimili con i loro pulsanti o con <em>Aspetto → Layout</em>. Se disattivato, si chiudono tutti di scatto come in Zotero.
weavero-pref-collections-no-collapse-desc-native = Trascinare il bordo di un riquadro laterale si ferma alla sua larghezza minima invece di chiuderlo di scatto: il riquadro delle collezioni, il riquadro degli elementi e il riquadro contestuale delle schede del lettore. Comprimili con i loro pulsanti o con <em>Aspetto → Layout</em>. Se disattivato, si chiudono tutti di scatto come in Zotero.
weavero-pref-collections-sticky-parents =
    .label = Tieni le collezioni genitrici fissate in alto durante lo scorrimento
weavero-pref-collections-sticky-lead = Fino a
weavero-pref-collections-sticky-unit = { $count ->
        [one] livello
       *[other] livelli
    }
weavero-pref-collections-sticky-parents-desc = I genitori delle collezioni in cima al riquadro restano fissati sopra di esse, come nell’albero dei file di VS Code. Clicca un genitore fissato per andarci; la sua freccia lo comprime. I due alberi della Gestione di collezioni e biblioteche si fissano allo stesso modo.
weavero-pref-collections-search-folders =
    .label = Cartelle per le ricerche salvate
weavero-pref-collections-search-folders-names =
    .label = Leggi le cartelle anche dai nomi delle ricerche (Persone/Studenti/…)
weavero-pref-collections-search-folders-desc = Le ricerche salvate possono essere raccolte in cartelle sotto la loro biblioteca: trascina una ricerca su una cartella, oppure fai clic destro su di essa: Sposta nella cartella. Weavero conserva le cartelle su questo computer; nella tua biblioteca non cambia nulla. Le cartelle aperte vengono salvate con ogni sessione. Con la seconda opzione, una ricerca chiamata «A/B/C» appare come «C» nella cartella A › B, come con il plugin Saved Search Folders.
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
weavero-pref-bm-layout-desc = Disposizioni di prova da confrontare, cambiate qui in tutte le finestre insieme. «Pulsante e sezione», quella predefinita: un pulsante Segnalibri in fondo alla barra superiore del riquadro delle collezioni apre i segnalibri della biblioteca, e una sezione Segnalibri può restare aperta sotto l’albero delle collezioni o in alto. «Come in v1.2.5»: solo il pulsante Segnalibri e il suo menu a discesa, come prima.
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
weavero-pref-left-tab-feeds-desc = Una scheda Feed accanto alla scheda Collezioni mostra i tuoi feed a parte, e la scheda Collezioni mostra allora le tue librerie senza di essi. Ogni finestra conserva la propria scheda, e ogni scheda torna alla riga che mostrava per ultima. Finché è attiva, la sezione Feed non può più essere nascosta per intero; i singoli feed sì.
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
weavero-bmpane-folder-current = Questa cartella contiene ciò che è visualizzato
# The funnel above the collections pane (coll-funnel.ts): Settings.
weavero-pref-collections-funnel =
    .label = Imbuto sopra il riquadro delle collezioni
weavero-pref-collections-funnel-desc = Un pulsante a imbuto filtra ciò che il riquadro delle collezioni mostra: collezioni, ricerche salvate, feed, le righe speciali (Elementi duplicati, Elementi non collocati, Cestino…), ogni biblioteca e le sezioni proprie di Weavero. Si trova nella barra degli strumenti del riquadro: alla fine del campo «Filtra collezioni» di Zotero, che la lente apre, oppure accanto alla lente, dove resta, con un punto, finché un filtro è attivo. Fai clic su un chip per mostrare solo quello, Alt+clic per nasconderlo. Ogni finestra mantiene il proprio filtro, salvato con la sua sessione; «Usa come predefinito» nell’imbuto lo rende il filtro da cui parte ogni finestra.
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
        [hidden] Biblioteche nascoste per impostazione predefinita: { $names }
        [only] Biblioteche mostrate per impostazione predefinita: solo { $names }
       *[none] Tutte le biblioteche sono mostrate per impostazione predefinita.
    }
weavero-pref-collfunnel-libs-reset = Reimposta
# The funnel's button. $active: yes when it filters; $parts: what it filters.
weavero-cf-tb-tip = { $active ->
        [yes] Filtro del riquadro delle collezioni: { $parts }
       *[no] Filtra il riquadro delle collezioni
    }
# The funnel's rows of chips.
weavero-cf-row-kinds = Tipi
weavero-cf-row-libs = Biblioteche
weavero-cf-row-secs = Sezioni di Weavero
weavero-cf-kind-collections = Collezioni
weavero-cf-kind-searches = Ricerche salvate
weavero-cf-kind-feeds = Feed
weavero-cf-kind-special = Righe speciali
weavero-cf-kind-special-tip = Elementi duplicati, Elementi non collocati, Letti di recente, Elementi ritirati dalla pubblicazione, Le mie pubblicazioni e Cestino
weavero-cf-sec-folders = Cartelle delle ricerche salvate
weavero-cf-hint = Clic: mostra solo questo. Alt+clic: nascondi.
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
weavero-pref-collections-sticky-headers =
    .label = Tieni le intestazioni delle sezioni fissate in cima al riquadro degli elementi durante lo scorrimento
weavero-pref-collections-sticky-headers-desc = L’intestazione di ogni sezione resta fissata in cima al riquadro degli elementi mentre la sua sezione scorre, finché l’intestazione successiva non la spinge fuori; dentro Link a elementi, Link in entrata e le sezioni Tag e Correlazioni ampliate, il titolo della parte le cui righe stanno passando resta sotto di essa. Un clic su un’intestazione fissata comprime comunque la sua sezione. Nel riquadro degli elementi della biblioteca e nei riquadri contestuali delle schede del lettore e delle note.
weavero-pref-collections-path-tooltip =
    .label = Mostra il percorso completo di una collezione al passaggio del puntatore
weavero-pref-collections-indent-guides =
    .label = Guide di rientro nel riquadro delle collezioni
weavero-pref-collections-indent-guides-desc = Una sottile linea verticale per ogni livello, così le collezioni sorelle si allineano visivamente.
weavero-pref-plugins-title = Gestione dei plugin
weavero-pref-plugins-extras =
    .label = Aggiunte alla Gestione dei plugin (casella di ricerca, dettagli dei riquadri, finestra normale)
weavero-pref-plugins-extras-desc = Strumenti → Plugin riceve una casella di ricerca (Ctrl+F la attiva, × la svuota), riquadri che mostrano autore [proprietario GitHub] · versione · ultimo aggiornamento, una finestra normale con riduci a icona/ingrandisci (con <em>Nascondi la barra del titolo → Gestione dei plugin</em> attivo, il layout della barra del titolo della finestra principale; disattivato, la barra del titolo e la barra dei menu del sistema), e Aggiornamenti recenti sempre visibile, con un menu sulla sua intestazione per scegliere quanto indietro risale (dall’ultimo giorno a tutti; quello di Zotero si ferma a 2 giorni), scelta che viene ricordata. La gestione si riapre sulla lista dei plugin. Su Zotero 11, la cui gestione nasconde la barra laterale, la barra laterale ritorna con Plugin e Aggiornamenti recenti (e Aggiornamenti disponibili mentre ci sono aggiornamenti in sospeso).
weavero-pref-merge-title = Unione dei duplicati
weavero-pref-merge-newest =
    .label = Metti per primo l’elemento aggiunto più di recente e usalo come master
weavero-pref-merge-newest-desc = Quando unisci degli elementi (in Elementi duplicati, o con Unisci gli elementi... su una selezione), Zotero li elenca per data di aggiunta, dal più vecchio, e mantiene il più vecchio come master. Con questa opzione attiva, l’ultimo aggiunto viene per primo ed è il master; puoi sempre sceglierne un altro nell’elenco. Disattivata: l’ordine di Zotero.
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
weavero-pref-nondup-desc = In Elementi duplicati, “Non duplicati” toglie un gruppo dall’elenco e lo ricorda nei dati di Weavero; negli elementi non viene scritto nulla. Il file qui sotto è nel formato di Zoplicate.
weavero-pref-nondup-count =
    { $count ->
        [0] Nessuna coppia segnata come non duplicata.
        [one] { $count } coppia segnata come non duplicata.
       *[other] { $count } coppie segnate come non duplicate.
    }
weavero-pref-nondup-waiting = { $count } attendono elementi che non sono su questo computer.
weavero-pref-nondup-import = Importa da Zoplicate…
weavero-pref-nondup-export = Esporta…
weavero-pref-nondup-imported = { $added } coppie importate; { $already } già presenti; { $waiting } attendono elementi che non sono su questo computer; { $missing } librerie non trovate.
weavero-pref-nondup-import-failed = Questo file non è un file “non duplicati” di Zoplicate.

weavero-pref-defatt-title = Allegato predefinito
weavero-pref-defatt-enable =
    .label = Apri un allegato o una nota scelti invece della scelta automatica di Zotero
weavero-pref-defatt-desc = Clic destro su qualsiasi figlio di un elemento — allegato (PDF o no), URL collegato o nota — e scegli <b>▶️ Imposta come allegato predefinito</b> per aprire quello invece della scelta abituale di Zotero. La scelta è salvata come il tag <b>▶️ wv-defatt</b> su quel figlio, quindi si sincronizza sugli altri dispositivi e sopravvive senza Weavero. Cerca <b>wv-defatt</b> (o il simbolo ▶️) per elencare ogni elemento contrassegnato; il tag non contiene di proposito parole comuni, così non compare mai in ricerche estranee. Disattivare questa opzione ferma la sostituzione ma conserva le tue scelte.
weavero-pref-defatt-sort-default =
    .label = Mostra per primo l’allegato predefinito nella lista degli allegati
weavero-pref-defatt-sort-auto =
    .label = Mostra per prima la scelta automatica di Zotero quando non è impostato un predefinito
weavero-pref-defatt-mark-auto =
    .label = Segna la scelta automatica con un ▷ attenuato nella lista degli elementi e nel riquadro degli elementi
weavero-pref-defatt-sort-desc = Con le due opzioni qui sopra, ciò che si apre con il doppio clic sta nella prima riga degli allegati di un elemento. Il <b>▷</b> attenuato mostra sempre la scelta automatica di Zotero — così vedi cosa si aprirebbe se il predefinito scelto venisse rimosso — mentre un predefinito scelto mantiene il suo segno pieno <b>▶️</b>.
weavero-pref-defatt-import = Vieni da <b>Default Attachment</b> di <b>PikaPei</b>? Le tue scelte vengono importate automaticamente al primo avvio di Weavero, e i dati di quel plugin restano intatti — vedi il README per rimuoverli a mano quando non ti servono più.
weavero-pref-ext-viewer-title = Visualizzatore esterno
weavero-pref-ext-viewer-enable =
    .label = “Apri nel visualizzatore esterno” nei menu degli elementi / delle schede
weavero-pref-ext-viewer-desc = Apre il miglior allegato di un elemento con l’app predefinita del sistema (PDF, EPUB, pagina web salvata, immagine, …). Attivo per impostazione predefinita.
weavero-pref-undo-title = Annulla
weavero-pref-undo-buttons =
    .label = Frecce Annulla / Ripeti nella barra degli strumenti del lettore
weavero-pref-undo-buttons-desc = Due frecce dopo gli strumenti di annotazione: clicca per annullare o ripetere l’ultimo passaggio della scheda del lettore (indice, segnalibri, annotazioni), clic destro per la cronologia. Ctrl+Z, Ctrl+Y e Modifica → Annulla funzionano in ogni caso. Attivo per impostazione predefinita.
weavero-pref-link-preview-title = Anteprime dei link
weavero-pref-link-preview-entry =
    .label = Evidenzia l’intero riferimento nelle anteprime dei link
weavero-pref-link-preview-entry-desc = Quando il puntatore si ferma su una citazione, l’anteprima della lista dei riferimenti evidenzia ogni riga della voce citata con una leggera tinta rossa, al posto del riquadro scuro di Zotero sulla sua prima riga. Se disattivato: l’anteprima di Zotero così com’è. Attivo per impostazione predefinita.
weavero-pref-outline-title = Indice del lettore
weavero-pref-outline-highlight =
    .label = Evidenzia il testo del titolo quando clicchi una voce dell’indice
weavero-pref-outline-highlight-desc = Fa lampeggiare il testo reale del titolo al clic, nei PDF, negli EPUB e nelle pagine web salvate, e in una nota dal suo indice; per gli indici incorporati nei PDF Weavero trova il titolo sulla pagina. Corrispondenza approssimativa — con pagine scansionate o font insoliti può limitarsi al salto senza evidenziazione.
weavero-pref-outline-page-numbers =
    .label = Mostra i numeri di pagina accanto alle voci dell’indice
weavero-pref-outline-page-numbers-desc = L’etichetta “p. N” a destra di ogni voce. Clic destro sulla scheda Indice in un lettore per mostrarle o nasconderle solo per quel documento.
weavero-pref-outline-size-title = Dimensione del testo dell’indice
weavero-pref-outline-size-desc = <strong>Indice di Zotero</strong> e <strong>Riquadro degli elementi di Zotero</strong> seguono <em>Aspetto → Dimensione del font</em> (le dimensioni mostrate sono quelle attuali); <strong>Fissa</strong> resta alla dimensione scelta qualunque sia la Dimensione del font. Clic destro sulla scheda Indice in un lettore per scegliere una dimensione solo per quel documento.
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
weavero-pref-outline-keys-desc = Nessuna è impostata di serie. Clicca una casella e premi i tasti che vuoi — va bene anche una sola lettera; le combinazioni già usate da Zotero o dal lettore vengono rifiutate. Funzionano nelle schede del lettore, mai mentre scrivi in un campo di testo, e appaiono accanto alle voci di menu corrispondenti.
weavero-pref-outline-key-selection = Aggiungi il testo selezionato
weavero-pref-outline-key-remove = Rimuovi
weavero-pref-outline-key-pin = Fissa un punto
weavero-pref-outline-key-page-top = Inizio pagina (PDF)
weavero-pref-outline-key-page-bottom = Fine pagina (PDF)
weavero-pref-notes-title = Note
weavero-pref-notes-outline =
    .label = Indice accanto alle note
weavero-pref-notes-outline-desc = Un pannello che elenca i titoli della nota a sinistra della nota, con la sezione che stai leggendo evidenziata. Clicca un titolo per andarci; clic destro per copiarne un link. Aperto per impostazione predefinita nelle schede e nelle finestre delle note, ripiegato nel riquadro degli elementi e accanto a un lettore — il pulsante della barra laterale all’estremità sinistra della barra degli strumenti della nota lo mostra o lo nasconde. Con Better Notes installato, questo indice sostituisce il suo riquadro sinistro nelle schede delle note; deseleziona questa opzione per riavere quel riquadro, con le sue mappe mentali e a bolle.
weavero-pref-notes-folding =
    .label = Frecce di ripiegamento su titoli ed elenchi delle note
weavero-pref-notes-folding-desc = Una freccia nel margine prima di ogni titolo nasconde tutto ciò che sta sotto, fino al titolo successivo dello stesso livello o di un livello superiore. Una freccia prima di una voce di elenco, puntato o numerato, nasconde tutto ciò che sta sotto la sua prima riga: le sue sottovoci e gli altri paragrafi. <em>Ripiega tutto</em> e <em>Espandi tutto</em> in fondo al menu del clic destro della nota agiscono su tutta la nota insieme. Cambia solo la vista — la nota stessa resta intatta, e chi non ha Weavero vede la nota intera. I ripiegamenti sono ricordati per ogni nota su questo computer. Entrambe le opzioni richiedono <em>Link e correlazioni → Note: Editor delle note</em>.
weavero-pref-notes-citations =
    .label = Citazioni dopo i link di Zotero nelle note
weavero-pref-notes-citations-desc = Clic destro su un link <code data-l10n-name="scheme">zotero://</code> in una nota per <em>Aggiungi citazione dopo il link</em>: il link resta, e la citazione dell’elemento creata da Zotero lo segue. Un link a una pagina di un PDF cita l’elemento genitore del PDF a quella pagina (la pagina stampata di un’annotazione che vi si trova, se c’è); un link a un’evidenziatura o a una sottolineatura aggiunge il suo testo citato e la citazione, come quando trascini l’annotazione nella nota. <em>Aggiungi citazioni dopo i link nella selezione</em> e <em>Aggiungi citazioni dopo tutti i link</em> ne aggiungono diverse insieme; un solo Annulla le ritira tutte. Le citazioni sono quelle di Zotero: si sincronizzano e si leggono allo stesso modo senza Weavero. I link alle note, ai file senza elemento genitore e a un’altra biblioteca restano come sono. Richiede <em>Link e correlazioni → Note: Editor delle note</em>.
weavero-pref-annpane-title = Riquadro delle annotazioni del lettore
weavero-pref-annpane-reader-funnel =
    .label = Imbuto sopra il lettore
weavero-pref-annpane-reader-funnel-desc = Filtra le annotazioni del documento sulla pagina e nel riquadro delle annotazioni insieme — per colore, tipo, tag, commento, persona o data. Se disattivato, il pulsante scompare e il suo filtro viene messo da parte: tutte le annotazioni tornano visibili, tranne quelle filtrate dal selettore di colori e tag di Zotero. Riattivato, un documento aperto ritrova il proprio filtro.
weavero-pref-annpane-funnel =
    .label = Imbuto accanto alla casella di ricerca del riquadro
weavero-pref-annpane-funnel-desc = A differenza dell’imbuto sopra il lettore, che nasconde le annotazioni anche dalla pagina, questo restringe solo il riquadro delle annotazioni — per colore, tipo, tag, commento, persona o data — e la pagina mantiene ogni annotazione. Stessi chip e stessi gesti. Ogni documento mantiene il proprio filtro; i tipi qui sotto sono il punto di partenza per tutti. Con l’imbuto disattivato, il riquadro segue semplicemente i tipi qui sotto.
weavero-pref-annpane-selector-handle =
    .label = Maniglia sul selettore di colori e tag di Zotero in fondo al riquadro
weavero-pref-annpane-selector-handle-desc = Una piccola pillola sul bordo superiore del selettore: un clic ripiega il selettore su quel bordo, il successivo lo riporta — un solo stato per tutti i documenti, mantenuto dopo i riavvii (mostrato all’inizio). <em>Aspetto → Layout → Selettore di colori e tag</em> nasconde del tutto il selettore, pillola compresa, come fa la voce Riquadro dei tag della biblioteca. Quando è aperto, il selettore filtra insieme il riquadro e il documento, e un’annotazione trascinata su un colore o un tag lo assume (Maiusc per rimuoverlo). Una selezione resta in vigore mentre è ripiegato; la pillola diventa blu per segnalarlo. Se disattivato, il selettore è sempre mostrato, come in Zotero.
weavero-pref-annpane-types-title = Tipi di annotazione mostrati nel riquadro
weavero-pref-annpane-types-desc = Deseleziona un tipo per escluderlo dal riquadro in ogni documento; resta visibile sulla pagina. L’imbuto può ignorare questa scelta per un documento, e il suo “Usa come predefinito” la riscrive qui.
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
weavero-menu-file-citing =
    .label = Citazioni dei miei lavori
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
weavero-note-cite-why-readonly = Questa nota è di sola lettura.
weavero-note-cite-why-noitem = Questo link non indica alcun elemento.
weavero-note-cite-why-note = Una nota non può essere citata.
weavero-note-cite-why-nolibrary = La biblioteca collegata non è in questo Zotero.
weavero-note-cite-why-otherlibrary = Una nota cita solo elementi della propria biblioteca, come fa Aggiungi citazione di Zotero.
weavero-note-cite-why-missing = L’elemento collegato non è nella biblioteca.
weavero-note-cite-why-noparent = Un file senza elemento genitore non può essere citato.
weavero-note-cite-why-notcitable = Questo elemento non può essere citato.
weavero-note-cite-why-cited = Già citato subito dopo il link.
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
       *[here] Nella tua biblioteca ({ $library })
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
weavero-refs-cited = { $count ->
        [one] Citato una volta nel testo
       *[other] Citato { $count } volte nel testo
    }
weavero-refs-cited-tip =
    .title = Mostra o nascondi i punti del testo che Zotero collega a questo riferimento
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
weavero-refs-cites-col-more = altri { $count }…
weavero-refs-cites-col-more-tip = Mostra tutti i { $count } punti nella sezione Riferimenti bibliografici
weavero-refs-web-tip =
    .title = { $how ->
        [link] Non è nelle tue biblioteche.{ "\u000A" }Clicca per aprirlo nel browser: { $url }
       *[lookup] Non è nelle tue biblioteche.{ "\u000A" }Clicca per cercarlo online (Crossref, altrimenti una ricerca su Google Scholar).
    }
weavero-citedby-header =
    .label = { $state ->
        [counted] { $count ->
            [one] { $count } Articolo che lo cita
           *[other] { $count } Articoli che lo citano
        }
       *[none] Citato da
    }
weavero-citedby-sidenav =
    .tooltiptext = Citato da (Weavero)
weavero-citedby-row = { $title }
    Clicca per aprire questo articolo al suo riferimento all’elemento.
weavero-citedby-building = Lettura delle liste dei riferimenti dei tuoi PDF in corso: { $done } di { $total }…
weavero-citedby-more = Mostra altri { $count }
weavero-citedby-also = anche in { $libraries }
weavero-citedby-also-label = Anche in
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
weavero-lf-sort-short = { $field ->
        [paper] Ordine dell’articolo
        [year] Anno
        [cited] Citazioni
        [title] Titolo
        [author] Primo autore
       *[added] Data inserimento
    }
weavero-lf-sort-button =
    .title = Ordinamento
weavero-lf-sort-heading =
    .label = Ordina per
weavero-lf-sort =
    .label = { $field ->
        [paper] Ordine nell’articolo
        [year] Anno
        [cited] Citazioni nelle tue biblioteche
        [title] Titolo
        [author] Primo autore
       *[added] Data inserimento
    }
weavero-lf-sort-dir =
    .title = { $order ->
        [newest] Prima i più recenti
        [oldest] Prima i meno recenti
        [most] Prima i più citati
        [least] Prima i meno citati
        [az] Dalla A alla Z
       *[za] Dalla Z alla A
    }
weavero-lf-chip = { $chip ->
        [since] Dal { $year }
        [pdf] Con PDF
        [in] Nella biblioteca
       *[out] Non nella biblioteca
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
        [pdf] Nella tua biblioteca, con un PDF o EPUB: { $count }
        [nopdf] Nella tua biblioteca, senza PDF: { $count }
        [away] Solo in una biblioteca diversa da quella di questo articolo: { $count }
       *[web] Non nelle tue biblioteche: { $count }
    }
weavero-refs-act-web-busy =
    .title = Ricerca online del riferimento…
weavero-menu-refs-web =
    .label = Apri nel browser
weavero-refs-ring-tip =
    .title = { $places ->
        [yes] Non è nelle tue biblioteche.{ "\u000A" }Clicca per vedere dove è citato.
       *[no] Non è nelle tue biblioteche.{ "\u000A" }Clicca per i dettagli.
    }
weavero-refs-card-notlib = Non è nelle tue biblioteche
weavero-menu-refs-web-lookup = cerca su Crossref, poi su Google Scholar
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
weavero-menu-hamburger-new-reader-window =
    .label = Nuova finestra del lettore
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
weavero-menu-outline-delete-weavero =
    .label = Elimina l’indice modificato…
weavero-menu-oe-verdict =
    .label = { $verdict ->
        [good] Estrazione buona
        [bad] Estrazione cattiva
        [scan] Scansione (nessun livello di testo)
       *[none] Non segnato
    }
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
        [line] Apri la nota alla riga { $value } (Better Notes)
        [section] Apri la nota alla sezione { $value } (Better Notes)
        [heading] Apri la nota al titolo
       *[none] Apri la nota (Better Notes)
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
weavero-defatt-legacy-title = Weavero — trovati allegati predefiniti
weavero-defatt-legacy-running = { $count ->
        [one] Default Attachment (PikaPei) è in esecuzione e ha { $count } allegato predefinito salvato.
       *[other] Default Attachment (PikaPei) è in esecuzione e ha { $count } allegati predefiniti salvati.
    }
weavero-defatt-legacy-running-offer = Weavero può fare lo stesso lavoro — per qualsiasi allegato, URL collegato o nota, non solo per i PDF — e salva ogni scelta come tag, così si sincronizza.
weavero-defatt-legacy-leftover = { $count ->
        [one] Trovato { $count } allegato predefinito rimasto da Default Attachment (PikaPei), che non è in esecuzione.
       *[other] Trovati { $count } allegati predefiniti rimasti da Default Attachment (PikaPei), che non è in esecuzione.
    }
weavero-defatt-legacy-leftover-offer = Weavero può prenderli in carico e salvarli ciascuno come tag, così si sincronizzano, oppure lasciarli stare.
weavero-defatt-legacy-question = Cosa vuoi fare?
weavero-defatt-legacy-import = Importa in Weavero
weavero-defatt-legacy-skip = Non importare
weavero-defatt-legacy-keep = Continua a usare Default Attachment
weavero-defatt-result-title = Weavero — allegati predefiniti
weavero-defatt-imported = { $count ->
        [one] Importata { $count } scelta come tag { $tag }.
       *[other] Importate { $count } scelte come tag { $tag }.
    }
weavero-defatt-imported-note = I dati di Default Attachment sono rimasti intatti — il README spiega come rimuoverli a mano.
weavero-defatt-other-off = La funzionalità dell’allegato predefinito di Weavero è ora disattivata.
weavero-defatt-other-keeps = Default Attachment continua a funzionare esattamente come prima; Weavero non ha mai modificato i suoi dati.
weavero-defatt-other-back = Puoi riattivare la versione di Weavero in Impostazioni → Weavero → Varie.
weavero-defatt-skipped = I dati di Default Attachment sono stati lasciati intatti.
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
weavero-misc-toast-dismiss = Clicca per chiudere
weavero-misc-link-toast-title = Weavero — link interrotto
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
weavero-misc-link-local-file-not-opened = “{ $name }” non è stato aperto.
weavero-misc-link-local-file-missing = “{ $name }” non è stato aperto: il file non esiste su questo computer.
weavero-misc-link-local-file-failed = Impossibile aprire “{ $name }”.
weavero-misc-link-refused-title = Weavero — link non aperto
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
        [hidden] Questi sono nascosti · Alt+clic di nuovo: mostrali
       *[off] Clic: mostra solo questi · Alt+clic: nascondi questi
    }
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

# ---- oe (outline-eval.ts, a developer tool) ----
weavero-oe-marked = { $verdict ->
        [good] Valutazione: segnato BUONO ({ $count } casi registrati)
        [bad] Valutazione: segnato CATTIVO ({ $count } casi registrati)
       *[scan] Valutazione: segnato SCANSIONE ({ $count } casi registrati)
    }
weavero-oe-cleared = Valutazione: segno rimosso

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
weavero-filter-dim-outline-source = Origine dell’indice
weavero-filter-dim-outline-flags = Flag dell’indice
weavero-filter-dim-outline-verdict = Valutazione dell’indice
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
weavero-filter-read-status-none = Nessuno stato
weavero-filter-read-status-tip = { $status } — Alt+clic per escludere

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
        [collections] Sono mostrati gli elementi presenti in alcune ma NON in tutte le collezioni selezionate — Alt+clic per mostrarli di nuovo tutti (unione)
        [searches] Sono mostrati gli elementi presenti in alcune ma NON in tutte le ricerche salvate selezionate — Alt+clic per mostrarli di nuovo tutti (unione)
       *[sources] Sono mostrati gli elementi presenti in alcune ma NON in tutte le fonti selezionate — Alt+clic per mostrarli di nuovo tutti (unione)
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
weavero-filter-seltarget-tip = Quali tipi di riga seleziona Ctrl+A (le righe escluse sono attenuate). Lascia vuoto per la scelta automatica: tutti i tipi — oppure solo il tipo o i tipi a cui mirano i filtri attivi (filtri sulle annotazioni → annotazioni; filtri sul tipo di elemento → elementi; entrambi → entrambi). Clicca un tipo per sceglierlo a mano, Alt+clic per escluderlo.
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
weavero-filter-itype-mru-tip = { $type } — usato di recente. Clicca per filtrare; Alt+clic per escludere.
weavero-filter-qs-scope-tip = Limita la Ricerca veloce a: — scegli quali tipi di riga la ricerca veloce della barra degli strumenti può mostrare nei risultati. Tutti attivi (predefinito) significa nessuna limitazione.
weavero-filter-qs-scope-aria = Limita la Ricerca veloce a
weavero-filter-scope-apply-to = Applica a
weavero-filter-scope-arrow-tip = Scegli a quali categorie si applica questo filtro — elementi genitori, allegati, note, annotazioni
weavero-filter-has-tag-tip = Ha tag — elementi con almeno un tag. Alt+clic per escludere. ▾ per limitare per tipo di riga.
weavero-filter-has-related-tip = Ha correlazioni — elementi con almeno un elemento correlato. Alt+clic per escludere. ▾ per limitare per tipo di riga.
weavero-filter-has-external-link-tip = Ha link esterni — elementi il cui commento di annotazione o testo di nota contiene un link che esce da Zotero (https://, mailto:, link ad app). Un link zotero:// appartiene a Ha link a elementi. Alt+clic per escludere. ▾ per scegliere quali testi esaminare.
weavero-filter-has-item-links-tip = Ha link a elementi — elementi le cui note o i cui commenti di annotazione rimandano a un altro elemento di Zotero (link di Zotero e citazioni di nota), sull’elemento, su una nota o su un’annotazione. Un semplice URL web appartiene a Ha link esterni. Alt+clic per escludere. ▾ per scegliere dove è scritto il link.
weavero-filter-has-backlinks-tip = Ha link in entrata — elementi a cui rimanda un altro commento di annotazione o un’altra nota (link di Zotero e citazioni di nota), sull’elemento, su un figlio o su un’annotazione. Alt+clic per escludere. ▾ per scegliere cosa è collegato: l’elemento, i suoi allegati, note o annotazioni.
weavero-filter-in-other-library-tip = In più biblioteche — elementi normali che appartengono anche a un’altra biblioteca (esiste una copia collegata, ad es. trascinata verso o da un gruppo). La sezione Biblioteche e Collezioni del riquadro degli elementi mostra quali. Alt+clic per escludere.
weavero-filter-retracted-tip = Ritirato dalla pubblicazione — elementi normali che Zotero segna come ritirati dalla pubblicazione (avviso rosso nel riquadro degli elementi), nella collezione o nella ricerca corrente. Alt+clic per escluderli.
weavero-filter-has-doi-tip = Ha DOI — elementi normali con un DOI. Alt+clic per escludere.
weavero-filter-has-pmid-tip = Ha PMID — elementi normali con un PMID (campo o Extra). Alt+clic per escludere.
weavero-filter-has-pmcid-tip = Ha PMCID — elementi normali con un PMCID (campo o Extra). Alt+clic per escludere.
weavero-filter-has-url-tip = Ha URL — elementi normali con il campo URL compilato. Alt+clic per escludere.
weavero-filter-has-abstract-tip = Ha un abstract — elementi normali con un abstract non vuoto. Alt+clic per escludere.
weavero-filter-has-attachment-tip = Ha un file allegato — elementi normali con almeno un file allegato (PDF, EPUB, pagina web salvata, ecc.). Diverso da Nota figlia — anche le note figlie sono righe a livello di allegato, ma hanno un proprio pulsante nel gruppo Allegato. Alt+clic per escludere.
weavero-filter-linked-file-tip = File collegato — allegati salvati come link a file esterni (qualsiasi tipo di contenuto). Alt+clic per escludere.
weavero-filter-standalone-attachment-tip = Allegato indipendente — mostra solo gli allegati di primo livello (senza genitore). Alt+clic per escludere.
weavero-filter-has-bookmarks-tip = Ha segnalibri — elementi i cui allegati hanno segnalibri del lettore salvati. Alt+clic per escludere.
weavero-filter-has-annotations-tip = Ha annotazioni — allegati di file con almeno un’annotazione. Alt+clic per escludere.
weavero-filter-has-embedded-annotations-tip = Ha annotazioni incorporate — allegati di file con almeno un’annotazione incorporata nel PDF da un lettore esterno. Alt+clic per escludere.
weavero-filter-has-outline-tip = Ha un indice modificato — allegati con un indice che hai modificato nella scheda Indice del lettore (voci rinominate, aggiunte tue). NON l’indice incorporato o estratto del documento stesso: quelli si possono conoscere solo aprendo ogni file. Alt+clic per escludere.
weavero-filter-has-comment-tip = Ha un commento — annotazioni con un testo di commento non vuoto. Alt+clic per escludere.
weavero-filter-annotation-source-tip = Origine dell’annotazione — incorporata nel PDF da un lettore esterno (importata quando Zotero apre il file la prima volta). Alt+clic: creata nel lettore di Zotero.
weavero-filter-standalone-note-tip = Nota indipendente — mostra solo le note di primo livello (senza genitore). Insieme a Nota figlia: l’uno o l’altro tipo di nota (O). Alt+clic per escludere.
weavero-filter-item-note-tip = Nota figlia — mostra solo le note collegate a un elemento normale. Insieme a Nota indipendente: l’uno o l’altro tipo di nota (O). Alt+clic per escludere.

# ---- Filter popup, developer outline section (filter.ts) ----
weavero-filter-outline-scan = Esamina la biblioteca
weavero-filter-outline-quick-scanning = Esame rapido… { $done }/{ $total }
weavero-filter-outline-scanning = Esame in corso… { $done }/{ $total }
weavero-filter-outline-scan-tip = Classifica l’indice di ogni PDF di questa biblioteca (li apre uno a uno in background). Non scrive nulla nella biblioteca.
weavero-filter-outline-status = { $classified } classificati · { $marked } segnati
weavero-filter-outline-row-source = Origine
weavero-filter-outline-row-flags = Flag
weavero-filter-outline-row-verdict = Valutazione
weavero-filter-outline-embedded = Incorporato
weavero-filter-outline-extracted = Estratto
weavero-filter-outline-zotero = Zotero
weavero-filter-outline-scanned = Scansionato (senza testo)
weavero-filter-outline-empty = Vuoto
weavero-filter-outline-unknown = Sconosciuto
weavero-filter-outline-flag-content-empty = Contenuto vuoto
weavero-filter-outline-flag-entity-leak = Entità non decodificate
weavero-filter-outline-flag-ws-junk = Spazi spuri
weavero-filter-outline-flag-fig-table = Titoli di figure/tabelle
weavero-filter-outline-flag-spacing = Spaziatura sospetta
weavero-filter-outline-verdict-good = Buono
weavero-filter-outline-verdict-bad = Cattivo
weavero-filter-outline-verdict-scan = Scansione
weavero-filter-outline-verdict-unmarked = Non segnato
weavero-filter-outline-tile-tip = { $count ->
        [0] { $label } — clicca per includere, Alt+clic per escludere
       *[other] { $label } ({ $count }) — clicca per includere, Alt+clic per escludere
    }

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
weavero-bm-add-link-title = Aggiungi un link ai segnalibri
weavero-bm-unsaved = Weavero non è riuscito a leggere i tuoi segnalibri all’avvio di Zotero, quindi le modifiche fatte ora non vengono salvate. Il file è intatto. Riavvia Zotero per riprovare.
weavero-outline-unsaved = Weavero non è riuscito a leggere i tuoi indici all’avvio di Zotero, quindi le modifiche fatte ora non vengono salvate. Il file è intatto. Riavvia Zotero per riprovare.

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
        [folded] Mostra il selettore di colori e tag
       *[open] Nascondi il selettore di colori e tag
    }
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
weavero-annfilter-chip-tip = { $name } — Alt+clic per escludere
weavero-annfilter-color-black = Nero
weavero-annfilter-tag-tip = Tag: { $tag } — Alt+clic per escludere
weavero-annfilter-tile-tip = { $tile ->
        [comment] Ha un commento — annotazioni con un testo di commento non vuoto. Alt+clic per escludere.
        [tag] Ha tag — annotazioni con almeno un tag. Alt+clic per escludere.
        [related] Ha correlazioni — annotazioni con almeno un elemento correlato. Alt+clic per escludere.
        [link] Ha link esterni — annotazioni il cui commento contiene un link che esce da Zotero (https://, mailto:, link ad app); un link zotero:// appartiene a Ha link a elementi. Alt+clic per escludere.
        [itemLinks] Ha link a elementi — annotazioni il cui commento rimanda a un altro elemento di Zotero. Alt+clic per escludere.
       *[backlinks] Ha link in entrata — annotazioni a cui rimanda un altro commento o un’altra nota. Alt+clic per escludere.
    }
weavero-annfilter-head = { $head ->
        [addedBy] Aggiunta da
        [modifiedBy] Modificata da
       *[date] Data
    }
weavero-annfilter-person-tip = { $who ->
        [added] Aggiunta da { $name } — Alt+clic per escludere
       *[modified] Modificata da { $name } — Alt+clic per escludere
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
        [added] Aggiunta negli ultimi N { weavero-annfilter-unit } — Alt+clic per escludere
       *[modified] Modificata negli ultimi N { weavero-annfilter-unit } — Alt+clic per escludere
    }
weavero-annfilter-date-window-aria = { $field ->
        [added] Ampiezza dell’intervallo di aggiunta
       *[modified] Ampiezza dell’intervallo di modifica
    }
weavero-annfilter-unit-tip = Unità dell’intervallo
weavero-annfilter-date-custom = Personalizzato
weavero-annfilter-date-custom-tip = { $field ->
        [added] Intervallo personalizzato della data di aggiunta — Alt+clic per escludere
       *[modified] Intervallo personalizzato della data di modifica — Alt+clic per escludere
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
weavero-outline-source-delete-hint = Clic destro per eliminare l’indice modificato.
weavero-outline-references = Bibliografia
weavero-outline-eval-tip = { $verdict ->
        [good] Valuta l’estrazione di questo indice (strumento di sviluppo): segnata come buona
        [bad] Valuta l’estrazione di questo indice (strumento di sviluppo): segnata come cattiva
        [scan] Valuta l’estrazione di questo indice (strumento di sviluppo): segnata come scansione (nessun livello di testo)
       *[none] Valuta l’estrazione di questo indice (strumento di sviluppo): non segnata
    }
weavero-outline-empty = { $state ->
        [curated] Il tuo indice è vuoto.
        [extracting] Estrazione dell’indice…
       *[none] Nessun indice per questo documento.
    }
weavero-outline-empty-hint = Seleziona del testo nel documento, poi clic destro → { weavero-menu-reader-add-selection-outline.label }.
weavero-outline-create-button = Crea un indice
    .title = Avvia un indice modificabile per questo documento
weavero-outline-search-no-match = Nessuna voce dell’indice corrisponde alla ricerca.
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
        [reader] Annotazioni
        [bookmarks-lib] Segnalibri (biblioteca)
        [bookmarks-doc] Segnalibri (questo documento)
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

# ---- Note outline (note-nav.ts) ----
weavero-notenav-title = Indice
weavero-notenav-filter = Filtra i titoli
weavero-notenav-toggle = Mostra/nascondi l’indice
weavero-notenav-empty = Nessun titolo in questa nota.
weavero-notenav-no-match = Nessun titolo corrisponde alla ricerca.
weavero-notenav-heading-link-readonly = Questa nota è di sola lettura, quindi il suo titolo non può ricevere un ancoraggio per i link.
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
weavero-tabs-filetype-option = { $type } — clicca per includere, Alt+clic per escludere.
weavero-tabs-filetype-note = Nota
weavero-tabs-library-chip = { $name } — clicca per mostrare solo questa biblioteca, Alt+clic per escluderla.
weavero-tabs-settings-sort-by-library = Ordina le schede per biblioteca
weavero-tabs-settings-annotation-count = Mostra il numero di annotazioni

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

# ---- Saved windows (tabs.ts) ----
weavero-savedwin-header = Finestre salvate
weavero-savedwin-reopen = Riapri questa finestra salvata
weavero-savedwin-remove-tab = Rimuovi questa scheda dalla finestra salvata
weavero-savedwin-default-name = { $kind ->
        [reader] Finestra del lettore
       *[main] Finestra
    }
weavero-savedwin-rename-title = Rinomina la finestra salvata
weavero-savedwin-reopen-gone = Nessuno dei documenti di questa finestra salvata esiste più.
weavero-savedwin-reopen-notes-only = Questa finestra salvata contiene solo note — una finestra del lettore richiede almeno una scheda di documento.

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
weavero-session-delete-confirm = Eliminare la sessione salvata “{ $name }”?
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
weavero-feeds-libcol = In biblioteca
weavero-feeds-header =
    .label = Perché è pertinente
weavero-feeds-sidenav =
    .tooltiptext = Perché è pertinente (Weavero)
weavero-feeds-inlib-tip = Già nella tua biblioteca
weavero-feeds-inlib = Già nella tua biblioteca
weavero-feeds-card-tip = Già in { $library } — clicca per i dettagli
weavero-feeds-score = Pertinenza { $score }
weavero-feeds-scoring = Non ancora valutato…
weavero-feeds-related = Correlati nella tua biblioteca
weavero-feeds-reason-lib = { $count ->
        [0] Vicino ad articoli della tua biblioteca
        [one] Vicino a { $count } articolo della tua biblioteca
       *[other] Vicino a { $count } articoli della tua biblioteca
    }
weavero-feeds-reason-near-row = { $level ->
        [strong] Molto vicino a un articolo della tua biblioteca
        [moderate] Vicino a un articolo della tua biblioteca
       *[weak] Vagamente correlato a un articolo della tua biblioteca
    }
weavero-feeds-reason-own-row = Vicino a uno dei tuoi articoli
weavero-feeds-reltag-near = { $level ->
        [strong] Molto vicino
        [moderate] Vicino
       *[weak] Vagamente correlato
    }
weavero-feeds-reltag-own = Tuo articolo
weavero-feeds-relscore-tip = Vicinanza del testo a questo elemento del feed (da 0 a 99)
weavero-feeds-reason-author = Autori nella tua biblioteca: { $names }
weavero-feeds-reason-followed = Autore seguito: { $names }
weavero-feeds-reason-alert = Avviso: { $queries }
weavero-feeds-reason-journal = { $count ->
        [one] Una rivista che leggi: { $journal } ({ $count } articolo)
       *[other] Una rivista che leggi: { $journal } ({ $count } articoli)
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
weavero-filter-dim-feed-not-in-library = Non nella tua biblioteca
weavero-filter-feed-not-in-library-tip = Non nella tua biblioteca — elementi dei feed che nessuna delle tue biblioteche contiene ancora (stesso DOI, altrimenti stesso titolo): clicca per nascondere quelli che hai già. Alt+clic per mostrare solo quelli.
weavero-pref-nav-feeds = Feed
weavero-pref-feeds-title = Feed
weavero-pref-feeds-enable =
    .aria-label = Attiva la pertinenza nei feed
weavero-pref-feeds-desc = Un punteggio di pertinenza per ogni elemento dei tuoi feed di Zotero, calcolato sul tuo computer a partire dalle tue biblioteche: vicinanza ai tuoi articoli e alla tua biblioteca, autori di cui hai già articoli, gli autori che segui, i tuoi avvisi per parole chiave, le riviste che leggi di più — e, per un feed che porta i propri punteggi, il punteggio e le motivazioni del feed stesso. Una colonna Pertinenza ordina i feed mettendo per primi i più pertinenti (anche le altre colonne li ordinano), una sezione “Perché è pertinente” nel riquadro degli elementi indica le motivazioni e gli articoli correlati della tua biblioteca, e gli elementi che hai già sono segnati. Una sezione “Abstract grafico” mostra da sola l’immagine di un elemento del feed. I punteggi sono calcolati senza Internet, e nulla viene modificato nelle tue biblioteche; solo l’immagine di un elemento del feed viene caricata dal suo editore quando selezioni l’elemento, come fa l’Abstract di Zotero stesso.
weavero-pref-feeds-names-title = Il tuo nome come autore
weavero-pref-feeds-names-desc = Un nome per riga, come “Cognome, Nome” o “Cognome, N.” (le iniziali bastano). Gli elementi della Biblioteca personale con uno di questi nomi tra gli autori sono i tuoi articoli.
weavero-pref-feeds-names-count = { $count ->
        [0] Nessun elemento della Biblioteca personale ha uno di questi nomi come autore.
        [one] { $count } elemento della Biblioteca personale ha uno di questi nomi come autore.
       *[other] { $count } elementi della Biblioteca personale hanno uno di questi nomi come autore.
    }
weavero-pref-feeds-followed-title = Autori seguiti
weavero-pref-feeds-followed-desc = Un nome per riga. Un elemento del feed scritto da uno di loro ottiene un punteggio più alto.
weavero-pref-feeds-alerts-title = Avvisi per parole chiave
weavero-pref-feeds-alerts-desc = Un avviso per riga, cercato nel titolo e nell’abstract: ogni parola deve esserci (“bubble” trova anche “bubbles”), una frase tra virgolette deve esserci così come è scritta, e una parola preceduta da un segno meno (-review) non deve esserci.
weavero-pref-feeds-watched-title = Articoli monitorati
weavero-pref-feeds-watched-desc = Un titolo o un DOI per riga. Scritti nel file degli avvisi (qui sotto), per uno strumento che cerca i nuovi articoli che li citano.
weavero-pref-feeds-cited-title = Avvisi di citazione per una persona
weavero-pref-feeds-cited-desc = Un nome per riga. Scritti nel file degli avvisi (qui sotto), per uno strumento che cerca i nuovi articoli che citano questa persona.
weavero-pref-feeds-journals =
    .label = Le riviste che leggi di più contano nel punteggio
weavero-pref-feeds-journals-desc = Un elemento del feed di una rivista con molti articoli nelle tue biblioteche ottiene un punteggio più alto.
weavero-pref-feeds-export-title = File degli avvisi
weavero-pref-feeds-export-desc = Esporta file degli avvisi scrive queste liste nella cartella dati di Weavero (feeds/alerts.json), come un file JSON che uno strumento di raccomandazione può leggere; Esporta… le scrive dove scegli. Scrivendo sopra un file degli avvisi esistente, ciò che il suo strumento ha trovato per una voce (i suoi id OpenAlex) resta. Importa… legge una lista di avvisi di Google Scholar, o un file degli avvisi, e aggiunge a queste liste i suoi autori seguiti, articoli monitorati, avvisi di citazione e avvisi per parole chiave.
weavero-pref-feeds-export = Esporta file degli avvisi
weavero-pref-feeds-export-as = Esporta…
weavero-pref-feeds-import = Importa…
weavero-feeds-export-as-title = Esporta file degli avvisi
weavero-feeds-import-title = Importa avvisi di Google Scholar
weavero-pref-feeds-exported = Scritto: { $path }
weavero-pref-feeds-export-failed = Non scritto: { $path } ({ $reason })
weavero-pref-feeds-imported = { $count ->
        [0] Niente di nuovo da aggiungere.
        [one] { $count } voce aggiunta.
       *[other] { $count } voci aggiunte.
    }
weavero-pref-feeds-failed = Non ha funzionato: { $error }
weavero-panelock-button-unlock =
    .tooltiptext = Sblocca
    .aria-label = Sblocca
weavero-panelock-menu-lock-top =
    .label = Blocca in alto
weavero-panelock-menu-lock =
    .label = Blocca in basso
weavero-panelock-menu-unlock =
    .label = Sblocca

# Ricercatori (people.ts).
weavero-people-tab-title = Ricercatori
weavero-people-menu-show =
    .label = Mostra ricercatore
weavero-people-cmark-tip = { $name } è in Ricercatori. Fai clic per aprire la sua pagina.
weavero-people-cmark-tip-maybe = Probabilmente { $name }, in Ricercatori (stesso cognome, stesse iniziali). Fai clic per aprire la sua pagina.
weavero-people-tb-hide =
    .label = Nascondi il pulsante Ricercatori
weavero-people-menu-add =
    .label = Aggiungi ricercatore
weavero-people-search =
    .placeholder = Cerca ricercatori
weavero-people-chip-check = Da verificare
weavero-people-chip-followed = Seguiti
weavero-people-chip-all = Tutti
weavero-people-list-empty = Ancora nessuno. Aggiungi un ricercatore dagli autori di un elemento (clic destro su un autore nella sezione Informazioni), oppure crea la lista dagli autori che segui.
weavero-people-list-none = Nessun ricercatore corrisponde.
weavero-people-build = Crea dagli autori seguiti
weavero-people-build-tip = Una voce per ogni autore che segui (Impostazioni → Feed, e il file degli avvisi nella cartella dati di Weavero), segnata Da verificare; poi ognuno di quelli che hanno un profilo OpenAlex viene cercato online, uno alla volta.
weavero-people-build-file = Da un file…
weavero-people-build-file-tip = Lo stesso a partire da un file degli avvisi che scegli tu
weavero-people-build-file-title = Scegli un file degli avvisi
weavero-people-build-stop = Interrompi
weavero-people-build-progress = Ricerca online: { $done } di { $total } ricercatori…
weavero-people-build-done = Nuovi: { $added } · Ora seguiti: { $followed } · In ricerca: { $queued }
weavero-people-build-none = Nessun autore seguito da aggiungere. Aggiungine in Impostazioni → Feed, oppure crea la lista da un file degli avvisi.
weavero-people-select = Scegli un ricercatore a sinistra.
weavero-people-refresh = Aggiorna
weavero-people-refresh-tip = Cerca questo ricercatore in OpenAlex, ORCID, theses.fr, IdRef e Wikidata. Vengono inviati solo il suo nome e i suoi identificatori; nulla di tuo.
weavero-people-refreshing = Ricerca in corso…
weavero-people-refreshed = { $count ->
        [0] Nulla di nuovo trovato ({ $date }).
        [one] { $count } nuovo valore trovato ({ $date }).
       *[other] { $count } nuovi valori trovati ({ $date }).
    }
weavero-people-error = Impossibile raggiungere { $source }: { $error }.
weavero-people-theses-none = theses.fr non ha nessun ricercatore con questo nome e questo ORCID iD.
weavero-people-follow = Segui
weavero-people-followed = Seguito
weavero-people-mark-checked = Segna come verificato
weavero-people-mark-check = Segna da verificare
weavero-people-remove = Rimuovi…
weavero-people-remove-title = Rimuovi dai Ricercatori
weavero-people-remove-confirm = Rimuovere { $name } dai Ricercatori? Viene eliminato anche ciò che hai conservato, rifiutato e scritto su questo ricercatore.
weavero-people-added-from = Aggiunto a partire da: { $title }
weavero-people-no-ids = Ancora nessun identificatore. Aggiorna trova questo ricercatore tramite l’articolo da cui è stato aggiunto, oppure elenca i profili con il suo nome perché tu scelga.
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
weavero-people-sec-ids = Identificatori
weavero-people-sec-facts = Dati
weavero-people-sec-links = Legami
weavero-people-sec-tree = Albero genealogico accademico
weavero-people-sec-works = Pubblicazioni
weavero-people-sec-notes = Note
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
weavero-people-back = Torna ai ricercatori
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
        [papersMine] Biblioteca personale
        [papersGroups] Biblioteche dei gruppi
        [papers] Articoli nelle tue biblioteche
        [advisor] Supervisore del dottorato
       *[phd] Dottorato
    }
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
weavero-people-queue-tip = Ogni collegamento che una fonte ha suggerito e che non hai ancora mantenuto né rifiutato, per tutti i tuoi ricercatori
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
weavero-people-fact-phd = Istituzione del dottorato
weavero-people-fact-phd-year = Anno del dottorato
weavero-people-fact-phd-thesis = Tesi
weavero-people-fact-web = Pagina web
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
weavero-people-from-record = dalla sua voce
weavero-people-links-none = Ancora nessun legame.
weavero-people-link-name =
    .placeholder = Nome del ricercatore
weavero-people-link-add = Aggiungi legame
weavero-people-tree-empty = Ancora nessun supervisore o dottorando noto.
weavero-people-tree-label = Albero genealogico accademico di { $name }
# The lineage tree's academic siblings (the other PhD students of the focus's advisors). $name: an advisor.
weavero-people-lt-sibs-of = Altri dottorandi di { $name }:
weavero-people-lt-sibs-tip = Fratelli accademici: gli altri dottorandi degli stessi relatori. Un nome centra l’albero su quella persona.
weavero-people-works-count = { $inlib } nelle tue biblioteche, su { $total }
weavero-people-works-none = Aggiorna elenca le sue pubblicazioni da OpenAlex.
weavero-people-works-offline = Non ancora cercato. Elementi delle tue biblioteche con un autore di questo nome:
weavero-people-works-more = altri { $count }
weavero-people-works-search =
    .placeholder = Filtra per titolo, autore o rivista
weavero-people-works-sort =
    { $sort ->
        [old] Prima le meno recenti
        [cited] Più citati
        [title] Titolo
        [venue] Rivista
       *[new] Prima le più recenti
    }
weavero-people-works-sort-tip = Ordina le pubblicazioni
weavero-people-works-funnel-tip = Filtra le pubblicazioni
weavero-people-works-mark =
    { $kind ->
        [pdf] Nella tua biblioteca, con il PDF
        [nopdf] Nella tua biblioteca, senza PDF
       *[web] Non nella tua biblioteca
    }
weavero-people-works-filter =
    { $filter ->
        [type] Tipo
        [venue] Rivista
       *[decade] Decennio
    }
weavero-people-works-nomatch = Nessuna pubblicazione corrisponde.
# The researcher's citation figures: $h, $i10, $cites (numbers); the tooltip says where they come
# from ($from: openalex, or works = computed from the $works works listed) and when ($date).
weavero-people-metrics = indice h { $h } · indice i10 { $i10 } · { $cites } citazioni
weavero-people-metrics-tip =
    { $from ->
        [works] Calcolato dalle { $works } pubblicazioni elencate, con i loro conteggi OpenAlex ({ $date }).
       *[openalex] OpenAlex, { $date }. Altre fonti contano diversamente.
    }
# A publication's times cited (OpenAlex's count at the last Refresh, $date in the tooltip).
weavero-people-work-cited =
    { $count ->
        [one] Citato una volta
       *[other] Citato { $count } volte
    }
weavero-people-work-cited-tip = OpenAlex, { $date }
# Semantic Scholar's figures, asked for on a click: $h, $cites (numbers), $date, $url (the profile);
# why it failed: $why = nodoi, nomatch, error ($error: the error).
weavero-people-s2-figures = Semantic Scholar: indice h { $h } · { $cites } citazioni
weavero-people-s2-tip = Semantic Scholar, { $date }: { $url }
weavero-people-s2-ask = Chiedi a Semantic Scholar
weavero-people-s2-again = Chiedi di nuovo
weavero-people-s2-busy = Richiesta in corso…
weavero-people-s2-ask-tip = Cerca questo ricercatore su Semantic Scholar, tramite una sua pubblicazione con DOI (la rete, solo con questo clic)
weavero-people-s2-failed =
    { $why ->
        [nodoi] Nessuna delle sue pubblicazioni ha un DOI con cui cercarlo.
        [nomatch] Semantic Scholar non ha autori con questo nome nei suoi articoli.
       *[error] Semantic Scholar non ha risposto: { $error }
    }
# Google Scholar: the researcher's public profile, read on a click. $h, $i10, $cites (numbers), $date,
# $url (the profile); why reading failed: $why = refused (a refusal or a robot check), error ($error).
weavero-people-gs-add = Aggiungi profilo Google Scholar
weavero-people-gs-add-tip = Indica l’indirizzo del suo profilo pubblico Google Scholar, per leggerne i dati con un clic
weavero-people-gs-add-prompt = Incolla l’indirizzo del suo profilo Google Scholar (scholar.google.com/citations?user=…):
weavero-people-gs-bad = Non è l’indirizzo di un profilo Google Scholar.
weavero-people-gs-read = Leggi Google Scholar
weavero-people-gs-busy = Lettura…
weavero-people-gs-read-tip = Leggi i dati del suo profilo Google Scholar (la prima pagina, solo con questo clic)
weavero-people-gs-forget = Dimentica profilo
weavero-people-gs-forget-tip = Dimentica il suo profilo Google Scholar
weavero-people-gs-figures = Google Scholar: indice h { $h } · indice i10 { $i10 } · { $cites } citazioni
weavero-people-gs-tip = Google Scholar, { $date } – { $url }
weavero-people-gs-failed =
    { $why ->
        [refused] Google Scholar ha rifiutato la pagina (può chiedere di dimostrare di non essere un robot): apri il profilo nel browser.
       *[error] Google Scholar non ha risposto: { $error }
    }
weavero-people-notes =
    .placeholder = Le tue note su questo ricercatore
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
        [noIds] Solo i ricercatori senza alcun identificatore (ORCID, OpenAlex, IdRef, Wikidata): Aggiorna elenca i profili con il loro nome.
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
weavero-people-name-mine-tip = Nome digitato da te: un aggiornamento non lo cambia mai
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
weavero-people-filter-clear-all = Cancella
    .title = Cancella tutti i filtri dei ricercatori (questa finestra resta aperta)
    .aria-label = Cancella tutti i filtri dei ricercatori
weavero-people-filter-clear-close = Cancella e chiudi
# The second line of an on/off filter's tooltip (its first line: weavero-people-filter-tip).
weavero-people-filter-gesture = Clicca per includere, Alt+clic per escludere.
# Tooltip of a value's chip. $value: the value (a position, a country, a decade, Unknown...); $count: the researchers with it.
weavero-people-filter-value-tip = { $value } ({ $count }) — clicca per includere, Alt+clic per escludere
# Tooltip of a tag's chip in the Researchers funnel's panel: a tag is selected or not, as in the tag selector (no Alt+click). $tag: the tag; $count: the researchers with it.
weavero-people-filter-tag-tip = { $tag } ({ $count }) — clicca per selezionarlo o deselezionarlo; un tag non può essere escluso
# Researchers, the right pane (see en-US).
weavero-people-pane-none = Nessun ricercatore selezionato
weavero-people-pane-count =
    { $count ->
        [one] { $count } ricercatore selezionato
       *[other] { $count } ricercatori selezionati
    }
weavero-people-pane-open = Apri
weavero-people-pane-toggle =
    { $state ->
        [open] Nascondi il pannello dei dettagli
       *[closed] Mostra il pannello dei dettagli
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
weavero-people-pane-wk-latest = Pubblicazioni più recenti
# A co-author's chip tooltip. $name: the co-author; $count: the works they share with the researcher.
weavero-people-pane-wk-coauthor-tip =
    { $count ->
        [1] { $name }: 1 pubblicazione in comune
       *[other] { $name }: { $count } pubblicazioni in comune
    }
# Its second line when the co-author is a researcher of the tab.
weavero-people-pane-wk-coauthor-open = Fai clic per aprire la sua pagina.
# A collection's tooltip. $library: the library that holds it.
weavero-people-pane-wk-collection-tip = Mostra questa collezione in { $library }
# The "×2" badge after a latest work, for screen readers. $count: its copies.
weavero-people-pane-wk-copies = { $count } copie nelle tue biblioteche
# The button under the part, and its tooltip. $library: the library it searches; $name: the researcher's last name.
weavero-people-pane-wk-show-all = Mostra tutti nell’elenco degli elementi
weavero-people-pane-wk-show-all-tip = Cerca «{ $name }» in { $library }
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
# Researchers, the Google Contacts design, step 2 (see en-US).
weavero-people-nav =
    { $view ->
        [followed] Seguiti
        [check] Da verificare
        [queue] Collegamenti suggeriti
        [dupes] Duplicati
        [conflict] Fonti in disaccordo
        [noOrcid] Senza ORCID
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
            [refresh] Aggiorna
            [self] Sono io
            [notself] Non sono io
           *[remove] Rimuovi…
        }
weavero-people-table-colmenu =
    .label = { $col ->
            [name] Nome
            [disagree] Disaccordo
            [institution] Istituzione
            [country] Paese
            [papersMine] Articoli nella Biblioteca personale
            [papersGroups] Articoli nelle biblioteche dei gruppi
            [papers] Articoli nelle tue biblioteche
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
weavero-pref-nav-people = Ricercatori
weavero-pref-people-title = Ricercatori
weavero-pref-people-enable =
    .aria-label = Attiva Ricercatori
weavero-pref-people-desc = Una scheda Ricercatori (File → Ricercatori) per costruire e verificare ciò che sai di altri ricercatori: i loro identificatori, la posizione, l’istituzione e il dottorato, ogni dato con il valore di ciascuna fonte affiancato, così che tu possa conservarlo, rifiutarlo o modificarlo; i loro supervisori di dottorato e dottorandi, disegnati come un albero genealogico accademico; le loro pubblicazioni, segnate come presenti o no nella tua biblioteca. Aggiungi un ricercatore con Aggiungi ricercatore nel menu del clic destro di un autore, oppure crea la lista dagli autori che segui. Weavero li cerca in OpenAlex, ORCID, theses.fr, IdRef e Wikidata solo quando fai clic: le richieste contengono il nome e gli identificatori del ricercatore, nulla di tuo. Le voci restano nella cartella dati di Weavero, mai nelle tue biblioteche.
weavero-pref-people-toolbar-button =
    .label = Pulsante Ricercatori nella barra degli strumenti del riquadro delle collezioni
weavero-pref-people-toolbar-button-desc = Un pulsante nella barra degli strumenti sopra le tue collezioni, che apre la scheda Ricercatori o la porta in primo piano se è già aperta; <strong>Ctrl/Cmd+clic</strong> la apre accanto alla biblioteca, in una vista divisa. Fai clic destro sul pulsante per nasconderlo; questa casella lo fa ricomparire.
weavero-pref-people-names-title = Nomi
weavero-pref-people-names-desc = Come ogni parte della scheda Ricercatori scrive il nome di un ricercatore. «Cognome, Nome» mostra che l’elenco è ordinato per cognome; un nome senza nome di battesimo si scrive senza virgola.
weavero-pref-people-names-list = Elenco dei ricercatori
weavero-pref-people-names-heading = Titolo della pagina di un ricercatore
weavero-pref-people-names-links = Legami (supervisori del dottorato, dottorandi…)
weavero-pref-people-names-tree = Albero genealogico accademico
weavero-pref-people-names-last =
    .label = Cognome, Nome
weavero-pref-people-names-first =
    .label = Nome Cognome

# Backup dei dati di Weavero (modules/backups.ts).
weavero-pref-nav-backups = Backup
weavero-pref-backups-title = Backup
weavero-pref-backups-desc = I backup di Zotero e la sincronizzazione di Zotero non includono i dati di Weavero — i tuoi segnalibri, indici, gruppi di schede, sessioni e liste dei feed — né le impostazioni di Weavero. Weavero ne conserva da sé delle copie, nella sua cartella dati. Un ripristino o un’importazione sostituisce i dati e le impostazioni di Weavero con quelli di un backup; prima viene salvato ciò che hai, così puoi annullare.
weavero-pref-backups-auto =
    .label = Esegui il backup automaticamente
weavero-pref-backups-auto-desc = Una volta al giorno, e prima di ogni aggiornamento di Weavero, Weavero copia i suoi dati e le sue impostazioni. Ciò che può ricostruire da sé, come l’indice di Citato da e i punteggi dei feed, viene escluso.
weavero-pref-backups-keep-lead = Conserva gli ultimi
weavero-pref-backups-keep-unit = { $count ->
        [one] backup giornaliero
       *[other] backup giornalieri
    }
weavero-pref-backups-keep-desc = Dei backup fatti prima di un aggiornamento, con Esegui backup ora, prima di un ripristino o di un’importazione, e dei file importati, si conservano gli ultimi 5 di ogni tipo.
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
weavero-pref-backups-restore-failed = Il ripristino del { $date } non è avvenuto ({ $problem }). I tuoi dati e le tue impostazioni sono rimasti com’erano.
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
weavero-pref-backups-failed = Non ha funzionato: { $error }
weavero-pref-backups-checking = Verifica del backup…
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
    } dal backup del { $date }? Ciò che hai ora viene salvato prima, così puoi annullare ripristinando quella copia. Weavero ripristina il backup al riavvio di Zotero, prima di leggere i suoi dati.
weavero-backups-ask-import-title = Importa dati di Weavero
weavero-backups-ask-import = Sostituire { $what ->
        [data] i dati di Weavero
        [settings] le impostazioni di Weavero
       *[both] i dati e le impostazioni di Weavero
    } con quelli di { $file }? Ciò che hai ora viene salvato prima, così puoi annullare ripristinando quella copia. Weavero importa il file al riavvio di Zotero, prima di leggere i suoi dati.
weavero-backups-ask-restart = Riavvia Zotero ora
weavero-backups-ask-later = Al prossimo avvio
weavero-backups-export-title = Esporta i dati di Weavero
weavero-backups-import-title = Importa i dati di Weavero
# Reset All Settings to Default, Restore Settings from a Saved Copy (modules/prefs-reset.ts): see en-US.
weavero-pref-prefs-reset-title = Ripristina le impostazioni
weavero-pref-prefs-reset-desc = Riporta ogni impostazione di Weavero al suo valore predefinito: le opzioni di questa pagina e le scelte che Weavero ricorda dai suoi menu e dalle sue barre degli strumenti. I tuoi dati restano come sono, così come le tue finestre, schede e pannelli. Le impostazioni attuali vengono prima salvate nella cartella dei backup, e «Ripristina le impostazioni da una copia salvata…» le rimette.
weavero-pref-prefs-reset-button = Ripristina tutte le impostazioni predefinite…
weavero-pref-prefs-restore-button = Ripristina le impostazioni da una copia salvata…
weavero-prefs-reset-warn-title = Ripristinare le impostazioni di Weavero?
weavero-prefs-reset-warn-intro = { $count ->
        [1] L’impostazione di Weavero che hai modificato torna al suo valore predefinito: le opzioni della pagina delle impostazioni di Weavero e le scelte che Weavero ricorda dai suoi menu e dalle sue barre degli strumenti, come gli ordinamenti, i filtri predefiniti e le scorciatoie da tastiera.
       *[other] Le { $count } impostazioni di Weavero che hai modificato tornano ai loro valori predefiniti: le opzioni della pagina delle impostazioni di Weavero e le scelte che Weavero ricorda dai suoi menu e dalle sue barre degli strumenti, come gli ordinamenti, i filtri predefiniti e le scorciatoie da tastiera.
    }
weavero-prefs-reset-warn-data = I tuoi dati restano come sono: segnalibri, indici, collegamenti, Ricercatori, gli elenchi dei feed, gruppi di schede, sessioni e finestre salvate, e i dati generati da Weavero.
weavero-prefs-reset-warn-state = Le tue finestre, schede e pannelli restano come sono: schede fissate, nomi delle finestre, dimensioni di finestre e pannelli.
weavero-prefs-reset-warn-saved = Le impostazioni attuali vengono prima salvate in { $path }. «Ripristina le impostazioni da una copia salvata…» le rimette, tranne le impostazioni di aggiornamento, i link ad app e i loro schemi, “Apri senza finestra di conferma” e i link a file: reimpostali nelle impostazioni.
weavero-prefs-reset-warn-restart = La maggior parte delle impostazioni cambia subito; alcune solo dopo il riavvio di Zotero.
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
weavero-prefs-restore-warn-kept = I tuoi dati, finestre, schede e pannelli restano come sono.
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
weavero-backups-import-newer = Questo file è stato creato da una versione più recente di Weavero. Aggiorna Weavero, poi importalo.
weavero-backups-import-not-weavero = Questo non è un file esportato da Weavero.
weavero-backups-restored-title = Weavero ha ripristinato un backup
weavero-backups-restored = I dati e le impostazioni di Weavero sono quelli del backup del { $date }. Per annullare, ripristina la copia fatta subito prima, in Impostazioni → Weavero → Backup.
weavero-backups-restored-sessions = Le finestre aperte sono state lasciate come sono: scegli la sessione da aprire in “Elenca tutte le schede”, sotto Sessioni.
weavero-backups-restore-failed-title = Weavero non ha ripristinato il backup
weavero-backups-restore-failed = Il backup del { $date } non è stato ripristinato: i tuoi dati e le tue impostazioni sono com’erano.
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
weavero-people-lt-open = Apri
weavero-people-lt-open-tip = Apri questa persona in Ricercatori
weavero-people-lt-follow-tip = Aggiungi a Ricercatori e segui
weavero-people-lt-card-tip = Fai clic per centrare l’albero su questa persona
weavero-people-lt-grants = Finanziamenti NIH: { $list }
weavero-people-lt-credit = Mentori e allievi anche dall’{ $source } ({ $licence }), esportazione del { $version }.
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
weavero-citing-sec = Lavori che citano
weavero-citing-count = { $count } · { $new } { $new ->
        [one] nuovo
       *[other] nuovi
    }
weavero-citing-asof = dai PDF delle tue biblioteche
weavero-citing-new-tip = { $count ->
        [one] { $count } nuovo lavoro che ti cita
       *[other] { $count } nuovi lavori che ti citano
    }
weavero-citing-counted = { $counted } contati come tuoi articoli, su { $total }
weavero-citing-refresh-hint = Aggiorna per applicare i tipi predefiniti
weavero-citing-own-tip = Conta come mio articolo
weavero-citing-menu-count =
    .label = Conta come mio articolo
weavero-citing-menu-uncount =
    .label = Non è un mio articolo
weavero-citing-empty = { $state ->
        [off] Attiva Citato da nelle impostazioni per vedere i lavori che citano i tuoi articoli.
        [reading] Citato da sta leggendo i PDF delle tue biblioteche per la prima volta…
        [nocounted] Nessuno dei tuoi articoli è ancora nelle tue biblioteche.
        [nomatch] Nessun lavoro che cita corrisponde.
       *[none] Nessun lavoro delle tue biblioteche cita ancora i tuoi articoli.
    }
weavero-citing-sort = { $sort ->
        [old] Prima i meno recenti
        [seen] Visti di recente
        [title] Titolo
       *[new] Prima i più recenti
    }
weavero-citing-sort-tip = Ordina i lavori che citano
weavero-citing-funnel-tip = Filtra i lavori che citano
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
weavero-citing-self = autocitazione
weavero-citing-cites = cita: { $titles }
weavero-citing-you = Tu · { $name }
weavero-citing-choose = Fai clic destro sulla tua scheda e scegli «Sono io» per vedere i lavori che citano i tuoi articoli.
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
weavero-bm-popup-bookmarks-toolbar = Barra dei segnalibri
weavero-pref-bm-toolbar-shown =
    .label = Barra dei segnalibri in cima al riquadro delle collezioni
weavero-pref-bm-toolbar-shown-desc = Nel layout «Pulsante e sezione»: una riga con i segnalibri fissati e i salti a La mia biblioteca, Biblioteche di gruppo e Feed, in ogni finestra. Disattivata, il riquadro appare come nella v1.2.5. Anche il menu contestuale della riga la nasconde, e il menu a discesa del pulsante Segnalibri la mostra di nuovo.

# ---- Updates: the beta channel (modules/updates.ts, MJT 2026-12-09) ----------
weavero-pref-nav-updates = Aggiornamenti
weavero-pref-updates-title = Aggiornamenti
weavero-pref-updates-desc = Weavero riceve i suoi aggiornamenti tramite Zotero, come ogni plugin, secondo l’impostazione di aggiornamento che Zotero ha per lui. Qui puoi anche scegliere di ricevere le versioni beta: la prossima versione, prima di tutti.
weavero-pref-updates-beta =
    .label = Ricevi le versioni beta
weavero-pref-updates-beta-desc = Prova le nuove funzionalità per primo, appena sono pronte. Una beta può cambiare o rompersi, e il tuo parere decide cosa entra nella prossima versione.
weavero-pref-updates-check = Controlla ora
weavero-pref-updates-feedback-title = Pareri su una beta
weavero-pref-updates-report = Segnala un problema della beta su GitHub
weavero-pref-updates-report-desc = Apre una nuova issue su GitHub che indica già quale beta usi. Dicci cosa funziona, cosa si rompe e cosa ti manca, anche le piccole cose. Serve un account GitHub.
weavero-pref-updates-never = Hai Weavero { $version }. Weavero non ha ancora cercato aggiornamenti.
weavero-pref-updates-uptodate = Weavero { $version } è aggiornato. Ultimo controllo: { $date }.
weavero-pref-updates-checking = Ricerca di aggiornamenti…
weavero-pref-updates-latest-beta = Hai l’ultima beta, { $version }. Weavero controlla di nuovo ogni ora.
weavero-pref-updates-beta-available = La beta { $version } è disponibile. Zotero è impostato per non aggiornare Weavero da solo, quindi aspetta te.
weavero-pref-updates-release-available = Weavero { $version } è disponibile. Zotero è impostato per non aggiornare Weavero da solo, quindi aspetta te.
weavero-pref-updates-installing = Installazione di Weavero { $version }…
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

    Per smettere, deseleziona «Ricevi le versioni beta»: mantieni la beta fino alla prossima versione stabile, poi ricevi solo le versioni stabili.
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
