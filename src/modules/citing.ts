// Citing my work (MVP; plan work/my-citations-mvp-plan-2026-12-06.md, approved by
// MJT 2026-12-06, "Approve, start building"; design work/my-citations-design-2026-12-06.md;
// MJT's request: "a tool also to know how my research was cited recently with a nice
// interface").
//
// - Who "you" are: the Researchers record marked "This Is Me" (`self`, people.ts
//   _wvPeopleSetFlag), its works counted as your papers by OpenAlex's type unless you
//   said otherwise (`own`; lib/citing.ts wvCtCounted) -- on each Publications row of
//   You, or the item menu's "Count as My Paper" / "Not My Paper".
// - Who cites you: the works of your libraries whose reference lists cite a counted
//   paper's item, from Cited by's LOCAL index (cited-by.ts; read only, nothing asked
//   of the network), one row per work, in idle slices, kept on the two indexes'
//   states and the counted items.
// - What is new: first seen by Weavero on this computer, stamped at the end of Cited
//   by's own pass (`_wvCitingAfterPass`, one call in cited-by.ts's finally) -- no pass
//   of its own. The first look: published in the last 90 days new, older seen.
// - The store: <data dir>/weavero/citing/<recordId>.json, the seen state. A DATA store
//   (lib/backup.ts), never removed by Remove Built Data (MJT's Q6).
// - The view: a "Citing Works" section on the You record's page, after Publications,
//   with the Publications toolbar's pieces (search, Sort, Weavero's funnel); File ->
//   Citing My Work opens it.
// - Nothing is written to any library.

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvDismissOff, wvOutsideClick } from "../lib/dismiss";
import { wvMMRegister, wvMenuItem } from "../lib/menu";
import { wvMainWins } from "../lib/windows";
import { wvTimeout } from "../lib/timers";
import { wvStoreDir, wvStoreRead, wvStoreWrite, wvStoreRemove } from "../lib/store";
import { wvPrErrText } from "../lib/prefs-reset";
import { wvFunnelStemEl } from "./constants";
import { wvRefsDrawMark } from "./refs";
import { WvCbIndex, WvCbWorkItem } from "../lib/ref-citedby";
import { WvPpRecord, wvPpNameForms, wvPpSplitName } from "../lib/people-record";
import { WvPpWork, wvPpWorkIsDoiOnly } from "../lib/people-sources";
import {
    WvCtCiter, WvCtRow, WvCtStore, WvCtView, WV_CT_ROWS, WV_CT_SINCE, WV_CT_SORTS,
    wvCtAggregateSteps, wvCtSlice, wvCtCountedOf, wvCtDiff, wvCtFilter, wvCtFiltersOn, wvCtGroups, wvCtIsSelf, wvCtMarkSeen,
    wvCtNewCount, wvCtOwnItems, wvCtStoreNorm, wvCtToggle, wvCtViewNew,
} from "../lib/citing";

declare const Zotero: any;

/** What the module reads of a main window beyond the DOM's Window. */
type CtWin = Window & { ZoteroPane?: { selectItem(id: number): unknown } };
/** A Zotero item, as far as the item menu reads it. */
interface CtItem { id: number; libraryID: number; key: string; isRegularItem(): boolean }
/** MenuManager's context for an entry (xpcom/pluginAPI/menuManager.js). */
interface CtMMCtx { menuElem?: Element; items?: CtItem[]; setVisible(on: boolean): void }
/** The References index (refs-index.ts), as far as it is read here. */
interface CtRix { items?: Map<number, WvCbWorkItem>; seq?: number }
/** A work as the toggles take it: a Publications work, or an item counted by its key. */
interface CtWork { id: string; oaType?: string; type?: string }
/** A section row and the citer it shows. */
type CtRow = WvCtRow & { c: WvCtCiter };
interface CtAgg { list: WvCtCiter[]; key: string; cited: number[] }
interface CtStat { citers: number; slices: number; maxSliceMs: number; workMs: number }

const CT_DIR = "citing";
const FUNNEL_ID = "wv-ct-filter-popup";
const MENU_SORT = "wv-ct-sort-menu";
const MENU_SEC = "wv-ct-sec-menu";
const MM_ITEM_ID = "weavero-citing-item";
const PREF_SORT = "weavero.people.citingSort";
/** One idle slice of the aggregate and the diff, as Cited by's (cited-by.ts
 *  WV_CB_SLICE_MS): a step may run past it. */
const SLICE_MS = 8;

/** The section's styles, in the People tab's sheet (people.ts CSS). Bold new rows
 *  and the You row: Zotero's unread weight (`.unread { font-weight: 600 }`,
 *  scss/components/_virtualized-table.scss). */
export const WV_CT_CSS = `
.wv-pp-unread .wv-pp-tnametext { font-weight: 600; }
.wv-ct-row.wv-ct-new .wv-ct-title { font-weight: 600; }
.wv-ct-head { display: flex; align-items: baseline; gap: 8px; }
.wv-ct-month { margin: 10px 0 2px; font-size: 0.85em; font-weight: 600; opacity: 0.7; }
.wv-ct-month:first-child { margin-top: 2px; }
.wv-ct-self { margin-inline-start: 6px; padding: 0 4px; border-radius: 3px; font-size: 0.85em; opacity: 0.75;
  border: 1px solid var(--fill-quinary, rgba(127,127,127,.35)); }
.wv-ct-seen { visibility: hidden; flex: none; align-self: center; margin-inline-start: 6px; padding: 0 5px; min-width: 22px;
  font: inherit; line-height: 18px; color: inherit; background: none; border: 1px solid transparent; border-radius: 4px; cursor: pointer; }
.wv-ct-row:hover .wv-ct-seen, .wv-ct-seen:focus-visible, .wv-ct-seen[aria-pressed="false"] { visibility: visible; }
.wv-ct-seen[aria-pressed="false"] { opacity: 0.55; }
.wv-ct-seen:hover { background: var(--fill-quinary, rgba(127,127,127,.18)); opacity: 1; }
.wv-ct-secmenu { margin-inline-start: auto; }
.wv-pp-wown { flex: none; align-self: center; margin: 0 0 0 6px; }
`;

/** Each main window's view of the section (search, sort, funnel): kept off the
 *  window, as the People view (people.ts `views`). */
const ctViews = new WeakMap<object, WvCtView>();
/** Each main window's redraw of its section's list (the store changed elsewhere). */
const drawers = new WeakMap<object, () => void>();
/** An open funnel's anchor and outside-click holder. */
const funnels = new WeakMap<Element, { anchor: HTMLElement; holder: { dismiss: (() => void) | null } }>();

