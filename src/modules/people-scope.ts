// The choice of papers of a researcher's page (scope140; MJT 2026-12-22 15:46, 16:01 "the filters should be designed in a
// Weavero way"): at the end of the upper right column's tab row, the parts of one total as Weavero's count chips (the
// References' header, refs.ts _wvRefsSecChips) with words -- All, In Your Libraries (the green dot), Only on
// OpenAlex (the grey ring).
//
//   - One state: a chip sets the Library criterion of the Publications funnel (people.ts WorksView `kind`), so the
//     funnel's tiles, its dot and the list's "Library is ..." chip say the same, and a finer choice made there (the green
//     mark alone) shows here as part of its chip. The gestures: a click shows that part alone, Alt+click hides it, the
//     same again or All clears; Ctrl+click adds, as on the overview's other parts (people-wfilter.ts).
//   - One mark a part (pplook141; MJT 2026-12-23 21:29: "Same name with 2 different colors and shape. Why?"): the green
//     dot and the grey ring, whose colours are the chart's (people-pane.ts); the green and the blue of the list's rows
//     only while the funnel shows one of them alone. The chips are the chart's legend, the share you have beside your part.
//   - The item types beside them (typescope141; MJT 2026-12-23 11:43: "I want to be able to filter only the journal
//     articles"): the funnel's Type, its icons with their counts, the most frequent first, as many as the row
//     holds; the last button, "+N", has the rest in a menu under itself (typeplus142; MJT 2026-12-25 18:16, on a "+5" that
//     opened the funnel far from it: "looks broken"), with the buttons' gestures. A page of one type has none. Each count is all there are of it, whatever is chosen (until
//     2026-12-27 it was what a click gave, and changed at each press; MJT that day: "I find it confusing to have a filter with
//     label and size changing after clicking on it"); how many are shown, or that none would be, its tooltip and its
//     accessible name say; All clears both.
//   - One count: the overview counts the rows of the Publications list (lib/people-scope.ts), which hand it their papers
//     each time they are read; a bar, a co-author, a journal or a collection filters the list down to its own number.
//   - A page whose researcher was never looked up has no such rows: the block counts the items of your libraries found by
//     the name, as the side pane does, and there is nothing to choose.
//
// Mixed onto WeaveroPlugin.prototype after people-wfilter.ts (index.ts).

import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvTypeIconNamed } from "../lib/filter-tile";
import { WV_FUNNEL_ARROW_URL } from "../lib/funnel";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvMenuItem } from "../lib/menu";
import { wvStr } from "../lib/l10n";
import { WvPpRecord, wvPpIds, wvPpNameForms, wvPpSplitName } from "../lib/people-record";
import { WvPpWork, wvPpWorkAuthors, wvPpWorkAuthorsAll } from "../lib/people-sources";
import { WvPwCaps, WvPwSummary } from "../lib/people-works";
import { WvScKinds, WvScModel, WvScPaper, WvScPart, WvScPick, WV_SC_FROM, WV_SC_KINDS, WV_SC_PARTS, wvScAll, wvScAuthorsSteps, wvScChip, wvScCounts, wvScFrom, wvScModelSteps, wvScPass, wvScPercent, wvScPress, wvScShare, wvScSigSteps, wvScSummary, wvScTypePass, wvScTypes, wvScTypesShown } from "../lib/people-scope";
import type { WvPpCut } from "../lib/people-rest";
import { wvStepClock } from "../lib/ref-citedby";
import type { WvCbSteps } from "../lib/ref-citedby";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvPpCutSay } from "./people-rest";
import { wvMenuUndoMacFade, wvRefsDrawMark } from "./refs";

interface ScItem { libraryID: number; itemTypeID: number; getCreators(): Array<{ lastName?: string; firstName?: string; creatorTypeID: number }>; getCollections(): number[] }
declare const Zotero: {
    debug(s: string): void;
    Items: { get(id: number): ScItem | false };
    Collections: { get(id: number): { name?: string } | false };
    Libraries: { userLibraryID: number };
    ItemTypes: { getLocalizedString(type: string): string; getImageSrc(type: string): string };
    locale?: string;
    CreatorTypes: { getID(name: string): number | false; getPrimaryIDForType(type: number): number | false };
};

/** Where the papers come from, a line for each part that has some: they add up to the total. */
export function wvScFromSay(from: Readonly<Record<string, number>>): string[] {
    return WV_SC_FROM.filter((part) => from[part]).map((part) => wvStr("weavero-people-scope-sum", { part, count: from[part] }, null));
}

/** A collection's name, "" when it is not loaded. */
export function wvPwCollName(id: number): string {
    try { const c = Zotero.Collections.get(id); return c ? String(c.name || "") : ""; } catch (e) { return ""; }
}

/** A row of the Publications list (people.ts WvPpWorkRow), as this file reads it; `co` and `coKeys` are what it writes:
 *  the co-authors the overview counts the paper under, and all of those it counts. */
export interface WvScRow { w: WvPpWork; ids: number[] | null; kind: string; type: string; venue: string; co?: Set<string>; coKeys?: Set<string>; epmc?: { own?: boolean } }

interface ScHost {
    _wvPeopleViewOf(win: Window): { wk?: { inc: Record<string, string[]>; exc: Record<string, string[]> } } | null;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeopleWfPick(win: Window, key: string, values: string[], e: MouseEvent | KeyboardEvent | null): void;
    _wvPeopleWfClear(win: Window, ...keys: string[]): void;
    _wvPeopleIpMenuBtn(win: Window, mb: HTMLElement, id: string, fill: (pop: Element) => void): void;
    _wvWireTag(): string;
    _wvPeopleAllSync(): WvPpRecord[];
    _wvPeoplePaneWorksReady(rec: WvPpRecord): Promise<void>;
    _wvPeoplePaneWorksRedraw(win: Window, lib: HTMLElement, id: string): void;
    _wvPeopleUtabTip(head: HTMLElement, words: string): void;
    _wvPpMapSync(win: Window): void;
}
type ScLive = ScHost & _PeopleScopeMixin;
const live = (): ScLive | null => wvLivePlugin() as ScLive | null;

