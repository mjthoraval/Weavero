// "Not Duplicates" in Duplicate Items (MJT 2026-12-04, plan approved: the private
// work/nondup-plan-2026-12-04.md, "Build it (Recommended)"). Pure parts: lib/nondup.ts.
//
// MARK: in Duplicate Items, a "Not Duplicates" button beside Zotero's "Merge N items"
// (a layer on the window's own merge pane class's setItems, as merge-order.ts) and the
// same entry in the items menu (pane.ts's onShowing calls _wvNdItemsMenu). Every pair
// among the selected items is stored; the set leaves the list at once. A Weavero notice
// (index.ts _wvToast) offers Undo for a few seconds: Zotero's own progress window keeps
// its window private (progressWindow.js `_progressWindow`, addDescription turns `<a>`
// markup into an inert label, and a mouseup closes it), so it cannot carry a button.
//
// STORE: `<data dir>/weavero/nondup.json` through wvStoreWrite -- nothing written to an
// item, a relation, a tag or a library (no group, the protected one included, can be
// reached). Without Weavero, Zotero's own list comes back.
//
// HOOKS (two wvWrap layers "nondup", given back in _wvNdTeardown):
//  - Zotero.DisjointSetForest.prototype.union records, per forest (a WeakMap), each
//    pair it joined (only when the two ARE in one set after the call: another plugin
//    that refuses a union is respected -- Zoplicate wraps the same member; the check
//    never adds an item the forest does not hold).
//  - Zotero.Duplicates.prototype._findDuplicates: after Zotero's pass, `this._sets` is
//    replaced by a forest built from the mode's groups. getSearchObject (the list) and
//    getSetItemsByItemID (the click that selects a set, the arrow keys, the reselection
//    after a removal) both read `_sets`: one point changes all of them
//    (xpcom/duplicates.js 48-91; collectionViewItemTree.jsx _handleSelectionChange).
//
// RESOLUTION, at every run (no notifier, no wrap on merge): a key whose item is live is
// used; an item merged away is followed through the master's `dc:replaces` relation
// (mergeItems.mjs; a merge made on another computer and synced too); an item in the
// trash and not replaced is skipped, as Zotero's passes skip it, and a restore brings
// the mark back; a key with no item waits (it may come by sync). A pair that resolves to
// one item (the two were merged) is void: kept, ignored.
//
// MODE (Duplicates / Not Duplicates / Both): per Zotero.Duplicates instance -- one per
// library row of each collection tree, so per window and per library view (a Zotero 11
// library tab has its own tree). Starts at Duplicates; not kept across a restart.
//
// Guard: test/nondup.spec.js; the pure parts test/unit/nondup.unit.ts.

import { wvLivePlugin } from "../lib/live";
import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvMainWins, wvLibraryViews } from "../lib/windows";
import { wvStorePath, wvStoreRead } from "../lib/store";
import { WvUnsaved, wvStoreSave, wvUnsavedText } from "../lib/unsaved";
import { wvNoticeClose } from "../lib/notice";
import { wvStr } from "../lib/l10n";
import { wvMenuItem } from "../lib/menu";
import { wvWireOwnerRun } from "../lib/wire-owner";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvHtmlEl } from "../lib/dom";
import {
    WvNdStore, WvNdPair, wvNdEmptyStore, wvNdStoreFromRead, wvNdMark, wvNdRemovePairs, wvNdCount,
    wvNdIdPair, wvNdRegroup, wvNdSameValuePairs, wvNdDoiKey, wvNdMergeSets,
    wvNdToZoplicate, wvNdParseZoplicate, wvNdImport, wvNdLibKeyOk,
} from "../lib/nondup";

export type WvNdMode = "dup" | "not" | "both";

interface WvNdForestObj { id: number; parent?: WvNdForestObj; rank?: number }
interface WvNdForest {
    _objects?: Record<string, WvNdForestObj>;
    find(x: WvNdForestObj): WvNdForestObj;
    union(x: WvNdForestObj, y: WvNdForestObj): void;
    sameSet(x: WvNdForestObj, y: WvNdForestObj): boolean;
    findAll(asIDs?: boolean): Array<WvNdForestObj | number>;
}
interface WvNdDup {
    _libraryID?: number;
    libraryID?: number;
    _sets?: WvNdForest;
    _getObjectFromID(id: number): WvNdForestObj;
}
interface WvNdItem {
    id: number; key: string; libraryID: number; deleted?: boolean; itemTypeID?: number;
    isRegularItem?(): boolean;
}
interface WvNdMergePane extends Element {
    _items?: WvNdItem[];
}
interface WvNdRow { isDuplicates?(): boolean; ref?: unknown; clearCache?(): void }
interface WvNdView {
    collectionTreeRow?: WvNdRow | null;
    collectionTreeRows?: WvNdRow[] | null;
    refreshAndMaintainSelection?(clear?: boolean): Promise<unknown>;
    refresh?(): Promise<unknown>;
    getSelectedItems?(): WvNdItem[];
}
interface WvNdWin {
    document?: Document | null;
    closed?: boolean;
    customElements?: { get(name: string): unknown; whenDefined?(name: string): Promise<unknown> } | null;
    ZoteroPane?: { itemsView?: WvNdView | null; getSelectedItems?(): WvNdItem[] } | null;
}
interface WvNdHost {
    _wvWireTag(): string;
    _wvToast(title: string, messages: string[], opts: Record<string, unknown>): unknown;
    _wvNdStoreGet(): Promise<WvNdStore>;
    _wvNdSave(): Promise<WvUnsaved>;
    _wvNdUnsavedNotice(win: WvNdWin | null, why: WvUnsaved, undo?: () => void): void;
    _wvNdApply(dup: WvNdDup, forest?: WvNdForest): Promise<void>;
    _wvNdResolve(libraryID: number, pairs: readonly WvNdPair[]): Promise<WvNdResolved>;
    _wvNdStarPairs(ids: number[]): Promise<Array<[number, number]>>;
    _wvNdRefreshAll(libraryID?: number): Promise<void>;
    _wvNdMarkItems(win: WvNdWin | null, items: WvNdItem[]): Promise<number>;
    _wvNdUnmarkItems(win: WvNdWin | null, items: WvNdItem[]): Promise<number>;
    _wvNdDupOfPane(pane: Element, libraryID?: number): WvNdDup | null;
    _wvNdModeOfPane(pane: Element, libraryID: number): WvNdMode;
    _wvNdPaneDecorate(pane: WvNdMergePane): void;
    _wvNdPaneWire(win: WvNdWin | null): void;
}

