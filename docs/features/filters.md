---
layout: default
title: "Filters"
description: "The items-list filter, the reader's annotation filters, the tabs menu."
---

# Filters

Narrow what a list shows without changing anything in your library: the items list, a document's annotations, the annotations pane, and the tabs menu each have a filter. A filter applies in one window and writes nothing.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/4-items-filter-dark.png"><img src="../screenshots/readme/4-items-filter.png" width="677" alt="The items list's filter popup, with active filters shown as chips above the list"></picture></figure>

## The items-list filter

A funnel `▼` next to the search box opens a compact filter panel; an accent dot marks the button while any filter is active. Click a facet to include it, **Alt+click to exclude** it (<kbd>Alt</kbd>+<kbd>Enter</kbd> from the keyboard). Filtering stays interactive on libraries of tens of thousands of items: a filter applies as fast as Zotero's own quick search narrows the list, or faster. The measured timings of all 39 filter configurations, the comparison with Zotero's own, and the method are in [`bench/`](https://github.com/mjthoraval/Weavero/blob/main/bench/README.md).

### What it filters by

- Annotation **color**, **type**, **has a comment**, and **Annotation Source**: click its tile for the annotations another program saved in the PDF, Alt+click for those made in Zotero. Zotero reads the first kind when it opens the PDF: a file you never opened in Zotero shows none.
- **Attachment file type**: PDF / EPUB / Snapshot / Image / Video / Web Link / Linked File / Other File.
- **Item Type** (Zotero's list, plus icon-only chips for the types you use), and the **Standalone Note** and **Standalone Attachment** tiles.
- **Parent flags**: *Has DOI*, *Has PMID*, *Has PMCID*, *Has URL*, *Has Abstract*, *Has Attachment File*.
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

## Intersection of selected collections

Select several collections or saved searches in the collections pane and Zotero lists every item in *any* of them. The **∩** button in the list's "N collections selected" header shows how many items are in *all* of them (**∩: 2**); click it to list only those, Alt+click for the items in some but not all, and click again to go back. It works per library, independently of the filter popup, and switches off when you go back to a single collection.

## The reader's annotation filter

A funnel `▼` in the PDF / EPUB reader's toolbar (next to *Find*) filters the open document's annotations by **type**, **color**, **has a comment**, **tags**, **author**, and whether they have a tag, a related item, a link, **item links** (the comment links another Zotero item) or **backlinks** (linked from another comment or note). Annotations filtered out disappear from both the sidebar list and the page, also with the sidebar collapsed. Alt+click a chip to exclude it; an accent dot marks the funnel while it filters, and a *hide all annotations* box is included. *Settings → Weavero → Reading → Annotations in the Reader → Funnel above the reader* turns this funnel off and on.

## The annotations pane's filter

A second funnel, beside the reader sidebar's search box, filters the **annotations pane** the same way (color, type, tag, comment, person, date) while the document keeps every annotation: ink strokes, for example, can leave the pane and stay on the page.

- **Per document, or a default for all of them**: *Use as Default* replaces the default, Alt+click adds to it.
- **Two marks**: a green line under the funnel, and under the chips the default sets, says that a default other than "show everything" exists (those chips are shown in every document, even one with nothing of that kind); a blue dot on the funnel says that this document departs from the default, with its own filter on top of it or after Clear. The footer names the default wherever the document departs from it.
- The funnel itself can be switched off in Settings; the pane then follows the types ticked there.
- Zotero's own color and tag selector at the foot of the pane folds to a **handle**: see [Selector handles](extras.md#selector-handles).

## Annotation sort and dates

Right-click the **Annotations** tab in the reader sidebar to sort that document's annotations by position, date added or date modified (or by hand, once you drag a card). Sorted by a date, each card shows both dates, the sorted one first. To see the dates whatever the sort, tick **Date Added** and/or **Date Modified** under *Show on cards* in the same menu (that document only), or set them for every document in *Settings → Weavero → Reading → Annotations in the Reader*. Hovering a card's header (or one of its dates) always shows both dates in full: Zotero's own tooltip there shows only the date modified. Annotations imported from a PDF made in another program carry the date Zotero imported them.

<!-- TODO 1.4.0: the Attachments funnel, once it is in the build. -->

## The tabs menu

The "List all tabs" dropdown gets a structured layout, a wider search and a funnel. The search and the funnel change only what the list shows; the tabs stay in the tab bar (a box in the gear's menu lets the funnel hide them there too).

- **Grouped by library**: section headers (the library's icon, its name and its tab count); the Library tab stays above all sections.
- **A filter by library**: click a library's box to show only it, Alt+click to hide it.
- **The search field** finds a tab by its title and also by its item: the authors and other creators, the year and the tags of the item, and the title of the paper a file or a note belongs to. Type several words in any order, or put words between quotation marks to find them together; accents and capitals do not matter. When a row is there for something you cannot read on it, a small gray label says what it was (a tag, a creator, the year), and its tooltip has the full list. The search does not read the documents' text.
- **A file-type filter** (the funnel button): the same attachment icons as the items-list filter (PDF / EPUB / Snapshot / Image / Video / Web Link / Other File), plus a yellow Note tile. The funnel has the libraries too.
- **A filter by tag** (in the same funnel): click a tag to show only its tabs. See [Finding your tabs by tag](#tabs-by-tag).
- **Clear** at the foot of the funnel takes everything off, **Clear and Close** closes the panel too. The tabs-menu button takes an accent tint while a filter is active, and the counts read *3 of 12*.
- **The other windows too**: the search and the funnel also reach the tabs of your other windows, your saved windows and tab groups, and the other sessions. The tab list of a separate reader window searches the same way.
- **Settings** (the gear button): *Sort Tabs by Library*, *Show Annotations Count*, *Search All Sessions*, *Search Saved Windows and Groups* and *Also Filter the Tab Bar*.
  - *Search All Sessions* (ticked at first) lets the search and the funnel reach the tabs of every stored session; unticked, they cover the current session only (its windows, the saved windows and tab groups).
  - *Search Saved Windows and Groups* (ticked at first) does the same for the saved windows and the saved tab groups: unticked, the search and the funnel leave them out; with nothing searched or chosen, the list shows them as before.
  - *Also Filter the Tab Bar* (not ticked at first) also hides from the tab bar the tabs the funnel leaves out. The Library tab always stays.

<div class="shots"><img src="../screenshots/03-tabs-menu.png" width="360" alt="Tabs menu popup with library grouping"> <img src="../screenshots/04-filetype-filter.png" width="360" alt="File-type filter popup"></div>

### Finding your tabs by tag {#tabs-by-tag}

The tags you give to your papers in Zotero can also sort out a long list of tabs.

1. Open "List all tabs" and click the funnel. Below the file types and the libraries are the tags of your open tabs, each with the number of tabs that have it. The tags with a color in Zotero come first.
2. With more than ten tags, type in **Filter Tags** to find one.
3. Click a tag: the list shows only the tabs that have it. Click a second tag, and a tab must have both. <kbd>Alt</kbd>+click a tag to hide its tabs instead.
4. Click a tag again to let it go, or **Clear** to take off every choice.

**To put these tabs in a [tab group](tabs-and-windows.md#tab-groups)**, tick *Also Filter the Tab Bar* in the gear's menu: the tab bar then shows only them, and the Library tab. Click the first one, <kbd>Shift</kbd>+click the last one (or <kbd>Ctrl/Cmd</kbd>+click the others one by one), then right-click one of them and choose *Group Tabs* (it is there when none of them is in a group yet). The hidden tabs that stand between two others are not taken.

Good to know:

- **Which tags count**: those of the open file or note, and those of the paper it belongs to. The tags of its annotations do not. Automatic tags count only while *Show Automatic* is ticked in the menu of Zotero's tag selector.
- **Where it applies**: a choice you make in one window applies in all of them. It also reaches the saved windows, the saved tab groups and the other sessions, as the gear's menu says. The funnel lists the tags of open tabs only: for a tag that only a saved tab has, type it in the search field.
- **Tabs without an item**, such as the Researchers tab, are hidden while you show only a tag. The Library tab always stays.
- **How long it lasts**: until you clear it or close Zotero. After a restart, the list shows every tab.
- No command moves, groups or closes all the tabs found at once.
- With *Tabs menu funnel filter* off in Settings, there is no funnel, so no filter by tag. The search field still finds tags.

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
- **Read Status filter**: Adds a Read Status toggle row to the items-tree filter popup when a reading-list plugin that keeps a Read Status for each item is installed — filter by ⭐ New / 📙 To Read / 📖 In Progress / 📗 Read / … (Alt+click to exclude).
- **Collapse Advanced Search back to Quick Search**: Zotero’s collapse button hides the Advanced Search editor but keeps its filter applied, leaving only an “Advanced Search” label. With this on, collapsing instead returns to the Quick Search box showing the same query — the natural inverse of expanding it with the funnel button — whenever the search is one Quick Search can express (plain words in Title/Creator/Year, All Fields & Tags or Everything). A search using anything else, such as a creator or date condition, still collapses the way Zotero does. The close ✕ always clears and closes.
- **Funnel above the collections pane**: A funnel button filters what the collections pane lists: collections, saved searches, feeds, the special rows (Duplicate Items, Unfiled Items, Trash…) and each library. It is in the pane’s toolbar: at the end of Zotero’s “Filter Collections” field, which the magnifier opens, or next to the magnifier, where it stays, with a dot, while a filter is on. Click a chip to show only it, Alt+click to hide it. Each window keeps its own filter, saved with its session; “Use as Default” in the funnel makes it the filter every window starts from.

### Tabs Menu {#settings-tabsmenu}

- **Tabs menu per-library filter**: A checkbox next to each library header in the “List all tabs” popup, hiding those tabs.
- **Tabs menu funnel filter**: The funnel button in the “List all tabs” popup: it filters by kind of file, by library and [by tag](#tabs-by-tag). Off, the button is gone, and its choices with it.