/** What each main window's page counts: the researcher, the papers (null: never looked up), how many of them a cache of
 *  before scope140 holds with their first three authors only (their types), how far OpenAlex's list was read when it lacks some (lib/people-rest.ts);
 *  `epmc`: the types of the papers in no library that come from Europe PMC alone, not from OpenAlex (srcmore140);
 *  `sig`: the papers in short, to tell a new reading that changed nothing; `titles`: theirs, in the model's order (people-map.ts). */
interface ScState { rec: string; model: WvScModel | null; short: string[]; cut: WvPpCut | null; epmc: string[]; sig: string; titles: string[] }
const states = new WeakMap<Window, ScState>();
/** One item type as its button and its row in the menu of "+N" say it. */
interface ScType { type: string; name: string; n: string; none: boolean; state: "in" | "out" | ""; said: string[]; tip: string[] }
/** The "+N" of the item types: every type of the page, how many have a button of their own, its tooltip. */
type ScMore = HTMLElement & { _wvTypes?: ScType[]; _wvShown?: number; _wvTip?: string };
/** Each window's "+N": ONE element, put into each drawing of the chips. They are drawn again at every choice, and its menu
 *  stays open meanwhile: it is still that menu's button (its press closes it, its state, its tooltip). */
const moreOf = new WeakMap<Window, ScMore>();
const MENU_TYPES = "wv-pp-types-menu", TYPE_ROW = "data-wv-pp-ptyperow";
/** What each drawn overview was drawn from: the papers and the choice. */
const drawnFrom = new WeakMap<Element, string>();

export const WV_PP_SCOPE_CSS = `
.wv-pp-scope.wv-scope-counts { margin-inline-start: 0; font-size: 0.95em; }
.wv-pp-scope .wv-scope-count { gap: 4px; padding: 1px 6px; }
.wv-pp-scope .wv-scope-count[data-wv-pp-none] { opacity: 0.5; }
/* "All" is a state too, and no filter: a pressed button's neutral fill, the accent kept for the parts that filter. */
.wv-pp-scope .wv-scope-count[data-wv-pp-part="all"][aria-pressed="true"] { color: var(--fill-primary); background: var(--fill-quarternary, rgba(127,127,127,.2)); border-color: var(--fill-tertiary, rgba(127,127,127,.45)); }
.wv-pp-scmark { display: inline-flex; align-items: center; justify-content: center; width: 10px; height: 14px; }
.wv-pp-scmark > svg { width: 10px; height: 10px; }
.wv-pp-scmark[data-off] { opacity: 0.25; }
.wv-pp-scope .wv-scope-count-n { font-variant-numeric: tabular-nums; }
/* The item types after them, past a thin line. A name beside the icon only where the icon does not say it. */
.wv-pp-scope > .wv-pp-sctypes { margin-inline-start: 5px; position: relative; }
.wv-pp-scope > .wv-pp-sctypes::before { content: ""; position: absolute; inset-block: 2px; inset-inline-start: -5px; width: 1px; background: var(--color-panedivider, rgba(127,127,127,.45)); }
/* "+N" opens a menu: a menu button's arrow (Zotero's dropmarker drawing, lib/funnel.ts), its open state a toolbar button's. */
.wv-pp-scarrow { width: 8px; height: 8px; margin-inline-start: -1px; background: url("${WV_FUNNEL_ARROW_URL}") center / 8px no-repeat; -moz-context-properties: fill, fill-opacity; fill: currentColor; }
.wv-pp-sctypes > .wv-scope-count[data-wv-pp-ptype="+"][aria-expanded="true"] { background: var(--fill-quarternary, rgba(127,127,127,.25)); }
/* In its menu: ticked when shown alone, struck out when hidden (the buttons' red slash). A menu entry has one place at its
   start, and its icon takes the tick's (menu.css, Zotero 10 and 11): the tick has a column of its own before it.
   Zotero's drawing: Gecko's menu-check.svg is only in the Windows build. */
#${MENU_TYPES} > menuitem::after { content: ""; order: -1; flex: none; width: 16px; height: 16px; margin-inline-end: 4px; }
#${MENU_TYPES} > menuitem[checked]::after { background: url("chrome://zotero/skin/20/universal/checkmark.svg") center / 13px no-repeat; -moz-context-properties: fill; fill: currentColor; }
#${MENU_TYPES} > menuitem[data-wv-pp-fstate="out"] > :is(label, .menu-text, .menu-iconic-text) { text-decoration: line-through rgba(220,72,72,.85) 2px; }
#${MENU_TYPES} > menuitem[data-wv-pp-none] { opacity: 0.6; }
@media (forced-colors) { .wv-pp-scope > .wv-pp-sctypes::before { background: CanvasText; } }
/* A part shown with one of its marks only (chosen in the funnel), or "+N" with a type chosen in its menu: the outline, not the fill. */
.wv-pp-scope .wv-scope-count[data-wv-pp-some] { color: var(--fill-primary); border-color: rgba(94,106,210,0.95); }
:root.wv-ui-dark .wv-pp-scope .wv-scope-count[data-wv-pp-some] { border-color: rgba(150,162,255,1); }
.wv-pp-uhead:is([data-wv-pp-scw="marks"], [data-wv-pp-scw="tight"], [data-wv-pp-scw="line"]) .wv-pp-scword { display: none; }
/* Sources disagree gives its name before the chips change line, as it does in a narrow column (people-ptabs.ts). */
.wv-pp-uhead[data-wv-pp-scw="tight"]:is(.wv-pp-upane[data-wv-pp-utab="overview"] > *, [data-wv-pp-scfit]) .wv-pp-ptab[data-wv-pp-ptabof="disagree"] { flex-shrink: 0; }
.wv-pp-uhead[data-wv-pp-scw="tight"]:is(.wv-pp-upane[data-wv-pp-utab="overview"] > *, [data-wv-pp-scfit]) .wv-pp-ptab[data-wv-pp-ptabof="disagree"] > .wv-pp-ptablab { display: none; }
/* "All" has no mark: its word stays. */
.wv-pp-uhead .wv-scope-count[data-wv-pp-part="all"] > .wv-pp-scword { display: inline; }
/* No room beside the tabs: a line of its own over them, the tabs staying on their content. */
.wv-pp-uhead[data-wv-pp-scw="line"] { flex-wrap: wrap; row-gap: 4px; }
.wv-pp-uhead[data-wv-pp-scw="line"] > .wv-pp-uend { order: -1; flex-basis: 100%; justify-content: flex-start; }
/* While the row is measured (_wvPeopleScopeFit), on any tab: as it is on the Overview. */
.wv-pp-upane[data-wv-pp-utab] > .wv-pp-uhead[data-wv-pp-scfit] > .wv-pp-uend { display: flex; }
/* The share of all the papers that you have, after its number where the row has the room (_wvPeopleScopeFit). */
.wv-pp-scope .wv-pp-wkpct { font-variant-numeric: tabular-nums; white-space: nowrap; }
.wv-pp-scope .wv-pp-wkpct::before { content: "·"; margin-inline-end: 4px; }
.wv-pp-wkheadrow { display: flex; align-items: baseline; gap: 4px 0; flex-wrap: wrap; }
.wv-pp-wkheadrow > .wv-pp-wkheadclip { flex: 0 1 auto; min-width: 0; }
/* The legend beside the line where both fit, else under it: where the papers come from is never what gives way (MJT
   2026-12-25 18:21, "I still don't know where the 1434 publications are from?"). */
.wv-pp-wklegend { display: inline-flex; gap: 12px; margin-inline-start: auto; padding-inline-start: 16px; font-size: 0.92em; color: var(--fill-secondary, GrayText); white-space: nowrap; }
.wv-pp-wklegend > span { display: inline-flex; align-items: center; gap: 5px; }
/* The years OpenAlex's list was not read for, or not whole (lib/people-rest.ts): hatched, not empty. */
.wv-pp-wklegend > span[data-wv-pp-part="unread"]::before { content: ""; width: 9px; height: 9px; border-radius: 2px; background: repeating-linear-gradient(-45deg, var(--fill-secondary, GrayText) 0 1px, transparent 1px 3px); box-shadow: inset 0 0 0 1px var(--fill-tertiary, rgba(127,127,127,.45)); }
.wv-pp-wkunread { fill: none; stroke: var(--fill-tertiary, rgba(127,127,127,.45)); stroke-width: 1; }
.wv-pp-wkread { font-weight: normal; color: var(--fill-secondary, GrayText); }
.wv-pp-stats > .wv-pp-stat-career { display: none; align-self: center; font-size: 0.9em; color: var(--fill-secondary, GrayText); }
.wv-pp-main[data-wv-pp-scoped] .wv-pp-stats > .wv-pp-stat-career { display: inline; }
@media (forced-colors) { .wv-pp-wkunread { stroke: GrayText; } .wv-pp-wklegend > span { forced-color-adjust: none; } }
`;

