// Typed relations, PHASE 1 (plan: the private work/typed-relations-plan-phase01-2026-12-08.md;
// MJT's answers in its §14). Pure parts: lib/rel-vocab.ts, rel-graph.ts, rel-store.ts,
// rel-infer.ts (phase 0, Node unit tests).
//
// DISPLAY ONLY (MJT 2026-12-08 17:41: "all the items stay separated items ... I only want
// a display improvement, no data structure change"): a type is never written to Zotero.
// The types live in `<data dir>/weavero/relations.json` (lib/rel-store.ts's document),
// read and written through lib/store.ts only. The one library write is Zotero's own plain
// Related link, both ways, when Add Relation joins two items not yet related -- the same
// write as Zotero's + and Weavero's Add Related… (reader.ts _addRelatedItemDialog).
//
// SHOWN WHILE LINKED (plan §4.4, MJT's Q3 "Yes, hide it, keep it"): a type shows on a row of
// Zotero's Related section only, so only while Zotero's link joins the two items. Zotero's
// −, Unrelate Items, an Undo, a group member's edit or an erase take the type away with the
// row; the record stays (dormant) and relating the two again brings it back. No wrap on any
// Zotero command.
//
// INFERENCE (layer 0, lib/rel-infer.ts; MJT's Q3 "Shown at once, faint mark"): a book section
// (conference paper, encyclopedia / dictionary entry) Related to a book whose title is its
// container title (or whose ISBN it shares) reads Part of at once, marked "inferred";
// Confirm stores it, Reject stores the refusal (both local only, allowed in read-only
// libraries: MJT's Q4).
//
// THE LOOK (D1 = "C: grouped headings", D6, D7): when a row of the section is typed, Zotero's
// rows are regrouped under "Part of" / "Contains" / "Related" headings, in that order (D7),
// each heading drawn as pane-scope's "This item" heading in the same section (D6:
// `.wv-count-group-head`, its count at the line's end), Zotero's rows otherwise untouched.
// A book's parts in Contains are in reading order (rel-graph.ts wvTrOrderParts: volume,
// first page, date, title), their pages muted after the title. Re-applied after each of
// Zotero's renders (relatedBox.js replaces the body's children) from pane.ts
// _processRelatedBoxes; a pass that finds the body already as wanted writes nothing (the
// pane's observer hears every write).
//
// WRITE GUARD (plan §7, MJT's Q5): a library Zotero says is not editable, or one listed in
// the hidden pref `extensions.zotero.weavero.relations.noWriteLibraries` ("u", "g<groupID>",
// set by hand in a profile and never in this repository), gets no library write and no
// Set Type / Remove Type / Add Relation: Confirm / Reject only.
//
// Guards: test/relations.spec.js, test/relations-pane.spec.js.

import { wvLivePlugin } from "../lib/live";
import { wvMainWins } from "../lib/windows";
import { wvStorePath, wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvStr, wvL10n, wvZoteroText } from "../lib/l10n";
import { wvItemsSaved, wvItemsUndone } from "../lib/unsaved";
import { wvHtmlEl, wvSetBoolAttr, winOf } from "../lib/dom";
import { wvMenuItem, wvMenuImage, wvMenuTip } from "../lib/menu";
import { wvStageNativeUndo } from "./undo";
import { wvNdLibKey } from "./nondup";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvTrOrderParts } from "../lib/rel-graph";
import {
    WvTrStore, WvTrItemEnd, WvTrRecord, wvTrEmptyStore, wvTrStoreFromRead, wvTrToDoc, wvTrBetween,
    wvTrUsable, wvTrEndId, wvTrAdd, wvTrRemoveType,
} from "../lib/rel-store";
import { WvTrInferItem, WV_TR_PART_TYPES, WV_TR_WHOLE_TYPES, wvTrInferMatch, wvTrInferPart } from "../lib/rel-infer";

interface WvTrItem {
    isEditable?(): boolean;
    reload?(types: string[], unchanged: boolean): Promise<unknown>;
    id: number;
    key: string;
    libraryID: number;
    itemType: string;
    deleted?: boolean;
    relatedItems?: string[];
    getField(name: string, unformatted?: boolean, includeBaseMapped?: boolean): unknown;
    getDisplayTitle(): string;
    isRegularItem?(): boolean;
    addRelatedItem(it: WvTrItem): boolean;
    getRelationsByPredicate?(predicate: string): string[];
    save(opts?: Record<string, unknown>): Promise<unknown>;
}
interface WvTrRelatedBox extends Element {
    item?: WvTrItem | null;
    _getRelatedItems?(): WvTrItem[];
    _forceRenderAll?(): unknown;
}
interface WvTrWin {
    document: Document;
    openDialog(url: string, name: string, features: string, arg: unknown): unknown;
}
interface WvTrDialogIO {
    dataIn: null;
    dataOut: number[] | null;
    deferred: { promise: Promise<unknown> };
    itemTreeID: string;
    filterLibraryIDs: number[];
}

declare const Zotero: {
    debug(s: string): void;
    alert(win: unknown, title: string, msg: string): void;
    getLocaleCollation(): { compareString(level: number, a: string, b: string): number };
    Promise: { defer(): { promise: Promise<unknown> } };
    Items: {
        get(id: number): WvTrItem | false;
        getAsync(ids: number[]): Promise<WvTrItem[]>;
        getByLibraryAndKey(libraryID: number, key: string): WvTrItem | false;
        getSortTitle(s: string): string;
    };
    Libraries: { get(id: number): { editable?: boolean } | false };
    Relations: { replacedItemPredicate: string };
    URI: { getURIItemLibraryKey(uri: string): { libraryID: number; key: string } | false };
    Prefs: { get(name: string, global?: boolean): unknown };
    DB: { executeTransaction(fn: () => Promise<void>): Promise<unknown> };
};

