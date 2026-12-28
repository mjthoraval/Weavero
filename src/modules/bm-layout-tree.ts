// Module: bm-layout-tree -- bookmarks layout "In the Collection Tree" (plan section B.3; APPROVED
// block, MJT 2026-12-05). ROUGH PROTOTYPE (plan D step 1): a "Bookmarks" heading row at the TOP of
// Zotero's collection tree, the bookmarks as rows of the tree under it (Zotero's own row look,
// twisties and indent), a separator row after them; no Bookmarks button (dropdownButton false: its
// menus and drag source stay, bookmarks.ts).
//
// How (spike T0, done on paper 2026-12-05 -- no Zotero run on that machine): the rows are Zotero
// "header" rows (Zotero.CollectionTreeRow type "header", ref.libraryID -1), as Zotero's own Group
// Libraries line and Weavero's search folders (search-folders.ts) and group line (group-fold.ts),
// spliced into the tree's `_rows` and mapped by `_refreshRowMap`. Header rows are never
// selectable (collectionTree.jsx isSelectable; virtualized-table.jsx `_onSelection` returns for
// them), so a click on one never moves Zotero's selection: a press and a release on the tree's
// element act on it. A drop onto them is refused (the class layer on onDragOver / onDrop).
//
// - The block: rows marked with the own property `_wvBmt` ({ kind, bmId, kids }), ids "WVBMT:*",
//   always first in the tree; put back after every rebuild of the rows (Zotero's refresh assigns
//   a new `_rows`, then calls `_refreshRowMap`: the class layer "bmltree" splices it in there).
//   Never while the tree is filtered (Zotero's collection search): the block goes and comes back
//   when the filter is cleared.
// - Per tree (each library view's): layers on its own isContainerEmpty / toggleOpenState /
//   renderItem (arrow fields: each tree's own; its React props re-rendered when they differ, as
//   group-fold.ts _wvGfSyncProps does) and keyed listeners on its element.
// - State: the heading folded or not per window, `by.tree` = { closed?: true }; the open folders
//   are the shared ones (`_wvBmpState(win).open`), so a switch of layout keeps them.
//
// STUBS (plan D step 1): drag to reorder, a drop on the heading or a folder (refused), Zotero's
// collection search filtering the bookmark rows (the block is hidden while filtering), the
// collections funnel's Bookmarks chip, the "shown" mark, keyboard Enter, the hover card.
//
// Guard: test/bm-layout-tree.spec.js, test/bookmarks-layouts.spec.js (the contract).

import type { WvBmHost, WvBmLayout, WvBmLayoutState, WvBmWin } from "./bm-layouts";
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLinkClassRules } from "../lib/links";
import { winOf, wvSetBoolAttr } from "../lib/dom";
import { wvMenuItem } from "../lib/menu";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvRibbonEl } from "./constants";

/** One row of Zotero's collection tree, as this layout reads it. */
interface WvCtRow {
    id: string;
    level: number;
    isOpen?: boolean;
    _wvBmt?: WvBmtMark;
}

declare const Zotero: {
    debug(s: string): void;
    isMac: boolean;
    CollectionTreeRow: new (view: unknown, type: string, ref: unknown, level?: number) => WvCtRow;
};

/** What a row of the block is. */
interface WvBmtMark {
    kind: "head" | "folder" | "bm" | "hint" | "sep";
    bmId?: string;
    /** A folder with something in it (a twisty). */
    kids?: boolean;
}

type WvFn = (...args: unknown[]) => unknown;

interface WvSel { selected?: Set<number>; focused: number; pivot: number }

/** A CollectionTree (collectionTree.jsx), as this layout reads it. */
interface WvCv {
    id?: string;
    domEl?: Element | null;
    _rows: WvCtRow[];
    selection?: WvSel;
    tree?: { props?: Record<string, unknown>; invalidate(): void; invalidateRow?(i: number): void } | null;
    getRow(i: number): WvCtRow | undefined;
    _refreshRowMap(): void;
    _isFilterEmpty?(): boolean;
    forceUpdate?(cb?: () => void): void;
    renderItem: WvFn;
    isContainerEmpty: WvFn;
    toggleOpenState: WvFn;
}

/** A bookmark or folder of the store (bookmarks.ts). */
interface WvBmNode { id: string; type: string; name?: string; label?: string; children?: WvBmNode[] }

type WvBmtWin = WvBmWin & { require?(m: string): { prototype?: object } | undefined };

