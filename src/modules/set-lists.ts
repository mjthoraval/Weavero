// Module: the lists of a SET of papers (threelists142; MJT 2026-12-25 08:07, "Yes" to "do you want the three
// lists (In Common, Citing Papers of a collection, Missing from This Collection) in Weavero").
//
// References and Citing Papers answer for one paper; these for a collection, or several selected items:
//   In Common      the works that several of the papers cite ("Cited by 7 of 12");
//   Citing Papers  the papers that cite them, merged ("Cites 5 of 43");
// "31 Missing from This Collection", in the line under In Common's head, leaves the works that are not in the
// collection, those of your libraries (one click files them) apart from those you do not have (Add, as in References).
// A list of its own until it was measured: on real collections 93 of the 101 works in common were missing too.
// THE PLACE: Zotero's own foldable sections (collapsible-section) under its "12 items selected" and "43 items in
// this view", whose words and button stay. Two boxes of the item pane hold those, and a section moved in the
// document empties itself (elements/base.js disconnectedCallback), so each box has its own three.
// THE COUNTS (lib/set-lists.ts): by work, from the Cited by index and the entries kept beside it; only what is
// sure; what was not read is said in the line under the head. OpenAlex's kept answers are read, and it is asked
// only by the button, a paper after the other.
// SPEED: nothing before a section is open; then in slices, dropped as soon as another set is shown.
//
// ONE SECTION (MJT 2026-12-26 12:26, "Suggested should be a tab in the Weavero section, rather than a separate section"): with
// that design chosen (connections.ts), the lists are lines of one section Connections here too, under its buttons, with a few
// rows each and "Show All": which are shown and which are folded is one choice with the pane of a paper. set-connections.ts
// has what is drawn of it; the lists, their counts and their rows are the same.
//
// The rows are Citing Papers' (cited-by.ts _wvCbOnlineRow), the search and the sort list-filter.ts's.
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { WV_CK_MAX_FILES } from "../lib/cited-keep";
import { wvLivePlugin } from "../lib/live";
import { wvTimeout, wvClearTimeout, wvSleep } from "../lib/timers";
import { wvCbAskOne } from "./cited-ask";
import { wvOaAskLine, wvOaAskStep, wvOaAskTip, type WvOaAsk } from "../lib/oa-ask";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvSvgEl } from "../lib/svg";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr, wvPopupHost } from "../lib/dom";
import { wvMenuItem } from "../lib/menu";
import { wvRowFocusKeep, wvRowStop } from "../lib/row-stop";
import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvViewEls } from "../lib/windows";
import { wvStageNativeUndo } from "./undo";
import { wvNetOn } from "../lib/net-gate";
import { wvShFit } from "../lib/section-head";
import { refsChipKind, refsChipPass, wvRefsSecStyle, wvRefsBtnBusy } from "./refs";
import type { WvRefsHit, WvRefsChipState, WvRefsChipCounts, WvRefsChipsOf, WvRefsEntry } from "./refs";
import { WV_LF_BUTTON, WvLfList, WvLfView, wvLfSortKey } from "./list-filter";
import { WvLfRow, WvLfField, wvLfFold } from "../lib/list-filter";
import { WvRefIndex, wvRefCopiesOfItem, wvRefSelfOf } from "../lib/ref-match";
import { wvRefWebCardText } from "../lib/ref-web";
import { wvDoiUrl } from "../lib/text";
import { wvOvNameOf } from "../lib/overview";
import { WvCoWhy, WvCoWork, wvCoFailed, wvCoRefText } from "../lib/cited-online";
import { WV_CB_FIRST_ROWS, WV_CB_PAGE_ROWS } from "../lib/ref-citedby";
import type { WvCbEntryKey, WvCbIndex, WvCbSteps, WvCbWorkItem } from "../lib/ref-citedby";
import { wvSlComing, wvSlSetSteps, wvSlRefsSteps, wvSlCitersSteps, wvSlCitersMergeSteps, wvSlFloor, wvSlFloorChoices, wvSlCounts, wvSlNumbers, WV_SL_MIN } from "../lib/set-lists";
import type { WvSlLib, WvSlSet, WvSlRefs, WvSlCited, WvSlCiter, WvSlCiters, WvSlOnline } from "../lib/set-lists";
import { wvSlAgain, wvSlDocs, wvSlDocsForget, wvSlEye, wvSlHoldsNow, wvSlNote, wvSlPrintNow, wvSlStateNow, wvSlTooSoon, wvSlWholeSet } from "./set-lists-made";
import type { WvSlAnswer, WvSlAnswers, WvSlDoc, WvSlMade, WvSlTake, WvSlWhole } from "./set-lists-made";
import { wvCbSecStyle, type WvCbRowAs } from "./cited-by";
import { wvSlBar, wvSlLines, wvSlWhole } from "./set-lines";
import { slPack, slUnmark, wvSlSheet } from "./set-lists-css";
import { wvScFrame, wvScWords } from "./set-connections";
import type { WvScHead, WvScMode, WvScOne } from "./set-connections";
import { wvCsDrop } from "./connections-suggested";
import type { WvCsNow } from "./connections-suggested";
import { wvConnStyle } from "./connections";
import { wvSgBaseOfItems } from "./suggested-base";
import type { WvSgBase } from "./suggested-base";
import { wvConnAllCount, wvConnShort } from "../lib/conn-section";
import type { WvConnKindBtn } from "../lib/conn-kinds";
import type { WvScopeState } from "../lib/scope-chip";

export const WV_SL_KINDS = ["common", "citers"] as const;
export type WvSlKind = typeof WV_SL_KINDS[number];
/** Does In Common open, for a collection, on the works missing from it. */
const MISSING_FIRST = true;
/** Is what is missing drawn in two groups with a heading each, the papers of your libraries first, or as one list, the
 *  most cited first whoever has it (master, 2026-12-25 10:08: the dots, their tiles and the row's button tell them apart). */
const MISSING_GROUPED = false;
const STYLE_ID = "wv-sl-style";
/** The set must be shown this long before anything is computed (ms): not while the arrow keys pass over collections. */
const WAIT_MS = 300;
/** Main-thread work per slice (ms), then an idle moment. */
const SLICE_MS = 8, HURRY_MS = 20;
/** The index moves on while it is being built: a shown list follows it at most this often (ms). */
const STALE_MS = 3000;
/** Names of papers in a tooltip. */
const TIP_NAMES = 12;
/** Results kept: going back to a collection shows it at once. */
const KEPT = 4;

interface SlColl { key: string; getChildItems(ids: boolean): number[]; hasItem(id: number): boolean; removeItems(ids: number[]): Promise<void> }
const collOf = (id: number): SlColl | false => Zotero.Collections.get(id) as unknown as SlColl | false;
const paneOf = (k: WvSlKind): string => "wv-sl-" + k;

/** The set the pane shows. `key`: which one; `sig`: with what in it. */
interface SlShown { key: string; sig: string; n: number; items: number[]; /** What Suggested is based on; null: papers of several libraries. */ base: WvSgBase | null; coll: { id: number; lib: number; name: string; editable: boolean } | null }
/** What was counted for a set, a part at a time. */
export interface SlCalc extends WvSlMade, WvSlAnswers {
    /** Which set, with what in it. */
    sig: string;
    /** The entries of the works in no library, as their PDFs print them, by the row's key. */
    texts: Map<string, string>;
    local: WvSlCiters | null;
    /** The papers' first item with a DOI, 0 for none. */
    dois: number[];
    /** OpenAlex's answers, numbered as they come in; the last of them that `citers` has. */
    came: number;
    merged: number;
}
export interface SlRow { key: string; n: number; ids: number[]; hit: WvRefsHit | null; work: WvCoWork; entry: WvRefsEntry | null; by: number[]; inSet: boolean; year: number }
export interface SlBody { kind: WvSlKind; sec: SlSection; body: HTMLElement; shown: number[]; fsig: string; rows: SlRow[] | null; rowsOf: unknown; floor: number;
    /** A line of the one section: how it is drawn, its head, its number for the button, the way out of what follows it. */
    line: { mode: WvScMode; box: HTMLElement; head: WvScHead; btn: WvConnKindBtn; off: () => void } | null }
export interface SlBox {
    pane: SlItemPane;
    box: Element;
    host: HTMLElement;
    secs: SlBody[];
    /** The one section Connections the lists are lines of; null: a section each. */
    one: WvScOne | null;
    /** Its Suggested, as known when it was last drawn, and the buttons' choice then. */
    sug: WvCsNow | null;
    filter: WvScopeState;
    set: SlShown | null;
    calc: SlCalc | null;
    run: { stop: boolean } | null;
    timer: number | null;
    /** In view, as `eye` tells it (_wvSlSeen asks for a hidden tab too); `due`: the indexes moved while it was not. */
    seen: boolean;
    due: boolean;
    eye: IntersectionObserver | null;
    /** The last count of its set: when it ended, and what it took (ms). */
    counted: number;
    took: number;
    /** Papers OpenAlex is being asked for: how many, how many answered; what stopped it. */
    ask: WvOaAsk | null;
    said: string;
    /** The number the user chose to open the works in common at, for this set. */
    floor: number;
    /** The works missing from the collection alone are shown. */
    missing: boolean;
    /** The collection shown last, as it was left for its items: found again so. */
    last: { key: string; missing: boolean; floor: number; filed: SlBox["filed"] } | null;
    /** What was filed from here: the paper's item -> the collection's, `made` when a copy was made for it: that
     *  copy as it was made (wvSlPrintNow), to see later whether the user has changed anything of it. */
    filed: Map<number, SlFiled>;
}
export type SlSection = Element & { open: boolean };
interface SlTreeRow { id: string; ref: { id: number; key: string; name: string; libraryID: number; getChildItems(ids: boolean): number[]; getDescendents(nested: boolean, type: string): Array<{ id: number }> }; isCollection(): boolean; isTrash(): boolean; isDuplicates(): boolean; isFeedsOrFeed(): boolean }
type SlFiled = { id: number; made: string | null };
type SlItemPane = Element & { data?: Zotero.Item[]; collectionTreeRows?: SlTreeRow[]; collectionTreeRow?: SlTreeRow; collapsed?: boolean; itemsView?: { selection?: { clearSelection(): void } } };
type SlDraw = { doc: Document; ctx: SlCtx; split: boolean; words: string[] };
export interface SlCtx { wvLib: boolean; itemID: number; _window: Window | null; tabID: null; type: string }