const FILE = "relations.json";
/** Hidden, set by hand (plan §7): libraries that get no write from this feature. */
const NOWRITE_PREF = "extensions.zotero.weavero.relations.noWriteLibraries";
const MENU_ID = "wv-itemmenu-tr-add";

/** A row's type as seen from the section's item: Part of (this item is part of the row's),
 *  Contains (the row's item is part of this one), or plain Related. */
export type WvTrRowKey = "partOf" | "hasPart" | "related";
export interface WvTrRowType {
    key: WvTrRowKey;
    /** Shown by inference, not stored (the faint mark). */
    inferred: boolean;
    /** What the inference matched on. */
    by?: "isbn" | "title";
    /** A stored record says so (chosen or confirmed). */
    stored: boolean;
}

type WvTrSetResult = { ok: true } | { ok: false; reason: string };

interface WvTrRowInfo { row: Element; item: WvTrItem | null; t: WvTrRowType | null }

interface WvTrHost {
    _wvTrStoreGet(): Promise<WvTrStore>;
    _wvTrSave(undo?: () => void, win?: unknown): Promise<boolean>;
    _wvTrCanWrite(libraryID: number): boolean;
    _wvTrRowType(own: WvTrItem, rel: WvTrItem): WvTrRowType;
    _wvTrDecorate(doc: Document): void;
    _wvTrRefreshAll(): void;
    _wvTrRowItem(row: Element): WvTrItem | null;
    _wvTrMapRows(rb: WvTrRelatedBox, rows: Element[]): Array<WvTrItem | null>;
    _wvTrDecorateBox(rb: WvTrRelatedBox): void;
    _wvTrDecorateRow(row: Element, item: WvTrItem | null, t: WvTrRowType | null, sig: string): void;
    _wvTrSetPair(store: WvTrStore, own: WvTrItem, rel: WvTrItem, key: WvTrRowKey): WvTrSetResult;
    _wvTrRowCommand(own: WvTrItem, rel: WvTrItem, what: string, win?: unknown): Promise<boolean>;
    _wvTrRefused(win: unknown, own: WvTrItem, rel: WvTrItem, key: WvTrRowKey): void;
    _wvTrAddRelationDialog(win: WvTrWin, item: WvTrItem, key: WvTrRowKey): Promise<void>;
    _wvTrAddRelation(win: unknown, item: WvTrItem, picked: WvTrItem[], key: WvTrRowKey): Promise<WvTrItem[]>;
}

const live = () => wvLivePlugin() as unknown as WvTrHost | null;

/** The order of the groups (MJT D7, 2026-12-09): top-down. */
const GROUPS: readonly WvTrRowKey[] = ["partOf", "hasPart", "related"];
const HEAD_L10N: Record<WvTrRowKey, string> = {
    partOf: "weavero-tr-part-of", hasPart: "weavero-tr-contains", related: "weavero-tr-related",
};
const TYPE_L10N: Record<WvTrRowKey, string> = {
    partOf: "weavero-tr-menu-type-part-of", hasPart: "weavero-tr-menu-type-contains", related: "weavero-tr-menu-type-related",
};

/** The store in memory (this bundle's), loaded once. */
let STORE: WvTrStore | null = null;
let LOADING: Promise<WvTrStore> | null = null;
/** relations.json exists but did not read, is not a store, or is a newer build's: never
 *  written over this session; the commands that change a type are off. */
let READ_ONLY = false;
/** Counts the saves: a command whose own write was refused sees that another went out meanwhile. */
let SAVES = 0;
/** Each of Zotero's Related rows -> its item's id, learnt once per row (Zotero's row holds
 *  no id: relatedBox.js captures it in its click closure). A WeakMap: no DOM write. */
const ROW_ITEM = new WeakMap<Element, number>();
/** Each Related body -> the layout last written there, when, and how many times since:
 *  the no-progress guard of _wvTrDecorateBox. A WeakMap: no DOM write. */
const WROTE = new WeakMap<Element, { sig: string; t: number; n: number }>();

function itemEnd(it: WvTrItem | null | undefined): WvTrItemEnd | null {
    if (!it) return null;
    const lib = wvNdLibKey(it.libraryID);
    if (!lib || !it.key) return null;
    return { kind: "item", lib, key: String(it.key) };
}

/** An item's end, then the ends of the items merged into it: Zotero moves the Related links to
 *  the item kept and notes each merged one there (dc:replaces, mergeItems.mjs), while a
 *  record keeps the key it was made with (plan 4.3; review 2026-12-18). */
function itemEnds(it: WvTrItem | null | undefined): WvTrItemEnd[] {
    const own = itemEnd(it);
    if (!it || !own) return [];
    const out = [own];
    try {
        const uris = typeof it.getRelationsByPredicate === "function" ? it.getRelationsByPredicate(Zotero.Relations.replacedItemPredicate) : [];
        for (const uri of uris || []) {
            const o = Zotero.URI.getURIItemLibraryKey(uri);
            const lib = o ? wvNdLibKey(o.libraryID) : "";
            if (o && lib && o.key) out.push({ kind: "item", lib, key: String(o.key) });
        }
    }
    catch (e) {}
    return out;
}

/** The records between two items, `fromA` when they start at `a`: theirs; with none, those of the
 *  items merged into them. */