/** A number of its own for each index object (0: none), for the aggregate's key: the
 *  index's change count alone is the same for two indexes changed as often. Weak: an
 *  index no longer in use is not kept. */
const ixNumbers = new WeakMap<object, number>();
let ixLast = 0;
const ixNumber = (ix: object | null): number => {
    if (!ix) return 0;
    let n = ixNumbers.get(ix);
    if (!n) { n = ++ixLast; ixNumbers.set(ix, n); }
    return n;
};

const live = () => wvLivePlugin();
const keyOfID = (id: number): string | null => {
    try {
        const lk = Zotero.Items.getLibraryAndKeyFromID(id);
        if (lk && lk.key) return "L" + lk.libraryID + "/" + lk.key;
    }
    catch (e) {}
    return "I" + id;
};
const sqlDate = (it: { getField(f: string, a?: boolean, b?: boolean): unknown }): string => {
    try { return String(Zotero.Date.multipartToSQL(it.getField("date", true, true)) || ""); }
    catch (e) { return ""; }
};

class _CitingMixin {
    [k: string]: any;

    // ---- who you are, what counts ---------------------------------------------------

    /** The record marked "This Is Me", or null. */
    _wvCitingSelf(): WvPpRecord | null {
        return (this._wvPeopleAllSync() as WvPpRecord[]).find((r) => r.self === true) || null;
    }

    /** The You record's works (its OpenAlex cache, works titled by a DOI alone left
     *  out), null without a cache. */
    async _wvCitingWorks(rec: WvPpRecord): Promise<WvPpWork[] | null> {
        const cache = await this._wvPeopleCacheRead(rec.id);
        return cache && Array.isArray(cache.works) ? (cache.works as WvPpWork[]).filter((w) => w && !wvPpWorkIsDoiOnly(w)) : null;
    }

    /** The library items of the counted papers -- every copy of each counted work the
     *  References matcher finds (people.ts _wvPeopleWorksInLib), and the items counted
     *  by their key -- sorted, each once. Kept per record, works and choices. */
    async _wvCitingCited(rec: WvPpRecord): Promise<number[]> {
        const P = this;
        const works = (await this._wvCitingWorks(rec)) || [];
        const counted = wvCtCountedOf(works, rec.own);
        const sig = rec.id + "|" + works.length + "|" + counted.map((w) => w.id).join(",") + "|" + JSON.stringify(rec.own || null);
        const memo = P._wvCitingCitedMemo;
        if (memo && memo.sig === sig) return memo.ids;
        const ids = new Set<number>();
        if (counted.length) {
            const m: Map<string, number[]> = await this._wvPeopleWorksInLib(counted);
            for (const list of m.values()) for (const id of list) ids.add(id);
        }
        for (const o of wvCtOwnItems(rec.own)) {
            try { const id = Zotero.Items.getIDFromLibraryAndKey(o.lib, o.key); if (id) ids.add(id); }
            catch (e) {}
        }
        const out = [...ids].sort((a, b) => a - b);
        P._wvCitingCitedMemo = { sig, ids: out };
        return out;
    }

    /** "Count as My Paper" set on (`on`) or off for work `w` of record `id`; saved,
     *  then the citers looked at again (a newly counted paper's are stamped now). */
    async _wvCitingOwnToggle(id: string, w: CtWork, on: boolean): Promise<void> {
        await this._wvPeopleLoad();
        const rec: WvPpRecord | null = this._wvPeopleGetRec(id);
        if (!rec) return;
        const own = wvCtToggle(rec.own, w, on);
        if (own.add.length || own.drop.length) rec.own = own;
        else delete rec.own;
        await this._wvPeopleSave([rec]);
        this._wvCitingAfterPass().catch(() => {});
    }

    /** The item menu's command: the work of the You record that `item` is (by the
     *  References matcher), else the item itself by its key. */
    async _wvCitingItemMenuCommand(item: CtItem, on: boolean): Promise<void> {
        await this._wvPeopleLoad();
        const rec = this._wvCitingSelf();
        if (!rec || !item) return;
        const works = (await this._wvCitingWorks(rec)) || [];
        let w: CtWork | null = null;
        if (works.length) {
            const m: Map<string, number[]> = await this._wvPeopleWorksInLib(works);
            for (const x of works) { const ids = m.get(x.id); if (ids && ids.includes(item.id)) { w = x; break; } }
        }
        if (!w) w = { id: "item:" + item.libraryID + "/" + item.key };
        await this._wvCitingOwnToggle(rec.id, w, on);
    }

    // ---- the store ----------------------------------------------------------------

    _wvCitingStorePath(id: string): string {
        return PathUtils.join(wvStoreDir(), CT_DIR, String(id).replace(/[^A-Za-z0-9]/g, "") + ".json");
    }

    _wvCitingMemMap(): Map<string, WvCtStore> {
        const P = this;
        return P._wvCitingMem || (P._wvCitingMem = new Map());
    }

    async _wvCitingStoreRead(id: string): Promise<WvCtStore> {
        const hit = this._wvCitingMemMap().get(id);
        if (hit) return hit;
        let doc: unknown = null, held = false;
        try {
            const r = await wvStoreRead(this._wvCitingStorePath(id));
            doc = r.status === "ok" ? r.doc : null;
            // Not read (another program holds it), or a newer Weavero's: never written over, and read again at the next ask
            // (taken for empty, what was seen went at the next write).
            const v = doc && typeof doc === "object" ? (doc as { v?: unknown }).v : null;
            held = r.status === "io-error" || (typeof v === "number" && v > 1);
        }
        catch (e) { held = true; }
        const no = this._wvCitingHeld || (this._wvCitingHeld = new Set<string>());
        const mem = this._wvCitingMemMap(), got = mem.get(id);
        // Read meanwhile by another ask: that one stands, a mark set now would never go (the memory answers first).
        if (held && got) return got;
        if (held) { no.add(id); return wvCtStoreNorm(null); }
        no.delete(id);
        if (!mem.has(id)) mem.set(id, wvCtStoreNorm(doc));
        return mem.get(id) as WvCtStore;
    }

    /** For a change of the store: read, then what gives it as it is at that moment. Two that ask at once get the same
     *  object, and the second's change, made on it, took the first's away. Nothing waits between the answer's call
     *  and the write. */
    async _wvCitingStoreNow(id: string): Promise<() => WvCtStore> {
        const st = await this._wvCitingStoreRead(id);
        return () => this._wvCitingMemMap().get(id) || st;
    }

    /** Write record `id`'s store (lib/store.ts, the only writer of the stores), then
     *  every window's section and table show it. */
    async _wvCitingStoreWrite(id: string, doc: unknown): Promise<void> {
        if (this._wvCitingHeld && this._wvCitingHeld.has(id)) return;
        const st = wvCtStoreNorm(doc);
        this._wvCitingMemMap().set(id, st);
        const p = wvStoreWrite(this._wvCitingStorePath(id), st, { pretty: null });
        this._wvCitingRepaint();
        await p;
    }

