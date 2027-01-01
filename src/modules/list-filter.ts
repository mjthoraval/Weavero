// Module: filter and sort for the long item-pane lists (plan
// work/citations-plan-2026-11-21.md M4; MJT 2026-11-21: "When there are many
// references or cited by, I want to be able to search or filter them quickly
// ... a design that keeps the interface light, with minimal impact, but still
// easily accessible"; the mock-up approved: "Ok for the design you propose").
//
// ONE piece for every such list -- References and Cited by now, Related by
// Citations and "Cited by your papers, not in your library" next -- in the
// library's item pane and beside a PDF, shown on every list with a row:
//   - in the section's header, before the magnifier, the SORT: the reader's
//     annotation sort bar (reader-panels.ts _wvAnnSortBarEnsure; MJT 2026-11-22,
//     "Can you move the sort options at the same level as the funnel to filter?
//     Try making a design similar to sorting the annotations in a PDF reader"):
//     a dropdown chip naming the field (its menu: the fields, a tick on the
//     current one, "(default)" on the list's own) and, for a field with a
//     direction, the ↑ / ↓ chip that turns it round (lib/list-filter.ts
//     WvLfOrderSpec). The sort chosen last is a pref per section kind;
//   - the magnifier -- Zotero's own header-button slot (ItemPaneManager
//     `sectionButtons` -> itemPaneCustomSection.js registerSectionButton: the
//     slot Tags and Related use for "+") -- opens the SEARCH line at the top of
//     the list: a text field ("Search 150 papers…", "3 of 150" when narrowed),
//     the focus in it; Esc clears its text, then closes it. A line stays open
//     while its text narrows the list; the magnifier then shows pressed
//     (Zotero's pressed toolbarbutton), and a click on it clears the text and
//     closes the line -- a closed line never hides a filter;
//   - the words typed are marked in the rows drawn.
// The filter chips (citations.6 to .27: a funnel left of the magnifier opened a
// line of the sort and chips built from the list -- its types, "Since <year>",
// Has PDF) are off since lfsort.1 behind ONE switch, WV_LF_FILTERS_UI below
// (MJT 2026-11-22: "The funnel is quite empty at the moment. Remove it until I
// have more clear ideas on what to put in it"): their engine stays, and while
// the switch is off no chip state reaches a computation (_wvLfChipsOf).
// The filter runs on the rows in memory over the WHOLE list (their facets,
// read once per list: lib/list-filter.ts WvLfRow), the section's own cap and
// "Show N more" then apply to the result. A list of thousands is computed in
// idle slices (plan §0's bounds), the last result shown meanwhile.
//
// What a section gives (WvLfList): its rows in their own order, a facet per
// row, the sorts it offers, the method that draws its body again. What it
// gets (WvLfView): the rows to draw, in order, and the words to mark.
//
// State per section BODY (each item pane's section element has its own: per
// window, per pane), reset when the body shows another item; the sort chosen
// last is a pref per section kind (`weavero.listSort.<kind>`, defaults in
// prefs-table.ts WV_PREF_VALUES): "paper" or "<field>:<dir>" ("year:asc"),
// written when the user changes the sort; an older one-word value ("newest",
// "oldest"...) is read as what it meant (lib/list-filter.ts wvLfSortParse).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvLivePlugin } from "../lib/live";
import { WV_ACCENT_FILL, WV_ACCENT_INK } from "../lib/on-accent";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvSvgEl } from "../lib/svg";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr, wvPopupHost, winOf } from "../lib/dom";
import { wvRowStopWire } from "../lib/row-stop";
import { wvRowsReach } from "../lib/rows-rest";
import { wvMenuItem } from "../lib/menu";
import { wvMainWins } from "../lib/windows";
import { WV_SH_CSS, WvShUsual, wvShArm, wvShDispose, wvShDrop, wvShFit, wvShForget, wvShSortFit } from "../lib/section-head";
import { wvFocusRow, wvHoldPaneScroll, wvSecLeave, wvSecTake } from "../lib/pane-hold";
import { wvNetOn } from "../lib/net-gate";
import { WV_LC_CSS, WvLfCount, wvLfCounts, wvLfTotNotes, wvLfWhenSeen } from "./list-count";
import { WvLfTot, WvLtNow, wvLtDrop, wvLtNow, wvLtOf, wvLtPress, wvLtRun } from "./list-totals";
import type { WvWtHost } from "./totals-store";
import { WV_LS_BUTTON, WV_LS_CSS, WvLsFilter, wvLsDrop, wvLsRemove, wvLsSync } from "./list-source";
import {
    WvLfRow, WvLfQuery, WvLfChipsOn, WvLfChipSet, WvLfField, WvLfDir, WvLfOrderSpec, WvLfSortLike, WV_LF_FIELDS, WV_LF_FIELD_DIR,
    wvLfFold, wvLfParse, wvLfQueryEmpty, wvLfMarkWords, wvLfChips, wvLfChipsNone, wvLfChipsActive, wvLfOrderSteps, wvLfMarks,
    wvLfSortParse, wvLfSortStr, wvLfSortSame, wvLfFieldHasDir,
} from "../lib/list-filter";

import type { WvFdRank, WvFdRankRow } from "./feeds";

declare const Zotero: any;
declare const Components: any;
declare const Services: any;

/** The filter chips' interface: the funnel in the header and the line of chips
 *  it opens (citations.6 to .27). OFF since 1.2.1-lfsort.1 -- MJT 2026-11-22:
 *  "The funnel is quite empty at the moment. Remove it until I have more clear
 *  ideas on what to put in it." The chips' engine (lib/list-filter.ts
 *  wvLfChips, wvLfPass; the line's code below) stays for when they come back.
 *  While this is false no funnel is registered, the line never opens, a chip
 *  press is refused, and no chip state reaches a computation (_wvLfChipsOf): no
 *  row can be hidden by a filter the header does not show. */
export const WV_LF_FILTERS_UI = false;
/** The header buttons' types (each its class on the toolbarbutton, the event
 *  Zotero's section dispatches for it: collapsibleSection.js
 *  _buildExtraButtons): the magnifier (search), the funnel (filter chips,
 *  WV_LF_FILTERS_UI). */
export const WV_LF_BUTTON = "wv-lf-toggle";
export const WV_LF_FBUTTON = "wv-lf-filter";
/** Zotero's own magnifier, and its funnel -- the quick search's filter button
 *  (_quickSearchTextbox.scss), Zotero's `.icon-filter`, Weavero's filter pane
 *  and reader panels -- both 16 px, context-fill: the header buttons' colour.
 *  The same file on Zotero 10.0.8 and 11 (checked in both omni.ja). */
export const WV_LF_ICON = "chrome://zotero/skin/16/universal/magnifier.svg";
export const WV_LF_FICON = "chrome://zotero/skin/16/universal/filter.svg";
const LF_MAGNIFIER = { type: WV_LF_BUTTON, icon: WV_LF_ICON, darkIcon: WV_LF_ICON, l10nID: "weavero-lf-toggle", onClick: "_wvLfButtonClick" };
const LF_FUNNEL = { type: WV_LF_FBUTTON, icon: WV_LF_FICON, darkIcon: WV_LF_FICON, l10nID: "weavero-lf-filter-toggle", onClick: "_wvLfFilterButtonClick" };
/** The buttons as a section registers them (backlinks.ts WvSectionDesc.buttons),
 *  in their order before the twisty: the magnifier; the funnel left of it while
 *  the chips are on (WV_LF_FILTERS_UI). The sort's chips go before them
 *  (_wvLfSortSync). */
export const WV_LF_SECTION_BUTTONS = WV_LF_FILTERS_UI ? [LF_FUNNEL, LF_MAGNIFIER] : [LF_MAGNIFIER];
/** A line of the list's filter: the search ("q") or the filter chips ("f"). */
export type WvLfPart = "q" | "f";
/** Typing applies this long after the last key (ms). */
const DEBOUNCE_MS = 150;
/** A computation runs at once for this long (ms); what is left, in idle slices
 *  of SLICE_MS (plan §0: slices of 20 ms or less, cancelled on item change). */
const SYNC_MS = 12;
const SLICE_MS = 8;
/** The relevance of a list is computed when its item has been shown this long (ms). */
const REL_WAIT_MS = 200;
/** Facets made between two steps (each reads a library item's fields). */
const FACET_STEP = 100;
const STYLE_ID = "wv-lf-style";
const MENU_ID = "wv-lf-sort-menu";
/** The sort's box in the header, its dropdown chip (the field's label and
 *  chevron) and its direction chip. */
export const WV_LF_SORTBOX = "wv-lf-sortbox";
const SORT_DROP = "wv-lf-sortdrop";
const SORT_LAB = "wv-lf-sortlab";
const SORT_DIR = "wv-lf-sortdir";
/** In the word's place where it has no room (lib/section-head.ts wvShSortFit). */
const SORT_IC = "wv-lf-sortic";
/** The reader's chip chevron (reader-panels.ts RP_OUTLINE_CHEVRON), 8 px. */
const CHEVRON_PATH = "M0 2.70711L4 6.70711L8 2.70711L7.29289 2L4 5.29289L0.707107 2L0 2.70711Z";
/** A click right after a key press on a chip is that press (the button's own
 *  activation, if Gecko sends one): ignored (ms). */
const KEY_CLICK_MS = 400;

/** What a section hands the filter. */
export interface WvLfList {
    /** The section's kind: its sort pref (`weavero.listSort.<kind>`), its words. */
    kind: string;
    /** Whose words the search line takes ("references", "citedBy") when `kind` has none of its own. */
    words?: string;
    /** The item the section shows (its state resets for another). */
    item: number;
    /** The rows the filter works on, in the list's own order. */
    rows: any[];
    /** How many rows the list has: the magnifier and the sort are there from one on. */
    total: number;
    /** The list's identity: facets are kept per key object, a row's under fid. */
    key: object;
    /** What else decides `rows` beside `key` (References' header chips). */
    variant: string;
    fid: (row: any, i: number) => number | string;
    /** A row's facet; its `order` the row's place in the list's own order. */
    facet: (row: any, i: number) => WvLfRow;
    /** The order `rows` is in (a spec, or a stored form: "paper", "year:desc");
     *  the sort menu marks its field "(default)". */
    natural: WvLfSortLike;
    /** The order until one is chosen, when it is not `natural`. */
    first?: WvLfSortLike;
    /** The fields the section offers, in the menu's order. */
    sorts: WvLfField[];
    /** A short list (connections-sort.ts): its order alone is made here, nothing drawn but by _wvLfBarePut. */
    bare?: boolean;
    /** In library / Not in library chips (none of today's lists: References'
     *  header chips filter those, MJT 2026-11-21). */
    libChips: boolean;
    /** A Has PDF chip where it narrows the list (Cited by; not References,
     *  whose header chips filter it). */
    pdfChip: boolean;
    /** The live plugin's method that draws `body` again: (body) => void. */
    redraw: string;
    /** The papers as the relevance reads them, the field "relevance" being one of `sorts`. */
    rel?: WvLfRel | null;
    /** The papers as OpenAlex's count is asked for, the field "total" being one of `sorts` (list-totals.ts). */
    tot?: WvLfTot | null;
    /** The list's sources, for its funnel (list-source.ts); the section leaves the rows out itself (`rows`). */
    src?: WvLsFilter | null;
}