declare const Zotero: {
    debug(s: string): void;
    Duplicates?: { prototype: Record<string, unknown> };
    DisjointSetForest?: { new(): WvNdForest; prototype: Record<string, unknown> };
    Items: {
        getIDFromLibraryAndKey(libraryID: number, key: string): number | false;
        getAsync(id: number): Promise<WvNdItem | false>;
        get(ids: number[]): WvNdItem[];
    };
    Libraries: { get(id: number): { libraryType?: string } | false; userLibraryID: number };
    Groups: { getGroupIDFromLibraryID(id: number): number; getLibraryIDFromGroupID(id: number): number | false; get(id: number): { name?: string } | false };
    Relations: { replacedItemPredicate: string; getByPredicateAndObject(type: string, pred: string, obj: string): Promise<WvNdItem[]> };
    URI: { getLibraryURI(libraryID: number): string };
    DB: { queryAsync(sql: string, params?: unknown[]): Promise<Array<{ itemID: number; value: unknown }>> };
    ItemTypes: { getID(name: string): number | false };
    ItemFields: { getID(name: string): number | false };
    Utilities: { cleanISBN(s: string): string | false; toISBN13(s: string): string };
};

const LAYER = "nondup";
const FILE = "nondup.json";
const BTN_ID = "wv-nd-button";
const INFO_ID = "wv-nd-info";
const MENU_ID = "wv-itemmenu-nondup";
const TOAST_ID = "wv-nd-toast";
/** The button and the marks line below Zotero's "same item type" message (#87). */
const MSG_BTN_ID = "wv-nd-msg-button";
const MSG_INFO_ID = "wv-nd-msg-info";

/** The store in memory (this bundle's), loaded once. */
let STORE: WvNdStore | null = null;
let LOADING: Promise<WvNdStore> | null = null;
/** The file exists but is not ours or did not read: never written over. */
let READ_ONLY = false;
/** The open notice saying a change is not saved: gone once a write succeeds. */
let UNSAVED_BOX: HTMLElement | null = null;
/** Each forest's joined pairs, as Zotero's pass made them (WeakMap: dies with the forest). */
const RECORDED = new WeakMap<object, Array<[number, number]>>();
/** While Weavero builds a forest of its own: its unions are not Zotero's. */
let BUILDING = false;
/** The mode of each Zotero.Duplicates (one per library row of each tree). */
const MODE = new WeakMap<object, WvNdMode>();
/** What the last apply resolved, per Duplicates: the pairs shown as marked (Both / Not Duplicates). */
const MARKED_SHOWN = new WeakMap<object, Set<string>>();
/** Per Duplicates, the runs of _findDuplicates the layer entered: the last number given, the
 *  runs still pending, the highest run that ended well. A run that rejects leaves `pending`
 *  and never counts as a later run (review 2026-12-04, round 2's check). */
interface WvNdRuns { n: number; pending: Set<number>; doneMax: number }
const RUNS = new WeakMap<object, WvNdRuns>();

export interface WvNdResolved { pairs: Array<[number, number]>; waiting: number; void: number }

/** The row a view shows: Zotero 10+ keeps `collectionTreeRows` (plural; the view has no
 *  singular member there), Zotero 9 the singular (feeds.ts, pane.ts read it the same way).
 *  Reading only the singular found no Duplicate Items view at all (run nondup3, 2026-12-04). */
function rowOfView(iv: WvNdView | null | undefined): WvNdRow | null {
    if (!iv) return null;
    return (Array.isArray(iv.collectionTreeRows) && iv.collectionTreeRows[0]) || iv.collectionTreeRow || null;
}

function libraryIDOf(dup: WvNdDup): number {
    const id = dup._libraryID != null ? dup._libraryID : dup.libraryID;
    return typeof id === "number" ? id : 0;
}

/** The Duplicates object a view shows in Duplicate Items (of `libraryID` when given), or null. */
function dupOfView(iv: WvNdView | null | undefined, libraryID?: number): WvNdDup | null {
    const row = rowOfView(iv);
    if (!row || typeof row.isDuplicates !== "function" || !row.isDuplicates() || !row.ref) return null;
    if (libraryID != null && libraryIDOf(row.ref as WvNdDup) !== libraryID) return null;
    return row.ref as WvNdDup;
}

/** "u" / "g<groupID>" for a local library; "" for a feed or an unknown one. */
export function wvNdLibKey(libraryID: number): string {
    try {
        const lib = Zotero.Libraries.get(libraryID);
        if (!lib) return "";
        if (lib.libraryType === "user") return "u";
        if (lib.libraryType === "group") return "g" + Zotero.Groups.getGroupIDFromLibraryID(libraryID);
    }
    catch (e) {}
    return "";
}

/** The local libraryID of "u" / "g<id>", or 0 when this computer has no such library. */
export function wvNdLibraryIDOf(lk: string): number {
    try {
        if (lk === "u") return Zotero.Libraries.userLibraryID;
        if (/^g\d+$/.test(lk)) return Zotero.Groups.getLibraryIDFromGroupID(Number(lk.slice(1))) || 0;
    }
    catch (e) {}
    return 0;
}

/** A lookup of a library's stored keys, each key looked up once: the live item's id, null
 *  (in the trash) or "wait" (no such item here). */
function wvNdKeyResolver(libraryID: number): (key: string, depth: number) => Promise<number | null | "wait"> {
    const cache = new Map<string, number | null | "wait">();
    let libURI = "";
    try { libURI = Zotero.URI.getLibraryURI(libraryID); } catch (e) {}
    const resolveKey = async (key: string, depth: number): Promise<number | null | "wait"> => {
        if (cache.has(key)) return cache.get(key)!;
        let res: number | null | "wait" = "wait";
        let id: number | false = false;
        try { id = Zotero.Items.getIDFromLibraryAndKey(libraryID, key); } catch (e) {}
        let item: WvNdItem | false = false;
        if (id) { try { item = await Zotero.Items.getAsync(id); } catch (e) {} }
        if (item && !item.deleted) res = item.id;
        else if (libURI && depth < 8) {
            // Merged away: the master's dc:replaces names this key's URI.
            let masters: WvNdItem[] = [];
            try { masters = await Zotero.Relations.getByPredicateAndObject("item", Zotero.Relations.replacedItemPredicate, libURI + "/items/" + key); } catch (e) {}
            const m = masters.find((x) => x && x.libraryID === libraryID);
            if (m) res = m.deleted ? await resolveKey(m.key, depth + 1) : m.id;
            else res = item ? null : "wait";   // in the trash: skipped; absent: waits
        }
        cache.set(key, res);
        return res;
    };
    return resolveKey;
}

