// The two tab rows of a researcher's page, one drawing (tabRow below): the bottom pane's, and the upper right column's.
//
// The bottom pane: two tabs at the start of its head, Publications (the default) and Academic Family Tree (treetab140; MJT
// 2026-12-22 12:43, the family card cut by the Publications pane: "I think that the family tree would fit as a tab of the
// bottom pane, with option also to open in a new window"; 12:44: "Publication stays the default").
//
//   - A third since grantstab141 (MJT 2026-12-23 21:52: "Move them to a new tab in the bottom pane"): Grants, on the pane's whole
//     width (people-gtable.ts), its number that of the grants surely theirs. It has no window of its own.
//   - Before it, on trial, Connections (peoplemap150; MJT 2026-12-26): the map of their family and co-authors (people-map.ts),
//     on the pane's whole width too, with a window of its own (people-mapwin.ts).
//   - The pane is the page's split's lower part (people.ts _wvPeoplePsplitPlace, `.wv-pp-bpane`): its
//     handle, its height serve every tab. The Publications are the section people.ts _wvPeopleRenderWorks drew; the
//     tree is drawn beside it, by the tree window's own builder (people-lineage.ts _wvLtDraw), and only once its tab
//     is shown: a page that opens on the Publications draws no tree.
//   - The head's first row -- the tabs, "Move to New Window" -- is the same in every tab, at the same
//     place (design §3.8); what belongs to the Publications (the counts, the figures) is on their own toolbar.
//   - "Move to New Window" takes the tab shown. A tab whose content is in its window holds one line, with Show Window
//     and Bring Back (people-popwin.ts wvPpHoldLine), and the pane shows the other tab by itself; brought back, or its
//     window closed, a content shows here again. Both away: the pane is its head and that line, no handle.
//   - The tab chosen stays, from one researcher to the next (MJT 2026-12-22 13:05), until the People tab closes. Not saved.
//
// The upper right column (notetop140; MJT 2026-12-22 15:51, on the Notes tab the bottom pane had: "Looks like a lot of empty
// space is wasted", 16:07: "Make a tab in the top right pane, so that I can switch compared to the currently displayed
// information there"): Overview (the default: what your libraries hold of them, people-pane.ts _wvPeoplePaneWorksSec) and
// Notes (people-notes.ts); Sources disagree (people-values.ts) after them, while there is something to decide: its
// number is that of the facts left.
//   - The Overview is as tall as what it holds and scrolls with the page's upper part. The Notes take the height of the
//     upper part in view and stay there while the other column scrolls under it; the editor scrolls inside.
//   - The row's end (`.wv-pp-uend`) is for what belongs to the Overview, shown with it only; on a line under the tabs where it
//     has no room beside them (people-scope.ts). Its gestures are in
//     its tab's tooltip (people-wfilter.ts _wvPeopleWfTabTip). With the Notes, "Move to New Window" is there
//     (people-notewin.ts).
//   - The tab chosen stays as the bottom one's does; a page opened from a match in the researcher's note opens on Notes,
//     that page alone (lib/people-ptab.ts).
//
// Mixed onto WeaveroPlugin.prototype after people-popwin.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvSplitHold, wvSplitRtl } from "../lib/split-handle";
import { wvAccelAny } from "../lib/keys";
import { WvPpPtab, WvPpPtabAway, WvPpPtabChoice, WvPpUtab, WvPpUtabChoice, wvPpPtabShown, wvPpPtabsOf, wvPpTabKey, wvPpUtabShown, wvPpUtabsOf } from "../lib/people-ptab";
import { WvSfSel, wvSfConflicts } from "../lib/people-srcfilter";
import { wvPpHoldLine, wvPpPopOf, wvPpWinButton } from "./people-popwin";
import { wvLtWinOf } from "./people-lineage";
import { wvPpToolsDrop, wvPpToolsFit, wvPpToolsOf } from "./people-ptools";
import { wvPmWinOf } from "./people-mapwin";
import { WvPpRecord } from "../lib/people-record";
import { wvPpColOf, wvPpColsBack, wvPpColsTake } from "./people-colscroll";

declare const Zotero: { debug(s: string): void };

/** What this file calls on the plugin. */
interface PtabHost {
    _wvPeopleWorksUnhold(win: Window, v: object): void;
    _wvPeopleViewOf(win: Window): { sel: string | null; ptab?: WvPpPtabChoice | null; utab?: WvPpUtabChoice | null } | null;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeoplePsplitState(win: Window): string;
    _wvPeoplePsplitSet(win: Window, s: "" | "fold" | "max"): void;
    _wvPeoplePsplitDraw(main: HTMLElement, s: string): void;
    _wvPeoplePsplitFloor(win: Window, main: HTMLElement): void;
    _wvPpPopOpen(win: Window): unknown;
    _wvLtDraw(win: Window, sec?: Element): void;
    _wvLtFocusOn(win: Window, recID: string, key: string, keyboard: boolean): void;
    _wvLtState(win: Window, recID?: string): unknown;
    _wvLtOpenWindow(win: Window, recID: string, focusKey?: string): unknown;
    _wvLtBringBack(win: Window): void;
    _wvPeopleGetRec(id: string | null): WvPpRecord | null;
    _wvPpNoteDraw(win: Window, pane: HTMLElement, rec: WvPpRecord): void;
    _wvPpNoteMark(win: Window, rec: WvPpRecord): void;
    _wvPpNotePlace(win: Window): void;
    _wvPpNotewinOf(id: string): Window | null;
    _wvPpNotewinOpen(from: Window, id: string): Window | null;
    _wvPpDecideDraw(win: Window, pane: HTMLElement, rec: WvPpRecord): boolean;
    _wvPpDecideLeave(win: Window): boolean;
    _wvPeopleSrcfOf(win: Window, id: string): WvSfSel | null;
    _wvPeopleScopeFit(win: Window): void;
    _wvPpGtPlace(win: Window, pane: HTMLElement, id: string): void;
    _wvPpGtDraw(win: Window, pane: HTMLElement): void;
    _wvPpMapOn(): boolean;
    _wvPpMapPut(win: Window, at: Window, host: HTMLElement): void;
    _wvPpMapwinOpen(win: Window): Window | null;
    _wvPpMapwinClose(win: Window): void;
    _wvPpMapwinDraw(win: Window): void;
}
type PtabLive = PtabHost & _PeoplePtabsMixin;
const live = (): PtabLive | null => wvLivePlugin() as PtabLive | null;