/** The methods of other modules used here. */
interface SlHost {
    _wvDestroyed?: boolean;
    _wvCbRunning?: boolean;
    _wvCbIx?: WvCbIndex | null;
    _wvRefsIx?: WvRefIndex | null;
    _wvPref(name: string): unknown;
    _wvWireTag(): string;
    _wvCbOn(): boolean;
    _wvCbLoad(): Promise<unknown>;
    _wvRefsIndexEnsure(): Promise<WvRefIndex | null>;
    _wvCbEntKeys(att: number, s: string): Promise<{ x: string[]; k: WvCbEntryKey[] } | null>;
    _wvCbKeptOf(item: Zotero.Item): Promise<{ works: WvCoWork[]; date: string; part: boolean; unknown: boolean } | null>;
    _wvCbOnlineDoi(item: Zotero.Item): string;
    _wvCbOnlineLoad(item: Zotero.Item): Promise<boolean>;
    _wvCbOnlineState(id: number): { limited?: boolean; failed?: boolean; why?: WvCoWhy; unknown?: boolean } | undefined;
    _wvCbOnlineRow(list: Element, w: WvCoWork, draw: SlDraw, hit: WvRefsHit | null, opt: WvCbRowAs): HTMLElement;
    _wvRefsOrder(ix: WvRefIndex, ids: number[], lib: number | null): number[];
    _wvRefsMatchText(ix: WvRefIndex, text: string, self: { ids?: number[] }, lib: number | null): WvRefsHit | null;
    _wvRefsCanSplit(ctx: SlCtx): boolean;
    _wvRefsLibLoad(id: number): Promise<unknown>;
    _wvRefsItemLoad(id: number): Promise<Zotero.Item | null>;
    _wvRefsChipsDraw(o: WvRefsChipsOf): void;
    _wvRmListInit(list: Element, scope: string): void;
    _wvBlEnsureFtl(win: Window | null): void;
    _wvLfSectionInit(body: Element, doc: Document): void;
    _wvLfSectionDestroy(body: Element): void;
    _wvLfButtonClick(o: { body: Element }): void;
    _wvLfView(body: Element, doc: Document, list: WvLfList): WvLfView;
    _wvLfCitesOn(): boolean;
    _wvLfItemFacet(id: number, order: number, text: string, year: number): WvLfRow;
    _wvLfListKeys(body: Element, list: Element): void;
    _wvLfClearSearch(body: Element): void;
    _wvConnSecDesignOne(): boolean;
    _wvConnSecFilter(): WvScopeState;
    _wvConnSecFolded(): string[];
    _wvConnSecHeadDraw(box: HTMLElement, body: HTMLElement, doc: Document, kind: string, open: boolean | null): WvScHead;
    _wvConnSecShowDraw(host: Element, doc: Document, btns: WvConnKindBtn[], st: WvScopeState, before: Node | null): void;
    _wvDropItemsIntoCollections(cv: unknown, itemIDs: number[], collIDs: number[], trace?: (m: string) => void, made?: (id: number) => Promise<void>): Promise<void>;
}

/** The two boxes of each item pane that hold the lists. */
const boxes: Map<Element, SlBox> = new Map();
const bodies: WeakMap<Element, { st: SlBox; b: SlBody }> = new WeakMap();
/** A number per set, for list-filter.ts, which keeps a search as long as the "item" is the same. A key holds every selected
 *  id: the last sets' alone are kept. */
const numbers = wvSlNumbers(16);
/** The notifier's id of the observer of the collections' papers. */
let observer: string | null = null;
/** What is being filed or taken out now: a collection's id and a paper's (_wvSlFile). */
const filing: Set<string> = new Set();
/** The last sets' counts. */
const kept: SlCalc[] = [];
/** Per window, a list's dots pressed as filters, for the session. */
const chips: WeakMap<Window, Map<WvSlKind, WvRefsChipState>> = new WeakMap();
const rowSig: WeakMap<Element, string> = new WeakMap();
const rowOf: WeakMap<Element, SlRow> = new WeakMap();
const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-setlists-" + id, args, null);

export type SlLive = SlHost & _SetListsMixin;
const live = (): SlLive | null => wvLivePlugin() as SlLive | null;

/** For the lines of the one section (set-lines.ts). */
export { bodies as slBodies, boxes as slBoxes, live as slLive, paneOf as slPaneOf };

class _SetListsMixin {
    _wvSlOn(): boolean {
        const P = this as unknown as SlHost;
        try { return P._wvCbOn() && !!P._wvPref("referencesSetLists"); } catch (e) { return false; }
    }

    // ---- the place ---------------------------------------------------------------------

    /** Wrap the item panes of `win`: after Zotero has drawn one, the lists are put under its message. */
    _wvSlWire(win: Window) {
        const P = this as unknown as SlHost;
        // Here, not with the first list drawn: _wvSlUnwire takes it away, and wiring the window again puts it back.
        wvInjectStyle(win.document, STYLE_ID, wvSlSheet());
        for (const pane of wvViewEls(win.document, "zotero-item-pane") as SlItemPane[]) {
            // On the window's item-pane class, as its other layers (feedSidenav, feedHead): a wrap on the pane itself
            // would give it a wrap table of its own, hiding the class's from whoever reads it through the pane.
            wvWrap(Object.getPrototypeOf(pane), "render", "set-lists", P._wvWireTag(), (orig: (...a: unknown[]) => unknown) => function (this: SlItemPane, ...a: unknown[]) {
                const r = orig.apply(this, a);
                try { const lp = live(); if (lp) lp._wvSlPlace(this); } catch (e) { Zotero.logError(e as Error); }
                return r;
            });
            this._wvSlPlace(pane);
        }
        this._wvSlMenusWire(win);
        this._wvSlWatch();
    }

    /** A paper put in or taken out of a collection: Zotero 10 does not draw the pane again for it, so its lists are
     *  asked here whether their set changed. */
    _wvSlWatch() {
        if (observer !== null) return;
        observer = Zotero.Notifier.registerObserver({
            notify: (event: string, type: string, ids: Array<string | number>) => {
                const lp = live();
                if (!lp) return;
                // Its deck has turned by then; the library behind another tab is hidden, not out of view: no observer tells.
                if (type === "tab") { if (event === "select") wvTimeout(() => { const l = live(); if (l) for (const st of boxes.values()) l._wvSlBack(st); }, 0); return; }
                // Taken out, by whoever: not "filed from here" any more, also when it is put back later by other means.
                if (event === "remove") for (const x of ids) { const [c, id] = String(x).split("-").map(Number); for (const st of boxes.values()) lp._wvSlForget(st, c, id); }
                for (const st of Array.from(boxes.values())) if (st.set && st.set.coll) { try { lp._wvSlPlace(st.pane); } catch (e) { Zotero.logError(e as Error); } }
            },
        }, ["collection-item", "tab"], "weavero-set-lists");
    }

    _wvSlUnwire(win: Window) {
        for (const pane of wvViewEls(win.document, "zotero-item-pane") as SlItemPane[]) wvUnwrap(Object.getPrototypeOf(pane), "render", "set-lists");
        this._wvSlMenusUnwire(win);
        for (const st of Array.from(boxes.values())) if (st.box.ownerDocument === win.document) this._wvSlRemove(st);
        try { wvRemoveStyle(win.document, STYLE_ID); } catch (e) {}   // ignored: the window closes
    }

    _wvSlRemove(st: SlBox) {
        this._wvSlHalt(st);
        if (st.ask) st.ask.stop = true;
        if (st.eye) { st.eye.disconnect(); st.eye = null; }
        if (st.one) { wvCsDrop(st.one.body); st.one.off(); }
        boxes.delete(st.box);
        this._wvSlDocsDrop();
        for (const b of st.secs) { bodies.delete(b.body); if (b.line) b.line.off(); try { (this as unknown as SlHost)._wvLfSectionDestroy(b.body); } catch (e) { Zotero.logError(e as Error); } }
        st.host.remove();
        slUnmark(st.box);
    }

    _wvSlHalt(st: SlBox) {
        if (st.run) { st.run.stop = true; st.run = null; }
        if (st.timer !== null) { wvClearTimeout(st.timer); st.timer = null; }
    }

    /** The set `pane` shows now: its selected items when they are several regular ones, or its collection when
     *  nothing is selected; null for anything else. Cheap: it runs each time the pane is drawn. */
    _wvSlSetOf(pane: SlItemPane): SlShown | null {
        const rows = pane.collectionTreeRows || (pane.collectionTreeRow ? [pane.collectionTreeRow] : []);
        const row = rows[0], data = pane.data || [], mode = pane.getAttribute("view-type");
        if (!row || (mode !== "message" && mode !== "batch-edit-prompt") || row.isTrash() || row.isDuplicates() || row.isFeedsOrFeed()) return null;
        let items: number[] = [], coll: SlShown["coll"] = null, key = "", base: WvSgBase | null = null;
        if (data.length > 1) {
            items = data.filter((it) => !!it.isRegularItem && it.isRegularItem()).map((it) => it.id);
            key = "i" + items.join(",");
            base = wvSgBaseOfItems(data);
        }
        else if (!data.length && rows.length === 1 && row.isCollection()) {
            const c = row.ref, all = new Set<number>(c.getChildItems(true));
            if (Zotero.Prefs.get("recursiveCollections")) {
                for (const d of c.getDescendents(false, "collection")) for (const id of (Zotero.Collections.get(d.id) as unknown as SlTreeRow["ref"]).getChildItems(true)) all.add(id);
            }
            items = Array.from(all);
            const library = Zotero.Libraries.get(c.libraryID) as { editable?: boolean } | false, editable = !!library && !!library.editable;
            coll = { id: c.id, lib: c.libraryID, name: c.name, editable };
            key = "c" + c.id;
            base = { kind: "collection", lib: c.libraryID, key: c.key, sub: !!Zotero.Prefs.get("recursiveCollections") };
        }
        if (items.length < 2) return null;
        return { key, sig: key + "|" + items.join(","), n: numbers.of(key), items, base, coll };
    }

