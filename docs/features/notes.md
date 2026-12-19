---
layout: default
title: "Notes"
description: "An outline beside a note, fold arrows, citations after links, links to headings."
---

# Notes

The switches for these are in *Settings → Weavero → Extras → Notes*.

## An outline beside a note

A panel at the left of a note lists its headings and marks the section you are reading; click a heading to go there, or use the arrow keys as in the reader's outline; the magnifier in the panel's bar filters the list.

It is open in note tabs and note windows, closed in the item pane and beside a reader; the *Toggle Outline* button at the left end of the note's toolbar shows or hides it, in a note without headings too. If another plugin adds its own pane at the left of note tabs, Weavero's outline takes its place; untick *Outline beside notes* to get that pane back.

## Fold arrows on headings and lists

An arrow beside a heading hides everything under it, down to the next heading of the same or a higher level; an arrow beside a list item, bulleted or numbered, hides everything under its first line (its sub-items and further paragraphs). *Fold All* and *Unfold All* at the end of the note's right-click menu do the whole note at once. Only the view changes: the note is untouched, and folds are remembered per note on this computer.

## Citations after Zotero links

Right-click a `zotero://` link in a note for *Add Citation After Link*: the link stays, and Zotero's own citation follows it (a PDF page link cites the paper at that page; a highlight or underline link adds its quote and citation, as when you drag the annotation in). *Add Citations After Links in Selection* and *Add Citations After All Links* do several at once, one Undo for all. The citations are Zotero's, so they sync and work without Weavero.

## Links to notes and headings

Right-click a heading for *Copy zotero://select Link to Heading* (selects the note and goes to the heading; without Weavero it still selects the note) or *Copy zotero://note Link to Heading* (opens the note in a tab and lights the heading up). *Copy As → zotero://note Link* on a note writes a `zotero://note/…` link, the form other note plugins already use, so it opens with them too. The first link to a heading adds a small id to it, saved with the note and synced.