/** The tabs' names: each content's own, as its window and its section say it. */
export const WV_PP_PTAB_NAMES: Record<Exclude<WvPpPtab | WvPpUtab, "disagree">, string> = { works: "weavero-people-sec-works", tree: "weavero-people-sec-tree", map: "weavero-people-sec-map", grants: "weavero-people-sec-grants", overview: "weavero-people-sec-overview", notes: "weavero-people-sec-notes" };
const nameOf = (tab: WvPpPtab | WvPpUtab): string => (tab === "disagree" ? wvStr("weavero-people-nav", { view: "conflict" }, null) : wvStr(WV_PP_PTAB_NAMES[tab], null, null));

/** The Family Tree's drawing: one person over two, their lines between. Weavero's own, Zotero having none: on Zotero's
 *  16-px grid, 1-px outlines on whole pixels, the 13 x 14 px of its page and note icons beside it (design §2.3). */
const TREE_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">'
    + '<path fill="context-fill" fill-rule="evenodd" d="M6 1h5v5H9v2h4v2h2v5h-5v-5h2V9H5v1h2v5H2v-5h2V8h4V6H6zM7 2v3h3V2zM3 11v3h3v-3zM11 11v3h3v-3z"/></svg>');
/** The Overview's: the works chart it starts with, on the same grid and line. */
const OVERVIEW_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">'
    + '<path fill="context-fill" fill-rule="evenodd" d="M2 14h12v1H2zM2 8h3v5H2zM3 9v3h1V9zM6 5h4v8H6zM7 6v6h2V6zM11 2h3v11h-3zM12 3v9h1V3z"/></svg>');
/** The Connections': one person and those around, on the same grid and line. */
export const MAP_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">'
    + '<g stroke="context-fill"><circle cx="8" cy="8.5" r="2.5"/><circle cx="3" cy="3" r="1.5"/><circle cx="13" cy="3.5" r="1.5"/><circle cx="2.5" cy="12.5" r="1.5"/><circle cx="13" cy="13" r="1.5"/><path d="M4.1 4.1l2.1 2.5M11.9 4.6L10 6.9M3.9 11.9l1.9-1.6M11.8 12l-2-1.8"/></g></svg>');
/** The Grants': a coin on an open hand, on the same grid and line. */
const GRANTS_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">'
    + '<g stroke="context-fill"><circle cx="9.5" cy="4.5" r="3"/><path d="M1.5 9.5h2v5h-2zM3.5 10.5h2.2c.8 0 1.1 1 2.3 1h1.5a1 1 0 0 1 0 2H7.5M10.3 12.4l2.6-1.5a1 1 0 0 1 1.1 1.6l-3 2h-6L3.5 13.8" stroke-linejoin="round" stroke-linecap="round"/></g></svg>');
const ICONS: Record<WvPpPtab | WvPpUtab, string> = { works: "chrome://zotero/skin/16/universal/publications.svg", tree: TREE_ICON, map: MAP_ICON, grants: GRANTS_ICON, overview: OVERVIEW_ICON, notes: "chrome://zotero/skin/16/universal/note.svg", /* Two fields side by side: two values. 22 px wide. */
    disagree: "chrome://zotero/skin/16/universal/input-dual.svg" };

/** The rows' sheet (in the People tab's, people.ts). Drawn as tabs (ptablook140; MJT 2026-12-22 14:56, on a grey fill
 *  behind the selected name alone: "It is not clear that they are tabs"): a line under the whole row, the selected tab
 *  standing on it -- a border at its sides and top, none under it, the content's own background -- the others on a
 *  quiet surface of the same shape and height. The proportions of Zotero's window tabs (scss/components/_tabBar.scss:
 *  28 px high, 5-px corners, a 16-px icon 4 px before the name in the normal weight, --fill-primary on every tab, the
 *  hover a step of the fills up), 27 px here with the line. A tab whose content can go to a window of its own has the button
 *  for it inside its shape, after its name, while it is the selected one (rhead142; MJT 2026-12-25, on the button at the row's
 *  right end: "The position of the button is confusing, as it seems that all 3 tabs would go to a separate window, but not the
 *  right pane"). It is a button beside the tab, laid over the room the tab always keeps for it, selected or not: no tab moves
 *  when the selection changes. The row holds the tabs only; the Publications' counts and figures are on their own toolbar (people.ts .wv-pp-winfo). */
