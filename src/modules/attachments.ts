// Module: attachments — a user-chosen DEFAULT CHILD to open for an item.
//
// Zotero opens `item.getBestAttachment()` on double-click, a fixed heuristic
// (PDF first, then URL-match, then oldest by dateAdded — replica in
// pane.ts:37). Users with a main paper plus supplementary files often want
// something else to open. This module lets them pick it, and the choice is
// NOT limited to PDFs: any openable child qualifies —
//
//   • file attachments, PDF *and* non-PDF (EPUB, HTML snapshot, image, …)
//   • LINK attachments (linked URL / linked file)
//   • CHILD NOTES
//
// STORAGE — a DELIBERATE, DOCUMENTED EXCEPTION to Weavero's usual rule.
// Weavero's other stores (bookmarks.json, outlines.json) are Weavero-owned
// JSON files that write NOTHING to the user's library. This feature is
// different on purpose: the choice is only useful if it FOLLOWS THE USER ACROSS DEVICES,
// and those JSON stores are local and unsynced. So it lives in the library:
//
//     an AUTOMATIC (type 1) tag on the CHOSEN CHILD, led by an emoji that
//     Zotero also renders in the items list (see the tag constant)
//
// COEXISTENCE: PikaPei/zotero-default-attachment patches the same
// getBestAttachment, and whoever wraps LAST wins. Load order is not ours to
// control, so we re-assert: if another wrapper appears on top of ours we
// wrap again over it, keeping it as our fallback. Weavero's pick wins; with
// no Weavero pick the other plugin still gets its say. See
// _wvWireDefaultAttachment.
//
// Chosen over the alternatives (all checked against a live Zotero 10 first):
//   • Extra field — synced, but a crowded shared namespace (Citation Key,
//     qid:, openalex.*, "Citegeist match ID:") and visible clutter.
//   • Child note — heavy and visible (Cita needs 6 notes for 294 citations).
//   • Relation with a custom predicate — invisible and semantically exact,
//     but custom predicates are undocumented (Zotero defines only
//     dc:relation / owl:sameAs / dc:replaces); they persist locally and
//     appear in toJSON(), yet a sync-server round-trip could NOT be
//     verified. Too risky to build persistence on.
//   • Tag on the child — documented, stable API; syncs and exports; children
//     are rarely hand-tagged; and it is SELF-CLEANING (delete the child and
//     the choice goes with it, unlike an id map, which orphans).
//
// Type 1 = AUTOMATIC tag: the convention for machine-added tags, and the tag
// selector's "Display Automatic" toggle lets the user hide them all at once,
// so the visibility cost is under the USER's control rather than hidden.
//
// KNOWN HAZARD (by design): tag-selector → Delete Tag removes a tag from
// EVERY item at once, so one click can clear all choices library-wide.
// Nothing can prevent that, so absence of the tag must ALWAYS mean simply
// "no override" — never an error state.
//
// TWO HOOKS, deliberately:
//   1. `Zotero.Item.prototype.getBestAttachment` — covers every caller
//      (Weavero's own code, other plugins, toolbar actions). Overridden ONLY
//      when the chosen child is a real FILE attachment, because callers of
//      this method expect a file: handing back a note or a linked URL would
//      break them.
//   2. `_wvTryOpenDefaultChild`, called from Weavero's EXISTING
//      `ZoteroPane.viewItems` wrapper in reader.ts. Handles ALL child kinds
//      (notes -> openNote, everything else -> viewAttachment). NOT a second
//      viewItems patch: reader.ts re-wires from a cached pristine original,
//      so a stacked wrapper would be silently discarded.
//
// DEGRADES WITHOUT WEAVERO: uninstall and the tag is just an ordinary
// automatic tag; Zotero opens its usual best attachment. Nothing to repair.

import { wvMainWins } from "../lib/windows";
import { wvStageNativeUndo } from "./undo";
import { wvL10n, wvStr, wvAttr } from "../lib/l10n";
import { wvItemsRefused, wvItemsSaved } from "../lib/unsaved";
import { wvHtmlEl, wvPopupHost } from "../lib/dom";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvTabSessionErrText } from "../lib/tab-session";
declare const Zotero: any;

/** Zotero's own item-pane sections the default-child marks go on (found by
 *  their pane id: the note editor's links box holds sections of its own). */
const DEFPANE_ATT_SEL = 'attachments-box[data-pane="attachments"]';
const DEFPANE_NOTES_SEL = 'notes-box[data-pane="notes"]';
/** An Attachments or Notes section, as _wvDefPaneRefresh redraws it. */
interface WvDefPaneSection extends Element {
    _item?: unknown;
    _renderStage?: string;
    updateRows?: () => unknown;
    _forceRenderAll?: () => unknown;
}
/** The item pane's right-click menu on those sections' rows. */
const DEFPANE_MENU_ID = "wv-defpane-menu";
/** The items list's ▷ (`_wvWireDefattMarker`), drawn the same in the pane. */
const DEFATT_AUTO_GLYPH = "▷";

/** The marker tag: an EMOJI plus a single HYPHEN-JOINED slug.
 *
 *  Zotero renders the FIRST emoji sequence of a tag name in the items list
 *  (`Zotero.Tags.extractEmojiForItemsList`), so the leading emoji gives the
 *  chosen child a visible marker there — with no setup and without spending
 *  one of the nine colored-tag slots (six are already in use here). The slug
 *  never reaches the items list; it exists for the TAG SELECTOR and tag
 *  exports, where a bare glyph would be a mystery.
 *
 *  TWO NAMING RULES, both paid for by measured search leaks. Quick search is
 *  SUBSTRING-based AND splits the box on whitespace into independent AND-ed
 *  conditions (search.js `addCondition`, the `/^quicksearch/` branch), so:
 *
 *  1. NO "Weavero" IN THE TAG. It made every marked child match a genuine
 *     search for the user's own notes ABOUT Weavero — noise exactly where it
 *     hurts. It also made the bare two-word query "Weavero Default" match,
 *     since both words were substrings of the tag.
 *
 *  2. ONE TOKEN, HYPHEN-JOINED — never spaces. The splitter breaks on
 *     whitespace only, so a hyphenated slug stays a single condition and
 *     typing it matches nothing else in the library: strict-name-only, which
 *     is the point. A spaced name ("▶️ Weavero Default") did the opposite —
 *     it matched any item merely carrying both words ANYWHERE, even as two
 *     unrelated tags on an UNMARKED item.
 *
 *  Underscores are NOT a substitute for a hyphen here: `_` is a live SQL
 *  LIKE wildcard (Zotero passes search terms into LIKE with no ESCAPE
 *  clause), so an underscored name both over-matches and breaks the quoted
 *  phrase search.
 *
 *  3. THE SLUG IS NOT AN ENGLISH WORD, deliberately. The obvious readable
 *     slug ("wv-open-by-default") still leaked: substring matching means a
 *     one-word search for "default" found every marked child. "defatt"
 *     shares no substring with "default" — d-e-f-a-t-t vs d-e-f-a-u-l-t —
 *     so no ordinary word search reaches it. Legibility in the tag selector
 *     was traded away for this ON PURPOSE; do not "fix" it by spelling the
 *     slug out, which silently reopens the leak.
 *
 *  Cost, accepted: the tag selector shows a cryptic slug. The meaning is
 *  discoverable where users actually act — the item context menu ("Set as
 *  Default" / "Clear Default") and the prefs pane.
 *
 *  U+25B6 U+FE0F reads as "this is what opens", and avoids the emoji already
 *  in use in this library (U+2B50, U+203C U+FE0F).
 *
 *  LANDSCAPE — full dated chronology + the audit of MJT's precursor A&T
 *  script are PUBLIC: docs/default-attachment.md (published at
 *  mjthoraval.github.io/Weavero/features/default-attachment; private
 *  posting plan stays in ../../work/defatt-history-and-audit.md). Code
 *  comments keep constraints, not history. The facts a maintainer of
 *  THIS file needs:
 *
 *  - The native arbiter is ONE SQL ordering (item.js getBestAttachments):
 *    `contentType='application/pdf' DESC, url=parentURL DESC, dateAdded
 *    ASC`. Every prior solution manipulates or wraps exactly that.
 *  - MJT's A&T script (2026-04, discussion #602) EXPLOITED it (URL +
 *    dateAdded edits — plugin-free at open time, but destructive; the
 *    audit's core finding is its unrecorded date mutations). This module
 *    descends from that lineage and chose the opposite trade:
 *    non-destructive tag + wrapper, graceful heuristic fallback without
 *    the plugin, NO library field ever edited.
 *  - UPSTREAM zotero#3333 ("Primary Attachment", stalled on sync-server
 *    work) drove clear-on-reparent, the plural==singular invariant, and
 *    the getAttachments hoist. Wording stays deliberately DISTINCT (our
 *    "Default" vs their "Primary"); merge contingency in
 *    work/upstream-collision-checklist.md.
 *  - PikaPei's plugin stored LOCAL numeric-itemID prefs (no sync) up to
 *    1.0.0; since 1.1.0 a new pick is ITS OWN automatic tag on the chosen
 *    file attachment ("default-attach", renamable). A different tag from
 *    ours, so the two never clear each other's. See the migration section
 *    below; we import both kinds, never touch either.
 *
 *  WARNING: the tag IS the storage. Changing this constant orphans every
 *  already-marked child — cheap now, expensive after release. */
export const OPEN_BY_DEFAULT_TAG = "▶️ wv-defatt";

/** Zotero tag types: 0 = manual (user-typed), 1 = automatic (machine-added,
 *  hideable via the tag selector's Display Automatic toggle). */
const TAG_TYPE_AUTOMATIC = 1;

/** PikaPei/zotero-default-attachment's store, READ-ONLY to Weavero (v1.1.0
 *  src/modules/default-attachment.ts:6-21, addon/prefs.js): its pref prefix,
 *  under which `.mappings` holds 1.0.0's picks and `.tagName` / `.useTag`
 *  name or switch off its tag; and the tag's default name. The compat tier
 *  (test/plugin-compat.spec.js) trips if its bundle stops using these. */
const RIVAL_PREF = "extensions.zotero.defaultattachment";
const RIVAL_DEFAULT_TAG = "default-attach";

/** The import question's toast, and the attribute that tells it from the
 *  result notice shown under the same id once the user has answered. */
const DEFATT_NOTICE_ID = "wv-defatt-notice";
const DEFATT_QUESTION_ATTR = "data-wv-defatt-question";

/** Remove the import question from every main window (the result notice of
 *  an answer stays): detection found nothing left to ask. */
function wvDefattWithdrawQuestion(): void {
    for (const w of wvMainWins()) {
        try {
            const el = w.document && w.document.getElementById(DEFATT_NOTICE_ID);
            if (el && el.hasAttribute(DEFATT_QUESTION_ATTR)) el.remove();
        }
        catch (e) { /* a closing window */ }
    }
}

/** Save options for every marker write.
 *
 *  Date Modified is the USER's record of when they last edited an item. Which
 *  child Weavero opens is not such an edit, so marking one must not touch it —
 *  otherwise a sweep of choices silently rewrites the column, scrambling any
 *  Date Modified sort and any "modified since" workflow the user relies on.
 *
 *  `skipDateModifiedUpdate` leaves the column UNWRITTEN on an existing item
 *  (item.js `_saveData`: the column is only pushed when the flag is absent),
 *  rather than writing back the old value — so there is no rounding or
 *  timezone drift either.
 *
 *  Deliberately NOT paired with `skipSyncedUpdate`: that is a separate option
 *  (dataObject.js `_saveData`), so `synced` is still cleared and the marker
 *  still propagates to the user's other devices — which is the entire reason
 *  this feature stores its state in the library rather than in a JSON file. */
const MARKER_SAVE_OPTS = { skipDateModifiedUpdate: true };

/** Wiring version stamp — BUMP whenever a wrapper below changes.
 *
 *  Both markers live on objects that OUTLIVE the plugin (Zotero.Item
 *  .prototype, and the window's ZoteroPane), so they survive a plugin
 *  reload. A boolean marker would therefore make an updated build skip
 *  installation and leave the PREVIOUS build's wrapper in place — which
 *  then calls methods that may have been renamed, throws, and silently
 *  degrades to upstream behaviour. Cost me a debugging round on
 *  2026-08-03; a version stamp forces a clean unwire+rewire instead. */
const WIRE_VERSION = 13;  // 13: the reparent guard clears what Zotero kept of the paper's file; 12: the hoists keep another plugin's patch; 11: getNotes hoist + the menu entry shared with the item pane; 10: menu bubble-up guard (#8); 9: hoist + ▷ marker; 8: reparent guard

// Reentrancy latch for the getAttachments hoist: the automatic-winner
// computation itself calls getAttachments, and the wrap must serve THAT
// call raw (sync, single-threaded, so a module flag suffices).
let _wvHoistBusy = false;

/** The states where the order of `ids` is right whatever the three settings say, so that none is read: neither the
 *  user's default nor the automatic winner is there to move -- there is none, it is not in `ids` (a file in the trash,
 *  a note), or it is first already. Asked with the pair kept for the paper (`_wvDefattDerived`), which goes at a change
 *  of the paper, of its children or of a setting; with none kept yet, the settings are read as before. The list asks
 *  for every paper's children several times a search: ~200 ms on 18,000 papers, mostly settings (2026-12-31). */
function wvDefattInPlace(ids: number[], paper: { id: number }, lp: { _wvDerivedDefatt?: Map<number, unknown> | null,
    _wvDefattDerived(paper: { id: number }): { pickID: number | null, autoID: number | null } }): boolean {
    if (!lp._wvDerivedDefatt?.has(paper.id)) return false;
    const kept = lp._wvDefattDerived(paper);
    const stays = (id: number | null) => id == null || ids[0] === id || !ids.includes(id);
    return stays(kept.pickID) && stays(kept.autoID);
}

/** A function of Weavero's, marked with the one it was put over. */
interface WvDefattFn { (this: unknown, ...args: unknown[]): unknown; _wvDefattOrig?: WvDefattFn }

/** Weavero's function on top of `host[member]`, over what is there NOW: another
 *  plugin's patch made since stays below it and is still called, as for
 *  getBestAttachment (review 2026-12-23: this rebuilt from the function saved first,
 *  and dropped the patch). A function of ours found there (the other plugin put back
 *  what it had found) is replaced, not stacked on; one left BELOW a foreign patch
 *  stands aside: `make`'s `acts` answers false for it. Kept on the host under `fnKey`
 *  (ours) and `origKey` (below it). Guard: test/default-attachment-foreign.spec.js. */
function wvDefattLayerOn(host: Record<string, unknown>, member: string, fnKey: string, origKey: string, make: (orig: WvDefattFn, acts: () => boolean) => WvDefattFn): void {
    const top = host[member] as WvDefattFn;
    if (typeof top !== "function" || top === host[fnKey]) return;
    let orig = top;
    while (typeof orig._wvDefattOrig === "function") orig = orig._wvDefattOrig;
    const fn: WvDefattFn = make(orig, () => host[fnKey] === fn);
    fn._wvDefattOrig = orig;
    host[origKey] = orig;
    host[fnKey] = fn;
    host[member] = fn;
}

/** Take it off: what it was put over goes back, unless another plugin's patch is on
 *  top, which then stays, ours below it standing aside. */