const kindsOf = (win: Window): WvScKinds => {
    const lp = live(), v = lp ? lp._wvPeopleViewOf(win) : null, wk = v && v.wk;
    const pick = (key: string): WvScPick => ({ inc: (wk && wk.inc && wk.inc[key]) || [], exc: (wk && wk.exc && wk.exc[key]) || [] });
    return { ...pick("kind"), types: pick("type") };
};

const pickSig = (p: WvScPick): string => p.inc.join("+") + "/" + p.exc.join("+");
const kindsSig = (cur: WvScKinds): string => "|" + pickSig(cur) + (cur.types ? "|" + pickSig(cur.types) : "");

/** An item type in the words Zotero gives it. */
const typeName = (type: string): string => {
    if (!type) return wvStr("weavero-people-filter-unknown", null, null);
    try { return String(Zotero.ItemTypes.getLocalizedString(type) || type); } catch (e) { return type; }
};

/** The papers of the list's rows as the overview counts them: OpenAlex's authors and those of the copies in your
 *  libraries; the copies' collections and libraries. In steps (lib/ref-citedby.ts). */
export function* wvScPapersSteps(rows: WvScRow[], selfIds: ReadonlySet<string>, oneOf: ReadonlyMap<string, string>): WvCbSteps<WvScPaper[]> {
    const clk = wvStepClock();
    let userLib = -1, author = -1;
    try { userLib = Number(Zotero.Libraries.userLibraryID); author = Number(Zotero.CreatorTypes.getID("author")); } catch (e) {}
    const readRow = (r: WvScRow) => {
        const copies: Array<Array<{ last: string; first: string }>> = [], coll: number[] = [];
        let mine = false, groups = false;
        for (const id of r.ids || []) {
            try {
                const it = Zotero.Items.get(id);
                if (!it) continue;
                if (Number(it.libraryID) === userLib) mine = true; else groups = true;
                const main = Number(Zotero.CreatorTypes.getPrimaryIDForType(it.itemTypeID));
                copies.push((it.getCreators() || []).filter((c) => c.creatorTypeID === author || c.creatorTypeID === main)
                    .map((c) => ({ last: String(c.lastName || ""), first: String(c.firstName || "") })));
                coll.push(...(it.getCollections() || []).map(Number));
            }
            catch (e) {}
        }
        // A row of an item OpenAlex lacks has its authors from that item: read once.
        return { r, copies, coll, mine, groups, oa: /^W\d/.test(r.w.id) ? wvPpWorkAuthors(r.w) : [] };
    };
    const read: Array<ReturnType<typeof readRow>> = [];
    for (const r of rows) { read.push(readRow(r)); if (clk.over()) { yield; clk.resumed(); } }
    const authors = yield* wvScAuthorsSteps(read, selfIds, oneOf);
    return read.map((x, i) => ({ kind: x.r.kind, type: x.r.type || "", year: x.r.w.year || null, venue: x.r.venue, authors: authors[i], coll: x.coll, mine: x.mine, groups: x.groups, copies: x.copies.length,
        src: x.r.epmc && x.r.epmc.own ? "epmc" : /^W\d/.test(x.r.w.id) ? "oa" : "lib" }));
}

