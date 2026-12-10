---
layout: default
title: "Default attachment"
description: "Choose what a double-click on an item opens: any attachment, link or note, stored as a tag that syncs."
---

# Default attachment

Zotero decides what a double-click opens with a fixed rule: PDFs first, then an attachment whose URL matches the item's, then the oldest. If your main paper sits next to a supplement, an accepted manuscript and a data file, that rule often picks the wrong one.

## Choosing what opens

**Right-click any child of an item → `▶️ Set as Default Attachment`**, in the items list, or on its row in the item pane's *Attachments* or *Notes* section. The choice is *not* limited to PDFs: anything that opens qualifies:

- file attachments, **PDF and non-PDF** (EPUB, HTML snapshot, image, …)
- **linked URLs**
- **child notes**

The same entry reads `▶️ Clear Default Attachment` once set, so one menu item does both. Turning the feature off in *Settings → Weavero → Extras → Default attachment* stops the override but keeps your picks.

Zotero itself has a pending native *Primary Attachment* feature ([zotero/zotero#3333](https://github.com/zotero/zotero/pull/3333)). Weavero keeps the distinct *Default* name on purpose, so the plugin's tool and the future native feature can be told apart, and moving from one to the other reads clearly. The problem's full history (a decade of upstream issues, the scripts this feature descends from, and a critical audit of my own earlier script) is on the [default-attachment history](../default-attachment.md) page.

## How the choice is stored

The pick is an automatic tag, `▶️ wv-defatt`, on the chosen child. That means it **syncs to your other devices**, it survives exporting, and it keeps working if you ever remove Weavero (the tag simply becomes an ordinary tag and Zotero returns to its own rule: nothing to repair). Deleting the child deletes the choice with it, so nothing is ever left dangling.

The leading `▶️` is shown by Zotero in the items list, so a marked child is visible at a glance without spending one of your nine color-tag slots.

> Only one child per item is ever marked: setting a new default clears the previous one. Marking is not treated as editing the item, so **Date Modified is left untouched**: a sweep of choices won't scramble a Date Modified sort.

## Seeing what opens

The attachment that opens sits in the **first row** of an item's attachments (your chosen default, or Zotero's automatic pick when you haven't chosen), and the automatic pick carries a dimmed **▷** in the items list, so you can always see what would open if your chosen default were removed.

The item pane says the same: in its *Attachments* and *Notes* sections (a reader tab's too), the default's row carries the **▶️**, the automatic pick's the dimmed **▷**, and the default comes first (a default note first among the notes, in the items list as well). All three behaviors have switches in *Settings → Weavero → Extras → Default attachment* (on by default).

## Finding every marked item

Search **`wv-defatt`**, or the **`▶️`** glyph. The tag holds no ordinary words on purpose: searching `default` or `attachment` will *not* bring your marked items into unrelated results, which a readable name would have done (Zotero's quick search matches parts of words and splits on spaces).

## Coming from *Default Attachment* (PikaPei)

The plugin [Default Attachment by PikaPei](https://github.com/PikaPei/zotero-default-attachment) offers the PDF-only version of this, and keeps its picks in a preference of its own. If Weavero finds picks saved by it, **it asks what you want to do**; it never imports them behind your back, because importing writes tags to your library and queues those items to sync:

| Choice | What happens |
|---|---|
| **Import into Weavero** | Its picks become `▶️ wv-defatt` tags. A choice you have already made in Weavero is never overwritten. |
| **Don't import** | Nothing is imported: for when you were only trying that plugin. |
| **Keep using** Default Attachment | Weavero's feature switches off and Default Attachment carries on exactly as before. |

The third choice appears only when Default Attachment is actually running. The question stays until you answer it: closing the window or ignoring it brings it back next start, rather than quietly deciding for you.

**Weavero never writes to Default Attachment's data, on any path.** Its preference is read-only to Weavero, so nothing you do here can damage it, and the third choice always leaves you exactly where you started. Changed your mind? Turn Weavero's feature back on in *Settings → Weavero → Extras* and the offer to import returns.

While Weavero's feature is on, Default Attachment's duplicate **"Set Default"** entry is hidden, so the menu offers one action rather than two that behave differently. Switch Weavero's feature off and its entry comes straight back.

### Removing Default Attachment's leftover data

This is optional and done by hand. All of its state is a single preference, so there is nothing to uninstall beyond the plugin itself:

1. *Settings → Advanced → Config Editor* (this opens `about:config`).
2. Search for `extensions.zotero.defaultattachment.mappings`.
3. Delete or reset that preference.

That preference is the plugin's **only** copy of those choices (it is not synced and has no backup), so this cannot be undone. Your Weavero defaults are tags on the attachments and are not affected.

### Being asked again

You are asked once, the first time Weavero finds anything, so installing Weavero *before* Default Attachment is fine: its picks are still noticed when they appear. Once you have answered *Import* or *Don't import*, Weavero stops asking; that is on purpose, since a choice you cleared in Weavero would otherwise come back from the old plugin's data on every restart. (Keeping that plugin is not a final answer: the offer returns whenever you turn the feature back on.) If you kept making picks with that plugin afterwards, reset `extensions.zotero.weavero.defaultChildMigrated` in the same Config Editor to be asked once more.