/** The plugin, as this layout calls it (bookmarks.ts, bookmarks-pane.ts, group-fold.ts). */
type WvBmtHost = WvBmHost & {
    _bmDoc?: unknown;
    _bmListView(fs: { text: string; searchOpen: boolean; chips: null }): { kind: string; nodes: WvBmNode[] };
    _wvBmpState(win: WvBmWin): { open: string[] };
    _wvBmpSetFolderOpen(win: WvBmWin, id: string, open?: boolean): void;
    _bmLocate(id: string): { entry?: WvBmNode } | null;
    _bmTargetMissing(bm: WvBmNode): boolean;
    _bmShownLabel(bm: WvBmNode): string | null;
    _bmRowParts(doc: Document, win: WvBmWin, bm: WvBmNode): { icon: Element; label: Element; labelText: string; missing: boolean; badge: Element | null };
    _bmFolderParts(doc: Document, bm: WvBmNode): { icon: Element; label: Element };
    _bmActivateBookmark(bm: WvBmNode, event: unknown, win: WvBmWin): unknown;
    _bmFlashMissingRow(row: Element, cls?: string): void;
    _bmFolderContextMenu(win: WvBmWin, bm: WvBmNode, x: number, y: number): void;
    _bmRowContextMenu(win: WvBmWin, bm: WvBmNode, x: number, y: number): unknown;
    _bmIsDark(win: WvBmWin): boolean;
    _wvReaderBmSortMode(section: string): string;
    _wvReaderBmSortDir(section: string): string;
    _bmApplyLibrarySort(win: WvBmWin, field?: string, dir?: "asc" | "desc"): void;
    _wvGfIsPaneTree(cv: unknown): boolean;
    _wvGfTreesOf(win: WvBmWin): unknown[];
};

const wvBmtLive = (): WvBmtHost | null => wvLivePlugin() as WvBmtHost | null;

const BMT_LAYER = "bmltree";
const BMT_ID = "WVBMT:";
const BMT_ATTR = "data-wv-bm-layout";
/** The menu bookmarks.ts's _bmEmptyContextMenu opens (its BM_ROW_MENU_ID). */
const BMT_ROW_MENU_ID = "wv-bm-row-menu";
const BMT_CLASS_MEMBERS = ["_refreshRowMap", "onDragOver", "onDrop"];
const BMT_TREE_MEMBERS = ["isContainerEmpty", "toggleOpenState", "renderItem"];
const BMT_KEYS = ["bmltree:down", "bmltree:up", "bmltree:aux", "bmltree:ctx"];
const BMT_MENU_KEY = "lazy:bmltree:headmenu";

/** Per tree: the block's signature (what it shows) and the press in progress. */
interface WvBmtTreeSt { sig: string; press: { i: number; t: number } | null }
const WV_BMT: WeakMap<object, WvBmtTreeSt> = new WeakMap();
/** Inside this layout's own splice: the class layer adds nothing then. */
let bmtBusy = 0;

function bmtSt(cv: WvCv): WvBmtTreeSt {
    let st = WV_BMT.get(cv);
    if (!st) { st = { sig: "", press: null }; WV_BMT.set(cv, st); }
    return st;
}

/** Is `row` (a collection-tree row) one of this layout's block? Its rows are Zotero "header" rows, so
 *  Weavero's other handlers of header rows let them through (pane.ts's collections-tree gestures). */
export function wvBmtIsBlockRow(row: unknown): boolean {
    try { return !!(row && (row as WvCtRow)._wvBmt); } catch (e) { return false; }
}

function bmtMarkAt(cv: WvCv, i: number): WvBmtMark | null {
    try { const r = cv.getRow(i); return (r && r._wvBmt) || null; } catch (e) { return null; }
}

/** The rows of the block at the top of `cv`'s rows. */
function bmtBlockLen(cv: WvCv): number {
    const rows = cv && Array.isArray(cv._rows) ? cv._rows : [];
    let n = 0;
    while (n < rows.length && rows[n] && rows[n]._wvBmt) n++;
    return n;
}

/** The row index under an event's target (the row ids are `<tree id>-row-<index>`). */
function bmtRowAt(cv: WvCv, target: EventTarget | null): number {
    try {
        const el = target as Element | null;
        const row = el && el.closest ? el.closest(".row") : null;
        const pre = String(cv.id) + "-row-";
        const id = row ? String(row.id || "") : "";
        if (!id.startsWith(pre)) return -1;
        const i = parseInt(id.slice(pre.length), 10);
        return isNaN(i) ? -1 : i;
    } catch (e) { return -1; }
}

