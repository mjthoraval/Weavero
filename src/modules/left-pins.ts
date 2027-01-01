// Module: left-pins -- row 1's Bookmarks Toolbar, layout D (MJT 2026-12-07; plan
// work/left-pane-toolbar-D-plan-2026-12-07.md §6 "Pins" and §12, DEC-21).
//
// Firefox's model (Q2 "Toolbar folder (Recommended)"): the pins are the bookmarks of ONE folder of the bookmarks
// store, "Bookmarks Toolbar", marked `toolbar: true` (a node field: `_bmNormalize` keeps it), at the top of the
// list. One store per concept: a pin IS its bookmark (moved into the folder, never copied), so it shows in every
// bookmarks surface, and every user write goes through `_bmPersist` (the undo choke point, src-ts-core.md "ONE
// undo rule").
// - Q1 "A: default pins" (~14:50): the three section jumps (left-jumps.ts) are DEFAULT ENTRIES of the folder,
//   marked `jump: "lib" | "groups" | "feeds"` -- My Library a "library" bookmark of the user library, Group
//   Libraries and Feeds "treerow" bookmarks of their head rows ("HG", "F1"). Seeded ONCE per profile
//   (`weavero.bmToolbar.seeded`): a silent write, no undo step, never again after the user removes one. Same
//   look, click and right-click menu as the user's pins (their section's Go to / Show Only / Show All on top),
//   reordered among them.
// - Q2: "Restore Default Bookmarks" on row 1's menu puts back only the MISSING defaults at their places (the
//   others untouched), one undo step. Remove from Toolbar puts a bookmark back at the list's top level.
// - Q3 W1, "Folds only (Recommended)" (~15:00): Alt+click on a default = its section's Show Only
//   (left-jumps.ts); on a COLLECTION pin, Zotero's own folds -- the other sections and libraries collapsed,
//   the pin's parents opened, the siblings of the pin and of its parents collapsed (still rows: nothing
//   hidden), the collection selected; Alt+click on it again puts the folds back as they were. Alt+click on any
//   other pin is its plain click.
// - "Pin to Toolbar" on a bookmark's menu (bookmarks.ts _bmRowContextMenu) and a drop on row 1 pin; a pin
//   dropped on a pin moves before it.
// - Each pin an icon-only toolbarbutton, 16-px icon in Zotero's 28-px box (as the jumps: a stated departure from
//   design 3.1's 20 px), its title in the tooltip; the narrowest pane (plan §2, DEC-20): the pins that do not fit
//   leave row 1 from the END (Firefox's order) and head the ▾ dropdown; Researchers yields first.
// - A pinned COLLECTION or SAVED SEARCH shows its first letter in its folder (MJT 2026-12-25 22:57: "the first
//   letter of a collection printed on top of the collection icon would help make it recognizable"), redrawn at 20 px
//   (lib/pin-letter.ts: which letter, the drawing). Not a group library: its columns leave no room for one. Its title is
//   the collection's live name until the user renames the bookmark, so a renamed collection updates both.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guard: test/left-pane-pins.spec.js.

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvSetBoolAttr, wvHtmlEl } from "../lib/dom";
import { wvMainWins, wvViewEl } from "../lib/windows";
import { wvTimeout } from "../lib/timers";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvMenuImage } from "../lib/menu";
import { WV_PIN_FONT, wvPinFit, wvPinIconSvg, wvPinMarks } from "../lib/pin-letter";
import type { WvPinInk, WvPinKind } from "../lib/pin-letter";
import { WV_COLLECTION_BLUE, WV_SEARCH_FOLDER_THEMED } from "./constants";
import { BM_FALLBACK_DATA_URI } from "./bookmarks";
import { LJ_SECTIONS, wvLjName, wvLjSectionOfRow } from "./left-jumps";
import type { WvLjCv, WvLjSection } from "./left-jumps";

declare const Zotero: {
    debug(s: string): void;
    Prefs: { get(k: string): unknown; set(k: string, v: unknown): unknown };
    Utilities: { randomString(n: number): string };
    Items: { get(id: number): unknown };
    Libraries: { userLibraryID: number };
    Collections: {
        get(id: number): unknown;
        getByLibraryAndKey(libraryID: number, key: string): WvPinColl | false | null | undefined;
        getByLibrary(libraryID: number): WvPinColl[];
    };
    Searches: { get(id: number): { libraryID?: number; name?: string } | false | null | undefined };
};

/** A collection, as the folds read it. */
interface WvPinColl { id: number; name?: string; libraryID: number; parentID?: number | false | null; getChildCollections(): WvPinColl[] }

/** A node of the bookmarks store, as the pins read it (bookmarks.ts, its data shape). */
export interface WvPinNode {
    id: string;
    type: string;
    name?: string;
    label?: string;
    originalLabel?: string;
    toolbar?: boolean;
    expanded?: boolean;
    created?: string;
    children?: WvPinNode[];
    jump?: WvLjSection;
    rowID?: string;
    libraryID?: number;
    collectionKey?: string;
}

interface WvPinLoc { parentArr: WvPinNode[]; index: number; entry: WvPinNode }
interface WvPinWin { document: Document; closed?: boolean; ResizeObserver?: new (cb: () => void) => { observe(el: Element): void; disconnect(): void } }
interface WvPinIcon { image?: string; fill?: string }
/** An event as the pins hand it on (a command, a click, or a plain object from a list). */
interface WvPinEvent { target?: EventTarget | Element | null; altKey?: boolean }

/** What bookmarks.ts calls here (typed, so that it adds no `any`). */
export interface WvPinHooks {
    _wvTbPinJumpEntries(win: WvPinWin, menu: Element, bm: WvPinNode): void;
    _wvTbPinIsPinned(id: string): boolean;
    _wvTbPinAdd(id: string): Promise<boolean>;
    _wvTbPinRemove(id: string): Promise<boolean>;
    _wvTbPinRefreshAll(): void;
    _wvTbPinPopupRows(doc: Document, win: WvPinWin, inner: Element, col: Element | null): void;
    _wvTbPinJump(bm: WvPinNode, event: WvPinEvent | null | undefined, win: WvPinWin | null | undefined): Promise<void>;
}