/** A list's papers for the order by relevance: the feeds' score (feeds.ts _wvFdRank), kept there under `key`. */
export interface WvLfRel {
    /** All of the list's rows, also those its chips leave out. */
    rows: unknown[];
    key(row: unknown): string;
    row(row: unknown): WvFdRankRow;
    /** The list holds `listed` of `count`: only those are sorted. */
    part: { listed: number; count: number } | null;
    /** The section has an "Ask Again", which gets the abstracts that were not asked for. */
    again: boolean;
}
/** What the scores are read through (feeds.ts). */
type LfRank = { _wvFdRankHad(key: string): WvFdRank | null; _wvFdRank(rows: WvFdRankRow[], alive: () => boolean): Promise<boolean | null> };

/** What the section draws. */
export interface WvLfView {
    /** The rows to draw, in order (the list's own when nothing applies). */
    rows: any[];
    /** Folded words to mark in each drawn row. */
    words: string[];
    /** Changes when what is drawn changes (a section's signature). */
    sig: string;
    /** The filter's own state (not the list's): "" when nothing applies. A
     *  section's "Show more" pages start again when it changes. */
    fsig: string;
    /** A result is being computed: `rows` are the last result's, or the list's. */
    busy: boolean;
    /** A filter narrows the list (text or chips). */
    active: boolean;
    /** In the order of the relevance: a row's score, -1 for none. */
    rel?: ((row: unknown) => number) | null;
    /** The same rows as drawn before, put in the relevance's order -- its scores have come, or were known when it was
     *  chosen: the rows the user holds stay where they are. */
    turn?: boolean;
    /** Sorted by a count: the number at the end of a row (list-count.ts wvLfCountPut). `by`: the field `rows` is in the order of. */
    count?: ((row: unknown) => WvLfCount) | null;
    by?: WvLfField;
    /** The relevance, or OpenAlex's count, is the order chosen, its scores there or not; what narrows the list, without its order. */
    rank?: boolean;
    qsig?: string;
}

/** The relevance of a body's list: the scores are computed beside the drawing (feeds.ts _wvFdRank), and the list put in
 *  order once they are all there. */
interface LfRel {
    run: { stop: boolean; off: () => void } | null;
    /** The scores were looked at since the item was shown here; the list was in their order once; they could not be had. */
    asked: boolean;
    ready: boolean;
    failed: boolean;
    /** Up by one with each lot of scores; `turn`: that lot is not drawn yet. */
    gen: number;
    turn: boolean;
    /** Being computed, for rows drawn without; how many were scored without their abstract. */
    busy: boolean;
    lack: number;
    /** Not computed (`failed`), for rows drawn without: the sort's tooltip says so, and Relevance chosen again tries again. */
    lost: boolean;
}

/** The rows a filter keeps, in order, for the list and filter of `key`. */
interface LfResult { key: string; lkey: string; order: number[] }
interface LfState {
    item: number;
    kind: string;
    /** The search line open, the filter chips' line open (WV_LF_FILTERS_UI). */
    openQ: boolean;
    openF: boolean;
    /** The field's text, and what was applied of it (the debounce). */
    text: string;
    q: WvLfQuery;
    chips: WvLfChipsOn;
    debT: any;
    run: { key: string; stop: boolean } | null;
    res: LfResult | null;
    /** The chips the list offers: counted over the whole list, whatever is typed --
     *  made once per list (`lkey`), not with every result. */
    chipSet: { lkey: string; set: WvLfChipSet } | null;
    list: WvLfList | null;
    rel: LfRel | null;
    /** OpenAlex's counts for the order chosen: being looked for (`run`), as they are; the list is to be put in their order (as LfRel's `turn`). */
    tot: { field: WvLfField; run: boolean; off: () => void } | null;
    now: WvLtNow | null;
    turn: boolean;
    /** The order the list was last drawn in: it stays while the relevance is computed, or OpenAlex asked. */
    by: WvLfOrderSpec | null;
    /** Its order stopped, or came, while the section showed an item without a list: to be drawn when it is back (_wvLfBack). */
    owed: boolean;
    /** What each line shows: the search line's, the chips' line's and its
     *  chips' signatures (written when they change). */
    qSig: string;
    fSig: string;
    chipSig: string;
    /** The keyboard goes back to the field, its caret there, once it is drawn (LfLeft). */
    at: [number, number] | null;
}

/** The dropdown chip's tooltip: "Sort order", the field, then what there is to say of the relevance (_wvLfRelNotes). */
const sortTip = (field: string, notes: string[] = []): string => [wvStr("weavero-lf-sort-button", null, "title"), wvStr("weavero-lf-sort", { field }, "label"), ...notes].join("\n");

/** The tooltip of `els`, at a few rows of a list (connections.ts): their order, the whole list's too, as the control in `head`
 *  says it when it is pointed at. */
export function wvLfShortTip(els: Array<Element | null>, head: Element): void {
    for (const el of els) {
        if (!el) continue;
        const say = (): void => { const drop = head.querySelector("." + SORT_DROP), tip = drop && dropTips.get(drop); if (tip) el.setAttribute("title", tip); };
        say();
        el.addEventListener("mouseenter", say);
    }
}

/** What of it goes on in a section Zotero builds anew (lib/pane-hold.ts wvSecLeave); `at`: the field had the keyboard, its
 *  caret there. */
interface LfLeft { openQ: boolean; openF: boolean; text: string; chips: WvLfChipsOn; at: [number, number] | null }
/** The search fields that have the keyboard: one taken out of the window never lost it to something else. */
const lfTyping: WeakSet<Element> = new WeakSet();

/** The filter's state, per section body. */
const lfStates: WeakMap<any, LfState> = new WeakMap();
/** The bodies that have state, for the sort pref's redraw and destroy(). */
const lfBodies: Set<any> = new Set();
/** The facets of each list (its key object), per row id. */
let lfFacets: WeakMap<object, Map<number | string, WvLfRow>> = new WeakMap();
/** A number per list key, for the result keys. */
const lfKeyIds: WeakMap<object, number> = new WeakMap();
let lfKeyNext = 1;
/** Zotero's name of each item type, in its language (the type chips, the facets). */
const typeLabels: Map<string, string> = new Map();

function keyIdOf(o: object): number {
    let n = lfKeyIds.get(o);
    if (!n) { n = lfKeyNext++; lfKeyIds.set(o, n); }
    return n;
}

/** The sort chip's tooltip, set aside while its menu is open: a pick changes it meanwhile. */
const dropTips: WeakMap<Element, string> = new WeakMap();

/** Does `body` still show item `item`? */
function shows(body: Element, item: number): boolean {
    try {
        if (!body.isConnected) return false;
        const el = body.closest("item-pane-custom-section") as (Element & { item?: Zotero.Item }) | null;
        return !el || !el.item || el.item.id === item;
    } catch (e) { return false; }
}

/** The last line of a row's tooltip while its list is sorted by relevance: its score (none: no line). */
export function wvLfRelTip(row: Element | null, score: number | null): void {
    if (!row) return;
    const had = row.getAttribute("data-wv-lf-rel") || "", line = score === null || score < 0 ? "" : wvStr("weavero-lf-relevance-row", { score }, null);
    let tip = row.getAttribute("title") || "";
    if (had && tip.endsWith("\n" + had)) tip = tip.slice(0, -had.length - 1);
    if (line) { row.setAttribute("data-wv-lf-rel", line); row.setAttribute("title", tip + "\n" + line); }
    else if (had) { row.removeAttribute("data-wv-lf-rel"); row.setAttribute("title", tip); }
}

const Cu = () => (Components as any).utils;
function nowMs(): number {
    try { return Cu().now(); } catch (e) { return Date.now(); }
}

/** Zotero's name of item type `type` in its language. */
export function wvLfTypeLabel(type: string): string {
    if (!type) return "";
    let s = typeLabels.get(type);
    if (s == null) {
        try { s = String(Zotero.ItemTypes.getLocalizedString(type) || type); } catch (e) { s = type; }
        typeLabels.set(type, s);
    }
    return s;
}

/** A sort key: folded, letters and digits only ("The Drop-Impact" -> "thedropimpact"). */
export function wvLfSortKey(s: string): string {
    return wvLfFold(s).replace(/[^\p{L}\p{N}]+/gu, "");
}

/** Mark `words` (folded) in the text under `el` (a row's text): each match in a
 *  <mark class="wv-lf-hl">. SVG and marks already there are left alone. */
export function wvLfMarkEl(el: any, words: string[]) {
    if (!el || !words || !words.length) return;
    try {
        const doc = el.ownerDocument;
        const texts: any[] = [];
        const walk = (n: any) => {
            for (let c = n.firstChild; c; c = c.nextSibling) {
                if (c.nodeType === 3) texts.push(c);
                else if (c.nodeType === 1 && c.localName !== "svg" && !(c.classList && c.classList.contains("wv-lf-hl"))) walk(c);
            }
        };
        walk(el);
        for (const t of texts) {
            const s = String(t.nodeValue || "");
            const spans = wvLfMarks(s, words);
            if (!spans.length) continue;
            const frag = doc.createDocumentFragment();
            let at = 0;
            for (const [a, b] of spans) {
                if (a > at) frag.appendChild(doc.createTextNode(s.slice(at, a)));
                wvHtmlEl(doc, "mark", "wv-lf-hl", s.slice(a, b), frag);
                at = b;
            }
            if (at < s.length) frag.appendChild(doc.createTextNode(s.slice(at)));
            t.parentNode.replaceChild(frag, t);
        }
    } catch (e) {}
}

/** The lines' look: Zotero's row geometry (the body 4 px in, as the rows), the
 *  field and chips in Zotero's fills; never wider than the pane. The header
 *  buttons as Zotero draws a toolbarbutton (_toolbarbutton.scss): open, the
 *  hover's fill; pressed -- its part narrows the list -- the `:active` /
 *  `[selected]` fill.
 *  The sort in the header: ONE bordered pill, 10.5 px, in the header's secondary text (MJT 2026-12-23
 *  21:16, one line for both sections): the field's word and the reader's 8-px chevron, then, after a hair
 *  line, the arrow of its direction -- two buttons side by side until then (lfsort.1), 24 px wider. The
 *  focus ring is Zotero's (_mixins.scss focus-ring, which the section's own buttons get). Zotero's
 *  form-button look for every chrome <button> on Windows (scss/win/components/_button.scss: 28 px high, a
 *  gradient border drawn as background images) is undone. The word is short (weavero-lf-sort-short); its
 *  tooltip has the whole name. Where the head puts it: lib/section-head.ts. A word gives way by
 *  ellipsis; it is capped at 9em, so the pane's minimum never grows with a
 *  long translation. */
