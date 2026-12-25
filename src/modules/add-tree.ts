// The unfolded part of Add to My Library's popup (add-missing.ts): the tree of the libraries and collections one can write
// to, with its filter (brief addpanel141; MJT 2026-12-23 21:22, with a picture of the Zotero Connector's popup, "Add the same
// dropdown and expand buttons as in the browser extension").
//
// The Connector's (zotero-connectors src/common/ui/ProgressWindow.jsx, src/common/progressWindow/progressWindow.css, read
// 2026-12-23) is followed: the button at the target's right unfolds it; the filter field, then the tree, under the headline
// and over the items' lines; every library unfolded, and the way down to the target; a row chosen is the new target at once;
// - and + fold and unfold the whole library; Escape empties the filter first; it opens folded each time. Not as there:
//   - the tree is Zotero's own VirtualizedTree (its collections pane's), not the Connector's list: only the rows in view are
//     built, a collection's children asked for when it is unfolded or searched, so that thousands of them open at once;
//   - a row reached with the arrow keys becomes the target after a rest (KEY_REST_MS), not at each step, and one of another
//     library never by a rest: only by a click on it or by Enter on it. Done gives it up: everybody ends with Done, and the
//     headline names the place the paper is in. A paper that goes to another library is a new item there and the first is
//     erased, with its files when that library keeps none (addrest141, 2026-12-24: half a second on a group's row, on the way
//     to another, was enough). Guard: test/add-missing.spec.js, "a row of another library";
//   - Escape folds before it closes; Enter in the filter takes the first match when the target is filtered out;
//   - Tags and Done stay where they are, folded or not (the Connector shows them unfolded only: one click more).
//
// The choice goes through the popup's one path (`choose`, add-missing.ts _wvAmChoose), as the menu's.

import { wvHtmlEl } from "../lib/dom";
import { wvAccelAny } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvLfFold } from "../lib/list-filter";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { WvAtTarget, wvAtTargetId, wvAtParseTargetId } from "../lib/add-target";
import { WvAtrNode, WvAtrRow, WvAtrShown, wvAtrAll, wvAtrFilter, wvAtrHeight, wvAtrRoot, wvAtrRows } from "../lib/add-tree";
import { PmReact, PmReactDom, PmState, wvPmMount } from "./people-mount";

interface AtLibrary { libraryID: number; name: string; editable: boolean; libraryType: string; isFeed?: boolean; treeViewID: string }
interface AtCollection { id: number; libraryID: number; name: string; treeViewID: string; parentID?: number | false; hasChildCollections(includeTrashed?: boolean): boolean }
declare const Zotero: {
    debug(s: string): void;
    Libraries: { userLibraryID: number; getAll(): AtLibrary[] };
    Collections: { get(id: number): AtCollection | false | null | undefined; getByLibrary(id: number): AtCollection[]; getByParent(id: number): AtCollection[] };
};

/** The library can take a paper: not My Publications, not a feed. */
export function wvAmTakes(lib: { editable: boolean; libraryType: string; isFeed?: boolean }): boolean {
    return !!lib.editable && lib.libraryType !== "publications" && !lib.isFeed && lib.libraryType !== "feed";
}

/** The VirtualizedTree's id: its rows are `<id>-row-<n>`, its style element's class `<id>-style`. */
const TREE_ID = "wv-am-tree";
/** The tree's height, as the Connector's (.ProgressWindow-targetSelector), and the least of it in a low window. */
const TREE_H = 212, TREE_MIN_H = 84;
/** The popup's distance to the window's bottom. */
const EDGE = 8;
/** The list of a batch is not made lower than this for the tree. */
const LIST_MIN_H = 48;
/** The list of a batch scrolls past this height, while the tree is folded. */
export const WV_AM_LIST_MAX_H = 240;
/** A row reached by a key is the target after this rest, in the library the paper is in. */
const KEY_REST_MS = 500;
const ESC_KEY = "lazy:am-tree-esc", UP_KEY = "lazy:am-tree-up";