/** The plugin, as this module calls it. */
interface WvPinHost extends WvPinHooks {
    _bmDoc?: { bookmarks: WvPinNode[] } | null;
    _bmReadOnly?: boolean;
    _bmInit(): Promise<unknown>;
    _bmPersist(): Promise<unknown>;
    _bmPersistSilent(): Promise<unknown>;
    _bmRootArray(): WvPinNode[];
    _bmFlatten(): WvPinNode[];
    _bmLocate(id: string, nodes?: WvPinNode[]): WvPinLoc | null;
    _bmIconInfo(bm: WvPinNode, win: WvPinWin): WvPinIcon | null;
    _bmActivateBookmark(bm: WvPinNode, event: unknown, win: WvPinWin): unknown;
    _bmRowContextMenu(win: WvPinWin, bm: WvPinNode, x: number, y: number): unknown;
    _bmHidePopup(win: WvPinWin): void;
    _bmAddItemSync(item: unknown): boolean;
    _bmAddCollectionSync(col: unknown): boolean;
    _bmAddTreeRowSync(rowID: string, libraryID: number | undefined, name: string | undefined, again?: boolean): boolean;
    _bmAddLibrarySync(id: number): boolean;
    _wvBmpTreeOf(win: WvPinWin, node: Element): WvLjCv | null;
    _wvLjSync(lbar: Element, cv: WvLjCv | null): void;
    _wvLjJump(win: WvPinWin, colPane: Element, section: WvLjSection): Promise<void>;
    _wvLjShowOnly(win: WvPinWin, colPane: Element, section: WvLjSection): Promise<void>;
    _wvLjOpen(cv: WvLjCv, section: WvLjSection): Promise<boolean>;
    _wvLjFold(cv: WvLjCv, section: WvLjSection): Promise<boolean>;
    _wvLjRowID(section: WvLjSection): string;
    _wvLjMenuEntries(win: WvPinWin, pop: Element, colPane: Element | null, section: WvLjSection | null): boolean;
    _wvGfStateOf?(cv: unknown): { collapsed?: boolean } | null;
    _wvGfSetFolded?(cv: unknown, folded: boolean, persist: boolean): Promise<boolean>;
    _wvTbPinFolder(create: boolean): WvPinNode | null;
    _wvTbPinSeed(): Promise<boolean>;
    _wvTbPinSync(win: WvPinWin, lbar: Element): void;
    _wvTbPinFit(lbar: Element): void;
    _wvTbPinOverflow(lbar: Element | null): WvPinNode[];
    _wvTbPinMove(id: string, beforeID: string): Promise<boolean>;
    _wvTbPinFolds(win: WvPinWin, colPane: Element, bm: WvPinNode): Promise<void>;
    _wvTbPinFoldsNow(win: WvPinWin, colPane: Element, bm: WvPinNode, cv: WvLjCv): Promise<void>;
    _wvTbPinFoldsBack(cv: WvLjCv, rec: WvPinFoldRec): Promise<void>;
    _wvPinRefreshPending?: boolean;
}

/** The pins' box on row 1: the jumps' box (left-jumps.ts wvLjBuild). */
export const LP_BOX_CLS = "wv-lt-pins";
/** Zotero's toolbar button: 28 px (design 3.1). */
const LP_W = 28;
/** The profile's defaults were seeded (Q1: once, never again). */
const LP_SEEDED = "weavero.bmToolbar.seeded";
/** The drag types a drop on row 1 takes: a bookmark (the section's own, then the dropdown's plain
 *  text id), and Zotero's tree rows -- the same set as the dropdown's drop (bookmarks.ts _bmDropAdd). */
const LP_BM_DRAG = "weavero/bookmark";
const LP_ZOTERO_DRAGS = ["zotero/item", "zotero/collection", "zotero/search", "weavero/library"];
/** The jumps' own 16-px drawings (left-jumps.ts LJ_ICON), for a default in the dropdown's overflow. */
const LP_JUMP_ICON = (s: WvLjSection, dark: boolean) =>
    "chrome://zotero/skin/collection-tree/16/" + (dark ? "dark" : "light") + "/" + (s === "lib" ? "library" : s === "groups" ? "groups" : "feed-library") + ".svg";

/** On the pin last pressed, from the press until its place is on show (MJT 2026-12-29 09:39). */
const LP_GOING = "data-wv-going";
/** The bookmarks that go to a row of the collections pane. */
const LP_PLACES = ["collection", "library", "treerow"];

/** Row 1's pin rules (appended to left-tabs.ts LT_CSS, after LJ_CSS). The box takes the room the row
 *  leaves (flex 1 from 0, so it never pushes a sibling); the pins inside start at its start. A pin row 1
 *  cannot show carries `data-wv-pin-over` (`hidden` is the jumps' "no such section", left-jumps.ts). */
export const LP_CSS = `
.wv-lt-bar > .wv-lt-jumps.${LP_BOX_CLS} { flex: 1 1 0; min-width: 0; overflow: clip; }
.wv-lt-bar .${LP_BOX_CLS} > toolbarbutton.wv-lt-pin { flex: none; }
.wv-lt-bar .${LP_BOX_CLS} > toolbarbutton.wv-lt-pin[hidden],
.wv-lt-bar .${LP_BOX_CLS} > toolbarbutton.wv-lt-pin[data-wv-pin-over] { display: none; }
.wv-lt-bar .${LP_BOX_CLS} > toolbarbutton.wv-lt-pin > .toolbarbutton-icon { width: 16px; height: 16px; }
.wv-lt-bar .${LP_BOX_CLS} > toolbarbutton.wv-lt-pin > .toolbarbutton-text { display: none; }
/* A lettered folder: the outline in the stroke, the letter in the fill (the toolbar's text color). */
.wv-lt-bar .${LP_BOX_CLS} > toolbarbutton.wv-lt-pin[data-wv-pin-letter] { stroke: ${WV_COLLECTION_BLUE}; }
.wv-lt-bar .${LP_BOX_CLS} > toolbarbutton.wv-lt-pin[data-wv-pin-letter][data-wv-pin-kind="search"] { stroke: ${WV_SEARCH_FOLDER_THEMED}; }
.wv-lt-bar .${LP_BOX_CLS} > toolbarbutton.wv-lt-pin[data-wv-pin-letter] > .toolbarbutton-icon { width: 20px; height: 20px; }
/* Its place is loading, both panes still on the old one: Zotero's pressed look stays (_toolbarbutton.scss :active). */
.wv-lt-bar .${LP_BOX_CLS} > toolbarbutton.wv-lt-pin[${LP_GOING}] { background-color: var(--fill-quarternary); }
.wv-lt-bar[data-wv-pins-over] > toolbarbutton[id^="wv-pp-tb-button"],
.wv-lt-bar[data-wv-pins-first] > toolbarbutton[id^="wv-sg-tb-button"] { display: none; }
`;