    /** The record's store gone with the record (people.ts _wvPeopleRemove). */
    async _wvCitingStoreRemove(id: string): Promise<void> {
        this._wvCitingMemMap().delete(id);
        await wvStoreRemove(this._wvCitingStorePath(id));
    }

    /** How many citing works of record `id` are new, from the store in memory (read
     *  at the first ask; the table is drawn again then). */
    _wvCitingNewCount(id: string): number {
        const st = this._wvCitingMemMap().get(id);
        if (st) return wvCtNewCount(st);
        this._wvCitingStoreRead(id).then((s: WvCtStore) => { if (wvCtNewCount(s)) { const lp = live(); if (lp) lp._wvPeopleRenderAll(); } }, () => {});
        return 0;
    }

    /** Mark `keys` of the You record seen (`on`) or not. */
    async _wvCitingMarkSeen(keys: string[], on: boolean): Promise<void> {
        const rec = this._wvCitingSelf();
        if (!rec || !keys.length) return;
        const st = await this._wvCitingStoreNow(rec.id);
        await this._wvCitingStoreWrite(rec.id, wvCtMarkSeen(st(), keys, on));
    }

    /** Mark All as Seen: what the section of `win` shows now -- its funnel and search
     *  applied, as Zotero's Mark Feed as Read acts on the feed shown. */
    async _wvCitingMarkAllSeen(win: CtWin): Promise<void> {
        const rec = this._wvCitingSelf();
        if (!rec) return;
        const rows: CtRow[] | null = await this._wvCitingRows(rec);
        if (!rows) return;
        const v = ctViews.get(win) || wvCtViewNew();
        const shown = wvCtFilter(rows, v, new Date());
        await this._wvCitingMarkSeen(shown.filter((r) => r.isNew).map((r) => r.key), true);
    }

    // ---- the aggregate and the diff ---------------------------------------------------

    /** The References index's record of an item, else one made from the item (an item
     *  that index has not read yet). */
    _wvCitingItemOf(rix: CtRix | null): (id: number) => WvCbWorkItem | null {
        return (id: number) => {
            const r = rix && rix.items ? rix.items.get(id) : null;
            if (r) return r;
            try {
                const it = Zotero.Items.get(id);
                if (!it || it.deleted || !it.isRegularItem()) return null;
                const doi = String(it.getField("DOI") || "").trim().toLowerCase();
                return { id, lib: it.libraryID, title: String(it.getDisplayTitle() || ""), ct: "", dois: doi ? [doi] : [], first: "", year: sqlDate(it).slice(0, 4).replace(/^0000$/, "") };
            }
            catch (e) { return null; }
        };
    }

    /** The works citing the You record's papers (lib/citing.ts wvCtAggregateSteps),
     *  in idle slices; null without Cited by's index, or when a reset (Remove Built
     *  Data) came meanwhile. Kept on the two indexes (which ones, and their states) and
     *  the counted items: never computed again for a redraw. Until 1.3.9 the key held the
     *  change counts only, and an index put in another's place at the same count was
     *  answered with the other's works (citing-pass.spec.js). How the last computation went:
     *  `_wvCitingStat` (citing-pass.spec.js). */
    async _wvCitingAggregate(rec: WvPpRecord): Promise<CtAgg | null> {
        const P = this;
        const ep = P._wvCbEpoch || 0;
        const ix: WvCbIndex | null = P._wvCbIx || null;
        if (!ix) return null;
        const rix: CtRix | null = P._wvRefsIx || (typeof P._wvRefsIndexEnsure === "function" ? await P._wvRefsIndexEnsure() : null);
        const cited = await this._wvCitingCited(rec);
        if ((P._wvCbEpoch || 0) !== ep || P._wvDestroyed) return null;
        const key = rec.id + "|" + ixNumber(ix) + "." + ix.seq + ":" + ixNumber(rix) + "." + ((rix && rix.seq) || 0) + "|" + cited.join(",");
        const memo: CtAgg | null = P._wvCitingAgg;
        if (memo && memo.key === key) return memo;
        if (P._wvCitingAggRun && P._wvCitingAggRun.key === key) return P._wvCitingAggRun.p;
        let user = 1;
        try { user = Zotero.Libraries.userLibraryID; }
        catch (e) {}
        const g = wvCtAggregateSteps(ix, cited, this._wvCitingItemOf(rix), user, keyOfID);
        const st: CtStat = { citers: 0, slices: 0, maxSliceMs: 0, workMs: 0 };
        const run = (async (): Promise<WvCtCiter[] | null> => {
            for (;;) {
                const { r, ms: d } = wvCtSlice(g, SLICE_MS);
                st.slices++; st.workMs += d; if (d > st.maxSliceMs) st.maxSliceMs = d;
                if (r.done) { st.citers = r.value.length; P._wvCitingStat = st; return r.value; }
                await this._wvCitingIdle();
                if ((P._wvCbEpoch || 0) !== ep || P._wvDestroyed) return null;
            }
        })();
        const p: Promise<CtAgg | null> = run.then((list) => (list ? { list, key, cited } : null));
        P._wvCitingAggRun = { key, p };
        try {
            const out = await p;
            if (out) P._wvCitingAgg = out;
            return out;
        }
        finally { if (P._wvCitingAggRun && P._wvCitingAggRun.key === key) P._wvCitingAggRun = null; }
    }

    /** An idle moment of a main window, the sandbox clock as a backstop (as cited-by.ts
     *  _wvCbWorksLater's). */
    _wvCitingIdle(): Promise<void> {
        return new Promise<void>((res) => {
            let done = false;
            const go = () => { if (!done) { done = true; res(); } };
            wvTimeout(go, 250);
            let w: CtWin | null = null;
            try { w = Zotero.getMainWindow(); }
            catch (e) {}
            try { if (w && !w.closed && !w.document.hidden && typeof w.requestIdleCallback === "function") { w.requestIdleCallback(go, { timeout: 100 }); return; } }
            catch (e) {}
            wvTimeout(go, 0);
        });
    }

