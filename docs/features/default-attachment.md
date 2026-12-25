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

The same entry reads `▶️ Clear Default Attachment` once set, so one menu item does both. Turning the feature off in *Settings → Weavero → Links and Files → Files and Attachments* stops the override but keeps your picks.

Zotero itself has a pending native *Primary Attachment* feature ([zotero/zotero#3333](https://github.com/zotero/zotero/pull/3333)). Weavero keeps the distinct *Default* name on purpose, so the plugin's tool and the future native feature can be told apart, and moving from one to the other reads clearly. The problem's full history (a decade of upstream issues, the scripts this feature descends from, and a critical audit of my own earlier script) is on the [default-attachment history](../default-attachment.md) page.

## How the choice is stored

The pick is an automatic tag, `▶️ wv-defatt`, on the chosen child. That means it **syncs to your other devices**, it survives exporting, and it keeps working if you ever remove Weavero (the tag simply becomes an ordinary tag and Zotero returns to its own rule: nothing to repair). Deleting the child deletes the choice with it, so nothing is ever left dangling.

The leading `▶️` is shown by Zotero in the items list, so a marked child is visible at a glance without spending one of your nine color-tag slots.

> Only one child per item is ever marked: setting a new default clears the previous one. Marking is not treated as editing the item, so **Date Modified is left untouched**: a sweep of choices won't scramble a Date Modified sort.

## Seeing what opens

The attachment that opens sits in the **first row** of an item's attachments (your chosen default, or Zotero's automatic pick when you haven't chosen), and the automatic pick carries a dimmed **▷** in the items list, so you can always see what would open if your chosen default were removed.

The item pane says the same: in its *Attachments* and *Notes* sections (a reader tab's too), the default's row carries the **▶️**, the automatic pick's the dimmed **▷**, and the default comes first (a default note first among the notes, in the items list as well). All three behaviors have switches in *Settings → Weavero → Links and Files → Files and Attachments* (on by default).

## Finding every marked item

Search **`wv-defatt`**, or the **`▶️`** glyph. The tag holds no ordinary words on purpose: searching `default` or `attachment` will *not* bring your marked items into unrelated results, which a readable name would have done (Zotero's quick search matches parts of words and splits on spaces).

## Coming from *Default Attachment* (PikaPei)

The plugin [Default Attachment by PikaPei](https://github.com/PikaPei/zotero-default-attachment) does this for file attachments, and keeps its picks in a preference of its own and, since its version 1.1.0, in a tag. If Weavero finds picks saved by it in **My Library**, **it asks what you want to do**; it never imports them behind your back, because importing writes tags to your library and queues those items to sync:

| Choice | What happens |
|---|---|
| **Import into Weavero** | Its picks become `▶️ wv-defatt` tags. A choice you have already made in Weavero is never overwritten. |
| **Don't Import** | Nothing is imported: for when you were only trying that plugin. |
| **Keep Using the Default Attachment Plugin** | Weavero's feature switches off and Default Attachment carries on exactly as before. |

**My Library only.** Picks in a group library are never counted, offered or imported, whichever of its two stores holds them, and Default Attachment's data there stays as it is: they were made by whoever used that plugin in the group, and importing them would write tags into a library you share. To use one of them in Weavero, set it again with *▶️ Set as Default Attachment*.

The third choice appears only when Default Attachment is actually running. The question stays until you answer it: closing the window or ignoring it brings it back next start, rather than quietly deciding for you.

**Weavero never writes to Default Attachment's data, on any path.** Its preference and its tag are read-only to Weavero, so nothing you do here can damage them, and the third choice always leaves you exactly where you started. Changed your mind? Turn Weavero's feature back on in *Settings → Weavero → Links and Files → Files and Attachments* and the offer to import returns.

While Weavero's feature is on, Default Attachment's duplicate **"Set Default"** entry is hidden, so the menu offers one action rather than two that behave differently. Switch Weavero's feature off and its entry comes straight back.

### Removing Default Attachment's leftover data

This is optional and done by hand. Default Attachment keeps its picks in up to two places, depending on its version:

- Its version 1.1.0 and later: a tag on each chosen attachment, `default-attach` unless you renamed it in its settings. In the tag selector, right-click that tag → *Delete Tag…*; this removes it from every item in that library, on every computer that syncs it.
- Its version 1.0.0, and 1.1.0 with its tag setting off or in a group library where you cannot edit files (a read-only group, or one whose file editing is not open to you): one preference. *Settings → Advanced → Config Editor* (this opens `about:config`), search for `extensions.zotero.defaultattachment.mappings`, and delete or reset it. That preference is not synced and has no backup.

Neither can be undone. Your Weavero defaults are `▶️ wv-defatt` tags and are not affected.

### Being asked again

You are asked once, the first time Weavero finds a pick it can import, so installing Weavero *before* Default Attachment is fine: its picks are still noticed when they appear. A pick with nothing left to import does not ask: one already imported (its attachment carries `▶️ wv-defatt` too), or one for an item you have already chosen for in Weavero (clear that choice while Weavero is still asking, and the pick is offered). Nor does a pick in a group library (above). Once you have answered *Import* or *Don't import*, Weavero stops asking on that computer; that is on purpose, since a choice you cleared in Weavero would otherwise come back from the old plugin's data. (Keeping that plugin is not a final answer: the offer returns whenever you turn the feature back on. While the feature is off, nothing is asked.)

Your answer is kept **on each computer** (in Zotero's settings, which do not sync), while Default Attachment's tags and Weavero's `▶️ wv-defatt` tags sync with your library. On another computer that syncs the same library:

- after *Import*, the imported picks arrive with the library. When Weavero there finds one of Default Attachment's picks already imported (its attachment carries both tags), no pick left to import and none it cannot write yet, it takes the question as answered and stops looking, without asking. While a pick it cannot write yet remains, though, it keeps looking, so a choice you then clear in Weavero (Default Attachment's tag stays on the attachment) is asked about again there, and *Import* would bring it back: the price of not losing the waiting pick. Weavero looks as Zotero starts, before Zotero's own sync, so the first start after the Import may still ask, before the imported picks have arrived; an answer there counts as on the first computer. A pick still to import (one made since, say) is asked about as usual.
- after *Don't import*, nothing of your answer reaches it: it asks once there too, when it finds Default Attachment's tags.

Only an imported pick is taken as an answer. A pick for an item you chose differently in Weavero is not: you may have made that choice without ever being asked. If you picked the same attachment in both plugins yourself, though, Weavero reads that as an import too.

A computer that has stopped asking offers nothing more: neither the picks you make later with that plugin nor one it can write only later. To be asked once more, reset `extensions.zotero.weavero.defaultChildMigrated` in the same Config Editor.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### Default attachment {#settings-files}

- **Open a chosen attachment or note instead of Zotero’s automatic choice**: Right-click any child of an item — attachment (PDF or not), linked URL, or note — and pick **▶️ Set as Default Attachment** to open that one instead of Zotero’s usual choice. The pick is stored as the tag **▶️ wv-defatt** on that child, so it syncs to your other devices and survives without Weavero. Search **wv-defatt** (or the ▶️ glyph) to list every marked item; the tag carries no ordinary words on purpose, so it never turns up in unrelated searches. Turning this off stops the override but keeps your picks.
- **How it works**: Double-click opens the child you set as the default (an attachment, a linked URL or a note) instead of the file Zotero picks by itself; see Attaching Files in Zotero’s documentation. The pick is a tag on that child, so it syncs and stays without Weavero.
- **Mark the automatic choice with a dimmed ▷ in the items list and the item pane**: With the two options above, whatever opens on double-click sits in the first row of an item’s attachments. The dimmed **▷** always shows Zotero’s own automatic choice — so you can see what would open if the chosen default were removed — while a chosen default keeps its solid **▶️** marker.
- **Import the picks of another plugin**: Used another plugin to pick default attachments? Weavero offers to import your picks in My Library the first time it finds them (picks in group libraries are left alone); that plugin’s own data is left untouched. How to remove it: https://mjthoraval.github.io/Weavero/features/default-attachment
- **“Open in External Viewer” in the item / tab menus**: Launch an item’s best attachment with the OS default app (PDF, EPUB, snapshot, image, …). Default on.

## The question about another plugin's picks {#dialog-legacy}

When the Default Attachment plugin by PikaPei has picks in My Library, running or left over, Weavero asks once what to do with them. Weavero can do the same job, for linked URLs and child notes too, not only files, and stores each choice as a tag of its own; it can take those picks over, or leave them alone.
