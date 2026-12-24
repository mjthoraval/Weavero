// Merging duplicates: the most recently added item first, and the master item by
// default (MJT 2026-12-03: "When I merge items, I prefer having the most recent one
// as default at the top. See my forums post on this. Can you do this in Weavero,
// with an option to recover the native Zotero behaviour if users want."). His
// post: forums.zotero.org/discussion/111331 (2024-01-30); Zotero's own request:
// zotero/zotero#3884 "Default to newest item when merging" (open). WV-TEMP-3884:
// retire when Zotero lists the newest first itself -- the check below already
// leaves such a Zotero alone.
//
// Zotero's merge pane (elements/duplicatesMergePane.js, the same algorithm on
// 9.0.6, 10.0.9 and main of 2026-12-02): setItems(items) sorts `this._items` by Date
// Added, oldest first, fills the "master item" list (#zotero-duplicates-merge-
// original-date) in that order when the items differ, calls setMaster(0), and a
// zero timeout selects row 0, whose `select` calls setMaster(selectedIndex) again.
// Both ways in go through setItems: a selection in Duplicate Items (itemPane.js
// renderMessage) and Merge Items in the items list's menu (zoteroPane.js
// mergeSelectedItems). So a layer on setItems, on each window's own
// `duplicates-merge-pane` class (each window has its own customElements registry;
// every library view of a Zotero 11 window shares it), turns the order round
// AFTER Zotero made it and makes the first item the master: what a merge does is
// Zotero's own merge() on `_masterItem` / `_otherItems`, untouched. Zotero's order
// per pane is kept here (a WeakMap: nothing is left on Zotero's element), so the
// switch turned off, or Weavero disabled, puts an open pane back as Zotero made it.
//
// Coexistence: Zoplicate (19f8b85, 2026-09-30) adds its buttons before the merge
// button's groupbox and merges its own bulk groups with its own master-item pref;
// it never wraps setItems or the list. Another plugin wrapping setItems stacks with
// this layer (lib/wrap.ts stubs).
//
// Guard: test/merge-newest.spec.js; the order itself, test/unit/merge-order.unit.ts.

import { wvLivePlugin } from "../lib/live";
import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvWireOwnerRun } from "../lib/wire-owner";
import { wvMainWins } from "../lib/windows";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvMergeWantedOrder, wvMergeSameOrder, wvMergeSameMembers } from "../lib/merge-order";

declare const Zotero: { debug(s: string): void; Date: { sqlToDate(s: string, utc: boolean): Date | false } };

/** The pane's items, as Zotero keeps them. */
interface WvMergeItem { dateAdded?: string | null }

/** Zotero's <duplicates-merge-pane> as this module reads it. */
interface WvMergePane {
    _items?: WvMergeItem[];
    setMaster?(pos: number): void;
    querySelector(sel: string): Element | null;
    closest(sel: string): Element | null;
}

interface WvRichList extends Element {
    appendItem(label: string): Element;
    selectedIndex: number;
    setAttribute(name: string, value: string): void;
}

interface WvMergeHost {
    _wvWireTag(): string;
    _wvPref(key: string): boolean;
    _wvMergeOrderApply(pane: WvMergePane, newest: boolean, fromSetItems: boolean): boolean;
    _wvMergeOrderOpenPanes(win: unknown, seed?: boolean): WvMergePane[];
}

interface WvWinLike {
    customElements?: { get(name: string): unknown; whenDefined?(name: string): Promise<unknown> } | null;
    document?: Document | null;
    closed?: boolean;
}

const LIST_ID = "#zotero-duplicates-merge-original-date";
const VERSION_SELECT_ID = "#zotero-duplicates-merge-version-select";

/** Zotero's order of each pane's items, as its setItems left it (the pane's last call). */
const NATIVE = new WeakMap<object, WvMergeItem[]>();

function protoOf(win: WvWinLike | null): { setItems?: unknown; setMaster?: unknown } | null {
    try {
        const C = win && win.customElements ? win.customElements.get("duplicates-merge-pane") : null;
        const p = C ? (C as { prototype?: { setItems?: unknown; setMaster?: unknown } }).prototype : null;
        return p && typeof p.setItems === "function" && typeof p.setMaster === "function" ? p : null;
    }
    catch (e) { return null; }
}

/** The "master item" list's rows in `order`, as Zotero writes them (its Date Added,
 *  local time). Only while Zotero shows the list (the items differ). */
function refillList(pane: WvMergePane, order: WvMergeItem[]): WvRichList | null {
    const vs = pane.querySelector(VERSION_SELECT_ID) as (Element & { hidden?: boolean }) | null;
    const list = pane.querySelector(LIST_ID) as WvRichList | null;
    if (!list || !vs || vs.hidden || typeof list.appendItem !== "function") return null;
    list.replaceChildren();
    for (const it of order) {
        const d = Zotero.Date.sqlToDate(String(it.dateAdded || ""), true);
        list.appendItem(d ? d.toLocaleString() : String(it.dateAdded || ""));
    }
    list.setAttribute("rows", String(order.length));
    return list;
}

