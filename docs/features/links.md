---
layout: default
title: "Links and relations"
description: "Clickable links in annotation comments and notes, zotero:// links, Backlinks and Item Links, related items."
---

# Links and relations

Link a note or an annotation to any item, page or passage, and follow the link back: links in your comments and notes become clickable, every link to an item is listed on that item (*Backlinks*), and every link written in an item is listed on it (*Item Links*). The text you wrote is never changed.

<div class="shots"><figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/3a-reading-note-dark.png"><img src="../screenshots/readme/3a-reading-note.png" width="240" alt="A note with clickable links to an annotation and to a paper"></picture></figure><figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/3-links-backlinks-dark.png"><img src="../screenshots/readme/3-links-backlinks.png" width="274" alt="The linked paper's Connections section with Backlinks alone: the annotation comment and the note that link to it"></picture></figure></div>

## Clickable links in comments and notes

Links become clickable in annotation comments across the items tree, the right item pane, the reader sidebar, the in-PDF popup, the link badges over annotation icons, and in notes. Each surface has its own switch. Out of the box `https://`, `http://` and `zotero://` are recognized; seventeen more schemes (`mailto:`, `obsidian://`, `vscode://`, `slack://`, `notion://`, …) can be turned on one by one.

A web address in a note can stay ordinary text: right-click it, *Keep as Plain Text* ([Notes](notes.md#web-addresses-you-do-not-want-as-links)).

### Two display modes

- **Inline**: URLs, markdown and app links render directly in the comment; an icon opens a popup with the full formatted view when the row is clipped.
- **Icon & Popup**: comments stay plain text; an icon next to each annotation opens the popup. URLs, markdown and app links each have their own switch.

### Colors, markdown and app links

- **Three colors**, so each kind of link reads at a glance: blue for `http(s)`, orange for `zotero://`, purple for app-scheme links.
- **Inline markdown**: `**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `[label](url)`.
- **Opening an app without the question** (off by default): skips Firefox's *"Allow this site to open the … link?"* prompt.
- **Copy Link** in the right-click menu of any rendered URL.

<div align="center"><img src="../screenshots/08-annotation-links.png" width="480" alt="Reader sidebar with annotation comments containing clickable links, beside the PDF page with in-document annotation badges"></div>

### Copy Zotero links

The right-click menus copy standard `zotero://open` / `zotero://select` links: they work without Weavero and from other apps.

- *Items list*: **Copy As → zotero://select Link** (`zotero://select/.../items/<key>`; with several items selected, one link that selects them all). **zotero://select Links (Separate Links per Item)** copies one link per line instead.
- *Collections tree*: **Copy Collection Link** / **Copy Saved Search Link**; with several selected, one link per line.
- *Reader (right-click on the page)*: **Copy Link to This Page** in a PDF (`zotero://open/.../items/<key>?page=N`, N being the page you clicked, even in spread or continuous-scroll layouts), or **Copy Link to This Location** in an EPUB or web snapshot (`?cfi=…` / `?sel=…` for the element under the pointer). With text selected it becomes **Copy Link to Selected Text**: in an EPUB or a snapshot, a `?cfi=` / `?sel=` link to the exact passage; in a PDF, a link that opens the page and, with Weavero, goes to the words and highlights them. In a PDF, with no text selected, **Copy Link to This Position** also keeps the exact point you clicked; without Weavero, that link opens the page.

### The links Weavero opens

Weavero's `zotero://` handler also opens `…/collections/<key>` and `…/searches/<key>` paths (group libraries too), `?cfi=` / `?sel=` locations, and `…/items?itemKey=K1,K2` (several items selected at once). Followed from a note, it switches to the library tab. A link to a collection in a note shows a card on hover: its library, parent collections and item count.

## Interlinked navigation

<kbd>Ctrl/Cmd</kbd>+click or <kbd>Shift</kbd>+click an *internal* link to follow it without losing your place. Internal links include PDF cross-references and citations, EPUB section links, and web-snapshot `#fragment` links (external `http(s)` links are left alone). In Reading Mode only the figures, tables, equations and sections that Weavero found itself answer to these keys; the other links there open as with a plain click.

- **<kbd>Ctrl/Cmd</kbd>+click → split view**: opens (or reuses) a split and sends the target to the *other* side, so the side you clicked from stays put; a Ctrl+click back from the second side drives the first. The split's orientation (side by side or stacked) is a setting.
- **<kbd>Shift</kbd>+click → a second window**: opens (or reuses) a second reader window of the same document and sends the target there; the two windows stay coupled both ways, handy across monitors.
- The target is highlighted **in place** (no scroll to the top, no flash); a page reference with no text region gets a brief red locator dot instead.

### Link previews

Rest the pointer on a citation and Zotero shows a picture of the reference page. Weavero marks every line of the cited entry there with a light blue tint, where Zotero boxes only its first line in dark red, and the DOIs and web links in the picture are clickable. A link to a figure, a table or an equation that Weavero found shows it whole ([Figures, tables and equations](figures.md#in-the-text)). Any other link to a bare point on the page keeps Zotero's dot.

The words in the picture act as on the page. Citations and the names of figures, tables and equations have their colors. Rest the pointer on one, or on a link to a section, and its own card or preview opens over the first, beside the words, and the words in that one act too, up to six popups one over the other; <kbd>Esc</kbd> closes the last one first. A click goes where it goes on the page, with the same modifiers, and closes them all. On Zotero 10, whose PDF viewer cannot color letters, citations keep the PDF's color, as they do on its pages. A page not opened yet may show its citations in the PDF's color the first time.

*Settings → Weavero → Links and Files → Link Navigation and Previews*.

Built on Zotero's own reader ([`zotero/reader`](https://github.com/zotero/reader), AGPL-3.0); it implements an idea first raised in [this 2022 forum request](https://forums.zotero.org/discussion/100095) for interconnected split views and reader windows.

## Where a link opens

One meaning for each modifier, wherever Weavero opens something: `zotero://` links in annotation comments (items list, item pane, reader sidebar, popups) and in notes, link chips, the *Backlinks*, *Item Links* and *Related* rows and their count popups, the relations popup, bookmarks, internal links in a document, and the items list. ⌘ replaces Ctrl on macOS.

| | Click / <kbd>Enter</kbd> | <kbd>Ctrl</kbd>+click / <kbd>Ctrl</kbd>+<kbd>Enter</kbd> | <kbd>Shift</kbd>+click / <kbd>Shift</kbd>+<kbd>Enter</kbd> | Middle-click |
|---|---|---|---|---|
| **From a tab in a split view** | opens it (a tab, or a window when Zotero's *Open PDFs in a new window* is on) | **beside**: in the split's other side; the tab that was there stays open | a new window | a new tab in the background: nothing on screen changes (a note opens in front: Zotero's note opener has no background mode) |
| **With a tab locked on one side** (*Lock Tab*) | opens it; its tab shows beside the locked tab | **beside**: next to the locked tab (from either side); the locked tab stays | a new window | a new tab in the background |
| **Alone** | opens it | **beside**: a new split view of this tab and the target | a new window | a new tab in the background |
| **A link inside the same PDF, EPUB or snapshot** | jumps there | the document's second view (Zotero's split of one file) | a coupled second reader window | the document at that place, in a background tab |

- **Rows in lists keep their selection clicks**: in the items list (and the reader's Bookmarks tab for the document, and the Outline) <kbd>Ctrl</kbd>+click and <kbd>Shift</kbd>+click select rows as before; use <kbd>Ctrl</kbd>+<kbd>Enter</kbd> (<kbd>⌘</kbd>+<kbd>Return</kbd>) there to open the selected item beside.
- Zotero's own <kbd>Enter</kbd>, <kbd>Shift</kbd>+<kbd>Enter</kbd> and double-click are unchanged, except for a note: <kbd>Shift</kbd>+<kbd>Enter</kbd> or Shift+double-click opens it the other way from *Settings → General → Open notes in new windows instead of tabs*, as Shift does for a PDF (Zotero opens a note window either way; [forum 128815](https://forums.zotero.org/discussion/128815)).
- A middle click on a note opens it in front: Zotero's note opener has no background mode.
- In a note, a click opens a link and <kbd>Ctrl</kbd>+click opens it beside. A web or app link opens in its browser or app whatever the modifier. Alt keeps its own meanings. On macOS, Control+click is the context menu.

## Related items

Features built around Zotero's related-items relations (`dc:relation`) and its linked items.

- **Add Related…** in the items list's right-click menu: opens Zotero's select-items dialog and links the chosen items as related (several annotations at once too).
- **A chain badge** on annotation rows that have related items; click it for a popup listing the relations.
- **Open Related Item** in the reader's annotation right-click menu (Open in Reader / In New Window, for each related item).
- **A Related column** in the items list (an icon column): the number of related items of each row.
- **The Related hover card**: rest on (or Tab to) a Related row (Zotero's own, a widened part's, a count popup's) for a card showing both ends of the relation, each with its lineage (paper › file › annotation, with the annotation's text and comment), so you can tell which paper an annotation, a file or a note belongs to. A paper (or file) both ends share is drawn once, at the card's top; the same in the Item Links and Backlinks cards.

### A book and its chapters

The *Related* section can say how two items are related: **Part of** (the book a chapter belongs to), **Contains** (a book's chapters, in reading order) and **Related** (everything else). Weavero recognizes a chapter and its book by itself once they are related; right-click a row for *Set Type*, or an item for *Add Relation*. Details: [Typed relations](../relations.md).

### Linked-libraries highlight

When an item is copied across libraries (linked items), the row of the displayed item's library gets an accent background in the item pane's *Libraries and Collections* section.

<div align="center"><img src="../screenshots/07-libraries-highlight.png" width="320" alt="Libraries and Collections section with the active library highlighted"></div>

## Backlinks

*Backlinks*, in the item pane, lists what points at the selected item from elsewhere: annotation comments and notes carrying a `zotero://` link to it, and notes where Zotero itself cites it (*Citation p. 7*) or quotes one of its annotations (*Quoted annotation p. 12*), each marked with its label. It also shows in a reader tab's context pane (for the paper) and in a note tab's (for the note).

*Backlinks* and [*Item Links*](#item-links) are two lines of the [Connections section](extras.md#item-pane): each has its count and a few rows, and *Show All* opens the whole list, described here. If you chose four sections in Settings, each of the two has a section of its own, grayed when there is nothing to list, as Zotero's own are.

### What a row shows

The item's own come first (like the Related section). Each row is the note or annotation that links it, shown as the Related section shows an item (its icon and title, a link in it clickable and in its color), with a citation's page or a page of a file after it (*p. 7*). Each group comes under a heading drawn as the Tags and Related sections draw theirs (*This item*, then each attachment, annotation or note, with its icon and its count), even when the item's own rows are all there is, each row starting with an arrow pointing up to it, in the Zotero links' color for a Zotero link. The sources follow the papers they come from, sorted by title.

Rest the pointer on a row, or move to it with the keyboard, for a card with the whole paragraph around the link. The rows themselves stay compact in the item pane; the count popups group them under the paper and the note or annotation, on a guide line like the collections pane's, and show two lines of it on each row.

### Links to the item's parts

Links aimed at its attachments, notes and annotations are counted beside the header's title (its attachments, notes and annotations apart, each by its icon) and listed after the item's own, part by part, as those counts filter them (see [What a section lists](#what-a-section-lists)), each naming on its second line the part it lands on.

Those counts also sit on the parts themselves: a file's row in the *Attachments* section shows how many links point at the file or its annotations, next to Zotero's annotation count; and in the reader, an annotation's card and its popup in the PDF carry a Links button (what its comment links) and a Backlinks button (what links it) next to *Related*. Click any of them for the list, laid out as an item's under a "This item" heading.

### Opening a row

Click a row (or press Enter) to open the note in a tab at that spot or the file at that annotation; Ctrl/Cmd+click or Ctrl/Cmd+Enter opens it beside, Shift+click or Shift+Enter in a new window, a middle click in a tab in the background (see [Where a link opens](#where-a-link-opens)). The arrow keys move between rows; right-click for *Show in Library*, *Copy Link* and *Add as Related*.

### Quotes, citations and internal links

Nothing is stored: the index is rebuilt from the notes at each start and follows every edit.

- A quote followed by Zotero's citation of its paper (what *Add Note from Annotations*, or a highlight dragged from the reader into a note, writes) is one reference, listed under the annotation it quotes, with the citation's page; a quote whose citation was hidden, or a citation on its own, counts alone.
- A reference between two parts of the same item is an **internal link**: a note's citations of its own paper, a `zotero://` link from a note to its own paper or a page of its PDF, an annotation linking another annotation of its file, a link copied into a note with a dragged annotation's comment. It counts like any other, in place; the header shows, by the links icon with a U-turn, how many of its count are internal (in the count popups each such row carries that icon too); click that count to show only them, Alt+click to hide them. A link from a note or an annotation to itself counts too, as an internal link.
- Each reference as written is its own row: a note that links a paper twice, or two pages of its PDF, gives two rows, each with its own words and page, and a click opens the note at that one.

## Item Links

The mirror of Backlinks: *Item Links*, right above *Backlinks* in the item pane, lists where the selected item links out.

For a paper, it lists the references written in its notes and in its PDF's annotation comments (the header counts both beside its title, by their icons, and filters by them: see [What a section lists](#what-a-section-lists)): *Zotero links* (`zotero://` addresses) and *note citations* (the citations and annotations Zotero's note editor adds to a note). The hover card names each with what it does (*Zotero link — Open at page 1*, *Note citation — p. 7*, *Note citation — annotation p. 4*). For a note or an annotation, every row is written in it: its rows come under *This item*.

### How the rows are laid out

They come notes first, then annotations in reading order, in the order they are written, under a heading for the note or annotation that carries them (drawn as the Tags and Related sections draw theirs, with its count). Each link has its own line after an arrow pointing down to the item it points at (a paper, a file, an annotation, a note), each line showing its item as the Related section does (its icon and title, a link in it clickable and in its color), with a citation's page, a page of a file, or a note link's line or section after it (*p. 7*, *line 3*). A Zotero link's arrow is drawn in the Zotero links' color, a note citation's in gray.

The count popups group the rows under the note or annotation that carries them, on a guide line like the collections pane's. Each popup row names the item it points at, with *→ PDF p. 5* or *→ annotation p. 4* when it points inside that item, and a row aimed at an annotation also shows that annotation's highlighted text, one line with a bar in its color.

### The hover card

The card, on hover or keyboard focus, shows the words around the reference and describes the target (a paper's authors and year, an annotation's color, text and comment, a note's first lines). The same card opens where the reference is written: rest the pointer on a `zotero://` link, a citation or a quote in a note's editor, or on a `zotero://` link in an annotation comment in the reader's sidebar or in the items list.

### Opening a row

Click a row (or press Enter) to follow it (a note opens in a tab); Ctrl/Cmd+click or Ctrl/Cmd+Enter opens it beside, Shift+click or Shift+Enter in a new window, a middle click in a tab in the background (see [Where a link opens](#where-a-link-opens)). Right-click for *Show in Library*, *Copy Link*, *Show in Source* and *Add as Related*. A quote and the citation after it are one reference, and references between two parts of the same item, a note's citations of its own paper included, count as internal links (see [Backlinks](#quotes-citations-and-internal-links)).

### Broken links

A link whose item is gone, or whose group library is not in this profile, is not counted. The header counts them apart, at the end of its line, by the links icon with an × in red, and each is listed grayed in its place, with the reason; click that count to see only them, Alt+click to hide them (they show in a new window). A broken link comes back on its own when such an item lands.

Only references to Zotero items count: a web URL is the *Has External Link* filter's business; the *Has Item Links* filter finds the items whose Item Links column would show a number. Every Item Link is the same entry its target's Backlinks list.

## What a section lists

The item pane's *Tags* and *Related* sections, and the whole lists of *Item Links* and *Backlinks*, count, beside their title, the item's own entries (by the item's type icon) and what its attachments, notes and annotations have, each by Zotero's icon for it (a paperclip, a note, the annotations' icon; hover one for what it counts), a level with none left out; *Item Links* counts by where a link is written (its notes, its annotations). These add up to the title, which counts the whole item's.

At the other end of the title's line, *Item Links* and *Backlinks* count what does not add up to it: the Zotero links (the links icon with a Z) and the note citations (the links icon with a closing quote mark) when both are there, the internal links (the links icon with a U-turn), and in *Item Links* the broken links (the links icon with an ×).

These counts filter the section as the items list's filter does: click one to show only those (two clicked: either), Alt+click to hide them, a click on either again to clear. A filter stays while you move between items, in each main window; a new window, and every window after a restart, starts from the defaults: *Tags* and *Related* show the item's own only, *Item Links* and *Backlinks* everything (*Backlinks* the item's own only when you chose four sections). *Reset Filters to Default*, in the right-click menu of the sections' headers (*Connections* for *Item Links* and *Backlinks*), goes back to them; in *Connections* it also resets the buttons at the top and the choices of the Overview.

*Tags* and *Related* keep Zotero's own list at the top, editable as ever, under a "This item" heading while parts are listed, and add under it one heading per attachment, annotation and note that has any, with its tags or related items hung under it on a guide line (as in the count popups); filtered out, Zotero's own list is set aside. Click a heading, or one of its tags, to go to that attachment, note or annotation (an annotation opens in the reader); click a related item to open it, as in the Related section.

*Settings → Weavero → Literature → References → Count and list the children's tags and related items in the Tags and Related sections* turns these counts and lists off, and the two sections are then as Zotero draws them; *Item Links* and *Backlinks* each have their own switch (*Links and Files → Related Items and Item Links*), which also covers their hover cards.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### Clickable Links {#settings-links}

- **Display Mode**: How links and markdown appear in comments and notes — **Inline** renders fully; **Icon & popup** keeps text plain and opens a popup (lighter).
- **Markdown in comments**: Markdown: ****bold****, **italic**, ~~strike~~, ``code``, `[label](url)`. App-link schemes are picked just below.
- **App Link Schemes**: Which schemes Weavero recognizes as app links in comments and notes. Active only when **App links** is on above.
- **Open without confirmation dialog**: Skip Firefox’s “Allow this site to open the … link?” prompt for the enabled schemes, for the links of your own library. A link from a group library, or from a place Weavero can’t trace to a library, asks once, with its whole address; once opened, it opens without a question.
- **Allow links to files on other computers (network shares)**: Each link asks once before it opens; Weavero remembers the links you open. Turning this off forgets them.

### Link Navigation and Previews {#settings-linknav}

- **Icons over annotations in the Document view**: Link / related-item badges drawn on the page over annotations that have a link or related items. Uncheck to keep the document free of overlays.
- **Internal-Link Navigation**: **Ctrl/Cmd+click** an internal link (figure, equation, citation) to send its target to a split pane; **Shift+click** sends it to a separate window. When no split is open yet, create a:
- **Mark the whole reference in link previews**: When the pointer rests on a citation, the preview of the reference list marks every line of the cited entry with a light blue tint, in place of Zotero’s dark box on its first line. Off: Zotero’s preview as it is. Default on.

### Copy Links {#settings-copylinks}

- **Copy Links**: Right-click items that copy `zotero://` deep links to the clipboard.
- **“Copy zotero://select Link” / “Copy zotero://open Link” in the item menus**: Copies a `zotero://select/…` link that navigates to the item.

### Related Items and Item Links {#settings-related}

- **“Add Related…” in the items-list menu**: Opens the select-items dialog and links the chosen items as related peers (multi-annotation aware).
- **Chain badge on annotation rows with related items**: In the items list, a chain icon next to annotations that have related items; click it for the list.
- **“Backlinks” in the item pane**: What links here: the annotation comments and notes that carry a Zotero link (zotero://) or a note citation of the selected item, grouped by their item, with the text around the link. Also in the reader’s and note tabs’ context pane, and the “Has Backlinks” filter.
- **“Item Links” in the item pane**: Where the selected item links out: the Zotero links (zotero://) and note citations (the citations and annotations Zotero’s note editor adds to a note) written in its notes and annotation comments, grouped by the note or annotation that carries them, with the text around each. A link whose item is gone, or whose group library is not in this profile, is listed grayed and not counted. Also in the reader’s and note tabs’ context pane, and the card shown when the pointer rests on a Zotero link or a note citation in a note, an annotation comment or the items list.
- **“Open Related Item” submenu in the reader**: Open in Reader / In New Window entries for each related item, in the annotation context menu.
- **Tint linked-libraries rows in the item pane**: Highlights the displayed item’s library row in the Libraries and Collections section.
