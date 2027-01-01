// A researcher page's PUBLICATIONS as a table (ppcols140 part 7, MJT 2026-12-20 15:33: "I would probably make columns
// so that the papers can be sorted more easily"; 15:34 he chose "Zotero-style table (Recommended)").
//   - Zotero's own VirtualizedTable (chrome/content/zotero/components/virtualized-table.jsx, the items list's),
//     mounted as the Researchers table is (people-table.ts _wvPeopleTableMount; Zotero's locateManager.jsx):
//     ReactDOM.createRoot on our box, React.createElement(VirtualizedTable, props).
//   - One line per paper: the References' mark first (in your libraries with a PDF, without, not there; pubcircle140,
//     MJT 2026-12-22 12:40), then the items list's columns and order (ptable140 cut 3, MJT 2026-12-20 22:54): Title
//     with the item type's icon, Creator (Zotero's firstCreator format), Year, Publication; Volume, Pages, Issue in the
//     column menu; then Cited, where Zotero puts its own non-text columns. A click on a title sorts, again
//     reverses (the arrow shows it; Year and Cited start with the newest / the most); a border dragged resizes; a
//     title dragged moves the column; a right-click on the titles opens the column menu (a checkmark per column,
//     Title always; Restore Default Columns). Widths, order, sort and the columns shown are kept in ONE pref,
//     `weavero.people.workColumns`, for every researcher's page. The Sort chip went: the titles sort.
//   - Every work is a row, no "N more" any more: the table is as tall as its rows up to WT_MAX_ROWS, then scrolls
//     inside (the virtual list draws only the rows in view).
//   - A click selects (the item pane beside shows the work: people-ipane.ts _wvPeopleIpFill); Up / Down / Home / End
//     / Page Up / Page Down move the selection (VirtualizedTable's own keys), Escape clears it; a double-click or
//     Enter opens the work; the Menu key, Shift+F10 or a right-click opens the References menu of a work in your
//     libraries; a middle-click opens it as before (people.ts _wvPeopleWorkOpen). A work you lack is a row too.
// The rows keep the list's names (`.wv-pp-work`, data-wv-pp-work, the cells' `.wv-pp-wmark`, `.wv-pp-wyear`,
// `.wv-pp-wtitle`...), so the selection's look and what reads a row are the same.
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr, wvTitleInto, wvTitlePlain } from "../lib/dom";
import { wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { wvAtIdentifier, type WvAtIds, type WvAtTarget } from "../lib/add-target";
import { WvPpWorkRowLike, wvPpAddIds, wvPpMarkDraw, wvPpRtOf, wvPpWorkRowOf } from "./people-ipane";
import { wvRtMarkEl, wvRtNow } from "./retraction";
import { wvPpSplitName } from "../lib/people-record";
import { wvPpLibPick } from "../lib/people-pick";
import { wvOpenHow, wvOpenTip } from "../lib/open-how";
import { WvPpFrom, wvPpFromSame } from "../lib/people-srctip";
import { wvPpCellTips, wvPpFromTip, wvPpFromTipOa, wvPpOwnTip } from "./people-srctip";
import { WvPaKid, WvPaLine, WvPaRow, wvPaKey, wvPaLevel, wvPaLines, wvPaOpenAt, wvPaParent, wvPaShown, wvPaStart } from "../lib/people-annots";
import { WvPaWork, wvPaLibs, wvPaRefresher, wvPaShownOf } from "./people-wannots";
import { wvPpAttOf, wvPpAttRank } from "./people-wkids";
import { wvRefWhere, wvRefWhereText } from "../lib/ref-line";
import { PmReact, PmReactDom, PmRoot, PmState, wvPmMount } from "./people-mount";
import { wvVtScrollTake } from "../lib/scroll-keep";

/** What the row's tooltip reads of an item and its attachments. */
interface WtItem {
    id: number;
    deleted?: boolean;
    dateAdded?: string;
    attachmentLinkMode?: number;
    isRegularItem(): boolean;
    isAttachment(): boolean;
    getField(f: string, unformatted?: boolean, includeBaseMapped?: boolean): string;
    getAttachments(includeTrashed?: boolean): number[];
    isPDFAttachment?(): boolean;
    isEPUBAttachment?(): boolean;
    isSnapshotAttachment?(): boolean;
}
interface WvZotero {
    Prefs: { get(k: string): unknown; set(k: string, v: unknown): void };
    ItemTypes: { getLocalizedString(t: string): string };
    Items: { get(id: number): WtItem | false | null | undefined };
    Libraries: { userLibraryID: number };
    Attachments: { LINK_MODE_LINKED_URL: number };
    Utilities: { cleanDOI(s: string): string | false | null };
    getString(k: string, args?: string[]): string;
    debug(s: string): void;
}
declare const Zotero: WvZotero;

/** What this file calls on VirtualizedTable's selection, its columns and the table. */
interface VtSelection {
    focused: number;
    count: number;
    selectEventsSuppressed: boolean;
    isSelected(i: number): boolean;
    select(i: number): void;
    toggleSelect(i: number): void;
    clearSelection(): void;
}
interface VtColumn { dataKey: string; hidden?: boolean; className?: string; sortDirection?: number }
interface VtTree {
    selection: VtSelection;
    _rowHeight?: number;
    _jsWindow?: { scrollOffset?: number; itemHeight?: number; scrollTo?(offset: number): void } | null;
    rerender?(): void;
    invalidate(): void;
    _resetColumns(): void;
    _getColumns(): VtColumn[];
    scrollToRow(i: number): void;
    focus(): void;
    updateFontSize?(): void;
}
type RequireFn = (m: string) => unknown;

/** Whether a line can open: a work with something in your libraries under it, a file with annotations. */
const holds = (l: WvPaLine<WvPpWtRow>): boolean => (l.a || l.none ? false : l.c ? l.c.anns.length > 0 : !!l.r.kidN);

/** A row's publication plus what the list draws of it (people.ts WvPpWorkRow). */
export interface WvPpWtRow extends WvPpWorkRowLike {
    icon: string;
    /** How many annotations its copies in your libraries hold (annrows140), and how many attachments and notes. */
    annN?: number;
    kidN?: number;
    /** `ids` are attachments and notes under it, all to open (_wvPeopleWtActivate). */
    sub?: boolean;
}

/** The day the works shown around `el` were read from OpenAlex (people.ts _wvPeopleRenderWorks). */
const wtDate = (el: Element): string => { const s = el.closest("[data-wv-pp-date]"); return (s && s.getAttribute("data-wv-pp-date")) || ""; };

/** Whose value a cell shows (lib wvPpFromSame): OpenAlex's work (Europe PMC's when only it lists it), your item's field, or both when they say the same;
 *  [] for a column that shows neither (the mark, Cited, which says it itself). */
function wtFrom(r: WvPpWorkRowLike, col: string, day: string): WvPpFrom[] {
    const w = r.w;
    let item: WtItem | null = null;
    try { item = (r.ids && r.ids.length ? Zotero.Items.get(r.ids[0]) : null) || null; } catch (e) {}
    const f = (name: string): string | null => { try { return item ? String(item.getField(name, false, true) || "") : null; } catch (e) { return null; } };
    const ep = r.epmc && r.epmc.own ? r.epmc : null;
    const same = (shown: string, oa: string, own: string | null) => wvPpFromSame(shown, r.noOa && !ep ? null : oa, own, ep ? ep.date : day, ep ? "epmc" : undefined);
    switch (col) {
        case "title": { const t = w.title || w.doi || w.id; return same(t, t, f("title")); }
        case "year": { const y = w.year ? String(w.year) : ""; return same(y, y, f("year")); }
        case "authors": return same(wvPpWtCreator(r), wvPpWtCreator({ ids: null, w }), f("firstCreator"));
        case "venue": return same(r.venue, w.venue || "", f("publicationTitle"));
        case "volume": case "issue": case "pages": return same(r[col], w[col] || "", f(col));
    }
    return [];
}

/** The attachment or note shown at the right of the table `host` is being typed in, and `lines` no longer have it: the
 *  word searched for was just edited out of it. Its editor stays as long as the keyboard is there, else it went in the
 *  middle of a sentence (safe141, 2026-12-23). Guard: test/people-attrows.spec.js. */
function typedGone(host: Element, lines: ReadonlyArray<{ c?: { id: number } | null }>): boolean {
    const sec = host.closest("[data-wv-pp-sec='works']"), ae = host.ownerDocument.activeElement;
    const box = ae && ae.closest("note-editor, input, textarea, [contenteditable='true']") ? ae.closest(".wv-pp-ip-zot") : null;
    if (!sec || !box || !sec.contains(box)) return false;
    const id = Number(box.getAttribute("data-wv-pp-ip-kid"));
    const it = Zotero.Items.get(id) as { deleted?: boolean } | false | null | undefined;
    return !!it && !it.deleted && !lines.some((l) => !!l.c && l.c.id === id);
}

/** What the view remembers of the selection: the work (its id), and under it the line selected (`sub`, the attachment's,
 *  note's or annotation's item) with the file that holds an annotation (`up`); several rows: every line's key. */
interface WtSel { rec: string; id: string; ids?: string[]; sub?: number; up?: number }
/** The row the keys are on (Zotero's `focused`), selected or not: Space takes it out of the selection, Ctrl+arrow leaves it.
 *  Its key, those of the lines that hold it, and the selection it was with (`of`): one set by others since, it says no more. */
interface WtAt { of: WtSel | null; rec: string; key: string; up: string[] }
const keyOf = (l: WvPaLine<WvPpWtRow>): string => wvPaKey(l, (r) => r.w.id);

/** What the table calls on the plugin. */
interface WtHost {
    _wvWireTag(): string;
    _wvPeopleViewOf(win: Window): { wsel?: WtSel | null; wat?: WtAt | null } | null;
    _wvPeopleIpFill(win: Window, ip: HTMLElement, data: { r: WvPpWorkRowLike } | null): void;
    _wvPeopleWorkMenu(win: Window, row: HTMLElement, at: number[] | null): void;
    _wvPeopleIpMulti(win: Window, ip: HTMLElement, count: number): void;
    _wvPeopleMenuAt(win: Window, id: string, anchor: Element | null, x: number, y: number, fill: (pop: Element) => void): Element | null;
    _wvCitingOwnEntries(doc: Document, pop: Element, rows: ReadonlyArray<WvPpWorkRowLike>): void;
    _wvPaToggle(wk: object, r: WvPaWork, c: WvPaKid | null, draw: () => void, open?: boolean): Promise<boolean>;
    _wvPaToggleAll(wk: object, rows: readonly WvPaWork[], open: boolean, draw: () => void): Promise<void>;
    _wvPaRowDraw(doc: Document, div: HTMLElement, a: WvPaRow): void;
    _wvPaKidDraw(doc: Document, div: HTMLElement, c: WvPaKid, libs: boolean): HTMLElement;
    _wvPaKidPane(win: Window, ip: HTMLElement, c: WvPaKid): void;
    _wvPaDrag(e: DragEvent, ids: number[], image: Element): void;
    _wvPaOpen(a: WvPaRow): Promise<boolean>;
    _wvPaPane(win: Window, ip: HTMLElement, r: WvPaWork, a: WvPaRow): void;
    _wvPpAttCell(doc: Document, cell: HTMLElement, ids: readonly number[] | null): void;
    _wvPpAttLook(rows: ReadonlyArray<{ ids: number[] | null }>): Promise<boolean>;
    _wvPpKidMenu(win: Window, ids: number[], x: number, y: number): Promise<Element | null>;
    _wvAmTarget(win: Window): WvAtTarget;
    _wvAmTargetName(t: WvAtTarget): string;
    _wvAmEntryImage(win: Window): string;
    _wvAmAddMany(win: Window, list: Array<{ ids: WvAtIds | null; hint: string }>): Promise<unknown>;
}
type WtLive = WtHost & _PeopleWtableMixin;
const live = (): WtLive | null => wvLivePlugin() as WtLive | null;

/** The table's id: its rows are `<id>-row-<n>`, its width rules in a `<style class="<id>-style">` it adds to the
 *  document. One researcher's page per window, so one table per window. */
export const WV_PP_WTABLE_ID = "wv-pp-wtbl";
export const WV_PP_WT_PREF = "weavero.people.workColumns";
const MENU_WCOLS = "wv-pp-wcolmenu";
/** The menu of several selected rows (issue #86). */
const WV_PP_WMULTI_MENU = "wv-pp-wmulti-menu";

/** Show in Library's items for the selected rows `rows`: one library's (lib/people-pick.ts). */
function wvPpWtLibPick(rows: ReadonlyArray<{ ids: number[] | null }>): number[] {
    let user = 1;
    try { user = Number(Zotero.Libraries.userLibraryID); } catch (e) {}
    return wvPpLibPick(rows, (id: number) => { try { const it = Zotero.Items.get(id); return it ? Number((it as unknown as { libraryID: number }).libraryID) : null; } catch (e) { return null; } }, user);
}
/** The columns, in their default order. The In Your Libraries mark first, left of the title and its type icon
 *  (pubcircle140, MJT 2026-12-22 12:40: "I am use to seeing the circle on the left"), as in the References rows, the
 *  citation popup and the PDF's margin (refs.ts, MJT 2026-11-20: "The circle should go to the left of the references");
 *  from 20 to 22 December it sat before Cited, with Zotero's non-text columns, and that reason yields to his word.
 *  Then the items list's for the same data (ptable140 cut 3, MJT 2026-12-20 22:54:
 *  "Use the same columns and same format for authors as in the items tree of the library"), in Zotero's order
 *  (itemTreeColumns.jsx COLUMNS: title, firstCreator, ..., year, ..., publicationTitle, ..., volume, ..., pages, issue,
 *  ..., then its non-text columns, hasAttachment and numNotes, at the end): Title, Creator ("authors"), Year,
 *  Publication ("venue"), Volume, Pages, Issue; then Cited (a count, as Notes) where Zotero puts its own non-text
 *  columns, and before it Annotations (annrows140: how many the work's copies hold, under Zotero's annotation icon, as
 *  its Notes column wears the note's) and, before that, Attachments (attrows140, people-wkids.ts). The data keys stay the table's (the cells' classes, the specs' names). */
export const WV_PP_WT_COLS = ["lib", "title", "authors", "year", "venue", "volume", "pages", "issue", "attach", "annots", "cited"] as const;
type WtCol = typeof WV_PP_WT_COLS[number];
const isCol = (k: string): k is WtCol => (WV_PP_WT_COLS as readonly string[]).includes(k);
/** Hidden until the user shows them from the column menu, as in the items list (Zotero shows Title, Creator and
 *  Attachments by default; Year and Publication are kept shown here, the page's own data since ppcols140). */
const WT_HIDDEN_DEFAULT = new Set<WtCol>(["volume", "pages", "issue"]);
/** Each column's share of the width (Zotero's: Title 4, Creator 1, Publication 1); the fixed ones' widths. */
const WT_FLEX: Record<WtCol, number> = { title: 4, authors: 1.5, year: 0, venue: 1.5, volume: 0, pages: 0, issue: 0, lib: 0, attach: 0, annots: 0, cited: 0 };
const WT_WIDTH: Partial<Record<WtCol, number>> = { year: 60, volume: 60, pages: 80, issue: 56, lib: 18, attach: 32, annots: 32, cited: 64 };
/** The pref's form: a stored order (ordinals) from before this version is dropped once, so the new default order
 *  shows; widths, sort and the columns shown stay. 2: ptable140 cut 3's order; 3: the mark first (pubcircle140). */
const WT_PREF_V = 3;
/** The columns whose first click sorts the most / the newest first. */
const WT_REVERSE = new Set<WtCol>(["year", "annots", "cited"]);
/** How many rows the table shows before it scrolls inside. */
export const WT_MAX_ROWS = 20;

/** Each main window's table: our box (kept across the page's redraws, so the table keeps its scroll and is not
 *  mounted again), React's root, the VirtualizedTable once mounted, the rows it shows, what they belong to, and what
 *  the page gives it: how to open a row, and its redraw after a sort. */
interface WtState extends PmState {
    host: HTMLElement;
    root: PmRoot | null;
    tree: VtTree | null;
    rows: WvPpWtRow[];
    /** What the list draws: each work, then what is under it while it is open (annrows140, attrows140). */
    lines: WvPaLine<WvPpWtRow>[];
    /** The view that holds what is open (people-wannots.ts wvPaOf). */
    wk: object | null;
    rec: string;
    tag: string;
    hidden: string;
    open: (r: WvPpWtRow, e: MouseEvent | KeyboardEvent, el: Element | null) => void;
    resort: () => void;
    /** While _wvPeopleWtRestore sets the selection: the selection change it causes is its own, not the user's. */
    restoring?: boolean;
}
const wtables = new WeakMap<Window, WtState>();

/** The table of `win` taken down: React's root unmounted, our box, its width sheet and its column menu removed. */
export function wvPpWtableDrop(win: Window) {
    const st = wtables.get(win);
    wtables.delete(win);
    wvPaRefresher(win, null);
    try { if (st && st.root) st.root.unmount(); } catch (e) {}
    try { if (st && st.host) st.host.remove(); } catch (e) {}
    try {
        const doc = win && win.document;
        const sheet = doc && doc.querySelector("style." + WV_PP_WTABLE_ID + "-style");
        if (sheet) sheet.remove();
        const p = doc && doc.getElementById(MENU_WCOLS);
        if (p) { try { (p as unknown as { hidePopup(): void }).hidePopup(); } catch (er) {} p.remove(); }
    } catch (e) {}
}

/** An error's text for a debug line (its message, else the value itself). */
export function wvPpWtErr(e: unknown): string {
    const m = e && typeof e === "object" ? (e as { message?: unknown }).message : e;
    if (typeof m === "string") return m;
    if (typeof m === "number" || typeof m === "boolean") return String(m);
    return JSON.stringify(m) || "";
}

/** The choices kept in `weavero.people.workColumns`, what is valid of them: per column a width, an ordinal, a sort
 *  direction (1 / -1), and `shown` once the user showed or hid it (Title always shows). `cols`: another table's columns. */
export function wvPpWtColsParse(json: unknown, cols: readonly string[] = WV_PP_WT_COLS): Record<string, { width?: number; ordinal?: number; sortDirection?: number; shown?: boolean }> {
    let o: unknown = null;
    try { o = typeof json === "string" ? JSON.parse(json || "{}") : json; } catch (e) { o = null; }
    const out: Record<string, { width?: number; ordinal?: number; sortDirection?: number; shown?: boolean }> = {};
    if (!o || typeof o !== "object" || Array.isArray(o)) return out;
    const src = o as Record<string, unknown>;
    for (const k of cols) {
        const s = src[k] as Record<string, unknown> | undefined;
        if (!s || typeof s !== "object") continue;
        const e: { width?: number; ordinal?: number; sortDirection?: number; shown?: boolean } = {};
        if (typeof s.width === "number" && isFinite(s.width) && s.width > 0) e.width = s.width;
        if (typeof s.ordinal === "number" && isFinite(s.ordinal)) e.ordinal = s.ordinal;
        if (s.sortDirection === 1 || s.sortDirection === -1) e.sortDirection = s.sortDirection;
        if (typeof s.shown === "boolean" && k !== "title") e.shown = s.shown;
        if (Object.keys(e).length) out[k] = e;
    }
    return out;
}
/** The stored choices, an order kept before WT_PREF_V dropped (its widths, sort and columns shown kept). */
export function wvPpWtColsRead(raw: unknown): ReturnType<typeof wvPpWtColsParse> {
    const s = wvPpWtColsParse(typeof raw === "string" && raw ? raw : "{}");
    let v = 0;
    try { const o = JSON.parse(typeof raw === "string" && raw ? raw : "{}"); v = o && typeof o === "object" ? Number(o.v) || 0 : 0; } catch (e) {}
    if (v < WT_PREF_V) {
        for (const k of Object.keys(s)) { delete s[k].ordinal; if (!Object.keys(s[k]).length) delete s[k]; }
    }
    return s;
}
const colsStored = () => { try { return wvPpWtColsRead(Zotero.Prefs.get(WV_PP_WT_PREF)); } catch (e) { return wvPpWtColsParse("{}"); } };
const colsSave = (o: Record<string, unknown>) => { try { Zotero.Prefs.set(WV_PP_WT_PREF, JSON.stringify(Object.assign({ v: WT_PREF_V }, o))); } catch (e) {} };

/** The sort the columns hold: one column, 1 up or -1 down; the newest first by default. */
export function wvPpWtSortOf(): { col: WtCol; dir: number } {
    const s = colsStored();
    for (const k of WV_PP_WT_COLS) { const e = s[k]; if (e && e.sortDirection) return { col: k, dir: e.sortDirection }; }
    return { col: "year", dir: -1 };
}

/** `rows` in the order of `sort` (a stable sort: OpenAlex's order within equal keys). A row with no value for the
 *  column (no year, no journal, no count) goes last either way. */
export function wvPpWtSortRows<T extends WvPpWtRow>(rows: T[], sort: { col: string; dir: number }, cmp: (a: string, b: string) => number): T[] {
    const d = sort.dir === 1 ? 1 : -1;
    const year = (r: T) => r.w.year || 0;
    // The Creator column sorts on what it shows (Zotero's firstCreator sort, itemTree.jsx: the creators' last names).
    const auth = (r: T) => wvPpWtCreator(r).replace(/[⁨⁩]/g, "");
    const field = (r: T, k: "volume" | "pages" | "issue") => String(r[k] || "");
    const KIND: Record<string, number> = { pdf: 0, nopdf: 1, web: 2 };
    const last = (a: boolean, b: boolean) => (a ? 0 : 1) - (b ? 0 : 1);
    const out = rows.slice();
    switch (sort.col) {
        case "lib": out.sort((a, b) => d * ((KIND[a.kind] ?? 3) - (KIND[b.kind] ?? 3)) || year(b) - year(a)); break;
        case "title": out.sort((a, b) => d * cmp(a.w.title || "", b.w.title || "")); break;
        case "authors": out.sort((a, b) => last(!!auth(a), !!auth(b)) || d * cmp(auth(a), auth(b)) || year(b) - year(a)); break;
        case "venue": out.sort((a, b) => last(!!a.venue, !!b.venue) || d * cmp(a.venue, b.venue) || year(b) - year(a)); break;
        case "volume": case "pages": case "issue": {
            const k = sort.col;
            // Numbers in numeric order ("9" before "10"), as the items list sorts these fields.
            const n = (s: string) => { const m = /\d+/.exec(s); return m ? Number(m[0]) : NaN; };
            out.sort((a, b) => {
                const sa = field(a, k), sb = field(b, k);
                const na = n(sa), nb = n(sb);
                return last(!!sa, !!sb) || d * ((isFinite(na) && isFinite(nb) && na !== nb ? na - nb : 0) || cmp(sa, sb)) || year(b) - year(a);
            });
            break;
        }
        case "attach": {
            const at = new Map(out.map((r) => [r, wvPpAttRank(wvPpAttOf(r.ids))]));
            out.sort((a, b) => d * (Number(at.get(a)) - Number(at.get(b))) || year(b) - year(a));
            break;
        }
        case "annots": out.sort((a, b) => last(!!a.annN, !!b.annN) || d * ((a.annN || 0) - (b.annN || 0)) || year(b) - year(a)); break;
        case "cited": out.sort((a, b) => {
            const ca = typeof a.w.cited === "number", cb = typeof b.w.cited === "number";
            return last(ca, cb) || d * ((ca ? Number(a.w.cited) : 0) - (cb ? Number(b.w.cited) : 0)) || year(b) - year(a);
        }); break;
        default: out.sort((a, b) => last(!!year(a), !!year(b)) || d * (year(a) - year(b)));
    }
    return out;
}

/** The citation of a row: "Journal 12 (3), 45–67", as every list writes it (lib/ref-line.ts). */
export function wvPpWtCite(r: { venue: string; volume: string; issue: string; pages: string; w?: { year: number | null } }): string {
    return wvRefWhereText(wvRefWhere({ year: String(r.w?.year || ""), journal: r.venue, volume: r.volume, issue: r.issue, pages: r.pages }));
}

/** The Creator column's words for a row, as the items list's (ptable140 cut 3): Zotero's firstCreator rule
 *  (xpcom/data/items.js getFirstCreatorFromData: one creator, the last name; two, "A and B" -- general.andJoiner, each
 *  name in bidi isolates --; three or more, "A et al." -- general.etAl). A work in your libraries shows its item's own
 *  firstCreator (which also takes the editors when there is no author); a work you lack builds it the same way from
 *  OpenAlex's authors (their count, nAuthors, decides between "and" and "et al."). The full list stays in the item
 *  pane beside the table. */
const wtCreators = new WeakMap<object, string>();
export function wvPpWtCreator(r: { ids: number[] | null; w: { authors?: string[]; nAuthors?: number } }): string {
    const had = wtCreators.get(r);
    if (had !== undefined) return had;
    let s = "";
    try {
        const item = r.ids && r.ids.length ? Zotero.Items.get(r.ids[0]) : null;
        if (item && item.isRegularItem()) s = String(item.getField("firstCreator") || "");
    }
    catch (e) {}
    if (!s) s = wvPpWtCreatorOf(r.w.authors || [], r.w.nAuthors || 0, (k, args) => { try { return String(Zotero.getString(k, args)); } catch (e) { return ""; } });
    wtCreators.set(r, s);
    return s;
}
/** Zotero's firstCreator from a list of full names (OpenAlex's display names) and their count. Pure, for the unit
 *  test: `str` gives general.andJoiner ("%S and %S") and general.etAl ("et al."). */
export function wvPpWtCreatorOf(names: string[], count: number, str: (k: string, args?: string[]) => string): string {
    const last = names.map((n) => wvPpSplitName(n).last || String(n || "").trim()).filter(Boolean);
    const n = Math.max(count || 0, last.length);
    if (!last.length) return "";
    if (n === 1) return last[0];
    if (n === 2 && last.length >= 2) {
        const a = "⁨" + last[0] + "⁩", b = "⁨" + last[1] + "⁩";
        return str("general.andJoiner", [a, b]) || a + " and " + b;
    }
    return last[0] + " " + (str("general.etAl") || "et al.");
}

/** A column's title, also its entry in the column menu. */
const colLabel = (k: WtCol): string => wvStr("weavero-people-wcol", { col: k }, null);

/** The table's columns for VirtualizedTable (itemTreeColumns.js's shape). A new array each time: the table builds its
 *  columns again when it gets another one. The mark's column wears a ring for its title (its name in the menu). */
function colDefs(React: PmReact): Array<Record<string, unknown>> {
    return WV_PP_WT_COLS.map((k) => {
        const c: Record<string, unknown> = {
            dataKey: k,
            label: colLabel(k),
            primary: k === "title" ? true : undefined,
            sortReverse: WT_REVERSE.has(k) ? true : undefined,
            minWidth: k === "lib" ? 18 : k === "attach" || k === "annots" ? 26 : k === "title" ? 120 : 40,
            zoteroPersist: ["width"],
        };
        if (WT_WIDTH[k]) { c.width = String(WT_WIDTH[k]); c.staticWidth = true; }
        else c.flex = WT_FLEX[k];
        if (k === "lib") {
            c.fixedWidth = true;
            c.iconLabel = React.createElement("span", { className: "wv-pp-wthmark", "aria-hidden": "true" });
        }
        if (k === "attach") {
            c.fixedWidth = true;
            c.iconLabel = React.createElement("span", { className: "wv-pp-wthattach", "aria-hidden": "true" });
        }
        // The count's source: in the title's tooltip, as in the cells'. (htmlLabel, not iconLabel: the sort's arrow stays.)
        // Zotero's column titles take no focus: this one does, for its tooltip (wvPpTipStop's, as React's props).
        if (k === "cited") {
            const tip = colLabel(k) + "\n" + wvPpFromTipOa("");
            c.htmlLabel = React.createElement("span", { className: "wv-pp-tipstop", title: tip, tabIndex: 0, role: "note", "aria-label": colLabel(k) }, colLabel(k));
        }
        if (k === "annots") c.iconLabel = React.createElement("span", { className: "wv-pp-wthannots", "aria-hidden": "true" });
        return c;
    });
}

export const WV_PP_WT_CSS = `
/* The table (ppcols140 part 7): as tall as its rows up to ${WT_MAX_ROWS} (--wv-pp-wth, set from the table's own row
   height), then it scrolls inside; Zotero's VirtualizedTable look (its header, rows, selection). */
.wv-pp-wtable { position: relative; display: flex; flex-direction: column; height: var(--wv-pp-wth, 240px); min-height: 0;
  border: 1px solid var(--fill-quinary, rgba(127,127,127,.3)); border-radius: 6px; overflow: hidden; background: var(--material-background, Canvas); }
.wv-pp-wtable[data-wv-pp-wempty] { display: none; }
.wv-pp-wtable > .virtualized-table { flex: 1 1 0; min-height: 0; }
/* Zotero's body padding (4px 8px 8px) is not in WindowedList's sums (scrollToRow, scrollTo's end: the border box's
   height): End left the last row 5 px under the edge. As Zotero's items list does under a pinned header
   (_item-tree.scss, has-sticky-section-headers): no top padding, the gap under the titles a margin, outside the scroll. */
.wv-pp-wtable .virtualized-table-body { min-height: 0; padding-top: 0; margin-top: 4px; }
/* The old list rows' box (people.ts .wv-pp-work: gap, padding, rounded, a hover tint) is not a table row's: Zotero's
   row look; the selection's fill stays people-ipane.ts's, the items list's own. */
.wv-pp-wtable .row.wv-pp-work { gap: 0; padding: 0; border-radius: 0; align-items: stretch; cursor: default; }
.wv-pp-wtable .virtualized-table-header .wv-pp-tipstop:focus-visible { outline-offset: -1px; }
/* The items list's stripes (ptable140 cut 2, MJT 2026-12-20 22:54: "the alternating background color of the rows, same
   as the items tree of the library"): Zotero's rule, scss/components/_item-tree.scss (.row.odd:not(.selected):
   --material-stripe; .row.even:not(.selected): --material-background; the theme's tokens, light and dark), on the
   odd / even classes VirtualizedTable gives every row (components/virtualized-table.jsx _renderItem), as the
   Researchers table does (people-table.ts). No hover tint, as the items list (people.ts .wv-pp-work's hover tint is
   the old list's); the selected row keeps people-ipane.ts's fill. */
.wv-pp-wtable .row.wv-pp-work.odd:not(.selected, [aria-selected="true"]),
.wv-pp-wtable .row.wv-pp-work.odd:not(.selected, [aria-selected="true"]):hover { background-color: var(--material-stripe); }
.wv-pp-wtable .row.wv-pp-work.even:not(.selected, [aria-selected="true"]),
.wv-pp-wtable .row.wv-pp-work.even:not(.selected, [aria-selected="true"]):hover { background-color: var(--material-background); }
/* The header leaves the rows' scrollbar its room, so that every title stays over its column (up to the bar's width apart
   without it): the items list's own rule (_item-tree.scss .virtualized-table-header), which Zotero's table alone loses in
   the comfortable density (_virtualized-table.scss: padding 0 8px). The Researchers list too (people-table.ts). */
:is(.wv-pp-wtable, .wv-pp-table) .virtualized-table .virtualized-table-header { padding-inline-end: calc(8px + var(--scrollbar-width, 0px)); }
.wv-pp-wtable .row .cell { display: flex; align-items: center; min-width: 0; }
/* In a table too narrow for its columns the cells stop shrinking where their titles do (_virtualized-table.scss .cell). */
.wv-pp-wtable .row .cell:not(.fixed-width) { min-width: 30px; }
.wv-pp-wtable .row .cell > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* The mark's column (pubcircle140): 18 px wherever it stands, the 10-px circle in its middle, no padding, in the header
   and in the rows alike: 12 px before the circle (the row's own 8 px and 4), 12 px to the type icon (4, and the title
   cell's 8). Zotero gives the first cell a width of its own (--extra-width, _virtualized-table.scss .cell:first-child:
   room for a twisty, less the padding that cell omits, -8 px in a table without twisties), which would cut this
   fixed column to 10 px when it is first. */
.wv-pp-wtable .cell.lib { --extra-width: 0px; padding: 0; justify-content: center; }
.wv-pp-wtable .virtualized-table-header .cell.lib > .label { padding: 0; }
/* First, its title is also pressed on the header's own 8 px before it, as the items list's first title
   (_item-tree.scss .cell:first-child::before). */
.wv-pp-wtable .virtualized-table-header .cell.lib:first-child::before { content: ""; position: absolute; inset-inline-start: -8px; width: 8px; height: 100%; }
.wv-pp-wtable .virtualized-table-header .cell.lib:first-child:hover::before { background: var(--material-mix-quinary); }
/* The border after it moves nothing (every column before it has a fixed width: VirtualizedTable _getResizeColumns gives
   up, and its _handleResizerDragStop leaves the table in its resizing state): a press there is the title's. */
.wv-pp-wtable .virtualized-table-header .cell.lib:first-child + .cell > .resizer { pointer-events: none; }
.wv-pp-wtable .row .cell.title { gap: 4px; }
.wv-pp-wtable .row .cell.title > .wv-pp-wicon { flex: none; width: 16px; height: 16px; margin: 0; align-self: center; }
/* The word "Title" starts over the titles' text, not over what stands before it (MJT 2026-12-22 12:41: "Improve the
   title column header alignement, same as in the library tab"). Zotero gives the header's FIRST cell the room of the
   icon (itemTree.jsx firstColumnExtraWidth 16 + 4, _virtualized-table.scss .cell:first-child > :first-child); here on
   the title's own cell, wherever the user drags it: the icon and the gap. */
.wv-pp-wtable { --wv-pp-wtlead: calc(16px + 4px); }
.wv-pp-wtable .virtualized-table-header .cell.title > .label { padding-inline-start: var(--wv-pp-wtlead); }
/* A work with something under it: the twisty's 16 px at the start of the first cell, whatever its column, and of its title
   (MJT 2026-12-26: "The expand arrows should always stay to the left, same as in the library tab"; virtualized-table.jsx
   _addIndentAndTwisty). It takes them from a wide column, as Zotero's; the narrow ones, of an icon alone, are wider by them. */
.wv-pp-wtable[data-wv-pp-wtree] .virtualized-table-header .cell:first-child > .label { padding-inline-start: 16px; }
.wv-pp-wtable[data-wv-pp-wtree] .virtualized-table-header .cell.title:first-child > .label { padding-inline-start: calc(16px + var(--wv-pp-wtlead)); }
.wv-pp-wtable[data-wv-pp-wtree] .cell.lib:first-child { --extra-width: 16px; }
.wv-pp-wtable[data-wv-pp-wtree] .cell:is(.attach, .annots):first-child { min-width: 48px !important; }
.wv-pp-wtable[data-wv-pp-wtree] .row .cell:is(.lib, .attach, .annots):first-child { justify-content: flex-start; }
.wv-pp-wtable[data-wv-pp-wtree] .row .cell:is(.lib, .attach, .annots):first-child > .wv-pp-wtw + * { margin-inline: auto; }
.wv-pp-wtable .row .cell.title > .wv-pp-wtw { margin-inline-end: -4px; }
.wv-pp-wtable .row .wv-pp-wmark { margin: 0; align-self: center; }
/* The cells' words are cut at their end (above); not the mark, whose library badge stands 3 px out of the dot. */
.wv-pp-wtable .row .cell > .wv-pp-wmark { overflow: visible; }
.wv-pp-wtable .row .wv-pp-wyear { width: auto; }
/* Every cell in the row's ink, as the items list's (ptable140 cut 3: its Creator, Year and Publication are not greyed;
   people.ts greys the old list's year, count and meta line). */
.wv-pp-wtable .row :is(.wv-pp-wyear, .wv-pp-wcited, .wv-pp-wauthors, .wv-pp-wvenue) { color: inherit; }
.wv-pp-wtable .row :is(.wv-pp-wyear, .wv-pp-wcited, .wv-pp-wvolume, .wv-pp-wpages, .wv-pp-wissue) { font-variant-numeric: tabular-nums; }
.wv-pp-wtable .row .wv-pp-wcited { align-self: center; }
/* A title is not a link in the table (ptable140 cut 1, MJT 2026-12-20 22:55: "Items are clickable, but it is not clear
   what the click will do"): a click selects, as on the items tree's titles (Zotero draws them in the row's ink, with the
   default cursor: scss/components/_virtualized-table.scss); the row's tooltip says what a double-click opens. people.ts
   gives .wv-pp-wtitle the link look of the lists whose title a click opens. */
.wv-pp-wtable .row .wv-pp-wtitle { color: inherit; cursor: default; }
.wv-pp-wtable .row .wv-pp-wtitle:hover { text-decoration: none; }
/* "Not in OpenAlex" after the title (popwin140 cut 2), and "not counted" on the You record's: kept whole, the title cut
   first; Zotero's secondary ink, a selected row's own ink (the items list's greyed cells take it too). */
.wv-pp-wtable .row .cell.title > :is(.wv-pp-wnooa, .wv-pp-wout) { flex: none; color: var(--fill-secondary, GrayText); font-size: 0.92em; }
.wv-pp-wtable .row.selected .cell.title > :is(.wv-pp-wnooa, .wv-pp-wout) { color: inherit; }
/* A paper you said is not yours: its whole row in that ink. */
.wv-pp-wtable .row[data-wv-pp-wout]:not(.selected) > .cell { color: var(--fill-secondary, GrayText); }
/* The mark column's title: the References' grey ring, the rows' own mark at the same size. */
.wv-pp-wthmark { display: inline-block; box-sizing: border-box; width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid var(--fill-secondary, GrayText); vertical-align: middle; }
`;

class _PeopleWtableMixin {
    /** The Publications table under `body`, showing `rows` (already searched, filtered and sorted) of the researcher
     *  `rec`: mounted once per window and researcher, moved into the page's new body at each draw (its scroll kept),
     *  else drawn again. `open` opens a row (double-click, Enter, middle-click); `resort` draws the list again after a
     *  title click changed the sort. Returns our box (`.wv-pp-wlist`). */
    _wvPeopleWtableShow(win: Window, body: HTMLElement, rec: string, rows: WvPpWtRow[],
        open: (r: WvPpWtRow, e: MouseEvent | KeyboardEvent, el: Element | null) => void, resort: () => void, wk?: object | null): HTMLElement {
        const P = this as unknown as WtLive;
        const doc = win.document;
        const tag = P._wvWireTag();
        let st = wtables.get(win);
        if (st && (st.tag !== tag || st.rec !== rec)) { wvPpWtableDrop(win); st = undefined; }
        if (st) wvVtScrollTake(st.tree);
        const fresh = !st;
        if (!st) {
            const host = wvHtmlEl(doc, "div", "wv-pp-wlist wv-pp-wtable", undefined) as HTMLElement;
            st = { host, root: null, tree: null, rows: [], lines: [], wk: null, rec, tag, hidden: "", open, resort };
            wtables.set(win, st);
        }
        st.rows = rows;
        st.wk = wk || null;
        this._wvPeopleWtLines(st);
        st.open = open;
        st.resort = resort;
        // Only when it is not there yet: put in again, an element loses the keys (2026-12-23, any item saved had the list
        // drawn again and its table lose them). Guard: test/people-works-focus.spec.js.
        if (st.host.parentElement !== body) body.appendChild(st.host);
        st.host.setAttribute("data-wv-pp-wshown", String(rows.length));
        wvSetBoolAttr(st.host, "data-wv-pp-wtree", !!wk && rows.some((r) => !!r.kidN));
        if (rows.length) st.host.removeAttribute("data-wv-pp-wempty"); else st.host.setAttribute("data-wv-pp-wempty", "true");
        this._wvPeopleWtSize(win);
        st.fails = 0;
        // Mounted once; again when that mount failed, our box out of the page at that moment (people-mount.ts).
        if (fresh || st.lost) this._wvPeopleWtMount(win, st, body);
        else {
            try {
                const tree = st.tree;
                if (tree) {
                    const vb = st.host.querySelector(".virtualized-table-body");
                    if (vb && tree._jsWindow) vb.scrollTop = tree._jsWindow.scrollOffset || 0;
                    const hidden = this._wvPeopleWtHiddenKey();
                    if (hidden !== st.hidden) { st.hidden = hidden; tree._resetColumns(); }
                    else tree.invalidate();
                }
            }
            catch (e) { Zotero.debug("[Weavero] people works table redraw err: " + wvPpWtErr(e)); }
        }
        this._wvPeopleWtRestore(win);
        // Sorted on the attachments while some were not looked at yet: once they are, the order again.
        if (rows.length && wvPpWtSortOf().col === "attach") {
            const s = st;
            P._wvPpAttLook(rows).then((some) => { if (some && live() && wtables.get(win) === s && s.rows === rows) s.resort(); })
                .catch((e: unknown) => Zotero.debug("[Weavero] people works attachments err: " + wvPpWtErr(e)));
        }
        return st.host;
    }

    /** Rows are about to come in among those shown (people-rest.ts): what puts the one under the pointer, else the first
     *  whole one in view, back where it was. The top of the list stays the top. */
    _wvPeopleWtAnchor(win: Window): () => void {
        const st = wtables.get(win), js = st && st.tree && st.tree._jsWindow;
        if (!st || !js || !js.itemHeight) return () => {};
        const h = js.itemHeight, top = js.scrollOffset || 0;
        const over = /-row-(\d+)$/.exec((st.host.querySelector(".row:hover") || { id: "" }).id);
        const i = over ? Number(over[1]) : top > 0 ? Math.ceil(top / h) : -1;
        const key = st.lines[i] ? keyOf(st.lines[i]) : "";
        return () => {
            const now = wtables.get(win), at = now === st && key ? st.lines.findIndex((l) => keyOf(l) === key) : -1;
            const w = st.tree && st.tree._jsWindow;
            if (at < 0 || at === i || !w || typeof w.scrollTo !== "function") return;
            try { w.scrollTo(top + (at - i) * h); } catch (e) {}
        };
    }

    /** What the list draws, from its works and what is open. */
    _wvPeopleWtLines(st: WtState) { const wk = st.wk; st.lines = wvPaLines(st.rows, (r) => wvPaShownOf(wk, r)); }

    /** The lines drawn again after a work opened or closed: the works stay, the selection follows its line; one on a
     *  line that went goes to the one that held it, as in the items list. */
    _wvPeopleWtRelines(win: Window) {
        const P = this as unknown as WtLive;
        const st = wtables.get(win);
        if (!st) return;
        this._wvPeopleWtLines(st);
        const v = P._wvPeopleViewOf(win);
        const ws = v && v.wsel;
        const has = (id: number | undefined) => !!id && st.lines.some((l) => keyOf(l) === "#" + id);
        if (ws && ws.sub && !has(ws.sub)) { ws.sub = has(ws.up) ? ws.up : undefined; ws.up = undefined; }
        const wa = v && v.wat, shown = (k: string) => st.lines.some((l) => keyOf(l) === k);
        if (wa && !shown(wa.key)) wa.key = wa.up.find(shown) || wa.key;
        this._wvPeopleWtSize(win);
        try { if (st.tree) st.tree.invalidate(); } catch (e) {}
        this._wvPeopleWtRestore(win);
    }

    /** The work or the file at line `i` opened or closed (the twisty, Left / Right, Enter's neighbours); `open` forces it. */
    async _wvPeopleWtToggle(win: Window, i: number, open?: boolean): Promise<void> {
        const P = this as unknown as WtLive;
        const st = wtables.get(win);
        const l = st ? st.lines[i] : undefined;
        if (!st || !l || l.a || !st.wk) return;
        await P._wvPaToggle(st.wk, l.r, l.c || null, () => { const lp = live(); if (lp && wtables.get(win) === st) lp._wvPeopleWtRelines(win); }, open);
    }

    /** Zotero's VirtualizedTable mounted on our box. */
    _wvPeopleWtMount(win: Window, st: WtState, body: HTMLElement) {
        try {
            const req = (win as unknown as { require?: RequireFn }).require;
            if (typeof req !== "function") throw new Error("no require");
            const React = req("react") as PmReact | null;
            const ReactDOM = req("react-dom") as PmReactDom | null;
            const m = req("components/virtualized-table") as { default?: unknown } | null;
            const VT = m && (m.default || m);
            if (!React || !ReactDOM || typeof ReactDOM.createRoot !== "function" || typeof VT !== "function") throw new Error("Zotero's VirtualizedTable is not available");
            st.hidden = this._wvPeopleWtHiddenKey();
            let width = 0;
            try { width = body.getBoundingClientRect().width; } catch (e) {}
            const S = () => wtables.get(win), first = !st.root;
            const props = (root: PmRoot): Record<string, unknown> => ({
                id: WV_PP_WTABLE_ID,
                label: wvStr("weavero-people-sec-works", null, null),
                showHeader: true,
                // Several rows at once (issue #86; popwin140 cut 2): Show in Library on the selection (_wvPeopleWtContext).
                multiSelect: true,
                columns: colDefs(React),
                containerWidth: width > 100 ? width : undefined,
                getRowCount: () => { const s = S(); return s ? s.lines.length : 0; },
                // A tree (annrows140): VirtualizedTable's own Left / Right open, close and go to the line that holds it
                // (virtualized-table.jsx _onKeyDown); its subclass VirtualizedTree only adds a twisty, in the first
                // cell whatever its column: ours too (_wvPeopleWtRow), but only while a work has something under it.
                role: "treegrid",
                isContainer: (i: number) => { const s = S(); const l = s && s.lines[i]; return !!(l && s.wk && holds(l)); },
                isContainerEmpty: () => false,
                isContainerOpen: (i: number) => { const s = S(); return !!s && wvPaOpenAt(s.lines, i); },
                getParentIndex: (i: number) => { const s = S(); return s ? wvPaParent(s.lines, i) : -1; },
                toggleOpenState: (i: number) => { const lp = live(); return lp ? lp._wvPeopleWtToggle(win, i) : undefined; },
                renderItem: (index: number, selection: VtSelection, oldDiv: HTMLElement | null, columns: VtColumn[]) => {
                    const lp = live();
                    return lp ? lp._wvPeopleWtRow(win, index, selection, oldDiv, columns) : (oldDiv || win.document.createElement("div"));
                },
                getRowString: (index: number) => { const s = S(); const l = s && s.lines[index]; if (!l) return ""; if (l.a) { const t = wvPaShown(l.a); return t.quote || t.note; } return wvTitlePlain(l.c ? l.c.title : String(l.r.w.title || "")); },
                getColumnPrefs: () => { const lp = live(); return lp ? lp._wvPeopleWtColPrefs() : {}; },
                storeColumnPrefs: (prefs: Record<string, Record<string, unknown>>) => { const lp = live(); if (lp) lp._wvPeopleWtColStore(prefs); },
                onColumnSort: (index: number, dir: number) => { const lp = live(); if (lp) lp._wvPeopleWtSort(win, index, dir); },
                onColumnPickerMenu: (e: MouseEvent) => { const lp = live(); if (lp) lp._wvPeopleWtColMenu(win, e); },
                onActivate: (e: MouseEvent | KeyboardEvent, indices: number[]) => { const lp = live(); if (lp && indices && indices.length) lp._wvPeopleWtActivate(win, indices[0], e, indices); },
                onItemContextMenu: (_e: Event, x: number, y: number) => { const lp = live(); if (lp) lp._wvPeopleWtContext(win, x, y); },
                onKeyDown: (e: KeyboardEvent) => { const lp = live(); return lp ? lp._wvPeopleWtKey(win, e) : true; },
                onSelectionChange: () => { const lp = live(); if (lp) lp._wvPeopleWtSel(win); },
                ref: (ref: VtTree | null) => { const s = S(); if (s && s.root === root) { s.tree = ref; if (ref) { const lp = live(); if (lp) { lp._wvPeopleWtSize(win); lp._wvPeopleWtRestore(win); } } } },
            });
            wvPmMount(win, React, ReactDOM, st, (root) => React.createElement(VT, props(root)), () => S() === st,
                () => { const lp = live(); if (lp) lp._wvPeopleWtMount(win, st, st.host.parentElement || body); });
            // Where the cell's text comes from, then the row's own line (srctip140).
            // Heard on our box, once, after React's own first root: its listeners stay there from one root to the next, and
            // the table writes a cell's tooltip on the same mouseover, which ours must come after.
            if (first) wvPpCellTips(st.host, (cell) => {
                const row = cell.closest<HTMLElement>("[data-wv-pp-work]"), d = row ? wvPpWorkRowOf.get(row) : undefined;
                const from = row && d ? wvPpFromTip(wtFrom(d.r, cell.getAttribute("data-wv-pp-col") || "", wtDate(row))) : "";
                return from && row ? [from, row.getAttribute("title")].filter(Boolean).join("\n") : "";
            });
        }
        catch (e) { Zotero.debug("[Weavero] people works table mount err: " + wvPpWtErr(e)); }
    }

    /** The table's height: its header and its rows, up to WT_MAX_ROWS (the row height the table took for Zotero's
     *  font size and density; 22 px until it is mounted), then it scrolls inside. Measured again once the titles have
     *  their height: React hands the table over before they are laid out, and a row's height in their place left the
     *  third row 2 px short under them (2026-12-23). */
    _wvPeopleWtSize(win: Window, tries = 0) {
        const st = wtables.get(win);
        if (!st) return;
        const rh = (st.tree && Number(st.tree._rowHeight)) || 22;
        let head = rh, pad = 12;
        try {
            const h = st.host.querySelector(".virtualized-table-header"); const hh = h ? h.getBoundingClientRect().height : 0; if (hh > 0) head = hh;
            else if (st.tree && tries < 60) win.requestAnimationFrame(() => { const lp = live(); if (lp && wtables.get(win) === st) lp._wvPeopleWtSize(win, tries + 1); });
        }
        catch (e) {}
        // The body's own padding and margin (Zotero's 8 px under the rows, our 4 px gap under the titles): 20 rows fit
        // without a scroll.
        try {
            const b = st.host.querySelector(".virtualized-table-body");
            if (b) { const cs = win.getComputedStyle(b); pad = ["paddingTop", "paddingBottom", "marginTop", "marginBottom"].reduce((t, k) => t + (parseFloat(cs[k as "paddingTop"]) || 0), 0); }
        }
        catch (e) {}
        const n = Math.min(Math.max(st.lines.length, 1), WT_MAX_ROWS);
        st.host.style.setProperty("--wv-pp-wth", Math.ceil(head + n * rh + pad + 2) + "px");
        // Its titles, the 4 px under them and three rows (fewer when it has fewer), its border: what the pane under it leaves.
        const grid = st.host.closest<HTMLElement>(".wv-pp-wgrid");
        if (grid) grid.style.setProperty("--wv-pp-wt3", (st.lines.length ? Math.ceil(head + 4 + Math.min(st.lines.length, 3) * rh + 2) : 0) + "px");
    }

    /** One row (VirtualizedTable's renderItem): the cells of the columns shown. The element comes back for the same
     *  index only (WindowedList.rerenderItem); its listeners, wired once, read the row from wvPpWorkRowOf. */
    _wvPeopleWtRow(win: Window, index: number, selection: VtSelection | null, oldDiv: HTMLElement | null, columns: VtColumn[]): HTMLElement {
        const doc = win.document;
        const st = wtables.get(win);
        let div = oldDiv;
        if (div) div.textContent = "";
        else {
            div = wvHtmlEl(doc, "div", "row wv-pp-work") as HTMLElement;
            this._wvPeopleWtRowWire(win, div);
        }
        const line = st ? st.lines[index] : undefined;
        const r = line ? line.r : undefined;
        div.classList.toggle("wv-pp-wann", !!(line && line.a));
        div.classList.toggle("wv-pp-wkid", !!(line && line.c && !line.a));
        div.classList.toggle("wv-pp-wdim", !!(line && line.dim));
        div.setAttribute("aria-level", String(line ? wvPaLevel(line) + 1 : 1));
        for (const a of ["data-wv-pp-wannot", "data-wv-pp-wkid", "data-wv-pp-wout", "aria-label", "aria-expanded", "draggable"]) div.removeAttribute(a);
        if (!r || !st || !line) { div.removeAttribute("data-wv-pp-work"); div.removeAttribute("title"); return div; }
        if (line.a) { this._wvPeopleWtAnnRow(win, div, line.r, line.a, index, selection, columns); return div; }
        if (line.c) { this._wvPeopleWtKidRow(win, st, div, line.r, line.c, index, selection, columns); return div; }
        const w = r.w;
        div.setAttribute("data-wv-pp-work", w.id);
        div.setAttribute("data-in", r.ids ? "true" : "false");
        wvSetBoolAttr(div, "data-wv-pp-wout", !!r.own && r.own.out);
        if (r.type) div.setAttribute("data-wv-pp-wtype", r.type); else div.removeAttribute("data-wv-pp-wtype");
        // What a double-click opens, one line through Gecko's tooltip (design §4.6; ptable140 cut 1, MJT 2026-12-20
        // 22:55: "there is no tooltip to say it"); a cell with words of its own (the mark, the type icon, Cited, a
        // tag after the title) shows those instead.
        const how = wvOpenHow(r);
        div.setAttribute("data-wv-pp-wopen", how);
        if (how) div.setAttribute("title", wvOpenTip(how));
        else div.removeAttribute("title");
        div.classList.toggle("selected", !!(selection && selection.isSelected(index)));
        div.classList.toggle("focused", !!(selection && selection.focused === index));
        const rowEl = div;
        wvPpWorkRowOf.set(div, { r, open: (e: MouseEvent | KeyboardEvent) => { const s = wtables.get(win); if (s) s.open(r, e, rowEl); } });
        for (const col of columns || []) {
            if (!col || col.hidden || !isCol(col.dataKey)) continue;
            const cell = wvHtmlEl(doc, "span", "cell " + (col.className || col.dataKey), undefined, div);
            cell.setAttribute("data-wv-pp-col", col.dataKey);
            // The twisty of what is under it, in the first cell as Zotero's; its room alone on a work without any, in a table
            // where one has some.
            if (cell === div.firstChild && st.host.hasAttribute("data-wv-pp-wtree")) this._wvPeopleWtTwisty(win, st, div, wvHtmlEl(doc, "span", "wv-pp-wtw", undefined, cell), index);
            switch (col.dataKey) {
                case "lib": {
                    const mk = wvHtmlEl(doc, "span", "wv-pp-wmark", undefined, cell);
                    wvPpMarkDraw(doc, mk, r);
                    break;
                }
                case "year": wvHtmlEl(doc, "span", "wv-pp-wyear", w.year ? String(w.year) : "", cell); break;
                case "title": {
                    cell.classList.add("primary");
                    const ic = wvHtmlEl(doc, "span", r.icon ? "icon icon-css icon-item-type wv-pp-wicon" : "wv-pp-wicon", undefined, cell);
                    if (r.icon) {
                        ic.setAttribute("data-item-type", r.icon);
                        try { ic.setAttribute("title", Zotero.ItemTypes.getLocalizedString(r.type) || r.type); } catch (e) {}
                    }
                    // Asked for the whole list (people.ts _wvPeopleWorksTools), which is drawn again when one is retracted.
                    const said = wvRtNow(wvPpRtOf(r));
                    if (said) cell.appendChild(wvRtMarkEl(doc, said));
                    const t = wvTitleInto(wvHtmlEl(doc, "span", "cell-text wv-pp-wtitle", undefined, cell) as HTMLElement, w.title || w.doi || w.id);
                    // No hover card nor link tooltip on a row (DEC-46 gesture): the item pane shows the work.
                    if (r.url) t.setAttribute("data-wv-url", r.url);
                    // Your copy found by the author's name, of no OpenAlex work (popwin140 cut 2): a muted tag after the
                    // title, kept whole while the title is cut (WV_PP_WT_CSS).
                    if (r.noOa) {
                        const tag = wvHtmlEl(doc, "span", "wv-pp-wnooa", wvStr(r.unread ? "weavero-people-works-unread" : "weavero-people-works-nooa", null, null), cell);
                        tag.setAttribute("data-wv-pp-nooa", "true");
                        wvPpOwnTip(tag, r.unread && !r.unread.total ? wvStr("weavero-people-works-unread-some", { from: r.epmc ? "epmc" : "name" }, null) : r.unread ? wvStr(r.epmc ? "weavero-people-works-unread-tip-epmc" : "weavero-people-works-unread-tip", { ...r.unread }, null) : wvStr(r.epmc ? "weavero-people-works-nooa-tip-epmc" : "weavero-people-works-nooa-tip", null, null));
                    }
                    if (r.own && r.own.out) {
                        const tag = wvHtmlEl(doc, "span", "wv-pp-wout", wvStr("weavero-citing-out", null, null), cell);
                        tag.setAttribute("data-wv-pp-out", "true");
                        wvPpOwnTip(tag, wvStr("weavero-citing-out-tip", null, null));
                    }
                    break;
                }
                // Creator: the items list's format (wvPpWtCreator); the whole list is in the item pane.
                case "authors": wvHtmlEl(doc, "span", "wv-pp-wauthors", wvPpWtCreator(r), cell); break;
                // Publication: the publication's name alone, as the items list's; volume, pages and issue have
                // their own columns (hidden at first, in the column menu as in Zotero's).
                case "venue": {
                    const v = wvHtmlEl(doc, "span", "wv-pp-wvenue", r.venue, cell);
                    const cite = wvPpWtCite(r);
                    if (cite) v.setAttribute("data-wv-pp-cite", cite);
                    break;
                }
                case "volume": case "pages": case "issue": wvHtmlEl(doc, "span", "wv-pp-w" + col.dataKey, r[col.dataKey] || "", cell); break;
                case "attach": (this as unknown as WtLive)._wvPpAttCell(doc, cell, r.ids); break;
                case "annots": {
                    if (!r.annN) break;
                    const n = wvHtmlEl(doc, "span", "wv-pp-wannots", String(r.annN), cell);
                    n.setAttribute("data-wv-pp-wannots", String(r.annN));
                    wvPpOwnTip(n, wvStr("weavero-people-ann-count", { count: r.annN }, null));
                    break;
                }
                case "cited": {
                    if (typeof w.cited !== "number") break;
                    const c = wvHtmlEl(doc, "span", "wv-pp-wcited", String(w.cited), cell);
                    c.setAttribute("data-wv-pp-cited", String(w.cited));
                    const day = wtDate(st.host);
                    // The count with its source and day in one line ("Cited 57 times (OpenAlex, 2026-12-20)"), as the item
                    // pane beside says it.
                    wvPpOwnTip(c, [day ? wvStr("weavero-people-ip-cited", { count: w.cited, date: day }, null) : wvStr("weavero-people-work-cited", { count: w.cited }, null) + "\n" + wvPpFromTipOa(""), div.getAttribute("title")].filter(Boolean).join("\n"));
                    break;
                }
            }
        }
        return div;
    }

    /** The twisty in `tw`, its room on the row `div` of line `index`: drawn when that line can open. */
    _wvPeopleWtTwisty(win: Window, st: WtState, div: HTMLElement, tw: HTMLElement, index: number) {
        if (!holds(st.lines[index])) return;
        const isOpen = wvPaOpenAt(st.lines, index) ? "true" : "false";
        tw.setAttribute("data-open", isOpen);
        div.setAttribute("aria-expanded", isOpen);
        wvHtmlEl(win.document, "span", undefined, undefined, tw);
        for (const t of ["mousedown", "dblclick"]) tw.addEventListener(t, (e: Event) => e.stopPropagation());
        tw.addEventListener("mouseup", (e: MouseEvent) => {
            e.stopPropagation();
            const lp = live();
            if (lp && e.button === 0) void lp._wvPeopleWtToggle(win, index).catch(() => {});
        });
    }

    /** What the lines under a work share: no work's marks, the selection, where they start (lib/people-annots.ts wvPaStart). */
    _wvPeopleWtSubRow(div: HTMLElement, index: number, selection: VtSelection | null, columns: VtColumn[]) {
        for (const k of ["data-wv-pp-work", "data-in", "data-wv-pp-wtype"]) div.removeAttribute(k);
        div.classList.toggle("selected", !!(selection && selection.isSelected(index)));
        div.classList.toggle("focused", !!(selection && selection.focused === index));
        const first = (columns || []).find((c) => c && !c.hidden);
        const at = wvPaStart(!!(first && first.dataKey === "lib"));
        for (const k of ["arrow", "gap", "ann"] as const) div.style.setProperty("--wv-pp-wsub-" + k, at[k] + "px");
    }

    /** The line of an attachment or a note `c` of the work `r` (people-wannots.ts draws its cells): its icon under the
     *  work's title, its twisty before it. */
    _wvPeopleWtKidRow(win: Window, st: WtState, div: HTMLElement, r: WvPpWtRow, c: WvPaKid, index: number, selection: VtSelection | null, columns: VtColumn[]) {
        const P = this as unknown as WtLive;
        this._wvPeopleWtSubRow(div, index, selection, columns);
        div.setAttribute("data-wv-pp-wkid", String(c.id));
        div.setAttribute("data-wv-pp-wopen", c.kind);
        div.setAttribute("title", wvTitlePlain(c.title));
        div.setAttribute("draggable", "true");
        wvPpWorkRowOf.set(div, { r, open: (e: MouseEvent | KeyboardEvent) => { const s = wtables.get(win); if (s) s.open({ ...r, ids: [c.id], sub: true }, e, div); } });
        this._wvPeopleWtTwisty(win, st, div, P._wvPaKidDraw(win.document, div, c, wvPaLibs(st.wk, r)), index);
    }

    /** The line of an annotation `a` of the work `r` (people-wannots.ts draws its cells): its icon under its file's title. */
    _wvPeopleWtAnnRow(win: Window, div: HTMLElement, r: WvPpWtRow, a: WvPaRow, index: number, selection: VtSelection | null, columns: VtColumn[]) {
        this._wvPeopleWtSubRow(div, index, selection, columns);
        div.setAttribute("data-wv-pp-wannot", String(a.id));
        div.setAttribute("data-wv-pp-wopen", "annotation");
        div.setAttribute("title", wvStr("weavero-people-ann-open-tip", null, null));
        wvPpWorkRowOf.set(div, { r, open: () => { const lp = live(); if (lp) void lp._wvPaOpen(a); } });
        (this as unknown as WtLive)._wvPaRowDraw(win.document, div, a);
    }

    /** A row's own listeners, once per element: a middle-click opens the work, as the list's rows did. */
    _wvPeopleWtRowWire(win: Window, div: HTMLElement) {
        div.addEventListener("auxclick", (e: MouseEvent) => {
            if (e.button !== 1) return;
            const d = wvPpWorkRowOf.get(div);
            if (d) d.open(e);
        });
        // An attachment or a note dragged out, with the others selected when it is one of them.
        div.addEventListener("dragstart", (e: DragEvent) => {
            const lp = live(), st = wtables.get(win);
            const id = Number(div.getAttribute("data-wv-pp-wkid"));
            if (!lp || !st || !id) return;
            const sel = st.tree ? st.tree.selection : null;
            const ids = st.lines.filter((l, k) => !!sel && !!l.c && !l.a && sel.isSelected(k)).map((l) => (l.c as WvPaKid).id);
            lp._wvPaDrag(e, ids.includes(id) ? ids : [id], div);
        });
    }

    /** The rows' order changed by a title click (VirtualizedTable's toggleSort): kept, the list drawn again. */
    _wvPeopleWtSort(win: Window, index: number, dir: number) {
        const st = wtables.get(win);
        let cols: VtColumn[] = [];
        try { cols = st && st.tree ? st.tree._getColumns() : []; } catch (e) {}
        const key = cols[index] && cols[index].dataKey;
        if (!key) return;
        this._wvPeopleWtSortSet(win, key, dir);
    }

    /** The table sorted by `key` (1 up, -1 down), kept; the list drawn again. Also the specs' way in. */
    _wvPeopleWtSortSet(win: Window, key: string, dir: number) {
        if (!isCol(key)) return;
        const s = colsStored();
        for (const k of Object.keys(s)) { delete s[k].sortDirection; if (!Object.keys(s[k]).length) delete s[k]; }
        (s[key] = s[key] || {}).sortDirection = dir === -1 ? -1 : 1;
        colsSave(s);
        const st = wtables.get(win);
        if (!st) return;
        try {
            if (st.tree) {
                const c = st.tree._getColumns().find((x) => x.dataKey === key);
                // A sort set from outside the titles: the table's columns read it again (the arrow).
                if (!c || c.sortDirection !== (dir === -1 ? -1 : 1)) st.tree._resetColumns();
            }
        }
        catch (e) {}
        try { st.resort(); } catch (e) { Zotero.debug("[Weavero] people works sort err: " + wvPpWtErr(e)); }
    }

    /** The columns' prefs as VirtualizedTable reads them (getColumnPrefs): the stored widths, order and sort, hidden as
     *  the user chose; the newest first when no column holds the sort. */
    _wvPeopleWtColPrefs(): Record<string, Record<string, unknown>> {
        const s = colsStored();
        const out: Record<string, Record<string, unknown>> = {};
        let sorted = false;
        WV_PP_WT_COLS.forEach((k, i) => {
            const e: Record<string, unknown> = Object.assign({}, s[k] || {});
            const shown = e.shown;
            delete e.shown;
            if (typeof e.ordinal !== "number") e.ordinal = i;
            e.hidden = k === "title" ? false : typeof shown === "boolean" ? !shown : WT_HIDDEN_DEFAULT.has(k);
            if (e.sortDirection) sorted = true;
            out[k] = e;
        });
        if (!sorted) out.year.sortDirection = -1;
        return out;
    }

    /** Which columns are hidden now, as one string (a change rebuilds them). */
    _wvPeopleWtHiddenKey(): string {
        const p = this._wvPeopleWtColPrefs();
        return WV_PP_WT_COLS.filter((k) => p[k] && p[k].hidden).join(",");
    }

    /** What VirtualizedTable stores (a resize, a move, a sort): widths, order, sort; never `hidden`, which the
     *  user's choice (`shown`) decides. */
    _wvPeopleWtColStore(prefs: Record<string, Record<string, unknown>>) {
        const old = colsStored();
        const out: Record<string, Record<string, unknown>> = {};
        for (const k of WV_PP_WT_COLS) {
            const p = (prefs && prefs[k]) || {};
            const e: Record<string, unknown> = {};
            if (typeof p.width === "number" && isFinite(p.width) && p.width > 0) e.width = Math.round(p.width);
            if (typeof p.ordinal === "number") e.ordinal = p.ordinal;
            if (p.sortDirection === 1 || p.sortDirection === -1) e.sortDirection = p.sortDirection;
            const o = old[k];
            if (o && typeof o.shown === "boolean") e.shown = o.shown;
            if (Object.keys(e).length) out[k] = e;
        }
        colsSave(out);
    }

    /** The column menu (a right-click on the titles, as Zotero's items list): every column, a checkmark on those
     *  shown (Title always); then Restore Default Columns. */
    _wvPeopleWtColMenu(win: Window, e: MouseEvent | null, x?: number, y?: number): Element | null {
        try { if (e && typeof e.preventDefault === "function") e.preventDefault(); } catch (er) {}
        const P = this as unknown as WtLive;
        const doc = win.document;
        const prefs = this._wvPeopleWtColPrefs();
        const st = wtables.get(win);
        let order: string[] = WV_PP_WT_COLS.slice();
        try { if (st && st.tree) order = st.tree._getColumns().map((c) => c.dataKey); } catch (er) {}
        const sx = e && typeof e.screenX === "number" ? e.screenX : (x || 0);
        const sy = e && typeof e.screenY === "number" ? e.screenY : (y || 0);
        return P._wvPeopleMenuAt(win, MENU_WCOLS, null, sx, sy, (pop: Element) => {
            for (const k of order) {
                if (!isCol(k)) continue;
                const mi = wvMenuItem(doc, {
                    l10n: { id: "weavero-people-wcol-menu", args: { col: k } },
                    attrs: { type: "checkbox", autocheck: "false", "data-wv-pp-wcolmenu": k },
                    onCommand: () => { const lp = live(); if (lp) lp._wvPeopleWtColToggle(win, k); },
                }, pop);
                wvSetBoolAttr(mi, "checked", !(prefs[k] && prefs[k].hidden));
                if (k === "title") wvSetBoolAttr(mi, "disabled", true);
            }
            pop.appendChild(doc.createXULElement("menuseparator"));
            wvMenuItem(doc, {
                l10n: { id: "weavero-people-table-colreset" },
                attrs: { "data-wv-pp-wcolmenu": "reset" },
                onCommand: () => { const lp = live(); if (lp) lp._wvPeopleWtColReset(win); },
            }, pop);
        });
    }

    /** A column shown or hidden by the user: kept as their choice. */
    _wvPeopleWtColToggle(win: Window, key: string) {
        if (key === "title" || !isCol(key)) return;
        const hiddenNow = !!(this._wvPeopleWtColPrefs()[key] || {}).hidden;
        const s = colsStored();
        (s[key] = s[key] || {}).shown = hiddenNow;
        colsSave(s);
        this._wvPeopleWtRebuild(win);
    }

    /** Restore Default Columns: their order, widths and every column shown; the sort stays. */
    _wvPeopleWtColReset(win: Window) {
        const s = colsStored();
        const out: Record<string, Record<string, unknown>> = {};
        for (const k of Object.keys(s)) { const e = s[k]; if (e && e.sortDirection) out[k] = { sortDirection: e.sortDirection }; }
        colsSave(out);
        this._wvPeopleWtRebuild(win);
    }

    /** The table's columns built again from the prefs (VirtualizedTable's _resetColumns: the columns, then every row). */
    _wvPeopleWtRebuild(win: Window) {
        const st = wtables.get(win);
        if (!st || !st.tree) return;
        try { st.hidden = this._wvPeopleWtHiddenKey(); st.tree._resetColumns(); } catch (e) { Zotero.debug("[Weavero] people works columns err: " + wvPpWtErr(e)); }
    }

    /** A row activated (a double-click, Enter): the page's open rule; an attachment or a note as from Zotero's items list
     *  (ZoteroPane.viewItems: the settings and the modifiers it follows), several at once with Enter as there. */
    _wvPeopleWtActivate(win: Window, index: number, e: MouseEvent | KeyboardEvent, indices?: number[]) {
        const st = wtables.get(win);
        const l = st ? st.lines[index] : undefined;
        if (!st || !l) return;
        if (l.a) { void (this as unknown as WtLive)._wvPaOpen(l.a); return; }
        const el = win.document.getElementById(WV_PP_WTABLE_ID + "-row-" + index);
        if (!l.c) { st.open(l.r, e, el); return; }
        const kids = (indices || []).map((k) => st.lines[k]).filter((x) => x && x.c && !x.a).map((x) => (x.c as WvPaKid).id);
        st.open({ ...l.r, ids: kids.includes(l.c.id) ? kids : [l.c.id], sub: true }, e, el);
    }

    /** The References menu of the selected row's work (a right-click, the Menu key, Shift+F10), at the point given;
     *  several rows selected (issue #86): the selection's menu, Show in Library (_wvPeopleWtMultiMenu). */
    _wvPeopleWtContext(win: Window, x: number, y: number) {
        const P = this as unknown as WtLive;
        const st = wtables.get(win);
        if (!st || !st.tree) return;
        // Attachments and notes alone: their own menu (people-wkids.ts); an annotation's is its work's.
        const sel = st.tree.selection;
        const lines = st.lines.filter((_l, k) => sel.isSelected(k));
        if (lines.length && lines.every((l) => l.c && !l.a)) {
            void P._wvPpKidMenu(win, lines.map((l) => (l.c as WvPaKid).id), x, y).catch((e: unknown) => Zotero.debug("[Weavero] people attachment menu err: " + wvPpWtErr(e)));
            return;
        }
        if (sel.count > 1) {
            const pop = this._wvPeopleWtMultiMenu(win, x, y);
            // On your own page: which of them are your papers (citing.ts).
            if (pop) P._wvCitingOwnEntries(win.document, pop, this._wvPeopleWtPicked(win));
            return;
        }
        const i = sel.focused;
        const row = i >= 0 ? win.document.getElementById(WV_PP_WTABLE_ID + "-row-" + i) : null;
        if (row && wvPpWorkRowOf.get(row)) P._wvPeopleWorkMenu(win, row, [x, y]);
    }

    /** The table's keys before VirtualizedTable's own: Escape clears the selection (the item pane empties). */
    _wvPeopleWtKey(win: Window, e: KeyboardEvent): boolean {
        try {
            const st = wtables.get(win);
            if (!st || !st.tree) return true;
            if (e.key === "Escape" && st.tree.selection.count) {
                e.preventDefault();
                e.stopPropagation();
                st.tree.selection.clearSelection();
                return false;
            }
            // Space toggles the focused row, as in the library's items tree (MJT 2026-12-20 22:21, "Pressing Space
            // bar should unselect the item, same as in the items tree of the library"). VirtualizedTable's own
            // `case " "` (virtualized-table.jsx _onKeyDown) calls onSelection(focused, false, true) -- a toggle --
            // when no type-ahead is under way, whatever Ctrl/Shift/Meta (Alt returns before it); but _onSelection
            // dropped every toggle while multiSelect was false; the table selects several rows since popwin140 cut 2
            // (issue #86), and the toggle stays here, on the same conditions, the focused row in or out of the
            // selection: none left, the pane goes back to its empty state (_wvPeopleWtSel).
            // + opens every work, - closes them, as in the items list (itemTree.jsx _onKeyDown).
            if ((e.key === "+" || (e.key === "-" && !e.shiftKey)) && !e.ctrlKey && !e.altKey && !e.metaKey && st.wk && st.rows.some((r) => r.kidN)) {
                e.preventDefault();
                e.stopPropagation();
                const P = this as unknown as WtLive;
                void P._wvPaToggleAll(st.wk, st.rows, e.key === "+", () => { const lp = live(); if (lp && wtables.get(win) === st) lp._wvPeopleWtRelines(win); }).catch(() => {});
                return false;
            }
            if (e.key === " " && !e.altKey) {
                const typing = (st.tree as unknown as { _typingString?: string })._typingString;
                if (typing && typing.length > 0) return true;
                const sel = st.tree.selection;
                const i = sel.focused;
                if (i == null || i < 0 || i >= st.lines.length) return true;
                e.preventDefault();
                e.stopPropagation();
                sel.toggleSelect(i);
                return false;
            }
        }
        catch (er) {}
        return true;
    }

    /** The selection changed (a click, the keys): the item pane shows the selected work, the view remembers it for
     *  the next draw; nothing selected, the pane is empty. */
    _wvPeopleWtSel(win: Window) {
        try {
            const P = this as unknown as WtLive;
            const st = wtables.get(win);
            if (!st || !st.tree) return;
            // A restore's own change (VirtualizedTable fires onSelectionChange when selectEventsSuppressed goes back to
            // false, virtualized-table.jsx): the remembered work and the pane stay as the restore leaves them.
            if (st.restoring) return;
            const sel = st.tree.selection;
            const lines = st.lines.filter((_l, k) => sel.isSelected(k));
            const i = sel.count && sel.isSelected(sel.focused) ? sel.focused : -1;
            const line = i >= 0 ? st.lines[i] : lines[0];
            const r = line ? line.r : undefined;
            const v = P._wvPeopleViewOf(win);
            // Several rows (issue #86): all of them remembered, the focused one first; the pane says how many.
            if (v) {
                const ws: WtSel | null = r ? { rec: st.rec, id: r.w.id } : null;
                if (ws && line && line.c) { ws.sub = line.a ? line.a.id : line.c.id; if (line.a) ws.up = line.c.id; }
                if (ws && lines.length > 1) ws.ids = lines.map(keyOf);
                v.wsel = ws;
                const f = st.lines[sel.focused];
                v.wat = f ? { of: ws, rec: st.rec, key: keyOf(f), up: f.c ? (f.a ? ["#" + f.c.id, f.r.w.id] : [f.r.w.id]) : [] } : null;
            }
            if (lines.length > 1) this._wvPeopleWtFillMulti(win, lines.length);
            else this._wvPeopleWtFill(win, line || null);
        }
        catch (e) { Zotero.debug("[Weavero] people works select err: " + (e instanceof Error ? e.message : "")); }
    }

    /** The works selected, in the table's order (a line under one selected: its work). */
    _wvPeopleWtPicked(win: Window): WvPpWtRow[] {
        const st = wtables.get(win);
        if (!st || !st.tree || !st.tree.selection.count) return [];
        const sel = st.tree.selection;
        return [...new Set(st.lines.filter((_l, k) => sel.isSelected(k)).map((l) => l.r))];
    }

    /** The item pane beside the table with `count` rows selected: Zotero's "N items selected". */
    _wvPeopleWtFillMulti(win: Window, count: number) {
        const P = this as unknown as WtLive;
        const st = wtables.get(win);
        const sec = st ? st.host.closest("[data-wv-pp-sec='works']") : null;
        const ip = sec ? sec.querySelector<HTMLElement>(".wv-pp-ip") : null;
        if (ip) P._wvPeopleIpMulti(win, ip, count);
    }

    /** The menu of several rows (a right-click on the selection, issue #86): Show in Library, Zotero's entry for the
     *  items list's selection (zoteroPane.js buildItemContextMenu `showInLibrary`, general-show-in-library); then Add N to
     *  “<target>”, as References' (refs-multi.ts): those none of your libraries holds; one without a DOI or a PubMed number
     *  is counted as skipped (MJT 2026-12-31 06:36, "Build A & B"). Guard: test/people-addmany.spec.js. */
    _wvPeopleWtMultiMenu(win: Window, x: number, y: number): Element | null {
        const P = this as unknown as WtLive;
        const picked = this._wvPeopleWtPicked(win);
        const ids = wvPpWtLibPick(picked);
        const parts = picked.filter((r) => !r.ids || !r.ids.length).map((r) => ({ ids: wvPpAddIds(r), hint: String(r.w.title || "") }));
        const count = new Set(parts.map((p) => { const i = wvAtIdentifier(p.ids); return i ? i.key + ":" + i.value : ""; }).filter(Boolean)).size;
        return P._wvPeopleMenuAt(win, WV_PP_WMULTI_MENU, null, x, y, (pop: Element) => {
            wvMenuItem(win.document, {
                l10n: { id: "weavero-people-wtable-show-lib" },
                iconClass: "zotero-menuitem-show-in-library",
                disabled: !ids.length,
                attrs: { "data-wv-pp-wmenu": "show-lib" },
                onCommand: () => { const lp = live(); if (lp) lp._wvPeopleWtShowInLib(win, ids).catch(() => {}); },
            }, pop as unknown as Parameters<typeof wvMenuItem>[2]);
            if (!count) return;
            wvMenuSeparator(win.document, pop);
            wvMenuItem(win.document, {
                label: wvStr("weavero-addmiss-entry-many", { count, target: P._wvAmTargetName(P._wvAmTarget(win)) }, "label"),
                image: P._wvAmEntryImage(win) || undefined,
                attrs: { "data-wv-pp-wmenu": "add" },
                onCommand: () => { const lp = live(); if (lp) void lp._wvAmAddMany(win, parts).catch((e: unknown) => Zotero.debug("[Weavero] people works add err: " + wvPpWtErr(e))); },
            }, pop);
        });
    }

    /** Show in Library: the items `ids` (one library's: wvPpWtLibPick) selected in the items list of the main window
     *  that holds this table (its Publications window's included: people-popwin.ts), as Zotero's own Show in Library
     *  does (ZoteroPane.selectItems: the library tab in front, the items selected in their library). */
    async _wvPeopleWtShowInLib(win: Window, ids: number[]): Promise<boolean> {
        if (!ids.length) return false;
        const mw = ((win as Window & { _wvPpPopFor?: Window | null })._wvPpPopFor || win) as Window & { ZoteroPane?: { selectItems(ids: number[], o?: object): Promise<boolean> } };
        const zp = mw && !mw.closed ? mw.ZoteroPane : null;
        if (!zp || typeof zp.selectItems !== "function") return false;
        try { mw.focus(); } catch (e) {}
        try { return !!(await zp.selectItems(ids)); }
        catch (e) { Zotero.debug("[Weavero] people works show in library err: " + wvPpWtErr(e)); return false; }
    }

    /** For the specs: rows `indices` selected, as the user's Ctrl+clicks leave them. */
    _wvPeopleWtSelect(win: Window, indices: number[]) {
        const st = wtables.get(win);
        if (!st || !st.tree) return;
        const sel = st.tree.selection;
        sel.clearSelection();
        for (const k of indices) sel.toggleSelect(k);
    }

    /** The item pane beside the table filled with the line `l`: a work, its attachment or note, an annotation (null: empty). */
    _wvPeopleWtFill(win: Window, l: WvPaLine<WvPpWtRow> | null) {
        const P = this as unknown as WtLive;
        const st = wtables.get(win);
        const sec = st ? st.host.closest("[data-wv-pp-sec='works']") : null;
        const ip = sec ? sec.querySelector<HTMLElement>(".wv-pp-ip") : null;
        if (!ip) return;
        if (l && l.a) P._wvPaPane(win, ip, l.r, l.a);
        else if (l && l.c) P._wvPaKidPane(win, ip, l.c);
        else P._wvPeopleIpFill(win, ip, l ? { r: l.r } : null);
    }

    /** After a draw (search, sort, funnel): the remembered work selected again when it is shown, without moving the
     *  focus or the page; the item pane follows. A work filtered out stays remembered: it comes back selected with the
     *  filter cleared. */
    _wvPeopleWtRestore(win: Window) {
        try {
            const P = this as unknown as WtLive;
            const st = wtables.get(win);
            if (!st || !st.tree) return;
            const v = P._wvPeopleViewOf(win);
            const ws = v && v.wsel && v.wsel.rec === st.rec ? v.wsel : null;
            const want = ws ? ws.id : null;
            const byKey = (k: string) => st.lines.findIndex((l) => keyOf(l) === k);
            const atSub = ws && ws.sub ? byKey("#" + ws.sub) : -1;
            const at = atSub >= 0 ? atSub : want ? byKey(want) : -1;
            // Several rows remembered (issue #86): those shown selected again, the focused one kept.
            const many = ws && ws.ids && ws.ids.length > 1 ? ws.ids.map(byKey).filter((k) => k >= 0) : [];
            // The keys' own row, when it is shown (pubfocus145): else, as before, one still selected.
            const wa = v && v.wat && v.wat.of === (v.wsel || null) && v.wat.rec === st.rec ? byKey(v.wat.key) : -1;
            const sel = st.tree.selection;
            st.restoring = true;
            try {
                sel.selectEventsSuppressed = true;
                if (many.length > 1) {
                    if (!(sel.count === many.length && many.every((k) => sel.isSelected(k)))) { sel.clearSelection(); for (const k of many) sel.toggleSelect(k); }
                    sel.focused = at >= 0 ? at : many[0];
                }
                else if (many.length === 1 || at >= 0) {
                    const one = at >= 0 ? at : many[0];
                    if (!(sel.count === 1 && sel.isSelected(one))) sel.select(one);
                    sel.focused = one;
                }
                else if (sel.count) sel.clearSelection();
                if (wa >= 0) sel.focused = wa;
                sel.selectEventsSuppressed = false;
            }
            finally { st.restoring = false; }
            st.tree.invalidate();
            if (typedGone(st.host, st.lines)) return;
            if (many.length > 1) this._wvPeopleWtFillMulti(win, many.length);
            else this._wvPeopleWtFill(win, at >= 0 ? st.lines[at] : many.length ? st.lines[many[0]] : null);
        }
        catch (e) {}
    }

    /** The rows for the height the list has at the end of a frame. Drawn while the page around it is being filled, it can
     *  be a few px high: two rows. When its height is then what it was one frame before, Zotero's table draws no more
     *  (virtualized-table.jsx: a ResizeObserver, told only of a change between two frames). Its own redraw for a change of
     *  size; nothing while the table is not mounted. */
    _wvPeopleWtRoom(win: Window) {
        const st = wtables.get(win), tree = st && st.tree;
        if (!st || !tree || !tree._jsWindow || !st.host.isConnected) return;
        try { if (typeof tree.rerender === "function") tree.rerender(); else tree.invalidate(); } catch (e) {}
    }

    /** Before its page is taken out: where the list is scrolled (lib/scroll-keep.ts). */
    _wvPeopleWtScrollTake(win: Window): void { const st = wtables.get(win); if (st) wvVtScrollTake(st.tree); }

    /** The table's state, for the specs: the rows shown (their work ids) and the selected index. */
    _wvPeopleWtProbe(win: Window): { ids: string[]; sel: number; tree: boolean; picked: string[]; items: number[][]; noOa: string[]; lines: Array<string | number> } | null {
        const st = wtables.get(win);
        if (!st) return null;
        const sel = st.tree ? (st.tree.selection.count ? st.tree.selection.focused : -1) : -1;
        return { ids: st.rows.map((r) => r.w.id), sel, tree: !!st.tree, picked: this._wvPeopleWtPicked(win).map((r) => r.w.id),
            items: st.rows.map((r) => (r.ids || []).map(Number)), noOa: st.rows.filter((r) => r.noOa).map((r) => r.w.id),
            lines: st.lines.map((l) => (l.a ? l.a.id : l.c ? l.c.id : l.r.w.id)) };
    }
}

const _wtDescriptors = Object.getOwnPropertyDescriptors(_PeopleWtableMixin.prototype);
delete (_wtDescriptors as { constructor?: unknown }).constructor;
export const peopleWtableMethods = _wtDescriptors;
