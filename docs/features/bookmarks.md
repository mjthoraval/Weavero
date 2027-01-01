---
layout: default
title: "Bookmarks and the collections pane"
description: "Library and document bookmarks; the Bookmarks Toolbar at the top of the collections pane; hiding collections and libraries."
---

# Bookmarks and the collections pane

Bookmark what you come back to: items, collections, saved searches, libraries and web addresses in the library, and places inside a document in the reader. Bookmarks are **stored on this computer**, in `<Zotero data dir>/weavero/bookmarks.json`: they do not sync, so back them up with your Zotero data folder (Weavero also backs them up every day; see [Settings, backups and beta versions](settings-and-backups.md)).

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/5-bookmarks-toolbar-dark.png"><img src="../screenshots/readme/5-bookmarks-toolbar.png" width="344" alt="The Bookmarks Toolbar and its Bookmarks dropdown at the top of the collections pane"></picture></figure>

## The Bookmarks Toolbar

The collections pane's top row is a **Bookmarks Toolbar** (the default layout, "Button and Section"): the pane toggle, jumps to My Library, Group Libraries and Feeds (Zotero's own icons, each shown while its section is in the tree), your pinned bookmarks, and a **Bookmarks ▾** button at its end. Zotero's own collections toolbar stays one row under it.