/** What `lbar` holds: the pins' box, or null. */
function lpBox(lbar: Element): Element | null {
    return lbar.querySelector(":scope > ." + LP_BOX_CLS);
}

/** The resize watch of each pins' box (its own window's ResizeObserver): it fits the pins again when
 *  row 1's room changes. Keyed by the box, so it goes with it. */
const LP_RO: WeakMap<Element, { disconnect(): void }> = new WeakMap();

/** The folds an Alt+click on a collection pin replaced, per collections tree (each library view of each
 *  window its own), to put back on the next Alt+click on it. Keyed by the tree: it goes with it. */
interface WvPinFoldRec { pin: string; open: Set<string>; groupsFolded: boolean | null }
const LP_FOLDS: WeakMap<object, WvPinFoldRec> = new WeakMap();
/** The Alt+click under way on a tree, for the next one to follow (_wvTbPinFolds). */
const LP_FOLDING: WeakMap<object, Promise<void>> = new WeakMap();

/** `btn` stays pressed while `went`, its click's work, is under way; one pin at a time, the last one pressed. */
function lpGoing(btn: Element, went: Promise<unknown>): void {
    for (const b of Array.from(btn.parentElement ? btn.parentElement.children : [])) b.removeAttribute(LP_GOING);
    const mark = String(++lpGoingN);
    btn.setAttribute(LP_GOING, mark);
    const end = () => { if (btn.getAttribute(LP_GOING) === mark) btn.removeAttribute(LP_GOING); };
    went.then(end, end);
}
let lpGoingN = 0;

/** One seeding at a time (two windows' rows can ask together). */
let lpSeeding: Promise<boolean> | null = null;

/** The bookmarks of the toolbar folder that row 1 draws (a folder inside it is not drawn). */
function lpDrawn(folder: WvPinNode | null): WvPinNode[] {
    return folder && Array.isArray(folder.children) ? folder.children.filter(c => c && c.type !== "folder") : [];
}

/** The ids a drop carries for each Zotero type, comma-separated (Zotero's drag data). */
function lpIds(s: string): number[] {
    return (s || "").split(",").map(x => parseInt(x, 10)).filter(n => !isNaN(n));
}

/** The folder a pin's letter goes in: a collection's, a saved search's; null for any other pin. */
function lpKind(bm: WvPinNode): WvPinKind | null {
    if (bm.jump) return null;
    return bm.type === "collection" ? "folder" : bm.type === "treerow" && /^S\d+$/.test(bm.rowID || "") ? "search" : null;
}

/** The measured texts, in em (the letters a toolbar shows: a few). */
const LP_INK: Map<string, WvPinInk> = new Map();

function lpInk(doc: Document, text: string): WvPinInk {
    let m = LP_INK.get(text);
    if (!m) {
        const c = (wvHtmlEl(doc, "canvas") as HTMLCanvasElement).getContext("2d");
        if (!c) return { width: 0.6, ascent: 0.7, descent: 0 };
        c.font = "700 100px " + WV_PIN_FONT;
        const t = c.measureText(text);
        m = { width: t.width / 100, ascent: t.actualBoundingBoxAscent / 100, descent: t.actualBoundingBoxDescent / 100 };
        LP_INK.set(text, m);
    }
    return m;
}

/** The letter and the image of each pin that takes one, by bookmark id. Every pin of the toolbar counts for "the same
 *  letter twice", those over the row's room too: a letter never changes with the pane's width. */
function lpLetters(doc: Document, want: WvPinNode[]): Map<string, { kind: WvPinKind; text: string; image: string }> {
    const out = new Map<string, { kind: WvPinKind; text: string; image: string }>();
    const ink = (s: string) => lpInk(doc, s);
    const pins = want.flatMap((bm) => { const kind = lpKind(bm); return kind ? [{ id: bm.id, kind, title: lpTitle(bm) }] : []; });
    wvPinMarks(pins.map((p) => p.title), (t, i) => !!wvPinFit(pins[i].kind, t, ink)).forEach((text, i) => {
        const { id, kind } = pins[i];
        const at = text ? wvPinFit(kind, text, ink) : null;
        if (at) out.set(id, { kind, text, image: "data:image/svg+xml," + encodeURIComponent(wvPinIconSvg(kind, text, at)) });
    });
    return out;
}

/** A pin's title: the bookmark's own, a default's falling back to Zotero's name of its section. */
function lpTitle(bm: WvPinNode): string {
    // A session's, a collection's or a saved search's live name until the user renames the bookmark, as every
    // bookmark list shows it (bookmarks.ts _bmShownLabel).
    try {
        const p = wvLivePlugin() as { _bmShownLabel?(b: WvPinNode): string | null } | null;
        const s = p && typeof p._bmShownLabel === "function" ? p._bmShownLabel(bm) : null;
        if (s != null) return s;
    }
    catch (e) {}
    return String(bm.label || bm.name || (bm.jump ? wvLjName(bm.jump) : ""));
}

/** A default of the toolbar folder, new (Q1). Its label is Zotero's name of the section, as a tree row
 *  bookmark keeps the row's name (bookmarks.ts _bmAddTreeRowSync). */
function lpDefaultNode(s: WvLjSection): WvPinNode {
    const label = wvLjName(s);
    const base = { id: "wv-" + Zotero.Utilities.randomString(8), label, created: new Date().toISOString(), jump: s };
    if (s === "lib") return Object.assign(base, { type: "library", libraryID: Zotero.Libraries.userLibraryID });
    return Object.assign(base, { type: "treerow", rowID: s === "groups" ? "HG" : "F1", originalLabel: label });
}