const LF_CSS = `
.wv-lf-bar { display: flex; flex-direction: column; gap: 6px; padding: 0 4px 6px; contain: inline-size; }
.wv-lf-bar[hidden] { display: none; }
.wv-lf-line { min-width: 0; contain: inline-size; }
.wv-lf-line[hidden] { display: none; }
.wv-lf-field { display: flex; align-items: center; gap: 6px; padding: 1px 6px; border-radius: 5px;
  border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.35)); background: var(--material-background, Field); }
.wv-lf-field:focus-within { border-color: var(--color-accent, Highlight); }
.wv-lf-field > svg { flex: none; width: 12px; height: 12px; fill: currentColor; stroke: none; color: var(--fill-secondary, GrayText); }
.wv-lf-input { flex: 1 1 auto; min-width: 0; margin: 0; padding: 2px 0; border: none; outline: none; background: transparent; color: inherit; font: inherit; appearance: none; }
.wv-lf-count { flex: none; color: var(--fill-secondary, GrayText); font-size: 0.92em; font-variant-numeric: tabular-nums; white-space: nowrap; }
.wv-lf-count:empty { display: none; }
.wv-lf-fline { display: flex; align-items: flex-start; gap: 6px; }
.wv-lf-fline > .wv-lf-count { margin-inline-start: auto; padding: 1px 0; }
collapsible-section > .head > .${WV_LF_SORTBOX} { flex: none; min-width: 0; display: inline-flex; align-items: stretch; margin-inline: 3px 1px; }
collapsible-section > .head > .${WV_LF_SORTBOX}[hidden] { display: none; }
.${WV_LF_SORTBOX} > button { appearance: none; margin: 0; box-sizing: border-box; height: auto; min-height: 0; min-width: 0; font: inherit; color: var(--fill-secondary, GrayText);
  background: transparent; white-space: nowrap; cursor: default; line-height: normal; border: 1px solid rgba(127,127,127,0.3); border-radius: 10px; }
.${WV_LF_SORTBOX} > button[hidden] { display: none; }
.${WV_LF_SORTBOX} > .${SORT_DROP} { flex: 0 1 auto; min-width: 0; display: inline-flex; align-items: center; gap: 3px; padding: 1px 5px; font-size: 10.5px; font-weight: 500; }
.${WV_LF_SORTBOX} > .${SORT_DROP}:has(+ .${SORT_DIR}:not([hidden])) { border-start-end-radius: 0; border-end-end-radius: 0; padding-inline-end: 4px; }
.${SORT_DROP} > .${SORT_LAB} { flex: 0 1 auto; min-width: 0; max-width: 9em; overflow: hidden; text-overflow: ellipsis; }
.${SORT_DROP} > .wv-lf-sortcaret { flex: none; display: inline-flex; opacity: 0.6; }
.${SORT_DROP} > .wv-lf-sortcaret > svg { width: 8px; height: 8px; fill: currentColor; stroke: none; }
.${SORT_DROP} > .${SORT_IC} { display: none; }
/* As high as the chip it follows: the arrow is drawn by whatever font has one, higher than the words' in some (1 px on
   GitHub's Ubuntu and Windows, cifix141), and stretched the chip beside it. */
.${WV_LF_SORTBOX} > .${SORT_DIR} { flex: none; line-height: 0; padding: 1px 5px 1px 3px; border-inline-start: none; border-start-start-radius: 0; border-end-start-radius: 0; font-size: 11px; font-weight: 600; }
.${WV_LF_SORTBOX}[data-wv-lf-wait] > .${SORT_DIR} { opacity: 0.4; }
.${WV_LF_SORTBOX} > button:hover, .${WV_LF_SORTBOX} > .${SORT_DROP}[data-wv-lf-menu] { color: var(--fill-primary, CanvasText); }
.${WV_LF_SORTBOX} > button:hover, .${WV_LF_SORTBOX} > .${SORT_DROP}[data-wv-lf-menu] { background: rgba(127,127,127,0.14); }
@media (-moz-platform: windows) { .${WV_LF_SORTBOX} > button:focus-visible { outline: var(--color-focus-outer-border) solid var(--width-focus-outer-border); outline-offset: var(--width-focus-border); box-shadow: 0 0 0 var(--width-focus-border) var(--color-focus-border); } }
@media not (-moz-platform: windows) { .${WV_LF_SORTBOX} > button:focus-visible { outline: none; box-shadow: 0 0 0 var(--width-focus-border) var(--color-focus-border); } }
@media (forced-colors) { .${WV_LF_SORTBOX} > button { border-color: ButtonText; color: ButtonText; } }
#${MENU_ID} > menuitem.wv-lf-sort-heading { font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; }
.wv-lf-chip:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: 1px; }
.wv-lf-chips { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
.wv-lf-chips:empty { display: none; }
.wv-lf-chip { padding: 1px 8px; border-radius: 10px; background: var(--fill-quinary, rgba(128,128,128,0.15)); font-size: 0.88em; white-space: nowrap; cursor: default; }
.wv-lf-chip:hover { background: var(--fill-quarternary, rgba(128,128,128,0.25)); }
.wv-lf-chip[aria-pressed="true"] { background: ${WV_ACCENT_FILL}; color: ${WV_ACCENT_INK}; --wv-lf-n: 1; }
.wv-lf-chip > .wv-lf-chip-n { margin-inline-start: 4px; opacity: var(--wv-lf-n, 0.7); font-variant-numeric: tabular-nums; }
mark.wv-lf-hl { background: color-mix(in srgb, var(--color-accent, Highlight) 28%, transparent); color: inherit; border-radius: 2px; }
.wv-lf-none { padding: 2px 4px; color: var(--fill-secondary, GrayText); }
.wv-lf-none > .wv-lf-clear { border-radius: 3px; text-decoration: underline; cursor: default; }
.wv-lf-none > .wv-lf-clear:hover { color: var(--fill-primary, CanvasText); }
.wv-lf-none > .wv-lf-clear:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); }
collapsible-section > .head > toolbarbutton:is(.${WV_LF_BUTTON}, .${WV_LF_FBUTTON})[data-wv-lf-open] { background-color: var(--fill-quinary, rgba(128,128,128,0.15)); }
collapsible-section > .head > toolbarbutton:is(.${WV_LF_BUTTON}, .${WV_LF_FBUTTON})[data-wv-lf-on] { background-color: var(--fill-quarternary, rgba(128,128,128,0.3)); }
@media (forced-colors) { collapsible-section > .head > toolbarbutton:is(.${WV_LF_BUTTON}, .${WV_LF_FBUTTON})[data-wv-lf-on] { outline: 1px solid SelectedItem; } }
@media (forced-colors) { .wv-lf-chip[aria-pressed="true"] { outline: 1px solid SelectedItem; } mark.wv-lf-hl { background: Mark; color: MarkText; } }
${WV_SH_CSS}${WV_LS_CSS}${WV_LC_CSS}`;

/** The fullest usual heads of the two sections of this file (lib/section-head.ts), whichever the pane shows. */
function lfUsualHeads(): WvShUsual[] {
    const of = (id: string, args: Record<string, unknown>, fields: WvLfField[]): WvShUsual => ({
        title: wvStr(id, { state: "counted", ...args }, "label"),
        sorts: fields.map((f) => ({ word: wvStr("weavero-lf-sort-short", { field: f }, null), dir: wvLfFieldHasDir(f) })),
    });
    const lp = wvLivePlugin() as unknown as { _wvFdOn(): boolean } | null;
    const both: WvLfField[] = ["year", "cited", "total", ...(lp && lp._wvFdOn() ? ["relevance" as const] : []), "title", "author", "added"];
    return [of("weavero-refs-header", { total: 888 }, ["paper", ...both]), of("weavero-citedby-header", { count: 888 }, both)];
}

/** The sheet of these lines, for a list drawn outside a section of its own (connections.ts). */
export function wvLfStyle(doc: Document): void { wvInjectStyle(doc, STYLE_ID, LF_CSS); }

/** Nothing of `kind` passes the filter: one line in `list` says so, with "Clear filter", which does `clear`. */
export function wvLfNoneLine(doc: Document, kind: "references" | "citedBy", list: Element, clear: () => void): void {
    const box = wvHtmlEl(doc, "div", "wv-lf-none", wvStr("weavero-lf-none", { kind }, null) + " ", list);
    const el = wvHtmlEl(doc, "span", "wv-lf-clear wv-cb-unfilter", wvStr("weavero-tabs-filter-clear", null, null), box) as HTMLElement;
    el.setAttribute("role", "button");
    el.setAttribute("tabindex", "0");
    const act = (e: Event): void => { e.preventDefault(); e.stopPropagation(); try { clear(); } catch (x) { Zotero.logError(x as Error); } };
    el.addEventListener("click", (e) => { if (e.button === 0) act(e); });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") act(e); });
}

class _ListFilterMixin {
    [k: string]: any;

    /** A section's onInit: the lines' sheet, and the header buttons hidden until
     *  a list long enough is drawn (the sort's chips are made then). */
    _wvLfSectionInit(body: any, doc: any) {
        try {
            wvInjectStyle(doc, STYLE_ID, LF_CSS);
            wvShArm(body, lfUsualHeads);
            for (const t of WV_LF_SECTION_BUTTONS.map((b) => b.type)) {
                const btn = this._wvLfButtonOf(body, t);
                if (btn) wvSetBoolAttr(btn, "hidden", true);
            }
        } catch (e) {}
    }

    /** A section's onDestroy: its body forgotten -- the set must never keep a closed
     *  window's DOM (src-ts.md: a field that names a node is cleared when it goes). */
    _wvLfSectionDestroy(body: any) {
        try {
            const st = lfStates.get(body);
            if (st && (st.openQ || st.openF)) {
                const f = body.querySelector(":scope > .wv-lf-bar > .wv-lf-qline .wv-lf-input") as HTMLInputElement | null;
                const at = f && lfTyping.has(f) ? [f.selectionStart || 0, f.selectionEnd || 0] : null;
                wvSecLeave(body, "lf:" + st.kind, st.item, { openQ: st.openQ, openF: st.openF, text: st.text, chips: st.chips, at } as LfLeft);
            }
            (this as unknown as { _wvRmLeave?(b: Element): void })._wvRmLeave?.(body);
            if (st) { if (st.run) st.run.stop = true; this._wvLfRelStop(st); wvClearTimeout(st.debT); st.debT = null; st.list = null; }
            lfStates.delete(body);
            lfBodies.delete(body);
            wvShDrop(body);
            wvLsDrop(body);
        } catch (e) {}
    }

    /** The header button of type `type` (WV_LF_BUTTON, WV_LF_FBUTTON) of `body`'s section. */
    _wvLfButtonOf(body: any, type: string): any {
        try {
            const sec = body && body.closest ? body.closest("collapsible-section") : null;
            return sec ? sec.querySelector(":scope > .head > ." + type) : null;
        } catch (e) { return null; }
    }

    /** A header button as the state says: shown on a list long enough, marked
     *  while its line is open, pressed while its part narrows the list (each
     *  attribute written only when it changes: the view runs at every draw). */
    _wvLfButtonState(btn: any, able: boolean, open: boolean, on: boolean) {
        if (!btn) return;
        wvSetBoolAttr(btn, "hidden", !able);
        wvSetBoolAttr(btn, "data-wv-lf-open", able && open);
        wvSetBoolAttr(btn, "data-wv-lf-on", able && on);
        const v = able && on ? "true" : "false";
        if (btn.getAttribute("aria-pressed") !== v) btn.setAttribute("aria-pressed", v);
    }

    /** The state of `body` for `list` (a new one for another item or kind). */
    _wvLfStateOf(body: any, list: { item: number; kind: string }): LfState {
        let st = lfStates.get(body);
        if (!st || st.item !== list.item || st.kind !== list.kind) {
            if (st) { if (st.run) st.run.stop = true; this._wvLfRelStop(st); wvClearTimeout(st.debT); }
            st = { item: list.item, kind: list.kind, openQ: false, openF: false, text: "", q: wvLfParse(""), chips: wvLfChipsNone(), debT: null, run: null, res: null, chipSet: null, list: null, rel: null, tot: null, now: null, turn: false, by: null, owed: false, qSig: "", fSig: "", chipSig: "", at: null };
            const was = wvSecTake<LfLeft>(body, "lf:" + list.kind, list.item);
            // Words typed a moment before are applied: the field shows them.
            if (was) Object.assign(st, was, { q: wvLfParse(was.text) });
            lfStates.set(body, st);
            for (const b of Array.from(lfBodies)) if (!b.isConnected) lfBodies.delete(b);
        }
        lfBodies.add(body);
        return st;
    }

    /** The list's own order as a spec (its `natural`). */
    _wvLfNaturalOf(list: WvLfList): WvLfOrderSpec {
        const n = wvLfSortParse(list.natural);
        if (n) return n;
        const f = list.sorts[0] || "paper";
        return { field: f, dir: WV_LF_FIELD_DIR[f] };
    }