- **Jumps**: a click puts its section at the top of the pane. When the list ends too early for that, there is empty room below it, which goes as you scroll up. My Library and Feeds select their own row, Group Libraries the group you last viewed there in this window. Alt+click, or the row's right-click menu: **Show Only** that section, or **Show All Sections**. **Restore Default Bookmarks** (the row's right-click menu) brings back a jump you removed.
- **Pins**: **Pin to Toolbar** (a bookmark's right-click menu), or a drop on the row, pins a bookmark; **Remove from Toolbar** takes it off; pins that do not fit go into the ▾ dropdown. A pinned collection or saved search shows its first letter in its folder (two letters when several pins share the first; the letter after a short prefix such as “α - ”). Alt+click on a pinned collection folds Zotero's tree around it; a second Alt+click unfolds it.
- **Bookmarks ▾** opens your library bookmarks, with Bookmark "…" for what the items list shows at the top. Its filter has Kind and Place rows (library, collection, saved search…; My Library or a group).
- **Lock at Top** or **Lock at Bottom** (in the row's and the Bookmarks button's right-click menu) keeps a Bookmarks section open above or below the collections tree, with its padlock; **Unlock** hides it. Its head has a search with the filter at the end of the field, and New Folder, Sort and + in its menu. Each window keeps its own.
- **Hiding the row**: untick **Bookmarks Toolbar** in its right-click menu, or *Settings → Weavero → Library → Bookmarks Layouts → Bookmarks Toolbar at the top of the collections pane*; the pane then looks as in 1.2.5 and 1.2.6. The same entry in the Bookmarks button's right-click menu brings it back. *Bookmarks layout in the collections pane* (a trial, in the same place) also offers *As in v1.2.5* and *In the Collection Tree*.

Every Bookmarks icon is Weavero's ribbon, its lower half amber like the filter funnel's stem. The Group Libraries line folds.

## Library bookmarks

The **Bookmarks** dropdown keeps **items, collections, saved searches, whole libraries and web addresses**. Right-click a collection or a library in the tree for **Bookmark Collection** / **Bookmark Library**; with several selected, each gets its bookmark.

On Zotero 11, a bookmark clicked in a document opens in the library tab that already shows its library, as Zotero's own links do (the one used last, if several do), and your other library tabs keep their place. With no such tab, it opens in the library tab used last. In a library tab's own Bookmarks, a collection, a saved search or a library opens in that tab.

## Document bookmarks

A **Bookmarks tab in the reader sidebar** keeps places in the document: a precise position (a 📌 pin you can drag to move it), a whole page (PDF), a passage of selected text, or an annotation, plus an "Elsewhere in Zotero" section for items, collections, web addresses and passages of other documents. Add them from the **+** button or the reader's right-click menu. Right-click the Bookmarks tab to show or hide the "p. N" labels for that document, as on the Outline tab.

Once a menu of the Bookmarks tab or of the Outline tab is open, the keyboard works in it: <kbd>↓</kbd> and <kbd>↑</kbd> go through its lines, <kbd>→</kbd> and <kbd>←</kbd> open and leave a submenu, <kbd>Enter</kbd> or <kbd>Space</kbd> chooses, <kbd>Esc</kbd> closes it.

The reader's Bookmarks panel can also show your library bookmarks (optional): a switch goes between *this document* and *library* (Ctrl+click to show both).

## Organizing bookmarks

- **Folders and drag and drop**: sort either list into folders and subfolders; reorder, nest (folders spring open on hover), and drag annotations, text selections, or items, collections and saved searches straight in (libraries too on Zotero 10; on Zotero 11 right-click one → *Bookmark Library*).
- **Search and filter**: each list has a search field and a **funnel** that filters by annotation type, color, tags and author.
- **Rename, edit and reset**: rename a bookmark without touching what it points at; *Reset to Default Name* gives back the live name. Edit its comment too: a bookmark of an annotation shows the annotation's own comment, so editing it changes that comment in Zotero (this has no undo step: *Undo* takes back the change made before it); any other bookmark keeps its comment in Weavero's data.
- **Missing targets**: a bookmark whose target was deleted shows dimmed and struck through, with a ⚠ badge.
- **Hover card**: rest the pointer on a row for a card with its kind, color, page label, text, comment, tags, source document and date created.
- **Hidden while empty** (optional, for each list): the collections-pane button or the reader tab stays hidden until you add the first bookmark.

## Undo

What you do to bookmarks can be undone, with <kbd>Ctrl/Cmd</kbd>+<kbd>Z</kbd>: see [Undo and redo](extras.md#undo).

## The collections pane's funnel

A **funnel** in the collections pane's toolbar chooses what the pane shows, in each window: only some kinds of rows (collections, saved searches, feeds, the special rows such as Duplicate Items and Trash) and only some libraries. Click to show only one, Alt+click to hide it; a click on a hidden one brings it back. Type in the *Group Libraries* field to find a group; right-click a group for **Pin Library**, which keeps it as a tile beside My Library (**Unpin Library** takes it off).

It is at the end of Zotero's “Filter Collections” field, which the magnifier opens, or next to the magnifier, where it stays, with a dot, while a filter is on. Each window's filter is saved with its session.

**Use as Default** makes the choice the one every window starts from; **Reset to Default** goes back to it in this window. *Settings → Weavero → Library → Filters → Funnel above the collections pane* turns it off.

## Hiding collections, saved searches and libraries

Right-click a collection (or several), a saved search or a group library → *Hide …*; a hidden collection takes its sub-collections with it, and a collection whose sub-collections are all hidden loses its expand arrow. One switch in *Settings → Weavero → Library → Collections Tree*.

- **Zotero's special collections** (*Unfiled Items*, *Duplicate Items*, *My Publications*, *Retracted Items*, *Recently Read*) hide the same way, per window. Zotero's own *Hide* on them is a setting for every window, which Weavero leaves alone; what that setting hides is listed too, marked *(all windows)*, and comes back through it. The Trash is never hidden.
- **Libraries and whole sections**: *My Library* itself can be hidden too, like a group library, as long as another library stays shown; the *Group Libraries* line brings it back. Right-click the *Group Libraries* heading → *Hide* (every group, groups you join later included; offered while *My Library* is shown), or the *Feeds* row → *Hide* (every feed); both come back from *My Library*'s *Show Hidden ▸* menu or the manager, where the heading and the *Feeds* row move across like any row. A single feed hides on its own too (right-click it → *Hide*): the *Feeds* row then carries the dot and *Show Hidden Feeds ▸*.
- **Per window**: each main window keeps its own set, so two windows can show different parts of your library. A new window starts with everything shown, and the set travels with its window: back after a restart, after *Save and Close Window* and reopening, and per tab session (each session remembers its windows' sets).
- **Showing them again**: a blue dot at the end of the *My Library* (or group library) line, or of the *Group Libraries* line, says something is hidden; right-click that line → *Show Hidden Collections ▸* (in Zotero's Show group, each entry with its row's icon) / *Show Hidden Group Libraries ▸*, then one entry at a time, *Show All*, or *Manage Hidden…*. With nothing hidden, *Manage Hidden…* sits in that same spot as a plain item. With every group hidden the *Group Libraries* line itself is gone, so *My Library*'s menu lists them then (*Show Hidden Collections and Libraries ▸*).
- **Display only**: nothing changes in your library, items stay in *My Library* and searches, Zotero's own "Add to Collection" menus still list them, and without Weavero everything shows. Weavero's filter pickers leave hidden collections out.

### The Collections and Libraries Manager

*Manage Hidden…* opens a resizable window (named for its main window when several are open) with two of Zotero's own collection trees: what this window shows on the left, open and closed as the collections pane shows it, and what it hides on the right, with Zotero's *Filter Collections* box over both, and the collections pane's pinned parents (the *Keep parent collections pinned* setting) in both trees.

- **Rows that cannot move** from where they are (the last library shown, the headings and library rows that only hold hidden entries) are in gray italics with a tooltip saying why, and cannot be selected. What a hidden collection, library or section hides with it can be selected, and *← Show* brings that holder back with it (the tooltip says so).
- **Selecting**: <kbd>Ctrl</kbd>+<kbd>A</kbd> takes the rows of the selection's level as in the collections pane, saved searches and special collections included. Select on either side (mouse or the collections tree's own keys) and press *Hide →* / *← Show* (or double-click, or <kbd>Enter</kbd>), or *← Show All* for everything at once. The window holds one selection, so selecting on one side clears the other and only that side's button is on; every move applies at once, and the window stays until you close it.
- **Right-click** offers Zotero's collection menu on the manager's own rows: *New Subcollection…*, *Rename* (inline, <kbd>F2</kbd>), *Move To ▸*, *Copy To ▸*, *Hide →* / *← Show*, *Delete Collection…* (the <kbd>Delete</kbd> key), *Export…*; a collection keeps its expansion when it moves across.
- **Drag and drop** works as in the collections pane (a drop on a row moves the collection under it, a library row takes it back to the root; the target opens and the moved collection is selected there), with the pane deciding the rest: a drop on a row of the *Hidden* pane also hides the collection, one on a row of the *Shown* pane shows it, and a drop on a pane's free area hides or shows what you dragged: collections, saved searches and libraries alike.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### Bookmarks {#settings-bookmarks}

- **Library bookmarks**: A Bookmarks dropdown on the collections-pane toolbar for items / collections / saved searches.
- **Where a Bookmarked Collection Appears**: When a bookmark opens a collection, library or saved search, the collections pane scrolls it to:
- **Document bookmarks**: A Bookmarks tab in the reader sidebar for in-document locations. Drop an annotation or selection on it to bookmark.
- **Show Library bookmarks tab in the reader**: Browse library bookmarks alongside in-document ones (Ctrl-click to merge both views).
- **Show page numbers next to document bookmarks**: The “p. N” label at the right of each bookmark. Right-click the Bookmarks tab in a reader to show or hide them for that document only. The hover card still shows the page.

### Bookmarks Layouts {#settings-bmlayouts}

- **Bookmarks layouts in the collections pane**: Trial layouts to compare, switched here in every window at once. “Button and Section”, the default: a Bookmarks button at the end of the collections pane’s top bar opens your library bookmarks, and a Bookmarks section can stay open under the collections tree or at the top. “As in v1.2.5”: the Bookmarks button and its dropdown only, as before.
- **Bookmarks Toolbar at the top of the collections pane**: In the layout “Button and Section”: a row with your pinned bookmarks and the jumps to My Library, Group Libraries and Feeds, in every window. Off, the pane looks as in v1.2.5. The row’s right-click menu hides it too, and the Bookmarks button’s right-click menu shows it again.
- **Feeds tab in the collections pane**: A Feeds tab beside the Collections tab shows your feeds on their own, and the Collections tab then shows your libraries without them. Each window keeps its own tab, and each tab comes back to the row it showed last. While it is on, the Feeds section can no longer be hidden as a whole; single feeds still can.