function wvDefattLayerOff(host: Record<string, unknown>, member: string, fnKey: string, origKey: string): void {
    if (typeof host[origKey] === "function" && host[member] === host[fnKey]) host[member] = host[origKey];
    delete host[origKey];
    delete host[fnKey];
}

class _AttachmentsMixin {
    [k: string]: any;

    /** The marker tag, exposed so other bundles/tests don't hardcode it. */
    get _wvOpenByDefaultTag(): string {
        return OPEN_BY_DEFAULT_TAG;
    }

    /** Just the marker's EMOJI — the part Zotero renders in the items list.
     *
     *  Extracted from the tag with the SAME function the items list uses
     *  (`Zotero.Tags.extractEmojiForItemsList`), so anything showing the glyph
     *  in the UI shows exactly what the row shows. Falls back to "" rather
     *  than a hardcoded glyph: if the extraction ever stops matching, callers
     *  degrade to plain text instead of displaying a symbol the items list
     *  does NOT show, which would be worse than no symbol at all. */
    get _wvOpenByDefaultEmoji(): string {
        try {
            return Zotero.Tags.extractEmojiForItemsList(OPEN_BY_DEFAULT_TAG) || "";
        } catch (e) {
            return "";
        }
    }

    /** Append to the persistent trace ring for the default-child path.
     *
     *  The ring lives on the ZOTERO GLOBAL, not on the plugin instance. An
     *  instance-scoped tracer dies on every plugin reload — which is exactly
     *  when an intermittent report gets lost, so by the time someone asks
     *  "what happened?" there is nothing to read. Baked into the build and
     *  capped, so it can stay on indefinitely at negligible cost.
     *
     *  Deliberately NOT wired into the hot `getBestAttachment` path for every
     *  call: only decisions that could plausibly explain "it did nothing" are
     *  recorded, so the ring stays readable instead of drowning in noise.
     *
     *  Read it with `_wvDefAttTraceDump()`. */
    _wvDefAttTrace(ev: string, data?: any): void {
        try {
            const g: any = Zotero;
            const ring = g._wvDefAttLog || (g._wvDefAttLog = []);
            const row: any = { t: new Date().toISOString().slice(11, 23), ev };
            if (data) {
                for (const k of Object.keys(data)) row[k] = data[k];
            }
            ring.push(row);
            if (ring.length > 400) ring.splice(0, ring.length - 400);
        } catch (e) { /* tracing must never break the feature */ }
    }

    /** Read the trace ring (most recent `n` entries, or all). A console /
     *  bridge hook: kept although nothing in the code calls it. */
    _wvDefAttTraceDump(n?: number): any[] {
        try {
            const ring: any[] = (Zotero as any)._wvDefAttLog || [];
            return n ? ring.slice(-n) : ring.slice();
        } catch (e) {
            return [];
        }
    }

    /** Master switch for the feature (`weavero.enableDefaultChild`, ON).
     *
     *  Read at CALL time, never cached at wire time, so toggling it takes
     *  effect immediately — no reload, no re-wiring. The wrapper stays
     *  installed either way and simply stops overriding; that keeps the
     *  competitor-coexistence chain intact across a toggle.
     *
     *  OFF means "stop overriding", NOT "forget the choices": the marker tags
     *  stay on the children, so switching back on restores every pick. */
    _wvDefaultChildEnabled(): boolean {
        try {
            const v = Zotero.Prefs.get("weavero.enableDefaultChild");
            return v === undefined ? true : !!v;
        } catch (e) {
            return true;
        }
    }

    /** Is this child marked as the one to open? Cheap + synchronous, so it is
     *  safe from `popupshowing` handlers (which cannot await).
     *
     *  Deliberately NOT gated by the master switch — this reports what the
     *  LIBRARY says, which the migration still needs while the feature is
     *  off. The gate lives in `_wvGetDefaultChild`. */
    _wvIsDefaultChild(child: any): boolean {
        try {
            // `hasTag` over `getTags`: upstream's getTags() deep-clones the
            // whole tag array (JSON round-trip, item.js), and this runs for
            // EVERY child on every resolution -- which the item pane triggers
            // 2-3 times per selection change, plus once per row when the
            // items-tree best-attachment cache is cold. hasTag() answers the
            // same question with no serialization; the tag TYPE is not part
            // of the check (a hand-typed marker counts too, deliberately).
            if (!child) return false;
            if (typeof child.hasTag === "function") {
                return !!child.hasTag(OPEN_BY_DEFAULT_TAG);
            }
            if (typeof child.getTags !== "function") return false;
            for (const t of child.getTags() || []) {
                if (t && t.tag === OPEN_BY_DEFAULT_TAG) return true;
            }
            return false;
        } catch (e) {
            // An item whose tags are not loaded THROWS here (upstream
            // _requireData); swallowing it silently reads as "no override" --
            // the exact "it did nothing" report the trace ring exists for.
            // Rare (a freshly-fetched item in a never-browsed library), and
            // this path is synchronous by design so it cannot await a load;
            // but it must leave evidence.
            if ((e as any) && (e as any).name === "UnloadedDataException") {
                this._wvDefAttTrace("unloadedData", { key: child && child.key, what: "tags" });
            }
            return false;
        }
    }

    /** Every openable child of a regular item, notes included, in a stable
     *  order (attachments first, then notes — matching how the item pane
     *  lists them). Trashed children are skipped. */
    _wvOpenableChildren(item: any): any[] {
        const out: any[] = [];
        try {
            if (!item || typeof item.isRegularItem !== "function" || !item.isRegularItem()) {
                return out;
            }
            const ids = ([] as any[])
                .concat(item.getAttachments() || [])
                .concat(item.getNotes() || []);
            for (const id of ids) {
                const c = Zotero.Items.get(id);
                if (!c || c.deleted) continue;      // in the trash — ignore
                out.push(c);
            }
        } catch (e) {
            // Same evidence rule as `_wvIsDefaultChild`: unloaded childItems
            // must not silently become "this item has no children".
            if ((e as any) && (e as any).name === "UnloadedDataException") {
                this._wvDefAttTrace("unloadedData", { key: item && item.key, what: "childItems" });
            }
            Zotero.debug("[Weavero] _wvOpenableChildren err: " + e);
        }
        return out;
    }

    /** The user-chosen child to open, or null.
     *
     *  Synchronous on purpose (called from the patched `getBestAttachment`
     *  and from menu builders). If more than one sibling somehow carries the
     *  tag — possible, since the tag is user-editable — the first in the
     *  stable order wins: arbitrary but deterministic, never an error. */
    _wvGetDefaultChild(item: any): any {
        try {
            // THE gate for the master switch. Every override path funnels
            // through here — the getBestAttachment wrapper, the open helper,
            // and the menu's state — so one check disables the behaviour
            // everywhere without touching any wiring.
            if (!this._wvDefaultChildEnabled()) return null;
            for (const c of this._wvOpenableChildren(item)) {
                if (this._wvIsDefaultChild(c)) return c;
            }
            return null;
        } catch (e) {
            Zotero.debug("[Weavero] _wvGetDefaultChild err: " + e);
            return null;
        }
    }

    /** Does `child`'s PARENT already carry a Weavero default on any sibling?
     *
     *  Deliberately NOT routed through `_wvGetDefaultChild`, which is gated by
     *  the master switch: the migration must see the library's real state even
     *  while the feature is switched off, or an import run with the feature
     *  off would conclude "no Weavero choice here" and overwrite one. Reads
     *  through the ungated `_wvIsDefaultChild` instead. */
    _wvParentHasDefault(child: any): boolean {
        try {
            const parent = child && child.parentID ? Zotero.Items.get(child.parentID) : null;
            if (!parent) return false;
            for (const c of this._wvOpenableChildren(parent)) {
                if (this._wvIsDefaultChild(c)) return true;
            }
            return false;
        } catch (e) {
            return false;
        }
    }

    /** True when `child` is a FILE attachment — i.e. something callers of
     *  `getBestAttachment` can safely treat as a file. Notes and linked URLs
     *  are excluded: they are openable, but not files. */
    _wvIsFileAttachment(child: any): boolean {
        try {
            if (!child || typeof child.isAttachment !== "function" || !child.isAttachment()) {
                return false;
            }
            return child.attachmentLinkMode !== Zotero.Attachments.LINK_MODE_LINKED_URL;
        } catch (e) {
            return false;
        }
    }

    /** Mark `child` (attachment OR note) as the one to open for its parent,
     *  clearing the marker from every sibling first.
     *
     *  Uniqueness is enforced on WRITE rather than READ because the tag is
     *  user-visible and user-editable: someone can copy it onto a second
     *  child by hand. Reads stay tolerant (first wins) while every write we
     *  control leaves exactly one marked sibling. One transaction: all of
     *  it is written or none, and it is one step of Edit > Undo, with Zotero's
     *  name for a tag. `step` false (an import of many): no step. */
    async _wvSetDefaultChild(child: any, step = true): Promise<boolean> {
        const changed: Zotero.Item[] = [];
        try {
            if (!child) return false;
            const isAtt = typeof child.isAttachment === "function" && child.isAttachment();
            const isNote = typeof child.isNote === "function" && child.isNote();
            if (!isAtt && !isNote) {
                this._wvDefAttTrace("set:reject", { key: child.key, why: "notOpenable" });
                return false;
            }

            // A marker is only meaningful on a CHILD: resolution walks a
            // regular item's children, so a tag written to a top-level
            // attachment/note could never be read back -- and the context
            // menu (which requires a parent) would offer no way to clear it.
            if (!child.parentID) {
                this._wvDefAttTrace("set:reject", { key: child.key, why: "noParent" });
                return false;
            }
            const parent = Zotero.Items.get(child.parentID);
            await Zotero.DB.executeTransaction(async () => {
                if (parent) {
                    // Sweep INCLUDING trashed siblings. `_wvOpenableChildren`
                    // skips the trash, so a marked attachment sitting in the
                    // trash survived the sweep and came back marked when
                    // restored -- two marked siblings, with the winner decided by
                    // `getAttachments()` order, which itself flips with the
                    // sortAttachmentsChronologically pref. The user's newest
                    // deliberate pick could lose to a resurrected one.
                    const sibIds = ([] as any[])
                        .concat(parent.getAttachments ? (parent.getAttachments(true) || []) : [])
                        .concat(parent.getNotes ? (parent.getNotes(true) || []) : []);
                    for (const sid of sibIds) {
                        if (sid === child.id) continue;
                        const sib = Zotero.Items.get(sid);
                        if (!sib) continue;
                        if (this._wvIsDefaultChild(sib)) {
                            changed.push(sib);
                            sib.removeTag(OPEN_BY_DEFAULT_TAG);
                            await sib.save(MARKER_SAVE_OPTS);
                        }
                    }
                }

                if (!this._wvIsDefaultChild(child)) {
                    changed.push(child);
                    child.addTag(OPEN_BY_DEFAULT_TAG, TAG_TYPE_AUTOMATIC);
                    await child.save(MARKER_SAVE_OPTS);
                }
                if (step) wvStageNativeUndo("undo-action-add-tag", { count: 1 });
            });
            // Zotero caches the parent's best-attachment state and only
            // clears it on child add/remove/file change -- a tags-only save
            // reaches none of those paths. Without this the items-tree
            // attachment column keeps painting the OLD pick's type and
            // file-exists dot until a restart.
            try { if (parent && parent.clearBestAttachmentState) parent.clearBestAttachmentState(); } catch (e) {}
            // Reparent-guard cache: remember which parent this pick belongs to.
            try { (Zotero as any)._wvDefattParentCache && (Zotero as any)._wvDefattParentCache.set(child.id, child.parentItemID || null); } catch (e) {}
            this._wvDefAttTrace("set:ok", {
                key: child.key, verified: this._wvIsDefaultChild(child),
                parent: parent && parent.key,
            });
            return true;
        } catch (e) {
            this._wvDefAttTrace("set:err", { key: child && child.key, e: String(e) });
            // Nothing was written: what was changed in memory is read again.
            for (const it of changed) { try { await it.reload(["tags"], true); } catch (er) { Zotero.logError(er as Error); } }
            Zotero.debug("[Weavero] _wvSetDefaultChild err: " + e);
            return false;
        }
    }

    /** Remove the marker from `child` (no-op if not marked). A step of Edit > Undo, but for the guard below (`step` false):
     *  it would lie on top of the user's own move of the file, and Undo right after the move would first give the mark back. */
    async _wvClearDefaultChild(child: any, step = true): Promise<boolean> {
        try {
            if (!child || !this._wvIsDefaultChild(child)) return false;
            child.removeTag(OPEN_BY_DEFAULT_TAG);
            await child.saveTx(step ? { ...MARKER_SAVE_OPTS, undoAction: "undo-action-remove-tag", undoActionArgs: { count: 1 } } : MARKER_SAVE_OPTS);
            // Same stale-cache reason as in the setter.
            try {
                const parent = child.parentID ? Zotero.Items.get(child.parentID) : null;
                if (parent && parent.clearBestAttachmentState) parent.clearBestAttachmentState();
            } catch (e) {}
            try { (Zotero as any)._wvDefattParentCache && (Zotero as any)._wvDefattParentCache.delete(child.id); } catch (e) {}
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _wvClearDefaultChild err: " + e);
            return false;
        }
    }

    /** Toggle; returns the LIVE new state (true = now the default).
     *
     *  Reports what actually happened, never what was intended: a write can
     *  fail (a read-only group library throws "Cannot edit item in library"),
     *  and returning an optimistic `true` made the caller record a marked
     *  state that does not exist -- the trace ring showed
     *  `nowMarked:true, verified:false` on the same line. */
    async _wvToggleDefaultChild(child: any): Promise<boolean> {
        if (this._wvIsDefaultChild(child)) {
            await this._wvClearDefaultChild(child);
            return this._wvIsDefaultChild(child);
        }
        await this._wvSetDefaultChild(child);
        return this._wvIsDefaultChild(child);
    }

    // ---- Hook 1: getBestAttachment (file attachments only) ----------------

    /** Make every `getBestAttachment` caller honour a chosen FILE attachment.
     *
     *  Reload-proof by construction: the wrapper closes over NOTHING from the
     *  plugin instance — it resolves the live `Zotero.Weavero.plugin` at CALL
     *  time, so it survives plugin reloads and degrades to upstream behaviour
     *  if Weavero is gone. Idempotent via the `_wvDefaultAttWired` version
     *  stamp, which also forces a rewire when an older build's wrapper is
     *  still installed after a plugin reload.
     *
     *  Notes and linked URLs are intentionally NOT returned here (callers
     *  expect a file); `viewItems` handles those. */
    _wvWireDefaultAttachment(): void {
        this._wvWireDefattBest();
        // Reparent guard rides the same wiring entry point (versioned
        // internally, so re-asserts are no-op).
        try { this._wvWireReparentGuard(); } catch (e) {}
        // Derived-fields invalidator too (idempotent).
        try { this._wvWireDerivedInvalidator(); } catch (e) {}
        this._wvWireDefattHoists();
        // ▷ MARKER (items list) — see _wvWireDefattMarker.
        try { this._wvWireDefattMarker(); } catch (e) {}
    }

