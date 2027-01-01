---
layout: default
title: "Works with Weavero"
description: "Other Zotero plugins that Weavero works with: what each does beside Weavero, and the versions they were tested with."
---

# Works with Weavero

Weavero does something particular for each plugin below when both are installed. A plugin that is not here is not a problem: it only means that nothing was made or tested for it.

## The versions tested {#versions}

These four are installed beside Weavero, in the version given, and tested by a program. The last run was on 31 December 2026, with a development build of Weavero 1.4.0.

| Plugin | Version tested | Zotero 10.0.12 | Zotero 11.0.1 |
|---|---|---|---|
| [Annotation Markdown](https://github.com/qrkks/zotero-annotation-markdown) | 0.16.5 | Passed | Passed |
| [Better Notes](https://github.com/windingwind/zotero-better-notes) | 3.3.6 | Passed | Kept off by Zotero (below) |
| [Default Attachment](https://github.com/PikaPei/zotero-default-attachment) | 1.1.0 | Passed | Kept off by Zotero (below) |
| [Zotero Reading List](https://github.com/Dominic-DallOsto/zotero-reading-list) | 1.8.2 | Passed | Passed |

**On Zotero 11.0**: these versions of Better Notes and Default Attachment say that they are made for Zotero 10 at most. Zotero 11.0 therefore keeps them turned off, and they could not be tested there. Better Notes has a newer version, not yet tested with Weavero.

A beta of Zotero does not apply that limit: on 11.0-beta.13, on 27 December 2026, both passed, but for one check. Better Notes writes a few messages to Zotero's error list there when a note opens in a tab, with or without Weavero. What Weavero does with Better Notes passed.

## Annotation Markdown

Both plugins draw the comments of your annotations. In the reader's sidebar, Weavero leaves the drawing to Annotation Markdown, and gives its links Weavero's colors. A click on a Zotero link there opens it the way Weavero does. The popup of an annotation in the page, which Annotation Markdown leaves alone at first, is drawn by Weavero. In detail: [Weavero and Annotation Markdown](../compatibility.md#plugin-interoperability--annotation-markdown-am).

## Better Notes

- **The outline**: in a note tab, Weavero's [note outline](notes.md) takes the place of Better Notes' left pane. Turn Weavero's note outline off in Settings, and Better Notes' pane comes back.
- **Links to a note**: `zotero://note/…` links open with either plugin.
- **Editing**: notes with Better Notes' to-do lists are saved as usual, with Weavero's clickable links and fold arrows shown in them.

## Default Attachment

It chooses which file an item opens, as Weavero's [Default attachment](default-attachment.md) does. Weavero asks once whether to take its choices over, leave them, or let it do the job alone, and never writes to its data. See [Coming from Default Attachment](default-attachment.md#coming-from-default-attachment-pikapei).

## Zotero Reading List

It gives each item a read status (*To Read*, *In Progress*, *Read*…). While it is running, the [items-list filter](filters.md) has a **Read Status** row, with the statuses and the icons you chose in that plugin: click one to see its items, Alt+click to hide them. Weavero only reads the status.

## Made for, not in these tests {#not-tested}

Weavero has something for these two as well, but no test runs with the plugins themselves:

- **Better BibTeX**: while it is running, **Copy As** has its BibTeX and BibLaTeX formats.
- **Zoplicate**: Weavero's [Not Duplicates](extras.md#items-list-and-duplicates) can read the pairs you marked in Zoplicate from its file, and write yours in the same format.

## A problem with another plugin

Turn the other plugin off in *Tools → Plugins*, restart Zotero and look again: then you know whether it takes the two together. Say so, with both versions, when you [report the problem](../reporting.md).

Writing a plugin? Weavero has [an API for other plugins](../plugin-api.md).