function bmtClosed(p: WvBmtHost, win: WvBmWin): boolean {
    try { return p._wvBmpLayoutState(win, "tree").closed === true; } catch (e) { return false; }
}

/** Does `cv` show the block now? The tree layout shown, a library view's tree whose column is on
 *  it, the store loaded (no bare heading before it), and no filter in the tree. */
function bmtWanted(p: WvBmtHost, cv: WvCv): boolean {
    try {
        if (!p._bmDoc || !p._wvBmLayoutOn() || p._wvBmLayout().id !== "tree") return false;
        if (!p._wvGfIsPaneTree(cv) || !cv.domEl) return false;
        const col = cv.domEl.closest("[id^='zotero-collections-pane']");
        if (!col || col.getAttribute(BMT_ATTR) !== "tree") return false;
        // The Feeds view (TRIAL, feeds tab; merge of lefttabs): the feeds alone in the tree.
        if (col.getAttribute("data-wv-bmp-mode") === "feeds") return false;
        if (typeof cv._isFilterEmpty === "function" && !cv._isFilterEmpty()) return false;
        return true;
    } catch (e) { return false; }
}

function bmtRow(cv: WvCv, type: string, id: string, label: string, level: number, mark: WvBmtMark): WvCtRow {
    const ref = type === "separator" ? false : { id, libraryID: -1, label, name: label };
    const row = new Zotero.CollectionTreeRow(cv, type, ref, level);
    Object.defineProperty(row, "id", { value: id, configurable: true });
    row._wvBmt = mark;
    return row;
}

/** The block for `cv` in `win`: the heading, (open) the bookmarks in the dropdown's display order
 *  with the open folders' contents, or the empty text; the separator. */
function bmtBuild(p: WvBmtHost, win: WvBmWin, cv: WvCv): WvCtRow[] {
    const closed = bmtClosed(p, win);
    const head = bmtRow(cv, "header", BMT_ID + "head", wvStr("weavero-bm-title"), 0, { kind: "head", kids: true });
    head.isOpen = !closed;
    const out: WvCtRow[] = [head];
    if (!closed) {
        let nodes: WvBmNode[] = [];
        try { nodes = p._bmListView({ text: "", searchOpen: false, chips: null }).nodes || []; } catch (e) {}
        if (!nodes.length) {
            out.push(bmtRow(cv, "header", BMT_ID + "hint", wvStr("weavero-lt-bm-empty"), 1, { kind: "hint" }));
        }
        else {
            const open = new Set(p._wvBmpState(win).open);
            const walk = (arr: WvBmNode[], level: number) => {
                for (const bm of arr || []) {
                    if (!bm || !bm.id) continue;
                    if (bm.type === "folder") {
                        const kids = !!(bm.children && bm.children.length);
                        const name = bm.name || wvStr("weavero-bm-folder-unnamed");
                        const r = bmtRow(cv, "header", BMT_ID + bm.id, name, level, { kind: "folder", bmId: bm.id, kids });
                        r.isOpen = kids && open.has(bm.id);
                        out.push(r);
                        if (r.isOpen) walk(bm.children || [], level + 1);
                    }
                    else {
                        out.push(bmtRow(cv, "header", BMT_ID + bm.id, p._bmShownLabel(bm) || String(bm.label || ""), level, { kind: "bm", bmId: bm.id }));
                    }
                }
            };
            walk(nodes, 1);
        }
    }
    out.push(bmtRow(cv, "separator", BMT_ID + "sep", "", 0, { kind: "sep" }));
    return out;
}

/** What the block draws: its rows, the theme, the sort (an icon or a label change goes through
 *  the row redraw, see bmtSync). */
function bmtSig(p: WvBmtHost, win: WvBmWin, rows: WvCtRow[]): string {
    let extra = "";
    try { extra = (p._bmIsDark(win) ? "d" : "l") + "|" + p._wvReaderBmSortMode("library") + p._wvReaderBmSortDir("library"); } catch (e) {}
    const names = rows.map((r) => {
        let name = "";
        try { name = String((r as WvCtRow & { getName?(): string }).getName ? (r as WvCtRow & { getName(): string }).getName() : ""); } catch (e) {}
        return r.id + "/" + r.level + "/" + (r.isOpen ? 1 : 0) + "/" + name;
    });
    return names.join("|") + "|" + extra;
}

/** Zotero's selection moved with the rows: every index at or after `from` by `delta` (the block's
 *  rows are never selected, so the selected rows all sit after it). */