    _wvSlPlace(pane: SlItemPane) {
        for (const st of Array.from(boxes.values())) if (!st.box.isConnected) this._wvSlRemove(st);
        const set = this._wvSlOn() ? this._wvSlSetOf(pane) : null;
        const front = set ? pane.querySelector(pane.getAttribute("view-type") === "message" ? "#zotero-item-message" : "#batch-edit-prompt") : null;
        for (const st of boxes.values()) if (st.pane === pane && st.box !== front) this._wvSlShow(st, null);
        if (!front || !set) return;
        const had = boxes.get(front);
        if (had && !!had.one !== (this as unknown as SlHost)._wvConnSecDesignOne()) this._wvSlRemove(had);
        this._wvSlShow(boxes.get(front) || this._wvSlBuild(pane, front), set);
    }

    /** The choices of the one section moved (connections.ts): the design, the buttons, a fold. */
    _wvSlConnRefresh() {
        for (const st of Array.from(boxes.values())) {
            if (!!st.one !== (this as unknown as SlHost)._wvConnSecDesignOne()) this._wvSlPlace(st.pane);
            else if (st.one && st.set) this._wvSlDrawAll(st);
        }
    }

    _wvSlShow(st: SlBox, set: SlShown | null) {
        const same = !!set && !!st.set && st.set.key === set.key;
        st.host.hidden = !set;
        if (!same) {
            this._wvSlHalt(st);
            if (st.ask) { st.ask.stop = true; st.ask = null; }
            if (st.set && st.set.coll) st.last = { key: st.set.key, missing: st.missing, floor: st.floor, filed: st.filed };
            const was = set && st.last && st.last.key === set.key ? st.last : null;
            st.calc = null; st.said = "";
            st.floor = was ? was.floor : 0;
            st.missing = was ? was.missing : MISSING_FIRST;
            st.filed = was ? was.filed : new Map();
            for (const b of st.secs) { b.shown = []; b.fsig = ""; b.rows = null; b.rowsOf = null; }
        }
        const moved = !set || !st.set || st.set.sig !== set.sig;
        st.set = set;
        if (!same) { st.counted = 0; st.took = 0; st.due = false; }
        if (!set) { if (st.one) wvCsDrop(st.one.body); slUnmark(st.box); this._wvSlDocsDrop(); return; }
        // Filed from here, then taken out elsewhere: missing again.
        if (moved && set.coll) { const has = new Set(set.items); for (const [k, f] of Array.from(st.filed)) if (!has.has(f.id)) st.filed.delete(k); }
        // The papers changed: a folded list's number is the last ones'. An open one is counted again.
        for (const b of st.secs) if (!same || (moved && !b.sec.open)) this._wvSlClear(st, b);
        // Nothing of the last set on the buttons, nor its Suggested, while this one is counted.
        if (st.one && !same) this._wvSlLines(st);
        this._wvSlOpenMark(st);
        if (moved) { this._wvSlHalt(st); this._wvSlSoon(st); }
    }

    _wvSlOpenMark(st: SlBox) { slPack(st.box, true); st.box.setAttribute("data-wv-sl", this._wvSlOpened(st).length ? "open" : "folded"); this._wvSlDocsDrop(); }
    /** No list open: the PDFs' lists are let go. */
    _wvSlDocsDrop() { if (!Array.from(boxes.values()).some((st) => st.set && this._wvSlOpened(st).length)) wvSlDocsForget(); }
    /** The lists that are counted: a line of the one section folded too, for its number. */
    _wvSlOpened(st: SlBox): SlBody[] { return st.secs.filter((b) => b.sec.open && !b.sec.hasAttribute("hidden")); }

    _wvSlBuild(pane: SlItemPane, box: Element): SlBox {
        const P = this as unknown as SlHost, doc = box.ownerDocument as Document & { createXULElement(n: string): Element }, win = doc.defaultView;
        P._wvBlEnsureFtl(win);
        wvRefsSecStyle(doc);
        wvCbSecStyle(doc);
        if (P._wvConnSecDesignOne()) wvConnStyle(doc);
        // Last: its rules win over those two sheets' of the same weight.
        const css = wvInjectStyle(doc, STYLE_ID, wvSlSheet()) as Element;
        (css.parentNode as Node).appendChild(css);
        const host = wvHtmlEl(doc, "div", "wv-sl") as HTMLElement;
        const st: SlBox = { pane, box, host, secs: [], set: null, calc: null, run: null, timer: null, one: null, sug: null, filter: { inc: [], exc: [] }, seen: true, due: false, eye: null, counted: 0, took: 0, ask: null, said: "", floor: 0, missing: MISSING_FIRST, last: null, filed: new Map() };
        const toggled = (sec: SlSection, b: SlBody | null): void => {
            const lp = live();
            if (!lp || boxes.get(box) !== st) return;
            lp._wvSlOpenMark(st);
            if (!sec.open && st.one) wvCsDrop(st.one.body);
            if (sec.open) { if (b) lp._wvSlDraw(st, b); else lp._wvSlDrawAll(st); lp._wvSlSoon(st, 0); }
            wvShFit(b ? b.body : (st.one as WvScOne).body);
        };
        if (P._wvConnSecDesignOne()) {
            const one = st.one = wvScFrame(doc, host);
            st.secs = WV_SL_KINDS.map((kind): SlBody => ({ kind, sec: one.sec, body: one.body, shown: [], fsig: "", rows: null, rowsOf: null, floor: 0, line: null }));
            box.appendChild(host);
            one.sec.addEventListener("toggle", (e: Event) => { if (e.target === one.sec) toggled(one.sec, null); });
        }
        else for (const kind of WV_SL_KINDS) {
            const id = paneOf(kind), pref = "panes." + id + ".open";
            // Zotero opens a section it has no pref for.
            if (Zotero.Prefs.get(pref) === undefined) Zotero.Prefs.set(pref, false);
            const sec = doc.createXULElement("collapsible-section") as SlSection;
            sec.setAttribute("data-pane", id);
            sec.setAttribute("no-context-menu", "true");
            sec.setAttribute("extra-buttons", WV_LF_BUTTON);
            sec.setAttribute("label", say("head", { kind, state: "none", count: 0 }));
            const body = wvHtmlEl(doc, "div", "body wv-sl-body", undefined, sec) as HTMLElement;
            const b: SlBody = { kind, sec, body, shown: [], fsig: "", rows: null, rowsOf: null, floor: 0, line: null };
            st.secs.push(b);
            bodies.set(body, { st, b });
            host.appendChild(sec);
        }
        if (!st.one) box.appendChild(host);
        if (!st.one) for (const b of st.secs) {
            const btn = b.sec.querySelector(":scope > .head > ." + WV_LF_BUTTON);
            if (btn) btn.setAttribute("data-l10n-id", "weavero-lf-toggle");
            P._wvLfSectionInit(b.body, doc);
            b.sec.addEventListener("toggle", () => toggled(b.sec, b));
            b.sec.addEventListener(WV_LF_BUTTON, () => { const lp = live(); if (lp) lp._wvLfButtonClick({ body: b.body }); });
        }
        boxes.set(box, st);
        st.eye = wvSlEye(host, (seen) => { st.seen = seen; const lp = live(); if (lp && boxes.get(box) === st) lp._wvSlBack(st); });
        return st;
    }

    // ---- the counting ---------------------------------------------------------------------

    /** The index moved on: the lists on screen follow, not more often than STALE_MS, a large set's less often while a pass runs
     *  (the pass tells its end too); the others when they are seen again. Followed is looked at first: nothing is counted when
     *  nothing it was made from changed (_wvSlHolds). One whose first count gave nothing (no index yet) is counted now too. */
    _wvSlStale() {
        const pass = !!(this as unknown as SlHost)._wvCbRunning;
        for (const st of boxes.values()) {
            if (!st.set || !this._wvSlOpened(st).length) continue;
            if (!this._wvSlSeen(st)) { st.due = true; continue; }
            if (st.timer !== null || st.run || st.ask) continue;
            if (pass && wvSlTooSoon(st)) continue;
            this._wvSlSoon(st, STALE_MS);
        }
    }

    _wvSlSeen(st: SlBox): boolean { return st.seen && (st.host as HTMLElement & { checkVisibility(o: object): boolean }).checkVisibility({ visibilityProperty: true }); }
    /** Seen again: what moved meanwhile is looked at now. */
    _wvSlBack(st: SlBox) { if (st.due && st.set && this._wvSlSeen(st)) { st.due = false; this._wvSlSoon(st, 0); } }

    _wvSlState(c: WvSlMade, ix: WvCbIndex, me: { stop: boolean }, win: Window | null, whole = true): Promise<string | null> { return wvSlStateNow(this, c, ix, me, win, whole); }
    _wvSlHolds(c: WvSlMade, ix: WvCbIndex, me: { stop: boolean }, win: Window | null): Promise<boolean | null> { return wvSlHoldsNow(this, c, ix, me, win); }

    _wvSlSoon(st: SlBox, ms = WAIT_MS) {
        if (!st.set || !this._wvSlOpened(st).length) return;
        if (st.timer !== null) wvClearTimeout(st.timer);
        st.timer = wvTimeout(() => {
            st.timer = null;
            const lp = live();
            if (lp && st.set && !st.run) void lp._wvSlRun(st).catch((e: unknown) => Zotero.logError(e as Error));
        }, ms) as unknown as number;
    }

    /** Run `g` in slices of SLICE_MS, an idle moment of the window between two; null when `me` was stopped. `me.hurry`: someone
     *  waits for it, longer slices with the least pause between two. */
    async _wvSlSteps<T>(g: WvCbSteps<T>, me: { stop: boolean; hurry?: boolean }, win: Window | null): Promise<T | null> {
        for (;;) {
            const t0 = Date.now();
            let r = g.next();
            while (!r.done && Date.now() - t0 < (me.hurry ? HURRY_MS : SLICE_MS)) r = g.next();
            if (r.done) return r.value;
            await (me.hurry ? wvSleep(0) : this._wvSlIdle(win));
            if (me.stop) { g.return(undefined as unknown as T); return null; }
        }
    }

