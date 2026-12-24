---
layout: default
title: "Notes"
description: "An outline beside a note, fold arrows, citations after links, links to headings, addresses kept as plain text."
---

# Notes

The switches for these are in *Settings → Weavero → Reading → Notes*. They need *Links and Files → Clickable Links → Apply To → Notes: Editor*, which is on by default.

## An outline beside a note

A panel at the left of a note lists its headings and marks the section you are reading; click a heading to go there, or use the arrow keys as in the reader's outline; the magnifier in the panel's bar filters the list.

It is open in note tabs and note windows, closed in the item pane, beside a reader and in a note window opened less than 520 px wide; the *Toggle Outline* button at the left end of the note's toolbar shows or hides it, in a note without headings too. If another plugin adds its own pane at the left of note tabs, Weavero's outline takes its place; untick *Outline beside notes* to get that pane back.

## Fold arrows on headings and lists

An arrow beside a heading hides everything under it, down to the next heading of the same or a higher level; an arrow beside a list item, bulleted or numbered, hides everything under its first line (its sub-items and further paragraphs). *Fold All* and *Unfold All* at the end of the note's right-click menu do the whole note at once. Only the view changes: the note is untouched, and folds are remembered per note on this computer.

## Citations after Zotero links

Right-click a `zotero://` link in a note for *Add Citation After Link*: the link stays, and Zotero's own citation follows it (a PDF page link cites the paper at that page; a highlight or underline link adds its quote and citation, as when you drag the annotation in). *Add Citations After Links in Selection* and *Add Citations After All Links* do several at once, one Undo for all. The citations are Zotero's, so they sync and work without Weavero.

## Adding or changing a link {#edit-link}

Select some words and press <kbd>Ctrl/Cmd</kbd>+<kbd>K</kbd>, or click *Insert Link* in the note's toolbar. A small panel opens under them, with two fields: **Text**, the words, and **URL**, the address. **Apply** (or <kbd>Enter</kbd>) writes the link; **Cancel** (or <kbd>Esc</kbd>) changes nothing.

To change a link, right-click it and choose *Edit Link…*, or put the cursor in it and press <kbd>Ctrl/Cmd</kbd>+<kbd>K</kbd>. To take it off, choose *Unlink* in the same right-click menu: an empty field changes nothing.

- **The words keep their formatting.** You can correct a word in **Text**: the others stay bold or italic as they were. One *Undo* takes back the words and the address together.
- **When there is more than words**, such as a citation, an image, a quote or a second paragraph, **Text** is shown but you cannot type in it, and its tooltip says why. **Apply** then adds the link and leaves the rest of the note as it is. A single image can have a link too.
- For a link of a kind you switched off (*Settings → Weavero → Links and Files → Clickable Links → Show*), Zotero's own link box opens instead.

## Links to notes and headings

Right-click a heading for *Copy zotero://select Link to Heading* (selects the note and goes to the heading; without Weavero it still selects the note) or *Copy zotero://note Link to Heading* (opens the note in a tab and lights the heading up). *Copy As → zotero://note Link* on a note writes a `zotero://note/…` link, the form other note plugins already use, so it opens with them too. The first link to a heading adds a small id to it, saved with the note and synced.

## Web addresses you do not want as links

Weavero shows the web addresses you typed in a note as links. You can keep the ones you choose as ordinary text, and leave the others clickable.

- **One address**: right-click it and choose **Keep as Plain Text**. **Make Clickable**, in the same place, brings the link back.
- **Several at once**, such as a list of references: select the text, right-click it and choose **Keep Addresses in Selection as Plain Text**. The number after it says how many different addresses there are. **Make Addresses in Selection Clickable** does the opposite.
- **A link you take off**: when the words of a link are the address itself, *Unlink* leaves the address as plain text. This works with Weavero's *Unlink* and with the one of Zotero's own link box.
- **Every address, everywhere**: untick *URLs* in *Settings → Weavero → Links and Files → Clickable Links → Show*. The addresses in your annotation comments are then plain text too.

Good to know:

- A choice covers every copy of that address in this note. In another note, the same address stays a link until you choose there too.
- Only what you see changes: the note's text stays as you wrote it. A real link, one with an address behind its words, stays a link.
- Your choices are kept on this computer and do not sync. On your other computers, and for the people you share the note with, Weavero shows the address as a link.
- An address you unlinked before Weavero 1.4.0, on another computer or while Weavero was off is shown as a link again. Right-click it once to keep it as plain text.
- It works the same in the notes you write about a [researcher](researchers.md), and for `zotero://` and app addresses. In annotation comments there is no such choice.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### Notes {#settings-notes}

- **Outline beside notes**: A panel listing the note’s headings to the left of the note, with the section you are reading marked. Click a heading to go there; right-click it to copy a link to it. Open by default in note tabs and windows, folded away in the item pane and beside a reader — the sidebar button at the left end of the note’s toolbar shows or hides it. When another plugin adds a left pane to note tabs, this outline takes its place; uncheck this to get that pane back.
- **Fold arrows on note headings and lists**: An arrow in the margin before each heading hides everything under it, down to the next heading of the same or a higher level. An arrow before a list item, bulleted or numbered, hides everything under its first line: its sub-items and further paragraphs. *Fold All* and *Unfold All* at the end of the note’s right-click menu do the whole note at once. Only the view changes — the note itself is untouched, and anyone without Weavero sees the whole note. Folds are remembered per note on this computer. Both options need *Links and Files → Clickable Links → Apply To → Notes: Editor*.
- **Citations after Zotero links in notes**: Right-click a `zotero://` link in a note for *Add Citation After Link*: the link stays, and Zotero’s own citation of the item follows it. A link to a PDF page cites the PDF’s parent item at that page (the printed page of an annotation on it, when there is one); a link to a highlight or underline adds its quote and citation, as when you drag the annotation into the note. *Add Citations After Links in Selection* and *Add Citations After All Links* do several at once; one Undo takes them all back. The citations are Zotero’s: they sync, and read the same without Weavero. Links to notes, to files without a parent item and to another library are left as they are. Needs *Links and Files → Clickable Links → Apply To → Notes: Editor*.