function setsOf(forest: WvNdForest): number[][] {
    const byRoot = new Map<number, number[]>();
    for (const o of forest.findAll(false) as WvNdForestObj[]) {
        const r = forest.find(o).id;
        let a = byRoot.get(r);
        if (!a) byRoot.set(r, a = []);
        a.push(o.id);
    }
    return Array.from(byRoot.values()).filter((s) => s.length > 1);
}

class _NonDupMixin {
    /** Plugin-wide: the two layers, then the store, then every open Duplicate Items
     *  view recomputed (a view computed before init showed Zotero's list).
     *  Feature-tested: nothing on a Zotero without the members (the entries stay hidden). */
    _wvNdInit(this: WvNdHost): void {
        try {
            const D = Zotero.Duplicates && Zotero.Duplicates.prototype;
            const F = Zotero.DisjointSetForest && Zotero.DisjointSetForest.prototype;
            if (!D || !F || typeof D._findDuplicates !== "function" || typeof F.union !== "function" || typeof D.getSetItemsByItemID !== "function"
                || typeof D._getObjectFromID !== "function") {
                Zotero.debug("[Weavero] nondup: Zotero's duplicates members are missing, feature off");
                return;
            }
            const tag = this._wvWireTag();
            wvWrap(F, "union", LAYER, tag, (orig: (...a: unknown[]) => unknown) => function (this: WvNdForest, ...args: unknown[]) {
                const r = orig.apply(this, args);
                try {
                    const x = args[0] as WvNdForestObj | null, y = args[1] as WvNdForestObj | null;
                    // Only items the forest holds: sameSet() runs find(), which ADDS an unseen
                    // item as a set of one -- and getSearchObject lists every item the forest
                    // holds. A union another plugin refused (Zoplicate, below this layer) would
                    // put both items back in Duplicate Items (review 2026-12-04).
                    const objs = this._objects;
                    if (!BUILDING && x && y && x.id !== y.id && objs && objs[x.id] && objs[y.id] && this.sameSet(x, y)) {
                        let a = RECORDED.get(this as object);
                        if (!a) RECORDED.set(this as object, a = []);
                        a.push([x.id, y.id]);
                    }
                }
                catch (e) {}
                return r;
            });
            wvWrap(D, "_findDuplicates", LAYER, tag, (orig: (...a: unknown[]) => Promise<unknown>) => async function (this: WvNdDup, ...args: unknown[]) {
                // This run's own forest: Zotero's pass sets `this._sets` before its first await
                // (duplicates.js _findDuplicates). Two runs on one Duplicates can overlap (a
                // notify-driven _refresh beside a refresh()); the later one replaces `_sets`, and
                // reading it after the await gave the earlier run the later one's half-built
                // forest, kept for good (review 2026-12-04). A layer below that sets nothing
                // before its own await (Zoplicate's async patch, when it is below Weavero's)
                // hides which forest is this run's: a run overtaken by a later one applies
                // nothing -- the later run's apply follows (the run count, review round 2). A
                // later run that REJECTED never overtakes: rejected before Zotero's pass, it set
                // nothing to apply; rejected after, `_wvNdApply` sees `_sets` is not this run's
                // forest and leaves it. Not covered: a run that skipped because a later one was
                // pending, when that later one then rejects (Zotero's forest stays until the
                // next refresh).
                let st = RUNS.get(this as object);
                if (!st) RUNS.set(this as object, st = { n: 0, pending: new Set(), doneMax: 0 });
                const run = ++st.n;
                st.pending.add(run);
                const before = this._sets;
                let r: unknown;
                let mine: WvNdForest | null = null;
                try {
                    const p = orig.apply(this, args);
                    mine = (this._sets !== before && this._sets) || null;
                    r = await p;
                }
                catch (e) {
                    st.pending.delete(run);
                    throw e;
                }
                st.pending.delete(run);
                const overtaken = st.doneMax > run || Array.from(st.pending).some((k) => k > run);
                if (run > st.doneMax) st.doneMax = run;
                if (overtaken) return r;
                try {
                    const lp = wvLivePlugin() as WvNdHost | null;
                    if (lp) await lp._wvNdApply(this, mine || this._sets);
                }
                catch (e) { Zotero.debug("[Weavero] nondup apply err: " + wvTabSessionErrText(e)); }
                return r;
            });
            (this as unknown as { _wvNdOn: boolean })._wvNdOn = true;
            this._wvNdStoreGet().then(() => {
                const lp = wvLivePlugin() as WvNdHost | null;
                if (lp && STORE && wvNdCount(STORE)) lp._wvNdRefreshAll().catch(() => {});
            }, () => {});
        }
        catch (e) { Zotero.debug("[Weavero] _wvNdInit err: " + wvTabSessionErrText(e)); }
    }

    /** destroy(): the layers off, the buttons and entries out, every Duplicate Items
     *  view recomputed so Zotero's own list shows at once. */
    _wvNdTeardown(this: WvNdHost): void {
        try {
            if (Zotero.Duplicates) wvUnwrap(Zotero.Duplicates.prototype, "_findDuplicates", LAYER);
            if (Zotero.DisjointSetForest) wvUnwrap(Zotero.DisjointSetForest.prototype, "union", LAYER);
        }
        catch (e) {}
        for (const w of wvMainWins() as WvNdWin[]) {
            try { (this as unknown as { _wvNdPaneUnwire(w: WvNdWin): void })._wvNdPaneUnwire(w); } catch (e) {}
        }
        // Zotero's list again: the next run is Zotero's alone.
        this._wvNdRefreshAll().catch(() => {});
    }

    // ---- The store

    async _wvNdStoreGet(this: WvNdHost): Promise<WvNdStore> {
        if (STORE) return STORE;
        if (LOADING === null) {
            LOADING = (async () => {
                const r = await wvStoreRead(wvStorePath(FILE), { onParseError: "move-aside", guard: true });
                const got = wvNdStoreFromRead(r);
                if (got.readOnly) {
                    READ_ONLY = true;
                    Zotero.debug("[Weavero] nondup: nondup.json kept as it is, not written this session (" + r.status + ")");
                }
                return got.store;
            })().then((s) => { STORE = s; return s; }, () => { STORE = wvNdEmptyStore(); READ_ONLY = true; return STORE; });
        }
        return LOADING;
    }

    /** The marks written; "" when they are on disk, else why not (lib/unsaved.ts). They hold
     *  in memory either way, and the next write that succeeds carries them all. */
    async _wvNdSave(this: WvNdHost): Promise<WvUnsaved> {
        if (!STORE) return "";
        const why = await wvStoreSave(wvStorePath(FILE), STORE, READ_ONLY);
        if (!why && UNSAVED_BOX) { try { wvNoticeClose(UNSAVED_BOX); } catch (e) {} UNSAVED_BOX = null; }
        return why;
    }