/** The collections pane a node sits in, else the window's shown one. */
function lpColPane(win: WvPinWin, node: unknown): Element | null {
    const el = node && typeof (node as Element).closest === "function" ? node as Element : null;
    const c = el ? el.closest("[id^='zotero-collections-pane']") : null;
    if (c) return c;
    try { return wvViewEl(win.document, "zotero-collections-pane") as Element | null; } catch (e) { return null; }
}

/** The ids of the containers open in `cv` now (its visible rows). */
function lpOpenIDs(cv: WvLjCv): Set<string> {
    const out = new Set<string>();
    const rows = cv._rows || [];
    for (let i = 0; i < rows.length; i++) {
        try {
            const r = rows[i];
            if (r && r.id && cv.isContainer && cv.isContainer(i) && cv.isContainerOpen && cv.isContainerOpen(i)) out.add(String(r.id));
        } catch (e) {}
    }
    return out;
}

/** Row `id` of `cv` folded (`open` false) or opened, when it is a visible container in the other state. */
async function lpSetOpen(cv: WvLjCv, id: string, open: boolean): Promise<boolean> {
    const i = cv._rowMap ? cv._rowMap[id] : undefined;
    if (typeof i !== "number" || !cv.isContainer || !cv.isContainer(i) || !cv.isContainerOpen || typeof cv.toggleOpenState !== "function") return false;
    if (!!cv.isContainerOpen(i) === open) return false;
    if (open && cv.isContainerEmpty && cv.isContainerEmpty(i)) return false;
    await cv.toggleOpenState(i);
    return true;
}

class _LeftPinsMixin {
    /** The toolbar folder (a top-level folder marked `toolbar: true`), made at the top of the list when
     *  `create` and none is there. Making it writes nothing: the caller's persist does. */
    _wvTbPinFolder(this: WvPinHost, create: boolean): WvPinNode | null {
        try {
            if (!this._bmDoc) return null;
            const root = this._bmRootArray();
            const f = root.find(n => n && n.type === "folder" && n.toolbar === true);
            if (f) {
                if (!Array.isArray(f.children)) f.children = [];
                return f;
            }
            if (!create) return null;
            const made: WvPinNode = {
                id: "wv-" + Zotero.Utilities.randomString(8),
                type: "folder",
                name: wvStr("weavero-bm-toolbar-folder"),
                expanded: true,
                created: new Date().toISOString(),
                children: [],
                toolbar: true,
            };
            root.unshift(made);
            return made;
        }
        catch (e) { Zotero.debug("[Weavero] pins: folder err: " + wvTabSessionErrText(e)); return null; }
    }

    /** The three defaults seeded at the head of the toolbar folder, once per profile (Q1): a silent write
     *  (`_bmPersistSilent`: not the user's, no undo step), and the profile marked. A default the store holds
     *  already is not made twice. True when this call seeded. */
    _wvTbPinSeed(this: WvPinHost): Promise<boolean> {
        if (lpSeeding !== null) return lpSeeding;
        const run = (async () => {
            try {
                if (Zotero.Prefs.get(LP_SEEDED) === true) return false;
                await this._bmInit();
                // A read-only store writes nothing: marked now, the profile would never get its defaults.
                if (!this._bmDoc || this._bmReadOnly || Zotero.Prefs.get(LP_SEEDED) === true) return false;
                const have = new Set(this._bmFlatten().filter(b => b && b.jump).map(b => b.jump));
                const f = this._wvTbPinFolder(true);
                if (!f || !f.children) return false;
                f.children.unshift(...LJ_SECTIONS.filter(s => !have.has(s)).map(lpDefaultNode));
                Zotero.Prefs.set(LP_SEEDED, true);
                await this._bmPersistSilent();
                return true;
            }
            catch (e) { Zotero.debug("[Weavero] pins: seed err: " + wvTabSessionErrText(e)); return false; }
        })();
        lpSeeding = run;
        run.finally(() => { if (lpSeeding === run) lpSeeding = null; }).catch(() => {});
        return run;
    }

    /** Restore Default Bookmarks (Q2): each default missing from the toolbar folder put back at its place --
     *  after the defaults before it, else before the ones after it -- moved from wherever the store keeps it,
     *  else made again; the other pins untouched. One `_bmPersist` (one undo step). True when any came back. */
    async _wvTbPinRestoreDefaults(this: WvPinHost): Promise<boolean> {
        try {
            await this._bmInit();
            if (!this._bmDoc) return false;
            const f = this._wvTbPinFolder(true);
            if (!f || !f.children) return false;
            const kids = f.children;
            const order = (n: WvPinNode) => n && n.jump ? LJ_SECTIONS.indexOf(n.jump) : -1;
            let changed = false;
            LJ_SECTIONS.forEach((s, k) => {
                if (kids.some(c => c && c.jump === s)) return;
                let node: WvPinNode | null = null;
                const old = this._bmFlatten().find(b => b && b.jump === s);
                const loc = old ? this._bmLocate(old.id) : null;
                if (loc) { loc.parentArr.splice(loc.index, 1); node = loc.entry; }
                if (!node) node = lpDefaultNode(s);
                let at = -1;
                kids.forEach((c, i) => { const o = order(c); if (o >= 0 && o < k) at = i + 1; });
                if (at < 0) { const i = kids.findIndex(c => order(c) > k); at = i >= 0 ? i : 0; }
                kids.splice(at, 0, node);
                changed = true;
            });
            if (changed) await this._bmPersist();
            return changed;
        }
        catch (e) { Zotero.debug("[Weavero] pins: restore err: " + wvTabSessionErrText(e)); return false; }
    }

    /** Every default is in the toolbar folder: Restore Default Bookmarks would change nothing, so row 1's menu
     *  greys it out (MJT 2026-12-07 ~17:35, "Greyed out (Recommended)"). Reads what `_wvTbPinRestoreDefaults`
     *  reads; an unread store counts as "not all in" (the entry stays usable). */
    _wvTbPinDefaultsIn(this: WvPinHost): boolean {
        try {
            if (!this._bmDoc) return false;
            const f = this._wvTbPinFolder(false);
            const kids = f && f.children ? f.children : [];
            return LJ_SECTIONS.every(s => kids.some(c => c && c.jump === s));
        }
        catch (e) { return false; }
    }

