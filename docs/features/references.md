---
layout: default
title: "References and Cited by"
description: "Zotero's citation popup marks the references you have; the References and Cited by sections."
---

# References and Cited by

Follow a paper to the works it cites and to the papers of your libraries that cite it. What you have is found offline, in your own libraries, groups included; nothing is written to them unless you add a paper. While it is open and in view, the **Citing Papers** section also asks OpenAlex by itself, with the item's DOI, for the papers you do not have; a setting turns this off: see [What goes online](#online). Both features are in *Settings → Weavero → Literature*, under **References** and **Cited By**.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/1-citation-popup-dark.png"><img src="../screenshots/readme/1-citation-popup.png" width="722" alt="A PDF in Zotero's reader: the citation popup over an in-text citation, with the cited works marked and a card for one of them"></picture><figcaption>The citation popup marks the references you have, with a card for the cited work.</figcaption></figure>

## References in your library

### In the citation popup

In a PDF, rest the pointer on an in-text citation: Zotero's citation popup marks each reference:

- a **green dot** for an item of your libraries with a PDF;
- a **blue dot** for one without;
- a **gray ring** for a reference you do not have.

When no copy is in the paper's own library, the mark carries the small icon of the library that holds it ("Only in" and the library's name; a group's teal temple, My Library's blue one).

A reference with a PDF or an EPUB has buttons to open it in a tab, beside the paper you are reading (split view, as Ctrl/Cmd+click on a link) or in a new window. One without such a file has a button to show it in the library. Both have **Copy As** (the items list's citation, bibliography and link copies; each entry's tooltip shows what it copies). Copy As opens on a click, Enter or Space, never on hover. In the popup, Tab enters the rows' buttons once, the arrow keys go along them, and the next Tab leaves the popup. When a document is already open, its New Tab, Split View or New Window button is marked, its tooltip says where it is open, and a click goes there instead of opening it a second time.

A **card** of the cited work shows its type, title, first authors, year, journal, the libraries holding it (a click on one shows it there) and the first lines of its abstract (More for the rest). It sits under the popup's own text when the citation names one reference (the PDF's words stay on top, to check the match against), and beside the popup when the pointer rests on one of several: useful when the citation style prints no title. The card lists every attachment of the cited item, Zotero's best first, with its icon; a row opens on a click. The card's own buttons open one of these files. The row of every other PDF, EPUB or snapshot has its own New Tab, Split View and New Window buttons (Zotero's own icons), and that of a PDF or EPUB an External Viewer button, shown on hover; the card's button ticks in the settings apply to them too. Other files have no buttons. Long lists end with "Show N More".

### Marks beside the reference list

The same marks sit in the margin beside every entry of the paper's reference list, so what was found shows at a glance (not in Reading Mode). The dots keep one column per printed column, and on scanned papers they sit on the printed lines.

- A click on a **dot** opens the reference's menu: its card, with the button that shows it in its library (it has the library's name), the buttons that open it and **Copy As**, then its attachments and its notes.
- A click on a **gray ring** opens the reference's card: the reference as printed, the places where the paper cites it, **Add to “My Library”** (see [Adding a paper you do not have](#adding-a-paper-you-do-not-have)) and **Open in Browser**. Nothing goes online until you choose one of them.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/8-references-in-pdf-dark.png"><img src="../screenshots/readme/8-references-in-pdf.png" width="729" alt="A paper's reference list in Zotero's reader: a green or blue dot beside each reference in the library, a gray ring beside the others, and one ring's card with Open in Browser"></picture><figcaption>The marks beside a paper's reference list, and a gray ring's card.</figcaption></figure>

Everything is one click away while the page stays quiet. On a popup row the mark only says where the reference is; the row's buttons act. On a row of the References or Citing Papers section, a click on the mark opens the menu, and the buttons are shown on hover.

### The References section

A **References** section in the item pane, in the reader and in the library, lists the paper's references in order: "88 References", with filter chips by mark (a click shows that kind alone, Alt+click hides it), buttons to open each one (to show it in the library when it has no file, to add it or open its web page when you do not have it), its menu, with **Copy As**, on a click on its mark or a right-click, and, in a reader, a click to see an entry in the PDF. In the library's item pane a click only selects the row, as in the items list; a double-click (or <kbd>Enter</kbd>) opens the reference's file, or its web page when you do not have it, and the menu of the row's dot or a right-click has **Go to the Reference in “…”**, which opens the paper's PDF at the entry. The long References and Citing Papers lists can be searched, sorted and filtered. One of the orders is **Relevance**, the most relevant to you first, with the score that ranks your [feeds](feeds.md#why-relevant); the tooltip of a row gives its score. It is offered while **Rank by Relevance** is on (right-click the Feeds row). A reference you do not have is scored from what is printed of it, its title and its authors, so one printed without a title often has no score: these come last. From the keyboard, <kbd>Tab</kbd> goes to the list and the arrow keys move along it.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/2-references-cited-by-crop-dark.png"><img src="../screenshots/readme/2-references-cited-by-crop.png" width="271" alt="The item pane's References and Citing Papers sections for one paper"></picture></figure>