    /** The next idle moment of `win`; a clock behind it, for a window that is hidden or closes. */
    _wvSlIdle(win: Window | null): Promise<void> {
        return new Promise((res) => {
            const t = wvTimeout(res, 60);
            try { if (win && !win.closed && !win.document.hidden) win.requestIdleCallback(() => { wvClearTimeout(t); res(); }, { timeout: 50 }); } catch (e) {}   // ignored: the window closed, the clock above goes on
        });
    }

    _wvSlLib(rix: WvRefIndex, set: Pick<SlShown, "items" | "coll">): WvSlLib {
        const user = Zotero.Libraries.userLibraryID;
        const first = rix.items.get(set.items[0]);
        return {
            itemOf: (id) => rix.items.get(id) as unknown as WvCbWorkItem | undefined,
            copiesOf: (id) => wvRefCopiesOfItem(rix, id),
            byDoi: (d) => Array.from(rix.byDOI.get(d) || []),
            prefLib: set.coll ? set.coll.lib : first ? first.lib : user, userLib: user,
        };
    }

    /** Count what the open sections of `st` show, each part once for a set and a state of the index. */
    async _wvSlRun(st: SlBox): Promise<void> {
        const P = this as unknown as SlHost, set = st.set as SlShown, win = st.box.ownerDocument.defaultView;
        const me = st.run = { stop: false };
        const t0 = Date.now(), open = () => new Set(this._wvSlOpened(st).map((b) => b.kind));
        const over = () => me.stop || P._wvDestroyed === true;
        try {
            await P._wvCbLoad();
            const rix = await P._wvRefsIndexEnsure(), ix = P._wvCbIx;
            if (over() || !rix || !ix) return;
            const want = open(), at = ix.seq + "|" + rix.seq;
            let had = kept.find((x) => x.sig === set.sig && x.rix === rix && (x.citing || !want.has("citers"))) || null;
            if (had) {
                const was = had.at, holds = await this._wvSlHolds(had, ix, me, win);
                if (holds === null) return;
                // An item came or changed: is a work of OpenAlex's one of yours now?
                if (holds && was.split("|")[1] !== String(rix.seq) && !(await this._wvSlAgain(had, me, win))) { had.at = was; return; }
                if (!holds) { kept.splice(kept.indexOf(had), 1); had = null; }
            }
            let c = had;
            if (!c) {
                const lib = this._wvSlLib(rix, set), papers = await this._wvSlSteps(wvSlSetSteps(ix, set.items, lib), me, win);
                if (!papers) return;
                const was = st.calc;
                c = { sig: set.sig, at, state: "", citing: want.has("citers"), set: papers, lib, rix, refs: null, texts: new Map(), local: null, online: new Map(), co: was ? was.co : new Map(), citers: null, dois: [], came: 0, merged: 0 };
                kept.push(c);
                if (kept.length > KEPT) kept.shift();
            }
            const count = !c.state || (want.has("common") && !c.refs) || (want.has("citers") && !c.citers);
            const from = count ? await this._wvSlState(c, ix, me, win, false) : "";
            if (from === null) return;
            if (want.has("common") && !c.refs) {
                const docs = await this._wvSlEntries(c, ix, me);
                if (!docs) return;
                const refs = await this._wvSlSteps(wvSlRefsSteps(ix, c.set, (att) => { const d = docs.get(att); return d ? d.k : null; }, c.lib, WV_SL_MIN), me, win);
                if (!refs) return;
                for (const r of refs.rows) if (!r.ids.length) { const d = docs.get(r.att); c.texts.set(r.key, d ? d.x[r.entry] || "" : ""); }
                c.refs = refs;
            }
            // Counted before: OpenAlex may have answered for one of the papers since, in its own Citing Papers.
            if (want.has("citers") && (!c.citers || had)) {
                if (!c.local) c.local = await this._wvSlSteps(wvSlCitersSteps(ix, c.set, c.lib), me, win);
                if (!c.local) return;
                if (!(await this._wvSlKept(c, me, win))) return;
            }
            if (over()) return;
            if (count && (!(await wvSlNote(this, c, from, ix, me, win)) || over())) return;
            st.calc = c;
            st.counted = Date.now();
            if (!had) st.took = st.counted - t0;
            Zotero.debug("[Weavero] set lists: " + c.set.papers.length + " papers counted in " + (Date.now() - t0) + " ms");
        }
        finally {
            if (st.run === me) st.run = null;
        }
        if (st.set !== set && (!st.set || st.set.sig !== set.sig)) return;
        this._wvSlDrawAll(st);
        for (const b of st.secs) if (!b.sec.open && b.rowsOf && b.rowsOf !== (b.kind === "citers" ? st.calc!.citers : st.calc!.refs)) this._wvSlClear(st, b);
        // Opened meanwhile; or the index moved on during the count (_wvSlStale leaves a list alone then): once more.
        if (Array.from(open()).some((k) => k === "citers" ? !st.calc!.citers : !st.calc!.refs)) this._wvSlSoon(st, 0);
        else if (st.calc && P._wvCbIx && P._wvRefsIx && st.calc.at !== P._wvCbIx.seq + "|" + P._wvRefsIx.seq) this._wvSlStale();
    }

    /** All the papers whose reference list was read, as one set: for the Connections window (wvSlWholeSet). Null when stopped, or with no
     *  index. `tick`: so many of the lists are read. */
    async _wvSlWorkCounts(me: { stop: boolean }, win: Window | null, tick?: (done: number, all: number) => void, linked?: (done: number, all: number) => void): Promise<WvSlWhole | null> {
        const P = this as unknown as SlHost, ix = P._wvCbIx, rix = P._wvRefsIx;
        return ix && rix ? wvSlWholeSet(this as unknown as Parameters<typeof wvSlWholeSet>[0], ix, rix, (items) => this._wvSlLib(rix, { items, coll: null }), (set, take) => this._wvSlEntries({ set }, ix, me, "years", tick, take), me, win, linked) : null;
    }

    /** The reference lists kept for the set's PDFs. */
    _wvSlEntries(c: { set: WvSlSet }, ix: WvCbIndex, me: { stop: boolean }, texts: boolean | "years" = true, tick?: (done: number, all: number, now: Map<number, WvSlDoc>) => void, take?: WvSlTake): Promise<Map<number, WvSlDoc> | null> {
        return wvSlDocs((att, stamp) => (this as unknown as SlHost)._wvCbEntKeys(att, stamp), c.set, ix, me, texts, tick, take);
    }

    /** OpenAlex's answers kept for the set's papers, read and merged with the papers of your libraries. */
    async _wvSlKept(c: SlCalc, me: { stop: boolean }, win: Window | null): Promise<boolean> {
        const P = this as unknown as SlHost, dois: number[] = [];
        for (let i = 0; i < c.set.papers.length; i++) {
            const item = this._wvSlDoiItem(c, i);
            dois.push(item ? item.id : 0);
            if (!item || c.online.has(i)) continue;
            const a = await P._wvCbKeptOf(item);
            if (me.stop) return false;
            if (a && !(await this._wvSlTake(c, i, a, me, win))) return false;
        }
        c.dois = dois;
        // One stopped before may have put answers in and not merged them.
        return (!!c.citers && c.came === c.merged) || this._wvSlMerge(c, me, win);
    }

    /** The first item of paper `i` with a DOI, as Zotero holds it now. */
    _wvSlDoiItem(c: SlCalc, i: number): Zotero.Item | null {
        const P = this as unknown as SlHost;
        for (const id of c.set.papers[i].ids) {
            const rec = c.rix.items.get(id);
            if (!rec) continue;
            try { const it = Zotero.Items.get(id) as Zotero.Item | false; if (it && P._wvCbOnlineDoi(it)) return it; } catch (e) {}   // ignored: Zotero.Items.get throws for an item it has not loaded yet
        }
        return null;
    }

    /** Paper `i`'s answer into `c`, each work looked up in your libraries once for the whole set. */
    async _wvSlTake(c: SlCalc, i: number, a: WvSlAnswer, me: { stop: boolean }, win: Window | null): Promise<boolean> {
        const P = this as unknown as SlHost, self = wvRefSelfOf(c.rix, c.set.papers[i].items);
        const works: WvSlOnline["works"] = [];
        let t0 = Date.now();
        for (const w of a.works) {
            if (Date.now() - t0 > SLICE_MS) { await this._wvSlIdle(win); if (me.stop) return false; t0 = Date.now(); }
            const byDoi = w.doi ? c.lib.byDoi(w.doi) : [];
            let ids = byDoi;
            if (!ids.length) { const hit = P._wvRefsMatchText(c.rix, wvCoRefText(w), self, c.lib.prefLib); if (hit && !hit.amb && !hit.book) ids = hit.ids; }
            if (!c.co.has(w.id)) c.co.set(w.id, w);
            works.push({ co: w.id, year: Number(w.year) || 0, ct: wvLfSortKey(w.title), ids });
        }
        c.online.set(i, { day: a.date, part: a.part, unknown: a.unknown, works });
        c.came++;
        return true;
    }

    /** The works of the answers `c` has, looked up in your libraries once more. False when stopped. */
    _wvSlAgain(c: SlCalc, me: { stop: boolean }, win: Window | null): Promise<boolean> { return wvSlAgain(c, (i, a) => this._wvSlTake(c, i, a, me, win), () => this._wvSlMerge(c, me, win)); }

    async _wvSlMerge(c: SlCalc, me: { stop: boolean }, win: Window | null): Promise<boolean> {
        const came = c.came, online = Array.from(c.online, ([paper, o]) => ({ paper, works: o.works }));
        const rows = await this._wvSlSteps(wvSlCitersMergeSteps((c.local as WvSlCiters).rows, online, c.set, c.lib), me, win);
        if (rows) { c.citers = rows; c.merged = came; }
        return !!rows;
    }

    /** The papers OpenAlex can still be asked for: those with a DOI and no answer. */
    _wvSlToAsk(c: SlCalc): number[] {
        // No more than can be kept: the answers of the first ones would go for those of the last.
        return wvNetOn("openalex") ? c.dois.map((id, i) => (id && !c.online.has(i) ? i : -1)).filter((i) => i >= 0).slice(0, Math.max(0, WV_CK_MAX_FILES - c.online.size)) : [];
    }

