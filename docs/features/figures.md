---
layout: default
title: "Figures, tables and equations"
description: "The figures, tables and numbered equations of a PDF in the reader: in the Outline tab, on the page, in previews, and where the text names each of them."
---

# Figures, tables and equations

Weavero finds the figures, the tables and the numbered equations of a PDF, and the places where the text names them. You see them in the reader's **Outline** tab, on the page, and in the preview of a link.

**What it needs**: Zotero's [structure data](outline.md#zoteros-structure-data), which Zotero builds when a PDF is opened. It is for PDFs, not for EPUBs or web snapshots. It is best effort: a caption or a mention can be missed, and a document where nothing is found keeps its outline as it is.

Nothing is written to the PDF or to your library.

## In the Outline tab

Four tiles under the panel's header, icons with a count, choose what the list shows: **Sections**, **Figures**, **Tables** and **Equations**. Click a tile to show that kind too, click it again to leave it out. <kbd>Alt</kbd>+click hides that kind and shows all the others. With none chosen, everything shows.

The switch at the end of the header has two views, each with its own choice of tiles:

- **Text view**: the outline, with one line for each figure, table or equation of the kinds you chose, under the section it stands in. At first, *Sections* alone is chosen: the outline as before. A line folds with its section. Point at it to see the picture, click it to go there. You edit the sections as [before](outline.md#editing); the lines themselves cannot be edited.
- **Graphical view**: the pictures, cut out of the page, each with its caption, an equation with its number. At first, *Figures* alone is chosen. <kbd>Ctrl</kbd>+scroll (<kbd>⌘</kbd>+scroll on a Mac) makes the pictures larger or smaller. A long caption is cut after two lines: *Show More* gives the rest.

In the graphical view, when a caption says that the figure comes from another paper ("Adapted from…") and Weavero recognizes that paper, a line under the caption names it with a link: to the paper when Weavero is sure that you have it, else to its entry in the reference list.

The view, the tiles and the size are kept, the same for all PDFs.

## Where the text names it {#mentions}

In the graphical view, a column beside the picture (under it when the panel is narrow), **Mentions**, lists the places where the text names it, by their page. Point at one to see the place, click to go there. The right-click menu, in both views, has the same places with their sentences (*Mentions Found in the Text*) and, for a figure or a table, *Copy Caption*.

On the page, a small mark stands before the caption of each figure and table that the text names, and after the number of each equation. Point at it for the pages; click it for the list of places. When you came there by clicking its name in the text, that place stands out in the list (↩), so you can go back to it.

## In the text {#in-the-text}

The words that name a figure, a table or an equation ("Fig. 4", "Table 2", "(2.3)") have a color, one for each kind, matching the tiles. Where they are a link:

- **Point at them** to see the whole figure or table with its caption, or the equation, enlarged. This is Zotero's own preview, with Weavero's picture in it.
- **Click them** to go there: the target stands a quarter down the view, or higher when a figure needs the room to show whole, as from the outline.

Many of these words are already links, from the PDF or from Zotero. On Zotero 11, Weavero adds missing ones, such as a bare "(2.3)". On Zotero 10 such words have their color, but pointing at them or clicking them does nothing in the page: use Reading Mode, where they work, or the equation's line in the Outline tab.

In **Reading Mode**, the marks, the colors, the previews and the clicks work on all the words found, links or not.

## Turning it off {#turning-it-off}

Open the reader's **Appearance** popup (*Aa*). Weavero's switches are in a box at its end, all on by default:

- **Marks, Links and Colors in the PDF**: the marks beside the figures, the tables, the equations and the entries of the reference list, the colors of the words, the links added on them, and the badges of annotations. The links that come with [References](references.md) stay.
- **Figure, Table and Equation Colors**: only the colors of the words that name them. The marks and the links stay.
- **Previews on Hover**: the popups that open when you point at a citation, or at a link to another place in the PDF, such as a figure or an equation. They are Zotero's, with Weavero's additions: off, none opens under the pointer.

In the Outline tab, the *Sections* tile alone is the outline without figures.