function pairRecords(store: WvTrStore, a: WvTrItemEnd[], b: WvTrItemEnd[]): Array<{ rec: WvTrRecord; fromA: boolean }> {
    const all: Array<{ rec: WvTrRecord; fromA: boolean }> = [];
    for (const x of a) {
        for (const y of b) {
            const id = wvTrEndId(x);
            for (const rec of wvTrBetween(store, x, y)) {
                if (rec.type === "partOf" && wvTrUsable(rec)) all.push({ rec, fromA: wvTrEndId(rec.from) === id });
            }
            if (x === a[0] && y === b[0] && all.length) return all;
        }
    }
    return all;
}

/** Take the types between two items away, those of the items merged into them too. */
function removeTypes(store: WvTrStore, a: WvTrItem, b: WvTrItem): WvTrRecord[] {
    const gone: WvTrRecord[] = [];
    for (const x of itemEnds(a)) for (const y of itemEnds(b)) gone.push(...wvTrRemoveType(store, x, y, "partOf"));
    return gone;
}

/** The pairs' records as they are now; the function answered puts them back so (a write refused:
 *  the memory is what the file holds again). Copies: wvTrAdd changes a record in place. */
function keepPairs(store: WvTrStore, pairs: Array<[WvTrItem, WvTrItem]>): () => void {
    const between = () => {
        const out = new Set<WvTrRecord>();
        for (const [a, b] of pairs) for (const x of itemEnds(a)) for (const y of itemEnds(b)) for (const r of wvTrBetween(store, x, y)) out.add(r);
        return out;
    };
    const was = JSON.parse(JSON.stringify([...between()])) as WvTrRecord[];
    return () => {
        const now = between();
        store.relations = store.relations.filter((r) => !now.has(r)).concat(was);
    };
}

/** Whether `own` and `rel` match by their fields alone, whatever else is Related: the part and the
 *  whole, or null. */
function fieldMatch(own: WvTrItem, rel: WvTrItem): { part: WvTrItem; whole: WvTrItem } | null {
    for (const [part, whole] of [[own, rel], [rel, own]]) if (wvTrInferMatch(inferDesc(part), inferDesc(whole))) return { part, whole };
    return null;
}

/** An item's date as Zotero sorts it ("2019-05-00 May 2019"): the text typed has no order. */
function sortDate(it: WvTrItem | null): string {
    try { const v = it ? it.getField("date", true, true) : ""; return typeof v === "string" ? v : ""; }
    catch (e) { return ""; }
}

function field(it: WvTrItem | null, name: string, base = false): string {
    try {
        const v = it ? it.getField(name, false, base) : "";
        return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
    }
    catch (e) { return ""; }
}

/** An item as the inference reads it: the container title through the base field
 *  publicationTitle (bookTitle, proceedingsTitle, ...: schema.json's base mappings). */
function inferDesc(it: WvTrItem): WvTrInferItem {
    return {
        type: String(it.itemType || ""), title: field(it, "title"), shortTitle: field(it, "shortTitle"),
        container: field(it, "publicationTitle", true), isbn: field(it, "ISBN"), volume: field(it, "volume"),
        edition: field(it, "edition"), deleted: !!it.deleted,
    };
}

/** The live items Related to `it` (Zotero's own reading: relatedItems keys in its library). */
function relatedOf(it: WvTrItem): WvTrItem[] {
    const out: WvTrItem[] = [];
    try {
        for (const k of it.relatedItems || []) {
            const r = Zotero.Items.getByLibraryAndKey(it.libraryID, k);
            if (r) out.push(r);
        }
    }
    catch (e) {}
    return out;
}

function isRegular(it: WvTrItem | null | undefined): it is WvTrItem {
    try { return !!it && typeof it.isRegularItem === "function" && it.isRegularItem(); }
    catch (e) { return false; }
}

function collate(): (a: string, b: string) => number {
    try {
        const c = Zotero.getLocaleCollation();
        return (a: string, b: string) => c.compareString(1, a, b);
    }
    catch (e) { return (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0); }
}

function displayTitle(it: WvTrItem | null): string {
    try { return it ? String(it.getDisplayTitle() || "") : ""; }
    catch (e) { return ""; }
}

/** Zotero's own row order for a related box (relatedBox.js render: _getRelatedItems sorted
 *  by Zotero.Items.getSortTitle(getDisplayTitle()) in the locale's collation). */
function zoteroOrder(rb: WvTrRelatedBox): WvTrItem[] {
    let list: WvTrItem[] = [];
    try {
        if (typeof rb._getRelatedItems === "function") list = rb._getRelatedItems().slice();
        else if (rb.item) {
            const own = rb.item;
            list = relatedOf(own).filter((r) => own.deleted || !r.deleted);
        }
    }
    catch (e) { list = []; }
    const col = collate();
    const titles = new Map<number, string>();
    const t = (it: WvTrItem) => {
        let s = titles.get(it.id);
        if (s === undefined) {
            try { s = String(Zotero.Items.getSortTitle(it.getDisplayTitle())); }
            catch (e) { s = ""; }
            titles.set(it.id, s);
        }
        return s;
    };
    list.sort((a, b) => col(t(a), t(b)));
    return list;
}

function readOnlyTip(): string {
    return wvStr(READ_ONLY ? "weavero-tr-store-read-only-tip" : "weavero-tr-read-only-tip", null, null);
}

class _RelationsMixin {
    // ---- The store

    async _wvTrStoreGet(this: WvTrHost): Promise<WvTrStore> {
        if (STORE) return STORE;
        if (LOADING === null) {
            LOADING = (async () => {
                const r = await wvStoreRead(wvStorePath(FILE), { onParseError: "move-aside", guard: true });
                const got = wvTrStoreFromRead(r, { nowMs: Date.now() });
                if (got.readOnly) {
                    READ_ONLY = true;
                    Zotero.debug("[Weavero] relations: relations.json kept as it is, not written this session (" + r.status + (got.newer ? ", newer build" : "") + ")");
                }
                return got.store;
            })().then((s) => { STORE = s; return s; }, () => { STORE = wvTrEmptyStore(); READ_ONLY = true; return STORE; });
        }
        return LOADING;
    }