function bmtShiftSel(cv: WvCv, from: number, delta: number) {
    const sel = cv.selection;
    if (!sel || !delta) return;
    try {
        if (sel.selected && typeof sel.selected.clear === "function") {
            const now = Array.from(sel.selected).map((i) => i >= from ? i + delta : i).filter((i) => i >= 0);
            sel.selected.clear();
            for (const i of now) sel.selected.add(i);
        }
        if (typeof sel.focused === "number" && sel.focused >= from) sel.focused = Math.max(0, sel.focused + delta);
        if (typeof sel.pivot === "number" && sel.pivot >= from) sel.pivot = Math.max(0, sel.pivot + delta);
    } catch (e) { Zotero.debug("[Weavero] bookmarks tree: selection err: " + wvTabSessionErrText(e)); }
}

/** The block's first `oldLen` rows replaced by `rows`, the selection kept on its rows. */
function bmtSplice(cv: WvCv, oldLen: number, rows: WvCtRow[]) {
    bmtBusy++;
    try {
        cv._rows.splice(0, oldLen, ...rows);
        bmtShiftSel(cv, oldLen, rows.length - oldLen);
        cv._refreshRowMap();
        if (cv.tree) cv.tree.invalidate();
    }
    catch (e) { Zotero.debug("[Weavero] bookmarks tree: splice err: " + wvTabSessionErrText(e)); }
    finally { bmtBusy--; }
}

/** The tree's React props re-rendered when they are not its members (the layers are on the
 *  members; the table calls the props), then its rows redrawn. */
function bmtSyncProps(cv: WvCv) {
    try {
        const props = cv.tree && cv.tree.props;
        if (!props || typeof cv.forceUpdate !== "function") return;
        if (props.renderItem === cv.renderItem && props.isContainerEmpty === cv.isContainerEmpty
            && props.onToggleOpenState === cv.toggleOpenState) return;
        cv.forceUpdate(() => { try { if (cv.tree) cv.tree.invalidate(); } catch (e) {} });
    } catch (e) { Zotero.debug("[Weavero] bookmarks tree: props err: " + wvTabSessionErrText(e)); }
}

/** `cv`'s block to the window's state now. */
function bmtSync(p: WvBmtHost, cv: WvCv) {
    try {
        const n = bmtBlockLen(cv);
        if (!bmtWanted(p, cv)) {
            if (n) bmtSplice(cv, n, []);
            return;
        }
        bmtWireTree(p, cv);
        const win = winOf(cv.domEl) as WvBmWin;
        const rows = bmtBuild(p, win, cv);
        const sig = bmtSig(p, win, rows);
        const st = bmtSt(cv);
        if (n && st.sig === sig) {
            // Same rows: their drawing again (a bookmark's target gone or back, an icon).
            if (cv.tree && typeof cv.tree.invalidateRow === "function") for (let i = 0; i < n; i++) cv.tree.invalidateRow(i);
            return;
        }
        st.sig = sig;
        bmtSplice(cv, n, rows);
    } catch (e) { Zotero.debug("[Weavero] bookmarks tree: sync err: " + wvTabSessionErrText(e)); }
}

/** The heading or a folder opened / closed: the window's state, which redraws (render -> refresh). */
function bmtToggle(cv: WvCv, i: number) {
    const p = wvBmtLive();
    const m = bmtMarkAt(cv, i);
    if (!p || !m) return;
    const win = winOf(cv.domEl) as WvBmWin;
    if (!win) return;
    if (m.kind === "head") {
        const st: WvBmLayoutState = bmtClosed(p, win) ? {} : { closed: true };
        p._wvBmpSetLayoutState(win, "tree", st);
    }
    else if (m.kind === "folder" && m.bmId && m.kids) p._wvBmpSetFolderOpen(win, m.bmId);
}

/** A bookmark row clicked: opened where the gesture says (bookmarks.ts _bmActivateBookmark, as
 *  the shared list's rows), a missing target flashed. */
function bmtActivate(p: WvBmtHost, cv: WvCv, i: number, e: MouseEvent) {
    const m = bmtMarkAt(cv, i);
    if (!m || m.kind !== "bm" || !m.bmId) return;
    const win = winOf(cv.domEl) as WvBmWin;
    const loc = p._bmLocate(m.bmId);
    const bm = loc && loc.entry;
    if (!win || !bm) return;
    if (p._bmTargetMissing(bm)) {
        const row = (e.target as Element | null)?.closest?.(".row");
        if (row) p._bmFlashMissingRow(row, "wv-bml-tree-flash");
        return;
    }
    try { p._wvReaderHideBmHoverCard(win.document); } catch (err) {}
    Promise.resolve(p._bmActivateBookmark(bm, e, win)).catch((err) => Zotero.debug("[Weavero] bookmarks tree: open err: " + wvTabSessionErrText(err)));
}

