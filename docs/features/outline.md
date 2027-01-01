---
layout: default
title: "Reader outline"
description: "The reader's editable Outline tab and its current-section mark."
---

# Reader outline

The reader's **Outline** tab becomes editable. Your edits are **stored locally** in `<Zotero data dir>/weavero/outlines.json` (see what is synced and what to back up on [Settings and backups](settings-and-backups.md)); the document's own outline is never modified.

It works in **PDFs, EPUBs and web snapshots**: an EPUB's outline is its table of contents (scrolled and paginated layouts), a snapshot's is built from the page's headings.

A PDF's figures, tables and numbered equations can stand in the same tab: see [Figures, tables and equations](figures.md).

A number with a small mark on a line says how many places in a PDF's text name that section ("see Section 3"). Click it for the list of places: see [Sections, appendices and chapters](figures.md#sections).

## Where the outline comes from

A chip in the panel header switches between the sources, in this order; the first one a document has is usually shown:

- **Edited**: your own copy, made on the first edit.
- **Extracted**: Weavero's outline, usually shown first when there is no edited one. If it is the same as the PDF's own or Zotero's, only that one is listed; if the PDF's own is good and Weavero's differs much from it, the PDF's own is shown first. It comes from Zotero's structure data: author lines and title lines left out, sections such as *Introduction* or *Conclusions* at the top level, headings Zotero missed brought back. It also takes chapters from a book's printed Contents page, numbered headings (Roman numerals too, "IV. Conclusions", and run-in ones, "1. Introduction. In this…") and cleaned bookmarks.
- **Embedded**: the outline saved in the file: a PDF's own, when it has one, or an EPUB's table of contents.
- **Zotero**: Zotero's own outline, as Zotero stores it, for comparison; a PDF with an outline of its own has none.

Entries land on their heading itself rather than on the point a PDF's outline names.

### Zotero's structure data

