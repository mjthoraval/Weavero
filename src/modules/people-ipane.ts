// The Researcher tab's ITEM PANE (DEC-46, MJT 2026-12-11 11:43, on the options page's
// wildcard E-W: "I would just make an item pane at the bottom right, containing the paper
// information"; his screenshots: right of the Publications list's "Cited N" column, under
// "Ask Semantic Scholar / Add Google Scholar profile", holding the References card's content).
// And the publications list's gesture for the TEST build (DEC-46 gesture, the master's
// choice on MJT's "Decide yourself for now and let me test", 11:58), Zotero's items list and
// item pane (elements/libraryView.js, components/virtualized-table.jsx):
//   - a click on a row SELECTS it (Zotero's selected-row fill: the accent while the list has
//     the focus, --color-quarternary-on-sidepane without, scss/components/_virtualized-table.scss
//     .row.selected), and the item pane shows that work;
//   - a double-click or Enter OPENS it (the title's former click, its Ctrl / Shift modifiers);
//   - Up / Down / Home / End move the selection, Escape clears it, the Menu key or Shift+F10 and
//     a right-click open the References menu (refs.ts _wvRefsMenu) of a work in your libraries;
//   - no hover card on the rows any more (people.ts _wvPeopleWorkCardWire stays for the links in
//     running text: DEC-25, MJT 2026-12-02 "Use the Weavero tooltip").
// The pane's content, in MJT's screenshot's order: the References card (refs.ts _wvRefsCardOf:
// type icon, Bibliography Entry, library line, abstract with More, graphical abstract); DOI and
// OpenAlex links; "Cited N" with its date; the References menu's buttons as icon buttons (New
// Tab, Split View, New Window -- or Show in Library --, Copy As), through refs.ts's own actions;
// the item's attachments and notes (refs.ts _wvRefsChildren / _wvRefsOpenChild); its collections
// and tags; how the work was matched. A work in none of your libraries: the same pane from
// OpenAlex's data, its abstract included (pabs140: the works request's abstract_inverted_index,
// rebuilt as text, lib/openalex.ts wvOaAbstract; the cache keeps it, lib/people-sources.ts WvPpWork).
//
// The References' functions are called with a stand-in context naming THIS tab (not the
// library stand-in `wvLib`, whose Split View opens beside the library tab: refs.ts
// _wvRefsLibTabOf).
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import type { WvRtOf } from "./retraction";
import { wvLivePlugin } from "../lib/live";
import { WV_ACCENT_FILL, WV_ACCENT_INK } from "../lib/on-accent";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { wvAccelAny } from "../lib/keys";
import { WV_PP_SRC_LINE } from "./people-pane";
import type { WvPpEpmcRow } from "./people-epmc";
import { WvPpWork } from "../lib/people-sources";
import { wvMenuItem } from "../lib/menu";
import { wvAtIdentifier, type WvAtIds } from "../lib/add-target";
import type { WvRefsHit } from "./refs";
import { WV_IP_BASE_CSS, WV_IP_PARTS_CSS } from "./people-ipcss";
import { wvIpHostOf } from "./people-iphost";
import type { WvIpCtx } from "./people-iphost";
import { CHEVRON_8_D, WvRefsMarkKind, refsCardActIcon, refsCardActs, refsLibs, refsMarkClosesMenu, refsMarkPressed, refsReaderAtt, wvRefsBtnCSS, wvRefsBtnOff,
    wvRefsAbsMore, wvRefsDrawMark, wvRefsExternal, wvRefsMarkExternal, wvRefsMarkMissing } from "./refs";

/** What the pane reads of a Zotero item. */
export interface WvZItem {
    id: number;
    key: string;
    libraryID: number;
    deleted?: boolean;
    isRegularItem(): boolean;
    getField(field: string, unformatted?: boolean, includeBaseMapped?: boolean): string;
    getCollections(): number[];
    getTags(): Array<{ tag: string; type?: number }>;
    getDisplayTitle(): string;
    getItemTypeIconName(): string;
    isNote?(): boolean;
}
interface WvZotero {
    Libraries: { userLibraryID: number };
    Items: { get(id: number): WvZItem | false | null | undefined; getLibraryAndKeyFromID(id: number): { libraryID: number; key: string } | false };
    Collections: { get(id: number): { name: string } | false | null | undefined };
    debug(s: string): void;
}
declare const Zotero: WvZotero;

/** A paper's mark: References', or "lib", a copy in a library Zotero has not loaded, so with or without a file is not known. */
export type WvPpMarkKind = WvRefsMarkKind | "lib";
/** On the You record's works (citing.ts): counted as your paper, whose, and `out`, taken out by hand -- not by its type. */
export interface WvPpOwn { on: boolean; rec: string; out: boolean }
/** One publication of the list, as people.ts _wvPeopleWorkInfo makes it (the fields read here). */
export interface WvPpWorkRowLike {
    w: WvPpWork;
    ids: number[] | null;
    kind: WvPpMarkKind;
    type: string;
    venue: string;
    volume: string;
    issue: string;
    pages: string;
    url: string;
    /** Found in your libraries by the author's name, of no OpenAlex work (people.ts _wvPeopleWorksByName). */
    noOa?: boolean;
    unread?: { read: number; total: number };
    /** What Europe PMC has of it (people-epmc.ts). */
    epmc?: WvPpEpmcRow;
    own?: WvPpOwn;
}
/** A drawn row's publication and its open action (people.ts _wvPeopleWorkRow). */
export const wvPpWorkRowOf = new WeakMap<Element, { r: WvPpWorkRowLike; open: (e: MouseEvent | KeyboardEvent) => void }>();
/** How the reference matcher found each work in your libraries ("doi", "title"), by work id
 *  (people.ts _wvPeopleWorksInLib): the pane's "Matched by ..." line. */
export const wvPpMatchHow = new Map<string, string>();
/** The items a work could be when the reference matcher cannot tell (refs.ts, the hit's `amb`), by work id: the dashed
 *  mark, as References draws it (citehead140 part 2). Written and cleared with wvPpMatchHow. */
export const wvPpMatchAmb = new Map<string, number[]>();

/** A publication as the retraction mark asks about it (retraction.ts): your copies when the match is sure, its DOI, its PMID. */
export const wvPpRtOf = (r: WvPpWorkRowLike): WvRtOf => ({ ids: r.ids && !wvPpMatchAmb.has(r.w.id) ? r.ids : null, doi: r.w.doi, pmid: r.epmc ? r.epmc.pmid : null });
/** What Add looks a publication up by: its DOI, else its PubMed number (OpenAlex's, or Europe PMC's). Null: a library of yours has it, or it
 *  has neither. */
