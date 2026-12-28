---
layout: default
title: "Weavero — a Zotero plugin for clickable annotation links, filters, bookmarks, and tabs"
description: "Connect your whole Zotero library for easier navigation in your research: follow a paper to its references and to the works that cite it, open cited papers from the citations in your PDFs, link notes and annotations to any item or page, and find your way with filters, bookmarks, outlines, tab groups and windows."
---

[![Zotero Plugins grade](https://zoteroplugins.org/badge/weavero.svg)](https://zoteroplugins.org/p/weavero)
[![Tested on](https://img.shields.io/badge/Tested-Zotero%2011%20%C2%B7%2010.0.10%2B-blue?logo=zotero&logoColor=red)](https://www.zotero.org/support/dev/zotero_11_for_developers/)
[![CI](https://img.shields.io/github/actions/workflow/status/mjthoraval/Weavero/test.yml?branch=main&label=CI&logo=github)](https://github.com/mjthoraval/Weavero/actions/workflows/test.yml)

[![Latest release](https://img.shields.io/github/v/release/mjthoraval/Weavero?label=Release&color=blue)](https://github.com/mjthoraval/Weavero/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/mjthoraval/Weavero/latest/total?color=brightgreen)](https://github.com/mjthoraval/Weavero/releases)
[![License](https://img.shields.io/github/license/mjthoraval/Weavero?label=License&color=lightgrey)](https://github.com/mjthoraval/Weavero/blob/main/LICENSE)

Connect your whole Zotero library for easier navigation in your research: follow a paper to its references and to the works that cite it, open cited papers from the citations in your PDFs, link notes and annotations to any item or page, and find your way with filters, bookmarks, outlines, tab groups and windows. A plugin for Zotero 10 and 11; most features can be turned off in Settings.

**Install:** download `weavero.xpi` from the [latest release](https://github.com/mjthoraval/Weavero/releases/latest), then in Zotero: *Tools → Plugins → ⚙ → Install Plugin From File…*.

Your PDFs are never modified; bookmarks stay on this computer (back up your Zotero data folder). Something wrong? [How to report it](https://mjthoraval.github.io/Weavero/reporting), with or without AI. An idea? Share it in [Ideas](https://github.com/mjthoraval/Weavero/discussions/categories/ideas).

Why Weavero works the way it does: [Weavero's philosophy](https://mjthoraval.github.io/Weavero/philosophy).

## References and citations

In a PDF, every entry of the paper's reference list gets a mark: a green dot for a reference you have with its PDF, a blue dot for one without, a gray ring for one you do not have; a click on a ring opens the reference, with buttons to add the paper to your library or find it online. Zotero's citation popup carries the same marks and opens the references you have in a new tab, beside the paper or in a new window. In the item pane, one **Connections** section has both directions: **References**, everything the paper cites, with where each one is cited in the text, and **Citing Papers**, the papers that cite it, those in your libraries and those only OpenAlex knows, in one list. [More](https://mjthoraval.github.io/Weavero/features/references)

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme/8-references-in-pdf-dark.png"><img src="screenshots/readme/8-references-in-pdf.png" width="729" alt="A paper's reference list in Zotero's reader: a green or blue dot beside each reference in the library, a gray ring beside the others, and one ring's card with Open in Browser"></picture>

<div class="shots"><figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme/1-citation-popup-dark.png"><img src="screenshots/readme/1-citation-popup.png" width="722" alt="A PDF in Zotero's reader: the citation popup over an in-text citation, with the cited works marked and a card for one of them"></picture></figure><figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme/2-references-cited-by-crop-dark.png"><img src="screenshots/readme/2-references-cited-by-crop.png" width="271" alt="The item pane's Connections section for one paper: the years of its references and citing papers, then the first papers of each list"></picture></figure></div>

## Links between notes, annotations and items

Links in annotation comments and notes are clickable. Right-click to copy a `zotero://` link to an item, a collection or a page of a PDF; links made this way work without Weavero. **Item Links** and **Backlinks**, in the item pane's **Connections** section, show what an item links to and what links to it. [More](https://mjthoraval.github.io/Weavero/features/links)

<div class="shots"><figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme/3a-reading-note-dark.png"><img src="screenshots/readme/3a-reading-note.png" width="240" alt="A note with clickable links to an annotation and to a paper"></picture></figure><figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme/3-links-backlinks-dark.png"><img src="screenshots/readme/3-links-backlinks.png" width="274" alt="The linked paper's Connections section with Backlinks alone: the annotation comment and the note that link to it"></picture></figure></div>

## Filters

A funnel next to the search box filters the items list by annotation color, item and file type, tag, author, collection, *Has DOI* and more: click to include, Alt+click to exclude. Another funnel in the reader filters a document's annotations. [More](https://mjthoraval.github.io/Weavero/features/filters)

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme/4-items-filter-dark.png"><img src="screenshots/readme/4-items-filter.png" width="677" alt="The items list's filter popup, with active filters shown as chips above the list"></picture>

## Bookmarks and outlines

The **Bookmarks Toolbar** at the top of the collections pane jumps to My Library, your group libraries and feeds, and holds the bookmarks you pin to it. In the reader, a Bookmarks tab keeps places in the document, and the Outline tab can be edited and marks the section you are reading. More: [bookmarks](https://mjthoraval.github.io/Weavero/features/bookmarks), [outline](https://mjthoraval.github.io/Weavero/features/outline)

<div class="shots"><figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme/5-bookmarks-toolbar-dark.png"><img src="screenshots/readme/5-bookmarks-toolbar.png" width="344" alt="The Bookmarks Toolbar and its Bookmarks dropdown at the top of the collections pane"></picture></figure><figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme/6-reader-outline-crop-dark.png"><img src="screenshots/readme/6-reader-outline-crop.png" width="240" alt="The reader's Outline tab beside a PDF, the section being read marked"></picture></figure></div>

## Tabs and windows

Pinned tabs, named and colored tab groups, **Split View** (two tabs side by side; **Lock Tab** keeps one on its side), tab sessions, and reader windows with tabs of their own. A PDF moves to another window without reloading. *List all tabs* finds a tab by title, author, year or tag, and reopens the windows and groups you closed. [More](https://mjthoraval.github.io/Weavero/features/tabs-and-windows)

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme/7-tabs-split-view-dark.png"><img src="screenshots/readme/7-tabs-split-view.png" width="880" alt="Zotero's main window with pinned tabs, a tab group and two PDFs in a split view"></picture>

## And more

- **[Feeds](https://mjthoraval.github.io/Weavero/features/feeds)**: a Relevance column and sort, with why each item is relevant, and an In Your Libraries column.
- **[Researchers](https://mjthoraval.github.io/Weavero/features/researchers)**: records of the researchers you follow, from ORCID, OpenAlex and other sources, with their academic family tree; **Citing My Work** lists the papers in your libraries that cite yours.
- **[Notes](https://mjthoraval.github.io/Weavero/features/notes)**: an outline beside a note, fold arrows on headings and lists, links to a heading.
- **[Default attachment](https://mjthoraval.github.io/Weavero/features/default-attachment)**: choose what a double-click on an item opens; stored as a tag, so it syncs.
- **Languages**: English, French, German, Spanish, Italian and Simplified Chinese.

Every feature in detail: [Weavero documentation](https://mjthoraval.github.io/Weavero/features/). What changed in each version: [release notes](https://github.com/mjthoraval/Weavero/releases).

## Support Weavero

Weavero is free and open source. If it saves you time, you can support it: [Sponsor on GitHub](https://github.com/sponsors/mjthoraval) (one-time or monthly) or [Buy me a coffee on Ko-fi](https://ko-fi.com/mjthoraval) (a one-off tip, no account needed). Contributions go mostly toward the AI coding assistants used to build and maintain Weavero, plus testing and keeping pace with new Zotero releases. Thank you.

## Contribute

Contributions go through [Issues](https://github.com/mjthoraval/Weavero/issues) and [Discussions](https://github.com/mjthoraval/Weavero/discussions) for now:

- **Bugs**: [open an issue](https://github.com/mjthoraval/Weavero/issues/new/choose) and pick the form that fits. [How to report a problem](https://mjthoraval.github.io/Weavero/reporting) has a short path without AI, a prompt for AI chats, and a path for Claude Code and Codex users. Beta testers: *Settings → Weavero → Updates → Report a Beta Problem on GitHub* fills in your versions.
- **Ideas**: look through [Ideas](https://github.com/mjthoraval/Weavero/discussions/categories/ideas) first. If yours is there, vote for it. If not, [post it](https://github.com/mjthoraval/Weavero/discussions/new?category=ideas), one idea per discussion.
- **Questions**: ask in [Q&A](https://github.com/mjthoraval/Weavero/discussions/categories/q-a).
- **Code**: start with an issue for a fix, or with an idea for something new, and offer your branch or failing test there. Please open a pull request only once we have agreed on it.
- **Translations** are machine-assisted: corrections by native speakers are welcome, in an issue.

## License

[GNU Affero General Public License v3.0](https://github.com/mjthoraval/Weavero/blob/main/LICENSE), the same license as Zotero. Third-party code and icons: [THIRD-PARTY-NOTICES.md](https://github.com/mjthoraval/Weavero/blob/main/THIRD-PARTY-NOTICES.md). The screenshots show open-access papers from PLOS under CC BY: [credits](screenshots/readme/CREDITS.md).