export const WV_PP_PTAB_CSS = `
.wv-pp-main[data-wv-pp-psplit] > .wv-pp-bpane > .wv-pp-phead, .wv-pp-uhead { display: flex; align-items: stretch; gap: 0 8px; border-bottom: 1px solid var(--color-panedivider, rgba(127,127,127,.45)); }
.wv-pp-main[data-wv-pp-psplit] > .wv-pp-bpane > .wv-pp-phead { margin: 0 -18px 6px; padding: 0 18px; }
.wv-pp-ptabs { display: flex; gap: 3px; min-width: 0; margin-bottom: -1px; }
.wv-pp-ptab { appearance: none; display: flex; align-items: center; gap: 5px; flex: 0 1 auto; min-width: 0; height: max(28px, 1.7em); box-sizing: border-box; margin: 0; padding: 0 10px 0 8px;
  border: 1px solid transparent; border-bottom-color: var(--color-panedivider, rgba(127,127,127,.45)); border-radius: 5px 5px 0 0; font: inherit; font-weight: normal;
  color: var(--fill-primary, CanvasText); background: var(--fill-quinary, rgba(127,127,127,.1)) padding-box; white-space: nowrap; overflow: hidden; cursor: default; }
/* Its window's button: 20 px in the 28 the tab keeps at its end. Its negative margin takes back its width, the row's gap and the
   4 px left beside the tab's edge, so that the next tab stands where it would without it. */
.wv-pp-ptab[data-wv-pp-ptabwin] { padding-inline-end: 28px; }
.wv-pp-ptabs > .wv-pp-popbtn { flex: none; align-self: center; box-sizing: border-box; width: 20px; height: 20px; margin: 0; margin-inline: -27px 4px; position: relative; cursor: pointer; }
.wv-pp-ptabs > .wv-pp-popbtn:hover { background: var(--fill-quarternary, rgba(127,127,127,.25)); }
.wv-pp-ptabs > .wv-pp-popbtn:active { background: var(--fill-tertiary, rgba(127,127,127,.4)); }
.wv-pp-ptab:not([aria-selected="true"]) + .wv-pp-popbtn, .wv-pp-ptabs > .wv-pp-popbtn[data-wv-pp-away] { visibility: hidden; }
/* In a section's title, larger than the page's text (people.ts .wv-pp-sectitle). Without the room for the names, the same for each:
   a name is cut only once the longer ones are down to its width. */
.wv-pp-sectitle > .wv-pp-ptabs > .wv-pp-ptab { font-size: calc(1em * 13 / 15); flex: 1 1 0; max-width: max-content; }
/* The short names stay whole; the long ones give way, Sources disagree to its drawing and its number in a narrow row. */
.wv-pp-ptab[data-wv-pp-ptabof="notes"] { flex-shrink: 0; }
@container (max-width: 440px) { .wv-pp-ptab[data-wv-pp-ptabof="disagree"] { flex-shrink: 0; } .wv-pp-ptab[data-wv-pp-ptabof="disagree"] > .wv-pp-ptablab { display: none; } }
/* A tab's number, as the left pane's. */
.wv-pp-ptab > .wv-pp-ptabn { flex: none; font-variant-numeric: tabular-nums; font-size: 0.92em; color: var(--fill-secondary, GrayText); }
@container (max-width: 440px) { .wv-pp-ptab { padding: 0 6px 0 5px; gap: 4px; } .wv-pp-ptab[data-wv-pp-ptabwin] { padding-inline-end: 24px; } .wv-pp-ptabs > .wv-pp-popbtn { margin-inline: -25px 2px; } }
/* Four names on the lower row there: their letters say more than the drawings. */
@container (max-width: 440px) { .wv-pp-sectitle > .wv-pp-ptabs > .wv-pp-ptab > .wv-pp-ptabicon { display: none; } }
.wv-pp-ptab > .wv-pp-ptablab { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-pp-ptab > .wv-pp-ptabicon { flex: none; width: 16px; height: 16px; margin: 0; }
/* Not Zotero's coloured note (people-notes.ts _wvPpNoteMark), which its own rules draw. */
.wv-pp-ptab > .wv-pp-ptabicon:not(.icon) { background: var(--wv-pp-ptabicon) center / auto 16px no-repeat; -moz-context-properties: fill, fill-opacity; fill: var(--fill-secondary, currentColor); }
.wv-pp-ptab[data-wv-pp-ptabof="disagree"] > .wv-pp-ptabicon { width: 22px; }
.wv-pp-ptab:hover { background-color: var(--fill-quarternary, rgba(127,127,127,.2)); }
.wv-pp-ptab:active { background-color: var(--fill-tertiary, rgba(127,127,127,.3)); }
.wv-pp-ptab[aria-selected="true"] { background: var(--material-background, Canvas); border-color: var(--color-panedivider, rgba(127,127,127,.45)); border-bottom-color: transparent; }
.wv-pp-ptab:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: -2px; }
@media (forced-colors) {
  .wv-pp-main[data-wv-pp-psplit] > .wv-pp-bpane > .wv-pp-phead, .wv-pp-uhead { border-bottom-color: CanvasText; }
  .wv-pp-ptab { border-color: CanvasText; color: ButtonText; background: ButtonFace; }
  .wv-pp-ptab:hover { border-color: SelectedItem; }
  .wv-pp-ptab[aria-selected="true"] { border-color: CanvasText; border-bottom-color: Canvas; color: CanvasText; background: Canvas; box-shadow: inset 0 2px SelectedItem; }
  .wv-pp-ptab > .wv-pp-ptabicon:not(.icon) { fill: currentColor; }
}
.wv-pp-bpane:is([data-wv-pp-ptab="tree"], [data-wv-pp-ptab="map"], [data-wv-pp-ptab="grants"]) > :is(.wv-pp-wgrid, .wv-pp-pophold),
.wv-pp-bpane:not([data-wv-pp-ptab="grants"]) > .wv-pp-grantpane,
.wv-pp-bpane:not([data-wv-pp-ptab="tree"]) > .wv-pp-treepane,
.wv-pp-bpane:not([data-wv-pp-ptab="map"]) > .wv-pp-mappane,
.wv-pp-upane:is([data-wv-pp-utab="notes"], [data-wv-pp-utab="disagree"]) > .wv-pp-overview,
.wv-pp-upane:is([data-wv-pp-utab="notes"], [data-wv-pp-utab="disagree"]) > .wv-pp-uhead > .wv-pp-uend,
.wv-pp-upane:not([data-wv-pp-utab="notes"]) > .wv-pp-notepane,
.wv-pp-upane:not([data-wv-pp-utab="disagree"]) > .wv-pp-decide { display: none; }
/* The upper right column. The row's end has what filters the Overview. */
.wv-pp-uend { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
.wv-pp-overview > .wv-pp-sec { margin-top: 8px; }
/* The row of tabs stands at ONE place on the three tabs, the page scrolled or not (typeplus142; MJT 2026-12-25 18:18, on the
   row 8 px lower on the Notes: "The position and fonts are jumping"): at the top of the page's upper part once that is
   scrolled -- 8 px under its edge, as at rest: its 6 px of padding and the 2 px over the column (people.ts) --, the
   Overview passing under it, over the page's background. The 8 px are covered with it. */
.wv-pp-upane > .wv-pp-uhead { position: sticky; top: 0; z-index: 2; background: var(--material-background, Canvas); box-shadow: 0 -8px var(--material-background, Canvas); }
.wv-pp-tracks[data-wv-pp-hsub] > .wv-pp-track-main > .wv-pp-upane > .wv-pp-uhead { top: 2px; }
/* What the keyboard goes to comes out from under it. */
.wv-pp-overview :is(button, [role="button"], [tabindex]) { scroll-margin-top: 38px; }
.wv-pp-uhead[data-wv-pp-scw^="line"] ~ .wv-pp-overview :is(button, [role="button"], [tabindex]) { scroll-margin-top: 68px; }
/* The room a shorter content lacks for the page to stay scrolled where it was (_wvPeopleUtabSet). And an opaque background
   under all that scrolls: the part that scrolls is drawn as a layer of its own, and text on a transparent layer loses its
   ClearType (LCD) smoothing, on some tabs and not on others -- the fonts that jumped. The column of the Notes and of Sources
   disagree, which stays in place, is one more such layer: opaque too. */
.wv-pp-ptop > .wv-pp-tracks { padding-bottom: var(--wv-pp-ufoot, 0px); background: var(--material-background, Canvas); }
/* The Notes: as tall as the page's upper part in view (--wv-pp-ptop-h, _wvPeopleUtabFit; its padding and the 2 px over the
   column taken off), at the same place while the other column scrolls. */
.wv-pp-tracks[data-wv-pp-utab="notes"] > .wv-pp-track-main { position: sticky; top: 0; background: var(--material-background, Canvas); }
.wv-pp-upane[data-wv-pp-utab="notes"] { display: flex; flex-direction: column; box-sizing: border-box; height: calc(var(--wv-pp-ptop-h, 420px) - 20px); min-height: 160px; }
.wv-pp-upane[data-wv-pp-utab="notes"] > .wv-pp-uhead { flex: none; }
/* Sources disagree: beside the profile, at the same place while it scrolls, so that a fact and its values are in view together;
   as tall as what it holds, scrolling inside past the part in view. In one column it scrolls with the page. */
@container (min-width: 900.02px) { .wv-pp-tracks[data-wv-pp-utab="disagree"] > .wv-pp-track-main { position: sticky; top: 0; background: var(--material-background, Canvas); --wv-pp-decide-max: calc(var(--wv-pp-ptop-h, 420px) - 20px); } }
.wv-pp-upane[data-wv-pp-utab="disagree"] { display: flex; flex-direction: column; max-height: var(--wv-pp-decide-max, none); }
.wv-pp-upane[data-wv-pp-utab="disagree"] > .wv-pp-uhead { flex: none; }
.wv-pp-upane > .wv-pp-decide { flex: 0 1 auto; min-height: 0; overflow: auto; margin-inline: -6px; padding-inline: 6px; }
/* The tree's pane: the tree and its own left pane take what the bar and the sources leave, as in its window. */
.wv-pp-bpane > .wv-pp-treepane { flex: 1 1 0; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow: auto; }
.wv-pp-treepane > :not(.wv-pp-lt-row) { flex: none; }
`;