    /** relations.json written: true once it is on the disk. A write the OS refused (after lib/store.ts's
     *  retries) puts back what the command changed (`undo`) and is said, with the file and the reason:
     *  shown as saved, the type was gone after a restart (rev-relations 1, 2026-12-23). */
    async _wvTrSave(this: WvTrHost, undo?: () => void, win?: unknown): Promise<boolean> {
        if (!STORE) return false;
        if (READ_ONLY) { Zotero.debug("[Weavero] relations: store not written (the file on disk could not be read)"); return false; }
        const n = ++SAVES;
        const out = await wvStoreWrite(wvStorePath(FILE), wvTrToDoc(STORE), { report: true });
        if (out.ok) return true;
        if (undo) undo();
        // Another command's write, gone out since, holds this change: written once more without it.
        if (SAVES !== n && STORE) await wvStoreWrite(wvStorePath(FILE), wvTrToDoc(STORE));
        // The existing "Not written: <path> (<reason>)" message.
        try { Zotero.alert(win || null, "Weavero", wvStr("weavero-feeds-alerts-export-failed", { path: wvStorePath(FILE), reason: wvTabSessionErrText(out.error) }, null)); }
        catch (e) {}
        return false;
    }

    /** For the specs: the store in memory (loaded), and whether it is read-only. */
    async _wvTrStoreForTest(this: WvTrHost): Promise<{ store: WvTrStore; readOnly: boolean }> {
        const store = await this._wvTrStoreGet();
        return { store, readOnly: READ_ONLY };
    }

    /** For the specs: forget the store in memory (the next use reads the file again, as a
     *  restart would). */
    _wvTrStoreDropForTest(): void {
        STORE = null;
        LOADING = null;
        READ_ONLY = false;
    }

    // ---- Libraries

    /** Whether this feature may write to `libraryID` (Zotero's Related link) and change a
     *  type there (plan §7): Zotero's `editable`, and not in the hidden no-write list. */
    _wvTrCanWrite(libraryID: number): boolean {
        try {
            const lib = Zotero.Libraries.get(libraryID);
            if (!lib || !lib.editable) return false;
            const lk = wvNdLibKey(libraryID);
            const raw = Zotero.Prefs.get(NOWRITE_PREF, true);
            const listed = (typeof raw === "string" ? raw : "").split(/[\s,;]+/).filter(Boolean);
            return !!lk && !listed.includes(lk);
        }
        catch (e) { return false; }
    }

    // ---- Types

    /** The type of `rel`'s row in `own`'s Related section. */
    _wvTrRowType(this: WvTrHost, own: WvTrItem, rel: WvTrItem): WvTrRowType {
        const plain: WvTrRowType = { key: "related", inferred: false, stored: false };
        const store = STORE;
        const eo = itemEnds(own), er = itemEnds(rel);
        if (!store || !eo.length || !er.length || !isRegular(own) || !isRegular(rel)) return plain;
        const holding = pairRecords(store, eo, er).find((p) => p.rec.status !== "rejected");
        if (holding) return { key: holding.fromA ? "partOf" : "hasPart", inferred: false, stored: true };
        // The inference, from the part's side (G7 needs every book Related to the part).
        let part: WvTrItem | null = null, whole: WvTrItem | null = null, key: WvTrRowKey = "related";
        if (WV_TR_PART_TYPES.includes(own.itemType) && WV_TR_WHOLE_TYPES.includes(rel.itemType)) { part = own; whole = rel; key = "partOf"; }
        else if (WV_TR_WHOLE_TYPES.includes(own.itemType) && WV_TR_PART_TYPES.includes(rel.itemType)) { part = rel; whole = own; key = "hasPart"; }
        if (!part || !whole) return plain;
        const pe = key === "partOf" ? eo : er;
        const books = relatedOf(part).filter((b) => WV_TR_WHOLE_TYPES.includes(b.itemType));
        const cands = books.map((b) => {
            const rejected = pairRecords(store, pe, itemEnds(b)).some((p) => p.rec.status === "rejected" && p.fromA);
            return { item: inferDesc(b), related: true, rejected };
        });
        const res = wvTrInferPart(inferDesc(part), cands);
        if (res.result === "partOf" && res.whole !== undefined && books[res.whole] && books[res.whole].id === whole.id) {
            return { key, inferred: true, by: res.by, stored: false };
        }
        return plain;
    }

    // ---- The Related section (pane.ts _processRelatedBoxes calls this after its own pass)

    /** Every item-pane Related section of `doc`, grouped by type (D1 = C). Loads the store
     *  first: until then nothing changes, and every open section is drawn once it is in. */
    _wvTrDecorate(this: WvTrHost, doc: Document): void {
        if (!doc || typeof doc.querySelectorAll !== "function") return;
        if (!STORE) {
            this._wvTrStoreGet().then(() => {
                const lp = live();
                if (lp) lp._wvTrRefreshAll();
            }, () => {});
            return;
        }
        for (const rb of Array.from(doc.querySelectorAll('related-box[data-pane="related"]')) as WvTrRelatedBox[]) {
            try { this._wvTrDecorateBox(rb); }
            catch (e) { Zotero.debug("[Weavero] relations decorate err: " + (e instanceof Error ? e.message : "?")); }
        }
    }

