---
layout: default
title: "Filters"
description: "The items-list filter, the reader's annotation filters, the sort of annotations."
---

# Filters

Narrow what a list shows without changing anything in your library: the items list, a document's annotations and the annotations pane each have a filter. A filter applies in one window and writes nothing.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/4-items-filter-dark.png"><img src="../screenshots/readme/4-items-filter.png" width="677" alt="The items list's filter popup, with active filters shown as chips above the list"></picture></figure>

## The items-list filter

A funnel `▼` next to the search box opens a compact filter panel; an accent dot marks the button while any filter is active. Click a facet to include it, **Alt+click to exclude** it (<kbd>Alt</kbd>+<kbd>Enter</kbd> from the keyboard); a click on an excluded one brings it back, and leaves the other exclusions. Every filter of Weavero follows this rule. Filtering stays interactive on libraries of tens of thousands of items: a filter applies as fast as Zotero's own quick search narrows the list, or faster. The measured timings of all 39 filter configurations, the comparison with Zotero's own, and the method are in [`bench/`](https://github.com/mjthoraval/Weavero/blob/main/bench/README.md).

### What it filters by

- Annotation **color**, **type**, **has a comment**, and **Annotation Source**: click its tile for the annotations another program saved in the PDF, Alt+click for those made in Zotero. Zotero reads the first kind when it opens the PDF: a file you never opened in Zotero shows none.
- **Attachment file type**: PDF / EPUB / Snapshot / Image / Video / Web Link / Linked File / Other File.
- **Item Type** (Zotero's list, plus icon-only chips for the types you use), and the **Standalone Note** and **Standalone Attachment** tiles.
- **Parent flags**: *Has DOI*, *Has PMID*, *Has PMCID*, *Has URL*, *Has Abstract*, *Has Attachment File*.
- **Item Has**: the small arrow beside the paperclip opens a line with one button per kind of file: PDF, EPUB, Snapshot, Image, Video, Other File. Click: the item has one; **Alt+click: it has none**, so Alt+click *PDF* finds the items without a PDF. Several clicked: one of them is enough; several Alt+clicked: the item has none of them; both can be on at once (a PDF but no EPUB). The line stays open until you close it, also after a restart; closed, a dot on the arrow says that one of its filters is still on.
  - An item with only a **web link** has no file: it is among the items without a PDF, even when the link leads to one.
  - A **PDF alone at the top of the list**, without a parent item, is in neither: the line, like the paperclip, looks for items, not files. *Attachment file type* and *Standalone Attachment* find it.
  - A linked file counts as its kind; an attachment in the trash does not count.
- **Retracted**: only the items that carry Zotero's red retraction mark in the items list (Alt+click: hide them), within any collection or search.
- **In Multiple Libraries**: the items that have a linked copy in another library, for example after you dragged them to a group (Alt+click: those that have none). The item pane's *Libraries and Collections* section shows which libraries.
- **Attachment and annotation flags**: *Has Edited Outline* (an outline you edited in the reader's Outline tab, not the document's own), *Has Bookmarks* (Weavero's document bookmarks), *Has Annotations*, *Has Embedded Annotations* (files with at least one annotation another program saved in the PDF), *Item Note*.
- **Across levels**, each with a ▾ *Apply to* scope:
  - *Has Tag* and *Has Related* (parent / attachment / note / annotation);
  - *Has External Link*: a link that leaves Zotero (`https://`, `mailto:`, an app link) in a comment or note, scoped by where it is written (standalone note / item note / annotation comment); a `zotero://` link is *Has Item Links*'s;
  - *Has Item Links*: a comment or note links another Zotero item (Zotero links and note citations: what the *Item Links* section and column count), scoped the same way;
  - *Has Backlinks*: linked from another comment or note, scoped by what is linked (the item / its attachments / notes / annotations).

  The two link chips never overlap: put them in two OR groups to find any link at all.
- **Searchable lists, several picks at once**: Tag, Publication / Journal (exact match: case matters), Author / Creator, Added By (group libraries), Collection, Saved Search. Matching is ranked (typing *jfm* finds *Journal of Fluid Mechanics*), with keyboard navigation (↑/↓ + Enter), and the picks show as include / exclude pills like Zotero's tag selector. Collections are listed as an indented tree you can expand, like the collections pane. Several picked tags, authors, collections or saved searches must **all** match (an item in every picked collection); publications and Added By, where an item has only one value, match **any** of the picks.
- **Selection Target**: Parent / Attachment / Note / Annotation, three states; it sets what Ctrl+A selects and dims the rows outside it.

### How the rules combine

Each row is matched on its own: OR across groups, AND within a group. The filter keeps only the rows that match; their parents are kept for the tree's shape, and their children are not pulled in. The full logic, with worked examples: [How the Weavero filter decides what to show](../filter-rules.md).

### The chip bar

Active filters show as a **chip bar** above the items list: one removable chip each, plus **+ Filter**, **+ OR Group** and **Clear all**. A chevron on a container's first visible child reveals the rows the filter hid, and a scope button inside the search box can restrict the quick search to chosen kinds of rows.

<div align="center"><img src="../screenshots/06-items-filter.png" width="500" alt="Items-tree filter popup"></div>

### Adding a paper while a filter is on

A paper you add (from the browser connector, with *Add Item by Identifier* or as a new item) does not take the filter off. It is shown and selected at once, whether it matches or not. A paper that does not match stays as long as it is selected, and for at least 10 seconds; then it leaves the list by itself, never while you are editing a field in the item pane. Following a link to a paper the filter hides still clears the filter, so that you see the paper.

## Intersection of selected collections

Select several collections or saved searches in the collections pane and Zotero lists every item in *any* of them. The **∩** button in the list's "N collections selected" header shows how many items are in *all* of them (**∩: 2**); click it to list only those, Alt+click for the items in some but not all, and click again to go back. It works per library, independently of the filter popup, and switches off when you go back to a single collection.

## The reader's annotation filter

A funnel `▼` in the PDF / EPUB reader's toolbar (next to *Find*) filters the open document's annotations by **type**, **color**, **has a comment**, **tags**, **author**, and whether they have a tag, a related item, a link, **item links** (the comment links another Zotero item) or **backlinks** (linked from another comment or note). Annotations filtered out disappear from both the sidebar list and the page, also with the sidebar collapsed. Alt+click a chip to exclude it; an accent dot marks the funnel while it filters, and a *hide all annotations* box is included. *Settings → Weavero → Reading → Annotations in the Reader → Funnel above the reader* turns this funnel off and on.

Hiding annotations, or showing them again, can take undo steps away: *Undo* may then no longer take back what you did before. No annotation is lost. Choosing a color, a tag or an author, without excluding any, keeps the steps.

### Excluding from the strip at the foot of the pane

Zotero's strip of colors, tags and names at the foot of the annotations pane shows only what you click. With Weavero, **Alt+click** a value there to exclude it, as in the funnel: its annotations are hidden in the list and on the page. The strip and the funnel are one filter.

- An excluded value stays in its place, crossed in red; a value that nothing shown has is faded. Click it, or Alt+click it again, to bring it back; the other excluded values stay excluded.
- Right-click a value for *Exclude Color*, *Exclude Tag* or *Exclude Person*, and *Clear Exclusions* for all of them. From the keyboard: Alt+Enter on a value.
- Annotations dragged onto a color or a tag take it, on an excluded one too: they are then hidden like the others.
- Zotero draws no strip for a document with a single color or name and no tag; one appears there while something is excluded.
- With the funnel above the reader switched off, the strip is Zotero's alone.

## The annotations pane's filter

A second funnel, beside the reader sidebar's search box, filters the **annotations pane** the same way (color, type, tag, comment, person, date) while the document keeps every annotation: ink strokes, for example, can leave the pane and stay on the page.

- **Per document, or a default for all of them**: *Use as Default* replaces the default, Alt+click adds to it.
- **Two marks**: a green line under the funnel, and under the chips the default sets, says that a default other than "show everything" exists (those chips are shown in every document, even one with nothing of that kind); a blue dot on the funnel says that this document departs from the default, with its own filter on top of it or after Clear. The footer names the default wherever the document departs from it.
- The funnel itself can be switched off in Settings; the pane then follows the types ticked there.
- Zotero's own color and tag selector at the foot of the pane folds to a **handle**: see [Selector handles](extras.md#selector-handles).

## Annotation sort and dates

Right-click the **Annotations** tab in the reader sidebar to sort that document's annotations by position, date added or date modified (or by hand, once you drag a card). Sorted by a date, each card shows both dates, the sorted one first. To see the dates whatever the sort, tick **Date Added** and/or **Date Modified** under *Show on cards* in the same menu (that document only), or set them for every document in *Settings → Weavero → Reading → Annotations in the Reader*. Hovering a card's header (or one of its dates) always shows both dates in full: Zotero's own tooltip there shows only the date modified. Annotations imported from a PDF made in another program carry the date Zotero imported them.

## A researcher's publications

The funnel over a researcher's **Publications** has filters of the same kind, also on what is below a paper: its files, its notes and its annotations. See [Researchers and Citing My Work](researchers.md#publication-annotations).

## The tabs menu

The "List all tabs" dropdown has a search and a funnel too, by file type, library and tag: see [The tabs menu](tabs-and-windows.md#the-tabs-menu).

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### Annotations in the Reader {#settings-annreader}

- **Annotation sorting in the reader**: Sort the reader’s Annotations sidebar by position, date added or date modified — right-click the Annotations tab header for the menu; a one-click sort bar appears while a date sort is active, and the cards then show both dates, the sorted one first.
- **Show Date Modified on annotation cards**: Dates at the bottom of each card in the reader’s Annotations sidebar, whatever the sort; hover one for both dates in full. Right-click the Annotations tab header in a reader to choose for that document only. Annotations imported from a PDF made in another program carry the date Zotero imported them.
- **Show Added By for annotations**: In group libraries, a badge with the annotation’s creator next to its row.
- **Use a different color per user in Added By**: Tint the Added By text and badge with a per-user color. Uncheck for the default text color.
- **Funnel above the reader**: Filters the document’s annotations on the page and in the annotations pane together — by color, type, tag, comment, person or date. Off, the button is gone and its filter is set aside: every annotation shows again, except what Zotero’s own color and tag selector filters. Switched back on, an open document gets its filter back.

### Annotations Pane {#settings-annpane}

- **Funnel next to the pane’s search box**: Unlike the funnel above the reader, which hides annotations from the page as well, this one narrows the annotations pane only — by color, type, tag, comment, person or date — and the page keeps every annotation. Same chips and gestures. Each document keeps its own filter; the types below are the starting point for all of them. With the funnel off, the pane simply follows the types below.
- **Handle on Zotero’s color and tag selector at the foot of the pane**: A small pill on the selector’s top edge: one click folds the selector to that edge, the next brings it back — one state for every document, kept across restarts (shown to begin with). *View → Layout → Color and Tag Selector* hides the selector entirely, pill included, as the library’s Tag Selector item does. Open, the selector filters the pane and the document together, and an annotation dropped on a color or tag takes it (Shift to remove). A selection stays in force while folded; the pill turns blue to say so. Off, the selector is always shown, as in Zotero.
- **Annotation Types Shown in the Pane**: Uncheck a type to leave it out of the pane in every document; it stays visible on the page. The funnel can override this for one document, and its “Use as Default” writes back here.

### Filters {#settings-filters}

- **Items-tree filter pane**: The toolbar ▾ button next to the search box, plus the filter popup (color/type/file-type, tags, authors, collections, saved searches).
- **Read Status filter**: Adds a Read Status toggle row to the items-tree filter popup while the plugin [Zotero Reading List](works-with.md#zotero-reading-list) is running — filter by ⭐ New / 📙 To Read / 📖 In Progress / 📗 Read / … (Alt+click to exclude).
- **Collapse Advanced Search back to Quick Search**: Zotero’s collapse button hides the Advanced Search editor but keeps its filter applied, leaving only an “Advanced Search” label. With this on, collapsing instead returns to the Quick Search box showing the same query — the natural inverse of expanding it with the funnel button — whenever the search is one Quick Search can express (plain words in Title/Creator/Year, All Fields & Tags or Everything). A search using anything else, such as a creator or date condition, still collapses the way Zotero does. The close ✕ always clears and closes.
- **Funnel above the collections pane**: Chooses which kinds of rows and which libraries the collections pane lists: see [The collections pane's funnel](bookmarks.md#the-collections-panes-funnel).

### Tabs Menu {#settings-tabsmenu}

- **Tabs menu per-library filter**: A checkbox next to each library header in the “List all tabs” popup, hiding those tabs.
- **Tabs menu funnel filter**: The funnel button in the “List all tabs” popup: it filters by kind of file, by library and [by tag](tabs-and-windows.md#tabs-by-tag). Off, the button is gone, and its choices with it.