    /** The button: OpenAlex asked for each of them, one after the other, on Citing Papers' own path (its pace, its
     *  limits, its answers kept 30 days). Another set shown, Stop, or a refusal ends it; what came stays. */
    async _wvSlAsk(st: SlBox): Promise<void> {
        const P = this as unknown as SlHost, c = st.calc, win = st.box.ownerDocument.defaultView;
        if (!c || !c.citers || st.ask) return;
        const todo = this._wvSlToAsk(c), me: WvOaAsk = st.ask = { way: "citing", papers: todo.length, all: todo.length, done: 0, stop: false, adding: false };
        st.said = ""; this._wvSlDrawKind(st, "citers");
        let drawn = Date.now(), cost = 0;
        try {
            for (const i of todo) {
                if (me.stop || P._wvDestroyed) break;
                const item = Zotero.Items.get(c.dois[i]) as Zotero.Item | false;
                if (item) { await wvCbAskOne(P, item, () => me.stop);
                    const now = P._wvCbOnlineState(item.id), a = await P._wvCbKeptOf(item);
                    if (a) { if (!(await this._wvSlTake(c, i, a, { stop: false }, win))) break; }
                    // Turned off in Settings meanwhile: said, not passed over paper by paper; nor on another set shown since.
                    else if (!me.stop && ((now && now.failed) || !wvNetOn("openalex"))) { st.said = wvStr(...wvCoFailed((now && now.why) || null, !!now && !!now.limited, wvNetOn("openalex")), null); break; }
                }
                me.done++; if (me.stop) break;
                // The list follows, a long one less often: a tenth of the time at the most.
                const from = Date.now(), merge = from - drawn > Math.max(1000, 10 * cost);
                if (merge) await this._wvSlMerge(c, { stop: false }, win);
                if (st.ask === me) this._wvSlDrawKind(st, "citers");
                if (merge) { drawn = Date.now(); cost = drawn - from; }
            }
            me.adding = true; if (st.ask === me) this._wvSlDrawKind(st, "citers");
            await this._wvSlMerge(c, { stop: false }, win);
        }
        finally {
            if (st.ask === me) {
                st.ask = null;
                this._wvSlDrawKind(st, "citers");
                // The index moved on, or the set did: counted again, with the answers.
                this._wvSlSoon(st, STALE_MS);
            }
        }
    }

    // ---- the drawing -----------------------------------------------------------------------

    _wvSlRedraw(body: Element) { const at = bodies.get(body); if (at) this._wvSlDraw(at.st, at.b); }
    _wvSlDrawAll(st: SlBox) { if (st.one) this._wvSlLines(st); for (const b of this._wvSlOpened(st)) this._wvSlDraw(st, b); }
    _wvSlDrawKind(st: SlBox, kind: WvSlKind) { for (const b of this._wvSlOpened(st)) if (b.kind === kind) this._wvSlDraw(st, b); }

    // ---- the lines of the one section (set-lines.ts) ----
    _wvSlLines(st: SlBox) { wvSlLines(this as unknown as SlLive, st); }
    _wvSlWhole(kind: WvSlKind, on: boolean) { wvSlWhole(this as unknown as SlLive, kind, on); }
    _wvSlBar(st: SlBox) { wvSlBar(this as unknown as SlLive, st); }

    /** Another set: the head without a number, no rows of the last one. */
    _wvSlClear(st: SlBox, b: SlBody) {
        b.rows = null; b.rowsOf = null;
        if (st.one && !b.line) return;
        for (const x of Array.from(b.body.children)) x.remove();
        this._wvSlHead(st, b, null);
        const P = this as unknown as SlHost, doc = b.body.ownerDocument;
        if (!b.line || b.line.mode.all) P._wvLfView(b.body, doc, this._wvSlList(b, [], 0, 0, ""));
        P._wvRefsChipsDraw({ body: b.body, doc, counts: { pdf: 0, nopdf: 0, web: 0, away: 0 }, st: { inc: [], exc: [] }, now: () => ({ inc: [], exc: [] }), apply: () => {} } as WvRefsChipsOf);
    }

    /** The title counts what is shown: the works missing from the collection, or all of them. */
    _wvSlHead(st: SlBox, b: SlBody, count: number | null, passing = count) {
        const label = say("head", { kind: b.kind === "common" && this._wvSlMissingOn(st) ? "missing" : b.kind, state: count === null ? "none" : "counted", count: count || 0 });
        if (b.line) {
            const { head, btn, box } = b.line;
            head.name.textContent = label;
            head.note.textContent = count === null && st.set ? say("busy") : "";
            head.note.hidden = count !== null;
            wvSetBoolAttr(box, "data-none", count === 0);
            btn.name = passing !== null && passing !== count ? wvStr("weavero-conn-shown", { shown: passing, name: label }, null) : label;
            btn.none = passing === 0;
            btn.n = passing === null ? undefined : wvConnShort(passing, Zotero.locale || undefined);
            wvShFit(b.body);
            return;
        }
        if (b.sec.getAttribute("label") !== label) b.sec.setAttribute("label", label);
        wvSetBoolAttr(b.sec, "data-wv-sl-blank", count === null);
        wvShFit(b.body);
    }

    /** The rows of `b`'s list, made once for a count and a number to open at. */
    _wvSlRows(st: SlBox, b: SlBody, c: SlCalc): SlRow[] {
        const of = b.kind === "citers" ? c.citers : c.refs;
        const P = this as unknown as SlHost, lib = c.lib.prefLib;
        const refs = b.kind === "citers" ? [] : (c.refs as WvSlRefs).rows;
        const counts = wvSlCounts(refs);
        const floor = b.kind === "citers" ? 0 : Math.min(st.floor || wvSlFloor(counts), counts.length - 1);
        if (b.rows && b.rowsOf === of && b.floor === floor) return b.rows;
        const hitOf = (ids: number[]): WvRefsHit | null => {
            if (!ids.length) return null;
            const best = P._wvRefsOrder(c.rix, ids, lib), libs = new Set(best.map((id) => (c.rix.items.get(id) as { lib: number }).lib)), lead = c.rix.items.get(best[0]) as { lib: number; pdf: unknown };
            return { ids: best, how: "cited-by", pdf: !!lead.pdf, away: libs.has(lib) ? null : lead.lib, others: libs.has(lib) ? 0 : libs.size - 1 } as WvRefsHit;
        };
        const workOf = (id: string, ids: number[], year: number, doi: string, title: string, first: string): WvCoWork => {
            const it = ids.length ? c.lib.itemOf(ids[0]) : null;
            return { id, doi: it ? it.dois[0] || doi : doi, title: it ? it.title : title, year: year ? String(year) : "", authors: (it ? it.first : first) ? [it ? it.first : first] : [], pub: "" };
        };
        const rows: SlRow[] = [];
        if (b.kind === "citers") for (const r of c.citers as WvSlCiter[]) {
            const key = r.ids.length ? "i" + r.ids[0] : r.co, hit = hitOf(r.ids);
            rows.push({ key, n: rows.length, ids: r.ids, hit, work: (!hit && c.co.get(r.co)) || workOf(key, r.ids, r.year, "", "", ""), entry: null, by: r.by, inSet: r.inSet, year: r.year });
        }
        else for (const r of refs as WvSlCited[]) {
            if (r.by.length < floor) continue;
            const text = r.ids.length ? "" : wvRefWebCardText(c.texts.get(r.key) || r.head).body.replace(/^(?:\[\d{1,4}\]|\(\d{1,4}\)|\d{1,4}\.)\s+/, "");
            rows.push({ key: r.key, n: rows.length, ids: r.ids, hit: hitOf(r.ids), work: workOf(r.key, r.ids, r.year, r.doi, text, r.first), entry: text ? { text, rects: [], url: r.doi ? wvDoiUrl(r.doi) : "" } as WvRefsEntry : null, by: r.by, inSet: r.inSet, year: r.year });
        }
        b.rows = rows; b.rowsOf = of; b.floor = floor;
        return rows;
    }

    _wvSlList(b: SlBody, rows: SlRow[], n: number, total: number, variant: string): WvLfList {
        const P = this as unknown as SlHost, citers = b.kind === "citers";
        const sorts: WvLfField[] = ["set", "year"];
        if (P._wvLfCitesOn()) sorts.push("cited");
        sorts.push("title", "author", "added");
        return {
            kind: "set" + b.kind, words: citers ? "citedBy" : "references", item: n, rows, total, key: b.rows || b, variant,
            fid: (r: SlRow) => r.key,
            facet: (r: SlRow) => {
                const text = r.entry ? r.entry.text : r.hit ? "" : [r.work.title, r.work.authors.join("; "), r.work.year, r.work.pub].join("\n");
                const f: WvLfRow = r.hit ? P._wvLfItemFacet(r.hit.ids[0], r.n, "", r.year)
                    : { hay: wvLfFold(text), year: r.year, type: "", pdf: false, lib: false, added: 0, cites: -1, order: r.n, title: wvLfSortKey(r.work.title), first: wvLfSortKey(wvOvNameOf(r.work.authors[0] || "").last) };
                f.set = r.by.length;
                f.tie = r.hit ? 0 : 1;
                return f;
            },
            natural: citers ? { field: "year", dir: "desc" } : { field: "set", dir: "desc" }, sorts, libChips: false, pdfChip: false, redraw: "_wvSlRedraw",
        };
    }