/** ... then their co-authors told apart, and the text that says whether another reading changed anything. */
function* modelSteps(rows: WvScRow[], selfIds: ReadonlySet<string>, oneOf: ReadonlyMap<string, string>, self: Array<{ last: string; first: string }>): WvCbSteps<{ model: WvScModel; sig: string }> {
    const model = yield* wvScModelSteps(yield* wvScPapersSteps(rows, selfIds, oneOf), self);
    return { model, sig: yield* wvScSigSteps(model) };
}

/** How long one turn of the reading holds the window at most, its last step (4 ms) aside. */
const TURN_MS = 8;
/** The readings under way: each main window's last. */
const turns = new WeakMap<Window, object>();

/** The next idle moment of `win`; soon in any case. */
const idle = (win: Window): Promise<void> => new Promise((res) => {
    let t = 0;
    const go = () => { wvClearTimeout(t); res(); };
    try { if (!win.closed && !win.document.hidden) { t = wvTimeout(go, 60); win.requestIdleCallback(go, { timeout: 50 }); return; } } catch (e) { Zotero.debug("[Weavero] people scope idle err: " + (e instanceof Error ? e.message : "")); }
    wvClearTimeout(t);
    t = wvTimeout(go, 0);
});

class _PeopleScopeMixin {
    /** The overview `lib` of researcher `id` is drawn from what the page counts now. */
    _wvPeopleScopeDrawn(win: Window, lib: HTMLElement, id: string) {
        const s = states.get(win);
        if (s && s.rec === id) drawnFrom.set(lib, s.sig + kindsSig(kindsOf(win))); else drawnFrom.delete(lib);
    }

    /** The rows just read for researcher `rec`'s Publications (null: never looked up) are what the page of main window
     *  `win` counts: their co-authors told apart, written on each row for the list's filter, and the overview drawn
     *  again. `cut`: OpenAlex's list was read in part. At once for most researchers; 3,700 papers take many idle moments of
     *  the window (coauthors150), and the page is drawn meanwhile. False: given up, `alive` saying that the page it was for
     *  is gone, or another reading begun for that window. */
    async _wvPeopleScopeSet(win: Window, rec: WvPpRecord, rows: WvScRow[] | null, cut: WvPpCut | null = null, alive: () => boolean = () => true): Promise<boolean> {
        const turn = {};
        turns.set(win, turn);
        let done: { model: WvScModel; sig: string } | null = null;
        if (rows) {
            const g = modelSteps(rows, new Set(wvPpIds(rec, "openalex").map(String)), this._wvPeopleScopeOneOf(), [{ last: rec.last, first: rec.first }, ...wvPpNameForms(rec).map(wvPpSplitName)]);
            for (;;) {
                const from = Date.now();
                let r = g.next();
                while (!r.done && Date.now() - from < TURN_MS) r = g.next();
                if (r.done) { done = r.value; break; }
                await idle(win);
                if (turns.get(win) !== turn || !alive()) return false;
            }
            for (let i = 0; i < rows.length; i++) { rows[i].co = done.model.co[i]; rows[i].coKeys = done.model.keys; }
        }
        const short = rows ? rows.filter((r) => r.kind === "web" && !wvPpWorkAuthorsAll(r.w)).map((r) => r.type || "") : [];
        const epmc = rows ? rows.filter((r) => r.kind === "web" && !!r.epmc && !!r.epmc.own).map((r) => r.type || "") : [];
        states.set(win, { rec: rec.id, model: done && done.model, short, cut, epmc, sig: done ? JSON.stringify([short, cut, epmc]) + done.sig : "", titles: rows ? rows.map((r) => r.w.title || "") : [] });
        return true;
    }

    /** The OpenAlex profiles that the tab knows as one person's: each of a researcher's under their first one's id. */
    _wvPeopleScopeOneOf(): Map<string, string> {
        const out = new Map<string, string>();
        for (const r of (this as unknown as ScHost)._wvPeopleAllSync()) {
            const ids = wvPpIds(r, "openalex");
            for (const id of ids.slice(1)) out.set(String(id), String(ids[0]));
        }
        return out;
    }

    /** What the page of `win` counts for researcher `id`: null when never looked up, undefined while not known yet. */
    _wvPeopleScopeOf(win: Window, id: string): WvScModel | null | undefined {
        const s = states.get(win);
        return s && s.rec === id ? s.model : undefined;
    }

    /** Its papers' titles, in their order there. */
    _wvPeopleScopeTitles(win: Window, id: string): readonly string[] { const s = states.get(win); return s && s.rec === id ? s.titles : []; }

    /** The overview's numbers for the papers chosen; null when the page does not count the list's rows. */
    _wvPeopleScopeSum(win: Window, id: string, caps?: WvPwCaps): WvPwSummary | null {
        const m = this._wvPeopleScopeOf(win, id);
        return m ? wvScSummary(m, kindsOf(win), caps, wvPwCollName) : null;
    }

