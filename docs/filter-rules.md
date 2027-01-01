# How the Weavero filter decides what to show

The complete rule set, in plain English, with worked screenshots. Read top to bottom — each section builds on the previous one. Every section title below is a toggle — click it to collapse or expand. Use the contents list to jump.

## Contents

- [Vocabulary](#vocabulary)
- [Reading the screenshots](#reading-the-screenshots)
- [Rule 1 — Several values in one filter: any or all](#rule-1--several-values-in-one-filter-any-or-all)
- [Rule 2 — Different-category chips AND across the tree](#rule-2--different-category-chips-and-across-the-tree)
- [Rule 3 — Cross-level chips have a per-kind scope](#rule-3--cross-level-chips-have-a-per-kind-scope)
- [Rule 4 — Filter groups OR together at the top level](#rule-4--filter-groups-or-together-at-the-top-level)
- [Rule 5 — Real-match kind requirement](#rule-5--real-match-kind-requirement)
- [The quick search box](#the-quick-search-box)
- [Selection Target — what Ctrl+A picks](#selection-target--what-ctrla-picks)
- [State-level filters and small rules](#state-level-filters-and-small-rules)
- [Diagnostics: the filter trace](#diagnostics-the-filter-trace)

---

<details open>
<summary>

## Vocabulary

</summary>

Three concepts the rest of the document leans on.

### Types and positions

Every row in the items tree has one of four **types**:

- **Parent items** — regular items (papers, books, web pages): the items that can hold child attachments and notes.
- **Attachments** — file attachments (PDFs, EPUBs, images) and web-link attachments. An attachment is attachment-typed **wherever it sits** — a standalone attachment at the top level still answers the attachment chips.
- **Notes** — the one type that roams: a **standalone note** sits at the top level, an **item note** sits as a child of a regular item. The `Standalone Note` and `Item Note` tiles are the two position scopes of this type.
- **Annotations** — annotations sitting under a file attachment.

The combination rules below operate on **tree position** — top level, child (depth 1), annotation leaf — and each type maps into it: parent items at the top; attachments by what they are, wherever they sit; notes by where they sit; annotations at the leaf. One corollary worth knowing (it follows from Rule 2): a chip aimed at a position that a row's spine simply doesn't have can never be satisfied there — a standalone attachment has no parent on its spine, so adding any parent-item chip (e.g. `Has Attachment File`) excludes it, while attachment chips alone include it.

### Real match vs ancestor-keep

- A row is a **real match** (shown in white) when the filter actively picks it.
- A row is an **ancestor-keep** (shown dimmed) when it isn't itself a match but it has at least one descendant that is — Weavero keeps it visible so the tree path stays intact.

Anything that isn't either of these is hidden.

### Spine

When a chip needs to look "around" a row, it only walks the row's **spine**:

- The row itself.
- Every ancestor of the row (parent, grandparent, …, up to the root of the tree).
- Every descendant of the row (children, grandchildren, …).

Siblings — rows that share an ancestor but sit on a different branch — are **not** in the spine. The chip never sees them.

</details>

---

<details open>
<summary>

## Reading the screenshots

</summary>

Every worked example below is a screenshot of the same small set of fixtures, so you can compare how each filter reshapes the *same* tree.

- **White text** — a **real match** (the filter actively picked the row).
- **Grey text** — a dimmed **ancestor-keep** (kept only so the path down to a match stays intact).
- **Blue band** — selected (what Ctrl+A picked).
- Coloured **"A" glyphs** are annotations; the glyph colour is the annotation's highlight colour.

Most rules show two images: the **filter popup** (so you can see exactly which chips are set) and the **result** in the items tree.

**The example library**

- **WV-DEMO-B** (book) → **Smith – Test…** (PDF) → one green + one blue annotation; plus a **Snapshot** (web-link attachment).
- **Fundamental Accessibility Tests** (book) → **Ebook** (EPUB) → one green + one yellow annotation.
- **Gulliver's Travels** (book) → an **item note** + an **Ebook** (EPUB) with several annotations.
- **The influence of liquid pool temperature…** (journal article) → a **PDF** with one blue annotation. *(used only for Rule 4)*

Unfiltered, fully expanded:

![The example library, no filter](filter-rules/00-baseline.png)

</details>

---

<details open>
<summary>

## Rule 1 — Several values in one filter: any or all

</summary>

> **Any** where a row can hold only one value; **all** where it can hold many. An annotation has one colour, an item one publication — asking for *both* of two colours could never match, so several picks there are alternatives. An item can carry many tags, authors and collections — so several picks there must **all** match, as in Zotero's own tag selector.

**All of** — several picks must all match (the search box's first line of picked values, labelled *All of*; their chips read *includes all*):

- **Tag** — the row carries every picked tag (within the Tag filter's categories).
- **Author** — the item has every picked author among its creators. An annotation has one author, so it can only match a single picked name.
- **Collection** — the item is in every picked collection: the *intersection*. With Zotero's **View → Show Items from Subcollections** on, each picked collection also covers its sub-collections, as the collections pane shows them.
- **Saved Search** — the item matches every picked search.

Exclusions of these kinds sit on the same line as crossed-out pills and drop an item carrying *any* of them.

**Any of** — several picks are alternatives (one line per kind in the search box, e.g. *Any Publication*):

- **Publication** and **Added By** (the search box), **Read Status** (its own row).

For these, excluding a value clears the picked ones and vice versa: picking *JFM* already means *not Nature*, so the two directions never mix.

The icon-grid filters follow the same rule, in **four** OR groups. The filter popup tints each one as its own card so they're easy to recognize:

- **Annotation Colour** — picking several colours (e.g. yellow + red) matches an annotation of *any* of them.
- **Annotation Type** — picking several types (highlight, underline, note, …) matches an annotation of *any* of them.
- **Parent-level pair** — `Item Type` ↔ `Standalone Note`. A row passes if its item type matches OR it's a standalone note.
- **Attachment-level pair** — `Attachment File Type` ↔ `Item Note`. A row passes if its file type matches OR it's an item note.
- **Notes pair** — `Standalone Note` ↔ `Item Note` (the Notes section's grey group). The two positions are mutually exclusive, so selecting both means *either kind of note* — an AND reading would always yield zero rows.

The `Annotation Source` and `Has Comment` toggles sit beside the Annotation Type card (Source to its left, Has Comment at the row's right edge) but are **not** part of it — each is a separate filter, AND'd like any other (which is why they stay outside the tint).

**Has Edited Outline** (the table-of-contents tile with a blue dot, in the attachment section's `Has …` block) keeps attachments with an outline you edited in the reader's Outline tab (renamed entries, your own additions) — Alt+click for those without one. It answers only for *your* outlines, never for a document's own embedded or extracted outline: those can be known only by opening every file, so a tile claiming them would report "no" for anything you had not opened yet. The blue dot is the same marker the Outline tab shows beside *Edited* in its source chip.

**Item Has** (the line under the paperclip: PDF, EPUB, Snapshot, Image, Video, Other File) is a parent-item chip, not an attachment one: it asks what files the item has, where `Attachment File Type` asks what each file is. Although an item can have several kinds of file, its included kinds are alternatives, an exception to the rule above (any one is enough: *a file I can read here*, PDF or EPUB) and its excluded kinds all apply (none of them), and the two lists can be set together: `Item has PDF` + `Item has no EPUB`. An item with a PDF and a snapshot therefore passes `Attachment File Type is not PDF` (by its snapshot) but not `Item has no PDF`. Web links are not files, trashed attachments do not count, and a standalone attachment, having no parent on its spine, passes neither way.

**Standalone Attachment** (the left-bar-and-clip tile beside `Linked File` in the Attachment group) is another such AND'd restriction: it keeps only top-level, parentless attachments — Alt+click: only child attachments — and intersects with `Attachment File Type`, so `Standalone + PDF` means standalone PDFs. It is deliberately *not* an OR pair with the file types.

**Annotation Source** distinguishes annotations *embedded in the PDF* by an outside reader (click) from annotations *made in Zotero Reader* (Alt+click) — something native Advanced Search cannot express. Its attachment-level sibling, **Has Embedded Annotations** (the lock-badged tile in the Attachment group), keeps only attachments that *carry* at least one embedded annotation (Alt+click: none). It filters attachment rows only — it does not filter, reveal, or expand the annotation rows themselves (that's the Source tile's job). While it's set, `Has Annotations` counts only annotations of that source, so `Source = Made in Zotero` + `Has Annotations = Yes` finds the attachments you annotated in Zotero, and `Has Annotations = No` finds the ones you haven't touched yet even if they came with embedded annotations. One caveat: Zotero imports embedded annotations when it first *opens* a PDF — a file annotated elsewhere but never opened in Zotero has no annotation entries yet and counts as un-annotated.

**Example.** `Attachment File Type = EPUB` + `Item Note = is` — the two halves of the attachment-level pair.

![Rule 1 — filter popup](filter-rules/01-rule1-popup.png)

![Rule 1 — result](filter-rules/01-rule1-or.png)

In **Gulliver's Travels** both halves fire: the **Ebook** (EPUB) is white because the file type matches, and the **item note** is white because it's an item note — either side is enough. **Fundamental Accessibility** has only the file-type half — its **Ebook** is white. Both book parents stay **dimmed**: no chip targets the parent level (see Rule 5). **WV-DEMO-B** drops out entirely — a PDF and a Snapshot satisfy neither half.

</details>

---

<details open>
<summary>

## Rule 2 — Different-category chips AND across the tree

</summary>

> Chips from **different categories** are AND'd together. When they target **different levels**, the rows that satisfy them must sit on the queried row's **spine** — the row itself, an ancestor, or a descendant; never a sibling. When two different-category chips target the **same level**, this collapses to the obvious case: the **same row** must satisfy both.

**Example.** `Annotation Colour = green` + `Attachment File Type = PDF` — an annotation-level chip AND an attachment-level chip.

![Rule 2 — filter popup](filter-rules/02-rule2-popup.png)

![Rule 2 — result](filter-rules/02-rule2-and.png)

Only **WV-DEMO-B** survives. The **green annotation** is white — it's green *and* sits under a PDF. The **Smith PDF** is white — it's a PDF *and* has a green annotation on its spine. The **blue** annotation is dropped (not green); the **Snapshot** is dropped (not a PDF).

What's *absent* is the point: both EPUBs (Fundamental Accessibility, Gulliver's) also hold green annotations, but they're gone here. A green annotation under an EPUB has no PDF on its spine, so the two levels never both match on the same branch.

**Same-level variant.** `Annotation Colour = green` + `Annotation Type = highlight` are both annotation-level but different categories, so they AND on the **same row** — only annotations that are *green highlights* match. (Two values in the *same* category would OR instead — that's Rule 1.)

</details>

---

<details open>
<summary>

## Rule 3 — Cross-level chips have a per-kind scope

</summary>

> Some chips don't pin a kind on their own — `Has Tag`, `Has Related`, `Has External Link`, `Has Item Links`, `Has Backlinks`, the `Tag`-with-value picker, `Has Annotations`, and `Item Note` (as the structural "tree has an item note" requirement). Each has a small **"Apply to" dropdown**. Most carry the four type toggles — Parent items, Attachments, Notes, Annotations (see [Types and positions](#types-and-positions)); for `Has Backlinks` they say *what is linked*. `Has External Link` and `Has Item Links` carry the three places a link can be written instead — Standalone Note Text, Item Note Text, Annotation Comment. The chip can only touch rows whose type is ticked in its scope. Scopes saved before the Notes toggle existed migrate transparently: notes follow whichever old toggles covered their positions until you set the Notes toggle explicitly.

For each cross-level chip and each row:

- **Out of scope** — the chip relaxes for the row. It neither helps nor hurts.
- **In scope** — the chip is satisfied if the row itself or anything on its spine matches the chip's predicate. Otherwise the chip fails for that row.

**Example.** `Has Tag = is` — the *same* chip at two different scopes. The chip is the tag icon at the popup's top-left; the small **▾** beside it opens the scope dropdown.

![Rule 3 — filter popup (Has Tag selected)](filter-rules/rule3-popup.png)

Scope = **Parent** → only the tagged book (*Gulliver's Travels*) is a real match:

![Has Tag, scope = Parent](filter-rules/rule3-scope-parent.png)

Scope = **Annotation** → only the tagged annotations are real matches; their containers dim:

![Has Tag, scope = Annotation](filter-rules/rule3-scope-annotation.png)

It's the same `Has Tag = is` in both results — only the scope differs. A row whose kind is out of scope is invisible to the chip.

**Interaction with Rule 1 OR pairs.** When `Item Note` is set together with `Attachment File Type` (the explicit OR pair from Rule 1), the cross-level "tree must have an item note" requirement is dropped — the OR semantics already lets either side satisfy the attachment level. With only `Item Note` set (no OR pair active), the tree-spine requirement applies normally.

</details>

---

<details open>
<summary>

## Rule 4 — Filter groups OR together at the top level

</summary>

> Separate filter groups — added with the **+ OR Group** button — are **OR'd** at the top level: a row matches the filter if it fully satisfies *any one* group. (How chips combine *inside* a group is Rules 1–3.)

**Example.** The *same two* conditions — `Item Type = book` and `Annotation Colour = blue` — arranged two ways. One book (WV-DEMO-B) happens to contain a blue annotation, and so does a *journal article* ("The influence of liquid pool temperature…").

Both chips in **one group** → AND (only the book that *also* has a blue annotation):

![Rule 4 — both chips in one group (AND)](filter-rules/rule4-samegroup.png)

Two **OR groups** → OR (every book, plus every blue annotation wherever it lives):

![Rule 4 — two OR groups](filter-rules/rule4-orgroups.png)

Same chips, very different result. In one group they AND (Rule 2): a tree must be a book *and* contain a blue annotation — only WV-DEMO-B qualifies. Split into two OR groups and you get the union: all three books (group 1) *plus* every blue annotation (group 2) — including the one under the **journal article**, which stays *dimmed* (it isn't a book, so group 1 doesn't promote it) while its blue annotation goes white on its own. That non-book row is the proof the OR isn't limited to books.

</details>

---

<details open>
<summary>

## Rule 5 — Real-match kind requirement

</summary>

> A row only becomes a real match if at least one chip in the group **actively targets** its kind. A row that passes only by the relaxing-for-other-kinds rule isn't a real match — without an active target, the filter has no opinion about it.

This is what keeps the tree from flooding when you set an annotation-only chip: parents pass it (it relaxes for them) but no annotation-level chip targets parents, so parents stay dimmed (ancestor-keep), not white.

**Example.** `Annotation Colour = green` (annotation-only).

![Rule 5 — filter popup](filter-rules/03-rule5-popup.png)

![Rule 5 — result](filter-rules/03-rule5-kind.png)

Every green annotation across all three trees is white. **Every book and every attachment is dimmed** — including the **Smith PDF**, which was white under Rule 2. The only thing that changed is the file-type chip went away: with nothing targeting the attachment level, the PDF drops back to a dimmed ancestor-keep even though it sits directly above a match.

**The quick search is the exception.** A row the quick search matched **directly** at its own level — and whose kind is in the search's scope — is a real match (white, Ctrl+A-selectable) even when no chip targets its kind.

**Example.** `Item Type = book` + quick search `Clickable`.

![Search exception — filter popup](filter-rules/04-search-exception-popup.png)

![Search exception — result](filter-rules/04-search-exception.png)

Compare the **Smith PDF** with Rule 5 above, where it was dimmed. Here it's **white** — the quick search matched its title (*…Clickable links…*) directly, with attachment scope on. The only chip (`Item Type = book`) targets the *parent* level, so under Rule 5 alone the PDF would stay dimmed; the search promotes it on its own merit. The PDF stays **collapsed** — the search matched its title, not a descendant, and auto-expand only fires when a descendant is the match.

</details>

---

<details open>
<summary>

## The quick search box

</summary>

The toolbar's quick-search input is just Zotero's normal search. Weavero doesn't re-run it — it sees the items Zotero has already filtered to and combines them with the chip-based filter.

The quick search has its own scope dropdown ("Restrict Quick Search to:") with the same four type toggles. When the search has text:

- A row whose kind is **unchecked** in scope can't become a real match via the search — it's still kept as a dimmed ancestor when one of its descendants matches, so tree shape stays intact. With `parent = false`, parents stop appearing "in white" purely because their title matched the search, but they still serve as containers above matching descendants.
- A row whose kind is **checked** in scope passes the search if the row itself, an ancestor, or a descendant — with kind also in scope — actually matches the search. This is the same vertical-spine rule as Rule 3. Siblings don't count. So:
  - A web link under a parent that matched the search by title passes, as long as parent scope is on (the parent is in the link's spine, in scope, and matched).
  - The same web link fails if parent scope is off (parent in spine but out of scope → doesn't count, and the web link itself didn't match).
  - A web-link sibling of a matched PDF still fails — siblings aren't on each other's spine, regardless of scope.

The "Show Non-Matching Annotations" and "Show Non-Matching Attachments" toggles at the bottom of the popup are independent of the chip logic. They affect what Zotero itself shows under a search-matched container: hide non-matching attachments / annotations under a matched parent (default), or show all of them as context.

</details>

---

<details open>
<summary>

## Selection Target — what Ctrl+A picks

</summary>

Selection Target chooses which row kinds Ctrl+A picks. Rows that aren't in the target are dimmed (greyed out, unselectable). Set it explicitly with the four buttons at the bottom of the popup (Parent, Attachment, Note, Annotation), or leave it on the smart default:

- No filter on → every kind is in the target.
- Filter on → the target is the union of the kinds each active chip actually targets. Annotation-only chips contribute "annotation". Attachment File Type contributes "attachment". A cross-level chip contributes the kinds inside its scope.

**Example.** `Annotation Colour = green`, then **Ctrl+A**.

![Selection Target — filter popup](filter-rules/05-selection-target-popup.png)

![Selection Target — Ctrl+A picks only the target kind](filter-rules/05-selection-target.png)

The smart default target is **annotation** (the only active chip is an annotation chip), so Ctrl+A selects only the green annotations (blue band) and skips every dimmed book and attachment — even though they're on screen. Ctrl+A picks what the filter *describes*, not the tree shape kept for readability.

Two extra rules on top of the kind check:

- **Ancestors always dim.** A row kept only because a descendant is a real match is greyed out, even if its kind is in the target. Ctrl+A picks what the filter *describes*, not the tree shape kept for readability.
- **Alt+click** a Selection Target button flips it from include to exclude; a click on an excluded one clears it. With excludes only, the target is "everything except the excluded kinds".

</details>

---

<details open>
<summary>

## State-level filters and small rules

</summary>

- **Collections and saved searches** set at the state level apply across every group. A row that fails them is hidden regardless of any per-group logic.
- **Just-created items** stay visible for 10 seconds even if they don't yet match the filter — prevents a brand-new item from disappearing under the cursor as you finish entering it.
- **Containers auto-expand** when a deep descendant is a real match, so the match is always reachable.
- **Item-tree shape is preserved** — ancestors of any real match stay visible (dimmed), so the tree path down to the match is intact.
- **Filtering deselects what no longer matches.** When you change the filter, a selected row that's no longer a **real match** is deselected; if nothing in the new result is a real match, the selection clears entirely — the same way the quick search drops the selection when its target disappears. A dimmed ancestor-keep counts as "not a real match" here, so selecting one and then filtering deselects it.
- **Attachment File Type** follows the icon Zotero draws for the attachment: a stored or linked file whose content type starts with `image/` (JPEG, PNG, GIF, TIFF, SVG, DjVu, …) is an Image, and the same for Video; a file Zotero draws as a plain file (for example a JPEG saved with the content type `application/octet-stream`) is an Other File. **Linked File** narrows whichever types are picked to linked files. One difference from Zotero's own "Attachment File Type is Image" search: Zotero's search also counts OpenDocument drawings, which Zotero's icon (and so the filter) shows as files.

</details>

---

<details>
<summary>

## Diagnostics: the filter trace

</summary>

If Zotero ever stops responding while you use the filter, Weavero has kept a short record of what the filter was doing, in your Zotero data directory (*Settings → Advanced → Files and Folders → Show Data Directory*):

- `weavero/filter-trace.json` — this session: each filter change you made (written *before* it runs, so it survives a freeze that ends with Zotero being closed by force), how long each recalculation took, how many rows it showed, and the filter settings in short form. Tags, authors, publications and collection names are recorded only as counts, never by name.
- `weavero/filter-trace.prev.json` — the same for the previous session: after a freeze and a restart, this is the file to send with a bug report.

The record is small (at most 300 entries) and written at most every two seconds outside your own clicks. To turn it off, set `extensions.zotero.weavero.filterTrace` to `false` in *Settings → Advanced → Config Editor*.

</details>