    /** `id` is a bookmark of the toolbar folder (directly: what row 1 draws). */
    _wvTbPinIsPinned(this: WvPinHost, id: string): boolean {
        const f = this._wvTbPinFolder(false);
        return !!f && !!f.children && f.children.some(c => c && c.id === id);
    }

    /** Pin to Toolbar: the bookmark moved to the end of the toolbar folder (made if needed), one
     *  `_bmPersist` (one undo step). */
    async _wvTbPinAdd(this: WvPinHost, id: string): Promise<boolean> {
        try {
            await this._bmInit();
            if (this._wvTbPinIsPinned(id)) return true;
            const loc = this._bmLocate(id);
            if (!loc || loc.entry.type === "folder") return false;
            const f = this._wvTbPinFolder(true);
            if (!f || !f.children) return false;
            const at = loc.parentArr.indexOf(loc.entry);
            if (at >= 0) loc.parentArr.splice(at, 1);
            f.children.push(loc.entry);
            await this._bmPersist();
            return true;
        }
        catch (e) { Zotero.debug("[Weavero] pins: add err: " + wvTabSessionErrText(e)); return false; }
    }

    /** A drop of `id` on the pin `beforeID`: the bookmark (pinned or not) placed right before it in the
     *  toolbar folder. One `_bmPersist`. */
    async _wvTbPinMove(this: WvPinHost, id: string, beforeID: string): Promise<boolean> {
        try {
            await this._bmInit();
            if (!id || id === beforeID) return false;
            const loc = this._bmLocate(id);
            const f = this._wvTbPinFolder(true);
            if (!loc || !f || !f.children || loc.entry.type === "folder") return false;
            const from = loc.parentArr.indexOf(loc.entry);
            if (from >= 0) loc.parentArr.splice(from, 1);
            const at = f.children.findIndex(c => c && c.id === beforeID);
            if (at >= 0) f.children.splice(at, 0, loc.entry);
            else f.children.push(loc.entry);
            await this._bmPersist();
            return true;
        }
        catch (e) { Zotero.debug("[Weavero] pins: move err: " + wvTabSessionErrText(e)); return false; }
    }

    /** Remove from Toolbar: the bookmark back at the list's top level, right after the toolbar folder;
     *  the bookmark itself kept (a default too: Restore Default Bookmarks takes it back). One
     *  `_bmPersist` (one undo step). */
    async _wvTbPinRemove(this: WvPinHost, id: string): Promise<boolean> {
        try {
            await this._bmInit();
            const f = this._wvTbPinFolder(false);
            if (!f || !f.children) return false;
            const i = f.children.findIndex(c => c && c.id === id);
            if (i < 0) return false;
            const [bm] = f.children.splice(i, 1);
            const root = this._bmRootArray();
            const at = root.indexOf(f);
            root.splice(at < 0 ? 0 : at + 1, 0, bm);
            await this._bmPersist();
            return true;
        }
        catch (e) { Zotero.debug("[Weavero] pins: remove err: " + wvTabSessionErrText(e)); return false; }
    }

    /** A drop on row 1: a bookmark of the list is pinned (on a pin: moved before it); Zotero rows become
     *  bookmarks made straight in the toolbar folder (before the pin dropped on, else at the end) -- one
     *  write. */
    async _wvTbPinDrop(this: WvPinHost, ev: DragEvent): Promise<void> {
        try {
            const dt = ev.dataTransfer;
            if (!dt) return;
            await this._bmInit();
            const t = ev.target as Element | null;
            const onPin = t && typeof t.closest === "function" ? t.closest(".wv-lt-pin") : null;
            const beforeID = onPin ? onPin.getAttribute("data-wv-bm-id") || "" : "";
            const bmID = dt.getData(LP_BM_DRAG) || "";
            const plain = dt.getData("text/plain") || "";
            const id = bmID || (plain.startsWith("wv-") &&this._bmLocate(plain) ? plain : "");
            if (id) {
                if (beforeID && beforeID !== id) await this._wvTbPinMove(id, beforeID);
                else await this._wvTbPinAdd(id);
                return;
            }
            const root = this._bmRootArray();
            const before = root.length;
            let added = 0;
            for (const n of lpIds(dt.getData("zotero/item"))) { const it = Zotero.Items.get(n); if (it && this._bmAddItemSync(it)) added++; }
            for (const n of lpIds(dt.getData("zotero/collection"))) { const c = Zotero.Collections.get(n); if (c && this._bmAddCollectionSync(c)) added++; }
            for (const n of lpIds(dt.getData("zotero/search"))) {
                const s = Zotero.Searches.get(n);
                if (s && this._bmAddTreeRowSync("S" + n, s.libraryID, s.name, true)) added++;
            }
            for (const n of lpIds(dt.getData("weavero/library"))) { if (this._bmAddLibrarySync(n)) added++; }
            if (!added) return;
            // The adders push at the list's end: move what they pushed into the toolbar folder.
            const made = root.splice(before, root.length - before);
            const f = this._wvTbPinFolder(true);
            if (!f || !f.children) root.push(...made);
            else {
                const at = beforeID ? f.children.findIndex(c => c && c.id === beforeID) : -1;
                if (at >= 0) f.children.splice(at, 0, ...made);
                else f.children.push(...made);
            }
            await this._bmPersist();
        }
        catch (e) { Zotero.debug("[Weavero] pins: drop err: " + wvTabSessionErrText(e)); }
    }

    /** Row 1 takes a drop of a bookmark or of Zotero's rows, outside its other buttons. */
    _wvTbPinDragOver(this: WvPinHost, ev: DragEvent): boolean {
        try {
            const dt = ev.dataTransfer;
            const lbar = ev.currentTarget as Element | null;
            if (!dt || !lbar || !lbar.hasAttribute("data-wv-lt-jumps")) return false;
            const t = ev.target as Element | null;
            if (t && typeof t.closest === "function" && t.closest("toolbarbutton:not(.wv-lt-pin)")) return false;
            const types = Array.from(dt.types || []);
            const ok = types.includes(LP_BM_DRAG) || types.includes("text/plain") || LP_ZOTERO_DRAGS.some(k => types.includes(k));
            if (ok) ev.preventDefault();
            return ok;
        }
        catch (e) { return false; }
    }

