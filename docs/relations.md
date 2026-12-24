# Typed relations: books and their chapters

Zotero's **Related** section lists every related item in one alphabetical list. When some of those items are a book's chapters, Weavero groups the list by the kind of relation:

- **Part of**: the book (or other whole) this item belongs to;
- **Contains**: the chapters, sections or entries of this item, in reading order (volume, then first page, then date, then title), each with its pages;
- **Related**: everything else, as Zotero lists it.

The headings appear only when one of the rows is typed. A section with no typed row is Zotero's own, unchanged.

## Where a type comes from

- **Guessed**: a book section, conference paper, encyclopedia article or dictionary entry that is Related to a book whose title is its book title (or which has the same ISBN) is shown as Part of that book at once, with a faint *inferred* mark. Its tooltip says what matched.
- **Confirmed or rejected**: right-click the row. **Confirm Type** keeps the guess; **Reject Type** turns it down for good, and the row goes back under Related. On a guessed row, **Set Type** ▸ shows the guessed type checked; picking it confirms the guess too.
- **Chosen**: right-click a row, then **Set Type** ▸ Part Of / Contains / Related, or **Remove Type**. To create a new typed link, select one item and use **Add Relation** ▸ Part Of… / Contains… in the item menu: Zotero's item picker opens, and the chosen items are related to it (Zotero's own Related link, both ways) with that type.

An item can never become part of itself: a type that would close such a loop is refused, with both titles named.

## What is stored, and where

Types are a display aid only. Zotero's data is never changed by a type: the items stay separate items, and the only thing written to your library is Zotero's own Related link when Add Relation joins two items that were not related yet.

The types live in Weavero's data folder, `<Zotero data directory>/weavero/relations.json`, on this computer. They do not sync, and other Zotero users of a shared group do not see them.

A type shows only while Zotero's Related link joins the two items. Removing the link (Zotero's − button, Unrelate, an undo, or a group member's edit) hides the type with the row; the type comes back if the two items are related again.

## Read-only libraries

In a library you cannot edit, Set Type, Remove Type and Add Relation are disabled; Confirm Type and Reject Type still work, since they are stored on this computer only.

A hidden setting lists libraries this feature must never write to, whatever their permissions: `extensions.zotero.weavero.relations.noWriteLibraries` (Settings ▸ Advanced ▸ Config Editor), a list such as `u, g12345` (`u` is My Library, `g` followed by a group's ID is that group).