    /** The notice of a change that is not saved, until clicked (or undone): in place of
     *  "Marked N items", which said it was done (review r3 of 2026-12-23, finding 3). */
    _wvNdUnsavedNotice(this: WvNdHost, win: WvNdWin | null, why: WvUnsaved, undo?: () => void): void {
        if (!why) return;
        UNSAVED_BOX = this._wvToast(wvStr("weavero-nondup-notice-title", null, null), [wvUnsavedText(why)], {
            win, id: TOAST_ID,
            actions: undo ? [{ label: wvStr("weavero-nondup-undo", null, null), onClick: undo }] : undefined,
        }) as HTMLElement | null;
    }

    /** For the specs: the store in memory (loaded); `reread`, from the file again, as at a start. */
    async _wvNdStoreForTest(this: WvNdHost, reread?: boolean): Promise<WvNdStore> {
        if (reread) { STORE = null; LOADING = null; READ_ONLY = false; }
        return this._wvNdStoreGet();
    }

    // ---- Resolution and the apply

    /** The stored pairs of a library as live item ids (plan section 5). */
    async _wvNdResolve(this: WvNdHost, libraryID: number, pairs: readonly WvNdPair[]): Promise<WvNdResolved> {
        const out: WvNdResolved = { pairs: [], waiting: 0, void: 0 };
        const resolveKey = wvNdKeyResolver(libraryID);
        const seen = new Set<string>();
        for (const p of pairs) {
            const x = await resolveKey(p.a, 0), y = await resolveKey(p.b, 0);
            if (x === "wait" || y === "wait") { out.waiting++; continue; }
            if (x == null || y == null) continue;
            if (x === y) { out.void++; continue; }
            const id = wvNdIdPair(x, y);
            if (seen.has(id)) continue;
            seen.add(id);
            out.pairs.push(x < y ? [x, y] : [y, x]);
        }
        return out;
    }

    /** After Zotero's pass on `dup`: its `_sets` as the mode asks (plan sections 3.2, 4).
     *  `forest`: that pass's own forest (default `dup._sets`). Nothing is changed once
     *  `_sets` holds another forest: a later run replaced it and its own apply follows. */
    async _wvNdApply(this: WvNdHost, dup: WvNdDup, forest: WvNdForest | undefined = dup._sets): Promise<void> {
        if (!forest || typeof forest.findAll !== "function" || dup._sets !== forest) return;
        const libraryID = libraryIDOf(dup);
        const lk = wvNdLibKey(libraryID);
        const mode = MODE.get(dup as object) || "dup";
        MARKED_SHOWN.delete(dup as object);
        if (!lk) return;
        const store = await this._wvNdStoreGet();
        const stored = store.libraries[lk] ? store.libraries[lk].pairs : [];
        if (!stored.length && mode === "dup") return;
        const res = await this._wvNdResolve(libraryID, stored);
        const marked = new Set(res.pairs.map(([x, y]) => wvNdIdPair(x, y)));
        const zSets = setsOf(forest);
        let groups: number[][];
        if (mode === "not") groups = wvNdMergeSets([], res.pairs);
        else if (mode === "both") groups = wvNdMergeSets(zSets, res.pairs);
        else {
            if (!marked.size) return;
            const links: Array<[number, number]> = (RECORDED.get(forest as object) || []).slice();
            // The pairs Zotero's star skips, for the touched sets' items only.
            const setOf = new Map<number, number>();
            zSets.forEach((s, i) => { for (const x of s) setOf.set(x, i); });
            const touchedIDs: number[] = [];
            const touched = new Set<number>();
            for (const [x, y] of res.pairs) {
                const s = setOf.get(x);
                if (s !== undefined && s === setOf.get(y) && !touched.has(s)) { touched.add(s); touchedIDs.push(...zSets[s]); }
            }
            if (!touched.size) return;
            try { links.push(...await this._wvNdStarPairs(touchedIDs)); }
            catch (e) { Zotero.debug("[Weavero] nondup star pairs err: " + wvTabSessionErrText(e)); }
            groups = wvNdRegroup(zSets, links, marked);
        }
        if (dup._sets !== forest) return;
        if (mode !== "dup") MARKED_SHOWN.set(dup as object, marked);
        if (!Zotero.DisjointSetForest) return;
        const F = new Zotero.DisjointSetForest();
        BUILDING = true;
        try {
            for (const g of groups) for (let i = 1; i < g.length; i++) F.union(dup._getObjectFromID(g[0]), dup._getObjectFromID(g[i]));
        }
        finally { BUILDING = false; }
        dup._sets = F;
    }

    /** Every pair of `ids` sharing a DOI (any item) or an ISBN-13 (books), as Zotero's
     *  DOI / ISBN passes read them (duplicates.js 194-254). */
    async _wvNdStarPairs(this: WvNdHost, ids: number[]): Promise<Array<[number, number]>> {
        const out: Array<[number, number]> = [];
        if (ids.length < 2) return out;
        const marks = ids.map(() => "?").join(",");
        const doiF = Zotero.ItemFields.getID("DOI");
        if (doiF) {
            const rows = await Zotero.DB.queryAsync("SELECT itemID, value FROM itemData JOIN itemDataValues USING (valueID) WHERE fieldID=? AND itemID IN (" + marks + ")", [doiF, ...ids]);
            const m = new Map<number, string>();
            for (const r of rows || []) m.set(r.itemID, wvNdDoiKey(r.value));
            out.push(...wvNdSameValuePairs(m));
        }
        const isbnF = Zotero.ItemFields.getID("ISBN"), bookT = Zotero.ItemTypes.getID("book");
        if (isbnF && bookT) {
            const rows = await Zotero.DB.queryAsync("SELECT itemID, value FROM items JOIN itemData USING (itemID) JOIN itemDataValues USING (valueID) WHERE itemTypeID=? AND fieldID=? AND itemID IN (" + marks + ")", [bookT, isbnF, ...ids]);
            const m = new Map<number, string>();
            for (const r of rows || []) {
                const c = typeof r.value === "string" || typeof r.value === "number" ? Zotero.Utilities.cleanISBN(String(r.value)) : false;
                if (c) m.set(r.itemID, Zotero.Utilities.toISBN13(c));
            }
            out.push(...wvNdSameValuePairs(m));
        }
        return out;
    }