    /** Every open window's sections drawn again (after a change of the store). */
    _wvTrRefreshAll(this: WvTrHost): void {
        for (const w of wvMainWins() as WvTrWin[]) {
            try { this._wvTrDecorate(w.document); } catch (e) {}
        }
    }

    /** The item behind one of Zotero's Related rows, or null (learnt by _wvTrMapRows). */
    _wvTrRowItem(row: Element): WvTrItem | null {
        const id = ROW_ITEM.get(row);
        if (!id) return null;
        try { return Zotero.Items.get(id) || null; }
        catch (e) { return null; }
    }

    /** Learn each row's item: Zotero's order when the body still is in it (a fresh render),
     *  else by the title Zotero froze on the row's box (aria-label), first unused match. */
    _wvTrMapRows(rb: WvTrRelatedBox, rows: Element[]): Array<WvTrItem | null> {
        const order = zoteroOrder(rb);
        const byId = new Map<number, WvTrItem>(order.map((it) => [it.id, it]));
        const out: Array<WvTrItem | null> = rows.map(() => null);
        const used = new Set<number>();
        rows.forEach((row, i) => {
            const id = ROW_ITEM.get(row);
            const it = id ? byId.get(id) : undefined;
            if (it) { out[i] = it; used.add(it.id); }
        });
        const label = (row: Element) => {
            const box = row.querySelector(":scope > .box");
            return (box && box.getAttribute("aria-label")) || "";
        };
        const fresh = rows.length === order.length && rows.every((row, i) => !out[i] && label(row) === displayTitle(order[i]));
        rows.forEach((row, i) => {
            if (out[i]) return;
            const it = fresh ? order[i] : (order.find((o) => !used.has(o.id) && displayTitle(o) === label(row)) || null);
            if (it) { out[i] = it; used.add(it.id); ROW_ITEM.set(row, it.id); }
        });
        return out;
    }

    /** One section: Zotero's rows regrouped under typed headings, or given back in Zotero's
     *  order when nothing in it is typed. Writes only what differs. */
    _wvTrDecorateBox(this: WvTrHost, rb: WvTrRelatedBox): void {
        const own = rb.item;
        const body = rb.querySelector(":scope .body");
        if (!own || !body) return;
        const doc = body.ownerDocument;
        const rows = Array.from(body.children).filter((el) => el.classList.contains("row"));
        const items = this._wvTrMapRows(rb, rows);
        // In Zotero's order first (the body may still be in a previous pass's): each group
        // keeps it, Contains apart (reading order).
        const order = zoteroOrder(rb).map((it) => it.id);
        // Zotero sets a section's item without drawing it (relatedBox.js `set item`; render()
        // comes later, as after a relation change): until then the rows are another item's.
        // Write nothing then. Re-appended, they woke the pane's observer (a .row added), which
        // called this pass again on the same rows: a microtask loop that starved Zotero's
        // render, ~1 GB/min (trel1m3 and trel1hang on linux-a, 2026-12-09). Zotero's render
        // replaces the rows, and the observer brings this pass back.
        if (rows.length !== order.length || items.some((it) => !it)) return;
        const itemOf = new Map<Element, WvTrItem | null>(rows.map((row, i) => [row, items[i]]));
        const at = (x: WvTrRowInfo) => { const k = x.item ? order.indexOf(x.item.id) : -1; return k < 0 ? 1e9 : k; };
        const infos: WvTrRowInfo[] = rows.map((row, i) => {
            const it = items[i];
            return { row, item: it, t: it ? this._wvTrRowType(own, it) : null };
        }).sort((a, b) => at(a) - at(b));
        const typed = infos.some((x) => !!x.t && x.t.key !== "related");
        type Want = { head?: WvTrRowKey; n?: number; info?: WvTrRowInfo };
        const want: Want[] = [];
        if (typed) {
            const col = collate();
            for (const g of GROUPS) {
                let members = infos.filter((x) => (x.t ? x.t.key : "related") === g);
                if (!members.length) continue;
                if (g === "hasPart") {
                    const parts = members.map((x) => ({
                        id: String(x.item ? x.item.key : ""), x, pages: field(x.item, "pages"), volume: field(x.item, "volume"),
                        date: sortDate(x.item), title: displayTitle(x.item),
                    }));
                    members = wvTrOrderParts(parts, col).map((p) => p.x);
                }
                want.push({ head: g, n: members.length });
                for (const m of members) want.push({ info: m });
            }
        }
        else {
            // Zotero's order again (a type just removed, a store emptied).
            for (const m of infos) want.push({ info: m });
        }
        // What a typed row carries: its type, the inference, a part's pages.
        const rowSig = (x: WvTrRowInfo) => {
            if (!typed || !x.t || x.t.key === "related") return "";
            const pages = x.t.key === "hasPart" ? field(x.item, "pages") : "";
            return x.t.key + "|" + (x.t.inferred ? "inf:" + (x.t.by || "") : "") + "|" + pages;
        };
        const wantSig = want.map((w) => (w.head ? "h:" + w.head + ":" + w.n
            : "r:" + (w.info && w.info.item ? w.info.item.id : "?") + ":" + (w.info ? rowSig(w.info) : ""))).join(",");
        const haveSig = Array.from(body.children).map((el) => {
            if (el.classList.contains("wv-tr-head")) return "h:" + el.getAttribute("data-wv-tr-key") + ":" + el.getAttribute("data-wv-tr-n");
            if (el.classList.contains("row")) {
                // The mapping wantSig was built from: two readings of one row never agreed.
                const it = itemOf.get(el);
                return "r:" + (it ? it.id : "?") + ":" + (el.getAttribute("data-wv-tr-sig") || "");
            }
            return "x";
        }).join(",");
        if (wantSig === haveSig) return;
        // No progress: the same layout written again and again on one body within moments
        // means something undoes it each time -- stop rather than feed a loop (2026-12-09).
        const now = Date.now();
        const last = WROTE.get(body);
        if (last && last.sig === wantSig && now - last.t < 250) {
            if (++last.n > 5) {
                if (last.n === 6) Zotero.debug("[Weavero] relations: the Related section was redrawn 6 times in 250 ms, left as it is");
                return;
            }
        }
        else WROTE.set(body, { sig: wantSig, t: now, n: 1 });
        for (const h of Array.from(body.querySelectorAll(":scope > .wv-tr-head"))) h.remove();
        // A row moves only when it is out of place: a .row added wakes the pane's observer,
        // which runs this pass again, so a row already where it belongs is never touched.
        let k = 0;
        for (const w of want) {
            let el: Element;
            if (w.head) {
                const head = wvHtmlEl(doc, "div", "wv-count-group-head wv-tr-head");
                // Weavero's whole: the shutdown sweep removes it (index.ts _wvStripWindowChrome).
                head.setAttribute("data-wv-owned", "true");
                head.setAttribute("data-wv-tr-key", w.head);
                head.setAttribute("data-wv-tr-n", String(w.n));
                wvHtmlEl(doc, "span", "wv-count-group-title", wvStr(HEAD_L10N[w.head], null, null), head);
                wvHtmlEl(doc, "span", "wv-count-group-n", String(w.n), head);
                el = head;
            }
            else {
                const x = w.info;
                if (!x) continue;
                this._wvTrDecorateRow(x.row, x.item, typed ? x.t : null, rowSig(x));
                el = x.row;
            }
            const at = body.children[k] || null;
            if (at !== el) body.insertBefore(el, at);
            k++;
        }
    }

