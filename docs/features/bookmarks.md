---
layout: default
title: "Bookmarks and the collections pane — Weavero"
description: "Library and document bookmarks; the Bookmarks Toolbar at the top of the collections pane."
---

{% include features-nav.html %}

# Bookmarks and the collections pane

Bookmarks across two scopes. **Stored locally** in `<Zotero data dir>/weavero/bookmarks.json` — see the syncing and backup warning on the [first page](index.md#before-you-start).

- **Library bookmarks** — a **Bookmarks dropdown** on the collections-pane toolbar for **items, collections, saved searches, whole libraries, and plain URLs**. Right-click a collection or library in the tree for **Bookmark Collection** / **Bookmark Library**. Quick access to the things you return to.
- **Document bookmarks** — a **Bookmarks tab in the reader sidebar** for **in-document locations**: a precise position (drops a 📌 pin you can drag to re-place), a whole page (PDF), a selected-text passage, or an annotation in the current document — plus an "Elsewhere in Zotero" section for items / collections / URLs and cross-document selections. Add them from the **+** button or the reader's right-click menu.
- **Library-bookmarks tab in the reader** (optional) — also browse your Library-scope bookmarks from the reader's Bookmarks panel; a scope toggle switches between *this document* and *library* (Ctrl-click to show both).
- **Folders &amp; drag-and-drop** — organise either list into folders and subfolders; reorder, nest (folders spring open on hover), and drag annotations, text selections, or items / collections / searches / libraries straight in.
- **Search &amp; filter** — each list has a search field and a **funnel** that filters by annotation type / colour / tags / author.
- **Rename, edit &amp; reset** — rename a bookmark without touching the source; *Reset to Original Name* restores the live label. Edit its comment too: a bookmark of an annotation shows the annotation's own comment, so editing it changes that comment in Zotero (*Edit → Undo* in the main window reverts it); any other bookmark keeps its comment in Weavero's data. Deleted targets show as dimmed, struck-through **orphans** with a ⚠ badge.
- **Hover card** — hovering a row shows a rich card: kind, colour swatch, page label, text preview, comment, tags, source document, and created date.
- **Auto-hide when empty** (optional, per scope) — hide the collections-pane button / reader tab until you add the first bookmark.
- **Undo** — every change to document bookmarks, library bookmarks and outline entries can be undone with Ctrl+Z / Ctrl+Shift+Z (Ctrl+Y on Windows), from **Edit → Undo**, and from the two **Undo / Redo arrows** in the reader toolbar after the annotation tools (as in Acrobat; right-click an arrow for the history), from anywhere in the reader tab: the page, the Outline tab or the Bookmarks tab. Each tab has one history: its outline, its bookmarks and the reader's own annotation undo are merged, whichever sidebar tab is showing, and the most recent action goes first — a bookmark you just added is undone before an older highlight, a highlight you just made before an older outline entry. An undone step is always shown: a collapsed sidebar reopens, switches to the step's pane and selects what came back. Right-click a toolbar arrow for the **History** menu: Undo / Redo with their shortcuts, then the 12 most recent steps. Hovering a row brackets in blue the steps that must go with it (later steps that touched the same entries, or newer annotation steps); clicking the row undoes exactly that group and leaves unrelated steps alone. To undo several groups at once, tick their boxes (or Ctrl+click the rows) and press **Undo N selected**. Once something has been undone, a **Redo history** list follows with the same controls. Histories last the current Zotero run and survive plugin updates. Related-item and annotation-comment edits made from Weavero go into Zotero's own undo instead (Edit → Undo in the main window, Zotero 10+).

## From the site's former home page

Bookmark items, collections, searches, and URLs from a collections-pane dropdown — and in-document locations (positions, pages, text passages, annotations) from a Bookmarks tab in the reader sidebar. Folders, drag-and-drop, search, filtering, and hover previews. Right-click the Bookmarks tab to show or hide the “p. N” labels for that document, the way the Outline tab does.

## From the 1.3.0 release notes

What [Weavero 1.3.0](https://github.com/mjthoraval/Weavero/releases/tag/v1.3.0) added here, as its release notes say it:

**Collections pane and bookmarks**

- The collections pane's top row is now a **Bookmarks Toolbar** (the new default layout, "Button and Section"): the pane toggle, jumps to My Library, Group Libraries and Feeds (Zotero's own icons, each shown while its section is in the tree), your pinned bookmarks, and a **Bookmarks ▾** button at its end. Zotero's own collections toolbar stays one row under it.
- A click on a jump goes to its section: My Library and Feeds select their own row, Group Libraries the group you last viewed there in this window. Alt+click, or the row's right-click menu: **Show Only** that section, or **Show All Sections**.
- **Pin to Toolbar** (a bookmark's right-click menu), or a drop on the row, pins a bookmark; **Remove from Toolbar** takes it off; pins that do not fit go into the ▾ dropdown. Alt+click on a pinned collection folds Zotero's tree around it; a second Alt+click unfolds it. **Restore Default Bookmarks** (the row's right-click menu) brings back a jump you removed.
- **Bookmarks ▾** opens your library bookmarks, with Bookmark "…" for what the items list shows at the top. Its filter has Kind and Place rows (library, collection, saved search…; My Library or a group).
- **Lock at Top** or **Lock at Bottom** (in the ▾ dropdown and the row's menus) keeps a Bookmarks section open above or below the collections tree, with its padlock; **Unlock** hides it. Its head has a search with the filter at the end of the field, and New Folder, Sort and + in its menu. Each window keeps its own.
- To hide the row: untick **Bookmarks Toolbar** in its right-click menu, or in Settings → Weavero → Extras, "Bookmarks Toolbar at the top of the collections pane"; the pane then looks as in 1.2.5 and 1.2.6. The Bookmarks dropdown's **Bookmarks Toolbar** entry brings it back. "Bookmarks layout in the collections pane" (*trial*, same place) also offers As in v1.2.5 and In the Collection Tree.
- A **funnel** in the collections pane's toolbar shows only some kinds (collections, saved searches, feeds, the special rows), some libraries or Weavero's sections, per window: click a kind to show only it, Alt+click to hide it; **Use as Default** makes the choice every window's default. Settings → Weavero → Extras, "Funnel above the collections pane".
- Every Bookmarks icon is now Weavero's ribbon, its lower half amber like the filter funnel's.
- The Group Libraries line folds.