    /** Every open Duplicate Items view (of `libraryID`, or all) recomputed. */
    async _wvNdRefreshAll(this: WvNdHost, libraryID?: number): Promise<void> {
        for (const w of wvMainWins() as WvNdWin[]) {
            const views = (wvLibraryViews(w) as Array<{ itemsView?: WvNdView }>).map((v) => v && v.itemsView);
            if (!views.length && w.ZoteroPane) views.push(w.ZoteroPane.itemsView || undefined);
            for (const iv of views) {
                try {
                    const row = rowOfView(iv);
                    if (!iv || !row || typeof row.isDuplicates !== "function" || !row.isDuplicates()) continue;
                    if (libraryID != null && row.ref && libraryIDOf(row.ref as WvNdDup) !== libraryID) continue;
                    if (typeof row.clearCache === "function") row.clearCache();
                    if (typeof iv.refreshAndMaintainSelection === "function") await iv.refreshAndMaintainSelection(false);
                    else if (typeof iv.refresh === "function") await iv.refresh();
                }
                catch (e) { Zotero.debug("[Weavero] nondup refresh err: " + wvTabSessionErrText(e)); }
            }
        }
    }

    // ---- Mode

    /** The Duplicates object the window's ACTIVE library view shows (of `libraryID` when
     *  given), or null when that view is not in Duplicate Items. `ZoteroPane.itemsView` is
     *  the active view's (Zotero 11 library tabs, zoteroPane.js; the one view before): the
     *  funnel, the items menu and the mode act where the user is. The first view in
     *  Duplicate Items of the window instead set another tab's mode, and showed the entry
     *  and the funnel section in a tab not in Duplicate Items (review 2026-12-04). */
    _wvNdDupOfWin(this: WvNdHost, win: WvNdWin | null, libraryID?: number): WvNdDup | null {
        const zp = win && win.ZoteroPane;
        return dupOfView(zp && zp.itemsView, libraryID);
    }

    /** The Duplicates object of the library view that HOLDS `pane` (of `libraryID` when
     *  given), or null. Each Zotero 11 library tab has its own item pane, its own
     *  Duplicate Items and so its own mode: the pane read the first view's of the window
     *  and showed, and ran, another tab's Not Duplicates / Remove Mark (review
     *  2026-12-04). Without library views (or none holding it): the active view. */
    _wvNdDupOfPane(this: WvNdHost, pane: Element, libraryID?: number): WvNdDup | null {
        const doc = pane.ownerDocument;
        const win = (doc && doc.defaultView) as unknown as WvNdWin | null;
        for (const v of wvLibraryViews(win) as Array<{ itemsView?: WvNdView; contains?(n: unknown): boolean } | null>) {
            try { if (v && typeof v.contains === "function" && v.contains(pane)) return dupOfView(v.itemsView, libraryID); }
            catch (e) {}
        }
        const zp = win && win.ZoteroPane;
        return dupOfView(zp && zp.itemsView, libraryID);
    }

    _wvNdModeOfPane(this: WvNdHost, pane: Element, libraryID: number): WvNdMode {
        const d = this._wvNdDupOfPane(pane, libraryID);
        return (d && MODE.get(d as object)) || "dup";
    }

    _wvNdModeOf(this: WvNdHost, dup: object | null): WvNdMode {
        return (dup && MODE.get(dup)) || "dup";
    }

    /** Set the mode of a window's Duplicate Items view (the funnel's section) and recompute it. */
    async _wvNdSetMode(this: WvNdHost, win: WvNdWin | null, mode: WvNdMode): Promise<void> {
        const dup = (this as unknown as { _wvNdDupOfWin(w: WvNdWin | null): WvNdDup | null })._wvNdDupOfWin(win);
        if (!dup) return;
        if (mode === "dup") MODE.delete(dup as object);
        else MODE.set(dup as object, mode);
        const views = (wvLibraryViews(win) as Array<{ itemsView?: WvNdView }>).map((v) => v && v.itemsView);
        if (!views.length && win && win.ZoteroPane && win.ZoteroPane.itemsView) views.push(win.ZoteroPane.itemsView);
        for (const iv of views) {
            const row = rowOfView(iv);
            if (!iv || !row || row.ref !== dup) continue;
            try {
                if (typeof row.clearCache === "function") row.clearCache();
                if (typeof iv.refreshAndMaintainSelection === "function") await iv.refreshAndMaintainSelection(false);
            }
            catch (e) { Zotero.debug("[Weavero] nondup mode refresh err: " + wvTabSessionErrText(e)); }
        }
        // The open merge panes' button follows the mode (Not Duplicates / Remove Mark), and
        // the one below a "same item type" message too (#87).
        for (const el of Array.from((win && win.document ? win.document.querySelectorAll("duplicates-merge-pane") : []) as ArrayLike<Element>)) {
            try { this._wvNdPaneDecorate(el as WvNdMergePane); } catch (e) {}
            try {
                const ip = el.closest("item-pane");
                const mb = ip && ip.querySelector("#" + MSG_BTN_ID) as (Element & { _wvNdItems?: WvNdItem[] }) | null;
                if (mb && mb._wvNdItems) (this as unknown as { _wvNdMsgDecorate(p: Element, i: WvNdItem[]): void })._wvNdMsgDecorate(el, mb._wvNdItems);
            }
            catch (e) {}
        }
    }

    /** The window shows Duplicate Items in another mode than Duplicates (the funnel's dot). */
    _wvNdModeActive(this: WvNdHost, win: WvNdWin | null): boolean {
        const dup = (this as unknown as { _wvNdDupOfWin(w: WvNdWin | null): WvNdDup | null })._wvNdDupOfWin(win);
        return !!dup && (MODE.get(dup as object) || "dup") !== "dup";
    }