/** The page of `win` and its bottom pane; null in the edit mode, or with no researcher open. */
function paneOf(win: Window): { main: HTMLElement; pane: HTMLElement; rec: string } | null {
    const lp = live();
    const root = lp ? lp._wvPeopleRootOf(win) : null;
    const pane = root ? root.querySelector<HTMLElement>(".wv-pp-main[data-wv-pp-psplit] > .wv-pp-bpane") : null;
    const main = pane ? pane.parentElement : null;
    const rec = main ? main.getAttribute("data-wv-pp-record") : null;
    return pane && main && rec ? { main, pane, rec } : null;
}

/** The page of `win` and its upper right column; null in the edit mode, or with no researcher open. */
function upaneOf(win: Window): { main: HTMLElement; pane: HTMLElement; rec: string } | null {
    const lp = live();
    const root = lp ? lp._wvPeopleRootOf(win) : null;
    const pane = root ? root.querySelector<HTMLElement>(".wv-pp-main .wv-pp-upane") : null;
    const main = pane ? pane.closest<HTMLElement>(".wv-pp-main") : null;
    const rec = main ? main.getAttribute("data-wv-pp-record") : null;
    return pane && main && rec ? { main, pane, rec } : null;
}

const awayOf = (win: Window): WvPpPtabAway => ({ works: !!wvPpPopOf(win), tree: !!wvLtWinOf(win), map: !!wvPmWinOf(win) });

/** The number `count` after the name of the tab `b`, none for 0; `tip` a second line for its tooltip. */
function tabCount(b: HTMLElement, name: string, count: number, tip = "") {
    const had = b.querySelector(":scope > .wv-pp-ptabn");
    if (had) had.remove();
    if (count) wvHtmlEl(b.ownerDocument, "span", "wv-pp-ptabn", String(count), b);
    b.setAttribute("aria-label", count ? name + " " + count : name);
    b.setAttribute("title", tip ? name + "\n" + tip : name);
}

/** A row of tabs drawn: `label` its name for a screen reader, `base` what its ids start with, `panels` each tab's content
 *  (null: none yet), `tips` a second line for a tab's tooltip, `counts` a number after its name, `pick` what a click does,
 *  `wins` the tabs with a window of their own: what opens it. */
function tabRow<T extends WvPpPtab | WvPpUtab>(doc: Document, tabs: readonly T[], o: { label: string; base: string; panels: Record<T, HTMLElement | null>; tips?: Partial<Record<T, string>>; counts?: Partial<Record<T, number>>; pick: (tab: T) => void; wins?: Partial<Record<T, () => void>> }): HTMLElement {
    const list = wvHtmlEl(doc, "div", "wv-pp-ptabs", undefined) as HTMLElement;
    list.setAttribute("role", "tablist");
    list.setAttribute("aria-label", o.label);
    for (const tab of tabs) {
        const name = nameOf(tab), tip = o.tips && o.tips[tab];
        const b = wvHtmlEl(doc, "button", "wv-pp-ptab", undefined, list) as HTMLButtonElement;
        const icon = wvHtmlEl(doc, "span", "wv-pp-ptabicon", undefined, b) as HTMLElement;
        icon.setAttribute("aria-hidden", "true");
        icon.style.setProperty("--wv-pp-ptabicon", 'url("' + ICONS[tab] + '")');
        wvHtmlEl(doc, "span", "wv-pp-ptablab", name, b);
        b.type = "button";
        b.id = o.base + "-ptab-" + tab;
        b.setAttribute("role", "tab");
        b.setAttribute("data-wv-pp-ptabof", tab);
        // The tab drawn again under the keyboard: people.ts _wvPeopleTabRender gives the focus back by this key.
        b.setAttribute("data-wv-pp-focus", "ptab-" + tab);
        b.setAttribute("title", tip ? name + "\n" + tip : name);
        const count = o.counts && o.counts[tab];
        if (count !== undefined) tabCount(b, name, count, tip);
        b.addEventListener("click", (e: MouseEvent) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            o.pick(tab);
        });
        b.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.altKey || e.shiftKey || wvAccelAny(e)) return;
            const to = wvPpTabKey(tabs, e.key, tab, wvSplitRtl(list));
            if (!to && e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            e.stopPropagation();
            const el = to ? list.querySelector<HTMLElement>("[data-wv-pp-ptabof='" + to + "']") : null;
            if (el) el.focus();
        });
        const go = o.wins && o.wins[tab];
        if (go) {
            b.setAttribute("data-wv-pp-ptabwin", "true");
            const w = wvPpWinButton(doc, list, "open", tab === "works" ? "weavero-people-pubs-window-pane" : undefined);
            w.setAttribute("data-wv-pp-popof", tab);
            w.addEventListener("click", (e: MouseEvent) => { e.stopPropagation(); go(); });
        }
        const p = o.panels[tab];
        if (!p) continue;
        if (!p.id) p.id = o.base + "-ppanel-" + tab;
        b.setAttribute("aria-controls", p.id);
        // The line of a content that is away keeps its own role (a status).
        if (!p.hasAttribute("role")) { p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", b.id); }
    }
    return list;
}