export const WV_AM_TREE_CSS = `
#wv-am-panel .wv-am-places { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
#wv-am-panel .wv-am-filter { margin: 0; min-width: 0; height: 28px; box-sizing: border-box; }
#wv-am-panel .wv-am-treebox { display: flex; position: relative; overflow: hidden; box-sizing: border-box; min-width: 0;
  background: var(--material-background, Field); border: 1px solid var(--fill-quinary, ThreeDShadow); border-radius: 5px; }
#wv-am-panel .wv-am-treebox .virtualized-table-body { padding: 4px; }
#wv-am-panel .wv-am-treebox .icon-css:not(.twisty) { width: 16px; height: 16px; flex: none; }
#wv-am-panel .wv-am-treebox .cell-text { margin-inline-start: 4px; }
`;

/** Zotero's VirtualizedTree and its list, as much as is used here. */
interface VtList { itemHeight: number; scrollTo(offset: number): void; getWindowHeight(): number }
interface VtSelection { focused: number; pivot: number; selected: Set<number>; isSelected(i: number): boolean; select(i: number): boolean | undefined }
interface Vt { selection: VtSelection; _jsWindow?: VtList; invalidate(): void; scrollToRow(i: number): void; focus(): void }
interface TreeKey { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean; preventDefault(): void; stopPropagation(): void }
type FilterField = Element & { value: string };
type AtWin = Window & { require?(id: string): unknown };

/** What the popup gives the tree. */
export interface WvAmTreeCalls {
    target(): WvAtTarget;
    /** A paper would leave its library for `libraryID`. */
    leaves(libraryID: number): boolean;
    choose(t: WvAtTarget): void;
    done(): void;
    /** Escape: fold it. */
    fold(): void;
}

interface TreeState extends PmState {
    win: AtWin;
    panel: Element;
    box: HTMLElement;
    host: HTMLElement;
    filter: FilterField;
    calls: WvAmTreeCalls;
    tree: Vt | null;
    roots: WvAtrNode[];
    rows: WvAtrRow[];
    open: Set<string>;
    /** While a filter is on: what it leaves, and what was folded since. */
    shown: WvAtrShown | null;
    shut: Set<string>;
    /** The row on show, by id: the target, or the one reached by a key (`wait`). */
    at: string;
    /** The target when last looked at. */
    target: string;
    /** A row reached by a key, not the target yet; no timer: of another library, it waits for the user's word. */
    wait: { id: string; timer: number | null } | null;
    /** The row the mouse's button went down on. */
    down: string;
    /** A button of the mouse is going down on the tree. */
    press: boolean;
    /** The tree takes the focus once drawn. */
    focus: boolean;
}
const trees = new Map<Element, TreeState>();

const parse = (id: string): WvAtTarget | null => {
    const p = wvAtParseTargetId(id);
    if (!p) return null;
    if (p.kind === "L") return { libraryID: p.id, collectionID: null };
    const c = Zotero.Collections.get(p.id);
    return c ? { libraryID: c.libraryID, collectionID: c.id } : null;
};

/** Asked once, when first needed. */
function once(ask: () => AtCollection[]): () => WvAtrNode[] {
    let got: WvAtrNode[] | null = null;
    return () => {
        if (got) return got;
        try { got = ask().map((c) => ({ id: c.treeViewID, name: c.name, has: c.hasChildCollections(false), kids: once(() => Zotero.Collections.getByParent(c.id)) })); }
        catch (e) { Zotero.debug("[Weavero] add tree: " + (e instanceof Error ? e.message : "?")); got = []; }
        return got;
    };
}

/** The libraries one can write to, in the menu's order. */
function rootNodes(): WvAtrNode[] {
    return Zotero.Libraries.getAll().filter(wvAmTakes).map((lib) => {
        const kids = once(() => Zotero.Collections.getByLibrary(lib.libraryID));
        return { id: lib.treeViewID, name: lib.name, has: kids().length > 0, kids };
    });
}