    /** getBestAttachment and its plural (_wvWireDefaultAttachment). */
    _wvWireDefattBest(): void {
        try {
            const proto: any = Zotero.Item && Zotero.Item.prototype;
            if (!proto) return;

            // Two reasons to (re)wire, checked together:
            //  • our stamp is stale  -> an older build's wrapper is installed
            //  • we are NOT outermost -> ANOTHER plugin wrapped over us after
            //    we loaded. PikaPei/zotero-default-attachment patches this very
            //    method, and whoever wraps LAST decides the winner. Plugin load
            //    order is not ours to control, so instead we re-assert: wrap
            //    whatever is on top now, keeping it as our fallback. Weavero's
            //    pick wins; with no Weavero pick, the other plugin still gets
            //    its say.
            const current = proto.getBestAttachment;
            if (typeof current !== "function") return;
            // Registry of EVERY wrapper this module has ever installed (Set on
            // the prototype, so it survives reloads). Needed because the rival
            // plugin's unpatch restores whatever IT stashed as "the original"
            // -- which, after one of our re-asserts, is a PREVIOUS Weavero
            // wrapper. Comparing only against the most recent `_wvDefaultAttFn`
            // misread that as a foreign wrapper and wrapped again, adding one
            // live layer per disable->enable cycle of the other plugin (audit
            // 2026-08-04). Any of our wrappers is functionally current (they
            // close over nothing and live-resolve the plugin), so when the top
            // is OURS-BUT-OLDER we simply adopt it instead of stacking.
            // A Set an earlier instance made in a scope zotero#6080 has nuked is
            // a dead object: `has` threw and the whole wiring stopped, leaving
            // the feature off after a disable / enable past the nuke.
            let fns: Set<any> = proto._wvDefaultAttFns;
            try { if (fns && (Components as any).utils.isDeadWrapper(fns)) fns = null as any; } catch (e) { fns = null as any; }
            if (!fns) fns = proto._wvDefaultAttFns = new Set();
            const topIsOurs = current === proto._wvDefaultAttFn || fns.has(current);
            if (proto._wvDefaultAttWired === WIRE_VERSION && topIsOurs) {
                proto._wvDefaultAttFn = current;
                return;
            }
            const weAreOutermost = current === proto._wvDefaultAttFn;

            // Only peel our own wrapper off when it is still the top one;
            // unwiring from underneath a foreign wrapper would break ITS chain.
            if (proto._wvDefaultAttWired && weAreOutermost) {
                this._wvUnwireDefaultAttachment();
            }
            const orig = proto.getBestAttachment;
            if (typeof orig !== "function") return;

            proto._wvOrigGetBestAttachment = orig;
            proto.getBestAttachment = async function (this: any, ...args: any[]) {
                try {
                    const lp: any = Zotero.Weavero && Zotero.Weavero.plugin;
                    if (lp && !lp._wvDestroyed) {
                        // Derived-fields layer: resident pickID, per-id
                        // notifier invalidation (2026-08-06).
                        const dp = lp._wvDefattDerived(this).pickID;
                        const chosen = dp != null ? Zotero.Items.get(dp) : null;
                        if (chosen && lp._wvIsFileAttachment(chosen)) return chosen;
                    }
                } catch (e) {
                    // Never let the override break opening an item.
                    Zotero.debug("[Weavero] getBestAttachment override err: " + e);
                }
                return orig.apply(this, args);
            };
            // Remember OUR function so a later "are we still outermost?"
            // check can tell our wrapper from a foreign one — and register it
            // in the persistent Set so even an OLDER one of ours is never
            // mistaken for foreign (see the adoption branch above).
            proto._wvDefaultAttFn = proto.getBestAttachment;
            fns.add(proto._wvDefaultAttFn);

            // The PLURAL is a separate upstream entry point, not a caller of
            // the singular -- upstream's getBestAttachment is the thin wrapper
            // over getBestAttachments(), so patching only the singular missed
            // every direct caller of the plural: the locate menu's "View in
            // Tab"/"View in Window" (locateMenu.js `_getFirstUsableItem`), its
            // external-viewer path, and clicking a citation WITH A LOCATOR in
            // a note (editorInstance.js). Those opened Zotero's heuristic pick
            // while double-click opened the user's -- two buttons, two files.
            //
            // HOIST rather than replace: the contract is "all usable file
            // attachments, best first", and callers legitimately walk the rest
            // (the external-viewer path looks for the first NON-native one).
            // Moving the pick to index 0 satisfies both.
            // Skip when OUR plural wrapper is already installed: the re-assert
            // path can reach here without an unwire (a foreign plugin wrapped
            // only the singular), and wrapping our own wrapper would both
            // stack a layer per re-assert and point _wvOrigGetBestAttachments
            // at ourselves, so a later unwire could never fully restore.
            const origPlural = proto.getBestAttachments;
            if (typeof origPlural === "function"
                && origPlural !== proto._wvDefaultAttPluralFn
                && !fns.has(origPlural)) {
                proto._wvOrigGetBestAttachments = origPlural;
                proto.getBestAttachments = async function (this: any, ...args: any[]) {
                    const list = await origPlural.apply(this, args);
                    try {
                        const lp: any = Zotero.Weavero && Zotero.Weavero.plugin;
                        if (lp && !lp._wvDestroyed && Array.isArray(list) && list.length > 1) {
                            const dp = lp._wvDefattDerived(this).pickID;
                            const chosen = dp != null ? Zotero.Items.get(dp) : null;
                            if (chosen && lp._wvIsFileAttachment(chosen)) {
                                const i = list.findIndex((a: any) => a && a.id === chosen.id);
                                if (i > 0) {
                                    const copy = list.slice();
                                    copy.splice(i, 1);
                                    copy.unshift(list[i]);
                                    return copy;
                                }
                            }
                        }
                    } catch (e) {
                        Zotero.debug("[Weavero] getBestAttachments override err: " + e);
                    }
                    return list;
                };
                proto._wvDefaultAttPluralFn = proto.getBestAttachments;
                fns.add(proto._wvDefaultAttPluralFn);
            }
            proto._wvDefaultAttWired = WIRE_VERSION;
            Zotero.debug("[Weavero] default-child override installed (v" + WIRE_VERSION + ")");
        } catch (e) {
            Zotero.debug("[Weavero] _wvWireDefaultAttachment err: " + e);
        }
    }

    /** The default first in getAttachments and getNotes (_wvWireDefaultAttachment). */
    _wvWireDefattHoists(): void {
        const proto: any = Zotero.Item && Zotero.Item.prototype;
        if (!proto) return;
        // HOIST (upstream zotero#3333's getAttachments sort, user-approved
        // 2026-08-05): the effective opener sorts FIRST in every consumer
        // of getAttachments — the item pane's attachments section and the
        // expanded items-tree children both follow it. Two prefs: the
        // explicit default (defattSortFirstDefault) and, when no explicit
        // pick applies, the AUTOMATIC winner (defattSortFirstAuto). Pure
        // reorder — same ids, nothing added or dropped — so exports and
        // other consumers see the same set.
        try {
            wvDefattLayerOn(proto, "getAttachments", "_wvDefattGetAttsFn", "_wvDefattOrigGetAtts", (origGetAtts, acts) => {
                return function (this: any, ...args: unknown[]) {
                    const ids = origGetAtts.apply(this, args) as number[];
                    try {
                        if (!acts() || _wvHoistBusy || !Array.isArray(ids) || ids.length < 2) return ids;
                        const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (!lp || lp._wvDestroyed || wvDefattInPlace(ids, this, lp)
                            || !lp._wvDefaultChildEnabled()) return ids;
                        if (!this.isRegularItem || !this.isRegularItem()) return ids;
                        _wvHoistBusy = true;
                        let hoistID: any = null;
                        try {
                            // Derived-fields layer (2026-08-06): one
                            // resident {pickID, autoID} per parent
                            // replaces the per-call child walks.
                            const d = lp._wvDefattDerived(this);
                            if (Zotero.Prefs.get("weavero.defattSortFirstDefault") !== false
                                    && d.pickID != null && ids.includes(d.pickID)) {
                                hoistID = d.pickID;
                            }
                            if (hoistID == null
                                    && Zotero.Prefs.get("weavero.defattSortFirstAuto") !== false
                                    && d.autoID != null && ids.includes(d.autoID)) {
                                hoistID = d.autoID;
                            }
                        } finally { _wvHoistBusy = false; }
                        if (hoistID != null && ids[0] !== hoistID) {
                            const rest = ids.filter((x: any) => x !== hoistID);
                            return [hoistID, ...rest];
                        }
                    } catch (e) { _wvHoistBusy = false; }
                    return ids;
                };
            });
        } catch (e) { Zotero.debug("[Weavero] getAttachments hoist wire err: " + e); }
        // The same hoist for a default NOTE (2026-11-20; MJT on the item
        // pane plan, "with default first same as in the items list"). The
        // items list opens a parent onto notes then attachments
        // (itemTreeRow.js getChildItems) and the item pane's Notes section
        // lists getNotes() (notesBox.js render): one rule serves both, as
        // the getAttachments hoist serves the attachments. No automatic
        // winner among notes, so defattSortFirstDefault alone.
        try {
            wvDefattLayerOn(proto, "getNotes", "_wvDefattGetNotesFn", "_wvDefattOrigGetNotes", (origGetNotes, acts) => {
                return function (this: any, ...args: unknown[]) {
                    const ids = origGetNotes.apply(this, args) as number[];
                    try {
                        if (!acts() || _wvHoistBusy || !Array.isArray(ids) || ids.length < 2) return ids;
                        const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (!lp || lp._wvDestroyed || wvDefattInPlace(ids, this, lp)
                            || !lp._wvDefaultChildEnabled()) return ids;
                        if (Zotero.Prefs.get("weavero.defattSortFirstDefault") === false) return ids;
                        if (!this.isRegularItem || !this.isRegularItem()) return ids;
                        _wvHoistBusy = true;
                        let pick: any = null;
                        try { pick = lp._wvDefattDerived(this).pickID; }
                        finally { _wvHoistBusy = false; }
                        if (pick != null && ids[0] !== pick && ids.includes(pick)) {
                            return [pick, ...ids.filter((x: any) => x !== pick)];
                        }
                    } catch (e) { _wvHoistBusy = false; }
                    return ids;
                };
            });
        } catch (e) { Zotero.debug("[Weavero] getNotes hoist wire err: " + e); }
    }

    // ---- Derived-fields layer (2026-08-06) --------------------------------
    // Zotero's own pattern applied to Weavero data: derive once into a
    // per-item RAM entry, invalidate through the notifier — but PER-ID
    // (the notifier says which items changed), not wholesale. First
    // resident field: the default-attachment pair {pickID, autoID} per
    // parent, because its consumers sit on the HOTTEST paths there are —
    // the items-list _renderCell wrap (every row paint while scrolling)
    // and the getAttachments hoist — and re-walked the children each call.

    /** {pickID, autoID, count} for a parent item, lazily derived and cached in
     *  `_wvDerivedDefatt`. pickID = the user's marked child (any openable
     *  kind — consumers re-check file-ness where they need it); autoID =
     *  the automatic heuristic winner among attachments; count = its
     *  attachments (not in the trash): the dimmed ▷ is drawn only when there
     *  is a choice to show (MJT 2026-11-22: "When only 1 attachment, no need
     *  to show the right arrow to say that it is the default attachment"). */
    _wvDefattDerived(parent: any): { pickID: number | null, autoID: number | null, count: number } {
        let m: Map<number, any> = this._wvDerivedDefatt;
        if (!m) m = this._wvDerivedDefatt = new Map();
        const id = parent && parent.id;
        if (id == null) return { pickID: null, autoID: null, count: 0 };
        const hit = m.get(id);
        if (hit) return hit;
        let pickID: number | null = null;
        let autoID: number | null = null;
        try {
            const p = this._wvGetDefaultChild(parent);
            pickID = p ? p.id : null;
        } catch (e) {}
        try {
            const a = this._wvBestAttachmentHeuristicSync(parent);
            autoID = a ? a.id : null;
        } catch (e) {}
        let count = 0;
        try { count = (parent.getAttachments(false) || []).length; } catch (e) {}
        const v = { pickID, autoID, count };
        m.set(id, v);
        return v;
    }

    /** Per-ID eviction: an item event evicts that item's entry AND its
     *  parent's (a child change moves the parent's derived pair). A
     *  DELETED id can't be resolved to a parent anymore — clear the map
     *  (rare, and correctness beats cleverness there). item-tag ids come
     *  as "itemID-tagID" composites. */
    _wvWireDerivedInvalidator(): void {
        try {
            const g: any = Zotero;
            if (g._wvDefattDerivedObsID) return;
            const obs = {
                notify: (_ev: string, _type: string, ids: any[]) => {
                    try {
                        const lp: any = Zotero.Weavero && Zotero.Weavero.plugin;
                        const m: Map<number, any> = lp && lp._wvDerivedDefatt;
                        if (!m || !m.size) return;
                        for (const raw of (ids || [])) {
                            // Notifier ids arrive as numbers OR strings
                            // (and "itemID-tagID" composites for item-tag)
                            // — coerce uniformly, or string ids silently
                            // skip eviction (caught live 2026-08-06).
                            const iid = typeof raw === "number"
                                ? raw
                                : parseInt(String(raw).split("-")[0], 10);
                            if (isNaN(iid)) continue;
                            m.delete(iid);
                            let it: any = null;
                            try { it = Zotero.Items.get(iid); } catch (e) {}
                            if (!it) { m.clear(); return; }
                            const pid = it.parentItemID;
                            if (pid) m.delete(pid);
                        }
                    } catch (e) {
                        try {
                            const lp: any = Zotero.Weavero && Zotero.Weavero.plugin;
                            if (lp && lp._wvDerivedDefatt) lp._wvDerivedDefatt.clear();
                        } catch (e2) {}
                    }
                },
            };
            g._wvDefattDerivedObsID = Zotero.Notifier.registerObserver(
                obs, ["item", "item-tag"], "weavero-defatt-derived", 95);
        } catch (e) {}
    }

    _wvUnwireDerivedInvalidator(): void {
        try {
            const g: any = Zotero;
            if (g._wvDefattDerivedObsID) {
                try { Zotero.Notifier.unregisterObserver(g._wvDefattDerivedObsID); } catch (e) {}
            }
            delete g._wvDefattDerivedObsID;
            this._wvDerivedDefatt = null;
        } catch (e) {}
    }

    /** Restore Zotero's own `getBestAttachment` (uninstall/test teardown). */
    _wvUnwireDefaultAttachment(): void {
        try {
            const proto: any = Zotero.Item && Zotero.Item.prototype;
            if (!proto) return;
            // The rest first, each by its own top-of-chain rule: another plugin's patch
            // over getBestAttachment ends this function early below, and left them on
            // after a disable (review 2026-12-23).
            wvDefattLayerOff(proto, "getAttachments", "_wvDefattGetAttsFn", "_wvDefattOrigGetAtts");
            wvDefattLayerOff(proto, "getNotes", "_wvDefattGetNotesFn", "_wvDefattOrigGetNotes");
            // Derived-fields layer: observer + resident map go with us.
            try { this._wvUnwireDerivedInvalidator(); } catch (e) {}
            this._wvUnwireDefattMarker();
            if (!proto._wvDefaultAttWired) return;
            // Unwind ONLY when our wrapper is the outermost one. If another
            // plugin wrapped over us, restoring our stashed original would
            // silently delete THEIR patch — the same trap PikaPei's own
            // unpatch declines ("modified by another plugin after us,
            // skipping restore"). Ours then stays in the chain but is inert:
            // it resolves the live plugin at call time and falls straight
            // through once `_wvDestroyed` is set (or the global is gone).
            if (proto.getBestAttachment !== proto._wvDefaultAttFn) {
                Zotero.debug("[Weavero] getBestAttachment wrapped by another plugin "
                    + "after us — leaving the chain intact");
                return;
            }
            if (typeof proto._wvOrigGetBestAttachment === "function") {
                proto.getBestAttachment = proto._wvOrigGetBestAttachment;
            }
            // Same rule for the plural: restore only if OUR wrapper is on top.
            if (typeof proto._wvOrigGetBestAttachments === "function"
                && proto.getBestAttachments === proto._wvDefaultAttPluralFn) {
                proto.getBestAttachments = proto._wvOrigGetBestAttachments;
            }
            delete proto._wvOrigGetBestAttachment;
            delete proto._wvOrigGetBestAttachments;
            delete proto._wvDefaultAttFn;
            delete proto._wvDefaultAttPluralFn;
            delete proto._wvDefaultAttWired;
        } catch (e) {
            Zotero.debug("[Weavero] _wvUnwireDefaultAttachment err: " + e);
        }
    }