    /** Row 1's pins for `lbar`, drawn from the toolbar folder into the jumps' box: built where missing, in
     *  the folder's order, stale ones removed, the defaults' sections followed (left-jumps.ts _wvLjSync),
     *  then fitted. The defaults are seeded first, once (Q1). Called by left-tabs.ts _wvLtEnsure and on
     *  every store write (_wvTbPinRefreshAll). */
    _wvTbPinSync(this: WvPinHost, win: WvPinWin, lbar: Element): void {
        try {
            const box = lpBox(lbar);
            if (!box) return;
            if (!this._bmDoc) {
                this._bmInit().then(() => { const p = wvLivePlugin() as WvPinHost | null; if (p) p._wvTbPinRefreshAll(); }).catch(() => {});
                return;
            }
            // Its silent write redraws every row 1 (bookmarks.ts _bmPersist).
            if (Zotero.Prefs.get(LP_SEEDED) !== true) this._wvTbPinSeed().catch(() => {});
            const doc = win.document;
            const sfx = String(lbar.id || "").slice("wv-lt-bar".length);
            if (!LP_RO.has(box) && win.ResizeObserver) {
                const RO = win.ResizeObserver;
                const ro = new RO(() => { try { const p = wvLivePlugin() as WvPinHost | null; if (p && box.parentNode) p._wvTbPinFit(box.parentNode as Element); } catch (e) {} });
                ro.observe(box);
                LP_RO.set(box, ro);
            }
            const want = lpDrawn(this._wvTbPinFolder(false));
            const have = new Map<string, Element>();
            for (const b of Array.from(box.querySelectorAll(":scope > .wv-lt-pin"))) have.set(b.getAttribute("data-wv-bm-id") || "", b);
            const letters = lpLetters(doc, want);
            let prev: Element | null = null;
            for (const bm of want) {
                let b = have.get(bm.id) || null;
                have.delete(bm.id);
                if (b && (b.getAttribute("data-wv-lt-jump") || "") !== (bm.jump || "")) { b.remove(); b = null; }
                if (!b) {
                    b = doc.createXULElement("toolbarbutton");
                    b.className = "zotero-tb-button wv-lt-pin" + (bm.jump ? " wv-lt-jump wv-lt-jump-" + bm.jump : "");
                    b.setAttribute("data-wv-bm-id", bm.id);
                    if (bm.jump) b.setAttribute("data-wv-lt-jump", bm.jump);
                    b.setAttribute("tabindex", "-1");
                    const id = bm.id;
                    const btn = b;
                    b.addEventListener("command", (ev: Event) => {
                        try {
                            const p = wvLivePlugin() as WvPinHost | null;
                            const loc = p ? p._bmLocate(id) : null;
                            if (!p || !loc) return;
                            const alt = !!(ev as Event & { altKey?: boolean }).altKey;
                            const e = loc.entry;
                            // A default: its section's jump; Alt: its Show Only (left-jumps.ts).
                            if (e.jump) { lpGoing(btn, p._wvTbPinJump(e, { target: btn, altKey: alt }, win)); return; }
                            const col = lpColPane(win, btn);
                            if (alt && e.type === "collection" && col) { p._wvTbPinFolds(win, col, e).catch(() => {}); return; }
                            // Alt+click on another pin is its plain click (Q3 W1).
                            const went = Promise.resolve(p._bmActivateBookmark(e, alt ? { target: btn } : ev, win));
                            if (LP_PLACES.indexOf(e.type) >= 0) lpGoing(btn, went);
                            else went.catch(() => {});   // ignored: _bmActivateBookmark says its own errors
                        } catch (e) {}
                    });
                }
                b.id = "wv-lt-pin-" + bm.id + sfx;
                const title = lpTitle(bm);
                if (b.getAttribute("tooltiptext") !== title) b.setAttribute("tooltiptext", title);
                if (b.getAttribute("aria-label") !== title) b.setAttribute("aria-label", title);
                if (!bm.jump) {
                    // A default's icon comes from the jumps' rules (left-jumps.ts LJ_CSS), per theme.
                    const ic = this._bmIconInfo(bm, win);
                    const mark = letters.get(bm.id);
                    const img = mark ? mark.image : ic && ic.image ? ic.image : "";
                    for (const [k, v] of [["data-wv-pin-letter", mark && mark.text], ["data-wv-pin-kind", mark && mark.kind]] as const) {
                        if (!v) b.removeAttribute(k);
                        else if (b.getAttribute(k) !== v) b.setAttribute(k, v);
                    }
                    // Through wvMenuImage, the bundle's one `image` writer (test/menu-icons-eager.spec.js).
                    if (b.getAttribute("image") !== img) { if (img) wvMenuImage(b, img); else b.removeAttribute("image"); }
                    const st = (b as HTMLElement).style;
                    const fill = ic && ic.fill ? ic.fill : "";
                    if (st.fill !== fill) st.fill = fill;
                }
                if (prev ? prev.nextElementSibling !== b : box.firstElementChild !== b) {
                    if (prev) prev.after(b);
                    else box.insertBefore(b, box.firstElementChild);
                }
                prev = b;
            }
            for (const b of have.values()) b.remove();
            const col = lpColPane(win, lbar);
            if (col) this._wvLjSync(lbar, this._wvBmpTreeOf(win, col));
            this._wvTbPinFit(lbar);
        }
        catch (e) { Zotero.debug("[Weavero] pins: sync err: " + wvTabSessionErrText(e)); }
    }

