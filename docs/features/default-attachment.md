---
layout: default
title: "Default attachment — Weavero"
description: "Choose what a double-click on an item opens; coming from PikaPei's Default Attachment."
---

{% include features-nav.html %}

# Default attachment

Zotero decides what a double-click opens with a fixed rule: PDFs first, then an attachment whose URL matches the item's, then the oldest. If your main paper sits next to a supplement, an accepted manuscript and a data file, that rule often picks the wrong one.

**Right-click any child of an item → `▶️ Set as Default Attachment`** — in the items list, or on its row in the item pane's *Attachments* or *Notes* section. The choice is *not* limited to PDFs — anything openable qualifies:

- file attachments, **PDF and non-PDF** (EPUB, HTML snapshot, image, …)
- **linked URLs**
- **child notes**

The same entry reads `▶️ Clear Default Attachment` once set, so one menu item does both. (Zotero itself has a pending native *Primary Attachment* feature, [zotero/zotero#3333](https://github.com/zotero/zotero/pull/3333); Weavero deliberately keeps the distinct *Default* name so the plugin tool and the future native feature stay tellable apart — and migrating from one to the other reads unambiguously. The problem's full history — a decade of upstream issues, the script lineage this feature descends from, and a critical audit of my own precursor script — is documented for review at [default-attachment](https://mjthoraval.github.io/Weavero/default-attachment).) Turning the feature off in *Settings → Weavero → Extras → Default attachment* stops the override but keeps your picks.

**How the choice is stored — and why it matters.** The pick is an automatic tag, `▶️ wv-defatt`, on the chosen child. That means it **syncs to your other devices**, it survives exporting, and it keeps working if you ever remove Weavero (the tag simply becomes an ordinary tag and Zotero returns to its own rule — nothing to repair). Deleting the child deletes the choice with it, so nothing is ever left dangling.

The leading `▶️` is rendered by Zotero in the items list, so a marked child is visible at a glance without spending one of your nine colour-tag slots.

**Seeing what opens.** The attachment that opens sits in the **first row** of an item's attachments (your chosen default, or Zotero's automatic pick when you haven't chosen), and the automatic pick carries a dimmed **▷** in the items list — so you can always see what would open if your chosen default were removed. The item pane says the same: in its *Attachments* and *Notes* sections (a reader tab's too), the default's row carries the **▶️**, the automatic pick's the dimmed **▷**, and the default comes first — a default note first among the notes, in the items list as well. All three behaviours have toggles in *Settings → Weavero → Extras → Default attachment* (on by default).

**Finding every marked item:** search **`wv-defatt`**, or the **`▶️`** glyph. The slug deliberately contains no ordinary words — searching `default` or `attachment` will *not* drag your marked items into unrelated results, which is exactly what a readable name would have done (Zotero's quick search matches substrings and splits on spaces).

> Only one child per item is ever marked: setting a new default clears the previous one. Marking is not treated as editing the item, so **Date Modified is left untouched** — a sweep of choices won't scramble a Date Modified sort.

## Coming from *Default Attachment* (PikaPei)

[PikaPei/zotero-default-attachment](https://github.com/PikaPei/zotero-default-attachment) does the PDF-only version of this. If Weavero finds picks saved by it, **it asks what you want to do** — it never imports them behind your back, because importing writes tags to your library and queues those items to sync:

| Choice | What happens |
|---|---|
| **Import into Weavero** | Its picks become `▶️ wv-defatt` tags. A choice you have already made in Weavero is never overwritten. |
| **Don't import** | Nothing is imported — for when you were only trying that plugin. |
| **Keep using Default Attachment** | Weavero's feature switches off and that plugin carries on exactly as before. |

The third option appears only when that plugin is actually running. The question stays until you answer it: closing the window or ignoring it brings it back next start, rather than quietly deciding for you.

**Weavero never writes to that plugin's data — on any path.** Its preference is read-only to Weavero, so nothing you do here can damage it, and *Keep using Default Attachment* always leaves you exactly where you started. Changed your mind? Turn Weavero's feature back on in *Settings → Weavero → Extras* and the offer to import returns.

While Weavero's feature is on, that plugin's duplicate **"Set Default"** entry is hidden, so the menu offers one action rather than two that behave differently. Switch Weavero's feature off and its entry comes straight back.

**Removing that plugin's leftover data (optional, manual).** All of its state is a single preference, so there is nothing to uninstall beyond the plugin itself:

1. *Settings → Advanced → Config Editor* (this opens `about:config`).
2. Search for `extensions.zotero.defaultattachment.mappings`.
3. Delete / reset that preference.

That preference is the plugin's **only** copy of those choices — it is not synced and has no backup — so this cannot be undone. Your Weavero defaults are tags on the attachments and are not affected.

**Being asked again.** You are asked once, the first time Weavero finds anything — so installing Weavero *before* the other plugin is fine, its picks are still noticed when they appear. Once you have answered *Import* or *Don't import*, Weavero stops asking; that is deliberate, since a choice you cleared in Weavero would otherwise come back from the old plugin's data on every restart. (*Keep using Default Attachment* is not a final answer — the offer returns whenever you re-enable the feature.) If you kept making picks with that plugin afterwards, reset `extensions.zotero.weavero.defaultChildMigrated` in the same Config Editor to be asked once more.