    /** At the end of each Cited by pass (cited-by.ts `_wvCbPass`, never awaited): the
     *  You record's citers against its store -- the new ones stamped, the first look's
     *  baseline. Nothing before Cited by has read the libraries once (a half-built
     *  index would make the rest "new" later), nothing when the list did not change,
     *  nothing written after a reset (Remove Built Data). Schedules no pass. */
    async _wvCitingAfterPass(): Promise<void> {
        const P = this;
        const ep = P._wvCbEpoch || 0;
        if (P._wvDestroyed) return;
        if (typeof this._wvPeopleOn === "function" && !this._wvPeopleOn()) return;
        if (typeof this._wvCbOn === "function" && !this._wvCbOn()) return;
        if (!P._wvCbPassedGen || !P._wvCbIx) return;
        await this._wvPeopleLoad();
        const rec = this._wvCitingSelf();
        if (!rec || (P._wvCbEpoch || 0) !== ep) return;
        const agg = await this._wvCitingAggregate(rec);
        if (!agg || (P._wvCbEpoch || 0) !== ep || P._wvDestroyed) return;
        // No paper counted yet: nothing to compare, and no baseline taken (a later
        // first counted paper gets the first look's 90-day rule then).
        if (!agg.cited.length) return;
        // The dates of the citers (the first look reads them), in slices too.
        const dated: Array<{ key: string; date: string; cites: number[]; dois: string[] }> = [];
        const st: CtStat = P._wvCitingStat || { slices: 0, maxSliceMs: 0, workMs: 0, citers: agg.list.length };
        const rix: CtRix | null = P._wvRefsIx || null;
        let t0 = Date.now();
        for (const c of agg.list) {
            if (Date.now() - t0 >= SLICE_MS) {
                const d = Date.now() - t0;
                st.slices++; st.workMs += d; if (d > st.maxSliceMs) st.maxSliceMs = d;
                await this._wvCitingIdle();
                if ((P._wvCbEpoch || 0) !== ep || P._wvDestroyed) return;
                t0 = Date.now();
            }
            let date = "";
            try { const it = Zotero.Items.get(c.ids[0]); if (it) date = sqlDate(it); }
            catch (e) {}
            if (!date) { const r = rix && rix.items ? rix.items.get(c.ids[0]) : null; if (r && r.year) date = r.year + "-00-00"; }
            dated.push({ key: c.key, date, cites: c.cites, dois: c.dois });
        }
        const d = Date.now() - t0;
        st.slices++; st.workMs += d; if (d > st.maxSliceMs) st.maxSliceMs = d;
        st.citers = agg.list.length;
        P._wvCitingStat = st;
        const now = await this._wvCitingStoreNow(rec.id);
        if ((P._wvCbEpoch || 0) !== ep || P._wvDestroyed) return;
        const store = now();
        const ix: WvCbIndex | null = P._wvCbIx || null;
        const r = wvCtDiff(store, dated, new Date(), ix ? ix.seq : 0, agg.cited);
        const same = !!store.base && !r.added.length && !r.gone.length && !r.back.length && store.cited.join(",") === agg.cited.join(",");
        if (same) return;
        await this._wvCitingStoreWrite(rec.id, r.store);
    }

    /** The section's rows: the aggregate, with what each row shows read from the
     *  library, its state from the store. Null while the aggregate is not there. */
    async _wvCitingRows(rec: WvPpRecord): Promise<CtRow[] | null> {
        const agg = await this._wvCitingAggregate(rec);
        if (!agg) return null;
        const store = await this._wvCitingStoreRead(rec.id);
        const forms = [{ last: rec.last, first: rec.first }, ...wvPpNameForms(rec).map((f) => wvPpSplitName(f))];
        const own = new Set(agg.cited);
        const out: CtRow[] = [];
        for (const c of agg.list) {
            let it = null;
            try { it = Zotero.Items.get(c.ids[0]); }
            catch (e) {}
            if (!it) continue;
            let creators: Array<{ last: string; first: string }> = [];
            try { creators = ((it.getCreators() || []) as Array<{ lastName?: string; firstName?: string }>).map((x) => ({ last: String(x.lastName || ""), first: String(x.firstName || "") })); }
            catch (e) {}
            const names = creators.slice(0, 3).map((x) => x.last).filter(Boolean);
            const authors = names.join(", ") + (creators.length > 3 ? ", …" : "");
            let venue = "";
            for (const f of ["publicationTitle", "proceedingsTitle", "bookTitle", "university", "publisher"]) {
                try { const v = String(it.getField(f) || "").trim(); if (v) { venue = v; break; } }
                catch (e) {}
            }
            const s = store.citers[c.key];
            out.push({
                key: c.key, title: String(it.getDisplayTitle() || ""), authors, venue, date: sqlDate(it), first: s ? s.first : "",
                type: String(it.itemType || ""), self: wvCtIsSelf(creators, forms) || c.ids.some((x) => own.has(x)),
                isNew: !!s && !s.seen && !s.gone, ct: "", c,
            });
        }
        return out;
    }

    // ---- the section ----------------------------------------------------------------

    /** The "Citing Works" section of the You record's page (people.ts
     *  _wvPeopleRenderMain, after Publications): its title with the counts, the
     *  toolbar (search, Sort, funnel) and the rows, or what stands in their way. */
    _wvCitingRenderSec(win: CtWin, main: Element, rec: WvPpRecord) {
        const doc = win.document;
        const P = this;
        const sec = wvHtmlEl(doc, "div", "wv-pp-sec wv-ct-sec", undefined, main);
        sec.setAttribute("data-wv-pp-sec", "citing");
        const head = wvHtmlEl(doc, "div", "wv-ct-head", undefined, sec);
        wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-citing-sec", null, null), head);
        const body = wvHtmlEl(doc, "div", "wv-ct-body", undefined, sec);
        const empty = (state: string) => {
            sec.setAttribute("data-wv-ct-state", state);
            body.textContent = "";
            wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-citing-empty", { state }, null), body).setAttribute("data-wv-ct-empty", state);
        };
        if (typeof this._wvCbOn === "function" && !this._wvCbOn()) { empty("off"); return; }
        (async () => {
            const store = await this._wvCitingStoreRead(rec.id);
            if (!sec.isConnected) return;
            if (!P._wvCbPassedGen && !store.base) { empty("reading"); return; }
            const cited = await this._wvCitingCited(rec);
            if (!sec.isConnected) return;
            if (!cited.length) { empty("nocounted"); return; }
            // Busy, not a state: `data-wv-ct-state` names a settled section only.
            sec.setAttribute("data-wv-ct-busy", "true");
            wvHtmlEl(doc, "div", "wv-pp-muted", "…", body);
            if (!P._wvCbIx && typeof P._wvCbLoad === "function") {
                try { await P._wvCbLoad(); }
                catch (e) {}
            }
            const rows: CtRow[] | null = await this._wvCitingRows(rec);
            if (!sec.isConnected) return;
            sec.removeAttribute("data-wv-ct-busy");
            if (!rows) { empty("reading"); return; }
            body.textContent = "";
            if (!rows.length) { empty("none"); return; }
            sec.setAttribute("data-wv-ct-state", "rows");
            const lp = live() || this;
            lp._wvCitingTitle(win, head, rows);
            lp._wvCitingTools(win, body, rows, rec);
        })().catch((e: unknown) => Zotero.debug("[Weavero] citing section err: " + wvPrErrText(e)));
    }