    /** The pins that fit row 1's room shown, the others marked over from the END (they head the ▾
     *  dropdown). The room is the box's own width (flex 1 from 0: what the row leaves), plus the
     *  Researchers button's while it is shown -- it yields first (plan §2) --, and the Suggested button's, which
     *  yields before it (suggested-toolbar.ts). A default whose section is not
     *  in the tree (`hidden`) takes no room. Reads first, writes last. */
    _wvTbPinFit(this: WvPinHost, lbar: Element): void {
        try {
            const box = lpBox(lbar);
            if (!box) return;
            const all = Array.from(box.querySelectorAll(":scope > .wv-lt-pin"));
            const pins = all.filter(b => !b.hasAttribute("hidden"));
            const pp = lbar.querySelector(':scope > toolbarbutton[id^="wv-pp-tb-button"]');
            const ppW = pp ? pp.getBoundingClientRect().width : 0;
            const sg = lbar.querySelector(':scope > toolbarbutton[id^="wv-sg-tb-button"]');
            const room = box.getBoundingClientRect().width + (lbar.hasAttribute("data-wv-pins-over") ? 0 : ppW) + (sg ? sg.getBoundingClientRect().width : 0);
            const first = !!sg && pins.length > Math.floor((room - (pp ? 2 : 1) * LP_W + 0.5) / LP_W);
            const withPp = Math.floor((room - (pp ? LP_W : 0) + 0.5) / LP_W);
            let n = pins.length;
            let over = false;
            if (pins.length > withPp) {
                over = true;
                n = Math.max(0, Math.floor((room + 0.5) / LP_W));
            }
            if (lbar.hasAttribute("data-wv-pins-over") !== (over && !!pp)) wvSetBoolAttr(lbar, "data-wv-pins-over", over && !!pp);
            if (lbar.hasAttribute("data-wv-pins-first") !== first) wvSetBoolAttr(lbar, "data-wv-pins-first", first);
            for (const b of all) {
                const i = pins.indexOf(b);
                const o = i >= n;
                if (b.hasAttribute("data-wv-pin-over") !== o) wvSetBoolAttr(b, "data-wv-pin-over", o);
            }
        }
        catch (e) {}
    }

    /** The bookmarks whose pins `lbar` cannot show (_wvTbPinFit), in the folder's order. */
    _wvTbPinOverflow(this: WvPinHost, lbar: Element | null): WvPinNode[] {
        const out: WvPinNode[] = [];
        try {
            const box = lbar ? lpBox(lbar) : null;
            if (!box) return out;
            for (const b of Array.from(box.querySelectorAll(":scope > .wv-lt-pin[data-wv-pin-over]"))) {
                const loc = this._bmLocate(b.getAttribute("data-wv-bm-id") || "");
                if (loc) out.push(loc.entry);
            }
        }
        catch (e) {}
        return out;
    }

    /** The ▾ dropdown's head (bookmarks.ts _bmRenderPopupTop): a row per pin row 1 cannot show, then a
     *  separator. A pick is the bookmark's own click. */
    _wvTbPinPopupRows(this: WvPinHost, doc: Document, win: WvPinWin, inner: Element, col: Element | null): void {
        try {
            const lbar = col ? col.querySelector(":scope > .wv-lt-bar") : null;
            const over = this._wvTbPinOverflow(lbar);
            if (!over.length) return;
            const dark = !!(doc.defaultView && doc.defaultView.matchMedia && doc.defaultView.matchMedia("(prefers-color-scheme: dark)").matches);
            for (const bm of over) {
                const r = wvHtmlEl(doc, "div", "wv-bm-row wv-bm-popup-top wv-bm-popup-pin", undefined, inner);
                r.id = "wv-bm-popup-pin-" + bm.id;
                r.setAttribute("role", "menuitem");
                r.setAttribute("data-wv-bm-id", bm.id);
                let src = "";
                if (bm.jump) src = LP_JUMP_ICON(bm.jump, dark);
                else { try { const ic = this._bmIconInfo(bm, win); src = ic && ic.image ? ic.image : ""; } catch (e) {} }
                // Never an <img> left on a URL that fails: the bookmark rows'
                // fallback, as bookmarks.ts _bmRowParts (an empty square,
                // menu audit 2026-12-13).
                const ic = wvHtmlEl(doc, "img", "wv-bm-popup-ico", undefined, r);
                ic.setAttribute("alt", "");
                ic.setAttribute("src", src || BM_FALLBACK_DATA_URI);
                ic.addEventListener("error", () => {
                    try {
                        if (ic.getAttribute("src") !== BM_FALLBACK_DATA_URI) ic.setAttribute("src", BM_FALLBACK_DATA_URI);
                    }
                    catch (_) {}
                });
                wvHtmlEl(doc, "span", "wv-bm-label", lpTitle(bm), r);
                const id = bm.id;
                r.addEventListener("click", (e: MouseEvent) => {
                    if (e.button !== 0) return;
                    const p = wvLivePlugin() as WvPinHost | null;
                    const loc = p ? p._bmLocate(id) : null;
                    if (!p || !loc) return;
                    try { p._bmHidePopup(win); } catch (_) {}
                    Promise.resolve(p._bmActivateBookmark(loc.entry, { target: col }, win)).catch(() => {});
                });
            }
            wvHtmlEl(doc, "div", "wv-bm-sep", undefined, inner);
        }
        catch (e) { Zotero.debug("[Weavero] pins: dropdown rows err: " + wvTabSessionErrText(e)); }
    }

    /** A default's click, from row 1 or any list (bookmarks.ts _bmActivateBookmark): its section's jump;
     *  with Alt, its Show Only (left-jumps.ts). In the collections pane it was clicked from, else the
     *  window's shown one. */
    async _wvTbPinJump(this: WvPinHost, bm: WvPinNode, event: WvPinEvent | null | undefined, win: WvPinWin | null | undefined): Promise<void> {
        try {
            if (!bm || !bm.jump || !win) return;
            const col = lpColPane(win, event ? event.target : null);
            if (!col) return;
            if (event && event.altKey) await this._wvLjShowOnly(win, col, bm.jump);
            else await this._wvLjJump(win, col, bm.jump);
        }
        catch (e) { Zotero.debug("[Weavero] pins: jump err: " + wvTabSessionErrText(e)); }
    }

    /** A default's menu head (bookmarks.ts _bmRowContextMenu): its section's Go to / Show Only / Show All,
     *  as row 1's menu gives them (left-jumps.ts _wvLjMenuEntries). */
    _wvTbPinJumpEntries(this: WvPinHost, win: WvPinWin, menu: Element, bm: WvPinNode): void {
        try {
            if (!bm || !bm.jump) return;
            this._wvLjMenuEntries(win, menu, lpColPane(win, null), bm.jump);
        }
        catch (e) {}
    }

