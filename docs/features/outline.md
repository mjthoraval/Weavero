---
layout: default
title: "Reader outline — Weavero"
description: "The reader's editable Outline tab and its current-section mark."
---

{% include features-nav.html %}

# Reader outline

The reader's **Outline** tab becomes editable. Your edits are **stored locally** in `<Zotero data dir>/weavero/outlines.json` — see the syncing and backup warning on the [first page](index.md#before-you-start); the document's own outline is never modified.

Works in **PDFs, EPUBs and web snapshots**: an EPUB's outline is its table of contents (scrolled and paginated layouts), a snapshot's is built from the page's headings.

- **Sources** — a chip in the panel header switches between them, in this order: **Edited** (your own copy, made on the first edit), **Extracted** (Weavero's outline, detected from Zotero's structure data: author lines and title lines left out, sections such as *Introduction* or *Conclusions* at the top level, headings Zotero missed brought back), **Embedded** (the PDF's own outline, when it has one) and **Zotero** (Zotero's own outline, as Zotero stores it, for comparison). The first one a document has is shown. Zotero builds its structure data when a PDF is opened (Zotero 10.0.8 and later); until then the panel shows Zotero's outline. Entries land on their heading itself rather than on the point a PDF's outline names. Your edited outline is never replaced when Zotero's data appears or changes. To start over, right-click the chip while the edited outline is shown, or the Edited row of the chip's menu → *Delete Edited Outline…* (asks for confirmation first; the document's own outline is not changed).
- **Edit** — rename entries (the target stays put, so renaming never changes where an entry goes), delete, reorder and re-indent by drag, expand/collapse all with `+` / `-`.
- **Add your own entries** — from selected text, a **page anchor** (top or bottom of a page), or a **pinned spot** you place in the document. Each kind carries its own glyph, and entries show their page number — something Zotero's own outline doesn't ([zotero/zotero#3752](https://github.com/zotero/zotero/issues/3752)). Don't want the page numbers? Right-click the **Outline** tab to hide them for that document, or turn them off for all documents in Preferences. The same menu lists **Expand All** / **Collapse All** with their shortcuts (double-click on the tab, `+` / `−`) and the outline text size. Added and deleted entries can be undone — see **Undo** on the [Bookmarks](bookmarks.md) page: one history per reader tab, shared with the bookmarks and the reader's own annotation undo.
- **Keyboard shortcuts for adding entries** — none out of the box; in *Preferences → Weavero → Extras → Reader outline*, click a box and press the keys you want (any combination, a single letter too) for *Add selected text*, *Pin a spot*, *Top of page* or *Bottom of page*; *Remove* clears one. Combinations Zotero or the reader already use are refused, with their owner named. A shortcut works anywhere in a reader tab except while you type in a text field, and shows next to the matching menu items. With no text selected, *Add selected text* waits for you to select some.
- **Current-section highlight** — as you scroll, the entry for the section you're reading is marked. It works on all three sources, and on entries you added yourself. The tree is never expanded or collapsed for you: the marker sits on the deepest entry *visible in your tree*, and relocates the moment you expand a branch. Zotero's own reader has highlighting since 7.0.11; Weavero's Outline tab replaces the native view, so it brings its own — plus the immediate refresh after expanding that the native one still lacks ([forums #114157](https://forums.zotero.org/discussion/114157/how-to-locate-the-current-position-of-the-pdf-reader)).
- **…and it follows sections *within* a page.** Native tracking is page-granular — several headings on one page are indistinguishable, in Zotero as in Acrobat and Firefox's viewer. Weavero compares your reading position (a quarter down the view, the same place a click on an entry lands its target) against each heading's own height, so a page of short sections is followed one heading at a time. Where a PDF's embedded outline stores no real heading coordinates — some store only a page — that page falls back to the page-granular behaviour.
- **Reading Mode** — the outline stays available as a read-only lens, and Reading Mode's own generated outline is offered as an extra source.
- **Text size** — the outline follows Zotero's *View → Font Size*, like the rest of the reader. To make just the outline bigger, *Preferences → Weavero → Extras → Reader outline → Outline text size*: *Zotero Outline* (default) and *Zotero Item Pane* follow Font Size; *Fixed* (8 to 24 px) stays at the chosen size. Set it for all documents there, or right-click the **Outline** tab to pick a size for one document.

## From the 1.3.0 release notes

What [Weavero 1.3.0](https://github.com/mjthoraval/Weavero/releases/tag/v1.3.0) added here, as its release notes say it:

**Outline**

- The Outline tab shows Weavero's own extracted outline first: chapters from a book's printed Contents page, numbered headings (also in Roman numerals, "IV. Conclusions", and run-in, "1. Introduction. In this…"), cleaned bookmarks.
- It reads Zotero's structure data where it exists. Settings can build that data for all PDFs ("Build Zotero's structure data for all PDFs", off by default, with a warning about the time it takes), shows counts for your libraries with a **Details…** window, and **Remove Built Data…** removes it again.
- Right-click an outline entry: **Title Case** and **Sentence case**, as for titles in Zotero's item pane; section numbers ("II.", "(a)") are kept.