    /** The title's counts ("1,060 · 4 new"), where they come from, and the section's ⋮
     *  (Mark All as Seen). */
    _wvCitingTitle(win: CtWin, head: Element, rows: CtRow[]) {
        const doc = win.document;
        const n = rows.filter((r) => r.isNew).length;
        const c = wvHtmlEl(doc, "span", "wv-pp-muted", wvStr("weavero-citing-count", { count: rows.length, new: n }, null), head);
        c.setAttribute("data-wv-ct-count", String(rows.length));
        c.setAttribute("data-wv-ct-new", String(n));
        wvHtmlEl(doc, "span", "wv-pp-muted", wvStr("weavero-citing-asof", null, null), head);
        const more = wvHtmlEl(doc, "button", "wv-pp-ract wv-pp-hact wv-ct-secmenu", "⋮", head);
        more.setAttribute("type", "button");
        more.setAttribute("data-wv-ct-secmenu", "true");
        const tip = wvStr("weavero-people-row-act", { act: "more" }, null);
        more.setAttribute("title", tip);
        more.setAttribute("aria-label", tip);
        more.addEventListener("click", () => {
            const lp = live();
            if (!lp) return;
            lp._wvPeopleOpenMenu(win, more, MENU_SEC, (pop: Element) => {
                wvMenuItem(doc, { l10n: { id: "weavero-citing-mark-all" }, attrs: { "data-wv-ct-markall": "true" },
                    onCommand: () => { const lp2 = live(); if (lp2) lp2._wvCitingMarkAllSeen(win).catch(() => {}); } }, pop);
            });
        });
    }

    /** The section's toolbar and list: the Publications toolbar's pieces (people.ts
     *  _wvPeopleWorksTools), its view per window (search, sort, funnel, rows drawn). */
    _wvCitingTools(win: CtWin, body: Element, rows0: CtRow[], rec: WvPpRecord) {
        const doc = win.document;
        let v = ctViews.get(win);
        if (!v) {
            v = wvCtViewNew();
            const s = String(Zotero.Prefs.get(PREF_SORT, true) || "new");
            if (WV_CT_SORTS.includes(s)) v.sort = s;
            ctViews.set(win, v);
        }
        const view = v;
        let rows = rows0;
        const bar = wvHtmlEl(doc, "div", "wv-pp-wtools", undefined, body);
        const search = wvHtmlEl(doc, "input", "wv-pp-wsearch", undefined, bar);
        search.setAttribute("type", "search");
        search.setAttribute("data-wv-ct-search", "true");
        search.setAttribute("placeholder", wvStr("weavero-people-works-search", null, "placeholder"));
        search.value = view.q;
        const tools = wvHtmlEl(doc, "div", "wv-pp-tools", undefined, bar);
        wvHtmlEl(doc, "span", "wv-pp-sortlab", wvStr("weavero-people-sort-label", null, null), tools);
        const sort = wvHtmlEl(doc, "button", "wv-pp-chip wv-pp-sortchip", undefined, tools);
        sort.setAttribute("type", "button");
        sort.setAttribute("aria-haspopup", "menu");
        sort.setAttribute("data-wv-ct-sort", "true");
        sort.setAttribute("title", wvStr("weavero-citing-sort-tip", null, null));
        const sortLab = wvHtmlEl(doc, "span", "wv-pp-chiplab", "", sort);
        const f = wvHtmlEl(doc, "button", "wv-pp-funnel", undefined, tools);
        f.setAttribute("type", "button");
        f.setAttribute("data-wv-ct-funnel", "true");
        f.setAttribute("aria-haspopup", "dialog");
        f.setAttribute("aria-expanded", "false");
        f.setAttribute("aria-label", wvStr("weavero-citing-funnel-tip", null, null));
        f.setAttribute("title", wvStr("weavero-citing-funnel-tip", null, null));
        const img = doc.createXULElement("image");
        img.className = "wv-pp-funnel-icon";
        img.setAttribute("src", "chrome://zotero/skin/16/universal/filter.svg");
        f.appendChild(img);
        f.appendChild(wvFunnelStemEl(doc));
        const mark = doc.createXULElement("image");
        mark.className = "toolbarbutton-menu-dropmarker";
        f.appendChild(mark);
        const list = wvHtmlEl(doc, "div", "wv-pp-wlist wv-ct-list", undefined, body);
        const monthLabel = (k: string): string => {
            if (!k) return wvStr("weavero-citing-undated", null, null);
            if (/^\d{4}$/.test(k)) return k;
            try { return new Intl.DateTimeFormat(Services.locale.appLocaleAsBCP47, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(k + "-01T00:00:00Z")); }
            catch (e) { return k; }
        };
        const draw = () => {
            const lp = live() || this;
            sortLab.textContent = wvStr("weavero-citing-sort", { sort: view.sort }, null);
            const on = wvCtFiltersOn(view) > 0;
            f.classList.toggle("wv-pp-funnel-active", on);
            if (on) f.setAttribute("data-wv-ct-active", "true");
            else f.removeAttribute("data-wv-ct-active");
            list.textContent = "";
            const shown = wvCtFilter(rows, view, new Date());
            list.setAttribute("data-wv-ct-shown", String(shown.length));
            if (!shown.length) {
                wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-citing-empty", { state: "nomatch" }, null), list).setAttribute("data-wv-ct-empty", "nomatch");
                return;
            }
            const cut = shown.slice(0, view.limit);
            // Month heads in the date sorts only (Seen and Title are not in date order).
            if (view.sort === "new" || view.sort === "old") {
                for (const g of wvCtGroups(cut)) {
                    wvHtmlEl(doc, "div", "wv-ct-month", monthLabel(g.key), list).setAttribute("data-wv-ct-month", g.key);
                    for (const r of g.rows) lp._wvCitingRow(win, list, r);
                }
            }
            else for (const r of cut) lp._wvCitingRow(win, list, r);
            if (shown.length > view.limit) {
                const more = wvHtmlEl(doc, "button", "wv-pp-vbtn wv-pp-wmore", wvStr("weavero-people-works-more", { count: shown.length - view.limit }, null), list);
                more.setAttribute("type", "button");
                more.setAttribute("data-wv-ct-more", "true");
                more.addEventListener("click", () => { view.limit += WV_CT_ROWS; draw(); });
            }
        };
        // The store changed (a row seen here or in another window): the rows' states
        // read again, the list drawn in place (the search keeps the focus).
        drawers.set(win, () => {
            if (!list.isConnected) return;
            const lp = live() || this;
            lp._wvCitingRows(rec).then((r: CtRow[] | null) => { if (r && list.isConnected) { rows = r; draw(); } }, () => {});
        });
        sort.addEventListener("click", (e: MouseEvent) => {
            if (e.button !== 0) return;
            e.preventDefault();
            const lp = live() || this;
            lp._wvPeopleOpenMenu(win, sort, MENU_SORT, (pop: Element) => {
                for (const s of WV_CT_SORTS) {
                    const mi = wvMenuItem(doc, {
                        l10n: { id: "weavero-citing-sort", args: { sort: s } },
                        attrs: { type: "checkbox", autocheck: "false", "data-wv-ct-sort": s },
                        onCommand: () => {
                            view.sort = s;
                            view.limit = WV_CT_ROWS;
                            try { Zotero.Prefs.set(PREF_SORT, s, true); }
                            catch (er) {}
                            draw();
                        },
                    }, pop);
                    wvSetBoolAttr(mi, "checked", s === view.sort);
                    if (s === "new") mi.setAttribute("acceltext", wvStr("weavero-menu-default-hint", null, null));
                }
            });
        });
        f.addEventListener("click", (e: MouseEvent) => {
            if (e.button !== 0) return;
            e.preventDefault();
            const lp = live() || this;
            if (doc.getElementById(FUNNEL_ID)) lp._wvCitingFunnelClose(win);
            else lp._wvCitingFunnelOpen(win, f, rows, view, () => { view.limit = WV_CT_ROWS; draw(); });
        });
        search.addEventListener("input", () => { view.q = search.value; view.limit = WV_CT_ROWS; draw(); });
        draw();
    }