    /** A row's muted ends: a part's pages (in Contains), the "inferred" mark with its
     *  tooltip (Gecko's, through `title`). An empty `sig`: the row as Zotero drew it. */
    _wvTrDecorateRow(row: Element, item: WvTrItem | null, t: WvTrRowType | null, sig: string): void {
        for (const el of Array.from(row.querySelectorAll(":scope > .box > .wv-tr-end"))) el.remove();
        if (!sig || !t) {
            row.removeAttribute("data-wv-tr");
            row.removeAttribute("data-wv-tr-sig");
            return;
        }
        row.setAttribute("data-wv-tr", t.key + (t.inferred ? " inferred" : ""));
        row.setAttribute("data-wv-tr-sig", sig);
        const box = row.querySelector(":scope > .box");
        if (!box) return;
        const doc = row.ownerDocument;
        const pages = t.key === "hasPart" ? field(item, "pages") : "";
        if (pages) {
            const s = wvHtmlEl(doc, "span", "wv-tr-end wv-tr-pages", wvStr("weavero-tr-pages", { pages }, null), box);
            s.setAttribute("data-wv-owned", "true");
        }
        if (t.inferred) {
            const s = wvHtmlEl(doc, "span", "wv-tr-end wv-tr-inferred", wvStr("weavero-tr-inferred", null, null), box);
            s.setAttribute("data-wv-owned", "true");
            s.setAttribute("title", wvStr("weavero-tr-inferred-tip", { by: t.by === "isbn" ? "isbn" : "title" }, null));
        }
    }

    /** destroy(): every section back as Zotero draws it (its own render, its own order). */
    _wvTrTeardown(): void {
        for (const w of wvMainWins() as WvTrWin[]) {
            try {
                const doc = w.document;
                for (const el of Array.from(doc.querySelectorAll(".wv-tr-head, .wv-tr-end"))) el.remove();
                for (const rb of Array.from(doc.querySelectorAll('related-box[data-pane="related"]')) as WvTrRelatedBox[]) {
                    let had = false;
                    for (const row of Array.from(rb.querySelectorAll(".body > .row[data-wv-tr]"))) {
                        row.removeAttribute("data-wv-tr");
                        row.removeAttribute("data-wv-tr-sig");
                        had = true;
                    }
                    if (had && typeof rb._forceRenderAll === "function") {
                        Promise.resolve(rb._forceRenderAll()).catch(() => {});
                    }
                }
            }
            catch (e) {}
        }
    }

    // ---- Changing a type

    /** Store `own` -key-> `rel` (Set Type): what held between the two goes, then the new
     *  record; a refusal (a cycle) puts back what was there. Rejections stay. */
    _wvTrSetPair(this: WvTrHost, store: WvTrStore, own: WvTrItem, rel: WvTrItem, key: WvTrRowKey): WvTrSetResult {
        const eo = itemEnd(own), er = itemEnd(rel);
        if (!eo || !er) return { ok: false, reason: "bad-end" };
        const gone = removeTypes(store, own, rel);
        if (key === "related") {
            // Plain from now on: an inference that types the pair is refused, also one that waits
            // (two editions match, none is guessed until one goes: rev-relations 3, 2026-12-23).
            const m = fieldMatch(own, rel);
            if (m) {
                const part = m.part === own ? eo : er, whole = m.part === own ? er : eo;
                wvTrAdd(store, { type: "partOf", from: part, to: whole, status: "rejected", source: "inferred" }, { nowMs: Date.now() });
            }
            return { ok: true };
        }
        const from = key === "partOf" ? eo : er, to = key === "partOf" ? er : eo;
        const r = wvTrAdd(store, { type: "partOf", from, to, status: "chosen", source: "me" }, { nowMs: Date.now() });
        if (!r.ok) { store.relations.push(...gone); return { ok: false, reason: (r as { reason?: string }).reason || "refused" }; }
        return { ok: true };
    }