    /** The ▷ marker wrap off each main window's ItemTree renderer prototype
     *  (_wvWireDefattMarker). Its own call in destroy(): it used to run only at
     *  the END of _wvUnwireDefaultAttachment, which returns early when
     *  getBestAttachment is not wired (the window table wires the marker on
     *  every window anyway) or is wrapped by another plugin -- and then a
     *  disable left the old instance's `_renderCell` on the prototype, called
     *  for every items-list cell: under zotero#6080 "can't access dead object"
     *  from itemTree.js renderCell on each repaint (canary 40b5f3a1 battery,
     *  2026-11-22). The prototype is reached from every items view of the
     *  window (each library tab's on a Zotero with its own windows), not the
     *  current one only. Guard: test/zz-stale-instance-calls.spec.js. */
    _wvUnwireDefattMarker(): void {
        try {
            for (const win of wvMainWins()) {
                const w: any = win;
                const zp: any = w.ZoteroPane;
                const views: any[] = [];
                try { if (zp && zp.itemsView) views.push(zp.itemsView); } catch (e) {}
                try { for (const v of (zp && zp.libraryViews) || []) { if (v && v.itemsView) views.push(v.itemsView); } } catch (e) {}
                const starts: any[] = [];
                for (const view of views) { try { starts.push(Object.getPrototypeOf(view)); } catch (e) {} }
                // The window's own ItemTree class (each window loads its own
                // module), for a window that shows no library view right now.
                try { const IT = typeof w.require === "function" ? w.require("zotero/itemTree") : null; if (IT && IT.prototype) starts.push(IT.prototype); } catch (e) {}
                const protos = new Set<any>();
                for (const start of starts) {
                    let itp: any = start;
                    while (itp && !Object.prototype.hasOwnProperty.call(itp, "_renderCell")) itp = Object.getPrototypeOf(itp);
                    if (itp) protos.add(itp);
                }
                for (const itp of protos) {
                    try {
                        wvDefattLayerOff(itp, "_renderCell", "_wvDefattRenderFn", "_wvDefattOrigRenderCell");
                    } catch (e) {}
                }
            }
        } catch (e) {}
    }

    /** Hide (or restore) the rival plugin's duplicate items-menu entry.
     *
     *  PikaPei's Default Attachment adds its own "Set Default" entry. With
     *  both plugins enabled the menu shows two near-identical actions, and
     *  clicking theirs writes only THEIR store (a pref up to 1.0.0, their own
     *  tag since 1.1.0) — so no Weavero marker tag appears and, while
     *  Weavero's pick stands, theirs is never opened. A real user hit exactly
     *  that on 2026-08-03 and reported the feature as broken.
     *
     *  Weavero's entry supersedes theirs (it covers notes and linked URLs
     *  too, and every selection that shows theirs also shows ours), so while
     *  Weavero's feature is ON we hide theirs. Element ids read from their
     *  v1.0.0 bundle and unchanged in v1.1.0 (src/modules/menu.ts:16-17):
     *  `${addonRef}-set-default-menuitem` / `-separator` with addonRef
     *  "defaultattachment".
     *
     *  TIMING: they set `hidden` themselves on EVERY popupshowing, so a hide
     *  from inside our own popupshowing handler only sticks if our listener
     *  happens to run after theirs — load-order dependent, the same trap as
     *  the getBestAttachment wrapper. Calling this from a MICROTASK instead
     *  runs it after every synchronous popupshowing listener has finished,
     *  but still before the popup paints, so it wins regardless of order and
     *  without a visible flicker.
     *
     *  Nothing needs to restore this on teardown in the normal case: once we
     *  stop hiding, their own popupshowing logic makes it visible again. The
     *  explicit `hide=false` path exists so a disable takes effect
     *  immediately rather than on the next right-click. */
    _wvHideRivalDefaultMenu(doc: any, hide: boolean): void {
        try {
            if (!doc) return;
            for (const id of ["defaultattachment-set-default-menuitem",
                              "defaultattachment-separator"]) {
                const el: any = doc.getElementById(id);
                if (el) el.hidden = !!hide;
            }
        } catch (e) {
            Zotero.debug("[Weavero] _wvHideRivalDefaultMenu err: " + e);
        }
    }

    /** Remove the items-menu entry and its listeners from `win`.
     *
     *  The listeners sit on `zotero-itemmenu`, a XUL element that OUTLIVES
     *  the plugin, so without this a disable leaves them attached: they would
     *  keep firing for a dead instance and re-adding the menu item. The
     *  wiring already stores its handler refs for exactly this reason (that
     *  is what makes a reload able to peel the previous build); teardown uses
     *  the same refs. */
    _wvUnwireDefaultChildMenu(win: any): void {
        try {
            const doc = win && win.document;
            if (!doc) return;
            const menu: any = doc.getElementById("zotero-itemmenu");
            if (!menu) return;
            if (menu._wvDefChildMenuHandlers) {
                try {
                    menu.removeEventListener("popupshowing",
                        menu._wvDefChildMenuHandlers.onShowing);
                    menu.removeEventListener("popuphidden",
                        menu._wvDefChildMenuHandlers.onHidden);
                } catch (e) {}
            }
            delete menu._wvDefChildMenuHandlers;
            delete menu._wvDefChildMenuWired;
            // A popup left open at disable time can still hold our entry.
            const stale = doc.getElementById("wv-itemmenu-open-by-default");
            if (stale) stale.remove();
            // Give the rival plugin its entry back immediately, rather than
            // leaving it hidden until its own next popupshowing restores it.
            this._wvHideRivalDefaultMenu(doc, false);
        } catch (e) {
            Zotero.debug("[Weavero] _wvUnwireDefaultChildMenu err: " + e);
        }
    }

    // ---- Hook 2: cooperative, inside Weavero's OWN viewItems wrapper ----

    /** Open the chosen child, if any. Returns true when it handled the open.
     *
     *  This is NOT a separate `viewItems` patch. Weavero already wraps
     *  `ZoteroPane.viewItems` in reader.ts (_wvSetupMultiOpenConsolidation),
     *  and that wrapper CACHES the pristine original
     *  (`orig = ZP._wvOrigViewItems || ZP.viewItems`) and re-wires from it —
     *  so a second wrapper layered on top is silently DISCARDED the next time
     *  reader.ts re-wires. Stacking cannot work; cooperating can. reader.ts
     *  therefore calls this helper at the top of its wrapper.
     *  (Diagnosed the hard way, 2026-08-03.)
     *
     *  Only the single-item case is intercepted: that is the double-click /
     *  Enter path this feature is about. Multi-item opens keep reader.ts's
     *  existing consolidation behaviour untouched. */
    async _wvTryOpenDefaultChild(zp: any, items: any[], event: any, options: any): Promise<boolean> {
        try {
            if (!zp || !Array.isArray(items) || items.length !== 1) return false;
            const item = items[0];
            if (!item || typeof item.isRegularItem !== "function" || !item.isRegularItem()) return false;
            const chosen = this._wvGetDefaultChild(item);
            if (!chosen) return false;
            this._wvDefAttTrace("open:default", {
                parent: item.key, chosen: chosen.key,
                kind: (typeof chosen.isNote === "function" && chosen.isNote()) ? "note" : "attachment",
            });

            // Once an open call has been ISSUED, this helper owns the outcome:
            // a throw past this point may have already opened something (e.g.
            // viewAttachment on a linked URL can fail after handing off to
            // loadURI), and returning false there would make the caller run
            // Zotero's normal open on top -- the user gets the chosen child
            // AND the heuristic pick. Opening nothing extra beats opening two.
            let issued = false;
            try {
                if (typeof chosen.isNote === "function" && chosen.isNote()) {
                    // The ONLY correct way to open a note tab — a bare
                    // Zotero_Tabs.add({type:"note"}) yields an editor-less shell.
                    issued = true;
                    await zp.openNote(chosen.id, { openInWindow: false });
                }
                else {
                    // Handles non-PDF files AND linked URLs.
                    issued = true;
                    await zp.viewAttachment(
                        chosen.id, event, options && options.noLocateOnMissing, options,
                    );
                }
            } catch (e) {
                Zotero.debug("[Weavero] _wvTryOpenDefaultChild open err: " + e);
                return issued;   // issued -> claim handled; never double-open
            }
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _wvTryOpenDefaultChild err: " + e);
            return false;   // fall through to normal opening
        }
    }

    /** Re-assert our `getBestAttachment` wrapper whenever ANOTHER plugin
     *  starts or stops.
     *
     *  Weavero's own startup re-assert only covers plugins that were already
     *  loaded, and the 3s/10s timers only cover a window load. A competitor
     *  installed, enabled or updated LATER simply wraps on top of us and wins.
     *  Not hypothetical: verified 2026-08-03 against PikaPei's Default
     *  Attachment v1.0.0 — installed into a running Zotero after Weavero, it
     *  took the outermost slot and Weavero's pick stopped being honoured.
     *
     *  Zotero.Plugins notifies observers AFTER the other plugin's own
     *  bootstrap method has run and been awaited (plugins.js, the observer
     *  loop at the end of `_callMethod`), so by the time `startup` reaches us
     *  their patch is already installed and our re-assert lands above it —
     *  keeping theirs as our fallback rather than discarding it.
     *
     *  The observer is stored on `Zotero`, which outlives the plugin, so a
     *  reload can peel the previous build's copy instead of stacking one per
     *  reload. */
    _wvWirePluginObserver(): void {
        try {
            const P: any = Zotero.Plugins;
            if (!P || typeof P.addObserver !== "function") return;
            const g: any = Zotero;
            if (g._wvDefAttPluginObserver) {
                if (g._wvDefAttPluginObserverVer === WIRE_VERSION) return;
                try { P.removeObserver(g._wvDefAttPluginObserver); } catch (e) {}
            }
            const reassert = (params: any) => {
                try {
                    // Never react to ourselves: our own startup already wires.
                    if (params && params.id === "weavero@mjthoraval") return;
                    // Resolve the LIVE plugin — this observer outlives builds.
                    const lp: any = Zotero.Weavero && Zotero.Weavero.plugin;
                    if (lp && !lp._wvDestroyed) lp._wvWireDefaultAttachment();
                } catch (e) {
                    Zotero.debug("[Weavero] plugin-observer re-assert err: " + e);
                }
            };
            const observer = { startup: reassert, shutdown: reassert };
            P.addObserver(observer);
            g._wvDefAttPluginObserver = observer;
            g._wvDefAttPluginObserverVer = WIRE_VERSION;
        } catch (e) {
            Zotero.debug("[Weavero] _wvWirePluginObserver err: " + e);
        }
    }

    /** Drop the plugin-lifecycle observer (shutdown path). */
    _wvUnwirePluginObserver(): void {
        try {
            const P: any = Zotero.Plugins;
            const g: any = Zotero;
            if (P && g._wvDefAttPluginObserver) {
                P.removeObserver(g._wvDefAttPluginObserver);
            }
            delete g._wvDefAttPluginObserver;
            delete g._wvDefAttPluginObserverVer;
        } catch (e) {
            Zotero.debug("[Weavero] _wvUnwirePluginObserver err: " + e);
        }
    }

    /** Reparent guard (2026-08-05, prompted by upstream PR zotero#3333's
     *  review): the marker tag TRAVELS with an attachment/note moved to a
     *  different parent, silently making it the NEW parent's default -- the
     *  upstream relation design clears the pick on reparent, and that is the
     *  right semantic: the choice belonged to the OLD parent. Detection needs
     *  the old parent, which a modify notification doesn't carry, so a
     *  session cache (attachment id -> parent id) is seeded from a tag scan
     *  at wire time and maintained on every observation; a marked child whose
     *  parent differs from the cached one gets its marker stripped. Covers
     *  same-device moves AND synced moves from another device (the incoming
     *  modify carries the new parent while the cache still holds the old).
     *  Observer + cache live on the Zotero global (versioned) so reloads
     *  peel the previous copy instead of stacking. */
    _wvWireReparentGuard(): void {
        try {
            const g: any = Zotero;
            if (g._wvDefattReparentObsID) {
                if (g._wvDefattReparentObsVer === WIRE_VERSION) return;
                try { Zotero.Notifier.unregisterObserver(g._wvDefattReparentObsID); } catch (e) {}
            }
            if (!g._wvDefattParentCache) g._wvDefattParentCache = new Map();
            const cache: Map<number, number | null> = g._wvDefattParentCache;
            // Seed: every currently-marked child across all libraries, its parent read in the DATABASE: Zotero loads a
            // library's items when it is first opened, and Items.get throws for them until then. Nothing was known of a
            // group not open at the start, and a default chosen there before the restart kept its mark under a new parent
            // (rolling review of 2026-12-27, 12271924-1 I1; seen in a real restart, Zotero 11.0 and 10.0.11, 2026-12-28).
            (async () => {
                try {
                    const of = (table: string) => "SELECT itemID, parentItemID FROM " + table
                        + " JOIN itemTags USING (itemID) JOIN tags USING (tagID) WHERE name=?";
                    const rows = await Zotero.DB.queryAsync(of("itemAttachments") + " UNION ALL " + of("itemNotes"), [OPEN_BY_DEFAULT_TAG, OPEN_BY_DEFAULT_TAG]);
                    for (const r of rows || []) if (!cache.has(r.itemID)) cache.set(r.itemID, r.parentItemID || null);
                } catch (e) {
                    Zotero.logError(e as Error);
                }
            })();
            const obs = {
                notify: (event: string, type: string, ids: any[]) => {
                    try {
                        if (type !== "item" || event !== "modify") return;
                        // Resolve the LIVE plugin -- the observer outlives builds.
                        const lp: any = Zotero.Weavero && Zotero.Weavero.plugin;
                        if (!lp || lp._wvDestroyed) return;
                        if (!lp._wvDefaultChildEnabled || !lp._wvDefaultChildEnabled()) return;
                        for (const id of (ids || [])) {
                            try {
                                const it: any = Zotero.Items.get(id);
                                if (!it) { cache.delete(id); continue; }
                                const isChildish = (typeof it.isAttachment === "function" && it.isAttachment())
                                    || (typeof it.isNote === "function" && it.isNote());
                                if (!isChildish) continue;
                                // The mark came or went by another way than the menu (Edit > Undo, the Tags box, a sync):
                                // what Zotero kept of the paper's file is asked again, as the menu does.
                                if (cache.has(id) !== !!lp._wvIsDefaultChild(it)) {
                                    const p = it.parentItemID && Zotero.Items.get(it.parentItemID);
                                    if (p && p.clearBestAttachmentState) p.clearBestAttachmentState();
                                }
                                if (!lp._wvIsDefaultChild(it)) { cache.delete(id); continue; }
                                const cur = it.parentItemID || null;
                                const prev = cache.has(id) ? cache.get(id) : undefined;
                                if (prev === undefined) { cache.set(id, cur); continue; }   // first sight
                                if (prev !== cur) {
                                    cache.delete(id);
                                    lp._wvDefAttTrace && lp._wvDefAttTrace("reparent:clear",
                                        { id, prevParent: prev, newParent: cur });
                                    Promise.resolve(lp._wvClearDefaultChild(it, false)).catch(() => {});
                                }
                            } catch (e) {}
                        }
                    } catch (e) {}
                },
            };
            g._wvDefattReparentObsID = Zotero.Notifier.registerObserver(obs, ["item"], "weavero-defatt-reparent");
            g._wvDefattReparentObsVer = WIRE_VERSION;
        } catch (e) {
            Zotero.debug("[Weavero] _wvWireReparentGuard err: " + e);
        }
    }

