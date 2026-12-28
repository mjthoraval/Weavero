// The form of the Researcher tab's ITEM PANE for one selected publication (paperinfo141, MJT 2026-12-23 12:03:
// "Could you try the same design as in the feeds instead of the F option?"; 12:04: "OK for the Feeds design. Also
// include the Weavero additions to the feeds"): a FEED ITEM's pane, of Zotero's own pieces --
//   - a head that never scrolls, as high as what it says (MJT 2026-12-23, "Why this empty space?")
//     (elements/itemPaneHeader.js, as the user's View As has it: people-iphead.ts), with two split buttons under it
//     (elements/itemPane.js's custom head, scss/elements/_splitMenuButton.scss): Open in Browser and Add to
//     “My Library” for a paper your libraries do not hold, Open PDF and Show in … for one they do;
//   - Zotero's collapsible sections (elements/collapsibleSection.js), in a feed item's order (MJT 2026-12-23, "The info
//     should be above the abstract, same as in the feeds"): Info, folded at first, Graphical Abstract
//     (backlinks.ts WV_SIDENAV_TIE), Abstract (four lines, then More), Why relevant (the last there: it is locked at
//     the bottom, pane-lock.ts); then what a feed item does not have, Attachments and Notes, Collections and Tags; one
//     with nothing to say is not there;
//   - the side navigation at its right edge: Zotero's toggle of the pane, then an icon per section
//     (scss/elements/_itemPaneSidenav.scss; the element itself needs the library pane's machinery and writes the order of
//     ITS sections). It is there with nothing selected too, and with the pane collapsed, alone.
// What is folded is remembered for this pane alone (weavero.people.ipaneFolds), and whether it is collapsed
// (weavero.people.ipaneShut): Zotero's panes.*.open and its own pane's state are neither read nor written.
//
// "Why relevant" is the feeds' section, code and score (feeds.ts _wvFdWorkRec, _wvFdWhyDraw), computed on this
// computer. The researcher whose page it is wrote every paper of the list: counted, they would add the same points to
// each (a followed author's 40), so they are left out of what is scored and the score's tooltip says so.
//
// Mixed onto WeaveroPlugin.prototype after people-ipane.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr, wvZoteroMenuText, wvZoteroText } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr, wvTitleInto } from "../lib/dom";
import { wvAccelAny } from "../lib/keys";
import { wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { wvDoiUrl } from "../lib/text";
import { wvPpEpmcPage } from "../lib/people-epmc";
import { WV_PP_MARK, wvPpMark, wvPpMarkCSS } from "../lib/people-mark";
import { WV_PP_SOURCES, WvPpRecord, wvPpDisplayName, wvPpIds, wvPpLastKey, wvPpNameForms, wvPpNameMatch, wvPpSplitName } from "../lib/people-record";
import { WvPpWork, wvPpWorkAuthors } from "../lib/people-sources";
import { wvScLastShared } from "../lib/people-scope";
import { wvPwNameFits } from "../lib/people-works";
import { wvMainWins } from "../lib/windows";
import type { WvAtTarget } from "../lib/add-target";
import type { WvFdWhyPaper, WvFdWorkData } from "./feeds";
import { WV_PP_SRC_LINE } from "./people-pane";
import { WV_IP_HEAD_CSS, wvIpHeadDraw } from "./people-iphead";
import { wvPpPopOf } from "./people-popwin";
import { wvPpFromTip } from "./people-srctip";
import { WV_REFS_ABS_LINES, refsCardActIcon, refsCardActs, refsLibs, wvRefsAbsCSS, wvRefsAbsMoreWord, wvRefsBtnOff, wvRefsExternal, wvRefsMarkExternal, wvRefsMarkMissing } from "./refs";
import { WV_PP_BESIDE, WvPpWorkRowLike, WvZItem, wvPpMatchHow, wvPpRtOf } from "./people-ipane";
import { wvRtCardLine } from "./retraction";

/** What this pane's folds are kept in: "info:0,abstract:1", a section at a time as the user turned it. */
const WV_PP_IPFOLDS_PREF = "weavero.people.ipaneFolds";
/** Among them: the abstract whole (More), for every publication until Less. */
const ABS_WHOLE = "abstract-whole";
/** The section every paper opens at, "" for the top (Zotero's Pin Section, of this pane alone). */
const WV_PP_IPPIN_PREF = "weavero.people.ipanePin";
/** The pane collapsed to its side navigation. */
const WV_PP_IPSHUT_PREF = "weavero.people.ipaneShut";
/** The score waits for the selection to rest, so that the arrow keys run through the list free of it. */
const WHY_REST_MS = 150;
/** One kept from before only has to be drawn: past the next key of a held arrow. */
const WHY_KEPT_MS = 45;
/** A pane this low and this wide (under the list) has its head beside the sections, not over them. */
const LOW_MAX = 320, LOW_WIDE = 520;
/** The head's paddings, border and buttons, and as the compact head has them; what it says at the least before that part
 *  scrolls: four lines of a bibliography entry. */
const HEAD_PX = 51, HEAD_LEAST_PX = 39, WORDS_PX = 4, WORDS_EM = 6;
/** The authors shown in Info before "N more". */
const INFO_AUTHORS = 10;

type SecKey = "abstract" | "ga" | "why" | "info" | "files" | "colls";
/** The sections in a feed item's order (guard: people-ipane-form.spec.js, against the feeds' own pane), Zotero's pane whose
 *  icon and colour each takes, and whether it is open at first. */
const SECS: ReadonlyArray<{ key: SecKey; pane: string; open: boolean }> = [
    { key: "info", pane: "info", open: false },
    { key: "ga", pane: "", open: true },
    { key: "abstract", pane: "abstract", open: true },
    { key: "why", pane: "", open: true },
    { key: "files", pane: "attachments", open: true },
    { key: "colls", pane: "libraries-collections", open: true },
];

interface IpAuthor { name: string; last: string; first: string; id: string; role: string; self: boolean; rec: WvPpRecord | null; maybe: boolean }
interface IpZSection extends Element { _saveOpenState?: () => void; _restoreOpenState?: () => void }
interface IpCtx { wvLib: boolean; itemID: number; _window: Window; tabID: string | null; type: string }
interface IpState { win: Window; r: WvPpWorkRowLike; item: WvZItem | null; unread: boolean; ro: ResizeObserver | null; timer: number; gaTimer: number; bodies: Map<SecKey, HTMLElement>; main: HTMLElement; body: HTMLElement; nav: HTMLElement; authors: IpAuthor[]; width: number; gone: boolean; to: Element | null; at: number }
/** The plugin's methods this module calls. */
interface IpHost {
    _wvPeopleDB?: unknown;
    _wvNtShown(win: Window): void;
    _wvPref(k: string): unknown;
    _launchURL(url: string): void;
    _wvOpenHostWin?(win: Window): Window | null;
    _wvPeopleAllSync(): WvPpRecord[];
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPeopleTableOpen(win: Window, id: string, edit: boolean): void;
    _wvPeopleMenuAt(win: Window, id: string, anchor: Element | null, x: number, y: number, fill: (pop: Element) => void): Element | null;
    _wvPeopleIpCtx(win: Window): IpCtx;
    _wvPeopleIpAbsText(win: Window, box: HTMLElement, text: string): HTMLElement;
    _wvPeopleIpAbsWeb(win: Window, box: HTMLElement, w: WvPpWork): void;
    _wvPeopleIpChildren(win: Window, box: HTMLElement, ctx: IpCtx, children: WvZItem[]): void;
    _wvPeopleIpMenuBtn(win: Window, mb: HTMLElement, id: string, fill: (pop: Element) => void, when?: (e: MouseEvent) => boolean): void;
    _wvRefsChildren(item: WvZItem): { grid: WvZItem | null; atts: WvZItem[]; notes: WvZItem[] } | null;
    _wvRefsAct(ctx: IpCtx, act: string, ids: number[], view: string, btn?: Element): Promise<boolean>;
    _wvRefsCanSplit(ctx: IpCtx): boolean;
    _wvRefsOnlineURL(item: WvZItem): string | null;
    _wvRefsShowInLibrary(item: WvZItem, win: Window): Promise<boolean>;
    _wvRefsCardImage(item: WvZItem): (WvZItem & { getFilePathAsync(): Promise<string | false> }) | null;
    _wvRefsCardShown(host: Element, card: Element): Promise<void>;
    _wvAttachmentIconURL(att: WvZItem): string | null;
    _bmShowInLibraryIcon(bm: { libraryID: number }, win: Window): string;
    _wvBuildCopyAsSubmenu?(doc: Document, sub: Element, getItems: () => unknown): void;
    _wvAmTarget(win: Window): WvAtTarget;
    _wvAmTargetName(t: WvAtTarget): string;
    _wvAmTargetImage(t: WvAtTarget): string;
    _wvAmTargetFill(menu: Element, target: WvAtTarget, pick: (t: WvAtTarget) => void): void;
    _wvAmAdd(win: Window, ids: { doi: string }, hint: string, target?: WvAtTarget): Promise<unknown>;
    _wvFdOn(): boolean;
    _wvFdWorkRec(key: string, d: WvFdWorkData): Promise<unknown>;
    _wvFdWorkHad(key: string): unknown;
    _wvFdByDoi(doi: string): Promise<number>;
    _wvFdWhyDraw(body: Element, doc: Document, paper: WvFdWhyPaper, r: unknown): void;
    _wvFdSecInit(h: { body: Element; doc: Document; refresh: () => void }): void;
    _wvFdSecDestroy(h: { body: Element }): void;
    _wvGaParse(item: unknown, win: Window): { pics: unknown[] } | null;
    _wvGaSecInit(h: { doc: Document }): void;
    _wvGaSecBuild(body: Element, doc: Document, item: unknown): Promise<void>;
    _wvGaSecDestroy(h: { body: Element }): void;
}
interface IpZotero {
    debug(s: string): void;
    getString(k: string): string;
    ItemFields: { getItemTypeFields(t: number): number[]; getName(f: number): string; getLocalizedString(f: string | number): string; getID(f: string): number };
    ItemTypes: { getLocalizedString(t: string | number): string };
    CreatorTypes: { getLocalizedString(t: string | number): string; getName(t: number): string };
    Collections: { get(id: number): { name: string } | false | null };
    Items: { getAsync(id: number): Promise<unknown> };
    Prefs: { get(k: string): string | number | boolean | undefined; set(k: string, v: string | number): void };
    ItemPaneManager?: { customSectionData?: { options?: Array<{ paneID: string; header?: { icon?: string; darkIcon?: string }; sidenav?: { icon?: string; darkIcon?: string } }> } };
    Utilities: { Internal: { copyTextToClipboard(s: string): void; } };
}
declare const Zotero: IpZotero;

const states = new WeakMap<Element, IpState>();
/** The step of _wvPpIfBtnFit that fitted, by width, font and words. */
const fits = new Map<string, number>();
/** The target each window's Add button names once one was chosen from its menu. */
const targets = new WeakMap<Window, WvAtTarget>();
const live = (): (IpHost & _PeopleIpFormMixin) | null => wvLivePlugin() as (IpHost & _PeopleIpFormMixin) | null;
const quiet = (fn: () => void) => { try { fn(); } catch (e) {} };
const errOf = (e: unknown) => (e instanceof Error ? e.message : "?");

/** The pane as a feed item's: the values of item-pane-header, .zotero-view-item, item-pane-sidenav and info-box
 *  (scss/elements/), whose rules are written on Zotero's own element names. */
export const WV_PP_IPF_CSS = `
.wv-pp-ip { padding: 0; gap: 0; overflow: hidden; flex-direction: row; container: wvip / inline-size; height: 0; min-height: max(100%, 18em); }
:is(.wv-pp-main[data-wv-pp-psplit], .wv-pp-popwin) .wv-pp-ip { height: auto; min-height: 0; }
.wv-pp-ip:is([data-wv-pp-ip="none"], [data-wv-pp-ip="multi"]) > .wv-pp-ip-main { justify-content: center; }
.wv-pp-ip-main { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.wv-pp-ip-head { flex: none; display: flex; flex-direction: column; padding: 8px; border-bottom: 1px solid var(--fill-quinary); line-height: 1.3333; }
.wv-pp-ip-aumore { cursor: pointer; }
.wv-pp-ip-aumore:hover { text-decoration: underline; }
/* An author who has a page: the library's mark (lib/people-mark.ts), 4 px before the name, at the end of the labels'
   column and out of the text, so that the names stay under one another and a label is where it is on every other row; the
   first author's label ends before the mark. */
${wvPpMarkCSS(".wv-pp-ip-val ." + WV_PP_MARK)}
.wv-pp-ip-val > div:has(> .${WV_PP_MARK}) { position: relative; }
.wv-pp-ip-val .${WV_PP_MARK} { position: absolute; inset-inline-end: calc(100% + 4px); top: calc((1lh - 18px) / 2); user-select: none; }
.wv-pp-ip-row:has(> .wv-pp-ip-val > div:first-child > .${WV_PP_MARK}) > .wv-pp-ip-lab { padding-inline-end: 18px; }
.wv-pp-ip-au[data-wv-self] { font-weight: 600; }
/* What the head says, whole, as in Zotero's item pane header (scss/elements/_itemPaneHeader.scss): no room kept for what a
   paper does not have, nothing cut; past a quarter of the pane's height (_wvPpIfFit) it scrolls. Zotero's buttons scroll
   with it, ours stay. */
.wv-pp-ip-words { min-height: 0; max-height: var(--wv-ip-words, none); overflow: hidden auto; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); }
${WV_IP_HEAD_CSS}
.wv-pp-ip-main[data-wv-low] { flex-direction: row; }
.wv-pp-ip-main[data-wv-low] > .wv-pp-ip-head { flex: 0 0 42%; box-sizing: border-box; min-width: 0; border-bottom: 0; border-inline-end: 1px solid var(--fill-quinary); }
.wv-pp-ip-main[data-wv-low] > .wv-pp-ip-body { min-width: 0; }
/* The least pane, under a table in a low window (_wvPpIfFit): the buttons whole, and more of what is over them. */
.wv-pp-ip-main[data-wv-least] > .wv-pp-ip-head { padding-block: 4px; }
.wv-pp-ip-main[data-wv-least] > .wv-pp-ip-head > .wv-pp-ip-acts { margin-top: 4px; }
.wv-pp-ip-acts { display: flex; gap: 8px; margin-top: 8px; }
.wv-pp-ip-acts > button { flex: 1 1 0; min-width: 0; margin: 0; height: 26px; padding: 0 8px; font: inherit; color: var(--fill-primary); -moz-context-properties: fill, fill-opacity; }
.wv-pp-ip-acts > button:not(.split-menu-button) { display: flex; align-items: center; justify-content: center; }
.wv-pp-ip-btxt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pp-ip-acts > button > img { display: none; flex: none; width: 16px; height: 16px; -moz-context-properties: fill, fill-opacity; fill: currentColor; }
/* Equal while their words fit; then each as wide as its words need; then short words, and the way to open the paper by its
   icon alone: no word is ever cut before that (_wvPpIfBtnFit). */
.wv-pp-ip-acts:is([data-wv-fit="words"], [data-wv-fit="icon"]) > button { flex: 1 1 auto; }
.wv-pp-ip-acts:is([data-wv-fit="words"], [data-wv-fit="icon"]) > .split-menu-button > [anonid="button-image-and-text-box"] { width: auto; min-width: 0; }
.wv-pp-ip-acts[data-wv-fit="icon"] > button:not(.split-menu-button) { flex: 0 0 34px; }
.wv-pp-ip-acts[data-wv-fit="icon"] > button:not(.split-menu-button) > img { display: block; }
.wv-pp-ip-acts[data-wv-fit="icon"] > button:is([data-wv-pp-ip-act="web"], [data-wv-pp-ip-act="online"], [data-wv-pp-ip-act="open"]) .wv-pp-ip-btxt { display: none; }
.wv-pp-ip-acts[data-wv-fit="icon"] > .split-menu-button[data-wv-pp-ip-act="open"] { flex: 0 0 auto; }
/* Zotero's 4 px after a split button's icon separate it from the words: with none, they put the icon 2 px off. */
.wv-pp-ip-acts[data-wv-fit="icon"] > .split-menu-button[data-wv-pp-ip-act="open"] [anonid="button-image"] { margin-inline-end: 0; }
.wv-pp-ip-acts > button[aria-disabled="true"] { opacity: .5; }
.wv-pp-ip-acts > .split-menu-button { --split-button-icon-color: var(--accent-blue); }
.wv-pp-ip-body { flex: 1 1 0; min-height: 0; overflow: hidden auto; padding: 0 8px 8px; display: flex; flex-direction: column; gap: 1px; }
.wv-pp-ip-body > collapsible-section { flex: none; min-width: 0; }
.wv-pp-ip-body > collapsible-section > .head, .wv-pp-ip-body > collapsible-section > .head > .title { min-width: 0; overflow: hidden; }
.wv-pp-ip-body > collapsible-section[data-wv-ip-icon] > .head .title::before { content: ""; width: 16px; height: 16px; background: var(--wv-ip-icon) center / 16px no-repeat; }
@media (prefers-color-scheme: dark) { .wv-pp-ip-body > collapsible-section[data-wv-ip-icon] > .head .title::before { background-image: var(--wv-ip-icon-dark); } }
.wv-pp-ip-sec { min-width: 0; contain: inline-size; }
.wv-pp-ip-nav { flex: none; box-sizing: border-box; width: 37px; border-inline-start: var(--material-panedivider); padding: 6px 4px 0; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.wv-pp-ip-nav > .wv-pp-ip-navline { flex: none; width: 20px; border-bottom: 1px solid var(--fill-quinary); }
/* The page measured, by its name: the pane is a container too. Under the list the pane is not collapsed, as Zotero's stacked pane has no toggle here; with icons that lead nowhere, what it holds alone. */
@container wvpage (max-width: 760px) { .wv-pp-ip-nav > :is([data-wv-pp-ip-act="toggle-pane"], .wv-pp-ip-navline), .wv-pp-ip-nav[data-wv-idle] { display: none; } }
/* Collapsed: the icons are left, and the list takes the rest. */
@container wvpage (min-width: 760.02px) {
  ${WV_PP_BESIDE}[data-wv-pp-ipshut] { grid-template-columns: minmax(0, 1fr) 14px 37px; }
  [data-wv-pp-ipshut] > .wv-pp-wgrid > .wv-split, [data-wv-pp-ipshut] > .wv-pp-wgrid > .wv-pp-ip > .wv-pp-ip-main { display: none; }
  [data-wv-pp-ipshut] > .wv-pp-wgrid > .wv-pp-ip > .wv-pp-ip-nav { width: 36px; border-inline-start: none; padding-inline-start: 3px; }
}
.wv-pp-ip-navb { width: 28px; height: 28px; margin: 0; padding: 4px; box-sizing: border-box; border: 0; border-radius: 5px; background: transparent center / 20px no-repeat; appearance: none;
  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; background-image: var(--wv-ip-nav); fill: var(--wv-ip-color, var(--fill-secondary)); stroke: var(--wv-ip-color, var(--fill-secondary)); }
@media (prefers-color-scheme: dark) { .wv-pp-ip-navb[data-wv-ip-icon] { background-image: var(--wv-ip-nav-dark); } }
.wv-pp-ip-navb[disabled] { opacity: .6; pointer-events: none; }
.wv-pp-ip-navb[hidden] { display: none; }
.wv-pp-ip-navb[data-wv-pp-ip-act="toggle-pane"] { --wv-ip-nav: url("chrome://zotero/skin/20/universal/sidebar.svg"); }
.wv-pp-ip-navb[data-wv-pp-ip-act="toggle-pane"]:-moz-locale-dir(ltr) { transform: scaleX(-1); }
/* A pinned section, as Zotero marks it. */
.wv-pp-ip-navb[data-wv-pinned] { position: relative; }
.wv-pp-ip-navb[data-wv-pinned]::after { content: ""; position: absolute; top: 1px; inset-inline-end: 1px; width: 12px; height: 12px; border-radius: 50%; background: var(--accent-blue) url("chrome://zotero/skin/8/universal/pin.svg") center / 8px no-repeat; -moz-context-properties: fill; fill: #fff; }
.wv-pp-ip-navb:hover { background-color: var(--fill-quinary); }
.wv-pp-ip-navb:active { background-color: var(--fill-quarternary); }
:is(.wv-pp-ip-navb, .wv-pp-ip-val .${WV_PP_MARK}, .wv-pp-ip-aumore, .wv-pp-ip-sec .wv-refs-card-more):focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -1px; border-radius: 3px; }
/* The abstract: the card's rule (refs.ts), and whole in the pane, whose sections scroll. */
${wvRefsAbsCSS(".wv-pp-ip-sec")}
.wv-pp-ip-sec .wv-pp-ip-abstext[data-wv-whole] { display: block; -webkit-line-clamp: none; }
.wv-pp-ip-abstext { line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; user-select: text; cursor: text; }
/* info-box's rows. */
.wv-pp-ip-meta { display: grid; grid-template-columns: minmax(0, max-content) minmax(0, 1fr); column-gap: 8px; row-gap: 2px; line-height: 1.3333; }
.wv-pp-ip-row { display: contents; }
.wv-pp-ip-row > .wv-pp-ip-lab { color: var(--fill-secondary); text-align: end; padding-block: 2px; overflow-wrap: anywhere; max-width: 9em; }
.wv-pp-ip-row > .wv-pp-ip-val { padding-block: 2px; min-width: 0; overflow-wrap: anywhere; user-select: text; cursor: text; }
/* Very large text in a narrow pane: a field's name over its value. */
@container wvip (max-width: 14em) { .wv-pp-ip-meta { grid-template-columns: minmax(0, 1fr); } .wv-pp-ip-row > .wv-pp-ip-lab { text-align: start; max-width: none; padding-bottom: 0; }
  /* No column before the names: they all leave the marks their room. */
  .wv-pp-ip-row:has(.${WV_PP_MARK}) > .wv-pp-ip-lab { padding-inline-end: 0; }
  .wv-pp-ip-val:has(.${WV_PP_MARK}) > div { padding-inline-start: 22px; }
  .wv-pp-ip-val .${WV_PP_MARK} { inset-inline: 0 auto; } }
.wv-pp-ip-row[data-wv-wide] > .wv-pp-ip-val { grid-column: 1 / -1; color: var(--fill-secondary); }
.wv-pp-ip-val > div { width: fit-content; max-width: 100%; }
.wv-pp-ip-sec .wv-refs-card-ga img { max-width: 100%; }
`;

class _PeopleIpFormMixin {
    /** The pane's form taken down: its observer, its waiting score, the two sections the feeds keep a list of. */
    _wvPpIfDrop(ip: Element) {
        const st = states.get(ip);
        if (!st) return;
        states.delete(ip);
        st.gone = true;
        quiet(() => st.ro && st.ro.disconnect());
        quiet(() => { st.win.clearTimeout(st.timer); st.win.clearTimeout(st.gaTimer); });
        const P = this as unknown as IpHost;
        const why = st.bodies.get("why"), ga = st.bodies.get("ga");
        if (why) quiet(() => P._wvFdSecDestroy({ body: why }));
        if (ga) quiet(() => P._wvGaSecDestroy({ body: ga }));
    }

    /** The publication the pane shows. */
    _wvPpIfRow(ip: Element): WvPpWorkRowLike | null { const st = states.get(ip); return st ? st.r : null; }

    /** The publication `r` in the pane `ip`; `items`: its copies in your libraries, the best one first (none: a paper
     *  of the web, or with `unread` one whose copies are in a library Zotero has not loaded: never offered to be added). */
    _wvPpIfDraw(win: Window, ip: HTMLElement, r: WvPpWorkRowLike, items: WvZItem[], unread = false) {
        const doc = win.document;
        const P = this as unknown as IpHost;
        const item = items[0] || null;
        ip.setAttribute("data-wv-pp-ip", item || unread ? "lib" : "web");
        const main: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-main", undefined, ip);
        const head: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-head", undefined, main);
        const body: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-body", undefined, main);
        const nav = this._wvPpIfNav(win, ip);
        const st: IpState = { win, r, item, unread, ro: null, timer: 0, gaTimer: 0, bodies: new Map(), main, body, nav, authors: this._wvPpIfAuthors(ip, r, item), width: -1, gone: false, to: null, at: 0 };
        states.set(ip, st);
        wvHtmlEl(doc, "div", "wv-pp-ip-words", undefined, head);
        this._wvPpIfHead(st);
        const ctx = P._wvPeopleIpCtx(win);
        const kids = item ? P._wvRefsChildren(item) : null;
        const acts: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-acts", undefined, head);
        acts.setAttribute("data-wv-pp-ip", "buttons");
        if (item) this._wvPpIfLibBtns(win, acts, ctx, item, items, kids ? kids.grid : null);
        else this._wvPpIfWebBtns(win, acts, r, !unread);
        if (!acts.firstChild) acts.remove();

        const abs = item ? fieldOf(item, "abstractNote") : String(r.w.abstract || "").trim();
        if (abs) {
            const box = this._wvPpIfSec(st, "abstract");
            if (item) P._wvPeopleIpAbsText(win, box, abs);
            else P._wvPeopleIpAbsWeb(win, box, r.w);
            const more = box.querySelector<HTMLElement>(".wv-refs-card-more");
            if (more) {
                more.setAttribute("tabindex", "0");
                press(more, () => { const lp = live(); if (lp) lp._wvPpIfAbsTurn(st); });
            }
        }
        if (P._wvFdOn()) this._wvPpIfWhy(st, ctx, abs);
        this._wvPpIfInfo(this._wvPpIfSec(st, "info"), ip, st);
        const children = kids ? kids.atts.concat(kids.notes) : [];
        if (children.length) P._wvPeopleIpChildren(win, this._wvPpIfSec(st, "files"), ctx, children);
        if (item) this._wvPpIfColls(st, item);
        void this._wvPpIfGa(st).catch((e: unknown) => Zotero.debug("[Weavero] people item pane picture err: " + errOf(e)));

        // The authors' line follows the pane's width. A pane taken out of the page is sized to nothing: what it holds
        // is let go then (a closed tab, a redraw).
        const RO = (win as Window & typeof globalThis).ResizeObserver;
        st.ro = new RO(() => {
            const lp = live();
            if (st.gone) return;
            if (!ip.isConnected || !lp) { if (lp) lp._wvPpIfDrop(ip); else quiet(() => st.ro && st.ro.disconnect()); return; }
            lp._wvPpIfFit(st);
            lp._wvPpIfAbs(st);
            lp._wvPpIfGrew(st);
        });
        this._wvPpIfFit(st);
        this._wvPpIfAbs(st);
        const pin = pinOf();
        if (pin && st.bodies.has(pin)) this._wvPpIfGo(st, pin);
        body.addEventListener("scroll", () => { const lp = live(); if (lp && !lp._wvPpIfHeld(st)) lp._wvPpIfLeave(st); });
        st.ro.observe(head);
        st.ro.observe(ip);
        // Its width comes with its section unfolded.
        const absBox = st.bodies.get("abstract");
        if (absBox) st.ro.observe(absBox);
    }

    /** The abstract in its four lines, or whole as the user left it; More or Less only where four lines cut it. The lines are
     *  reckoned from their height: a whole text is never cut to be measured, the pane would lose its scroll. */
    _wvPpIfAbs(st: IpState) {
        const box = st.bodies.get("abstract");
        const abs = box ? box.querySelector<HTMLElement>(".wv-pp-ip-abstext") : null, more = box ? box.querySelector<HTMLElement>(".wv-refs-card-more") : null;
        if (!abs || !more) return;
        const whole = foldOf(ABS_WHOLE, false);
        wvSetBoolAttr(abs, "data-wv-whole", whole);
        wvRefsAbsMoreWord(more, whole);
        if (abs.clientWidth) more.hidden = !(abs.scrollHeight > WV_REFS_ABS_LINES * parseFloat(st.win.getComputedStyle(abs).lineHeight) + 1);
    }

    /** More, or Less: for this publication and the next ones. What was gone to stays; else Less shows the first lines
     *  again, not what was under them. */
    _wvPpIfAbsTurn(st: IpState) {
        const whole = !foldOf(ABS_WHOLE, false);
        foldSet(ABS_WHOLE, whole);
        this._wvPpIfAbs(st);
        this._wvPpIfGrew(st);
        const box = st.bodies.get("abstract"), sec = box ? box.parentElement : null;
        if (whole || st.to || !sec) return;
        const up = sec.getBoundingClientRect().top - st.body.getBoundingClientRect().top;
        if (up < 0) st.body.scrollTop += up;
    }

    // ---- the head ----------------------------------------------------------------------

    /** The paper's authors, each with the researcher of yours it is. */
    _wvPpIfAuthors(ip: Element, r: WvPpWorkRowLike, item: WvZItem | null): IpAuthor[] {
        const P = this as unknown as IpHost;
        const main = ip.closest("[data-wv-pp-record]");
        const selfID = main ? main.getAttribute("data-wv-pp-record") || "" : "";
        const web = wvPpWorkAuthors(r.w).map((a) => ({ ...wvPpSplitName(a.name), name: a.name, id: a.id, role: "author" }));
        let list = web;
        if (item) {
            let cr: Array<{ lastName?: string; firstName?: string; creatorTypeID: number }> = [];
            try { cr = (item as unknown as { getCreators(): typeof cr }).getCreators() || []; } catch (e) {}
            // A library's creators, with OpenAlex's id where it lists as many and the one at the same place has the same name
            // (as the overview, lib/people-scope.ts wvScAuthors): an editor or a missing author shifts the places.
            if (cr.length) list = cr.map((c, i) => {
                const last = String(c.lastName || ""), first = String(c.firstName || "");
                let role = "author";
                try { role = Zotero.CreatorTypes.getName(c.creatorTypeID); } catch (e) {}
                const at = cr.length === web.length ? web[i] : null;
                return { last, first, name: wvPpDisplayName({ last, first }), id: at && (wvPwNameFits(at.last, at.first, last, first) || wvScLastShared(at.last, last)) ? at.id : "", role };
            });
        }
        const byLast = new Map<string, WvPpRecord[]>(), byOa = new Map<string, WvPpRecord>();
        let recs: WvPpRecord[] = [];
        try { recs = P._wvPeopleDB ? P._wvPeopleAllSync() : []; } catch (e) {}
        const want = new Set(list.map((a) => wvPpLastKey(a.last, a.first)));
        for (const rec of recs) {
            for (const id of wvPpIds(rec, "openalex")) byOa.set(id, rec);
            const keys = new Set([wvPpLastKey(rec.last, rec.first), ...wvPpNameForms(rec).map((f) => { const n = wvPpSplitName(f); return wvPpLastKey(n.last, n.first); })]);
            for (const k of keys) if (want.has(k)) byLast.set(k, [...(byLast.get(k) || []), rec]);
        }
        const match = (rec: WvPpRecord, a: { last: string; first: string }) => {
            const all = [{ last: rec.last, first: rec.first }, ...wvPpNameForms(rec).map(wvPpSplitName)].map((n) => wvPpNameMatch(n.last, n.first, a.last, a.first));
            return all.includes("exact") ? "exact" : all.includes("initials") ? "initials" : null;
        };
        return list.map((a) => {
            let rec: WvPpRecord | null = (a.id && byOa.get(a.id)) || null, maybe = false;
            if (!rec) {
                const near = (byLast.get(wvPpLastKey(a.last, a.first)) || []).map((x) => ({ x, m: match(x, a) })).filter((x) => x.m);
                // The page's own person before a namesake.
                const best = near.find((x) => x.x.id === selfID) || near.find((x) => x.m === "exact") || near[0];
                if (best) { rec = best.x; maybe = best.m !== "exact" && best.x.id !== selfID; }
            }
            return { ...a, rec, maybe, self: !!rec && rec.id === selfID };
        });
    }

    /** What the head says, as the user's View As has it (people-iphead.ts), over its buttons. */
    _wvPpIfHead(st: IpState) {
        const head = st.main.querySelector<HTMLElement>(".wv-pp-ip-words");
        if (!head) return;
        const title = titleOf(st);
        wvIpHeadDraw(head, st.r, st.item, st.authors.map((a) => ({ last: a.last || a.name, first: a.first })), (el) => wvTitleInto(el, title),
            () => { const lp = live(); if (lp && !st.gone) lp._wvPpIfHead(st); });
        wvRtCardLine(head, wvPpRtOf(st.r));
    }

    /** View As was changed: the head of every pane shown, drawn again. */
    _wvPpIfHeads() {
        for (const w of pageWins()) for (const ip of Array.from(w.document.querySelectorAll(".wv-pp-ip"))) { const st = states.get(ip); if (st) this._wvPpIfHead(st); }
    }

    /** The room of what the head says, and the words of its buttons, by the pane's size. */
    _wvPpIfFit(st: IpState) {
        const width = st.main.clientWidth;
        // By the pane's height, never by the title's length: the layout is the same from paper to paper.
        const pane = st.main.parentElement;
        if (pane && pane.clientHeight) {
            const h = pane.clientHeight, em = parseFloat(st.win.getComputedStyle(pane).fontSize) || 13;
            const words = WORDS_PX + WORDS_EM * em, least = h < HEAD_PX + words, low = least || h <= LOW_MAX && pane.clientWidth >= LOW_WIDE;
            wvSetBoolAttr(st.main, "data-wv-least", least);
            wvSetBoolAttr(st.main, "data-wv-low", low);
            // Beside the sections: all the height there is. Over them: a quarter of it, as Zotero's.
            const most = low ? h - (least ? HEAD_LEAST_PX : HEAD_PX) : Math.max(h / 4 - HEAD_PX, words);
            st.main.style.setProperty("--wv-ip-words", Math.floor(most) + "px");
        }
        if (!width || width === st.width) return;
        st.width = width;
        const acts = st.main.querySelector<HTMLElement>(".wv-pp-ip-acts");
        if (acts) this._wvPpIfBtnFit(acts);
    }

    /** One author's name in `box`, before it the mark of a researcher of yours, which opens their page (lib/people-mark.ts):
     *  as in the library's Info, the page's own person has it too, their name in bold. */
    _wvPpIfAuthor(st: IpState, a: IpAuthor, box: HTMLElement, text: string): HTMLElement {
        const doc = box.ownerDocument, rec = a.rec;
        if (rec) {
            const m = wvPpMark(doc, rec, a.maybe ? "initials" : "exact");
            m.setAttribute("tabindex", "0");
            box.appendChild(m);
            press(m as HTMLElement, () => {
                const lp = live();
                if (lp) lp._wvPeopleTableOpen((lp._wvOpenHostWin && lp._wvOpenHostWin(st.win)) || st.win, rec.id, false);
            });
        }
        const el: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-ip-au", text, box);
        el.setAttribute("title", a.name);
        if (a.self) el.setAttribute("data-wv-self", "true");
        return el;
    }

    // ---- the buttons -------------------------------------------------------------------

    /** The buttons' widths and words, by what fits (WV_PP_IPF_CSS): equal; by their words; then, for a paper you lack,
     *  the web page's button by its icon and only then a short "Add", since its long form names where; for one you have,
     *  a short "Show" and only then the file's button by its icon. The tooltip and the accessible name stay long. */
    _wvPpIfBtnFit(acts: HTMLElement) {
        const texts = Array.from(acts.querySelectorAll<HTMLElement>(".wv-pp-ip-btxt"));
        const long = (t: HTMLElement) => t.getAttribute("data-wv-long") || "";
        const steps: Array<[string, boolean]> = acts.querySelector("[data-wv-pp-ip-act='add']")
            ? [["", false], ["words", false], ["icon", false], ["icon", true]]
            : [["", false], ["words", false], ["words", true], ["icon", true]];
        const put = ([fit, short]: [string, boolean]) => {
            acts.setAttribute("data-wv-fit", fit);
            for (const t of texts) { const w = (short && t.getAttribute("data-wv-short")) || long(t); if (t.textContent !== w) t.textContent = w; }
        };
        // The same words in the same width and size: the same answer, without the layouts.
        const css = (acts.ownerDocument.defaultView as Window).getComputedStyle(acts);
        const key = [acts.clientWidth, css.fontSize, css.fontFamily].concat(texts.map(long)).join("|");
        let at = fits.get(key);
        if (at === undefined) {
            at = steps.findIndex((x) => { put(x); return !texts.some((t) => t.scrollWidth > t.clientWidth); });
            if (at < 0) at = steps.length - 1;
            if (fits.size > 200) fits.clear();
            fits.set(key, at);
        }
        put(steps[at]);
    }

    /** One of the head's buttons, Zotero's split-menu-button when it has a menu (its classes and anonids; the element
     *  itself opens a menu that is there from the start). */
    _wvPpIfBtn(win: Window, acts: HTMLElement, act: string, label: string, image: string, go: (b: HTMLElement) => void, fill?: (pop: Element) => void): HTMLElement {
        const doc = win.document;
        const b: HTMLElement = wvHtmlEl(doc, "button", fill ? "split-menu-button" : undefined, undefined, acts);
        b.setAttribute("type", "button");
        b.setAttribute("data-wv-pp-ip-act", act);
        b.setAttribute("title", label);
        let words: HTMLElement, over = (_e: MouseEvent) => false;
        if (fill) {
            const box: HTMLElement = wvHtmlEl(doc, "div", undefined, undefined, b);
            box.setAttribute("anonid", "button-image-and-text-box");
            if (image) {
                const im: HTMLElement = wvHtmlEl(doc, "img", undefined, undefined, box);
                im.setAttribute("anonid", "button-image");
                im.setAttribute("alt", "");
                im.setAttribute("src", image);
            }
            words = wvHtmlEl(doc, "span", undefined, undefined, box);
            words.setAttribute("anonid", "button-text");
            wvHtmlEl(doc, "div", undefined, undefined, b).setAttribute("anonid", "dropmarker-separator");
            const drop: HTMLElement = wvHtmlEl(doc, "div", undefined, undefined, b);
            drop.setAttribute("anonid", "dropmarker-box");
            const chev: HTMLElement = wvHtmlEl(doc, "img", "split-menu-button-dropmarker", undefined, drop);
            chev.setAttribute("alt", "");
            chev.setAttribute("src", "chrome://zotero/skin/8/universal/chevron-8.svg");
            b.setAttribute("aria-haspopup", "menu");
            // A button's children get no pointer events: the arrow is told by its place (Zotero's _isEventInDropmarkerBox).
            over = (e: MouseEvent) => {
                const q = drop.getBoundingClientRect();
                return q.width > 0 && e.clientX >= q.left - 1 && e.clientX <= q.right + 1 && e.clientY >= q.top - 8 && e.clientY <= q.bottom + 8;
            };
            const lp = this as unknown as IpHost;
            lp._wvPeopleIpMenuBtn(win, b, "wv-pp-ip-actmenu", fill, over);
            b.addEventListener("keydown", (e: KeyboardEvent) => {
                if (e.key !== "ArrowDown") return;
                e.preventDefault();
                e.stopPropagation();
                const p = live();
                if (p) p._wvPeopleMenuAt(win, "wv-pp-ip-actmenu", b, 0, 0, fill);
            });
        }
        else {
            if (image) { const im: HTMLElement = wvHtmlEl(doc, "img", undefined, undefined, b); im.setAttribute("alt", ""); im.setAttribute("src", image); }
            words = wvHtmlEl(doc, "span", undefined, undefined, b);
        }
        words.classList.add("wv-pp-ip-btxt");
        words.textContent = label;
        words.setAttribute("data-wv-long", label);
        if (act === "add" || act === "library") words.setAttribute("data-wv-short", wvStr("weavero-people-ip-short-" + (act === "add" ? "add" : "show"), null, null));
        b.setAttribute("aria-label", label);
        b.addEventListener("click", (e: MouseEvent) => { if (e.button === 0 && !over(e) && !wvRefsBtnOff(b)) go(b); });
        return b;
    }

    /** A paper none of your libraries holds: Open in Browser, and with a DOI Add to its target, whose menu -- the feed
     *  item's -- only changes the target. `add` false: one of them holds it. */
    _wvPpIfWebBtns(win: Window, acts: HTMLElement, r: WvPpWorkRowLike, add: boolean) {
        const P = this as unknown as IpHost;
        const url = r.url;
        if (url) this._wvPpIfBtn(win, acts, "web", wvStr("weavero-menu-refs-web", null, "label"), refsCardActIcon("online", null), () => { const lp = live(); if (lp) lp._launchURL(url); }).setAttribute("title", url);
        const doi = r.w.doi;
        if (!doi || !add) return;
        const target = () => { const t = targets.get(win); return t && P._wvAmTargetName(t) ? t : P._wvAmTarget(win); };
        const label = () => wvStr("weavero-addmiss-entry", { target: P._wvAmTargetName(target()) }, "label");
        const b = this._wvPpIfBtn(win, acts, "add", label(), P._wvAmTargetImage(target()), () => { const lp = live(); if (lp) void lp._wvAmAdd(win, { doi }, String(r.w.title || ""), target()).catch(() => {}); },
            (pop) => P._wvAmTargetFill(pop, target(), (t) => { targets.set(win, t); fresh(); }));
        // The library's selection may change while the pane stands: said again when the button is come to.
        const fresh = () => quiet(() => {
            const t = label(), im = b.querySelector("img"), src = P._wvAmTargetImage(target());
            const w = b.querySelector("[anonid='button-text']");
            if (w && w.getAttribute("data-wv-long") !== t) { w.setAttribute("data-wv-long", t); b.setAttribute("title", t); b.setAttribute("aria-label", t); this._wvPpIfBtnFit(acts); }
            if (im && im.getAttribute("src") !== src) im.setAttribute("src", src);
        });
        b.addEventListener("mouseenter", fresh);
        b.addEventListener("focus", fresh);
    }

    /** A paper your libraries hold: Open PDF (or its web page, without a file), whose menu has the other ways to open
     *  it, and Show in its library, whose menu has the other copies and Copy As. */
    _wvPpIfLibBtns(win: Window, acts: HTMLElement, ctx: IpCtx, best: WvZItem, items: WvZItem[], grid: WvZItem | null) {
        const doc = win.document;
        const P = this as unknown as IpHost;
        const on = refsCardActs({ _wvPref: (k: string) => P._wvPref(k) });
        let online: string | null = null;
        try { online = P._wvRefsOnlineURL(best); } catch (e) {}
        const run = (act: string, btn: Element) => { const lp = live(); if (lp) void lp._wvRefsAct(ctx, act, [act === "online" || !grid ? best.id : grid.id], "none", btn).catch(() => {}); };
        if (grid) {
            const ext = wvRefsExternal(grid);
            const ways = ([["tab", on.tab], ["split", on.split && P._wvRefsCanSplit(ctx)], ["window", on.window], ["viewer", on.viewer], ["online", on.online && !!online]] as Array<[string, unknown]>).filter((x) => x[1]).map((x) => x[0]);
            let icon: string | null = null;
            try { icon = P._wvAttachmentIconURL(grid); } catch (e) {}
            const pdf = (grid as WvZItem & { attachmentContentType?: string }).attachmentContentType === "application/pdf";
            const b: HTMLElement = this._wvPpIfBtn(win, acts, "open", pdf ? Zotero.getString("locate.pdf.label") : wvStr("weavero-menu-open-type-in", { type: "epub", where: "tab" }, "label"), icon || "",
                (el) => run(ext ? "viewer" : "tab", el), ways.length ? (pop) => {
                    for (const a of ways) {
                        const mi = wvMenuItem(doc, { label: wvStr("weavero-refs-act-" + a, null, "title"), image: refsCardActIcon(a, icon), attrs: { "data-wv-pp-ip-act": a }, onCommand: () => run(a, b) }, pop);
                        if (ext && (a === "tab" || a === "split")) wvRefsMarkExternal(mi);
                        else if (a !== "online") wvRefsMarkMissing([mi], grid);
                    }
                } : undefined);
            wvRefsMarkMissing([b], grid);
        }
        else if (online) this._wvPpIfBtn(win, acts, "online", wvStr("weavero-menu-refs-web", null, "label"), refsCardActIcon("online", null), (el) => run("online", el)).setAttribute("title", online);
        const libs = refsLibs([best.libraryID].concat(items.map((c) => c.libraryID)), true);
        const show = (libID: number) => { const c = items.find((x) => x.libraryID === libID), lp = live(); if (c && lp) void lp._wvRefsShowInLibrary(c, win).catch(() => {}); };
        const icon = (libID: number) => { try { return P._bmShowInLibraryIcon({ libraryID: libID }, win); } catch (e) { return ""; } };
        const first = libs[0];
        if (!first) return;
        const lb = this._wvPpIfBtn(win, acts, "library", wvStr("weavero-menu-refs-show-in", { library: first.name }, "label"), icon(first.id), () => show(first.id), (pop) => {
            for (const l of libs) wvMenuItem(doc, { label: wvStr("weavero-menu-refs-show-in", { library: l.name }, "label"), image: icon(l.id), attrs: { "data-wv-pp-ip-act": "library", "data-wv-pp-ip-lib": String(l.id) }, onCommand: () => show(l.id) }, pop);
            if (!P._wvBuildCopyAsSubmenu) return;
            wvMenuSeparator(doc, pop);
            const menu = (doc as Document & { createXULElement(n: string): Element }).createXULElement("menu");
            menu.setAttribute("label", wvStr("weavero-menu-copy-as", null, "label"));
            menu.setAttribute("data-wv-pp-ip-act", "copy-as");
            const sub = (doc as Document & { createXULElement(n: string): Element }).createXULElement("menupopup");
            menu.appendChild(sub);
            P._wvBuildCopyAsSubmenu(doc, sub, () => best);
            pop.appendChild(menu);
        });
        lb.setAttribute("data-wv-pp-ip-lib", String(first.id));
    }

    // ---- the side navigation -----------------------------------------------------------

    /** The side navigation of the pane `ip`, Zotero's toggle first (elements/itemPaneSidenav.js: its icon, its words, the line
     *  under it). `idle`: no publication to show, the icons of Zotero's sections stand there greyed, as in the library. */
    _wvPpIfNav(win: Window, ip: HTMLElement, idle = false): HTMLElement {
        const doc = win.document;
        const nav: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-nav", undefined, ip);
        nav.setAttribute("role", "group");
        wvSetBoolAttr(nav, "data-wv-idle", idle);
        const b: HTMLElement = wvHtmlEl(doc, "button", "wv-pp-ip-navb", undefined, nav);
        b.setAttribute("type", "button");
        b.setAttribute("data-wv-pp-ip-act", "toggle-pane");
        const words = wvZoteroMenuText("toggle-item-pane", "tooltiptext");
        b.setAttribute("title", words);
        b.setAttribute("aria-label", words);
        b.addEventListener("click", (e: MouseEvent) => { const lp = live(); if (e.button === 0 && lp) lp._wvPpIfShut(win, !shutOf()); });
        wvHtmlEl(doc, "div", "wv-pp-ip-navline", undefined, nav);
        if (idle) for (const def of SECS) if (def.pane) { const n = navButton(doc, def); n.setAttribute("disabled", "true"); nav.appendChild(n); }
        // Its arrows, as Zotero's: up and down go from one to the next.
        nav.addEventListener("keydown", (e: KeyboardEvent) => {
            const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
            if (e.altKey || e.shiftKey || wvAccelAny(e) || !step && e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            e.stopPropagation();
            const all = Array.from(nav.querySelectorAll<HTMLElement>("button:not([disabled])"));
            const to = all[all.indexOf(e.target as HTMLElement) + step];
            if (to) to.focus();
        });
        this._wvPpIfShutDraw(ip);
        return nav;
    }

    /** The icons of Zotero's own sections in `box` (a file's, people-wannots.ts), at work, as Zotero has them beside a file:
     *  a click brings the section to the top, folded or not, and opens the pane. */
    _wvPpIfZotNav(win: Window, ip: HTMLElement, box: HTMLElement) {
        const doc = win.document, main = box.parentElement as HTMLElement;
        const had = ip.querySelector<HTMLElement>(":scope > .wv-pp-ip-nav"), nav = had || this._wvPpIfNav(win, ip);
        main.style.paddingBottom = "";
        for (const el of Array.from(box.children) as HTMLElement[]) {
            const pane = el.getAttribute("data-pane") || "", color = ZOT_COLOR[pane];
            if (!color) continue;
            let nb = nav.querySelector<HTMLElement>("[data-wv-ip-nav='" + pane + "']");
            if (!nb) {
                const label = wvZoteroText("pane-" + pane);
                nb = paneButton(doc, pane, label, wvZoteroMenuText("sidenav-" + pane, "tooltiptext") || label);
                paneIcon(nb, pane, color);
                nb.addEventListener("click", (e: MouseEvent) => {
                    const lp = live();
                    if (e.button !== 0 || !lp) return;
                    if (shutIn(main)) lp._wvPpIfShut(win, false);
                    main.style.paddingBottom = "";
                    const off = () => el.getBoundingClientRect().top - main.getBoundingClientRect().top;
                    main.scrollTop += off();
                    // Room under the last ones, as Zotero makes (elements/itemPaneContainerBase.mjs _makeSpaceForPane).
                    const lack = Math.ceil(off());
                    if (lack > 1) { main.style.paddingBottom = lack + "px"; main.scrollTop += off(); }
                });
                nav.appendChild(nb);
            }
            // As Zotero's: none for a section this file does not have.
            nb.hidden = el.hidden;
        }
    }

    /** The pane collapsed to its icons, or back, in every window (one setting: a pane left open elsewhere would take a
     *  click for nothing); kept for the next page too, the library's pane apart. */
    _wvPpIfShut(win: Window, on: boolean) {
        quiet(() => Zotero.Prefs.set(WV_PP_IPSHUT_PREF, on ? 1 : 0));
        for (const w of new Set([win, ...pageWins()])) {
            for (const ip of Array.from(w.document.querySelectorAll(".wv-pp-ip"))) this._wvPpIfShutDraw(ip);
            // A note in it is looked at only while it is seen (people-notetwice.ts).
            if (!on) (this as unknown as IpHost)._wvNtShown(w);
        }
    }

    _wvPpIfShutDraw(ip: Element) {
        const sec = ip.closest("[data-wv-pp-sec]"), b = ip.querySelector("[data-wv-pp-ip-act='toggle-pane']"), on = shutOf();
        if (sec) wvSetBoolAttr(sec, "data-wv-pp-ipshut", on);
        if (b) b.setAttribute("aria-expanded", on ? "false" : "true");
    }

    // ---- the sections ------------------------------------------------------------------

    /** The section `key` of the pane, put at its place, with its icon in the side navigation; what is drawn goes into
     *  the element returned. */
    _wvPpIfSec(st: IpState, key: SecKey): HTMLElement {
        const had = st.bodies.get(key);
        if (had) return had;
        const doc = st.main.ownerDocument;
        const def = SECS.find((s) => s.key === key) || SECS[0];
        const label = secLabel(key);
        const sec = (doc as Document & { createXULElement(n: string): Element }).createXULElement("collapsible-section") as IpZSection;
        sec.setAttribute("data-wv-ip-sec", key);
        sec.setAttribute("data-pane", def.pane || "wv-" + key);
        sec.setAttribute("no-context-menu", "true");
        sec.setAttribute("label", label);
        wvSetBoolAttr(sec, "open", foldOf(key, def.open));
        // Zotero's save and restore of panes.<pane>.open: nothing, on this element (people-tags.ts _wvPeoplePaneTags).
        const noop = (st.win as Window & { Function: FunctionConstructor }).Function.prototype as () => void;
        sec._saveOpenState = noop;
        sec._restoreOpenState = noop;
        const box: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-sec", undefined, sec);
        const nb = navButton(doc, def);
        if (!def.pane) {
            const ic = customIcons(key);
            sec.setAttribute("data-wv-ip-icon", "true");
            (sec as unknown as HTMLElement).style.setProperty("--wv-ip-icon", ic.head);
            (sec as unknown as HTMLElement).style.setProperty("--wv-ip-icon-dark", ic.headDark);
        }
        wvSetBoolAttr(nb, "data-wv-pinned", pinOf() === key);
        // As on Zotero's: a click goes there, a double-click pins or unpins, a right-click offers it.
        nb.addEventListener("click", (e: MouseEvent) => {
            const lp = live();
            if (e.button !== 0 || !lp) return;
            if (shutIn(st.main)) lp._wvPpIfShut(st.win, false);
            if (e.detail === 2) lp._wvPpIfPin(st, pinOf() === key ? "" : key);
            else lp._wvPpIfGo(st, key);
        });
        nb.addEventListener("contextmenu", (e: MouseEvent) => {
            const lp = live();
            if (!lp) return;
            e.preventDefault();
            e.stopPropagation();
            const on = pinOf() === key;
            lp._wvPeopleMenuAt(st.win, "wv-pp-ip-rowmenu", nb, e.screenX, e.screenY, (pop) => {
                wvMenuItem(doc, { label: wvZoteroMenuText(on ? "unpin-section" : "pin-section"), attrs: { "data-wv-pp-ip-act": on ? "unpin" : "pin" }, onCommand: () => { const p = live(); if (p) p._wvPpIfPin(st, on ? "" : key); } }, pop);
            });
        });
        // At its place among those there.
        const after = SECS.slice(SECS.indexOf(def) + 1).map((s) => s.key);
        const next = (host: Element, attr: string) => Array.from(host.children).find((c) => after.includes(c.getAttribute(attr) as SecKey)) || null;
        st.body.insertBefore(sec, next(st.body, "data-wv-ip-sec"));
        st.nav.insertBefore(nb, next(st.nav, "data-wv-ip-nav"));
        st.bodies.set(key, box);
        sec.addEventListener("toggle", () => { foldSet(key, sec.hasAttribute("open")); });
        return box;
    }

    /** Pin the section `key`: every paper opens at it; "" unpins. */
    _wvPpIfPin(st: IpState, key: SecKey | "") {
        quiet(() => Zotero.Prefs.set(WV_PP_IPPIN_PREF, key));
        for (const b of Array.from(st.nav.children)) wvSetBoolAttr(b, "data-wv-pinned", !!key && b.getAttribute("data-wv-ip-nav") === key);
        if (key) this._wvPpIfGo(st, key);
    }

    /** The section `key` opened and brought to the top, as Zotero's side navigation does; `at`: what in it takes the
     *  focus's place. */
    _wvPpIfGo(st: IpState, key: SecKey, at?: string) {
        const box = st.bodies.get(key);
        const sec = box ? box.parentElement : null;
        if (!box || !sec) return;
        if (!sec.hasAttribute("open")) wvSetBoolAttr(sec, "open", true);
        foldSet(key, true);
        st.to = (at && box.querySelector(at + " > *")) || sec;
        this._wvPpIfTop(st);
    }

    /** What was gone to, at the top: near the end of a short pane there is room made under the last section, as Zotero's
     *  pane does (elements/itemDetails.js _minScrollHeight). */
    _wvPpIfTop(st: IpState) {
        const b = st.body, to = st.to;
        if (!to || !to.isConnected) return;
        // Gecko's own scroll anchoring would move the scroll with what grows over it, as if the user had.
        b.style.setProperty("overflow-anchor", "none");
        b.style.paddingBottom = "";
        const off = () => to.getBoundingClientRect().top - b.getBoundingClientRect().top;
        b.scrollTop += off();
        const lack = Math.ceil(off());
        if (lack > 1) { b.style.paddingBottom = lack + 8 + "px"; b.scrollTop += off(); }
        st.at = b.scrollTop;
    }

    /** The pane is where _wvPpIfTop left it: the user has not scrolled. Less far down but at its very end, it was moved there:
     *  what is over it, or the head, got lower. */
    _wvPpIfHeld(st: IpState): boolean {
        const b = st.body, at = b.scrollTop;
        return !!st.to && (Math.abs(at - st.at) <= 1 || at < st.at && at >= b.scrollHeight - b.clientHeight - 1);
    }

    /** The user reads elsewhere: Gecko keeps their place from now on, and the room made under the last section goes once it
     *  is out of sight. */
    _wvPpIfLeave(st: IpState) {
        const b = st.body, room = parseFloat(b.style.paddingBottom) || 0;
        st.to = null;
        b.style.removeProperty("overflow-anchor");
        if (room && b.scrollTop + b.clientHeight <= b.scrollHeight - room) b.style.paddingBottom = "";
    }

    /** A section came or grew (the score, the picture): what was gone to stays at the top, unless the user scrolled. */
    _wvPpIfGrew(st: IpState) {
        if (st.gone) return;
        if (this._wvPpIfHeld(st)) this._wvPpIfTop(st);
        else this._wvPpIfLeave(st);
    }

    /** Collections and tags of the copy shown. */
    _wvPpIfColls(st: IpState, item: WvZItem) {
        const doc = st.main.ownerDocument;
        const colls: string[] = [];
        let tags: string[] = [];
        quiet(() => { for (const id of item.getCollections() || []) { const c = Zotero.Collections.get(id); if (c && c.name) colls.push(String(c.name)); } });
        quiet(() => { tags = (item.getTags() || []).map((t) => String(t.tag || "")).filter(Boolean); });
        if (!colls.length && !tags.length) return;
        const chips: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-chips", undefined, this._wvPpIfSec(st, "colls"));
        chips.setAttribute("data-wv-pp-ip", "colltags");
        for (const [kind, names] of [["collection", colls], ["tag", tags]] as Array<[string, string[]]>) for (const n of names) {
            const ch: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-ip-chip", n, chips);
            ch.setAttribute("data-wv-pp-ip-chip", kind);
            ch.setAttribute("title", n);
        }
    }

    /** Info: Zotero's fields that hold something, then what only OpenAlex and Europe PMC know of the paper. */
    _wvPpIfInfo(box: HTMLElement, ip: HTMLElement, st: IpState) {
        const doc = box.ownerDocument, r = st.r, w = r.w, ep = r.epmc, item = st.item;
        const meta: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-meta", undefined, box);
        const row = (key: string, label: string, text?: string): HTMLElement => {
            const el: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-row", undefined, meta);
            el.setAttribute("data-wv-pp-ip-row", key);
            if (label) wvHtmlEl(doc, "div", "wv-pp-ip-lab", label, el);
            else el.setAttribute("data-wv-wide", "true");
            return wvHtmlEl(doc, "div", "wv-pp-ip-val", text, el);
        };
        const link = (into: HTMLElement, text: string, url: string, key: string, from = "") => {
            const a: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-ip-link", text, into);
            a.setAttribute("role", "link");
            a.setAttribute("tabindex", "0");
            a.setAttribute("title", [url, from].filter(Boolean).join("\n"));
            a.setAttribute("data-wv-url", url);
            a.setAttribute("data-wv-pp-ip-link", key);
            press(a, () => { const lp = live(); if (lp) lp._launchURL(url); });
        };
        const lab = (f: string) => { try { return Zotero.ItemFields.getLocalizedString(f); } catch (e) { return f; } };
        const type = r.type || w.type || "";
        if (type) quiet(() => { row("itemType", Zotero.getString("itemFields.itemType"), Zotero.ItemTypes.getLocalizedString(type)); });
        row("title", lab("title"), titleOf(st));
        for (const role of new Set(st.authors.map((a) => a.role))) this._wvPpIfAuthorRows(st, row(role, roleLabel(role)), role);
        if (item) {
            let fields: string[] = [];
            quiet(() => { fields = Zotero.ItemFields.getItemTypeFields((item as unknown as { itemTypeID: number }).itemTypeID).map((f) => Zotero.ItemFields.getName(f)); });
            for (const f of fields) {
                if (["title", "abstractNote", "accessDate", "libraryCatalog", "DOI"].includes(f)) continue;
                const v = fieldOf(item, f);
                if (!v) continue;
                if (f === "url" && /^https?:/i.test(v)) link(row(f, lab(f)), v, v, "url");
                else row(f, lab(f), v);
            }
        }
        else for (const [f, v] of [["publicationTitle", r.venue], ["volume", r.volume], ["issue", r.issue], ["pages", r.pages], ["date", String((w as WvPpWork & { date?: string }).date || w.year || "")]]) if (v) row(f, lab(f), v);
        const doi = w.doi || (item ? fieldOf(item, "DOI") : "");
        if (doi) link(row("DOI", lab("DOI")), doi, wvDoiUrl(doi), "doi");
        const oa = WV_PP_SOURCES.openalex ? WV_PP_SOURCES.openalex.name : "OpenAlex";
        if (/^W\d+$/.test(w.id)) link(row("openalex", oa), w.id, "https://openalex.org/" + w.id, "openalex");
        if (w.page) link(row("aps", WV_PP_SRC_LINE.aps.name), w.page, w.page, "aps");
        const tip = ep ? wvPpFromTip([{ source: "epmc", date: ep.date }]) : "";
        // Of its own there, and no DOI: its page at Europe PMC.
        if (ep && ep.own && !w.doi) { const cut = ep.at.indexOf("/"); link(row("epmc", WV_PP_SRC_LINE.epmc.name), ep.at.slice(cut + 1), wvPpEpmcPage({ src: ep.at.slice(0, cut), id: ep.at.slice(cut + 1) }), "epmc"); }
        const pmid = w.pmid || (ep && ep.pmid);
        if (pmid) link(row("pubmed", "PubMed"), String(pmid), "https://pubmed.ncbi.nlm.nih.gov/" + pmid + "/", "pubmed", w.pmid ? wvPpFromTip([{ source: "openalex", date: "" }]) : tip);
        for (const p of (ep && ep.pre) || []) {
            const v = row("preprint", wvStr("weavero-people-ip-preprint", null, null));
            v.setAttribute("data-wv-pp-ip", "preprint");
            v.setAttribute("title", tip);
            link(v, p.doi || p.id, p.doi ? wvDoiUrl(p.doi) : wvPpEpmcPage(p), "preprint", tip);
            v.appendChild(doc.createTextNode(" · " + wvStr("weavero-people-ip-preprint-how", null, null)));
        }
        const wide = (key: string, text: string) => { const v = row(key, "", text); v.setAttribute("data-wv-pp-ip", key); return v; };
        if (typeof w.cited === "number") {
            const s0 = ip.closest("[data-wv-pp-date]");
            wide("cited", wvStr("weavero-people-ip-cited", { count: w.cited, date: s0 ? s0.getAttribute("data-wv-pp-date") || "" : "" }, null));
        }
        const how = item ? wvPpMatchHow.get(w.id) : "";
        if (how) wide("matched", wvStr("weavero-people-ip-matched", { how }, null)).setAttribute("data-how", how);
        if (st.unread) wide("notloaded", wvStr("weavero-people-works-mark", { kind: "lib" }, null));
        else if (!item) wide("notinlib", wvStr("weavero-people-ip-notinlib", null, null));
        // A right-click on a row copies it, as in Zotero's Info; a selection in it before the whole.
        meta.addEventListener("contextmenu", (e: MouseEvent) => {
            const t = e.target as Element | null, el = t && t.closest ? t.closest(".wv-pp-ip-row") : null, val = el ? el.querySelector(".wv-pp-ip-val") : null;
            const lp = live();
            if (!val || !lp) return;
            e.preventDefault();
            e.stopPropagation();
            const sel = st.win.getSelection();
            const some = sel && !sel.isCollapsed && val.contains(sel.anchorNode) ? String(sel) : "";
            const text = some || Array.from(val.children).some((c) => c.localName === "div") && Array.from(val.children).map((c) => c.textContent || "").join("\n") || String(val.textContent || "");
            lp._wvPeopleMenuAt(st.win, "wv-pp-ip-rowmenu", null, e.screenX, e.screenY, (pop) => {
                wvMenuItem(doc, { label: wvStr("weavero-reader-copy-url", null, "label"), attrs: { "data-wv-pp-ip-act": "copy" }, onCommand: () => Zotero.Utilities.Internal.copyTextToClipboard(text) }, pop);
            });
        });
    }

    /** The people of one role in Info, a line each: the first ones, then "N more", which puts the others there. */
    _wvPpIfAuthorRows(st: IpState, val: HTMLElement, role: string) {
        const doc = val.ownerDocument;
        const all = st.authors.filter((a) => a.role === role);
        const unkept = role === "author" && !st.item ? Math.max(0, (st.r.w.nAuthors || 0) - all.length) : 0;
        const add = (list: IpAuthor[]) => { for (const a of list) this._wvPpIfAuthor(st, a, wvHtmlEl(doc, "div", undefined, undefined, val), a.name); };
        const rest = () => { if (unkept) wvHtmlEl(doc, "div", "wv-pp-ip-auleft", wvStr("weavero-people-ip-more", { count: unkept }, null), val); };
        const cut = all.length > INFO_AUTHORS + 1 ? INFO_AUTHORS : all.length;
        add(all.slice(0, cut));
        if (cut === all.length) { rest(); return; }
        const more: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-link wv-pp-ip-aumore", wvStr("weavero-people-ip-more", { count: all.length - cut + unkept }, null), val);
        more.setAttribute("role", "button");
        more.setAttribute("tabindex", "0");
        press(more, () => {
            more.remove();
            add(all.slice(cut));
            rest();
            const f = val.children[cut] as HTMLElement | undefined;
            if (f) { f.setAttribute("tabindex", "-1"); f.focus({ preventScroll: true }); }
        });
    }

    /** "Why relevant": the score kept from before at once, else the feeds' "being scored" until it is there. */
    _wvPpIfWhy(st: IpState, ctx: IpCtx, abs: string) {
        const P = this as unknown as IpHost;
        const doc = st.main.ownerDocument;
        const box = this._wvPpIfSec(st, "why");
        const self = st.authors.find((a) => a.self);
        const others = st.authors.filter((a) => !a.self && a.role !== "editor").map((a) => ({ lastName: a.last, firstName: a.first }));
        const key = (st.item ? "i" + st.item.id : st.r.w.id) + (self && self.rec ? "|" + self.rec.id : "");
        const data: WvFdWorkData = { title: titleOf(st), abs, doi: st.r.w.doi || (st.item ? fieldOf(st.item, "DOI") : ""), pub: st.r.venue, cr: others };
        const paper: WvFdWhyPaper = { id: "p:" + key, title: data.title, abs, creators: others, ctx,
            note: self && self.rec ? wvStr("weavero-people-ip-why-note", { name: wvPpDisplayName(self.rec) }, null) : "" };
        const run = () => {
            const lp = live();
            if (!lp || st.gone) return;
            lp._wvFdWorkRec(key, data).then((rec) => { if (rec && !st.gone && box.isConnected) { lp._wvFdWhyDraw(box, doc, paper, rec); lp._wvPpIfGrew(st); } })
                .catch((e: unknown) => Zotero.debug("[Weavero] people item pane score err: " + errOf(e)));
        };
        P._wvFdSecInit({ body: box, doc, refresh: run });
        const had = !!P._wvFdWorkHad(key);
        if (!had) P._wvFdWhyDraw(box, doc, paper, null);
        st.timer = st.win.setTimeout(run, had ? WHY_KEPT_MS : WHY_REST_MS);
    }

    /** The picture of the paper when one is at hand: the library copy's, else that of a feed item with its DOI (the
     *  feeds' own section, which knows how to show it). Neither: no section. */
    async _wvPpIfGa(st: IpState): Promise<void> {
        const P = this as unknown as IpHost;
        const doc = st.main.ownerDocument;
        const img = st.item ? P._wvRefsCardImage(st.item) : null;
        if (img) {
            const path = await img.getFilePathAsync();
            if (st.gone || !path) return;
            const box = this._wvPpIfSec(st, "ga");
            const ga: HTMLElement = wvHtmlEl(doc, "div", "wv-refs-card-ga", undefined, box);
            ga.setAttribute("data-wv-refs-att", String(img.id));
            await P._wvRefsCardShown(box, box);
            this._wvPpIfGrew(st);
            return;
        }
        const doi = String(st.r.w.doi || "");
        if (!doi || !P._wvFdOn()) return;
        // Once the selection rests, as the score: a paper left before never asks (_wvPpIfDrop).
        await new Promise<void>((res) => { st.gaTimer = st.win.setTimeout(res, WHY_REST_MS); });
        if (st.gone) return;
        const id = await P._wvFdByDoi(doi);
        if (!id || st.gone) return;
        const it = await Zotero.Items.getAsync(id);
        const got = it && !st.gone ? P._wvGaParse(it, st.win) : null;
        if (!got || !got.pics.length || st.gone) return;
        const box = this._wvPpIfSec(st, "ga");
        P._wvGaSecInit({ doc });
        await P._wvGaSecBuild(box, doc, it);
        this._wvPpIfGrew(st);
    }
}

/** Zotero's colour of each section's icon (scss/abstracts/_variables.scss $item-pane-sections). */
const PANE_COLOR: Partial<Record<SecKey, string>> = { abstract: "accent-azure", info: "accent-blue", files: "accent-green", colls: "accent-teal" };
/** The same for Zotero's own sections of a file. */
const ZOT_COLOR: Record<string, string> = { "attachment-info": "accent-green", tags: "accent-orange", related: "accent-wood" };

function secLabel(key: SecKey): string {
    switch (key) {
        case "abstract": return wvZoteroText("pane-abstract") || wvStr("weavero-people-ip-abstract", null, null);
        case "info": return wvZoteroText("pane-info");
        case "ga": return wvStr("weavero-ga-header", null, "label");
        case "why": return wvStr("weavero-feeds-header", null, "label");
        case "files": return wvStr("weavero-people-ip-children", null, null);
        case "colls": return wvStr("weavero-people-ip-colltags", null, null);
    }
}

/** The side navigation's words, Zotero's own tooltip where the section is Zotero's. */
function navLabel(key: SecKey, label: string): string {
    return (key === "abstract" || key === "info") && wvZoteroMenuText("sidenav-" + key, "tooltiptext") || label;
}

function paneButton(doc: Document, key: string, label: string, tip: string): HTMLElement {
    const nb: HTMLElement = wvHtmlEl(doc, "button", "wv-pp-ip-navb");
    nb.setAttribute("type", "button");
    nb.setAttribute("data-wv-ip-nav", key);
    nb.setAttribute("title", tip);
    nb.setAttribute("aria-label", label);
    return nb;
}

/** Zotero's drawing of its section `pane`, in its colour. */
function paneIcon(nb: HTMLElement, pane: string, color: string) {
    nb.style.setProperty("--wv-ip-nav", `url("chrome://zotero/skin/itempane/20/${pane}.svg")`);
    nb.style.setProperty("--wv-ip-color", `var(--${color})`);
}

/** The icon of the section `def` in the side navigation. */
function navButton(doc: Document, def: (typeof SECS)[number]): HTMLElement {
    const label = secLabel(def.key), nb = paneButton(doc, def.key, label, navLabel(def.key, label));
    if (def.pane) { paneIcon(nb, def.pane, PANE_COLOR[def.key] || "fill-secondary"); return nb; }
    const ic = customIcons(def.key);
    nb.setAttribute("data-wv-ip-icon", "true");
    nb.style.setProperty("--wv-ip-nav", ic.nav);
    nb.style.setProperty("--wv-ip-nav-dark", ic.navDark);
    return nb;
}

/** The icons the feeds registered their two sections with. */
function customIcons(key: SecKey): { head: string; headDark: string; nav: string; navDark: string } {
    const css = (u?: string) => (u ? `url("${u}")` : "none");
    let d: { header?: { icon?: string; darkIcon?: string }; sidenav?: { icon?: string; darkIcon?: string } } | undefined;
    quiet(() => { const all = Zotero.ItemPaneManager && Zotero.ItemPaneManager.customSectionData; d = ((all && all.options) || []).find((s) => String(s.paneID).includes(key === "ga" ? "weavero-graphical-abstract" : "weavero-feeds")); });
    const h = (d && d.header) || {}, n = (d && d.sidenav) || {};
    return { head: css(h.icon), headDark: css(h.darkIcon || h.icon), nav: css(n.icon), navDark: css(n.darkIcon || n.icon) };
}

function foldsRead(): Map<string, boolean> {
    let s = "";
    quiet(() => { s = String(Zotero.Prefs.get(WV_PP_IPFOLDS_PREF) || ""); });
    return new Map(s.split(",").filter((x) => x.includes(":")).map((x) => [x.split(":")[0], x.split(":")[1] === "1"]));
}
/** Every window that can hold a researcher's page: the main ones, and their Publications windows. */
function pageWins(): Window[] { return (wvMainWins() as Window[]).flatMap((w) => [w, wvPpPopOf(w)]).filter((w): w is Window => !!w && !w.closed); }
/** The pane is collapsed where `main`, its part beside the icons, is. Under the list it is shown whole whatever the setting,
 *  and an icon pressed there does not undo it for the other windows (review j7-notes 3, 2026-12-24). */
const shutIn = (main: Element): boolean => shutOf() && !main.getClientRects().length;
function shutOf(): boolean { return Zotero.Prefs.get(WV_PP_IPSHUT_PREF) === 1; }
function pinOf(): SecKey | "" { const v = String(Zotero.Prefs.get(WV_PP_IPPIN_PREF) || ""); return SECS.some((x) => x.key === v) ? v as SecKey : ""; }
function foldOf(key: SecKey | typeof ABS_WHOLE, def: boolean): boolean {
    const v = foldsRead().get(key);
    return v === undefined ? def : v;
}
function foldSet(key: SecKey | typeof ABS_WHOLE, open: boolean) {
    const m = foldsRead();
    if (m.get(key) === open) return;
    m.set(key, open);
    quiet(() => Zotero.Prefs.set(WV_PP_IPFOLDS_PREF, Array.from(m, ([k, v]) => k + ":" + (v ? 1 : 0)).join(",")));
}

function fieldOf(item: WvZItem, f: string): string { try { return String(item.getField(f, false, true) || "").trim(); } catch (e) { return ""; } }
function titleOf(st: IpState): string { return (st.item && fieldOf(st.item, "title")) || st.r.w.title || st.r.w.doi || st.r.w.id; }
function roleLabel(role: string): string { try { return Zotero.CreatorTypes.getLocalizedString(role); } catch (e) { return role; } }

/** A click, Enter or Space on something drawn as a link or a button. */
function press(el: HTMLElement, go: () => void) {
    el.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) { e.stopPropagation(); go(); } });
    el.addEventListener("keydown", (e: KeyboardEvent) => {
        if (e.key !== "Enter" && !(e.key === " " && el.getAttribute("role") === "button")) return;
        e.preventDefault();
        e.stopPropagation();
        go();
    });
}

const _ifDescriptors = Object.getOwnPropertyDescriptors(_PeopleIpFormMixin.prototype);
delete (_ifDescriptors as { constructor?: unknown }).constructor;
export const peopleIpformMethods = _ifDescriptors;