    /** The order `list` has until one is chosen. */
    _wvLfFirstOf(list: WvLfList): WvLfOrderSpec { return wvLfSortParse(list.first) || this._wvLfNaturalOf(list); }

    /** The sort chosen last for `list`'s kind (`weavero.listSort.<kind>`, either
     *  form: wvLfSortParse), when the list offers its field; else the list's own
     *  order. */
    _wvLfSortOf(list: WvLfList): WvLfOrderSpec {
        let v = "";
        try { v = String(Zotero.Prefs.get("weavero.listSort." + list.kind) || ""); } catch (e) {}
        const s = wvLfSortParse(v);
        return s && list.sorts.indexOf(s.field) >= 0 ? s : this._wvLfFirstOf(list);
    }

    /** The chips a computation may apply: none while their interface is off
     *  (WV_LF_FILTERS_UI) -- whatever a state holds, a hidden chip never hides a
     *  row. Every computation and every "is a filter on" reads them here. */
    _wvLfChipsOf(st: LfState): WvLfChipsOn {
        return WV_LF_FILTERS_UI ? st.chips : wvLfChipsNone();
    }

    /** What `body`'s section draws for `list`: the rows filtered and sorted
     *  (lib/list-filter.ts) -- at once, or the last result while the next one is
     *  computed in slices -- with the header's sort and the lines kept as the
     *  state says: on every list with a row, short ones too (MJT 2026-12-24, "Search
     *  bar missing"; 8 rows until 1.4.0-headsame141). An empty one: neither. */
    _wvLfView(body: any, doc: any, list: WvLfList): WvLfView {
        const plain: WvLfView = { rows: list.rows, words: [], sig: "", fsig: "", busy: false, active: false };
        try {
            const st = this._wvLfStateOf(body, list);
            st.list = list;
            st.owed = false;
            const able = list.total > 0;
            if (!able && (st.openQ || st.openF || st.text || wvLfChipsActive(st.chips))) this._wvLfReset(st);
            const chips = this._wvLfChipsOf(st);
            const textOn = !wvLfQueryEmpty(st.q), chipsOn = wvLfChipsActive(chips);
            this._wvLfButtonState(this._wvLfButtonOf(body, WV_LF_BUTTON), able, st.openQ, textOn);
            if (WV_LF_FILTERS_UI) this._wvLfButtonState(this._wvLfButtonOf(body, WV_LF_FBUTTON), able, st.openF, chipsOn);
            const sort = this._wvLfSortOf(list), nat = this._wvLfNaturalOf(list);
            const rel = able && sort.field === "relevance" ? this._wvLfRelOf(body, st, list) : null;
            if (!rel) this._wvLfRelStop(st, true);
            const now = st.now = this._wvLfTotOf(body, st, list, able ? sort.field : "paper"), first = this._wvLfFirstOf(list);
            // Until the scores are there the list keeps the order it has, so that it changes once. No count known: its first one.
            const by = now ? (now.busy ? st.by || first : now.some ? sort : first) : !rel || rel.ready ? sort : st.by && st.by.field !== "relevance" ? st.by : nat;
            if (rel && rel.ready && st.by && !wvLfSortSame(st.by, by)) rel.turn = true;
            if (!now) st.turn = false;
            else if (!now.busy && st.by && !wvLfSortSame(st.by, by)) st.turn = true;
            st.by = by;
            // The short list's own pick (lib/conn-section.ts wvConnPick) reads no facet.
            if (list.bare && sort.field === "mine") return plain;
            if (!list.bare) this._wvLfSortSync(body, doc, list, able ? sort : null, rel);
            const bar = (view: WvLfView | null, on: boolean) => {
                if (list.bare) return;
                this._wvLfBarSync(body, doc, st, list, view, on);
                wvLsSync(body, able && list.src ? list.src : null, on && st.openQ);
            };
            if (!able) {
                bar(null, false);
                return plain;
            }
            wvInjectStyle(doc, STYLE_ID, LF_CSS);
            const active = textOn || chipsOn;
            const needOrder = active || !!rel || !!now || !wvLfSortSame(sort, nat);
            const openF = WV_LF_FILTERS_UI && st.openF;
            if (!needOrder && !st.openQ && !openF) {
                bar(null, false);
                return plain;
            }
            const lkey = keyIdOf(list.key) + "|" + list.variant;
            const fsig = JSON.stringify(st.q) + "|" + JSON.stringify(chips) + "|" + wvLfSortStr(sort);
            const rkey = lkey + "|" + fsig + (rel ? "|" + wvLfSortStr(by) + "|" + rel.gen : "") + (now ? "|" + wvLfSortStr(by) + "|" + now.gen + (now.busy ? "?" : "") : "");
            // The order (a filter or a sort applies) and the chips (their line open)
            // are kept apart: the chips are the whole list's, made once per list.
            const wantOrder = needOrder && !(st.res && st.res.key === rkey);
            const wantChips = openF && !(st.chipSet && st.chipSet.lkey === lkey);
            if (wantOrder || wantChips) this._wvLfCompute(body, st, list, rkey, lkey, by, chips, wantOrder, wantChips);
            const res: LfResult | null = needOrder && st.res && st.res.key === rkey ? st.res : null;
            const busy = needOrder && !res;
            // Meanwhile the last result for this list, else the list as it is.
            const shown = res || (busy && st.res && st.res.lkey === lkey ? st.res : null);
            const rows = shown ? shown.order.map((i) => list.rows[i]) : list.rows;
            const view: WvLfView = {
                rows, words: wvLfMarkWords(st.q), busy, active,
                rel: rel && rel.ready && list.rel ? this._wvLfScoreOf(list.rel) : null, turn: ((!!rel && rel.turn) || st.turn) && !busy,
                count: wvLfCounts(this as unknown as WvWtHost, list, sort.field, now, (r) => this._wvLfFacetOf(list, r).cites), by: by.field,
                rank: !!rel || !!now, qsig: active ? JSON.stringify(st.q) + "|" + JSON.stringify(chips) : "",
                fsig: needOrder ? fsig : "",
                sig: (needOrder ? rkey : "") + (busy ? "|busy" : "") + "|" + rows.length,
            };
            if (rel && !busy) rel.turn = false;
            if (!busy) st.turn = false;
            bar(view, true);
            return view;
        }
        catch (e) { Zotero.debug("[Weavero] list filter view err: " + e); return plain; }
    }

    /** The order for key `rkey` (`wantOrder`) and the list's chips (`wantChips`),
     *  kept in the state: computed at once when that takes under SYNC_MS (true),
     *  else the rest runs in idle slices of SLICE_MS (_wvLfLater) and the body is
     *  drawn again when it is done (false). How it went: `_wvLfStat` (the stress
     *  spec). */
    _wvLfCompute(body: any, st: LfState, list: WvLfList, rkey: string, lkey: string, sort: WvLfOrderSpec, chips: WvLfChipsOn, wantOrder: boolean, wantChips: boolean): boolean {
        const P: any = this;
        const runKey = rkey + "|" + (wantOrder ? "o" : "") + (wantChips ? "c" : "");
        if (st.run && st.run.key === runKey) return false;
        if (st.run) { st.run.stop = true; st.run = null; }
        const g = this._wvLfSteps(list, st.q, chips, sort, wantOrder, wantChips);
        const stat = P._wvLfStat = { kind: list.kind, item: list.item, rows: list.rows.length, slices: 1, maxSliceMs: 0, workMs: 0, firstMs: 0, done: false, stopped: false, sliced: false };
        const t0 = nowMs();
        let r = g.next();
        while (!r.done && nowMs() - t0 < SYNC_MS) r = g.next();
        const d = nowMs() - t0;
        stat.firstMs = d; stat.workMs = d; stat.maxSliceMs = d;
        if (r.done) {
            stat.done = true;
            this._wvLfKeep(st, rkey, lkey, r.value);
            return true;
        }
        stat.sliced = true;
        const me = { key: runKey, stop: false };
        st.run = me;
        this._wvLfLater(body, st, list, g, me, rkey, lkey, stat);
        return false;
    }

    /** A computation's answers into the state: the order, the chips. */
    _wvLfKeep(st: LfState, rkey: string, lkey: string, v: { order: number[] | null; chips: WvLfChipSet | null }) {
        if (v.order) st.res = { key: rkey, lkey, order: v.order };
        if (v.chips) st.chipSet = { lkey, set: v.chips };
    }

    /** The steps of one result: every row's facet (kept per list), the chips of
     *  the whole list (the line open), then the rows that pass, in order. */
    *_wvLfSteps(list: WvLfList, q: WvLfQuery, chips: WvLfChipsOn, sort: WvLfOrderSpec, wantOrder: boolean, wantChips: boolean): Generator<void, { order: number[] | null; chips: WvLfChipSet | null }, void> {
        let cache = lfFacets.get(list.key);
        if (!cache) { cache = new Map(); lfFacets.set(list.key, cache); }
        const rows = list.rows;
        const facets: WvLfRow[] = new Array(rows.length);
        let made = 0;
        for (let i = 0; i < rows.length; i++) {
            const id = list.fid(rows[i], i);
            let f = cache.get(id);
            if (!f) {
                f = list.facet(rows[i], i);
                cache.set(id, f);
                if (++made % FACET_STEP === 0) yield;
            }
            facets[i] = f;
            if (i % 5000 === 4999) yield;
        }
        if (sort.field === "relevance" && list.rel) {
            const score = this._wvLfScoreOf(list.rel);
            for (let i = 0; i < rows.length; i++) facets[i].rel = score(rows[i]);
        }
        if (sort.field === "total" && list.tot) for (let i = 0; i < rows.length; i++) { const k = wvLtOf(list.tot, rows[i]); facets[i].total = k ? k.n : -1; }
        let set: WvLfChipSet | null = null;
        if (wantChips) { yield; set = wvLfChips(facets, list.libChips, list.pdfChip); }
        let order: number[] | null = null;
        if (wantOrder) { yield; order = yield* wvLfOrderSteps(facets, q, chips, sort, list.natural); }
        return { order, chips: set };
    }

    /** The rest of a computation in idle moments of the body's window (the
     *  sandbox clock as a backstop: a window that closes meanwhile never calls
     *  back), SLICE_MS a slice; it stops when the body shows another item, its
     *  state moved on (a new filter), the body left the pane, or destroy(). */
    _wvLfLater(body: any, st: LfState, list: WvLfList, g: Generator<void, any, void>, me: { key: string; stop: boolean }, rkey: string, lkey: string, stat: any) {
        const P: any = this;
        const w: any = winOf(body);
        const idle = () => new Promise<void>((res) => {
            let done = false;
            const go = () => { if (!done) { done = true; res(); } };
            const t = wvTimeout(go, 250);
            try { if (w && !w.closed && typeof w.requestIdleCallback === "function") { w.requestIdleCallback(go, { timeout: 100 }); return; } } catch (e) {}
            wvClearTimeout(t);
            wvTimeout(go, 0);
        });
        (async () => {
            for (;;) {
                await idle();
                if (me.stop || P._wvDestroyed || st.run !== me || lfStates.get(body) !== st || !shows(body, list.item)) {
                    stat.stopped = true;
                    try { g.return(undefined as any); } catch (e) {}
                    if (st.run === me) { st.run = null; st.owed = true; }
                    return;
                }
                const t0 = nowMs();
                let r = g.next();
                while (!r.done && nowMs() - t0 < SLICE_MS) r = g.next();
                const d = nowMs() - t0;
                stat.slices++;
                stat.workMs += d;
                if (d > stat.maxSliceMs) stat.maxSliceMs = d;
                if (r.done) {
                    stat.done = true;
                    st.run = null;
                    this._wvLfKeep(st, rkey, lkey, r.value);
                    if (stat.workMs > 20) Zotero.debug("[Weavero] list filter: " + stat.rows + " rows in " + stat.slices + " slices, " + Math.round(stat.workMs) + " ms of work, longest " + Math.round(stat.maxSliceMs) + " ms");
                    this._wvLfRedraw(body);
                    return;
                }
            }
        })().catch((e: any) => { if (st.run === me) st.run = null; Zotero.debug("[Weavero] list filter err: " + e); });
    }