    _wvSlDraw(st: SlBox, b: SlBody) {
        const P = this as unknown as SlHost, set = st.set, c = st.calc, doc = b.body.ownerDocument, win = doc.defaultView;
        if (!set || (st.one && !b.line)) return;
        const ready = !!c && !!(b.kind === "citers" ? c.citers : c.refs), mode = b.line && b.line.mode, short = !!mode && !mode.all;
        // Its line says that it is being counted.
        if (short && !ready) return;
        const host = this._wvSlFrame(st, b, set);
        const at = (cls: string) => host.querySelector(":scope > " + cls) as HTMLElement;
        if (!ready || !c) {
            this._wvSlLine(at(".wv-sl-line"), say("busy"), "", []);
            at(".wv-sl-empty").hidden = true;
            return;
        }
        const all = this._wvSlRows(st, b, c), total = c.set.papers.length;
        const kinds = (win && chips.get(win)) || new Map<WvSlKind, WvRefsChipState>();
        const on: WvRefsChipState = kinds.get(b.kind) || { inc: [], exc: [] }, chipSig = on.inc.join("+") + "/" + on.exc.join("+");
        const base = b.kind === "common" && this._wvSlMissingOn(st) ? this._wvSlMissing(st, all).rows : all;
        const rows = chipSig === "/" ? base : base.filter((r) => refsChipPass({ hit: r.hit }, on));
        const view = short ? { rows, words: [], fsig: "" } : P._wvLfView(b.body, doc, this._wvSlList(b, rows, set.n, base.length, chipSig + (base === all ? "" : "m")));
        const seq = view.rows as SlRow[], fsig = view.fsig + "|" + chipSig + "|" + b.floor + (base === all ? "" : "m");
        if (b.fsig !== fsig) { b.fsig = fsig; b.shown = []; }
        const groups = this._wvSlGroups(seq, b.kind === "common" && base !== all);
        const ctx: SlCtx = { wvLib: true, itemID: 0, _window: win, tabID: null, type: "pdf" };
        const draw: SlDraw = { doc, ctx, split: P._wvRefsCanSplit(ctx), words: view.words };
        host.hidden = !!mode && !mode.open;
        if (!host.hidden) groups.forEach((g, i) => this._wvSlGroup(st, b, host.querySelectorAll(":scope > .wv-sl-group")[i] as HTMLElement, g, i, draw, total, base !== all));
        this._wvSlSaid(st, b, c, at(".wv-sl-line"), at(".wv-sl-empty"), all, base.length, seq.length);
        const count = base === all ? all.length : this._wvSlMissing(st, all).count;
        this._wvSlHead(st, b, count, chipSig === "/" ? count : rows.length);
        const counts: WvRefsChipCounts = { pdf: 0, nopdf: 0, web: 0, away: 0 };
        const filed = base === all ? null : new Set(base.filter((r) => this._wvSlOurs(st, r)));   // shown for their button, not missing any more
        for (const r of base) { if (filed && filed.has(r)) continue; counts[refsChipKind({ hit: r.hit })]++; if (r.hit && r.hit.away != null) counts.away++; }
        P._wvRefsChipsDraw({
            body: b.body, doc, counts, st: on, now: () => on,
            apply: (next) => { if (win) { kinds.set(b.kind, next); chips.set(win, kinds); } const lp = live(); if (lp) lp._wvSlDraw(st, b); },
        });
        if (st.one) this._wvSlBar(st);
    }

    // ---- what is missing from the collection: a filter of In Common ----

    _wvSlMissingOn(st: SlBox): boolean { return st.missing && !!st.set && !!st.set.coll; }

    /** Of `rows`, those that are not in the collection, `count` of them; one filed from here stays among the `rows`,
     *  for its button to take it out again. */
    _wvSlMissing(st: SlBox, rows: SlRow[]): { rows: SlRow[]; count: number } {
        return { rows: rows.filter((r) => !r.inSet || this._wvSlOurs(st, r)), count: rows.filter((r) => !r.inSet && !this._wvSlOurs(st, r)).length };
    }
    /** Whether `r` is in the collection by a filing from here, over or on its way. */
    _wvSlOurs(st: SlBox, r: SlRow): boolean { return !!this._wvSlFiled(st, r) || wvSlComing(filing, st.set && st.set.coll, r); }

    /** The groups a list is drawn in: one; of what is missing two when MISSING_GROUPED, the papers of your libraries and
     *  the others, each with its heading. */
    _wvSlGroups(rows: SlRow[], missing: boolean): SlRow[][] {
        return missing && MISSING_GROUPED ? [rows.filter((r) => r.hit), rows.filter((r) => !r.hit)] : [rows, []];
    }

    /** The boxes of a list, once per set: the line, the sentence of an empty one, its groups (_wvSlGroups). */
    _wvSlFrame(st: SlBox, b: SlBody, set: SlShown): HTMLElement {
        const doc = b.body.ownerDocument, had = b.body.querySelector(":scope > .wv-sl-sec") as HTMLElement | null;
        if (had) return had;
        const host = wvHtmlEl(doc, "div", "wv-sl-sec wv-cb-sec" + (b.line && !b.line.mode.all ? " wv-conn-rows" : ""), undefined, b.body) as HTMLElement;
        if (b.line) wvSetBoolAttr(host, "data-full", !b.line.mode.folds);
        wvHtmlEl(doc, "div", "wv-sl-line", undefined, host);
        wvHtmlEl(doc, "div", "wv-sl-empty", undefined, host).hidden = true;
        for (let i = 0; i < 2; i++) {
            const g = wvHtmlEl(doc, "div", "wv-sl-group", undefined, host);
            wvHtmlEl(doc, "div", "wv-sl-h", undefined, g).hidden = true;
            const list = wvHtmlEl(doc, "div", "wv-cb-list", undefined, g);
            const P = this as unknown as SlHost;
            P._wvLfListKeys(b.body, list);
            P._wvRmListInit(list, "s" + set.n + b.kind + i);
            const short = !!b.line && !b.line.mode.all, more = wvHtmlEl(doc, "div", "wv-cb-more" + (short ? " wv-conn-all" : ""), undefined, g);
            more.hidden = true;
            this._wvSlPress(more, (lp) => { if (short) { lp._wvSlWhole(b.kind, true); return; } b.shown[i] = (b.shown[i] || WV_CB_FIRST_ROWS) + WV_CB_PAGE_ROWS; lp._wvSlDraw(st, b); });
        }
        return host;
    }

    _wvSlPress(el: Element, go: (lp: SlLive) => void) {
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        const fire = (e: Event) => { e.preventDefault(); e.stopPropagation(); const lp = live(); if (lp) go(lp); };
        el.addEventListener("click", (e: Event) => { if ((e as MouseEvent).button === 0) fire(e); });
        el.addEventListener("keydown", (e: Event) => { const k = (e as KeyboardEvent).key; if (k === "Enter" || k === " ") fire(e); });
    }

    _wvSlGroup(st: SlBox, b: SlBody, box: HTMLElement, rows: SlRow[], i: number, draw: SlDraw, total: number, missing: boolean) {
        const at = (cls: string) => box.querySelector(":scope > " + cls) as HTMLElement;
        const list = at(".wv-cb-list"), more = at(".wv-cb-more"), h = at(".wv-sl-h");
        h.hidden = !missing || !MISSING_GROUPED || !rows.length;
        h.textContent = h.hidden ? "" : say("group", { which: i ? "out" : "in", count: this._wvSlMissing(st, rows).count });
        const few = b.line && !b.line.mode.all ? b.line.mode.max : 0;
        const max = few || b.shown[i] || WV_CB_FIRST_ROWS, now = rows.slice(0, max), left = rows.length - now.length;
        const want = now.map((r) => ({ r, sig: [r.key, r.by.join("+"), r.hit ? r.hit.ids.join("+") + (r.hit.pdf ? "p" : "") : "", r.inSet ? "s" : "", total, this._wvSlFiled(st, r) ? "f" : "", draw.words.join(" ")].join("|") }));
        const sigs = new Set(want.map((x) => x.sig)), have = new Map<string, Element>();
        const focus = wvRowFocusKeep(list, (x) => rowOf.get(x)?.key);
        for (const el of Array.from(list.children)) {
            const s = rowSig.get(el);
            if (s !== undefined && sigs.has(s) && !have.has(s)) have.set(s, el); else el.remove();
        }
        let next = list.firstElementChild;
        for (const x of want) {
            const old = have.get(x.sig);
            if (old) { if (old === next) next = next.nextElementSibling; else list.insertBefore(old, next); continue; }
            const row = this._wvSlRow(st, b, list, x.r, draw, total);
            rowSig.set(row, x.sig);
            if (next) list.insertBefore(row, next);
        }
        wvRowStop(list);
        focus();   // the row the keys are on was drawn again (filed), or left the list
        list.hidden = !want.length;
        more.hidden = !left;
        more.textContent = left && few ? wvStr("weavero-conn-all", { count: wvConnAllCount({ on: true, passing: rows.length, count: 0, shown: now.length }) }, null) : left ? wvStr("weavero-citedby-more", { count: Math.min(WV_CB_PAGE_ROWS, left) }, null) : "";
    }

    /** One work: Citing Papers' row, then how many of the set, their names in the tooltip. */
    _wvSlRow(st: SlBox, b: SlBody, list: Element, r: SlRow, draw: SlDraw, total: number): HTMLElement {
        const P = this as unknown as SlHost, c = st.calc as SlCalc, { doc } = draw;
        const text = say(b.kind === "citers" ? "cites" : "citedby", { count: r.by.length, total });
        const names = r.by.slice(0, TIP_NAMES).map((i) => this._wvSlName(c, i));
        if (r.by.length > names.length) names.push(say("names-more", { count: r.by.length - names.length }));
        if (r.hit) { try { Zotero.Items.get(r.hit.ids[0]); } catch (e) { void P._wvRefsLibLoad(r.hit.ids[0]).then(() => { rowSig.delete(row); const lp = live(); if (lp) lp._wvSlDraw(st, b); }, (e: unknown) => Zotero.logError(e as Error)); } }
        const coll = st.set && st.set.coll, files = b.kind === "common" && !!coll && coll.editable ? coll : null;
        const row: HTMLElement = P._wvCbOnlineRow(list, r.work, draw, r.hit, {
            tip: text, entry: r.entry,
            tail: files ? (pop) => { const go = live()?._wvSlFileEntry(st, b, [r], files); if (go) go(pop); } : undefined,
            many: files ? (els) => live()?._wvSlFileEntry(st, b, els.map((el) => rowOf.get(el)).filter((x): x is SlRow => !!x), files) || null : undefined,
        });
        rowOf.set(row, r);
        row.classList.add("wv-sl-row");
        if (b.line && b.line.mode.folds && !b.line.mode.all) wvScWords(row, r.hit ? r.hit.ids[0] : 0, c.co.has(r.work.id) ? r.work : null, r.entry ? r.entry.text : "");
        const line = wvHtmlEl(doc, "span", "wv-sl-n", r.inSet ? text + " · " + say(coll ? "in-collection" : "member") : text, row);
        line.setAttribute("title", text + "\n" + names.join("\n"));
        if (files && r.hit && (!r.inSet || this._wvSlFiled(st, r))) this._wvSlFileButton(st, b, row, r, files);
        return row;
    }