    /** The row menu's commands. `asked`: "confirm" / "reject" an inferred type (allowed in
     *  any library: local only, MJT's Q4), "set:<key>", "remove" (writable libraries).
     *  Set Type on the guessed type of a guessed row is a confirmation (MJT D8 2026-12-09,
     *  "The guessed type (Recommended)"). */
    async _wvTrRowCommand(this: WvTrHost, own: WvTrItem, rel: WvTrItem, asked: string, win?: unknown): Promise<boolean> {
        const store = await this._wvTrStoreGet();
        if (READ_ONLY) return false;
        const t = this._wvTrRowType(own, rel);
        const eo = itemEnd(own), er = itemEnd(rel);
        if (!eo || !er) return false;
        const what = t.inferred && asked === "set:" + t.key ? "confirm" : asked;
        const undo = keepPairs(store, [[own, rel]]);
        if (what === "confirm" || what === "reject") {
            if (!t.inferred) return false;
            const part = t.key === "partOf" ? eo : er, whole = t.key === "partOf" ? er : eo;
            const r = wvTrAdd(store, { type: "partOf", from: part, to: whole, status: what === "confirm" ? "confirmed" : "rejected", source: "inferred" }, { nowMs: Date.now() });
            if (!r.ok) { this._wvTrRefused(win, own, rel, t.key); return false; }
        }
        else {
            if (!this._wvTrCanWrite(own.libraryID)) return false;
            if (what === "remove") removeTypes(store, own, rel);
            else if (what.startsWith("set:")) {
                const key = what.slice(4) as WvTrRowKey;
                if (!GROUPS.includes(key)) return false;
                const r = this._wvTrSetPair(store, own, rel, key);
                if (!r.ok) { this._wvTrRefused(win, own, rel, key); return false; }
            }
            else return false;
        }
        const ok = await this._wvTrSave(undo, win);
        this._wvTrRefreshAll();
        return ok;
    }

    /** A type refused because it would make an item part of itself (rel-graph's cycle check),
     *  said with the two items' titles. */
    _wvTrRefused(win: unknown, own: WvTrItem, rel: WvTrItem, key: WvTrRowKey): void {
        const part = key === "hasPart" ? rel : own, whole = key === "hasPart" ? own : rel;
        try { Zotero.alert(win || null, "Weavero", wvStr("weavero-tr-cycle", { part: displayTitle(part), whole: displayTitle(whole) }, null)); }
        catch (e) {}
    }

    /** The row menu's entries, after Weavero's own (MJT D2 "Right-click + item menu";
     *  mockup M2): an inferred row Confirm Type / Reject Type (the type at the line's end)
     *  and Set Type ▸ (the guessed type checked, D8); a typed row Set Type ▸ (its type checked) and Remove Type; a plain row
     *  Set Type ▸ (Related checked). Called by annotation.ts _openRelatedItemContextMenu. */
    _wvTrRowMenu(this: WvTrHost, popup: Element, own: WvTrItem, rel: WvTrItem): void {
        if (!popup || !isRegular(own) || !isRegular(rel) || !STORE) return;
        const doc = popup.ownerDocument as Document;
        const t = this._wvTrRowType(own, rel);
        const canWrite = this._wvTrCanWrite(own.libraryID) && !READ_ONLY;
        const win = winOf(popup);
        const run = (what: string) => () => {
            const lp = live();
            return lp ? lp._wvTrRowCommand(own, rel, what, win) : null;
        };
        const last = popup.lastElementChild;
        if (last && last.localName !== "menuseparator") popup.appendChild(doc.createXULElement("menuseparator"));
        const typeLabel = (k: WvTrRowKey) => wvStr(TYPE_L10N[k]);
        if (t.inferred) {
            for (const [what, id] of [["confirm", "weavero-tr-menu-confirm"], ["reject", "weavero-tr-menu-reject"]]) {
                const mi = wvMenuItem(doc, { l10n: { id }, attrs: { id: "wv-tr-menu-" + what }, acceltext: typeLabel(t.key), onCommand: run(what), disabled: READ_ONLY }, popup);
                if (READ_ONLY) wvMenuTip(mi, readOnlyTip());
            }
        }
        const menu = doc.createXULElement("menu");
        menu.id = "wv-tr-menu-set-type";
        wvL10n(menu, "weavero-tr-menu-set-type");
        const sub = doc.createXULElement("menupopup");
        menu.appendChild(sub);
        // A guessed row checks its guessed type (MJT D8 2026-12-09); picking it confirms.
        const current: WvTrRowKey = t.stored || t.inferred ? t.key : "related";
        for (const k of GROUPS) {
            const mi = wvMenuItem(doc, {
                l10n: { id: TYPE_L10N[k] }, attrs: { id: "wv-tr-menu-type-" + k, type: "radio", name: "wv-tr-type" },
                onCommand: run("set:" + k),
            }, sub);
            if (k === current) mi.setAttribute("checked", "true");
        }
        wvSetBoolAttr(menu, "disabled", !canWrite);
        if (!canWrite) wvMenuTip(menu, readOnlyTip());
        popup.appendChild(menu);
        if (t.stored) {
            const rm = wvMenuItem(doc, { l10n: { id: "weavero-tr-menu-remove-type" }, attrs: { id: "wv-tr-menu-remove-type" }, onCommand: run("remove"), disabled: !canWrite }, popup);
            if (!canWrite) wvMenuTip(rm, readOnlyTip());
        }
    }

    // ---- Add Relation (the items menu; pane.ts onShowing)