    // ---- the relevance (relsort141) ---------------------------------------------------

    /** A row's score as kept (feeds.ts), -1 for none. */
    _wvLfScoreOf(rel: WvLfRel): (row: unknown) => number {
        const P = this as unknown as LfRank;
        return (row) => { const h = P._wvFdRankHad(rel.key(row)); return h ? h.score : -1; };
    }

    /** The relevance of `list` in `body`, its order chosen: what there is of it, the scores that are missing being
     *  computed. Once for each showing of an item those that are there are checked too (a library that changed, a person
     *  followed since); not while it is shown, or the list would move under the reader. */
    _wvLfRelOf(body: Element, st: LfState, list: WvLfList): LfRel {
        const P = this as unknown as LfRank;
        const r: LfRel = st.rel || (st.rel = { run: null, asked: false, ready: false, failed: false, gen: 0, turn: false, busy: false, lack: 0, lost: false });
        const rel = list.rel as WvLfRel;
        let miss = 0, lack = 0;
        for (const x of rel.rows) { const h = P._wvFdRankHad(rel.key(x)); if (!h) miss++; else if (h.lack) lack++; }
        r.lack = lack;
        if (!miss && !r.ready) r.ready = true;
        if ((miss || !r.asked) && !r.run && !r.failed) this._wvLfRelRun(body, st, r, rel);
        r.busy = miss > 0 && !!r.run;
        r.lost = miss > 0 && r.failed;
        return r;
    }

    /** The scores of `rel`'s rows, once the section is open and has a size: an item only passed by, or a folded
     *  section, costs nothing. It ends too when the section shows another item: hidden there, its state is still this
     *  item's, and Zotero does not draw it when the item is back (_wvLfBack does). */
    _wvLfRelRun(body: Element, st: LfState, r: LfRel, rel: WvLfRel) {
        const P = this as unknown as LfRank & { _wvDestroyed?: boolean };
        const me: NonNullable<LfRel["run"]> = { stop: false, off: () => {} };
        r.run = me;
        r.asked = true;
        const ours = () => !me.stop && !P._wvDestroyed && lfStates.get(body) === st, alive = () => ours() && shows(body, st.item);
        const end = (done: boolean | null) => {
            if (r.run !== me) return;
            r.run = null;
            if (!ours()) return;
            const here = alive();
            // Stopped by the item that came is no failure.
            if (done === null) r.failed = here;
            else if (done || r.busy) { r.gen++; r.turn = true; }
            // Nothing missing and nothing new: the order stands; away, its check is for the next drawing.
            if (!done && !r.busy) { if (!here) r.asked = false; }
            else if (here) this._wvLfRedraw(body);
            else st.owed = true;
        };
        const go = () => { if (!alive()) end(null); else P._wvFdRank(rel.rows.map((x) => rel.row(x)), alive).then(end, (e: unknown) => { Zotero.debug("[Weavero] list relevance err: " + (e instanceof Error ? e.message : "")); end(null); }); };
        me.off = wvLfWhenSeen(body, REL_WAIT_MS, alive, go);
    }

    /** OpenAlex's counts of `list`'s papers as they are, that order chosen (null: another one is): what is missing is looked for beside
     *  the drawing (list-totals.ts), and the list then drawn again, once. Sorted by yours, what is kept of them is read, for the tooltips. */
    _wvLfTotOf(body: Element, st: LfState, list: WvLfList, field: WvLfField): WvLtNow | null {
        const P = this as unknown as WvWtHost, tot = (field === "total" || field === "cited") && list.tot || null, now = tot && field === "total" ? wvLtNow(P, list.item, tot) : null;
        if (st.tot && (!tot || st.tot.field !== field)) { st.tot.off(); st.tot = null; }
        if (!tot || (st.tot && (!now || st.tot.run)) || (now && !now.busy)) return now;
        const me: NonNullable<LfState["tot"]> = st.tot = { field, run: true, off: () => {} }, ours = () => st.tot === me && !P._wvDestroyed && lfStates.get(body) === st, here = () => ours() && shows(body, st.item);
        me.off = wvLfWhenSeen(body, REL_WAIT_MS, here, () => {
            if (!here()) { if (ours()) { st.tot = null; st.owed = true; } return; }
            wvLtRun(P, st.item, now ? tot : { ...tot, ask: false }).then(() => {
                me.run = false;
                if (now && ours()) { if (here()) this._wvLfRedraw(body); else st.owed = true; }
            }).catch((e: unknown) => { Zotero.logError(e as Error); });
        });
        return now;
    }

    _wvLfFacetOf(list: WvLfList, row: unknown): WvLfRow { const c = lfFacets.get(list.key); return (c && c.get(list.fid(row, 0))) || list.facet(row, 0); }

    /** `body`'s section may show the item it is still drawn for again, after one without a list: drawn once more when its
     *  order is owed (LfState). A little later: when Zotero draws it after all, nothing is owed any more. */
    _wvLfBack(body: Element) {
        const st = lfStates.get(body);
        if (!st || !st.owed || !shows(body, st.item)) return;
        wvTimeout(() => { if (st.owed && lfStates.get(body) === st && shows(body, st.item)) this._wvLfRedraw(body); }, 0);
    }

    /** Nothing is computed or looked for any more; `one`: the relevance alone. */
    _wvLfRelStop(st: LfState, one = false) {
        const run = st.rel && st.rel.run;
        if (run) { run.stop = true; run.off(); }
        st.rel = null;
        if (!one && st.tot) { st.tot.off(); st.tot = null; }
    }

    /** Is `body`'s next drawing the one that puts it in the relevance's order (WvLfView.turn)? `list`: asked before
     *  _wvLfView, a choice made since the last drawing counts too. */
    _wvLfTurn(body: Element, list?: WvLfList): boolean {
        const st = lfStates.get(body);
        if (!st) return false;
        if ((st.rel && st.rel.turn) || st.turn) return true;
        const sort = list && st.by && st.item === list.item && st.kind === list.kind ? this._wvLfSortOf(list) : null;
        return !!sort && (sort.field === "relevance" || sort.field === "total") && !wvLfSortSame(st.by as WvLfOrderSpec, sort);
    }

    /** What the tooltips of the sort say of the relevance beside its name: being computed, or not to be had; only the papers loaded; some
     *  without their abstract (`r`: the list is in its order). */
    _wvLfRelNotes(list: WvLfList, r: LfRel | null): string[] {
        const rel = list.rel, out: string[] = [];
        if (!rel) return out;
        if (r && r.busy) out.push(wvStr("weavero-lf-relevance-busy", null, null));
        if (r && r.lost) out.push(wvStr("weavero-lf-relevance-failed", null, null));
        if (rel.part) out.push(wvStr("weavero-lf-relevance-part", { listed: rel.part.listed, count: rel.part.count }, null));
        if (r && r.lack && !r.busy) out.push(wvStr("weavero-lf-relevance-title", { count: r.lack, again: rel.again ? "yes" : "no" }, null));
        return out;
    }

    /** Rank by Relevance was turned on or off: the order is there or not, a stored choice of it waits. */
    _wvLfRelToggled() {
        wvShForget();
        for (const body of Array.from(lfBodies)) {
            if (!body.isConnected) { lfBodies.delete(body); continue; }
            this._wvLfRedraw(body);
            wvShFit(body);
        }
    }

    /** Draw `body`'s section again (its own method, on the live plugin). */
    _wvLfRedraw(body: any) {
        try {
            const st = lfStates.get(body);
            const lp: any = wvLivePlugin();
            if (!st || !st.list || !lp || typeof lp[st.list.redraw] !== "function") return;
            wvHoldPaneScroll(body);
            lp[st.list.redraw](body);
        } catch (e) { Zotero.debug("[Weavero] list filter redraw err: " + e); }
    }

    _wvLfReset(st: LfState) {
        if (st.run) { st.run.stop = true; st.run = null; }
        wvClearTimeout(st.debT); st.debT = null;
        st.openQ = false;
        st.openF = false;
        st.text = "";
        st.q = wvLfParse("");
        st.chips = wvLfChipsNone();
    }

    /** One part cleared and its line closed: the search's text, or the chips (the
     *  sort stays: it is no filter). */
    _wvLfClearPart(st: LfState, part: WvLfPart) {
        if (part === "q") {
            wvClearTimeout(st.debT); st.debT = null;
            st.text = "";
            st.q = wvLfParse("");
            st.openQ = false;
        }
        else {
            st.chips = wvLfChipsNone();
            st.openF = false;
        }
    }

    // ---- the lines ------------------------------------------------------------------

    /** The lines of `body` as `st` says, in one box at the top of the body (its
     *  first child, above the section's own box): the search line, then the
     *  chips' line (WV_LF_FILTERS_UI). Each is built when it opens and gone when
     *  it closes; its count and chips are written when they change -- never
     *  rebuilt while open, so the field keeps its focus and caret. The count ("3
     *  of 150") is the search line's, or the chips' line's while the search line
     *  is closed. */
    _wvLfBarSync(body: any, doc: any, st: LfState, list: WvLfList, view: WvLfView | null, able: boolean) {
        try {
            let bar: any = body.querySelector(":scope > .wv-lf-bar");
            const wantQ = !!(able && view && st.openQ), wantF = !!(WV_LF_FILTERS_UI && able && view && st.openF);
            if (!wantQ && !wantF) {
                if (bar) bar.remove();
                st.qSig = ""; st.fSig = ""; st.chipSig = "";
                return;
            }
            if (!bar) {
                bar = wvHtmlEl(doc, "div", "wv-lf-bar");
                body.insertBefore(bar, body.firstChild);
            }
            let q: any = bar.querySelector(":scope > .wv-lf-qline");
            let f: any = bar.querySelector(":scope > .wv-lf-fline");
            if (wantQ && !q) { q = this._wvLfQLineBuild(body, doc); bar.insertBefore(q, bar.firstChild); st.qSig = ""; }
            else if (!wantQ && q) { q.remove(); q = null; st.qSig = ""; }
            if (wantF && !f) { f = this._wvLfFLineBuild(body, doc); bar.appendChild(f); st.fSig = ""; st.chipSig = ""; }
            else if (!wantF && f) { f.remove(); f = null; st.fSig = ""; st.chipSig = ""; }
            const v = view as WvLfView;
            const n = list.rows.length;
            const count = v.busy && v.active ? wvStr("weavero-lf-busy", null, null)
                : v.active ? wvStr("weavero-lf-count", { shown: v.rows.length, total: n }, null) : "";
            if (q) {
                const input: any = q.querySelector(".wv-lf-input");
                if (input && input.value !== st.text && doc.activeElement !== input) input.value = st.text;
                if (input && st.at) {
                    const at = st.at, ae = doc.activeElement;
                    st.at = null;
                    // Not from what the user went to since.
                    if (!ae || ae === doc.documentElement || ae === doc.body) { input.focus({ preventScroll: true }); input.setSelectionRange(at[0], at[1]); }
                }
                const sig = list.kind + "|" + n + "|" + count;
                if (sig !== st.qSig) {
                    st.qSig = sig;
                    if (input) input.setAttribute("placeholder", wvStr("weavero-lf-placeholder", { kind: list.words || list.kind, count: n }, "placeholder"));
                    const c = q.querySelector(".wv-lf-count");
                    if (c) c.textContent = count;
                }
            }
            if (f) {
                const fcount = q ? "" : count;
                const sig = list.kind + "|" + fcount;
                if (sig !== st.fSig) {
                    st.fSig = sig;
                    const c = f.querySelector(".wv-lf-count");
                    if (c) c.textContent = fcount;
                }
                this._wvLfChipsSync(body, f, doc, st, list);
            }
        } catch (e) { Zotero.debug("[Weavero] list filter bar err: " + e); }
    }