/** The heading's menu: the dropdown's empty-area menu (Add Bookmark, New Folder), then the sort
 *  (the dropdown's Sort entries, radio), added while that menu shows. */
function bmtHeadMenu(p: WvBmtHost, win: WvBmWin, x: number, y: number) {
    const doc = win.document;
    const at = Date.now();
    wvListen(doc, BMT_MENU_KEY, "popupshowing", (ev: Event) => {
        try {
            const menu = ev.target as Element | null;
            // popupshowing bubbles: the Add Bookmark submenu's is not ours.
            if (!menu || menu.id !== BMT_ROW_MENU_ID) return;
            wvUnlisten(doc, BMT_MENU_KEY);
            const q = wvBmtLive();
            if (!q || Date.now() - at > 2000) return;
            bmtSortEntries(q, win, menu);
        } catch (err) {}
    }, true, p._wvWireTag());
    p._bmEmptyContextMenu(win, x, y);
}

function bmtSortEntries(p: WvBmtHost, win: WvBmWin, menu: Element) {
    const doc = win.document as Document & { createXULElement(tag: string): Element };
    const field = p._wvReaderBmSortMode("library");
    const dir = p._wvReaderBmSortDir("library");
    const manual = field === "manual";
    menu.appendChild(doc.createXULElement("menuseparator"));
    const add = (id: string, checked: boolean, disabled: boolean, fn: () => void) => {
        const mi = wvMenuItem(doc, { l10n: { id }, attrs: { type: "radio" }, onCommand: fn }, menu);
        wvSetBoolAttr(mi, "checked", checked);
        wvSetBoolAttr(mi, "disabled", disabled);
    };
    const apply = (f?: string, d?: "asc" | "desc") => { const q = wvBmtLive(); if (q) q._bmApplyLibrarySort(win, f, d); };
    add("weavero-menu-bm-sort-manual", manual, false, () => apply("manual"));
    add("weavero-menu-bm-sort-name", field === "alpha", false, () => apply("alpha"));
    add("weavero-menu-bm-sort-date", field === "date", false, () => apply("date"));
    menu.appendChild(doc.createXULElement("menuseparator"));
    add("weavero-menu-bm-sort-ascending", !manual && dir === "asc", manual, () => apply(undefined, "asc"));
    add("weavero-menu-bm-sort-descending", !manual && dir === "desc", manual, () => apply(undefined, "desc"));
}

/** The heading's ribbon (the Bookmarks button's), in the row's icon slot. */
function bmtRibbon(doc: Document): Element {
    // Weavero's ribbon, its bottom half amber (constants.ts wvRibbonEl).
    return wvRibbonEl(doc, { width: 16, height: 16, class: "wv-bml-tree-ribbon" });
}

/** A row Zotero's renderItem drew: a row of the block gets its marks, icon and text; any other
 *  loses this layout's marks (the table reuses its row elements). */
function bmtDecorate(cv: WvCv, index: number, div: Element | null) {
    if (!div || typeof div.getAttribute !== "function") return;
    const m = bmtMarkAt(cv, index);
    if (!m) {
        if (div.hasAttribute("data-wv-bmt")) { div.removeAttribute("data-wv-bmt"); div.removeAttribute("data-wv-bm-id"); }
        return;
    }
    const p = wvBmtLive();
    if (!p) return;
    div.setAttribute("data-wv-bmt", m.kind);
    if (m.bmId) div.setAttribute("data-wv-bm-id", m.bmId);
    else div.removeAttribute("data-wv-bm-id");
    div.classList.add("wv-bml-tree-row", "wv-bml-tree-" + m.kind);
    if (m.kind === "sep" || m.kind === "hint") return;
    const doc = div.ownerDocument;
    const win = winOf(div) as WvBmWin;
    const oldIcon = div.querySelector(".cell-icon");
    const text = div.querySelector(".cell-text");
    let icon: Element | null = null;
    if (m.kind === "head") icon = bmtRibbon(doc);
    else if (m.bmId) {
        const loc = p._bmLocate(m.bmId);
        const bm = loc && loc.entry;
        if (!bm) return;
        if (m.kind === "folder") {
            const parts = p._bmFolderParts(doc, bm);
            icon = parts.icon;
            if (text) text.setAttribute("title", parts.label.getAttribute("title") || "");
        }
        else {
            const parts = p._bmRowParts(doc, win, bm);
            icon = parts.icon;
            if (text) {
                text.textContent = parts.labelText;
                // The link colour of a URL bookmark (the label's classes, but its own).
                for (const c of Array.from(parts.label.classList)) if (c && c !== "wv-bm-label") text.classList.add(c);
                const sub = parts.label.querySelector(".wv-bm-sublabel");
                if (sub) text.appendChild(sub);
                text.setAttribute("title", parts.label.getAttribute("title") || parts.labelText);
            }
            if (parts.missing) {
                div.classList.add("wv-bml-tree-missing");
                const cell = div.querySelector(".cell");
                if (cell && parts.badge) cell.appendChild(parts.badge);
            }
        }
    }
    if (icon && oldIcon) {
        icon.classList.add("cell-icon");
        oldIcon.replaceWith(icon);
    }
}

