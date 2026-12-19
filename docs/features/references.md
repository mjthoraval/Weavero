---
layout: default
title: "References and Cited by"
description: "Zotero's citation popup marks the references you have; the References and Cited by sections."
---

# References and Cited by

Follow a paper to the works it cites and to the papers of your libraries that cite it. Everything is found offline, in your own libraries, groups included; nothing is written to them. Both features are in *Settings → Weavero → Links and Relations → Relations and Linked Items*.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/1-citation-popup-dark.png"><img src="../screenshots/readme/1-citation-popup.png" width="722" alt="A PDF in Zotero's reader: the citation popup over an in-text citation, with the cited works marked and a card for one of them"></picture><figcaption>The citation popup marks the references you have, with a card for the cited work.</figcaption></figure>

## References in your library

### In the citation popup

In a PDF, rest the pointer on an in-text citation: Zotero's citation popup marks each reference:

- a **green dot** for an item of your libraries with a PDF;
- a **blue dot** for one without;
- a **gray ring** for a reference you do not have.

When no copy is in the paper's own library, the mark carries the small icon of the library that holds it ("Only in" and the library's name; a group's teal temple, My Library's blue one).

Each reference has buttons to open it in a tab, beside the paper you are reading (split view, as Ctrl/Cmd+click on a link) or in a new window, and **Copy As** (the items list's citation, bibliography and link copies). Copy As opens on a click, Enter or Space, never on hover. In the popup, Tab enters the rows' buttons once, the arrow keys go along them, and the next Tab leaves the popup. When a document is already open, its New Tab, Split View or New Window button is marked, its tooltip says where it is open, and a click goes there instead of opening it a second time.

A **card** of the cited work shows its type, title, first authors, year, journal, the libraries holding it (a click on one shows it there) and the first lines of its abstract (More for the rest). It sits under the popup's own text when the citation names one reference (the PDF's words stay on top, to check the match against), and beside the popup when the pointer rests on one of several: useful when the citation style prints no title. The card lists every attachment of the cited item, Zotero's best first, with its icon; a row opens on a click, and its New Tab, Split View, New Window and, for a PDF or EPUB, External Viewer buttons (Zotero's own icons) show on hover; the card's button ticks in the settings apply to them too. Long lists end with "Show N More".

### Marks beside the reference list

The same marks sit in the margin beside every entry of the paper's reference list, so what was found shows at a glance (not in Reading Mode). The dots keep one column per printed column, and on scanned papers they sit on the printed lines.

- A click on a **dot** opens the reference's menu: its card, the open entries, Show in Library, Copy As.
- A click on a **gray ring** opens the reference's card: the reference as printed, the places where the paper cites it, and **Open in Browser**. Nothing goes online until you choose it.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/8-references-in-pdf-dark.png"><img src="../screenshots/readme/8-references-in-pdf.png" width="729" alt="A paper's reference list in Zotero's reader: a green or blue dot beside each reference in the library, a gray ring beside the others, and one ring's card with Open in Browser"></picture><figcaption>The marks beside a paper's reference list, and a gray ring's card.</figcaption></figure>

Everything is one click away while the page stays quiet. On a popup row and a References row the mark only says where the reference is; the row's buttons, shown on hover, act.

### The References section

A **References** section in the item pane, in the reader and in the library, lists the paper's references in order: "88 References", with filter chips by mark (a click shows that kind alone, Alt+click hides it), the same buttons, a right-click for the row's menu, and a click to see an entry in the PDF. The long References and Cited by lists can be searched, sorted and filtered.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/2-references-cited-by-crop-dark.png"><img src="../screenshots/readme/2-references-cited-by-crop.png" width="271" alt="The item pane's References and Citing Papers sections for one paper"></picture></figure>

### Where a reference is cited

Under an entry the paper cites, a muted *Cited 3 times in the text* opens the list of the places: the page and the sentence, the citation in bold. A click on one shows that citation in the PDF. The reference's menu ends with *Cited on pp. 3, 7, 12*, each page a click away. Pointing at one of these pages or places shows a picture of that part of the page, the citation tinted. A jump to a reference, to a place where it is cited, or from the outline is marked in Zotero's blue for 5 seconds.

These are the citations Zotero itself links to the entry in the PDF's structure. Zotero misses some (the middle numbers of a range such as "7–9", some author-year citations, the footnotes of scans), so an entry with none shows nothing, never "0".

### A reference you do not have

A reference you do not have also gets a globe, on its popup row and its section row (*Open in Browser* in the row's right-click menu, and on its gray ring's card). Its own DOI or link opens as it is. Otherwise one Crossref lookup, made on that click only, opens the work at doi.org when the answer is confident (the score, the first author and the year agree), else a Google Scholar search for its title, first author and year.

### How references are found

The list is the one Zotero finds in the PDF; where it finds none, Weavero reads a numbered list ([1], [2], …) itself, as in Physical Review papers. References printed as footnotes in old scans are read too, also when the scan lost a footnote's number, merged two footnotes, or a note starts with an author list.

A reference is matched offline by DOI, title, or volume and first page, across all your libraries, groups included; a reprint is found by its original year, and arXiv identifiers are matched. Nothing is written, and nothing goes online except the Open in Browser click. The matching method follows an MIT-licensed reference matcher (see [THIRD-PARTY-NOTICES.md](https://github.com/mjthoraval/Weavero/blob/main/THIRD-PARTY-NOTICES.md)).

### On Zotero 11

In PDFs with Zotero's structure data:

- numbered citations and figure, table, equation and section references that Zotero misses become clickable, and false citations are left out;
- author-year citations are found on scanned papers whose text lost its spaces ("Pumphreyet al., 1989"): 31 instead of 3 on one 11-page paper of 1992;
- a figure or table link that lands on a body paragraph goes to the caption; Supplementary and Extended Data figures are no longer taken for the main ones; in "Islam et al. [5]" the names belong to the citation; and a citation printed twice by a PDF's hidden text gets one box.

## Cited by

A **Cited by** section in the item pane, in the library and in the reader, lists the papers of your libraries (groups included) whose reference lists cite the item: "3 Citing Papers", newest first, each with its type icon, title, first author and year (and its library's icon when it is in another library), and the References rows' buttons: open in a tab, beside the paper you are reading or in a new window, and the ⋯ menu with the paper's card. A click opens the citing paper at its reference to the item, a quarter down the view, the entry marked.

### How the index is built

Weavero reads your PDFs' reference lists in the background, from what Zotero already keeps beside each PDF: its full-text index, and the structure of the PDFs you opened in Zotero's reader. It reads gently, a few milliseconds at a time, while you use the computer, and at full speed once you have been away for a minute; it writes little to disk, and pauses when less than 1 GB is free on Zotero's data disk (Settings says so).

The index lives in Weavero's own folder and follows your library: a PDF added, changed or deleted, an item added whose title papers already cite. Offline, the same matching as References in your library; nothing is written to your libraries.