### Several references at once

In the library's item pane, the References and Citing Papers lists select like the items list: <kbd>Ctrl</kbd>+click (<kbd>⌘</kbd>+click on macOS) adds or removes a row, <kbd>Shift</kbd>+click takes every row from the last one, <kbd>Ctrl</kbd>+<kbd>A</kbd> takes them all. Right-click the selection to open the papers you have, show them in the library, copy them with **Copy As**, or add the ones you do not have (**Add 3 to “My Library”**).

### When several of your items could be the reference

Sometimes several items of your libraries fit a reference equally well, such as a preprint and its published version. Its mark is then a dot inside a dashed ring, and its card says how many possible items there are: click **Use This Item** on the right one. The card then says *Chosen by you*, with **Change** to pick another item or go back with **Let Weavero Decide**. Your choice is kept on this computer, Citing Papers follows it, and Ctrl+Z in the paper's tab takes it back.

### Where a reference is cited

Where the paper cites an entry is in the entry's menu (a click on its dot or ring, or a right-click on its row): a *Cited on* column beside the card, one line per place, then *N more…*, a submenu of every place, each with its page and its sentence (a menu without a card ends with *Cited on pp. 3, 7, 12* instead; past twelve pages, its *N more…* opens the same submenu). A click on a place shows that citation in the PDF. Pointing at one of these pages or places shows a picture of that part of the page, the citation tinted. A jump to a reference, to a place where it is cited, or from the outline is marked in Zotero's blue for 5 seconds.

These are the citations Zotero links to the entry in the PDF's structure, and those Weavero finds itself. Both can miss some (the middle numbers of a range such as "7–9", some author-year citations, the footnotes of scans), so an entry with none shows nothing, never "0".

### A reference you do not have

A reference you do not have also gets a globe, on its popup row and its section row (*Open in Browser* in the row's right-click menu, and on its gray ring's card). Its own DOI or link opens as it is. Otherwise one Crossref lookup, made on that click only, opens the work at doi.org when the answer is confident (the score, the first author and the year agree), else a Google Scholar search for its title, first author and year. A reference whose title is Chinese also has **Search In** in that menu: CNKI, Wanfang, VIP and Baidu Scholar. Each opens the site’s own search for the title in your browser; Weavero itself never contacts these sites.

### Adding a paper you do not have

**Add to “My Library”** saves the paper of a reference you do not have. It is on the reference's row, in its menu and on its gray ring's card; on the papers of [Citing Papers](#cited-by) you do not have; and on a [researcher's](researchers.md) publications. The button names the place: the library or collection selected in the collections pane, else My Library.

A small **Add to Zotero** panel says where the paper is saved (*Saving to*, then *Saved to*). Click the place to choose another library or collection. Or click the small arrow button beside it, as in the Zotero Connector, to see all your libraries and collections as a tree, with a filter field: click a row, or go to it with the arrow keys and press Enter, and the paper goes there. The same button, or Escape, folds the tree again. Type **Tags** if you want some, then **Done**. A paper that is already in that library is not added a second time: the panel says *Already in*.

The paper is saved with Zotero's own Add Item by Identifier. A reference that prints no DOI or other identifier is first looked up on Crossref. The answer is taken only when its first author, its year and, when the reference prints one, its title agree; otherwise the panel says *No match found on Crossref* and nothing is added.

When the saved item has no PDF, Add then runs Zotero's *Find Full Text* on it (only when Zotero's *Automatically attach associated PDFs and other files when saving items* is on), one paper at a time, and the panel shows Zotero's own words: *Searching for available files…*, then the PDF's title or *No file found*. With no file found, **Get the PDF in Your Browser** opens the paper's DOI page (else its link). If you then save it there with the Zotero Connector within 10 minutes, a notice says that the paper is now twice in your library, with a **Merge** button. It merges the Connector's copy (the same DOI, in the same library) into the item Add saved, with Zotero's own merge, and you can still **Undo** it. Nothing changes until you click (or press F6 to reach the notice with the keyboard). With **Keep Both**, or if you ignore the notice, both copies stay, and Zotero lists them under *Duplicate Items*.

