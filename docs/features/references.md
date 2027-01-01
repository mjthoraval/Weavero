---
layout: default
title: "References and Citing Papers"
description: "Zotero's citation popup marks the references you have; the References and Citing Papers sections."
---

# References and Citing Papers

Follow a paper to the works it cites and to the papers of your libraries that cite it. What you have is found offline, in your own libraries, groups included; nothing is written to them unless you add a paper. For the citing papers you do not have, Weavero asks OpenAlex by itself, with the item's DOI; a setting turns this off: see [What goes online](#online). Both features are in *Settings → Weavero → Literature*, under **References** and **Citing Papers**.

Both lists are in the **Connections** section of the item pane: a line for each, with its count and a few rows, and *Show All* for the whole list. If you chose [four sections](extras.md#item-pane) in Settings, each list has a section of its own. What this page says of the References section and of the Citing Papers section holds for the whole list either way.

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
- A click on a **gray ring** opens the reference's card: the reference as printed, the places where the paper cites it, **Add to “My Library”** (see [Adding a paper you do not have](#adding-a-paper-you-do-not-have)) and **Open in Browser**. The reference is not sent anywhere until you choose one of them.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/8-references-in-pdf-dark.png"><img src="../screenshots/readme/8-references-in-pdf.png" width="729" alt="A paper's reference list in Zotero's reader: a green or blue dot beside each reference in the library, a gray ring beside the others, and one ring's card with Open in Browser"></picture><figcaption>The marks beside a paper's reference list, and a gray ring's card.</figcaption></figure>

Everything is one click away while the page stays quiet. On a popup row the mark only says where the reference is; the row's buttons act. On a row of the References or Citing Papers section, a click on the mark opens the menu, and the buttons are shown on hover.

### An author's name under the title {#author-names}

Zotero links the names under a paper's title as if they cited its references; Weavero removes those links on Zotero 11, so the names look plain. They still answer: point at a name and a dotted line shows under it; rest there, or click, and a card lists the references of this paper by that name, second and later authors included, the name in bold in each.

- The card works from the printed names. *Martin, C.* is left out for Alice Martin; a reference that prints only *Martin* is listed apart, as possible. The same name can still be another person's.
- When some references are shortened to "et al.", the card says how many: the author may be among those not printed.
- When a reference prints the name somewhere else than among the authors Weavero could read (as an editor, in a title, or in a list of authors that is hard to read), the card does not list it but says how many there are: "2 more print this name outside the authors Weavero could read."
- The rows have the marks, buttons and cards of the citation popup.
- The names must be those of the item's authors, and the paper's reference list must have been read.

A name in the text, a footnote or the reference list does nothing, and a name under the title is never counted as a place that cites a paper. The PDF's own links there (a mark, an e-mail address, an ORCID sign) work as before. One exception: when the first page prints no author under the title but all of them in one other place, such as the end of a short paper or a footnote, the names answer there.

### The mark beside an author's name {#author-marks}

In many PDFs, the small number, letter or sign after an author's name on the first page is a link to the address below. Where the PDF has a link on the mark, rest the pointer on it: instead of a picture of that piece of page, the popup shows the text itself, the whole address or note as printed, and the other authors who have the same mark (*Shared with …*). A note such as "† Email address for correspondence" is shown the same way, and its e-mail address is a link when the PDF has one there. A click on the mark still goes to its line on the page, as before.

- When the page does not say surely what a mark stands for (two lines with the same number, for example), Zotero's own preview stays.
- *Shared with* is left out when one of the authors' marks could not be read.
- A mark without a link in the PDF does nothing, and the PDF must belong to an item with its authors.
- To switch it off: *Settings → Weavero → Literature → References*, **Show an author’s affiliation and references on the first page**, the same option as for the names. Zotero's preview is back at once.

### Retracted papers {#retracted}

A retracted paper has Zotero's own mark, the red cross in a circle, before its title: in the citation popup, References, Citing Papers and In Common, and in a [researcher's](researchers.md) publications. Zotero marks the retracted papers of your libraries; Weavero also marks those you do not have. The mark's tooltip says when the paper was retracted and who says so, and the paper's card has a line that opens the retraction notice.

The answer is Zotero's, from [Retraction Watch](https://retractionwatch.com)'s database, and only by the paper's exact DOI or PubMed ID. A reference without either has no mark, even when the paper was retracted, and so has a retraction that Zotero's list does not have. A correction or an expression of concern has no mark. In your libraries, a warning you hid in Zotero stays hidden here.