export function wvPpAddIds(r: WvPpWorkRowLike): WvAtIds | null {
    const ids: WvAtIds = { doi: r.w.doi || "", pmid: r.w.pmid || (r.epmc && r.epmc.pmid) || "" };
    return (r.ids && r.ids.length) || !wvAtIdentifier(ids) ? null : ids;
}

/** A paper's mark on the researcher's lists -- Publications, Latest publications, Citing Papers, the offline list --, ONE
 *  drawing with References' (citehead140 part 2): the dot or the ring; the small library badge when no copy is in My
 *  Library; the dashes when the match is doubtful. Its words are References' then ("Only in <group>...", the papers it
 *  could be), else this page's own. `unsure`: Citing Papers' doubt, the reference in the citing PDF. */
export function wvPpMarkDraw(doc: Document, mk: HTMLElement, r: { kind: WvPpMarkKind; ids: number[] | null; w?: { id: string } }, unsure?: boolean) {
    // Not loaded: no mark is drawn, its words say why.
    if (r.kind === "lib") { mk.setAttribute("title", wvStr("weavero-people-works-mark", { kind: r.kind }, null)); return; }
    const ids = r.ids || [];
    const amb = (r.w && wvPpMatchAmb.get(r.w.id)) || undefined;
    let away: number | null = null;
    try {
        const libs = ids.map((id) => { const at = Zotero.Items.getLibraryAndKeyFromID(id); return at ? at.libraryID : null; }).filter((x): x is number => x != null);   // known before the library is loaded
        if (libs.length && !libs.includes(Zotero.Libraries.userLibraryID)) away = libs[0];
    }
    catch (e) {}
    const lp = live();
    const hit: WvRefsHit | null = ids.length ? { ids: ids.slice(), how: "", pdf: r.kind === "pdf", away, others: 0, amb } : null;
    const badge = hit && lp ? lp._wvRefsBadge(hit) : null;
    wvRefsDrawMark(doc, mk, r.kind, { width: 10, height: 10 }, badge, !!(amb || unsure));
    const tip = hit && lp && (badge || amb) ? lp._wvRefsMarkTip(null, hit, null, undefined, true) : wvStr("weavero-people-works-mark", { kind: r.kind }, null);
    mk.setAttribute("title", unsure ? tip + "\n" + wvStr("weavero-citedby-uncertain", null, null) : tip);
}

/** This tab of this window (people-iphost.ts). */
type WvPpRefsCtx = WvIpCtx;
interface WvPpIpView { sel: string | null; wsel?: { rec: string; id: string } | null }
interface WvPpIpHost {
    _wvDestroyed?: boolean;
    _menuItemIconURL?: string;
    _wvPeopleViewOf(win: Window): WvPpIpView | null;
    _wvPeopleTabOf(win: Window): { id: string } | null;
    _wvRefsCardOf(doc: Document, items: WvZItem[], onShow?: (copy: WvZItem) => unknown, opts?: { noLib?: boolean }): HTMLElement | null;
    _wvRefsCardShown(host: Element, card: Element): Promise<void>;
    _wvRefsBadge(hit: WvRefsHit | null): { kind: "user" | "group"; name: string } | null;
    _wvRefsMarkTip(reader: unknown, hit: WvRefsHit | null, entry: null, selfDOIs: undefined, statusOnly: boolean): string;
    _wvRefsShowInLibrary(item: WvZItem, win: Window): Promise<boolean>;
    _wvRowMenu(ctx: WvPpRefsCtx, ids: number[], el: Element, o: { at?: number[] | null; tail?: (pop: Element) => void }): void;
    _wvPpFindEntry(doc: Document, pop: Element, ids: readonly number[]): void;
    _wvCitingOwnEntries(doc: Document, pop: Element, rows: ReadonlyArray<WvPpWorkRowLike>): void;
    _wvRefsCopyAsMenu(ctx: WvPpRefsCtx, ids: number[], btn: Element): void;
    _wvRefsAct(ctx: WvPpRefsCtx, act: string, ids: number[], view: string, btn?: Element): Promise<boolean>;
    _wvRefsCanSplit(ctx: WvPpRefsCtx): boolean;
    _wvRefsChildren(item: WvZItem): { grid: WvZItem | null; atts: WvZItem[]; notes: WvZItem[] } | null;
    _wvRefsOpenChild(ctx: WvPpRefsCtx, id: number, view: string): Promise<boolean>;
    _wvOpenMark(el: Element, act: string, id: number, from: string | null): void;
    _wvPref(k: string): unknown;
    _wvRefsOnlineURL(item: WvZItem): string | null;
    _wvAttachmentIconURL(att: WvZItem): string | null;
    _bmShowInLibraryIcon(bm: { libraryID: number }, win: Window): string;
    _wvPeopleMenuAt(win: Window, id: string, anchor: Element | null, x: number, y: number, fill: (pop: Element) => void): Element | null;
    _launchURL(url: string): void;
    _wvPeopleIpFill(win: Window, ip: HTMLElement, data: { r: WvPpWorkRowLike } | null): void;
    _wvPeopleWorkSelect(win: Window, row: HTMLElement | null, opts?: { focus?: boolean }): void;
    _wvPpIfDraw(win: Window, ip: HTMLElement, r: WvPpWorkRowLike, items: WvZItem[], unread: boolean): void;
    _wvPpIfRow(ip: Element): WvPpWorkRowLike | null;
    _wvPpIdsPending(ids: readonly number[]): number[];
    _wvPpLibsReady(libs: readonly number[]): Promise<void>;
    _wvPpIfDrop(ip: Element): void;
    _wvPpIfNav(win: Window, ip: HTMLElement, idle?: boolean): HTMLElement;
    _wvAmWorkMenu?(win: Window, row: Element, at: number[] | null, w: { doi?: string | null; pmid?: string | null; title?: string }, url: string): boolean;
}
const live = (): WvPpIpHost | null => wvLivePlugin() as WvPpIpHost | null;

/** The menu of a paper in none of your libraries (add-missing.ts _wvAmWorkMenu), and the You record's for one without it. */
const MENU_ADD = "wv-am-work-menu";
const MENU_OWN = "wv-pp-own-menu";

/** The item pane's width (ppcols140 part 3, MJT 2026-12-20 15:30, "The item pane of the researcher card should also
 *  get the option to resize its width"): px in `weavero.people.ipaneW` (0 = the default), one value for every page as
 *  the tracks' split (people.ts PREF_SPLIT); its floor; the list's floor beside it, which the pane gives way to. */