    /** Paper `i` of the set in a tooltip: "Adams 2016. Drop impact on a heated plate". */
    _wvSlName(c: SlCalc, i: number): string {
        const it = c.lib.itemOf(c.set.papers[i].items[0]);
        return it ? [it.first, it.year].filter(Boolean).join(" ") + ". " + it.title : "";
    }

    // ---- the line under the head -----------------------------------------------------------

    _wvSlLine(line: HTMLElement, text: string, tip: string, acts: Array<{ id: string; text: string; tip?: string; on?: boolean; go: (lp: SlLive, el: Element) => void }>) {
        const doc = line.ownerDocument, sig = JSON.stringify([text, tip, acts.map((a) => [a.id, a.text, a.tip, a.on])]);
        line.hidden = !text && !acts.length;
        if (line.getAttribute("data-wv-sig") === sig) return;
        line.setAttribute("data-wv-sig", sig);
        const ae = doc.activeElement, had = ae && line.contains(ae) ? ae.getAttribute("data-wv-sl-act") : null;
        for (const x of Array.from(line.children)) x.remove();
        if (text) { const s = wvHtmlEl(doc, "span", "wv-sl-said", text, line); if (tip) s.setAttribute("title", tip); }
        for (const a of acts) {
            const el = wvHtmlEl(doc, "span", "wv-sl-act", a.text, line);
            el.setAttribute("data-wv-sl-act", a.id);
            if (a.tip) el.setAttribute("title", a.tip);
            if (a.on !== undefined) el.setAttribute("aria-pressed", String(a.on));
            this._wvSlPress(el, (lp) => a.go(lp, el));
        }
        // The button pressed gave way to another: the keyboard stays in the line.
        if (had) { const el = (line.querySelector(`[data-wv-sl-act="${had}"]`) || line.querySelector(".wv-sl-act")) as HTMLElement | null; if (el) el.focus(); }
    }

    /** What was read, in a few words; the rest in its tooltip; a whole sentence when the list is empty. */
    _wvSlSaid(st: SlBox, b: SlBody, c: SlCalc, line: HTMLElement, empty: HTMLElement, list: SlRow[], all: number, passed: number) {
        const total = c.set.papers.length, coll = st.set && st.set.coll, tip: string[] = [], acts: Parameters<_SetListsMixin["_wvSlLine"]>[3] = [];
        let text = "", sentence = "";
        if (b.kind === "citers") {
            const asked = c.online.size, todo = this._wvSlToAsk(c), nodoi = c.dois.filter((id) => !id).length;
            const parts = Array.from(c.online.values()), days = parts.map((o) => o.day).sort();
            text = st.ask ? wvOaAskLine(st.ask) : st.said || say("asked", { count: asked, total, nodoi });
            tip.push(...(st.ask ? [wvOaAskTip(st.ask)] : []), say("citers-pdf", { count: (c.local as WvSlCiters).rows.length }));
            if (asked) tip.push(say("citers-day", { count: asked, date: days[0] }));
            const part = parts.filter((o) => o.part).length;
            if (part) tip.push(say("citers-part", { count: part }));
            const lost = parts.filter((o) => o.unknown).length;
            if (lost) tip.push(say("citers-unknown", { count: lost }));
            if (nodoi) tip.push(say("citers-nodoi", { count: nodoi }));
            if (total - nodoi > WV_CK_MAX_FILES) tip.push(say("ask-most", { count: WV_CK_MAX_FILES }));
            if ((c.local as WvSlCiters).unsure) tip.push(say("unsure", { count: (c.local as WvSlCiters).unsure }));
            if (st.ask) { if (wvOaAskStep(st.ask) === "asking") acts.push({ id: "stop", text: say("stop"), go: (lp) => { if (st.ask) { st.ask.stop = true; lp._wvSlDrawKind(st, "citers"); } } }); }
            else if (todo.length) acts.push({ id: "ask", text: say("ask", { count: todo.length, state: asked ? "more" : "first" }), tip: say("ask-tip"), go: (lp) => { void lp._wvSlAsk(st).catch((e: unknown) => Zotero.logError(e as Error)); } });
            if (!all && !st.ask) sentence = say("citers-none", { asked: asked ? "yes" : "no" });
        }
        else {
            const refs = c.refs as WvSlRefs, read = total - c.set.unread;
            const none = { nopdf: 0, nolist: 0, wait: 0 };
            for (const p of c.set.papers) if (!p.atts.length) none[p.tried ? "nolist" : p.ids.some((id) => { const r = c.rix.items.get(id) as { pdf?: unknown } | undefined; return !!r && !!r.pdf; }) ? "wait" : "nopdf"]++;
            const why = (["nopdf", "nolist", "wait"] as const).filter((k) => none[k]).map((k) => say("unread", { why: k, count: none[k] }));
            text = say("read", { count: read, total });
            tip.push(...why);
            if (refs.unsure) tip.push(say("unsure", { count: refs.unsure }));
            const cut = b.floor > WV_SL_MIN, counts = wvSlCounts(refs.rows);
            const inside = coll ? list.length - this._wvSlMissing(st, list).count : 0;
            if (coll && inside) {
                const on = !this._wvSlMissingOn(st), state = on ? "shown" : "hidden";
                acts.push({ id: "inside", text: say("inside", { count: inside, state }), tip: say("inside-tip", { name: coll.name, state }), on, go: (lp) => { st.missing = on; lp._wvSlDraw(st, b); } });
            }
            if (counts[WV_SL_MIN] && (cut || wvSlFloor(counts) > WV_SL_MIN)) {
                acts.push({ id: "floor", text: say("floor", { count: b.floor }), tip: say("floor-tip"), go: (lp, el) => lp._wvSlFloorMenu(st, counts, b.floor, el) });
            }
            if (!all) {
                if (!read) sentence = [say("read-none", { total }), ...why].join(" ");
                else sentence = list.length ? say("missing-none", { name: coll ? coll.name : "" }) : say("common-none");
                if (!read) text = "";
            }
        }
        if (all && !passed) sentence = wvStr("weavero-lf-none", { kind: b.kind === "citers" ? "citedBy" : "references" }, null);
        const mode = b.line && b.line.mode;
        // In few words: what is said of the list is in its name's tooltip, unless there is no row to look at.
        if (mode) (b.line as { head: WvScHead }).head.name.title = [say("conn-tip", { kind: b.kind, count: total }), text, ...tip].filter((x) => !!x).join("\n");
        if (mode && mode.folds && !mode.all && passed && !st.ask) { text = ""; acts.length = 0; }
        this._wvSlLine(line, text, tip.join("\n"), acts);
        empty.hidden = !sentence;
        empty.textContent = sentence;
    }

    /** "Cited by 4 or More": the numbers to open at, each with the works it leaves. */
    _wvSlFloorMenu(st: SlBox, counts: number[], now: number, anchor: Element) {
        const doc = anchor.ownerDocument as Document & { createXULElement(n: string): Element }, id = "wv-sl-floor-menu";
        const old = doc.getElementById(id);
        if (old) old.remove();
        const pop = doc.createXULElement("menupopup") as Element & { openPopup(a: Element, pos: string, x: number, y: number, c: boolean, o: boolean): void };
        pop.id = id;
        for (const k of wvSlFloorChoices(counts, now)) {
            const mi = wvMenuItem(doc, {
                l10n: { id: "weavero-setlists-floor-item", args: { count: k } }, acceltext: counts[k].toLocaleString(Zotero.locale || undefined), attrs: { type: "checkbox", autocheck: "false", "data-wv-sl-floor": String(k) },
                onCommand: () => { st.floor = k; const lp = live(); if (lp) lp._wvSlDrawAll(st); },
            }, pop) as Element;
            wvSetBoolAttr(mi, "checked", k === now);
        }
        pop.addEventListener("popuphidden", (e: Event) => { if (e.target === pop) pop.remove(); });
        wvPopupHost(doc).appendChild(pop);
        pop.openPopup(anchor, "after_start", 0, 2, false, false);
    }

    // ---- filing a paper of yours in the collection ----------------------------------------------

    _wvSlFiled(st: Pick<SlBox, "filed">, r: SlRow): SlFiled | null {
        for (const id of r.ids) { const f = st.filed.get(id); if (f) return f; }
        return null;
    }
    /** Item `id` is not in collection `coll` any more. */
    _wvSlForget(st: SlBox, coll: number, id: number) {
        const maps = [st.set && st.set.coll && st.set.coll.id === coll ? st.filed : null, st.last && st.last.key === "c" + coll ? st.last.filed : null];
        for (const m of maps) if (m) for (const [k, f] of Array.from(m)) if (f.id === id) m.delete(k);
    }