/** The window's CollectionTree class: the block back after every rebuild of the rows, no drop
 *  onto it. */
function bmtWrapClass(win: WvBmtWin, tag: string) {
    try {
        if (!win || win.closed || typeof win.require !== "function") return;
        const CT = win.require("zotero/collectionTree");
        const proto = CT && CT.prototype;
        if (!proto || typeof (proto as { _refreshRowMap?: unknown })._refreshRowMap !== "function") return;
        // Zotero's refresh assigns a new `_rows` and calls this: the block goes in first, so the
        // row map, the custom row heights (the separator) and the other layers see it.
        wvWrap(proto, "_refreshRowMap", BMT_LAYER, tag, (orig: WvFn) => function (this: WvCv) {
            try {
                const p = wvBmtLive();
                if (p && !bmtBusy && Array.isArray(this._rows) && !bmtBlockLen(this) && bmtWanted(p, this)) {
                    const w = winOf(this.domEl) as WvBmWin;
                    const rows = bmtBuild(p, w, this);
                    this._rows.splice(0, 0, ...rows);
                    bmtSt(this).sig = bmtSig(p, w, rows);
                    bmtWireTree(p, this);
                }
            } catch (e) { Zotero.debug("[Weavero] bookmarks tree: rows err: " + wvTabSessionErrText(e)); }
            return orig.apply(this, Array.from(arguments));
        });
        // STUB (plan D step 1): no drop on the heading or a folder yet -- refused, never Zotero's
        // (a header row is "editable" to Zotero's drop checks).
        wvWrap(proto, "onDragOver", BMT_LAYER, tag, (orig: WvFn) => function (this: WvCv, event: DragEvent, index: number) {
            try {
                if (bmtMarkAt(this, index)) {
                    if (event && event.dataTransfer) event.dataTransfer.dropEffect = "none";
                    return undefined;
                }
            } catch (e) {}
            return orig.apply(this, Array.from(arguments));
        });
        wvWrap(proto, "onDrop", BMT_LAYER, tag, (orig: WvFn) => function (this: WvCv, _event: DragEvent, index: number) {
            try { if (bmtMarkAt(this, index)) return undefined; } catch (e) {}
            return orig.apply(this, Array.from(arguments));
        });
    } catch (e) { Zotero.debug("[Weavero] bookmarks tree: class layer err: " + wvTabSessionErrText(e)); }
}

function bmtUnwrapClass(win: WvBmtWin) {
    try {
        const CT = win && typeof win.require === "function" ? win.require("zotero/collectionTree") : null;
        const proto = CT && CT.prototype;
        if (proto) for (const m of BMT_CLASS_MEMBERS) { try { wvUnwrap(proto, m, BMT_LAYER); } catch (e) {} }
    } catch (e) {}
}