export const WV_PP_IPANE_PREF = "weavero.people.ipaneW";
export const WV_PP_IPANE_DEF = 340;
export const WV_PP_IPANE_MIN = 260;
export const WV_PP_WLIST_MIN = 320;
/** The rows of the list's part, before it: the tabs' row (the pane is beside it, WV_PP_IP_CSS), the toolbar, the limit's line,
 *  the filters' chips, a message; after it, what the list says at its foot (people-ptools.ts). */
export const WV_PP_WROWS = "auto auto auto auto auto minmax(0, 1fr) auto";
/** One column, the pane under the table in a part of a given height (the page's split, the list's window): the table comes
 *  first, its titles and three whole rows (--wv-pp-wt3, people-wtable.ts _wvPeopleWtSize); the pane has what is left, 12 em
 *  at most (and its 8 px above). Never by what it holds: a score or a picture that comes late, or the first selection,
 *  took the room of the row just selected (2026-12-23). */
export const WV_PP_LOWROWS = "auto auto auto auto auto minmax(var(--wv-pp-wt3, 0px), 1fr) auto minmax(0, calc(12em + 8px))";
/** The least height the split keeps for that pane: its head at its shortest (people-ipform.ts, data-wv-least). */
export const wvPpIpLeast = (em: number): number => Math.ceil(42 + 2.6667 * em);

/** The lower part of the page with the Publications shown, and the window they can be in: the pane has their whole height. */
export const WV_PP_BESIDE = ":is(.wv-pp-main[data-wv-pp-record][data-wv-pp-psplit]:not([data-wv-pp-pstate='fold']) > .wv-pp-bpane[data-wv-pp-sec='works'][data-wv-pp-ptab='works'], .wv-pp-popwin > .wv-pp-main > .wv-pp-sec[data-wv-pp-sec='works'])";

/** The item pane's and the selection's look. A PANE beside the list, as Zotero's item pane beside its items list
 *  (psplit140, MJT 2026-12-20 21:58 "This is a strange box": it was a rounded card, sticky, from the toolbar's
 *  bottom, shorter than the table): the tabs' row, the list's toolbar, its chip bar and its notes take the list's column
 *  only, and the pane goes from the line over the lower part to the page's end (MJT 2026-12-23 21:44, "up to the line"):
 *  with the Publications shown, the section is the grid, its head and the list's box in it (a subgrid; the list's box is
 *  `display: contents`, its parts the grid's items). Under another tab, or folded, the section has the head's whole row
 *  again. The side pane's material, no box of its own, the line between them Zotero's pane divider. Between the list and the pane, the 14-px gap is the drag handle's column
 *  (lib/split-handle.ts); the pane's track `minmax(floor, width)`: on a page too narrow for the width kept, the pane
 *  gives way down to its floor; under 760 px of the tab it goes under the list (one column), its height capped so the
 *  list keeps the room -- not hidden: the selection's details and buttons have no other place. With nothing selected,
 *  Zotero's empty item pane: its message centred in the pane, drawn as Zotero draws its own (.wv-pp-ip-empty below),
 *  how many publications the list shows (as "N items in this view"). */
export const WV_PP_IP_CSS = `
.wv-pp-wgrid { display: grid; grid-template-columns: minmax(${WV_PP_WLIST_MIN}px, 1fr) 14px minmax(${WV_PP_IPANE_MIN}px, var(--wv-pp-ipw, ${WV_PP_IPANE_DEF}px));
  grid-template-rows: auto auto auto auto auto auto auto; column-gap: 0; align-items: start; }
.wv-pp-wgrid > .wv-pp-works { display: contents; }
.wv-pp-wgrid > .wv-pp-works > * { grid-column: 1; min-width: 0; }
.wv-pp-wgrid > .wv-pp-works > :is(.wv-pp-wtools, .wv-pp-tslot) { grid-row: 2; }
.wv-pp-wgrid > .wv-pp-works > .wv-pp-wfbar { grid-row: 4; }
.wv-pp-wgrid > .wv-pp-works > :is(.wv-pp-wnone, .wv-pp-muted) { grid-row: 5; }
.wv-pp-wgrid > .wv-pp-works > .wv-pp-muted.wv-oa-limit { grid-row: 3; }
.wv-pp-wgrid > .wv-pp-works > .wv-pp-wlist { grid-row: 6; }
.wv-pp-wgrid > .wv-pp-works > .wv-pp-tfoot { grid-row: 7; }
.wv-pp-wgrid > .wv-split { grid-column: 2; grid-row: 6; align-self: stretch; }
.wv-pp-ip { grid-column: 3; grid-row: 6; }
${WV_IP_BASE_CSS}@container (max-width: 760px) { .wv-pp-wgrid { grid-template-columns: minmax(0, 1fr); } .wv-pp-wgrid > .wv-split { display: none; }
  .wv-pp-ip { grid-column: 1; grid-row: 8; margin-top: 8px; max-height: 12em; border-inline-start: none; border-top: var(--material-panedivider, 1px solid rgba(127,127,127,.3)); } }
@container (min-width: 760.02px) {
  ${WV_PP_BESIDE} { display: grid; grid-template-columns: minmax(${WV_PP_WLIST_MIN}px, 1fr) 14px minmax(${WV_PP_IPANE_MIN}px, var(--wv-pp-ipw, ${WV_PP_IPANE_DEF}px)); grid-template-rows: ${WV_PP_WROWS}; padding-block: 0; padding-inline-end: 0; }
  /* Over the list's box, which is on the whole section; the room of the pane's handle is after the window button. */
  ${WV_PP_BESIDE} > .wv-pp-sectitle { grid-area: 1 / 1 / auto / 3; z-index: 1; margin-block-start: 8px; margin-inline-end: 0; padding-inline-end: 14px; }
  ${WV_PP_BESIDE} > .wv-pp-wgrid { grid-area: 1 / 1 / -1 / -1; grid-template: subgrid / subgrid; }
  ${WV_PP_BESIDE} > .wv-pp-wgrid > .wv-split { grid-row: 1 / -1; z-index: 2; }
  ${WV_PP_BESIDE} > .wv-pp-wgrid > .wv-pp-ip { grid-row: 1 / -1; }
  ${WV_PP_BESIDE} > .wv-pp-wgrid > .wv-pp-works > .wv-pp-wlist { margin-block-end: 10px; }
  /* The names of the tabs without their room beside the pane (people-ptabs.ts headRoom): the row over both, the pane from its line. */
  ${WV_PP_BESIDE}[data-wv-pp-hwide] > .wv-pp-sectitle { grid-column: 1 / -1; padding-inline-end: 18px; }
  ${WV_PP_BESIDE}[data-wv-pp-hwide] > .wv-pp-wgrid > :is(.wv-split, .wv-pp-ip) { grid-row: 2 / -1; margin-block-start: -6px; }
}
/* The card's 20-px box before the pane's sizes, which win over it (same specificity, later). */
${wvRefsBtnCSS(".wv-pp-whcard")}
${WV_IP_PARTS_CSS}/* In the card, right under the reference, 4 px under it as the abstract is (refs.ts refsCardPutRow). */
.wv-pp-whcard .wv-refs-card > .wv-pp-ip-btns { margin-top: 4px; }
/* The rows: Zotero's items list (selection, focus), the title no longer a link (a click selects). */
.wv-pp-wlist:focus { outline: none; }
.wv-pp-work[role="option"] { cursor: default; }
.wv-pp-work[role="option"] .wv-pp-wtitle { color: inherit; cursor: default; }
.wv-pp-work[role="option"] .wv-pp-wtitle:hover { text-decoration: none; }
.wv-pp-work[aria-selected="true"], .wv-pp-work[aria-selected="true"]:hover { background: var(--color-quarternary-on-sidepane, var(--fill-quarternary, rgba(127,127,127,.25))); }
.wv-pp-wlist:focus-within .wv-pp-work[aria-selected="true"] { background: ${WV_ACCENT_FILL}; color: ${WV_ACCENT_INK}; }
.wv-pp-wlist:focus-within .wv-pp-work[aria-selected="true"] :is(.wv-ref-title, .wv-ref-where, .wv-pp-wcited) { color: inherit; }
.wv-pp-wlist:focus-within .wv-pp-work[aria-selected="true"] .wv-ref-what { -webkit-text-fill-color: currentcolor; }
.wv-pp-work:focus { outline: none; }
.wv-pp-work:focus-visible:not([aria-selected="true"]) { outline: 1px dotted var(--color-accent, Highlight); outline-offset: -1px; }
`;