    /** The items funnel's "Duplicate Items" section (filter.ts _renderFilterPanelContents):
     *  three radio rows, only while the window shows Duplicate Items; null otherwise. */
    _wvNdFunnelSection(this: WvNdHost, doc: Document, win: WvNdWin | null): HTMLElement | null {
        if (!(this as unknown as { _wvNdOn?: boolean })._wvNdOn) return null;
        const dup = (this as unknown as { _wvNdDupOfWin(w: WvNdWin | null): WvNdDup | null })._wvNdDupOfWin(win);
        if (!dup) return null;
        const cur = MODE.get(dup as object) || "dup";
        const sec = wvHtmlEl(doc, "div", "wv-nd-funnel") as HTMLElement;
        sec.id = "wv-nd-funnel";
        sec.setAttribute("role", "radiogroup");
        sec.style.cssText = "display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 4px 2px;";
        const title = wvHtmlEl(doc, "span", "wv-nd-funnel-title") as HTMLElement;
        title.style.cssText = "color: var(--fill-secondary); margin-inline-end: 4px;";
        title.textContent = wvStr("weavero-nondup-mode-title", null, null);
        sec.appendChild(title);
        sec.setAttribute("aria-label", title.textContent || "");
        const modes: Array<[WvNdMode, string]> = [["dup", "weavero-nondup-mode-dup"], ["not", "weavero-nondup-mode-not"], ["both", "weavero-nondup-mode-both"]];
        for (const [m, id] of modes) {
            const lab = wvHtmlEl(doc, "label") as HTMLElement;
            lab.style.cssText = "display: inline-flex; align-items: center; gap: 4px; cursor: default;";
            const inp = wvHtmlEl(doc, "input") as HTMLInputElement;
            inp.type = "radio";
            inp.name = "wv-nd-mode";
            inp.value = m;
            inp.checked = m === cur;
            inp.setAttribute("data-wv-nd-mode", m);
            inp.addEventListener("change", () => {
                try {
                    const lp = wvLivePlugin() as (WvNdHost & { _wvNdSetMode(w: WvNdWin | null, m: WvNdMode): Promise<void>; _updateFilterToolbarActiveState?(): void }) | null;
                    if (!lp || !inp.checked) return;
                    lp._wvNdSetMode(win, m).then(() => {
                        try { if (typeof lp._updateFilterToolbarActiveState === "function") lp._updateFilterToolbarActiveState(); } catch (e) {}
                    }, () => {});
                }
                catch (e) { Zotero.debug("[Weavero] nondup mode err: " + wvTabSessionErrText(e)); }
            });
            lab.appendChild(inp);
            lab.appendChild(doc.createTextNode(wvStr(id, null, null)));
            sec.appendChild(lab);
        }
        return sec;
    }

    // ---- Mark and Remove Mark

    /** Mark every pair among `items` (regular items of one library). The count of
     *  items marked (0: nothing to do, every pair marked already). The notice offers Undo. */
    async _wvNdMarkItems(this: WvNdHost, win: WvNdWin | null, items: WvNdItem[]): Promise<number> {
        const regs = (items || []).filter((it) => it && typeof it.isRegularItem === "function" && it.isRegularItem());
        if (regs.length < 2) return 0;
        const libraryID = regs[0].libraryID;
        if (regs.some((it) => it.libraryID !== libraryID)) return 0;
        const lk = wvNdLibKey(libraryID);
        if (!wvNdLibKeyOk(lk)) return 0;
        const store = await this._wvNdStoreGet();
        const added = wvNdMark(store, lk, regs.map((it) => it.key), new Date().toISOString());
        // Every pair marked already (a second click before the list refreshed, the button
        // then the menu): no notice. Its Undo would remove nothing, and the notice with the
        // same id would replace the one whose Undo holds the pairs (review 2026-12-04).
        if (!added.length) return 0;
        const why = await this._wvNdSave();
        await this._wvNdRefreshAll(libraryID);
        const n = regs.length;
        const undo = () => {
            const lp = wvLivePlugin() as WvNdHost | null;
            if (!lp || !STORE) return;
            wvNdRemovePairs(STORE, lk, added.map((p) => [p.a, p.b] as [string, string]));
            // Undone before it was ever written: nothing on disk to correct, nothing to say.
            lp._wvNdSave().then((w) => { if (!why) lp._wvNdUnsavedNotice(win, w); return lp._wvNdRefreshAll(libraryID); }).catch(() => {});
        };
        if (why) { this._wvNdUnsavedNotice(win, why, undo); return n; }
        try {
            this._wvToast(wvStr("weavero-nondup-notice-title", null, null), [wvStr("weavero-nondup-marked", { count: n }, null)], {
                win, id: TOAST_ID, accent: "info", autoCloseMs: 8000,
                actions: [{ label: wvStr("weavero-nondup-undo", null, null), onClick: undo }],
            });
        }
        catch (e) {}
        return n;
    }

    /** Remove Mark: every stored pair whose two items (resolved) are among `items`. */
    async _wvNdUnmarkItems(this: WvNdHost, win: WvNdWin | null, items: WvNdItem[]): Promise<number> {
        const regs = (items || []).filter((it) => it && typeof it.isRegularItem === "function" && it.isRegularItem());
        if (regs.length < 2) return 0;
        const libraryID = regs[0].libraryID;
        const lk = wvNdLibKey(libraryID);
        const store = await this._wvNdStoreGet();
        const lib = store.libraries[lk];
        if (!lib) return 0;
        const ids = new Set(regs.map((it) => it.id));
        const gone: Array<[string, string]> = [];
        // One lookup per item: one per pair took two database queries for each side of every
        // stored pair whose item is not here (finding 8, 2026-12-23).
        const idOf = wvNdKeyResolver(libraryID);
        for (const p of lib.pairs) {
            const x = await idOf(p.a, 0), y = await idOf(p.b, 0);
            if (typeof x === "number" && typeof y === "number" && x !== y && ids.has(x) && ids.has(y)) gone.push([p.a, p.b]);
        }
        if (!gone.length) return 0;
        wvNdRemovePairs(store, lk, gone);
        const why = await this._wvNdSave();
        await this._wvNdRefreshAll(libraryID);
        this._wvNdUnsavedNotice(win, why);
        return gone.length;
    }

    /** How many marked pairs among `items` (for the merge pane's muted line), as `dup`'s
     *  last apply showed them (the pane's own view, _wvNdDupOfPane). */
    _wvNdMarkedAmong(this: WvNdHost, dup: WvNdDup | null, items: WvNdItem[]): number {
        const shown = dup ? MARKED_SHOWN.get(dup as object) : null;
        if (!shown || !items) return 0;
        let n = 0;
        for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (shown.has(wvNdIdPair(items[i].id, items[j].id))) n++;
        return n;
    }

    // ---- The merge pane's button (wiring table "nondup-pane", per view)