function openTo(st: TreeState, id: string) {
    const t = parse(id);
    if (!t) return;
    st.open.add("L" + t.libraryID);
    for (let c = t.collectionID != null ? Zotero.Collections.get(t.collectionID) : null, n = 0; c && c.parentID && n < 100; n++) {
        st.open.add("C" + c.parentID);
        c = Zotero.Collections.get(c.parentID);
    }
}

/** The rows as they are now; the target's row selected when it is among them, else none, `focus` the row the keys go on from.
 *  A row reached by a key that is no longer shown is given up: nothing is chosen unseen. */
function redraw(st: TreeState, focus = -1) {
    st.rows = wvAtrRows(st.roots, st.shown ? (id) => !st.shut.has(id) : (id) => st.open.has(id), st.shown);
    if (st.wait && !st.rows.some((r) => r.node.id === st.at)) giveUp(st);
    const tree = st.tree;
    if (!tree) return;
    const i = st.rows.findIndex((r) => r.node.id === st.at), s = tree.selection;
    s.selected = new Set(i >= 0 ? [i] : []);
    s.focused = s.pivot = i >= 0 ? i : Math.min(Math.max(0, focus), Math.max(0, st.rows.length - 1));
    tree.invalidate();
}

/** The target's row in the middle of the tree. */
function centre(st: TreeState) {
    const list = st.tree && st.tree._jsWindow, i = st.rows.findIndex((r) => r.node.id === st.at);
    if (list && i >= 0) list.scrollTo(i * list.itemHeight - (list.getWindowHeight() - list.itemHeight) / 2);
}

function waitOff(st: TreeState): string | null {
    const w = st.wait;
    if (w && w.timer != null) wvClearTimeout(w.timer);
    st.wait = null;
    return w ? w.id : null;
}

const leaves = (st: TreeState, id: string): boolean => { const t = parse(id); return !t || st.calls.leaves(t.libraryID); };

/** The row on show is of another library, and not chosen. */
const asks = (st: TreeState): boolean => !!st.wait && st.wait.timer == null;

/** The row on show is the target's again. */
function giveUp(st: TreeState) {
    waitOff(st);
    st.at = wvAtTargetId(st.calls.target());
}

function choose(st: TreeState, id: string) {
    waitOff(st);
    if (id === wvAtTargetId(st.calls.target())) return;
    const t = parse(id);
    if (!t) return;
    st.at = id;
    st.calls.choose(t);
}

/** The row reached: with the mouse the target at once; with a key after a rest, or in another library when the user says so. */
function picked(st: TreeState, i: number) {
    const row = st.rows[i];
    if (!row) return;
    const id = row.node.id;
    waitOff(st);
    st.at = id;
    if (st.press) choose(st, id);
    else if (id !== wvAtTargetId(st.calls.target())) {
        const rested = () => { if (leaves(st, id)) st.wait = { id, timer: null }; else choose(st, id); };
        st.wait = { id, timer: leaves(st, id) ? null : wvTimeout(rested, KEY_REST_MS) };
    }
}

function toggle(st: TreeState, i: number) {
    const row = st.rows[i];
    if (!row || !row.has) return;
    const id = row.node.id;
    if (st.shown) { if (row.open) st.shut.add(id); else st.shut.delete(id); }
    else if (row.open) st.open.delete(id);
    else st.open.add(id);
    redraw(st, i);
}

/** The first row that passes the filter, when the target does not: selected. False: nothing to do. */
function firstMatch(st: TreeState, now: boolean): boolean {
    if (!st.shown || !st.tree || st.rows.some((r) => r.node.id === st.at)) return false;
    const i = st.rows.findIndex((r) => !r.context);
    if (i < 0) return false;
    st.press = now;
    try { st.tree.selection.select(i); }
    finally { st.press = false; }
    return true;
}

function filter(st: TreeState) {
    const q = wvLfFold(String(st.filter.value || "")).trim();
    if (asks(st)) giveUp(st);
    st.shut.clear();
    st.shown = q ? wvAtrFilter(st.roots, (name) => wvLfFold(name).includes(q)) : null;
    if (!q) openTo(st, st.at);
    redraw(st);
    if (!q || st.rows.some((r) => r.node.id === st.at)) centre(st);
    else if (st.tree && st.tree._jsWindow) st.tree._jsWindow.scrollTo(0);
}