    /** The parts in what is shown now: both only when some paper of each is. */
    _wvPeopleScopeParts(win: Window, id: string): WvScPart[] {
        const m = this._wvPeopleScopeOf(win, id);
        if (!m) return [];
        const cur = kindsOf(win), n = wvScCounts(m, cur);
        return WV_SC_PARTS.filter((p) => WV_SC_KINDS[p].some((k) => n[k] && wvScPass(cur, k)));
    }

    /** The part of the papers that is in your libraries, whatever is chosen, for their chip; null when the page does not count the
     *  list's rows, or when no year of a list read in part is whole. */
    _wvPeopleScopeShare(win: Window, id: string): { n: number; of: number } | null {
        const s = states.get(win), share = s && s.rec === id && s.model ? wvScShare(s.model.papers, s.cut ? s.cut.from : 0) : null;
        return share && share.of ? share : null;
    }

    /** How far OpenAlex's list was read, null when it is whole; `shown`: null too when only the papers of your libraries
     *  are, which it says nothing of. */
    _wvPeopleScopeCut(win: Window, id: string, shown = false): WvPpCut | null {
        const s = states.get(win);
        return s && s.rec === id && s.model && (!shown || wvScPass(kindsOf(win), "web")) ? s.cut : null;
    }

    /** How many papers count with their first three authors only (a cache of before scope140). */
    _wvPeopleScopeShort(win: Window, id: string): number {
        const s = states.get(win);
        const cur = kindsOf(win);
        return s && s.rec === id ? s.short.filter((t) => wvScTypePass(cur, t)).length : 0;
    }

    /** The page of `win` as the choice and the papers are now: the overview drawn again when they changed, the chips, the
     *  whole-career figures' word. Called by each draw of the list (people.ts _wvPeopleWorksTools), and by each draw of
     *  the page (`first`), so that the chips never go while the list is read again. */
    _wvPeopleScopeSync(win: Window, first = false) {
        try {
            const P = this as unknown as ScLive;
            const s = states.get(win), root = P._wvPeopleRootOf(win);
            const main = root ? root.querySelector<HTMLElement>(".wv-pp-main[data-wv-pp-record]") : null;
            if (!s || !main || main.getAttribute("data-wv-pp-record") !== s.rec) return;
            const cur = kindsOf(win);
            if (s.model && !wvScAll(cur)) main.setAttribute("data-wv-pp-scoped", "true"); else main.removeAttribute("data-wv-pp-scoped");
            // The page just drawn: its overview already has these numbers, the list is read after.
            if (first) { if (s.model) this._wvPeopleScopeChips(win, main, s, cur); return; }
            const lib = main.querySelector<HTMLElement>(".wv-pp-upane [data-wv-pp-libitems]");
            if (lib && drawnFrom.get(lib) !== s.sig + kindsSig(cur)) P._wvPeoplePaneWorksRedraw(win, lib, s.rec);
            this._wvPeopleScopeChips(win, main, s, cur);
            P._wvPpMapSync(win);
        }
        catch (e) { Zotero.debug("[Weavero] people scope err: " + (e instanceof Error ? e.message : "")); }
    }