    /** "Add Relation ▸ Part Of… / Contains…" for one selected regular item, after Add
     *  Related… (MJT D2). Disabled, with why, where this feature may not write. */
    _wvTrItemsMenu(this: WvTrHost, doc: Document, menu: Element, selected: WvTrItem[], win: WvTrWin): void {
        try { const old = doc.getElementById(MENU_ID); if (old) old.remove(); } catch (e) {}
        const sel = selected || [];
        if (sel.length !== 1 || !isRegular(sel[0])) return;
        const item = sel[0];
        const canWrite = this._wvTrCanWrite(item.libraryID) && !READ_ONLY;
        const m = doc.createXULElement("menu");
        m.id = MENU_ID;
        wvL10n(m, "weavero-tr-menu-add-relation");
        // Add Related…'s own chain (pane.ts), right above it: every entry around has an icon
        // (G-20261220-5).
        const urls = this as unknown as { _relationsIconURLDark?: string; _relationsIconURLLight?: string };
        const icon = doc.documentElement.classList.contains("wv-ui-dark") ? urls._relationsIconURLDark : urls._relationsIconURLLight;
        if (icon) { m.classList.add("menu-iconic"); wvMenuImage(m, icon); }
        const sub = doc.createXULElement("menupopup");
        m.appendChild(sub);
        const add = (key: WvTrRowKey, l10n: string) => wvMenuItem(doc, {
            l10n: { id: l10n }, attrs: { id: MENU_ID + "-" + key },
            onCommand: () => {
                const lp = live();
                return lp ? lp._wvTrAddRelationDialog(win, item, key) : null;
            },
        }, sub);
        add("partOf", "weavero-tr-menu-add-part-of");
        add("hasPart", "weavero-tr-menu-add-contains");
        wvSetBoolAttr(m, "disabled", !canWrite);
        if (!canWrite) wvMenuTip(m, readOnlyTip());
        menu.appendChild(m);
        // The store loads on first use: the entry's state is right from the next open.
        if (!STORE) this._wvTrStoreGet().catch(() => {});
    }

    /** Zotero's Select Items dialog in the item's library (as relatedBox.js add), then
     *  _wvTrAddRelation. */
    async _wvTrAddRelationDialog(this: WvTrHost, win: WvTrWin, item: WvTrItem, key: WvTrRowKey): Promise<void> {
        if (!win || !item || key === "related") return;
        if (!this._wvTrCanWrite(item.libraryID)) return;
        const io: WvTrDialogIO = {
            dataIn: null, dataOut: null, deferred: Zotero.Promise.defer(),
            itemTreeID: "weavero-relation-select", filterLibraryIDs: [item.libraryID],
        };
        win.openDialog("chrome://zotero/content/selectItemsDialog.xhtml", "", "chrome,dialog=no,centerscreen,resizable=yes", io);
        await io.deferred.promise;
        if (!io.dataOut || !io.dataOut.length) return;
        await this._wvTrAddRelation(win, item, await Zotero.Items.getAsync(io.dataOut), key);
    }

    /** Add Relation's work after the dialog (the specs call it directly): for each pick,
     *  the type stored, then Zotero's Related link both ways where missing (one transaction,
     *  Zotero's undo stage). Items of another library refused with Zotero's words; a pick
     *  that would make an item part of itself refused by name. The items typed. */
    async _wvTrAddRelation(this: WvTrHost, win: unknown, item: WvTrItem, picked: WvTrItem[], key: WvTrRowKey): Promise<WvTrItem[]> {
        const targets = (picked || []).filter((t) => isRegular(t) && t.id !== item.id);
        if (!targets.length || key === "related") return [];
        if (targets.some((t) => t.libraryID !== item.libraryID)) {
            try { Zotero.alert(win || null, "Weavero", wvStr("weavero-related-different-libraries", null, null)); } catch (e) {}
            return [];
        }
        if (!this._wvTrCanWrite(item.libraryID)) return [];
        const store = await this._wvTrStoreGet();
        if (READ_ONLY) return [];
        const done: WvTrItem[] = [];
        const undo = keepPairs(store, targets.map((t): [WvTrItem, WvTrItem] => [item, t]));
        for (const t of targets) {
            const r = this._wvTrSetPair(store, item, t, key);
            if (r.ok) done.push(t);
            else this._wvTrRefused(win, item, t, key);
        }
        if (!done.length) return [];
        try {
            await Zotero.DB.executeTransaction(async () => {
                let changed = false;
                for (const t of done) {
                    if (item.addRelatedItem(t)) { await item.save({ skipDateModifiedUpdate: true }); changed = true; }
                    if (t.addRelatedItem(item)) { await t.save({ skipDateModifiedUpdate: true }); changed = true; }
                }
                // Zotero's own history undoes the link (Edit > Undo Add Related); the type then
                // hides with it (shown while linked).
                if (changed) wvStageNativeUndo("undo-action-add-related");
            });
        }
        catch (e) {
            // No link, no type: left in the store, the next command saved it, and it showed
            // if the two items were related one day.
            undo();
            await wvItemsUndone(this, { store: "related", title: wvZoteroText("pane-related"), items: [item, ...done], win }, e);
            throw e;
        }
        wvItemsSaved("related");
        // Refused by the disk: the types are taken back and it is said; Zotero's link, saved, stays.
        const ok = await this._wvTrSave(undo, win);
        this._wvTrRefreshAll();
        return ok ? done : [];
    }
}

const _trDescriptors = Object.getOwnPropertyDescriptors(_RelationsMixin.prototype);
delete (_trDescriptors as { constructor?: unknown }).constructor;
export const relationsMethods = _trDescriptors;
