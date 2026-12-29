---
layout: default
title: "Weavero documentation"
description: "Every feature of the Weavero plugin for Zotero, one page per group."
---

# Weavero documentation

Connect your whole Zotero library for easier navigation in your research. This documentation describes every feature of Weavero, the Zotero plugin ([source and download](https://github.com/mjthoraval/Weavero)); each page covers one group of features.

## Pages

**Start**

- [Weavero's philosophy](../philosophy.md): why Weavero works the way it does
- [Every feature](all.md): the whole list, each with a link to its place

**Read a paper**

- [References and Citing Papers](references.md)
- [Reader outline](outline.md)
- [Figures, tables and equations](figures.md)
- [Links and relations](links.md)
- [Notes](notes.md)

**Find papers and people**

- [Researchers and Citing My Work](researchers.md)
- [Feeds](feeds.md)

**Keep your library in order**

- [Filters](filters.md)
- [Bookmarks and the collections pane](bookmarks.md)
- [Tabs and windows](tabs-and-windows.md)
- [Default attachment](default-attachment.md)
- [Lists, columns and panes](extras.md)

**Help**

- [Settings, backups and beta versions](settings-and-backups.md)
- [Report a problem](../reporting.md)
- [Development](development.md)

## Before you start

> **Your documents are safe.** Weavero never modifies your PDF files or other attachments — there's no risk of corrupting your documents. It adds its interface to Zotero's own views and keeps its own data (bookmarks, settings) in separate files. Some actions write to your library: a default attachment is saved as a tag, for example. One optional setting, *Build Zotero's structure data for all PDFs* (off by default), writes Zotero's own cache file (`.zotero-sdt-cache`) beside a PDF, as Zotero does when you open one; *Remove Built Data…* removes it again. Any feature you turn off is inert.

> **Weavero is under active development — please report anything that misbehaves** ([how to report a problem](../reporting.md)). A few things to know:
>
> - **Built on Zotero's internals.** Weavero hooks deep into Zotero's reader, items tree, tabs menu and settings, and is developed on **Zotero 11** and tested there and on Zotero 10. A Zotero update (a beta or a release) can temporarily break a feature until the plugin catches up.
> - **Bookmarks are local-only.** The Bookmarks feature stores its data in `<Zotero data dir>/weavero/bookmarks.json`. Bookmarks are **not synced** across computers and are **not included in Zotero's cloud backup** — they won't appear on your other devices, and they're lost if you start a fresh profile or lose that folder. Weavero keeps daily copies of its data inside that same folder ([Backups of Weavero's data](settings-and-backups.md#backups-of-weaveros-data)); **back up your Zotero data directory, or export Weavero's data, if your bookmarks matter to you.** (The Zotero developers have said they intend to add plugin-managed synced storage; Weavero will adopt it once it's available.)

## Install

1. Download the latest `weavero.xpi` from the [Releases page](https://github.com/mjthoraval/Weavero/releases/latest).
2. In Zotero: `Tools → Plugins → ⚙ → Install Plugin From File…` → pick the XPI.
3. Restart Zotero if prompted.

## Quick start

After installing, a few things to try:

1. **Clickable links** — add a URL to an annotation comment (or note); it becomes clickable wherever the comment shows. Tune the surfaces and display mode in *Settings → Weavero → Links and Files → Clickable Links*.
2. **Filter your library** — click the `▼` next to the items-tree search box and pick an annotation color, item type, tag, … (Alt+click a chip to exclude).
3. **Bookmark something** — use the **Bookmarks** button at the top of the collections pane (items / collections / searches) or the Bookmarks tab in the reader sidebar (in-document locations).
4. **Find an open tab** — open "List all tabs" and type an author, a year or a tag, or use its funnel (file type, library, tag); the tabs are grouped by library.

Most features can be turned on or off in *Settings → Weavero* (see [Settings, backups and beta versions](settings-and-backups.md)).

**Plugin developers**: Weavero offers other plugins a small API, `Zotero.Weavero.api`, to open Zotero links the way Weavero does and to draw links in its colors. See [Weavero for plugin developers](../plugin-api.md).

## Features at a glance

Each group of features has its page.

- **[References and Citing Papers](references.md)** — a mark on every reference of a PDF: you have it with its file, you have it without, or you do not have it; one *Connections* section in the item pane, with the *References*, and where each one is cited, and the *Citing Papers*, in your libraries and on OpenAlex; add a paper you do not have, with its PDF when Zotero finds one.
- **[Enhanced links and relations](links.md)** — clickable links (URLs, `zotero://`, 17 optional app schemes) in comments and notes; inline or icon + popup, color-coded, with markdown; copy `zotero://` links for items / collections / searches / reader page / location / selection; Ctrl/Shift+click navigation through internal document links (into a split pane or a second window); related-item tools (*Add Related…*, chain badge, *Open Related* submenu, Related column, linked-library highlight).
- **[Filters](filters.md)** — items-tree filter popup (annotation color/type/comment, attachment & item type, *Has DOI/URL/Related/External Link/Item Links/Edited Outline*, multi-select tag/publication/author/added-by/collection/search) with a removable chip bar; reader annotation filter; Selection Target tri-state; structured tabs menu with a search (title, authors, year, tags) and filters by library, file type and tag.
- **[Bookmarks](bookmarks.md)** — library bookmarks (items / collections / searches / URLs) via a toolbar dropdown; document bookmarks (in-PDF positions, pages, selected text, annotations) in a reader-sidebar tab, foldered and draggable, with search + funnel filter and hover cards; auto-hide when empty.
- **[Reader outline](outline.md)** — an editable Outline tab: rename entries, add your own (selected text, page anchors, pinned spots), reorder and nest by drag, switch between the document's original outline and your curated copy, export a new PDF with the outline shown — and a **current-section highlight** that follows your reading position.
- **[Figures, tables and equations](figures.md)** — a PDF's figures, tables and numbered equations in the Outline tab, as lines or as pictures, each with the places where the text names it; the whole figure in the preview of "Fig. 4".
- **[Notes](notes.md)** — an outline panel beside a note that marks the section you are reading; fold arrows on headings and list items; links to a heading (*Copy zotero://select Link to Heading* / *Copy zotero://note Link to Heading*) and open links for notes, in the `zotero://note/…` form other note plugins use; a web address in a note can stay plain text.
- **[Tabs and Windows](tabs-and-windows.md)** — pinned tabs (Firefox-style, icon only); named, color-coded **tab groups** (collapse, drag-into, reopen, move between windows); **tab sessions** (save and switch whole workspaces); multi-select tabs; **move or tear-off a reader tab to another window with no reload** (scroll, zoom and selection preserved); **multi-tab reader windows** with their own tab strip and a Firefox-style **+** button; full drag-and-drop tab management in the "List all tabs" popup; reopen a closed window or group (*Recently Closed*); an item-details pane beside the reader in separate windows; and optional multiple main windows. Ready for the windows and library tabs Zotero 11 brings itself.
- **[Default attachment](default-attachment.md)** — choose which child an item opens: any attachment (PDF or not), a linked URL, or a child note. Stored as a tag, so the choice syncs and survives without the plugin.
- **[Feeds](feeds.md)** — a Relevance column and sort for feed items, with the reasons for each score; keyword alerts and watched papers; an *In Your Libraries* column.
- **[Researchers and Citing My Work](researchers.md)** — a record for each researcher you follow, from ORCID, OpenAlex and other sources, looked up when you click; their publications, marked in your libraries or not; their academic family tree; the papers in your libraries that cite yours.
- **[Lists, columns and panes](extras.md)** — items-list columns (counts of annotations, tags, related items, backlinks, item links and external links); *Added By* for annotations with per-user colors; group-library tab mark; Hide title bar (Firefox-style); *Open in External Viewer*; a searchable **Plugins Manager** with richer plugin cards; *PDF outline text highlight*.

- **[Works with Weavero](works-with.md)** — the plugins Weavero does something for (Annotation Markdown, Better Notes, Default Attachment, Zotero Reading List and two more), with the versions tested.

## Languages

- French, German, Spanish, Italian and Simplified Chinese (machine-assisted translations; corrections welcome).