    _wvNdPaneWire(this: WvNdHost, win: WvNdWin | null): void {
        try {
            if (!(this as unknown as { _wvNdOn?: boolean })._wvNdOn) return;
            const CE = win && win.customElements;
            if (!CE) return;
            if (!CE.get("duplicates-merge-pane")) {
                try {
                    if (typeof CE.whenDefined === "function") {
                        CE.whenDefined("duplicates-merge-pane").then(() => {
                            try {
                                const lp = wvLivePlugin() as WvNdHost | null;
                                if (lp && win && !win.closed) wvWireOwnerRun(win, "nondup-pane", () => lp._wvNdPaneWire(win));
                            }
                            catch (e) {}
                        }, () => {});
                    }
                }
                catch (e) {}
                return;
            }
            const C = CE.get("duplicates-merge-pane") as { prototype?: { setItems?: unknown } } | undefined;
            const proto = C && C.prototype;
            if (!proto || typeof proto.setItems !== "function") return;
            wvWrap(proto, "setItems", LAYER, this._wvWireTag(), (orig: (...a: unknown[]) => unknown) => function (this: WvNdMergePane, ...args: unknown[]) {
                const r = orig.apply(this, args);
                try {
                    const lp = wvLivePlugin() as (WvNdHost & { _wvNdMsgDecorate(p: WvNdMergePane, items: WvNdItem[] | null): void }) | null;
                    if (lp) {
                        // setItems answers false when it put a message in the item pane instead of
                        // the merge pane (duplicatesMergePane.js): the button goes there (#87).
                        if (r === false) lp._wvNdMsgDecorate(this, args[1] ? null : (Array.isArray(args[0]) ? args[0] as WvNdItem[] : null));
                        else { lp._wvNdMsgDecorate(this, null); lp._wvNdPaneDecorate(this); }
                    }
                }
                catch (e) { Zotero.debug("[Weavero] nondup pane err: " + wvTabSessionErrText(e)); }
                return r;
            });
            // Panes open now.
            for (const el of Array.from((win && win.document ? win.document.querySelectorAll("duplicates-merge-pane") : []) as ArrayLike<Element>)) {
                try { this._wvNdPaneDecorate(el as WvNdMergePane); } catch (e) {}
            }
        }
        catch (e) { Zotero.debug("[Weavero] _wvNdPaneWire err: " + wvTabSessionErrText(e)); }
    }

    _wvNdPaneUnwire(this: WvNdHost, win: WvNdWin | null): void {
        try {
            const doc = win && win.document;
            if (doc) for (const el of Array.from(doc.querySelectorAll("#" + BTN_ID + ", #" + INFO_ID + ", #" + MSG_BTN_ID + ", #" + MSG_INFO_ID))) el.remove();
            const C = win && win.customElements ? win.customElements.get("duplicates-merge-pane") as { prototype?: object } | undefined : undefined;
            if (C && C.prototype) wvUnwrap(C.prototype, "setItems", LAYER);
        }
        catch (e) { Zotero.debug("[Weavero] _wvNdPaneUnwire err: " + wvTabSessionErrText(e)); }
    }

    /** The "Not Duplicates" / "Remove Mark" button after Zotero's Merge button, in its
     *  groupbox; in Both / Not Duplicates, a muted line when the selection holds marks. */
    _wvNdPaneDecorate(this: WvNdHost, pane: WvNdMergePane): void {
        const doc = pane.ownerDocument;
        const win = doc && doc.defaultView as unknown as WvNdWin | null;
        const merge = pane.querySelector("#zotero-duplicates-merge-button");
        const box = merge && merge.parentElement;
        if (!doc || !box) return;
        const items = Array.isArray(pane._items) ? pane._items : [];
        const libraryID = items.length ? items[0].libraryID : 0;
        const dup = this._wvNdDupOfPane(pane, libraryID);
        // Only the merge pane of Duplicate Items: Zotero's Merge Items on a selection anywhere
        // else (zoteroPane.js mergeSelectedItems) shows the same pane, where "Not Duplicates"
        // has no list to act on -- it showed there and marked the pair (merge review
        // 2026-12-04). A pane reused from Duplicate Items loses what was added there.
        if (!dup) {
            for (const el of Array.from(pane.querySelectorAll("#" + BTN_ID + ", #" + INFO_ID))) el.remove();
            return;
        }
        const mode = MODE.get(dup as object) || "dup";
        let btn = pane.querySelector("#" + BTN_ID) as (Element & { _wvNdTag?: string }) | null;
        const tag = this._wvWireTag();
        if (btn && btn._wvNdTag !== tag) { btn.remove(); btn = null; }
        if (!btn) {
            btn = doc.createXULElement("button") as Element & { _wvNdTag?: string };
            btn.id = BTN_ID;
            btn._wvNdTag = tag;
            btn.addEventListener("command", () => {
                try {
                    const lp = wvLivePlugin() as WvNdHost | null;
                    const its = Array.isArray(pane._items) ? pane._items.slice() : [];
                    if (!lp || !its.length) return;
                    const m = lp._wvNdModeOfPane(pane, its[0].libraryID);
                    const p = m === "not" ? lp._wvNdUnmarkItems(win, its) : lp._wvNdMarkItems(win, its);
                    p.catch((e: unknown) => Zotero.debug("[Weavero] nondup command err: " + wvTabSessionErrText(e)));
                }
                catch (e) { Zotero.debug("[Weavero] nondup command err: " + wvTabSessionErrText(e)); }
            });
            merge.after(btn);
        }
        btn.setAttribute("label", wvStr(mode === "not" ? "weavero-nondup-remove-mark" : "weavero-nondup-button", null, null));
        let info = pane.querySelector("#" + INFO_ID) as HTMLElement | null;
        const n = mode === "dup" ? 0 : (this as unknown as { _wvNdMarkedAmong(d: WvNdDup | null, i: WvNdItem[]): number })._wvNdMarkedAmong(dup, items);
        if (!n) { if (info) info.remove(); return; }
        if (!info) {
            info = doc.createXULElement("description") as unknown as HTMLElement;
            info.id = INFO_ID;
            info.className = "wv-nd-info";
            info.style.cssText = "color: var(--fill-secondary); margin-block: 0 4px;";
            box.insertBefore(info, merge);
        }
        info.textContent = wvStr("weavero-nondup-pairs-marked", { count: n }, null);
    }