A preprint and its published version are two papers here: one can be retracted and the other not. The mark is that of the version the reference cites. When your item is the other version, its card says *The version cited here was retracted*.

### Preprints with a published version {#published-versions}

When a reference cites a preprint (arXiv, bioRxiv, medRxiv, ChemRxiv, Research Square and others) that was published since, a small page with an arrow stands before its title in References and in the citation popup. The mark's tooltip gives the journal and the year, and the reference's card has a line that opens the published version. If the published version was retracted, the mark of a [retracted paper](#retracted) is beside it.

- **You have the published version**: the reference counts as in your libraries, and its buttons open that item. The mark's tooltip says so.
- **You have the preprint only**: the reference stays matched with it, and its menu can add the published version.
- **You have neither**: **Add** saves the published version, and its panel says so, with **Add the Preprint Instead**.

The link comes from [OpenAlex](https://openalex.org), which keeps a preprint and its published version as one work, never from two titles that look alike. A reference that prints its journal already has no mark, nor has one whose title differs from the published one by a word replaced with another: some published versions are left out rather than one wrong paper shown.

### The References section

The **References** list in the item pane, in the reader and in the library, has the paper's references in order: "88 References", with filter chips by mark (a click shows that kind alone, Alt+click hides it), buttons to open each one (to show it in the library when it has no file, to add it or open its web page when you do not have it), its menu, with **Copy As**, on a click on its mark or a right-click, and, in a reader, a click to see an entry in the PDF. In the library's item pane a click only selects the row, as in the items list; a double-click (or <kbd>Enter</kbd>) opens the reference's file, or its web page when you do not have it, and the menu of the row's dot or a right-click has **Go to the Reference in “…”**, which opens the paper's PDF at the entry. The long References and Citing Papers lists can be searched, sorted and filtered. One of the orders is **Relevance**, the most relevant to you first, with the score that ranks your [feeds](feeds.md#why-relevant); the tooltip of a row gives its score. It is offered while **Rank by Relevance** is on (right-click the Feeds row). A reference you do not have is scored from what is printed of it, its title and its authors, so one printed without a title often has no score: these come last. From the keyboard, <kbd>Tab</kbd> goes to the list and the arrow keys move along it.

<a id="cited-counts"></a>Two of its orders are by the number of citations, and each line then ends with its number, in gray. **Cited in your libraries** counts the papers of your libraries that cite it, found offline; a dash marks a reference that is in none of your libraries, for which Weavero does not count them. **Cited in all (OpenAlex)** has OpenAlex's count of all the papers that cite it; a dash means that it is not known, for example without a DOI, which is not the same as 0. The two are never mixed in one list: point at a number to read both, with the day OpenAlex gave its own. What has a dash comes last, whichever way the list is sorted. While OpenAlex is asked, the lines stay where they are with “…”, then take their places once. The list of **Citing Papers**, and both lists in the Connections section, have the same two orders. What is sent: [What goes online](#online).

Just after Zotero starts, a line may say that the references will be shown once Weavero has read your library: they come by themselves. If it says that your library could not be read, select or open the paper again a minute later.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/2-references-cited-by-crop-dark.png"><img src="../screenshots/readme/2-references-cited-by-crop.png" width="271" alt="The item pane's Connections section for one paper: the years of its references and citing papers, then the first papers of each list"></picture></figure>

### Several references at once

In the library's item pane, the References and Citing Papers lists select like the items list: <kbd>Ctrl</kbd>+click (<kbd>⌘</kbd>+click on macOS) adds or removes a row, <kbd>Shift</kbd>+click takes every row from the last one, <kbd>Ctrl</kbd>+<kbd>A</kbd> takes them all. Right-click the selection to open the papers you have, show them in the library, copy them with **Copy As**, or add the ones you do not have (**Add 3 to “My Library”**).

### When several of your items could be the reference

Sometimes several items of your libraries fit a reference equally well, such as a preprint and its published version. Its mark is then a dot inside a dashed ring, and its card says how many possible items there are: click **Use This Item** on the right one. The card then says *Chosen by you*, with **Change** to pick another item or go back with **Let Weavero Decide**. Your choice is kept on this computer, Citing Papers follows it, and Ctrl+Z in the paper's tab takes it back.

### Where a reference is cited

Where the paper cites an entry is in the entry's menu (a click on its dot or ring, or a right-click on its row): a *Cited on* column beside the card, one line per place; past seven places the column scrolls (a menu without a card ends with *Cited on pp. 3, 7, 12* instead; past three rows it scrolls too). A right-click on its row in the References section also lists the places with their sentences, under *Cited on*. A click on a place shows that citation in the PDF. Pointing at one of these pages or places shows a picture of that part of the page, the citation tinted. A jump to a reference, to a place where it is cited, or from the outline is marked in Zotero's blue for 5 seconds.

These are the citations Zotero links to the entry in the PDF's structure, and those Weavero finds itself. Both can miss some (the middle numbers of a range such as "7–9", some author-year citations, the footnotes of scans), so an entry with none shows nothing, never "0".

### A reference you do not have

A reference you do not have also gets a globe, on its popup row and its section row (*Open in Browser* in the row's right-click menu, and on its gray ring's card). Its own DOI or link opens as it is. Otherwise one Crossref lookup, made on that click only, opens the work at doi.org when the answer is confident (the score, the first author and the year agree), else a Google Scholar search for its title, first author and year. A reference whose title is Chinese also has **Search In** in that menu: CNKI, Wanfang, VIP and Baidu Scholar. Each opens the site’s own search for the title in your browser; Weavero itself never contacts these sites.

### Adding a paper you do not have

**Add to “My Library”** saves the paper of a reference you do not have. It is on the reference's row, in its menu and on its gray ring's card; on the papers of [Citing Papers](#cited-by) you do not have; and on a [researcher's](researchers.md) publications. The button names the place: the library or collection selected in the collections pane, else My Library.

A small **Add to Zotero** panel says where the paper is saved (*Saving to*, then *Saved to*). Click the place to choose another library or collection. Or click the small arrow button beside it, as in the Zotero Connector, to see all your libraries and collections as a tree, with a filter field: click a row, or go to it with the arrow keys and press Enter, and the paper goes there. The same button, or Escape, folds the tree again. Type **Tags** if you want some, then **Done**. A paper that is already in that library is not added a second time: the panel says *Already in*.

For a reference that cites a preprint with a [published version](#published-versions), Add saves the published version, and the panel says so. **Add the Preprint Instead**, in the same line, saves the preprint and puts the published version it had just saved in the trash. The menu of the reference has both.

The paper is saved with Zotero's own Add Item by Identifier. A reference that prints no DOI or other identifier is first looked up on Crossref. The answer is taken only when its first author, its year and, when the reference prints one, its title agree; otherwise the panel says *No match found on Crossref* and nothing is added. Many conference papers are not on Crossref, and only their arXiv version has a record. So when Crossref has no match, Weavero searches [OpenAlex](https://openalex.org) once for the reference's title. If a paper on arXiv has that title and that first author, the panel names it as the *arXiv version*, and **Add arXiv Version** adds it: nothing is saved before that click.

When the saved item has no PDF, Add then runs Zotero's *Find Full Text* on it (only when Zotero's *Automatically attach associated PDFs and other files when saving items* is on), one paper at a time, and the panel shows Zotero's own words: *Searching for available files…*, then the PDF's title or *No file found*. With no file found, **Get the PDF in Your Browser** opens the paper's DOI page (else its link). If you then save it there with the Zotero Connector within 10 minutes, a notice says that the paper is now twice in your library, with a **Merge** button. It merges the Connector's copy (the same DOI, in the same library) into the item Add saved, with Zotero's own merge, and you can still **Undo** it. Nothing changes until you click (or press F6 to reach the notice with the keyboard). With **Keep Both**, or if you ignore the notice, both copies stay, and Zotero lists them under *Duplicate Items*.

### An item without a PDF {#no-pdf}

An item with a DOI but no PDF has References too in the library, and so has one whose PDF holds no text that can be read. A line says why the list is not there, and **Get the References from Crossref** gets the list the publisher gave to [Crossref](https://www.crossref.org), where most publishers register their DOIs. Nothing is asked before you click. (The Connections window finds these papers' references by itself, for its map, from OpenAlex: see [What goes online](#online). A list you got from Crossref is used first, and the PDF's own list before both.)

The list then works as a PDF's does: the dots for what you have, the filter, Add, Open in Browser. There is no *Cited on*, as there is no page to show. Publishers do not all give the same, and often the first author alone, without a title. Weavero then asks Crossref once more, by the DOIs of the references, for their titles and all their authors. A reference without a DOI stays as the publisher gave it. Many of these DOIs were found by Crossref, not given by the publisher, and one can belong to another work. Weavero compares each of them with its reference, and leaves out a DOI that does not agree or could not be checked. The reference then keeps the publisher's words. The references are in the paper's order, with its numbers when the publisher gives them.

The line under the list says that it comes from Crossref, and on which day. The list is kept on this computer for 30 days (7 when there is none), and **Ask Again** gets a new one. When you add a PDF to the item, the PDF's own list takes its place once Weavero has read it.

### What goes online {#online}

This is the whole list for papers: what Weavero asks by itself, and what only a click sends. What it asks about researchers, only when you click, is in [Data Sources](researchers.md#settings-sources). Your libraries are never sent; the DOI, or the title, first author and year, of one of your papers is, where the list says so.

**By itself, while *Ask OpenAlex for citing papers automatically* is ticked** (it is at first; Settings → Weavero → Literature → Data Sources). All of these go to [OpenAlex](https://openalex.org):

- *The papers that cite an item*: the item's DOI, then the number OpenAlex gives this paper. When its **Citing Papers** section is open and in view, when the line of the citing papers is unfolded and in view in its open **Connections** section, and when the **Connections** window opens on it.
- *Its similar papers*: the numbers OpenAlex gives them, ten at most. When the Connections window opens on the item.
- *The references of your papers without a PDF*: the DOIs of your papers around the one in the center whose references Weavero has not read, then the numbers of these references. While the Connections window is open.
- *How often papers are cited*: the DOIs of the papers on the map, or their numbers at OpenAlex. In the Connections window, once you have chosen *Cited in all (OpenAlex)* or *Most cited in all (OpenAlex)*. And the DOIs of the references of the paper in front, while its list is sorted by *Cited in all (OpenAlex)* in the item pane: once for each paper you open, 100 in one request. The size of the dots stays chosen after you restart Zotero, and so does this question.
- *The published versions of preprints*: the DOIs of the preprints. When you see the references of a paper that cites some; and, in **Suggested**, for the first suggestions, after you clicked one of its two questions.

Untick it, and none of these is sent any more without a click, also after a choice you made before.

**By itself, whatever that switch says**: the check for [retracted papers](#retracted), which sends five characters of a hash to Zotero's own server, and the pictures of your [feeds](feeds.md), from their publishers.

**Only when you click**:

- To OpenAlex: *Show the citing papers found only online*, *Show Similar Papers*, *Get Their References* for the papers Crossref has no references of or does not answer for, *Find Similar Papers*, *Find Citing Papers*, *Ask OpenAlex for … Papers*, the numbers of citations when you choose them, and *Add* on a reference without a DOI that Crossref surely does not have (the title of the reference alone, to look for its arXiv version).
- To Crossref: *Get the References from Crossref*, *Get Their References*, *Look for Their DOIs* (the title, first author and year of each of these papers of yours), and *Add* or *Open in Browser* on a reference without a DOI or link (the words of the reference).
- In your browser: *Open in Browser*, and *Search In* on a Chinese reference.

To stop every question to OpenAlex, by itself or by a click, untick OpenAlex itself in Data Sources. An answer is kept for 30 days in Weavero's folder on this computer, or 7 for most answers that there is nothing, so the same thing is not asked again meanwhile, even after a restart. If you set [a key for OpenAlex](researchers.md#settings-keys), it goes with the questions to OpenAlex; your email address goes with those to Crossref only if you gave [one for Crossref](researchers.md#settings-crossref).

The rest of this section says how each of them works.

For your references, nothing goes online unless you click **Add**, **Open in Browser** (a double-click on a reference you do not have is Open in Browser) or **Get the References from Crossref**, or, in the Connections window, **Get Their References** or **Look for Their DOIs**. The questions Weavero asks by itself are in the list above. Open in Browser opens the reference's own DOI or link; for a reference that has neither, it asks Crossref, else opens a Google Scholar search. Search In, on a Chinese reference, opens the chosen site’s search in your browser. Add asks Crossref for the DOI of a reference that writes none (and, when Crossref has no match, OpenAlex for an arXiv version, by the title alone), then saves the paper with Zotero's Add Item by Identifier and, when it comes without a PDF, runs Zotero's Find Full Text (see [Adding a paper you do not have](#adding-a-paper-you-do-not-have)). Get the References from Crossref sends the item's DOI, then, in one more request, the DOIs of its references, for their titles and authors (200 at most): no name, nothing about your libraries, and no e-mail address unless you gave [one for Crossref](researchers.md#settings-crossref) in Settings (see [An item without a PDF](#no-pdf)).

**Citing Papers**: the item's DOI is sent to OpenAlex, and with the number OpenAlex gives this paper Weavero asks how many papers cite it and which, with their abstracts while **Rank by Relevance** is on. The Connections section and window ask the same, once for all three. Nothing else is sent: no title, no name, nothing about your libraries (and your OpenAlex key, if you [set one](researchers.md#settings-keys)). Nothing is asked for an item without a DOI, nor while its citing papers are folded (their line in Connections, or their own section) or out of view. The answer is kept for 30 days (7 days when it is that no paper cites the item, or that OpenAlex does not have it). The abstracts are not kept: Weavero reads them on this computer, and keeps one number for each paper, what its abstract adds to its relevance.

With that answer comes the list of the papers OpenAlex finds similar to the item, ten at most. The **Connections** window shows them (see [Similar papers](#similar)): when you open it on the item, Weavero sends OpenAlex the numbers of these papers, by itself with the same switch, once, for their titles, authors, year, journal, DOI and abstract. They are kept with the answer, abstracts included, for as long.

With **Ask OpenAlex for citing papers automatically** unticked, Citing Papers lists what it finds offline in your libraries, and asks OpenAlex only when you click *Show the citing papers found only online* under that list; the Connections window has *Show Similar Papers* to click. An item with a DOI that no paper of your libraries cites shows the section too, with that line to click, unless a [researcher's](researchers.md) publications already told Weavero that nothing cites it; the section goes away if OpenAlex then lists no citing paper. To stop every question to OpenAlex, untick OpenAlex itself, in the same place: what it already gave stays in the list, with *OpenAlex (off)* in its last line, and there is no line to click.

**Retracted papers** are found with the list Zotero keeps on this computer, which holds, for each retracted paper, the first five characters of a hash (a scrambled form) of its DOI, and the first five digits of its PubMed ID. When those of a paper you see are in it, Zotero's server is asked for the retractions that start with them, and the answer is compared here. The server is sent these five characters only, never the DOI or the title, and nothing at all for most papers. This is the same question Zotero asks for the papers of your libraries, and Zotero's own setting for it, `extensions.zotero.retractions.enabled` in the Config Editor, turns both off.

**Published versions of preprints**: when you see a paper's references in the References section or the citation popup, or point at the marks in its margin, the DOIs of the preprints it cites are sent, all in one request (one for each 50 preprints), and nothing for a paper that cites none. Nothing else is sent (but your OpenAlex key, if you set one). The answers are kept for 30 days (7 days for a preprint without a published version). In Suggested, one request more after your click sends the DOIs of the first suggestions that are preprints, 50 at most; with the switch unticked it is not sent.

**References of your papers without a PDF**: for the map of the **Connections** window, the DOIs of your own papers around the one in the center whose references Weavero has not read are sent, up to 100 in one request, then the numbers OpenAlex gives their references, to learn what these are. That is 11 requests at most for each paper you put in the center; then, while the window stays open, the lists already begun are finished, one request every 10 seconds and 30 more at most. The answers are kept for 30 days (7 days for a paper of which OpenAlex has no references), and your items are not changed.

More is asked only when you click. In the legend of the map, click *References not known*: the list at the right shows these papers, by why their references are not known. **Get Their References** sends their DOIs to Crossref, then, for those Crossref has no list of or does not answer for, to OpenAlex, and to each the DOIs or numbers of the references, to learn what these are, up to 100 in one request. A list that Weavero already has is not replaced by a shorter one. It also asks OpenAlex about the papers in whose PDF Weavero found no reference. The line beside the button says about how many requests that is, a click that sends 50 or more asks you first, and *Stop* ends it. The papers farther from the center than what the map shows are not among these: they stand last in the list, under *Farther Away*, with a button and a number of requests of their own. **Look for Their DOIs**, for the papers without one, sends Crossref the title, first author and year of each. What Crossref finds is shown for you to check, with a line that says so when it may be another paper, and only **Add DOI to Item** writes it to your item. Your email address goes with the questions to Crossref only if you gave [one for Crossref](researchers.md#settings-crossref).

**Numbers of citations**, in the same window, are asked from OpenAlex when you choose *Cited in all (OpenAlex)* as the size of the dots, or *Most cited in all (OpenAlex)* as the order of the list: the DOIs of the papers on the map are sent, or the numbers OpenAlex gives them, up to 100 in one request. While you keep that choice and the switch is ticked, those of the next papers you look at are asked for too, also after a restart for the size of the dots; with the switch unticked, only when you click *Ask OpenAlex* above the list. They are kept for 30 days.

The item pane asks the same for a paper’s references, while they are sorted by *Cited in all (OpenAlex)*: the DOIs of the references, up to 100 in one request, once for each paper you open. With the switch unticked, only the paper in front is asked for, when you choose that order; for another paper, choose it again. The list of the papers that cite an item needs no question more: these numbers come with it.

**A collection, or several items**: their list of citing papers asks OpenAlex only when you click *Ask OpenAlex for … Papers*. For each of these papers, one after the other, it asks what *Citing Papers* asks for one, and keeps the answers for as long.

**Suggested** asks OpenAlex only when you click *Find Similar Papers* or *Find Citing Papers*, under *Ask OpenAlex…*; the tooltip of each says about how many requests that is, and *Stop* ends it. **Find Similar Papers** sends the DOIs of the papers the suggestions are based on, up to 100 in one request, then the numbers OpenAlex gives the papers similar to them, for their titles, authors, year, journal, DOI and abstract: 1,000 of these at most, those similar to the most of your papers first. **Find Citing Papers** asks, for each of the papers the suggestions are based on, one after the other, what *Citing Papers* asks for one: 100 papers for each click at most. A paper without a DOI is not asked about. The answers are kept for 30 days (7 days for a paper that none cites).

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

## Citing Papers {#cited-by}

The **Citing Papers** list in the item pane, in the library and in the reader, has the papers that cite the item, all in one list, the newest first. A green or blue dot marks a paper of your libraries (groups included), found offline in its reference list, or on OpenAlex; a gray ring marks a paper you do not have, which only OpenAlex gives. In the same year, yours come first. The header counts them all, each once; while OpenAlex has more papers than are loaded in the list, it gives OpenAlex's count, and its tooltip says how many are loaded; the marks beside it show one kind alone, and the rows have the References rows' marks and buttons. A long list shows 50 papers, then 100 more at each click on its *Show 100 more* line, which says how many of those left are in your libraries.

The section’s last line names OpenAlex, where the papers you do not have come from, and the day it was asked; **Ask Again** there asks for a newer list, and the papers shown stay until it comes. OpenAlex gives a long list in parts of 200: the last line then says how many of its papers are read, and *Get the next 200 from OpenAlex* puts the next ones in their places. Until they are all read, a sort orders the papers read so far and all of yours. Sorted by relevance, papers can be scored without their abstract, when the list was asked for by an older Weavero or while **Rank by Relevance** was off: the tooltip of the sort says how many, and **Ask Again** gets them.

To see how Weavero knows each paper, open the list's search with the magnifier: the funnel at the end of its line filters by **Source**. *Your PDFs’ reference lists* are the papers whose reference list, read in a PDF of your libraries, has the item; *OpenAlex* the papers it lists as citing the item. A paper can come from both. Click a source to see only its papers, Alt+click it to hide them. The funnel is there when the papers come from more than one source, for a list of eight papers or more; while it filters, it stays lit beside the magnifier. A row's tooltip names its sources.

In a reader, a click on a paper you have opens it at its reference to the item, a quarter down the view, the entry marked. In the library's item pane a click only selects the row, and the menu of the row's dot or a right-click has **Go to the Reference in “…”**, which opens it at the reference. In both, a double-click (or <kbd>Enter</kbd>) opens the paper's file, or its web page when you do not have it; the row's tooltip says which. In a reader, <kbd>Space</kbd> does what a click does.

### The papers of a collection, or several items {#set-lists}

Select a collection, or several items: the item pane has two lists for all of these papers together.

- **In Common**: the works that two or more of them cite, each with its count (*Cited by 3 of 12*). *Cited by 2 or More* raises that number. For a collection, the works already in it are left out, and *5 More in This Collection* shows them too. The most cited come first, and the mark of each row says whether you have it.
- **Citing Papers**: the papers that cite one or more of them (*Cites 2 of 12*).

The line under each name says how many of the papers were read, or asked; its tooltip says why the others were not, for example a paper without a PDF. A reference that fits several of your items is not counted.

Both lists come from the reference lists of your PDFs. *Citing Papers* adds the answers of OpenAlex that Weavero already has; for the other papers, click *Ask OpenAlex for 12 Papers* (see [What goes online](#online)). The lists have a switch of their own, *Lists for a collection or several items*, in *Settings → Weavero → Literature → Citing Papers*.

### How the index is built

Weavero reads your PDFs' reference lists in the background, from what Zotero already keeps beside each PDF: its full-text index, and the structure of the PDFs you opened in Zotero's reader. It reads gently, a few milliseconds at a time, while you use the computer, and at full speed once you have been away for a minute; it writes little to disk, and pauses when less than 1 GB is free on Zotero's data disk (Settings says so).

The index lives in Weavero's own folder and follows your library: a PDF added, changed or deleted, an item added whose title papers already cite. Offline, the same matching as References in your library; nothing is written to your libraries.

### Similar papers {#similar}

The Connections window also lists the papers close in meaning to the one in the center, by their title, abstract and journal: ten at most, those of none of your libraries, the newest first. This is an estimate by OpenAlex, not a citation, so they are not on the map: they are a group of their own at the top of the list, with a diamond, and in a narrow window a line under the map. OpenAlex gives no score, and its list is not in order of nearness.

- Those already in your libraries are only counted: *1 more in my libraries* shows them.
- A similar paper that cites the center, or that the center cites, stays among the citations; its row and its card say that it is also similar.
- The diamond at the end of the line of kinds shows them alone; Alt+click hides them. The search and the filters apply to them too.
- Nothing is shown for a paper without a DOI, when OpenAlex has none, and when OpenAlex or the Citing Papers section is turned off.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### References {#settings-references}

- **Count and list the children’s tags and related items in the Tags and Related sections**: Beside the Tags and Related section titles, how many the item has itself and how many its attachments, notes and annotations have. Click a count to show only those, Alt+click to hide them; a child’s tags or related items are listed under the item’s own, under a heading for that child. Off, the two sections are as Zotero draws them.
- **Mark the references you have in a PDF’s citation popups**: When you hover over an in-text citation, Zotero lists the references it points to. Each one gets a mark: a green dot for an item of your libraries with a PDF, a blue dot for one without, a gray ring for a reference you do not have. Buttons open its PDF in a new tab, beside the paper you are reading (split view) or in a new window, and **Copy As** copies its citation, its bibliography entry or its link. When the citation names one reference, a button with the name of its library shows it there; when several libraries have it, *+1* (or more) beside that button lists the others. References are found by DOI, title, or volume and first page, in this computer’s libraries only, and nothing is changed in your libraries. What goes online, only on a click: [What goes online](#online).
- **Mark the entries of the reference list**: A small mark in the margin beside each entry of the paper’s reference list. Click a dot to open the reference, show it in the library or copy it; click a gray ring to see where the paper cites it, add it to your library or open it in your browser. Not shown in Reading Mode.
- **Show an author’s affiliation and references on the first page**: When you point at an author’s name under the title, a card lists the paper’s references by that name: [An author’s name under the title](#author-names). Where the PDF has a link on the small mark beside the name, pointing at the mark shows the address or the note it stands for, as printed, and the other authors who have it, instead of a picture of that piece of page. When the page is not clear, Zotero’s picture stays: [The mark beside an author’s name](#author-marks).
- **“References” in the reader’s item pane**: The paper’s reference list, in document order, with the same marks, buttons to open each one, and how many of its references you have; show all of it or only what you have. Click a reference to see it in the PDF; in the library’s item pane a click selects it, and its menu goes to it in the PDF.
- **Reference card buttons**: The buttons under a paper’s card, in a reference’s menu and in Feeds, after the library button that shows it in your library: open its PDF or EPUB in a new tab, beside the paper (split view), in a new window, or in your system’s viewer; or open its web page (its URL, else its DOI, else a page attached to it). In the list of attachments under the card, every other PDF, EPUB or snapshot has the same buttons for its own file, except the web page (and, for a snapshot, your system’s viewer).

### Citing Papers {#settings-citedby}

- **“Citing Papers” in the item pane**: The papers of your libraries whose reference lists cite the item, with how many there are. Weavero reads your PDFs’ reference lists in the background, from what Zotero keeps beside each PDF (its full-text index, and the structure of the PDFs you opened in Zotero’s reader). In the library, a click selects a paper and a double-click opens it; in a reader, a click opens it at its reference to the item. Its menu goes to its reference to the item. It also asks OpenAlex for the papers citing it that you do not have: [What goes online](#online). Nothing is changed in your libraries.
- **Ask OpenAlex for citing papers automatically** (under [Data Sources](researchers.md#settings-sources)): On by default. It is the one switch for all that OpenAlex is asked without a click: the citing papers, and also similar papers, numbers of citations, the published versions of preprints and the references of your papers without a PDF. Off, OpenAlex is asked only when you click: [What goes online](#online). What it already answered stays, with its date.

### Connections and Suggested {#settings-connections}

The first two are on by default, the third is off. A change takes effect at once, in every window; no restart is needed.

- **Connections window**: *Show Connections*, in the right-click menu of a paper, of several papers or of a collection, opens a window with the papers they cite and those that cite them, on a map and in a list. Off, the entry goes from the menus, the button that opens the window goes from the item pane's Connections section, and the window closes if it is open. While it is open, it asks OpenAlex by itself, with the DOIs of papers and the numbers OpenAlex gives them, unless **Ask OpenAlex for citing papers automatically** is unticked: see [What goes online](#online).
- **Suggested tab**: *Show Suggested Papers*, in the right-click menu of papers, collections, tags and researchers, and *File → Suggested Papers* open a tab with papers you do not have, found from the references and citations of the papers you chose. Off, the entries go from the menus, its button goes from the toolbar above your collections, the Suggested line goes from the Connections section, and its open tabs close. DOIs are sent to OpenAlex only when you click *Find Similar Papers* or *Find Citing Papers*.
- **Library Overview tab (trial)**: *Show Library Overview*, in the right-click menu of a library or a collection, and *File → Library Overview* open a tab that counts its papers by year, researcher, journal, collection and tag, on your computer: see [Library Overview](extras.md#library-overview). The pane of a paper you select there can load its graphical abstract from the publisher, as your feeds do.

### Structure Data {#settings-sdtdata}

- **Build Zotero’s structure data for all PDFs**: Zotero builds a PDF’s structure data, its reference list included, when you open the PDF in its reader. This has Zotero build it for every PDF of your libraries in the background, one at a time, the most recently added first, so that References and Citing Papers read the precise lists. It runs only while you are not using the computer, and what you open never waits for it. Off by default; below, what it takes for your libraries.
- **Remove Built Data…**: The structure data Zotero keeps beside your documents and the caches Weavero builds from your libraries, the Citing Papers index among them, take disk space. Removing them loses nothing: they are built again when needed. Your own data stays as it is.
- **When the disk is nearly full**: Citing Papers is paused while less than 1 GB is free on the disk of Zotero’s data directory. It goes on by itself once there is more room.

## Questions before a build or a removal {#dialogs}

### Build the structure data of all PDFs {#dialog-sdt-build}

Before it starts, Weavero asks once, with the figures for your libraries.

- **What is built**: Zotero builds the structure data of every PDF that has none yet, as if you opened each of them once in Zotero's reader: one at a time, the most recently added first. When every PDF has it already, Zotero builds it for the PDFs you add, one at a time.
- **Time**: the time shown is background work. It runs only while you are not using the computer (no keyboard or mouse use for a minute), so it is spread over those times; one processor core is busy while it runs. What you open in Zotero never waits for it. It goes on after a restart.
- **Disk**: the space shown goes into a file beside each PDF.
- **Sync**: nothing is synced or uploaded; each computer builds its own.
- **The files**: they are Zotero's own cache (`.zotero-sdt-cache`), the same as opening every PDF once. They can be deleted at any time; Zotero builds one again when it opens that PDF.

### Remove the built data {#dialog-sdt-clean}

- **What is removed**: the data built from your libraries: the structure data of the documents (Zotero's own `.zotero-sdt-cache` files) and Weavero's caches, the Citing Papers index, the answers kept from OpenAlex for *Citing Papers* and the reference lists kept from Crossref included. The dialog shows the size and the number of documents.
- **Nothing is lost**: Zotero builds a document's structure data again when you open it in its reader, or for every PDF with "Build Zotero's structure data for all PDFs", Citing Papers builds its index again in the background, and OpenAlex, unless you turned it off, is asked again for the papers whose citing papers you look at. A reference list from Crossref is asked for again when you click.
- **The build goes off**: "Build Zotero's structure data for all PDFs" is turned off.
- **What is kept**: your own data stays as it is: the outlines you edited, bookmarks, tab groups and sessions, Researchers, and the Feeds settings.