    _wvSlFileButton(st: SlBox, b: SlBody, row: Element, r: SlRow, coll: NonNullable<SlShown["coll"]>) {
        const doc = row.ownerDocument, btns = row.querySelector(".wv-cb-btns");
        if (!btns) return;
        const filed = !!this._wvSlFiled(st, r), away = !r.ids.some((id) => { const it = (st.calc as SlCalc).lib.itemOf(id); return !!it && it.lib === coll.lib; });
        const el = wvHtmlEl(doc, "span", "wv-refs-btn wv-sl-file");
        el.setAttribute("role", "button");
        el.setAttribute("data-wv-sl-file", filed ? "out" : "in");
        const tip = say("file-tip", { state: filed ? "filed" : away ? "copy" : "file", name: coll.name });
        el.setAttribute("title", tip);
        el.setAttribute("aria-label", tip);
        const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: 16, height: 16 }, el);
        wvSvgEl(doc, "path", { d: filed ? "M3.5 8.5L6.5 11.5L12.5 4.5" : "M8 3V13M3 8H13", fill: "none", stroke: "currentColor", "stroke-width": 1.25 }, svg);
        wvHtmlEl(doc, "span", undefined, coll.name, el);
        btns.insertBefore(el, btns.firstChild);
        el.addEventListener("click", (e: Event) => {
            if ((e as MouseEvent).button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
            wvRefsBtnBusy(el, async () => { const lp = live(); if (lp) await lp._wvSlFileRows(st, b, [r], coll); });
        });
    }

    async _wvSlFileRows(st: SlBox, b: SlBody, rows: SlRow[], coll: NonNullable<SlShown["coll"]>): Promise<void> {
        // This collection's, whatever the pane shows by the time the last one is done.
        const filed = st.filed;
        for (const r of rows) { try { await this._wvSlFile(st, r, coll, filed); } catch (er) { Zotero.logError(er as Error); } }
        if (st.set && st.set.coll && st.set.coll.id === coll.id) { b.rows = null; this._wvSlDraw(st, b); }
    }

    /** What a menu of `rows` offers of the same: to add those of your papers that are not in the collection, else to take
     *  out those filed from here. The buttons take no focus (as in References): this is the keyboard's way. */
    _wvSlFileEntry(st: SlBox, b: SlBody, rows: SlRow[], coll: NonNullable<SlShown["coll"]>): ((pop: Element) => void) | null {
        const filed = rows.filter((r) => !!this._wvSlFiled(st, r)), todo = rows.filter((r) => r.hit && !r.inSet && !filed.includes(r));
        const which = todo.length ? todo : filed;
        if (!which.length) return null;
        return (pop) => {
            wvMenuItem(pop.ownerDocument, {
                label: say("file-menu", { state: todo.length ? "in" : "out", count: which.length, name: coll.name }),
                iconClass: todo.length ? "zotero-menuitem-add-to-collection" : "zotero-menuitem-remove-items",
                attrs: { "data-wv-sl-act": "file" },
                onCommand: () => live()?._wvSlFileRows(st, b, which, coll),
            }, pop);
        };
    }

    /** Put `r`'s paper in the collection -- a copy of it when it is in another library, as a drop there makes
     *  (pane.ts _wvDropItemsIntoCollections) -- or, filed from here, take it out again. A copy made for it goes
     *  to the trash if it is still as it was made; changed in any way since (a field, a tag, another collection, a note under
     *  it), or in doubt, it only leaves the collection. A press while the same paper is on its way does nothing. */
    async _wvSlFile(st: SlBox, r: SlRow, coll: NonNullable<SlShown["coll"]>, filed: SlBox["filed"] = st.filed): Promise<void> {
        const keys = r.ids.map((id) => coll.id + ":" + id);
        if (keys.some((k) => filing.has(k))) return;
        for (const k of keys) filing.add(k);
        try {
            const was = this._wvSlFiled({ filed }, r);
            if (was) await this._wvSlTakeOut(was, coll, filed);
            else await this._wvSlPutIn(st, r, coll, filed);
        }
        finally { for (const k of keys) filing.delete(k); }
    }

    async _wvSlTakeOut(was: SlFiled, coll: NonNullable<SlShown["coll"]>, filed: SlBox["filed"]): Promise<void> {
        const c = collOf(coll.id);
        // Taken out by other means already: nothing of it is ours to remove.
        if (c && c.hasItem(was.id)) {
            // Compared in the transaction that takes it out: no change comes between the two.
            await Zotero.DB.executeTransaction(async () => {
                const it = was.made ? Zotero.Items.get(was.id) as Zotero.Item | false : false;
                const asMade = !!it && await wvSlPrintNow(it, c.key) === was.made;
                await c.removeItems([was.id]);
                if (it && asMade && !it.getCollections().length) { it.deleted = true; await it.save(); }
                wvStageNativeUndo("undo-action-remove-from-collection", { count: 1 });   // as Zotero's own (undo.ts)
            });
        }
        for (const [k, f] of Array.from(filed)) if (f.id === was.id) filed.delete(k);
    }

    /** What is remembered is what the drop itself filed: the paper, or its copy in the collection's library. Other papers may
     *  come into the collection while it works (a sync, the browser's connector): when it cannot be told which one is ours,
     *  nothing is remembered, and there is nothing to take out from here. */
    async _wvSlPutIn(st: SlBox, r: SlRow, coll: NonNullable<SlShown["coll"]>, filed: SlBox["filed"]): Promise<void> {
        const P = this as unknown as SlHost, c = collOf(coll.id);
        if (!c) return;
        // A copy may be in a library Zotero has not loaded: Zotero.Items.get throws for it, its library is known all the same.
        const from = r.ids.find((id) => (Zotero.Items.getLibraryAndKeyFromID(id) as { libraryID: number } | false || { libraryID: 0 }).libraryID === coll.lib) || r.ids[0];
        const item = await P._wvRefsItemLoad(from) as (Zotero.Item & { getLinkedItem(lib: number, bi: boolean): Promise<Zotero.Item | false> }) | null;
        if (!item) return;
        const before = new Set(c.getChildItems(true));
        const win = st.box.ownerDocument.defaultView as (Window & { ZoteroPane?: { collectionsView?: unknown } }) | null;
        let made = 0, print: string | null = null;
        await P._wvDropItemsIntoCollections(win && win.ZoteroPane ? win.ZoteroPane.collectionsView : null, [from], [coll.id], undefined, async (id) => {
            made = id;
            print = await wvSlPrintNow(Zotero.Items.get(id) as Zotero.Item, c.key);
        });
        const to = item.libraryID === coll.lib ? item : await item.getLinkedItem(coll.lib, true), now = collOf(coll.id);
        if (!to || !now || (made && made !== to.id) || before.has(to.id) || !now.hasItem(to.id)) return;
        const f: SlFiled = { id: to.id, made: print };
        for (const x of r.ids.concat(to.id)) filed.set(x, f);
    }

    // ---- the menus ---------------------------------------------------------------------------

    /** The entry in the collection's and the items' menus, after what is there. */
    _wvSlMenusWire(win: Window) {
        const W = win as Window & { _wvSlMenus?: Array<{ menu: Element; show: (e: Event) => void }> }, doc = win.document;
        this._wvSlMenusUnwire(win);
        W._wvSlMenus = [];
        for (const what of ["collection", "items"] as const) {
            const menu = doc.getElementById(what === "collection" ? "zotero-collectionmenu" : "zotero-itemmenu"), id = "wv-sl-menu-" + what;
            if (!menu) continue;
            const show = (e: Event) => {
                if (e.target !== menu) return;
                const old = doc.getElementById(id);
                if (old) old.remove();
                if (e.type === "popuphidden") return;
                const lp = live(), pane = lp && lp._wvSlOn() ? lp._wvSlPaneOf(win) : null;
                if (!pane) return;
                // The collections menu is for the right-clicked row, which Zotero 11 leaves unselected.
                const given = what === "collection" ? (menu as Element & { _wvHidMenuRows?: SlTreeRow[] | null })._wvHidMenuRows : null;
                const rows = given || pane.collectionTreeRows || [], row = rows[0];
                if (!row || row.isTrash() || row.isDuplicates() || row.isFeedsOrFeed()) return;
                if (what === "collection" ? rows.length !== 1 || !row.isCollection() : (pane.data || []).filter((it) => !!it.isRegularItem && it.isRegularItem()).length < 2) return;
                wvMenuItem(doc, { l10n: { id: what === "collection" ? "weavero-setlists-menu-collection" : "weavero-setlists-menu-items" }, attrs: { id }, onCommand: () => { const p = live(); if (p) p._wvSlOpenFor(win, what, given ? given[0] : null).catch((er: Error) => { Zotero.logError(er); }); } }, menu);
            };
            menu.addEventListener("popupshowing", show);
            menu.addEventListener("popuphidden", show);
            W._wvSlMenus.push({ menu, show });
        }
    }

    _wvSlMenusUnwire(win: Window) {
        const W = win as Window & { _wvSlMenus?: Array<{ menu: Element; show: (e: Event) => void }> };
        for (const m of W._wvSlMenus || []) { m.menu.removeEventListener("popupshowing", m.show); m.menu.removeEventListener("popuphidden", m.show); }
        for (const x of ["collection", "items"]) { const el = win.document.getElementById("wv-sl-menu-" + x); if (el) el.remove(); }
        delete W._wvSlMenus;
    }

    /** The item pane of the library view in front. */
    _wvSlPaneOf(win: Window): SlItemPane | null {
        const zp = (win as Window & { ZoteroPane?: { itemPane?: SlItemPane } }).ZoteroPane;
        return (zp && zp.itemPane) || null;
    }

    /** The entry of a menu opened on `row`, not selected: the lists are the item pane's, which shows the selected
     *  collection, so it is selected first, as Zotero does for its own entries that read the list (Create Bibliography). */
    async _wvSlOpenFor(win: Window, what: "collection" | "items", row: SlTreeRow | null) {
        const zp = (win as Window & { ZoteroPane: { collectionsView: { selectByID(id: string): Promise<unknown> }; itemsView: { waitForLoad(): Promise<unknown> } } }).ZoteroPane;
        if (row) {
            await zp.collectionsView.selectByID(row.id);
            await zp.itemsView.waitForLoad();
        }
        this._wvSlOpen(win, what, row ? row.id : null);
    }

    /** The menus' entry: the pane open, the collection itself and not an item of it, its first list open and in view. */
    _wvSlOpen(win: Window, what: "collection" | "items", rowID: string | null = null) {
        const pane = this._wvSlPaneOf(win);
        if (!pane) return;
        if (pane.collapsed) pane.collapsed = false;
        if (what === "collection" && (pane.data || []).length && pane.itemsView && pane.itemsView.selection) pane.itemsView.selection.clearSelection();
        let tries = 0;
        const go = () => {
            const st = Array.from(boxes.values()).find((x) => x.pane === pane && x.set && (what === "collection") === !!x.set.coll && (!rowID || !!x.set.coll && rowID === "C" + x.set.coll.id));
            if (!st) { if (tries++ < 20) wvTimeout(go, 50); return; }
            if (!this._wvSlOpened(st).length) (st.one || st.secs[0]).sec.open = true;
            st.host.scrollIntoView({ block: "nearest" });
            const head = (st.one || this._wvSlOpened(st)[0]).sec.querySelector(":scope > .head") as HTMLElement | null;
            if (head) head.focus();
        };
        wvTimeout(go, 0);
    }

    _wvSlDestroy() {
        if (observer !== null) { Zotero.Notifier.unregisterObserver(observer); observer = null; }
        for (const st of Array.from(boxes.values())) this._wvSlRemove(st);
        kept.length = 0;
        wvSlDocsForget();
        numbers.clear();
    }
}

const _slDescriptors = Object.getOwnPropertyDescriptors(_SetListsMixin.prototype);
delete (_slDescriptors as { constructor?: unknown }).constructor;
export const setListsMethods = _slDescriptors;