Zotero builds its structure data when a PDF is opened (Zotero 10.0.8 and later); until then the panel shows the PDF's own outline, or Zotero's when it has none. *Settings → Weavero → Literature → Structure Data* can build that data for all PDFs (*Build Zotero's structure data for all PDFs*, off by default, with a warning about the time it takes), shows counts for your libraries with a **Details…** window, and **Remove Built Data…** removes it again.

Your edited outline is never replaced when Zotero's data appears or changes. To start over, right-click the chip while the edited outline is shown, or the Edited row of the chip's menu → *Delete Edited Outline…* (it asks for confirmation first; the document's own outline is not changed).

### Export a PDF with the outline

Click the chip, or right-click it, → **Export PDF with Outline…** writes a *new* PDF, in the folder you choose, whose outline is the one shown (Edited, Extracted or Zotero). Other PDF readers then show it. The PDF in Zotero is never changed. When the PDF already has an outline of its own, the new file has the one shown instead. Your Zotero annotations are left out unless you tick **Include Zotero annotations** (those of a group library carry the names of the members who made them); marks that are already part of the PDF file stay in it. Afterwards, click the note at the bottom of the panel to show the file in its folder.

A PDF to which an outline cannot be added safely (encrypted, digitally signed or certified, an XFA form, damaged) is refused, with the reason. The new file cannot replace the original or a linked file, nor go into Zotero's data directory or the base directory of your linked files: Weavero then asks for another place.

## Editing

- **Rename** entries (the target stays put, so renaming never changes where an entry goes), delete (the entries under a deleted one stay, one level up), reorder and re-indent by drag, expand or collapse all with `+` / `-`.
- **Change the case**: right-click an entry → **Title Case** or **Sentence case**, as for titles in Zotero's item pane; section numbers ("II.", "(a)") are kept.
- **Undo**: entries you add, delete, rename, move or edit can be undone, and so can *Delete Edited Outline…*: see [Undo and redo](extras.md#undo): one history per reader tab, shared with the bookmarks and the reader's own annotation undo.

## Adding your own entries

Add an entry from selected text, a **page anchor** (top or bottom of a page), or a **pinned spot** you place in the document. Each kind carries its own glyph, and entries show their page number, something Zotero's own outline doesn't ([zotero/zotero#3752](https://github.com/zotero/zotero/issues/3752)). To hide the page numbers, right-click the **Outline** tab for that document, or turn them off for all documents in Settings. The same menu lists **Expand All** / **Collapse All** with their shortcuts (double-click on the tab, `+` / `−`) and the outline text size.

**Keyboard shortcuts** for adding entries: none out of the box. In *Settings → Weavero → Reading → Reader Keys and Undo*, click a box and press the keys you want (any combination, a single letter too) for *Add selected text*, *Pin a spot*, *Top of page* or *Bottom of page*; *Remove* clears one. Combinations Zotero or the reader already use are refused, with their owner named. A shortcut works anywhere in a reader tab except while you type in a text field, and shows next to the matching menu items. With no text selected, *Add selected text* waits for you to select some.

## The current section

As you scroll, the entry for the section you're reading is marked. It works on every source, and on entries you added yourself. The tree is never expanded or collapsed for you: the mark sits on the deepest entry *visible in your tree*, and moves the moment you expand a branch. Zotero's own reader has this since 7.0.11; Weavero's Outline tab replaces the native view, so it brings its own, plus the immediate refresh after expanding that the native one still lacks ([forums #114157](https://forums.zotero.org/discussion/114157/how-to-locate-the-current-position-of-the-pdf-reader)).

**It follows sections within a page.** Native tracking goes by page: several headings on one page cannot be told apart, in Zotero as in Acrobat and Firefox's viewer. Weavero compares your reading position (a quarter down the view, the same place a click on an entry lands its target) with each heading's own height, so a page of short sections is followed one heading at a time. Where a PDF's embedded outline stores no real heading coordinates (some store only a page), that page falls back to following by page.

## The heading's text highlighted {#heading-highlight}

On by default; best effort: on scanned pages or unusual fonts it may just jump, without a highlight. Clicking a PDF outline (table of contents) entry flashes the actual **heading text**, not just the page. It recovers the heading position for embedded outlines (which only store a target point) and uses it directly for outlines Zotero generates itself, painting the highlight in place and keeping the timing even on rapid clicks (working around [zotero/zotero forums #122030](https://forums.zotero.org/discussion/122030)). The same highlight applies to text-selection bookmarks. *Settings → Weavero → Reading → Reader Outline*.

**Built on Zotero's open-source reader (AGPL-3.0):** it reuses the reader's text-analyzer glyph data (`getProcessedData` / `getPageData`) and its in-place highlight and outline-navigation internals; see [`zotero/pdf.js@2ec80d8` "Implement text analyzer"](https://github.com/zotero/pdf.js/commit/2ec80d8581) (mrtcode, 2023-03-09; a direct commit: Zotero's pdf.js and reader forks don't use pull requests) and [`zotero/reader` → `src/pdf/pdf-view.js`](https://github.com/zotero/reader/blob/master/src/pdf/pdf-view.js). Weavero only adds the *join*: matching the outline's title text against those glyph positions to recover the heading box that Zotero leaves as a bare point for embedded tables of contents ([zotero/zotero#2285](https://github.com/zotero/zotero/issues/2285), [#3752](https://github.com/zotero/zotero/issues/3752)).

## Reading Mode and text size

- **Reading Mode**: the outline stays available, read-only, and Reading Mode's own generated outline is offered as an extra source.
- **Text size**: the outline follows Zotero's *View → Font Size*, like the rest of the reader. To make just the outline bigger, *Settings → Weavero → Reading → Reader Outline → Outline Text Size*: *Zotero Outline* (default) and *Zotero Item Pane* follow Font Size; *Fixed* (8 to 24 px) stays at the chosen size. Set it for all documents there, or right-click the **Outline** tab to pick a size for one document.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### Reader Outline {#settings-outline}

- **Highlight the heading text when clicking an outline entry**: Flashes the actual heading text on click, in PDFs, EPUBs and snapshots, and in a note from its outline; for embedded PDF outlines Weavero finds the heading on the page. Best-effort matching — scanned pages or unusual fonts may just jump without a highlight.
- **Show page numbers next to outline entries**: The “p. N” label at the right of each entry. Right-click the Outline tab in a reader to show or hide them for that document only.
- **Outline Text Size**: **Zotero Outline** and **Zotero Item Pane** follow *View → Font Size* (the sizes shown are the current ones); **Fixed** stays at the chosen size whatever the Font Size. Right-click the Outline tab in a reader to choose a size for that document only.

### Reader Keys and Undo {#settings-readerkeys}

- **Undo / Redo arrows in the reader toolbar**: Two arrows after the annotation tools: click to undo or redo the latest step of the reader tab (outline, bookmarks, annotations), right-click for the history. Ctrl+Z, Ctrl+Y and Edit → Undo work either way. Default on.
- **Keyboard Shortcuts for Adding Entries**: None is set out of the box. Click a box and press the keys you want — a single letter works too; combinations Zotero or the reader already use are refused. They work in reader tabs, never while you type in a text field, and show next to the matching menu items.