    /** The chips at the end of the tab row of the page `main`, drawn again at each change, the keyboard staying on its.
     *  Whatever is pressed, a chip keeps its word, its number, its width and its place (MJT 2026-12-27: "I find it confusing to
     *  have a filter with label and size changing after clicking on it"): what is chosen is its look; how many are shown, the
     *  overview's head says, and its tooltip. */
    _wvPeopleScopeChips(win: Window, main: HTMLElement, s: ScState, cur: WvScKinds) {
        const doc = win.document;
        const end = main.querySelector<HTMLElement>(".wv-pp-upane > .wv-pp-uhead > .wv-pp-uend");
        if (!end) return;
        const old = end.querySelector<HTMLElement>(":scope > .wv-pp-scope"), KEYS = ["data-wv-pp-part", "data-wv-pp-ptype"];
        const act = doc.activeElement, held = old && act && old.contains(act) ? act : null;
        const had = held && KEYS.map((k) => ({ k, v: held.getAttribute(k) })).find((x) => x.v !== null);
        if (old) old.remove();
        const head = end.parentElement as HTMLElement;
        (this as unknown as ScLive)._wvPeopleUtabTip(head, wvStr(s.model ? "weavero-people-scope-how" : "weavero-people-pane-lib-title", null, null));
        // Nothing to choose from: never looked up, or a list with no paper.
        if (!s.model || !s.model.papers.length) { head.removeAttribute("data-wv-pp-scw"); this._wvPeopleScopeMenuClose(win); return; }
        const has = wvScCounts(s.model), counts = wvScCounts(s.model, cur), all = s.model.papers.length;
        const el = wvHtmlEl(doc, "span", "wv-scope-counts wv-pp-scope");
        el.setAttribute("role", "group");
        el.setAttribute("aria-label", wvStr("weavero-people-scope-group", null, null));
        const card = wvHtmlEl(doc, "span", "wv-scope-kinds wv-scope-or-group", undefined, el);
        // A chip of `box`: `key` (KEYS) and its value; its marks or icon drawn by `icons`, its word (`shown`: written, else
        // for the accessible name only), its number.
        const chip = (box: HTMLElement, key: string, value: string, icons: ((c: HTMLElement) => void) | null, word: string, shown: boolean, n: string, tip: string[], said: string[], pressed: string, fire: (e: MouseEvent | KeyboardEvent) => void): HTMLElement => {
            const c = wvHtmlEl(doc, "span", "wv-scope-count", undefined, box);
            c.setAttribute(key, value);
            if (icons) icons(c);
            if (shown) wvHtmlEl(doc, "span", key === KEYS[0] ? "wv-pp-scword" : "wv-pp-sctypename", word, c);
            wvHtmlEl(doc, "span", "wv-scope-count-n", n, c);
            c.setAttribute("role", "button");
            c.setAttribute("tabindex", "0");
            if (pressed) c.setAttribute("aria-pressed", pressed);
            c.setAttribute("aria-label", [word + " " + n, ...said].join(", "));
            c.setAttribute("title", tip.join("\n"));
            c.addEventListener("click", (e: MouseEvent) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); fire(e); });
            c.addEventListener("keydown", (e: KeyboardEvent) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault(); e.stopPropagation();
                fire(e);
            });
            return c;
        };
        const marked = (c: HTMLElement, state: string) => {
            if (state === "in") c.dataset.selected = "true";
            else if (state === "out") c.dataset.excluded = "true";
            else if (state === "some") c.setAttribute("data-wv-pp-some", "true");
        };
        const toggle = (state: string) => wvStr("weavero-scope-toggle-hint", { state: state === "in" ? "only" : state === "out" ? "hidden" : "off" }, null);
        const none = wvScAll(cur);
        // Of `count`, how many are shown, when not all; and that none is among the others chosen (`some`), so that a click gives nothing.
        const now = (shown: number, count: number, some: number): string[] => (shown === count ? [] : [wvStr("weavero-people-scope-now", { shown, count }, null), ...(some ? [] : [wvStr("weavero-people-scope-nothing", null, null)])]);
        const cutTip = s.cut ? wvPpCutSay(s.cut) : "";
        // Never "All" of a list read in part.
        const partWord = (part: "all" | WvScPart) => wvStr("weavero-people-scope-part", { part: part === "all" && s.cut ? "listed" : part }, null);
        const tipAll = [wvStr("weavero-people-scope-tip", { part: s.cut ? "listed" : "all", count: all }, null), wvStr("weavero-people-scope-how", null, null), ...wvScFromSay(wvScFrom(s.model.papers))];
        if (cutTip) tipAll.push(cutTip);
        if (!none) tipAll.push(wvStr("weavero-people-scope-all-hint", null, null));
        chip(card, KEYS[0], "all", null, partWord("all"), true, String(all), tipAll, [], none ? "true" : "false", () => { const lp = live(); if (lp) lp._wvPeopleWfClear(win, "kind", "type"); });
        for (const part of WV_SC_PARTS) {
            // `x`: of the types chosen; `whole`: all of them, the number it says.
            const x = wvScChip(part, cur, counts, has), whole = wvScChip(part, cur, has).n, n = String(whole) + (part === "oa" && s.cut ? "+" : "");
            // How much of it all you have (MJT 2026-12-22 19:02), when it is a part of it; the other part is the rest.
            const share = part === "lib" ? this._wvPeopleScopeShare(win, s.rec) : null;
            const pct = share && share.n && share.n < share.of ? wvScPercent(share.n, share.of, String(Zotero.locale || "en-US")) : "";
            const year = s.cut ? String(s.cut.from + 1) : "", of = share && { lib: share.n, count: share.of };
            const tipPct = pct && of ? [(year ? wvStr("weavero-people-scope-of-since", { ...of, year }, null) : wvStr("weavero-people-scope-of", of, null)) + " (" + pct + ")", ...(cutTip ? [cutTip] : [])] : [];
            // Where the papers you do not have come from.
            const own = part === "oa" ? s.epmc.length : 0;
            const from = part === "oa" && whole ? [wvStr("weavero-people-scope-from", { source: !own ? "oa" : own < whole ? "both" : "epmc", oa: whole - own, epmc: own }, null)] : [];
            const said = now(x.shown, whole, x.n);
            const c = chip(card, KEYS[0], part, (at) => {
                const kind = part === "lib" ? "pdf" : "web", ic = wvHtmlEl(doc, "span", "wv-pp-scmark", undefined, at);
                if (x.state === "out") ic.setAttribute("data-off", "true");
                wvRefsDrawMark(doc, ic, kind, { width: 10, height: 10 }, null);
            }, partWord(part), true, n, [wvStr("weavero-people-scope-tip", { part, count: whole }, null), ...said, ...from,
                ...tipPct, ...(part === "oa" && cutTip ? [cutTip] : []), toggle(x.state)], said,
            x.state === "in" ? "true" : x.state === "some" ? "mixed" : "false", (e) => {
                const lp = live();
                if (lp) lp._wvPeopleWfPick(win, "kind", wvScPress(part, kindsOf(win), x.state, e.altKey), e);
            });
            if (pct) {
                const say = year ? wvStr("weavero-people-scope-since", { percent: pct, year }, null) : pct;
                wvHtmlEl(doc, "span", "wv-pp-wkpct", say, c);
                c.setAttribute("aria-label", c.getAttribute("aria-label") + ", " + say);
            }
            marked(c, x.state);
            if (!x.n) c.setAttribute("data-wv-pp-none", "true");
        }
        const types = wvScTypes(s.model.papers, cur);
        if (types.length > 1) {
            const box = wvHtmlEl(doc, "span", "wv-scope-kinds wv-scope-or-group wv-pp-sctypes", undefined, el);
            box.setAttribute("role", "group");
            box.setAttribute("aria-label", wvStr("weavero-people-works-filter", { filter: "type" }, null));
            // Of a list read in part, at least so many, as the part of OpenAlex's.
            const least = s.cut ? "+" : "";
            const all: ScType[] = types.map((t) => {
                const name = typeName(t.type), said = now(wvScTypePass(cur, t.type) ? t.n : 0, t.all, t.n);
                return { type: t.type, name, n: t.all + least, none: !t.n, state: t.state, said, tip: [wvStr("weavero-people-filter-tile-tip", { value: name, count: t.all }, null), ...said, ...(least ? [cutTip] : []), toggle(t.state)] };
            });
            // Each a button; those the row has no room for are hidden by _wvPeopleScopeFit, and in the menu of "+N".
            for (const t of all) {
                const c = chip(box, KEYS[1], t.type, t.type ? (at) => {
                    wvHtmlEl(doc, "span", "icon icon-css icon-item-type wv-scope-count-type", undefined, at).setAttribute("data-item-type", t.type);
                } : null, t.name, !t.type || wvTypeIconNamed(t.type), t.n, t.tip, t.said,
                t.state === "in" ? "true" : "false", (e) => { const lp = live(); if (lp) lp._wvPeopleWfPick(win, "type", [t.type], e); });
                marked(c, t.state);
                if (t.none) c.setAttribute("data-wv-pp-none", "true");
            }
            const more = this._wvPeopleScopeMoreBtn(win);
            more._wvTypes = all;
            box.appendChild(more);
        }
        else this._wvPeopleScopeMenuClose(win);
        end.insertBefore(el, end.firstChild);
        this._wvPeopleScopePlace(win, head);
        const menu = doc.getElementById(MENU_TYPES);
        if (menu) this._wvPeopleScopeMenuRows(win, menu);
        if (had) {
            const c = (Array.from(el.querySelectorAll("[" + had.k + "]")) as HTMLElement[]).find((x) => x.getAttribute(had.k) === had.v);
            // A type just folded: the button that holds it.
            const to: HTMLElement | null | undefined = c && c.hidden ? el.querySelector("[data-wv-pp-ptype='+']") : c;
            if (to) try { to.focus(); } catch (e) {}
        }
    }

    /** The "+N" of the page of `win` (moreOf): a menu button, the types without a button of their own in its menu. */
    _wvPeopleScopeMoreBtn(win: Window): ScMore {
        const made = moreOf.get(win);
        if (made) return made;
        const doc = win.document, b = wvHtmlEl(doc, "span", "wv-scope-count") as ScMore;
        b.setAttribute("data-wv-pp-ptype", "+");
        b.setAttribute("role", "button");
        b.setAttribute("tabindex", "0");
        b.setAttribute("aria-haspopup", "menu");
        wvHtmlEl(doc, "span", "wv-scope-count-n", undefined, b);
        wvHtmlEl(doc, "span", "wv-pp-scarrow", undefined, b).setAttribute("aria-hidden", "true");
        b.addEventListener("click", (e: MouseEvent) => e.stopPropagation());
        b.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault(); e.stopPropagation();
            b.click();
        });
        (this as unknown as ScLive)._wvPeopleIpMenuBtn(win, b, MENU_TYPES, (pop) => { const lp = live(); if (lp) lp._wvPeopleScopeMenuFill(win, pop); });
        moreOf.set(win, b);
        return b;
    }

    /** The menu of "+N", `pop`, about to open. It stays open while types are chosen in it. */
    _wvPeopleScopeMenuFill(win: Window, pop: Element) {
        const more = moreOf.get(win);
        if (!more) return;
        const doc = win.document, tag = (this as unknown as ScLive)._wvWireTag(), CMD = "peopleTypesCommand", ALT = "peopleTypesAlt";
        pop.setAttribute("aria-label", wvStr("weavero-people-scope-types", { all: more._wvShown ? "no" : "yes" }, null));
        more.removeAttribute("title");
        this._wvPeopleScopeMenuRows(win, pop);
        // Taken at the window: Zotero closes a menu on any command that reaches its document, whatever the entry's closemenu
        // says, and its macOS fade then takes the menu's pointer (refs.ts refsMenuMoreCommand).
        wvUnlisten(win, CMD);
        wvListen(win, CMD, "command", (e: Event) => {
            const at = e.target as Element | null, row = at && typeof at.closest === "function" ? at.closest("[" + TYPE_ROW + "]") : null;
            if (!row || row.parentNode !== pop) return;
            e.stopPropagation();
            e.preventDefault();
            wvMenuUndoMacFade(pop);
            win.setTimeout(() => wvMenuUndoMacFade(pop), 0);
            const lp = live();
            if (lp) lp._wvPeopleWfPick(win, "type", [row.getAttribute(TYPE_ROW) || ""], e as MouseEvent);
        }, true, tag);
        // Gecko closes an open menu when Alt goes down (nsXULPopupManager::KeyDown): Alt+click hides a type here too.
        wvUnlisten(win, ALT);
        wvListen(win, ALT, "keydown", (e: KeyboardEvent) => {
            if (e.key !== "Alt" || (pop as Element & { state?: string }).state !== "open") return;
            e.stopPropagation();
            e.preventDefault();
        }, true, tag);
        pop.addEventListener("popuphidden", (e: Event) => {
            if (e.target !== pop) return;
            if (more._wvTip) more.setAttribute("title", more._wvTip);
            // Not when a newer menu took this one's place.
            const now = doc.getElementById(MENU_TYPES);
            if (!now || now === pop) { wvUnlisten(win, CMD); wvUnlisten(win, ALT); }
        });
    }

    /** The rows of the menu of "+N", `pop`: the types without a button of their own, each its icon, name and number, ticked
     *  when shown alone. Again at each choice while it is open: a row stays where it is, even once its type has a button. */
    _wvPeopleScopeMenuRows(win: Window, pop: Element) {
        const more = moreOf.get(win), all = (more && more._wvTypes) || [], shown = (more && more._wvShown) || 0;
        const had = new Map(Array.from(pop.children, (c) => [c.getAttribute(TYPE_ROW), c] as const));
        let last: Element | null = null;
        all.forEach((t, i) => {
            let row = had.get(t.type) || null;
            had.delete(t.type);
            if (!row) {
                if (i < shown) return;
                let image = "";
                try { if (t.type) image = Zotero.ItemTypes.getImageSrc(t.type); } catch (e) { Zotero.debug("[Weavero] people types icon err: " + (e instanceof Error ? e.message : "")); }
                row = wvMenuItem(win.document, { label: t.name, ...(image ? { image } : {}), attrs: { type: "checkbox", autocheck: "false", closemenu: "none", [TYPE_ROW]: t.type } }, pop) as Element;
                pop.insertBefore(row, last ? last.nextSibling : pop.firstChild);
            }
            last = row;
            // Once in its place: a moved entry loses its number.
            row.setAttribute("acceltext", t.n);
            row.setAttribute("tooltiptext", t.tip.join("\n"));
            wvSetBoolAttr(row, "checked", t.state === "in");
            if (t.state) row.setAttribute("data-wv-pp-fstate", t.state); else row.removeAttribute("data-wv-pp-fstate");
            if (t.none) row.setAttribute("data-wv-pp-none", "true"); else row.removeAttribute("data-wv-pp-none");
        });
        for (const gone of had.values()) gone.remove();
    }

    /** The menu of "+N" closed: the page has no such types any more. */
    _wvPeopleScopeMenuClose(win: Window) {
        const pop = win.document.getElementById(MENU_TYPES) as (Element & { hidePopup?(): void }) | null;
        if (pop && pop.hidePopup) pop.hidePopup();
    }

    /** The first `k` item types of `box` each on its button, the others in the menu of "+N", which says them. */
    _wvPeopleScopeFold(box: HTMLElement, k: number) {
        const more: ScMore | null = box.querySelector("[data-wv-pp-ptype='+']"), all = (more && more._wvTypes) || [];
        if (!more) return;
        [...box.querySelectorAll<HTMLElement>("[data-wv-pp-ptype]")].forEach((c, i) => { if (c !== more) c.hidden = i >= k; });
        const rest = all.slice(k), n = more.querySelector(".wv-scope-count-n");
        more.hidden = !rest.length;
        if (n) n.textContent = "+" + rest.length;
        const what = wvStr("weavero-people-scope-types", { all: k ? "no" : "yes" }, null);
        more.setAttribute("aria-label", what + ": " + rest.length);
        more._wvShown = k;
        more._wvTip = [what, ...rest.map((r) => r.tip[0]), wvStr("weavero-people-scope-types-hint", null, null)].join("\n");
        // Its menu open: none over it.
        if (more.getAttribute("aria-expanded") !== "true") more.setAttribute("title", more._wvTip);
        if (rest.some((r) => !!r.state)) more.setAttribute("data-wv-pp-some", "true"); else more.removeAttribute("data-wv-pp-some");
    }

    /** The chips in the room the tab row has: with their words; without; with the third tab down to its
     *  drawing and its number; then on a line of their own. The item types give way first at each of these, one by one, down
     *  to "+N"; then as many as there is room for. Last, the share beside your part's number, where it still fits (its
     *  tooltip says it always).
     *  The same on the Notes and on Sources disagree, whose row has no chips: on a line of their own there, their line is kept
     *  over the tabs (people-ptabs.ts), and measured as hidden they would fit anywhere: the tabs came up by that line. */
    _wvPeopleScopeFit(win: Window) {
        const main = (this as unknown as ScLive)._wvPeopleRootOf(win);
        const head = main && main.querySelector<HTMLElement>(".wv-pp-upane > .wv-pp-uhead");
        const end = head && head.querySelector<HTMLElement>(":scope > .wv-pp-uend"), el = end && end.querySelector<HTMLElement>(":scope > .wv-pp-scope");
        if (!head || !end || !el) return;
        const box = el.querySelector<HTMLElement>(":scope > .wv-pp-sctypes");
        const max = box ? box.querySelectorAll("[data-wv-pp-ptype]").length - 1 : 0;
        head.setAttribute("data-wv-pp-scfit", "true");
        try { this._wvPeopleScopeFitIn(head, end, el, box, max); }
        finally { head.removeAttribute("data-wv-pp-scfit"); }
    }

    _wvPeopleScopeFitIn(head: HTMLElement, end: HTMLElement, el: HTMLElement, box: HTMLElement | null, max: number) {
        // The whole column folded away.
        if (!end.clientWidth) { if (box) this._wvPeopleScopeFold(box, max); return; }
        const pct = el.querySelector<HTMLElement>(".wv-pp-wkpct");
        const fits = (): boolean => {
            let need = el.getBoundingClientRect().width;
            for (let e = el.nextElementSibling; e; e = e.nextElementSibling) need += 8 + e.getBoundingClientRect().width;
            return need <= end.clientWidth;
        };
        if (pct) pct.hidden = true;
        for (const how of ["words", "marks", "tight", "line"]) {
            head.setAttribute("data-wv-pp-scw", how);
            const fold = (k: number) => { if (box) this._wvPeopleScopeFold(box, k); };
            const k = wvScTypesShown(max, (n) => { fold(n); return fits(); });
            if (k === null) continue;
            fold(k);
            if (pct) { pct.hidden = false; if (!fits()) pct.hidden = true; }
            return;
        }
    }

    /** The chips fitted in the tab row `head`, now and at each change of the row's width. */
    _wvPeopleScopePlace(win: Window, head: HTMLElement) {
        this._wvPeopleScopeFit(win);
        const h = head as HTMLElement & { _wvScRO?: ResizeObserver };
        if (h._wvScRO) return;
        try {
            let w = head.clientWidth;
            const RO = (win as Window & { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
            if (!RO) return;
            h._wvScRO = new RO(() => {
                const lp = live();
                if (!head.isConnected || !lp) { if (h._wvScRO) h._wvScRO.disconnect(); return; }
                if (head.clientWidth !== w) { w = head.clientWidth; lp._wvPeopleScopeFit(win); }
            });
            h._wvScRO.observe(head);
        }
        catch (e) {}
    }
}

const _scDescriptors = Object.getOwnPropertyDescriptors(_PeopleScopeMixin.prototype);
delete (_scDescriptors as { constructor?: unknown }).constructor;
export const peopleScopeMethods = _scDescriptors;