/** The keys in the filter field. */
function filterKey(st: TreeState, e: KeyboardEvent) {
    if (e.isComposing || wvAccelAny(e) || e.altKey) return;
    if (e.key === "Tab" && !e.shiftKey) firstMatch(st, false);
    else if (e.key === "ArrowDown") { e.preventDefault(); firstMatch(st, false); if (st.tree) st.tree.focus(); }
    else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        if (st.shown && !st.rows.some((r) => r.node.id === st.at)) { if (firstMatch(st, true) && st.tree) st.tree.focus(); }
        else st.calls.done();
    }
}

/** The keys in the tree that Zotero's widget has not. False: taken. */
function treeKey(st: TreeState, e: TreeKey): boolean {
    if (wvAccelAny(e) || e.altKey) return true;
    if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        const id = waitOff(st);
        if (id) choose(st, id);
        st.calls.done();
        return false;
    }
    if ((e.key !== "+" && e.key !== "-") || st.shown || !st.tree || !st.rows.length) return true;
    e.preventDefault();
    e.stopPropagation();
    const top = wvAtrRoot(st.rows, st.tree.selection.focused), row = st.rows[top];
    if (!row) return false;
    // As a click on its twisty: folded, it is where the keys go on from, and the target stays (the Weavero master, 2026-12-24).
    for (const id of wvAtrAll(row.node)) { if (e.key === "+") st.open.add(id); else st.open.delete(id); }
    redraw(st, top);
    st.tree.scrollToRow(st.tree.selection.focused);
    return false;
}

/** One row, as Zotero's collections pane draws it (collectionTree.jsx renderItem); the indent and the twisty are the
 *  VirtualizedTree's. */
function drawRow(st: TreeState, i: number, sel: VtSelection, old: HTMLElement | null, icons: { getCSSIcon(n: string): Element } | null): HTMLElement {
    const doc = st.win.document, row = st.rows[i];
    const div = old || wvHtmlEl(doc, "div", "row") as HTMLElement;
    div.textContent = "";
    if (!row) return div;
    div.classList.toggle("selected", sel.isSelected(i));
    div.classList.toggle("focused", sel.focused === i);
    div.classList.toggle("context-row", row.context);
    div.setAttribute("data-wv-am-place", row.node.id);
    div.setAttribute("aria-label", row.node.name);
    const cell = wvHtmlEl(doc, "span", "cell label primary", undefined, div);
    if (icons) {
        const c = row.node.id.startsWith("C") ? "collection" : row.node.id === "L" + Zotero.Libraries.userLibraryID ? "library" : "library-group";
        const icon = icons.getCSSIcon(c);
        icon.classList.add("cell-icon");
        cell.appendChild(icon);
    }
    wvHtmlEl(doc, "span", "cell-text", row.node.name, cell).setAttribute("dir", "auto");
    return div;
}

function mount(st: TreeState) {
    const req = (id: string): unknown => (st.win.require ? st.win.require(id) : null);
    const React = req("react") as PmReact, ReactDOM = req("react-dom") as PmReactDom;
    const VT = (req("components/virtualized-table") as { VirtualizedTree?: unknown } | null)?.VirtualizedTree;
    const icons = req("components/icons") as { getCSSIcon(n: string): Element } | null;
    if (typeof VT !== "function") throw new Error("Zotero's VirtualizedTree is not available");
    const mine = () => trees.get(st.panel) === st;
    wvPmMount(st.win, React, ReactDOM, st, (root) => React.createElement(VT, {
        id: TREE_ID,
        label: wvStr("weavero-addmiss-tree", null, null),
        getRowCount: () => st.rows.length,
        renderItem: (i: number, sel: VtSelection, old: HTMLElement | null) => drawRow(st, i, sel, old, icons),
        alternatingRowColors: null,
        requireSelection: true,
        getParentIndex: (i: number) => (st.rows[i] ? st.rows[i].parent : -1),
        isContainer: (i: number) => !!st.rows[i] && st.rows[i].node.has,
        isContainerEmpty: (i: number) => !st.rows[i] || !st.rows[i].has,
        isContainerOpen: (i: number) => !!st.rows[i] && st.rows[i].open,
        onToggleOpenState: (i: number) => toggle(st, i),
        getRowString: (i: number) => (st.rows[i] ? st.rows[i].node.name : ""),
        onKeyDown: (e: TreeKey) => treeKey(st, e),
        onSelectionChange: (sel: VtSelection) => { if (mine() && sel.selected.size) picked(st, sel.focused); },
        ref: (tree: Vt | null) => {
            if (!mine() || st.root !== root) return;
            st.tree = tree;
            if (!tree) return;
            redraw(st);
            centre(st);
            if (st.focus) tree.focus();
            st.focus = false;
        },
    }), mine, () => mount(st));
}

