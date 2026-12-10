---
layout: default
title: "Bookmarks and the collections pane"
description: "Library and document bookmarks; the Bookmarks Toolbar at the top of the collections pane."
---

# Bookmarks and the collections pane

Bookmark what you come back to: items, collections, saved searches, libraries and web addresses in the library, and places inside a document in the reader. Bookmarks are **stored on this computer**, in `<Zotero data dir>/weavero/bookmarks.json`: they do not sync, so back them up with your Zotero data folder (Weavero also backs them up every day; see [Settings, backups and beta versions](settings-and-backups.md)).

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/5-bookmarks-toolbar-dark.png"><img src="../screenshots/readme/5-bookmarks-toolbar.png" width="344" alt="The Bookmarks Toolbar and its Bookmarks dropdown at the top of the collections pane"></picture></figure>

## The Bookmarks Toolbar

The collections pane's top row is a **Bookmarks Toolbar** (the default layout, "Button and Section"): the pane toggle, jumps to My Library, Group Libraries and Feeds (Zotero's own icons, each shown while its section is in the tree), your pinned bookmarks, and a **Bookmarks ▾** button at its end. Zotero's own collections toolbar stays one row under it.

- **Jumps**: a click goes to its section. My Library and Feeds select their own row, Group Libraries the group you last viewed there in this window. Alt+click, or the row's right-click menu: **Show Only** that section, or **Show All Sections**. **Restore Default Bookmarks** (the row's right-click menu) brings back a jump you removed.
- **Pins**: **Pin to Toolbar** (a bookmark's right-click menu), or a drop on the row, pins a bookmark; **Remove from Toolbar** takes it off; pins that do not fit go into the ▾ dropdown. Alt+click on a pinned collection folds Zotero's tree around it; a second Alt+click unfolds it.
- **Bookmarks ▾** opens your library bookmarks, with Bookmark "…" for what the items list shows at the top. Its filter has Kind and Place rows (library, collection, saved search…; My Library or a group).
- **Lock at Top** or **Lock at Bottom** (in the ▾ dropdown and the row's menus) keeps a Bookmarks section open above or below the collections tree, with its padlock; **Unlock** hides it. Its head has a search with the filter at the end of the field, and New Folder, Sort and + in its menu. Each window keeps its own.
- **Hiding the row**: untick **Bookmarks Toolbar** in its right-click menu, or *Settings → Weavero → Extras → Bookmarks Toolbar at the top of the collections pane*; the pane then looks as in 1.2.5 and 1.2.6. The Bookmarks dropdown's **Bookmarks Toolbar** entry brings it back. *Bookmarks layout in the collections pane* (a trial, in the same place) also offers *As in v1.2.5* and *In the Collection Tree*.

Every Bookmarks icon is Weavero's ribbon, its lower half amber like the filter funnel's stem. The Group Libraries line folds.

## Library bookmarks

The **Bookmarks** dropdown keeps **items, collections, saved searches, whole libraries and web addresses**. Right-click a collection or a library in the tree for **Bookmark Collection** / **Bookmark Library**.

## Document bookmarks

A **Bookmarks tab in the reader sidebar** keeps places in the document: a precise position (a 📌 pin you can drag to move it), a whole page (PDF), a passage of selected text, or an annotation, plus an "Elsewhere in Zotero" section for items, collections, web addresses and passages of other documents. Add them from the **+** button or the reader's right-click menu. Right-click the Bookmarks tab to show or hide the "p. N" labels for that document, as on the Outline tab.

The reader's Bookmarks panel can also show your library bookmarks (optional): a switch goes between *this document* and *library* (Ctrl+click to show both).

## Organizing bookmarks

- **Folders and drag and drop**: sort either list into folders and subfolders; reorder, nest (folders spring open on hover), and drag annotations, text selections, or items, collections, searches and libraries straight in.
- **Search and filter**: each list has a search field and a **funnel** that filters by annotation type, color, tags and author.
- **Rename, edit and reset**: rename a bookmark without touching what it points at; *Reset to Original Name* gives back the live name. Edit its comment too: a bookmark of an annotation shows the annotation's own comment, so editing it changes that comment in Zotero (*Edit → Undo* in the main window reverts it); any other bookmark keeps its comment in Weavero's data.
- **Missing targets**: a bookmark whose target was deleted shows dimmed and struck through, with a ⚠ badge.
- **Hover card**: rest the pointer on a row for a card with its kind, color, page label, text, comment, tags, source document and date created.
- **Hidden while empty** (optional, for each list): the collections-pane button or the reader tab stays hidden until you add the first bookmark.

## Undo

Every change to document bookmarks, library bookmarks and outline entries can be undone with Ctrl+Z / Ctrl+Shift+Z (Ctrl+Y on Windows), from **Edit → Undo**, and from the two **Undo / Redo arrows** in the reader toolbar after the annotation tools (right-click an arrow for the history), from anywhere in the reader tab: the page, the Outline tab or the Bookmarks tab.

- **One history per tab**: its outline, its bookmarks and the reader's own annotation undo are merged, whichever sidebar tab is showing, and the most recent action goes first: a bookmark you just added is undone before an older highlight, a highlight you just made before an older outline entry.
- **An undone step is always shown**: a collapsed sidebar reopens, switches to the step's pane and selects what came back.
- **The History menu** (right-click a toolbar arrow): Undo / Redo with their shortcuts, then the 12 most recent steps. Hovering a row brackets in blue the steps that must go with it (later steps that touched the same entries, or newer annotation steps); clicking the row undoes exactly that group and leaves unrelated steps alone. To undo several groups at once, tick their boxes (or Ctrl+click the rows) and press **Undo N selected**. Once something has been undone, a **Redo history** list follows with the same controls.

Histories last the current Zotero session and survive plugin updates. Related-item and annotation-comment edits made from Weavero go into Zotero's own undo instead (Edit → Undo in the main window, Zotero 10 and later).

## The collections pane's funnel

A **funnel** in the collections pane's toolbar shows only some kinds of rows (collections, saved searches, feeds, the special rows), some libraries or Weavero's sections, in each window: click a kind to show only it, Alt+click to hide it; **Use as Default** makes the choice every window's default. *Settings → Weavero → Extras → Funnel above the collections pane*.