class _PeopleIpaneMixin {
    /** The References' stand-in for this window's People tab (see the file's header). */
    _wvPeopleIpCtx(win: Window): WvPpRefsCtx {
        const P = this as unknown as WvPpIpHost;
        // In a Publications window (people-popwin.ts) the tab is its main window's; the menus open in the window
        // (`_window`), their actions in the main one (open-where.ts _wvOpenHostWin).
        const pm = (win as Window & { _wvPpPopFor?: Window | null })._wvPpPopFor;
        const t = P._wvPeopleTabOf(pm && !pm.closed ? pm : win);
        return { wvLib: false, itemID: 0, _window: win, tabID: t ? t.id : null, type: "pdf" };
    }

    /** `row` selected in its list (null: the selection cleared in the list holding the focus's
     *  section is not known -- `opts.list` names it), the item pane filled with it, the view
     *  remembering it for the next draw. */
    _wvPeopleWorkSelect(win: Window, row: HTMLElement | null, opts?: { focus?: boolean; list?: HTMLElement | null }) {
        try {
            const P = this as unknown as WvPpIpHost;
            const list = row ? row.closest<HTMLElement>(".wv-pp-wlist") : (opts && opts.list) || null;
            if (!list) return;
            const sec = list.closest<HTMLElement>("[data-wv-pp-sec='works']");
            const main = list.closest<HTMLElement>("[data-wv-pp-record]");
            const ip = sec ? sec.querySelector<HTMLElement>(".wv-pp-ip") : null;
            for (const o of Array.from(list.querySelectorAll<HTMLElement>(".wv-pp-work[aria-selected='true']"))) {
                if (o === row) continue;
                o.setAttribute("aria-selected", "false");
                o.setAttribute("tabindex", "-1");
            }
            const v = P._wvPeopleViewOf(win);
            const data = row ? wvPpWorkRowOf.get(row) || null : null;
            if (row && data) {
                row.setAttribute("aria-selected", "true");
                row.setAttribute("tabindex", "0");
                list.setAttribute("tabindex", "-1");
                // Brought into view for the user's own selection only: a redraw ("N more", the search field,
                // Follow) that selects the same work again leaves the page where the user scrolled it.
                if (opts && opts.focus) {
                    try { row.focus(); } catch (e) {}
                    try { row.scrollIntoView({ block: "nearest" }); } catch (e) {}
                }
                if (v && main) v.wsel = { rec: String(main.getAttribute("data-wv-pp-record")), id: data.r.w.id };
            }
            else {
                list.setAttribute("tabindex", "0");
                if (v) v.wsel = null;
            }
            if (ip) P._wvPeopleIpFill(win, ip, data);
        }
        catch (e) { Zotero.debug("[Weavero] people work select err: " + (e instanceof Error ? e.message : "")); }
    }

    /** After a draw of the list (search, sort, funnel, "N more"): the remembered work selected
     *  again when it is shown, without moving the focus or the page; the item pane follows. */
    _wvPeopleWorksSelRestore(win: Window, list: HTMLElement) {
        try {
            const P = this as unknown as WvPpIpHost;
            const v = P._wvPeopleViewOf(win);
            const main = list.closest<HTMLElement>("[data-wv-pp-record]");
            const rec = main ? main.getAttribute("data-wv-pp-record") : null;
            let row: HTMLElement | null = null;
            if (v && v.wsel && v.wsel.rec === rec) {
                const want = v.wsel.id;
                row = Array.from(list.querySelectorAll<HTMLElement>(".wv-pp-work")).find((el) => el.getAttribute("data-wv-pp-work") === want) || null;
            }
            const keep = v ? v.wsel : null;
            if (row) P._wvPeopleWorkSelect(win, row, {});
            else {
                const sec = list.closest<HTMLElement>("[data-wv-pp-sec='works']");
                const ip = sec ? sec.querySelector<HTMLElement>(".wv-pp-ip") : null;
                if (ip) P._wvPeopleIpFill(win, ip, null);
                list.setAttribute("tabindex", "0");
            }
            // A work filtered out stays remembered: it comes back selected with the filter cleared.
            if (v && !row) v.wsel = keep;
        }
        catch (e) {}
    }

