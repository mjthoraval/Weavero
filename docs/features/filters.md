---
layout: default
title: "Filters"
description: "The items-list filter, the reader's annotation filters, the tabs menu."
---

# Filters

Narrow what a list shows without changing anything in your library: the items list, a document's annotations, the annotations pane, and the tabs menu each have a filter. A filter applies in one window and writes nothing.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/4-items-filter-dark.png"><img src="../screenshots/readme/4-items-filter.png" width="760" alt="The items list's filter popup, with active filters shown as chips above the list"></picture></figure>

## The items-list filter

A funnel `▼` next to the search box opens a compact filter panel; an accent dot marks the button while any filter is active. Click a facet to include it, **Alt+click to exclude** it. Filtering stays interactive on libraries of tens of thousands of items: a filter applies as fast as Zotero's own quick search narrows the list, or faster. The measured timings of all 39 filter configurations, the comparison with Zotero's own, and the method are in [`bench/`](https://github.com/mjthoraval/Weavero/blob/main/bench/README.md).

### What it filters by

- Annotation **color**, **type**, **has a comment**.
- **Attachment file type**: PDF / EPUB / Snapshot / Image / Video / Web Link / Linked File / Other File.
- **Item Type** (Zotero's list, plus icon-only chips for the types you use), and the **Standalone Note** and **Standalone Attachment** tiles.
- **Parent flags**: *Has DOI*, *Has URL*, *Has Abstract*, *Has Attachment File*.
- **Retracted**: only the items that carry Zotero's red retraction mark in the items list (Alt+click: hide them), within any collection or search.
- **Attachment and annotation flags**: *Has Bookmarks* (Weavero's document bookmarks), *Has Annotations*, *Item Note*.
- **Across levels**, each with a ▾ *Apply to* scope:
  - *Has Tag* and *Has Related* (parent / attachment / note / annotation);
  - *Has External Link*: a link that leaves Zotero (`https://`, `mailto:`, an app link) in a comment or note, scoped by where it is written (standalone note / item note / annotation comment); a `zotero://` link is *Has Item Links*'s;
  - *Has Item Links*: a comment or note links another Zotero item (Zotero links and note citations: what the *Item Links* section and column count), scoped the same way;
  - *Has Backlinks*: linked from another comment or note, scoped by what is linked (the item / its attachments / notes / annotations).

  The two link chips never overlap: put them in two OR groups to find any link at all.
- **Searchable lists, several picks at once**: Tag, Publication / Journal (exact match: case matters), Author / Creator, Added By (group libraries), Collection, Saved Search. Matching is ranked (typing *jfm* finds *Journal of Fluid Mechanics*), with keyboard navigation (↑/↓ + Enter), and the picks show as include / exclude pills like Zotero's tag selector. Collections are listed as an indented tree you can expand, like the collections pane. Several picked tags, authors, collections or saved searches must **all** match (an item in every picked collection); publications and Added By, where an item has only one value, match **any** of the picks.
- **Selection Target**: Parent / Attachment / Annotation, three states; it sets what Ctrl+A selects and dims the rows outside it.

### How the rules combine

Each row is matched on its own: OR across groups, AND within a group. The filter keeps only the rows that match; their parents are kept for the tree's shape, and their children are not pulled in. The full logic, with worked examples: [How the Weavero filter decides what to show](../filter-rules.md).

### The chip bar

Active filters show as a **chip bar** above the items list: one removable chip each, plus **+ Filter**, **+ OR Group** and **Clear all**. A chevron on a container's first visible child reveals the rows the filter hid, and a scope button inside the search box can restrict the quick search to chosen kinds of rows.

<div align="center"><img src="../screenshots/06-items-filter.png" width="500" alt="Items-tree filter popup"></div>

## Intersection of selected collections

Select several collections or saved searches in the collections pane and Zotero lists every item in *any* of them. The **∩** button in the list's "N collections selected" header shows how many items are in *all* of them (**∩: 2**); click it to list only those, Alt+click for the items in some but not all, and click again to go back. It works per library, independently of the filter popup, and switches off when you go back to a single collection.

## The reader's annotation filter

A funnel `▼` in the PDF / EPUB reader's toolbar (next to *Find*) filters the open document's annotations by **type**, **color**, **has a comment**, **tags**, **author**, and whether they have a tag, a related item, a link, **item links** (the comment links another Zotero item) or **backlinks** (linked from another comment or note). Annotations filtered out disappear from both the sidebar list and the page, also with the sidebar collapsed. Alt+click a chip to exclude it; an accent dot marks the funnel while it filters, and a *hide all annotations* box is included. *Settings → Weavero → Funnel above the reader* turns this funnel off and on.

## The annotations pane's filter

A second funnel, beside the reader sidebar's search box, filters the **annotations pane** the same way (color, type, tag, comment, person, date) while the document keeps every annotation: ink strokes, for example, can leave the pane and stay on the page.

- **Per document, or a default for all of them**: *Use as Default* replaces the default, Alt+click adds to it.
- **Two marks**: a green line under the funnel, and under the chips the default sets, says that a default other than "show everything" exists (those chips are shown in every document, even one with nothing of that kind); a blue dot on the funnel says that this document departs from the default, with its own filter on top of it or after Clear. The footer names the default wherever the document departs from it.
- The funnel itself can be switched off in Settings; the pane then follows the types ticked there.
- Zotero's own color and tag selector at the foot of the pane folds to a **handle**: see [Selector handles](extras.md#selector-handles).

## Annotation sort and dates

Right-click the **Annotations** tab in the reader sidebar to sort that document's annotations by position, date added or date modified (or by hand, once you drag a card). Sorted by a date, each card shows both dates, the sorted one first. To see the dates whatever the sort, tick **Date Added** and/or **Date Modified** under *Show on cards* in the same menu (that document only), or set them for every document in *Settings → Weavero → Sort and Filters*. Hovering a card's header (or one of its dates) always shows both dates in full: Zotero's own tooltip there shows only the date modified. Annotations imported from a PDF made in another program carry the date Zotero imported them.

## The tabs menu

The "List all tabs" dropdown gets a structured layout:

- **Grouped by library**: section headers (the library's icon, its name and its tab count); the Library tab stays above all sections.
- **A filter by library**: click a library's box to include it, Alt+click to exclude it. Hidden tabs disappear from the popup *and* from the tab bar; the tabs-menu button takes an accent tint while a filter is active.
- **A file-type filter** (the funnel button): the same attachment icons as the items-list filter (PDF / EPUB / Snapshot / Image / Video / Web Link / Other File), plus a yellow Note tile.
- **Settings** (the gear button): *Sort by Library* and *Show Annotations Count*.

<div class="shots"><img src="../screenshots/03-tabs-menu.png" width="360" alt="Tabs menu popup with library grouping"> <img src="../screenshots/04-filetype-filter.png" width="360" alt="File-type filter popup"></div>