/** One pane tree: its own members (arrow fields) and listeners. Idempotent. */
function bmtWireTree(p: WvBmtHost, cv: WvCv) {
    try {
        if (!p._wvGfIsPaneTree(cv) || !cv.domEl) return;
        const tag = p._wvWireTag();
        bmtSt(cv);
        wvWrap(cv, "isContainerEmpty", BMT_LAYER, tag, (orig: WvFn) => function (this: unknown, index: number) {
            try {
                const m = bmtMarkAt(cv, index);
                if (m) return !(m.kind === "head" || (m.kind === "folder" && m.kids));
            } catch (e) {}
            return orig.apply(this, Array.from(arguments));
        });
        // The twisty's release (libraryTree.js handleTwistyMouseUp) and Zotero's own keys.
        wvWrap(cv, "toggleOpenState", BMT_LAYER, tag, (orig: WvFn) => function (this: unknown, index: number) {
            try { if (bmtMarkAt(cv, index)) { bmtToggle(cv, index); return undefined; } } catch (e) {}
            return orig.apply(this, Array.from(arguments));
        });
        wvWrap(cv, "renderItem", BMT_LAYER, tag, (orig: WvFn) => function (this: unknown, index: number) {
            const div = orig.apply(this, Array.from(arguments)) as Element | null;
            try { bmtDecorate(cv, index, div); } catch (e) { Zotero.debug("[Weavero] bookmarks tree: row err: " + wvTabSessionErrText(e)); }
            return div;
        });
        bmtSyncProps(cv);
        const el = cv.domEl;
        // A row of the block is not selectable: a press then a release on it acts (the twisty's
        // own press stops there, renderItem). A double-click's second press does nothing more.
        wvListen(el, "bmltree:down", "mousedown", (e: MouseEvent) => {
            try {
                const st = bmtSt(cv);
                st.press = null;
                const i = bmtRowAt(cv, e.target);
                const m = i >= 0 ? bmtMarkAt(cv, i) : null;
                if (!m) return;
                // The middle button: no autoscroll (its auxclick opens in the background).
                if (e.button === 1) { e.preventDefault(); return; }
                if (e.button !== 0 || (Zotero.isMac && e.ctrlKey) || e.detail > 1) return;
                if (m.kind === "head" || m.kind === "folder" || m.kind === "bm") st.press = { i, t: Date.now() };
            } catch (err) {}
        }, false, tag);
        wvListen(el, "bmltree:up", "mouseup", (e: MouseEvent) => {
            try {
                const st = bmtSt(cv);
                const pr = st.press;
                st.press = null;
                const q = wvBmtLive();
                if (!q || !pr || e.button !== 0 || Date.now() - pr.t > 3000) return;
                const i = bmtRowAt(cv, e.target);
                if (i !== pr.i) return;
                const m = bmtMarkAt(cv, i);
                if (!m) return;
                if (m.kind === "head" || m.kind === "folder") bmtToggle(cv, i);
                else if (m.kind === "bm") bmtActivate(q, cv, i, e);
            } catch (err) {}
        }, false, tag);
        wvListen(el, "bmltree:aux", "auxclick", (e: MouseEvent) => {
            try {
                if (e.button !== 1) return;
                const q = wvBmtLive();
                const i = bmtRowAt(cv, e.target);
                const m = i >= 0 ? bmtMarkAt(cv, i) : null;
                if (!q || !m || m.kind !== "bm") return;
                e.preventDefault();
                e.stopPropagation();
                bmtActivate(q, cv, i, e);
            } catch (err) {}
        }, false, tag);
        // Before Zotero's collection menu: the block's own menus.
        wvListen(el, "bmltree:ctx", "contextmenu", (e: MouseEvent) => {
            try {
                const q = wvBmtLive();
                const i = bmtRowAt(cv, e.target);
                const m = i >= 0 ? bmtMarkAt(cv, i) : null;
                if (!q || !m) return;
                e.preventDefault();
                e.stopPropagation();
                const win = winOf(el) as WvBmWin;
                try { q._wvReaderHideBmHoverCard(win.document); } catch (err) {}
                const loc = m.bmId ? q._bmLocate(m.bmId) : null;
                const bm = loc && loc.entry;
                if (m.kind === "folder" && bm) q._bmFolderContextMenu(win, bm, e.screenX, e.screenY);
                else if (m.kind === "bm" && bm) Promise.resolve(q._bmRowContextMenu(win, bm, e.screenX, e.screenY)).catch(() => {});
                else bmtHeadMenu(q, win, e.screenX, e.screenY);
            } catch (err) {}
        }, true, tag);
    } catch (e) { Zotero.debug("[Weavero] bookmarks tree: tree wire err: " + wvTabSessionErrText(e)); }
}

function bmtUnwireTree(cv: WvCv) {
    for (const m of BMT_TREE_MEMBERS) { try { wvUnwrap(cv, m, BMT_LAYER); } catch (e) {} }
    const el = cv.domEl;
    if (el) for (const k of BMT_KEYS) { try { wvUnlisten(el, k); } catch (e) {} }
    bmtSyncProps(cv);
    WV_BMT.delete(cv);
}

/** The pane trees of `win` whose element is in `colPane`. */
function bmtTreesIn(p: WvBmtHost, win: WvBmWin, colPane: Element): WvCv[] {
    let all: WvCv[] = [];
    try { all = p._wvGfTreesOf(win) as WvCv[]; } catch (e) {}
    return all.filter((cv) => { try { return !!cv && !!cv.domEl && colPane.contains(cv.domEl); } catch (e) { return false; } });
}

