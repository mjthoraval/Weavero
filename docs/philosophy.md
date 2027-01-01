---
layout: default
title: "Weavero's philosophy"
description: "Why Weavero works the way it does: fast on a large library, local first, nothing written to your libraries unless you ask, part of Zotero."
---

# Weavero's philosophy

Weavero connects your whole Zotero library for easier navigation in your research: from a paper to its references and to the works that cite it, from the citations in your PDFs to the papers they name, from a note or an annotation to any item or page. That is the spirit behind the name Weavero.

I built it for my own research, under four rules.

## Four rules

**1. No speed compromise.** My library is large, so a feature that makes Zotero wait is not good enough. Heavy work is done once, in the background, and then kept up to date as the library changes; what you click on answers from memory. For example, References reads a paper's reference list and finds the cited works in your libraries in 21–84 ms (median 43 ms), with no network. The index behind it takes 1.5–1.9 s to build, once per session, for 18,657 items in 23 libraries (measured on 19 November 2026, with a development build before 1.3.0).

**2. Local first.** Weavero works from what is already on your computer: your libraries, the full-text index Zotero keeps, and the structure data Zotero builds when you open a PDF. It goes online when you click, for example to look up a researcher or to open a reference you do not have. By default, it also does so by itself in three cases. It asks OpenAlex about the papers you look at: which papers cite them, which are similar, how often they are cited if you chose to see it, the references of your papers without a PDF, and the published versions of preprints. One switch stops all of these, *Ask OpenAlex for citing papers automatically* in *Settings → Weavero → Literature → Data Sources*, and one list says what each of them sends, and when: [What goes online](features/references.md#online). It loads pictures from their publishers: in your feeds, that of the item you select and those of the few items around it; beside a paper you select on a researcher's page or in the Library Overview, the one an item of your feeds has for it. In its lists of papers, it checks for [retracted ones](features/references.md#retracted), as Zotero does for your libraries: for most papers nothing is sent, for the others five characters of a hash, to Zotero's own server. Each request sends only what it needs ([feature by feature](#what-goes-online-and-what-is-written)).

**3. Nothing written to your libraries, so you can leave.** If you stop using Weavero, you go back to your normal Zotero. Weavero never modifies your PDFs or other attachments. Its own data (bookmarks, edited outlines, tab groups and sessions, researcher records, feed lists, the Citing Papers index) lives in its own folder, `<Zotero data dir>/weavero/`. Weavero changes an item only when you ask for that change, and then in Zotero's own forms (a related item, a tag, a citation in a note), which keep their meaning without Weavero. Uninstalling Weavero leaves its folder where it is, for you to keep or delete.

**4. Zotero first: it should feel like part of Zotero.** Weavero follows Zotero's design: its icons, sizes, menus, wording, and light and dark themes. Its item-pane sections are drawn like Zotero's own, and any departure from Zotero's design needs a stated reason. Weavero adds only a few small marks so that you can tell its controls from Zotero's own: its filter funnel is Zotero's funnel with an amber stem, and its Bookmarks icon is a ribbon whose lower half is the same amber. When Zotero builds a feature itself, Weavero steps aside: on a Zotero that pins tabs, every pin is Zotero's own; on a Zotero with several main windows of its own, Weavero leaves windows to Zotero and keeps its features in each one.

Most features can be turned off in Settings, and a feature that is turned off does nothing.

Rule 3 has a cost: Weavero's own data does not sync between your computers, because Zotero does not yet give plugins storage that syncs. Weavero backs its data up every day, and *Export…* puts it in one file; also back up your Zotero data folder. The Zotero developers have said they intend to add synced storage for plugins, and Weavero will use it when it exists.

## What goes online, and what is written

Everything not in this table reads your libraries and writes nothing to them.

| Feature | Goes online | Written to your libraries |
|---|---|---|
| [References](features/references.md) | Only when you click (the *Connections* window's own requests are in the next row). *Get the References from Crossref*, for an item without a PDF to read: the item's DOI goes to Crossref, then the DOIs of its references, for their titles and authors, with your email address if you gave [one for Crossref](features/researchers.md#settings-crossref). For a reference you do not have, *Open in Browser*: its own link, else one Crossref lookup of that reference, else a Google Scholar search. *Search In*, on a Chinese reference: the chosen site's search, in your browser. *Add to “My Library”*: a Crossref lookup when the reference prints no identifier (and, when Crossref has no match, one search of its title on OpenAlex, for an arXiv version), then Zotero's own Add Item by Identifier, and its Find Full Text if Zotero is set to attach files | Nothing, unless you add a paper: Zotero then saves it, with its PDF when it finds one |
| [Citing Papers](features/references.md#cited-by) and the *Connections* window | By itself, with *Ask OpenAlex for citing papers automatically* on: DOIs of the papers you look at, and OpenAlex's own numbers, go to OpenAlex, for the citing papers, the similar ones, the references of your papers without a PDF and, once you chose them, the numbers of citations. The rest only when you click: *Look for Their DOIs*, for example, sends Crossref the title, first author and year of your papers without a DOI. The list is in [What goes online](features/references.md#online) | Nothing, unless you add a paper, or click *Add DOI to Item* for a DOI that Crossref found; its index is in Weavero's folder |
| [Suggested](features/suggested.md), and the lists for [a collection or several items](features/references.md#online) | Only when you click: the DOIs of these papers, and OpenAlex's own numbers, go to OpenAlex. The list is in [What goes online](features/references.md#online) | Nothing, unless you add a paper |
| [Retracted papers](features/references.md#retracted) | By itself, for the papers in the citation popup, References, Citing Papers, In Common and a researcher's Publications that Zotero's list on this computer cannot rule out: the first five characters of a hash of the DOI, or the first five digits of the PubMed ID, go to Zotero's server. Zotero's own setting, `extensions.zotero.retractions.enabled`, turns it off | Nothing |
| [Published versions of preprints](features/references.md#published-versions) | By itself, with the same switch on: the DOIs of the preprints among the references you see, or, after your click in *Suggested*, among the first suggestions, go to OpenAlex. With it off, never | Nothing |
| [Links and relations](features/links.md) | A web or app link opens in your browser or app when you click it | *Add Related…* and *Add as Related*, or removing a relation: Zotero's own related-item relations, when you click |
| [Bookmarks](features/bookmarks.md) | Never | Editing the comment of an annotation's bookmark edits that annotation's comment (no undo step: Undo takes back the change made before it) |
| [Notes](features/notes.md) | Never | *Add Citation After Link*: Zotero's own citation, in the note. The first link you copy to a heading adds a small id to that heading, saved with the note |
| [Default attachment](features/default-attachment.md) | Never | A tag, `▶️ wv-defatt`, on the child you choose |
| [Feeds](features/feeds.md) | The graphical abstract of the feed item you select, loaded from its publisher, as Zotero's own Abstract section does; then, ahead of time, those of the next three items and of the one before. The same picture beside a paper you select on a researcher's page or in the [Library Overview](features/extras.md#library-overview), when your library has none for it and an item of your feeds with the same DOI has one | Nothing |
| [Researchers](features/researchers.md) | OpenAlex, ORCID, theses.fr, IdRef, HAL, Europe PMC, zbMATH Open, INSPIRE-HEP, the ANR (the French National Research Agency, through data.gouv.fr) and Wikidata, and the page of their Google Scholar profile, Semantic Scholar's figures and abstracts and the pages of their talks at the American Physical Society's meetings you ask for: only when you click. Google Scholar and Semantic Scholar are asked for one researcher at a time, on that click: never for several at once, never when you add one, except the first page of a Google Scholar profile just found, read once to check that it is theirs. The requests carry the researcher's name and identifiers, or the DOI of the paper you added them from, and, to data.gouv.fr, the numbers of the ANR projects found; to Semantic Scholar, the DOIs of their publications, and to Europe PMC, when you ask for abstracts, the PubMed or Europe PMC numbers of the publications without one. If you set a key of your own for OpenAlex or Semantic Scholar, it goes to that service, which is also asked whether the key is right when you paste it or click *Check*. To Wikidata, which asks every program for its name, they also say "Weavero" and its version; if Wikidata does not answer, its mirror, qlever.dev, is asked the same question | Nothing, unless you add a paper or look for its PDF; the records are in Weavero's folder |
| [Lists, columns and panes](features/extras.md) | Never, except the picture of a paper you select in the [Library Overview](features/extras.md#library-overview), as said for Feeds | Merging duplicates is Zotero's own merge, when you click; Weavero only puts the newest item first, as the master. In the collections manager, renaming, moving or creating a collection are Zotero's collection actions |
| [Updates](features/settings-and-backups.md#beta-versions) | With *Get beta versions* on (off by default), Weavero checks GitHub for a new beta at start and every hour. Otherwise Zotero's own updater updates Weavero, as it does every plugin | Nothing |
| [Outline](features/outline.md) | Never | Nothing. The option *Build Zotero's structure data for all PDFs* (off by default) writes Zotero's own cache file beside each PDF, as Zotero does when you open one; *Remove Built Data…* removes it |

## Feature by feature

### References and Citing Papers {#references-and-cited-by}

Weavero starts from what Zotero already gives: its citation popup, and the reference list it finds in a PDF's structure data. Matching is offline, by DOI, title, or volume and first page, across all your libraries, groups included. Citing Papers reads the reference lists of all your PDFs in the background, from Zotero's full-text index and structure data. Zotero builds structure data only for the PDFs you open in its reader; the option *Build Zotero's structure data for all PDFs* (off by default, because it takes time) builds it for all of them, which gives better reference lists. While you work, it reads in short slices with pauses, using at most a quarter of one processor core; once you have been away for a minute it reads at full speed, and it pauses when less than 1 GB is free on Zotero's data disk. The rules that read reference lists and match them were developed and tested mostly on my own library, so papers from other fields may trip them ([help](#help-make-it-work-for-your-field)). [More](features/references.md)

### Links and relations

Links in your comments and notes become clickable on screen; the text you wrote is not changed. The links Weavero copies are standard `zotero://` links, which work without Weavero and from other apps. *Item Links* and *Backlinks* keep nothing on disk: their index is rebuilt from your notes at each start and follows every edit. Optional link schemes are off by default, and so is opening an app without the browser's question first. [More](features/links.md)

### Filters

A filter changes what the list shows, in one window, and writes nothing. It applies as fast as Zotero's own quick search narrows the list, or faster; the measurements and the method are public in [bench/](https://github.com/mjthoraval/Weavero/blob/main/bench/README.md). Picked tags, authors and collections show as pills, like Zotero's tag selector. [More](features/filters.md)

### Bookmarks and the collections pane

Bookmarks live in Weavero's folder (`bookmarks.json`), not in your items, so they do not sync: the cost of rule 3, covered by the daily backups and *Export…*. The Bookmarks Toolbar jumps to My Library, Group Libraries and Feeds with Zotero's own icons; untick it and the collections pane looks as before. [More](features/bookmarks.md)

### Reader outline

Your edits go to Weavero's folder (`outlines.json`); the document's own outline is never changed, and Zotero's outline stays one click away as a source, for comparison. Weavero's extracted outline reads the structure data Zotero builds when you open a PDF. Building that data for every PDF ahead of time is an option, off by default because it takes time. Like References, the outline rules were developed and tested mostly on my own library ([help](#help-make-it-work-for-your-field)). [More](features/outline.md)

### Notes

Folding headings and lists changes only the view: folds are remembered on this computer, and the note is not touched. *Add Citation After Link* writes Zotero's own citation into the note when you ask, so it syncs and works without Weavero. [More](features/notes.md)

### Tabs and windows

Tab groups, sessions and saved windows live in Weavero's folder. A PDF moves to another window without reloading, keeping its scroll position, zoom and selection. Where Zotero brings a feature itself (pinned tabs, several main windows), Weavero hands it over and keeps its additions on top. Weavero runs no native code of its own: on Windows, its taskbar icons use Firefox's own services. One visible departure from Zotero's look is on by default, Firefox-style tabs; one box in Settings brings Zotero's own tabs back. [More](features/tabs-and-windows.md)

### Default attachment

Here the choice is stored in your library, on purpose, so that it syncs to your other computers: an automatic tag, `▶️ wv-defatt`, on the child you choose. Date Modified is left as it is. Without Weavero the tag is an ordinary tag and Zotero goes back to its own rule, with nothing to repair. The feature keeps a name distinct from the *Primary Attachment* Zotero is preparing, so the two cannot be confused. [More](features/default-attachment.md)

### Feeds

Relevance is computed on your computer from your libraries, without the Internet, and nothing in your libraries changes. The one download is the graphical abstracts, from their publishers: that of the feed item you select and, ahead of time, those of the next three items and of the one before. They are the pictures Zotero's own Abstract section loads, never handled more openly than Zotero handles them. Your lists (followed authors, alerts) are kept in Weavero's data, and the alerts file is written only when you export it. [More](features/feeds.md)

### Researchers and Citing My Work

This part is online by nature, and only when you click: looking a researcher up in OpenAlex, ORCID, theses.fr, IdRef, HAL, Europe PMC, zbMATH Open, INSPIRE-HEP, the ANR and Wikidata. The requests carry the researcher's name and identifiers, or the DOI of the paper you added them from, and your own key if you set one; the records stay in Weavero's folder, never in your libraries. *Citing My Work* reads the local Citing Papers index. *Settings → Weavero → Literature → Researchers* turns it all off. [More](features/researchers.md)

### Lists, columns and panes {#extras}

The items-list columns count what is already in your library, and are hidden until you add them. Hiding collections, saved searches and group libraries only changes the display, per window: nothing changes in your library, and without Weavero everything shows. *Not Duplicates* is kept in Weavero's data, never in the items. When you merge duplicates, the merge is Zotero's own; Weavero only puts the newest item first, a setting gives Zotero's order back, and once Zotero lists the newest first itself, Weavero leaves it alone. [More](features/extras.md)

### Settings, backups and beta versions

Most features have a switch. Weavero backs up its data and settings on your computer, every day and before each update; a backup that does not match its manifest is never offered, and a restore first backs up what you have, so it can be undone. Beta versions are opt-in. [More](features/settings-and-backups.md)

### Development

Weavero's tests run in a separate Zotero with a temporary profile, never on your library, and run on every pull request. Turning Weavero off must leave nothing of it in Zotero: a test turns it off and searches Zotero's windows and objects for anything left behind. Before each release, I always use the new version in my own work, on my own large library. The method, the AI workflow and the benchmarks are public. [More](features/development.md)

## Other plugins made other choices

Many Zotero plugins cover some of what Weavero does, and they often made different choices for good reasons. From our tests and code reading in November and December 2026:

- **Online by design.** Some plugins look papers up online, for the PDF you open or for the items of your libraries. Online lookups have a real strength: they know papers outside your library. Weavero uses them for that in *Citing Papers* and in a researcher's publications. Inside your library, local matching loses little: on 10 of my papers, with 628 cited works in my library, Weavero's matching found 626 and an online matcher 625 (November 2026, with a development build of Weavero).
- **Indexing.** Some plugins rebuild their index of the library often, or look references up one by one as you scroll. Weavero builds its index once per session and then updates it item by item.
- **Writing to items.** Some plugins keep their data in your items, often in the Extra field. Data in an item syncs to all your computers, which Weavero's own data does not. The price: it stays in your items after the plugin is gone, and plugins writing into the same field can get in each other's way.
- **Some go further**: they read only what is on your computer, with online lookups off by default.

## What I learn from other plugins

But I still learn from them to make it work for my own workflow. I read other plugins' code, issues and forum threads regularly: several of Weavero's features answer requests their users made, and their bug reports show me what to avoid. When another plugin already holds some of your choices, Weavero imports them only when you ask. Weavero's test suite also runs with several other plugins installed, so that they keep working together.

## Help make it work for your field

Weavero's rules for reading reference lists, matching references and finding a document's outline were developed and tested mostly on my own library: papers in fluid mechanics and physics, from publishers such as AIP, APS, Cambridge, Elsevier, IOP and RSC, plus a smaller set of open-access papers from other fields. Other fields print their references, citations and headings in other ways. If a paper's references or citations misbehave, please tell me in [this discussion](https://github.com/mjthoraval/Weavero/discussions/75); for an outline, in [this one](https://github.com/mjthoraval/Weavero/discussions/73). Each such paper helps make Weavero work for everyone.

## Credits

Weavero is built on the work of Zotero's developers: the reader and its citation popup, the structure data Zotero builds for PDFs, its full-text index, its note editor and its icons. Weavero uses the same license as Zotero, AGPL-3.0. The credits and licenses of the code and ideas Weavero reuses are in [THIRD-PARTY-NOTICES.md](https://github.com/mjthoraval/Weavero/blob/main/THIRD-PARTY-NOTICES.md).