/** `tab` drawn as the selected one of the row in `host`. */
function tabMark(host: Element | null, tab: string) {
    for (const b of Array.from(host ? host.querySelectorAll<HTMLElement>(":scope > .wv-pp-ptabs > .wv-pp-ptab") : [])) {
        const on = b.getAttribute("data-wv-pp-ptabof") === tab;
        b.setAttribute("aria-selected", on ? "true" : "false");
        b.setAttribute("tabindex", on ? "0" : "-1");
    }
}

/** The window button of `tab` in the row of `host`: gone while its content is in that window (`away`). */
function tabAway(host: Element | null, tab: string, away: boolean) {
    const b = host ? host.querySelector(":scope > .wv-pp-ptabs > .wv-pp-popbtn[data-wv-pp-popof='" + tab + "']") : null;
    if (b) { if (away) b.setAttribute("data-wv-pp-away", "true"); else b.removeAttribute("data-wv-pp-away"); }
}

/** The row over the paper's pane too, which then begins under it (people-ipane.ts), when the names of the tabs of `pane` have not
 *  their room beside it. Read from the pane's handle and the names, the same wherever the row stands: the same answer at a width,
 *  whatever came before. */
function headRoom(pane: HTMLElement): void {
    const head = pane.querySelector<HTMLElement>(":scope > .wv-pp-sectitle"), tabs = head && head.querySelector<HTMLElement>(":scope > .wv-pp-ptabs"), win = pane.ownerDocument.defaultView;
    if (!head || !tabs || !win || pane.getAttribute("data-wv-pp-ptab") !== "works" || !pane.getClientRects().length) return;
    const split = pane.querySelector<HTMLElement>(":scope > .wv-pp-wgrid > .wv-split"), at = split && split.getClientRects().length ? split.getBoundingClientRect() : null;
    if (!at) { wvSetBoolAttr(pane, "data-wv-pp-hwide", false); return; }
    // Never under the hand that drags the pane's handle: once, when it is let go.
    if (wvSplitHold(pane, "headroom", () => headRoom(pane))) return;
    const h = head.getBoundingClientRect(), cs = win.getComputedStyle(head);
    const room = (wvSplitRtl(head) ? h.right - at.right : at.left - h.left) - (cs ? parseFloat(cs.paddingInlineStart) || 0 : 0);
    // Each name at its own width (people-ptools.ts, the measures of its fit).
    head.setAttribute("data-wv-pp-tmeas", "true");
    const need = tabs.getBoundingClientRect().width;
    head.removeAttribute("data-wv-pp-tmeas");
    wvSetBoolAttr(pane, "data-wv-pp-hwide", need > room + 0.5);
}

/** headRoom now and at each change of the row, of a name or of the paper's pane. */
function headRoomWatch(win: Window & { ResizeObserver?: typeof ResizeObserver }, pane: HTMLElement, head: HTMLElement, tabs: HTMLElement) {
    if (!win.ResizeObserver) { headRoom(pane); return; }
    let seen: Element | null = null;
    const ro = new win.ResizeObserver(() => again());
    const again = () => {
        if (!pane.isConnected) { ro.disconnect(); return; }
        const ip = pane.querySelector(":scope > .wv-pp-wgrid > .wv-pp-ip");
        if (ip !== seen) { if (seen) ro.unobserve(seen); if (ip) ro.observe(ip); seen = ip; }
        headRoom(pane);
    };
    for (const el of [head, ...Array.from(tabs.querySelectorAll(":scope > .wv-pp-ptab"))]) ro.observe(el);
}

class _PeoplePtabsMixin {
    /** The tab the page of `win` shows. */
    _wvPeoplePtabOf(win: Window): WvPpPtab {
        const P = this as unknown as PtabLive, v = P._wvPeopleViewOf(win);
        return wvPpPtabShown(v ? v.ptab : null, awayOf(win), wvPpPtabsOf(P._wvPpMapOn()));
    }

    /** The tabs, their window buttons and the tree's pane put on the bottom pane `pane` of the page `main` (people.ts
     *  _wvPeoplePsplitPlace, once the page is drawn): the head's own title gives way to the tabs. */
    _wvPeoplePtabPlace(win: Window, main: HTMLElement, pane: HTMLElement) {
        const doc = win.document;
        const P = this as unknown as PtabLive;
        const head = pane.querySelector<HTMLElement>(":scope > .wv-pp-sectitle");
        if (!head) return;
        for (const n of Array.from(head.childNodes)) if (n.nodeType === 3) n.remove();
        const base = (P._wvPeopleRootOf(win) || main).id || "wv-pp-root";
        const tree = wvHtmlEl(doc, "div", "wv-pp-treepane", undefined, pane) as HTMLElement;
        tree.setAttribute("data-wv-pp-sec", "tree");
        const map = wvHtmlEl(doc, "div", "wv-pp-mappane", undefined, pane) as HTMLElement;
        map.setAttribute("data-wv-pp-sec", "map");
        const grants = wvHtmlEl(doc, "div", "wv-pp-grantpane", undefined, pane) as HTMLElement;
        grants.setAttribute("data-wv-pp-sec", "grants");
        const move = () => { const lp = live(); if (lp) lp._wvPeoplePtabMove(win); };
        const list = tabRow(doc, wvPpPtabsOf(P._wvPpMapOn()), {
            label: wvStr("weavero-people-ptabs-label", { map: P._wvPpMapOn() ? "yes" : "no" }, null), base, panels: { works: pane.querySelector<HTMLElement>(":scope > :is(.wv-pp-wgrid, .wv-pp-pophold)"), tree, map, grants },
            pick: (tab) => { const lp = live(); if (lp) lp._wvPeoplePtabSet(win, tab); },
            wins: { works: move, tree: move, map: move },
        });
        head.insertBefore(list, head.firstChild);
        const id = main.getAttribute("data-wv-pp-record");
        if (id) P._wvPpGtPlace(win, grants, id);
        this._wvPeoplePtabDraw(win, main, pane);
        if (wvPmWinOf(win)) P._wvPpMapwinDraw(win);
        headRoomWatch(win, pane, head, list);
    }