class _MergeOrderMixin {
    /** Wire one main window (the wiring table's `merge-newest`, per view: Zotero 11
     *  defines the class with a window's first library view): a layer on its
     *  merge pane class's setItems. Feature-tested: nothing without the class or
     *  its setItems / setMaster. */
    _wvMergeOrderWire(this: WvMergeHost, win: WvWinLike | null): void {
        try {
            const CE = win && win.customElements;
            if (CE && !CE.get("duplicates-merge-pane")) {
                // Zotero defines the class as the window builds its item pane
                // (customElements.js, a creation callback).
                try {
                    if (typeof CE.whenDefined === "function") {
                        CE.whenDefined("duplicates-merge-pane").then(() => {
                            try {
                                const lp = wvLivePlugin() as (WvMergeHost & { _wvMergeOrderWire(w: WvWinLike | null): void }) | null;
                                // Recorded as the entry's own, as the table's synchronous
                                // run would (lib/wire-owner.ts).
                                if (lp && win && !win.closed) wvWireOwnerRun(win, "merge-newest", () => lp._wvMergeOrderWire(win));
                            }
                            catch (e) {}
                        }, () => {});
                    }
                }
                catch (e) {}
                return;
            }
            const proto = protoOf(win);
            if (!proto) return;
            wvWrap(proto, "setItems", "mergeNewest", this._wvWireTag(), (orig: (...a: unknown[]) => unknown) => function (this: WvMergePane, ...args: unknown[]) {
                const r = orig.apply(this, args);
                try {
                    if (r !== false && Array.isArray(this._items)) {
                        NATIVE.set(this, this._items.slice());
                        const lp = wvLivePlugin() as WvMergeHost | null;
                        if (lp && lp._wvPref("mergeNewestFirst")) lp._wvMergeOrderApply(this, true, true);
                    }
                }
                catch (e) { Zotero.debug("[Weavero] merge order err: " + wvTabSessionErrText(e)); }
                return r;
            });
        }
        catch (e) { Zotero.debug("[Weavero] _wvMergeOrderWire err: " + wvTabSessionErrText(e)); }
    }

    /** Give `pane` the order the switch asks for (`newest`), from Zotero's order kept
     *  at its setItems, and make the first item the master, as Zotero does with its
     *  own first. `fromSetItems`: inside setItems, where Zotero's own zero timeout
     *  then selects the list's first row. True when the order changed. */
    _wvMergeOrderApply(this: WvMergeHost, pane: WvMergePane, newest: boolean, fromSetItems: boolean): boolean {
        const native = NATIVE.get(pane as object);
        const cur = pane._items;
        if (!native || !Array.isArray(cur) || !wvMergeSameMembers(native, cur) || typeof pane.setMaster !== "function") return false;
        const want = wvMergeWantedOrder(native, newest);
        if (wvMergeSameOrder(want, cur)) return false;
        // A new array: Zotero's was the caller's (the item pane's data, the selection).
        pane._items = want;
        const list = refillList(pane, want);
        pane.setMaster(0);
        // Inside setItems Zotero's zero timeout selects row 0 (and calls setMaster(0)
        // again); on an open pane, the row is selected here.
        if (list && !fromSetItems) {
            try { list.selectedIndex = 0; } catch (e) {}
        }
        return true;
    }

    /** The merge panes of `win` showing a merge whose order was kept (the item pane in
     *  its "duplicates" mode). `seed`: also a pane showing a merge whose order was not
     *  kept, its order kept now -- Zotero's own, since only the layer reorders (the switch
     *  turned on while the pane was open: with switch gating, DEC-42, the layer was not
     *  there when Zotero filled it). */
    _wvMergeOrderOpenPanes(this: WvMergeHost, win: WvWinLike | null, seed?: boolean): WvMergePane[] {
        const out: WvMergePane[] = [];
        try {
            const doc = win && win.document;
            if (!doc) return out;
            for (const el of Array.from(doc.querySelectorAll("duplicates-merge-pane"))) {
                const pane = el as unknown as WvMergePane;
                if (!NATIVE.has(pane as object) && !(seed && Array.isArray(pane._items) && pane._items.length)) continue;
                const ip = pane.closest("item-pane") as (Element & { mode?: string }) | null;
                if (ip && typeof ip.mode === "string" && ip.mode !== "duplicates") continue;
                if (!NATIVE.has(pane as object)) NATIVE.set(pane as object, (pane._items as WvMergeItem[]).slice());
                out.push(pane);
            }
        }
        catch (e) {}
        return out;
    }

    /** The switch changed: every open merge pane takes the new order and its first
     *  item as the master (a field picked from another version is then reset, as
     *  when the master is changed in the list). */
    _wvMergeOrderPrefChanged(this: WvMergeHost): void {
        let newest = true;
        try { newest = this._wvPref("mergeNewestFirst"); } catch (e) {}
        for (const w of wvMainWins()) {
            for (const pane of this._wvMergeOrderOpenPanes(w, newest)) {
                try { this._wvMergeOrderApply(pane, newest, false); }
                catch (e) { Zotero.debug("[Weavero] merge order (pref) err: " + wvTabSessionErrText(e)); }
            }
        }
    }

    /** The window's undo (wiring table): an open merge pane goes back to Zotero's
     *  order and master, then the layer comes off its class. Taken off here too,
     *  not only by the table's records: a re-wire of a layer already on (wvWrap's
     *  same-tag return) records nothing (lib/wire-owner.ts), so the records alone
     *  can miss it. At a window's close the entry is kept (`keepAtClose`). */
    _wvMergeOrderUnwire(this: WvMergeHost, win: WvWinLike | null): void {
        for (const pane of this._wvMergeOrderOpenPanes(win)) {
            try { this._wvMergeOrderApply(pane, false, false); }
            catch (e) { Zotero.debug("[Weavero] merge order (unwire) err: " + wvTabSessionErrText(e)); }
        }
        try {
            const proto = protoOf(win);
            if (proto) wvUnwrap(proto, "setItems", "mergeNewest");
        }
        catch (e) { Zotero.debug("[Weavero] merge order (unwrap) err: " + wvTabSessionErrText(e)); }
    }
}

const _moDescriptors = Object.getOwnPropertyDescriptors(_MergeOrderMixin.prototype);
delete (_moDescriptors as { constructor?: unknown }).constructor;
export const mergeOrderMethods = _moDescriptors;