    /** ▷ MARKER (items list): the AUTOMATIC winner gets a dimmed hollow glyph
     *  before its title, so the user can always see what Zotero would open if
     *  the plugin's default were removed — the explicit pick already shows its
     *  ▶️ tag emoji natively, and a row that is BOTH stays ▶️-only. The
     *  ItemTree class is NOT on the Zotero global — itemTree.jsx loads into
     *  each window's scope — so the `_renderCell`-owning prototype is found by
     *  walking each window's live itemsView and patched per window (subclasses
     *  and rebuilt views share it via the chain). Live plugin + pref resolved
     *  per render; re-runnable (onMainWindowLoad calls it for new windows). */
    _wvWireDefattMarker(): void {
        try {
            const wins = wvMainWins();
            for (const win of wins) {
                try {
                    const view: any = (win as any).ZoteroPane && (win as any).ZoteroPane.itemsView;
                    if (!view) continue;
                    let proto: any = Object.getPrototypeOf(view);
                    while (proto && !Object.prototype.hasOwnProperty.call(proto, "_renderCell")) {
                        proto = Object.getPrototypeOf(proto);
                    }
                    if (!proto) continue;
                    wvDefattLayerOn(proto, "_renderCell", "_wvDefattRenderFn", "_wvDefattOrigRenderCell", (origRender, acts) => function (this: any, ...args: unknown[]) {
                        const [index, , , isFirstColumn] = args;
                        const cell = origRender.apply(this, args) as any;
                        try {
                            if (!isFirstColumn || !acts()) return cell;
                            const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            if (!lp || lp._wvDestroyed || !lp._wvDefaultChildEnabled()) return cell;
                            if (Zotero.Prefs.get("weavero.defattMarkAuto") === false) return cell;
                            const row: any = this.getRow && this.getRow(index);
                            const it: any = row && row.ref;
                            if (!it || !it.isAttachment || !it.isAttachment() || !it.parentItemID) return cell;
                            if (lp._wvIsDefaultChild(it)) return cell;   // ▶️ already tells the story
                            const parent: any = Zotero.Items.get(it.parentItemID);
                            if (!parent) return cell;
                            // Derived-fields layer: resident autoID beats a
                            // child-walk per row PAINT (2026-08-06).
                            // ... and only where there is a choice: a lone
                            // attachment gets no ▷ (MJT 2026-11-22).
                            const dd = lp._wvDefattDerived(parent);
                            if (dd.autoID !== it.id || !(dd.count > 1)) return cell;
                            const txt = cell.querySelector && cell.querySelector(".cell-text");
                            if (!txt || cell.querySelector(".wv-defatt-auto-glyph")) return cell;
                            const g = txt.ownerDocument.createElement("span");
                            g.className = "wv-defatt-auto-glyph";
                            g.textContent = DEFATT_AUTO_GLYPH + " ";
                            g.style.cssText = "opacity:.5;";
                            // The item pane's ▷ says the same (weavero.ftl).
                            g.setAttribute("title", wvAttr("weavero-defatt-mark-auto", "title") || "");
                            txt.parentNode.insertBefore(g, txt);
                        } catch (e) {}
                        return cell;
                    });
                } catch (e) {}
            }
        } catch (e) { Zotero.debug("[Weavero] _wvWireDefattMarker err: " + e); }
    }

    /** Drop the reparent guard (shutdown path). */
    _wvUnwireReparentGuard(): void {
        try {
            const g: any = Zotero;
            if (g._wvDefattReparentObsID) {
                try { Zotero.Notifier.unregisterObserver(g._wvDefattReparentObsID); } catch (e) {}
            }
            delete g._wvDefattReparentObsID;
            delete g._wvDefattReparentObsVer;
        } catch (e) {}
    }

    // ---- Migration from PikaPei/zotero-default-attachment -----------------

    /** Detect leftover data from the older PikaPei/zotero-default-attachment
     *  plugin and QUEUE THE QUESTION of what to do with it. Nothing is
     *  imported here — see `_wvApplyLegacyChoice`.
     *
     *  That plugin has TWO stores, both read here (`_wvLegacyPicks`):
     *   - 1.0.0, out of band, in one pref:
     *       extensions.zotero.defaultattachment.mappings
     *       -> JSON  { "<parentItemID>": <attachmentItemID>, ... }
     *     LOCAL numeric item IDs, not sync keys, so the mapping is only
     *     meaningful in the profile that wrote it. 1.1.0 still reads it and
     *     still writes it in a library where it cannot tag.
     *   - 1.1.0 (2026-10-28), in the library: its own automatic tag on the
     *     chosen FILE attachment, synced. Missed until 2026-11-28: the import
     *     read the pref only, so a pick made with 1.1.0 was never offered.
     *  (Both verified against its v1.1.0 source and shipped bundle.)
     *
     *  Runs ONCE per decision, guarded by `weavero.defaultChildMigrated`,
     *  which is set when the user ANSWERS -- or when the picks, synced in,
     *  show an Import made on another computer (`_wvLegacyDetect`). Without
     *  that guard an import would resurrect choices the user has since
     *  cleared, because the old plugin's pref and tags are never touched.
     *
     *  WEAVERO NEVER WRITES TO THAT PLUGIN'S DATA — not here, not on import,
     *  not on any path. Its pref and its tag are read-only to us, so choosing
     *  to keep using that plugin always works: turn Weavero's feature off and
     *  it behaves exactly as it did before Weavero was installed.
     *
     *  The run is kept on the instance (`_wvLegacyDetection`): the window's
     *  question waits for it (`_wvShowLegacyPrompt`). */
    _wvMigrateDefaultAttachmentPlugin(): Promise<any> {
        const P: any = this;
        const run: Promise<any> = P._wvLegacyDetect();
        P._wvLegacyDetection = run;
        return run;
    }

    /** The detection itself (`_wvMigrateDefaultAttachmentPlugin`). Async since
     *  it reads that plugin's tag picks, waiting for libraries to load
     *  (`_wvLegacyPicks`); it stops, writing nothing, when Weavero was shut
     *  down or reloaded meanwhile (src-ts-core.md: liveness after every
     *  await). */
    async _wvLegacyDetect(): Promise<any> {
        const P: any = this;
        const result: any = { ran: false, found: 0, migrated: 0, skipped: 0 };
        try {
            // Feature off: skip WITHOUT setting the run-once guard, so the
            // import still happens if the user enables it later. Setting the
            // guard here would silently lose their PikaPei picks forever.
            if (!this._wvDefaultChildEnabled()) return result;
            if (Zotero.Prefs.get("weavero.defaultChildMigrated")) return result;
            result.ran = true;
            // ASK, don't act. Importing silently would be wrong in two very
            // ordinary cases: the user may only have been TRYING that plugin
            // and want none of it, or may prefer to keep using it — and an
            // import writes tags to their library and queues those items for
            // sync, which is not something to do on their behalf uninvited.
            //
            // So this run only COUNTS what is there and queues the question.
            // Nothing is imported, and the run-once guard is not spent, until
            // the user answers (see `_wvApplyLegacyChoice`) -- or the picks
            // show an Import made on another computer (below).
            //
            // It counts only the picks that still NEED Weavero ("todo" in
            // `_wvLegacyPickState`). Its tag syncs, and so does Weavero's
            // mark: on a second computer every pick can be Weavero's already,
            // or be superseded by a Weavero choice, and a pick in a library
            // the user cannot edit can never be written. Counting those asked
            // at every start (review of defatt11.1, 2026-11-28). A count an
            // earlier start queued is withdrawn when nothing is left to ask,
            // and so is a question already on screen.
            const { picks, stopped } = await this._wvLegacyPicks();
            if (stopped || wvLivePlugin() !== P) {
                result.stopped = true;
                return result;
            }
            // found: still to do (asked about). imported: its child carries
            // Weavero's mark already, what an Import writes. waiting: Weavero
            // cannot write it YET ("readOnly", or unreadable now: "error").
            let found = 0, imported = 0, waiting = 0;
            for (const p of picks) {
                const state = this._wvLegacyPickState(p).state;
                if (state === "todo") found++;
                else if (state === "alreadyMarked") imported++;
                else if (state === "readOnly" || state === "error") waiting++;
            }
            result.found = found;
            result.imported = imported;
            result.waiting = waiting;
            if (found) {
                Zotero.Prefs.set("weavero.defaultChildLegacyPending", found);
                Zotero.debug("[Weavero] legacy default-attachment data found: "
                    + found + " pick(s) — awaiting the user's choice");
            }
            else {
                Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
                // A question an earlier count put on screen has nothing left
                // to do: answering it gave "Imported 0 picks", or switched
                // Weavero's feature off for nothing (review of defatt11.2).
                wvDefattWithdrawQuestion();
                // Picks imported -- their child carries Weavero's mark too --
                // and none left to do: an Import was made, on another computer
                // as a rule, since the plugin's tag and Weavero's mark sync
                // while this guard is a LOCAL pref. Take it as the answer here
                // too. Without that, a computer that never answered kept
                // looking at every start, and once the user cleared one of
                // those Weavero picks (only Weavero's mark goes, the plugin's
                // tag stays) it offered the pick back, and Import wrote the
                // cleared choice into the synced library (review of
                // defatt11.2, 2026-11-28).
                // ONLY that is proof. A pick a DIFFERENT Weavero choice
                // supersedes is not: that choice may have been made on its
                // own, with no question answered anywhere, and taking it as
                // the answer dropped every pick made later with that plugin
                // (review of defatt11.3). It neither asks nor answers; cleared
                // later, it is offered.
                // A pick Weavero cannot write yet (`waiting`: "readOnly", or
                // "error") keeps the question open, so it is offered once it
                // can be written. ACCEPTED TRADE-OFF (review of defatt11.4):
                // two rare cases pull opposite ways, and this rule takes the
                // first. Spending the guard beside a waiting pick would drop
                // that pick for good on this computer. Keeping it open brings
                // the defatt11.2 bug back here: a computer that never answered,
                // with picks imported elsewhere AND one waiting (one Zotero
                // would not let Weavero write; since My Library only, a
                // group's picks never wait), keeps looking at every start; once the user
                // clears one of the imported Weavero choices, on any computer
                // (only Weavero's mark goes, that plugin's tag stays), a later
                // start here counts that pick as "todo" and asks, and Import
                // writes the cleared choice back into the synced library. It
                // lasts until the guard is spent: by an answer here that spends
                // it (`_wvApplyLegacyChoice`), or by a start that finds picks
                // imported, none to do and none waiting. The answering
                // computer makes no such promise: `_wvApplyLegacyChoice`
                // spends the guard on any Import that wrote a pick, waiting
                // picks or not, so a pick still waiting there is not offered
                // later.
                // Other trade-offs: the same child picked in both plugins,
                // each on its own, reads as an Import too; once spent, picks
                // made with that plugin LATER are no longer offered here (the
                // README tells the user to reset this pref to be asked once
                // more). Stale pref ids ("missing", "trashed", "reparented")
                // count for nothing either way.
                if (imported && !waiting) {
                    Zotero.Prefs.set("weavero.defaultChildMigrated", true);
                    Zotero.Prefs.set("weavero.defaultChildLegacyChoice", "synced");
                    result.synced = true;
                    Zotero.debug("[Weavero] legacy default-attachment picks imported elsewhere ("
                        + imported + "): taken as answered");
                }
            }
        } catch (e) {
            Zotero.debug("[Weavero] _wvMigrateDefaultAttachmentPlugin err: " + e);
        }
        return result;
    }

    /** Re-offer the import the moment the feature is switched back ON.
     *
     *  Someone who first chose "keep using the other plugin" and later changes
     *  their mind would otherwise have to restart before Weavero looked at the
     *  legacy data again — and would have no idea that was required. Watching
     *  the pref makes the offer appear as soon as they flip the switch.
     *
     *  Fires only when the pref becomes TRUE and no decision has been
     *  recorded; detection itself returns early while the feature is off, so
     *  toggling cannot produce a recurring prompt. When it becomes FALSE, a
     *  question on screen is withdrawn from every main window. */
    _wvWireDefaultChildPrefWatch(): void {
        try {
            // The observer HANDLE lives on the Zotero global, like every other
            // long-lived hook in this module (`_wvDefAttPluginObserver`,
            // `_wvDefaultAttWired`) -- the observer itself outlives the plugin
            // instance, so an instance-scoped handle is lost with the instance
            // whenever destroy() does not complete the unregister, leaving the
            // observer unreachable forever and a second one stacking on the
            // next wire (each stacked copy would run the migration + legacy
            // prompt once per pref flip). Versioned so a new build re-wires.
            const g: any = Zotero;
            if (g._wvDefChildPrefObs) {
                if (g._wvDefChildPrefObsVer === WIRE_VERSION) return;
                try { Zotero.Prefs.unregisterObserver(g._wvDefChildPrefObs); } catch (e) {}
                delete g._wvDefChildPrefObs;
            }
            g._wvDefChildPrefObsVer = WIRE_VERSION;
            g._wvDefChildPrefObs = Zotero.Prefs.registerObserver(
                "weavero.enableDefaultChild",
                () => {
                    try {
                        // Resolve live — this observer outlives builds.
                        const lp: any = Zotero.Weavero && Zotero.Weavero.plugin;
                        if (!lp || lp._wvDestroyed) return;
                        if (!lp._wvDefaultChildEnabled()) {
                            // Switched off: a question on screen goes too
                            // (`_wvShowLegacyPrompt` asks nothing while the
                            // feature is off); it comes back with the feature.
                            wvDefattWithdrawQuestion();
                            return;
                        }
                        if (Zotero.Prefs.get("weavero.defaultChildMigrated")) return;
                        Promise.resolve(lp._wvMigrateDefaultAttachmentPlugin()).then(() => {
                            const w = Zotero.getMainWindow();
                            if (w) lp._wvShowLegacyPrompt(w);
                        }).catch(() => {});
                    } catch (e) {
                        Zotero.debug("[Weavero] defaultChild pref watch err: " + e);
                    }
                },
            );
        } catch (e) {
            Zotero.debug("[Weavero] _wvWireDefaultChildPrefWatch err: " + e);
        }
    }

