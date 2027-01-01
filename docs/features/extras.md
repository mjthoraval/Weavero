---
layout: default
title: "Lists, columns and panes"
description: "Columns of the items list, duplicates, the item pane, undo and redo, the title bar, the Plugins Manager."
---

# Lists, columns and panes

Smaller features. Where one has a switch, its place in *Settings → Weavero* is given with it.

## Items-list columns

Six icon-only columns, hidden by default: turn them on from the column picker (right-click the items list's header); drag a separator to widen one, like Zotero's own Notes column. Their switches are in *Settings → Weavero → Library → Columns*.

- **Annotations**: the count of annotations on attachments; it sums across attachments on regular items.
- **Tags**: the count of tags per row, manual tags (blue) and automatic tags (default color). Turn off the automatic count to show only the manual one. The Settings switch is the default; each main window can choose for itself from the header's right-click menu (**Tags › Automatic-Tag Count**, next to **Show Column**), and keeps that choice across restarts.
- **Related**: the count of related items per row.
- **Backlinks**: the count of the references to the row's item written in comments and notes elsewhere (each one written counts: a note linking it twice counts 2). Collapsed, the item together with its children and their annotations; expanded, the item's own (as Tags and Related count). Annotation rows have no column cells, so a linked annotation shows a Backlinks icon at the end of its line instead (while the column is shown), and its card in the item pane carries the same button next to Related; click either to list what links there.
- **Item Links**: the mirror, the count of the references to Zotero items written in the row's notes and annotation comments, Zotero links and note citations alike, each one written counting (collapsed, the whole subtree; expanded, the note's or annotation's own). An annotation that links other items shows a Links icon on its line instead (while the column is shown), just before its Backlinks icon, and the same button sits on its card in the item pane and in the reader.
- **External Links**: the count of the web and app links written in the row's notes and annotation comments (what *Has External Link* finds), each link once (a link whose text repeats its address counts once), only the schemes switched on in Settings; collapsed, the whole subtree; expanded, the note's or annotation's own. A `zotero://` link is counted in *Item Links*. Its number lists each link under the note or annotation it is written in, with the text around it; click one to open it.

### Broken links and annotation names

A broken link (its item gone, or in a group library not in this profile) is never counted; it is listed grayed in place, under the note or annotation it is written in, to be repaired, and a red broken-link count at the end of the section's header shows them alone (click) or hides them (<kbd>Alt</kbd>+click).

A row or a heading that names an annotation (in Links, Backlinks, the Tags and Related part headings and the count popups) gives Zotero's title for it (its text and comment), then, in gray, its file and its page: "“are non-Newtonian…” Full Text PDF · p. 3". The page is the one the link names, else the annotation's own; short of room the file name is cut, never the page. The file is named once the item has more than one file Zotero can annotate (PDF, EPUB, web snapshot); a Word file or a spreadsheet beside the PDF does not count. A "→ annotation" chip reads "→ annotation p. 3 (Full Text PDF)".

### The context card

Rest the pointer on a Backlinks or Links row (or <kbd>Tab</kbd> to it) for the full context card. Side by side: the **source** (its paper, the file, the note or annotation, its highlighted text drawn as Zotero draws it, with a bar in its color) and the **target**, climbed the same way, or the address and the reason when the link is broken, with an arrow drawn from the note or annotation the link is written in to what it points at. Under both, across the whole card, the reference itself with up to 600 characters of what comes before it. <kbd>Esc</kbd> closes it.

### The count popups

Click a number in the Tags, Related, Backlinks, Item Links or External Links column to list what it counts, grouped by where each entry sits (the item, an attachment, an annotation, a note): open the row and the number counts the item's own entries, collapse it and it counts the whole subtree. A related item or a backlink opens from the list (<kbd>Ctrl/Cmd</kbd>+click: beside; <kbd>Shift</kbd>+click: in a new window; a middle click: in a tab in the background; see [Where a link opens](links.md#where-a-link-opens)); a tag filters the list by that tag. <kbd>Ctrl</kbd>/<kbd>Shift</kbd>+click keeps Zotero's multi-select.

## Items list and duplicates

- **Titles on several lines**: the items list can wrap long titles. *Fixed height* makes every row as tall as the number of lines you set (2 to 10); *Fit each title* makes each row as tall as its title needs, up to that number. The other text columns wrap inside that height, and everything sits at the top of the row. Longer text ends in an ellipsis, and child rows stay on one line. Zotero's one-line list stays the default; *Settings → Weavero → Library → Items List → Titles on several lines*.
- **Newest first when merging duplicates**: when you merge items (in *Duplicate Items*, or with *Merge Items…* on a selection), the most recently added one comes first in Zotero's list and is the master item, where Zotero puts the oldest ([forum request](https://forums.zotero.org/discussion/111331), [zotero/zotero#3884](https://github.com/zotero/zotero/issues/3884)); you can still pick another one in the list, and the merge itself is Zotero's. Items added at the same moment keep Zotero's order. On by default; untick it in *Settings → Weavero → Library → Merging Duplicates* for Zotero's order. Once Zotero lists the newest first itself, Weavero leaves it alone.
- **Not Duplicates**: in *Duplicate Items*, **Not Duplicates** takes a set out of the list and remembers it in Weavero's data, never in the items, with Undo, **Remove Mark**, and a *Duplicates* / *Not Duplicates* / *Both* choice in the items funnel. The same place in Settings can import and export a "not duplicates" file in the format another duplicates plugin uses.

## Item pane

- **Sections locked at the top or the bottom**: a section header's menu has **Lock at Top** and **Lock at Bottom**; several sections can be locked at once. The small pill on a locked section's edge folds it to its header with one click and brings it back with the next, as the arrow in its header does; drag the pill, or the edge, to change the section's height. When it is locked, *Connections* uses its whole height: its open lists, *Suggested* included, share it and show more rows. Weavero's sections come right after Zotero's own.
- **Connections, one section for four lists**: the *References*, *Citing Papers*, *Item Links* and *Backlinks* of an item are by default in one section, *Connections*, with a line for each: its count, a few rows, and *Show All* for the whole list.
  - The buttons at its top choose the lines: click one to see that list alone, whole, or Alt+click to hide it.
  - Beside a PDF, *References* shows those cited on the page you are reading.
  - From 8 papers on, an *Overview* comes first, with their years, journals and authors. What you choose there is written under the buttons, each choice with its own **×**.
  - *so far* after the number of citing papers means that more may come: point at it for the reason, such as *Weavero is still reading your PDFs (120 of 300)*.
  - The line *Suggested* names papers you do not have that this one leads to: see [Suggested papers](suggested.md). The window button in the header opens the same paper in [the Connections window](connections.md), as a map.
  - **Four sections instead**, each with its full list: *Show as Four Sections* in the right-click menu of the section's header, or *Four sections* in *Settings → Weavero → Library → Pane Layout*, under *References, Citing Papers and Links in the Item Pane*. *Show as One Section*, in the same menu of any of the four, goes back. The four return in the order, and with the locks, they had.
- **Pinned section headers**: each section's header stays pinned at the top of the item pane while its section scrolls past, the next header pushing it out, with a hairline under it while rows pass beneath; inside *Item Links*, *Backlinks* and the widened *Tags* and *Related* sections, the heading of the part whose rows are passing stays under it, as the collections pane pins a parent and its child. A click on a pinned header still collapses its section. In the library's item pane and the reader and note tabs' context panes. On by default, *Settings → Weavero → Library → Pane Layout*.
- **Side panes stop at their minimum width**: dragging the edge of the collections pane, the item pane, the context pane of reader tabs or the item pane of reader windows stops at the narrowest width instead of snapping the pane shut; collapse them with their buttons or *View → Layout*. Off, every one of them snaps shut, as in Zotero. On by default, *Settings → Weavero → Library → Pane Layout*.

## Group libraries and tabs

- **Added By for annotations**: in group libraries, a badge showing who created each annotation (annotation rows aren't covered by Zotero's built-in Added By column), optionally tinted with a **per-user color** so contributors are easy to scan. *Settings → Weavero → Reading → Annotations in the Reader*.
- **Group-library tab mark and tooltip**: tabs whose item lives in a group library get a small "Group Libraries" cluster mark on the file-type icon, plus a tooltip showing the tab title and a *library icon + Library Name* header. *Settings → Weavero → Tabs and Windows → Tab Bar*.
- **Firefox-style tabs**: the tab design of Firefox 157: rounded tabs, round pinned tabs, and a thin violet-to-orange outline around the selected tab; when tabs get narrow, only the selected one keeps its close button, as in Firefox. On by default; uncheck it in *Settings → Weavero → Tabs and Windows → Tab Bar* for Zotero's own tabs.

<div align="center"><img src="../screenshots/02-tab-strip.png" width="900" alt="Tab strip with group library badge on the third tab"></div>

## Collections pane

- **Collections pane toggle**: a collapse / expand button at the window's top-left that stays put when the pane goes, the twin of the item pane's and the reader's; *View → Layout → Collections Pane* keeps working. The collections search box, once open, takes a line of its own at the pane's full width. One switch in *Settings → Weavero → Library → Pane Layout*.

### Selector handles

A small pill on the top edge of two selectors that Zotero gives no switch for: the **Tag Selector** of the library tab and the **color / tag selector** at the foot of the reader's annotations pane. One click folds the selector to that edge, the next brings it back.

- The library handle sits on Zotero's own splitter (dragging still resizes; *View → Layout → Tag Selector* shows the same state, and Zotero remembers it across restarts); the reader one is one state for every document, kept across restarts.
- In both, a selection made before folding stays in force (the list or the page stays filtered) and the pill turns blue to say so. A red slash across the reader's pill says that something is [excluded](filters.md#excluding-from-the-strip-at-the-foot-of-the-pane).
- Both start as you left them (the reader selector shown, with its pill, the first time; up to 0.22.1 Weavero hid it outright). Each handle has its own switch (*Settings → Weavero → Library → Pane Layout* for the library's, *Reading → Annotations Pane* for the reader's); off, the selector is Zotero's again, always shown.
- A section [locked in the item pane](#item-pane) has the same pill, always gray.

## Library Overview (trial) {#library-overview}

The **Library Overview** tab counts the papers of a library or a collection by year, researcher, journal, collection and tag, and lists these papers. A click in one block keeps only the papers of what you clicked, and the other blocks count again; click another to add it, **Alt**+click to hide it.

It is new, may still change, and is off until you tick it: *Settings → Weavero → Literature → [Connections and Suggested](references.md#settings-connections)*, *Library Overview tab (trial)*. Then right-click a library or a collection and choose *Show Library Overview*, or choose *File → Library Overview*. Untick it, and the tab closes and its entries go from the menus.

Everything is counted on your computer: nothing about your library is sent for it. The pane of a paper you select can load its graphical abstract from the publisher: when [Feeds](feeds.md) is on, your library has no picture for this paper, and an item of your feeds with the same DOI has one. Remarks are welcome: [how to report a problem or share an idea](../reporting.md).

## Reader

- **Shortcuts in the tooltips**: point at a button of the reader's toolbar, and its tooltip also says the keyboard shortcut, when Zotero has one for it: *Back (Alt+Left)*, or *Back (⌘[)* on macOS. The shortcuts are Zotero's own.
- **<kbd>Ctrl</kbd>+<kbd>F</kbd> in a reader tab**: with the focus in the item pane on the right, or anywhere on the window outside the reader itself, <kbd>Ctrl</kbd>+<kbd>F</kbd> opens the reader's find bar; Zotero's own shortcut only selects the library search box, which is hidden there. A note being edited in the context pane keeps its own <kbd>Ctrl</kbd>+<kbd>F</kbd>. One switch in *Settings → Weavero → Reading → Reader Keys and Undo*.
- **View → Layout follows the tab**: Zotero's *View → Layout* items (*Collections Pane*, *Item Pane*, *Tag Selector*) toggle the library's panes whatever tab is in front, which is confusing in a reader ([zotero/zotero#2814](https://github.com/zotero/zotero/issues/2814), open since 2022). In a reader tab the submenu now shows the reader's own panes, **Sidebar**, **Context Pane** and the **Color and Tag Selector** at the foot of the annotations pane (hidden entirely, pill included, like the library's Tag Selector; the pill only folds it), with their real state as check marks; a note tab shows *Context Pane*, plus *Outline Pane* when another plugin adds an outline there; the library tab keeps Zotero's items. A separate reader window, which has no Layout submenu at all, gets one with the same entries (its *Context Pane* is Weavero's reader-window item pane). It works with the keyboard like the rest of the menu bar (letter navigation, custom shortcuts). One switch in *Settings → Weavero → Tabs and Windows → Tab Bar*.

## Undo and redo {#undo}

Every change to document bookmarks, library bookmarks and outline entries can be undone with Ctrl+Z / Ctrl+Shift+Z (Ctrl+Y on Windows), from **Edit → Undo**, and from the two **Undo / Redo arrows** in the reader toolbar after the annotation tools (right-click an arrow for the history), from anywhere in the reader tab: the page, the Outline tab or the Bookmarks tab.

- **One history per tab**: its outline, its bookmarks and the reader's own annotation undo are merged, whichever sidebar tab is showing, and the most recent action goes first: a bookmark you just added is undone before an older highlight, a highlight you just made before an older outline entry.
- **On Zotero 11**, which keeps one undo history for the whole application, the reader's part of it is Zotero's history: the arrows name and take back its newest change, as Ctrl+Z does, even one made in the library or in another tab. Its name then says whose it is: *Undo Edit of “Title” (“Another paper”)*. A sync empties that history, and the arrows turn grey with it.
- **An undone step is always shown.** For an outline entry or a bookmark, a collapsed sidebar reopens on its pane, with what came back selected. For an annotation, the page goes to its place and a short message says what was undone: at the foot of the sidebar or, when the sidebar is collapsed, at the foot of the page. A change made in the library is shown in the library, by Zotero.
- **The History menu** (right-click a toolbar arrow): Undo / Redo with their shortcuts, then the 12 most recent steps. Hovering a row brackets in blue the steps that must go with it (later steps that touched the same entries, or newer annotation steps; on Zotero 11, every step of Zotero's own above it); clicking the row undoes exactly that group and leaves unrelated steps alone. To undo several groups at once, tick their boxes (or Ctrl+click the rows) and press **Undo N selected**. Once something has been undone, a **Redo history** list follows with the same controls.

Histories last the current Zotero session and survive plugin updates. These changes to your library go into Zotero's own undo instead (Edit → Undo in the main window, Zotero 10 and later): related items added or removed, a paper filed in a collection or taken out of it from a list, and the file or note opened by default, which Zotero calls *Add Tag* or *Remove Tag*. An annotation's comment edited from its bookmark has no undo step: Undo takes back the change made before it.

## Window and utility extras

- **Hide title bar (Firefox-style)**: replace the title bar with a browser-style bar (menus move out of the way, press <kbd>Alt</kbd> to bring them up; window buttons move into the tab strip). One box per window type (main window / separate reader window / separate note window / Plugins Manager). **On by default, on Windows and Linux**, in *Settings → Weavero → Tabs and Windows → Window Titles*. On macOS every window keeps the system's title bar; on Zotero 10, reader and note windows still get their row of tabs, under it.
- **Open in External Viewer**: a right-click entry that opens an item's best attachment in the system's default application (below *Show File* in the items list and *Show in Library* in the tab menu). It works for any stored file; the entry's icon follows the attachment type. *Settings → Weavero → Links and Files → Files and Attachments*.

### Plugins Manager

*Tools → Plugins* gains:

- a **search box** that filters the installed plugins as you type (<kbd>Ctrl</kbd>+<kbd>F</kbd> focuses it, × clears it);
- on every card, **author [GitHub owner] · version · last updated** under the plugin name, in the same order as the detail view;
- a **normal window** (minimize and maximize work); with *Hide title bar* on (its *Plugins Manager* box ticked) it is laid out like the main window, with its menus in a top-right menu button, otherwise it keeps the system's title bar and menu bar;
- *Recent Updates* stays visible and gets a **time-frame dropdown** on its heading (last day, 2, 7, 30 or 90 days, or all; Zotero's own list stops at 2 days and never says so), remembered across restarts;
- the manager always reopens on the Plugins list, not on the view it was closed on.

On **Zotero 11**, whose manager hides its sidebar (so *Recent Updates* had no way back), Weavero shows the sidebar again with *Plugins* and *Recent Updates* (plus *Available Updates* while updates are pending), and the plugin list gets its full width back. One switch in *Settings → Weavero → Plugins Manager*.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### Items List {#settings-itemslist}

- **Detailed item count**: Replaces the item pane’s “N items in this view” with a breakdown — items · attachments · notes · annotations — so it is clear what the number counts and why it changes when you expand a row. While a filter is active it also shows how many rows are matches and how many are only there for context. Turn off for Zotero’s single number.
- **Selection Target tri-state**: Parent / Attachment / Annotation checkboxes that scope Ctrl+A and dim out-of-scope rows.
- **Fit each title**: Fixed height makes every row as tall as this many lines of text. Fit each title makes each row as tall as its title needs, up to this many lines. The other text columns wrap inside that height, and everything sits at the top of the row. Longer text ends in an ellipsis, and child rows stay on one line.

### Columns {#settings-columns}

- **Columns**: Extra columns, hidden until you enable them from the column picker (right-click the items-tree header).
- **“Annotations” column**: Count of annotations on attachments (summed across attachments on regular items).
- **“Tags” column — add the automatic-tag count**: Shows manual tags (blue) and automatic tags. Uncheck to show only the manual count. This is the default for every window: a window can choose for itself from the column header’s right-click menu (Tags › Automatic-Tag Count).
- **“Backlinks” column**: Count of annotation comments and notes elsewhere that link to the item, its attachments, notes or annotations.
- **“Item Links” column**: Count of the Zotero items that the row’s notes and annotation comments link to by Zotero links or note citations (a broken link is listed, not counted).
- **“External Links” column**: Count of the web and app links written in the row’s notes and annotation comments (each link once; a zotero:// link is Item Links’). Click the number for the list.

### Merging Duplicates {#settings-merge}

- **Put the most recently added item first and use it as the master item**: When you merge items (in Duplicate Items, or with Merge Items… on a selection), Zotero lists them by the date they were added, oldest first, and keeps the oldest as the master item. With this on, the most recently added comes first and is the master item; you can still choose another one in the list. Off: Zotero’s own order.
- **Not duplicates**: In Duplicate Items, “Not Duplicates” takes a set out of the list and remembers it in Weavero’s data; nothing is written to the items. The file below is a “not duplicates” list in the format another plugin for duplicates also uses.

### Pane Layout {#settings-panelayout}

- **Collapse / expand button for the collections pane**: A button at the left end of the toolbar, like the item pane’s and the reader’s. *View → Layout* keeps working alongside it.
- **Handle on the Tag Selector: click to collapse or expand it**: A small pill on the Tag Selector’s top edge. One click folds the selector to that edge, the next brings it back; dragging the edge still resizes it. A selected tag keeps filtering the list while the selector is folded, and the pill turns blue to say so. *View → Layout → Tag Selector* shows the same state.
- **Resizing a side pane stops at its minimum width**: Dragging the edge of a side pane stops at its narrowest width instead of snapping it shut: the collections pane, the item pane, the context pane of reader tabs and the item pane of reader windows. Collapse them with their buttons or *View → Layout*. Off, all of them snap shut as in Zotero.
- **Keep section headers pinned at the top of the item pane while scrolling**: Each section’s header stays pinned at the top of the item pane while its section scrolls past, the next header pushing it out; inside Item Links, Backlinks and the widened Tags and Related sections, the heading of the part whose rows are passing stays under it. A click on a pinned header still collapses its section. In the library’s item pane and the reader and note tabs’ context panes.

### Collections Tree {#settings-colltree}

- **Keep parent collections pinned at the top while scrolling**: The parents of the collections at the top of the pane stay pinned above them, as in VS Code’s file tree. Click a pinned parent to go to it; its arrow collapses it. The two trees of the Collections and Libraries Manager pin the same way.

### Plugins Manager {#settings-x-plugins}

- **Plugins Manager extras (search box, card details, normal window)**: Tools → Plugins gets a search box (Ctrl+F focuses it, × clears it), cards showing author [GitHub owner] · version · last updated, a normal window with minimize/maximize (with *Hide Title Bar → Plugins Manager* on, the main window’s title-bar layout; off, the system’s own title bar and menu bar), and Recent Updates always visible, with a menu on its heading for how far back it goes (last day to all; Zotero’s own stops at 2 days), remembered. The manager reopens on the Plugins list. On Zotero 11, whose manager hides its sidebar, the sidebar comes back with Plugins and Recent Updates (and Available Updates while updates are pending).