### An item without a PDF {#no-pdf}

In the library, an item with a DOI but no PDF has a References section too, and so has one whose PDF holds no text that can be read. The section says why the list is not there, and **Get the References from Crossref** gets the list the publisher gave to [Crossref](https://www.crossref.org), where most publishers register their DOIs. Nothing is asked before you click.

The list then works as a PDF's does: the dots for what you have, the filter, Add, Open in Browser. There is no *Cited on*, as there is no page to show. Publishers do not all give the same, and often the first author alone, without a title. Weavero then asks Crossref once more, by the DOIs of the references, for their titles and all their authors. A reference without a DOI stays as the publisher gave it. Many of these DOIs were found by Crossref, not given by the publisher, and one can belong to another work. Weavero compares each of them with its reference, and leaves out a DOI that does not agree or could not be checked. The reference then keeps the publisher's words. The references are in the paper's order, with its numbers when the publisher gives them.

The line under the list says that it comes from Crossref, and on which day. The list is kept on this computer for 30 days (7 when there is none), and **Ask Again** gets a new one. When you add a PDF to the item, the PDF's own list takes its place once Weavero has read it.

### What goes online {#online}

For your references, nothing goes online unless you click **Add**, **Open in Browser** (a double-click on a reference you do not have is Open in Browser) or **Get the References from Crossref**. Open in Browser opens the reference's own DOI or link; for a reference that has neither, it asks Crossref, else opens a Google Scholar search. Search In, on a Chinese reference, opens the chosen site’s search in your browser. Add asks Crossref for the DOI of a reference that writes none, then saves the paper with Zotero's Add Item by Identifier and, when it comes without a PDF, runs Zotero's Find Full Text (see [Adding a paper you do not have](#adding-a-paper-you-do-not-have)). Get the References from Crossref sends the item's DOI, then, in one more request, the DOIs of its references, for their titles and authors (200 at most): no name, no e-mail address, nothing about your libraries (see [An item without a PDF](#no-pdf)).

**Citing Papers** asks [OpenAlex](https://openalex.org) by itself, only while the section is open and in view: it sends the item's DOI, and with the number OpenAlex gives this paper asks how many papers cite it and which, with their abstracts while **Rank by Relevance** is on. Nothing else is sent: no title, no name, nothing about your libraries (and your OpenAlex key, if you [set one](researchers.md#settings-keys)). An item without a DOI, and a closed section, ask nothing. The answer is kept for 30 days in Weavero's folder on this computer (7 days when it is that no paper cites the item, or that OpenAlex does not have it), so the same item is not asked about again meanwhile, even after a restart. The abstracts are not kept: Weavero reads them on this computer, and keeps one number for each paper, what its abstract adds to its relevance.

To stop this automatic question, untick **Ask OpenAlex for citing papers automatically** in Weavero's Settings (Literature → Data Sources). Citing Papers then lists what it finds offline in your libraries, and asks OpenAlex only when you click *Show the citing papers found only online* under that list. An item with a DOI that no paper of your libraries cites shows the section too, with that line to click, unless a [researcher's](researchers.md) publications already told Weavero that nothing cites it; the section goes away if OpenAlex then lists no citing paper. To stop every question to OpenAlex, untick OpenAlex itself, in the same place: what it already gave stays in the list, with *OpenAlex (off)* in its last line, and there is no line to click.

Everything else on this page works offline, in this computer's libraries.

### How references are found

The list is the one Zotero finds in the PDF; where it finds none, Weavero reads a numbered list ([1], [2], …) itself, as in Physical Review papers. In the library, for a PDF whose structure Zotero has not read yet, the list comes from the PDF's full text and can be rougher: open the PDF for the precise list. References printed as footnotes in old scans are read too, also when the scan lost a footnote's number, merged two footnotes, or a note starts with an author list.

A reference is matched offline by DOI, title, or volume and first page, across all your libraries, groups included; a reprint is found by its original year, and arXiv identifiers are matched. Nothing is written, and the matching never goes online (what does: [What goes online](#online)). The matching method follows an MIT-licensed reference matcher (see [THIRD-PARTY-NOTICES.md](https://github.com/mjthoraval/Weavero/blob/main/THIRD-PARTY-NOTICES.md)).

### When a reference is wrong

A reference Weavero read badly, matched with the wrong paper or did not find: right-click it and choose **Report a Problem with This Reference…**, the last entry of the menu. It is there on a row of References, on a paper of your libraries in Citing Papers, and on a citation in the PDF. It opens a form on GitHub, in your browser, with these filled in: the reference, the work Weavero linked it to, the citing paper, where the reference is (its place in the list and its page), your Zotero and Weavero versions and your operating system. You can change or delete anything, and nothing is public until you submit it. Your notes, tags, collections and file names are never in it. You need a GitHub account.

### On Zotero 11

In PDFs with Zotero's structure data:

- numbered citations and figure, table, equation and section references that Zotero misses become clickable, and false citations are left out;
- author-year citations are found on scanned papers whose text lost its spaces ("Pumphreyet al., 1989"): 31 instead of 3 on one 11-page paper of 1992;
- a figure or table link that lands on a body paragraph goes to the caption; Supplementary and Extended Data figures are no longer taken for the main ones; in "Islam et al. [5]" the names belong to the citation; and a citation printed twice by a PDF's hidden text gets one box.

## Cited by

A **Citing Papers** section in the item pane, in the library and in the reader, lists the papers that cite the item, all in one list, the newest first. A green or blue dot marks a paper of your libraries (groups included), found offline in its reference list, or on OpenAlex; a gray ring marks a paper you do not have, which only OpenAlex gives. In the same year, yours come first. The header counts them all, each once; while OpenAlex has more papers than are loaded in the list, it gives OpenAlex's count, and its tooltip says how many are loaded; the marks beside it show one kind alone, and the rows have the References rows' marks and buttons. A long list shows 50 papers, then 100 more at each click on its *Show 100 more* line, which says how many of those left are in your libraries.

The section’s last line names OpenAlex, where the papers you do not have come from, and the day it was asked; **Ask Again** there asks for a newer list, and the papers shown stay until it comes. OpenAlex gives a long list in parts of 200: the last line then says how many of its papers are read, and *Get the next 200 from OpenAlex* puts the next ones in their places. Until they are all read, a sort orders the papers read so far and all of yours. Sorted by relevance, papers can be scored without their abstract, when the list was asked for by an older Weavero or while **Rank by Relevance** was off: the tooltip of the sort says how many, and **Ask Again** gets them.

To see how Weavero knows each paper, open the list's search with the magnifier: the funnel at the end of its line filters by **Source**. *Your PDFs’ reference lists* are the papers whose reference list, read in a PDF of your libraries, has the item; *OpenAlex* the papers it lists as citing the item. A paper can come from both. Click a source to see only its papers, Alt+click it to hide them. The funnel is there when the papers come from more than one source, for a list of eight papers or more; while it filters, it stays lit beside the magnifier. A row's tooltip names its sources.

In a reader, a click on a paper you have opens it at its reference to the item, a quarter down the view, the entry marked. In the library's item pane a click only selects the row, and the menu of the row's dot or a right-click has **Go to the Reference in “…”**, which opens it at the reference. In both, a double-click (or <kbd>Enter</kbd>) opens the paper's file, or its web page when you do not have it; the row's tooltip says which. In a reader, <kbd>Space</kbd> does what a click does.

### How the index is built

Weavero reads your PDFs' reference lists in the background, from what Zotero already keeps beside each PDF: its full-text index, and the structure of the PDFs you opened in Zotero's reader. It reads gently, a few milliseconds at a time, while you use the computer, and at full speed once you have been away for a minute; it writes little to disk, and pauses when less than 1 GB is free on Zotero's data disk (Settings says so).

The index lives in Weavero's own folder and follows your library: a PDF added, changed or deleted, an item added whose title papers already cite. Offline, the same matching as References in your library; nothing is written to your libraries.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### References {#settings-references}

- **Count and list the children’s tags and related items in the Tags and Related sections**: Beside the Tags and Related section titles, how many the item has itself and how many its attachments, notes and annotations have. Click a count to show only those, Alt+click to hide them; a child’s tags or related items are listed under the item’s own, under a heading for that child. Off, the two sections are as Zotero draws them.
- **Mark the references you have in a PDF’s citation popups**: When you hover over an in-text citation, Zotero lists the references it points to. Each one gets a mark: a green dot for an item of your libraries with a PDF, a blue dot for one without, a gray ring for a reference you do not have. Buttons open its PDF in a new tab, beside the paper you are reading (split view) or in a new window, and **Copy As** copies its citation, its bibliography entry or its link. When the citation names one reference, a button with the name of its library shows it there; when several libraries have it, *+1* (or more) beside that button lists the others. References are found by DOI, title, or volume and first page, in this computer’s libraries only, and nothing is changed in your libraries. What goes online, only on a click: [What goes online](#online).
- **Mark the entries of the reference list**: A small mark in the margin beside each entry of the paper’s reference list. Click a dot to open the reference, show it in the library or copy it; click a gray ring to see where the paper cites it, add it to your library or open it in your browser. Not shown in Reading Mode.
- **“References” section in the reader’s item pane**: The paper’s reference list, in document order, with the same marks, buttons to open each one, and how many of its references you have; show all of it or only what you have. Click a reference to see it in the PDF; in the library’s item pane a click selects it, and its menu goes to it in the PDF.
- **Reference card buttons**: The buttons under a paper’s card, in a reference’s menu and in Feeds, after the library button that shows it in your library: open its PDF or EPUB in a new tab, beside the paper (split view), in a new window, or in your system’s viewer; or open its web page (its URL, else its DOI, else a page attached to it). In the list of attachments under the card, every other PDF, EPUB or snapshot has the same buttons for its own file, except the web page (and, for a snapshot, your system’s viewer).

### Cited By {#settings-citedby}

- **“Cited by” section in the item pane**: The papers of your libraries whose reference lists cite the item, with how many there are. Weavero reads your PDFs’ reference lists in the background, from what Zotero keeps beside each PDF (its full-text index, and the structure of the PDFs you opened in Zotero’s reader). In the library, a click selects a paper and a double-click opens it; in a reader, a click opens it at its reference to the item. Its menu goes to its reference to the item. While the section is open and in view, it also sends the item’s DOI to OpenAlex, to list the papers citing it that you do not have: [What goes online](#online). Nothing is changed in your libraries.
- **Ask OpenAlex for citing papers automatically** (under [Data Sources](researchers.md#settings-sources)): On by default. Off, OpenAlex is asked only when you click *Show the citing papers found only online* in the section: [What goes online](#online). What OpenAlex already answered stays for 30 days, with its date.

### Structure Data {#settings-sdtdata}

- **Build Zotero’s structure data for all PDFs**: Zotero builds a PDF’s structure data, its reference list included, when you open the PDF in its reader. This has Zotero build it for every PDF of your libraries in the background, one at a time, the most recently added first, so that References and Cited by read the precise lists. It runs only while you are not using the computer, and what you open never waits for it. Off by default; below, what it takes for your libraries.
- **Remove Built Data…**: The structure data Zotero keeps beside your documents and the caches Weavero builds from your libraries, the Cited by index among them, take disk space. Removing them loses nothing: they are built again when needed. Your own data stays as it is.
- **When the disk is nearly full**: Cited by is paused while less than 1 GB is free on the disk of Zotero’s data directory. It goes on by itself once there is more room.

## Questions before a build or a removal {#dialogs}

### Build the structure data of all PDFs {#dialog-sdt-build}

Before it starts, Weavero asks once, with the figures for your libraries.

- **What is built**: Zotero builds the structure data of every PDF that has none yet, as if you opened each of them once in Zotero's reader: one at a time, the most recently added first. When every PDF has it already, Zotero builds it for the PDFs you add, one at a time.
- **Time**: the time shown is background work. It runs only while you are not using the computer (no keyboard or mouse use for a minute), so it is spread over those times; one processor core is busy while it runs. What you open in Zotero never waits for it. It goes on after a restart.
- **Disk**: the space shown goes into a file beside each PDF.
- **Sync**: nothing is synced or uploaded; each computer builds its own.
- **The files**: they are Zotero's own cache (`.zotero-sdt-cache`), the same as opening every PDF once. They can be deleted at any time; Zotero builds one again when it opens that PDF.

### Remove the built data {#dialog-sdt-clean}

- **What is removed**: the data built from your libraries: the structure data of the documents (Zotero's own `.zotero-sdt-cache` files) and Weavero's caches, the Cited by index, the answers kept from OpenAlex for *Citing Papers* and the reference lists kept from Crossref included. The dialog shows the size and the number of documents.
- **Nothing is lost**: Zotero builds a document's structure data again when you open it in its reader, or for every PDF with "Build Zotero's structure data for all PDFs", Cited by builds its index again in the background, and OpenAlex, unless you turned it off, is asked again for the papers whose citing papers you look at. A reference list from Crossref is asked for again when you click.
- **The build goes off**: "Build Zotero's structure data for all PDFs" is turned off.
- **What is kept**: your own data stays as it is: the outlines you edited, bookmarks, tab groups and sessions, Researchers, and the Feeds settings.