    /** Alt+click on a collection pin (Q3 W1, "Folds only (Recommended)", MJT ~15:00): Zotero's own folds --
     *  the other sections and libraries collapsed, the collection selected (its parents opened by
     *  Zotero's selectByID), the siblings of it and of each parent collapsed; still rows, nothing hidden.
     *  The folds it replaced are kept for this tree; Alt+click on the same pin again puts them back (on
     *  another pin: back, then that pin's folds). One after the other on a tree: a second Alt+click before
     *  the first had kept the folds took the half-folded tree for the user's, and they were lost. */
    _wvTbPinFolds(this: WvPinHost, win: WvPinWin, colPane: Element, bm: WvPinNode): Promise<void> {
        const cv = this._wvBmpTreeOf(win, colPane);
        if (!cv) return Promise.resolve();
        const mine = Promise.resolve(LP_FOLDING.get(cv)).then(() => this._wvTbPinFoldsNow(win, colPane, bm, cv));
        LP_FOLDING.set(cv, mine);
        return mine;
    }

    async _wvTbPinFoldsNow(this: WvPinHost, win: WvPinWin, colPane: Element, bm: WvPinNode, cv: WvLjCv): Promise<void> {
        try {
            if (!cv._rowMap) return;
            const rec = LP_FOLDS.get(cv);
            if (rec) {
                LP_FOLDS.delete(cv);
                await this._wvTbPinFoldsBack(cv, rec);
                if (rec.pin === bm.id) return;
            }
            const c = typeof bm.libraryID === "number" && bm.collectionKey ? Zotero.Collections.getByLibraryAndKey(bm.libraryID, bm.collectionKey) : null;
            if (!c) return;
            const gst = typeof this._wvGfStateOf === "function" ? this._wvGfStateOf(cv) : null;
            const snap: WvPinFoldRec = { pin: bm.id, open: lpOpenIDs(cv), groupsFolded: gst ? !!gst.collapsed : null };
            const libRow = "L" + c.libraryID;
            const mine = wvLjSectionOfRow(cv.getRow && typeof cv._rowMap[libRow] === "number" ? cv.getRow(cv._rowMap[libRow]) : null)
                || (c.libraryID === Zotero.Libraries.userLibraryID ? "lib" : "groups");
            // The other sections first: a group fold moves the selection out of the groups.
            for (const s of LJ_SECTIONS) {
                if (s === mine || typeof cv._rowMap[this._wvLjRowID(s)] !== "number") continue;
                await this._wvLjFold(cv, s);
            }
            await this._wvLjOpen(cv, mine);
            // In Group Libraries, the other groups folded.
            if (mine === "groups" && cv._rows) {
                const others = cv._rows.map(r => r && r.id ? String(r.id) : "").filter(id => /^L\d+$/.test(id) && id !== libRow);
                for (const id of others) await lpSetOpen(cv, id, false);
            }
            await this._bmActivateBookmark(bm, { target: colPane }, win);
            // The siblings of the collection and of each of its parents.
            let node: WvPinColl | null = c;
            while (node) {
                const pid: number | false | null | undefined = node.parentID;
                const parent = pid ? Zotero.Collections.get(pid) as WvPinColl | null : null;
                const sibs = parent ? parent.getChildCollections() : Zotero.Collections.getByLibrary(c.libraryID).filter(x => !x.parentID);
                for (const sib of sibs) { if (sib && sib.id !== node.id) await lpSetOpen(cv, "C" + sib.id, false); }
                node = parent;
            }
            LP_FOLDS.set(cv, snap);
        }
        catch (e) { Zotero.debug("[Weavero] pins: folds err: " + wvTabSessionErrText(e)); }
    }

    /** The folds `rec` kept put back on `cv`: what is open now and was not, folded (deepest first), what
     *  was open, opened (parents first), until nothing changes; the Group Libraries line as it was. */
    async _wvTbPinFoldsBack(this: WvPinHost, cv: WvLjCv, rec: WvPinFoldRec): Promise<void> {
        try {
            if (rec.groupsFolded === false && typeof this._wvGfSetFolded === "function") await this._wvGfSetFolded(cv, false, true);
            for (let pass = 0; pass < 8; pass++) {
                let changed = false;
                const now = lpOpenIDs(cv);
                const extra = Array.from(now).filter(id => !rec.open.has(id) && id !== "HG")
                    .sort((a, b) => ((cv._rowMap && cv._rowMap[b]) || 0) - ((cv._rowMap && cv._rowMap[a]) || 0));
                for (const id of extra) { if (await lpSetOpen(cv, id, false)) changed = true; }
                for (const id of rec.open) { if (id !== "HG" && (await lpSetOpen(cv, id, true))) changed = true; }
                if (!changed) break;
            }
            if (rec.groupsFolded === true && typeof this._wvGfSetFolded === "function") await this._wvGfSetFolded(cv, true, true);
        }
        catch (e) { Zotero.debug("[Weavero] pins: folds back err: " + wvTabSessionErrText(e)); }
    }

    /** A pin's right-click: the bookmark's own menu (with Remove from Toolbar; a default's with its
     *  section's entries). */
    _wvTbPinMenu(this: WvPinHost, win: WvPinWin, pin: Element, ev: MouseEvent): void {
        try {
            const loc = this._bmLocate(pin.getAttribute("data-wv-bm-id") || "");
            if (!loc) return;
            ev.preventDefault();
            ev.stopPropagation();
            Promise.resolve(this._bmRowContextMenu(win, loc.entry, ev.screenX, ev.screenY)).catch(() => {});
        }
        catch (e) {}
    }

    /** Every window's row-1 pins drawn again once for a burst of store writes (bookmarks.ts _bmPersist). */
    _wvTbPinRefreshAll(this: WvPinHost): void {
        if (this._wvPinRefreshPending) return;
        this._wvPinRefreshPending = true;
        wvTimeout(() => {
            const p = wvLivePlugin() as WvPinHost | null;
            if (!p) return;
            p._wvPinRefreshPending = false;
            for (const w of wvMainWins() as WvPinWin[]) {
                try {
                    if (!w || w.closed) continue;
                    for (const lbar of Array.from(w.document.querySelectorAll("[id^='zotero-collections-pane'] > .wv-lt-bar"))) p._wvTbPinSync(w, lbar);
                } catch (e) {}
            }
        }, 30);
    }
}

const _lpDescriptors = Object.getOwnPropertyDescriptors(_LeftPinsMixin.prototype);
delete (_lpDescriptors as { constructor?: unknown }).constructor;
export const leftPinsMethods = _lpDescriptors;
