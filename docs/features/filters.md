---
layout: default
title: "Filters — Weavero"
description: "The items-list filter, the reader's annotation filter, the tabs menu."
---

{% include features-nav.html %}

# Filters

**Filter popup** — a toolbar funnel `▼` next to the search box opens a compact filter panel; an accent dot marks the button while any filter is active. Click a facet to include, **Alt+click to exclude**. Filtering stays interactive on multi-ten-thousand-item libraries — a filter applies as fast as or faster than Zotero's own quick-search narrows; measured timings for all 39 filter configurations, the native comparison, and the methodology are in [`bench/`](https://github.com/mjthoraval/Weavero/blob/main/bench/README.md).

- Annotation **colour**, **type**, **has-comment**
- **Attachment file type** — PDF / EPUB / Snapshot / Image / Video / Web Link / Linked File / Other File
- **Item Type** (native menulist + icon-only chips for the types you use), plus **Standalone Note** and **Standalone Attachment** tiles
- **Parent flags**: *Has DOI*, *Has URL*, *Has Abstract*, *Has Attachment File*
- **Retracted** — only the items that carry Zotero's red retraction mark in the items list (Alt+click: hide them), within any collection or search
- **Attachment / annotation flags**: *Has Bookmarks* (Weavero document bookmarks), *Has Annotations*, *Item Note*
- **Cross-level**, each with a ▾ *Apply to* scope: *Has Tag* and *Has Related* (parent / attachment / note / annotation); *Has External Link* (a link that leaves Zotero — `https://`, `mailto:`, an app link — in a comment or note; a `zotero://` link is *Has Item Links*'s), scoped by where it is written (standalone note / item note / annotation comment); *Has Item Links* (a comment or note links another Zotero item — Zotero links and note citations: what the *Item Links* section and column count), scoped the same way; *Has Backlinks* (linked from another comment or note), scoped by what is linked (the item / its attachments / notes / annotations). The two link chips never overlap: put them in two OR groups to find any link at all
- **Multi-select search**: Tag, Publication / Journal (exact match — case matters), Author / Creator, Added By (group libraries), Collection, Saved Search; ranked matching (typing *jfm* finds *Journal of Fluid Mechanics*) with keyboard navigation (↑/↓ + Enter), and selections shown as include/exclude pills like Zotero's tag selector. Collections are listed as an indented tree you can expand, like the collections pane. Several picked tags, authors, collections or saved searches must **all** match (an item in every picked collection); publications and Added By, where an item has only one value, match **any** of the picks
- **Selection Target**: Parent / Attachment / Annotation tri-state — controls Ctrl+A scope and dims out-of-scope rows
- Strict per-row matching: OR across groups, AND within a group; filtering keeps only rows that match — ancestors are kept for tree shape, descendants are not auto-pulled.

Active filters show as a **chip bar** above the items tree — one removable chip each, plus **+ Filter**, **+ OR Group**, and **Clear all**. A chevron on a container's first visible child reveals rows the filter hid, and a scope button inside the search box can restrict quick-search to chosen row kinds.

**Intersection of selected collections.** Select several collections or saved searches in the collections pane and Zotero lists every item in *any* of them. The **∩** button in the list's "N collections selected" header shows how many items are in *all* of them (**∩: 2**); click it to list only those, Alt+click for the items in some but not all, and click again to go back. It works per library, independently of the filter popup, and switches off when you go back to a single collection.

See [Filtering rules](../filter-rules.md) for the full logic.

<div align="center"><img src="../screenshots/06-items-filter.png" width="500" alt="Items-tree filter popup"></div>

**Reader annotation filter.** A funnel `▼` in the PDF / EPUB reader toolbar (next to *Find*) filters the open document's annotations by **type**, **colour**, **has-comment**, **tags**, **author**, and whether they have a tag, a related item, a link, **item links** (the comment links another Zotero item) or **backlinks** (linked from another comment or note) — matched-out annotations disappear from both the sidebar list and the page, and it works even with the sidebar collapsed. Alt+click a chip to exclude; an accent dot marks the funnel while filtering, and a *hide all annotations* checkbox is included.

**Annotation sort and dates.** Right-click the **Annotations** tab in the reader sidebar to sort that document's annotations by position, date added or date modified (or by hand, once you drag a card). Sorted by a date, each card shows both dates, the sorted one first. To see dates whatever the sort, tick **Date Added** and/or **Date Modified** under *Show on cards* in the same menu (that document only), or set them for every document in *Preferences → Weavero → Sort and Filters*. Hovering a card's header (or one of its dates) always shows both dates in full — Zotero's own tooltip there shows only the date modified. Annotations imported from a PDF made in another program carry the date Zotero imported them.

**Tabs menu.** The "List all tabs" dropdown gets a structured layout:

- **Library grouping** — section headers (themed library icon + name + tab count); the Library tab stays above all sections.
- **Per-library tickbox filter** — click to include, Alt+click to exclude. Hidden tabs disappear from the popup *and* from the main tab strip; the toolbar tabs-menu button picks up an accent tint while any filter is active.
- **File-type filter** (funnel button) — same theme-aware attachment icons as the items-tree filter (PDF / EPUB / Snapshot / Image / Video / Web Link / Other File), plus a yellow Note tile.
- **Settings** (gear button) — *Sort by Library* and *Show Annotations Count* toggles.

<div align="center">
<img src="../screenshots/03-tabs-menu.png" width="360" alt="Tabs menu popup with library grouping">
&nbsp;
<img src="../screenshots/04-filetype-filter.png" width="360" alt="File-type filter popup">
</div>

## From the site's former home page

A funnel next to the search box opens a filter popup: annotation colour/type/comment, attachment and item type, *Has DOI / URL / Related / Links*, and multi-select tag, publication, author, and collection facets — with include/exclude, OR groups, and a removable chip bar above the items tree. A matching funnel in the reader filters the open document's annotations. A second funnel beside the reader sidebar's search box filters the **annotations pane** the same way — colour, type, tag, comment, person, date — while the document keeps every annotation, so ink strokes can leave the pane and stay on the page. Per document, or as a default for all of them (Use as Default replaces the default, Alt+click adds to it). Zotero's own colour and tag selector at the foot of the pane folds to a **handle**: click the pill to expand or collapse it (one state for every document, kept across restarts; a selection made before folding stays in force and turns the pill blue). The library's Tag Selector gets the same handle on its top edge, and *View → Layout → Tag Selector* follows it. Each handle has its own switch in Settings; off, the selector is Zotero's again. The funnel itself can be switched off there; the pane then follows the types ticked in Settings. Two marks: a green line under the funnel, and under the chips the default sets, says a default other than "show everything" exists (those chips are shown in every document, even one with nothing of that kind); a blue dot on the funnel says this document departs from the default, with its own filter on top of it or after Clear. The footer names the default wherever the document departs from it.