    /** One citing work: the References' mark, the year, Zotero's item-type icon, the
     *  title (a click opens its PDF through Weavero's open rules: Ctrl+click beside,
     *  Shift+click a window, a middle click in the background -- and marks it seen),
     *  the authors, venue and the paper of yours it cites, "self", and ✓ (Mark as
     *  Seen / Mark as Unseen). */
    _wvCitingRow(win: CtWin, list: Element, r: CtRow) {
        const doc = win.document;
        const c = r.c;
        const row = wvHtmlEl(doc, "div", "wv-pp-work wv-ct-row", undefined, list);
        row.setAttribute("data-wv-ct-row", r.key);
        row.setAttribute("data-in", "true");
        row.setAttribute("data-wv-ct-self", r.self ? "true" : "false");
        if (r.isNew) row.classList.add("wv-ct-new");
        const mk = wvHtmlEl(doc, "span", "wv-pp-wmark", undefined, row);
        wvRefsDrawMark(doc, mk, "pdf", { width: 10, height: 10 }, null);
        mk.setAttribute("title", wvStr("weavero-people-works-mark", { kind: "pdf" }, null));
        wvHtmlEl(doc, "span", "wv-pp-wyear", /^\d{4}/.test(r.date) && !r.date.startsWith("0000") ? r.date.slice(0, 4) : "", row);
        const ic = wvHtmlEl(doc, "span", r.type ? "icon icon-css icon-item-type wv-pp-wicon" : "wv-pp-wicon", undefined, row);
        if (r.type) ic.setAttribute("data-item-type", r.type);
        const b = wvHtmlEl(doc, "div", "wv-pp-wbody", undefined, row);
        const t = wvHtmlEl(doc, "span", "wv-pp-wtitle wv-ct-title", r.title, b);
        t.setAttribute("role", "link");
        let cites = "";
        if (c.cites.length) {
            const titles: string[] = [];
            for (const id of c.cites.slice(0, 2)) {
                try { const it = Zotero.Items.get(id); if (it) titles.push(shortTitle(String(it.getDisplayTitle() || ""))); }
                catch (e) {}
            }
            if (titles.length) cites = wvStr("weavero-citing-cites", { titles: titles.join("; ") + (c.cites.length > 2 ? "; …" : "") }, null);
        }
        const meta = [r.authors, r.venue, cites].filter(Boolean).join(" · ");
        const m = wvHtmlEl(doc, "div", "wv-pp-wmeta", meta, b);
        if (r.self) wvHtmlEl(doc, "span", "wv-ct-self", wvStr("weavero-citing-self", null, null), m).setAttribute("data-wv-ct-selfmark", "true");
        const seen = wvHtmlEl(doc, "button", "wv-ct-seen", "✓", row);
        seen.setAttribute("type", "button");
        seen.setAttribute("data-wv-ct-seen", "true");
        seen.setAttribute("aria-pressed", r.isNew ? "false" : "true");
        const tip = wvStr("weavero-citing-seen", { seen: r.isNew ? "false" : "true" }, null);
        seen.setAttribute("title", tip);
        seen.setAttribute("aria-label", tip);
        seen.addEventListener("click", (e: MouseEvent) => {
            e.stopPropagation();
            const lp = live();
            if (lp) lp._wvCitingMarkSeen([r.key], r.isNew).catch(() => {});
        });
        const open = (e: MouseEvent) => {
            const lp = live();
            if (!lp) return;
            let target = null;
            try { target = Zotero.Items.get(c.att) || Zotero.Items.get(c.ids[0]); }
            catch (er) {}
            if (!target) return;
            const where = lp._wvOpenWhere(e) || "here";
            Promise.resolve(lp._wvOpenTarget(win, { item: target }, where, t)).then((done: boolean) => {
                if (!done && win.ZoteroPane) win.ZoteroPane.selectItem(c.ids[0]);
            }).catch(() => {});
            if (r.isNew) lp._wvCitingMarkSeen([r.key], true).catch(() => {});
        };
        t.addEventListener("click", open);
        t.addEventListener("auxclick", (e: MouseEvent) => { if (e.button === 1) open(e); });
    }

