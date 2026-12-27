# Weavero's Fluent strings: every word of Weavero's interface (since the
# l10n branch, 2026-11-19), in US English, the source of the translations in
# locale/fr-FR, de, es-ES, zh-CN and it-IT. A new or changed message goes into those
# five files too (test/l10n-locales.spec.js). Zotero registers every
# `locale/<locale>/*.ftl` of a plugin at startup (xpcom/plugins.js
# registerLocales), this file for every Zotero locale without a translation.
# A main window links the file with MozXULElement.insertFTLIfNeeded(
# "weavero.ftl") (the wiring table's `backlinks-ftl` entry); the Settings pane
# links it from its own markup. First file: the item-pane Backlinks section
# (issue #60), whose ItemPaneManager registration takes l10n ids only; then the
# Settings pane (localisation slice 1, 2026-11-11) and the menus (slice 2).

# The count shows at zero too, as Zotero's "{ $count } Related" and
# "{ $count } Tags" do (MJT 2026-10-23: "When no backlink, the Backlinks
# section should show 0, same as Related section"). Zero keeps its own exact
# [0] variant: Zotero serves this en-US file to every UI locale Weavero does
# not translate (xpcom/plugins.js registerLocales) and Fluent then uses THAT
# locale's plural rules -- under such a locale 0 may be "one" ("0 Backlink",
# as French read it before fr-FR had its own file).
# The count is the paper's own; the references aimed at its parts are listed
# level by level as the header's counts list them (pane-scope.ts, 2026-10-29),
# and counted beside the title so the rows add up (MJT 2026-10-27, "Why 0
# Backlinks when 2 are shown below?"): each level by Zotero's icon, its files,
# notes and annotations apart (2026-10-29, "I would like to use icons to make
# it more compact"; pane-scope.ts _wvScopeSetCounts).
weavero-backlinks-header =
    .label = { $count ->
        [0] { $count } Backlinks
        [one] { $count } Backlink
       *[other] { $count } Backlinks
    }
weavero-backlinks-sidenav =
    .tooltiptext = Backlinks (Weavero)

# The Links section (outgoing references, 2026-10-27): the same shape. The
# count is the references that resolve to an item; the broken ones (an item
# gone, a group library not here) are listed greyed, never counted, and
# counted apart beside the title by their own icon, which shows or hides
# them (pane-scope.ts; MJT 2026-10-30, "Can you put a broken link icon and
# make it a toggle at the end?" -- until then the title read "· N broken").
# Its notes' and its annotations' are counted beside the title by their
# icons, which list them or not (pane-scope.ts, 2026-10-29). Named "Item
# Links" since 2026-10-30 (MJT: "Rename properly the Links column" -> the
# column and the section, as the Has Item Links filter; web links are the
# External Links column's).
weavero-links-header =
    .label = { $count ->
        [0] { $count } Item Links
        [one] { $count } Item Link
       *[other] { $count } Item Links
    }
weavero-links-sidenav =
    .tooltiptext = Item Links (Weavero)

# The Settings pane (src/prefs.html). Zotero mounts the pane into the
# Settings window and translates it (preferences.js _loadPane ->
# document.l10n.translateFragment); the pane links this file itself (its
# <linkset>, as Zotero's own panes do). prefs.html carries only the ids,
# spelled weavero-pref-<section>-<what>.
# A checkbox's message gives every attribute it shows: Fluent REMOVES a
# localizable attribute (a tooltip, an aria-label) that the message lacks.
# <span data-l10n-name="mono"> (and mono2) is a path, scheme or code
# sample in a monospace font: keep it, and translate around it.

# Links and Relations: how links and markdown render, and which kinds show.
weavero-pref-links-mode-title = Display Mode
weavero-pref-links-mode-desc = <strong>Inline</strong> styles the text; <strong>Icon &amp; popup</strong> keeps it plain. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-links-mode-inline =
    .label = Inline
weavero-pref-links-mode-icon =
    .label = Icon & popup
weavero-pref-links-show = Show:
weavero-pref-links-show-urls =
    .label = URLs
weavero-pref-links-show-zotero =
    .label = Zotero links
weavero-pref-links-show-app =
    .label = App links
weavero-pref-links-show-markdown =
    .label = Markdown in comments
weavero-pref-links-markdown-desc = Markdown: <strong>**bold**</strong>, <em>*italic*</em>, ~~strike~~, <span data-l10n-name="mono">`code`</span>, <span data-l10n-name="mono2">[label](url)</span>.
# The shared link settings (DEC-47): comments AND notes; greyed only when both are off.
weavero-pref-links-shared-title = Links in Comments and Notes
weavero-pref-links-shared-desc = Shared by comments and notes; grayed out only when both are off.

# App link schemes (a collapsible list). The labels are the schemes
# themselves -- not translated; the tooltips say what each one opens.
weavero-pref-links-schemes-title = App Link Schemes
weavero-pref-links-schemes-desc = Schemes opened as app links; they need <strong>App links</strong> above.
weavero-pref-links-schemes-no-confirm =
    .label = Open without confirmation dialog
weavero-pref-links-schemes-no-confirm-desc = A link from a group library still asks the first time.
weavero-pref-links-scheme-magnet =
    .label = magnet:
    .tooltiptext = Torrent magnet links
weavero-pref-links-scheme-mailto =
    .label = mailto:
    .tooltiptext = Email addresses
weavero-pref-links-scheme-skype =
    .label = skype:
    .tooltiptext = Skype calls / chats
weavero-pref-links-scheme-sms =
    .label = sms:
    .tooltiptext = SMS messages
weavero-pref-links-scheme-spotify =
    .label = spotify:
    .tooltiptext = Spotify tracks / playlists
weavero-pref-links-scheme-tel =
    .label = tel:
    .tooltiptext = Phone numbers
weavero-pref-links-scheme-discord =
    .label = discord://
    .tooltiptext = Discord servers
weavero-pref-links-scheme-evernote =
    .label = evernote://
    .tooltiptext = Evernote notes
weavero-pref-links-scheme-figma =
    .label = figma://
    .tooltiptext = Figma files
weavero-pref-links-scheme-file =
    .label = file://
    .tooltiptext = Local files (asks before opening)
# file:// links to a file on another computer (a network share): refused
# unless this is on.
weavero-pref-links-remote-file =
    .label = Allow links to files on other computers (network shares)
weavero-pref-links-remote-file-desc = Each link asks once; off forgets the ones you allowed.
weavero-pref-links-scheme-ftp =
    .label = ftp://
    .tooltiptext = FTP servers
weavero-pref-links-scheme-msteams =
    .label = msteams://
    .tooltiptext = Microsoft Teams
weavero-pref-links-scheme-notion =
    .label = notion://
    .tooltiptext = Notion pages
weavero-pref-links-scheme-obsidian =
    .label = obsidian://
    .tooltiptext = Obsidian notes
weavero-pref-links-scheme-slack =
    .label = slack://
    .tooltiptext = Slack channels
weavero-pref-links-scheme-vscode =
    .label = vscode://
    .tooltiptext = VS Code workspaces / files
weavero-pref-links-scheme-zoom =
    .label = zoommtg://
    .tooltiptext = Zoom meetings

# Links and Relations: the badges over annotations, the surfaces links and
# markdown apply to, and where Ctrl/Shift+click sends an internal link.
weavero-pref-links-view-icons =
    .label = Icons over annotations in the Document view
weavero-pref-links-view-icons-desc = Badges over annotations with a link or related items. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-links-apply-title = Apply To
weavero-pref-links-apply-library = Library:
weavero-pref-links-apply-items-list =
    .label = Items List
weavero-pref-links-apply-annotations-panel =
    .label = Annotations Panel
weavero-pref-links-apply-reader = Reader:
weavero-pref-links-apply-reader-sidebar =
    .label = Sidebar
weavero-pref-links-apply-document-view =
    .label = Document View
weavero-pref-links-apply-notes = Notes:
weavero-pref-links-apply-note-editor =
    .label = Editor
    .tooltiptext = Links & markdown in the note editor
weavero-pref-links-apply-notes-pane =
    .label = Notes Pane
    .tooltiptext = Links in the context notes list (All Notes)
weavero-pref-links-apply-notes-list =
    .label = Items List
    .tooltiptext = Links in note-item titles in the items list
weavero-pref-links-apply-desc = Surfaces where Weavero renders annotation links & markdown.
weavero-pref-links-internal-title = Internal-Link Navigation
weavero-pref-links-internal-desc = <strong>Ctrl/Cmd+click</strong> an internal link to open it in a new split:
weavero-pref-links-internal-horizontal =
    .label = Horizontal split
weavero-pref-links-internal-vertical =
    .label = Vertical split

# URI utilities: the copy-link entries of the right-click menus.
weavero-pref-uri-enable =
    .aria-label = Enable URI utilities
weavero-pref-uri-desc = Right-click entries that copy <span data-l10n-name="mono">zotero://</span> links. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-uri-copy-item =
    .label = “Copy zotero://select Link” / “Copy zotero://open Link” in the item menus
weavero-pref-uri-copy-item-desc = Copies a <span data-l10n-name="mono">zotero://select/…</span> link to the item.
weavero-pref-uri-copy-collection =
    .label = “Copy Collection Link” / “Copy Saved Search Link”
weavero-pref-uri-copy-collection-desc = Adds a copy-link entry to the collections-tree right-click menu.

# Relations and Linked Items: related items, Backlinks and Item Links.
weavero-pref-relations-add-related =
    .label = “Add Related…” in the items-list menu
weavero-pref-relations-add-related-desc = Relate items picked in a dialog to the selection. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-relations-chain-badge =
    .label = Chain badge on annotation rows with related items
weavero-pref-relations-chain-badge-desc = A chain icon beside annotations with related items.
weavero-pref-relations-backlinks =
    .label = “Backlinks” section in the item pane
weavero-pref-relations-backlinks-desc = The comments and notes that link to the selected item.
weavero-pref-relations-item-links =
    .label = “Item Links” section in the item pane
weavero-pref-relations-item-links-desc = The items that the selected item’s notes and comments link to.
weavero-pref-relations-children-scope =
    .label = Count and list the children’s tags and related items in the Tags and Related sections
weavero-pref-relations-children-scope-desc = Counts beside Tags and Related; click one to filter. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-relations-references =
    .label = Mark the references you have in a PDF’s citation popups
weavero-pref-relations-references-desc = Marks the references you have, with buttons to open them.
weavero-pref-relations-references-marks =
    .label = Mark the entries of the reference list
weavero-pref-relations-references-marks-desc = A dot beside each reference you have, a ring beside the others.
weavero-pref-relations-references-section =
    .label = “References” section in the reader’s item pane
weavero-pref-relations-references-section-desc = The paper’s reference list, with how many of them you have.
weavero-pref-relations-references-citedby =
    .label = “Cited by” section in the item pane
weavero-pref-relations-references-citedby-desc = Papers citing the item; its DOI is sent to OpenAlex. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-relations-references-citedby-auto =
    .label = Ask OpenAlex for citing papers automatically
weavero-pref-relations-references-citedby-auto-desc = Off, OpenAlex is asked only when you click in the section.
weavero-pref-relations-references-card-buttons = Reference card buttons:
weavero-pref-relations-references-card-tab =
    .label = New tab
weavero-pref-relations-references-card-split =
    .label = Split view
weavero-pref-relations-references-card-window =
    .label = New window
weavero-pref-relations-references-card-external =
    .label = External viewer
weavero-pref-relations-references-card-online =
    .label = View online
weavero-pref-relations-references-card-buttons-desc = The buttons under a paper’s card, in References and in Feeds.
# Build Zotero's structure data for all PDFs (modules/sdt-build.ts, citations M5):
# the option, the warning shown before it goes on (its figures counted from the
# library: $count PDFs; $time and $disk are -dur / -size below), the status line in
# Settings ($left is a -dur-one) and its buttons. $unit is minutes / hours / days,
# MB / GB (the words are chosen here).
weavero-pref-relations-references-sdt-build =
    .label = Build Zotero’s structure data for all PDFs
weavero-pref-relations-references-sdt-build-desc = Builds all PDFs’ structure data while you are away. <a data-l10n-name="guide-link">Learn more</a>
weavero-sdt-build-warn-title = Build the structure data of all your PDFs?
weavero-sdt-build-warn-intro =
    { $count ->
        [0] Every PDF already has its structure data.
        [1] Zotero will build the structure data of { $count } PDF that has none yet.
       *[other] Zotero will build the structure data of the { $count } PDFs that have none yet.
    }
weavero-sdt-build-warn-time = Time: about { $time } of background work, only while you are not using the computer.
weavero-sdt-build-warn-disk = Disk: about { $disk } more, in a file beside each PDF.
weavero-sdt-build-warn-sync = Nothing is synced or uploaded: each computer builds its own.
weavero-sdt-build-warn-cache = Zotero’s own cache (.zotero-sdt-cache), which can be deleted at any time.
weavero-sdt-build-warn-ok = Build
weavero-sdt-build-dur =
    { $unit ->
        [minutes] { $lo }–{ $hi } minutes
        [days] { $lo }–{ $hi } days
       *[hours] { $lo }–{ $hi } hours
    }
weavero-sdt-build-dur-one =
    { $unit ->
        [minutes] { $n ->
            [0] { $n } minutes
            [one] { $n } minute
           *[other] { $n } minutes
        }
        [days] { $n ->
            [0] { $n } days
            [one] { $n } day
           *[other] { $n } days
        }
       *[hours] { $n ->
            [0] { $n } hours
            [one] { $n } hour
           *[other] { $n } hours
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
weavero-sdt-build-status-counting = Counting your PDFs: { $done } of { $total }…
weavero-sdt-build-status-run =
    { $wait ->
        [reader] Waiting while a PDF opens: { $done } of { $total } PDFs, about { $left } left.
        [busy] Waiting while Zotero reads another PDF: { $done } of { $total } PDFs, about { $left } left.
        [memory] Waiting while memory is low: { $done } of { $total } PDFs, about { $left } left.
        [active] Waiting while you use the computer: { $done } of { $total } PDFs, about { $left } left.
       *[none] Building: { $done } of { $total } PDFs, about { $left } left.
    }
weavero-sdt-build-status-start = Waiting to start.
weavero-sdt-build-status-paused = Paused.
weavero-sdt-build-status-zotero = Zotero builds the structure data of your PDFs itself.
weavero-sdt-build-pause = Pause
weavero-sdt-build-resume = Resume
weavero-sdt-build-stop = Stop
weavero-sdt-build-status-uptodate = Structure data is up to date
weavero-sdt-build-status-later =
    { $n ->
        [1] { $n } PDF is left for the next run.
       *[other] { $n } PDFs are left for the next run.
    }
weavero-sdt-build-details = Details…
# "Your libraries" under the option (modules/sdt-build.ts _wvSbStatsL10n; Zotero's Index
# Statistics model, preferences.ftl fulltext-stats-*): while the option is on, every PDF of
# the user's libraries in exactly one line ($n a count) and the disk its structure data
# takes; while it is off, the PDFs without it and what building them would take ($time is
# a weavero-sdt-build-dur, $size a weavero-sdt-build-size or -size-one).
weavero-sdt-stats-title = Your Libraries
weavero-sdt-stats-pdfs = PDFs: { $n }
weavero-sdt-stats-built = With structure data: { $n }
weavero-sdt-stats-failed = Zotero could not read: { $n }
weavero-sdt-stats-other = Not built for another reason: { $n }
weavero-sdt-stats-todo = Not built yet: { $n }
weavero-sdt-stats-disk = Disk space used: { $size }
weavero-sdt-stats-missing = PDFs without structure data: { $n }
weavero-sdt-stats-time = Estimated time to build them: { $time }
weavero-sdt-stats-space = Estimated disk space: { $size }
# The Details window (Settings' Details…; modules/sdt-build.ts _wvSbDetailsBuild): its
# title, headings, the run's progress ($done of $total PDFs looked at, $built built), the
# PDF in hand ($title), the time left ($left a weavero-sdt-build-dur-one), the lists ($n
# more than shown) and why a PDF is not built ($why: file, library, slow; $min minutes).
weavero-sdt-det-title = Structure Data Build
weavero-sdt-det-progress = Progress
weavero-sdt-det-off = The build is off.
weavero-sdt-det-run = This run: { $done } of { $total } PDFs looked at, { $built } built.
weavero-sdt-det-current = Now building: { $title }
weavero-sdt-det-left = Time left: about { $left }
weavero-sdt-det-failed-title = PDFs Zotero Could Not Read
weavero-sdt-det-other-title = PDFs Not Built for Another Reason
weavero-sdt-det-none = None.
weavero-sdt-det-more =
    { $n ->
        [1] …and { $n } more PDF.
       *[other] …and { $n } more PDFs.
    }
weavero-sdt-det-why =
    { $why ->
        [file] its file is not on this computer
        [library] in a library left out of the build
        [slow] not built within { $min } minutes
       *[other] not built yet
    }
# The reason after a PDF's title in a Details list ($why: a weavero-sdt-det-why); the
# separator is the translation's own.
weavero-sdt-det-why-after = { " " }— { $why }
weavero-sdt-det-show = Show in Library
# Remove Built Data (modules/sdt-build.ts, MJT 2026-11-24): the Settings block right after
# the build option -- its description, the line with what the built data takes
# ($size is a weavero-sdt-build-size-one; $count the documents whose structure data
# Zotero keeps; $index "yes" when the Cited by index has files), the button, the
# progress ($done of $total documents looked at), the report ($failed files could not
# be removed) -- and the confirmation's title, text and button.
weavero-pref-relations-references-sdt-clean-desc = Removes built data and caches; they are built again when needed.
weavero-sdt-clean-measuring = Measuring the built data…
weavero-sdt-clean-size =
    { $index ->
        [yes] { $count ->
            [0] Built data: { $size }, the Cited by index.
            [1] Built data: { $size }, the structure data of { $count } document and the Cited by index.
           *[other] Built data: { $size }, the structure data of { $count } documents and the Cited by index.
        }
       *[no] { $count ->
            [0] Built data: { $size }.
            [1] Built data: { $size }, the structure data of { $count } document.
           *[other] Built data: { $size }, the structure data of { $count } documents.
        }
    }
weavero-sdt-clean-button = Remove Built Data…
weavero-sdt-clean-running = Removing the built data: { $done } of { $total } documents…
weavero-sdt-clean-done =
    { $count ->
        [0] Removed { $size } of built data.
        [1] Removed { $size } of built data, the structure data of { $count } document included.
       *[other] Removed { $size } of built data, the structure data of { $count } documents included.
    }
weavero-sdt-clean-done-failed =
    { $failed ->
        [1] Removed { $size } of built data. { $failed } file could not be removed: another program may be using it. Try again later.
       *[other] Removed { $size } of built data. { $failed } files could not be removed: another program may be using them. Try again later.
    }
weavero-sdt-clean-warn-title = Remove the built data?
weavero-sdt-clean-warn-intro =
    { $count ->
        [0] { $size } will be removed: Weavero’s caches and the Cited by index.
        [1] { $size } will be removed: { $count } document’s .zotero-sdt-cache file and the Cited by index.
       *[other] { $size } will be removed: { $count } documents’ .zotero-sdt-cache files and the Cited by index.
    }
weavero-sdt-clean-warn-back = Nothing is lost: it is built again when you open it in its reader.
weavero-sdt-clean-warn-off = “Build Zotero’s structure data for all PDFs” is turned off.
weavero-sdt-clean-warn-kept = Your own data stays: outlines, bookmarks, tab groups, sessions.
weavero-sdt-clean-warn-ok = Remove
# Cited by paused for the free space on the disk of Zotero's data directory ($free,
# $min: sizes as Settings writes them), or writes of its index that failed lately
# ($count files): Settings' note under Remove Built Data (cited-by.ts
# _wvCbDiskNoteL10n; code review safety-5).
weavero-citedby-low-disk = Cited by is paused: { $free } free on the disk, under { $min }.
weavero-citedby-write-failed =
    { $count ->
        [1] Cited by could not save { $count } file of its index lately. Check the free space and the permissions of Zotero’s data directory.
       *[other] Cited by could not save { $count } files of its index lately. Check the free space and the permissions of Zotero’s data directory.
    }
weavero-pref-relations-open-related =
    .label = “Open Related Item” submenu in the reader
weavero-pref-relations-open-related-desc = Open each related item in the reader or in a new window.
weavero-pref-relations-libraries-tint =
    .label = Tint linked-libraries rows in the item pane
weavero-pref-relations-libraries-tint-desc = Highlights the item’s library row in Libraries and Collections.

# Sort and Filters.
weavero-pref-filters-ann-sort =
    .label = Annotation sorting in the reader
weavero-pref-filters-ann-sort-desc = Sort by position or date from the Annotations tab’s menu. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-filters-card-date-added =
    .label = Show Date Added on annotation cards
weavero-pref-filters-card-date-modified =
    .label = Show Date Modified on annotation cards
weavero-pref-filters-card-dates-desc = Dates under each annotation card; per document from the tab’s menu.
weavero-pref-filters-items-tree =
    .label = Items-tree filter pane
weavero-pref-filters-items-tree-desc = The ▾ button beside the search box, with the filter popup. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-filters-read-status =
    .label = Read Status filter
weavero-pref-filters-read-status-desc = A Read Status row in the filter, with a reading-list plugin.
weavero-pref-filters-item-count =
    .label = Detailed item count
weavero-pref-filters-item-count-desc = Items · attachments · notes · annotations, not one total. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-filters-selection-target =
    .label = Selection Target tri-state
weavero-pref-filters-selection-target-desc = Checkboxes that limit Ctrl+A to parents, attachments or annotations.
weavero-pref-filters-collapse-advanced =
    .label = Collapse Advanced Search back to Quick Search
weavero-pref-filters-collapse-advanced-desc = Collapsing Advanced Search goes back to Quick Search when it can.
weavero-pref-filters-tabs-library =
    .label = Tabs menu per-library filter
weavero-pref-filters-tabs-library-desc = A checkbox per library in “List all tabs” hides its tabs. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-filters-tabs-file-type =
    .label = Tabs menu funnel filter
weavero-pref-filters-tabs-file-type-desc = A funnel filters the list by file type, library and tag.

# Bookmarks: the library's and the documents'.
weavero-pref-bookmarks-library =
    .label = Library bookmarks
weavero-pref-bookmarks-library-desc = A Bookmarks menu on the collections pane’s toolbar. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-bookmarks-library-autohide =
    .label = Auto-hide the library bookmarks button when empty
weavero-pref-bookmarks-collection-scroll-title = Where a Bookmarked Collection Appears
weavero-pref-bookmarks-collection-scroll-desc = Where the collections pane scrolls a bookmarked collection:
weavero-pref-bookmarks-collection-scroll-top =
    .label = The top of the pane (default)
weavero-pref-bookmarks-collection-scroll-native =
    .label = Zotero’s own behavior: scroll only as far as needed
weavero-pref-bookmarks-document =
    .label = Document bookmarks
weavero-pref-bookmarks-document-desc = A Bookmarks tab in the reader’s sidebar; drop an annotation on it.
weavero-pref-bookmarks-document-autohide =
    .label = Auto-hide the document bookmarks tab when empty
weavero-pref-bookmarks-library-in-reader =
    .label = Show Library bookmarks tab in the reader
weavero-pref-bookmarks-library-in-reader-desc = Library bookmarks in the reader too; Ctrl+click shows both.
weavero-pref-bookmarks-page-numbers =
    .label = Show page numbers next to document bookmarks
weavero-pref-bookmarks-page-numbers-desc = For one document: right-click the reader’s Bookmarks tab.

# Tabs and Windows. -windows-only shows under the two Windows-only settings
# on other systems.
weavero-pref-tabs-groups =
    .label = Tab groups in the tab bar
weavero-pref-tabs-groups-desc = Right-click a tab → “Group Tab”. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-tabs-split-view =
    .label = Split view
weavero-pref-tabs-split-view-desc = Two tabs side by side: right-click → “Add Split View”. <a data-l10n-name="guide-link">Learn more</a>
# A tab locked on one side (tab-split-dock.ts): no setting of its own, it is
# turned on per window from any tab's menu.
weavero-pref-tabs-split-dock-desc = Right-click a tab → “Lock Tab” to keep it on the left side.
weavero-pref-tabs-split-footer =
    .label = Show a label on each side whose item pane is closed
weavero-pref-tabs-split-footer-desc = A side whose item pane is closed shows its tab’s title in a corner.
weavero-pref-tabs-library-pin-name =
    .label = Show the library tab’s name when it is pinned
weavero-pref-tabs-library-pin-name-desc = Pinned library tabs show their name; each tab can choose its own.
weavero-pref-tabs-sessions =
    .label = Tab sessions
weavero-pref-tabs-sessions-desc = Named sets of tabs, saved and switched from “List all tabs”.
weavero-pref-tabs-session-bm-confirm =
    .label = Ask before a session bookmark switches sessions
weavero-pref-tabs-session-bm-confirm-desc = Asks before a session bookmark replaces the open tabs.
weavero-pref-tabs-window-icons =
    .label = Per-window taskbar icons (Windows)
weavero-pref-tabs-window-icons-desc = Each extra window gets its own badged icon. <a data-l10n-name="guide-link">Learn more</a>
# The same on a Zotero with its own windows, where Weavero's reader and note windows never open.
weavero-pref-tabs-window-icons-desc-native = Each extra window gets its own badged icon. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-tabs-windows-only = Windows only — has no effect on this system.
weavero-pref-tabs-taskbar-buttons =
    .label = Separate taskbar button per window (Windows)
weavero-pref-tabs-taskbar-buttons-desc = Each extra window gets its own taskbar button, on its monitor.
# The same on a Zotero with its own windows, where Weavero's reader and note windows never open.
weavero-pref-tabs-taskbar-buttons-desc-native = Each extra window gets its own taskbar button, on its monitor.
weavero-pref-tabs-progress-window =
    .label = Minimize and maximize buttons on the Find Full Text window
weavero-pref-tabs-progress-window-desc = The Find Full Text progress window can be minimized and maximized.
weavero-pref-tabs-title-glyphs =
    .label = Window-type glyph in window titles
weavero-pref-tabs-title-glyphs-desc = A mark in each window’s title: ⚓ first, ■ main, ● reader. <a data-l10n-name="guide-link">Learn more</a>
# The same on a Zotero with its own windows, where Weavero's reader and note windows never open.
weavero-pref-tabs-title-glyphs-desc-native = A mark in each window’s title: ⚓ first, ■ the others. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-tabs-window-name-title = Window Name in the Window Title
weavero-pref-tabs-window-name-desc = A renamed window’s name in its title on the taskbar and in Alt+Tab.
weavero-pref-tabs-window-name-off =
    .label = Off
weavero-pref-tabs-window-name-prefix =
    .label = Before the title
weavero-pref-tabs-window-name-replace =
    .label = Replace the title

# Hide Title Bar (Tabs and Windows): the browser-style title bar and the windows it applies to.
weavero-pref-titlebar-title = Hide Title Bar
weavero-pref-titlebar-enable =
    .aria-label = Hide title bar (Firefox-style)
weavero-pref-titlebar-desc = A browser-style bar replaces the title bar; press Alt for the menus.
weavero-pref-titlebar-apply = Apply to:
weavero-pref-titlebar-main =
    .label = Main window
weavero-pref-titlebar-reader =
    .label = Reader window
weavero-pref-titlebar-note =
    .label = Note window
weavero-pref-titlebar-plugins-manager =
    .label = Plugins Manager
weavero-pref-titlebar-note-deck =
    .label = Open notes in a tab-hosting window
weavero-pref-titlebar-note-deck-desc = Notes open in a reader-style window that takes dragged tabs.

# Multiple main windows (Tabs and Windows). -native-note shows only on a
# Zotero that has its own windows and library tabs (zotero#6035).
weavero-pref-mainwin-native-note = This Zotero opens its own windows; Weavero’s window options are off.
weavero-pref-mainwin-enable =
    .label = Open new main windows
weavero-pref-mainwin-enable-desc = A second main window with its own tabs: Ctrl+N or ⌘N. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-mainwin-restore =
    .label = Restore extra windows on restart
weavero-pref-mainwin-restore-desc = Reopen the extra windows you had open when Zotero restarts.
weavero-pref-mainwin-adv-shortcut =
    .label = Ctrl+Shift+F / ⇧⌘F opens Advanced Search in a new window
weavero-pref-mainwin-adv-shortcut-desc = Zotero’s Advanced Search shortcut opens a new window instead.
weavero-pref-mainwin-adv-hide-panes =
    .label = Hide the side panes in the Advanced Search window
weavero-pref-mainwin-adv-hide-panes-desc = The window shows the search and its results only.

# Item pane in separate reader windows (Tabs and Windows).
weavero-pref-reader-pane-title = Item Pane in Separate Reader Windows
weavero-pref-reader-pane-enable =
    .label = Show an item pane beside the reader in separate windows
weavero-pref-reader-pane-desc = An item pane beside the reader in separate reader windows.

# Extras: the items-tree columns.
weavero-pref-columns-desc = Turn them on from the items list’s column header menu. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-columns-annotations =
    .label = “Annotations” column
weavero-pref-columns-annotations-desc = How many annotations the item’s attachments have.
weavero-pref-columns-tags-auto =
    .label = “Tags” column — add the automatic-tag count
weavero-pref-columns-tags-auto-desc = Adds the automatic tags to the count; a window can choose its own.
weavero-pref-columns-related =
    .label = “Related” column
weavero-pref-columns-related-desc = Count of related items per row.
weavero-pref-columns-backlinks =
    .label = “Backlinks” column
weavero-pref-columns-backlinks-desc = How many comments and notes elsewhere link to the item.
weavero-pref-columns-item-links =
    .label = “Item Links” column
weavero-pref-columns-item-links-desc = How many items the row’s notes and comments link to.
weavero-pref-columns-ext-links =
    .label = “External Links” column
weavero-pref-columns-ext-links-desc = How many web and app links the row’s notes and comments hold.

# Extras: the items list and the tabs. The title-lines row reads
# "<lead> [number box] <unit>": the box sits between two messages because
# Fluent drops an input inside a translated element (measured 2026-11-11).
# prefs.js sets the lead's $mode from the radios ("fixed" for Fixed
# height) and the unit's $count from the box.
weavero-pref-itemslist-title-lines = Titles in the items list
weavero-pref-itemslist-title-lines-off =
    .label = One line
weavero-pref-itemslist-title-lines-fixed =
    .label = Fixed height
weavero-pref-itemslist-title-lines-adaptive =
    .label = Fit each title
weavero-pref-itemslist-title-lines-lead = { $mode ->
        [fixed] Height of
       *[other] Up to
    }
weavero-pref-itemslist-title-lines-unit = { $count ->
        [0] lines
        [one] line
       *[other] lines
    }
weavero-pref-itemslist-title-lines-desc = Rows as tall as this many lines, or as each title needs, up to it.
weavero-pref-itemslist-added-by =
    .label = Show Added By for annotations
weavero-pref-itemslist-added-by-desc = In group libraries, the annotation’s creator beside its row.
weavero-pref-itemslist-added-by-colors =
    .label = Use a different color per user in Added By
weavero-pref-itemslist-added-by-colors-desc = Each person’s name in a color of its own.
weavero-pref-itemslist-group-glyph =
    .label = Group-library glyph + tooltip on tabs
weavero-pref-itemslist-group-glyph-desc = A mark on tabs whose item is in a group library.
weavero-pref-itemslist-tab-ring =
    .label = Firefox-style tabs: rounded, with an outline on the selected tab
weavero-pref-itemslist-tab-ring-desc = Rounded tabs with an outline on the selected one, as in Firefox.
weavero-pref-itemslist-layout-menu =
    .label = View → Layout follows the tab
weavero-pref-itemslist-layout-menu-desc = In a reader tab, <em>View → Layout</em> shows the reader’s panes.
# The same on a Zotero with its own windows, where Weavero's reader and note windows never open.
weavero-pref-itemslist-layout-menu-desc-native = In a reader tab, <em>View → Layout</em> shows the reader’s panes.

# Extras: the collections pane and the item pane. The pinned-parents row
# reads "<lead> [number box] <unit>", as the title-lines row does.
weavero-pref-collections-pane-toggle =
    .label = Collapse / expand button for the collections pane
weavero-pref-collections-pane-toggle-desc = A button at the left end of the toolbar. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-collections-tag-selector-handle =
    .label = Handle on the Tag Selector: click to collapse or expand it
weavero-pref-collections-tag-selector-handle-desc = A pill on the Tag Selector’s top edge folds it away and back.
weavero-pref-collections-no-collapse =
    .label = Resizing a side pane stops at its minimum width
weavero-pref-collections-no-collapse-desc = Dragging a side pane’s edge stops at its narrowest width.
# The same on a Zotero with its own windows, where Weavero's reader and note windows never open.
weavero-pref-collections-no-collapse-desc-native = Dragging a side pane’s edge stops at its narrowest width.
weavero-pref-collections-sticky-parents =
    .label = Keep parent collections pinned at the top while scrolling
weavero-pref-collections-sticky-lead = Up to
weavero-pref-collections-sticky-unit = { $count ->
        [0] levels
        [one] level
       *[other] levels
    }
weavero-pref-collections-sticky-parents-desc = Parent collections stay pinned above their children. <a data-l10n-name="guide-link">Learn more</a>
# Folders for saved searches (search-folders.ts): Settings.
weavero-pref-collections-search-folders =
    .label = Folders for saved searches
weavero-pref-collections-search-folders-names =
    .label = Also read folders from search names (People/Students/…)
weavero-pref-collections-search-folders-desc = Saved searches in folders: drag one, or Move to Folder.
# The collections pane's menus for those folders.
weavero-sf-move-to =
    .label = Move to Folder
weavero-sf-unfiled =
    .label = Not in a Folder
weavero-sf-new-folder =
    .label = New Folder…
weavero-sf-new-subfolder =
    .label = New Subfolder…
weavero-sf-new-search-folder =
    .label = New Search Folder…
weavero-sf-rename-folder =
    .label = Rename Folder…
weavero-sf-move-folder =
    .label = Move Folder To
weavero-sf-top-level =
    .label = Top Level
weavero-sf-delete-folder =
    .label = Delete Folder
# The name prompt's title and text.
weavero-sf-folder-name-title = Folder for Saved Searches
weavero-sf-folder-name-prompt = Folder name:
# $name: the folder; $count: its subfolders (1 or more).
weavero-sf-delete-confirm = Delete the folder “{ $name }” and { $count ->
        [1] its subfolder
       *[other] its { $count } subfolders
    }? The saved searches in them stay in your library, outside any folder.
# A folder read from the searches' names ($path: "People / Students").
weavero-sf-name-folder = From the searches’ names: { $path }
# The dock layout's grip (bm-layout-dock.ts). $folded: "yes" when it is folded.
weavero-bmpane-fold-tip = { $folded ->
        [yes] Expand the bookmarks
       *[other] Collapse the bookmarks
    }
# The bookmarks layouts (bm-layouts.ts, a TRIAL, MJT 2026-12-05): the Settings menu, its label and
# description, one entry per layout (Title Case, as Zotero's menu entries).
weavero-pref-bm-layout = Bookmarks layout in the collections pane (trial)
weavero-pref-bm-layout-desc = Trial layouts, switched in every window at once. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-bm-layout-v125 =
    .label = As in v1.2.5
weavero-pref-bm-layout-tree =
    .label = In the Collection Tree
weavero-pref-bm-layout-button =
    .label = Button and Section
# The layout "Button and Section" (bm-layout-button.ts): the Bookmarks dropdown's own entries, the section's menus.
weavero-bm-popup-bookmark = Bookmark “{ $name }”
weavero-bm-popup-bookmarked-tip = “{ $name }” is already bookmarked
# The collections pane's Collections tab (left-tabs.ts), its tooltip.
weavero-lt-tab-collections = Collections
# Row 1's Home button (left-tabs.ts, the header redesign 2026-12-06): its tooltip, and its checkbox in the bar's right-click menu.
weavero-lt-home = Home
weavero-lt-menu-show-home =
    .label = Home
# Row 1's section jumps, layout D (left-jumps.ts, 2026-12-07): a jump's tooltip, and the bar menu's entries; $section is Zotero's own name of the section (My Library, Group Libraries, Feeds).
weavero-lt-jump-menu-goto = Go to { $section }
weavero-lt-jump-menu-only = Show Only { $section }
weavero-lt-jump-menu-all = Show All Sections
# A locked left-pane part's twisty (left-tabs-lock.ts), Zotero's section twisty words.
weavero-ltk-collapse = Collapse section
weavero-ltk-expand = Expand section
# The left-pane tabs' order: a strip button's right-click menu (left-tabs.ts _wvLtMenuFill; Zotero's "Move Column Left", "Reset Section Order").
weavero-lt-menu-move-left =
    .label = Move Tab Left
weavero-lt-menu-move-right =
    .label = Move Tab Right
weavero-lt-menu-reset =
    .label = Reset Tab Order
# The bookmarks list's empty text in the dock and tree layouts (bm-layouts.ts emptyL10n; the tabs layout says the reader tab's hint).
weavero-lt-bm-empty = No bookmarks yet. Right-click here to add one.
# The collections column's Feeds tab (feeds-tab.ts), its setting (a trial since 1.3.0-lefttabs.4).
weavero-pref-left-tab-feeds =
    .label = Feeds tab in the collections pane
weavero-pref-left-tab-feeds-desc = A Feeds tab beside Collections, which then lists no feeds.
# The Feeds tab's tooltip lines under its name: the unread count, the feeds whose last update failed.
weavero-lt-feeds-unread = { $count } unread
weavero-lt-feeds-error =
    { $count ->
        [1] One feed could not be updated
       *[other] { $count } feeds could not be updated
    }
# The Feeds tab with no feed yet, in place of the tree.
weavero-lt-feeds-empty = No feeds yet
# The label of the pane's "Current" block (the Bookmarks tab), above what the items list shows.
weavero-bmpane-current = Current
# The pane's "Now showing" line (the Bookmarks tab): what the items list shows. $name: its name.
weavero-bmpane-now-tip = Now showing: { $name }. Click to show the collections tree with it.
weavero-bmpane-now-add = Bookmark it
# The dot on a closed folder holding a bookmark of what the items list shows.
weavero-bmpane-folder-current = This folder holds what is shown
# The funnel above the collections pane (coll-funnel.ts): Settings.
weavero-pref-collections-funnel =
    .label = Funnel above the collections pane
weavero-pref-collections-funnel-desc = A funnel that filters what the collections pane lists.
weavero-pref-collfunnel-defaults-title = Shown by default
weavero-pref-collfunnel-show-collections =
    .label = Collections
weavero-pref-collfunnel-show-searches =
    .label = Saved searches
weavero-pref-collfunnel-show-feeds =
    .label = Feeds
weavero-pref-collfunnel-show-special =
    .label = Special rows
weavero-pref-collfunnel-show-folders =
    .label = Saved-search folders
# The libraries the default leaves out. $mode: hidden, only or none; $names: the libraries.
weavero-pref-collfunnel-libs = { $mode ->
        [hidden] Libraries hidden by default: { $names }
        [only] Libraries shown by default: only { $names }
       *[none] Every library is shown by default.
    }
weavero-pref-collfunnel-libs-reset = Reset
# The funnel's button. $active: yes when it filters; $parts: what it filters.
weavero-cf-tb-tip = { $active ->
        [yes] Collections pane filter: { $parts }
       *[no] Filter the collections pane
    }
weavero-cf-kind-collections = Collections
weavero-cf-kind-searches = Saved searches
weavero-cf-kind-feeds = Feeds
weavero-cf-kind-special = Special rows
weavero-cf-kind-special-tip = Duplicate Items, Unfiled Items, Recently Read, Retracted Items, My Publications and Trash
weavero-cf-sec-folders = Saved-search folders
# The funnel's panel (round 3b): its title, as Zotero's "Filter Collections" field.
weavero-cf-title = Filter Collections
# The tiles' tooltips: what a click does. The funnel's head bar says the
# Alt+click gesture once, so no tooltip repeats it (psplit140 cut 8,
# MJT 2026-12-20 22:44: "No need to repeat in all tooltips").
weavero-cf-tile-collections = Collections — click to show only collections.
weavero-cf-tile-searches = Saved searches — click to show only saved searches.
weavero-cf-tile-feeds = Feeds — click to show only feeds.
weavero-cf-tile-special = Special rows (Duplicate Items, Unfiled Items, Recently Read, Retracted Items, My Publications and Trash) — click to show only them.
weavero-cf-tile-folders = Saved-search folders — click to show only them.
# The group libraries' field: its placeholder, its tooltip, and with groups hidden in the window.
weavero-cf-groups-field = Group Libraries
weavero-cf-groups-tip = Type to find a group library
# $hidden: how many groups the window hides; $total: how many there are.
weavero-cf-groups-hidden-tip = { $hidden } of { $total } groups hidden in this window
# The line of picked groups: excluded ones, then the ones shown only (any of them).
weavero-cf-groups-kind = Group Library
weavero-cf-groups-any = Any Group Library
weavero-cf-groups-none-match = No matching group libraries
weavero-cf-groups-none-left = Every group library is picked
# What a row filters, in the button's tooltip. $mode: only or hide; $names: the chips.
weavero-cf-part = { $mode ->
        [only] only { $names }
       *[hide] hiding { $names }
    }
# The footer's line. $scope: window (this window's own filter) or default.
weavero-cf-scope = { $scope ->
        [window] This window’s own filter
       *[default] Following the default
    }
    .title = { $scope ->
        [window] This window departs from the default filter; Reset to Default follows it again.
       *[default] This window shows the default filter, which Use as Default changes.
    }
weavero-cf-use-default = Use as Default
    .title = Make this filter, as it stands, the one every window starts from
weavero-cf-reset-default = Reset to Default
    .title = Back to the default filter in this window
# Where the funnel leaves nothing in the tree.
weavero-cf-empty = Nothing matches the funnel.
weavero-cf-empty-clear = Clear
# A group library pinned as a tile beside My Library (right-click a group in the panel).
weavero-cf-pin =
    .label = Pin Library
weavero-cf-unpin =
    .label = Unpin Library
# A pinned group's tile. $name: the group's name.
weavero-cf-pin-tile = { $name } — click to show only this library, right-click to unpin.
weavero-pref-collections-sticky-headers =
    .label = Keep section headers pinned at the top of the item pane while scrolling
weavero-pref-collections-sticky-headers-desc = Each section’s header stays at the top of the item pane as you scroll.
weavero-pref-collections-path-tooltip =
    .label = Show a collection’s full path when hovering it
weavero-pref-collections-indent-guides =
    .label = Indent guides in the collections pane
weavero-pref-collections-indent-guides-desc = A faint vertical line for each level, so sibling collections line up visually.

# Extras: the Plugins Manager.
weavero-pref-plugins-title = Plugins Manager
weavero-pref-plugins-extras =
    .label = Plugins Manager extras (search box, card details, normal window)
weavero-pref-plugins-extras-desc = A search box and more in Tools → Plugins. <a data-l10n-name="guide-link">Learn more</a>

# Merging duplicates (merge-order.ts). "Master item" is Zotero's own term for the item a
# merge keeps (zotero.dtd zotero.duplicatesMerge.versionSelect).
weavero-pref-merge-newest =
    .label = Put the most recently added item first and use it as the master item
weavero-pref-merge-newest-desc = When merging, the newest item comes first and is kept. <a data-l10n-name="guide-link">Learn more</a>
## Not Duplicates in Duplicate Items (nondup.ts). Button and menu words: Title Case, as Zotero's.
weavero-nondup-button = Not Duplicates
weavero-nondup-remove-mark = Remove Mark
weavero-nondup-menu =
    .label = Not Duplicates
weavero-nondup-menu-remove-mark =
    .label = Remove Mark
weavero-nondup-notice-title = Not Duplicates
# A change that did not reach its file (lib/unsaved.ts): under the title of the list it was made in.
weavero-unsaved-read = Weavero could not read this list when Zotero started, so changes made now are not saved. The file is untouched. Restart Zotero to try again.
weavero-unsaved-write = Weavero could not save this change: its file could not be written. The change lasts until you close Zotero.
# The write failed and the change was put back (a merge or a removal of a researcher).
weavero-unsaved-undone = Weavero could not save this change: its file could not be written. Everything is as it was before.
weavero-nondup-marked =
    { $count ->
        [1] Marked 1 item as not duplicates.
       *[other] Marked { $count } items as not duplicates.
    }
weavero-nondup-undo = Undo
weavero-nondup-pairs-marked =
    { $count ->
        [1] 1 pair marked as not duplicates
       *[other] { $count } pairs marked as not duplicates
    }
# The items funnel's section, shown only in Duplicate Items.
weavero-nondup-mode-title = Duplicate Items
weavero-nondup-mode-dup = Duplicates
weavero-nondup-mode-not = Not Duplicates
weavero-nondup-mode-both = Both
weavero-pref-nondup-title = Not duplicates
weavero-pref-nondup-desc = “Not Duplicates” is kept by Weavero; the items stay unchanged.
weavero-pref-nondup-count =
    { $count ->
        [0] No pair marked as not duplicates.
        [1] 1 pair marked as not duplicates.
       *[other] { $count } pairs marked as not duplicates.
    }
weavero-pref-nondup-waiting = { $count } wait for items not on this computer.
weavero-pref-nondup-import = Import…
weavero-pref-nondup-export = Export…
weavero-pref-nondup-imported = Imported { $added } pairs; { $already } already there; { $waiting } wait for items not on this computer; { $missing } libraries not found.
weavero-pref-nondup-import-failed = This file is not a “not duplicates” list file.

# Default attachment. "▶️ wv-defatt" is the tag a pick is stored as: it
# syncs, and searching for it lists the picks -- never translate it.
weavero-pref-defatt-title = Default Attachment
weavero-pref-defatt-enable =
    .label = Open a chosen attachment or note instead of Zotero’s automatic choice
weavero-pref-defatt-desc = Right-click a child item: <b>▶️ Set as Default Attachment</b>.
weavero-pref-defatt-sort-default =
    .label = Show the default attachment first in the attachments list
weavero-pref-defatt-sort-auto =
    .label = Show Zotero’s automatic choice first when no default is set
weavero-pref-defatt-mark-auto =
    .label = Mark the automatic choice with a dimmed ▷ in the items list and the item pane
weavero-pref-defatt-sort-desc = What opens comes first; a dimmed <b>▷</b> marks Zotero’s own choice.
weavero-pref-defatt-import = Picks made in My Library with another plugin can be imported.

# External viewer.
weavero-pref-ext-viewer-title = External Viewer
weavero-pref-ext-viewer-enable =
    .label = “Open in External Viewer” in the item / tab menus
weavero-pref-ext-viewer-desc = Opens an item’s best attachment in your system’s app.

# Undo: the reader toolbar's arrows.
weavero-pref-undo-title = Undo
weavero-pref-undo-buttons =
    .label = Undo / Redo arrows in the reader toolbar
weavero-pref-undo-buttons-desc = Undo or redo the reader tab’s last step. <a data-l10n-name="guide-link">Learn more</a>

# Link previews: the picture of the destination page the reader shows when the
# pointer rests on an internal link, such as a citation's [23].
weavero-pref-link-preview-title = Link Previews
weavero-pref-link-preview-entry =
    .label = Mark the whole reference in link previews
weavero-pref-link-preview-entry-desc = Tints every line of the cited entry in a citation’s preview.

# Reader outline. Once prefs.js knows Zotero's current sizes it relabels the
# first two size choices with -size-zotero-px / -size-item-pane-px ($px,
# the size in pixels); -size-px labels each Fixed size.
weavero-pref-outline-highlight =
    .label = Highlight the heading text when clicking an outline entry
weavero-pref-outline-highlight-desc = Flashes the heading on the page when you click it. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-outline-page-numbers =
    .label = Show page numbers next to outline entries
weavero-pref-outline-page-numbers-desc = For one document: right-click the reader’s Outline tab.
weavero-pref-outline-size-title = Outline Text Size
weavero-pref-outline-size-desc = <strong>Fixed</strong> keeps its size; the others follow <em>View → Font Size</em>.
weavero-pref-outline-size-zotero =
    .label = Zotero Outline (default)
weavero-pref-outline-size-item-pane =
    .label = Zotero Item Pane
weavero-pref-outline-size-zotero-px =
    .label = Zotero Outline, { $px } px (default)
weavero-pref-outline-size-item-pane-px =
    .label = Zotero Item Pane, { $px } px
weavero-pref-outline-size-fixed =
    .label = Fixed:
weavero-pref-outline-size-px =
    .label = { $px } px

# Reader outline: the keyboard shortcuts for adding entries (the hints
# beside each box are written by prefs.js).
weavero-pref-outline-keys-title = Keyboard Shortcuts for Adding Entries
weavero-pref-outline-keys-desc = Click a box and press the keys; they work in reader tabs.
weavero-pref-outline-key-selection = Add selected text
weavero-pref-outline-key-remove = Remove
weavero-pref-outline-key-pin = Pin a spot
weavero-pref-outline-key-page-top = Top of page (PDF)
weavero-pref-outline-key-page-bottom = Bottom of page (PDF)

# Notes: the outline beside notes and the fold arrows.
weavero-pref-notes-outline =
    .label = Outline beside notes
weavero-pref-notes-outline-desc = The note’s headings in a panel at its left. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-notes-folding =
    .label = Fold arrows on note headings and lists
weavero-pref-notes-folding-desc = Arrows before headings and list items fold what is under them.
# Notes: citations after Zotero links (note-cite.ts). The entries' names in
# <em> are the note editor's context-menu entries (weavero-menu-note-cite-*);
# "Links and Relations → Notes: Editor" names the switch it needs in this pane.
weavero-pref-notes-citations =
    .label = Citations after Zotero links in notes
weavero-pref-notes-citations-desc = Right-click a <code data-l10n-name="scheme">zotero://</code> link in a note to add its citation after it.

# Reader annotations pane: its own funnel, the selector handle and the types it lists.
weavero-pref-annpane-reader-funnel =
    .label = Funnel above the reader
weavero-pref-annpane-reader-funnel-desc = Filters annotations on the page and in the pane: color, tag, person…
weavero-pref-annpane-funnel =
    .label = Funnel next to the pane’s search box
weavero-pref-annpane-funnel-desc = Filters the pane only; the page keeps all annotations. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-annpane-selector-handle =
    .label = Handle on Zotero’s color and tag selector at the foot of the pane
weavero-pref-annpane-selector-handle-desc = A pill on the selector’s top edge folds it away and brings it back.
weavero-pref-annpane-types-title = Annotation Types Shown in the Pane
weavero-pref-annpane-types-desc = An unchecked type leaves the pane in every document, not the page.
weavero-pref-annpane-type-highlight =
    .label = Highlights
weavero-pref-annpane-type-underline =
    .label = Underlines
weavero-pref-annpane-type-note =
    .label = Notes
weavero-pref-annpane-type-image =
    .label = Images
weavero-pref-annpane-type-ink =
    .label = Ink
weavero-pref-annpane-type-text =
    .label = Text

# About: the links at the foot of the pane.
weavero-pref-about-title = About
weavero-pref-about-homepage = Homepage — GitHub
weavero-pref-about-bug-report = Bug report / feature request

# ---- Menus (localisation slice 2, 2026-11-11) ---------------------------
# Every menu entry Weavero adds -- to Zotero's own context menus, its tab
# menu, the menubar, and Weavero's own menus -- names one of these messages,
# spelled weavero-menu-<where>-<what>. A XUL entry takes the message through
# data-l10n-id (lib/l10n.ts wvL10n) or Zotero's MenuManager l10nID, so every
# one carries a .label; the reader's context menus take the text itself
# (wvStr). A count that changes the words for exactly one item selects on
# [1], not [one]: this file serves every UI locale Weavero does not
# translate, and plural categories differ (French's "one" also takes 0).

# "Copy As": the copy formats, in the items list's context menu and in every
# tab menu (url.ts WV_COPY_AS, pane.ts).
weavero-menu-copy-as =
    .label = Copy As
weavero-menu-copy-as-citation =
    .label = Citation
weavero-menu-copy-as-bibliography =
    .label = Bibliography
weavero-menu-copy-as-citation-key =
    .label = Citation Key
# $collection: "yes" when the link also selects the collection shown in the
# left pane (the items list's menu).
weavero-menu-copy-as-select-link =
    .label = { $collection ->
        [yes] zotero://select Link (include Collection)
       *[no] zotero://select Link
    }
weavero-menu-copy-as-select-links-separate =
    .label = { $collection ->
        [yes] zotero://select Links (Separate Links per Item) (include Collection)
       *[no] zotero://select Links (Separate Links per Item)
    }
# $target, here and in the other open-link messages: what the copied link is
# (url.ts _wvOpenLinkTarget). "note" for notes, whose link is zotero://note/..., "external" when the one item's link
# opens in another application, else "open". The labels name the link's own
# address: keep zotero://select, zotero://open and zotero://note as they are.
weavero-menu-copy-as-open-links-separate =
    .label = { $target ->
        [note] zotero://note Links (Separate Links per Item)
       *[open] zotero://open Links (Separate Links per Item)
    }
weavero-menu-copy-as-open-link =
    .label = { $target ->
        [external] zotero://open Link (external app)
        [note] zotero://note Link
       *[open] zotero://open Link
    }
weavero-menu-copy-as-online-link =
    .label = Online Library Link
# Better BibTeX's export formats, shown while that plugin is active.
weavero-menu-copy-as-bbt-bibtex =
    .label = [BBT] BibTeX
weavero-menu-copy-as-bbt-biblatex =
    .label = [BBT] BibLaTeX

# The Copy As entries' tooltips (url.ts _wvCopyAsTip): the text the entry copies, then
# these lines. After a citation or a bibliography whose formatted version differs from
# its plain text (a rich paste keeps italics, links...):
weavero-menu-copy-as-tip-formatted = Pasted with formatting where the program supports it, otherwise as plain text.
# $count: the items or lines the tooltip leaves out, 1 or more.
weavero-menu-copy-as-tip-more = and { $count } more

# The items list's context menu (pane.ts _setupItemsMenuForWindow).
# $count: the selected items that can take a relation.
weavero-menu-items-add-related =
    .label = { $count ->
        [1] Add Related…
       *[other] Add Related…  ({ $count } items)
    }
# Opens the selection's files with the system's application; also in the tab
# menus.
weavero-menu-open-external-viewer =
    .label = Open in External Viewer
# "Open <type> in ▸": the windows and tab groups to open the selection in.
# $type: the kind of what opens -- pdf, epub, snapshot, image, video, audio,
# text, file or note -- or mixed; $count: how many items open.
weavero-menu-items-open-in =
    .label = { $type ->
        [pdf] { $count ->
            [1] Open PDF in
           *[other] Open PDFs in
        }
        [epub] { $count ->
            [1] Open EPUB in
           *[other] Open EPUBs in
        }
        [snapshot] { $count ->
            [1] Open Snapshot in
           *[other] Open Snapshots in
        }
        [image] { $count ->
            [1] Open Image in
           *[other] Open Images in
        }
        [video] { $count ->
            [1] Open Video in
           *[other] Open Videos in
        }
        [audio] Open Audio in
        [text] Open Text in
        [file] { $count ->
            [1] Open File in
           *[other] Open Files in
        }
        [note] { $count ->
            [1] Open Note in
           *[other] Open Notes in
        }
       *[mixed] Open in
    }
# The items list's Open entries for several items (open-where.ts
# _wvOpenSeveralItemsMenu): Zotero's own "Open PDFs in New Tab / New Window"
# relabelled with how many open and where, and Weavero's One New Window between
# them. $count: how many open (two or more there; one item keeps Zotero's own
# label); $kind: pdf, epub, snapshot or note when all are of that kind,
# attachment for PDFs, EPUBs and snapshots mixed, item when notes and documents
# mix; $where: tabs (new tabs in this window), window (one new main window,
# each one a tab there), windows (a new window each, as Zotero opens them).
weavero-menu-items-open-several =
    .label = Open { $count } { $kind ->
        [pdf] { $count ->
            [1] PDF
           *[other] PDFs
        }
        [epub] { $count ->
            [1] EPUB
           *[other] EPUBs
        }
        [snapshot] { $count ->
            [1] Snapshot
           *[other] Snapshots
        }
        [note] { $count ->
            [1] Note
           *[other] Notes
        }
        [attachment] { $count ->
            [1] Attachment
           *[other] Attachments
        }
       *[item] { $count ->
            [1] Item
           *[other] Items
        }
    } { $where ->
        [tabs] { $count ->
            [1] in New Tab
           *[other] in New Tabs
        }
        [window] { $count ->
            [1] in New Window
           *[other] in One New Window
        }
       *[windows] { $count ->
            [1] in New Window
           *[other] in Separate Windows
        }
    }
# A tab group's row when the group has no name (open-in and move-to menus).
weavero-menu-group-unnamed =
    .label = Group
# Opens, or moves, into a new tab group in that window.
weavero-menu-new-group =
    .label = New Group

# The collections pane's context menu (MenuManager). .acceltext: the
# gesture that does the same, shown at the entry's right.
weavero-menu-collection-open-new-window =
    .label = Open in New Window
    .acceltext = Middle-click
# A collection's or a saved search's zotero://select link.
weavero-menu-collection-copy-link =
    .label = Copy Collection Link
weavero-menu-collection-copy-search-link =
    .label = Copy Saved Search Link

# The items list's column-header menu: Weavero's Tags column is a submenu --
# Zotero's own Show Column checkbox, then this window's count of automatic
# tags beside the manual ones.
weavero-menu-colpick-show-column =
    .label = Show Column
weavero-menu-colpick-auto-tag-count =
    .label = Automatic-Tag Count

# The menubar: File's window commands (main and reader windows), Edit's
# Advanced Search in New Window (MenuManager). .acceltext: the gesture shown
# when no shortcut is assigned.
weavero-menu-file-new-tab =
    .label = New Tab…
weavero-menu-file-new-reader-window =
    .label = New Reader Window…
weavero-menu-file-new-main-window =
    .label = New Main Window
# File -> People (people.ts): the window's People tab.
weavero-menu-file-people =
    .label = Researchers
weavero-menu-file-citing =
    .label = Citing My Work
weavero-menu-edit-advanced-search-new-window =
    .label = Advanced Search in New Window
    .acceltext = Shift+Click

# The right-click menu of the items list's Advanced Search funnel. .acceltext:
# the click that does the same; $platform: mac or other.
weavero-menu-advsearch-open =
    .label = Open Advanced Search
weavero-menu-advsearch-open-new-window =
    .label = Open in New Window
    .acceltext = Shift+Click / Middle-click
weavero-menu-advsearch-open-new-tab =
    .label = Open in New Tab
    .acceltext = { $platform ->
        [mac] ⌘Click
       *[other] Ctrl+Click
    }

# Hidden collections (pane.ts): the collections pane's context menu. One row
# shows Zotero's own "Hide"; several say how many of what. $what:
# collections, searches (saved searches), collections-searches, feeds,
# groups (group libraries) or libraries; $count: 2 or more.
weavero-menu-hid-hide-several =
    .label = { $what ->
        [collections] Hide { $count } Collections
        [searches] Hide { $count } Saved Searches
        [collections-searches] Hide { $count } Collections and Saved Searches
        [feeds] Hide { $count } Feeds
        [groups] Hide { $count } Group Libraries
       *[libraries] Hide { $count } Libraries
    }
# Opens the Hidden manager window.
weavero-menu-hid-manage =
    .label = Manage Hidden…
# The submenu listing what is hidden in this window. $what names what it
# holds: collections, groups (group libraries), libraries, feeds, or
# collections-libraries.
weavero-menu-hid-show =
    .label = { $what ->
        [collections-libraries] Show Hidden Collections and Libraries
        [libraries] Show Hidden Libraries
        [groups] Show Hidden Group Libraries
        [feeds] Show Hidden Feeds
       *[collections] Show Hidden Collections
    }
weavero-menu-hid-show-all =
    .label = Show All ({ $count })
# A hidden saved search, by its name.
weavero-menu-hid-saved-search =
    .label = { $name } (saved search)
# One of Zotero's special collections (Unfiled Items, Duplicate Items...)
# hidden by Zotero's own setting, which applies to every window.
weavero-menu-hid-all-windows =
    .label = { $name } (all windows)

# The Hidden manager window's context menu (its two collection trees).
weavero-menu-hidmgr-new-subcollection =
    .label = New Subcollection…
weavero-menu-hidmgr-rename =
    .label = Rename
# Moves the selected rows to the hidden side, or back.
weavero-menu-hidmgr-hide =
    .label = { $count ->
        [0] Hide →
        [1] Hide →
       *[other] Hide { $count } →
    }
weavero-menu-hidmgr-show =
    .label = { $count ->
        [0] ← Show
        [1] ← Show
       *[other] ← Show { $count }
    }
weavero-menu-hidmgr-delete-collections =
    .label = { $count ->
        [1] Delete Collection…
       *[other] Delete Collections…
    }
weavero-menu-hidmgr-delete-searches =
    .label = { $count ->
        [1] Delete Search…
       *[other] Delete Searches…
    }
weavero-menu-hidmgr-delete-collections-items =
    .label = { $count ->
        [1] Delete Collection and Items…
       *[other] Delete Collections and Items…
    }
weavero-menu-hidmgr-export =
    .label = Export…

# The reader's annotation context menu (right-click on an annotation, or its
# sidebar ⋯ button; reader.ts _contextHandlerImpl). Zotero renders these from
# plain text. $count: the selected annotations the entry acts on.
weavero-menu-reader-ann-add-to-bookmarks =
    .label = { $count ->
        [1] Add to Bookmarks
       *[other] Add to Bookmarks  ({ $count } annotations)
    }
# $type: highlight, underline, or mixed (both kinds selected).
weavero-menu-reader-ann-copy-text =
    .label = { $type ->
        [highlight] { $count ->
            [1] Copy Highlighted Text
           *[other] Copy Highlighted Text  ({ $count } annotations)
        }
        [underline] { $count ->
            [1] Copy Underlined Text
           *[other] Copy Underlined Text  ({ $count } annotations)
        }
       *[mixed] { $count ->
            [1] Copy Annotation Text
           *[other] Copy Annotation Text  ({ $count } annotations)
        }
    }
weavero-menu-reader-ann-copy-select-link =
    .label = { $count ->
        [1] Copy zotero://select Link
       *[other] Copy zotero://select Links  ({ $count } annotations)
    }
weavero-menu-reader-ann-copy-open-link =
    .label = { $count ->
        [1] Copy zotero://open Link
       *[other] Copy zotero://open Links  ({ $count } annotations)
    }
weavero-menu-reader-ann-add-related =
    .label = { $count ->
        [1] Add Related…
       *[other] Add Related…  ({ $count } annotations)
    }

# The reader's view context menu (right-click in the document): a link to
# the place clicked (reader.ts _viewContextHandlerImpl).
weavero-menu-reader-copy-link-selection =
    .label = Copy Link to Selected Text
weavero-menu-reader-copy-link-page =
    .label = Copy Link to This Page
weavero-menu-reader-copy-link-position =
    .label = Copy Link to This Position
weavero-menu-reader-copy-link-location =
    .label = Copy Link to This Location

# The tab menu (tabs.ts): Weavero's entries, and Zotero's own entries
# Weavero relabels for a multi-selection of tabs. $count: the tabs it acts on.
weavero-menu-tab-view-online =
    .label = View Online
# $platform: mac or other.
weavero-menu-tab-show-file =
    .label = { $platform ->
        [mac] Show in Finder
       *[other] Show File
    }
# $action: pin or unpin (Unpin only when every selected tab is pinned).
weavero-menu-tab-pin =
    .label = { $action ->
        [unpin] { $count ->
            [1] Unpin Tab
           *[other] Unpin { $count } Tabs
        }
       *[pin] { $count ->
            [1] Pin Tab
           *[other] Pin { $count } Tabs
        }
    }
weavero-menu-tab-pin-name =
    .label = Show Tab Name
weavero-menu-tab-move-tabs =
    .label = Move Tabs
weavero-menu-tab-close =
    .label = { $count ->
        [1] Close Tab
       *[other] Close { $count } Tabs
    }
weavero-menu-tab-duplicate =
    .label = { $count ->
        [1] Duplicate Tab
       *[other] Duplicate { $count } Tabs
    }
# Puts the selected tabs into a new tab group.
weavero-menu-tab-group-tabs =
    .label = { $count ->
        [1] Group Tab
       *[other] Group Tabs
    }
# Reopens what Weavero closed last: a tab group, or a reader window with its
# $count tabs.
weavero-menu-tab-reopen-closed-group =
    .label = Reopen Closed Group
weavero-menu-tab-reopen-closed-window =
    .label = { $count ->
        [0] Reopen Closed Window
        [1] Reopen Closed Window
       *[other] Reopen Closed Window ({ $count } Tabs)
    }

# A window's menus (the window header in List All Tabs, the window card,
# a saved window's row; tabs.ts, sessions.ts).
weavero-menu-window-rename =
    .label = Rename Window…
# $to: main or reader, the kind of window it becomes.
weavero-menu-window-convert =
    .label = { $to ->
        [main] Convert to Main Window
       *[reader] Convert to Reader Window
    }
weavero-menu-window-save-close =
    .label = Save and Close Window
# Followed by the other tab sessions.
weavero-menu-window-move-to =
    .label = Move Window to
weavero-menu-tab-move-to-session =
    .label = Move to Session
weavero-menu-window-reopen =
    .label = Reopen Window
weavero-menu-window-delete-saved =
    .label = Delete Saved Window
# A tab session's row when the session has no name.
weavero-menu-session-unnamed =
    .label = Session
weavero-menu-window-delete-from-session =
    .label = Delete Window from Session

# Tab sessions (List All Tabs, sessions.ts): a session row's menu, the
# current session's header, the sort menu.
weavero-menu-session-switch =
    .label = Switch to This Session
weavero-menu-session-rename =
    .label = Rename…
weavero-menu-session-delete =
    .label = Delete
weavero-menu-session-rename-current =
    .label = Rename Session…
# The saved sessions' order; also the sort button's text. $sort: created,
# name or lastUsed.
weavero-menu-session-sort =
    .label = { $sort ->
        [name] Name
        [lastUsed] Last used
       *[created] Created
    }
# Shown at the right of the default choice in a sort menu.
weavero-menu-default-hint = (default)

# Tab groups (tab-groups.ts): the move targets of Move Tab, Open in, Move
# Group to -- one row per window, then the groups in it.
# The window the menu was opened from.
weavero-menu-move-target-here =
    .label = { $name }  (here)
# A window by $name; $where: group-home (the group is already there) or
# this-window (the window the menu was opened from).
weavero-menu-group-target-window =
    .label = { $where ->
        [group-home] { $name }  (group is here)
       *[this-window] { $name }  (this window)
    }
weavero-menu-move-new-window =
    .label = New Window
# A group's right-click menu in List All Tabs. $saved: yes when the group is
# closed (it opens), no when it is open (it moves).
weavero-menu-group-rename =
    .label = Rename Group…
weavero-menu-group-move-to =
    .label = { $saved ->
        [yes] Open Group in
       *[no] Move Group to
    }
weavero-menu-group-save-close =
    .label = Save and Close Group
weavero-menu-group-delete =
    .label = Delete Group
# The tab menu: takes the selected tabs out of their tab group.
weavero-menu-tab-remove-from-group =
    .label = { $count ->
        [0] Remove from Tab Group
        [1] Remove from Tab Group
       *[other] Remove { $count } Tabs from Group
    }
# The group chip's editor panel (lower-case, as Firefox's own).
weavero-menu-groupeditor-move-to =
    .label = Move group to
weavero-menu-groupeditor-copy-links =
    .label = { $count ->
        [1] Copy { $count } link in group
       *[other] Copy { $count } links in group
    }
weavero-menu-groupeditor-save-close =
    .label = Save and close group
weavero-menu-groupeditor-ungroup =
    .label = Ungroup tabs
weavero-menu-groupeditor-delete =
    .label = Delete group

# The reader toolbar's button holding the controls a narrow toolbar has no room
# for (reader-toolbar-overflow.ts).
weavero-reader-toolbar-more =
    .label = More Tools

# Split view (tab-split.ts): the tab menu's entries, the split's own menu,
# the items list's entry. $type: pdf, epub, snapshot or note.
weavero-menu-split-add =
    .label = Add Split View
weavero-menu-split-open =
    .label = Open in Split View
weavero-menu-split-separate =
    .label = Separate Split View
weavero-menu-split-reverse =
    .label = Reverse Tabs
weavero-menu-split-separate-tabs =
    .label = Separate Tabs
# The split's own menu, in one side's corner: that side's tab only.
weavero-menu-split-close-tab =
    .label = Close Tab
weavero-menu-split-close-both =
    .label = Close Both Tabs
weavero-menu-items-open-split =
    .label = { $type ->
        [pdf] Open PDF in Split View
        [epub] Open EPUB in Split View
        [snapshot] Open Snapshot in Split View
       *[note] Open Note in Split View
    }

# Split view, a document that follows the library's selected item
# (tab-split-follow.ts): the entries of the tab menu and of the split's own
# menu, on a split of a library tab and a document.
weavero-menu-split-follow =
    .label = Follow Selected Item
weavero-menu-split-keep =
    .label = Keep Document in New Tab
# The follow side's preview: its Open button (it opens the document in Zotero's
# reader in the same place) and the line shown when a document has no preview.
weavero-split-follow-open = Open
    .title = Open in Zotero’s reader, here, to read and annotate (or double-click the preview)
weavero-split-follow-failed = No preview for this document. Click its tab to open it.

# A tab locked on one side of the window (tab-split-dock.ts): every tab's menu
# entry, Lock Tab, or Unlock Tab on the locked tab ($action: lock or unlock, as
# Pin Tab / Unpin Tab); and the locked tab's entry that takes its side off the
# screen or brings it back ($collapsed: yes while collapsed).
weavero-menu-lock-tab =
    .label = { $action ->
        [unlock] Unlock Tab
       *[lock] Lock Tab
    }
weavero-menu-lock-collapse =
    .label = { $collapsed ->
        [yes] Expand Locked Tab
       *[no] Collapse Locked Tab
    }
# The line added under the locked tab's tooltip in the tab bar: a click on the
# tab collapses its side, or expands it again ($collapsed: yes while collapsed).
weavero-dock-tab-tip = { $collapsed ->
        [yes] Locked tab, collapsed. Click to expand it.
       *[no] Locked tab. Click to collapse it.
    }

# The note editor's context menu (note-nav.ts): fold and heading links.
# $folded: yes when the right-clicked heading's section is folded.
weavero-menu-note-fold-section =
    .label = { $folded ->
        [yes] Unfold Section
       *[no] Fold Section
    }
weavero-menu-note-fold-all =
    .label = Fold All
weavero-menu-note-unfold-all =
    .label = Unfold All
# The note editor's context menu: Zotero's citation of a linked item added
# after the link (note-cite.ts). $n = how many links can take one.
weavero-menu-note-cite-link =
    .label = Add Citation After Link
weavero-menu-note-cite-sel =
    .label = Add Citations After Links in Selection ({ $n })
weavero-menu-note-cite-all =
    .label = Add Citations After All Links ({ $n })
# Notes: a web address kept as plain text, or made clickable again
# (plain-addrs.ts, issue #90); the note itself is not changed. $n = how many
# different addresses in the selection the entry acts on.
weavero-menu-note-addr-plain =
    .label = Keep as Plain Text
weavero-menu-note-addr-clickable =
    .label = Make Clickable
weavero-menu-note-addr-sel-plain =
    .label = Keep Addresses in Selection as Plain Text ({ $n })
weavero-menu-note-addr-sel-clickable =
    .label = Make Addresses in Selection Clickable ({ $n })
# The list (plain-addresses.json) could not be read at start, or a newer Weavero wrote it: shown at the first change.
weavero-note-addr-unsaved = Weavero could not read which addresses you keep as plain text when Zotero started, so changes made now are not saved. The file is untouched. Restart Zotero to try again.
weavero-note-addr-unsaved-newer = The list of addresses you keep as plain text was written by a newer version of Weavero, so changes made now are not saved. The file is untouched. Update Weavero to change the list.
# Why such an entry is greyed (its tooltip).
weavero-note-cite-why-readonly = This note is read-only.
weavero-note-cite-why-noitem = This link names no item.
weavero-note-cite-why-note = A note cannot be cited.
weavero-note-cite-why-nolibrary = The linked library is not in this Zotero.
weavero-note-cite-why-otherlibrary = A note cites items of its own library only, as Zotero’s Add Citation does.
weavero-note-cite-why-missing = The linked item is not in the library.
weavero-note-cite-why-noparent = A file with no parent item cannot be cited.
weavero-note-cite-why-notcitable = This item cannot be cited.
weavero-note-cite-why-cited = Already cited right after the link.
weavero-note-cite-why-notloaded = The linked library could not be loaded.
# A notice's title, after a linked library was loaded: the reasons (…-why-*) are below it.
weavero-note-cite-not-added =
    { $n ->
        [1] The citation was not added
       *[other] { $n } citations were not added
    }
# $kind: select (selects the note in the library) or open (opens the note: a
# zotero://note link, as every link that opens a note).
weavero-menu-note-heading-link =
    .label = { $kind ->
        [open] Copy zotero://note Link to Heading
       *[select] Copy zotero://select Link to Heading
    }
# The same, greyed out: a read-only note cannot take the heading's anchor.
weavero-menu-note-heading-link-readonly =
    .label = { $kind ->
        [open] Copy zotero://note Link to Heading
       *[select] Copy zotero://select Link to Heading
    }
    .tooltiptext = This note is read-only, and the heading has no link anchor yet.
# The note outline's context menu. $shut: yes when the entry is collapsed.
weavero-menu-outline-toggle =
    .label = { $shut ->
        [yes] Expand
       *[no] Collapse
    }
weavero-menu-outline-expand-all =
    .label = Expand All
weavero-menu-outline-collapse-all =
    .label = Collapse All

# The last line of a row's hover card (Backlinks, Item Links, Related, the
# relations popup): the gestures that open the row (open-where.ts). "Beside":
# next to the tab the row is in (the other side of a split view, or a new
# one). $platform: mac or other.
weavero-open-card-foot = Click to open · { $platform ->
        [mac] ⌘-click
       *[other] Ctrl+click
    }: beside · Shift+click: new window · Middle-click: background tab (a note: in front) · Right-click for more
# The same for a Related row, whose click selects the item in the library.
weavero-open-card-foot-library = Click: open in library · { $platform ->
        [mac] ⌘-click
       *[other] Ctrl+click
    }: beside · Shift+click: new window · Middle-click: background tab (a note: in front)

# A link's right-click menu in a note (note-editor.ts).
weavero-menu-notelink-open-split =
    .label = Open Link in Split View
weavero-menu-notelink-copy =
    .label = Copy Link
weavero-menu-notelink-edit =
    .label = Edit Link…
weavero-menu-notelink-unlink =
    .label = Unlink

# A reference's right-click menu in the Backlinks and Item Links sections
# (backlinks.ts, links.ts); "Show in Library" is Zotero's own string.
weavero-menu-ref-copy-link =
    .label = Copy Link
weavero-menu-ref-show-in-source =
    .label = Show in Source
# Relates the two items in Zotero (both directions).
weavero-menu-ref-add-related =
    .label = Add as Related

# References in your library (refs.ts): the row buttons' tooltips (Zotero's
# citation popup, the References and Cited by rows), and the reference menu's
# entry that opens the copy in another library ($library: its name). "Show in
# Library" is Zotero's own.
weavero-refs-act-tab =
    .title = Open in a new tab
weavero-refs-act-window =
    .title = Open in a new window
weavero-refs-act-split =
    .title = Open in split view
# New Tab / Split View greyed: Zotero is set to open this kind of file in another
# application (Settings > General > Reader, "Open PDFs using"); a tab cannot show it.
weavero-refs-act-external =
    .title = Zotero opens this file in another application (Settings → General → Reader)
weavero-refs-act-library =
    .title = Show in library
weavero-refs-act-viewer =
    .title = Open in external viewer
weavero-refs-act-online =
    .title = View online
weavero-refs-act-more =
    .title = More
# The open buttons (New Tab, Split View, New Window) while the document they open is
# open already (open-state.ts): the click reaches it instead of opening a copy, and
# the tooltip says where. $title: the open tab's title, cut at 60 characters;
# $window: the window's name, as the tab group editor names it.
weavero-open-go-tab = Go to the open tab “{ $title }”
weavero-open-go-tab-in = Go to the open tab “{ $title }” in { $window }
# Zotero 10: the document is open in a reader window of its own.
weavero-open-go-reader-window = Go to its reader window, { $window }
# Split View when the document is the other side of this paper's split.
weavero-open-beside-go = Shown beside this paper: go to “{ $title }”
# Split View when the document is open in another tab of this window: the click
# moves that tab beside this paper.
weavero-open-split-move = Move the open tab “{ $title }” beside this paper
# A second line when the document is open in other windows too ($places: their
# names, joined as a list, "this window" among them).
weavero-open-also = Also open in { $places }
weavero-open-this-window = this window
# The ⋯ menu's Show in Library when the copy it shows is in another library
# than the citing paper's ($library: that library's name).
weavero-menu-refs-show-in =
    .label = Show in { $library }
# The same, when that library is the one of the paper being read (MJT 2026-12-18 16:54).
weavero-menu-refs-show-in-current =
    .label = Show in { $library } (this paper's library)
# A dot -- a reference that is an item of yours -- on every surface: beside an
# entry in the PDF, on a popup row, on a References row (one tooltip, MJT
# 2026-11-20). $pdf: yes when the item has a PDF or EPUB, $file naming which
# (epub when an EPUB is what it has, else pdf); $where: here when a copy is
# in the citing paper's own library, other when every copy is in other
# libraries -- the dot then carries the badge of the library its best copy
# is in; $library: with here, that library; with other, every library
# holding a copy, as a list; $others: 0 (the list names them). A click opens
# the menu below.
weavero-refs-bibmark =
    .title = { $where ->
        [other] { $others ->
            [0] Only in { $library }
            [1] Only in { $library } and one other library
           *[other] Only in { $library } and { $others } other libraries
        }
       *[here] In your libraries ({ $library })
    }, { $pdf ->
        [yes] { $file ->
            [epub] with an EPUB
           *[pdf] with a PDF
        }.{ "\u000A" }Click for its details and where to open it.
       *[no] without a PDF.{ "\u000A" }Click for its details.
    }
# The reference menu's rows of the cited item's own attachments, or of its notes:
# past eight, the first seven, then this entry, which shows the others in place
# ($count: how many more rows it shows).
weavero-menu-refs-more =
    .label = Show { $count } More
# The captions over those rows in the menu -- headings, not entries: one over
# the attachments, one over the notes ($count: every row of its section, the
# ones behind Show N More included).
weavero-menu-refs-attachments =
    .label = { $count ->
        [1] Attachment
       *[other] Attachments
    }
weavero-menu-refs-notes =
    .label = { $count ->
        [1] Note
       *[other] Notes
    }
# The tooltip of such a row, greyed out, whose file is not on the disk: Zotero's
# own words (pane.item.attachments.fileNotFound.title).
weavero-refs-att-missing = File Not Found
# The reader's References section: its header ($state: counted once the
# paper's list is read -- $total references, counted as Zotero counts its own
# sections, "0 Tags" -- else none) and its side-navigation tooltip. How many are
# in your libraries is on the filter chips beside it.
weavero-refs-header =
    .label = { $state ->
        [counted] { $total ->
            [0] { $total } References
            [1] { $total } Reference
           *[other] { $total } References
        }
       *[none] References
    }
weavero-refs-sidenav =
    .tooltiptext = References (Weavero)
# The tooltip of the References section's title, in the library's item pane, when the list was read
# from the PDF's full text (no structure cache yet: the PDF never opened in Zotero 11 or 10.0.8): the
# list may be rougher; opened, Zotero reads the PDF's structure and the section shows the precise list.
# "-open": the same on the small "i" after the title, which opens the PDF when it is clicked.
weavero-refs-sec-fulltext = From the PDF’s full text. Open the PDF for the precise list.
weavero-refs-sec-fulltext-open = From the PDF’s full text. Click to open the PDF for the precise list.
weavero-refs-sec-notext = This PDF’s text cannot be read, so its references cannot be listed.
# The References section of an item with a DOI and no PDF to read (modules/refs-online.ts): why there is no list, then a
# press that gets Crossref's ("busy": the same while it is asked), with a tooltip. Then what went wrong ($why: http, an error of
# its server, $status its number; timeout; offline; else no reason given). Then the list is there: its day ($date: 2026-12-23),
# or Crossref lists none, or it does not have the paper; "Ask Again" after it (weavero-citedby-again), its tooltip.
weavero-refs-online-nopdf = This item has no PDF to read its references from.
weavero-refs-online-get = Get the References from Crossref
weavero-refs-online-busy = Asking Crossref…
weavero-refs-online-get-tip = Sends the item’s DOI to Crossref, then the DOIs of its references, for their titles and authors.
weavero-refs-online-failed =
    { $why ->
        [http] Crossref answered with an error (HTTP { $status }).
        [timeout] Crossref did not answer in time.
        [offline] Crossref cannot be reached.
       *[other] Crossref did not answer.
    }
weavero-refs-online-notitles = Crossref did not send the titles that are missing.
weavero-refs-online-unsure = Some DOIs could not be checked and are left out.
weavero-refs-online-kept = From Crossref, { $date }.
weavero-refs-online-none = Crossref lists no references for this paper ({ $date }).
weavero-refs-online-unknown = Crossref does not have this paper ({ $date }).
weavero-refs-online-again-tip = Crossref’s list is kept for 30 days. Click to ask for it again now.
# In a reference's menu, before the pages where the paper cites it, each page a link
# after it: "Cited on pp. 3, 7, 12" ($count: how many pages).
weavero-refs-cited-on = { $count ->
        [1] Cited on p.
       *[other] Cited on pp.
    }
# The tooltip of one of those pages: what a click does. $page: the page's label.
weavero-refs-cited-page = Show p. { $page } in the PDF
# In a reference's card, the column of the places where the paper cites it: its header is
# Zotero's cite icon and the heading below, and this its tooltip (what the column is).
weavero-refs-cites-col =
    .title = Where this paper cites this reference: the places in the text that Zotero links to it
# That column's heading: the words, then how many places the paper cites the reference at
# ($count, every place, also those behind "N more…"). The dot keeps the number from reading
# as a page number ("Cited on 7").
weavero-refs-cites-col-head = Cited on · { $count }
# One place in that column: its page; $n counts the places on that page so far, 2 for the
# second one there ("p. 790 (2)"). $page: the page's label.
weavero-refs-cites-col-place = { $n ->
        [1] p. { $page }
       *[other] p. { $page } ({ $n })
    }
# The last line of the column (and of the "Cited on p." line) when it lists only the first places: a submenu of the others. $count, how many more.
weavero-refs-cites-col-more = { $count } more…
# One place in "N more…"'s submenu: $place, its page ("p. 790 (2)"); $sentence, its sentence around the citation.
weavero-refs-cites-more-place = { $place } · { $sentence }
# The grey ring -- a reference in none of your libraries -- on every surface,
# and the globe on a row, which does the same: ONE tooltip (weavero-refs-web-tip;
# $how: link when the entry has a link of its own -- a DOI or a URL it writes,
# the PDF's link on it -- which opens as it is, $url naming it; lookup when
# Crossref is asked first, then Google Scholar searched: nothing goes online on
# a hover).
weavero-refs-web-tip =
    .title = { $how ->
        [link] Not found in your libraries.{ "\u000A" }Click to open in your browser: { $url }
       *[lookup] Not found in your libraries.{ "\u000A" }Click to look it up online (Crossref, else a Google Scholar search).
    }
# The item pane's Cited by section (cited-by.ts): its header ($state: counted
# when $count is the total, your libraries' papers and OpenAlex's together,
# counted as Zotero counts its sections and as "20 References", or OpenAlex's own
# count while its list is not read to its end; else none)
# and its side-navigation tooltip.
weavero-citedby-header =
    .label = { $state ->
        [counted] { $count ->
            [0] { $count } Citing Papers
            [1] { $count } Citing Paper
           *[other] { $count } Citing Papers
        }
       *[none] Cited by
    }
# The tooltip of that title, and of the small "i" after it, while $count is OpenAlex's own count and the list holds
# fewer papers ($listed): OpenAlex's list is not read to its end.
weavero-citedby-part = OpenAlex’s count: { $count }. Loaded in this list: { $listed }.
weavero-citedby-sidenav =
    .tooltiptext = Cited by (Weavero)
# A row's tooltip: the citing paper's title ($title), then what a click does.
weavero-citedby-row = { $title }
    Click to open this paper at its reference to the item.
# Added to the tooltip of a Cited by row's mark (its first line says where the paper is):
# the paper may cite another item.
weavero-citedby-uncertain = Several items in your libraries could be the one this paper cites. Choose it from the reference, in the paper.
# Under the rows while the index is being built in the background: how many
# of your PDFs it has read so far ($done of $total).
weavero-citedby-building = Still reading your PDFs’ reference lists: { $done } of { $total }…
# The row under the first rows of the Cited by section when more papers cite the
# item: shows the next ones ($count of them, at most a hundred at a time).
weavero-citedby-more = Show { $count } more
# The same when some of the rows not shown yet are in your libraries: $left, how many are not shown, $mine, how many of
# them are in your libraries.
weavero-citedby-more-yours = Show { $count } more ({ $left } left, { $mine } in your libraries)
# OpenAlex's line under the citing papers. Before OpenAlex was asked (the section open and in view asks by
# itself; only the paper's DOI is sent); while it is asked; then, while OpenAlex has more papers than were
# read, the next ones ($count of them, 200 at most).
weavero-citedby-online-find = Show the citing papers found only online
weavero-citedby-online-busy = Looking for citing papers on OpenAlex…
weavero-citedby-online-next = Get the next { $count } from OpenAlex
# The last line under the citing papers, your own and OpenAlex's in one list, short enough for one line of a narrow pane:
# where the others come from ($source: OpenAlex, or "OpenAlex (off)" when it is turned off in Settings) and the day it answered ($date:
# 2026-12-02); "part": while only the first $read of the $count papers OpenAlex lists are read. Then a link that asks
# again ("asking": the same link while it is asked) and its tooltip. An answer is kept for 30 days.
weavero-citedby-kept = From { $source }, { $date }.
weavero-citedby-kept-part = From { $source }, { $date }: { $read } of { $count }.
weavero-citedby-again = Ask Again
weavero-citedby-asking = Asking…
weavero-citedby-again-tip = OpenAlex’s answer is kept for 30 days. Click to ask for it again now.
# The filter by source of Citing Papers (the funnel at the end of the search line): the name of the first source,
# beside "OpenAlex"; the tooltips of the two sources; the last line of a row's tooltip ($sources: their names,
# $count: how many, one or two).
weavero-citedby-source-pdf = Your PDFs’ reference lists
weavero-citedby-source-tip =
    { $source ->
        [pdf] Papers whose reference list, read in a PDF of your libraries, has this item
       *[openalex] Papers that OpenAlex lists as citing this item
    }
weavero-citedby-sources =
    { $count ->
        [1] Source: { $sources }
       *[other] Sources: { $sources }
    }
# The paper has no DOI: the tooltip of the section's title, and of the small "i" after it. Above the last
# line: OpenAlex did not answer ($why: http, an error of its server, $status its number; timeout; offline; else
# no reason given).
weavero-citedby-online-nodoi = No DOI, so not compared with OpenAlex.
weavero-citedby-online-failed =
    { $why ->
        [http] OpenAlex answered with an error (HTTP { $status }).
        [timeout] OpenAlex did not answer in time.
        [offline] OpenAlex cannot be reached.
       *[other] OpenAlex did not answer.
    }
# OpenAlex gives 10,000 papers of a list to those without a key of their own ($read, of $count).
weavero-citedby-online-capped = OpenAlex gives only the first { $read } of these { $count } citing papers without a key.
# In the last line's place, before "Ask Again", when OpenAlex adds no paper: it does not have this one; it lists no
# citing paper, or only papers of your libraries ($date: that day).
weavero-citedby-online-unknown = OpenAlex does not have this paper ({ $date }).
weavero-citedby-online-zero = OpenAlex lists no citing paper ({ $date }).
weavero-citedby-online-allyours = Every citing paper on OpenAlex is in your libraries ({ $date }).
# The online line when OpenAlex answers "too many requests" (its free daily limit, or busy): a click
# asks again.
weavero-citedby-online-limit = OpenAlex is busy or at its daily limit. Try again later.
# The header's tooltip, under OpenAlex's count ("Cited 3 times (OpenAlex, 2026-11-26)"), when
# OpenAlex's list of citing works gives fewer of them ($listed) than its count ($cited): its index
# has not caught up yet.
weavero-citedby-oa-lag = OpenAlex lists { $listed } of these { $cited } citing papers for now: its list lags behind its count.
# The same tooltip when OpenAlex's list today gives more works ($listed) than the count shown.
weavero-citedby-oa-more =
    { $listed ->
        [0] OpenAlex lists no citing paper today.
        [one] OpenAlex lists one citing paper today.
       *[other] OpenAlex lists { $listed } citing papers today.
    }
# After a citing paper's title, muted: the libraries of its other copies -- the
# same paper in another library, shown once ($libraries: their names, as the
# References card lists them).
weavero-citedby-also = also in { $libraries }
weavero-citedby-also-label = Also in
# The long item-pane lists' filter (list-filter.ts, citations M4): buttons in the
# References and Cited by headers -- Zotero's own header-button slot -- each with
# its tooltip: the magnifier opens the search line; the funnel, the line of filter
# chips (hidden since lfsort.1, list-filter.ts WV_LF_FILTERS_UI).
weavero-lf-toggle =
    .tooltiptext = Search
weavero-lf-filter-toggle =
    .tooltiptext = Sort and filter
# The search line's field: what it searches ($kind: references, citedBy, or
# another list; $count: its rows).
weavero-lf-placeholder =
    .placeholder = { $kind ->
        [references] { $count ->
            [1] Search { $count } reference…
           *[other] Search { $count } references…
        }
        [citedBy] { $count ->
            [1] Search { $count } paper…
           *[other] Search { $count } papers…
        }
       *[other] Search { $count } rows…
    }
# At the search line's end (or the filter chips' line's, the search line closed)
# while a filter narrows the list: the rows it keeps ($shown) of the list's ($total).
weavero-lf-count = { $shown } of { $total }
# The same place while a long list is being filtered.
weavero-lf-busy = Filtering…
# The tooltip and the name of a long list's funnel: which of its sources to show.
weavero-lf-source-tip = Filter by source
# The sort's dropdown chip in the header (lfsort.1, as the reader's annotation sort
# bar): the field the list is sorted by, short ($field: paper -- the paper's own
# order of its list; year; cited -- how many of your papers cite each one, the
# Cited by index; relevance -- to you, the feeds' Relevance; title; author -- the first
# author; added -- when it was added to Zotero), and its tooltip.
weavero-lf-sort-short = { $field ->
        [paper] Paper
        [year] Year
        [cited] Cited
        [relevance] Relevance
        [title] Title
        [author] Author
       *[added] Added
    }
weavero-lf-sort-button =
    .title = Sort order
# The chip's menu: its heading, then the fields ($field as above).
weavero-lf-sort-heading =
    .label = Sort by
weavero-lf-sort =
    .label = { $field ->
        [paper] Order in the paper
        [year] Year
        [cited] Cited in your libraries
        [relevance] Relevance
        [title] Title
        [author] First author
       *[added] Date added
    }
# The direction chip beside it (↑ or ↓): its tooltip's first line, the order shown
# ($order: newest, oldest -- by year or date added; most, least -- by times cited;
# morerel, lessrel -- by relevance;
# az, za -- by title or first author); the second is
# weavero-rpanel-ann-sort-direction.
weavero-lf-sort-dir =
    .title = { $order ->
        [newest] Newest first
        [oldest] Oldest first
        [most] Most cited first
        [least] Least cited first
        [morerel] Most relevant first
        [lessrel] Least relevant first
        [az] A to Z
       *[za] Z to A
    }
# Sorted by relevance: said in the chip's tooltip and in the menu entry's -- while the scores are computed; when
# OpenAlex has more papers than the list has loaded ($listed of $count); when some papers' abstracts were not asked
# for ($count; $again: yes when “Ask Again”, weavero-citedby-again, is there to get them) -- and the last line of a
# row's tooltip ($score, 0 to 99, the Relevance column's of the feeds).
weavero-lf-relevance-busy = Computing the relevance of each paper…
weavero-lf-relevance-failed = The relevance could not be computed. Choose “Relevance” again to retry.
weavero-lf-relevance-part = Sorts only the papers loaded here: { $listed } of { $count }.
weavero-lf-relevance-title = { $count ->
        [1] { $count } paper is scored without its abstract.
       *[other] { $count } papers are scored without their abstracts.
    }{ $again ->
        [yes] { " " }“Ask Again” gets what is missing.
       *[no] { "" }
    }
weavero-lf-relevance-row = Relevance: { $score }
# A filter chip ($chip: since -- from $year on, a year; pdf -- with a PDF; in, out
# -- a reference in your libraries or not). The type chips use Zotero's own names.
weavero-lf-chip = { $chip ->
        [since] Since { $year }
        [pdf] Has PDF
        [in] In your libraries
       *[out] Not found in your libraries
    }
# A chip's tooltip ($on: yes while the chip is on).
weavero-lf-chip-tip =
    .title = { $on ->
        [yes] Click to show every row again
       *[no] Click to show only these
    }
# In the list when no row matches the filter ($kind as for the field).
weavero-lf-none = { $kind ->
        [references] No references match the filter.
        [citedBy] No papers match the filter.
       *[other] Nothing matches the filter.
    }
# The References section's filter chips' tooltips (refs.ts _wvRefsSecChips): what a
# chip counts, then weavero-scope-toggle-hint's line.
weavero-refs-chip =
    .title = { $kind ->
        [pdf] In your libraries, with a PDF or EPUB: { $count }
        [nopdf] In your libraries, without a PDF: { $count }
        [away] Only in another library than this paper's: { $count }
       *[web] Not found in your libraries: { $count }
    }
# Open in Browser (weavero-refs-web-tip above): the globe's tooltip while it
# looks the reference up, and the entry of the row's right-click menu.
weavero-refs-act-web-busy =
    .title = Looking up the reference online…
weavero-menu-refs-web =
    .label = Open in Browser
# The grey ring in the PDF's margin -- a reference in none of your libraries -- whose
# click opens its card (MJT 2026-12-03): its tooltip. $places: yes when the paper's
# places citing it are known (the card lists them), no when none is.
weavero-refs-ring-tip =
    .title = { $places ->
        [yes] Not found in your libraries.{ "\u000A" }Click to see where it is cited.
       *[no] Not found in your libraries.{ "\u000A" }Click for details.
    }
# The grey ring's card: the line under the reference, muted, as "In My Library" is under a work you have.
weavero-refs-card-notlib = Not found in your libraries
# Where the card's Open in Browser leads, muted at the entry's end, when the reference has
# no link of its own (with one, its address is shown instead).
weavero-menu-refs-web-lookup = searches Crossref, then Google Scholar
# Search In (lib/search-in-menu.ts): a submenu of Chinese sites, only for a reference or a paper whose title is
# Chinese and for a researcher in China or with a name in Chinese. An entry opens the site's own search in the browser.
# $site: CNKI (知网), Wanfang (万方), VIP (维普), Baidu Scholar (百度学术) -- the names the sites give themselves.
weavero-menu-search-in =
    .label = Search In
weavero-search-in-site = { $site ->
        [cnki] CNKI
        [wanfang] Wanfang
        [vip] VIP
       *[baidu] Baidu Scholar
    }
# Go to the Reference in “…” (refs.ts _wvRefsGoToItem): a References or Cited by row's menu on the
# library's item pane, where a click only selects the row (MJT 2026-12-20, "Click selects"); it opens the
# paper's PDF at the reference. $paper: the title of the paper whose PDF opens, cut with "…".
weavero-menu-refs-goto =
    .label = Go to the Reference in “{ $paper }”
# Report a Problem with This Reference… (DEC-43): the last entry of a reference's menu, a Cited by
# row's menu and the reader's right-click menu on a citation; its tooltip. It opens GitHub's issue
# form for references on GitHub, in the browser, with these fields filled in; nothing is public until
# the user submits it there.
weavero-menu-refs-report =
    .label = Report a Problem with This Reference…
weavero-refs-report-tip =
    .title = Opens a GitHub form in your browser with this reference, the citing paper and your Zotero and Weavero versions filled in. You can change or delete anything before you submit it.
# The reference card at the top of a reference's menu: "et al." after the
# first three authors, the library the copy is in ($where and $library as for
# weavero-refs-mark), the abstract's toggle, and the graphical abstract's
# tooltip ($title: the image attachment's title).
weavero-refs-card-et-al = et al.
weavero-refs-card-library = { $where ->
        [other] Only in { $library }
       *[here] In { $library }
    }
# The card's library line when more than two libraries hold the reference: one named
# ($library: the citing paper's library when it holds a copy, else the copy shown) and a
# button ($others: weavero-refs-card-library-others) that drops the other libraries down.
weavero-refs-card-library-more = { $where ->
        [other] Only in { $library } and { $others }
       *[here] In { $library } and { $others }
    }
# The button in that line ($count: 2 or more), and the tooltip of the library button's "+N"
# part ($count: 1 or more; review of card138, F3: "1 other libraries").
weavero-refs-card-library-others = { $count ->
        [1] { $count } other library
       *[other] { $count } other libraries
    }
# The library button's second part, with several libraries (DEC-55): how many more.
weavero-refs-card-libs-more = +{ $count }
# The heading of that part's menu of the libraries.
weavero-refs-card-libs-caption =
    .label = Show in Library
# In that menu, after the name of the library of the paper being read, muted.
weavero-refs-card-libs-current = this library
# A library's name in a sentence that lists several ($name), in the quotes
# Zotero puts around a name ("remove “%S” from this computer"), so
# "My Library and Dome Over" does not read as one name.
weavero-refs-libname = “{ $name }”
# A reference that several works of your libraries fit about equally (refkeys.1,
# 2026-11-24): its mark -- the dot inside a dashed ring -- adds this line to its
# tooltip after the first one, on every surface, then one line per work
# (weavero-refs-uncertain-item). The row, its buttons and its menu take the
# first work.
weavero-refs-uncertain = Several items in your libraries could be this reference; Weavero shows the first:
# One of those works on a line of its own: $title, $type (Zotero's name of its
# item type: "Journal Article", "Preprint"), $year -- none when it has no date.
weavero-refs-uncertain-item = { $year ->
        [none] “{ $title }” ({ $type })
       *[other] “{ $title }” ({ $type }, { $year })
    }
# The reference card when several items of the libraries fit the reference (never 1): what to do,
# over a row for each with the button "Use This Item". $count: how many.
weavero-refs-choice-hint = { $count ->
        [1] { $count } possible item in your libraries – choose the one this reference names
       *[other] { $count } possible items in your libraries – choose the one this reference names
    }
# The same place once the user chose one of them and clicked "Change".
weavero-refs-choice-hint-change = Chosen by you – choose another item, or let Weavero decide
weavero-refs-choice-use =
    .label = Use This Item
# Over the card's buttons, then the link "Change".
weavero-refs-choice-by-you = Chosen by you
# The tooltip of "Chosen by you": the choice is not synced.
weavero-refs-choice-by-you-tip = Chosen by you on this computer. On another computer, the possible items show again.
# Message: the choice is shown but its file could not be written.
weavero-refs-choice-not-saved = Your choice could not be saved to disk. It holds until you close Zotero.
weavero-refs-choice-change =
    .label = Change
# Forgets the choice.
weavero-refs-choice-decide =
    .label = Let Weavero Decide
# The chosen item's row, where the others have "Use This Item".
weavero-refs-choice-chosen = ✓ Chosen
# Over the items that came to the libraries after the choice. $count: how many.
weavero-refs-choice-more = { $count ->
        [1] { $count } more possible item
       *[other] { $count } more possible items
    }
weavero-refs-card-more = More
weavero-refs-card-less = Less
weavero-refs-card-image =
    .title = { $title }: click to open

# Opens a document, from a bookmark or from a related item's menu. $type:
# pdf, epub, snapshot, note, or attachment (another kind); $where: tab or
# window.
weavero-menu-open-type-in =
    .label = { $type ->
        [pdf] { $where ->
            [window] Open PDF in New Window
           *[tab] Open PDF in New Tab
        }
        [epub] { $where ->
            [window] Open EPUB in New Window
           *[tab] Open EPUB in New Tab
        }
        [snapshot] { $where ->
            [window] Open Snapshot in New Window
           *[tab] Open Snapshot in New Tab
        }
        [note] { $where ->
            [window] Open Note in New Window
           *[tab] Open Note in New Tab
        }
       *[attachment] { $where ->
            [window] Open Attachment in New Window
           *[tab] Open Attachment in New Tab
        }
    }
# Opens the document an annotation is in, at the annotation. $type: pdf,
# epub, snapshot, or another kind (in the reader).
weavero-menu-open-annotation-in =
    .label = { $type ->
        [pdf] { $where ->
            [window] Open in PDF in New Window
           *[tab] Open in PDF in New Tab
        }
        [epub] { $where ->
            [window] Open in EPUB in New Window
           *[tab] Open in EPUB in New Tab
        }
        [snapshot] { $where ->
            [window] Open in Snapshot in New Window
           *[tab] Open in Snapshot in New Tab
        }
        [note] { $where ->
            [window] Open in Note in New Window
           *[tab] Open in Note in New Tab
        }
       *[other] { $where ->
            [window] Open in Reader in New Window
           *[tab] Open in Reader in New Tab
        }
    }

# A related item's right-click menu (relation rows and popups; annotation.ts).
weavero-menu-related-show-file =
    .label = Show File
weavero-menu-related-copy-select-link =
    .label = Copy zotero://select Link
# $target: as in weavero-menu-copy-as-open-links-separate.
weavero-menu-related-copy-open-link =
    .label = { $target ->
        [external] Copy zotero://open Link (external app)
        [note] Copy zotero://note Link
       *[open] Copy zotero://open Link
    }
weavero-menu-related-add-related =
    .label = Add Related…
# Removes the relation between this item and the one the menu came from.
weavero-menu-related-remove-relation =
    .label = Remove Relation

# Bookmarks (bookmarks.ts): the toolbar dropdown's menus, a bookmark's and a
# folder's right-click menu, the collections pane's entry.
weavero-menu-bm-pick-item =
    .label = Pick item from library…
weavero-menu-bm-add-link =
    .label = Add Link…
weavero-menu-bm-add-bookmark =
    .label = Add Bookmark
weavero-menu-bm-sort-manual =
    .label = Manual order
weavero-menu-bm-sort-name =
    .label = Name
weavero-menu-bm-sort-date =
    .label = Date added
weavero-menu-bm-sort-ascending =
    .label = Ascending
weavero-menu-bm-sort-descending =
    .label = Descending
weavero-menu-bm-edit =
    .label = Edit Bookmark…
weavero-menu-bm-reset-name =
    .label = Reset to Default Name
weavero-menu-bm-delete =
    .label = Delete Bookmark
weavero-menu-bm-new-folder =
    .label = New Folder…
weavero-menu-bm-rename-folder =
    .label = Rename Folder…
weavero-menu-bm-new-subfolder =
    .label = New Subfolder…
weavero-menu-bm-delete-folder =
    .label = Delete Folder
# $what: collection, library or session (the right-clicked row); $bookmarked: yes
# when it is bookmarked already.
weavero-menu-bm-collection =
    .label = { $what ->
        [library] { $bookmarked ->
            [yes] Remove Library Bookmark
           *[no] Bookmark Library
        }
        [session] { $bookmarked ->
            [yes] Remove Session Bookmark
           *[no] Bookmark Session
        }
       *[collection] { $bookmarked ->
            [yes] Remove Collection Bookmark
           *[no] Bookmark Collection
        }
    }
# The bookmarks' "+" menu and "Add Bookmark" submenu: the entry whose
# submenu lists the tab sessions to bookmark (session-bookmarks.ts).
weavero-menu-bm-bookmark-session =
    .label = Bookmark Session
# In that submenu, with no active session: the open tabs, saved as a new
# session, then bookmarked.
weavero-menu-bm-session-current =
    .label = Current Session

# The items list's entry on a child attachment or note (attachments.ts): the
# one a parent opens by default. $marked: yes when this child is it already;
# $glyph: the marker's emoji and a space (the same mark the items list
# shows), or nothing.
weavero-menu-items-default-attachment =
    .label = { $marked ->
        [yes] { $glyph }Clear Default Attachment
       *[no] { $glyph }Set as Default Attachment
    }

# The marks on the rows of the item pane's Attachments and Notes sections
# (attachments.ts), the items list's own: the chosen default (the tag's ▶️)
# and Zotero's automatic choice (the dimmed ▷), shown as tooltips.
weavero-defatt-mark-pick =
    .title = Default attachment: opens on double-click
weavero-defatt-mark-auto =
    .title = Automatic choice: what Zotero opens when no default is set

# An item-pane section's own right-click menu (pane-scope.ts): the section's
# filter (Tags, Related, Backlinks, Item Links) back to the Settings' choice.
weavero-menu-section-reset-filters =
    .label = Reset Filters to Default

# A reader or note window's tab menu (reader.ts): Weavero's entries; the
# rest are Zotero's own strings.
# $count: the selected tabs.
weavero-menu-tab-add-to-group =
    .label = { $count ->
        [0] Add Tab to Group
        [1] Add Tab to Group
       *[other] Add { $count } Tabs to Group
    }
# Opens the document's child notes as tabs in this window.
weavero-menu-tab-open-notes =
    .label = Open Notes
weavero-menu-tab-move-to-main-window =
    .label = Move to Main Window
# A tab group's row when the group has no name (Add Tab to Group).
weavero-menu-group-unnamed-add =
    .label = Unnamed group
# Shown at the right of a closed (saved) group's row.
weavero-menu-group-saved-hint = saved

# The reader window's Edit menu, when the main window's own entries are not
# there to copy their labels from.
weavero-menu-reader-copy-citation =
    .label = Copy Citation
weavero-menu-reader-copy-bibliography =
    .label = Copy Bibliography

# The ☰ menu of a window with Weavero's title bar (reader.ts): its first
# three entries, before the window's own menus.
weavero-menu-hamburger-new-tab =
    .label = New Tab

# The reader's view context menu: adding to Weavero's outline and bookmarks
# (reader-panels.ts _wvReaderViewContextMenu). $scope: library when the
# Bookmarks pane shows the library's bookmarks, else document.
weavero-menu-reader-add-selection-outline =
    .label = Add Selected Text to Outline
weavero-menu-reader-add-selection-bookmarks =
    .label = Add Selected Text to Bookmarks
weavero-menu-reader-add-position-bookmarks =
    .label = { $scope ->
        [library] Add This Position to Library Bookmarks
       *[document] Add This Position to Bookmarks
    }
weavero-menu-reader-add-page-bookmarks =
    .label = { $scope ->
        [library] Add This Page to Library Bookmarks
       *[document] Add This Page to Bookmarks
    }
# Opens a title prompt, hence the ellipsis.
weavero-menu-reader-add-position-outline =
    .label = Add This Position to Outline…
# Where on the page the bookmark goes; $page: the page's label.
weavero-menu-reader-page-anchor =
    .label = { $anchor ->
        [bottom] Bottom of page { $page }
       *[top] Top of page { $page }
    }

# The reader sidebar's own menus (reader-panels.ts): an outline entry's and a
# bookmark's right-click menus, the panes' + and sort menus.
weavero-menu-ctx-open =
    .label = Open
weavero-menu-ctx-open-new-window =
    .label = Open in New Window
weavero-menu-ctx-rename =
    .label = Rename…
weavero-menu-ctx-delete =
    .label = Delete
# Starts a handle-drag edit of the text the entry points at.
weavero-menu-ctx-edit-region =
    .label = Edit Region…
# Adds an entry at text the user selects next, or at a spot the user clicks.
weavero-menu-ctx-select-text =
    .label = Select text…
weavero-menu-ctx-pin-spot =
    .label = Pin a spot…
weavero-menu-bm-sort-location =
    .label = Location
# An outline entry: finding its text again, the title's spacing, its kind.
weavero-menu-outline-redetect-region =
    .label = Re-detect Region from Title
weavero-menu-outline-fix-spacing =
    .label = Fix Spacing
weavero-menu-outline-spacing-correct =
    .label = Spacing is Correct
# A page entry (top or bottom of a page): opens the page and place prompt.
weavero-menu-outline-edit-position-pages =
    .label = Edit Position…
# A pinned entry: shows its pin, to drag.
weavero-menu-outline-edit-position =
    .label = Edit Position
weavero-menu-outline-reset-original =
    .label = Reset to Original Name and Region
weavero-menu-outline-not-box =
    .label = Not a Box (Section)
weavero-menu-outline-mark-box =
    .label = Mark as Box / Sidebar
weavero-menu-outline-delete-entries =
    .label = Delete { $count } Entries
# Writes a new PDF file that holds the outline shown (issue #71).
weavero-menu-outline-export-pdf =
    .label = Export PDF with Outline…
# Deletes the whole outline Weavero keeps for this document.
weavero-menu-outline-delete-weavero =
    .label = Delete Edited Outline…
# The outline-extraction evaluation menu (a development tool). $verdict:
# none, good, bad or scan.
weavero-menu-oe-verdict =
    .label = { $verdict ->
        [good] Extraction Good
        [bad] Extraction Bad
        [scan] Scan (No Text Layer)
       *[none] Not Marked
    }

# A bookmark's right-click menu in the reader: the selected text bookmarks
# into the outline ($count: how many); a bookmark made in another document
# shows that document's item.
weavero-menu-bm-copy-to-outline =
    .label = { $count ->
        [0] Copy to Outline
        [1] Copy to Outline
       *[other] Copy { $count } to Outline
    }
weavero-menu-bm-show-parent =
    .label = Show Parent in Library

# Maximize across monitors (max-span.ts): the right-click menu of a window's
# maximize button, one entry per run of monitors side by side. $first,
# $second, $last: the monitors' names (weavero-maxspan-monitor); $mixed: yes
# when they use different display scales, which the tooltip then says.
weavero-menu-maxspan-pair =
    .label = Maximize to { $first } + { $second }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
# Every monitor, three or more. $count: how many.
weavero-menu-maxspan-all =
    .label = { $count ->
        [3] Maximize to All Three
       *[other] Maximize to All { $count } Monitors
    }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
# Three monitors or more of a longer row, from $first to $last.
weavero-menu-maxspan-range =
    .label = Maximize to { $first } through { $last }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
# A monitor's name in those entries, by its place: two or three in a row are
# Left, Middle, Right; in a column Top, Middle, Bottom; any other layout is
# numbered from left to right (top to bottom in a column). $number: its number.
weavero-maxspan-monitor = { $position ->
        [left] Left
        [middle] Middle
        [right] Right
        [top] Top
        [bottom] Bottom
       *[number] Monitor { $number }
    }
weavero-maxspan-tip = The window fills these monitors, leaving the taskbar free. Restore, or a double-click on the title bar, puts it back.
weavero-maxspan-tip-mixed = The window fills these monitors, leaving the taskbar free. Restore, or a double-click on the title bar, puts it back. These monitors use different display scales: the window is drawn at the scale of one of them.

# ---- Shared words (all interface text into Fluent, 2026-11-19) -----------
# The few words several surfaces use with exactly the same meaning. A word
# whose sense depends on where it sits (Clear, Reset, Remove...) gets a
# message of its own surface instead.
weavero-common-cancel = Cancel
weavero-common-save = Save
weavero-common-close = Close
weavero-common-done = Done
weavero-common-loading = Loading…
# A title-less item, note or document in a list.
weavero-common-untitled = (untitled)
weavero-common-clear-search = Clear search
weavero-common-alt-click-exclude = Alt+Click to Exclude
# Modifier keys in a shortcut Weavero spells out itself ("Ctrl+Shift+F").
# macOS shows its symbols (⌘ ⇧ ⌥ ⌃), which stay as they are.
weavero-key-ctrl = Ctrl
weavero-key-shift = Shift
weavero-key-alt = Alt
weavero-key-win = Win

# =========================================================================
# Interface text moved from the code (2026-11-19): every word Weavero
# writes into a tooltip, a pane, a popup, a hover card, a prompt or a status
# line, by surface. The code reads these through lib/l10n.ts wvStr, which
# writes the text synchronously (no data-l10n-id on HTML elements: Fluent
# would replace their children and drop attributes the message lacks).
# =========================================================================

# ---- Backlinks and Item Links (backlinks.ts, links.ts) ----
# A reference is a Zotero link (a zotero:// address written in a note or an
# annotation's comment) or a note citation (a citation, or an annotation,
# that Zotero's note editor puts into a note). "Item Links" and "Backlinks"
# are the item pane sections' names (weavero-links-header,
# weavero-backlinks-header).

# The tooltip of a reference button or badge: an annotation's Item Links or
# Backlinks button (reader sidebar, annotation popup, item pane), an
# attachment row's backlinks badge. $kind: links or backlinks; $count: how
# many references.
weavero-bl-ref-title = { $kind ->
        [links] { $count ->
            [1] { $count } Item Link
           *[other] { $count } Item Links
        }
       *[backlinks] { $count ->
            [1] { $count } Backlink
           *[other] { $count } Backlinks
        }
    }
# The tooltip of the U-turn mark on a row whose link starts and ends inside
# the same item. $title: that item's title.
weavero-bl-internal-tip = Internal link: both ends are in “{ $title }”
# A page in a row, a chip or a hover card ("p. 12"). $page: the page's
# label as the document numbers it.
weavero-bl-page = p. { $page }
# Where inside a note a Better Notes link points, shown after the note: a
# line, a section by its name (written "#Name", as Better Notes shows it),
# or a heading. $at: line, section or heading; $value: the line number or
# the section's name.
weavero-bl-note-pos = { $at ->
        [line] line { $value }
        [section] #{ $value }
       *[heading] heading
    }
# An attachment's kind, where it has no title and in a chip ("→ PDF p. 5").
# PDF and EPUB are file formats. $kind: pdf, epub, snapshot, file or
# attachment (any other kind).
weavero-bl-att-kind = { $kind ->
        [pdf] PDF
        [epub] EPUB
        [snapshot] snapshot
        [file] file
       *[attachment] attachment
    }
# A row's label in a count popup: what the reference is. $ref: citation (a
# citation in a note), quote (an annotation added to a note) or link (a
# Zotero link); $paged: yes when a page follows; $page: the page's label;
# $file: the annotation's file title in parentheses, with a space before it
# (" (Full Text PDF)"), or nothing.
weavero-bl-row-label = { $ref ->
        [citation] { $paged ->
            [yes] Note citation p. { $page }
           *[no] Note citation
        }
        [quote] { $paged ->
            [yes] Note citation, annotation p. { $page }{ $file }
           *[no] Note citation, annotation{ $file }
        }
       *[link] Zotero link
    }
# The two kinds of reference, as a hover card names them before what the
# reference does ("Zotero link — Open at page 5"). $kind: cite or zotero.
# "Include Zotero Links" is Zotero's own export option, hence the name.
weavero-bl-kind = { $kind ->
        [cite] Note citation
       *[zotero] Zotero link
    }
# What a Zotero link does, in its hover card after its kind. $action:
# select (selects the item in the library), annotation (opens the document
# at an annotation), page (opens it at page $page) or open.
weavero-bl-action = { $action ->
        [select] Show in library
        [annotation] Open at annotation
        [page] Open at page { $page }
       *[open] Open
    }
# What a Zotero link to a note does. $at: line (Better Notes' line $value),
# section (Better Notes' section named $value), heading (a heading of the
# note, Weavero's own link) or none. Better Notes is another plugin.
weavero-bl-action-open-note = { $at ->
        [line] Open note at line { $value }
        [section] Open note at section { $value }
        [heading] Open note at heading
       *[none] Open note
    }
# What a note citation of an annotation points at, in its hover card.
# $page: the annotation's page (for gone: the page the citation names);
# $cited: another page the citation after it names. $form: page-cited,
# page, cited, gone (the annotation was deleted) or plain.
weavero-bl-action-quote = { $form ->
        [page-cited] annotation p. { $page }, cited p. { $cited }
        [page] annotation p. { $page }
        [cited] annotation, cited p. { $cited }
        [gone] annotation, p. { $page }
       *[plain] annotation
    }
# A chip after a row: where inside its item the reference points ("→ PDF
# p. 5", "→ annotation p. 12", "→ note line 3"). → is an arrow. $to: here
# (a place inside the row's own item, a note: the note position), annotation
# or annotation-page, note or note-pos, attachment or attachment-page;
# $page: a page label; $file: the annotation's file title in parentheses
# with a space before it, or nothing. The note position and the attachment's
# kind are the messages above.
weavero-bl-chip = { $to ->
        [here] → { weavero-bl-note-pos }
        [annotation] → annotation{ $file }
        [annotation-page] → annotation p. { $page }{ $file }
        [note] → note
        [note-pos] → note { weavero-bl-note-pos }
        [attachment-page] → { weavero-bl-att-kind } p. { $page }
       *[attachment] → { weavero-bl-att-kind }
    }
# A reference whose target cannot be found: its row's title and the hover
# card's first line. $why: library (it names a group library that is not in
# this Zotero profile) or item.
weavero-bl-broken = { $why ->
        [library] Library not in this profile
       *[item] Item not found
    }
# The same, explained under the link's address in the hover card.
weavero-bl-broken-why = { $why ->
        [library] The link names a group library that is not in this profile.
       *[item] No item in the library has this key: it was deleted, or the link is wrong.
    }
# A hover card's annotation line begins with Zotero's own "Page" and the
# page label, as the reader's annotation header does; this word stands in
# when Zotero's is unavailable.
weavero-bl-card-page = Page
# A hover card's grey line under an annotation: its comment, cut short.
# $text: the comment.
weavero-bl-card-comment = comment: { $text }
# A hover card's line for a note that has no title.
weavero-bl-card-note = Note

# ---- Hover cards (backlinks.ts) ----
# The headers of a hover card's two columns: a reference's Source (the note
# or annotation it is written in) and Target (what it points at); for a
# Related row, the Item the relation is on and the Related item.
weavero-card-side-source = Source
weavero-card-side-target = Target
weavero-card-side-item = Item
weavero-card-side-related = Related
# A collection link's hover card (links.ts _wvLkCollCardShow): under the
# collection's name, how many items it holds (with "Show Items from
# Subcollections" on, theirs too); then what a click on the link does.
weavero-coll-card-items = { $count ->
        [0] No items
        [1] { $count } item
       *[other] { $count } items
    }
weavero-coll-card-foot = Click to show it in the library

# ---- Annotation comments (annotation.ts) ----
# The tooltip of the icon on an annotation's comment that opens the comment
# in a popup (items list, reader sidebar, item pane).
weavero-ann-comment-popup = Comment popup

# ---- Default attachment (attachments.ts) ----
# A notice in the main window, once, when the picks of another plugin,
# "Default Attachment" by PikaPei (named in the notice: the one exception to DEC-38, MJT 2026-12-10 16:35, as it shows only when that plugin's data is found; "Default Attachment" and "PikaPei" stay untranslated), are found. Its
# title (under the box's label "Weavero", weavero-notice-label), then its
# lines; $count: how many picks it holds.
weavero-defatt-legacy-title = Default attachments found
# When that plugin is installed and running.
weavero-defatt-legacy-running = { $count ->
        [1] The Default Attachment plugin by PikaPei is running and has { $count } default attachment saved in My Library.
       *[other] The Default Attachment plugin by PikaPei is running and has { $count } default attachments saved in My Library.
    }
weavero-defatt-legacy-running-offer = Weavero can do the same, for links and notes too, with a tag of its own.
# When only its saved data is left.
weavero-defatt-legacy-leftover = { $count ->
        [1] Found { $count } default attachment in My Library left over from the Default Attachment plugin by PikaPei, which is not running.
       *[other] Found { $count } default attachments in My Library left over from the Default Attachment plugin by PikaPei, which is not running.
    }
weavero-defatt-legacy-leftover-offer = Weavero can take those over and store each as a tag of its own, or leave them alone.
weavero-defatt-legacy-question = What would you like to do?
# The notice's buttons. The third shows only while that plugin is running.
weavero-defatt-legacy-import = Import into Weavero
weavero-defatt-legacy-skip = Don’t Import
weavero-defatt-legacy-keep = Keep Using the Default Attachment Plugin
# The notice that follows the choice: its title, then its lines.
weavero-defatt-result-title = Default attachments
# After Import. $count: the picks imported; $tag: the tag that marks them
# (an emoji and "wv-defatt", not translated).
weavero-defatt-imported = { $count ->
        [1] Imported { $count } pick as the tag { $tag }.
       *[other] Imported { $count } picks as the tag { $tag }.
    }
weavero-defatt-imported-note = The Default Attachment plugin’s own data was left untouched. How to remove it by hand: https://mjthoraval.github.io/Weavero/features/default-attachment
# After Keep Using the Default Attachment Plugin.
weavero-defatt-other-off = Weavero's default-attachment feature is now off.
weavero-defatt-other-keeps = The Default Attachment plugin keeps working exactly as before; Weavero never changed any of its data.
weavero-defatt-other-back = You can turn Weavero's version back on in Settings → Weavero → Links and Files → Files and Attachments.
# After Don’t Import.
weavero-defatt-skipped = Left the Default Attachment plugin’s data alone.
weavero-defatt-skipped-hint = Set a default any time by right-clicking a child item.

# ---- Split view (tab-split.ts) ----
# The bar between the two sides, spoken by screen readers (a separator the
# user drags, or moves with the arrow keys).
weavero-split-splitter-label = Resize split view tabs
# The ⋯ button in a side's corner footer, which opens the split's menu.
weavero-split-footer-more =
    .title = Split view
    .aria-label = Split view menu
# The picker shown by Add Split View in a tab's menu (as Firefox's): its
# heading, its line, its search box's placeholder, and the line shown when
# no other tab can go beside this one.
weavero-split-picker-title = Add Split View
weavero-split-picker-desc = Choose a tab to show beside this one.
weavero-split-picker-search = Search open tabs
weavero-split-picker-empty = No other open tab.
# A tab's tooltip in the tab bar while it is one side of a split view, as
# Firefox writes it. $label: the tab's own tooltip (its title); $side: left
# or right.
weavero-split-tab-tip = { $side ->
        [left] { $label }, Split view left
       *[right] { $label }, Split view right
    }

# ---- Settings pane, written by its script (prefs/index.ts) ----
# The ▸ arrow before a section's header, spoken by screen readers.
weavero-pref-section-toggle = Collapse or expand this section
# Outline keyboard shortcuts (Extras): the box that records a shortcut. Its
# placeholder when no shortcut is set, and while it waits for the keys.
weavero-pref-outline-key-none = None
weavero-pref-outline-key-press = Press the keys…
# The status line beside the box: while it records, and after.
weavero-pref-outline-key-esc-hint = Esc to cancel
# $keys: the shortcut pressed ("Ctrl+Shift+F"); $owner: the command or
# plugin that already uses it.
weavero-pref-outline-key-taken = { $keys } is already used by { $owner }.
weavero-pref-outline-key-saved = Saved.
weavero-pref-outline-key-removed = Removed.

# ---- misc (index.ts, pane.ts) ----

# The Weavero mark on a message Weavero adds to one of Zotero's own windows
# (a notice box, the Software Update window's lines): the bold label beside
# Weavero's icon -- the add-on's name, not translated -- and the box's name
# for screen readers.
weavero-notice-label = Weavero
weavero-notice-name = Added by Weavero
# The title of a system dialog Weavero shows (it holds no box or icon, its
# title is the mark): the add-on's name, not translated.
weavero-dialog-title = Weavero
# The tooltip of a notice box Weavero shows at the bottom right of the main
# window; a click on the box closes it.
weavero-misc-toast-dismiss = Click to dismiss
# The heading of that notice when a clicked zotero:// link cannot fully
# resolve, under the box's label "Weavero". The lines under it are the
# weavero-misc-link-* messages below.
weavero-misc-link-toast-title = Broken link
# The link names a group library this user is not a member of. $group: the
# group's number (as in zotero.org/groups/<number>).
weavero-misc-link-group-no-access = This link points to a group library you don't have access to (group #{ $group }).
weavero-misc-link-group-unresolved = This link points to a group library that couldn't be resolved.
# $key: the 8-character Zotero key of the collection, saved search, item,
# file or note the link names (e.g. UE4GSKJF).
weavero-misc-link-collection-missing = The linked collection no longer exists (key { $key }).
weavero-misc-link-collection-trashed = The linked collection is in the Trash (key { $key }).
weavero-misc-link-search-missing = The linked saved search no longer exists (key { $key }).
# A link that selects items inside a collection or a saved search: the
# collection or search is gone, the items are selected without it.
weavero-misc-link-scope-collection-missing = The collection in this link no longer exists (key { $key }) — selecting the item(s) without it.
weavero-misc-link-scope-collection-trashed = The collection in this link is in the Trash (key { $key }) — selecting the item(s) without it.
weavero-misc-link-scope-search-missing = The saved search in this link no longer exists (key { $key }) — selecting the item(s) without it.
# A link to several items. $count: how many of them are missing (2 or more
# here); $keys: their keys, separated by commas.
weavero-misc-link-items-missing-all = None of the { $count } linked items exist anymore ({ $keys }).
# A link to one item that is gone. $key: its key.
weavero-misc-link-item-missing = The linked item no longer exists (key { $key }).
# Some of the linked items are gone, the others were selected. $count: how
# many are gone; $total: how many the link names; $keys: the missing keys.
weavero-misc-link-items-missing-some = { $count } of { $total } linked items no longer exist ({ $keys }) — selected the rest.
# $count: how many of the linked items are in the Trash (2 or more); $keys:
# their keys, separated by commas.
weavero-misc-link-items-trashed = { $count } of the linked items are in the Trash ({ $keys }).
weavero-misc-link-item-trashed = The linked item is in the Trash (key { $key }).
weavero-misc-link-file-missing = The file this link points to no longer exists (key { $key }).
weavero-misc-link-file-trashed = The linked file's attachment is in the Trash (key { $key }) — opened anyway.
weavero-misc-link-note-missing = The note this link points to no longer exists (key { $key }).
weavero-misc-link-note-trashed = The linked note is in the Trash (key { $key }) — opened anyway.
# A zotero:// link of a kind Weavero does not open from a note or a
# comment (only select, open and note links). $url: the link.
weavero-misc-link-refused-zotero = This kind of Zotero link isn't opened from a note or a comment: { $url }
# A file:// link to a file on another computer, from a note or a comment:
# never opened. $host: that computer's name.
weavero-misc-link-refused-remote-file = A link to a file on another computer ({ $host }) was not opened.
# With "Allow links to files on other computers" on, the first click on such
# a link asks first: the question's title, its text and its button (the other
# one is Cancel). $host: the computer's name; $target: the full address.
weavero-misc-open-remote-file-title = Open a file on another computer?
weavero-misc-open-remote-file-message = This link reaches another computer, “{ $host }”:

    { $target }

    Opening it connects to that computer. Open it only if you trust where the link came from. Weavero will not ask again for this link.
weavero-misc-open-remote-file-button = Open
# A file:// link to a file on this computer when the system has no
# application for file links (stock Ubuntu, 1.2.3): the first click on such a
# link asks first -- the question's title, its text and its button (the other
# one is Cancel). $target: the file's full path.
weavero-misc-open-local-file-title = Open a file on this computer?
weavero-misc-open-local-file-message = This link opens a file on this computer:

    { $target }

    It will open in the application your computer uses for this type of file. Open it only if you trust where the link came from. Weavero will not ask again for this link.
weavero-misc-open-local-file-button = Open
# "Open without confirmation dialog" is on and the link is not of the user's own
# library: the first click asks -- the question's title; where the link comes
# from ($library: the group's or the feed's name), then the link's whole address
# on a line of its own (added by the code); the application that opens it ($app:
# its name; or, when it has none, $scheme: the kind of link, e.g. "obsidian");
# a last sentence after it, on the same line; and the button (the other one is
# Cancel).
weavero-misc-open-app-link-title = Open a link in another application?
weavero-misc-open-app-link-from-group = This link comes from the group library “{ $library }”:
weavero-misc-open-app-link-from-feed = This link comes from the feed “{ $library }”:
weavero-misc-open-app-link-from-unknown = Weavero can’t tell which library this link comes from:
weavero-misc-open-app-link-readable = Easier to read: { $link }
weavero-misc-open-app-link-with = It will open in { $app }.
weavero-misc-open-app-link-with-default = It will open in the application your computer uses for “{ $scheme }” links.
weavero-misc-open-app-link-trust = Open it only if you trust where the link came from. Weavero will not ask again for this link.
weavero-misc-open-app-link-button = Open
# Such a link not opened (Cancel, or file links switched off), its file not
# found, or the system failing to open it: the toast's text. $name: the
# file's full path.
weavero-misc-link-local-file-not-opened = “{ $name }” was not opened.
weavero-misc-link-local-file-missing = “{ $name }” was not opened: there is no such file on this computer.
weavero-misc-link-local-file-failed = “{ $name }” could not be opened.
# A button of a reference, of a Citing Papers row or of the Researchers pane, pressed after its
# item was erased from the library: the notice's text.
weavero-misc-item-gone = This item is no longer in your libraries.
# A link, a row or a card Weavero did not open, for safety: the toast's title.
weavero-misc-link-refused-title = Link not opened
# A link to a file the system would run (a program, a script, a shortcut,
# or a file marked as executable). $name: the file's name (an attachment) or
# its full path (a file:// link).
weavero-misc-link-refused-runnable = “{ $name }” was not opened: files of this type can run programs on your computer.
# Before a link opens a file Zotero can't show itself: the question's title,
# its text and its button (the other one is Cancel). $name: the file's name.
weavero-misc-open-external-title = Open in another application?
weavero-misc-open-external-message = Zotero can't show “{ $name }”, so it would open in the application your computer uses for this type of file. Open it only if you trust where it came from.
weavero-misc-open-external-button = Open
# A reader window (a window of document tabs) in the items list's "Open … in"
# menu, when the user has not named it. $number: its place among the reader
# windows; the first one has no number.
weavero-misc-reader-window = { $number ->
        [1] Reader window
       *[other] Reader window { $number }
    }
# A line Weavero adds to Zotero's "Check for Updates" window. $version:
# Zotero's version as its About window writes it, e.g. "7.0.15 (64-bit)".
weavero-misc-update-installed = Currently installed: Zotero { $version }
# A second line in that window, shown only while another Zotero of the same
# installation runs (another profile, or another user of the computer):
# Zotero's updater then waits for it to close before it checks for an update
# and before it installs one.
weavero-misc-update-other-instance = Another Zotero from this installation is running (another profile or another user). Zotero waits until that one is closed to check for and install updates.

# ---- count (count-popups.ts, index.ts, pane.ts) ----

# How many related items an annotation has: the tooltip of its Related
# button (items list, item pane, reader sidebar), and the title of the
# Related column's count popup. Zotero's own wording for its Related
# section ("{ $count } Related").
weavero-count-related = { $count } Related
# The title of the popup a count in the items list opens (the Tags,
# Backlinks, Item Links and External Links columns). $count: how many
# entries it lists.
weavero-count-title-tags = { $count ->
        [1] { $count } Tag
       *[other] { $count } Tags
    }
# The Tags column with its two numbers (manual | automatic): the first
# number's popup lists the manual tags only.
weavero-count-title-manual-tags = { $count ->
        [1] { $count } Manual Tag
       *[other] { $count } Manual Tags
    }
weavero-count-title-auto-tags = { $count ->
        [1] { $count } Automatic Tag
       *[other] { $count } Automatic Tags
    }
weavero-count-title-backlinks = { $count ->
        [1] { $count } Backlink
       *[other] { $count } Backlinks
    }
weavero-count-title-item-links = { $count ->
        [1] { $count } Item Link
       *[other] { $count } Item Links
    }
weavero-count-title-ext-links = { $count ->
        [1] { $count } External Link
       *[other] { $count } External Links
    }
# A group heading in those popups and in the item pane's sections: the
# entries that sit on the item itself (not on one of its files, notes or
# annotations).
weavero-count-this-item = This item
# After an annotation's heading in those popups: the page it is on. $page:
# the page label as the document prints it ("12", "iv").
weavero-count-page = p. { $page }
# Tooltip of a tag in the Tags count popup: a click filters the items list
# by that tag.
weavero-count-tag-filter-tip = Filter the list by this tag
# A count popup whose entries were all removed since the count was drawn.
weavero-count-empty = Nothing here any more.

# ---- scope (pane-scope.ts) ----

# The counts beside an item-pane section's title (Tags, Related, Item Links,
# Backlinks) are toggles; their tooltip is a line saying what is counted
# (below), then this line saying what a click does. $state: only (this
# level alone is shown), hidden (this level is hidden), off (neither).
weavero-scope-toggle-hint = { $state ->
        [only] Only these are shown · click again: show all
        [hidden] These are hidden · Alt+click again: show them
       *[off] Click: show only these · Alt+click: hide these
    }
# What a count counts. $prep names the section: on (Tags and Related: the
# tags and relations ON the item), in (Item Links: the links written IN
# it), to (Backlinks: the links pointing TO it). $count: the number shown.
weavero-scope-count-own = { $prep ->
        [in] In this item: { $count }
        [to] To this item: { $count }
       *[on] On this item: { $count }
    }
weavero-scope-count-att = { $prep ->
        [in] In its attachments: { $count }
        [to] To its attachments: { $count }
       *[on] On its attachments: { $count }
    }
weavero-scope-count-note = { $prep ->
        [in] In its notes: { $count }
        [to] To its notes: { $count }
       *[on] On its notes: { $count }
    }
weavero-scope-count-ann = { $prep ->
        [in] In its annotations: { $count }
        [to] To its annotations: { $count }
       *[on] On its annotations: { $count }
    }
# The two kinds of reference in Item Links and Backlinks: zotero:// links,
# and Zotero citations in notes.
weavero-scope-count-zotero-links = Zotero links: { $count }
weavero-scope-count-note-citations = Note citations: { $count }
# Links whose two ends are in the same item. $what: links (the Item Links
# section) or backlinks (the Backlinks section); $count: how many;
# $total: all the section's.
weavero-scope-count-internal = { $what ->
        [backlinks] Internal backlinks: { $count } of { $total } (both ends in the same item)
       *[links] Internal links: { $count } of { $total } (both ends in the same item)
    }
weavero-scope-count-broken = Broken links: { $count } (the item is gone, or its group library is not in this profile)

# ---- hid (pane.ts, hidden collections) ----

# The collections pane's context menu: Zotero's own word for Hide, used only
# when Zotero's own string cannot be read.
weavero-hid-hide = Hide
# The name of a whole section of the collections pane, when Zotero's own
# cannot be read. $section: feeds or groups.
weavero-hid-section = { $section ->
        [feeds] Feeds
       *[groups] Group Libraries
    }
# The tooltip of the blue dot on a library row with hidden entries. Its
# parts, joined by commas: how many of each kind are hidden. $count: the
# number.
weavero-hid-dot-collections = { $count ->
        [1] { $count } hidden collection or saved search
       *[other] { $count } hidden collections or saved searches
    }
weavero-hid-dot-groups = { $count ->
        [1] { $count } hidden group library
       *[other] { $count } hidden group libraries
    }
weavero-hid-dot-libraries = { $count ->
        [1] { $count } hidden library
       *[other] { $count } hidden libraries
    }
weavero-hid-dot-feeds = { $count ->
        [1] { $count } hidden feed
       *[other] { $count } hidden feeds
    }
# A whole hidden section in that list. $section: its name, Zotero's
# ("Group Libraries", "Feeds").
weavero-hid-dot-section = the { $section } section
# $list: the parts above, joined by commas.
weavero-hid-dot-here = In this window: { $list }
# Entries Zotero's own setting hides (in every window). $count: how many.
weavero-hid-dot-everywhere = { $count } hidden in every window (Zotero's setting)
# The whole tooltip. $list: the two lines above that apply, joined by "; ".
weavero-hid-dot-tip = { $list } — right-click to show
# The Hidden manager window (collections pane → Manage Hidden…): its title,
# with the main window's name when several are open ($window).
weavero-hid-mgr-title = Collections and Libraries Manager
weavero-hid-mgr-title-window = Collections and Libraries Manager — { $window }
# Its filter box's placeholder, when Zotero's own text cannot be read.
weavero-hid-mgr-filter = Filter Collections
# The captions over its two trees (shown in capitals by the style sheet).
weavero-hid-mgr-shown = Shown
weavero-hid-mgr-hidden = Hidden
# The buttons between the trees: move the selection to the hidden side, back
# to the shown side, or bring everything back. The arrows point to the side
# the rows go to.
weavero-hid-mgr-hide-button = Hide →
weavero-hid-mgr-show-button = ← Show
weavero-hid-mgr-show-all-button = ← Show All
weavero-hid-mgr-show-all-tip = Show everything hidden in this window (and what Zotero's own setting hides)
# The right tree when nothing is hidden.
weavero-hid-mgr-empty = Nothing hidden
# Tooltips of the greyed rows that cannot be moved, saying why.
weavero-hid-mgr-why-groups-section = The Group Libraries section can be hidden only while My Library is shown
weavero-hid-mgr-why-last-library = The last library shown cannot be hidden: show another library first
weavero-hid-mgr-why-heading-hide = A heading: select the libraries under it to hide them
weavero-hid-mgr-why-heading-show = A heading: select the hidden libraries under it to show them
weavero-hid-mgr-why-not-hidden = Not hidden: shown here for the hidden entries inside it
# Tooltips of hidden rows hidden through what holds them: what Show brings
# back with them.
weavero-hid-mgr-hint-groups-section = Hidden with the Group Libraries section: Show brings the section back
weavero-hid-mgr-hint-feeds-section = Hidden with the Feeds section: Show brings the section back
weavero-hid-mgr-hint-library = Hidden with its library: Show brings the library back
weavero-hid-mgr-hint-parent = Hidden with its parent collection: Show brings the parent back
# A row Zotero's own setting hides (Unfiled Items, Duplicate Items...): its
# tooltip, and the small mark after its name.
weavero-hid-mgr-global-tip = Hidden in every window by Zotero's own setting: Show brings it back everywhere
weavero-hid-mgr-all-windows = (all windows)

# ---- pane (pane.ts) ----

# The items list's "Open … in" menu: the tooltips of its two icon buttons
# that open the selection in a brand-new main window, the second inside a
# new tab group there.
weavero-pane-open-in-new-main-window = New Main Window
weavero-pane-open-in-new-group-window = A New Group in a New Main Window
# Tooltip of the toolbar button that shows or hides the collections pane.
weavero-pane-toggle-collections = Toggle Collections Pane
# Tooltip of the small handle on the line above the Tag Selector. Collapsed
# with the items list filtered by tags: $tag, the one tag's name, or
# $count, how many tags (2 or more).
weavero-pane-tags-handle-expand = Expand the Tag Selector
weavero-pane-tags-handle-expand-tag = Expand the Tag Selector (the list is filtered by the tag “{ $tag }”)
weavero-pane-tags-handle-expand-tags = Expand the Tag Selector (the list is filtered by { $count } tags)
weavero-pane-tags-handle-collapse = Collapse the Tag Selector (drag to resize)
# Tooltip of the badge after an annotation in a group library, naming who
# added it. $name: that user's name.
weavero-pane-added-by = Added by { $name }
# The menu a right-click on a link in the items list opens.
weavero-pane-url-menu-copy-link = Copy Link
weavero-pane-url-menu-open-split = Open Link in Split View
# The last line of the hover card on a row of the item pane's Related
# section: what a click and a right-click do.
weavero-pane-related-card-foot = Click: show in library · Right-click for more

# ---- col (pane.ts, items-list columns) ----

# The names of the columns Weavero adds to the items list (column picker,
# header tooltip). Use Zotero's terms.
weavero-col-annotations = Annotations
weavero-col-tags = Tags
weavero-col-related = Related
weavero-col-backlinks = Backlinks
weavero-col-item-links = Item Links
weavero-col-ext-links = External Links

# ---- pm (pane.ts, Plugins Manager) ----

# The Plugins Manager window's name in its title bar, until the window has
# its own.
weavero-pm-window-title = Plugins Manager
# Placeholder of the search box above the plugin list. $shortcut: the
# shortcut that focuses it ("Ctrl+F").
weavero-pm-search-placeholder = Search installed plugins  ({ $shortcut })
# The × button that empties that box (tooltip).
weavero-pm-search-clear = Clear
# When a plugin was last updated, on its card (weavero-pm-card-meta's
# $when). Older than two weeks, the date itself is shown. $count: how many
# minutes, hours or days.
weavero-pm-time-unknown = unknown
weavero-pm-time-just-now = just now
weavero-pm-time-minutes = { $count } min ago
weavero-pm-time-hours = { $count ->
        [1] { $count } hour ago
       *[other] { $count } hours ago
    }
weavero-pm-time-days = { $count ->
        [1] { $count } day ago
       *[other] { $count } days ago
    }
# The line under a plugin's name, after its author: $version, the plugin's
# version ("1.2.3"); $when, one of the times above, or a date.
weavero-pm-card-meta = v{ $version } · updated { $when }
# The Recent Updates view: the button that picks how far back the list
# goes (its tooltip), and its choices. $days: 0 (everything), 1, 2, 7, 30
# or 90.
weavero-pm-recent-frame-tip = How far back Recent Updates goes
weavero-pm-recent-frame = { $days ->
        [0] All
        [1] Last day
       *[other] Last { $days } days
    }
# Zotero's own choice in that menu. $frame: its name (weavero-pm-recent-frame).
weavero-pm-recent-frame-default = { $frame } (default)
# The view's heading, written when the page shows none (an empty list).
weavero-pm-recent-heading = Recent Updates

# ---- oe (outline-eval.ts, a developer tool) ----

# A note in the reader's outline pane after a developer marks how well the
# outline was extracted. $verdict: good, bad or scan (no text layer);
# $count: how many documents are marked so far.
weavero-oe-marked = { $verdict ->
        [good] Eval: marked GOOD ({ $count } cases recorded)
        [bad] Eval: marked BAD ({ $count } cases recorded)
       *[scan] Eval: marked SCAN ({ $count } cases recorded)
    }
weavero-oe-cleared = Eval: cleared mark

# ---- Items-list filter: toolbar, chip bar, rows (filter.ts) ----

# Tooltip of the funnel button next to the main window's quick-search box;
# it opens the filter popup.
weavero-filter-tb-button-tip = Filter items

# Tooltip of the small chevron on an items-list row whose children the
# filter hides. "revealed": the user clicked it and every child shows.
weavero-filter-chevron-revealed-tip = Showing all children of this container. Click to re-apply the filter.
# The children still hidden. $count: how many.
weavero-filter-chevron-hidden-tip = { $count ->
        [1] { $count } more item hidden by the filter. Click to reveal them.
       *[other] { $count } more items hidden by the filter. Click to reveal them.
    }

# Tooltip of the small name badge on an annotation row in a group library:
# who made it. $name: the group member's name.
weavero-filter-added-by-tip = Added by { $name }

# The chip bar under the items-list toolbar: one chip per active filter,
# drawn as three boxes -- the filter's name ($field, e.g. "Tag"), the
# operator ($op, e.g. "includes all") and the values ($value, e.g.
# "biology, review") -- then a ×. This message sets the ORDER of the three
# boxes only: put the three variables in the order your language reads
# them. Any other text written here is not shown. English: Tag | includes
# all | biology, review.
weavero-filter-chip-order = { $field } { $op } { $value }
# The operator box of a chip (see weavero-filter-chip-order). "is" / "is
# not": one value, or a yes/no filter (Has DOI is / is not).
weavero-filter-chip-op-is = is
weavero-filter-chip-op-is-not = is not
# Several values that must ALL be present (tags, authors); "includes"
# when only one is picked.
weavero-filter-chip-op-includes = includes
weavero-filter-chip-op-includes-all = includes all
# Several alternatives, any one is enough (publications, read statuses).
weavero-filter-chip-op-includes-any = includes any
# Excluded values: items with any of them are hidden.
weavero-filter-chip-op-excludes-any = excludes any
# Developer-only outline flags: an item must have all the flags listed, or
# none of them.
weavero-filter-chip-op-has = has
weavero-filter-chip-op-has-none-of = has none of
# The value box of the Annotation Source chip: where the annotation was made.
weavero-filter-chip-source-embedded = Embedded in PDF
weavero-filter-chip-source-zotero = Made in Zotero
# Tooltip of a chip's body, and of its × box.
weavero-filter-chip-tip = Click to edit — opens the filter popup focused on this group.
weavero-filter-chip-remove-tip = Remove filter
# Badge between two groups of chips: items matching either group show.
weavero-filter-bar-or = OR
# The buttons at the end of the chip bar, and their tooltips.
weavero-filter-bar-add = + Filter
weavero-filter-bar-add-tip = Add a filter to the current group (AND with the existing chips in this group).
weavero-filter-bar-add-group = + OR Group
weavero-filter-bar-add-group-tip = Start a new OR group — its filters are AND'd internally and the group's results are unioned with the others.
weavero-filter-bar-clear-all = Clear all
weavero-filter-bar-clear-all-tip = Remove every active filter and reset to a single empty group.

# The filters' names: the first box of a chip (weavero-filter-chip-order),
# and the spoken name of the matching icon tile in the filter popup. Use
# Zotero's own terms (Tag, Item Type, Collection, Related, Abstract...).
weavero-filter-dim-annotation-color = Annotation Color
weavero-filter-dim-annotation-type = Annotation Type
weavero-filter-dim-has-comment = Has Comment
weavero-filter-dim-annotation-source = Annotation Source
weavero-filter-dim-tag = Tag
weavero-filter-dim-author = Author
weavero-filter-dim-item-type = Item Type
weavero-filter-dim-attachment-file-type = Attachment File Type
# Developer-only filters on how a PDF's outline was obtained.
weavero-filter-dim-outline-source = Outline Source
weavero-filter-dim-outline-flags = Outline Flags
weavero-filter-dim-outline-verdict = Outline Verdict
# The group-library member who added the item.
weavero-filter-dim-added-by = Added By
weavero-filter-dim-has-related = Has Related
# A web link (https://, mailto:...) in an annotation comment or a note.
weavero-filter-dim-has-external-link = Has External Link
# A Zotero link to another item in an annotation comment or a note.
weavero-filter-dim-has-item-links = Has Item Links
weavero-filter-dim-has-bookmarks = Has Bookmarks
weavero-filter-dim-has-backlinks = Has Backlinks
weavero-filter-dim-has-tag = Has Tag
weavero-filter-dim-item-note = Item Note
weavero-filter-dim-standalone-note = Standalone Note
weavero-filter-dim-standalone-attachment = Standalone Attachment
weavero-filter-dim-has-abstract = Has Abstract
# DOI, PMID and PMCID are identifiers' names: keep them as they are.
weavero-filter-dim-has-doi = Has DOI
weavero-filter-dim-has-pmid = Has PMID
weavero-filter-dim-has-pmcid = Has PMCID
weavero-filter-dim-retracted = Retracted
weavero-filter-dim-has-url = Has URL
weavero-filter-dim-has-attachment = Has Attachment File
weavero-filter-dim-has-annotations = Has Annotations
# An outline the user edited in the reader's Outline tab (Weavero's own).
weavero-filter-dim-has-outline = Has Edited Outline
# Annotations stored inside the PDF by another program.
weavero-filter-dim-has-embedded-annotations = Has Embedded Annotations
weavero-filter-dim-publication = Publication
# The status set by the Zotero Reading List plugin.
weavero-filter-dim-read-status = Read Status
# The item also exists, as a linked copy, in another library.
weavero-filter-dim-in-other-library = In Multiple Libraries

# Annotation colors, as Zotero names them: tooltips of the color tiles and
# the values of an Annotation Color chip.
weavero-filter-color-yellow = Yellow
weavero-filter-color-red = Red
weavero-filter-color-green = Green
weavero-filter-color-blue = Blue
weavero-filter-color-purple = Purple
weavero-filter-color-magenta = Magenta
weavero-filter-color-orange = Orange
weavero-filter-color-gray = Gray
weavero-filter-color-black = Black

# Annotation types, as Zotero's reader names them: tooltips of the type
# tiles and the values of an Annotation Type chip.
weavero-filter-ann-type-highlight = Highlight
weavero-filter-ann-type-underline = Underline
weavero-filter-ann-type-note = Note
weavero-filter-ann-type-image = Image
weavero-filter-ann-type-ink = Ink
weavero-filter-ann-type-text = Text

# Attachment file kinds: tooltips of the file-type tiles and the values of
# an Attachment File Type chip. (PDF and EPUB stay as they are.)
weavero-filter-file-type-snapshot = Snapshot
weavero-filter-file-type-image = Image
weavero-filter-file-type-video = Video
weavero-filter-file-type-web-link = Web Link
# An attachment stored as a link to a file outside Zotero's storage.
weavero-filter-file-type-linked-file = Linked File
weavero-filter-file-type-other-file = Other File

# Read Status (Zotero Reading List plugin): the entry for items that have
# no status, in the filter popup and in a chip. The statuses themselves are
# the plugin's own names and are shown as the plugin stores them.
weavero-filter-read-status-none = No Status
# Tooltip of a status button. $status: the status name (or "No Status").
weavero-filter-read-status-tip = { $status }

# ---- Collection set (filter.ts): several collections selected ----

# The header row Zotero shows when several collections or saved searches
# are selected ("2 collections selected"), once the ∩ button narrows the
# list. $header: Zotero's own header text. $mode: all = only the items in
# every selected one; not-all = the items in some but not all of them.
weavero-filter-collset-header = { $header } — { $mode ->
        [all] in all
       *[not-all] not in all
    }
# Tooltip of the ∩ button on that header. $kind: what is selected --
# collections, saved searches, or a mix of both (sources).
# The button is on: only the items in all of them show.
weavero-filter-collset-tip-all = { $kind ->
        [collections] Showing items in ALL selected collections — click to show them all again (union)
        [searches] Showing items in ALL selected saved searches — click to show them all again (union)
       *[sources] Showing items in ALL selected sources — click to show them all again (union)
    }
# The button is on, Alt+clicked: the items in some but not all of them.
weavero-filter-collset-tip-not-all = { $kind ->
        [collections] Showing items in some but NOT all selected collections — Alt+click to show them all again (union)
        [searches] Showing items in some but NOT all selected saved searches — Alt+click to show them all again (union)
       *[sources] Showing items in some but NOT all selected sources — Alt+click to show them all again (union)
    }
# The button is off (Zotero's usual union).
weavero-filter-collset-tip-off = { $kind ->
        [collections] Show only items in ALL selected collections (intersection). Alt+click: items in some but not all.
        [searches] Show only items in ALL selected saved searches (intersection). Alt+click: items in some but not all.
       *[sources] Show only items in ALL selected sources (intersection). Alt+click: items in some but not all.
    }
# Second line of that tooltip. $all: items in every selected one; $some:
# items in some but not all of them.
weavero-filter-collset-tip-counts = In all: { $all ->
        [1] { $all } item
       *[other] { $all } items
    } · in some but not all: { $some ->
        [1] { $some } item
       *[other] { $some } items
    }

# ---- Filter popup (filter.ts) ----

# The popup's title, and the buttons at its top right.
weavero-filter-popup-title = Filter Library
weavero-filter-popup-clear = Clear
weavero-filter-popup-clear-tip = Clear all filters (keep this window open)
weavero-filter-popup-clear-aria = Clear all filters
# The × button: clears every filter and closes the popup.
weavero-filter-popup-clear-close = Clear and Close

# The four row kinds of the items list (Zotero's terms): labels of the
# Selection Target buttons and of the "Apply to" checkboxes.
weavero-filter-kind-parent = Parent
weavero-filter-kind-attachment = Attachment
weavero-filter-kind-note = Note
weavero-filter-kind-annotation = Annotation
# The three texts the Has External Link and Has Item Links filters can
# read ("Apply to" checkboxes).
weavero-filter-kind-standalone-note-text = Standalone Note Text
weavero-filter-kind-item-note-text = Item Note Text
weavero-filter-kind-annotation-comment = Annotation Comment

# Selection Target: the row of buttons at the bottom of the popup choosing
# which rows Ctrl+A selects. The label, its tooltip, each button's tooltip.
weavero-filter-seltarget-label = Selection Target:
weavero-filter-seltarget-tip = Which row kinds Ctrl+A selects (out-of-scope rows are dimmed). Leave empty for the smart default: all kinds — or just the kind(s) your active filters target (annotation filters → annotations; item-type filters → items; both → both). Click a kind to override that.
weavero-filter-seltarget-parent-tip = Regular items will be selectable in Ctrl+A.
weavero-filter-seltarget-attachment-tip = Attachment rows (standalone included) will be selectable in Ctrl+A.
weavero-filter-seltarget-note-tip = Notes (standalone and item notes) will be selectable in Ctrl+A.
weavero-filter-seltarget-annotation-tip = Annotation rows will be selectable in Ctrl+A.
# A button's tooltip while the active filters choose it automatically.
# $tip: the button's own tooltip (one of the four above).
weavero-filter-seltarget-auto-tip = { $tip }  •  Auto: your active filters only target this kind, so that's what Ctrl+A selects. Click any kind to set it manually.

# The two checkboxes at the bottom of the popup (text, then tooltip). The
# first mirrors Zotero's View menu entry "Hide Non-Matching Annotations":
# use Zotero's own translation of that entry inside the tooltip.
weavero-filter-show-nonmatching-annotations = Show Non-Matching Annotations
weavero-filter-show-nonmatching-annotations-tip = Mirrors Zotero's 'Hide Non-Matching Annotations' (View menu). When off, only annotations matching the current search/filter appear under matched files.
weavero-filter-show-nonmatching-attachments = Show Non-Matching Attachments
weavero-filter-show-nonmatching-attachments-tip = When off, only attachments matching the current search/filter appear under matched parents. Hidden attachments take their annotation children with them.

# The search box of the popup: the ▾ before it chooses what it searches.
weavero-filter-mode-trigger-tip = Choose what to filter
# Under the search box, when there is nothing to list: in the library, or
# for what was typed.
weavero-filter-tag-empty-all = No tags in this library
weavero-filter-tag-empty-match = No matching tags
weavero-filter-publication-empty-all = No publications in this library
weavero-filter-publication-empty-match = No matching publications
weavero-filter-author-empty-all = No annotation authors in this library
weavero-filter-author-empty-match = No matching authors
# Group libraries record which member added each item.
weavero-filter-added-by-empty-all = No tracked creators in this library
weavero-filter-added-by-empty-match = No matching users
weavero-filter-collection-empty-all = No collections in this library
weavero-filter-collection-empty-match = No matching collections
weavero-filter-saved-search-empty-all = No saved searches in this library
weavero-filter-saved-search-empty-match = No matching saved searches
# More suggestions than the list shows. $count: how many more.
weavero-filter-suggest-more = +{ $count } more
# Tooltips of the arrow before a collection that has subcollections.
weavero-filter-collection-collapse = Collapse
weavero-filter-collection-expand = Expand

# A picked value under the search box ("pill"). $kind: what it is (Tag,
# Author, Collection... -- the search box's menu entries); $value: the
# value (a tag, a name). $exclude: yes when it is excluded.
# The pill's tooltip.
weavero-filter-pill-tip = { $exclude ->
        [yes] Not { $kind }: { $value }
       *[no] { $kind }: { $value }
    }
# The small label at the start of the pill.
weavero-filter-pill-kind = { $exclude ->
        [yes] Not { $kind }:
       *[no] { $kind }:
    }
# Tooltip of the pill's ×.
weavero-filter-pill-remove = Remove
# Tooltip of the ▾ on a tag pill.
weavero-filter-tag-scope-tip = Choose which categories the Tag filter applies to — parent items, attachments, notes, annotations (shared with Has Tag).
# The label before a line of pills: every one must match.
weavero-filter-line-all-of = All of
# The label before a line of publication pills (or of group members): any
# one of them matches.
weavero-filter-line-any-publication = Any Publication
weavero-filter-line-any-added-by = Any Added By

# The Item Type control: its button (a drop-down) and tooltip.
weavero-filter-itype-trigger = Item Type
weavero-filter-itype-trigger-tip = Item Type — click to choose
# Tooltip of an excluded item type's icon. $type: the item type's name.
weavero-filter-itype-not = Not { $type }
weavero-filter-itype-empty = No item types available
# Tooltip of a recently used item type's icon. $type: its name.
weavero-filter-itype-mru-tip = { $type } — recently used.

# The ▾ button inside the toolbar's quick-search box (visible while it
# holds text): which rows the quick search may show. Tooltip, then the
# spoken name.
weavero-filter-qs-scope-tip = Restrict Quick Search to: — choose which row kinds the toolbar quick-search may surface in the results. All-on (default) means no restriction.
weavero-filter-qs-scope-aria = Restrict Quick Search to
# Heading of the small checkbox menu that the ▾ buttons open.
weavero-filter-scope-apply-to = Apply to
# Tooltip of the ▾ next to the Has Tag / Has Related / Has External Link
# / Has Item Links / Has Backlinks tiles.
weavero-filter-scope-arrow-tip = Choose which categories this filter applies to — parent items, attachments, notes, annotations

# Tooltips of the icon tiles in the filter popup (one click shows the
# items that have it, Alt+click hides them). They say what a tile finds;
# the popup's head bar says the Alt+click gesture once, so no tooltip repeats
# it -- only a tile whose Alt+click means something else says so
# (psplit140 cut 7, MJT 2026-12-20 22:44: "No need to repeat in all tooltips").
weavero-filter-has-tag-tip = Has Tag — items carrying at least one tag. ▾ to scope by row kind.
weavero-filter-has-related-tip = Has Related — items with at least one related-item link. ▾ to scope by row kind.
weavero-filter-has-external-link-tip = Has External Link — items whose annotation comment or note text contains a link that leaves Zotero (https://, mailto:, app links). A zotero:// link counts under Has Item Links. ▾ to choose which text source(s) to scan.
weavero-filter-has-item-links-tip = Has Item Links — items whose notes or annotation comments link to another Zotero item (Zotero links and note citations), on the item, a note or an annotation. A web URL alone is Has External Link's. ▾ to choose where the link is written.
weavero-filter-has-backlinks-tip = Has Backlinks — items linked from another annotation comment or note (Zotero links and note citations), on the item, a child or an annotation. ▾ to choose what is linked: the item, its attachments, notes or annotations.
weavero-filter-in-other-library-tip = In Multiple Libraries — regular items that also belong to another library (a linked copy exists, e.g. dragged to or from a group). The item pane's Libraries and Collections section shows which ones.
weavero-filter-retracted-tip = Retracted — regular items Zotero marks as retracted (red retraction notice in the item pane), within the current collection or search.
weavero-filter-has-doi-tip = Has DOI — regular items with a DOI.
weavero-filter-has-pmid-tip = Has PMID — regular items with a PMID (field or Extra).
weavero-filter-has-pmcid-tip = Has PMCID — regular items with a PMCID (field or Extra).
weavero-filter-has-url-tip = Has URL — regular items with a URL field.
weavero-filter-has-abstract-tip = Has Abstract — regular items with a non-empty abstract.
weavero-filter-has-attachment-tip = Has Attachment File — regular items with at least one attachment file (PDF, EPUB, snapshot, etc.). Distinct from Item Note — item notes are also attachment-level rows but have their own tile in the Attachment group.
weavero-filter-linked-file-tip = Linked File — attachments stored as links to external files (any content type).
weavero-filter-standalone-attachment-tip = Standalone Attachment — show only top-level (parentless) attachments.
weavero-filter-has-bookmarks-tip = Has Bookmarks — items whose attachment(s) have reader bookmarks saved.
weavero-filter-has-annotations-tip = Has Annotations — file attachments with at least one annotation.
weavero-filter-has-embedded-annotations-tip = Has Embedded Annotations — file attachments carrying at least one annotation embedded in the PDF by an outside reader.
weavero-filter-has-outline-tip = Has Edited Outline — attachments with an outline you edited in the reader's Outline tab (renamed entries, your own additions). NOT the document's own embedded or extracted outline: those can only be known by opening every file.
weavero-filter-has-comment-tip = Has Comment — annotations with non-empty comment text.
weavero-filter-annotation-source-tip = Annotation Source — embedded in the PDF by an outside reader (imported when Zotero first opens the file). Alt+click: made in Zotero Reader.
weavero-filter-standalone-note-tip = Standalone Note — show only top-level (parentless) notes. Together with Item Note: either kind of note (OR).
weavero-filter-item-note-tip = Item Note — show only notes attached to a regular item. Together with Standalone Note: either kind of note (OR).

# ---- Filter popup, developer outline section (filter.ts) ----
# Shown only with Weavero's developer outline-evaluation option on.

# The button that classifies every PDF's outline, while it runs ($done of
# $total files), its tooltip, and the store's counts beside it.
weavero-filter-outline-scan = Scan library
weavero-filter-outline-quick-scanning = Quick scan… { $done }/{ $total }
weavero-filter-outline-scanning = Scanning… { $done }/{ $total }
weavero-filter-outline-scan-tip = Classify every PDF's outline in this library (opens each in the background). Writes nothing to the library.
weavero-filter-outline-status = { $classified } classified · { $marked } marked
# The labels before the three rows of tiles.
weavero-filter-outline-row-source = Source
weavero-filter-outline-row-flags = Flags
weavero-filter-outline-row-verdict = Verdict
# How the outline was obtained.
weavero-filter-outline-embedded = Embedded
weavero-filter-outline-extracted = Extracted
weavero-filter-outline-zotero = Zotero
weavero-filter-outline-scanned = Scanned (no text)
weavero-filter-outline-empty = Empty
weavero-filter-outline-unknown = Unknown
# Quality problems found in an outline.
weavero-filter-outline-flag-content-empty = Content-empty
weavero-filter-outline-flag-entity-leak = Entity leak
weavero-filter-outline-flag-ws-junk = Whitespace junk
weavero-filter-outline-flag-fig-table = Fig/Table headings
weavero-filter-outline-flag-spacing = Spacing suspect
# A developer's verdict on an outline.
weavero-filter-outline-verdict-good = Good
weavero-filter-outline-verdict-bad = Bad
weavero-filter-outline-verdict-scan = Scan
weavero-filter-outline-verdict-unmarked = Unmarked
# Tooltip of a tile. $label: one of the names above; $count: how many
# files carry it.
weavero-filter-outline-tile-tip = { $count ->
        [0] { $label }
       *[other] { $label } ({ $count })
    }

# ---- Item count breakdown in the item pane (filter.ts) ----
# With nothing (or several items) selected, the item pane's count is
# broken down per level of the items list.
# The levels.
weavero-filter-count-top-level = Top-level
weavero-filter-count-children = Children
weavero-filter-count-annotations = Annotations
# In a feed view the box counts the feed items shown: unread, read.
weavero-filter-count-unread = Unread
weavero-filter-count-read = Read
# Column headings: rows that match the search/filter, rows shown only as
# their context (a parent of a match); "Rows" when nothing narrows.
weavero-filter-count-match = Match
weavero-filter-count-context = Context
weavero-filter-count-rows = Rows
# Tooltip of the funnel in the box's corner. $sources: what narrows the
# list, several joined by " + " (weavero-filter-count-source).
weavero-filter-count-narrowed = narrowed by { $sources }
weavero-filter-count-source = { $source ->
        [filter] filter
        [quick] quick search
       *[advanced] advanced search
    }

# ---- Filter popup search box menu (filter.ts) ----
# The menu of the ▾ before the popup's search box: what the box searches.
# The same words are the box's placeholder and the kind name of a picked
# value (weavero-filter-pill-tip).
weavero-menu-filter-mode-tag =
    .label = Tag
weavero-menu-filter-mode-publication =
    .label = Publication
weavero-menu-filter-mode-author =
    .label = Author
weavero-menu-filter-mode-added-by =
    .label = Added By
weavero-menu-filter-mode-collection =
    .label = Collection
weavero-menu-filter-mode-saved-search =
    .label = Saved Search

# ---- Bookmarks, shared by the reader's Bookmarks pane and the library's Bookmarks dropdown (bookmarks.ts, reader-panels.ts) ----

# The Bookmarks button's tooltip: on the collections pane's toolbar (the
# library's bookmarks) and on the reader sidebar's Bookmarks tab.
weavero-bm-title = Bookmarks

# The magnifier button that opens a search box above the bookmark list, and
# that box's placeholder.
weavero-bm-search-tip = Search bookmarks
weavero-bm-search-placeholder = Search bookmarks…

# The funnel button that opens the bookmark filter popup.
weavero-bm-filter-tip = Filter bookmarks
# The same button's tooltip while a chip of that popup is on (the bookmarks
# tools of the library window). $parts: what is filtered, one part per row of
# the popup, each worded by weavero-cf-part and joined with " · " ("only
# Collections · hiding Yellow").
weavero-bm-filter-tip-on = Bookmarks filter: { $parts }
# A bookmark kind's name in that tooltip. $kind: as in
# weavero-bm-filter-kind-tip below, the same names.
weavero-bm-filter-kind-name = { $kind ->
        [library] Libraries
        [collection] Collections
        [search] Saved searches
        [special] Special rows
        [pin] Pins
        [page] Page bookmarks
        [text] Text selections
        [annotation] Annotations
        [item] Items
        [session] Sessions
       *[link] Links
    }

# Shown in the list when a search finds nothing. $query: the text typed in
# the search box.
weavero-bm-search-no-match = No bookmarks match "{ $query }".
# Shown in the list when the filter popup's choices leave nothing.
weavero-bm-filter-no-match = No bookmarks match the current filter.

# Tooltip of the sort button above a bookmark list. $field: the sort in
# force -- manual (the stored order, no sort), location (place in the
# document), alpha (by name) or date (date added); $dir: asc or desc.
weavero-bm-sort-tip = { $field ->
        [location] { $dir ->
            [asc] Sorted by location (ascending) — click to change (manual order is preserved)
           *[desc] Sorted by location (descending) — click to change (manual order is preserved)
        }
        [alpha] { $dir ->
            [asc] Sorted by name (ascending) — click to change (manual order is preserved)
           *[desc] Sorted by name (descending) — click to change (manual order is preserved)
        }
        [date] { $dir ->
            [asc] Sorted by date added (ascending) — click to change (manual order is preserved)
           *[desc] Sorted by date added (descending) — click to change (manual order is preserved)
        }
       *[manual] Sort bookmarks
    }
# The short name shown on the sort button while a sort is in force (a
# triangle for the direction follows it). $field: location, date or alpha
# (by name).
weavero-bm-sort-short = { $field ->
        [location] Location
        [date] Date
       *[alpha] Name
    }
# Tooltip of the triangle on the sort button, which flips the direction.
weavero-bm-sort-reverse = Reverse sort order

# The bookmark filter popup: its title, and the line it shows when the list
# offers nothing to filter on.
weavero-bm-filter-title = Filter Bookmarks
weavero-bm-filter-none = No filters available for the current bookmark list.
# Tooltip of a colour chip or a person chip in the bookmark filter popup.
# $name: the colour's hex code (#ffd400) or the person's name; $count: how
# many bookmarked annotations have it.
weavero-bm-filter-chip-ann-tip = { $count ->
        [1] { $name } — { $count } annotation — Alt+click to exclude
       *[other] { $name } — { $count } annotations — Alt+click to exclude
    }
# Tooltip of a tag chip in the bookmark filter popup. $tag: the tag; $count:
# how many bookmarks carry it.
weavero-bm-filter-chip-tag-tip = { $count ->
        [1] { $tag } — { $count } bookmark — Alt+click to exclude
       *[other] { $tag } — { $count } bookmarks — Alt+click to exclude
    }
# Tooltip of an annotation-type chip in the bookmark filter popup. $type:
# highlight, underline, note, text, image or ink; $count: how many bookmarked
# annotations are of that type.
weavero-bm-filter-type-tip = { $type ->
        [highlight] Highlights
        [underline] Underlines
        [note] Notes
        [text] Text annotations
        [image] Image annotations
       *[ink] Ink annotations
    } — { $count } — Alt+click to exclude
# Tooltip of a bookmark-kind chip in the bookmark filter popups (the library's
# and the reader's). $kind: library, collection, search (a saved search),
# special (Unfiled Items, Duplicate Items, Trash and the other special rows of
# the collections pane), pin (a pinned spot), page (a whole page), text (a text
# selection), annotation, item (a library item) or link (a web, app or
# zotero:// link); $count: how many bookmarks of that kind.
weavero-bm-filter-kind-tip = { $kind ->
        [library] Libraries
        [collection] Collections
        [search] Saved searches
        [special] Special rows
        [pin] Pins
        [page] Page bookmarks
        [text] Text selections
        [annotation] Annotations
        [item] Items
        [session] Sessions
       *[link] Links
    } — { $count } — Alt+click to exclude
# Tooltip of a place chip in the bookmark filter popups: a library the
# bookmarks point into (My Library or a group). $name: the library's name;
# $count: how many bookmarks point into it.
weavero-bm-filter-place-tip = { $count ->
        [1] { $name } — { $count } bookmark — Alt+click to exclude
       *[other] { $name } — { $count } bookmarks — Alt+click to exclude
    }

# The name a page bookmark gets by default, kept up to date with the page
# while the user has not renamed it (also the default name offered when a
# position bookmark is named). $page: the page's label as the document
# prints it; $anchor: top, or bottom for a bookmark at the bottom of the page.
weavero-bm-page-name = { $anchor ->
        [bottom] Page { $page } (bottom)
       *[top] Page { $page }
    }
# The name of a library bookmark whose library has no name. $id: the
# library's number.
weavero-bm-library-fallback = Library { $id }
# A bookmark without a name, in a list or a hover card; also the name given
# to a bookmark of a place in an EPUB or a snapshot.
weavero-bm-unnamed = Bookmark
# A bookmark folder without a name.
weavero-bm-folder-unnamed = Folder
# The name a new folder gets, pre-filled in the name prompt.
weavero-bm-folder-default-name = New Folder

# Titles of the name prompts (the prompt's own line reads
# weavero-bm-prompt-name).
weavero-bm-prompt-new-folder = New Folder
weavero-bm-prompt-new-subfolder = New Subfolder
weavero-bm-prompt-rename-folder = Rename Folder
weavero-bm-prompt-new-bookmark = New Bookmark
weavero-bm-prompt-name = Name:

# Deleting a folder that still holds bookmarks: the confirm dialog's title
# and message. $name: the folder's name; $count: the bookmarks and folders
# inside it.
weavero-bm-delete-folder-title = Delete Folder
weavero-bm-delete-folder-confirm = { $count ->
        [1] Delete “{ $name }” and its { $count } item?
       *[other] Delete “{ $name }” and its { $count } items?
    }

# Added after a bookmark's name in a list when it points at a place in a
# document (an attachment) other than the one in front, with a leading
# space. $title: that document's title.
weavero-bm-sublabel-in = {" "}— in { $title }

# The bookmark editor (a small dialog): its title, and the caption of its
# Comment field (also the field name Zotero's Edit -> Undo shows after an
# annotation's comment was edited there).
weavero-bm-edit-title = Edit Bookmark
weavero-bm-edit-comment-caption = Comment

# ---- Bookmarks, the library's dropdown (bookmarks.ts) ----

# The two icon buttons at the top of the dropdown.
weavero-bm-add-bookmarks-tip = Add Bookmarks…
weavero-bm-new-folder-tip = New Folder…
# The dropdown with no bookmark at all.
weavero-bm-empty-library = No bookmarks yet. Use ＋ Add Bookmarks…
# A folder's flyout when the folder is empty.
weavero-bm-folder-empty = (empty)
# Tooltip of a row that points at a place in a document. $label: the
# bookmark's name; $title: the document's title.
weavero-bm-row-in-tip = { $label } — in { $title }
# Tooltip of the ⚠ badge on a bookmark whose item, collection or library was
# deleted.
weavero-bm-missing-tip-library = This bookmark's target no longer exists. Right-click → Delete Bookmark to remove it.
# Added to the tooltip of such a row. $text: the row's tooltip so far (the
# name, and the comment if any).
weavero-bm-missing-suffix = { $text } — target no longer exists

# The bookmark editor's fields: the title's caption, the line above the
# default title (shown while the title differs from it) and the button that
# puts the default back.
weavero-bm-edit-title-caption = Title
weavero-bm-edit-default-title = Default title:
weavero-bm-edit-reset-default = Reset to default
# The same editor opened to add a link (a web, app or zotero:// URL).
weavero-bm-add-link-title = Add Link Bookmark
# The file could not be read (bookmarks.json, outlines.json; ann-order.json, read when a reader first needs it): shown at the first edit.
weavero-bm-unsaved = Weavero could not read your bookmarks when Zotero started, so changes made now are not saved. The file is untouched. Restart Zotero to try again.
weavero-outline-unsaved = Weavero could not read your outlines when Zotero started, so changes made now are not saved. The file is untouched. Restart Zotero to try again.
weavero-ann-order-unsaved = Weavero could not read the sort, order, filter and dates chosen for your annotations, so changes made now are not saved. The file is untouched. Restart Zotero to try again.

# ---- Bookmarks, the reader's Bookmarks pane (reader-panels.ts) ----

# The two scope buttons at the top of the pane: this document's bookmarks, or
# the library's. Their tooltip says how to show both at once.
weavero-bm-scope = { $scope ->
        [document] Document
       *[library] Library
    }
weavero-bm-scope-tip = Click: switch scope. Ctrl-click: merge both scopes (show together).

# The pane's section headings: bookmarks of places in this document, of
# items elsewhere in Zotero, and the library's bookmarks. $section: local,
# global or library.
weavero-bm-section = { $section ->
        [local] This Document
        [global] Elsewhere
       *[library] Global
    }
# The hint under an empty section. $section: local, global or library.
weavero-bm-empty-section = { $section ->
        [local] Right-click in the page, or drag an annotation here.
        [global] Use + to bookmark an item, collection, or link.
       *[library] Use + to bookmark an item, collection, library, or saved search — they appear here in every document.
    }
# The + and new-folder buttons on a section heading.
weavero-bm-add-tip = Add bookmark
weavero-bm-new-folder-section-tip = New folder in this section
weavero-bm-add-library-tip = Add bookmark to Library
weavero-bm-new-folder-library-tip = New folder in Library

# Tooltip of the ⚠ badge on a bookmark whose target was deleted.
weavero-bm-missing-tip-reader = This bookmark's target no longer exists. Right-click → Delete to remove it.

# Confirm dialog when several selected rows, folders among them, are
# deleted with the Delete key. $count: the selected rows.
weavero-bm-delete-selected-confirm = { $count ->
        [1] Delete { $count } selected bookmark? Folders are removed with their contents.
       *[other] Delete { $count } selected bookmarks? Folders are removed with their contents.
    }

# The dialog that adds or edits a link bookmark: the caption of its Text
# field (the bookmark's name; the URL field's caption is "URL") and its
# confirm button.
weavero-bm-link-dialog-text = Text
weavero-bm-link-dialog-apply = Apply

# The hover card of a bookmark: what kind of thing it points at. $kind:
# location (a pinned spot), text (a text selection), collection, library,
# search (a saved search), missing (an item that no longer exists) or item.
weavero-bm-hover-kind = { $kind ->
        [location] Location
        [text] Selected text
        [collection] Collection
        [library] Library
        [search] Saved search
        [missing] Item (not found)
        [session] Session
       *[item] Item
    }
# The hover card's heading for a place in a document. $page: the page label.
weavero-bm-hover-page = Page { $page }
# The hover card's line naming the document an annotation is in. $title: the
# document's title.
weavero-bm-hover-source = in: { $title }
# The button that unfolds or folds a long hover card. $state: collapsed or
# expanded (what the card is now).
weavero-bm-hover-expand = { $state ->
        [expanded] Collapse ▴
       *[collapsed] Expand ▾
    }
# The hover card's last lines. $what: default (the name the bookmark would
# have without the user's renaming), created (when the item was added to
# Zotero) or bookmarked (when the bookmark was made); $value: the name or the
# date.
weavero-bm-hover-meta = { $what ->
        [default] Default: { $value }
        [created] Created: { $value }
       *[bookmarked] Bookmarked: { $value }
    }

# Notes shown on the pane's strip after a bookmark action. $page: the page
# label.
weavero-bm-note-pinned-page = Bookmark pinned on page { $page }. Drag the pin to adjust.
weavero-bm-note-pinned = Bookmark pinned. Drag the pin to adjust.
weavero-bm-note-added-pin = Bookmark added. Drag the pin to adjust.
weavero-bm-note-added-selection = Bookmark added from selection.
weavero-bm-note-text-not-located = The bookmarked text could not be located.
weavero-bm-note-no-text-stayed = No text there — the bookmark stayed put.
# Copy to Outline on bookmarks: none had a text region, or how many became
# outline entries ($count).
weavero-bm-note-copy-nothing = Nothing to copy — no selection region on the bookmark.
weavero-bm-note-copied-outline = { $count ->
        [1] Copied { $count } bookmark to the outline.
       *[other] Copied { $count } bookmarks to the outline.
    }

# Submenus of a bookmark's right-click menu in the reader (the reader's
# menus take the label as plain text): add a bookmark here, or to the
# library.
weavero-menu-bm-add-bookmark-more =
    .label = Add Bookmark…
weavero-menu-bm-add-library-bookmark =
    .label = Add Library Bookmark…
# The right-click menu of the reader's page thumbnails. $count: the selected
# pages.
weavero-menu-bm-thumb-add-pages =
    .label = { $count ->
        [1] Add This Page to Bookmarks
       *[other] Add These { $count } Pages to Bookmarks
    }

# ---- Reader panels, shared words (reader-panels.ts) ----

# The default name of an entry or a bookmark made from a text selection
# whose text is empty.
weavero-rpanel-selection-default = Selection
# The default name of an outline entry or a bookmark pinned to a spot of a
# web snapshot or an EPUB (no page to name it by).
weavero-rpanel-pinned-spot = Pinned spot
# Where an entry or a bookmark points within its page: a tooltip on the
# row's icon, and the choices of the Edit Position dialog. $anchor: point (a
# pinned spot), top or bottom.
weavero-rpanel-anchor = { $anchor ->
        [point] Pinned spot
        [bottom] Bottom of page
       *[top] Top of page
    }
# The page number at the right of an outline entry or a bookmark. $page: the
# page label.
weavero-rpanel-page-short = p. { $page }
# Tooltip of a pin drawn on the page that can be dragged.
weavero-rpanel-pin-drag-tip = Drag to move

# Headings and rows of the right-click menus of the Outline and Bookmarks
# tabs: the page numbers beside the entries, shown or hidden in this
# document.
weavero-rpanel-page-numbers = Page numbers
weavero-rpanel-page-numbers-show = Show
weavero-rpanel-page-numbers-hide = Hide
# A sort menu's heading (the annotations' and the bookmarks').
weavero-rpanel-sort-by = Sort by

# The header buttons of the reader's filter popups (annotations, bookmarks):
# clear every filter and keep the popup open (the button's text, tooltip and
# spoken name), or clear and close it (the red ×).
weavero-rpanel-filter-clear = Clear
    .title = Clear all filters (keep this window open)
    .aria-label = Clear all filters
weavero-rpanel-filter-clear-close = Clear and Close

# Notes shown on the pane's strip while placing a pin or picking text.
weavero-rpanel-note-select-text = Select text in the document (Esc to cancel).
weavero-rpanel-note-cancelled = Cancelled.
weavero-rpanel-note-drop-pin = Move to a spot and click to drop the pin (Esc to cancel).
weavero-rpanel-note-pin-cancelled = Pin cancelled.
weavero-rpanel-note-no-text = No text at that point.
weavero-rpanel-note-no-position = Could not read that position.
weavero-rpanel-note-rm-jump = Turn off Reading Mode to jump to this location.

# An annotation's type name, the default name of a bookmark of an
# annotation with no text or comment (and the kind shown in its hover
# card). $type: highlight, underline, note, text, image, ink, or another
# value for an unknown type.
weavero-rpanel-ann-kind = { $type ->
        [highlight] Highlight
        [underline] Underline
        [note] Note
        [text] Text annotation
        [image] Image annotation
        [ink] Ink annotation
       *[other] Annotation
    }

# The Edit Position dialog (an outline entry's page and place; a page
# bookmark's name, page, place and comment): its field captions, the button
# that puts the default name back, its OK button.
weavero-rpanel-dialog-name = Name
weavero-rpanel-dialog-reset-name = Reset
weavero-rpanel-dialog-position = Position
weavero-rpanel-dialog-ok = OK
# The page field's caption. $count: the document's page count, or 0 when
# unknown; $max: the same count as printed (no digit grouping, as the number
# box beside it).
weavero-rpanel-dialog-page = { $count ->
        [0] Page
       *[other] Page (1–{ $max })
    }
# The default name a page bookmark would take, under the Name field. $name:
# that name ("Page 12").
weavero-rpanel-dialog-default-name = Default name: { $name }

# View -> Layout, in a reader tab: the reader's own panes (a checkbox each).
# "Outline Pane" is Better Notes' pane in a note tab.
weavero-rpanel-layout-sidebar =
    .label = Sidebar
weavero-rpanel-layout-outline =
    .label = Outline Pane
weavero-rpanel-layout-context-pane =
    .label = Context Pane
weavero-rpanel-layout-selector =
    .label = Colour and Tag Selector
# The Layout submenu of a separate reader window's View menu, when no main
# window gives Zotero's own word.
weavero-rpanel-layout-menu =
    .label = Layout

# Tooltip of the pill on the colour and tag selector at the foot of the
# annotations pane. $state: open; folded; or folded-marked (folded while a
# colour or tag is selected).
weavero-rpanel-selector-handle-tip = { $state ->
        [folded-marked] Show the colour and tag selector (a selection is active: it filters the pane and the document)
        [folded] Show the colour and tag selector
       *[open] Hide the colour and tag selector
    }

# The reader's page-thumbnail menu: copies zotero:// links to the selected
# pages. $count: the selected pages.
weavero-rpanel-thumb-copy-links =
    .label = { $count ->
        [1] Copy Link to This Page
       *[other] Copy Links to { $count } Pages
    }

# ---- Annotations pane: sort and dates (reader-panels.ts) ----

# The bar above the annotations list while a sort is in force: its title,
# the dropdown's tooltip, and the arrow that flips the direction.
weavero-rpanel-ann-title = Annotations
weavero-rpanel-ann-sort-tip = Annotation sort
weavero-rpanel-ann-sort-direction = Toggle sort direction
# A sort field, on the bar and in the sort menu (right-click the Annotations
# tab). $field: position, dateAdded, dateModified or manual.
weavero-rpanel-ann-sort-field = { $field ->
        [position] Position
        [dateAdded] Date Added
        [dateModified] Date Modified
        [manual] Manual
       *[other] { $field }
    }
# The sort menu's row for the order the user dragged the cards into.
weavero-rpanel-ann-sort-manual-row = Manual (drag to reorder)
# The sort menu's heading over the dates shown on the cards.
weavero-rpanel-ann-show-on-cards = Show on cards
# The date lines at the bottom of an annotation card. $date: the date.
weavero-rpanel-ann-date-added = Added: { $date }
weavero-rpanel-ann-date-modified = Modified: { $date }
# The tooltip of the card's header and date lines. $date: the full date and
# time (and, for the modification in a group library, who made it).
weavero-rpanel-ann-date-added-full = Date Added: { $date }
weavero-rpanel-ann-date-modified-full = Date Modified: { $date }

# ---- Annotation filters: the reader's funnel and the annotations pane's (reader-panels.ts) ----

# Tooltip of the funnel on the reader's toolbar.
weavero-annfilter-toolbar-tip = Filter annotations
# The filter popup's title: the pane's own funnel (list), which filters only
# the annotations pane, or the reader toolbar's (reader), which also hides
# them on the page. Also the pane funnel's spoken name.
weavero-annfilter-popup-title = { $kind ->
        [list] Filter Annotations Pane
       *[reader] Filter Annotations
    }
# The popup with no annotation in the document.
weavero-annfilter-empty = No annotations in this document.

# Tooltip of the pane's funnel: the first line, then what the filter does in
# this document. $state: departs (this document has its own filter) or
# default (it follows the default filter); $hidden: annotations hidden from
# the pane.
weavero-annfilter-pane-tip-head = Filter Annotations Pane (the document keeps every annotation)
weavero-annfilter-pane-tip-state = { $state ->
        [departs] { $hidden ->
            [0] This document departs from the default — every annotation shown
            [1] This document departs from the default — hides { $hidden } annotation here
           *[other] This document departs from the default — hides { $hidden } annotations here
        }
       *[default] { $hidden ->
            [0] Following the default — every annotation shown
            [1] Following the default — hides { $hidden } annotation here
           *[other] Following the default — hides { $hidden } annotations here
        }
    }

# The pane popup's header buttons while a default filter exists: Clear All
# (this document shows everything, over the default), Reset (back to the
# default) and the red × (back to the default, then close).
weavero-annfilter-clear-all = Clear All
    .title = Show every annotation in this document. This document's own choice: the default stays as it is; Reset follows it again.
weavero-annfilter-reset = Reset
    .title = Back to Default
weavero-annfilter-back-close = Back to Default and Close

# The pane popup's footer: how many annotations the filter hides. $hidden:
# the hidden ones; $total: all annotations of the document.
weavero-annfilter-count = { $hidden ->
        [0] Every annotation shown
       *[other] { $hidden } of { $total } hidden from the pane
    }
    .title = The document still holds every annotation; only this pane is filtered.
# The footer's scope line. $scope: document (this document has its own
# filter) or default (the filter shown is the default of every document).
weavero-annfilter-scope = { $scope ->
        [document] This Document Only
       *[default] Default for All Documents
    }
    .title = { $scope ->
        [document] This document has its own filter; other documents follow the default.
       *[default] This filter is the default every document starts from.
    }
# The footer's note on the default filter where this document departs from
# it. $all: yes when the default shows everything; $parts: what the default
# filter sets, as a list of the short labels below; $hidden: the
# annotations the default would hide in this document.
weavero-annfilter-default-note = { $all ->
        [yes] { $hidden ->
            [0] Default: everything · hides none here
           *[other] Default: everything · hides { $hidden } here
        }
       *[no] { $hidden ->
            [0] Default: { $parts } · hides none here
           *[other] Default: { $parts } · hides { $hidden } here
        }
    }
# The note's tooltip: this line, the default's short labels one per line (or
# the next message), then the last line.
weavero-annfilter-default-note-tip = The default filter, which this document does not use:
weavero-annfilter-default-shows-everything = (shows everything)
weavero-annfilter-default-note-reset = Reset applies it here.
# The footer's buttons: make this document's filter the default, or clear
# the default.
weavero-annfilter-use-default = Use as Default
    .title =
        Make this filter, exactly as it stands, the default for every document
        Alt+click to ADD its chips to the existing default instead of replacing it
weavero-annfilter-clear-default = Clear Default
    .title = Show every annotation in every document again (clears the default, not this document)
# Added to the tooltip of a chip that belongs to the default filter.
weavero-annfilter-part-of-default = Part of the default filter

# Short labels of what a filter sets, listed in the footer's note (one per
# chip). A chip excluded with Alt+click reads "not ..."; $name: the chip's
# label.
weavero-annfilter-desc-not = not { $name }
# A person chip. $who: added or modified; $name: the person.
weavero-annfilter-desc-person = { $who ->
        [added] added by { $name }
       *[modified] modified by { $name }
    }
# A Has / No chip. $flag: comment, tag, related, link (an external link),
# itemLinks or backlinks; $has: yes (Has ...) or no (No ...).
weavero-annfilter-flag = { $flag ->
        [comment] { $has ->
            [yes] Has Comment
           *[no] No Comment
        }
        [tag] { $has ->
            [yes] Has Tag
           *[no] No Tag
        }
        [related] { $has ->
            [yes] Has Related
           *[no] No Related
        }
        [link] { $has ->
            [yes] Has External Link
           *[no] No External Link
        }
        [itemLinks] { $has ->
            [yes] Has Item Links
           *[no] No Item Links
        }
       *[backlinks] { $has ->
            [yes] Has Backlinks
           *[no] No Backlinks
        }
    }
# A time unit, abbreviated, in these short labels. $unit: m (minutes), h
# (hours), y (years) or d (days).
weavero-annfilter-unit-short = { $unit ->
        [m] min
        [h] h
        [y] y
       *[d] d
    }
# A date chip: the last N units. $field: added or modified; $neg: yes when
# excluded (outside the window); $count: N; $unit as just above.
weavero-annfilter-desc-date-last = { $field ->
        [added] { $neg ->
            [yes] Added: not last { $count } { weavero-annfilter-unit-short }
           *[no] Added: last { $count } { weavero-annfilter-unit-short }
        }
       *[modified] { $neg ->
            [yes] Modified: not last { $count } { weavero-annfilter-unit-short }
           *[no] Modified: last { $count } { weavero-annfilter-unit-short }
        }
    }
# A date chip: a custom range. $field, $neg as above; $from, $to: the dates
# (… when open).
weavero-annfilter-desc-date-range = { $field ->
        [added] { $neg ->
            [yes] Added: not { $from } to { $to }
           *[no] Added: { $from } to { $to }
        }
       *[modified] { $neg ->
            [yes] Modified: not { $from } to { $to }
           *[no] Modified: { $from } to { $to }
        }
    }

# Tooltip of a colour chip or an annotation-type chip. $name: the colour's
# or the type's name (or a hex code for a colour outside Zotero's palette).
weavero-annfilter-chip-tip = { $name }
# The black colour chip's name, when Zotero's palette gives none.
weavero-annfilter-color-black = Black
# Tooltip of a tag chip. $tag: the tag.
weavero-annfilter-tag-tip = Tag: { $tag }
# Tooltip of a Has tile. $tile: comment, tag, related, link (a link leaving
# Zotero), itemLinks or backlinks.
weavero-annfilter-tile-tip = { $tile ->
        [comment] Has Comment — annotations with non-empty comment text.
        [tag] Has Tag — annotations with at least one tag.
        [related] Has Related — annotations with at least one related-item link.
        [link] Has External Link — annotations whose comment contains a link that leaves Zotero (https://, mailto:, app links); a zotero:// link counts under Has Item Links.
        [itemLinks] Has Item Links — annotations whose comment links another Zotero item.
       *[backlinks] Has Backlinks — annotations another comment or note links to.
    }
# Headings over the people rows and the date rows. $head: addedBy, modifiedBy
# or date.
weavero-annfilter-head = { $head ->
        [addedBy] Added by
        [modifiedBy] Modified by
       *[date] Date
    }
# Tooltip of a person chip. $who: added or modified; $name: the person.
weavero-annfilter-person-tip = { $who ->
        [added] Added by { $name }
       *[modified] Modified by { $name }
    }

# The date rows. A row's label. $field: added or modified.
weavero-annfilter-date-field = { $field ->
        [added] Added
       *[modified] Modified
    }
# A time unit, in full: the unit button and its menu. $unit: m, h, y or d.
weavero-annfilter-unit = { $unit ->
        [m] minutes
        [h] hours
        [y] years
       *[d] days
    }
# The rolling window: the Last chip (then a number box and the unit button)
# and its tooltip. $field: added or modified; $unit: the unit in force.
weavero-annfilter-date-last = Last
weavero-annfilter-date-last-tip = { $field ->
        [added] Added within the last N { weavero-annfilter-unit }
       *[modified] Modified within the last N { weavero-annfilter-unit }
    }
# The number box's spoken name. $field: added or modified.
weavero-annfilter-date-window-aria = { $field ->
        [added] Added window size
       *[modified] Modified window size
    }
# Tooltip of the unit button.
weavero-annfilter-unit-tip = Unit of the window
# The Custom chip (a date range) and its tooltip. $field: added or modified.
weavero-annfilter-date-custom = Custom
weavero-annfilter-date-custom-tip = { $field ->
        [added] Custom added date range
       *[modified] Custom modified date range
    }
# The range's two bounds, before each date box. $bound: from or to.
weavero-annfilter-bound = { $bound ->
        [from] from
       *[to] to
    }
# A date box's spoken name. $field: added or modified; $bound: from or to.
weavero-annfilter-range-aria = { $field ->
        [added] { $bound ->
            [from] Added range from
           *[to] Added range to
        }
       *[modified] { $bound ->
            [from] Modified range from
           *[to] Modified range to
        }
    }
# Heading of the calendar opened from a date box. $field, $bound as above.
weavero-annfilter-cal-head = { $field ->
        [added] { $bound ->
            [from] Added — from
           *[to] Added — to
        }
       *[modified] { $bound ->
            [from] Modified — from
           *[to] Modified — to
        }
    }
# A date box's tooltip: a date that contradicts the other bound is not used.
# $bound: from or to.
weavero-annfilter-bound-invalid = { $bound ->
        [from] Not applied — after the 'to' date
       *[to] Not applied — before the 'from' date
    }
# A date box's tooltip while its date filters. $bound: from or to; $date:
# the date.
weavero-annfilter-bound-applied = { $bound ->
        [from] Filtering from { $date }
       *[to] Filtering to { $date }
    }
# Tooltip of the × after a date box. $bound: from or to.
weavero-annfilter-bound-clear = { $bound ->
        [from] Clear from
       *[to] Clear to
    }
# Tooltip of a calendar day that would put the range upside down.
weavero-annfilter-cal-conflict = Would conflict with the other bound

# The checkbox at the foot of the toolbar funnel's popup, and its tooltip.
weavero-annfilter-hide-reader = Hide Annotations in the Reader
    .title = Hide the annotation marks in the document view (the sidebar list is unaffected).

# ---- Outline: the reader's Outline pane (reader-panels.ts) ----

# The pane's title.
weavero-outline-title = Outline
# Weavero's own Outline tab in the reader sidebar's tab strip, shown only while
# another plugin hides Zotero's Outline button: its tooltip and accessible name.
weavero-outline-entry-tip = Outline (Weavero)
# The header's + button.
weavero-outline-add-tip = Add a new outline entry
# The source chip at the right of the header: where the outline comes from.
# $source: embedded (the document's own), weavero (the outline the user edited:
# "Edited"), zotero (Zotero's own outline, as Zotero stores it), none,
# readingMode (made by Reading Mode) or extracted (Weavero's, detected from
# Zotero's structure data).
weavero-outline-source = { $source ->
        [embedded] Embedded
        [weavero] Edited
        [zotero] Zotero
        [none] None
        [readingMode] Reading Mode
       *[extracted] Extracted
    }
# The source chip's tooltip (outline2.5; MJT 2026-11-24: "The tooltip should
# explain what each label means"): its first line. $switch: yes when a click
# switches the source (the document has more than one), else no.
weavero-outline-source-head = { $switch ->
        [yes] The outline’s source (click to switch):
        [menu] The outline’s source (click for its menu):
       *[no] The outline’s source:
    }
# What each source is, after its name in the chip's tooltip and on the rows
# of its menu (lower case: it follows "Name: "). $source as in
# weavero-outline-source.
weavero-outline-source-meaning = { $source ->
        [embedded] the outline saved inside the document file
        [weavero] your edited copy of this outline
        [zotero] Zotero’s own extracted outline, unchanged
        [zoteroSame] Zotero’s own extracted outline, unchanged — Weavero’s extraction is identical for this PDF
        [embeddedSame] the outline saved inside the document file — Weavero’s extraction is identical for this PDF
        [embeddedFirst] the outline saved inside the document file — shown first: Weavero’s extraction disagrees with it
        [none] no outline was found in this document
        [readingMode] the headings of Reading Mode’s text (Reading Mode only)
       *[extracted] Weavero’s outline, built from Zotero’s structure data for this PDF
    }
# One source in the chip's tooltip and on a menu row: $label is its name
# (weavero-outline-source), $meaning what it is (weavero-outline-source-
# meaning). $current: yes on the source shown (marked), else no.
# (weavero-outline-source-meaning's zoteroSame: Zotero's outline when Weavero's
# extraction came out identical to it, so no separate Extracted is offered.)
# (embeddedSame: the file's own outline when Weavero's extraction came out identical to it;
# embeddedFirst: shown first because Weavero's extraction disagrees with the file's good bookmarks.)
weavero-outline-source-line = { $current ->
        [yes] ✓ { $label }: { $meaning }
       *[no] { $label }: { $meaning }
    }
# The chip's tooltip, last line: what its right-click menu offers. $can: export
# (a PDF with this outline), delete (the edited outline) or both.
weavero-outline-source-actions-hint = { $can ->
        [export] Right-click to export a PDF with this outline.
        [both] Right-click to export a PDF with this outline or to delete the edited outline.
       *[delete] Right-click to delete the edited outline.
    }
# Export PDF with Outline…: the question. One message per sentence.
weavero-outline-pdf-ask-title = Export a PDF with this outline
weavero-outline-pdf-ask-new-file = Weavero writes a new PDF in the folder you choose. The PDF in Zotero is not changed.
weavero-outline-pdf-ask-entries = { $count ->
        [1] The outline has { $count } entry.
       *[other] The outline has { $count } entries.
    }
weavero-outline-pdf-ask-no-place = { $count ->
        [1] { $count } entry has no place in the PDF: it is exported without a link.
       *[other] { $count } entries have no place in the PDF: they are exported without a link.
    }
weavero-outline-pdf-ask-past-end = { $count ->
        [1] { $count } entry points to a page this PDF does not have: it leads to the last page.
       *[other] { $count } entries point to pages this PDF does not have: they lead to the last page.
    }
weavero-outline-pdf-ask-replaces = This PDF already has an outline of its own. In the new PDF, this outline replaces it.
weavero-outline-pdf-ask-names = Annotations from a group library carry the names of the members who made them.
# The checkbox, never ticked by itself. $count: the annotations.
weavero-outline-pdf-ask-annotations = Include Zotero annotations ({ $count })
weavero-outline-pdf-ask-ok = Choose Location…
# The title of an entry that has none.
weavero-outline-pdf-untitled = Untitled
# Short notes in the outline pane. $name: the new file's name.
weavero-outline-pdf-working = Exporting the PDF…
weavero-outline-pdf-done = Exported: { $name }
# A PDF that is refused: this line, then its reason, then “unchanged”.
weavero-outline-pdf-refused = An outline cannot be added safely to this PDF.
weavero-outline-pdf-reason = { $why ->
        [encrypted] It is encrypted: a password or restrictions protect it.
        [signed] It is digitally signed. After any addition, PDF readers could report that it was changed since it was signed.
        [certified] It is certified by its author, who limited the changes it allows.
        [xfa] It is an XFA form, whose pages are not stored as in other PDFs.
        [damaged] Its structure is damaged. PDF readers can open it by guessing, but each may guess differently.
        [not-pdf] The file is not a PDF, or its end is missing.
        [too-large] It is too large, or so built that some PDF readers could not open the new file.
        [missing] Its file is not on this computer.
       *[unsupported] It uses a PDF feature that Weavero does not support yet.
    }
weavero-outline-pdf-failed = The PDF could not be exported.
# Why the new file could not be written, between “failed” and “unchanged”. $name: the file to replace.
weavero-outline-pdf-not-written = { $why ->
        [full] There is not enough free space on this disk.
        [access] Weavero is not allowed to write in this folder.
       *[busy] “{ $name }” could not be replaced. It may be open in another program.
    }
weavero-outline-pdf-unchanged = No PDF was exported, and the original PDF is unchanged.
# A place that is refused, then “place-again”. $name: the file name chosen.
weavero-outline-pdf-place = { $why ->
        [original] This is the original PDF. Weavero never writes over it.
        [linked] This file is linked in Zotero. Weavero never writes over it.
        [linked-folder] This folder is in the base directory of your linked files, which Weavero leaves as it is.
        [zotero-folder] This folder is in Zotero’s data directory, which Weavero leaves as it is.
        [unsure] Weavero could not check whether this file is linked in Zotero, so it does not write over it.
       *[exists] A file named “{ $name }” is already there.
    }
weavero-outline-pdf-place-again = Choose another location or name. Nothing was written.
# Weavero's extracted outline: the entry it adds at a reference list that has no title (outline2.10).
weavero-outline-references = References
# A developer tool (outline-extraction evaluation): the header button's
# tooltip. $verdict: good, bad, scan (no text layer) or none.
weavero-outline-eval-tip = { $verdict ->
        [good] Evaluate this outline’s extraction (developer tool): marked Good
        [bad] Evaluate this outline’s extraction (developer tool): marked Bad
        [scan] Evaluate this outline’s extraction (developer tool): marked Scan (no text layer)
       *[none] Evaluate this outline’s extraction (developer tool): not marked
    }

# The empty pane. $state: curated (an empty Weavero outline), extracting
# (Zotero is still looking for one) or none.
weavero-outline-empty = { $state ->
        [curated] Your outline is empty.
        [extracting] Extracting outline…
       *[none] No outline for this document.
    }
# Under an empty Weavero outline: how to add entries (names the menu entry).
weavero-outline-empty-hint = Select text in the document, then right-click → { weavero-menu-reader-add-selection-outline.label }.
# The button that starts a Weavero outline in a document without one.
weavero-outline-create-button = Create an Outline
    .title = Start an editable outline for this document
# A search in the pane that finds no entry.
weavero-outline-search-no-match = No outline entries match the search.

# Tooltips on an entry's row: its title, the icon of a "box" entry (a
# sidebar or a box in the document).
weavero-outline-row-tip = Double-click to rename, right-click for more
weavero-outline-kind-box-tip = Sidebar / box
# The name given to an entry pinned to a spot of a PDF. $page: the page
# label.
weavero-outline-pin-title = Page { $page } pin

# The Outline tab's right-click menu: headings, the shortcut hint of the
# expand/collapse rows ($key: + or −, after the double-click on the row it
# would perform), the text sizes. $size: zotero (the size of Zotero's own
# outline), itemPane (the item pane's) or fixed (a size in pixels, in a
# submenu).
weavero-outline-entries-tree = Entries Tree
weavero-outline-hint-dblclick = Double-click, { $key }
weavero-outline-text-size = Text size
weavero-outline-size = { $size ->
        [zotero] Zotero Outline
        [itemPane] Zotero Item Pane
       *[fixed] Fixed
    }
# The same sizes with their current pixel size. $px: the size in pixels.
weavero-outline-size-label = { $size ->
        [zotero] Zotero Outline, { $px } px
       *[itemPane] Zotero Item Pane, { $px } px
    }

# Tooltip of an entry's "Reset to Original Name and Region" menu row.
# $exact: yes when the original region is known exactly (else it is
# detected again from the name); $name: the original name.
weavero-outline-reset-original-tip = { $exact ->
        [yes] Name and region back to the original: “{ $name }”.
       *[no] Name back to “{ $name }”; the region is detected again from that name.
    }

# The confirm dialog of "Delete Weavero Outline…": the question, then what
# is lost and how to get it back. $what: the counts below, joined by ", ";
# $accel: the Undo shortcut, or none.
weavero-outline-revert-question = Delete the edited outline of this document?
weavero-outline-revert-detail = { $accel ->
        [none] Your edited outline ({ $what }) is deleted; Undo in this tab brings it back. The document's own outline is not changed.
       *[other] Your edited outline ({ $what }) is deleted; Undo ({ $accel }) in this tab brings it back. The document's own outline is not changed.
    }
# The counts in that message. $what: entries (all of them), renamed, or
# added (by the user); $count: how many.
weavero-outline-revert-count = { $what ->
        [renamed] { $count } renamed
        [added] { $count } added by you
       *[entries] { $count } entries
    }

# The title prompt of a new entry (the dialog's title is "Weavero").
weavero-outline-prompt-new-title = New outline entry title:
# The Edit Position dialog of a page entry: its title.
weavero-outline-edit-position-title = Edit Position

# The region editor (handles on the page around an entry's or a bookmark's
# text): its buttons, and the note shown while it is open. $what: title (an
# outline entry) or label (a bookmark), what Save Region and Text reloads.
weavero-outline-region-save-text = Save Region and Text
weavero-outline-region-save = Save Region
weavero-outline-note-region-editor = { $what ->
        [label] Drag the handles to reshape the region — { weavero-outline-region-save-text } also reloads the label; { weavero-outline-region-save } keeps it. (Enter = { weavero-outline-region-save-text }, Esc = cancel.)
       *[title] Drag the handles to reshape the region — { weavero-outline-region-save-text } also reloads the title; { weavero-outline-region-save } keeps it. (Enter = { weavero-outline-region-save-text }, Esc = cancel.)
    }

# Notes shown on the pane's strip. $title: an entry's title; $page: a page
# label; $anchor: top or bottom (of the page); $text: the start of the
# selected text.
weavero-outline-note-added-selection = Added “{ $title }” from the selection.
weavero-outline-note-added-selection-text = Added “{ $title }” from selection ({ $text }).
weavero-outline-note-added-selection-plain = Added “{ $title }” from selection.
weavero-outline-note-added-anchor = { $anchor ->
        [bottom] Added “{ $title }” → bottom of page { $page }.
       *[top] Added “{ $title }” → top of page { $page }.
    }
weavero-outline-note-position = { $anchor ->
        [bottom] Position: bottom of page { $page }.
       *[top] Position: top of page { $page }.
    }
weavero-outline-note-pinned = Pinned. Type its title (Enter to keep); drag the pin to adjust.
weavero-outline-note-target-pinned-page = Target pinned on page { $page }. Drag the pin to adjust.
weavero-outline-note-target-pinned = Target pinned. Drag the pin to adjust.
weavero-outline-note-pin-saved = Pin position saved.
weavero-outline-note-target-selection = Target set from selection.
weavero-outline-note-no-pin-rm = Pins can’t be placed in Reading Mode.
weavero-outline-note-anchor-pdf-only = Page anchors are for PDFs only.
weavero-outline-note-pin-gone = This pin's target is no longer in the document — the page rendered differently. Drag a new pin to re-anchor it.
weavero-outline-note-entry-gone = This entry's target is no longer in the document.
weavero-outline-note-outline-changed = The outline has just changed — nothing was edited.
weavero-outline-note-rm-not-found = Couldn’t locate this entry in the Reading Mode text.
weavero-outline-note-rm-not-ready = Reading Mode view not ready.
weavero-outline-note-rm-unmapped = Couldn’t map that selection back to the document.
weavero-outline-note-text-not-found-doc = Couldn’t find that text in the document — the region is unchanged.
weavero-outline-note-text-not-found-page = Couldn’t find that text on the page — the region is unchanged.
weavero-outline-note-no-anchor = Couldn’t anchor to that text.
weavero-outline-note-open-pdf-view = Open the PDF view to edit the region.
weavero-outline-note-no-selectable-text = This page has no selectable text to snap to.
# After a rename: names the menu entry that moves the highlight.
weavero-outline-note-title-updated = Title updated. To move the highlight to match, right-click → { weavero-menu-outline-redetect-region.label }.
# Fix Spacing: how many titles it changed ($count), or none (names the menu
# entry that dismisses the offer).
weavero-outline-note-spacing-cleaned = { $count ->
        [1] Cleaned spacing on { $count } title.
       *[other] Cleaned spacing on { $count } titles.
    }
weavero-outline-note-spacing-unchanged = Nothing changed — if a title is already correct, use “{ weavero-menu-outline-spacing-correct.label }” to dismiss.

# The keyboard shortcuts for adding entries (set in Settings): an action's
# name. $action: selection, pin, anchorTop or anchorBottom.
weavero-outline-key-action = { $action ->
        [selection] Add Selected Text to Outline
        [pin] Pin a Spot to Outline
        [anchorTop] Add Top of Page to Outline
       *[anchorBottom] Add Bottom of Page to Outline
    }
# The space bar's name in a shortcut (Ctrl+Space).
weavero-outline-key-space = Space
# What already uses a combination the user records, said in Settings
# ("... is already used by <this>"). $owner names it.
weavero-outline-key-owner = { $owner ->
        [hand] the reader’s Hand tool (and Read Aloud highlight)
        [select] the reader’s Select tool
        [read-aloud] Read Aloud (underline)
        [next-page] next page
        [previous-page] previous page
        [rotate] rotate pages
        [pdf-sidebar] the PDF sidebar
        [colors] the annotation colours
        [navigation] reading and navigation in the reader
        [text-selection] text selection in the reader
        [annotation-tools] the reader’s annotation tools
        [back-forward] Back / Forward in the reader
        [redo] Redo
        [find-previous] Find Previous
        [reopen-tab] Reopen Closed Tab
        [select-all] Select All
        [undo] Undo
        [find] Find
        [find-next] Find Next
        [print] Print
        [copy] Copy
        [cut] Cut
        [paste] Paste
        [close-tab] Close Tab
        [new-main-window] New Main Window
        [zoom-in] Zoom In
        [zoom-out] Zoom Out
        [reset-zoom] Reset Zoom
        [back] Back
        [forward] Forward
        [next-tab] the next tab
        [switch-tabs] switching tabs
       *[menu] a Zotero menu shortcut
    }
# The same, for one of Zotero's configurable shortcuts. $command: its name
# as Zotero's command id spells it ("New note").
weavero-outline-key-owner-zotero = Zotero’s “{ $command }” shortcut (Settings → Advanced → Shortcuts)
# The same, for a menu entry of the main window. $label: the entry.
weavero-outline-key-owner-menu-item = the menu item “{ $label }”
# The same, for another of these outline shortcuts. $label: its action.
weavero-outline-key-owner-action = “{ $label }”

# ---- Undo: steps and the History menu (bookmarks.ts, reader-panels.ts) ----

# The name of an undo step on Weavero's outline, as the History menu, the
# Undo/Redo arrows and Edit -> Undo show it ("Undo Add Outline Entry").
# $action: add, delete, rename, move or edit; $count: the entries changed.
weavero-undo-outline-entries = { $action ->
        [add] { $count ->
            [1] Add Outline Entry
           *[other] Add { $count } Outline Entries
        }
        [delete] { $count ->
            [1] Delete Outline Entry
           *[other] Delete { $count } Outline Entries
        }
        [rename] { $count ->
            [1] Rename Outline Entry
           *[other] Rename { $count } Outline Entries
        }
        [move] { $count ->
            [1] Move Outline Entry
           *[other] Move { $count } Outline Entries
        }
       *[edit] { $count ->
            [1] Edit Outline Entry
           *[other] Edit { $count } Outline Entries
        }
    }
# A step that made several kinds of change; the steps that start and delete
# the whole Weavero outline of a document.
weavero-undo-outline-mixed = Edit Outline
# Steps in the undo list: an item chosen for a reference; a choice forgotten.
weavero-undo-refs-choose = Choose Item for Reference
weavero-undo-refs-decide = Let Weavero Decide
weavero-undo-outline-create = Create Edited Outline
weavero-undo-outline-remove = Delete Edited Outline
# A step on bookmarks, or on bookmark folders. $action: add, delete,
# rename, move or edit; $count: how many changed.
weavero-undo-bm-bookmarks = { $action ->
        [add] { $count ->
            [1] Add Bookmark
           *[other] Add { $count } Bookmarks
        }
        [delete] { $count ->
            [1] Delete Bookmark
           *[other] Delete { $count } Bookmarks
        }
        [rename] { $count ->
            [1] Rename Bookmark
           *[other] Rename { $count } Bookmarks
        }
        [move] { $count ->
            [1] Move Bookmark
           *[other] Move { $count } Bookmarks
        }
       *[edit] { $count ->
            [1] Edit Bookmark
           *[other] Edit { $count } Bookmarks
        }
    }
weavero-undo-bm-folders = { $action ->
        [add] { $count ->
            [1] Add Folder
           *[other] Add { $count } Folders
        }
        [delete] { $count ->
            [1] Delete Folder
           *[other] Delete { $count } Folders
        }
        [rename] { $count ->
            [1] Rename Folder
           *[other] Rename { $count } Folders
        }
        [move] { $count ->
            [1] Move Folder
           *[other] Move { $count } Folders
        }
       *[edit] { $count ->
            [1] Edit Folder
           *[other] Edit { $count } Folders
        }
    }
weavero-undo-bm-mixed = Edit Bookmarks

# The reader's own steps on annotations, named by Weavero. The annotations'
# kind, used inside the messages below: $type: highlight, underline, note,
# text, image, ink, or other (several kinds, or unknown); $count: how many
# annotations.
weavero-undo-ann-kind = { $type ->
        [highlight] { $count ->
            [1] Highlight Annotation
           *[other] Highlight Annotations
        }
        [underline] { $count ->
            [1] Underline Annotation
           *[other] Underline Annotations
        }
        [note] { $count ->
            [1] Note Annotation
           *[other] Note Annotations
        }
        [text] { $count ->
            [1] Text Annotation
           *[other] Text Annotations
        }
        [image] { $count ->
            [1] Image Annotation
           *[other] Image Annotations
        }
        [ink] { $count ->
            [1] Ink Annotation
           *[other] Ink Annotations
        }
       *[other] { $count ->
            [1] Annotation
           *[other] Annotations
        }
    }
# A step: $action: add, delete, convert, merge, move (dragged), resize or
# edit; $type and $count as above.
weavero-undo-ann-step = { $action ->
        [add] { $count ->
            [1] Add { weavero-undo-ann-kind }
           *[other] Add { $count } { weavero-undo-ann-kind }
        }
        [delete] { $count ->
            [1] Delete { weavero-undo-ann-kind }
           *[other] Delete { $count } { weavero-undo-ann-kind }
        }
        [convert] { $count ->
            [1] Convert { weavero-undo-ann-kind }
           *[other] Convert { $count } { weavero-undo-ann-kind }
        }
        [merge] { $count ->
            [1] Merge { weavero-undo-ann-kind }
           *[other] Merge { $count } { weavero-undo-ann-kind }
        }
        [move] { $count ->
            [1] Move { weavero-undo-ann-kind }
           *[other] Move { $count } { weavero-undo-ann-kind }
        }
        [resize] { $count ->
            [1] Resize { weavero-undo-ann-kind }
           *[other] Resize { $count } { weavero-undo-ann-kind }
        }
       *[edit] { $count ->
            [1] Edit { weavero-undo-ann-kind }
           *[other] Edit { $count } { weavero-undo-ann-kind }
        }
    }
# A step that changed one field of the annotations. $field: comment, tags,
# text, pageNumber, fontSize or position.
weavero-undo-ann-field = { $field ->
        [comment] Comment
        [tags] Tags
        [text] Text
        [pageNumber] Page Number
        [fontSize] Font Size
       *[position] Position
    }
weavero-undo-ann-edit-field = { $count ->
        [1] Edit { weavero-undo-ann-kind } { weavero-undo-ann-field }
       *[other] Edit { weavero-undo-ann-field } of { $count } { weavero-undo-ann-kind }
    }
weavero-undo-ann-change-color = { $count ->
        [1] Change { weavero-undo-ann-kind } Color
       *[other] Change Color of { $count } { weavero-undo-ann-kind }
    }
# A reader step with no name of its own.
weavero-undo-ann-change = Annotation Change

# The plain Undo / Redo (nothing to name), and Undo / Redo with a step's
# name, where this Zotero has no words of its own for them. $dir: undo or
# redo; $label: the step's name.
weavero-undo-plain = { $dir ->
        [undo] Undo
       *[redo] Redo
    }
weavero-undo-action = { $dir ->
        [undo] Undo { $label }
       *[redo] Redo { $label }
    }
# Tooltip of the Undo / Redo arrows on the reader's toolbar. $action:
# "Undo <step>" (or the plain word); $accel: the shortcut.
weavero-undo-button-tip =
    { $action } ({ $accel })
    Right-click: history

# Notes shown on the pane's strip after an undo or a redo. $dir: undo or
# redo; $label: the step's name; $done: the steps run before one failed;
# $count: the steps run.
weavero-undo-note-done = { $dir ->
        [undo] Undone: { $label }
       *[redo] Redone: { $label }
    }
weavero-undo-note-stopped = { $dir ->
        [undo] { $done ->
            [0] Stopped: could not undo { $label }
           *[other] Stopped: could not undo { $label } ({ $done } done)
        }
       *[redo] { $done ->
            [0] Stopped: could not redo { $label }
           *[other] Stopped: could not redo { $label } ({ $done } done)
        }
    }
weavero-undo-note-steps = { $dir ->
        [undo] Undone: { $count } steps
       *[redo] Redone: { $count } steps
    }

# The History menu (right-click the arrows or a pane's header): its
# heading, and the headings of its two lists. $dir: undo or redo.
weavero-undo-history = History
weavero-undo-history-list = { $dir ->
        [undo] Undo history
       *[redo] Redo history
    }
# Which pane a step belongs to (the row's icon tooltip, first in the row's
# tooltip). $stack: reader (annotations), bookmarks-lib (the library's
# bookmarks), bookmarks-doc (this document's) or outline.
weavero-undo-stack = { $stack ->
        [reader] Annotations
        [bookmarks-lib] Bookmarks (library)
        [bookmarks-doc] Bookmarks (this document)
        [refs] References
       *[outline] Outline
    }
# How long ago a step ran, at the right of its row. $unit: now, min, h or
# d; $count: how many.
weavero-undo-ago = { $unit ->
        [now] just now
        [min] { $count } min ago
        [h] { $count } h ago
       *[d] { $count } d ago
    }
# A row's tooltip: what a click undoes (the step, and the $count steps that
# must go with it), then how to tick it. $dir: undo or redo; $stack: the
# pane's name (weavero-undo-stack); $reach: the first message.
weavero-undo-row-reach = { $dir ->
        [undo] { $count ->
            [0] Undo this step
            [1] Undo this step and the { $count } that goes with it
           *[other] Undo this step and the { $count } that go with it
        }
       *[redo] { $count ->
            [0] Redo this step
            [1] Redo this step and the { $count } that goes with it
           *[other] Redo this step and the { $count } that go with it
        }
    }
weavero-undo-row-tip =
    { $stack } — { $reach }
    Ctrl+click or the box: tick it
weavero-undo-row-tip-plain =
    { $reach }
    Ctrl+click or the box: tick it
# Added to that tooltip: why the row cannot go alone. $kind: reader (an
# annotation step) or other; $count: the steps above it.
weavero-undo-row-dependent = { $kind ->
        [reader] { $count ->
            [1] The step above changed the same annotation
           *[other] The steps above changed the same annotations
        }
       *[other] { $count ->
            [1] The step above touched the same entries
           *[other] The steps above touched the same entries
        }
    }
# Tooltip of a row's check box. $state: auto (ticked because a ticked step
# needs it), on (ticked by the user) or off; $dir: undo or redo.
weavero-undo-tick-tip = { $state ->
        [auto] { $dir ->
            [undo] Needed by your pick: undone together
           *[redo] Needed by your pick: redone together
        }
        [on] Ticked
       *[off] { $dir ->
            [undo] Tick to undo with others
           *[redo] Tick to redo with others
        }
    }
# The row that shows older steps ($count: how many more it shows), and its
# hint ($count: how many are left).
weavero-undo-show-older = { $count ->
        [1] Show { $count } older step
       *[other] Show { $count } older steps
    }
weavero-undo-more = { $count } more
# The list's last row, which runs the ticked steps, and its tooltip. $dir:
# undo or redo; $count: the ticked steps.
weavero-undo-run-selected = { $dir ->
        [undo] Undo { $count } selected
       *[redo] Redo { $count } selected
    }
weavero-undo-run-tip = { $dir ->
        [undo] Undo every ticked step, in order
       *[redo] Redo every ticked step, in order
    }

# ---- Reader: comment popup, badges, standalone reader windows (reader.ts) ----

# The comment popup (a click on an annotation's link icon): the button beside
# each extra link that copies it, its tooltip, and the line above the links
# found in the comment's markup but not in its text.
weavero-reader-copy-url = Copy
weavero-reader-copy-url-tip = Copy URL to clipboard
weavero-reader-comment-extra-links = Additional links in comment:

# Tooltip of the link badge drawn over an annotation in an EPUB or snapshot
# page; a click opens the annotation's comment.
weavero-reader-open-comment-tip = Open comment

# A clickable line in a reader sidebar annotation with no comment yet, shown
# when the Annotation Markdown plugin has hidden Zotero's empty comment box;
# a click opens the box to type a comment.
weavero-reader-am-add-comment = Add comment…

# Tooltip of the reader toolbar button, in a standalone reader window, that
# moves the document into a tab of the main window.
weavero-reader-move-to-tab-tip = Move this reader into a tab in the main Zotero window

# The "+" button at the end of a standalone reader window's tab strip: its
# spoken name, and its tooltip. $shortcut: the keyboard shortcut, e.g. Ctrl+T.
weavero-reader-newtab = New tab
weavero-reader-newtab-tip = New tab — open a library item ({ $shortcut })

# A standalone reader window's "List all tabs" popup: tooltip of the gear
# button (display settings of the list), and of the funnel button (filter by
# the kind of document).
weavero-reader-tablist-settings = Tabs menu settings
weavero-reader-tablist-filetype-tip = Filter tabs by attachment file type. Click in the popup to filter, Alt+click to exclude.

# The window buttons at the end of the tab strip of a standalone reader or
# note window whose title bar is hidden (tooltips, also their spoken names).
# Use the words the system and Firefox use for these buttons. Restore replaces
# Maximize while the window is maximized.
weavero-reader-window-minimize = Minimize
weavero-reader-window-maximize = Maximize
weavero-reader-window-restore = Restore
weavero-reader-window-close = Close

# Tooltip (and spoken name) of the ☰ button that opens the application menu
# in a standalone reader or note window without a title bar, as Firefox's ☰
# does.
weavero-reader-app-menu = Open application menu

# Alerts when a main window cannot be turned into a reader window: it is the
# only main window left, or it has no PDF, EPUB or snapshot tab to carry over.
weavero-reader-convert-last-main-window = This is the last main window. Open another main window first, then convert this one.
weavero-reader-convert-no-documents = No document tabs to move — a reader window needs at least one open PDF, EPUB or snapshot tab.

# ---- Related items popup in the reader (reader.ts) ----

# The popup listing an annotation's related items (Zotero's Related): the "+"
# button in its header, which adds a related item (spoken name, then tooltip).
weavero-related-add-label = Add related item
weavero-related-add-tip = Add related item…
# The popup's line when the annotation has no related item.
weavero-related-empty = No related items.
# Tooltip (and spoken name) of the "−" button on a related item's row: it
# removes the relation.
weavero-related-remove = Remove
# Alert when the items chosen to relate are in another library than the
# annotation (the same message Zotero shows in its Related section).
weavero-related-different-libraries = You cannot relate items in different libraries.

# ---- Notes: note tabs in reader windows, link editor (reader.ts, note-editor.ts) ----

# The title of a note's tab in a standalone reader or note window when the
# note has no title yet.
weavero-note-tab-fallback-title = Note

# The small box that edits a link in a note: the label of the field holding
# the link's text, the label of the field holding its address, and the button
# that applies the change.
weavero-note-link-edit-text = Text
weavero-note-link-edit-text-locked = The text stays as it is: it holds more than the plain text of one paragraph (a citation, an image or a quote, for example).
weavero-note-link-edit-url = URL
weavero-note-link-edit-apply = Apply
weavero-note-link-edit-not-written = The link was not written: the note may have changed while this panel was open. Copy the address, then select the text again.

# ---- Note outline (note-nav.ts) ----

# The outline panel beside a note, listing its headings: its title, the
# search button's tooltip and the search box's placeholder (also their spoken
# names), and the note toolbar button that shows or hides the panel.
weavero-notenav-title = Outline
weavero-notenav-filter = Filter headings
weavero-notenav-toggle = Toggle Outline
# The panel's line when the note has no heading, and when no heading holds
# the text typed in the search box.
weavero-notenav-empty = No headings in this note.
weavero-notenav-no-match = No headings match the search.
# Warnings in the broken-link notice: a link to a heading cannot be made in a
# read-only note; a link points to a heading the note no longer has.
weavero-notenav-heading-link-readonly = This note is read-only, so its heading cannot get a link anchor.
weavero-notenav-heading-missing = The heading this link points to is no longer in the note.

# ---- List All Tabs: libraries, filters, settings (tabs.ts) ----

# A count of tabs, shown after a window's or a session's name in List All
# Tabs, and in the status lines of the Manage Window and tab group panels.
# $count: the number of tabs.
weavero-tabs-tab-count = { $count ->
        [1] { $count } tab
       *[other] { $count } tabs
    }

# Tooltip of the annotation-count badge at the end of a tab's row in List All
# Tabs. $count: the document's annotations.
weavero-tabs-annotation-count = { $count ->
        [1] { $count } annotation
       *[other] { $count } annotations
    }

# List All Tabs sorted by library: the header of the section holding tabs
# whose library is unknown.
weavero-tabs-library-other = Other
# A library header when the library has no name. $id: the library's number.
weavero-tabs-library-fallback = Library { $id }
# A library sub-header inside a window when the library has no name.
weavero-tabs-library-unnamed = Library
# Tooltip of the tick box at the right of a library header.
weavero-tabs-library-tick = Click to filter to this library, Alt+click to exclude. Click again to clear.

# The funnel button beside List All Tabs' search field: its tooltip.
weavero-tabs-filetype-button = Filter tabs by attachment file type. Click in the popup to filter, Alt+click to exclude.
# The gear button beside the search field: its tooltip.
weavero-tabs-settings-button = Tabs menu settings
# The × in the search field: its tooltip (and spoken name).
weavero-tabs-filter-clear = Clear filter

# The funnel's popup. The hint at the top left.
weavero-tabs-filter-hint = Alt+click to exclude
# The button that clears every tab filter and keeps the popup open: its text,
# its tooltip and its spoken name.
weavero-tabs-filter-clear-all = Clear
    .title = Clear all tab filters (keep this window open)
    .aria-label = Clear all tab filters
# The red × that clears every tab filter and closes the popup (tooltip).
weavero-tabs-filter-clear-close = Clear and Close
# Tooltip of a file-type tile. $type: the file type (PDF, EPUB, Snapshot...).
weavero-tabs-filetype-option = { $type } — click to include.
# The tile for note tabs (Zotero's Note item type).
weavero-tabs-filetype-note = Note
# Tooltip of a library's row in the popup. $name: the library's name.
weavero-tabs-library-chip = { $name } — click to show only this library.
weavero-tabs-tag-chip = { $tag } ({ $count }) — click to show only tabs with this tag.
weavero-tabs-tag-chip-colors = Colors, left to right: { $libraries }
weavero-tabs-tag-field =
    .placeholder = Filter Tags

# The gear's popup: two checkboxes.
weavero-tabs-settings-sort-by-library = Sort Tabs by Library
weavero-tabs-settings-annotation-count = Show Annotations Count
# The tab lists' gear checkbox (issue #78): ticked, the search and the funnel's
# choices cover every stored session; unticked, the current session only.
weavero-tabs-settings-search-all-sessions = Search All Sessions
# The tab lists' gear checkbox (issue #78): ticked, the search and the funnel's
# choices cover the saved windows and the saved tab groups; unticked, they
# leave them out.
weavero-tabs-settings-search-saved = Search Saved Windows and Groups
# The List all Tabs gear's checkbox (issue #78 Q9): ticked, the funnel's
# choices also hide the tabs they leave out from the window's tab bar.
weavero-tabs-settings-filter-tab-bar = Also Filter the Tab Bar

# The search of List All Tabs also matches a tab's tags, creators, year and
# titles. After a row's text, muted, what kept the row when it is not in the
# text: at most two labels, then this count of the others. $count: how many more.
weavero-tabs-why-more = +{ $count }
# The row's tooltip, on a line after the tab's title: every label.
# $labels: the labels, joined with weavero-tabs-why-separator.
weavero-tabs-why-listed-for = Listed for: { $labels }
# Between two labels in that line.
weavero-tabs-why-separator = { ", " }
# One label in that line. $name: a tag's name.
weavero-tabs-why-tag = tag “{ $name }”
# A tag of the attachment's parent item. $name: the tag's name.
weavero-tabs-why-tag-parent = tag “{ $name }” of the parent item
# A tag on both the attachment and its parent item. $name: the tag's name.
weavero-tabs-why-tag-both = tag “{ $name }” (item and parent item)
# $name: a creator's name.
weavero-tabs-why-creator = creator { $name }
# $year: a year, as written in the item's date.
weavero-tabs-why-year = year { $year }
# $text: the part of an item title around the match.
weavero-tabs-why-title = title “{ $text }”
# A count in the List all Tabs while a search or a funnel choice is on (issue #78):
# the tabs shown in a window, session, group or library, of all it holds.
weavero-tabs-count-filtered = { $shown } of { $total }

# ---- Windows: names, Manage Window, rename (tabs.ts, sessions.ts) ----

# A main window's name until the user renames it, in List All Tabs, the
# window's title-bar mark and the move menus. $number: its place among the
# main windows, oldest first (1, 2, 3...), or "?" when unknown.
weavero-window-default-name = Window { $number }
# A reader window's name until the user renames it: the only or first one,
# then the others with their number. $number: its place (2, 3...).
weavero-window-reader-default-name = Reader window
weavero-window-reader-default-name-numbered = Reader window { $number }
# The first (anchor) main window, named in its title-bar mark's tooltip and in
# its taskbar icon's description. $name: the window's name.
weavero-window-anchor-name = { $name } (anchor)
# A count of windows, before the tab count of a tab session ("2 windows ·
# 5 tabs"). $count: the number of windows.
weavero-window-count = { $count ->
        [1] { $count } window
       *[other] { $count } windows
    }

# The Manage Window panel (right-click on a window's title-bar mark): its
# heading, the window's kind on the status line, the word on the status line
# for an open window, the label above the name field, and the tooltip of the
# ↺ button. $name: the default name the button restores.
weavero-window-editor-title = Manage Window
weavero-window-editor-kind = { $kind ->
        [reader] Reader window
        [anchor] Main window (anchor)
       *[main] Main window
    }
weavero-window-editor-active = Active
weavero-window-editor-name = Name
weavero-window-editor-reset = Use the default name ({ $name })

# The small rename dialog (a window or a tab group, from List All Tabs): its
# heading, the default heading, and its confirm button.
weavero-window-rename-title = Rename Window
weavero-window-rename-default-title = Rename
weavero-window-rename-ok = OK

# Alerts of Save and Close Window and of Move Window to (another tab session).
weavero-window-save-no-tabs = This window has no tabs to save.
weavero-window-save-last-main = This is the last main window — open another main window first, then save this one.
weavero-window-save-no-documents = This window has no document tabs to save.
weavero-window-move-no-tabs = This window has no tabs to move.
weavero-window-move-last-main = This is the last main window — it can't be moved to another session.
weavero-window-move-no-documents = This window has no document tabs to move.
weavero-tab-move-session-last-window = This is the only window: its last tab can’t be moved to another session.
weavero-tab-move-session-read-only = The tab sessions file could not be written: nothing was moved.
weavero-sessions-unsaved = Weavero could not read your tab sessions when Zotero started, so changes made now are not saved, and the tabs closed by a change of session are kept only until you close Zotero. The file is untouched. Restart Zotero to try again.
weavero-windows-unread = Weavero could not read which windows were open when Zotero was last closed, so they were not opened again. Their list is kept. Restart Zotero to try again.
# A change of session asked while windows or tabs are still being restored: the notice
# during the wait, then the one when they are not all back after 20 seconds.
weavero-session-coming = Windows and tabs are still coming back. The session changes as soon as they are all there.
weavero-session-not-changed = The session was not changed: some windows or tabs are still coming back. Nothing was closed. Try again in a moment.
# The same when the open tabs could not all be recorded, then for a window that did not close
# after Save and Close Window or Move Window to (another tab session).
weavero-session-not-recorded = The session was not changed: Weavero could not record all the open tabs. Nothing was closed. Try again in a moment.
weavero-window-stays-open = This window could not be closed, so it stays open. Its tabs are also where you moved or saved them. To close it, try again.
weavero-reader-doc-not-open = { $known ->
        [yes] “{ $title }” could not be opened while your windows came back. Weavero keeps it with its window and tries again the next time that window comes back.
       *[no] A document could not be opened while your windows came back. Weavero keeps it with its window and tries again the next time that window comes back.
    }

# ---- Saved windows (tabs.ts) ----

# The section of List All Tabs listing windows closed with Save and Close
# Window, its ↗ button's tooltip, and the tooltip of the × on a tab row.
weavero-savedwin-header = Saved Windows
weavero-savedwin-reopen = Reopen this saved window
weavero-savedwin-remove-tab = Remove this tab from the saved window
# A saved window's name when it had none of the user's, and the placeholder of
# the Rename Saved Window dialog. $kind: reader or main.
weavero-savedwin-default-name = { $kind ->
        [reader] Reader Window
       *[main] Window
    }
weavero-savedwin-rename-title = Rename Saved Window
# Alerts when a saved window cannot be reopened.
weavero-savedwin-reopen-gone = None of the documents of this saved window exist any more.
weavero-savedwin-reopen-notes-only = This saved window holds only notes — a reader window needs at least one document tab.

# ---- Recently Closed (recently-closed.ts) ----

# View > Recently Closed Windows and the section of List All Tabs. "Recently
# Closed Windows" is Zotero's own string, copied with its translations: Firefox's
# menu-history-undo-window-menu, shipped in Zotero's
# chrome/locale/<locale>/zotero/mozilla/menubar.ftl, the words of zotero/zotero
# PR #5188 (menu-view-recently-closed-windows). $count: 2 or more.
weavero-menu-view-recently-closed-windows =
    .label = Recently Closed Windows
weavero-recently-closed-header = Recently Closed
weavero-recently-closed-reopen = Reopen this window or group
weavero-menu-recently-closed-reopen-before-quit =
    .label = Reopen { $count } Windows Closed Before Quitting
weavero-menu-recently-closed-remove =
    .label = Remove from Recently Closed
weavero-menu-recently-closed-clear =
    .label = Clear Recently Closed

# ---- Tab sessions (sessions.ts) ----

# The name a new tab session gets. $date: the date and time it was created,
# written 2026-11-19 14:05 whatever the language.
weavero-session-default-name = Session { $date }
# A tab session with no name.
weavero-session-unnamed = Session
# The one letter in a session's round badge: the initial of "Session".
weavero-session-dot = S

# The banner at the top of List All Tabs naming the current session: its text
# when no session is active, and its tooltip's first line.
weavero-session-current = Current session
weavero-session-current-tip = Right-click to rename this session
# The question before a session bookmark switches the workspace
# (session-bookmarks.ts). $to: the session the bookmark opens; $from: the
# session the open tabs stay saved in. The checkbox under it is Zotero's own
# "Don't Ask Again".
weavero-bm-session-switch-title = Switch Session
weavero-bm-session-switch-confirm = Switch to “{ $to }”? The open tabs and windows close; they stay saved in “{ $from }”.
weavero-bm-session-switch-button = Switch
# Tooltip lines of a session bookmark: the session open now; tab sessions
# turned off (the row is dimmed and does nothing).
weavero-bm-session-current-tip = Current session
weavero-bm-session-off-tip = Tab sessions are turned off
# Alert when a session bookmark is clicked and the sessions file could not be read.
weavero-bm-session-unreadable = The saved sessions could not be read, so the session cannot be switched now.
# Lines added to a session's tooltip. $date: a date and time.
weavero-session-created = Created: { $date }
weavero-session-last-used = Last used: { $date }

# The Sessions section of List All Tabs: its header, the tooltip of the sort
# button, and the tooltip of the arrow that reverses the order.
# $order: the current order, one of weavero-session-sort-order.
weavero-session-header = Sessions
weavero-session-sort-button = Sort sessions
weavero-session-sort-direction = { $order } (click to reverse)
# The order the sessions are listed in. $order: oldest, newest (by creation
# date), az, za (by name), leastRecent, mostRecent (by last use).
weavero-session-sort-order = { $order ->
        [oldest] Oldest first
        [newest] Newest first
        [az] A to Z
        [za] Z to A
        [leastRecent] Least recent first
        [mostRecent] Most recent first
        [ascending] Ascending
       *[descending] Descending
    }
# The row that starts a new, empty session: its text and its tooltip.
weavero-session-new = New session
    .title = Open a fresh, empty workspace as a new session (the current session stays saved below)
# A session row's tooltip, first line: for the current session, then for the
# others.
weavero-session-row-current = Current session — updates automatically as you open & close tabs
weavero-session-row-switch = Switch to this session
# Tooltip of a session row's twisty. $state: expanded or collapsed.
weavero-session-twisty = { $state ->
        [expanded] Collapse
       *[collapsed] Show tabs
    }
# A session row with no name.
weavero-session-untitled = Untitled session
# The line under a session's name while the list is sorted on a date.
# $sort: created or lastUsed; $date: the date (the time alone for today).
weavero-session-date-line = { $sort ->
        [created] Created { $date }
       *[lastUsed] Last used { $date }
    }
# A tab inside a saved session whose document has no title.
weavero-session-tab-untitled = Untitled
# The marker after the automatic safety-net session's counts ("1 window ·
# 3 tabs · auto").
weavero-session-auto-tag = auto

# The Rename Session dialog: its title and the label of its text field.
weavero-session-rename-title = Rename Session
weavero-session-rename-label = Session name:
# The Delete Session dialog: its title and question. $name: the session; $saved: how
# many windows put away with Save and Close Window it has (they are not deleted).
weavero-session-delete-title = Delete Session
weavero-session-delete-confirm = { $saved ->
        [0] Delete the saved session “{ $name }”?
        [1] Delete the saved session “{ $name }”? Its saved window stays, shown with the current session.
       *[other] Delete the saved session “{ $name }”? Its { $saved } saved windows stay, shown with the current session.
    }
# Confirm of Delete Window from Session (a window inside a saved session).
# $count: the window's tabs; $name: the session.
weavero-session-remove-window-confirm = { $count ->
        [1] Remove this window ({ $count } tab) from “{ $name }”?
       *[other] Remove this window ({ $count } tabs) from “{ $name }”?
    }

# ---- Tab groups (tab-groups.ts) ----

# The icon-only buttons at the end of the Move Tab menus that move the tabs
# into a brand-new window: their tooltips.
weavero-tabgroup-move-new-reader-window = Move to New Reader Window
weavero-tabgroup-move-new-group-reader-window = Move to a New Group in a New Reader Window
weavero-tabgroup-move-new-main-window = Move to New Main Window
weavero-tabgroup-move-new-group-main-window = Move to a New Group in a New Main Window
# The same buttons in a group's Move Group to menu (the group goes there).
weavero-tabgroup-new-reader-window = New Reader Window
weavero-tabgroup-new-main-window = New Main Window

# A tab group with no name: on the chip previewed while a group is dragged to
# another window, then in List All Tabs and the group's hover card.
weavero-tabgroup-unnamed-short = Group
weavero-tabgroup-unnamed = Unnamed group

# The Rename Tab Group dialog: its title and the name field's placeholder.
weavero-tabgroup-rename-title = Rename Tab Group
weavero-tabgroup-rename-placeholder = Group name
# The group chip's editor panel: the name field's placeholder.
weavero-tabgroup-name-placeholder = Example: Literature review
# The editor panel's status line: the group's state, then (after the tab
# count) the window it is open in. $state: active or saved; $name: the window.
weavero-tabgroup-status = { $state ->
        [active] Active
       *[saved] Saved
    }
weavero-tabgroup-home-window = in { $name }
# Tooltip of a colour swatch for a tab group. $color: blue, purple, cyan,
# orange, yellow, pink, green, gray or red.
weavero-tabgroup-color = { $color ->
        [purple] purple
        [cyan] cyan
        [orange] orange
        [yellow] yellow
        [pink] pink
        [green] green
        [gray] gray
        [red] red
       *[blue] blue
    }

# The section of List All Tabs listing closed (saved) tab groups, and its ↗
# button's tooltip.
weavero-tabgroup-saved-header = Saved Tab Groups
weavero-tabgroup-reopen = Reopen this saved group

## Feeds (modules/feeds.ts): the Relevance column, the Why relevant section,
## the in-library mark and chip, Settings -> Weavero -> Feeds.

# The items-list column of the feed views: a feed item's relevance, 0 to 99.
weavero-feeds-col = Relevance
# The feed views' column of the library icon (the name in the column picker; the header is the icon).
weavero-feeds-libcol = In Your Libraries
weavero-feeds-header =
    .label = Why relevant
weavero-feeds-sidenav =
    .tooltiptext = Why relevant (Weavero)
# The Relevance cell's mark and the section's line: one of your libraries already holds this feed item.
weavero-feeds-inlib-tip = Already in your libraries
weavero-feeds-inlib = Already in your libraries
# Tooltip of the library icon (In Library column) and of the line above: a click opens the copy's card. $library: the library's name.
weavero-feeds-card-tip = Already in { $library } — click for its card
weavero-feeds-scoring = Not scored yet…
weavero-feeds-related = Related in your libraries
weavero-feeds-reason-lib = { $count ->
        [0] Close to papers in your libraries
        [1] Close to { $count } paper in your libraries
       *[other] Close to { $count } papers in your libraries
    }
# The reasons that point at a related paper below, which carries the matching tag ($level: strong, moderate, weak).
weavero-feeds-reason-near-row = { $level ->
        [strong] Very close to a paper in your libraries
        [moderate] Close to a paper in your libraries
       *[weak] Loosely related to a paper in your libraries
    }
weavero-feeds-reason-own-row = Close to one of your papers
# The tag on that related paper.
weavero-feeds-reltag-near = { $level ->
        [strong] Very close
        [moderate] Close
       *[weak] Loosely related
    }
weavero-feeds-reltag-own = Your paper
# Tooltip of the number at the end of a related paper's row.
weavero-feeds-relscore-tip = Text closeness to this feed item (0 to 99)
weavero-feeds-reason-author = Authors in your libraries: { $names }
weavero-feeds-reason-followed = Followed author: { $names }
# A feed item's author is one of the Citation Alerts for a Person ($names: their names as typed there).
weavero-feeds-reason-cited = Citation alert: { $names }
# The feed item is one of the Watched Papers.
weavero-feeds-reason-watched = A paper you watch
# A reason that points at a related paper below, one of the Watched Papers, which carries the tag that follows.
weavero-feeds-reason-watched-row = Close to a paper you watch
weavero-feeds-reltag-watched = Paper you watch
weavero-feeds-reason-alert = Alert: { $queries }
weavero-feeds-reason-journal = { $count ->
        [1] A journal you read: { $journal } ({ $count } paper)
       *[other] A journal you read: { $journal } ({ $count } papers)
    }
# Why relevant, a line per reason: what it names (a researcher, a journal, how close a paper is), then its kind,
# one of these, in a word or two in a narrow column. The sentences above are the lines' tooltips.
weavero-feeds-kind-followed = Followed
weavero-feeds-kind-cited = Citation alert
weavero-feeds-kind-author = In your libraries
# After "Very close", "Close" or "Loosely related": a paper of the library.
weavero-feeds-kind-lib = { $count ->
        [1] Paper you have
       *[other] Papers you have
    }
weavero-feeds-kind-alert = Keyword alert
# After "This paper": the feed item is one of the Watched Papers.
weavero-feeds-kind-watched = Watched
weavero-feeds-why-this = This paper
# After a journal's name: how many of its papers the libraries hold.
weavero-feeds-kind-journal = { $count ->
        [1] { $count } paper
       *[other] { $count } papers
    }
# The header line of Why relevant, for a screen reader ($score: 0 to 99; $count: how many reasons).
weavero-feeds-why-head = { $count ->
        [1] Relevance { $score }, { $count } reason
       *[other] Relevance { $score }, { $count } reasons
    }
# The ⓘ of that line: its tooltip.
weavero-feeds-why-doc = How the relevance is computed: open the online guide
# The second line of a reason's tooltip: how much it counts ($level: most, much, little).
weavero-feeds-why-weight = { $level ->
        [most] Counts most in the score
        [much] Counts a lot in the score
       *[little] Counts a little in the score
    }
# The second line of the tooltip of what a reason names, after its full name ($to: page, papers, alerts, below).
weavero-feeds-why-go = { $to ->
        [page] Click to open their page in Researchers
        [papers] Click to show their papers in your library
        [alerts] Click to see the keyword alerts
       *[below] Click to find it in the list below
    }
# The Graphical Abstract section (modules/feeds-graphical.ts): the picture a feed item's
# abstract carries, alone (Zotero's Abstract section then shows the text). Named as
# Zotero names its Abstract section.
weavero-ga-header =
    .label = Graphical Abstract
weavero-ga-sidenav =
    .tooltiptext = Graphical Abstract (Weavero)
weavero-ga-failed = The picture could not be loaded.
# The picture's tooltip: a click shows it full size, over the window.
weavero-ga-open =
    .title = Click to see the picture full size
# The full-size view's tooltip.
weavero-ga-close =
    .title = Click or press Esc to close
# The items-list filter's chip and tile, in a feed view only.
weavero-filter-dim-feed-not-in-library = Not found in your libraries
weavero-filter-feed-not-in-library-tip = Not found in your libraries — feed items none of your libraries holds yet (same DOI, else same title): click to hide the ones you already have. Alt+click to show only those.
weavero-pref-feeds-enable =
    .aria-label = Enable relevance in feeds
weavero-pref-info-feeds = Feed items ranked by closeness to your libraries.
weavero-pref-feeds-journals =
    .label = The journals you read most count in the score
# Feeds: the right-click of the Feeds row and the Feeds tab (DEC-48, SE1).
weavero-feeds-menu-rank =
    .label = Rank by Relevance
weavero-feeds-menu-features =
    .label = Relevance Features
weavero-feeds-menu-journals =
    .label = Journals You Read
weavero-feeds-menu-followed =
    .label = Followed Researchers
weavero-feeds-menu-own =
    .label = Your Papers
weavero-feeds-menu-keywords =
    .label = Keyword Alerts
# The Feeds row's and Feeds tab's right-click (DEC-48, page state SE1): the window, the alerts file.
weavero-feeds-menu-alerts =
    .label = Keyword Alerts and Watched Papers…
# An item's right-click (DEC-48 Q12): a checkbox entry, ticked when the item is a watched paper.
weavero-feeds-menu-watch =
    .label = Watch for Citations
weavero-feeds-menu-file =
    .label = Alerts File
weavero-feeds-menu-file-import =
    .label = Import…
weavero-feeds-menu-file-export =
    .label = Export As…
# The Keyword Alerts and Watched Papers window (DEC-48 Q8, Q12, Q13). The placeholder shows the alert syntax
# as it is typed (straight quotes, a minus): keep it as it is.
weavero-fd-aw-title = Keyword Alerts and Watched Papers
weavero-fd-aw-alerts = Keyword Alerts
weavero-fd-aw-watched = Watched Papers
weavero-fd-aw-alert-in =
    .placeholder = words "a phrase" -excluded
weavero-fd-aw-watched-in =
    .placeholder = Add a DOI or a title
# $count: the feed items of the last 30 days an alert matches.
weavero-fd-aw-month = { $count } this month
weavero-fd-aw-live = { $count ->
        [1] Matches 1 feed item this month
       *[other] Matches { $count } feed items this month
    }
weavero-fd-aw-quote = A quotation mark is not closed
weavero-fd-aw-nothing = Add at least one word to find: exclusions alone match nothing
weavero-fd-aw-remove = Remove
weavero-fd-aw-cancel = Cancel
weavero-fd-aw-save = Save
weavero-pref-feeds-journals-desc = A feed item from a journal with many papers in your libraries scores higher.
weavero-feeds-export-as-title = Export Alerts File
weavero-feeds-import-title = Import Google Scholar alerts
weavero-feeds-alerts-exported = Written: { $path }
weavero-feeds-alerts-export-failed = Not written: { $path } ({ $reason })
weavero-feeds-alerts-imported = { $count ->
        [0] Nothing new to add.
        [1] { $count } entry added.
       *[other] { $count } entries added.
    }
weavero-pref-feeds-failed = That did not work: { $error }
# Why a move to Researchers, its Undo or the answer to a "Which one?" was refused: $why = newer (a newer Weavero's file),
# unreadable, write ($file, the file's name) or gone (the researcher was renamed or removed meanwhile).
weavero-pref-feeds-refused =
    { $why ->
        [newer] Not done: these researchers were saved by a newer Weavero. Update Weavero to change them.
        [unreadable] Not done: the researchers could not be read from disk.
        [write] Not done: the file { $file } could not be written.
       *[gone] Not done: this researcher no longer matches that name.
    }
# The one Feeds band (DEC-48 Q6, page state SE4): the switches that act on the score (checkbox labels).
weavero-pref-feeds-followed-on =
    .label = Followed researchers count in the score
weavero-pref-feeds-own-on =
    .label = Your own papers count in the score
weavero-pref-feeds-keywords-on =
    .label = Keyword alerts count in the score
# Who "you" are for Feeds: the record marked This Is Me in Researchers. $name: its name, "Last, First".
weavero-pref-feeds-you = You: { $name } (This Is Me, in Researchers)
weavero-pref-feeds-you-none = You: no researcher is marked This Is Me. Your own papers count once you mark your record in Researchers.
# You before the move: $name the This Is Me record (it counts only after the move); $names the typed
# Your names that count now, separated by semicolons.
weavero-pref-feeds-you-later = You: { $name } (This Is Me, in Researchers). Your own papers count from it once your typed names are moved to Researchers.
weavero-pref-feeds-you-typed = You: { $names } (typed in an earlier version)
weavero-pref-feeds-you-none-off = You: no researcher is marked This Is Me. Turn Researchers on to mark your record.
# Researchers switched off while researchers are followed (DEC-48 Q4): $count, 1 or more.
weavero-pref-feeds-people-off = { $count ->
        [1] Researchers is switched off: the researcher you follow still counts in the score.
       *[other] Researchers is switched off: the { $count } researchers you follow still count in the score.
    }
weavero-pref-feeds-people-on = Turn Researchers On
# Before the buttons that open where the lists live.
weavero-pref-feeds-lists = Lists:
weavero-pref-feeds-manage = Manage in Researchers
weavero-pref-feeds-alerts-open = Keyword Alerts and Watched Papers…
# The one-time move of the names typed in earlier versions to Researchers. $follow, $create, $ask, $forms,
# $starred, $created: counts; $date: the day of the move; $names: names, separated by semicolons; $why: the reason.
weavero-pref-feeds-move-due = Your typed names are not in Researchers yet. To follow: { $follow }. New researchers, To check: { $create }. To pick: { $ask }. Your other names: { $forms }.
weavero-pref-feeds-move-apply = Move to Researchers
weavero-pref-feeds-move-done = Moved to Researchers on { $date }. Followed: { $starred }. New researchers, To check: { $created }. Your other names: { $forms }.
weavero-pref-feeds-move-done-reviewed = Moved to Researchers on { $date }. Your typed names were reviewed; the move followed or added nobody.
weavero-pref-feeds-move-undo = Undo
weavero-pref-feeds-move-ask = To pick in Researchers, several researchers have these names: { $names }
weavero-pref-feeds-move-ask-open = Which one? To answer in Researchers, To check: { $names }
weavero-pref-feeds-move-ask-lost = No researcher has these names any more; they count as typed names: { $names }
weavero-pref-feeds-move-blocked =
    { $why ->
        [newer] Researchers cannot be written (saved by a newer Weavero): your typed names count as they are.
       *[other] Researchers cannot be written (not readable from disk): your typed names count as they are.
    }
weavero-pref-feeds-moved = Moved to Researchers.
weavero-pref-feeds-undone = Undone: your typed names count as before.
# The move's review, by group: $names the names, separated by semicolons; the link of a folded group
# ($count names more); the move refused because Researchers changed since the review was shown.
weavero-pref-feeds-move-list-follow = To follow: { $names }
weavero-pref-feeds-move-list-create = New researchers, followed and To check: { $names }
weavero-pref-feeds-move-list-forms = Your other names, added to This Is Me: { $names }
weavero-pref-feeds-move-list-noself = Your typed names, which stop counting after the move (no researcher is marked This Is Me): { $names }
weavero-pref-feeds-move-list-joins = Followed in Researchers but never typed, which count too: { $names }
weavero-pref-feeds-move-more = and { $count } more
weavero-pref-feeds-move-changed = Researchers changed since this review was shown: nothing was moved. Check it again, then move.
# The band's one line (its long text, weavero-pref-info-feeds, is behind the info button with the two below); Show Names /
# Hide Names opens the move's names by group; the notice's title for the right-click Alerts File; the Citation alerts list
# of the Keyword Alerts and Watched Papers window (from the Settings band, 2026-12-16).
weavero-pref-feeds-line = A relevance score for feed items; pictures downloaded from publishers.
weavero-pref-feeds-move-names-show = Show Names
weavero-pref-feeds-move-names-hide = Hide Names
weavero-feeds-file-title = Alerts File
weavero-fd-aw-cited = Citation Alerts for a Person
weavero-fd-aw-cited-hint = Written to the alerts file, for a tool that looks for the new papers citing this person.
weavero-fd-aw-cited-in =
    .placeholder = Add a person’s name

# A section locked at the bottom or at the top of the item pane (pane-lock.ts;
# MJT 2026-11-22): the padlock in a locked section's header -- a click unlocks
# it -- and the entries of a section header's own menu and of the side
# navigation's menu, beside Zotero's own Pin Section / Unpin Section, in
# Zotero's style.
weavero-panelock-button-unlock =
    .tooltiptext = Unlock
    .aria-label = Unlock
weavero-panelock-menu-lock-top =
    .label = Lock at Top
weavero-panelock-menu-lock =
    .label = Lock at Bottom
weavero-panelock-menu-unlock =
    .label = Unlock

# People (people.ts, branch people2; MJT 2026-11-22: "I want that data only in
# Weavero, in a structured way, with a special interface especially designed to
# build and check the data on other researchers"): the People tab, the author
# rows' right-click entries, Settings. Source names (ORCID, OpenAlex,
# theses.fr, IdRef, HAL, Europe PMC, zbMATH Open, INSPIRE-HEP, ANR, Wikidata) are proper names, written by the code.
weavero-people-tab-title = Researchers
weavero-people-menu-show =
    .label = Show Researcher
# The Researchers mark after an author's name in the item pane's Info section (people-cmark.ts): $name, the person's name as the record has it.
weavero-people-cmark-tip = { $name } is in Researchers. Click to open their page.
weavero-people-cmark-tip-maybe = Probably { $name } in Researchers (same last name, same initials). Click to open their page.
# The right-click menu of the Researchers button in the collections pane's toolbar
# (people-toolbar.ts); Settings brings the button back.
weavero-people-tb-hide =
    .label = Hide Researchers Button
weavero-people-menu-add =
    .label = Add Researcher
# Follow ▸ on an author's right-click (DEC-48 Q7): one entry per record of that name. $name: the record's name;
# $detail: what tells it apart (its institution, or the To check mark), "none" when there is nothing to add.
weavero-people-menu-follow-pick =
    .label = { $detail ->
            [none] { $name }
           *[other] { $name } ({ $detail })
        }
weavero-people-menu-follow-new =
    .label = New Researcher…
weavero-people-search =
    .placeholder = Search researchers
weavero-people-chip-check = To check
weavero-people-chip-followed = Followed
weavero-people-chip-all = All
weavero-people-list-empty = Nobody yet. Add a researcher from an item’s authors (right-click an author in the Info section), or build the list from the authors you follow.
weavero-people-list-none = Nobody matches.
# rnotes140 (MJT 2026-12-22 08:12-08:14): the Researchers search's modes, as Zotero's quick search's
# ("Title, Creator, Year", "All Fields & Tags"); $mode: name (the names and their other forms), all (every
# field and the notes). The mode's name is the field's placeholder, as in Zotero.
weavero-people-search-mode =
    { $mode ->
        [name] Names
       *[all] All Fields & Notes
    }
# The field a researcher was found by, before its text on the line under their name in the list: an event ($label its
# date), another form of their name (name), a contact detail ($field "Email", "Phone"...; own: with the user's own
# label for it), or any other field by its own name ($field: "PhD advisor", "Tag", a custom field's).
weavero-people-found-in =
    { $kind ->
        [event] Event { $label }:
        [name] Other name:
        [own] { $field } ({ $label }):
       *[field] { $field }:
    }
weavero-people-search-mode-btn =
    .aria-label = Search mode
# The list when the search finds nobody: $q the words searched, $mode as weavero-people-search-mode; then the
# button that searches every field and the notes instead (the name mode found nobody).
weavero-people-list-none-q = Nobody matches “{ $q }” in { $mode ->
        [name] Names
       *[all] All Fields & Notes
    }.
weavero-people-list-none-broad = Search All Fields & Notes
# The left pane's With notes view, its tooltip; the right pane's Notes section with nothing written yet.
weavero-people-notes-tip = The researchers you wrote a note about.
weavero-people-pane-notes =
    .placeholder = Add a note…
weavero-people-build = Build from Followed Authors
weavero-people-build-tip = A record for each author in the alerts file in Weavero’s data folder, and for each name typed in Settings → Weavero → Literature → Feeds by an earlier version and not yet moved to Researchers, marked To check; then each one with an OpenAlex profile is looked up online, one at a time.
weavero-people-build-file = From a File…
weavero-people-build-file-tip = The same from an alerts file you pick
weavero-people-build-file-title = Choose an alerts file
weavero-people-build-stop = Stop
# $done, $total: people looked up so far, people to look up.
weavero-people-build-progress = Looking researchers up: { $done } of { $total }…
# $added: records made; $followed: records already there, now marked followed; $queued: records being looked up.
weavero-people-build-done = New: { $added } · Now followed: { $followed } · Being looked up: { $queued }
weavero-people-build-none = No followed author to add. Build from an alerts file, or follow researchers with the star.
# "Which one?" on a researcher's card: $name a name typed in an earlier version that several researchers may be (DEC-48 Q3).
weavero-people-which-one = Which one? You follow “{ $name }”.
weavero-people-which-this = Follow This One
weavero-people-which-none = None of Them
weavero-people-select = Choose a researcher on the left.
weavero-people-refresh = Refresh
# $sources: the services asked, by name.
weavero-people-refresh-tip = Looks this researcher up in { $sources }. Sends their name and identifiers, or the DOI of the paper they were added from.
weavero-people-refreshing = Looking them up…
# The Look Up Online Again button's and menu entry's second line. $date: the day of the last lookup, as YYYY-MM-DD.
weavero-people-looked-up = Looked up on { $date }
weavero-people-looked-never = Not looked up online yet
# $date: the day of the lookup, as YYYY-MM-DD.
weavero-people-refreshed = { $count ->
        [0] Nothing new found ({ $date }).
        [1] { $count } new value found ({ $date }).
       *[other] { $count } new values found ({ $date }).
    }
# $source: a service's name; $error: what went wrong, as the request reported it.
weavero-people-error = { $source } could not be reached: { $error }.
# $source: a service's name; it refused for now (HTTP 429, too many requests).
weavero-people-error-busy = { $source }: too many requests, try again later.
# A source that refuses until $time (a clock time, or a date and a time) and is not asked before: $why "busy" (too many
# requests) or "down" (its server does not answer for now).
weavero-people-error-until = { $why ->
        [busy] { $source }: too many requests. Try again after { $time }.
       *[down] { $source } is not answering for now. Try again after { $time }.
    }
# OpenAlex refusing (oakey140): its daily limit reached -- $keyed "yes" when the user's own key was sent,
# "no" without one (then where to add one) --, or the key in Settings refused.
weavero-openalex-limit = { $keyed ->
        [yes] OpenAlex daily limit reached for your key. It refills within a day.
       *[no] OpenAlex daily limit reached. Add your own free key in Settings → Weavero → Literature → Researchers.
    }
# $service: "OpenAlex" or "Semantic Scholar" (keycheck140): in Settings under the key, and where a lookup failed.
weavero-key-refused = Key refused by { $service }: check that you copied it whole.
# After it, a link that opens Settings at the key.
weavero-key-open = Check the key in Settings.
# $source: a service's name; its own endpoint failed and its mirror answered. $why: busy (it refused for now) or other.
weavero-people-mirror = { $why ->
        [busy] { $source }: too many requests; its mirror answered.
       *[other] { $source } could not be reached; its mirror answered.
    }
weavero-people-store-newer = These researchers were saved by a newer Weavero, so this tab is read-only and nothing you change here is saved: update Weavero to edit them.
weavero-people-store-unreadable = The researchers could not be read from disk, so this tab is read-only and nothing you change here is saved this session.
weavero-people-theses-none = IdRef has nobody with this ORCID iD.
weavero-people-followed = Followed
weavero-people-mark-checked = Mark as Checked
weavero-people-mark-check = Mark To Check
weavero-people-remove = Remove…
weavero-people-remove-title = Remove from Researchers
weavero-people-remove-confirm = Remove { $name } from Researchers? What you kept, rejected and wrote about them goes too.
weavero-people-added-from =
    .label = Added from: { $title }
weavero-people-no-ids = No identifier yet. Look Up Online finds this researcher through the paper they were added from, or lists the profiles with their name for you to pick.
weavero-people-no-profile = No OpenAlex profile has this name.
weavero-people-pick = { $count ->
        [1] One OpenAlex profile has this name. Is it this researcher? Click it to confirm.
       *[other] { $count } OpenAlex profiles have this name. Which one is this researcher? Click it.
    }
weavero-people-cand-works = { $count ->
        [0] no publications
        [1] { $count } publication
       *[other] { $count } publications
    }
weavero-people-sec-ids = Identifiers and Profiles
weavero-people-sec-facts = Facts
weavero-people-sec-grants = Grants
# The Grants tab's groups, the surest first ($group: sure, probable, papers), and how the person stands to a grant when no other message
# below says it ($why: lead and part, its leader or one of its parts'; listed, in their own list; kept, by the user; co, one of its people).
weavero-people-grants-kind =
    { $group ->
        [sure] Theirs
        [probable] Probably theirs, to check
       *[papers] Named in their papers, perhaps a co-author’s
    }
weavero-people-grants-why =
    { $why ->
        [lead] leads it
        [part] leads a part of it
        [listed] listed by them
        [kept] kept by you
       *[co] one of its investigators
    }
# The tab's tooltip, under its name ($count: the grants of the second group); the tab with no grant; with none that the search leaves.
weavero-people-grants-tab-tip = { $count } more to check
weavero-people-grants-none = No grant known yet. A look-up online asks ORCID, OpenAlex and the ANR.
weavero-people-grants-nomatch = No grant matches.
weavero-people-grants-search =
    .placeholder = Filter by title, funder or number
weavero-people-grants-funnel-tip = Filter the grants
# The Grants table's column titles, then the same words as its column menu's entries; a grant without a title.
weavero-people-gcol =
    { $col ->
        [title] Title
        [by] Funder
        [no] Number
        [years] Years
       *[conn] Connection
    }
weavero-people-gcol-menu =
    .label = { $col ->
            [title] Title
            [by] Funder
            [no] Number
            [years] Years
           *[conn] Connection
        }
weavero-people-grants-untitled = No title
weavero-people-grants-papers-tip = OpenAlex found these grants named in their papers. A grant can be a co-author’s.
# Grants their papers name: under "Probably theirs", why ($n of the grant's $of papers carry their name), then, in the tooltip, how many
# the next author signs ($n), and the group's own tooltip.
weavero-people-grants-signs = signs { $n } of its { $of } papers
weavero-people-grants-holder = named as its holder
# After a grant that has their ORCID iD in OpenAlex, but another name than theirs. $name: that name.
weavero-people-grants-under = in the name of { $name }
# After a grant the ANR has under their name alone, why it may be theirs ("place": an institution the page shows; "placepaper": one only their
# papers name, which may not be theirs); then the tooltip of that group.
weavero-people-grants-sign =
    { $sign ->
        [lab] same laboratory as another of their grants
        [paper] named in a paper of theirs
        [coauthor] with a co-author of theirs
        [placepaper] at an institution that their papers name
       *[place] at an institution of theirs
    }
weavero-people-grants-anrname-tip = The ANR has these grants under this name, without an ORCID iD. Each row says what points to them; it can still be somebody else of the same name.
# In the tooltip of a grant of theirs: how many of their papers name it.
weavero-people-grants-named =
    { $count ->
        [1] named in { $count } paper of theirs
       *[other] named in { $count } papers of theirs
    }
# Under "Probably theirs", in the tooltip: the author who signs the most after them.
weavero-people-grants-next = the next author signs { $n }
# Said by a paper's own acknowledgements ("R.F. acknowledges ... grant 12"): theirs, or a co-author's.
weavero-people-grants-said = acknowledged as theirs
weavero-people-grants-coauthor = a co-author’s, according to a paper’s acknowledgements
weavero-people-grants-probable-tip = Something points to them, but it is not sure: the list of a person’s grants holds every investigator’s, and a paper can name a co-author’s. Each row says what is known. Keep the ones that are theirs.
# After a grant their papers name: in how many of them.
weavero-people-grants-in =
    { $count ->
        [0] in { $count } papers
        [one] in { $count } paper
       *[other] in { $count } papers
    }
weavero-people-sec-links = Links
weavero-people-sec-tree = Academic Family Tree
weavero-people-sec-family = Mentors and Trainees
weavero-people-sec-works = Publications
weavero-people-sec-overview = Overview
weavero-people-sec-notes = Notes
# The tooltip of the page's Sources disagree tab, under its name: the facts to check ($count); then, in the tab, the line once every
# one is settled, the button that takes a choice back, the link to the Data Sources page.
weavero-people-disagree-tip =
    { $count ->
        [1] 1 fact to check
       *[other] { $count } facts to check
    }
weavero-people-disagree-none = Nothing left to decide.
weavero-people-disagree-undo = Undo
weavero-people-disagree-all = All data sources
# Researchers: dated events (MJT 2026-11-25). $where: the place; $field: date, what, where, link,
# note; $kind: seminar, visit, talk (a talk at a conference), jury; $what, $date: the event's.
weavero-people-sec-events = Events
weavero-people-event-add = Add an event
weavero-people-events-none = No event yet: a seminar they gave, a visit, a jury…
weavero-people-event-at = at { $where }
weavero-people-event-announcement = announcement
weavero-people-event-remove = Remove
weavero-people-event-cancel = Cancel
weavero-people-event-field =
    { $field ->
        [date] Date
        [what] What
        [where] Where
        [link] Link
       *[note] Note
    }
weavero-people-event-ph =
    { $field ->
        [date] 2026-11-25, or 2026-11, or 2026
        [what] Seminar, visit…
        [where] Place or institution
        [link] Address of the announcement
       *[note] Anything to remember
    }
weavero-people-event-kind =
    { $kind ->
        [seminar] Seminar
        [visit] Visit
        [talk] Conference talk
       *[jury] Jury
    }
weavero-people-event-bad-date = Write the date as 2026-11-25, 2026-11 or 2026.
weavero-people-event-need-what = Say what the event was.
weavero-people-event-bad-link = The link must be a web address.
weavero-people-event-remove-confirm = Remove the event “{ $what }” ({ $date })?
# The researchers table (the centre pane with no researcher open). $col: name, institution, country,
# papers (their papers in all your libraries, each once), papersMine (those with a copy in the user's own
# library), papersGroups (those with a copy in a group library), phd (the year of their PhD), advisor (their PhD advisors).
# papersMine and papersGroups title two narrow columns of numbers: Zotero's own names for the two kinds of
# library, as its collections pane writes them (pane.collections.library, pane.collections.groupLibraries).
weavero-people-back =
    { $view ->
        [queue] Back to the suggested links
        [dupes] Back to the duplicates
       *[other] Back to the researchers
    }
weavero-people-table-count =
    { $count ->
        [1] One researcher
       *[other] { $count } researchers
    }
weavero-people-table-col =
    { $col ->
        [name] Name
        [disagree] Disagreement
        [institution] Institution
        [country] Country
        [papers] In Your Libraries
        [papersMine] My Library
        [papersGroups] Group Libraries
        [advisor] PhD advisor
       *[phd] PhD year
    }
# What the three count columns count, on their titles; then, on a total, how many are in both kinds of library, after
# weavero-people-pane-wk-split ("61 in My Library · 15 in group libraries · 14 in both").
weavero-people-table-coltip =
    { $col ->
        [papersMine] Papers in My Library
        [papersGroups] Papers in group libraries
       *[papers] Papers in your libraries, each counted once
    }
weavero-people-table-both = { $count } in both
weavero-people-table-sort-tip = Sort by this column; click again to reverse
# Researchers: the Contact card and the custom fields (MJT 2026-11-25). $kind: email, phone, address, web;
# $label: work, home, mobile (a phone), other; $field: kind, label, value -- and for the placeholders the
# kind, or custom (the user's own label); $why: why a value is refused; $what: the line removed.
weavero-people-sec-contact = Contact
weavero-people-contact-add = Add contact info
weavero-people-contact-none = No email, phone or address yet.
weavero-people-contact-kind =
    { $kind ->
        [email] Email
        [phone] Phone
        [address] Address
       *[web] Website
    }
weavero-people-contact-label =
    { $label ->
        [work] Work
        [home] Home
        [mobile] Mobile
       *[other] Other
    }
weavero-people-contact-label-custom = Your own label…
weavero-people-contact-field =
    { $field ->
        [kind] Kind
        [label] Label
       *[value] Value
    }
weavero-people-contact-ph =
    { $field ->
        [email] name@example.org
        [phone] +33 1 23 45 67 89
        [address] Street, city, country: several lines
        [web] Address of the website
       *[custom] A label of your own
    }
weavero-people-contact-map = map
weavero-people-contact-map-tip = Search this address on OpenStreetMap (the address is sent to openstreetmap.org)
weavero-people-contact-bad =
    { $why ->
        [label] Give a label.
        [email] This is not an email address.
        [phone] A phone number has digits, with + ( ) - . / and spaces.
        [web] This is not a web address.
       *[empty] Write a value.
    }
weavero-people-sec-custom = Custom fields
weavero-people-custom-add = Add a custom field
weavero-people-custom-none = No custom field yet.
weavero-people-custom-field =
    { $field ->
        [label] Label
       *[value] Value
    }
weavero-people-custom-bad = A custom field needs a label and a value.
weavero-people-card-remove-confirm = Remove “{ $what }”?
weavero-people-row-edit =
    .label = Edit
weavero-people-row-remove =
    .label = Remove
weavero-people-row-keep =
    .label = Keep
weavero-people-row-reject =
    .label = Reject
weavero-people-row-restore =
    .label = Restore
# The researcher page's Edit pencil: on, every field shows (the empty ones with their Add).
weavero-people-page-edit = ✎ Edit
weavero-people-page-edit-tip = Show every field, the empty ones with their Add
weavero-people-sec-empty = Nothing known yet. Edit (✎) shows every field, to add a value.
weavero-people-add-researcher = Add a researcher
weavero-people-add-researcher-tip = Add a researcher by name: OpenAlex lists the profiles of that name for you to pick (the network, on this click only)
weavero-people-add-researcher-prompt = Name of the researcher (First Last, or Last, First):
# The menu of the left pane's add button (MJT 2026-12-02: the actions out of the views list). $act: new (a
# researcher by name), build (from the authors you follow), file (the same from an alerts file).
weavero-people-add-menu =
    .label = { $act ->
            [new] New Researcher…
            [build] Build from Followed Authors
           *[file] Import from a File…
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
        [0] Suggested links
       *[other] Suggested links ({ $count })
    }
weavero-people-queue-tip = Every link a source suggested and you have not kept or rejected yet, for all your researchers
weavero-people-queue-title = Suggested links
weavero-people-queue-count =
    { $count ->
        [1] 1 link to review
       *[other] { $count } links to review
    }
weavero-people-queue-none = No suggested link waits for you.
weavero-people-queue-q =
    { $fact ->
        [advisor] Was { $other } the PhD advisor of { $name }?
        [coadvisor] Was { $other } a co-advisor of { $name }?
        [postdoc] Did { $other } host { $name } as a postdoc?
        [lab] Did { $other } work in the same lab as { $name }?
        [student] Was { $other } a PhD student of { $name }?
       *[linked] Is { $other } linked to { $name }?
    }
# The Suggested links screen as pictures (MJT 2026-12-02), one group of cards per researcher. -group: what a
# screen reader calls a group ($name: the researcher). -card-tip: a suggested card's tooltip, with its two keys
# (the letters K and R, the same in every language).
weavero-people-queue-group = Suggested links of { $name }
weavero-people-queue-card-tip = Suggested link: press K to keep it, R to reject it
# Dates that do not fit in the academic family. $kind: advisor (an advisor's PhD not before the
# student's), years (the student's PhD outside the link's years); $advisor, $student: names; $ay, $sy:
# their PhD years; $years: the link's years, as the record writes them; $text: one issue in words.
weavero-people-date-issue =
    { $kind ->
        [advisor] The PhD of { $advisor } ({ $ay }) is not before that of { $student } ({ $sy }), their PhD student.
       *[years] The PhD of { $student } ({ $sy }) falls outside the years of their link to { $advisor } ({ $years }).
    }
weavero-people-date-title =
    { $count ->
        [1] 1 date to check
       *[other] { $count } dates to check
    }
weavero-people-date-confirm-title = A date does not fit
weavero-people-date-confirm = { $text } Add this link anyway?
# Possible duplicates: two records that may be one researcher. $count: how many; $reason: id-orcid,
# id-openalex, id-idref, id-wikidata, name, form, initials, institution; $name, $keep, $drop: names.
weavero-people-dupe-btn = Possible duplicates ({ $count })
weavero-people-dupe-title =
    { $count ->
        [1] 1 possible duplicate
       *[other] { $count } possible duplicates
    }
weavero-people-dupe-items =
    { $count ->
        [0] No item in your libraries
        [1] 1 item in your libraries
       *[other] { $count } items in your libraries
    }
weavero-people-dupe-reason =
    { $reason ->
        [id-orcid] same ORCID iD
        [id-openalex] same OpenAlex profile
        [id-idref] same IdRef
        [id-wikidata] same Wikidata item
        [name] same name
        [form] one's name is the other's other form
        [initials] same initials
       *[institution] same institution
    }
weavero-people-dupe-merge = Merge into { $name }
weavero-people-dupe-notsame = Not the same person
weavero-people-dupe-confirm-title = Merge two researchers
weavero-people-dupe-confirm = Merge { $drop } into { $keep }? Everything known of { $drop } joins { $keep }, and { $drop } is removed.
# A confirmed merge not done: the seen marks of "This Is Me" (Citing Papers) cannot be moved. $why: newer, unreadable.
weavero-people-merge-held = { $why ->
        [newer] What you marked as seen in Citing Papers was saved by a newer Weavero, so these two researchers were not merged: update Weavero.
       *[unreadable] What you marked as seen in Citing Papers could not be read from disk, so these two researchers were not merged. Try again later.
    }
# Evidence on the user's own value: an item of a library, its page, a quote. $field: link (the item), quote;
# $title: the item's title; $page: its page label, or none; $quote: the words, or none.
weavero-people-ev-act = Evidence…
weavero-people-row-evidence =
    .label = Evidence…
weavero-people-ev-field =
    { $field ->
        [link] Item
       *[quote] Quote
    }
weavero-people-ev-ph = A zotero:// link to the item, or pick one of the open PDFs below
weavero-people-ev-tab =
    { $page ->
        [none] { $title }
       *[other] { $title }, p. { $page }
    }
weavero-people-ev-tip = Evidence: { $title }{ $page ->
        [none] {""}
       *[other] , p. { $page }
    }{ $quote ->
        [none] {""}
       *[other] {" "}“{ $quote }”
    } Click to open it.
weavero-people-ev-bad = Paste a zotero:// link to an item, or pick one of the open PDFs.
weavero-people-ev-remove = Remove the evidence
weavero-people-fact-position = Position
weavero-people-fact-institution = Institution
# The list of the places a researcher worked at, with their years, in place of Institution and Country (affdates140).
weavero-people-fact-place = Affiliations
# Before the years of the place where they took their PhD.
weavero-people-place-phd = PhD
# The tooltip of the "+N" under them.
weavero-people-places-more = { $count } more
# In the tooltip of a place the user kept that only papers name. $years: "2012–2025". The next line says where from (OpenAlex) and when.
weavero-people-place-read = The first and last year of the papers that name this institution ({ $years }), not the dates of a post.
weavero-people-fact-phd = PhD institution
weavero-people-fact-phd-year = PhD year
weavero-people-fact-phd-thesis = Thesis
weavero-people-fact-web = Web page
weavero-people-fact-topics = Research topics
# The main fields zbMATH Open gives for a researcher, among their research topics: the classes of the Mathematics Subject
# Classification in short words ($code: c and the class's two digits; the last one is only Fluent's required default).
weavero-people-msc =
    { $code ->
        [c01] History of mathematics
        [c03] Mathematical logic
        [c05] Combinatorics
        [c06] Ordered structures
        [c08] General algebraic systems
        [c11] Number theory
        [c12] Field theory and polynomials
        [c13] Commutative algebra
        [c14] Algebraic geometry
        [c15] Linear algebra
        [c16] Associative rings and algebras
        [c17] Nonassociative rings and algebras
        [c18] Category theory
        [c19] K-theory
        [c20] Group theory
        [c22] Lie groups
        [c26] Real functions
        [c28] Measure and integration
        [c30] Complex analysis
        [c31] Potential theory
        [c32] Several complex variables
        [c33] Special functions
        [c34] Ordinary differential equations
        [c35] Partial differential equations
        [c37] Dynamical systems
        [c39] Difference and functional equations
        [c40] Sequences and series
        [c41] Approximation theory
        [c42] Fourier analysis
        [c43] Abstract harmonic analysis
        [c44] Integral transforms
        [c45] Integral equations
        [c46] Functional analysis
        [c47] Operator theory
        [c49] Calculus of variations and optimal control
        [c51] Geometry
        [c52] Convex and discrete geometry
        [c53] Differential geometry
        [c54] General topology
        [c55] Algebraic topology
        [c57] Manifolds
        [c58] Global analysis
        [c60] Probability theory
        [c62] Statistics
        [c65] Numerical analysis
        [c68] Computer science
        [c70] Mechanics of particles and systems
        [c74] Mechanics of deformable solids
        [c76] Fluid mechanics
        [c78] Optics and electromagnetism
        [c80] Thermodynamics and heat transfer
        [c81] Quantum theory
        [c82] Statistical mechanics
        [c83] Relativity and gravitation
        [c85] Astronomy and astrophysics
        [c86] Geophysics
        [c90] Operations research
        [c91] Game theory and economics
        [c92] Mathematical biology
        [c93] Systems and control theory
        [c94] Information and communication
       *[c97] Mathematics education
    }
weavero-people-link-advisor = PhD advisor
weavero-people-link-coadvisor = Co-advisor
weavero-people-link-postdoc = Postdoc host
weavero-people-link-lab = Same lab
weavero-people-link-linked = Linked to
weavero-people-link-student = PhD student
weavero-people-source-me = you
weavero-people-keep = Keep
weavero-people-reject = Reject
weavero-people-restore = Restore
weavero-people-edit = Edit
weavero-people-add-value = Add…
weavero-people-save = Save
# $count: 2 or more sources giving the same value.
weavero-people-agree = { $count } sources agree
weavero-people-new = new
weavero-people-conflict = { $count } values: the sources disagree
weavero-people-conflict-new = A source gave a new value
# The mark at the end of a fact's row whose sources differ (people-values.ts; keep it short): values ($count values given for a fact that has
# one, 2 or more), new ($count values that came since, for a fact that takes several), more ($count
# other values true at the same time, a second institution); then the button on each value, when they are open.
weavero-people-values =
    { $kind ->
        [new] { $count } new
        [more] { $count } more
       *[values] { $count } values
    }
weavero-people-values-use = Use This
# Beside the value the page shows now, among a fact's values, while none is chosen.
weavero-people-values-shown = shown
# The tooltip of the years beside a value ("2023–"). $kind: papers, paper (OpenAlex: the years of the papers signed at
# that institution, one year alone), since, span, year (the job's own dates). $from, $to: years.
weavero-people-values-years =
    { $kind ->
        [papers] In papers from { $from } to { $to }
        [paper] In papers from { $from }
        [since] Since { $from }
        [span] From { $from } to { $to }
       *[year] In { $from }
    }
# The first line of the tooltip of "2 more", the values under it ($fact: institution, country or position).
weavero-people-values-others =
    { $fact ->
        [institution] Other institutions:
        [country] Other countries:
       *[position] Other positions:
    }
# The Disagreement column of the Sources disagree view, and the same list at the top of the details pane (MJT
# 2026-12-02): one value with the sources that give it ($value, $sources: their names, comma-separated; $new: yes
# for a value that arrived after the others), then a fact with its values ($fact: its label; $values: the values,
# " · " between them).
weavero-people-disagree-value =
    { $new ->
        [yes] { $value } { $sources } (new)
       *[no] { $value } { $sources }
    }
weavero-people-disagree-fact = { $fact }: { $values }
# The Disagreement column's punctuation (string literals, spaces kept): between the sources of one value, between the values of one fact, between the facts.
weavero-people-disagree-sep =
    .sources = {", "}
    .values = {" · "}
    .facts = {"; "}
weavero-people-status-chosen = kept by you
weavero-people-status-confirmed = confirmed
weavero-people-status-suggested = suggested
weavero-people-status-alternative = alternative
weavero-people-status-rejected = rejected
weavero-people-open-person = Open { $name }
weavero-people-add-person = { $name } is not in Researchers: click to add them
weavero-people-from-record = from their own record
weavero-people-links-none = No link yet.
weavero-people-link-name =
    .placeholder = Name of the researcher
weavero-people-link-add = Add Link
weavero-people-tree-empty = No advisor or student known yet.
weavero-people-tree-label = Academic family tree of { $name }
# The lineage tree's academic siblings (the other PhD students of the focus's advisors). $name: an advisor.
weavero-people-lt-sibs-of = Also PhD students of { $name }
weavero-people-lt-sibs-tip = Academic siblings: the other PhD students of the same advisors. A name centres the tree on them.
# $inlib: their works in your libraries; $total: their works in OpenAlex (its tooltip says so).
weavero-people-works-count = { $inlib } of { $total } publications found in your libraries
# The same counts in few words, on the page's toolbar whose figures already name OpenAlex; the full sentence above and
# -works-extra are their tooltips (ptablook140, MJT 2026-12-22 14:56).
weavero-people-works-count-short = { $inlib } of { $total } in your libraries
weavero-people-works-extra-short = + { $count } not in OpenAlex
weavero-people-works-none = Look Up Online lists their publications from OpenAlex.
# The same with OpenAlex turned off (Settings, Data Sources).
weavero-people-works-openalex-off = Their publications come from OpenAlex, which is off in Settings.
# The Publications also list your items found by the author's name that OpenAlex lacks (popwin140 cut 2, MJT
# 2026-12-22 08:03): the head's count of them ($count: rows) and its tooltip, each row's tag and its tooltip;
# the menu of several selected rows (Zotero's general-show-in-library).
weavero-people-works-extra = + { $count } from your libraries by author name, not in OpenAlex
weavero-people-works-extra-tip = Your items with an author of this name (as “In your libraries, by author name” counts them) that match none of OpenAlex’s works: listed after them, marked “Not in OpenAlex”
weavero-people-works-nooa = Not in OpenAlex
weavero-people-works-nooa-tip = Found in your libraries by the author’s name; OpenAlex lists no such publication for this researcher
# The same three when OpenAlex has more works of theirs than were read ($read, the newest, of $total): the tag of a paper
# older than those, its tooltip, and the head's count ($count) of the papers by name.
weavero-people-works-unread = Not compared with OpenAlex
weavero-people-works-unread-tip = Found in your libraries by the author’s name. Of OpenAlex’s { $total } works by this researcher, the { $read } newest were read; this paper is older
weavero-people-works-extra-part = + { $count } from your libraries by author name, beside the { $read } newest works read
# The same for the works Europe PMC alone lists (srcmore140): the count above the list, its tooltip, the tag's tooltip.
weavero-people-works-epmc = + { $count } not in OpenAlex
weavero-people-works-epmc-tip = Publications that carry their ORCID iD in Europe PMC and match none of OpenAlex’s works: listed after them, marked “Not in OpenAlex”
weavero-people-works-nooa-tip-epmc = From Europe PMC, where it carries their ORCID iD; OpenAlex lists no such publication for this researcher
# The same two when OpenAlex has more works of theirs than were read ($read, the newest, of $total).
weavero-people-works-unread-tip-epmc = From Europe PMC, where it carries their ORCID iD. Of OpenAlex’s { $total } works by this researcher, the { $read } newest were read; this one may be among the others
weavero-people-works-unread-some =
    { $from ->
        [epmc] From Europe PMC, where it carries their ORCID iD. Not all of OpenAlex’s works by this researcher were read; this one may be among the others
       *[name] Found in your libraries by the author’s name. Not all of OpenAlex’s works by this researcher were read; this one may be among the others
    }
weavero-people-works-epmc-part = + { $count } beside the { $read } newest works read
# The tooltip of the two head counts above when OpenAlex has more works of theirs than were read ($from: epmc, name).
weavero-people-works-part-tip =
    { $from ->
        [epmc] From Europe PMC, where they carry this researcher’s ORCID iD. Not all of OpenAlex’s works were read; some of these may be among the others
       *[name] Found in your libraries by the author’s name. Not all of OpenAlex’s works were read; some of these may be among the others
    }
weavero-people-wtable-show-lib =
    .label = Show in Library
weavero-people-works-offline = Not looked up yet. Items of your libraries with an author of this name:
weavero-people-works-more = { $count } more
weavero-people-works-search =
    .placeholder = Filter by title, author or journal
# The Publications table's column titles, also the column menu's entries (ppcols140 part 7; $col: lib, year,
# title, authors, venue, cited). lib: the References' mark (in your libraries, with or without a PDF).
weavero-people-wcol =
    { $col ->
        [lib] In Your Libraries
        [year] Year
        [title] Title
        [authors] Creator
        [venue] Publication
        [volume] Volume
        [pages] Pages
        [issue] Issue
        [attach] Attachments
        [annots] Annotations
       *[cited] Cited
    }
# The column menu's entries (a right-click on the Publications table's header): weavero-people-wcol's words as a menu's .label.
weavero-people-wcol-menu =
    .label =
        { $col ->
            [lib] In Your Libraries
            [year] Year
            [title] Title
            [authors] Creator
            [venue] Publication
            [volume] Volume
            [pages] Pages
            [issue] Issue
            [attach] Attachments
            [annots] Annotations
           *[cited] Cited
        }
# The publications' funnel: its tooltip.
weavero-people-works-funnel-tip = Filter the publications
# A publication's mark, as the References' marks say it ($kind: pdf, nopdf, web).
weavero-people-works-mark =
    { $kind ->
        [pdf] In your libraries, with its PDF
        [nopdf] In your libraries, without a PDF
        [lib] In your libraries; Zotero has not loaded that library yet
       *[web] Not found in your libraries
    }
# The Publications table's row tooltip (ptable140 cut 1, MJT 2026-12-20 22:55: "it is not clear what the click will
# do"): what a double-click opens -- a click selects the row, as in the items list. $how: pdf, epub, snapshot,
# file (another attachment), online (the item's URL or DOI: Zotero's View Online), doi (doi.org), openalex.
weavero-people-wtable-open-tip =
    { $how ->
        [pdf] Double-click to open the PDF
        [epub] Double-click to open the EPUB
        [snapshot] Double-click to open the snapshot
        [online] Double-click to view online
        [doi] Double-click to open on doi.org
        [openalex] Double-click to open on OpenAlex
        [lookup] Double-click to look it up online
       *[file] Double-click to open the attachment
    }
# The name of each publications filter, a section of the funnel and a filter of the overview ($filter: type,
# venue, year, coauthor, coll = collection, decade).
weavero-people-works-filter =
    { $filter ->
        [kind] Library
        [type] Type
        [venue] Journal
        [year] Year
        [coauthor] Co-author
        [coll] Collection
       *[decade] Decade
    }
# The researcher page's overview as filters of its Publications (people-wfilter.ts, ppcols140 part 10): a co-author
# with a page of their own: the right-click menu's entry.
weavero-people-wf-open-page =
    .label = Open Researcher Page
# A collection's right-click menu's entry.
weavero-people-wf-show-lib =
    .label = Show in Library
# The tooltip of a part of a researcher page's overview where it filters the Publications (people-wfilter.ts,
# psplit140): its state line when on, under what the part is (the gestures are the heading's ⓘ, below).
# $state: only (shown alone), hidden.
weavero-people-wf-state =
    { $state ->
        [hidden] These are hidden
       *[only] Only these are shown
    }
# The gestures in the tooltip of the Overview tab on a researcher page (people-wfilter.ts,
# MJT 2026-12-20 22:44): the gestures of the parts above the Publications, said once -- its first line, then one
# gesture a line; a click opens the online guide.
weavero-people-wf-help = Filter the publications below
weavero-people-wf-h-click = Click: show only these publications (again: show all)
weavero-people-wf-h-alt = Alt+click: hide these publications (again: show them)
# $platform: mac or other.
weavero-people-wf-h-accel = { $platform ->
        [mac] ⌘-click
       *[other] Ctrl+click
    }: add these publications to the ones shown, or take them out
weavero-people-wf-h-shift = Shift+click on the chart: every year from the last one clicked
weavero-people-wf-h-menu = Right-click: a co-author’s page, a collection in the library
# A collection's library, under its name. $library: the library's name.
weavero-people-wf-coll-in = In { $library }
weavero-people-works-nomatch = No publication matches.
# The researcher's citation figures: $h, $i10, $cites (numbers); the tooltip says where they come
# from ($from: openalex, or works = computed from the $works works listed) and when ($date).
weavero-people-metrics = h-index { $h } · i10-index { $i10 } · { $cites } citations
weavero-people-metrics-tip =
    { $from ->
        [works] Computed from the { $works } publications listed, with their OpenAlex counts ({ $date }).
       *[openalex] OpenAlex, { $date }. Other sources count differently.
    }
# The bold start of a tooltip that gives a name and its number ("1997: 5 publications"). $name: the year, the co-author, the
# journal, the collection, the figure.
weavero-tip-head = { $name }:
# psplit140 (MJT 2026-12-20 22:00): the figures as stat tiles. Each tile's label, then its tooltip (what the figure
# means; $value the figure in full); another source's value ($source, $value, $date); the source line ($from: openalex =
# OpenAlex's own figures, works = computed from the $works works listed; $date the last Refresh).
weavero-people-stat-group = The researcher's figures
weavero-people-stat-h = h-index
weavero-people-stat-i10 = i10-index
weavero-people-stat-cites = Citations
weavero-people-stat-h-tip = { $value } of their publications are each cited at least { $value } times.
weavero-people-stat-i10-tip = The number of their publications cited at least 10 times each.
weavero-people-stat-cites-tip = How many times their publications are cited in all.
weavero-people-stat-other = { $source }: { $value } ({ $date })
weavero-people-stat-src =
    { $from ->
        [works] Computed from { $works } publications (OpenAlex) · { $date }
        [s2] From Semantic Scholar · { $date }
        [scholar] From Google Scholar · { $date }
       *[openalex] From OpenAlex · { $date }
    }
# The annotations under each work of a researcher's Publications (annrows140). The Annotations column's tooltip on a work.
weavero-people-ann-count =
    { $count ->
        [0] { $count } annotations
        [one] { $count } annotation
       *[other] { $count } annotations
    }
# An annotation's page at the end of its row. $page: the page's label, as printed ("12", "xii").
weavero-people-ann-page = p. { $page }
# The button under an annotation shown whole in the pane at the right.
weavero-people-ann-open = Open Annotation
# An annotation row's tooltip.
weavero-people-ann-open-tip = Double-click to open the annotation in its file
# The line over a note in the pane at the right while another of Zotero's editors has it (notetwice141), and its button.
weavero-people-note-twice = This note is also open elsewhere. Edit it there.
weavero-people-note-twice-go = Go There
weavero-people-note-twice-go-tip = Show the note where it can be edited
# A publication's times cited (OpenAlex's count at the last Refresh; its tooltip names it and the day).
weavero-people-work-cited =
    { $count ->
        [1] Cited once
       *[other] Cited { $count } times
    }
# The Researcher tab's item pane, beside the Publications (DEC-46): the selected publication.
weavero-people-ip-label = Selected publication
weavero-people-ip-empty = Select a publication to see its details
# The empty item pane beside a researcher's Publications: how many the list shows (Zotero: "N items in this view").
weavero-people-ip-count =
    { $count ->
        [0] No publications in this view
        [1] 1 publication in this view
       *[other] { $count } publications in this view
    }
# The item pane with several publications selected (issue #86): Zotero's item-pane-message-items-selected, for publications.
weavero-people-ip-selected =
    { $count ->
        [1] 1 publication selected
       *[other] { $count } publications selected
    }
weavero-people-ip-doi = DOI
# A preprint of the work, in the item pane: this word, its DOI (a link), then how it was told.
weavero-people-ip-preprint = Preprint
weavero-people-ip-preprint-how = same title and authors
# $count: OpenAlex's count of citing works; $date: when it was read (YYYY-MM-DD).
weavero-people-ip-cited =
    { $count ->
        [1] Cited once (OpenAlex, { $date })
       *[other] Cited { $count } times (OpenAlex, { $date })
    }
# The authors of the selected publication: the button that shows those left out ($count); then, in the tooltip of the score of “Why relevant”, who is left out of it ($name).
weavero-people-ip-more = { $count } more
weavero-people-ip-why-note = { $name } is an author of every publication listed here and is not counted in the score.
# The two buttons in the narrowest pane, for “Add to “My Library”” and “Show in My Library”.
weavero-people-ip-short-add = Add
weavero-people-ip-short-show = Show
weavero-people-ip-children = Attachments and Notes
weavero-people-ip-colltags = Collections and Tags
weavero-people-ip-notinlib = Not found in your libraries
# The abstract's heading in the item pane beside a researcher's Publications, when Zotero's own word (zotero.ftl pane-abstract) cannot be read: Zotero's term.
weavero-people-ip-abstract = Abstract
# Under the abstract of a work none of your libraries holds: where it comes from. $date: the Refresh that read it (YYYY-MM-DD), "none" without one.
weavero-people-ip-abstract-from =
    { $date ->
        [none] From { $source ->
            [aps] the APS meeting page
           *[other] { $source }
        }
       *[other] From { $source ->
            [aps] the APS meeting page
           *[other] { $source }
        } · { $date }
    }
# How Weavero's reference matcher found the work in your libraries.
weavero-people-ip-matched =
    { $how ->
        [doi] Matched by DOI
        [volpage] Matched by journal, volume and page
        [approx] Matched by a close title
       *[title] Matched by title and first author
    }
# Semantic Scholar's figures, asked for on a click: $h, $cites (numbers), $date, $url (the profile);
# why it failed: $why = nodoi, nomatch, error ($error: the error).
weavero-people-s2-figures = Semantic Scholar: h-index { $h } · { $cites } citations
weavero-people-s2-tip = Semantic Scholar, { $date }: { $url }
# Semantic Scholar's line of the Identifiers and Profiles: the author number's tooltip. $of: the publications compared (0: not known).
weavero-people-s2-how =
    { $of ->
        [0] Found through their publications with a DOI.
       *[other] Found through their publications with a DOI: { $shared } of { $of } carry this author number.
    }
weavero-people-s2-others =
    { $n ->
        [1] Another author number there has their name, on fewer of them.
       *[other] { $n } other author numbers there have their name, each on fewer of them.
    }
weavero-people-s2-ask = Ask Semantic Scholar
weavero-people-s2-again = Ask again
weavero-people-s2-busy = Asking…
weavero-people-s2-ask-tip = Look this researcher up on Semantic Scholar, through their papers with a DOI (the network, on this click only)
weavero-people-s2-failed =
    { $why ->
        [nodoi] None of their publications has a DOI to look them up by.
        [nomatch] Semantic Scholar has no record that is clearly theirs.
        [busy] Semantic Scholar is busy. Try again in a minute.
        [busyNoKey] Semantic Scholar refuses most requests made without a key.
       *[error] Semantic Scholar could not be reached.
    }
# After [busyNoKey] above, and after the list of what each source gave: a link that opens Settings at the key's field.
weavero-people-s2-addkey = Add your own free key in Settings.
# psplit140 (MJT 2026-12-20 21:59): the failure's raw answer (an HTTP code), in the message's tooltip.
weavero-people-s2-failed-tip = Semantic Scholar’s answer: { $error }
# Google Scholar: the researcher's public profile, read on a click. $h, $i10, $cites (numbers), $date,
# $url (the profile), $name (the researcher, on the button that searches them in the browser); why reading failed: $why = refused (a refusal or a robot check), error ($error).
weavero-people-gs-add = Add Google Scholar profile
weavero-people-gs-add-tip = Give the address of their public Google Scholar profile: its first page is read once, for its figures and to check that it is theirs
weavero-people-gs-add-prompt = Paste the address of their Google Scholar profile (scholar.google.com/citations?user=…):
weavero-people-gs-bad = That is not the address of a Google Scholar profile.
weavero-people-gs-find = Find on Google Scholar
weavero-people-gs-find-tip = Search Google Scholar for { $name } in your browser (Google asks you to sign in). You can shorten or change the search there. Copy the address of their profile: it is filled in here when you come back.
weavero-people-gs-pasted = Filled in from the clipboard. Save keeps it.
# Add Profile, under the Identifiers and Profiles of a researcher's page (edit mode). $sites: the sites' names, a comma-separated list.
weavero-people-prof-add = Add Profile…
weavero-people-prof-add-tip = Add their page on another site, from its address
weavero-people-prof-prompt = Paste the address of their profile ({ $sites }):
# $site: the site's name when the address is one of its pages, else "none".
weavero-people-prof-bad =
    { $site ->
        [none] That is not the address of a profile on one of these sites.
       *[other] That is a page of { $site }, but not of a profile.
    }
weavero-people-fact-other-profiles = Other profiles
weavero-people-gs-read = Read Google Scholar
weavero-people-gs-busy = Reading…
weavero-people-gs-read-tip = Read the figures of their Google Scholar profile (its first page, on this click only)
weavero-people-gs-figures = Google Scholar: h-index { $h } · i10-index { $i10 } · { $cites } citations
weavero-people-gs-tip = Google Scholar, { $date }: { $url }
weavero-people-gs-failed =
    { $why ->
        [refused] Google Scholar refused the page (it may ask to prove you are not a robot): open the profile in your browser.
       *[error] Google Scholar did not answer: { $error }
    }
# Is this their Google Scholar profile (gscheck140): $kind what is said, $count of the $of publications on it known here.
weavero-people-gsq-title = Is this their Google Scholar profile?
weavero-people-gsq-line =
    { $kind ->
        [unread] Its publications have not been compared with theirs yet.
        [refused] Google Scholar did not show this page (it may ask you to prove you are not a robot): it was not checked.
        [error] The page could not be read: it was not checked.
        [name] The name on it differs from the one here.
        [empty] It lists no publication to compare.
        [nothing] No publication of theirs is known here to compare with the { $of } listed.
        [none] None of the { $of } publications listed is known here.
        [titles] The first ones listed:
       *[some] Publications known here: { $count } of the { $of } listed.
    }
weavero-people-gsq-act =
    { $act ->
        [open] Open Profile
        [no] No
        [short] Yes
       *[yes] Yes, It Is Theirs
    }
# On the profile's line in the Identifiers and Profiles, after its id; and the question's short form where there is no such line.
weavero-people-gsq-mark =
    { $kind ->
        [not] probably not theirs
        [busy] checking…
       *[open] not confirmed
    }
weavero-people-gsq-ask = Google Scholar profile?
weavero-people-gsq-show = Show this line in Identifiers and Profiles
weavero-people-gsq-busy = Checking the Google Scholar profile…
weavero-people-gsq-sure = { $count } of its { $of } listed publications are theirs
weavero-people-notes =
    .placeholder = Your notes about this researcher
# notetab140: over the Notes tab's editor, a note that could not be written; the side pane's field for a note with a format.
weavero-people-note-unsaved = This note could not be saved. Weavero tries again every few seconds: keep Zotero open.
weavero-people-pane-note-open = Click to edit this formatted note in the Notes tab
# people3 (MJT 2026-11-24): the new facts -- the current institution's country, the PhD's
# country (a country shown by its name), the birth year (Wikidata) -- and the list's sort,
# filters and More chip. $sort: last, first, added (the day the researcher was added,
# newest first), modified (newest first), items (items of your libraries they authored, most
# first), institution (A to Z), phdYear, birthYear (oldest first); a researcher whose value
# is not known comes last.
weavero-people-fact-country = Country
weavero-people-fact-phd-country = PhD country
weavero-people-fact-birth-year = Birth year
weavero-people-sort-tip = Sort order. Researchers whose value is not known yet come last.
weavero-people-sort-heading =
    .label = Sort By
weavero-people-sort =
    .label = { $sort ->
            [first] First Name
            [added] Date Added (Newest First)
            [modified] Last Modified (Newest First)
            [items] Items in Your Libraries (Most First)
            [institution] Institution (A–Z)
            [phdYear] PhD Year (Oldest First)
            [birthYear] Birth Year (Oldest First)
           *[last] Last Name
        }
# The filters, chips of the funnel beside the sort (people4) ($filter: noOrcid, noIds -- no
# identifier at all --, inLib, thesis -- by the researcher's name among the creators of your
# libraries --, advisor, student, web, conflict; then the ones with a menu of values:
# position, institution, country, phdCountry, birth -- the decade of birth --, phd -- the
# decade of the PhD). They combine: a researcher is listed when every filter that is on keeps them.
weavero-people-filter = { $filter ->
        [noOrcid] No ORCID iD
        [noIds] No identifiers
        [inLib] In your libraries
        [thesis] PhD thesis in your libraries
        [advisor] Has advisors
        [student] Has students
        [web] Has a web page
        [conflict] Sources disagree
        [position] Position
        [institution] Institution
        [country] Country
        [phdCountry] PhD country
        [birth] Birth decade
       *[phd] PhD decade
    }
weavero-people-filter-tip = { $filter ->
        [noOrcid] Only researchers without an ORCID iD.
        [noIds] Only researchers without any identifier (ORCID, OpenAlex, IdRef, Wikidata): Look Up Online lists the profiles with their name.
        [inLib] Only researchers who authored at least one item of your libraries (by their name).
        [thesis] Only researchers who authored a thesis item of your libraries (by their name).
        [advisor] Only researchers with a link to a PhD advisor or co-advisor.
        [student] Only researchers with a PhD student: a student link of their own, or another researcher’s advisor link to them.
        [web] Only researchers with a web page.
        [conflict] Only researchers with a fact whose sources disagree, or a new value to check.
        [position] Only researchers with this position.
        [institution] Only researchers at this institution.
        [country] Only researchers whose current institution is in this country.
        [phdCountry] Only researchers who earned their PhD in this country.
        [birth] Only researchers born in this decade (Wikidata).
       *[phd] Only researchers who earned their PhD in this decade.
    }
weavero-people-filter-unknown = Unknown
# $decade: a year ending in 0, as text ("1960").
weavero-people-decade = { $decade }s
# people4 (MJT 2026-11-24): a researcher's name edited in place, the other forms of the name,
# the sort's label, the filter funnel. The title's tooltip: a click edits the name.
weavero-people-name-edit-tip = Click to edit the name
# Tooltip of the "you" mark beside a name the user typed.
weavero-people-name-mine-tip = Name typed by you: a lookup online never changes it
# The two fields of the name being edited, as Zotero edits a creator.
weavero-people-name-last =
    .placeholder = Last name
    .aria-label = Last name
weavero-people-name-first =
    .placeholder = First name
    .aria-label = First name
weavero-people-name-empty = A researcher needs a last name: the name was not changed.
# The row of the other forms of the name (ORCID, OpenAlex, Wikidata, the user's items, the user's own).
weavero-people-fact-other-names = Other names
# A source of a form of the name: how the creators of the user's libraries write it.
weavero-people-source-items = your items
# A source of a value: the alerts file (Settings → Feeds), whose followed authors a Build reads, with their ids.
weavero-people-source-radar = alerts file
# The plain label before the sort button; the button shows the order alone ($sort as in weavero-people-sort).
weavero-people-sort-label = Sort:
weavero-people-sort-current = { $sort ->
        [first] First name
        [added] Date added
        [modified] Last modified
        [items] Items in your libraries
        [institution] Institution
        [phdYear] PhD year
        [birthYear] Birth year
       *[last] Last name
    }
# The funnel beside the sort: its tooltip and spoken name, and its popup's name.
weavero-people-funnel-tip = Filter researchers
# The funnel's popup: the hint at the top left; Clear (the popup stays open); the red × (Clear and Close).
weavero-people-filter-hint = Alt+click to exclude
# The Researchers funnel's hint, which also has the tag selector's tags (a tag is selected or not: no Alt+click). The one place its gestures are said (psplit140 cut 6, MJT 2026-12-20 22:44 "No need to repeat in all tooltips").
weavero-people-filter-hint-tags = Alt+click to exclude; tags cannot be excluded
weavero-people-filter-clear-all = Clear
    .title = Clear all researcher filters (keep this window open)
    .aria-label = Clear all researcher filters
weavero-people-filter-clear-close = Clear and Close
# Tooltip of a value in the Researchers tab's left pane, Browse by (no panel hint there). $value: the value (a position, a country, a decade, Unknown...); $count: the researchers with it.
weavero-people-filter-value-tip = { $value } ({ $count }) — click to include, Alt+click to exclude
# Tooltip of a tile in a filter panel (the Researchers funnel, a researcher's Publications funnel, Citing's): its facts only; the panel's top hint says the gestures once. $value: the value or the tag; $count: how many have it.
weavero-people-filter-tile-tip = { $value } ({ $count })
# The Researchers tab's right pane (MJT 2026-11-26): nothing selected; several checked ($count); its Open
# (the full page); the splitter's button ($state: open -- the pane shown, the button hides it -- or closed).
weavero-people-pane-none = No researcher selected
weavero-people-pane-count =
    { $count ->
        [1] 1 researcher selected
       *[other] { $count } researchers selected
    }
weavero-people-pane-open = Open
# A researcher's page (ppcols140): the accessible names of the drag handles between its two tracks and
# between its Publications and their item pane (a drag resizes, a double-click resets).
weavero-people-split-label = Resize the columns
weavero-people-ip-split-label = Resize the item pane
weavero-people-psplit-label = Resize the Publications
# The control on the line between the two parts of a researcher's page, an up arrow, a small bar and a down arrow: its
# name for a screen reader; what the page shows after a click on each ($show: max the up arrow, both the bar, fold the down
# arrow; $tab: the lower pane's current tab, "Publications"); and the bar's tooltip ($view: the same words).
weavero-people-psplit-views = What the page shows
weavero-people-psplit-view =
    { $show ->
        [fold] Details only
        [both] Details and { $tab }
       *[max] { $tab } only
    }
weavero-people-psplit-pill = { $view } · drag to resize
weavero-people-pane-toggle =
    { $state ->
        [open] Hide the details pane
       *[closed] Show the details pane
    }
# The tooltip of the left pane's toggle, as weavero-pane-toggle-collections in the library tab (the details
# pane's toggle says Zotero's own toggle-item-pane; weavero-people-pane-toggle only where Zotero lacks it).
weavero-people-side-toggle = Toggle Navigation Pane
# The right pane's part on a researcher's items in your libraries (MJT 2026-12-02, people-pane.ts). A "work" is
# one publication: its copies in several libraries (the same DOI, or the same title and year) count once. The
# section's title stays weavero-people-dupe-items (how many items).
# $count: the works.
weavero-people-pane-wk-count =
    { $count ->
        [1] 1 publication
       *[other] { $count } publications
    }
# The choice of papers at the end of a researcher page's tab row (people-scope.ts, scope140): its three chips ($part: all --
# listed when OpenAlex's list was read in part --, lib or oa), each followed by its number; unread names, in the
# chart's legend, the hatch over the years OpenAlex was not read for.
weavero-people-scope-part =
    { $part ->
        [all] All
        [listed] Listed
        [unread] Not read from OpenAlex
        [lib] In Your Libraries
       *[oa] Only Online
    }
# Their tooltips' first line. $count: the works of that part. Under it weavero-scope-toggle-hint; for All, how it counts.
weavero-people-scope-tip =
    { $part ->
        [all] All publications: { $count }
        [listed] Publications listed: { $count }
        [lib] In your libraries: { $count }
       *[oa] Only online: { $count }
    }
# Under the tooltip of Only Online, where its papers come from ($source: oa, epmc, or both -- then $oa and $epmc, how many from each).
weavero-people-scope-from =
    { $source ->
        [oa] From OpenAlex
        [epmc] From Europe PMC
       *[both] { $oa } from OpenAlex, { $epmc } from Europe PMC
    }
weavero-people-scope-all-hint = Click: show all publications
# A part's number when the funnel keeps only some of it ("120 of 220").
weavero-people-scope-some = { $shown } of { $count }
# The three chips' name, for a screen reader.
weavero-people-scope-group = Publications shown
# The second line of a bar's tooltip, when it holds works of both parts.
weavero-people-scope-share = { $lib } in your libraries + { $online } only online
# In the tooltip of In Your Libraries, before its percentage in brackets. $lib: the works in your libraries; $count: all of them.
weavero-people-scope-of = { $lib } of { $count } publications
# How the Overview counts: its tab's tooltip, its first line's, and All's.
weavero-people-scope-how = The publications listed, each counted once
# The item types beside the three chips: the button "+N" for those without a button of their own ($all: yes -- none has one),
# then the names with their counts, then what a click does.
weavero-people-scope-types =
    { $all ->
        [yes] Types
       *[no] More types
    }
weavero-people-scope-types-hint = Click: choose them in the list’s filter
# When OpenAlex has more works than were read ($read of $total, back to $year): in the tooltips of All (then "Listed"), Only on
# OpenAlex, the legend and the lists' headings, and in the chart's name for a screen reader.
weavero-people-scope-listed = { $read } of OpenAlex’s { $total } publications were read, back to { $year }: the older ones are not counted here.
# The same list on the Overview: the head's count (at least so many); the share of the years read whole ($percent as the
# language writes it) and its tooltip; the note of a year's bar.
weavero-people-scope-least = { $count }+ publications
weavero-people-scope-since = { $percent } since { $year }
weavero-people-scope-of-since = { $lib } of { $count } publications since { $year }
weavero-people-scope-unread =
    { $part ->
        [none] Not read from OpenAlex: there may be more
       *[some] Read in part from OpenAlex: there may be more
    }
# After "Co-authors" and "Published in", smaller: they are those of the publications read.
weavero-people-scope-read = (publications read)
# The line above the Publications (people-rest.ts): while the older ones are read; how far they were read ($year: the oldest
# year read), its tooltip, and, after a dot, why no further; its button (Stop while it reads: weavero-people-build-stop).
# $kind: works OpenAlex's publications; grants the grants it says they hold, on the Grants tab; epmc Europe PMC's publications.
# $year: none when no grant read has one.
weavero-people-read-busy =
    { $kind ->
        [grants] Reading OpenAlex: { $read } of { $total } grants…
        [epmc] Reading Europe PMC: { $read } of { $total } publications…
       *[works] Reading OpenAlex: { $read } of { $total } publications…
    }
weavero-people-read-cut =
    { $kind ->
        [grants] { $year ->
            [none] { $read } of { $total } grants read from OpenAlex
           *[other] { $read } of { $total } grants read from OpenAlex, back to { $year }
        }
        [epmc] { $read } of { $total } publications read from Europe PMC, back to { $year }
       *[works] { $read } of { $total } publications read from OpenAlex, back to { $year }
    }
weavero-people-read-tip =
    { $kind ->
        [grants] { $year ->
            [none] The older ones are missing here.
           *[other] The older ones are missing here. Of { $year }, some may be missing too.
        }
        [epmc] The older ones are missing from the list and every count, unless OpenAlex has them too. Of { $year }, some may be missing too.
       *[works] The older ones are missing from the list, the chart and every count. Of { $year }, some may be missing too.
    }
# The same line when the number OpenAlex has is not known, or, $kind lack, when the researcher has an OpenAlex profile the list was
# never read by (added or restored since the lookup); also in the tooltips of weavero-people-scope-listed. Then its tooltip.
weavero-people-read-open =
    { $kind ->
        [lack] { $read } publications read from OpenAlex, but not yet for every profile
        [grants] { $read } grants read from OpenAlex: there may be more
       *[works] { $read } publications read from OpenAlex: there may be more
    }
weavero-people-read-open-tip =
    { $kind ->
        [lack] This researcher has an OpenAlex profile whose publications were not read. They are missing from the list, the chart and every count.
        [grants] OpenAlex did not say how many it has. Older ones may be missing here.
       *[works] OpenAlex did not say how many it has. Older ones may be missing from the list, the chart and every count.
    }
weavero-people-read-why =
    { $why ->
        [max] Weavero reads { $max } at most
        [off] OpenAlex is turned off in Weavero’s settings
        [offepmc] Europe PMC is turned off in Weavero’s settings
        [limit] OpenAlex’s daily limit is reached: go on after { $time }
       *[failed] the reading was interrupted by an error
    }
weavero-people-read-rest = Read the Rest
# The co-authors' heading's tooltip: works read before Weavero kept every author ($count of them).
weavero-people-scope-first =
    { $count ->
        [1] 1 publication counts with its first three authors only. Look Up Online completes it.
       *[other] { $count } publications count with their first three authors only. Look Up Online completes them.
    }
# The Overview's lists over the Publications: every work's co-authors, your collections.
weavero-people-scope-coauthors = Co-authors
weavero-people-scope-collections = In your collections
# Beside the h-index and the citations while a part is chosen: they count all the works.
weavero-people-scope-career = Whole career
# The block's title: your items with an author of this name (not the OpenAlex works of the Publications).
weavero-people-pane-lib-title = In your libraries, by author name
# Before the works: how many items were found by the name ("293 items · 276 publications").
weavero-people-pane-wk-items =
    { $count ->
        [1] 1 item
       *[other] { $count } items
    }
# $mine, $groups: how many of the works have a copy in My Library, in a group library (a work in both counts in both).
weavero-people-pane-wk-split = { $mine } in My Library · { $groups } in group libraries
# The bar chart's tooltip on one year, or on a group of years. $year: "2003" or "1990–1994"; $count: its works.
weavero-people-pane-wk-year =
    { $count ->
        [1] { $year }: 1 publication
       *[other] { $year }: { $count } publications
    }
# The chart's name for screen readers. $list: each year with its works, as weavero-people-pane-wk-year writes them.
weavero-people-pane-wk-chart = Publications per year: { $list }
# The parts' headings.
weavero-people-pane-wk-coauthors = Co-authors in your libraries
weavero-people-pane-wk-venues = Published in
weavero-people-pane-wk-collections = In collections
# The researcher's latest publications in the side pane ($source: openalex, its tooltip says so and of which day; library).
weavero-people-pane-wk-latest =
    { $source ->
        [openalex] Latest publications
       *[library] Latest publications in your libraries
    }
# A co-author's chip tooltip, after their name. $count: the publications they share with the researcher.
weavero-people-pane-wk-coauthor-tip =
    { $count ->
        [1] 1 publication together
       *[other] { $count } publications together
    }
# Its second line when the co-author is a researcher of the tab.
weavero-people-pane-wk-coauthor-open = Click to open their page.
# A collection's tooltip. $library: the library that holds it.
weavero-people-pane-wk-collection-tip = Show this collection in { $library }
# The "+N" at the end of a list the page shortens (its tooltip). $count: how many it does not show.
weavero-people-pane-wk-more-coauthors =
    { $count ->
        [1] { $count } more co-author not shown
       *[other] { $count } more co-authors not shown
    }
weavero-people-pane-wk-more-venues =
    { $count ->
        [1] { $count } more journal or publisher not shown
       *[other] { $count } more journals or publishers not shown
    }
weavero-people-pane-wk-more-collections =
    { $count ->
        [1] { $count } more collection not shown
       *[other] { $count } more collections not shown
    }
# The "×2" badge after a latest work, for screen readers. $count: its copies.
weavero-people-pane-wk-copies = { $count } copies in your libraries
# The researcher page's edit mode (MJT 2026-11-26): its Done button (its Cancel: weavero-common-cancel).
weavero-people-page-done = Done
# A link's dates in the family tree (lib/people-tree.ts wvLtWhen). $type: the link's kind
# (weavero-people-lt-edge); $from, $to: its start and its end, a year or a date; $kind: range (both
# ends), end (a PhD's graduation, or both ends the same year), from (only its start known), until (only
# its end known), unknown (a year whose source does not tell which end it is).
weavero-people-lt-when =
    { $kind ->
        [range] { $type } { $from }–{ $to }
        [from] { $type } from { $from }
        [until] { $type } until { $to }
        [unknown] { $type } { $from }?
       *[end] { $type } { $to }
    }
# $date: the year of a link whose source does not tell whether the link started or ended then.
weavero-people-lt-when-tip = { $date }: the source does not say whether the link started or ended that year.
# A label of the tree's lines where two mentors' labels stand above one student: $label the link ("PhD 1992"), $mentor the
# mentor's family name.
weavero-people-lt-edge-of = { $label } ({ $mentor })
# Researchers, the Google Contacts design, step 2 (MJT 2026-11-25/26): the left pane's views and groups,
# Browse by, the active filters above the table, a row's actions under the mouse and its menu, the bar of
# the checked rows, the column menu. $view: all (every researcher), followed, check, queue (the suggested
# links), dupes (possible duplicates), conflict (sources disagree), noOrcid, notes (the researchers with a note), import (from a file);
# $group: manage, browse.
weavero-people-nav =
    { $view ->
        [followed] Followed
        [check] To check
        [queue] Suggested links
        [dupes] Duplicates
        [conflict] Sources disagree
        [noOrcid] Without ORCID
        [notes] With notes
       *[all] Researchers
    }
weavero-people-nav-head =
    { $group ->
        [manage] Fix and manage
       *[browse] Browse by
    }
weavero-people-dupe-none = No possible duplicates.
# An active filter above the table: $filter its name (as weavero-people-filter), $value the value;
# $state: in (included) or out (excluded with Alt+click).
weavero-people-fchip =
    { $state ->
        [out] { $filter }: not { $value }
       *[in] { $filter }: { $value }
    }
weavero-people-fchip-toggle =
    { $state ->
        [out] Not: { $filter }
       *[in] { $filter }
    }
weavero-people-fchip-remove = Remove this filter
# The bar above the table once rows are checked. $act: all (select all), follow, unfollow, merge.
weavero-people-sel =
    { $act ->
        [follow] Follow
        [unfollow] Unfollow
        [merge] Merge
       *[all] Select all
    }
weavero-people-sel-count =
    { $count ->
        [1] 1 selected
       *[other] { $count } selected
    }
weavero-people-sel-merge-tip = Check exactly two researchers to merge them
weavero-people-sel-merge-into =
    .label = Merge into { $name }
# A row's checkbox, on its avatar. $name: the researcher.
weavero-people-sel-row = Select { $name }
# The actions at a row's right end, under the mouse. $act: follow, unfollow, edit, more.
weavero-people-row-act =
    { $act ->
        [follow] Follow
        [unfollow] Unfollow
        [edit] Edit
       *[more] More actions
    }
# A row's menu (its ⋮ and a right-click). $act: open, edit, follow, unfollow, check (mark to check),
# checked (mark as checked), refresh, self ("This Is Me": the record is the user's own, Citing my work),
# notself (it is not), remove.
weavero-people-row-menu =
    .label = { $act ->
            [open] Open
            [edit] Edit
            [follow] Follow
            [unfollow] Unfollow
            [check] Mark to check
            [checked] Mark as checked
            [refresh] Look Up Online Again
            [self] This Is Me
            [notself] Not Me
            [guide] Online Guide: Filters
           *[remove] Remove…
        }
# The column menu (a right-click on the table's header): the columns' names, as weavero-people-table-col.
weavero-people-table-colmenu =
    .label = { $col ->
            [name] Name
            [disagree] Disagreement
            [institution] Institution
            [country] Country
            [papers] In Your Libraries
            [papersMine] My Library
            [papersGroups] Group Libraries
            [advisor] PhD advisor
           *[phd] PhD year
        }
weavero-people-table-colreset =
    .label = Restore default columns
# Researchers' tags (MJT 2026-11-26, "tag authors, same as for the Zotero items"): the page's section and the
# Tags column's title; the column menu's entry; the tag selector at the bottom of the left pane (nothing to
# show, its actions button, Deselect all); a tag's context menu ($act: color -- the colour submenu --, nocolor,
# position -- the position submenu --, rename, delete); the page's field adding one; a tag chip's remove
# button ($name: the tag); the bar's Tag menu and its New tag entry; the prompts ($name: the tag; $count: how
# many researchers); the tenth colour refused.
weavero-people-tags = Tags
weavero-people-tags-col =
    .label = Tags
weavero-people-tagsel-none = No tags to display
weavero-people-tagsel-actions =
    .title = Actions
weavero-people-tagsel-deselect =
    .label = Deselect all
weavero-people-tag-menu =
    .label = { $act ->
            [color] Assign color
            [nocolor] Remove color
            [position] Position
            [rename] Rename tag…
           *[delete] Delete tag…
        }
weavero-people-tag-add =
    .placeholder = Add a tag
weavero-people-tag-remove = Remove { $name }
weavero-people-bulk-tag = Tag
weavero-people-bulk-tag-new =
    .label = New tag…
weavero-people-tag-new-prompt = Tag the selected researchers with:
weavero-people-tag-rename-prompt = Rename “{ $name }” for every researcher:
weavero-people-tag-delete-ask =
    { $count ->
        [1] Remove the tag “{ $name }” from 1 researcher?
       *[other] Remove the tag “{ $name }” from { $count } researchers?
    }
weavero-people-tag-colors-full = Nine tags at most have a color.
weavero-pref-people-enable =
    .aria-label = Enable Researchers
weavero-pref-people-desc = A tab of what you know about researchers, with sources. <a data-l10n-name="guide-link">Learn more</a>
# The Researchers button in the collections pane's toolbar (people-toolbar.ts, MJT 2026-11-27).
weavero-pref-people-toolbar-button =
    .label = Researchers button in the collections pane’s toolbar
weavero-pref-people-toolbar-button-desc = Opens the Researchers tab; <strong>Ctrl/Cmd+click</strong> opens it beside.
# The user's own OpenAlex key (oakey140): the field's label, then one line with a link to
# OpenAlex's key page (<a data-l10n-name="key-page">; its address is in prefs.html).
weavero-pref-people-openalex-key = OpenAlex Key:
# The numbers can change (help.openalex.org/api/authentication, 2026-12-21: $1 a day with a free key, $0.10 for a network
# without, $0.0001 a list request; a search by words counts for ten). The last link is drawn as an info button.
weavero-pref-people-openalex-key-desc = About 10,000 requests a day; without a key, about 1,000. <a data-l10n-name="key-page">Get a free key</a> <a data-l10n-name="guide-link" title="Learn more">Learn more</a>
# The user's own Semantic Scholar key (srcauto140): the same, asked for on a form.
weavero-pref-people-s2-key = Semantic Scholar Key:
weavero-pref-people-s2-key-desc = 1 request a second; without a key, a limit shared by all. <a data-l10n-name="key-page">Request a key</a> <a data-l10n-name="guide-link" title="Learn more">Learn more</a>
# Under a key (keycheck140): what the service says of it. $service: its name; $left: the requests left today.
weavero-pref-key-state =
    { $state ->
        [checking] Checking…
        [ok] Key accepted.
        [left] { $left ->
            [1] Key accepted: { $left } request left today.
           *[other] Key accepted: { $left } requests left today.
        }
        [inactive] { $service } has not activated this key yet: see your account there.
        [busy] Could not check now: { $service } is busy. Try again in a minute.
        [shape] This cannot be a key: check that you copied it whole.
       *[unreachable] Could not reach { $service }. Try again later.
    }
# When Settings opens: the last answer ($said, a whole sentence) and when ($date).
weavero-pref-key-checked = { $said } Checked { $date }.
# The button beside a key.
weavero-pref-key-check = Check
# How each place of the Researchers tab writes a name (people3): the list, a researcher's page
# title, the Links rows, the family tree's boxes.
weavero-pref-people-names-desc = How each part of the Researchers tab writes a name. <a data-l10n-name="guide-link">Learn more</a>
# Settings > Literature > Data Sources (netset141, MJT 2026-12-23): one line per service, what it gives ($source; "s2key":
# Semantic Scholar with the user's own key), the requests sent to it today; then the sites that are only opened.
weavero-pref-sources-desc = What Weavero asks online. Click a name to see what is sent. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-source-gives =
    { $source ->
        [openalex] Publications, citations, Citing Papers
        [orcid] Positions, institutions, PhD, web pages
        [hal] HAL id (French archive)
        [zbmath] Mathematics, mechanics: fields and ids
        [thesesfr] French theses: advisors and students
        [idref] French library ids, year of birth
        [wikidata] Advisors, students, profiles on other sites
        [s2key] Citations, missing abstracts. Your key: set
        [s2] Citations, abstracts; no key: mostly refused
        [epmc] Life sciences: publications and abstracts
        [inspire] High-energy physics: posts, PhD, advisor
        [anr] French grants, by ORCID iD or name
       *[scholar] One profile’s citations, only when you click
    }
weavero-pref-source-today =
    { $n ->
        [0] none today
       *[other] { $n } today
    }
    .title = Requests sent today
weavero-pref-sources-links = Links only (opened in your browser)
weavero-pref-sources-links-desc = CNKI, Baidu Scholar, ResearchGate, Scopus…: never read by Weavero.
weavero-pref-people-names-list = Researcher list
weavero-pref-people-names-heading = Title of a researcher’s page
weavero-pref-people-names-links = Links (PhD advisors, PhD students…)
weavero-pref-people-names-tree = Academic family tree
weavero-pref-people-names-last =
    .label = Last, First
weavero-pref-people-names-first =
    .label = First Last
# Backups of Weavero's own data (modules/backups.ts, branch backups, MJT
# 2026-11-22): the Settings section, the Restore list and its preview, the
# notices. A size reuses weavero-sdt-build-size-one.
weavero-pref-backups-title = Backups
weavero-pref-backups-desc = Zotero’s backups leave out Weavero’s data: it keeps its own. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-backups-auto =
    .label = Back up automatically
weavero-pref-backups-auto-desc = Daily and before each update, a copy of Weavero’s data and settings.
weavero-pref-backups-keep-lead = Keep the last
weavero-pref-backups-keep-unit = { $count ->
        [1] daily backup
       *[other] daily backups
    }
weavero-pref-backups-keep-desc = Of the other backups, the last 5 of each kind are kept.
weavero-pref-backups-actions-title = Your Backups
weavero-pref-backups-now = Back Up Now
weavero-pref-backups-restore = Restore…
weavero-pref-backups-export = Export…
weavero-pref-backups-import = Import…
weavero-pref-backups-open = Open Folder
weavero-pref-backups-where = Backups are kept in { $path }
weavero-pref-backups-last = Last backup: { $date } ({ $reason }). { $count ->
        [1] { $count } backup
       *[other] { $count } backups
    }, { $size } in all.
weavero-pref-backups-none = No backup yet.
weavero-pref-backups-last-error = The last backup failed ({ $date }): { $error }
weavero-pref-backups-restored = { $kind ->
        [import] Imported on { $date } from the file backed up as { $from }. To undo it, restore the backup “Before an import” of { $pre }.
       *[other] Restored on { $date } from the backup of { $from }. To undo it, restore the backup “Before a restore” of { $pre }.
    }
weavero-pref-backups-restore-failed = The restore of { $date } did not happen ({ $problem }). Your data and settings were left as they were.
weavero-pref-backups-pending = { $kind ->
        [import] An import waits for Zotero to start again.
       *[other] A restore of the backup of { $date } waits for Zotero to start again.
    } Weavero writes it before it reads its data, so nothing it still holds in memory can write over it.
weavero-pref-backups-pending-restart = Restart Zotero Now
weavero-pref-backups-pending-cancel = Cancel Restore
weavero-pref-backups-working = Backing up…
weavero-pref-backups-backed-up = Backed up: { $date }.
weavero-pref-backups-exported = Written: { $path }
weavero-pref-backups-staged = Done: Weavero restores it the next time Zotero starts.
weavero-pref-backups-failed = That did not work: { $error }
weavero-pref-backups-checking = Checking the backup…
weavero-pref-backups-pick = Pick a backup: what restoring it would change is shown below.
weavero-pref-backups-no-backups = There is no backup to restore yet.
weavero-pref-backups-from-file = From the file { $file }, made on { $date } by Weavero { $version }. What importing it would change:
weavero-pref-backups-opt-data =
    .label = Data
weavero-pref-backups-opt-settings =
    .label = Settings
weavero-pref-backups-go-restore = Restore This Backup…
weavero-pref-backups-go-import = Import This File…
weavero-pref-backups-cancel = Cancel
weavero-backups-ask-title = Restore a Weavero backup
weavero-backups-ask-restore = Restore { $what ->
        [data] Weavero’s data
        [settings] Weavero’s settings
       *[both] Weavero’s data and settings
    } from the backup of { $date }? What you have now is backed up first.
weavero-backups-ask-import-title = Import Weavero data
weavero-backups-ask-import = Replace { $what ->
        [data] Weavero’s data
        [settings] Weavero’s settings
       *[both] Weavero’s data and settings
    } with those of { $file }? What you have now is backed up first.
weavero-backups-ask-restart = Restart Zotero Now
weavero-backups-ask-later = At the Next Start
weavero-backups-export-title = Export Weavero’s Data
weavero-backups-import-title = Import Weavero’s Data
# Reset All Settings to Default, Restore Settings from a Saved Copy (modules/prefs-reset.ts,
# MJT 2026-12-03): Settings -> Backups, the block after "Your backups"; Zotero's confirm
# dialogs; the line under the buttons.
weavero-pref-prefs-reset-title = Reset Settings
weavero-pref-prefs-reset-desc = Every Weavero setting back to its default; your data stays.
weavero-pref-prefs-reset-button = Reset All Settings to Default…
weavero-pref-prefs-restore-button = Restore Settings from a Saved Copy…
weavero-prefs-reset-warn-title = Reset Weavero’s settings?
weavero-prefs-reset-warn-intro =
    { $count ->
        [1] The Weavero setting you changed goes back to its default.
       *[other] The { $count } Weavero settings you changed go back to their defaults.
    }
weavero-prefs-reset-warn-data = Your data stays as it is.
weavero-prefs-reset-warn-state = Your windows, tabs and panes stay as they are.
weavero-prefs-reset-warn-saved = Your current settings are saved first, to { $path }.
weavero-prefs-reset-warn-restart = Some settings change only after Zotero restarts.
weavero-prefs-reset-warn-ok = Reset Settings
weavero-prefs-reset-failed-title = Weavero’s settings were not reset
weavero-prefs-reset-failed = Your current settings could not be saved to { $path }, so nothing was reset. Check that the folder can be written to and that the disk is not full, then try again.
weavero-prefs-reset-done-title = Weavero’s settings are reset
weavero-prefs-reset-done = { $count ->
        [1] { $count } setting is back to its default.
       *[other] { $count } settings are back to their defaults.
    } Your previous settings are saved in { $path }.
weavero-prefs-reset-done-failed = { $count ->
        [1] { $count } setting could not be reset: { $keys }.
       *[other] { $count } settings could not be reset: { $keys }.
    }
weavero-prefs-reset-done-restart = Some settings change only after Zotero restarts.
weavero-prefs-reset-later = Later
weavero-prefs-reset-status-nothing = All of Weavero’s settings are already at their defaults.
weavero-prefs-reset-status = { $failed ->
        [0] { $count ->
            [1] Reset: { $count } setting is back to its default.
           *[other] Reset: { $count } settings are back to their defaults.
        }
       *[other] Reset: { $count } settings are back to their defaults, { $failed } could not be reset.
    } Previous settings: { $path }
weavero-prefs-restore-pick-title = Restore Weavero’s Settings
weavero-prefs-restore-warn-title = Restore Weavero’s settings?
weavero-prefs-restore-warn-intro = { $count ->
        [1] { $count } setting changes to what was saved in { $file } on { $date }.
       *[other] { $count } settings change to what was saved in { $file } on { $date }.
    }
weavero-prefs-restore-warn-kept = Your data, windows, tabs and panes stay as they are.
weavero-prefs-restore-warn-saved = Your current settings are saved first, to { $path }.
weavero-prefs-restore-warn-ok = Restore Settings
weavero-prefs-restore-failed-title = Weavero’s settings were not restored
weavero-prefs-restore-failed = Your current settings could not be saved to { $path }, so nothing was restored. Check that the folder can be written to and that the disk is not full, then try again.
weavero-prefs-restore-partial-title = Some settings wait for a restart
weavero-prefs-restore-partial = { $count ->
        [1] { $count } setting could not be set back in this session: { $keys }. Restart Zotero, then restore the same copy again.
       *[other] { $count } settings could not be set back in this session: { $keys }. Restart Zotero, then restore the same copy again.
    }
weavero-prefs-restore-status = { $failed ->
        [0] { $count ->
            [1] Restored from { $file }: { $count } setting changed.
           *[other] Restored from { $file }: { $count } settings changed.
        }
       *[other] Restored from { $file }: { $count } settings changed, { $failed } waiting for Zotero to restart.
    }
weavero-prefs-restore-status-nothing = The settings in that copy are the ones you have: nothing to restore.
weavero-prefs-restore-unreadable = That file could not be read.
weavero-prefs-restore-not-settings = That file is not a copy of Weavero’s settings.
weavero-prefs-restore-newer = That copy was made by a newer Weavero: update Weavero to restore it.
weavero-prefs-restore-damaged = That copy is damaged: nothing was restored.
weavero-backups-row = { $date } — { $reason } — { $size }
weavero-backups-reason-daily = daily
weavero-backups-reason-manual = Back Up Now
weavero-backups-reason-pre-restore = before a restore
weavero-backups-reason-pre-import = before an import
weavero-backups-reason-import = imported from { $file }
weavero-backups-reason-update = before the update to { $to }
weavero-backups-reason-update-from = before the update from { $from } to { $to }
weavero-backups-reason-other = automatic ({ $reason })
weavero-backups-store-bookmarks = Bookmarks
weavero-backups-store-outlines = Outlines
weavero-backups-store-ann-order = Annotation order
weavero-backups-store-note-view = Note outlines and folds
weavero-backups-store-sessions = Tab sessions
weavero-backups-store-saved-windows = Saved windows
weavero-backups-store-tab-groups-file = Tab groups (file copy)
weavero-backups-store-tab-groups-bak = Tab groups (previous copy)
weavero-backups-store-outline-eval = Outline evaluations
weavero-backups-store-feeds = Feeds lists
weavero-backups-store-feeds-export = Alerts file
weavero-backups-store-tab-groups = Tab groups
weavero-backups-store-settings = Settings
weavero-backups-diff-line = { $store }: { $changes }
weavero-backups-diff-added = { $count } added
weavero-backups-diff-removed = { $count } removed
weavero-backups-diff-changed = { $count } changed
weavero-backups-diff-file-added = added (not here now)
weavero-backups-diff-file-removed = removed (not in this backup)
weavero-backups-diff-file-changed = replaced
weavero-backups-diff-none = Nothing would change: this holds the data and settings you have now.
# Settings an imported file or a saved copy does not bring (lib/prefs-guard.ts): named in the
# preview and in the question. $names: the four below, as a list.
weavero-backups-not-taken = Not taken from the file: { $names }. They stay as you have them now; change them in Settings.
weavero-backups-not-taken-updates = update settings
weavero-backups-not-taken-app-links = app links and their schemes
weavero-backups-not-taken-skip-confirm = “Open without confirmation dialog”
weavero-backups-not-taken-file-links = links to files
weavero-backups-failed-title = Weavero could not back up its data
weavero-backups-failed-kept = Your earlier backups are kept.
weavero-backups-failed-disk-full = The disk is full.
weavero-backups-failed-locked = Another program holds one of Weavero’s files. Weavero tries again at the next backup.
weavero-backups-failed-too-large = Weavero’s data is larger than a backup may be (256 MB).
weavero-backups-failed-other = Something went wrong: { $error }
weavero-backups-damaged = This backup is damaged (a file does not match its record) and was removed.
weavero-backups-import-newer = This file was made by a newer Weavero. Update Weavero, then import it.
weavero-backups-import-not-weavero = This is not a file exported by Weavero.
weavero-backups-restored-title = Weavero restored a backup
weavero-backups-restored = Weavero’s data and settings are those of the backup of { $date }. To undo it, restore the copy made just before, in Settings → Weavero → Backups.
# Added to the notice when tab sessions were restored. “List all tabs” is Zotero's name for its tabs list.
weavero-backups-restored-sessions = The open windows were left as they are: choose the session to open in “List all tabs”, under Sessions.
weavero-backups-restore-failed-title = Weavero did not restore the backup
weavero-backups-restore-failed = The backup of { $date } was not restored: your data and settings are as they were.
# Researchers: the lineage tree (peoplenet, MJT 2026-11-25). $type: phd, coadvisor, postdoc, research,
# ra (undergraduate research assistant), other. $source: the Academic Family Tree's own name.
weavero-people-lt-back = Back
weavero-people-lt-forward = Forward
weavero-people-lt-home = Back to { $name }
weavero-people-lt-zoom-in = Zoom in
weavero-people-lt-zoom-out = Zoom out
weavero-people-lt-fit = Fit the whole tree
weavero-people-lt-export = Export
weavero-people-lt-export-svg =
    .label = SVG Image…
weavero-people-lt-export-png =
    .label = PNG Image…
weavero-people-lt-export-csv =
    .label = CSV Table…
weavero-people-lt-export-title = Export the Lineage Tree
weavero-people-lt-edge =
    { $type ->
        [phd] PhD
        [coadvisor] Co-advisor
        [postdoc] Postdoc
        [research] Research scientist
        [ra] Research assistant
       *[other] Other
    }
weavero-people-lt-more-up =
    { $count ->
        [1] { $count } more mentor not shown
       *[other] { $count } more mentors not shown
    }
weavero-people-lt-more-down =
    { $count ->
        [1] { $count } more trainee not shown
       *[other] { $count } more trainees not shown
    }
weavero-people-lt-fewer = Show fewer
weavero-people-lt-phd = PhD { $year }
weavero-people-lt-tree-inst = the institution the { $source } lists, which may be an earlier one
weavero-people-lt-aft-tip = This researcher’s page on the { $source } ({ $licence })
weavero-people-lt-open-tip = Open this researcher in Researchers
weavero-people-lt-follow-tip = Add to Researchers and follow
weavero-people-lt-card-tip = Click to center the tree on this researcher
weavero-people-lt-grants = NIH grants: { $list }
# The line under the family tree, under the Mentors and Trainees card and in the picture's foot: "Sources: Wikidata (CC0) ·
# Academic Family Tree (CC BY 4.0, export of 2026-04)". weavero-people-lt-open-in: the right-click menu of a person there.
weavero-people-lt-sources = Sources: { $sources }
weavero-people-lt-export-of = export of { $version }
weavero-people-lt-open-in =
    .label = Open in { $source }
weavero-people-lt-chip-from = From: { $sources }
# Where a value comes from, in its tooltip (srctip140): weavero-people-lt-chip-from without a day; with one,
# "From: OpenAlex and ORCID, read on 2026-12-10" when every source was read that day, else each source with its own
# (weavero-people-from-dated), inside the list of weavero-people-lt-chip-from. $sources a list of names; $date a day.
# weavero-people-from-years: the years beside a name ("Ada Kumquat (1998-2002)"), when only some of its sources give them.
# weavero-people-from-byname: the figures of "In your libraries, by author name".
weavero-people-from-read = From: { $sources }, read on { $date }
weavero-people-from-dated = { $source } ({ $date })
weavero-people-from-years = Years from: { $sources }
weavero-people-from-byname = Counted from your items, by the author’s name
# The researcher header's Data Sources button: its tooltip.
weavero-people-src-button = Data sources
# The funnel of a researcher's page (people-srcfilter.ts, srcfilter140): its tooltip and its popup's name; the word
# before the sources chosen, in the chip and over the tiles; a tile's count of values ($count).
weavero-people-srcf-tip = Filter the whole page by source of data
weavero-people-srcf-field = Source
weavero-people-srcf-values =
    { $count ->
        [0] { $count } values
        [one] { $count } value
       *[other] { $count } values
    }
# In the place of what the choice leaves out ($sources, as "ORCID or HAL"): $how only -- they are the ones shown and
# gave nothing for that part of the page; hidden -- they are left out, and that part had nothing else.
weavero-people-srcf-none =
    { $how ->
        [hidden] Only from { $sources }, hidden
       *[only] Nothing from { $sources }
    }
# On the Data Sources page, the tooltip of what a source gave: a click opens the researcher's page with only that.
weavero-people-srcf-open = Show only what { $source } gave, on the researcher’s page
# The Academic Family Tree's credit on that page: $name the site, $licence its licence,
# $version the date of the export Weavero reads.
weavero-people-src-aft = { $name }, { $licence }, export of { $version }
# The Data Sources page's line on where the citation figures (h-index, i10-index, citations) come from: $how
# "works" when Weavero computed them from the OpenAlex works listed, else $source names the source (a proper name);
# $date the day they were read, "none" when unknown.
weavero-people-src-metrics =
    .label = { $how ->
        [works] { $date ->
            [none] Citation metrics: computed from the OpenAlex publications listed
           *[other] Citation metrics: computed from the OpenAlex publications listed, { $date }
        }
       *[other] { $date ->
            [none] Citation metrics: { $source }
           *[other] Citation metrics: { $source }, { $date }
        }
    }
# A researcher's Data Sources page (srcpage140, MJT 2026-12-22), opened by the header's info button. Its title.
weavero-people-ds-title = Data Sources
# A source the user turned off in Settings (netset141), after its name ($source): "list" among other names, else alone.
weavero-source-off =
    { $how ->
        [list] { $source } (off)
       *[alone] { $source }, off
    }
# A person given by name alone, with OpenAlex off.
weavero-people-openalex-off = OpenAlex is off in Settings: nobody can be looked up by name alone.
# What is missing, when every source that has it is off.
weavero-people-ds-gap-off = Only sources that are off in Settings could give it.
# The page's three headings ($part).
weavero-people-ds-part =
    { $part ->
        [here] What Is Here
        [gaps] What Could Complete It
       *[all] The Sources
    }
# What a source gave, listed after its name: $count values of a kind ($kind): ids identifiers; names forms of the
# name; jobs positions, institutions and countries; phd the PhD's institution, country, year and title; birth the year
# of birth; web web pages; topics research topics; grants grants; links advisors, students and other linked people; works publications; abstracts their
# abstracts; figures citation figures (h-index...).
weavero-people-ds-kind =
    { $kind ->
        [ids] { $count ->
            [0] { $count } identifiers
            [one] { $count } identifier
           *[other] { $count } identifiers
        }
        [names] { $count ->
            [0] { $count } forms of the name
            [one] { $count } form of the name
           *[other] { $count } forms of the name
        }
        [jobs] { $count ->
            [0] { $count } positions and institutions
            [one] { $count } position or institution
           *[other] { $count } positions and institutions
        }
        [phd] { $count ->
            [0] { $count } PhD details
            [one] { $count } PhD detail
           *[other] { $count } PhD details
        }
        [birth] { $count ->
            [0] { $count } years of birth
            [one] year of birth
           *[other] { $count } years of birth
        }
        [web] { $count ->
            [0] { $count } web pages
            [one] { $count } web page
           *[other] { $count } web pages
        }
        [topics] { $count ->
            [0] { $count } research topics
            [one] { $count } research topic
           *[other] { $count } research topics
        }
        [grants] { $count ->
            [0] { $count } grants
            [one] { $count } grant
           *[other] { $count } grants
        }
        [links] { $count ->
            [0] { $count } advisors and students
            [one] { $count } advisor or student
           *[other] { $count } advisors and students
        }
        [typed] { $count ->
            [0] { $count } details you typed
            [one] { $count } detail you typed
           *[other] { $count } details you typed
        }
        [works] { $count ->
            [0] { $count } publications
            [one] { $count } publication
           *[other] { $count } publications
        }
        [preprints] { $count ->
            [0] { $count } preprints of a listed paper
            [one] { $count } preprint of a listed paper
           *[other] { $count } preprints of a listed paper
        }
        [abstracts] { $count ->
            [0] { $count } abstracts
            [one] { $count } abstract
           *[other] { $count } abstracts
        }
        [figures] { $count ->
            [0] { $count } citation figures
            [one] { $count } citation figure
           *[other] { $count } citation figures
        }
       *[other] { $count ->
            [0] { $count } other values
            [one] { $count } other value
           *[other] { $count } other values
        }
    }
# When a source last gave something ($date, YYYY-MM-DD); $how export: the date of the file Weavero reads; own: the user's
# own values.
weavero-people-ds-read =
    { $how ->
        [own] Kept on { $date }
        [export] Export of { $date }
       *[read] Read on { $date }
    }
# No source at all yet; then the outside sources that gave nothing ($sources: their names, a list).
weavero-people-ds-nothing = No source has given anything yet.
# The outside sources that gave nothing about this researcher, after a comma list: those asked (with the day), then those
# not asked yet.
weavero-people-ds-empty = Asked on { $date }, nothing found: { $sources }
weavero-people-ds-silent = Not asked yet: { $sources }
# The totals, each after its number: $kind values (all), confirmed, suggested, chosen (kept or typed by the user),
# items (from the user's items alone), aside (another value was kept), rejected; works, then those with a DOI, with an
# abstract, in the user's libraries.
weavero-people-ds-total =
    { $kind ->
        [confirmed] { $count ->
            [0] confirmed
            [one] confirmed
           *[other] confirmed
        }
        [suggested] { $count ->
            [0] suggested
            [one] suggested
           *[other] suggested
        }
        [chosen] { $count ->
            [0] chosen by you
            [one] chosen by you
           *[other] chosen by you
        }
        [items] { $count ->
            [0] from your items only
            [one] from your items only
           *[other] from your items only
        }
        [aside] { $count ->
            [0] set aside for another value
            [one] set aside for another value
           *[other] set aside for another value
        }
        [rejected] { $count ->
            [0] rejected
            [one] rejected
           *[other] rejected
        }
        [works] { $count ->
            [0] publications
            [one] publication
           *[other] publications
        }
        [doi] { $count ->
            [0] with a DOI
            [one] with a DOI
           *[other] with a DOI
        }
        [abs] { $count ->
            [0] with an abstract
            [one] with an abstract
           *[other] with an abstract
        }
        [inLib] { $count ->
            [0] in your libraries
            [one] in your libraries
           *[other] in your libraries
        }
       *[values] { $count ->
            [0] values in all
            [one] value in all
           *[other] values in all
        }
    }
weavero-people-ds-once = A value that several sources give counts once here.
weavero-people-ds-complete = Nothing is missing.
# What is missing ($gap), one line each. $count: publications; $date: the last lookup.
weavero-people-ds-gap =
    { $gap ->
        [never] Never looked up online
        [old] Last looked up on { $date }, more than six months ago
        [openalex] No OpenAlex profile, so no list of publications
        [orcid] No ORCID iD
        [idref] No IdRef id
        [wikidata] No Wikidata item
        [job] No position or institution
        [phd] No PhD
        [birth] No year of birth
        [advisor] No advisor
        [works] No publications read from OpenAlex
        [scholar] No Google Scholar profile
        [scholarCheck] Google Scholar profile not confirmed
        [scholarFigures] Google Scholar figures not read
        [s2Figures] Semantic Scholar figures not read
        [worksLack] Publications not read for every OpenAlex profile
        [worksOpen] OpenAlex may have older publications that are not listed
        [abstracts] { $count ->
            [0] { $count } publications without an abstract
            [one] { $count } publication without an abstract
           *[other] { $count } publications without an abstract
        }
       *[worksMore] { $count ->
            [0] { $count } older publications on OpenAlex are not listed
            [one] { $count } older publication on OpenAlex is not listed
           *[other] { $count } older publications on OpenAlex are not listed
        }
    }
# Under a missing piece: the sources that could give it ($sources). $act add: the last lookup, a recent one, gave nothing.
weavero-people-ds-gap-from =
    { $act ->
        [add] Nothing from { $sources } at the last lookup
       *[other] Could come from: { $sources }
    }
# ... and what a source gives all the same, beside the record: "Academic Family Tree: PhD 1992".
weavero-people-ds-gap-aft = { $source }: { $value }
# Under a missing piece nothing in Weavero can fill. $sources: the ones asked in vain, each with its day: "Semantic Scholar (2026-12-22)".
weavero-people-ds-gap-none =
    { $gap ->
        [abstracts] { $some ->
            [none] OpenAlex gives none, and there is no DOI to ask Semantic Scholar by.
            [all] No source has one: not OpenAlex, nor { $sources }.
           *[some] No source has one for { $count } of them: not OpenAlex, nor { $sources }. The others cannot be asked for.
        }
       *[worksMore] Weavero reads { NUMBER(5000) } at most.
    }
# The one button beside a missing piece ($act); first: a lookup when there was none before.
weavero-people-ds-act =
    { $act ->
        [first] Look Up Online
        [add] Add…
        [scholar] Add Google Scholar Profile…
        [scholarRead] Read Google Scholar
        [s2] Ask Semantic Scholar
        [s2abs] Ask Semantic Scholar
        [rest] Read the Rest
       *[lookup] Look Up Online Again
    }
# The one button at the head of What Could Complete It: asks every source that can answer for the gaps shown.
weavero-people-ds-complete-all = Look Up What Is Missing
weavero-people-ds-complete-tip = Ask, in one click, every source that can answer for the gaps below
# While it asks. $source: a proper name ("ORCID"), or "none" before the first; $wait "yes": the source is busy, asked again in
# $seconds.
weavero-people-ds-asking =
    { $wait ->
        [yes] { $source } is busy: asking again in { $seconds } s…
        [refused] { $source } refused: asking once more in { $seconds } s…
       *[no] { $source ->
            [none] Asking…
           *[other] Asking { $source }…
        }
    }
# While the talk pages are read one by one. $source: "APS Meetings"; $count: the page being read, of $of.
weavero-people-ds-asking-talks = Asking { $source }: talk { $count } of { $of }…
# Over the list of what each source gave; each line is its name, a dash and the words of weavero-people-ds-gave.
weavero-people-ds-gave-head = What each source gave on { $date }:
# $of: the publications an abstract was asked for.
weavero-people-ds-gave =
    { $what ->
        [values] { $count ->
            [1] { $count } new value
           *[other] { $count } new values
        }
        [works] { $count ->
            [1] { $count } new publication
           *[other] { $count } new publications
        }
        [same] nothing new
        [noid] not asked: no identifier to ask by
        [picks] { $count ->
            [1] { $count } profile of this name, above: is it theirs?
           *[other] { $count } profiles of this name, to pick from above
        }
        [busy] busy, try again in a minute
        [busyAt] busy, try again after { $time }
        [limit] daily limit reached, try again after { $time }
        [busyNoKey] no answer: it refuses most requests made without a key.
        [badkey] key refused: check that you copied it whole
        [failed] could not be reached
        [figures] citation figures read
        [norecord] no record that is clearly theirs
        [abstracts] { $count ->
            [1] { $count } abstract, of the { $of } asked for
           *[other] { $count } abstracts, of the { $of } asked for
        }
        [noabstracts] no abstract, of the { $of } asked for
        [checked] { $count } of the { $of } publications on the profile are theirs
        [profile] a profile to confirm, below
        [refused] refused the page: open the profile in your browser
        [reststopped] stopped before the end; what was read is kept
        [stopped] { $count ->
            [1] stopped: { $count } page not read
           *[other] stopped: { $count } pages not read
        }
        [talksrefused] { $count ->
            [1] the site refused: { $count } page not read, try again later
           *[other] the site refused: { $count } pages not read, try again later
        }
       *[none] nothing found
    }
# A Google Scholar profile a source links to; its address follows, then two buttons (Use This Profile, Not Theirs).
weavero-people-ds-cand = Given by { $sources }.
# Under "N publications without an abstract": how many can be asked for.
weavero-people-ds-gap-abs =
    { $count ->
        [1] Semantic Scholar may have it: { $count } has a DOI to ask by.
       *[other] Semantic Scholar may have some: { $count } have a DOI to ask by.
    }
# Under "N publications without an abstract": how many of them are conference talks whose page Look Up What Is Missing reads.
weavero-people-ds-gap-talks =
    { $count ->
        [1] { $count } is a talk with a page on the APS meeting sites, which may have it: Look Up What Is Missing reads it.
       *[other] { $count } are talks with a page on the APS meeting sites, which may have it: Look Up What Is Missing reads them one by one.
    }
# The same for the ones Europe PMC lists.
weavero-people-ds-gap-epmc =
    { $count ->
        [1] Europe PMC lists { $count } of them and may have it: Look Up What Is Missing asks.
       *[other] Europe PMC lists { $count } of them and may have some: Look Up What Is Missing asks for them.
    }
weavero-people-ds-busy = Asking…
weavero-people-ds-private = Opening this page asks nothing online. What each source is sent, and when, is said below.
# The Sources: one card per source ($source). What it is; "other": a source with no words of its own yet.
weavero-people-ds-about =
    { $source ->
        [openalex] An open index of researchers, publications and institutions.
        [orcid] The registry where researchers keep their own record.
        [thesesfr] The French catalog of doctoral theses.
        [idref] The identifiers of people in French library catalogs.
        [hal] The French open archive of scientific papers.
        [epmc] An open index of papers in the life sciences, PubMed’s among them, with their preprints.
        [zbmath] An open index of publications in mathematics and its applications, mechanics included.
        [inspire] The high-energy physics community’s database of papers and people.
        [anr] The French National Research Agency’s open data on the projects it funds.
        [wikidata] An open knowledge base that anyone can edit.
        [academictree] The Academic Family Tree: who trained whom.
        [s2] A search engine for scientific papers.
        [aps] The pages of the talks given at the American Physical Society’s meetings, on two sites: meetings.aps.org and meetings-archive.aps.org.
        [scholar] Google’s search engine for scientific papers.
        [crossref] The registry of the DOIs of publications. Used for references, never for a researcher.
        [radar] The authors you follow, in a file on this computer.
        [items] The items of your libraries.
        [me] What you typed or kept.
       *[other] A source of researchers’ data.
    }
# The labels of a card's lines.
weavero-people-ds-field =
    { $field ->
        [takes] Gives
        [when] Asked
        [sent] Sent
        [trust] How sure
        [limits] Limits
        [also] Also used for
       *[licence] License
    }
# What Weavero takes from the source.
weavero-people-ds-takes =
    { $source ->
        [openalex] Identifiers, forms of the name; their publications with abstracts and citation counts; h-index, i10-index and citations; the grants it says they hold, and those their papers name.
        [orcid] Current positions, institutions and countries, the PhD (institution, country, year), web pages, forms of the name, the grants they list.
        [thesesfr] From their own thesis: institution, year, title and advisors. Also the students whose theses they supervised.
        [idref] Year of birth, the newest post its catalogers dated, their IdRef id, and the ORCID iD, Wikidata item and profiles (Scopus, HAL, zbMATH Open) linked to it.
        [hal] Their HAL id (IdHAL), and the IdRef id beside it.
        [epmc] The publications that carry their ORCID iD: those OpenAlex does not list, PubMed numbers, the preprints of a listed paper, and the abstracts no other source has.
        [zbmath] Their zbMATH id, the main fields of their works, their name in its own characters, their homepage, and their ORCID, IdRef, Wikidata, Google Scholar and DBLP ids.
        [inspire] Their INSPIRE id, their posts with the years, their PhD and its advisor, their name in its own characters, their homepage, and their ORCID, Wikidata and Google Scholar ids.
        [anr] Their grants: the projects where they lead one of the partners, with the title, the number and the year it started.
        [wikidata] Year of birth, PhD advisors and students, forms of the name, their ORCID, IdRef and OpenAlex ids, and their profiles on other sites (Google Scholar, Scopus, HAL…).
        [academictree] Mentors and students, the kind of link and the year it ended, for the family tree.
        [s2] h-index, citations and number of papers; the abstracts OpenAlex does not have.
        [aps] The abstract of a talk that no other source has.
        [scholar] h-index, i10-index and citations; the position, institution, homepage and research topics their profile gives. Never the e-mail’s domain.
        [crossref] The references of a paper without a PDF to read, and the DOI of a reference.
        [radar] Names and OpenAlex ids.
        [items] How your items write the name, and publications OpenAlex does not have.
       *[me] Any value: it stands before every source.
    }
# When Weavero asks it. The button names are Weavero's own.
weavero-people-ds-when =
    { $source ->
        [s2] Only when you click Ask Semantic Scholar or Look Up What Is Missing.
        [aps] Only when you click Look Up What Is Missing.
        [scholar] When you give their profile, or when a lookup you clicked finds it through ORCID or Wikidata: once, to check that it is theirs. After that, only when you click Read Google Scholar or Look Up What Is Missing.
        [crossref] In References, when you click Open in Browser or Add on a reference without a DOI or link, or Get the References from Crossref.
        [zbmath] When you add a researcher, or click Look Up Online Again or Look Up What Is Missing. Not when you build the list from the authors you follow.
        [inspire] When you add a researcher, or click Look Up Online Again or Look Up What Is Missing. Not when you build the list from the authors you follow.
        [anr] When you add a researcher, or click Look Up Online Again or Look Up What Is Missing. Not when you build the list from the authors you follow.
        [epmc] The list: when you add a researcher, or click Look Up Online Again or Look Up What Is Missing. The abstracts: only when you click Look Up What Is Missing. Not when you build the list from the authors you follow.
        [academictree] Never online: Weavero reads a file on this computer.
        [radar] When you build the list from the authors you follow.
        [items] At each lookup, and when a list of publications is shown. Never online.
        [me] Never.
       *[other] When you add a researcher, click Look Up Online Again or Look Up What Is Missing, or build the list from the authors you follow.
    }
# What is sent to it.
weavero-people-ds-sent =
    { $source ->
        [openalex] Their OpenAlex id or ORCID iD; without one, the DOI of the paper they were added from, else their name. Your own OpenAlex key too, if you set one.
        [orcid] Their ORCID iD.
        [thesesfr] Their IdRef id; without one, their name.
        [idref] Their IdRef id, or their ORCID iD.
        [hal] Their ORCID iD.
        [epmc] Their ORCID iD; for the abstracts, the numbers of those publications there, 25 at a time.
        [zbmath] Their ORCID iD, or their zbMATH id once you have kept it.
        [inspire] Their ORCID iD, or their INSPIRE id once you have kept it. The request names what it wants: no e-mail address is asked for.
        [anr] Their ORCID iD and their name, then the numbers of the projects found, to data.gouv.fr, the French government’s open data site, where the ANR publishes them.
        [wikidata] Their Wikidata item or ORCID iD. If Wikidata does not answer, the same question goes to its mirror, qlever.dev. The request names Weavero and its version, as Wikidata asks of every program.
        [s2] The DOIs of up to 100 of their publications and of those without an abstract, then the author id found there. Your own Semantic Scholar key too, if you set one.
        [aps] The address of each talk, as OpenAlex gives it, one at a time.
        [scholar] The address of that profile. Only its first page is read.
        [crossref] The text of the reference, up to 500 characters. For the references of a paper: its DOI, then up to 200 of theirs.
       *[other] Nothing.
    }
# How sure its values are: Weavero's Confirmed and Suggested.
weavero-people-ds-trust =
    { $how ->
        [confirmed] Confirmed: the record is theirs by its identifier, and its values are taken as they are.
        [idref] Confirmed, the record being theirs by its identifier: the ids. Suggested, until you keep or reject them: the year of birth and the post.
        [chosen] Yours: no lookup ever changes it.
        [figures] Shown beside OpenAlex’s figures, never mixed with them. An abstract is shown with its source’s name, and never added to your items.
        [talk] The page is the talk’s own. The abstract is shown with its source, and never added to your items.
        [works] Beside OpenAlex’s publications, whose title, year and journal stay. A publication OpenAlex does not list is marked “Not in OpenAlex”. An abstract is shown with its source’s name, and never added to your items.
        [tree] Shown in the family tree, not added to the values. A person is matched by ORCID iD, by papers in common with your items, or by a full name that only one person there has.
        [match] Used only when the score, the first author and the year all agree.
       *[suggested] Suggested: shown until you keep or reject it.
    }
# Its limits.
weavero-people-ds-limits =
    { $source ->
        [openalex] A person can have several profiles, and a profile can hold someone else’s papers. Weavero reads the details and grants of up to 3 profiles, and up to 5,000 publications of all of them, or the newest 600 of the first 3 when many researchers are looked up in one click. OpenAlex has a daily limit.
        [orcid] Only what the researcher made public. It has no field for a PhD advisor.
        [thesesfr] Only theses defended in France. Not asked without an IdRef id or an ORCID iD.
        [idref] One request every 5 seconds at most, as it asks. Building the list asks for the id alone.
        [hal] Not asked without an ORCID iD. Only the author records that carry that very iD count.
        [epmc] Not asked without an ORCID iD. Only the publications that carry that very iD count, 1,000 of them at first and 5,000 at most (Read the Rest). A preprint is put with a listed paper only when the title is the same, an author is in common and the years agree. One click asks for 200 abstracts at most.
        [zbmath] Not asked without an ORCID iD or a zbMATH id you kept. Only the author record that carries that very iD counts. A main field is one that at least a tenth of their works there are in.
        [inspire] Not asked without an ORCID iD or an INSPIRE id you kept. Only the author record that carries that very iD counts. Its short names of institutions are used only where no other source names one, and its posts only for a researcher who lists none on ORCID.
        [anr] Only the person who leads each partner’s part is in it, not the teams. A grant with their ORCID iD is suggested. One with their name alone is shown apart, and only when something else points to them: the laboratory of another of their grants, an institution of theirs, a paper of theirs that names it, or a co-author who leads another part of it. The grants of France 2030 are not read: that file has no ORCID iDs. The ANR updates its data every month; the projects of 2005–2009 no longer change.
        [wikidata] Not asked without a Wikidata item or an ORCID iD. Only the year is taken from a date of birth.
        [academictree] Only the people in the file, as of the day it was made.
        [s2] The author is chosen by the publications in common, not searched by name. Many publishers give it no abstract. Without a key of your own it refuses most requests: Look Up What Is Missing then asks it last, and does not insist.
        [aps] Only the talks whose own link in OpenAlex is on one of these two sites. An abstract is kept only when the page’s title is the talk’s. Weavero waits between two pages, and stops when the site refuses.
        [scholar] It may refuse, and ask you to prove you are not a robot. Weavero never searches it for a researcher.
        [crossref] An answer that is not sure is not used.
       *[other] Not known.
    }
# Where else Weavero uses it.
weavero-people-ds-also =
    { $source ->
        [scholar] References: when Crossref has no sure answer, Open in Browser opens a Google Scholar search in your browser. Weavero does not read it.
       *[openalex] Citing Papers: once that section is open and in view, the DOI of the item is sent, to list the papers citing it that you do not have.
    }
# The licence of its data, or what its terms ask for.
weavero-people-ds-licence =
    { $source ->
        [orcid] ORCID asks to be named as the source, with a link.
        [s2] Its terms ask to name Semantic Scholar.
        [epmc] The abstracts and texts stay under their publishers’ or authors’ copyright.
        [inspire] CC0 (public domain) for most of its data. Its terms forbid downloading e-mail addresses; Weavero asks for none.
        [openalex] CC0 (public domain).
       *[wikidata] CC0 (public domain).
    }
# The link to the source's own terms, after its licence ("FIZ Karlsruhe, CC BY-SA 4.0").
weavero-people-ds-terms = Terms of use
# The Academic Family Tree's licence line when its file is not on this computer.
weavero-people-ds-noaft = Its file is not on this computer.
# The page's family card and the tree's own window (MJT 2026-12-20 15:28). $name: the researcher the window's tree is for.
weavero-people-lt-mentors = Mentors
weavero-people-lt-trainees = Trainees
weavero-people-lt-window-title = Academic Family Tree — { $name }
# The pane at the tree's left (people-lt-pane.ts, ltpane140; MJT 2026-12-22): its button's tooltip, its splitter's name for a
# screen reader, how many of the trainees listed are in Researchers. The page's Facts: the trainees not among the latest.
weavero-people-lt-pane-toggle =
    { $state ->
        [open] Hide the mentors and trainees
       *[closed] Show the mentors and trainees
    }
weavero-people-lt-pane-split = Resize the list of mentors and trainees
weavero-people-lt-in-list = { $count } in Researchers
weavero-people-lt-earlier = +{ $count } earlier
# The Publications in a window of their own (people-popwin.ts, popwin140; MJT 2026-12-22): the head's button and
# its menu entry (Zotero's tab menu's "Move to New Window", tabs.moveToWindow), the window's title ($name: the
# researcher), its line with no researcher open, the page's line while they are away, Show Window, Bring Back.
weavero-people-pubs-window-open = Move to New Window
weavero-people-pubs-window-menu =
    .label = Move to New Window
weavero-people-pubs-window-title = { $name } — Publications
weavero-people-pubs-window-none = Open a researcher’s page in the Researchers tab: their publications show here.
weavero-people-pubs-away = Publications are in their own window.
weavero-people-pubs-show = Show Window
weavero-people-pubs-show-tip = Bring the publications’ window to the front
weavero-people-pubs-back = Bring Back
weavero-people-pubs-back-tip = Close the window and show the publications here again
weavero-people-lt-chip-tree-tip = Show this person in the family tree
# The tabs of the page’s bottom pane (people-ptabs.ts, treetab140; MJT 2026-12-22): the switch’s name for a screen
# reader; the family tree’s own line, tooltips of Show Window and Bring Back; the tooltip of a "+N" that only counts.
weavero-people-ptabs-label = Publications, family tree and grants
weavero-people-utabs-label = Overview and notes
weavero-people-lt-away = The family tree is in its own window.
weavero-people-lt-show-tip = Bring the family tree’s window to the front
weavero-people-lt-back-tip = Close the window and show the family tree here again
# A researcher’s note in a window of its own (people-notewin.ts, notewin140): the window’s title ($name: "Last, First"),
# the line on the page’s Notes tab meanwhile, the tooltips of Show Window and Bring Back.
weavero-people-note-window-title = Notes - { $name }
weavero-people-note-away = The note is in its own window.
weavero-people-note-show-tip = Bring the note’s window to the front
weavero-people-note-back-tip = Close the window and show the note here again
weavero-people-lt-more-tree-tip = Show the family tree
# Researchers: the strip above the items list while a quick search names a researcher (peoplenet,
# MJT 2026-11-25). $here: their items in this library; $shown: of those, the ones the list shows now;
# $form: how the library writes the author ("First Last").
weavero-people-strip-label = Researchers your search names
weavero-people-strip-counts =
    { $here ->
        [1] { $here } item here
       *[other] { $here } items here
    } · { $shown } in these results
weavero-people-strip-only = Only theirs
weavero-people-strip-only-tip = Show only the items with the author { $form } (Weavero’s Authors filter)
weavero-people-strip-close = Hide for this search
weavero-people-strip-open-tip = Open in Researchers
## Citing my work (citing.ts): the "Citing Works" section of the record marked "This Is Me".
weavero-citing-sec = Citing Papers
# $count: the works of your libraries citing your papers; $new: those not seen yet.
weavero-citing-count = { $count } · { $new } new
weavero-citing-asof = from your libraries' PDFs
# The You row's tooltip in the Researchers table: $count citing works not seen yet.
weavero-citing-new-tip = { $count ->
        [1] { $count } new citing paper
       *[other] { $count } new citing papers
    }
# The Publications title of the You record: $counted of the $total works count as your papers.
weavero-citing-counted = { $counted } counted as your papers, of { $total }
weavero-citing-refresh-hint = Refresh to apply the type defaults
weavero-citing-own-tip = Count as My Paper
weavero-citing-menu-count =
    .label = Count as My Paper
weavero-citing-menu-uncount =
    .label = Not My Paper
# What the section shows instead of rows. $state: off (Cited by turned off), reading (Cited by has
# not read the libraries yet), nocounted (no paper of yours in your libraries), nomatch (the search
# and filters leave nothing), none (nothing cites your papers).
weavero-citing-empty = { $state ->
        [off] Turn on Cited by in Settings to see the papers citing your papers.
        [reading] Cited by is reading your libraries' PDFs for the first time…
        [nocounted] None of your papers is in your libraries yet.
        [nomatch] No citing paper matches.
       *[none] No paper of your libraries cites your papers yet.
    }
# $sort: new (newest first), old, seen (first seen by Weavero, newest first), title.
weavero-citing-sort = { $sort ->
        [old] Oldest first
        [seen] Recently seen
        [title] Title
       *[new] Newest first
    }
weavero-citing-sort-tip = Sort the citing papers
weavero-citing-funnel-tip = Filter the citing papers
# The funnel's filters. $filter: new, self (self-citations), type (item type), since (published in the last ...).
weavero-citing-filter = { $filter ->
        [new] New
        [self] Self-citations
        [type] Type
       *[since] Published in the last
    }
weavero-citing-since = { $days ->
        [30] 30 days
        [90] 90 days
       *[365] year
    }
# A row's ✓ button. $seen: true (the row is seen), false.
weavero-citing-seen = { $seen ->
        [true] Mark as Unseen
       *[false] Mark as Seen
    }
weavero-citing-mark-all =
    .label = Mark All as Seen
# Citing Works' section, while its file cannot be written over: $why is why.
weavero-citing-held = { $why ->
        [newer] What you marked as seen here was saved by a newer Weavero, so nothing can be marked: update Weavero.
       *[unreadable] What you marked as seen here could not be read from disk, so nothing can be marked for now.
    }
# A self-citation's mark.
weavero-citing-self = self
# The papers of yours a row cites ($titles: their titles, shortened).
weavero-citing-cites = cites: { $titles }
# The You record's name in the Researchers table.
weavero-citing-you = You · { $name }
weavero-citing-choose = Right-click your own record and choose “This Is Me” to see the papers citing your papers.
weavero-citing-undated = Undated

## Row 1's Bookmarks Toolbar, layout D (left-pins.ts)
weavero-bm-toolbar-folder = Bookmarks Toolbar
weavero-bm-pin-to-toolbar =
    .label = Pin to Toolbar
weavero-bm-remove-from-toolbar =
    .label = Remove from Toolbar
weavero-lt-menu-restore-default-bookmarks =
    .label = Restore Default Bookmarks
weavero-lt-menu-bookmarks-toolbar =
    .label = Bookmarks Toolbar
weavero-lt-menu-researchers-button =
    .label = Researchers Button
weavero-pref-bm-toolbar-shown =
    .label = Bookmarks Toolbar at the top of the collections pane
weavero-pref-bm-toolbar-shown-desc = Pinned bookmarks and jumps to your libraries, in “Button and Section”.

## Typed relations (relations.ts): the Related section's group headings, the row menu, Add Relation
weavero-tr-part-of = Part of
weavero-tr-contains = Contains
weavero-tr-related = Related
weavero-tr-pages = pp. { $pages }
weavero-tr-inferred = inferred
weavero-tr-inferred-tip = { $by ->
        [isbn] Inferred from the shared ISBN; right-click to confirm or reject.
       *[title] Inferred from the book title; right-click to confirm or reject.
    }
weavero-tr-menu-confirm =
    .label = Confirm Type
weavero-tr-menu-reject =
    .label = Reject Type
weavero-tr-menu-set-type =
    .label = Set Type
weavero-tr-menu-remove-type =
    .label = Remove Type
weavero-tr-menu-type-part-of =
    .label = Part Of
weavero-tr-menu-type-contains =
    .label = Contains
weavero-tr-menu-type-related =
    .label = Related
weavero-tr-menu-add-relation =
    .label = Add Relation
weavero-tr-menu-add-part-of =
    .label = Part Of…
weavero-tr-menu-add-contains =
    .label = Contains…
weavero-tr-read-only-tip = Types cannot be changed in this library.
weavero-tr-store-read-only-tip = Typed relations could not be read from disk; nothing is changed this session.
weavero-tr-cycle = “{ $part }” cannot be part of “{ $whole }”, which is already part of it.

# ---- Updates: the beta channel (modules/updates.ts, MJT 2026-12-09) ----------
weavero-pref-updates-title = Updates
weavero-pref-updates-desc = Updates come through Zotero; here you can also get betas. <a data-l10n-name="guide-link">Learn more</a>
weavero-pref-updates-beta =
    .label = Get beta versions
weavero-pref-updates-beta-desc = New features first; betas can change or break.
weavero-pref-updates-check = Check Now
weavero-pref-updates-feedback-title = Feedback on a beta
weavero-pref-updates-report = Report a Beta Problem on GitHub
weavero-pref-updates-report-desc = Opens a GitHub issue that names your beta; needs a GitHub account.
weavero-pref-updates-never = You have Weavero { $version }. Weavero has not checked for updates yet.
weavero-pref-updates-uptodate = Weavero { $version } is up to date. Last checked { $date }.
weavero-pref-updates-checking = Checking for updates…
weavero-pref-updates-latest-beta = You have the latest beta, { $version }. Weavero checks again every hour.
weavero-pref-updates-beta-available = Beta { $version } is available. Zotero is set not to update Weavero by itself, so it waits for you.
weavero-pref-updates-release-available = Weavero { $version } is available. Zotero is set not to update Weavero by itself, so it waits for you.
weavero-pref-updates-installing = Installing Weavero { $version }…
weavero-pref-updates-install-failed = Weavero { $version } could not be installed. Check your internet connection and try again.
weavero-pref-updates-off-on-beta = Betas are off. You keep { $version } until a newer release comes out, then get releases only; Weavero never goes back to an older version.
weavero-pref-updates-failed = Could not check for updates (no connection to GitHub). Weavero tries again in an hour.
weavero-pref-updates-test-build = This is a test build, { $version }: Weavero never replaces it by itself, and betas are off while it is installed.
weavero-pref-updates-test-release = Weavero { $version } is out.
weavero-updates-ask-title = Get Beta Versions of Weavero?
weavero-updates-ask-body = Weavero will install each new beta within the hour, the way Zotero updates Weavero for you.

    Betas are not finished: a feature can still change before the release, and something may break. { $backups ->
        [on] Weavero backs up its data every day and before each update, so you can go back.
       *[off] Turn on “Back up automatically” in Settings → Weavero → Backups first, so you can go back if something breaks.
    }

    Your feedback is very useful: it decides what goes into the release. Tell us what works and what breaks in a GitHub issue that says you use a beta: Report a Beta Problem on GitHub, in Settings → Weavero → Updates, opens one with your version filled in.

    To stop, uncheck “Get beta versions”: you keep the beta until the next release, then get releases only. To go back to an older version, uncheck it first, turn off automatic updates for Weavero in Tools → Plugins, then install the older version: otherwise the beta installs itself again.
weavero-updates-ask-ok = Get Betas
weavero-updates-updated-title = Weavero updated to { $version }
weavero-updates-updated-beta = A new beta is installed. Tell us what works and what breaks: your feedback decides what goes into the release.
weavero-updates-updated-release = The beta you tried is now the release. Thank you for your feedback.
weavero-updates-whats-new = What’s New
weavero-updates-report = Report a Beta Problem
weavero-updates-done = Done
weavero-updates-later = Remind Me Later
weavero-updates-install = Install
weavero-updates-install-version = Install Weavero { $version }
weavero-updates-beta-available-title = Beta { $version } is available
weavero-updates-release-out-title = Weavero { $version } is out
weavero-updates-test-build = You use a test build, { $version }. Weavero never replaces a test build by itself.
weavero-updates-offer-manual = Zotero is set not to update Weavero by itself, so it waits for you.

## G5 Settings (2026-12-09): the five groups, their sub-headings, the ten new feature
## switches, the info button and its first popup (Default Attachment).
weavero-pref-intro-g5 = A group’s box turns it on or off; its arrow shows its features.
weavero-pref-g5-reading =
    .label = Reading
weavero-pref-g5-reading-desc = The reader, its outline and annotations; notes.
weavero-pref-g5-linksfiles =
    .label = Links and Files
weavero-pref-g5-linksfiles-desc = Clickable links, related items and item links, files and attachments.
weavero-pref-g5-literature =
    .label = Literature
weavero-pref-g5-literature-desc = References and citations; feeds and researchers.
weavero-pref-g5-library =
    .label = Library
weavero-pref-g5-library-desc = The items list, duplicates, collections and item panes, bookmarks.
weavero-pref-g5-tabswin =
    .label = Tabs and Windows
weavero-pref-g5-tabswin-desc = Pinned tabs, tab groups, split view, sessions, main windows, title bars.
weavero-pref-g11-notes = Notes
weavero-pref-g11-links = Clickable Links
weavero-pref-g11-related = Related Items and Item Links
weavero-pref-g11-files = Files and Attachments
weavero-pref-g11-bookmarks = Bookmarks
weavero-pref-g11-annreader = Annotations in the Reader
weavero-pref-g11-annpane = Annotations Pane
weavero-pref-g11-outline = Reader Outline
weavero-pref-g11-readerkeys = Reader Keys and Undo
weavero-pref-g11-linknav = Link Navigation and Previews
weavero-pref-g11-copylinks = Copy Links
weavero-pref-g11-references = References
weavero-pref-g11-citedby = Cited By
weavero-pref-g11-sdtdata = Structure Data
weavero-pref-g11-feeds = Feeds
weavero-pref-g11-researchers = Researchers
weavero-pref-g11-peoplenames = Researcher Names
weavero-pref-g11-sources = Data Sources
weavero-pref-g11-itemslist = Items List
weavero-pref-g11-filters = Filters
weavero-pref-g11-columns = Columns
weavero-pref-g11-merge = Merging Duplicates
weavero-pref-g11-panelayout = Pane Layout
weavero-pref-g11-colltree = Collections Tree
weavero-pref-g11-bmlayouts = Bookmarks Layouts
weavero-pref-g11-tabsmenu = Tabs Menu
weavero-pref-g11-tabbar = Tab Bar
weavero-pref-g11-splitsessions = Split View and Sessions
weavero-pref-g11-taskbar = Taskbar
weavero-pref-g11-wintitles = Window Titles
weavero-pref-g11-mainwin = Multiple Main Windows
weavero-pref-sw-commentLinks =
    .label = Clickable links and markdown in annotation comments
weavero-pref-sw-expandScroll =
    .label = Expanding a row near the bottom of the list scrolls to show its children
weavero-pref-sw-hiddenCollections =
    .label = Hide collections, saved searches, groups and feeds per window
weavero-pref-sw-readerCtrlF =
    .label = Ctrl+F in a reader tab
weavero-pref-sw-outlineOptions =
    .label = Outline page numbers, text size and keyboard shortcuts
weavero-pref-sw-titleLines =
    .label = Titles on several lines
weavero-pref-sw-itemsTreeColumns =
    .label = Items-tree columns: Annotations, Tags, Related, Backlinks, Item Links, External Links
weavero-pref-sw-bookmarksLayouts =
    .label = Bookmarks layouts in the collections pane
weavero-pref-sw-windowIdentity =
    .label = Tell windows apart: taskbar icons and buttons, title glyphs, the window name in the title
weavero-pref-sw-tabsMenu =
    .label = Tabs menu: library grouping, per-library filter, funnel, gear toggles
weavero-pref-info-button = What this does
weavero-pref-info-defatt = Double-click opens your pick, a tag that syncs.
weavero-pref-info-more = More in the guide →
weavero-dialog-learn-more = Learn more

## Add to My Library: a paper in none of your libraries, added through Zotero's Add Item by Identifier
## (add-missing.ts; MJT 2026-12-20 17:07 and 17:10). Zotero's own words: the feed item's "Add to “%S”"
## (zotero.properties pane.item.addTo), the connector's "Saving to" and "Tags" (zotero-connectors messages.json).
# The entry and the button; $target is a library or collection name.
weavero-addmiss-entry =
    .label = Add to “{ $target }”
weavero-addmiss-panel = Add to Zotero
weavero-addmiss-saving-to = Saving to
weavero-addmiss-saved-to = Saved to
weavero-addmiss-already-in = Already in
weavero-addmiss-target-tip =
    .title = Choose where the paper is saved
# The button beside the place, the tree of libraries and collections it unfolds, and its filter: the Zotero Connector's words.
weavero-addmiss-tree-show = View details
weavero-addmiss-tree-hide = Hide details
weavero-addmiss-tree-filter = Filter Collections
weavero-addmiss-tree = Target collection selector
# $kind is DOI, arXiv, ISBN or PMID; $id the identifier.
weavero-addmiss-looking-up = Looking up { $kind } { $id }…
weavero-addmiss-finding = Looking it up on Crossref…
weavero-addmiss-nomatch = No match found on Crossref
weavero-addmiss-crossref-down = Crossref did not answer: nothing was added
weavero-addmiss-batch-nomatch = { $count } not found on Crossref
weavero-addmiss-notfound = Zotero could not find a record for { $kind } { $id }.
weavero-addmiss-failed = Zotero could not save { $kind } { $id }.
weavero-addmiss-dup-note = This paper is already in this library: nothing was added.
weavero-addmiss-dup-kept = Already in this library, so it was not moved: the copy just saved stays in “{ $first }”.
weavero-addmiss-not-moved = Could not be moved to “{ $target }”: it is still in “{ $place }”.
weavero-addmiss-tags = Tags
weavero-addmiss-done = Done
# The PDF after an Add (addpdf140): Zotero's own Find Full Text words where it has them (zotero.properties
# findPDF.*; these are the fallbacks), the browser button, and the fold of the browser's copy into the item.
weavero-addmiss-pdf-looking = Searching for available files…
weavero-addmiss-pdf-attached = PDF attached
weavero-addmiss-pdf-none = No file found
weavero-addmiss-pdf-browser = Get the PDF in Your Browser
weavero-addmiss-pdf-connector = Save it there with the Zotero Connector: Weavero then offers to merge that copy into this item.
weavero-addmiss-twice = This paper is now twice in your library
weavero-addmiss-twice-merge = Merge
weavero-addmiss-twice-keep = Keep Both
weavero-addmiss-twice-no = Nothing was merged: the two items are no longer as they were.
weavero-addmiss-twice-wait = Nothing was merged yet: a file is still being saved to the copy. You will be asked again.
weavero-addmiss-fold = Merged with the copy saved from your browser
weavero-addmiss-fold-undo = Undo
weavero-addmiss-fold-undone = Undone: the two items are separate again.
weavero-addmiss-fold-gone = This merge can no longer be undone from here.
weavero-addmiss-entry-many =
    .label = Add { $count } to “{ $target }”
weavero-addmiss-batch-saving = { $count } being saved…
weavero-addmiss-batch-added = { $count } added
weavero-addmiss-batch-already = { $count } already in this library
weavero-addmiss-batch-failed = { $count } failed
weavero-addmiss-batch-skipped = { $count } skipped: no DOI or arXiv ID

# The tooltip of a splitter of the Researchers tab (lib/split-handle.ts; MJT 2026-12-20 22:53, "It should be more
# clear which lines can be moved to resize the panes"). $dbl: reset (a double-click puts the default back), collapse
# (it collapses the pane), none.
weavero-split-tip =
    { $dbl ->
        [reset] Drag to resize · double-click to reset
        [collapse] Drag to resize · double-click to collapse
        [expand] Drag to resize · double-click to expand
       *[none] Drag to resize
    }