    /** The number of `tab` on the page of `win`, known or changed after the page was drawn; `tip`: its tooltip's second line. */
    _wvPeoplePtabCount(win: Window, tab: WvPpPtab, count: number, tip: string) {
        const root = (this as unknown as PtabLive)._wvPeopleRootOf(win), b = root ? root.querySelector<HTMLElement>(".wv-pp-bpane > .wv-pp-sectitle [data-wv-pp-ptabof='" + tab + "']") : null;
        if (b) tabCount(b, nameOf(tab), count, tip);
    }

    /** The pane as its tab says: the selected tab, its content (the tree drawn the first time its tab shows), the
     *  button's tooltip, the line of a content that is in its window. */
    _wvPeoplePtabDraw(win: Window, mainArg?: HTMLElement, paneArg?: HTMLElement) {
        const P = this as unknown as PtabLive;
        const at = mainArg && paneArg ? { main: mainArg, pane: paneArg, rec: mainArg.getAttribute("data-wv-pp-record") || "" } : paneOf(win);
        if (!at) return;
        const { main, pane, rec } = at;
        const away = awayOf(win);
        const tab = this._wvPeoplePtabOf(win);
        pane.setAttribute("data-wv-pp-ptab", tab);
        headRoom(pane);
        tabMark(pane.querySelector(":scope > .wv-pp-sectitle"), tab);
        // A content already in its window leaves its button's place empty, nothing moves.
        tabAway(pane.querySelector(":scope > .wv-pp-sectitle"), "works", away.works);
        tabAway(pane.querySelector(":scope > .wv-pp-sectitle"), "tree", away.tree);
        tabAway(pane.querySelector(":scope > .wv-pp-sectitle"), "map", !!away.map);
        if (away.works && away.tree && tab !== "grants" && (tab !== "map" || away.map)) main.setAttribute("data-wv-pp-psplit-bare", "true");
        else main.removeAttribute("data-wv-pp-psplit-bare");
        const grants = tab === "grants" ? pane.querySelector<HTMLElement>(":scope > .wv-pp-grantpane") : null;
        if (grants) { try { P._wvPpGtDraw(win, grants); } catch (e) { Zotero.debug("[Weavero] people grants tab err: " + (e instanceof Error ? e.message : "")); } }
        const box = pane.querySelector<HTMLElement>(":scope > .wv-pp-treepane");
        if (box && tab === "tree") {
            const want = away.tree ? "hold" : "tree";
            if (box.getAttribute("data-wv-pp-tree") !== want) {
                box.textContent = "";
                box.setAttribute("data-wv-pp-tree", want);
                try {
                    if (want === "hold") {
                        wvPpToolsDrop(pane, "tree");
                        wvPpHoldLine(win.document, box, { away: "weavero-people-lt-away", showTip: "weavero-people-lt-show-tip", backTip: "weavero-people-lt-back-tip" },
                            () => { const w = wvLtWinOf(win); if (w) w.focus(); }, () => { const lp = live(); if (lp) lp._wvLtBringBack(win); });
                    }
                    else {
                        P._wvLtState(win, rec);
                        P._wvLtDraw(win, box);
                    }
                }
                catch (e) { Zotero.debug("[Weavero] people tree tab err: " + (e instanceof Error ? e.message : "")); }
            }
        }
        const map = tab === "map" ? pane.querySelector<HTMLElement>(":scope > .wv-pp-mappane") : null;
        if (map && !away.map) { try { P._wvPpMapPut(win, win, map); } catch (e) { Zotero.debug("[Weavero] people map tab err: " + (e instanceof Error ? e.message : "")); } }
        else if (map && !map.querySelector(":scope > .wv-pp-pophold")) {
            map.textContent = "";
            wvPpHoldLine(win.document, map, { away: "weavero-people-map-away", showTip: "weavero-people-map-show-tip", backTip: "weavero-people-map-back-tip" },
                () => { const w = wvPmWinOf(win); if (w) w.focus(); }, () => { const lp = live(); if (lp) lp._wvPpMapwinClose(win); });
        }
        P._wvPeoplePsplitDraw(main, P._wvPeoplePsplitState(win));
        // The tab's tools, on the line of the tabs, had no width while another was shown.
        wvPpToolsFit(wvPpToolsOf(pane, tab));
    }

    /** `tab` shown on the page of `win`, the pane unfolded when it was folded. `on`: the tree centred on that person
     *  (a chip of the page's Mentors and Trainees), the keyboard's focus on their card when the keyboard asked. */
    _wvPeoplePtabSet(win: Window, tab: WvPpPtab, on?: { key: string; keyboard: boolean }) {
        const P = this as unknown as PtabLive;
        const at = paneOf(win);
        const v = P._wvPeopleViewOf(win);
        if (!at || !v) return;
        v.ptab = { tab };
        // The page before, left over this one for its list: not over another tab.
        if (tab !== "works") P._wvPeopleWorksUnhold(win, v);
        if (P._wvPeoplePsplitState(win) === "fold") P._wvPeoplePsplitSet(win, "");
        if (on && tab === "tree" && !wvLtWinOf(win)) P._wvLtFocusOn(win, at.rec, on.key, on.keyboard);
        this._wvPeoplePtabDraw(win);
        // Back on the list: the split's floor is measured on it.
        if (tab === "works") { try { win.requestAnimationFrame(() => { const lp = live(); if (lp) lp._wvPeoplePsplitFloor(win, at.main); }); } catch (e) {} }
    }