/** Unfold the tree in the popup `panel`, after `after`. `focus`: the tree takes the focus (the button pressed with the mouse,
 *  as in the Connector; with the keyboard the focus stays on the button). */
export function wvAmTreeOpen(panel: Element, after: Element, win: Window, calls: WvAmTreeCalls, tag: string, focus: boolean): void {
    if (trees.has(panel)) return;
    const doc = win.document as Document & { createXULElement(n: string): Element };
    const box = wvHtmlEl(doc, "div", "wv-am-places") as HTMLElement;
    const field = doc.createXULElement("search-textbox") as FilterField;
    field.className = "wv-am-filter";
    field.setAttribute("data-wv-am", "filter");
    const words = wvStr("weavero-addmiss-tree-filter", null, null);
    field.setAttribute("placeholder", words);
    field.setAttribute("aria-label", words);
    box.appendChild(field);
    const host = wvHtmlEl(doc, "div", "wv-am-treebox", undefined, box) as HTMLElement;
    host.style.height = TREE_H + "px";
    after.after(box);
    const st: TreeState = {
        win, panel, box, host, filter: field, calls, root: null, tree: null, roots: rootNodes(), rows: [], open: new Set(), shown: null,
        shut: new Set(), at: wvAtTargetId(calls.target()), target: wvAtTargetId(calls.target()), wait: null, down: "", press: false, focus,
    };
    trees.set(panel, st);
    for (const r of st.roots) st.open.add(r.id);
    openTo(st, st.at);
    redraw(st);
    // Typing filters at once; the clear icon only sends a command.
    let last = "";
    const typed = () => { const v = String(field.value || ""); if (v !== last && trees.get(panel) === st) { last = v; filter(st); } };
    field.addEventListener("input", typed);
    field.addEventListener("command", typed);
    field.addEventListener("keydown", (e) => filterKey(st, e as KeyboardEvent), true);
    // The widget selects at the press, inside this event; a press on a twisty it stops, so that it never comes back up here.
    // A row already on show it leaves alone until the button is up: the click on one that waits for the user's word.
    const rowAt = (e: MouseEvent) => { const at = e.target as Element | null; return !at || !at.closest || at.closest(".twisty") ? "" : at.closest("[data-wv-am-place]")?.getAttribute("data-wv-am-place") || ""; };
    const pressed = () => { st.press = true; wvTimeout(() => { st.press = false; }, 0); };
    host.addEventListener("mousedown", (e) => { st.down = e.button === 0 ? rowAt(e) : ""; if (e.button === 0) pressed(); }, true);
    host.addEventListener("mousedown", () => { st.press = false; });
    host.addEventListener("mouseup", (e) => { if (e.button === 0 && st.down && st.down === rowAt(e)) pressed(); st.down = ""; }, true);
    host.addEventListener("mouseup", () => { st.press = false; });
    // Released out of the tree: no click, and the next release on that row is none either.
    wvListen(win, UP_KEY, "mouseup", (e: MouseEvent) => { if (!host.contains(e.target as Node | null)) st.down = ""; }, true, tag);
    // Escape is heard on the window, first: Gecko closes the panel on it, and the focus may be out of the popup. One for the
    // filter's text, one for the tree, and the next closes.
    wvListen(win, ESC_KEY, "keydown", (e: KeyboardEvent) => {
        if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || trees.get(panel) !== st) return;
        const menu = panel.querySelector(".wv-am-target > menupopup") as (Element & { state?: string }) | null;
        if (menu && menu.state && menu.state !== "closed") return;
        e.preventDefault();
        e.stopPropagation();
        if (field.value && field.contains(e.target as Node | null)) { field.value = ""; typed(); }
        else st.calls.fold();
    }, true, tag);
    mount(st);
}