    /** The section's funnel: Weavero's filter popup (the Publications' one, people.ts
     *  _wvPeopleWorksFunnelOpen): New and Self on/off tiles (Alt+click excludes), the
     *  item types, Since (one of 30 days, 90 days, 1 year). */
    _wvCitingFunnelOpen(win: CtWin, anchor: HTMLElement, rows: CtRow[], v: WvCtView, changed: () => void) {
        const P = this;
        try {
            const doc = win.document;
            const tab = this._wvPeopleTabOf(win);
            const box = tab ? doc.getElementById(tab.id) : null;
            if (!box) return;
            this._wvCitingFunnelClose(win);
            const p = wvHtmlEl(doc, "div", undefined, undefined, box);
            p.id = FUNNEL_ID;
            p.className = "wv-pp-wfilter";
            p.setAttribute("data-wv-tag", P._wvWireTag());
            p.setAttribute("role", "dialog");
            p.setAttribute("aria-label", wvStr("weavero-citing-funnel-tip", null, null));
            p.addEventListener("keydown", (e: KeyboardEvent) => {
                if (e.key !== "Escape") return;
                e.preventDefault();
                e.stopPropagation();
                const lp = live();
                if (lp) lp._wvCitingFunnelClose(win, true);
            });
            anchor.setAttribute("aria-expanded", "true");
            anchor.removeAttribute("title");
            const holder: { dismiss: (() => void) | null } = { dismiss: null };
            holder.dismiss = wvOutsideClick({ panel: p, owner: this, keep: () => [anchor], onOutside: () => { const lp = live(); if (lp) lp._wvCitingFunnelClose(win); } });
            funnels.set(p, { anchor, holder });
            const fill = () => {
                const scroll = p.scrollTop;
                p.textContent = "";
                const on = wvCtFiltersOn(v) > 0;
                const top = wvHtmlEl(doc, "div", "wv-filter-top-bar", undefined, p);
                wvHtmlEl(doc, "span", "wv-filter-top-hint", wvStr("weavero-people-filter-hint", null, null), top);
                const clear = wvHtmlEl(doc, "button", "wv-filter-clear-btn", wvStr("weavero-people-filter-clear-all", null, null), top);
                clear.setAttribute("type", "button");
                clear.addEventListener("click", (e: MouseEvent) => { e.stopPropagation(); v.inc = {}; v.exc = {}; changed(); fill(); });
                if (!on) clear.style.visibility = "hidden";
                const tile = (parent: Element, key: string, value: string, label: string, count: number, iconType?: string, single?: boolean) => {
                    const inc = (v.inc[key] || []).includes(value), exc = (v.exc[key] || []).includes(value);
                    const b = wvHtmlEl(doc, "button", "wv-filter-opt wv-pp-fchip", undefined, parent);
                    b.setAttribute("type", "button");
                    b.setAttribute("data-wv-ct-fkey", key);
                    b.setAttribute("data-wv-ct-fval", value);
                    if (inc) b.dataset.selected = "true";
                    if (exc) b.dataset.excluded = "true";
                    b.setAttribute("aria-pressed", inc ? "true" : exc ? "mixed" : "false");
                    if (!count) b.setAttribute("data-wv-pp-zero", "true");
                    if (iconType) wvHtmlEl(doc, "span", "icon icon-css icon-item-type", undefined, b).setAttribute("data-item-type", iconType);
                    wvHtmlEl(doc, "span", "wv-pp-flab", label, b);
                    wvHtmlEl(doc, "span", "wv-pp-fn", String(count), b);
                    b.setAttribute("title", wvStr("weavero-people-filter-value-tip", { value: label, count }, null));
                    b.addEventListener("click", (e: MouseEvent) => {
                        e.stopPropagation();
                        // Weavero's tri-state tile: a click includes or clears, Alt+click
                        // excludes or clears (Since: one value at a time, no exclusion).
                        const alt = !!e.altKey && !single;
                        const was = inc ? "in" : exc ? "out" : null;
                        const ni = single ? [] : (v.inc[key] || []).filter((x) => x !== value);
                        const ne = (v.exc[key] || []).filter((x) => x !== value);
                        if (alt) { if (was !== "out") ne.push(value); }
                        else if (was !== "in") ni.push(value);
                        if (ni.length) v.inc[key] = ni;
                        else delete v.inc[key];
                        if (ne.length) v.exc[key] = ne;
                        else delete v.exc[key];
                        changed();
                        fill();
                    });
                    return b;
                };
                const now = new Date();
                const ks = wvHtmlEl(doc, "div", "wv-pp-fsec wv-filter-or-group", undefined, p);
                ks.setAttribute("data-wv-ct-fsec", "flags");
                const krow = wvHtmlEl(doc, "div", "wv-filter-options", undefined, ks);
                tile(krow, "new", "1", wvStr("weavero-citing-filter", { filter: "new" }, null), rows.filter((r) => r.isNew).length);
                tile(krow, "self", "1", wvStr("weavero-citing-filter", { filter: "self" }, null), rows.filter((r) => r.self).length);
                const counts = new Map<string, number>();
                for (const r of rows) counts.set(r.type, (counts.get(r.type) || 0) + 1);
                for (const x of [...(v.inc.type || []), ...(v.exc.type || [])]) if (!counts.has(x)) counts.set(x, 0);
                const vals = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
                if (vals.length > 1 || v.inc.type || v.exc.type) {
                    const sec = wvHtmlEl(doc, "div", "wv-pp-fsec wv-filter-or-group", undefined, p);
                    sec.setAttribute("data-wv-ct-fsec", "type");
                    wvHtmlEl(doc, "span", undefined, wvStr("weavero-citing-filter", { filter: "type" }, null), wvHtmlEl(doc, "div", "wv-pp-fhead", undefined, sec));
                    const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, sec);
                    for (const [x, n] of vals) {
                        let label = x;
                        try { label = String(Zotero.ItemTypes.getLocalizedString(x) || x); }
                        catch (e) {}
                        tile(opts, "type", x, label, n, x || undefined);
                    }
                }
                const ss = wvHtmlEl(doc, "div", "wv-pp-fsec wv-filter-or-group", undefined, p);
                ss.setAttribute("data-wv-ct-fsec", "since");
                wvHtmlEl(doc, "span", undefined, wvStr("weavero-citing-filter", { filter: "since" }, null), wvHtmlEl(doc, "div", "wv-pp-fhead", undefined, ss));
                const so = wvHtmlEl(doc, "div", "wv-filter-options", undefined, ss);
                for (const d of WV_CT_SINCE) {
                    const n = wvCtFilter(rows, { q: "", sort: "new", inc: { since: [d] }, exc: {}, limit: 0 }, now).length;
                    tile(so, "since", d, wvStr("weavero-citing-since", { days: Number(d) }, null), n, undefined, true);
                }
                p.scrollTop = scroll;
            };
            fill();
            const fr = anchor.getBoundingClientRect(), br = box.getBoundingClientRect();
            const w = p.getBoundingClientRect().width || 330;
            const left = Math.max(8, Math.min(fr.left - br.left, br.width - w - 8));
            const top = fr.bottom - br.top + 4;
            p.style.left = Math.round(left) + "px";
            p.style.top = Math.round(top) + "px";
            p.style.maxHeight = Math.max(120, Math.round(br.height - top - 8)) + "px";
        }
        catch (e) { Zotero.debug("[Weavero] citing funnel err: " + wvPrErrText(e)); }
    }

    _wvCitingFunnelClose(win: CtWin, focus?: boolean) {
        try {
            const p = win.document.getElementById(FUNNEL_ID);
            if (!p) return;
            const f = funnels.get(p);
            funnels.delete(p);
            if (f) wvDismissOff(f.holder, "dismiss");
            p.remove();
            if (f && f.anchor.isConnected) {
                f.anchor.setAttribute("aria-expanded", "false");
                f.anchor.setAttribute("title", wvStr("weavero-citing-funnel-tip", null, null));
                if (focus) f.anchor.focus();
            }
        }
        catch (e) {}
    }

    /** The store changed: every window's section lists its rows again in place, and
     *  the Researchers table (the You row's weight and tooltip) is drawn again where
     *  it shows. */
    _wvCitingRepaint() {
        for (const w of wvMainWins()) {
            try {
                const d = drawers.get(w);
                if (d) d();
                const v = this._wvPeopleViewOf(w);
                if (v && !v.sel && this._wvPeopleTabOf(w)) this._wvPeopleTabRender(w);
            }
            catch (e) {}
        }
    }

    /** File -> Citing My Work: the window's Researchers tab on You, scrolled to the
     *  section; without a You record, on the table, a line saying how to choose it. */
    async _wvCitingOpenFromMenu(win: CtWin): Promise<void> {
        await this._wvPeopleLoad();
        const rec = this._wvCitingSelf();
        if (!rec) {
            this._wvPeopleTabOpen(win, {});
            this._wvCitingNotice(win);
            return;
        }
        this._wvPeopleTabOpen(win, { personID: rec.id });
        const scroll = (n: number) => wvTimeout(() => {
            try {
                const lp = live();
                if (!lp) return;
                const root = lp._wvPeopleRootOf(win);
                const s = root && root.querySelector("[data-wv-pp-sec='citing']");
                if (s) s.scrollIntoView({ block: "start" });
                else if (n > 0) scroll(n - 1);
            }
            catch (e) {}
        }, 150);
        scroll(20);
    }

    /** No You record yet: how to choose one, on top of the table (a line, gone at the
     *  next draw). */
    _wvCitingNotice(win: CtWin) {
        wvTimeout(() => {
            try {
                const lp = live();
                if (!lp) return;
                const root = lp._wvPeopleRootOf(win);
                const main = root && root.querySelector("[data-wv-pp-table]");
                if (!main || main.querySelector("[data-wv-ct-notice]")) return;
                const n = wvHtmlEl(win.document, "div", "wv-pp-status", wvStr("weavero-citing-choose", null, null));
                n.setAttribute("data-wv-ct-notice", "true");
                n.setAttribute("data-kind", "info");
                main.insertBefore(n, main.firstChild);
            }
            catch (e) {}
        }, 100);
    }

    // ---- the item menu ----------------------------------------------------------------

    /** "Count as My Paper" / "Not My Paper" in the items list's context menu, after
     *  Zotero's own entries (MenuManager places them; never inserted by index: Zotero
     *  addresses that menu's children by index). One regular item selected and a You
     *  record: else hidden. Without MenuManager: no entry (the Publications toggles
     *  stay). */
    _wvCitingRegisterMenu() {
        const MM = Zotero.MenuManager;
        if (!MM || typeof MM.registerMenu !== "function" || this._wvCitingMenuID) return;
        const vis = (ctx: CtMMCtx, on: boolean) => {
            try { ctx.setVisible(on); }
            catch (e) {}
        };
        const showing = (act: "count" | "uncount") => (_ev: unknown, ctx: CtMMCtx) => {
            try {
                const lp = live();
                if (ctx.menuElem) ctx.menuElem.setAttribute("data-wv-citing-act", act);
                const items = ctx.items || [];
                const one = items.length === 1 && !!items[0] && items[0].isRegularItem();
                if (!lp || !lp._wvPeopleOn() || !one) { vis(ctx, false); return; }
                if (!lp._wvPeopleDB) lp._wvPeopleLoad().catch(() => {});
                const rec: WvPpRecord | null = lp._wvCitingSelf();
                if (!rec) { vis(ctx, false); return; }
                const memo = lp._wvCitingCitedMemo;
                const counted = !!(memo && String(memo.sig).startsWith(rec.id + "|") && memo.ids.includes(items[0].id));
                vis(ctx, act === "count" ? !counted : counted);
            }
            catch (e) { vis(ctx, false); }
        };
        const command = (on: boolean) => (_ev: unknown, ctx: CtMMCtx) => {
            try {
                const lp = live();
                const it = ctx.items && ctx.items[0];
                if (lp && it) lp._wvCitingItemMenuCommand(it, on).catch((e: unknown) => Zotero.debug("[Weavero] citing menu err: " + wvPrErrText(e)));
            }
            catch (e) { Zotero.debug("[Weavero] citing menu err: " + wvPrErrText(e)); }
        };
        const menus = [
            { menuType: "menuitem", l10nID: "weavero-citing-menu-count", onShowing: showing("count"), onCommand: command(true) },
            { menuType: "menuitem", l10nID: "weavero-citing-menu-uncount", onShowing: showing("uncount"), onCommand: command(false) },
        ];
        try { this._wvCitingMenuID = wvMMRegister(MM, { menuID: MM_ITEM_ID, pluginID: "weavero@mjthoraval", target: "main/library/item", menus }) || null; }
        catch (e) { Zotero.debug("[Weavero] citing menu register err: " + wvPrErrText(e)); this._wvCitingMenuID = null; }
    }

    _wvCitingUnregisterMenu() {
        try {
            const MM = Zotero.MenuManager;
            if (this._wvCitingMenuID && MM && typeof MM.unregisterMenu === "function") MM.unregisterMenu(this._wvCitingMenuID);
        }
        catch (e) {}
        this._wvCitingMenuID = null;
    }

    /** Destroy: the menu given back, the memory let go, open funnels closed. */
    _wvCitingTeardown() {
        this._wvCitingUnregisterMenu();
        const P = this;
        P._wvCitingMem = null; P._wvCitingHeld = null; P._wvCitingAgg = null; P._wvCitingAggRun = null; P._wvCitingCitedMemo = null;
        for (const w of wvMainWins()) {
            try { this._wvCitingFunnelClose(w); drawers.delete(w); }
            catch (e) {}
        }
    }
}

/** A title cut for the "cites:" line: its first words. */
function shortTitle(t: string): string {
    const s = t.replace(/\s+/g, " ").trim();
    return s.length > 48 ? s.slice(0, 46).replace(/\s+\S*$/, "") + "…" : s;
}

const _ctDescriptors = Object.getOwnPropertyDescriptors(_CitingMixin.prototype);
Reflect.deleteProperty(_ctDescriptors, "constructor");
export const citingMethods = _ctDescriptors;