    /** Drop the pref watcher (shutdown path). */
    _wvUnwireDefaultChildPrefWatch(): void {
        const g: any = Zotero;
        try {
            if (g._wvDefChildPrefObs) Zotero.Prefs.unregisterObserver(g._wvDefChildPrefObs);
        } catch (e) { /* already gone */ }
        try { delete g._wvDefChildPrefObs; delete g._wvDefChildPrefObsVer; } catch (e) {}
    }

    /** The tag that plugin marks a pick with, read the way it reads it
     *  (v1.1.0 default-attachment.ts:12-21, useTag / markerTag): its
     *  `.tagName` pref trimmed, "default-attach" when unset or blank; null
     *  when its `.useTag` pref is false, since it then ignores its tags and
     *  reads its pref picks only (getPreferredAttachment, :77). Without the
     *  plugin installed both prefs are unset, so the defaults apply -- the
     *  case of a library synced from a computer that has it. READ-ONLY. */
    _wvRivalDefaultTag(): string | null {
        try {
            if (Zotero.Prefs.get(RIVAL_PREF + ".useTag", true) === false) return null;
            const name = String(Zotero.Prefs.get(RIVAL_PREF + ".tagName", true) ?? "").trim();
            return name || RIVAL_DEFAULT_TAG;
        } catch (e) {
            return RIVAL_DEFAULT_TAG;
        }
    }

    /** Every pick that plugin holds, ONE per parent item, as
     *  { parentID, attID, source: "pref" | "tag" }, plus whether its pref was
     *  unparsable. READ-ONLY, like every access Weavero makes to its data.
     *
     *  Its pref picks are listed as stored, unvalidated (the import checks
     *  each). Its tag picks follow its own reader (v1.1.0
     *  default-attachment.ts:50-59, getTaggedAttachment): a non-trashed FILE
     *  attachment carrying the tag (any tag type), the first in the parent's
     *  getAttachments() order when several do. For a parent with both kinds
     *  the precedence is the plugin's (getPreferredAttachment, :76-82):
     *  where it can tag (an editable library with editable files) the tag
     *  wins (:78-79); elsewhere its pref pick wins while it is VALID and the
     *  tag pick takes over when it is not (:81, `getMappedAttachment(parent)
     *  ?? getTaggedAttachment(parent)`; getMappedAttachment, :61-69, returns
     *  null for a child gone, trashed or moved to another item). Keeping a
     *  stale pref pick there hid the tag pick the plugin opens (review of
     *  defatt11.2, 2026-11-28). A library the user cannot edit is not
     *  scanned for tags: Weavero could not write its mark there either.
     *
     *  MY LIBRARY ONLY (MJT 2026-12-20 12:18, "My Library only
     *  (Recommended)"). A group's picks were made by whoever used that plugin
     *  in the group, and importing them wrote Weavero's mark into the shared
     *  library for every member. So neither store reaches beyond My Library:
     *  only My Library is scanned for its tag, and a pref pick whose item
     *  lives in a group is dropped here (`otherLibrary` counts them, for the
     *  log). Neither is counted, asked about or written, and that plugin's
     *  data in the group stays as it is. `_wvLegacyPickState` refuses any
     *  pick outside My Library as well, so no caller can write to a group.
     *
     *  Every library a pick lives in has its items LOADED on return. Zotero
     *  loads items per library, lazily (zotero.js init loads collections and
     *  searches only; Library.waitForDataLoad), and Items.get on an id that
     *  is registered but not loaded yet THROWS (UnloadedDataException,
     *  dataObjects.js get). Detection runs right after Zotero's init, before
     *  a group -- or My Library -- may have its items: one tag pick there
     *  threw out of this scan, detection reported 0 (the pref picks lost with
     *  it) and the import rejected as a whole (review of defatt11.1,
     *  2026-11-28; bookmarks.ts `_bmPreloadTargets` meets the same trap).
     *
     *  `stopped`: Weavero was shut down or reloaded during one of those
     *  waits. No pick is returned then, and the caller acts on none. */
    async _wvLegacyPicks(): Promise<{ picks: any[], unparsable: boolean, otherLibrary: number, stopped?: boolean }> {
        const P: any = this;
        const byParent = new Map<string, any>();
        let unparsable = false;
        let otherLibrary = 0;
        const userLib = Zotero.Libraries.userLibraryID;
        const gone = () => wvLivePlugin() !== P;
        const stop = () => ({ picks: [] as any[], unparsable, otherLibrary, stopped: true });
        // Its getMappedAttachment (v1.1.0 default-attachment.ts:61-69): a
        // pref pick counts while its child exists, is not in the trash and
        // still has that parent.
        const prefPickValid = (p: any, parent: any): boolean => {
            try {
                if (!p || !p.attID || !parent) return false;
                const a: any = Zotero.Items.get(Number(p.attID));
                return !!(a && !a.deleted && a.parentItemID === parent.id);
            }
            catch (e) {
                return false;
            }
        };
        const waited = new Set<number>();
        const ensureLoaded = async (libraryID: number) => {
            if (waited.has(libraryID)) return;
            waited.add(libraryID);
            try {
                const lib: any = Zotero.Libraries.get(libraryID);
                if (lib && typeof lib.waitForDataLoad === "function") await lib.waitForDataLoad("item");
            }
            catch (e) {
                Zotero.debug("[Weavero] legacy picks: items of library " + libraryID + " not loaded: " + wvTabSessionErrText(e));
            }
        };
        let raw: any = null;
        try { raw = Zotero.Prefs.get(RIVAL_PREF + ".mappings", true); } catch (e) { /* absent */ }
        if (raw) {
            let m: any = null;
            try { m = JSON.parse(String(raw)); } catch (e) { unparsable = true; }
            if (m && typeof m === "object" && !Array.isArray(m)) {
                for (const k of Object.keys(m)) {
                    // Its ids are local: their library is known without
                    // loading the item (getLibraryAndKeyFromID). An id this
                    // profile does not know stays listed (the import reports
                    // it "missing"); one in a group is dropped (My Library
                    // only, above).
                    let lk: any = null;
                    try { lk = Zotero.Items.getLibraryAndKeyFromID(Number(m[k])); }
                    catch (e) { /* the import reports it */ }
                    if (lk && lk.libraryID !== userLib) {
                        otherLibrary++;
                        continue;
                    }
                    byParent.set(String(k), { parentID: k, attID: m[k], source: "pref" });
                    if (lk) await ensureLoaded(lk.libraryID);
                    if (gone()) return stop();
                }
            }
        }
        const tag = this._wvRivalDefaultTag();
        let tagID: any = false;
        // false = no item anywhere carries that tag: no query at all.
        try { if (tag) tagID = Zotero.Tags.getID(tag); } catch (e) { /* tags not loaded */ }
        if (tagID) {
            const kids = new Map<number, any[]>();
            // My Library only (above): a group's tag picks are not even read.
            const userLibrary = Zotero.Libraries.get(userLib);
            for (const lib of (userLibrary ? [userLibrary] : [])) {
                let editable = false;
                try { editable = !!(lib as any).editable; } catch (e) {}
                if (!editable) continue;
                let ids: number[] = [];
                try { ids = (await Zotero.Tags.getTagItems(lib.libraryID, tagID)) || []; } catch (e) {}
                if (gone()) return stop();
                if (!ids.length) continue;
                await ensureLoaded(lib.libraryID);
                if (gone()) return stop();
                for (const id of ids) {
                    try {
                        const it: any = Zotero.Items.get(id);
                        if (!it || it.deleted || !it.parentItemID || !this._wvIsFileAttachment(it)) continue;
                        const list = kids.get(it.parentItemID) || [];
                        list.push(it);
                        kids.set(it.parentItemID, list);
                    }
                    catch (e) {
                        Zotero.debug("[Weavero] legacy picks: tagged item " + id + " skipped: " + wvTabSessionErrText(e));
                    }
                }
            }
            for (const [pid, list] of kids) {
                let parent: any = null;
                try { parent = Zotero.Items.get(pid); } catch (e) { /* same library: loaded above */ }
                let pick = list[0];
                if (list.length > 1) {
                    try {
                        const order: number[] = parent.getAttachments();
                        const rank = (a: any) => { const i = order.indexOf(a.id); return i < 0 ? order.length : i; };
                        pick = list.slice().sort((a, b) => rank(a) - rank(b))[0];
                    } catch (e) { /* children not loaded: keep the first */ }
                }
                const key = String(pid);
                let tagWins = true;
                try { tagWins = !!(parent.library.editable && parent.library.filesEditable); } catch (e) {}
                if (!tagWins && byParent.has(key) && prefPickValid(byParent.get(key), parent)) continue;
                byParent.set(key, { parentID: pid, attID: pick.id, source: "tag" });
            }
        }
        if (otherLibrary) {
            Zotero.debug("[Weavero] legacy picks: " + otherLibrary
                + " pref pick(s) in a group library left alone (My Library only)");
        }
        return { picks: [...byParent.values()], unparsable, otherLibrary };
    }

    /** What one of that plugin's picks (from `_wvLegacyPicks`, whose
     *  libraries are loaded) still asks of Weavero. READ-ONLY.
     *    "todo"          -- Weavero can mark its child: the only state
     *                       detection counts and the import writes;
     *    "alreadyMarked" -- its child carries Weavero's mark already (both
     *                       tags synced from a computer that imported);
     *    "superseded"    -- the item has a DIFFERENT Weavero choice, never
     *                       overwritten: `_wvSetDefaultChild` clears siblings,
     *                       so importing would silently replace a deliberate
     *                       choice;
     *    "missing" / "trashed" / "reparented" -- its ids are LOCAL and may
     *                       be stale (item deleted, merged, or re-parented);
     *    "otherLibrary"  -- its child is not in My Library: never counted,
     *                       asked about or written (My Library only,
     *                       `_wvLegacyPicks`; this is the second lock);
     *    "readOnly"      -- Zotero would refuse the write (item.js
     *                       isEditable: the library, or a stored file in a
     *                       group whose files the user cannot edit);
     *    "error"         -- its item could not be read. */
    _wvLegacyPickState(pick: any): { state: string, att: any } {
        try {
            // The library first, from the id alone: `Items.get` THROWS for an item
            // of a group not loaded yet, which would read as "error" (waiting)
            // instead of "otherLibrary" (DEC-defatt-S1; review of 2026-12-20).
            let idLib: { libraryID: number } | false | null = null;
            try { idLib = Zotero.Items.getLibraryAndKeyFromID(pick.attID) as { libraryID: number } | false; } catch (e) {}
            if (idLib && idLib.libraryID !== Zotero.Libraries.userLibraryID) return { state: "otherLibrary", att: null };
            const att: any = Zotero.Items.get(pick.attID);
            if (!att) return { state: "missing", att: null };
            if (att.libraryID !== Zotero.Libraries.userLibraryID) return { state: "otherLibrary", att };
            if (att.deleted) return { state: "trashed", att };
            if (String(att.parentID) !== String(pick.parentID)) return { state: "reparented", att };
            if (this._wvIsDefaultChild(att)) return { state: "alreadyMarked", att };
            if (this._wvParentHasDefault(att)) return { state: "superseded", att };
            if (!att.isEditable()) return { state: "readOnly", att };
            return { state: "todo", att };
        }
        catch (e) {
            Zotero.debug("[Weavero] legacy pick " + (pick && pick.attID) + " unreadable: " + wvTabSessionErrText(e));
            return { state: "error", att: null };
        }
    }

    /** Is that plugin still RUNNING in this window?
     *
     *  Detected from the menu item it creates at startup rather than through
     *  AddonManager: the element's presence proves the plugin actually
     *  started, which is the thing that matters here — an installed-but-
     *  disabled plugin should be treated as gone. */
    _wvRivalDefaultPluginActive(win: any): boolean {
        try {
            const doc = win && win.document;
            return !!(doc && doc.getElementById("defaultattachment-set-default-menuitem"));
        } catch (e) {
            return false;
        }
    }

    /** Record the user's answer about the old plugin's leftover data.
     *
     *  `choice`:
     *    "import" — convert its picks into Weavero tags (its own data is
     *               still left exactly as it was);
     *    "skip"   — ignore them; the user was only trying that plugin;
     *    "other"  — they prefer that plugin, so switch Weavero's feature OFF.
     *               That restores their plugin completely: Weavero stops
     *               overriding getBestAttachment, stops hiding its menu
     *               entry, and never touched its data in the first place.
     *
     *  Every branch spends the run-once guard, so the question is asked once
     *  and answered once. Weavero writes NOTHING to the other plugin's pref
     *  in any branch. */
    async _wvApplyLegacyChoice(choice: string): Promise<any> {
        const P: any = this;
        // An answer in progress, until this call ends: no window asks
        // meanwhile (`_wvShowLegacyPrompt`). The pending count stays queued
        // until the end, so a main window that finished loading during an
        // Import asked again from its window load -- Keep using Default
        // Attachment there switched the feature off right after the import,
        // Import there ran a second one beside it (review of defatt11.4). A
        // counter, not a flag: one answer's end must not lift another's.
        P._wvLegacyAnswering = (Number(P._wvLegacyAnswering) || 0) + 1;
        const res: any = { choice, migrated: 0, superseded: 0 };
        try {
            // Answered: the question leaves EVERY main window, not only the
            // one answered in (whose toast removed itself), and before the
            // import's first await; with the counter above, no other window
            // can answer meanwhile. On Zotero 11 a cold start restores several
            // main windows, each asking from its window load: Import there ran
            // the import again ("Imported 0 picks"), Keep using Default
            // Attachment there switched the feature off right after an import
            // (review of defatt11.3).
            wvDefattWithdrawQuestion();
            if (choice === "import") {
                const imp = await this._wvImportLegacyMappings();
                // Shut down or reloaded meanwhile: record no answer, the next
                // instance asks again.
                if (imp.stopped || wvLivePlugin() !== this) {
                    res.stopped = true;
                    return res;
                }
                res.migrated = imp.migrated;
                res.superseded = imp.superseded;
                res.alreadyMarked = imp.alreadyMarked;
                // `found` feeds the importedNothing check below; it was never
                // copied, so a fully failed import still spent the run-once
                // offer (survey 2026-10-06).
                res.found = imp.found;
                res.unresolved = imp.unresolved;
            }
            else if (choice === "other") {
                // Hand the feature back. Existing Weavero marks are left in
                // place: they are inert while the feature is off, and come
                // back if the user changes their mind.
                Zotero.Prefs.set("weavero.enableDefaultChild", false);
            }
            // "other" deliberately does NOT spend the run-once guard. It means
            // "not now, I'm using the other plugin" — not "never". If the user
            // later switches Weavero's feature back on, the offer to bring
            // their picks across must still be there, otherwise choosing the
            // other plugin once would silently forfeit the import forever.
            // While the feature is off, detection returns early, so this
            // cannot turn into a recurring prompt.
            // Don't spend the run-once guard on an import that found picks
            // but wrote none (every write failed — read-only library, DB
            // error): the offer would never come back and the user would be
            // told nothing went wrong. Their data is untouched in the other
            // plugin's pref, so retrying later is safe and correct.
            // A pick already Weavero's, or superseded by a Weavero choice, is
            // RESOLVED, not failed: an import that found only those has
            // nothing left to do. Keeping the offer for them asked again at
            // every start, with an "Imported 0 picks" toast, on a computer
            // that received both plugins' tags by sync (review of defatt11.1,
            // 2026-11-28). A pick Weavero cannot write (stale ids, a library
            // the user cannot edit) keeps the offer, as before: detection does
            // not ask about it, so it comes back only if it becomes writable
            // -- and while one is not writable YET, detection does not take
            // picks imported beside it as the answer (`_wvLegacyDetect`).
            const resolved = (Number(res.alreadyMarked) || 0) + (Number(res.superseded) || 0);
            const importedNothing = choice === "import"
                && res && res.found > 0 && res.migrated === 0 && resolved < res.found;
            if (choice !== "other" && !importedNothing) {
                Zotero.Prefs.set("weavero.defaultChildMigrated", true);
            }
            Zotero.Prefs.set("weavero.defaultChildLegacyChoice", String(choice));
            Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
            Zotero.debug("[Weavero] legacy default-attachment choice: " + choice
                + " (" + res.migrated + " imported)");
        } catch (e) {
            Zotero.debug("[Weavero] _wvApplyLegacyChoice err: " + e);
        }
        finally {
            P._wvLegacyAnswering = Math.max(0, (Number(P._wvLegacyAnswering) || 0) - 1);
        }
        return res;
    }

