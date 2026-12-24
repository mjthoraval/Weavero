// Module: several References or Cited by rows selected at once on the LIBRARY's item pane, to act
// on them together (refmulti140; MJT 2026-12-20 21:31, "Allow multi-selection in the References to
// allow opening multiple at once"; 21:33, "The multi-selection should also allow adding multiple
// papers at once").
//
// ZOTERO FIRST: the items list's own selection is the model (lib/row-select.ts, from
// components/virtualized-table.jsx) -- a click selects the row alone, Ctrl+click (Cmd on macOS)
// toggles it, Shift+click selects the range from the pivot, Up / Down select the next row,
// Shift+Up / Down extend, Ctrl+Up / Down move the focus only, Space toggles, Ctrl+A selects all.
// Acting on it is Zotero's too:
//   - Enter opens the selection, every selected item you have through ONE
//     ZoteroPane.viewItems(items, event) -- what onItemTreeActivate calls for a key (zoteroPane.js),
//     and like it, only under 20 items (`items.length < 20`); a double-click opens its own row only
//     (virtualized-table.jsx: the row's dblclick activates [index], and the click before it has
//     made that row the selection), as before (refs.ts _wvRefsViewItem);
//   - a right-click on a selected row of a selection of several opens the menu for several (below);
//     on another row it selects that row alone (virtualized-table.jsx _handleContextMenu) and opens
//     its own menu, as before;
//   - the menu's words are Zotero's own: "Open PDFs in New Tab" / "… in New Window" (zotero.ftl
//     item-menu-viewAttachment, its args as locateMenu.js ViewItem gives them, the default place
//     first) running Zotero's ViewItem.handleItems (ZoteroPane.viewItems with the alternate-window
//     flag), "Show in Library" (general-show-in-library: ZoteroPane.selectItems), Copy As (Weavero's
//     items-list submenu, url.ts), then "Add N to “<target>”" for the selected references in none of
//     your libraries that write an identifier (add-missing.ts _wvAmAddMany). An entry that applies
//     to none of them is absent.
// The row buttons act on their own row only, as a row's cell buttons in Zotero's items list do
// (virtualized-table.jsx _captureMouseUpDown: "Prevent clicks on buttons in cells from selecting
// the row").
//
// STATE: per section (the list's host, which outlives its redraws) and per window (the DOM's), the
// selected rows' keys, kept across a redraw of the same item's list and dropped when the item
// shown changes (the scope). One section holds a selection at a time in an item pane, as before
// (refs.ts _wvRefsRowSelect cleared the pane's other rows). The look is the one-row selection's
// (`data-wv-refs-sel`), on every selected row; `role="listbox"` with `aria-multiselectable` on the
// list, `role="option"` with `aria-selected` on each row, the focus on the pivot.
//
// The reader's panes keep their click (the entry shown in the PDF): a click there selects nothing
// (MJT 2026-12-20 ~16:59, "Click selects" is the library pane's; test/refs-dblclick.spec.js
// "nothing selected on a reader's pane"), so they have no multi-selection either.
//
// Mixed onto WeaveroPlugin.prototype (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr, wvZoteroLabel, wvZoteroText } from "../lib/l10n";
import { wvPopupHost, winOf } from "../lib/dom";
import { wvAccel, wvAccelAny } from "../lib/keys";
import { wvMenuImage, wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { WvRsState, wvRsClick, wvRsEmpty, wvRsKey } from "../lib/row-select";
import { WvAtIds, wvAtLookupText } from "../lib/add-target";

/** What a row stands for: its kind, its key in the list, the copies you have (best first; none
 *  for a reference in none of your libraries), the pane's context, and for a reference you do not
 *  have, its identifiers and the words the user saw. */
export interface WvRmInfo {
    kind: "ref" | "cb";
    key: string;
    ids: number[];
    reader: unknown;
    add?: { ids: WvAtIds | null; hint: string } | null;
}

interface RmKept { scope: string; keys: Set<string>; anchor: string; focus: string }

const rowInfo = new WeakMap<Element, WvRmInfo>();
const kept = new WeakMap<Element, RmKept>();
const MENU_ID = "wv-rm-menu";
/** Enter opens the selection under this many items, as Zotero's items list (onItemTreeActivate). */
const OPEN_MAX = 20;
const LIST_SEL = '[aria-multiselectable="true"]';

type RmItem = {
    id: number;
    deleted?: boolean;
    libraryID: number;
    isRegularItem(): boolean;
    isAttachment(): boolean;
    getBestAttachments?(): Promise<RmItem[]>;
    attachmentReaderType?: string;
    attachmentLinkMode?: number;
};
type RmPane = {
    viewItems?(items: unknown[], event: unknown, opts?: object): Promise<unknown>;
    selectItems?(ids: number[], opts?: object): Promise<unknown>;
};
type RmHost = {
    _wvRefsItemLoad(id: number): Promise<RmItem | null>;
    _wvOpenActWin?(from?: unknown): unknown;
    _wvWireTag(): string;
    _wvBuildCopyAsSubmenu?(doc: Document, sub: Element, getItems: () => unknown): void;
    _menuItemIconURL?: string;
    _wvAmTarget?(win: unknown): { libraryID: number; collectionID: number | null };
    _wvAmTargetName?(t: unknown): string;
    _wvAmEntryImage?(win: unknown): string;
    _wvAmAddMany?(win: unknown, list: Array<{ ids: WvAtIds | null; hint: string }>): Promise<unknown>;
};
const live = (): (RefsMultiMixin & RmHost) | null => wvLivePlugin() as unknown as (RefsMultiMixin & RmHost) | null;

/** The type `u` opens in another program (Zotero's fileHandler.<type> pref, as locateMenu.js
 *  ViewItem reads it). */
function opensExternally(type: string): boolean {
    try { return !!type && type !== "mixed" && !!Zotero.Prefs.get("fileHandler." + type); } catch (e) { return false; }
}

/** The key of a reference you do not have that can be added ("" otherwise): its identifier, else
 *  its text, which the Add looks up on Crossref (cut 4) -- the same identifier or text twice is
 *  added once (add-missing.ts _wvAmAddMany). */
function addKey(m: WvRmInfo | undefined): string {
    const ids = m && m.kind === "ref" && !m.ids.length && m.add ? m.add.ids : null;
    if (!ids) return "";
    if (ids.doi) return "DOI:" + ids.doi.toLowerCase();
    if (ids.arxiv) return "arXiv:" + ids.arxiv.toLowerCase();
    const t = wvAtLookupText(ids);
    return t ? "ref:" + t : "";
}

class RefsMultiMixin {
    /** A list of the LIBRARY's pane made multi-selectable; `scope` names the item it lists for
     *  (a selection kept for another item is dropped). */
    _wvRmListInit(list: Element, scope: string) {
        try {
            list.setAttribute("role", "listbox");
            list.setAttribute("aria-multiselectable", "true");
            list.setAttribute("data-wv-rm-scope", scope);
            const host = list.parentElement || list;
            const k = kept.get(host);
            if (!k || k.scope !== scope) kept.set(host, { scope, keys: new Set(), anchor: "", focus: "" });
            // Shift / Ctrl+click select rows, not the text between them (Zotero's rows hold no text
            // selection either).
            list.addEventListener("mousedown", (e: Event) => {
                const me = e as MouseEvent;
                if (me.button !== 0 || !(me.shiftKey || wvAccelAny(me))) return;
                const t = me.target as Element | null;
                if (t && t.closest && t.closest("[data-wv-lf-row]") && !t.closest(".wv-refs-btn, a, input")) me.preventDefault();
            });
        }
        catch (e) {}
    }

    /** A row of such a list: what it stands for, and its selected state as kept. The list's Tab stop (lib/row-stop.ts) reads the
     *  whole list: whoever draws the rows sets it once, after them, never here for each. */
    _wvRmRowInit(row: Element, info: WvRmInfo) {
        try {
            rowInfo.set(row, info);
            row.setAttribute("role", "option");
            row.setAttribute("data-wv-rm-key", info.key);
            const list = row.parentElement;
            const k = list ? kept.get(list.parentElement || list) : null;
            const on = !!k && k.scope === (list ? list.getAttribute("data-wv-rm-scope") : "") && k.keys.has(info.key);
            if (on) row.setAttribute("data-wv-refs-sel", "true");
            row.setAttribute("aria-selected", on ? "true" : "false");
        }
        catch (e) {}
    }

    _wvRmInfo(row: Element): WvRmInfo | null {
        return rowInfo.get(row) || null;
    }

    /** The list's rows, in order. */
    _wvRmRows(list: Element): Element[] {
        return Array.from(list.querySelectorAll(":scope > [data-wv-lf-row]"));
    }

    /** The selected rows of `list`, in order. */
    _wvRmSelected(list: Element): Element[] {
        return this._wvRmRows(list).filter((r) => r.hasAttribute("data-wv-refs-sel"));
    }

    /** The list's state as lib/row-select.ts reads it. */
    _wvRmState(list: Element, rows: Element[]): WvRsState {
        const st = wvRsEmpty();
        const k = kept.get(list.parentElement || list);
        rows.forEach((r, i) => {
            if (r.hasAttribute("data-wv-refs-sel")) st.sel.add(i);
            const key = r.getAttribute("data-wv-rm-key") || "";
            if (k && key && key === k.anchor) st.anchor = i;
            if (k && key && key === k.focus) st.focus = i;
        });
        return st;
    }

    /** Put `st` on the rows: marked, kept, the focus on its row; the pane's other selections
     *  cleared (one at a time, as before). */
    _wvRmApply(list: Element, rows: Element[], st: WvRsState, focus: boolean) {
        try {
            const doc = list.ownerDocument;
            const pane = list.closest("item-details, #zotero-item-pane") || doc;
            for (const other of Array.from(pane.querySelectorAll("[data-wv-refs-sel]"))) {
                if (other.parentElement === list) continue;
                other.removeAttribute("data-wv-refs-sel");
                if (other.hasAttribute("aria-selected")) other.setAttribute("aria-selected", "false");
            }
            for (const l of Array.from(pane.querySelectorAll(LIST_SEL))) {
                if (l === list) continue;
                const h = l.parentElement || l;
                const k = kept.get(h);
                if (k) { k.keys.clear(); k.anchor = ""; k.focus = ""; }
            }
            const keys = new Set<string>();
            rows.forEach((r, i) => {
                const on = st.sel.has(i);
                if (on) { r.setAttribute("data-wv-refs-sel", "true"); keys.add(r.getAttribute("data-wv-rm-key") || ""); }
                else r.removeAttribute("data-wv-refs-sel");
                r.setAttribute("aria-selected", on ? "true" : "false");
            });
            const host = list.parentElement || list;
            const k = kept.get(host) || { scope: list.getAttribute("data-wv-rm-scope") || "", keys, anchor: "", focus: "" };
            k.keys = keys;
            k.anchor = st.anchor >= 0 && rows[st.anchor] ? rows[st.anchor].getAttribute("data-wv-rm-key") || "" : "";
            k.focus = st.focus >= 0 && rows[st.focus] ? rows[st.focus].getAttribute("data-wv-rm-key") || "" : "";
            kept.set(host, k);
            const f = st.focus >= 0 ? rows[st.focus] as HTMLElement | undefined : undefined;
            if (focus && f) {
                f.setAttribute("tabindex", "-1");
                try { f.focus({ preventScroll: false }); } catch (e) { f.focus(); }
            }
        }
        catch (e) { Zotero.debug("[Weavero] refs multi apply err: " + (e instanceof Error ? e.message : "?")); }
    }

    /** A click on `row` (not on its buttons nor a link): Zotero's click, Shift and Ctrl (Cmd). True
     *  when the row is one of a multi-selectable list (handled). */
    _wvRmClick(row: Element, e: MouseEvent): boolean {
        const list = row.parentElement;
        if (!list || list.getAttribute("aria-multiselectable") !== "true") return false;
        const rows = this._wvRmRows(list);
        const i = rows.indexOf(row);
        if (i < 0) return false;
        // macOS: Ctrl+click is the context click -- its contextmenu opens the menu (_wvRmContext);
        // the click changes nothing (a toggle there would also open the menu).
        let mac = false;
        try { mac = !!(Zotero as unknown as { isMac?: boolean }).isMac; } catch (er) {}
        if (mac && e.ctrlKey && !e.metaKey) return true;
        // The platform's accelerator toggles: Cmd on macOS, Ctrl elsewhere.
        const toggle = wvAccel(e);
        const st = wvRsClick(this._wvRmState(list, rows), i, rows.length, !!e.shiftKey, toggle);
        this._wvRmApply(list, rows, st, true);
        return true;
    }

    /** `row` selected alone (a plain click, a right-click outside the selection, Enter on a row
     *  not selected). */
    _wvRmSelectOne(row: Element): boolean {
        const list = row.parentElement;
        if (!list || list.getAttribute("aria-multiselectable") !== "true") return false;
        const rows = this._wvRmRows(list);
        const i = rows.indexOf(row);
        if (i < 0) return false;
        this._wvRmApply(list, rows, wvRsClick(wvRsEmpty(), i, rows.length, false, false), true);
        return true;
    }

    /** A key on a focused row of a multi-selectable list (list-filter.ts _wvLfListKeys asks first).
     *  True: handled here. Up from the first row is not (the filter line's own move). */
    _wvRmKey(e: KeyboardEvent, row: Element, list: Element): boolean {
        try {
            if (list.getAttribute("aria-multiselectable") !== "true" || e.altKey) return false;
            const rows = this._wvRmRows(list);
            const mod = wvAccel(e);
            const at = this._wvRmState(list, rows);
            if (at.focus < 0) at.focus = rows.indexOf(row);
            if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                if (!row.hasAttribute("data-wv-refs-sel")) this._wvRmSelectOne(row);
                // One paper you lack, alone: its web page, as its double-click (citehead140 part 2).
                const sel = this._wvRmSelected(list);
                const one = sel.length === 1 ? rowInfo.get(sel[0]) : null;
                if (one && !one.ids.length) {
                    const W = winOf(row);
                    (sel[0].querySelector(".wv-refs-sec-text") || sel[0]).dispatchEvent(new W.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2 }));
                    return true;
                }
                void this._wvRmOpen(list, e);
                return true;
            }
            let key: "up" | "down" | "space" | "all" | null = null;
            if (e.key === "ArrowDown") key = "down";
            else if (e.key === "ArrowUp") key = "up";
            else if (e.key === " ") key = "space";
            else if ((e.key === "a" || e.key === "A") && mod && !e.shiftKey) key = "all";
            if (!key) return false;
            const st = wvRsKey(at, key, rows.length, !!e.shiftKey, mod);
            if (!st) return false;
            e.preventDefault();
            e.stopPropagation();
            this._wvRmApply(list, rows, st, true);
            return true;
        }
        catch (er) { return false; }
    }

    /** A right-click on `row`: on a selected row of a selection of several, the menu for several
     *  (true); otherwise false -- the caller selects the row alone and opens its own menu. Decided
     *  here, at once, from what the rows stand for (some row you have, or a reference you do not
     *  have that writes an identifier): the caller has suppressed the row's own menu once this says
     *  true, so the menu for several must have an entry. */
    _wvRmContext(row: Element, e: { screenX: number; screenY: number }): boolean {
        try {
            const list = row.parentElement;
            if (!list || list.getAttribute("aria-multiselectable") !== "true") return false;
            if (!row.hasAttribute("data-wv-refs-sel")) return false;
            const sel = this._wvRmSelected(list);
            if (sel.length < 2) return false;
            if (!this._wvRmApplies(sel)) return false;
            void this._wvRmMenu(list, sel, [e.screenX, e.screenY]);
            return true;
        }
        catch (er) { return false; }
    }

    /** Some entry of the menu for several applies to `rows`: one of them is in your libraries (Show
     *  in Library at least), or is a reference you do not have that writes an identifier (Add). */
    _wvRmApplies(rows: Element[]): boolean {
        return rows.some((r) => {
            const info = rowInfo.get(r);
            return !!info && (info.ids.length > 0 || !!addKey(info));
        });
    }

    /** The items the selected rows stand for that you have, once each, in order: each row's copy in
     *  `libraryID` when given and it has one there, else its best copy. Loaded together. */
    async _wvRmItems(rows: Element[], libraryID?: number): Promise<RmItem[]> {
        const P = this as unknown as RmHost;
        const want: number[] = [];
        const seen = new Set<number>();
        for (const r of rows) {
            const info = rowInfo.get(r);
            if (!info || !info.ids.length) continue;
            let id = info.ids[0];
            if (libraryID != null) {
                for (const c of info.ids) {
                    let lib = -1;
                    try { const it = Zotero.Items.get(c) as unknown as { libraryID?: number } | false; lib = it ? Number(it.libraryID) : -1; } catch (e) {}
                    if (lib === libraryID) { id = c; break; }
                }
            }
            if (!id || seen.has(id)) continue;
            seen.add(id);
            want.push(id);
        }
        const got = await Promise.all(want.map(async (id) => { try { return await P._wvRefsItemLoad(id); } catch (e) { return null; } }));
        return got.filter((it): it is RmItem => !!it && !it.deleted);
    }

    /** Show in Library's items: Zotero selects items of ONE library only (collectionTree.jsx
     *  selectItems: "Can't select items in multiple libraries" selects nothing), so the library the
     *  pane shows when some row has a copy there, else the library holding most of the rows' copies
     *  (the first row's on a tie); each row's copy in it, the rows with none there left out. */
    _wvRmShowLibrary(items: RmItem[], current: number | null): { libraryID: number; ids: number[] } | null {
        if (!items.length) return null;
        const count = new Map<number, number>();
        for (const it of items) count.set(it.libraryID, (count.get(it.libraryID) || 0) + 1);
        let lib = items[0].libraryID;
        if (current != null && count.has(current)) lib = current;
        else for (const [l, n] of count) if (n > (count.get(lib) || 0)) lib = l;
        return { libraryID: lib, ids: items.filter((it) => it.libraryID === lib).map((it) => it.id) };
    }

    /** The ZoteroPane of `row`'s window, else of the main window it belongs to (open-where.ts
     *  _wvOpenActWin) -- never the focused one. */
    _wvRmPane(row: Element): RmPane | null {
        let win = winOf(row) as { ZoteroPane?: RmPane } | null;
        if (!win || !win.ZoteroPane || typeof win.ZoteroPane.viewItems !== "function") {
            const P = this as unknown as RmHost;
            try { win = P._wvOpenActWin ? P._wvOpenActWin(win) as { ZoteroPane?: RmPane } : null; } catch (er) { win = null; }
        }
        return win && win.ZoteroPane ? win.ZoteroPane : null;
    }

    /** Enter: the selection opened as the items list opens its selection (onItemTreeActivate's
     *  keyboard branch): one viewItems with every item you have, under OPEN_MAX of them. The
     *  number of items handed to Zotero (0: nothing opened). */
    async _wvRmOpen(list: Element, e: Event): Promise<number> {
        const rows = this._wvRmSelected(list);
        const items = await this._wvRmItems(rows);
        if (!items.length || items.length >= OPEN_MAX) return 0;
        const zp = rows.length ? this._wvRmPane(rows[0]) : null;
        if (!zp || typeof zp.viewItems !== "function") return 0;
        await zp.viewItems(items, e);
        return items.length;
    }

    /** Zotero's ViewItem "usable" attachment of `it` (locateMenu.js _getFirstUsableItem): itself
     *  when it is an attachment, else the first of its best attachments the reader opens, not a
     *  linked URL. */
    async _wvRmUsable(it: RmItem): Promise<RmItem | null> {
        try {
            let linkedURL = 3;
            try { const m = (Zotero as unknown as { Attachments: { LINK_MODE_LINKED_URL: number } }).Attachments.LINK_MODE_LINKED_URL; if (typeof m === "number") linkedURL = m; } catch (e) {}
            const atts = it.isAttachment() ? [it] : it.getBestAttachments ? await it.getBestAttachments() : [];
            for (const a of atts || []) if (a && a.attachmentReaderType && a.attachmentLinkMode !== linkedURL) return a;
        }
        catch (e) {}
        return null;
    }

    /** The menu for several selected rows, at the screen point `at` (above). Built whole before it
     *  opens (src-ts-core.md, "A XUL MENU IS SIZED BY ITS FIRST LAYOUT"). False: nothing applies. */
    async _wvRmMenu(list: Element, rows: Element[], at: number[]): Promise<boolean> {
        const P = this as unknown as RmHost;
        try {
            const doc = list.ownerDocument as Document & { createXULElement(n: string): Element };
            const win = doc.defaultView;
            if (!win) return false;
            const zp = this._wvRmPane(rows[0]);
            let current: number | null = null;
            try {
                // The plural, as pane.ts _wvSelectedLibraryID: the singular throws on Zotero 10 and 11 with several
                // collections selected (2026-12-22; guard refs-multi.spec.js).
                const zs = zp as (RmPane & { getSelectedLibraryIDs?(): number[] }) | null;
                const ids = zs && typeof zs.getSelectedLibraryIDs === "function" ? zs.getSelectedLibraryIDs() : null;
                if (ids && ids.length) current = ids[0];
            } catch (e) { current = null; }
            // Loaded together (a long selection's menu opens at once): the best copies, and the
            // copies in the library the pane shows for Show in Library.
            const [items, here] = await Promise.all([this._wvRmItems(rows), current != null ? this._wvRmItems(rows, current) : Promise.resolve([] as RmItem[])]);
            const usable = (await Promise.all(items.map((it) => this._wvRmUsable(it)))).filter((u): u is RmItem => !!u);
            const show = this._wvRmShowLibrary(current != null ? here : items, current);
            // The references you do not have: those that write an identifier are added, the others
            // counted as skipped (add-missing.ts _wvAmAddMany).
            const missing = rows.map((r) => rowInfo.get(r)).filter((x): x is WvRmInfo => !!x && x.kind === "ref" && !x.ids.length && !!x.add);
            const addable = new Set<string>();
            for (const m of missing) { const k = addKey(m); if (k) addable.add(k); }
            if (!usable.length && !items.length && !addable.size) return false;
            const old = doc.getElementById(MENU_ID) as (Element & { hidePopup?(): void }) | null;
            if (old) { try { if (old.hidePopup) old.hidePopup(); } catch (e) {} old.remove(); }
            const pop = doc.createXULElement("menupopup");
            pop.id = MENU_ID;
            pop.setAttribute("data-wv-tag", P._wvWireTag());
            pop.setAttribute("data-wv-rm-count", String(rows.length));
            wvPopupHost(doc).appendChild(pop);
            pop.addEventListener("popuphidden", (ev: Event) => { if (ev.target === pop) { try { pop.remove(); } catch (e) {} } });
            const groups: Array<() => void> = [];
            // Open PDFs in New Tab / in New Window: Zotero's two entries, the default place first
            // (locateMenu.js ViewItem). Zotero's external viewer setting is honoured as there: the
            // default entry reads "Open PDFs" (openIn "external": no place) when the one type opens
            // in another program (fileHandler.<type>), and the other place is shown only when some selected
            // file opens in Zotero's reader (canHandleItem's "alternateWindowBehavior" rule, any
            // item: _addViewOptions).
            if (usable.length && zp) groups.push(() => {
                const types = new Set(usable.map((u) => String(u.attachmentReaderType || "")));
                const type = types.size === 1 ? Array.from(types)[0] : "mixed";
                const external = opensExternally(type);
                const anyInReader = usable.some((u) => !opensExternally(String(u.attachmentReaderType || "")));
                let inWindow = false;
                try { inWindow = !!Zotero.Prefs.get("openReaderInNewWindow"); } catch (e) {}
                for (const alt of [false, true]) {
                    if (alt && !anyInReader) continue;
                    const where = external && !alt ? "external" : (alt ? !inWindow : inWindow) ? "window" : "tab";
                    const iconClass = type === "pdf" ? "zotero-menuitem-attachments-pdf" : type === "epub" ? "zotero-menuitem-attachments-epub"
                        : type === "snapshot" ? "zotero-menuitem-attachments-snapshot" : where === "window" ? "zotero-menuitem-new-window" : "zotero-menuitem-new-tab";
                    const mi = wvMenuItem(doc, {
                        iconClass,
                        attrs: { "data-wv-rm-act": where },
                        onCommand: () => zp.viewItems ? zp.viewItems(usable, null, { noLocateOnMissing: false, forceAlternateWindowBehavior: alt }) : null,
                    }, pop);
                    wvZoteroLabel(mi, wvStr("item-menu-viewAttachment", { attachmentType: type, numAttachments: usable.length, openIn: where }, "label"));
                }
            });
            // Show in Library: the items selected in the items list (ZoteroPane.selectItems), in one
            // library (_wvRmShowLibrary).
            if (show && show.ids.length && zp) groups.push(() => {
                const ids = show.ids;
                const mi = wvMenuItem(doc, {
                    iconClass: "zotero-menuitem-show-in-library",
                    attrs: { "data-wv-rm-act": "library", "data-wv-rm-lib": String(show.libraryID) },
                    onCommand: () => zp.selectItems ? zp.selectItems(ids) : null,
                }, pop);
                wvZoteroLabel(mi, wvZoteroText("general-show-in-library"));
            });
            // Copy As: the items list's submenu, for these items.
            if (items.length && typeof P._wvBuildCopyAsSubmenu === "function") groups.push(() => {
                const menu = doc.createXULElement("menu");
                menu.setAttribute("data-wv-rm-act", "copy-as");
                menu.setAttribute("label", wvStr("weavero-menu-copy-as", null, "label"));
                const icon = P._menuItemIconURL;
                if (icon) { menu.classList.add("menu-iconic"); wvMenuImage(menu, icon); }
                const sub = doc.createXULElement("menupopup");
                menu.appendChild(sub);
                sub.addEventListener("popupshowing", (ev: Event) => {
                    if (ev.target !== sub) return;
                    while (sub.firstChild) sub.firstChild.remove();
                    const lp = live();
                    if (lp && lp._wvBuildCopyAsSubmenu) lp._wvBuildCopyAsSubmenu(doc, sub, () => items);
                });
                pop.appendChild(menu);
            });
            // Add N to “<target>”: the references in none of your libraries that write an identifier.
            if (addable.size && typeof P._wvAmAddMany === "function" && P._wvAmTarget && P._wvAmTargetName) groups.push(() => {
                const target = P._wvAmTargetName!(P._wvAmTarget!(win));
                const image = P._wvAmEntryImage ? P._wvAmEntryImage(win) : "";
                const parts = missing.map((m) => ({ ids: m.add ? m.add.ids : null, hint: m.add ? m.add.hint : "" }));
                wvMenuItem(doc, {
                    label: wvStr("weavero-addmiss-entry-many", { count: addable.size, target }, "label"),
                    image: image || undefined,
                    attrs: { "data-wv-am": "add-many", "data-wv-rm-act": "add" },
                    onCommand: () => { const lp = live(); return lp && lp._wvAmAddMany ? lp._wvAmAddMany(win, parts) : null; },
                }, pop);
            });
            groups.forEach((g, i) => { if (i) wvMenuSeparator(doc, pop); g(); });
            (pop as Element & { openPopupAtScreen(x: number, y: number, ctx: boolean): void }).openPopupAtScreen(at[0], at[1], true);
            return true;
        }
        catch (e) {
            Zotero.debug("[Weavero] refs multi menu err: " + (e instanceof Error ? e.message : "?"));
            return false;
        }
    }
}

const _rmDescriptors = Object.getOwnPropertyDescriptors(RefsMultiMixin.prototype);
delete (_rmDescriptors as { constructor?: unknown }).constructor;
export const refsMultiMethods = _rmDescriptors;