    /** The tab shown has a window of its own to go to, and is not in it. */
    _wvPeoplePtabMovable(win: Window): boolean { const tab = this._wvPeoplePtabOf(win); return tab !== "grants" && !awayOf(win)[tab]; }

    /** The button of the tab shown: its content in its window. */
    _wvPeoplePtabMove(win: Window) {
        const P = this as unknown as PtabLive;
        const v = P._wvPeopleViewOf(win);
        const tab = this._wvPeoplePtabOf(win);
        if (!v || !v.sel || !this._wvPeoplePtabMovable(win)) return;
        if (tab === "tree") P._wvLtOpenWindow(win, v.sel);
        else if (tab === "map") P._wvPpMapwinOpen(win);
        else P._wvPpPopOpen(win);
    }

    /** The content of `tab` has gone to its window (`back` false: the pane shows what is left, by itself) or is here
     *  again (`back` true: its tab shown). The page's state only; the caller draws. */
    _wvPeoplePtabMoved(win: Window, tab: WvPpPtab, back: boolean) {
        const v = (this as unknown as PtabLive)._wvPeopleViewOf(win);
        if (v) v.ptab = back ? { tab } : null;
    }

    // ---- the upper right column -------------------------------------------------------------------

    /** The tab the upper right column of the page of `win` shows. */
    _wvPeopleUtabOf(win: Window): WvPpUtab {
        const v = (this as unknown as PtabLive)._wvPeopleViewOf(win);
        const at = upaneOf(win);
        return wvPpUtabShown(v ? v.utab : null, (v && v.sel) || "", wvPpUtabsOf(!!at && !!at.pane.querySelector(":scope > .wv-pp-decide")));
    }

    /** The column's contents and their tabs drawn at the head of the main track `track` of researcher `rec`'s page
     *  `main`; returns the Overview's place, for people.ts to fill. */
    _wvPeopleUtabPlace(win: Window, main: HTMLElement, track: HTMLElement, rec: WvPpRecord): HTMLElement {
        const doc = win.document;
        const P = this as unknown as PtabLive;
        // Another researcher's page: the tab the one before was opened on (Notes, from a match) is over.
        const v = P._wvPeopleViewOf(win);
        if (v && v.utab && v.utab.once && v.utab.once.rec !== rec.id) v.utab.once = null;
        const pane = wvHtmlEl(doc, "div", "wv-pp-upane", undefined, track) as HTMLElement;
        const head = wvHtmlEl(doc, "div", "wv-pp-uhead", undefined, pane) as HTMLElement;
        const over = wvHtmlEl(doc, "div", "wv-pp-overview", undefined, pane) as HTMLElement;
        const notes = wvHtmlEl(doc, "div", "wv-pp-notepane", undefined, pane) as HTMLElement;
        notes.setAttribute("data-wv-pp-sec", "notes");
        const dis = wvHtmlEl(doc, "div", "wv-pp-decide", undefined) as HTMLElement;
        dis.setAttribute("data-wv-pp-sec", "disagree");
        const has = P._wvPpDecideDraw(win, dis, rec), left = has ? wvSfConflicts(rec, P._wvPeopleSrcfOf(win, rec.id)).length : 0;
        if (has) pane.appendChild(dis);
        head.appendChild(tabRow(doc, wvPpUtabsOf(has), {
            label: wvStr("weavero-people-utabs-label", null, null), base: (P._wvPeopleRootOf(win) || main).id || "wv-pp-root", panels: { overview: over, notes, disagree: has ? dis : null },
            // How it counts: by the author's name, until the Publications are read (people-scope.ts _wvPeopleScopeChips).
            tips: { overview: wvStr("weavero-people-pane-lib-title", null, null), ...(left ? { disagree: wvStr("weavero-people-disagree-tip", { count: left }, null) } : {}) },
            counts: { disagree: left },
            pick: (tab) => { const lp = live(); if (lp) lp._wvPeopleUtabSet(win, tab); },
            // The note in a window of its own (people-notewin.ts), as the bottom pane's tabs.
            wins: { notes: () => { const lp = live(); if (lp) lp._wvPpNotewinOpen(win, rec.id); } },
        }));
        wvHtmlEl(doc, "div", "wv-pp-uend", undefined, head);
        P._wvPpNoteMark(win, rec);
        return over;
    }

    /** The words under the name in the tooltip of the Overview's tab, in the tab row `head`: how the Overview counts. */
    _wvPeopleUtabTip(head: HTMLElement, words: string) {
        const tab = head.querySelector<HTMLElement>("[data-wv-pp-ptabof='overview']");
        if (!tab) return;
        const at = tab.hasAttribute("data-wv-pp-tip") ? "data-wv-pp-tip" : "title", tip = wvStr(WV_PP_PTAB_NAMES.overview, null, null) + "\n" + words;
        if (tab.getAttribute(at) !== tip) tab.setAttribute(at, tip);
    }

    /** The column as its tab says, once the page is in its two parts (people.ts _wvPeoplePsplitPlace): the selected tab,
     *  its content (the editor made the first time the notes show). */
    _wvPeopleUtabDraw(win: Window) {
        const P = this as unknown as PtabLive;
        const at = upaneOf(win);
        if (!at) return;
        const tab = this._wvPeopleUtabOf(win), root = P._wvPeopleRootOf(win), v = P._wvPeopleViewOf(win) as Parameters<typeof wvPpColsTake>[1];
        wvPpColsTake(root, v);
        at.pane.setAttribute("data-wv-pp-utab", tab);
        const tracks = at.pane.closest(".wv-pp-tracks");
        if (tracks) tracks.setAttribute("data-wv-pp-utab", tab);
        wvPpColsBack(root, v);
        tabMark(at.pane.querySelector(":scope > .wv-pp-uhead"), tab);
        if (tab === "notes") {
            const np = at.pane.querySelector<HTMLElement>(":scope > .wv-pp-notepane"), r = P._wvPeopleGetRec(at.rec);
            if (np && r) P._wvPpNoteDraw(win, np, r);
            tabAway(at.pane.querySelector(":scope > .wv-pp-uhead"), "notes", !!P._wvPpNotewinOf(at.rec));
        }
        P._wvPpNotePlace(win);
        // The row's end is back with the Overview: the count chips take the room there is now.
        if (tab === "overview") P._wvPeopleScopeFit(win);
    }