    // ---- the sort, in the header ------------------------------------------------------

    /** What the control of the short list kept at `anchor` (WvLfList.bare) says; "" without a list. */
    _wvLfBareSig(anchor: Element): string {
        const st = lfStates.get(anchor), list = st && st.list;
        if (!st || !list) return "";
        const sort = this._wvLfSortOf(list);
        return [wvLfSortStr(sort), ...(st.rel ? this._wvLfRelNotes(list, st.rel) : []), ...wvLfTotNotes(this as unknown as WvWtHost, list, st.now)].join("\n");
    }

    /** That control, drawn in the head over `at`, before its tiles. */
    _wvLfBarePut(anchor: Element, at: Element) {
        const st = lfStates.get(anchor), list = st && st.list;
        if (st && list) this._wvLfSortSync(anchor, at.ownerDocument, list, this._wvLfSortOf(list), st.rel, at);
    }

    /** The sort's chips in `body`'s section header as `sort` says (null: hidden,
     *  a list too short): built once, before Weavero's header buttons; the
     *  field's label and the arrow written when they change. Mutation-quiet: the
     *  view runs at every draw. A box of another instance is made again. */
    _wvLfSortSync(body: any, doc: any, list: WvLfList, sort: WvLfOrderSpec | null, rel: LfRel | null = null, over: Element = body) {
        try {
            const sec = over && over.closest ? over.closest("collapsible-section") : null;
            const head = sec ? sec.querySelector(":scope > .head") : null;
            if (!head) return;
            const P: any = this;
            const tag = P._wvWireTag();
            let box: any = head.querySelector(":scope > ." + WV_LF_SORTBOX);
            if (box && box.getAttribute("data-wv-tag") !== tag) { box.remove(); box = null; }
            if (!sort) { if (box) wvSetBoolAttr(box, "hidden", true); return; }
            wvInjectStyle(doc, STYLE_ID, LF_CSS);
            if (!box) box = this._wvLfSortBuild(body, doc, tag);
            // Before Weavero's header buttons (the source filter's lit funnel, the funnel
            // while the chips are on, the magnifier), else before the twisty.
            // In a line of the Connections section, before the tiles too.
            const at = (list.first && head.querySelector(":scope > :is(.wv-refs-chips, .wv-sh-less)")) || head.querySelector(":scope > ." + WV_LS_BUTTON) || head.querySelector(":scope > ." + WV_LF_SECTION_BUTTONS[0].type) || head.querySelector(":scope > .twisty");
            if (at) { if (box.nextElementSibling !== at) head.insertBefore(box, at); }
            else if (box.parentNode !== head) head.appendChild(box);
            wvSetBoolAttr(box, "hidden", false);
            const now = lfStates.get(body)?.now || null, notes = rel ? this._wvLfRelNotes(list, rel) : wvLfTotNotes(P, list, now);
            // In a line of the Connections section the arrow can be left out (wvShSortFit): its words are here too.
            if (list.first && wvLfFieldHasDir(sort.field)) notes.unshift(wvStr("weavero-lf-sort-dir", { order: this._wvLfDirWord(sort) }, "title"));
            const sig = [list.kind + "|" + wvLfSortStr(sort), ...notes].join("\n");
            if (box.getAttribute("data-wv-lf-sig") === sig) return;
            box.setAttribute("data-wv-lf-sig", sig);
            wvSetBoolAttr(box, "data-wv-lf-wait", (!!rel && rel.busy) || (!!now && now.busy));
            const drop: any = box.querySelector(":scope > ." + SORT_DROP);
            const lab: any = drop && drop.querySelector(":scope > ." + SORT_LAB);
            const dir: any = box.querySelector(":scope > ." + SORT_DIR);
            if (lab) lab.textContent = wvStr("weavero-lf-sort-short", { field: sort.field }, null);
            if (drop) {
                drop.setAttribute("data-wv-lf-field", sort.field);
                const tip = sortTip(sort.field, notes);
                dropTips.set(drop, tip);
                if (!drop.hasAttribute("data-wv-lf-menu")) drop.setAttribute("title", tip);
            }
            if (dir) {
                const has = wvLfFieldHasDir(sort.field);
                wvSetBoolAttr(dir, "hidden", !has);
                if (has) {
                    dir.textContent = sort.dir === "asc" ? "↑" : "↓";
                    dir.setAttribute("data-wv-lf-dir", sort.dir);
                    const order = wvStr("weavero-lf-sort-dir", { order: this._wvLfDirWord(sort) }, "title");
                    const act = wvStr("weavero-rpanel-ann-sort-direction", null, null);
                    dir.setAttribute("title", order + "\n" + act);
                    dir.setAttribute("aria-label", act);
                    dir.setAttribute("aria-description", order);
                }
                else dir.removeAttribute("data-wv-lf-dir");
            }
            if (list.first) wvShSortFit(head);
        } catch (e) { Zotero.debug("[Weavero] list sort chips err: " + e); }
    }

    /** What `sort`'s direction reads as (weavero-lf-sort-dir's $order). */
    _wvLfDirWord(sort: WvLfOrderSpec): string {
        const up = sort.dir === "asc";
        if (sort.field === "cited" || sort.field === "total") return up ? "least" : "most";
        if (sort.field === "set") return up ? "fewset" : "mostset";
        if (sort.field === "relevance") return up ? "lessrel" : "morerel";
        if (sort.field === "title" || sort.field === "author") return up ? "az" : "za";
        return up ? "oldest" : "newest";
    }