    /** The list's keys (role listbox, Zotero's items list): Up / Down / Home / End select,
     *  Enter opens (Ctrl / Cmd / Shift: where a click with it does), Escape clears, the Menu key or Shift+F10 opens the References menu. */
    _wvPeopleWorksListWire(win: Window, list: HTMLElement) {
        list.setAttribute("role", "listbox");
        list.setAttribute("aria-label", wvStr("weavero-people-sec-works", null, null));
        list.setAttribute("tabindex", "0");
        list.addEventListener("keydown", (e: KeyboardEvent) => {
            try {
                const lp = live() as (WvPpIpHost & _PeopleIpaneMixin) | null;
                if (!lp || e.altKey || (wvAccelAny(e) && e.key !== "Enter")) return;
                const rows = Array.from(list.querySelectorAll<HTMLElement>(".wv-pp-work"));
                if (!rows.length) return;
                const cur = list.querySelector<HTMLElement>(".wv-pp-work[aria-selected='true']");
                const i = cur ? rows.indexOf(cur) : -1;
                let next: HTMLElement | null = null;
                if (e.key === "ArrowDown") next = rows[Math.min(rows.length - 1, i + 1)];
                else if (e.key === "ArrowUp") next = rows[Math.max(0, i < 0 ? 0 : i - 1)];
                else if (e.key === "Home") next = rows[0];
                else if (e.key === "End") next = rows[rows.length - 1];
                else if (e.key === "Enter" && cur) {
                    e.preventDefault();
                    const d = wvPpWorkRowOf.get(cur);
                    if (d) d.open(e);
                    return;
                }
                else if (e.key === "Escape" && cur) {
                    e.preventDefault();
                    e.stopPropagation();
                    lp._wvPeopleWorkSelect(win, null, { list });
                    try { list.focus(); } catch (er) {}
                    return;
                }
                else if ((e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) && cur) {
                    e.preventDefault();
                    lp._wvPeopleWorkMenu(win, cur, null);
                    return;
                }
                if (!next || e.shiftKey) return;
                e.preventDefault();
                lp._wvPeopleWorkSelect(win, next, { focus: true });
            }
            catch (er) {}
        });
    }

    /** The menu of a work (row-menu.ts), under its row or at the pointer (`at`). */
    _wvPeopleWorkMenu(win: Window, row: HTMLElement, at: number[] | null) {
        const was = win.document.getElementById(MENU_ADD);
        try {
            const P = this as unknown as WvPpIpHost & _PeopleIpaneMixin;
            const d = wvPpWorkRowOf.get(row);
            // A paper in none of your libraries: Add to “My Library” and Open in Browser (add-missing.ts, addmiss140).
            if (d && (!d.r.ids || !d.r.ids.length)) { if (typeof P._wvAmWorkMenu === "function") P._wvAmWorkMenu(win, row, at, { ...d.r.w, ...wvPpAddIds(d.r) }, d.r.url); return; }
            if (!d || !d.r.ids || !d.r.ids.length) return;
            const ids = d.r.ids.slice();
            const tail = (pop: Element) => { P._wvPpFindEntry(win.document, pop, ids); P._wvCitingOwnEntries(win.document, pop, [d.r]); };
            P._wvRowMenu(P._wvPeopleIpCtx(win), ids, row, { at, tail });
        }
        catch (e) {}
        finally { this._wvPeopleOwnMenu(win, row, at, was); }
    }

    /** Count as My Paper / Not My Paper for a paper in none of your libraries: at the end of the menu just opened for it
     *  (add-missing.ts; `was`: the one there before), or alone when it has no DOI and no address, so no menu. */
    _wvPeopleOwnMenu(win: Window, row: HTMLElement, at: number[] | null, was: Element | null) {
        try {
            const P = this as unknown as WvPpIpHost;
            const d = wvPpWorkRowOf.get(row);
            if (!d || !d.r.own || (d.r.ids && d.r.ids.length)) return;
            const fill = (pop: Element) => P._wvCitingOwnEntries(win.document, pop, [d.r]);
            const now = win.document.getElementById(MENU_ADD);
            if (now && now !== was) fill(now);
            else P._wvPeopleMenuAt(win, MENU_OWN, at ? null : row, at ? at[0] : 0, at ? at[1] : 0, fill);
        }
        catch (e) { Zotero.debug("[Weavero] people own menu err: " + (e instanceof Error ? e.message : "")); }
    }

    /** The item pane: the selected work (`data`), else Zotero's hint for an empty item pane. What it says is its host's (people-iphost.ts). */
    _wvPeopleIpFill(win: Window, ip: HTMLElement, data: { r: WvPpWorkRowLike } | null) {
        const doc = win.document, H = wvIpHostOf(ip);
        try {
            (this as unknown as WvPpIpHost)._wvPpIfDrop(ip);
            ip.textContent = "";
            ip.setAttribute("role", "region");
            ip.setAttribute("aria-label", H.label());
            if (!data) {
                ip.setAttribute("data-wv-pp-ip", "none");
                ip.removeAttribute("data-wv-pp-ip-work");
                const { text, n } = H.none(ip), msg = wvHtmlEl(doc, "div", "wv-pp-ip-empty", text, this._wvPeopleIpIdle(win, ip));
                if (n !== null) msg.setAttribute("data-wv-pp-ip-count", String(n));
                return;
            }
            const r = data.r;
            ip.setAttribute("data-wv-pp-ip-work", r.w.id);
            const P = this as unknown as WvPpIpHost;
            let unread = false;
            const items = (r.ids || []).map((id) => { try { return Zotero.Items.get(id) || null; } catch (e) { unread = true; return null; } }).filter((x): x is WvZItem => !!x && x.isRegularItem());
            P._wvPpIfDraw(win, ip, r, items, unread && !items.length);
            // A copy in a library Zotero has not loaded yet: drawn again with it, if the same paper is still there.
            const libs = unread ? P._wvPpIdsPending(r.ids || []) : [];
            if (libs.length) P._wvPpLibsReady(libs).then(() => {
                const lp = live();
                if (lp && ip.isConnected && lp._wvPpIfRow(ip) === r) lp._wvPeopleIpFill(win, ip, { r: H.fresh(r) });
            }).catch((e: unknown) => Zotero.debug("[Weavero] people item pane load err: " + (e instanceof Error ? e.message : "")));
        }
        catch (e) { Zotero.debug("[Weavero] people item pane err: " + (e instanceof Error ? e.message : "")); }
    }

    /** The pane with no publication to show: where its message goes, and its icons. */
    _wvPeopleIpIdle(win: Window, ip: HTMLElement): HTMLElement {
        const main: HTMLElement = wvHtmlEl(win.document, "div", "wv-pp-ip-main", undefined, ip);
        (this as unknown as WvPpIpHost)._wvPpIfNav(win, ip, true);
        return main;
    }