    /** Issue #87 (2026-12-15): items of different types in one duplicate set (Zotero's title
     *  pass does not compare types). Zotero's setItems then shows "Merged items must all be of
     *  the same item type." in the item pane's MESSAGE pane and returns false before it sets
     *  `_items` (duplicatesMergePane.js; Zotero 10.0 through `ZoteroPane.itemPane`, 11 through
     *  `closest('item-pane')`: the same element), so the button inside the merge pane is never
     *  seen. The same button goes below that message, as Zotero's batch-edit prompt puts its
     *  button below its text (itemPane.js `#batch-edit-prompt`), and acts on `items`, the
     *  selection setItems was given. The merge stays impossible: Zotero's own refusal is
     *  untouched. `items` null: only what an earlier call left is removed. Zotero's next
     *  message replaces the box's children (itemMessagePane.js render), the button with them. */
    _wvNdMsgDecorate(this: WvNdHost, pane: WvNdMergePane, items: WvNdItem[] | null): void {
        const ip = pane.closest("item-pane");
        const box = ip && ip.querySelector("#zotero-item-pane-message-box");
        if (!box) return;
        for (const el of Array.from(box.querySelectorAll("#" + MSG_BTN_ID + ", #" + MSG_INFO_ID))) el.remove();
        const doc = pane.ownerDocument;
        const win = doc && doc.defaultView as unknown as WvNdWin | null;
        if (!doc || !items || items.length < 2) return;
        // Only the type refusal: every item regular (else Zotero's "only top-level" message),
        // one library, two types or more.
        if (!items.every((it) => it && typeof it.isRegularItem === "function" && it.isRegularItem())) return;
        const libraryID = items[0].libraryID;
        if (items.some((it) => it.libraryID !== libraryID)) return;
        if (new Set(items.map((it) => it.itemTypeID)).size < 2) return;
        // Duplicate Items only, as the merge pane's button (Merge Items elsewhere: Zotero's alone).
        const dup = this._wvNdDupOfPane(pane, libraryID);
        if (!dup) return;
        const mode = MODE.get(dup as object) || "dup";
        const its = items.slice();
        const n = mode === "dup" ? 0 : (this as unknown as { _wvNdMarkedAmong(d: WvNdDup | null, i: WvNdItem[]): number })._wvNdMarkedAmong(dup, its);
        if (n) {
            const info = doc.createXULElement("description") as unknown as HTMLElement;
            info.id = MSG_INFO_ID;
            info.className = "wv-nd-info";
            info.style.cssText = "color: var(--fill-secondary); align-self: center; text-align: center;";
            info.textContent = wvStr("weavero-nondup-pairs-marked", { count: n }, null);
            box.appendChild(info);
        }
        const btn = doc.createXULElement("button") as Element & { _wvNdItems?: WvNdItem[] };
        btn.id = MSG_BTN_ID;
        btn._wvNdItems = its;
        btn.setAttribute("label", wvStr(mode === "not" ? "weavero-nondup-remove-mark" : "weavero-nondup-button", null, null));
        (btn as unknown as HTMLElement).style.alignSelf = "center";
        btn.addEventListener("command", () => {
            try {
                const lp = wvLivePlugin() as WvNdHost | null;
                if (!lp) return;
                const m = lp._wvNdModeOfPane(pane, libraryID);
                const p = m === "not" ? lp._wvNdUnmarkItems(win, its) : lp._wvNdMarkItems(win, its);
                p.catch((e: unknown) => Zotero.debug("[Weavero] nondup command err: " + wvTabSessionErrText(e)));
            }
            catch (e) { Zotero.debug("[Weavero] nondup command err: " + wvTabSessionErrText(e)); }
        });
        box.appendChild(btn);
    }

    // ---- The items menu entry (pane.ts onShowing)

    /** "Not Duplicates" (or "Remove Mark" in that mode) at the end of the items menu, in
     *  Duplicate Items only, for 2+ regular items. */
    _wvNdItemsMenu(this: WvNdHost, doc: Document, menu: Element, selected: WvNdItem[], win: WvNdWin): void {
        try { const old = doc.getElementById(MENU_ID); if (old) old.remove(); } catch (e) {}
        if (!(this as unknown as { _wvNdOn?: boolean })._wvNdOn) return;
        const regs = (selected || []).filter((it) => it && typeof it.isRegularItem === "function" && it.isRegularItem());
        if (regs.length < 2) return;
        const dup = (this as unknown as { _wvNdDupOfWin(w: WvNdWin | null, l?: number): WvNdDup | null })._wvNdDupOfWin(win, regs[0].libraryID);
        if (!dup) return;
        const mode = MODE.get(dup as object) || "dup";
        wvMenuItem(doc, {
            l10n: { id: mode === "not" ? "weavero-nondup-menu-remove-mark" : "weavero-nondup-menu" },
            attrs: { id: MENU_ID },
            onCommand: () => {
                const lp = wvLivePlugin() as WvNdHost | null;
                if (!lp) return null;
                return mode === "not" ? lp._wvNdUnmarkItems(win, regs) : lp._wvNdMarkItems(win, regs);
            },
        }, menu);
    }

    // ---- Import / export (Settings > Merging Duplicates)

    /** The counts Settings shows: pairs stored, and pairs waiting for items not here. */
    async _wvNdStats(this: WvNdHost): Promise<{ pairs: number; waiting: number }> {
        const store = await this._wvNdStoreGet();
        let waiting = 0;
        for (const lk of Object.keys(store.libraries)) {
            const lid = wvNdLibraryIDOf(lk);
            if (!lid) { waiting += store.libraries[lk].pairs.length; continue; }
            try { waiting += (await this._wvNdResolve(lid, store.libraries[lk].pairs)).waiting; } catch (e) {}
        }
        return { pairs: wvNdCount(store), waiting };
    }

    /** Zoplicate's file of every library with marks. */
    async _wvNdExportDoc(this: WvNdHost): Promise<unknown> {
        const store = await this._wvNdStoreGet();
        return wvNdToZoplicate(store, (lk) => {
            const lid = wvNdLibraryIDOf(lk);
            if (!lid) return "";
            // The library's own name (Zotero's, localized for My Library).
            try { const lib = Zotero.Libraries.get(lid) as { name?: string } | false; return lib && lib.name ? lib.name : ""; }
            catch (e) { return ""; }
        }, new Date().toISOString());
    }

    /** A Zoplicate file merged into the store. Throws on a file that is not one. `unsaved`:
     *  what to say instead of "Imported" when the store could not be written, else "". */
    async _wvNdImportDoc(this: WvNdHost, doc: unknown): Promise<{ added: number; already: number; waiting: number; libsMissing: number; bad: number; unsaved: string }> {
        const parsed = wvNdParseZoplicate(doc);
        const store = await this._wvNdStoreGet();
        const r = wvNdImport(store, parsed, new Date().toISOString());
        let waiting = 0, libsMissing = 0;
        for (const l of parsed.libraries) {
            const lid = wvNdLibraryIDOf(l.lk);
            if (!lid) { libsMissing++; waiting += l.pairs.length; continue; }
            try { waiting += (await this._wvNdResolve(lid, l.pairs)).waiting; } catch (e) {}
        }
        // Nothing new in the file: nothing to lose, so nothing to say.
        const why = await this._wvNdSave();
        await this._wvNdRefreshAll();
        return { ...r, waiting, libsMissing, bad: parsed.badLibraries + parsed.badPairs, unsaved: r.added ? wvUnsavedText(why) : "" };
    }
}

const _ndDescriptors = Object.getOwnPropertyDescriptors(_NonDupMixin.prototype);
delete (_ndDescriptors as { constructor?: unknown }).constructor;
export const nonDupMethods = _ndDescriptors;