    /** Ask what to do with the old plugin's leftover data, if that question
     *  is still pending.
     *
     *  Called from window load (and from startup for windows already open),
     *  because detection runs before any main window may exist.
     *
     *  Shows what THIS start's detection found: it waits for that run first
     *  (`_wvLegacyDetection`). Detection is async (it waits for libraries to
     *  load), and on Zotero 11 the boot window's onMainWindowLoad comes when
     *  its first library view has loaded (libraryView.js ->
     *  Plugins.notifyMainWindowLoad), which can be while detection still
     *  runs: the window read the count an EARLIER start had queued and showed
     *  a question with nothing left to do (review of defatt11.2, 2026-11-28).
     *  A question already on screen is withdrawn by detection itself when it
     *  finds nothing to ask (`wvDefattWithdrawQuestion`), from every main
     *  window once answered (`_wvApplyLegacyChoice`), and when the feature is
     *  switched off (`_wvWireDefaultChildPrefWatch`); nothing is asked while
     *  it is off, nor while an answer runs (`_wvLegacyAnswering`).
     *
     *  A DECISION, not a notice, and deliberately so: importing writes tags
     *  to the user's library and queues those items for sync. Doing that
     *  uninvited is wrong when they may only have been TRYING that plugin, or
     *  may prefer to keep using it.
     *
     *  STICKY and answer-backed: the pending pref is cleared only when an
     *  option is chosen, so closing the window or ignoring it brings the
     *  question back next start rather than silently defaulting to anything.
     *
     *  The third option only appears when that plugin is actually RUNNING —
     *  offering "keep using it" for a plugin that is gone would be nonsense,
     *  and the wording changes to match. */
    async _wvShowLegacyPrompt(win: any): Promise<void> {
        const P: any = this;
        try {
            // The latest run: a pref flip can start another while this waits.
            let seen: any = null;
            while (P._wvLegacyDetection && P._wvLegacyDetection !== seen) {
                seen = P._wvLegacyDetection;
                try { await seen; } catch (e) { /* detection logs its own */ }
            }
            if (wvLivePlugin() !== P) return;
            // Not while the feature is off: detection does not run then, so
            // the count is an EARLIER start's, and Import would write inert
            // marks and spend the offer the README promises back when the
            // feature returns (the pref watch asks then). Review of
            // defatt11.3.
            if (!this._wvDefaultChildEnabled()) return;
            // Not while an answer runs (`_wvApplyLegacyChoice`): the pending
            // count is still queued, and a second answer would act on it.
            // Nothing below awaits, so no answer can start between here and
            // the toast.
            if (P._wvLegacyAnswering) return;
            const n = Number(Zotero.Prefs.get("weavero.defaultChildLegacyPending") || 0);
            if (!n) return;
            const doc = win && !win.closed && win.document;
            if (!doc || doc.getElementById(DEFATT_NOTICE_ID)) return;

            const active = this._wvRivalDefaultPluginActive(win);
            const lines = active
                ? [wvStr("weavero-defatt-legacy-running", { count: n }),
                   wvStr("weavero-defatt-legacy-running-offer"),
                   wvStr("weavero-defatt-legacy-question")]
                : [wvStr("weavero-defatt-legacy-leftover", { count: n }),
                   wvStr("weavero-defatt-legacy-leftover-offer"),
                   wvStr("weavero-defatt-legacy-question")];

            const apply = (choice: string) => {
                const lp: any = Zotero.Weavero && Zotero.Weavero.plugin;
                if (!lp) return;
                Promise.resolve(lp._wvApplyLegacyChoice(choice)).then((r: any) => {
                    if (wvLivePlugin() !== lp) return;
                    const msg = choice === "import"
                        ? [wvStr("weavero-defatt-imported", { count: Number(r.migrated) || 0, tag: OPEN_BY_DEFAULT_TAG }),
                           wvStr("weavero-defatt-imported-note")]
                        : choice === "other"
                            ? [wvStr("weavero-defatt-other-off"),
                               wvStr("weavero-defatt-other-keeps"),
                               wvStr("weavero-defatt-other-back")]
                            : [wvStr("weavero-defatt-skipped"),
                               wvStr("weavero-defatt-skipped-hint")];
                    lp._wvToast(wvStr("weavero-defatt-result-title"), msg,
                        { id: DEFATT_NOTICE_ID, accent: "info", win, autoCloseMs: 15000 });
                }).catch(() => {});
            };

            const actions: any[] = [
                { label: wvStr("weavero-defatt-legacy-import"), onClick: () => apply("import") },
                { label: wvStr("weavero-defatt-legacy-skip"), onClick: () => apply("skip") },
            ];
            if (active) {
                actions.push({
                    label: wvStr("weavero-defatt-legacy-keep"),
                    onClick: () => apply("other"),
                });
            }

            const box: any = this._wvToast(wvStr("weavero-defatt-legacy-title"), lines, {
                id: DEFATT_NOTICE_ID,
                accent: "info",
                win,
                actions,
            });
            if (box) box.setAttribute(DEFATT_QUESTION_ATTR, "true");
        } catch (e) {
            Zotero.debug("[Weavero] _wvShowLegacyPrompt err: " + e);
        }
    }

    /** Read that plugin's picks (its pref AND, since its 1.1.0, its tag --
     *  `_wvLegacyPicks`) and mark every one it can, WITHOUT touching the
     *  run-once guard. Kept separate from `_wvMigrateDefaultAttachmentPlugin`
     *  so the import itself stays callable and testable independently of the
     *  guard that decides *when* it runs.
     *
     *  Reports `unresolved` — entries that could NOT be turned into a Weavero
     *  mark, with the reason: their attachment is gone, trashed, or
     *  re-parented, in a library the user cannot edit ("readOnly"), or its
     *  write failed. Weavero leaves that plugin's pref and tags alone in every
     *  case, so those picks simply stay where they are; the site page
     *  features/default-attachment explains removing that data by hand.
     *  `skipped` counts them plus entries that were already marked or
     *  superseded (both harmless). */
    async _wvImportLegacyMappings(): Promise<any> {
        const out: any = {
            found: 0, migrated: 0, skipped: 0,
            alreadyMarked: 0, superseded: 0, unresolved: [],
        };
        const { picks, unparsable, stopped } = await this._wvLegacyPicks();
        if (stopped) {
            // Weavero went away while the libraries loaded: write nothing.
            out.stopped = true;
            return out;
        }
        if (unparsable) {
            Zotero.debug("[Weavero] default-attachment migration: unparsable pref");
            // An unparsable pref is unresolved by definition: nothing in it
            // can be trusted, so nothing is imported from it (its tag picks
            // still are).
            out.unresolved.push({ parentID: null, attID: null, reason: "unparsable" });
        }

        for (const pick of picks) {
            const { parentID, attID } = pick;
            out.found++;
            try {
                // Validate before writing (`_wvLegacyPickState`): stale local
                // ids, a child already marked, and a DIFFERENT Weavero choice
                // for the item -- an explicit Weavero pick supersedes the
                // legacy one; that is not lost information, it was overridden
                // on purpose -- are never written.
                const { state, att } = this._wvLegacyPickState(pick);
                if (state === "alreadyMarked") {
                    out.skipped++;
                    out.alreadyMarked++;
                    continue;
                }
                if (state === "superseded") {
                    out.skipped++;
                    out.superseded++;
                    continue;
                }
                if (state !== "todo") {
                    out.skipped++;
                    out.unresolved.push({ parentID, attID, reason: state });
                    continue;
                }
                // Honour the result: a failed write (read-only library, DB
                // error) must not be reported to the user as an imported
                // pick, and must not let the run-once guard be spent on a
                // migration that imported nothing.
                // No step each: they would push the user's own out of Zotero's history (100 steps).
                if (await this._wvSetDefaultChild(att, false)) {
                    out.migrated++;
                }
                else {
                    out.skipped++;
                    out.unresolved.push({ parentID, attID, reason: "writeFailed" });
                }
            } catch (e) {
                out.skipped++;
                out.unresolved.push({ parentID, attID, reason: "error" });
                Zotero.debug("[Weavero] migration entry err: " + e);
            }
        }
        return out;
    }

    // ---- UI: the items-list context menu ---------------------------------

    /** Add "Open by Default" to a window's items-tree context menu.
     *
     *  Unlike the viewItems case, a SEPARATE `popupshowing` listener is safe
     *  here: listeners stack, and pane.ts's `_setupItemsMenuForWindow`
     *  de-dups only the handler IT tracks, so ours is never torn off.
     *
     *  Entry appears only when exactly ONE openable CHILD (attachment or
     *  note, with a parent) is selected — the only case where "default" is
     *  meaningful. Rendered as a checkbox so the current state is visible,
     *  and rebuilt on every open because the selection changes between
     *  opens; removed on popuphidden so no stale node is left in the DOM. */
    _wvWireDefaultChildMenu(win: any): void {
        try {
            const doc = win && win.document;
            if (!doc) return;
            const menu = doc.getElementById("zotero-itemmenu");
            if (!menu) return;
            if (menu._wvDefChildMenuWired === WIRE_VERSION) return;
            // Peel an older build's listener before re-adding.
            if (menu._wvDefChildMenuHandlers) {
                try {
                    menu.removeEventListener("popupshowing", menu._wvDefChildMenuHandlers.onShowing);
                    menu.removeEventListener("popuphidden", menu._wvDefChildMenuHandlers.onHidden);
                } catch (e) {}
            }
            const ID = "wv-itemmenu-open-by-default";

            const onShowing = (ev: any) => {
                // Ignore popup events bubbled from descendant submenus (the
                // native Add to Collection etc., and Weavero's own Copy As):
                // a submenu's popuphidden stripped this entry mid-hover
                // (issue #8 family, swept 2026-09-03).
                if (!ev || ev.target !== menu) return;
                try {
                    const old = doc.getElementById(ID);
                    if (old) old.remove();
                    // Resolve the live plugin at EVENT time — never close over it.
                    const lp: any = Zotero.Weavero && Zotero.Weavero.plugin;
                    if (!lp || lp._wvDestroyed) return;
                    // Master switch: no entry at all when the feature is off,
                    // rather than an entry that marks something Weavero will
                    // then ignore.
                    if (!lp._wvDefaultChildEnabled()) {
                        lp._wvDefAttTrace("menu:skip", { why: "featureOff" });
                        return;
                    }
                    // Our entry supersedes the rival plugin's duplicate, so
                    // suppress theirs while this feature is on. Microtask, so
                    // it lands after THEIR popupshowing handler regardless of
                    // listener order. See _wvHideRivalDefaultMenu.
                    Promise.resolve().then(() => {
                        try {
                            const p: any = Zotero.Weavero && Zotero.Weavero.plugin;
                            if (!p || p._wvDestroyed || !p._wvDefaultChildEnabled()) return;
                            p._wvHideRivalDefaultMenu(doc, true);
                        } catch (e) { /* never break the menu */ }
                    });

                    const zp: any = win.ZoteroPane;
                    const sel: any[] = (zp && zp.getSelectedItems && zp.getSelectedItems()) || [];
                    if (sel.length !== 1) {
                        lp._wvDefAttTrace("menu:skip", { why: "selection", n: sel.length });
                        return;
                    }
                    const child = sel[0];
                    // The same checks, entry and action as the item pane's
                    // right-click on an Attachments / Notes row
                    // (_wvDefPaneContextMenu).
                    if (!lp._wvDefChildMenuEligible(child)) return;
                    const mi = lp._wvDefChildMenuItem(doc, child);
                    mi.id = ID;
                    menu.appendChild(mi);
                    lp._wvDefAttTrace("menu:added", {
                        key: child.key, marked: lp._wvIsDefaultChild(child), label: mi.getAttribute("label"),
                        kind: (typeof child.isNote === "function" && child.isNote()) ? "note" : "attachment",
                    });
                } catch (e) {
                    Zotero.debug("[Weavero] open-by-default popupshowing err: " + e);
                }
            };
            const onHidden = (ev: any) => {
                if (!ev || ev.target !== menu) return;   // bubble-up guard, see onShowing
                try { const el = doc.getElementById(ID); if (el) el.remove(); } catch (e) {}
            };

            menu.addEventListener("popupshowing", onShowing);
            menu.addEventListener("popuphidden", onHidden);
            menu._wvDefChildMenuHandlers = { onShowing, onHidden };
            menu._wvDefChildMenuWired = WIRE_VERSION;
        } catch (e) {
            Zotero.debug("[Weavero] _wvWireDefaultChildMenu err: " + e);
        }
    }

    /** Whether `child` takes the default-child entry, in the items list or
     *  the item pane: an attachment or a note with a parent, in a library the
     *  user may edit. The reason it does not goes to the trace ring. */
    _wvDefChildMenuEligible(child: any): boolean {
        try {
            if (!child || !child.parentID) {               // must be a CHILD
                this._wvDefAttTrace("menu:skip", {
                    why: "notAChild",
                    key: child && child.key,
                    type: child && Zotero.ItemTypes.getName(child.itemTypeID),
                });
                return false;
            }
            const isAtt = typeof child.isAttachment === "function" && child.isAttachment();
            const isNote = typeof child.isNote === "function" && child.isNote();
            if (!isAtt && !isNote) {
                this._wvDefAttTrace("menu:skip", { why: "notOpenable", key: child.key });
                return false;
            }
            // Read-only library (a group you cannot edit): writing the
            // marker throws "Cannot edit item in library", which the
            // setter swallows -- so the entry would appear and do
            // nothing at all. Don't offer what cannot work.
            try {
                if (typeof child.isEditable === "function" && !child.isEditable()) {
                    this._wvDefAttTrace("menu:skip", { why: "readOnly", key: child.key });
                    return false;
                }
            } catch (e) {}
            return true;
        } catch (e) {
            return false;
        }
    }