/** Fold the tree of `panel`: a row reached with the keys and still at rest is chosen first, one of another library never. */
export function wvAmTreeClose(panel: Element, drop = false): void {
    const st = trees.get(panel);
    if (!st) return;
    const asked = asks(st), id = waitOff(st);
    trees.delete(panel);
    wvUnlisten(st.win, ESC_KEY);
    wvUnlisten(st.win, UP_KEY);
    try { if (st.root) st.root.unmount(); } catch (e) {}
    st.box.remove();
    const list = panel.querySelector(".wv-am-items") as HTMLElement | null;
    if (list) list.style.maxHeight = WV_AM_LIST_MAX_H + "px";
    for (const s of Array.from(st.win.document.querySelectorAll("style." + TREE_ID + "-style"))) s.remove();
    if (id && !drop && !asked && !leaves(st, id)) choose(st, id);
}

/** Weavero stops: every tree gone. */
export function wvAmTreeDrop(): void {
    for (const p of Array.from(trees.keys())) wvAmTreeClose(p, true);
}

export function wvAmTreeIsOpen(panel: Element | null): boolean {
    return !!panel && trees.has(panel);
}

/** Done, or Enter in the filter or in Tags: a row reached with the keys and still at rest is chosen now, one of another
 *  library given up. */
export function wvAmTreeFlush(panel: Element | null): void {
    const st = panel ? trees.get(panel) : null;
    if (!st) return;
    if (asks(st)) { giveUp(st); return; }
    const id = waitOff(st);
    if (id && !leaves(st, id)) choose(st, id);
}

/** A place was chosen, be it the one it was: a row reached with the keys is given up (wvAmTreeSync shows the target's). */
export function wvAmTreeLetGo(panel: Element | null): void {
    const st = panel ? trees.get(panel) : null;
    if (st) waitOff(st);
}

/** After the popup was drawn: the target chosen elsewhere (the menu, a move that failed) selected and in view; the popup's
 *  end kept in the window -- the tree lower, then the batch's list. */
export function wvAmTreeSync(panel: Element): void {
    const st = trees.get(panel);
    if (!st) return;
    const now = wvAtTargetId(st.calls.target());
    if (now !== st.target) { st.target = now; waitOff(st); }
    if (now !== st.at && !st.wait) {
        st.at = now;
        if (!st.shown) openTo(st, now);
        redraw(st);
        centre(st);
    }
    const whole = panel.querySelector(".wv-am-box") as HTMLElement | null, list = panel.querySelector(".wv-am-items") as HTMLElement | null;
    if (!whole) return;
    // The batch's list takes what the popup's own greatest height leaves it: measured at its least first.
    if (list) list.style.maxHeight = LIST_MIN_H + "px";
    const screen = st.win.screen as Screen & { availTop?: number };
    const room = Math.min(st.win.innerHeight, (screen.availTop || 0) + screen.availHeight - (st.win as Window & { mozInnerScreenY: number }).mozInnerScreenY) - EDGE - whole.getBoundingClientRect().top;
    const treeH = st.host.offsetHeight, rest = whole.scrollHeight - treeH, h = wvAtrHeight(room, rest, TREE_MIN_H, TREE_H);
    if (h !== treeH) st.host.style.height = h + "px";
    if (list) list.style.maxHeight = Math.max(LIST_MIN_H, room - rest - h + list.offsetHeight) + "px";
}