    /** The sort's box: the dropdown chip (the field's label, the chevron) and the
     *  direction chip; their gestures (each resolves the live plugin). The header
     *  toggles its section on a click and on Enter / Space, and opens the
     *  section's menu on a right-click (collapsibleSection.js, Zotero's own
     *  buttons excepted by their class): the chips keep their events. */
    _wvLfSortBuild(body: any, doc: any, tag: string): any {
        const box = wvHtmlEl(doc, "span", WV_LF_SORTBOX);
        box.setAttribute("data-wv-tag", tag);
        const drop = wvHtmlEl(doc, "button", SORT_DROP, undefined, box);
        drop.setAttribute("type", "button");
        drop.setAttribute("aria-haspopup", "menu");
        drop.setAttribute("aria-expanded", "false");
        wvSvgEl(doc, "path", { d: "M1 2H9M1 5H6.5M1 8H4" }, wvSvgEl(doc, "svg", { viewBox: "0 0 10 10", width: 10, height: 10, "aria-hidden": "true" }, wvHtmlEl(doc, "span", SORT_IC, undefined, drop)));
        wvHtmlEl(doc, "span", SORT_LAB, undefined, drop);
        const caret = wvHtmlEl(doc, "span", "wv-lf-sortcaret", undefined, drop);
        caret.setAttribute("aria-hidden", "true");
        const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 8 8", width: 8, height: 8 }, caret);
        wvSvgEl(doc, "path", { d: CHEVRON_PATH }, svg);
        const dir = wvHtmlEl(doc, "button", SORT_DIR, undefined, box);
        dir.setAttribute("type", "button");
        let keyAt = 0;
        const act = (which: "menu" | "flip") => {
            try {
                const lp: any = wvLivePlugin();
                if (!lp) return;
                if (which === "menu") lp._wvLfSortMenu(body, drop);
                else lp._wvLfSortFlip(body);
            } catch (e) {}
        };
        const wire = (el: any, which: "menu" | "flip") => {
            el.addEventListener("click", (e: any) => {
                if (e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();
                if (Date.now() - keyAt < KEY_CLICK_MS) return;
                act(which);
            });
            el.addEventListener("keydown", (e: any) => {
                // Zotero's header buttons take no Left / Right (collapsibleSection.js
                // _handleKeyDown); Up goes on to the header, as from them.
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); return; }
                if (e.key === "Enter" || e.key === " " || (which === "menu" && e.key === "ArrowDown")) {
                    e.preventDefault();
                    e.stopPropagation();
                    keyAt = Date.now();
                    act(which);
                }
            });
            el.addEventListener("contextmenu", (e: any) => { e.stopPropagation(); });
        };
        wire(drop, "menu");
        wire(dir, "flip");
        return box;
    }

    /** The search line: Zotero's magnifier drawn, the field, the count; its
     *  gestures (each resolves the live plugin). */
    _wvLfQLineBuild(body: any, doc: any): any {
        const q = wvHtmlEl(doc, "div", "wv-lf-line wv-lf-qline wv-lf-field");
        // Zotero's magnifier, drawn (its 16-px drawing at 12 px: the line is small).
        const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: 12, height: 12 }, q);
        wvSvgEl(doc, "path", { "fill-rule": "evenodd", d: "M11 6C11 8.76 8.76 11 6 11C3.24 11 1 8.76 1 6C1 3.24 3.24 1 6 1C8.76 1 11 3.24 11 6ZM9.87 10.58C8.83 11.47 7.48 12 6 12C2.69 12 0 9.31 0 6C0 2.69 2.69 0 6 0C9.31 0 12 2.69 12 6C12 7.48 11.47 8.83 10.58 9.87L16 15.29L15.29 16L9.87 10.58Z" }, svg);
        const input = wvHtmlEl(doc, "input", "wv-lf-input", undefined, q);
        input.setAttribute("type", "text");
        input.setAttribute("spellcheck", "false");
        wvHtmlEl(doc, "span", "wv-lf-count", undefined, q);
        input.addEventListener("focus", () => { lfTyping.add(input); });
        input.addEventListener("blur", () => { if (input.isConnected) lfTyping.delete(input); });
        input.addEventListener("input", () => {
            lfTyping.add(input);
            try { const lp: any = wvLivePlugin(); if (lp) lp._wvLfTyped(body, String(input.value || ""), false); } catch (e) {}
        });
        input.addEventListener("keydown", (e: any) => {
            try { const lp: any = wvLivePlugin(); if (lp) lp._wvLfFieldKey(body, e); } catch (er) {}
        });
        return q;
    }

    /** The chips' line (WV_LF_FILTERS_UI): the chips, the count; Esc anywhere in
     *  it (_wvLfFilterKey). The sort is the header's since lfsort.1. */
    _wvLfFLineBuild(body: any, doc: any): any {
        const f = wvHtmlEl(doc, "div", "wv-lf-line wv-lf-fline");
        wvHtmlEl(doc, "div", "wv-lf-chips", undefined, f);
        wvHtmlEl(doc, "span", "wv-lf-count", undefined, f);
        f.addEventListener("keydown", (e: any) => {
            try { const lp: any = wvLivePlugin(); if (lp) lp._wvLfFilterKey(body, e); } catch (er) {}
        });
        return f;
    }

    /** The chips of the list (lib/list-filter.ts wvLfChips) in line `line`, rebuilt
     *  when their counts or states change: its most common types (Zotero's names),
     *  "Since <year>", Has PDF where the list offers it; In library / Not in
     *  library where the list offers them. A chip that is on stays, whatever it
     *  counts. */
    _wvLfChipsSync(body: any, line: any, doc: any, st: LfState, list: WvLfList) {
        const host: any = line.querySelector(".wv-lf-chips");
        if (!host) return;
        const set: WvLfChipSet | null = st.chipSet && st.chipSet.lkey === keyIdOf(list.key) + "|" + list.variant ? st.chipSet.set : null;
        const c = st.chips;
        const chips: Array<{ id: string; label: string; count: number; on: boolean }> = [];
        if (set) {
            const types = set.types.slice();
            for (const t of c.types) if (!types.some((x) => x.type === t)) types.push({ type: t, count: 0 });
            for (const t of types) chips.push({ id: "type:" + t.type, label: wvLfTypeLabel(t.type), count: t.count, on: c.types.indexOf(t.type) >= 0 });
            const since = set.since || (c.since ? { year: c.since, count: 0 } : null);
            if (since) chips.push({ id: "since:" + since.year, label: wvStr("weavero-lf-chip", { chip: "since", year: String(since.year) }, null), count: since.count, on: c.since === since.year });
            if (list.pdfChip && (set.pdf >= 0 || c.pdf)) chips.push({ id: "pdf", label: wvStr("weavero-lf-chip", { chip: "pdf", year: "" }, null), count: Math.max(0, set.pdf), on: c.pdf });
            if (list.libChips) {
                if (set.inLib >= 0 || c.lib === "in") chips.push({ id: "lib:in", label: wvStr("weavero-lf-chip", { chip: "in", year: "" }, null), count: Math.max(0, set.inLib), on: c.lib === "in" });
                if (set.outLib >= 0 || c.lib === "out") chips.push({ id: "lib:out", label: wvStr("weavero-lf-chip", { chip: "out", year: "" }, null), count: Math.max(0, set.outLib), on: c.lib === "out" });
            }
        }
        const sig = chips.map((x) => x.id + ":" + x.count + (x.on ? "+" : "")).join(",");
        if (sig === st.chipSig) return;
        st.chipSig = sig;
        // A chip with the focus is rebuilt: the focus goes to the same chip again.
        let had = "";
        try { const a = doc.activeElement; if (a && host.contains(a)) had = String(a.getAttribute("data-wv-lf-chip") || ""); } catch (e) {}
        host.textContent = "";
        for (const x of chips) {
            const el = wvHtmlEl(doc, "span", "wv-lf-chip", x.label, host);
            wvHtmlEl(doc, "span", "wv-lf-chip-n", String(x.count), el);
            el.setAttribute("data-wv-lf-chip", x.id);
            el.setAttribute("role", "button");
            el.setAttribute("tabindex", "0");
            el.setAttribute("aria-pressed", x.on ? "true" : "false");
            el.setAttribute("title", wvStr("weavero-lf-chip-tip", { on: x.on ? "yes" : "no" }, "title"));
            const fire = (e: any) => {
                try {
                    e.preventDefault();
                    e.stopPropagation();
                    const lp: any = wvLivePlugin();
                    if (lp) lp._wvLfChip(body, x.id);
                } catch (er) {}
            };
            el.addEventListener("click", (e: any) => { if (e.button === 0) fire(e); });
            el.addEventListener("keydown", (e: any) => { if (e.key === "Enter" || e.key === " ") fire(e); });
            if (had && had === x.id) { try { el.focus(); } catch (e) {} }
        }
    }

    // ---- the gestures ----------------------------------------------------------------

    /** The magnifier (Zotero's header-button click, through the section's hook):
     *  opens the search line, focus in its field; open, clears its text and
     *  closes it. */
    _wvLfButtonClick({ body }: any) {
        try { this._wvLfToggle(body, "q"); } catch (e) { Zotero.debug("[Weavero] list filter toggle err: " + e); }
    }

    /** The funnel (WV_LF_FILTERS_UI): opens the chips' line, focus on its first
     *  chip; open, clears its chips and closes it. */
    _wvLfFilterButtonClick({ body }: any) {
        try { this._wvLfToggle(body, "f"); } catch (e) { Zotero.debug("[Weavero] list filter toggle err: " + e); }
    }

    /** Line `part` of `body` opened or closed (`open`; toggled when absent). A
     *  line closed has its part cleared: a closed line never hides a filter. The
     *  chips' line never opens while their interface is off. */
    _wvLfToggle(body: any, part: WvLfPart, open?: boolean) {
        const st = lfStates.get(body);
        if (!st || !st.list) return;
        if (part === "f" && !WV_LF_FILTERS_UI) {
            if (st.openF || wvLfChipsActive(st.chips)) { this._wvLfClearPart(st, "f"); this._wvLfRedraw(body); }
            return;
        }
        const cur = part === "q" ? st.openQ : st.openF;
        const want = open === undefined ? !cur : open;
        if (want === cur) { if (want) this._wvLfFocusLine(body, part); return; }
        if (want) {
            if (part === "q") st.openQ = true; else st.openF = true;
            // A folded section unfolds: the lines are in its body.
            try { const sec = body.closest ? body.closest("collapsible-section") : null; if (sec && sec.open === false) sec.open = true; } catch (e) {}
        }
        else this._wvLfClearPart(st, part);
        this._wvLfRedraw(body);
        if (want) this._wvLfFocusLine(body, part);
    }

    /** The search of `body` cleared, its line left as it is; the caller draws. */
    _wvLfClearSearch(body: any) {
        const st = lfStates.get(body);
        if (!st) return;
        this._wvLfClearPart(st, "q");
        const input = body.querySelector(":scope > .wv-lf-bar > .wv-lf-qline .wv-lf-input");
        if (input) input.value = "";
        st.openQ = !!input;
    }

    /** The focus into line `part`: the search's field, the first chip. */
    _wvLfFocusLine(body: any, part: WvLfPart) {
        try {
            const el = body.querySelector(part === "q" ? ":scope > .wv-lf-bar > .wv-lf-qline .wv-lf-input" : ":scope > .wv-lf-bar > .wv-lf-fline .wv-lf-chip");
            if (el) el.focus();
        } catch (e) {}
    }

    /** Text typed in the field: applied DEBOUNCE_MS after the last key, at once
     *  with `now` (Enter). */
    _wvLfTyped(body: any, text: string, now: boolean) {
        const st = lfStates.get(body);
        if (!st) return;
        st.text = text;
        wvClearTimeout(st.debT);
        st.debT = null;
        const apply = () => {
            st.debT = null;
            const lp: any = wvLivePlugin();
            if (!lp || lfStates.get(body) !== st) return;
            const q = wvLfParse(st.text);
            if (JSON.stringify(q) === JSON.stringify(st.q)) return;
            st.q = q;
            lp._wvLfRedraw(body);
        };
        if (now) apply();
        else st.debT = wvTimeout(apply, DEBOUNCE_MS);
    }

    /** The field's keys: Esc clears its text (the chips are the other line's),
     *  then closes the search line -- Zotero's own Esc then takes the focus back
     *  to the items list or the reader (itemDetails.js _handleKeydown); Enter
     *  applies at once; Down goes to the first row. */
    _wvLfFieldKey(body: any, e: any) {
        const st = lfStates.get(body);
        if (!st) return;
        if (e.key === "Escape") {
            const input = e.target;
            const had = !!(st.text || (input && input.value) || !wvLfQueryEmpty(st.q));
            if (had) {
                e.preventDefault();
                e.stopPropagation();
                if (input) input.value = "";
                wvClearTimeout(st.debT); st.debT = null;
                st.text = ""; st.q = wvLfParse("");
                this._wvLfRedraw(body);
                return;
            }
            this._wvLfToggle(body, "q", false);
            return;
        }
        if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            this._wvLfTyped(body, String(e.target.value || ""), true);
            return;
        }
        if (e.key === "ArrowDown") {
            const row = this._wvLfRowAt(body, 0);
            if (row) { e.preventDefault(); e.stopPropagation(); row.setAttribute("tabindex", "-1"); wvFocusRow(row); }
        }
    }

    /** The chips' line's Esc (from a chip): the chips off, the focus on the
     *  first; then the line closed -- Zotero's own Esc after it, as the field's. */
    _wvLfFilterKey(body: any, e: any) {
        const st = lfStates.get(body);
        if (!st || e.key !== "Escape" || !WV_LF_FILTERS_UI) return;
        if (wvLfChipsActive(st.chips)) {
            e.preventDefault();
            e.stopPropagation();
            st.chips = wvLfChipsNone();
            this._wvLfRedraw(body);
            this._wvLfFocusLine(body, "f");
            return;
        }
        this._wvLfToggle(body, "f", false);
    }

    /** Row `n` of `body`'s list (the rows the section marks `data-wv-lf-row`). */
    _wvLfRowAt(body: any, n: number): any {
        try { return body.querySelectorAll("[data-wv-lf-row]")[n] || null; } catch (e) { return null; }
    }

    /** Up and Down between a list's rows (from the field's Down), Up from the
     *  first back to the field -- else to the chips, when only their line is
     *  open -- Enter as a click on the row. A section calls it for each list
     *  element it builds. */
    _wvLfListKeys(body: any, list: any) {
        try {
            wvRowStopWire(list);
            list.addEventListener("keydown", (e: any) => {
                try {
                    const row = e.target && e.target.closest ? e.target.closest("[data-wv-lf-row]") : null;
                    if (!row || e.target !== row) return;
                    wvRowsReach(list, e);
                    // A multi-selectable list (the LIBRARY's References / Cited by, refs-multi.ts): its
                    // keys first -- the items list's Up / Down / Shift / Ctrl / Space / Ctrl+A / Enter.
                    if (list.getAttribute("aria-multiselectable") === "true") {
                        const lp = wvLivePlugin() as unknown as { _wvRmKey?(ev: KeyboardEvent, r: Element, l: Element): boolean } | null;
                        if (lp && typeof lp._wvRmKey === "function" && lp._wvRmKey(e, row, list)) return;
                    }
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                        const rows = Array.from(body.querySelectorAll("[data-wv-lf-row]")) as any[];
                        const k = rows.indexOf(row) + (e.key === "ArrowDown" ? 1 : -1);
                        e.preventDefault();
                        e.stopPropagation();
                        if (k < 0) {
                            const lp: any = wvLivePlugin();
                            const st = lfStates.get(body);
                            if (lp && st) lp._wvLfFocusLine(body, st.openQ || !st.openF ? "q" : "f");
                            return;
                        }
                        const next = rows[k];
                        if (next) { next.setAttribute("tabindex", "-1"); wvFocusRow(next); }
                        return;
                    }
                    // A paper's row (References, Citing Papers): Enter opens the paper, as its
                    // double-click and as Enter in every list of papers (citehead140 part 2); the
                    // library's pane selects it too (refs.ts). Space is its click: the place in the
                    // PDF in the reader's pane, the selection in the library's.
                    const paper = row.classList.contains("wv-refs-sec-row");
                    if (e.key === "Enter" || (e.key === " " && paper)) {
                        e.preventDefault();
                        e.stopPropagation();
                        const t = row.querySelector(".wv-cb-text, .wv-refs-sec-text") || row;
                        const [type, detail] = paper && e.key === "Enter" ? ["dblclick", 2] as const : ["click", 1] as const;
                        t.dispatchEvent(new (winOf(row)).MouseEvent(type, { bubbles: true, cancelable: true, button: 0, detail }));
                    }
                } catch (er) {}
            });
        } catch (e) {}
    }

    /** A chip pressed: on, or off again. The types are alternatives; In library and
     *  Not in library exclude each other. */
    _wvLfChip(body: any, id: string) {
        const st = lfStates.get(body);
        if (!st || !WV_LF_FILTERS_UI) return;
        const c: WvLfChipsOn = { types: st.chips.types.slice(), since: st.chips.since, pdf: st.chips.pdf, lib: st.chips.lib };
        const [kind, val] = [id.split(":")[0], id.slice(id.indexOf(":") + 1)];
        if (kind === "type") { const k = c.types.indexOf(val); if (k >= 0) c.types.splice(k, 1); else c.types.push(val); }
        else if (kind === "since") { const y = Number(val) || 0; c.since = c.since === y ? 0 : y; }
        else if (kind === "pdf") c.pdf = !c.pdf;
        else if (kind === "lib") c.lib = c.lib === val ? "" : (val as "in" | "out");
        st.chips = c;
        this._wvLfRedraw(body);
    }

    /** The sort menu under the header's dropdown chip, as the reader's annotation
     *  sort menu (reader-panels.ts _wvShowAnnSortMenu): a "Sort by" heading, then
     *  the fields the list offers, a tick on the current one (a checkbox entry:
     *  the platform's tick, the reader's ✓), "(default)" on the list's own (the
     *  sessions sort menu's acceltext slot, sessions.ts). A pick is remembered for
     *  every section of the kind; switching field takes that field's direction,
     *  re-picking the current one keeps it (the reader's rule, _wvAnnSetSort).
     *  The menu itself is the platform's: keyboard and focus as every XUL menu. */
    _wvLfSortMenu(body: any, anchor: any) {
        const P: any = this;
        try {
            const st = lfStates.get(body);
            const list = st && st.list;
            if (!list) return;
            const doc = anchor.ownerDocument;
            const old = doc.getElementById(MENU_ID);
            if (old) { try { old.hidePopup(); } catch (e) {} old.remove(); }
            const cur = this._wvLfSortOf(list);
            const nat = this._wvLfFirstOf(list);
            const pop = doc.createXULElement("menupopup");
            pop.id = MENU_ID;
            pop.setAttribute("data-wv-tag", P._wvWireTag());
            wvMenuItem(doc, { l10n: { id: "weavero-lf-sort-heading" }, disabled: true, cls: "wv-lf-sort-heading" }, pop);
            for (const f of list.sorts) {
                if (WV_LF_FIELDS.indexOf(f) < 0) continue;
                // With a tooltip its label is given as text: Fluent takes off a tooltip that its message does not have.
                const off = f === "total" && !wvNetOn("openalex");
                const notes = f === "relevance" ? this._wvLfRelNotes(list, st.rel) : off ? [wvStr("weavero-conn-total-off", null, null)] : f === "total" ? wvLfTotNotes(P, list, st.now) : [];
                const mi = wvMenuItem(doc, {
                    ...(notes.length ? { label: wvStr("weavero-lf-sort", { field: f }, "label") } : { l10n: { id: "weavero-lf-sort", args: { field: f } } }),
                    attrs: { type: "checkbox", autocheck: "false", "data-wv-lf-field": f }, disabled: off,
                    onCommand: () => {
                        const lp: any = wvLivePlugin();
                        if (lp) lp._wvLfSortPick(body, list.kind, { field: f, dir: f === cur.field ? cur.dir : WV_LF_FIELD_DIR[f] });
                    },
                }, pop);
                if (notes.length) mi.setAttribute("tooltiptext", notes.join("\n"));
                wvSetBoolAttr(mi, "checked", f === cur.field);
                if (f === nat.field) mi.setAttribute("acceltext", wvStr("weavero-menu-default-hint", null, null));
            }
            wvPopupHost(doc).appendChild(pop);
            // The chip's tooltip set aside while its menu is open (src-ts.md: a
            // dropdown Weavero opens itself keeps its anchor's title off it).
            anchor.removeAttribute("title");
            anchor.setAttribute("data-wv-lf-menu", "true");
            anchor.setAttribute("aria-expanded", "true");
            pop.addEventListener("popuphidden", (e: any) => {
                if (e.target !== pop) return;
                try {
                    anchor.removeAttribute("data-wv-lf-menu");
                    anchor.setAttribute("aria-expanded", "false");
                    // The field chosen now, not the one the menu opened on: the list can be drawn in
                    // its new order before the menu is gone (Zotero 10 on a Mac, 2026-12-24).
                    anchor.setAttribute("title", dropTips.get(anchor) || sortTip(anchor.getAttribute("data-wv-lf-field") || cur.field));
                } catch (er) {}
                try { pop.remove(); } catch (er) {}
            });
            pop.openPopup(anchor, "after_start", 0, 2, false, false);
        } catch (e) { Zotero.debug("[Weavero] list sort menu err: " + e); }
    }

    /** The direction chip: `body`'s list in the other direction, remembered for
     *  the kind. */
    _wvLfSortFlip(body: any) {
        try {
            const st = lfStates.get(body);
            const list = st && st.list;
            if (!list) return;
            const cur = this._wvLfSortOf(list);
            if (!wvLfFieldHasDir(cur.field)) return;
            this._wvLfSortPick(body, list.kind, { field: cur.field, dir: cur.dir === "asc" ? "desc" : "asc" });
        } catch (e) { Zotero.debug("[Weavero] list sort flip err: " + e); }
    }

    /** A sort the user chose in `body`'s header: remembered for the kind, every
     *  section of it drawn again; a folded section unfolds to show it (as the
     *  magnifier's line does). */
    _wvLfSortPick(body: any, kind: string, spec: WvLfOrderSpec) {
        try {
            const sec = body && body.closest ? body.closest("collapsible-section") : null;
            if (sec && sec.open === false) sec.open = true;
        } catch (e) {}
        // OpenAlex may be asked for the paper in front, this once.
        const st = lfStates.get(body), tot = st && st.list && st.list.tot;
        if (st && tot && spec.field === "total") wvLtPress(this as unknown as WvWtHost, st.item, tot);
        this._wvLfSetSort(kind, spec);
    }

    /** Sort `kind`'s lists by `sort` from now on (a spec, "year:asc", or an older
     *  one-word order; `dir` turns a field with a direction), written in the
     *  stored form of lfsort.1 (wvLfSortStr), and draw them again. */
    _wvLfSetSort(kind: string, sort: WvLfSortLike, dir?: WvLfDir) {
        try {
            const spec = wvLfSortParse(sort);
            if (!spec) return;
            if (dir && wvLfFieldHasDir(spec.field)) spec.dir = dir;
            Zotero.Prefs.set("weavero.listSort." + kind, wvLfSortStr(spec));
            for (const body of Array.from(lfBodies)) {
                if (!body.isConnected) { lfBodies.delete(body); continue; }
                const st = lfStates.get(body);
                if (!st || st.kind !== kind) continue;
                if (st.rel && spec.field === "relevance") st.rel.failed = false;
                this._wvLfRedraw(body);
            }
        } catch (e) { Zotero.debug("[Weavero] list filter sort err: " + e); }
    }

    // ---- facets ---------------------------------------------------------------------

    /** The facet of library item `id` (a row's best copy): the References
     *  index's record (title, first author, year, PDF) -- what a row has even when
     *  the item is not loaded -- and, when Zotero holds the item, its type, every
     *  creator, its publication, its date added. `order`: its place in the list;
     *  `text`: the row's own text (a reference's entry); `year`: a year to use
     *  when the item has none. */
    _wvLfItemFacet(id: number, order: number, text: string, year: number): WvLfRow {
        const P: any = this;
        const rec: any = P._wvRefsIx ? P._wvRefsIx.items.get(id) : null;
        let title = rec ? String(rec.title || "") : "", first = rec ? String(rec.first || "") : "";
        let y = rec ? Number(rec.year) || 0 : 0;
        let type = "", creators = "", pub = "", added = 0;
        const pdf = !!(rec && rec.pdf);
        try {
            const it = Zotero.Items.get(id);
            if (it && !it.deleted) {
                try { type = String(Zotero.ItemTypes.getName(it.itemTypeID) || ""); } catch (e) {}
                try { if (!title) title = String(it.getDisplayTitle() || ""); } catch (e) {}
                try {
                    const cs: any[] = it.getCreators() || [];
                    creators = cs.map((c: any) => (c.firstName ? c.firstName + " " : "") + (c.lastName || "")).join("; ");
                    if (!first && cs.length) first = String(cs[0].lastName || "");
                } catch (e) {}
                for (const f of ["publicationTitle", "journalAbbreviation", "bookTitle", "proceedingsTitle", "university", "publisher"]) {
                    try { const v = it.getField(f); if (v) pub += " " + v; } catch (e) {}
                }
                try { if (!y) { const m = String(it.getField("date", true, true) || "").match(/\d{4}/); y = m ? Number(m[0]) : 0; } } catch (e) {}
                try { const d = Zotero.Date.sqlToDate(it.dateAdded, true); added = d ? d.getTime() : 0; } catch (e) {}
            }
        } catch (e) {}
        if (!y) y = year || 0;
        return {
            hay: wvLfFold([title, creators || first, y ? String(y) : "", pub, text || "", wvLfTypeLabel(type)].join("\n")),
            year: y, type, pdf, lib: true, added, cites: this._wvLfCitesOf(id), order,
            title: wvLfSortKey(title), first: wvLfSortKey(first),
        };
    }

    /** How many of your papers cite item `id` (any copy): the Cited by index's
     *  citing PDFs, a paper's several PDFs counted once. 0 without the index. */
    _wvLfCitesOf(id: number): number {
        const P: any = this;
        try {
            const ix = P._wvCbIx;
            const atts: number[] | undefined = ix && ix.rev.get(id);
            if (!atts || !atts.length) return 0;
            if (atts.length === 1) return 1;
            const papers = new Set<number>();
            for (const a of atts) { const r = ix.recs.get(a); papers.add(r && r.p ? r.p : a); }
            return papers.size;
        } catch (e) { return 0; }
    }

    /** Can the lists be sorted by how often they are cited (the Cited by index there)? */
    _wvLfCitesOn(): boolean {
        try { return !!(this as any)._wvCbOn() && !!(this as any)._wvCbIx; } catch (e) { return false; }
    }

    /** Every list's facets forgotten (the suite: a cold computation again). */
    _wvLfFacetsDrop() {
        lfFacets = new WeakMap();
    }

    /** destroy(): the lines, the header's sort chips, the sheet and the menu in
     *  every window, the state. */
    _wvLfDestroy() {
        lfFacets = new WeakMap(); wvLtDrop();
        wvShDispose();
        for (const body of Array.from(lfBodies)) {
            wvLsRemove(body);
            const st = lfStates.get(body);
            if (st) { if (st.run) st.run.stop = true; this._wvLfRelStop(st); wvClearTimeout(st.debT); }
            try { const bar = body.querySelector(":scope > .wv-lf-bar"); if (bar) bar.remove(); } catch (e) {}
            try {
                const sec = body.closest ? body.closest("collapsible-section") : null;
                const box = sec && sec.querySelector(":scope > .head > ." + WV_LF_SORTBOX);
                if (box) box.remove();
            } catch (e) {}
        }
        lfBodies.clear();
        typeLabels.clear();
        try {
            const en = Services.wm.getEnumerator(null);
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                try { wvRemoveStyle(w.document, STYLE_ID); } catch (e) {}
                try { const m = w.document && w.document.getElementById(MENU_ID); if (m) m.remove(); } catch (e) {}
                try { for (const b of Array.from(w.document.querySelectorAll("." + WV_LF_SORTBOX)) as any[]) b.remove(); } catch (e) {}
            }
        } catch (e) {}
        try { for (const w of wvMainWins()) { const m = w.document.getElementById(MENU_ID); if (m) m.remove(); } } catch (e) {}
        (this as any)._wvLfStat = null;
    }
}

const _lfDescriptors = Object.getOwnPropertyDescriptors(_ListFilterMixin.prototype);
delete (_lfDescriptors as any).constructor;
export const listFilterMethods = _lfDescriptors;