    /** The default-child menu entry for `child` (the items list's and the
     *  item pane's).
     *
     *  ACTION label (not a checkbox): the entry states what the click will
     *  DO, which reads better than a state label. It carries the SAME emoji
     *  the marker tag puts in the items list, so the menu entry and the row
     *  marker are visibly the same thing -- DERIVED from the tag rather than
     *  written out, so the two can never drift apart.
     *
     *  "Default Attachment" -- deliberately DISTINCT from upstream
     *  zotero#3333's pending "Primary Attachment": "Default" signals a
     *  plugin tool and keeps the story clean if users later migrate from
     *  Weavero's Default Attachment to Zotero's native Primary Attachment
     *  (user decision 2026-08-05, reversing same-day). */
    _wvDefChildMenuItem(doc: any, child: any): any {
        const marked = this._wvIsDefaultChild(child);
        const glyph = this._wvOpenByDefaultEmoji;
        const mi = doc.createXULElement("menuitem");
        wvL10n(mi, "weavero-menu-items-default-attachment",
            { marked: marked ? "yes" : "no", glyph: glyph ? glyph + " " : "" });
        mi.addEventListener("command", () => {
            try {
                // Re-resolve at click time: a reload can come between the
                // menu opening and the command.
                const p: any = wvLivePlugin();
                if (!p) return;
                p._wvDefChildMenuRun(child, marked, doc.defaultView);
            } catch (e) {
                const p: any = wvLivePlugin();
                p && p._wvDefAttTrace("menu:command:throw", { e: String(e) });
                Zotero.debug("[Weavero] open-by-default command err: " + e);
            }
        });
        return mi;
    }

    /** What the entry does: set `child` as the default, or clear it when the
     *  entry offered "Clear" (`marked`).
     *
     *  Do what the LABEL promised, not a blind toggle. The label is a
     *  snapshot from when the menu opened; if the marker changes while the
     *  menu is open (incoming sync, a second window, the tag selector), a
     *  toggle would invert the shown action -- "Set as Default" would clear.
     *  Set/clear are idempotent, so acting on the snapshot is always safe.
     *
     *  Refused by Zotero, the child is still what it was (a failed save reads
     *  the item again): said in `win`. */
    _wvDefChildMenuRun(child: any, marked: boolean, win?: unknown): Promise<any> {
        this._wvDefAttTrace("menu:command", { key: child && child.key, wasMarked: marked, live: true });
        const act: Promise<any> = marked ? this._wvClearDefaultChild(child) : this._wvSetDefaultChild(child);
        return act.then(() => {
            this._wvDefAttTrace("menu:command:done", {
                key: child.key, did: marked ? "clear" : "set",
                nowMarked: this._wvIsDefaultChild(child),
            });
            if (this._wvIsDefaultChild(child) !== marked) wvItemsSaved("defatt");
            else wvItemsRefused(this, { store: "defatt", title: wvStr("weavero-defatt-result-title"), items: [child], win });
        }).catch((e: any) => {
            this._wvDefAttTrace("menu:command:err", { e: String(e) });
        });
    }

    // ---- The item pane: Zotero's Attachments and Notes sections ---------
    //
    // MJT 2026-11-19, with a screenshot of the Attachments section: "The
    // item pane should carry the same information about the default item to
    // open as the items list, with the same ability to change from the
    // right-click menu"; on the plan, "Ok, with default first same as in the
    // items list". So the sections' rows carry the items list's marks (the
    // tag's ▶️ on the default, the dimmed ▷ on Zotero's automatic choice),
    // between the type icon and the title as the items list draws its tag
    // emoji (itemTreeRow.js renderPrimaryCell, tags before the title); a
    // right-click offers the items list's entry; and the default comes first
    // (the getNotes hoist for the Notes section, `_wvDefPaneHoist` for the
    // Attachments section). The feature's switch takes all of it away.
    //
    // Zotero draws those rows itself and redraws them on every item change
    // (attachmentsBox.js updateRows / notify, notesBox.js render), so the
    // marks follow the rows: the pane observer (pane.ts _setupPaneObserver)
    // calls `_wvDefPaneDecorate` whenever a row comes or goes, and a
    // default changed anywhere -- the items list, another window, a sync --
    // is a tag write on the children, which makes Zotero redraw their rows.

    /** Wire one main window (the wiring table's `defpane`): the right-click
     *  on the sections' rows, the Attachments section's order, the marks
     *  already drawn. */
    _wvDefPaneWire(win: any): void {
        try {
            const doc = win && win.document;
            if (!doc) return;
            wvListen(doc, "defpane:contextmenu", "contextmenu", (e: any) => {
                try {
                    const lp: any = wvLivePlugin();
                    if (lp) lp._wvDefPaneContextMenu(e);
                } catch (er) { Zotero.debug("[Weavero] default-child pane menu err: " + er); }
            }, false, this._wvWireTag());
            this._wvDefPaneWireOrder(win);
            this._wvDefPaneDecorate(doc);
        } catch (e) {
            Zotero.debug("[Weavero] _wvDefPaneWire err: " + e);
        }
    }

    /** The Attachments section puts Zotero's getBestAttachment() first
     *  (attachmentsBox.js _updateAttachmentIDs, Zotero 10.0 and 11) -- a
     *  FILE, so a default linked URL came second while the items list shows
     *  it first. A layer on the window's own AttachmentsBox class (each
     *  window has its own customElements registry) moves the default to the
     *  front after Zotero's ordering, which every render and notification
     *  of the section goes through. */
    _wvDefPaneWireOrder(win: any): void {
        try {
            const CE = win && win.customElements;
            const C = CE && CE.get("attachments-box");
            if (!C) {
                // Defined as the window builds its item pane.
                try {
                    CE && CE.whenDefined("attachments-box").then(() => {
                        try {
                            const lp: any = wvLivePlugin();
                            // Switched off meanwhile (DEC-42, the entry's gate): nothing to wire.
                            if (lp && typeof lp._wvGateOpen === "function" && !lp._wvGateOpen("defpane")) return;
                            if (lp && !win.closed) lp._wvDefPaneWireOrder(win);
                        } catch (e) {}
                    });
                } catch (e) {}
                return;
            }
            wvWrap(C.prototype, "_updateAttachmentIDs", "defpane", this._wvWireTag(), (orig: any) => async function (this: any) {
                const r = await orig.apply(this, arguments);
                try {
                    const lp: any = wvLivePlugin();
                    if (lp) lp._wvDefPaneHoist(this);
                } catch (e) {}
                return r;
            });
        } catch (e) {
            Zotero.debug("[Weavero] _wvDefPaneWireOrder err: " + e);
        }
    }

    /** The default first in an Attachments section's order (`box`, after
     *  Zotero computed it), as the getAttachments hoist puts it first in the
     *  items list. */
    _wvDefPaneHoist(box: any): void {
        try {
            const ids = box && box._attachmentIDs;
            if (!Array.isArray(ids) || ids.length < 2) return;
            if (!this._wvDefaultChildEnabled()) return;
            if (Zotero.Prefs.get("weavero.defattSortFirstDefault") === false) return;
            const item = box._item;
            if (!item || typeof item.isRegularItem !== "function" || !item.isRegularItem()) return;
            const pick = this._wvDefattDerived(item).pickID;
            if (pick == null || ids.indexOf(pick) <= 0) return;
            box._attachmentIDs = [pick, ...ids.filter((x: any) => x !== pick)];
        } catch (e) {
            Zotero.debug("[Weavero] _wvDefPaneHoist err: " + e);
        }
    }

    /** Give one main window back (destroy): the listener, the class layer,
     *  the marks and the menu. */
    _wvDefPaneUnwire(win: any): void {
        try {
            const doc = win && win.document;
            if (doc) wvUnlisten(doc, "defpane:contextmenu");
            const C = win && win.customElements && win.customElements.get("attachments-box");
            if (C) wvUnwrap(C.prototype, "_updateAttachmentIDs", "defpane");
            if (doc) {
                for (const m of [...doc.querySelectorAll(".wv-defpane-mark")]) m.remove();
                const menu = doc.getElementById(DEFPANE_MENU_ID);
                if (menu) menu.remove();
            }
        } catch (e) {
            Zotero.debug("[Weavero] _wvDefPaneUnwire err: " + e);
        }
    }

    /** Mark every row of the Attachments and Notes sections in `doc` (the
     *  library's item pane and each reader tab's): "pick" -- the child that
     *  carries the tag, as the items list shows the tag's emoji -- or "auto"
     *  -- Zotero's automatic choice when it is not the default, while
     *  defattMarkAuto is on, as `_wvWireDefattMarker` draws ▷. Notes have no
     *  automatic choice. Writes only what changed: the pane observer that
     *  calls this sees every write. */
    _wvDefPaneDecorate(doc: any): void {
        try {
            if (!doc) return;
            const on = this._wvDefaultChildEnabled();
            const markAuto = Zotero.Prefs.get("weavero.defattMarkAuto") !== false;
            const glyph = this._wvOpenByDefaultEmoji;
            for (const box of doc.querySelectorAll(DEFPANE_ATT_SEL)) {
                const item = box._item;
                const d = on && item && typeof item.isRegularItem === "function" && item.isRegularItem()
                    ? this._wvDefattDerived(item) : null;
                for (const row of box.querySelectorAll("attachment-row")) {
                    const att = row.attachment;
                    let kind: string | null = null;
                    if (d && att) {
                        if (this._wvIsDefaultChild(att)) kind = "pick";
                        else if (markAuto && d.autoID === att.id && d.count > 1) kind = "auto";   // a lone attachment: no ▷
                    }
                    this._wvDefPaneSetMark(row.querySelector(":scope > .head > .attachment-btn"), kind, glyph);
                }
            }
            for (const box of doc.querySelectorAll(DEFPANE_NOTES_SEL)) {
                for (const row of box.querySelectorAll(".body > .row")) {
                    const note = on ? this._wvDefPaneNoteOf(box, row) : null;
                    const kind = note && this._wvIsDefaultChild(note) ? "pick" : null;
                    this._wvDefPaneSetMark(row.querySelector(":scope > .box"), kind, glyph);
                }
            }
        } catch (e) {
            Zotero.debug("[Weavero] _wvDefPaneDecorate err: " + e);
        }
    }

    /** One row's mark in `host` (the row's clickable box: Zotero's type icon
     *  and title), right after the type icon -- which Zotero's own redraw
     *  replaces in place (attachmentRow.js render). */
    _wvDefPaneSetMark(host: any, kind: string | null, glyph: string): void {
        if (!host) return;
        let m: any = host.querySelector(":scope > .wv-defpane-mark");
        if (!kind || (kind === "pick" && !glyph)) {
            if (m) m.remove();
            return;
        }
        if (!m) m = wvHtmlEl(host.ownerDocument, "span", "wv-defpane-mark");
        const icon = host.querySelector(":scope > .icon");
        if (icon) {
            if (icon.nextElementSibling !== m) icon.after(m);
        }
        else if (host.firstElementChild !== m) host.prepend(m);
        if (m.getAttribute("data-wv-mark") !== kind) {
            m.setAttribute("data-wv-mark", kind);
            m.textContent = kind === "pick" ? glyph : DEFATT_AUTO_GLYPH;
            wvL10n(m, kind === "pick" ? "weavero-defatt-mark-pick" : "weavero-defatt-mark-auto");
        }
    }

    /** The note a Notes-section row shows: the section lists getNotes() in
     *  order and keeps that list (notesBox.js render, `_noteIDs`); its rows
     *  carry no id. Null when the two disagree. */
    _wvDefPaneNoteOf(box: any, row: any): any {
        try {
            const rows = [...row.parentElement.children].filter((c: any) => c.classList && c.classList.contains("row"));
            const ids = box && box._noteIDs;
            const i = rows.indexOf(row);
            if (!Array.isArray(ids) || ids.length !== rows.length || i < 0) return null;
            return Zotero.Items.get(ids[i]) || null;
        } catch (e) {
            return null;
        }
    }

    /** The child a right-click in `node` is on: an Attachments row's
     *  attachment, a Notes row's note, or null. */
    _wvDefPaneChildAt(node: any): any {
        try {
            const el = node && node.nodeType === 1 ? node : node && node.parentElement;
            if (!el || typeof el.closest !== "function") return null;
            const ar = el.closest("attachment-row");
            if (ar) return ar.closest(DEFPANE_ATT_SEL) ? (ar.attachment || null) : null;
            const nr = el.closest(".row");
            const box = nr && nr.closest(DEFPANE_NOTES_SEL);
            if (!box || !nr.parentElement || !nr.parentElement.classList.contains("body")) return null;
            return this._wvDefPaneNoteOf(box, nr);
        } catch (e) {
            return null;
        }
    }

    /** A right-click in a main window: on an Attachments or Notes row of an
     *  item pane, the items list's entry for that child (Zotero has no menu
     *  of its own there; its section menu is on the header). */
    _wvDefPaneContextMenu(e: any): void {
        if (!e || e.defaultPrevented) return;
        if (!this._wvDefaultChildEnabled()) return;
        const child = this._wvDefPaneChildAt(e.target);
        if (!child || !this._wvDefChildMenuEligible(child)) return;
        const doc = e.target && e.target.ownerDocument;
        if (!doc) return;
        e.preventDefault();
        const tag = this._wvWireTag();
        let menu: any = doc.getElementById(DEFPANE_MENU_ID);
        if (menu && menu.getAttribute("data-wv-tag") !== tag) { menu.remove(); menu = null; }
        if (!menu) {
            menu = doc.createXULElement("menupopup");
            menu.id = DEFPANE_MENU_ID;
            menu.setAttribute("data-wv-tag", tag);
            wvPopupHost(doc).appendChild(menu);
        }
        while (menu.firstChild) menu.removeChild(menu.firstChild);
        menu.appendChild(this._wvDefChildMenuItem(doc, child));
        this._wvDefAttTrace("pane-menu:added", { key: child.key, marked: this._wvIsDefaultChild(child) });
        menu.openPopupAtScreen(e.screenX, e.screenY, true);
    }

    /** Every main window's sections redrawn by Zotero (their order may
     *  change) and re-marked. */
    _wvDefPaneRefreshAll(): void {
        for (const win of wvMainWins()) this._wvDefPaneRefresh(win);
    }

    /** One main window's (also the wiring table's `gateRedraw` for "defpane",
     *  DEC-42: switched on live, the order comes back at once). */
    _wvDefPaneRefresh(win: Window): void {
        try {
            const doc = win.document;
            for (const box of doc.querySelectorAll<WvDefPaneSection>(DEFPANE_ATT_SEL)) {
                try {
                    // Only a section Zotero has drawn (asyncRender sets
                    // the stage): a hidden one draws itself when shown.
                    if (box._item && box._renderStage === "final" && typeof box.updateRows === "function") {
                        Promise.resolve(box.updateRows()).catch(() => {});
                    }
                } catch (e) {}
            }
            for (const box of doc.querySelectorAll<WvDefPaneSection>(DEFPANE_NOTES_SEL)) {
                try {
                    if (box._item && typeof box._forceRenderAll === "function") {
                        Promise.resolve(box._forceRenderAll()).catch(() => {});
                    }
                } catch (e) {}
            }
            this._wvDefPaneDecorate(doc);
        } catch (e) {}
    }

    /** One of the feature's options changed (prefs-observers.ts): the
     *  per-parent pair cached by `_wvDefattDerived` was derived under the
     *  old value (the master switch gates the pick), and every item pane
     *  redraws. */
    _wvDefattPrefChanged(): void {
        try { if (this._wvDerivedDefatt) this._wvDerivedDefatt.clear(); } catch (e) {}
        this._wvDefPaneRefreshAll();
    }
}

const _attachmentsDescriptors = Object.getOwnPropertyDescriptors(_AttachmentsMixin.prototype);
delete (_attachmentsDescriptors as any).constructor;
export const attachmentsMethods = _attachmentsDescriptors;