    /** The height of the page's upper part `top`, for the notes: now and at each change. */
    _wvPeopleUtabFit(win: Window, top: HTMLElement) {
        const side = top.querySelector<HTMLElement>("[data-wv-pp-track='profile']");
        const fit = () => {
            // Whole pixels, never more than there are: clientHeight rounds up too, and the Notes scrolled the page by 1 px.
            const h = Math.min(top.clientHeight, Math.floor(top.getBoundingClientRect().height));
            if (h <= 0) return;
            // The left column folded away (people.ts _wvPeopleSplitFoldSet): its one line left is over this column.
            const over = side && side.closest("[data-wv-pp-colfold]") ? side.getBoundingClientRect().height + 8 : 0;
            top.style.setProperty("--wv-pp-ptop-h", Math.floor(h - over) + "px");
        };
        fit();
        try {
            const ro = new win.ResizeObserver(fit);
            ro.observe(top);
            if (side) ro.observe(side);
        } catch (e) {}
    }

    /** `tab` shown in the upper right column of the page of `win`, the page's upper part brought back when it was folded
     *  away. */
    _wvPeopleUtabSet(win: Window, tab: WvPpUtab) {
        const P = this as unknown as PtabLive;
        const v = P._wvPeopleViewOf(win);
        if (!v || !upaneOf(win)) return;
        v.utab = { tab };
        this._wvPeopleUtabReveal(win);
        if (tab !== "disagree") this._wvPeopleUtabDecided(win);
        this._wvPeopleUtabKeep(win, () => this._wvPeopleUtabDraw(win));
    }

    /** `draw` shows another tab, or folds a section: the row of tabs, or the section's head `el`, stays where it is under the
     *  pointer. A content too short for the page to stay scrolled as far would bring it down: the room it lacks is put under it
     *  (--wv-pp-ufoot): under the two columns, or in the one that scrolls by itself (people-colscroll.ts), where the row of tabs
     *  does not move. */
    _wvPeopleUtabKeep(win: Window, draw: () => void, el?: HTMLElement) {
        const at = upaneOf(win), row = el || (at && at.pane.querySelector<HTMLElement>(":scope > .wv-pp-uhead"));
        const top = row && wvPpColOf(row), tracks = top && (top.querySelector<HTMLElement>(":scope > .wv-pp-tracks") || top);
        if (!top || !tracks || !row) { draw(); return; }
        const y = row.getBoundingClientRect().top, scroll = top.scrollTop;
        tracks.style.removeProperty("--wv-pp-ufoot");
        draw();
        top.scrollTop = scroll;
        const lack = scroll - (top.scrollHeight - top.clientHeight);
        if (lack <= 0 || Math.abs(row.getBoundingClientRect().top - y) <= 0.5) return;
        tracks.style.setProperty("--wv-pp-ufoot", Math.ceil(lack) + "px");
        top.scrollTop = scroll;
    }

    /** Sources disagree left for another tab: what was decided in it goes from it, and the tab with the last one. */
    _wvPeopleUtabDecided(win: Window) {
        const P = this as unknown as PtabLive;
        const at = upaneOf(win), rec = at ? P._wvPeopleGetRec(at.rec) : null;
        if (!P._wvPpDecideLeave(win) || !at || !rec) return;
        const box = at.pane.querySelector<HTMLElement>(":scope > .wv-pp-decide"), b = at.pane.querySelector(":scope > .wv-pp-uhead [data-wv-pp-ptabof='disagree']");
        if (!box || P._wvPpDecideDraw(win, box, rec)) return;
        box.remove();
        if (b) b.remove();
    }

    /** Researcher `id`'s page, when it is drawn next, on its Notes, or on `tab`, that page alone. */
    _wvPeopleUtabOnce(win: Window, id: string, tab: WvPpUtab = "notes") {
        const v = (this as unknown as PtabLive)._wvPeopleViewOf(win);
        if (!v) return;
        v.utab = { tab: (v.utab && v.utab.tab) || null, once: { rec: id, tab } };
        this._wvPeopleUtabReveal(win);
    }

    /** The page's upper part, folded away for the Publications, back. */
    _wvPeopleUtabReveal(win: Window) {
        const P = this as unknown as PtabLive;
        if (P._wvPeoplePsplitState(win) === "max") P._wvPeoplePsplitSet(win, "");
    }
}

const _ptDescriptors = Object.getOwnPropertyDescriptors(_PeoplePtabsMixin.prototype);
delete (_ptDescriptors as { constructor?: unknown }).constructor;
export const peoplePtabsMethods = _ptDescriptors;

/** "Connections" in the toolbar over the Researchers list: the map of the rows checked, of the one selected, or of everybody. */
export function wvPmOverviewButton(plugin: unknown, win: Window, row: Element): void {
    const P = plugin as { _wvPpMapOn(): boolean };
    if (!P._wvPpMapOn()) return;
    const doc = win.document, b = (doc as unknown as { createXULElement(n: string): Element }).createXULElement("toolbarbutton"), now = (): { _wvPpMapFrom(w: Window): string; _wvPpMapFromTip(w: Window): string; _wvPpMapStart(w: Window, key: string): void } | null => live() as never;
    b.id = "wv-pp-map-button";
    b.className = "zotero-tb-button";
    b.setAttribute("tabindex", "0");
    b.setAttribute("aria-label", wvStr("weavero-people-sec-map", null, null));
    (b as HTMLElement).style.listStyleImage = "url(\"" + MAP_ICON + "\")";
    // `context-fill` in the text's color: black on the dark page without it. The icon in it inherits both.
    (b as HTMLElement).style.setProperty("-moz-context-properties", "fill");
    (b as HTMLElement).style.setProperty("fill", "currentColor");
    // What it will show changes with the rows chosen, without the toolbar being drawn again.
    const tip = (): void => { const lp = now(); if (lp) b.setAttribute("tooltiptext", wvStr("weavero-people-sec-map", null, null) + "\n" + lp._wvPpMapFromTip(win)); };
    b.addEventListener("mouseenter", tip);
    b.addEventListener("focus", tip);
    b.addEventListener("command", () => { const lp = now(); if (lp) lp._wvPpMapStart(win, lp._wvPpMapFrom(win)); });
    tip();
    row.appendChild(b);
}