    /** The item pane with `count` publications selected (issue #86): Zotero's own words for several items
     *  (item-pane-message-items-selected, "N items selected"), as its empty state. */
    _wvPeopleIpMulti(win: Window, ip: HTMLElement, count: number) {
        const doc = win.document, H = wvIpHostOf(ip);
        try {
            (this as unknown as WvPpIpHost)._wvPpIfDrop(ip);
            ip.textContent = "";
            ip.setAttribute("role", "region");
            ip.setAttribute("aria-label", H.label());
            ip.setAttribute("data-wv-pp-ip", "multi");
            ip.removeAttribute("data-wv-pp-ip-work");
            wvHtmlEl(doc, "div", "wv-pp-ip-empty", H.many(count), this._wvPeopleIpIdle(win, ip)).setAttribute("data-wv-pp-ip-count", String(count));
        }
        catch (e) { Zotero.debug("[Weavero] people item pane err: " + (e instanceof Error ? e.message : "")); }
    }

    /** Attachments and notes: one row each, Zotero's order (refs.ts _wvRefsChildren), a click opens it. A
     *  document the reader shows gets the card's open buttons at its row's end (ppcols140 part 6, MJT 2026-12-20
     *  15:32: "Same opening options for the attachments"; the card's rows, refs.ts _wvRefsChildRow: New Tab, Split
     *  View, New Window, External Viewer on a PDF or EPUB, behind the Settings ticks; no View Online -- MJT
     *  2026-12-19 06:55: "that opens the paper's web page, not the file"). Shown on hover or focus as the card's
     *  (CSS above); the name gives way first. */
    _wvPeopleIpChildren(win: Window, host: HTMLElement, ctx: WvPpRefsCtx, children: WvZItem[]) {
        const doc = win.document;
        const P = this as unknown as WvPpIpHost;
        const box = wvHtmlEl(doc, "div", undefined, undefined, host);
        box.setAttribute("data-wv-pp-ip", "children");
        let iconMod = null as { getCSSItemTypeIcon?: (name: string) => HTMLElement } | null;
        try { const req = (win as Window & { require?: (m: string) => unknown }).require; iconMod = req ? req("components/icons") as typeof iconMod : null; } catch (e) {}
        const canSplit = P._wvRefsCanSplit(ctx);
        const on = refsCardActs({ _wvPref: (k: string) => P._wvPref(k) });
        for (const it of children) {
            const row = wvHtmlEl(doc, "div", "wv-pp-ip-child", undefined, box);
            row.setAttribute("role", "button");
            row.setAttribute("tabindex", "0");
            row.setAttribute("data-wv-pp-ip-child", String(it.id));
            try { const el = iconMod && iconMod.getCSSItemTypeIcon ? iconMod.getCSSItemTypeIcon(it.getItemTypeIconName()) : null; if (el) row.appendChild(el); } catch (e) {}
            let label = "";
            try { label = String(it.getDisplayTitle() || ""); } catch (e) {}
            wvHtmlEl(doc, "span", "wv-pp-ip-ctitle", label, row).setAttribute("title", label);
            const id = it.id;
            const go = () => { if (wvRefsBtnOff(row)) return; const lp = live(); if (lp) void lp._wvRefsOpenChild(ctx, id, "none").catch(() => {}); };
            row.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) go(); });
            row.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" && e.target === row) { e.preventDefault(); go(); } });
            // A file's row (not a note, not a link) greys with its file gone, as the card's rows (refs.ts
            // _wvRefsChildRow: refsMarkMissing on the row and its buttons).
            let isFile = false;
            try {
                const att = it as unknown as { isAttachment?: () => boolean; attachmentLinkMode?: number };
                const linkedURL = (Zotero as unknown as { Attachments: { LINK_MODE_LINKED_URL: number } }).Attachments.LINK_MODE_LINKED_URL;
                isFile = !!(att.isAttachment && att.isAttachment()) && att.attachmentLinkMode !== linkedURL;
            } catch (e) {}
            const files: HTMLElement[] = isFile ? [row] : [];
            if (!refsReaderAtt(it)) { if (files.length) wvRefsMarkMissing(files, it); continue; }
            row.setAttribute("data-wv-pp-ip-kind", "reader");
            const acts: string[] = [];
            if (on.tab) acts.push("tab");
            if (canSplit && on.split) acts.push("split");
            if (on.window) acts.push("window");
            const ct = String((it as WvZItem & { attachmentContentType?: string }).attachmentContentType || "");
            if (on.viewer && (ct === "application/pdf" || ct === "application/epub+zip")) acts.push("viewer");
            if (!acts.length) { wvRefsMarkMissing(files, it); continue; }
            const rb = wvHtmlEl(doc, "span", "wv-pp-ip-cbtns", undefined, row);
            let viewerIcon: string | null = null;
            if (acts.includes("viewer")) { try { viewerIcon = P._wvAttachmentIconURL(it); } catch (e) { viewerIcon = null; } }
            const ext = wvRefsExternal(it);
            for (const a of acts) {
                const b = this._wvPeopleIpImgBtn(doc, rb, a, wvStr("weavero-refs-act-" + a, null, "title"), refsCardActIcon(a, viewerIcon));
                b.setAttribute("data-wv-pp-ip-child", String(id));
                if (ext && (a === "tab" || a === "split")) wvRefsMarkExternal(b);
                else files.push(b);
                if (!ext && a !== "viewer") { try { P._wvOpenMark(b, a, id, ctx.tabID); } catch (e) {} }
                b.addEventListener("click", (e: MouseEvent) => {
                    e.stopPropagation();
                    if (e.button !== 0 || wvRefsBtnOff(b)) return;
                    const lp = live();
                    if (lp) void lp._wvRefsAct(ctx, a, [id], "none", b).catch(() => {});
                });
            }
            // Its file gone from the disk (and not fetched by Zotero): the buttons greyed, saying so, as the
            // card's rows (refs.ts refsMarkMissing) -- else New Tab ended on Zotero's Locate prompt.
            wvRefsMarkMissing(files, it);
        }
    }

    /** An abstract, selectable as in Zotero's Abstract section, four lines then More as on the References card (MJT 2026-12-23,
     *  "Four lines, then More"); its More is at work and remembered in people-ipform.ts _wvPpIfAbs. */
    _wvPeopleIpAbsText(win: Window, host: HTMLElement, text: string): HTMLElement {
        const box = wvHtmlEl(win.document, "div", undefined, undefined, host);
        box.setAttribute("data-wv-pp-ip", "abstract");
        wvHtmlEl(win.document, "div", "wv-pp-ip-abstext wv-refs-card-abs", text, box);
        wvRefsAbsMore(win.document, box);
        return box;
    }

    /** The abstract of a work none of your libraries holds (pabs140, MJT 2026-12-21 20:09: "Can I see the abstract in the
     *  researcher pane?"): the text the works request brought (lib/people-sources.ts WvPpWork `abstract`), then its
     *  source, muted. No abstract: nothing. */
    _wvPeopleIpAbsWeb(win: Window, ip: HTMLElement, w: WvPpWork) {
        const text = String((w && w.abstract) || "").trim();
        if (!text) return;
        const doc = win.document;
        const box = this._wvPeopleIpAbsText(win, ip, text);
        // OpenAlex's, else the source that had one when OpenAlex did not (srcauto140: Semantic Scholar; aps140: the talk's
        // page), with its own day.
        const from = w.absSrc || "openalex";
        box.setAttribute("data-wv-pp-ip-abs-src", from);
        let date = "";
        try { const s0 = ip.closest("[data-wv-pp-date]"); date = s0 ? s0.getAttribute("data-wv-pp-date") || "" : ""; } catch (e) {}
        if (w.absSrc) date = String(w.absDate || "");
        const src = wvHtmlEl(doc, "div", "wv-pp-ip-abs-src", wvStr("weavero-people-ip-abstract-from", { source: from === "aps" ? "aps" : WV_PP_SRC_LINE[from].name, date: date || "none" }, null), box);
        if (from === "aps" && w.page) src.setAttribute("title", w.page);
        src.setAttribute("data-wv-pp-ip", "abstract-src");
    }

    /** The References card's button line (refs.ts _wvRefsMenu, DEC-55) in the pane's HTML, right under the
     *  abstract (ppcols140 part 4, MJT 2026-12-20 15:3x: "The options to open should get consistent with the reference
     *  card, including the Copy As text on the dropdown button"; part 5, the library line): the library button at its
     *  start -- the library's icon in colour and its name, a click shows that copy; with several libraries "+N ▾",
     *  a menu of them (refs.ts _wvRefsLibButtons) --, then the open buttons the Settings tick (refsCardActs) in the
     *  card's order: New Tab, Split View, New Window with a PDF or EPUB, View Online with a page to open, External
     *  Viewer; the card's icons (refsCardActIcon); Copy As ▾ with its words at its end, 8 px apart. Each button 24 px
     *  (4 px around a 16-px icon), 2 px apart, as the card's. The line wraps at the pane's floor, the library name
     *  cut first. */
    _wvPeopleIpButtons(win: Window, ip: HTMLElement, ctx: WvPpRefsCtx, best: WvZItem, items: WvZItem[], grid: WvZItem | null): HTMLElement {
        const doc = win.document;
        const P = this as unknown as WvPpIpHost & _PeopleIpaneMixin;
        const ids = items.map((x) => x.id);
        const btns = wvHtmlEl(doc, "div", "wv-pp-ip-btns", undefined, ip);
        btns.setAttribute("data-wv-pp-ip", "buttons");
        const bare = (s: string) => String(s || "").replace(/[⁨⁩]/g, "");
        // 1. The library button(s).
        const libs = refsLibs([best.libraryID].concat(items.map((c) => c.libraryID)), true);
        const copyIn = (libID: number) => (best.libraryID === libID ? best : items.find((c) => c.libraryID === libID)) || null;
        const show = (copy: WvZItem) => { const lp = live(); if (lp) void lp._wvRefsShowInLibrary(copy, win).catch(() => {}); };
        const icon = (libID: number) => { try { return P._bmShowInLibraryIcon({ libraryID: libID }, win); } catch (e) { return ""; } };
        const first = libs[0];
        const c0 = first ? copyIn(first.id) : null;
        if (first && c0) {
            const lb = this._wvPeopleIpImgBtn(doc, btns, "library", wvStr("weavero-menu-refs-show-in", { library: first.name }, "label"), icon(first.id), first.name);
            lb.classList.add("wv-pp-ip-libbtn", "wv-pp-ip-libend");
            lb.setAttribute("data-wv-pp-ip-lib", String(first.id));
            lb.setAttribute("aria-label", bare(wvStr("weavero-refs-card-library", { where: "here", library: first.name }, null)));
            lb.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) show(c0); });
            if (libs.length > 1) {
                lb.classList.remove("wv-pp-ip-libend");
                const others = bare(wvStr("weavero-refs-card-library-others", { count: libs.length - 1 }, null));
                const mb = this._wvPeopleIpImgBtn(doc, btns, "libraries", others, "", bare(wvStr("weavero-refs-card-libs-more", { count: libs.length - 1 }, null)));
                mb.classList.add("wv-pp-ip-libend");
                mb.setAttribute("aria-haspopup", "menu");
                const chev = wvSvgEl(doc, "svg", { viewBox: "0 0 8 8", width: 8, height: 8, class: "wv-refs-btn-chev", "aria-hidden": "true" }, mb);
                wvSvgEl(doc, "path", { d: CHEVRON_8_D, class: "wv-fill" }, chev);
                this._wvPeopleIpMenuBtn(win, mb, "wv-pp-ip-libmenu", (pop: Element) => {
                    const cap = (doc as Document & { createXULElement(n: string): Element }).createXULElement("menucaption");
                    cap.setAttribute("data-wv-refs-caption", "libraries");
                    cap.setAttribute("label", wvStr("weavero-refs-card-libs-caption", null, "label"));
                    pop.appendChild(cap);
                    for (const l of libs) {
                        const copy = copyIn(l.id);
                        if (!copy) continue;
                        const mi = wvMenuItem(doc, { label: l.name, image: icon(l.id), attrs: { "data-wv-refs-act": "library", "data-wv-refs-lib": String(l.id), "data-wv-refs-copy": String(copy.id) },
                            onCommand: () => show(copy) }, pop);
                        mi.setAttribute("tooltiptext", wvStr("weavero-menu-refs-show-in", { library: l.name }, "label"));
                    }
                });
            }
        }
        // 2. The open buttons (refs.ts _wvRefsMenu's acts).
        const on = refsCardActs({ _wvPref: (k: string) => P._wvPref(k) });
        const has = !!grid;
        const acts: string[] = [];
        if (has) {
            if (on.tab) acts.push("tab");
            if (P._wvRefsCanSplit(ctx) && on.split) acts.push("split");
            if (on.window) acts.push("window");
        }
        let online: string | null = null;
        try { online = on.online ? P._wvRefsOnlineURL(best) : null; } catch (e) { online = null; }
        if (online) acts.push("online");
        if (has && on.viewer) acts.push("viewer");
        let viewerIcon: string | null = null;
        if (grid && acts.includes("viewer")) { try { viewerIcon = P._wvAttachmentIconURL(grid); } catch (e) { viewerIcon = null; } }
        const openIds = grid ? [grid.id] : ids;
        const ext = wvRefsExternal(grid || best);
        const files: HTMLElement[] = [];
        for (const a of acts) {
            const b = this._wvPeopleIpImgBtn(doc, btns, a, wvStr("weavero-refs-act-" + a, null, "title"), refsCardActIcon(a, viewerIcon));
            if (ext && (a === "tab" || a === "split")) wvRefsMarkExternal(b);
            else if (a !== "online") files.push(b);
            if (!ext && a !== "online" && a !== "viewer") { try { P._wvOpenMark(b, a, grid ? grid.id : best.id, ctx.tabID); } catch (e) {} }
            b.addEventListener("click", (e: MouseEvent) => {
                if (e.button !== 0 || wvRefsBtnOff(b)) return;
                const lp = live();
                if (lp) void lp._wvRefsAct(ctx, a, a === "online" ? [best.id] : openIds, "none", b).catch(() => {});
            });
        }
        // The file gone from the disk: its open buttons greyed, as the card's (refs.ts: refsMarkMissing on the
        // grid's file); View Online stays.
        if (grid) wvRefsMarkMissing(files, grid);
        // 3. Copy As ▾, its icon and its words (DEC-50), a menu button (DEC-23).
        const words = wvStr("weavero-menu-copy-as", null, "label");
        const copy = wvHtmlEl(doc, "span", "wv-refs-btn", undefined, btns);
        copy.setAttribute("role", "button");
        copy.setAttribute("tabindex", "0");
        copy.setAttribute("data-wv-pp-ip-act", "copy-as");
        copy.setAttribute("aria-haspopup", "menu");
        copy.setAttribute("aria-expanded", "false");
        copy.setAttribute("title", words);
        const cicon = P._menuItemIconURL;
        if (cicon) { const im = wvHtmlEl(doc, "img", "wv-refs-btn-img", undefined, copy); im.setAttribute("src", cicon); im.setAttribute("alt", ""); }
        wvHtmlEl(doc, "span", "wv-refs-btn-words", words, copy);
        const chev = wvSvgEl(doc, "svg", { viewBox: "0 0 8 8", width: 8, height: 8, class: "wv-refs-btn-chev", "aria-hidden": "true" }, copy);
        wvSvgEl(doc, "path", { d: CHEVRON_8_D, class: "wv-fill" }, chev);
        copy.addEventListener("pointerdown", (e: PointerEvent) => { if (e.button === 0) refsMarkPressed(copy); });
        const openCopy = (byKey: boolean) => {
            const lp = live();
            if (!lp) return;
            if (!byKey && refsMarkClosesMenu(copy, doc)) return;
            lp._wvRefsCopyAsMenu(ctx, ids.slice(), copy);
        };
        copy.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) openCopy(false); });
        copy.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCopy(true); } });
        return btns;
    }

    /** `mb` opens the menu `id` (filled by `fill`, _wvPeopleMenuAt) under it, its state in aria-expanded; a second
     *  click closes it, as Copy As's (refs.ts refsMarkClosesMenu): a press while the menu is up -- or that just rolled
     *  it up (the popup closes on the press, before the click) -- opens none. `when`: only the clicks it takes (a split
     *  button's arrow, people-ipform.ts). */
    _wvPeopleIpMenuBtn(win: Window, mb: HTMLElement, id: string, fill: (pop: Element) => void, when?: (e: MouseEvent) => boolean) {
        const doc = win.document;
        mb.setAttribute("aria-expanded", "false");
        let closedAt = 0, closing = false;
        mb.addEventListener("pointerdown", (e: PointerEvent) => {
            if (e.button !== 0) return;
            const pop = doc.getElementById(id) as (Element & { state?: string }) | null;
            closing = !!(pop && (pop.state === "open" || pop.state === "showing")) || Date.now() - closedAt < 150;
        });
        mb.addEventListener("click", (e: MouseEvent) => {
            if (e.button !== 0 || (when && !when(e))) return;
            const was = closing;
            closing = false;
            if (was) {
                const pop = doc.getElementById(id) as (Element & { hidePopup?: () => void }) | null;
                if (pop && typeof pop.hidePopup === "function") { try { pop.hidePopup(); } catch (er) {} }
                return;
            }
            const lp = live();
            if (!lp) return;
            const menu = lp._wvPeopleMenuAt(win, id, mb, 0, 0, fill);
            if (!menu) return;
            mb.setAttribute("aria-expanded", "true");
            menu.addEventListener("popuphidden", (ev: Event) => {
                if (ev.target !== menu) return;
                closedAt = Date.now();
                mb.setAttribute("aria-expanded", "false");
            });
        });
    }

    /** A pane button wearing an image (the card's icons, a library's) and, given `words`, its words after it. */
    _wvPeopleIpImgBtn(doc: Document, host: HTMLElement, act: string, tip: string, src: string, words?: string): HTMLElement {
        const b = wvHtmlEl(doc, "span", "wv-refs-btn", undefined, host);
        b.setAttribute("role", "button");
        b.setAttribute("tabindex", "0");
        b.setAttribute("data-wv-pp-ip-act", act);
        b.setAttribute("title", tip);
        b.setAttribute("aria-label", tip);
        if (src) {
            const im = wvHtmlEl(doc, "img", "wv-refs-btn-img" + (act === "library" ? " wv-pp-ip-libimg" : ""), undefined, b);
            im.setAttribute("src", src);
            im.setAttribute("alt", "");
        }
        if (words) wvHtmlEl(doc, "span", "wv-refs-btn-words", words, b);
        b.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            e.stopPropagation();
            b.dispatchEvent(new (doc.defaultView as Window & typeof globalThis).MouseEvent("click", { bubbles: true, button: 0 }));
        });
        return b;
    }
}

const _ipDescriptors = Object.getOwnPropertyDescriptors(_PeopleIpaneMixin.prototype);
delete (_ipDescriptors as { constructor?: unknown }).constructor;
export const peopleIpaneMethods = _ipDescriptors;