// Zotero's own row look first (the heading as Zotero's Group Libraries line); only what the
// block adds is drawn here, keyed on the column's layout.
const T = '[data-wv-bm-layout="tree"]';
const BMT_CSS = [
    `${T} .row.wv-bml-tree-row .cell-icon { width: 16px; height: 16px; min-width: 16px; flex: none; }`,
    `${T} .row.wv-bml-tree-head .wv-bml-tree-ribbon { color: var(--fill-secondary); }`,
    `${T} .row.wv-bml-tree-hint .cell-icon { visibility: hidden; }`,
    `${T} .row.wv-bml-tree-hint .cell-text { font-style: italic; color: var(--fill-secondary); white-space: normal; }`,
    `${T} .row.wv-bml-tree-row .wv-bm-sublabel { margin-inline-start: 4px; font-style: italic; color: var(--fill-secondary); }`,
    `${T} .row.wv-bml-tree-missing .cell-icon, ${T} .row.wv-bml-tree-missing .cell-text { opacity: .55; }`,
    `${T} .row.wv-bml-tree-missing .cell-text { text-decoration: line-through; }`,
    `${T} .row.wv-bml-tree-row .wv-bm-missing-badge { flex: none; margin-inline-start: 4px; }`,
    ...wvLinkClassRules(`${T} .row.wv-bml-tree-row .cell-text`),
    "@keyframes wv-bml-tree-flash { 0%, 100% { background-color: transparent; } 30% { background-color: var(--fill-quinary); } }",
    `${T} .row.wv-bml-tree-flash { animation: wv-bml-tree-flash .6s ease; }`,
].join("\n");

export const bmLayoutTree: WvBmLayout = {
    id: "tree",
    built: true,
    rowsIn: "tree",
    dropdownButton: false,
    css: BMT_CSS,
    norm: (raw) => {
        const d = (raw && typeof raw === "object" ? raw : {}) as WvBmLayoutState;
        return d.closed === true ? { closed: true } : null;
    },
    mount(p, ctx) {
        const q = p as WvBmtHost;
        bmtWrapClass(ctx.win as WvBmtWin, ctx.tag);
        for (const cv of bmtTreesIn(q, ctx.win, ctx.colPane)) bmtWireTree(q, cv);
        return null;
    },
    apply(p, ctx) {
        const q = p as WvBmtHost;
        for (const cv of bmtTreesIn(q, ctx.win, ctx.colPane)) bmtSync(q, cv);
    },
    unmount(p, win, colPane) {
        const q = p as WvBmtHost;
        for (const cv of bmtTreesIn(q, win, colPane)) {
            try {
                const n = bmtBlockLen(cv);
                if (n) bmtSplice(cv, n, []);
            } catch (e) {}
            if (WV_BMT.has(cv)) bmtUnwireTree(cv);
        }
        // The table reuses its row elements: none keeps a mark of this layout.
        for (const el of Array.from(colPane.querySelectorAll("[data-wv-bmt], [class*='wv-bml-tree-']"))) {
            try {
                el.removeAttribute("data-wv-bmt");
                el.removeAttribute("data-wv-bm-id");
                for (const c of Array.from(el.classList)) if (c && c.startsWith("wv-bml-tree-")) el.classList.remove(c);
            } catch (e) {}
        }
        try { wvUnlisten(win.document, BMT_MENU_KEY); } catch (e) {}
        // The class layers stay while another column of the window shows the layout.
        let other = false;
        try {
            other = Array.from(win.document.querySelectorAll("[" + BMT_ATTR + '="tree"]')).some((c) => c !== colPane);
        } catch (e) {}
        if (!other) bmtUnwrapClass(win as WvBmtWin);
    },
    // The window's teardown (the library bookmarks off, disable): the class layers off whatever
    // the columns say -- a column the view list no longer reaches could keep them on Zotero's
    // CollectionTree (review of bml.1, should-fix 2; guard zzz-disable-leftovers.spec.js).
    teardownWin(_p, win) { bmtUnwrapClass(win as WvBmtWin); },
    // No tools in the column: the heading's menu has them (Add Bookmark, New Folder, the sort).
    toolsBox: () => null,
    row2Box: () => null,
    refresh(p, win) {
        const q = p as WvBmtHost;
        let trees: WvCv[] = [];
        try { trees = q._wvGfTreesOf(win) as WvCv[]; } catch (e) {}
        for (const cv of trees) bmtSync(q, cv);
    },
};
