// The choice of papers of a researcher's page (scope140; MJT 2026-12-22 15:46, 16:01 "the filters should be designed in a
// Weavero way"): at the end of the upper right column's tab row, or on a line of their own under it, the parts of one total as Weavero's count chips (the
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
//     articles"), the funnel's Type: the row every page has for them (type-row.ts; MJT 2026-12-31): the three most frequent
//     with their names, what was chosen further down, then More, a menu of all of them with their numbers. A page of one type
//     has none. A number is all there are of a type, whatever is chosen (MJT 2026-12-27: "I find it confusing to have a filter
//     with label and size changing after clicking on it"); how many are shown, or that none would be, its tooltip and its
//     accessible name say; All clears both.
//   - One count: the overview counts the rows of the Publications list (lib/people-scope.ts), which hand it their papers
//     each time they are read; a bar, a co-author, a journal or a collection filters the list down to its own number.
//   - A page whose researcher was never looked up has no such rows: the block counts the items of your libraries found by
//     the name, as the side pane does, and there is nothing to choose.
//
// Mixed onto WeaveroPlugin.prototype after people-wfilter.ts (index.ts).

import { wvHtmlEl } from "../lib/dom";
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { WvPpRecord, wvPpIds, wvPpNameForms, wvPpSplitName } from "../lib/people-record";
import { WvPpWork, wvPpWorkAuthors, wvPpWorkAuthorsAll } from "../lib/people-sources";
import { WvPwCaps, WvPwSummary } from "../lib/people-works";
import { WvScKinds, WvScModel, WvScPaper, WvScPart, WvScPick, WV_SC_FROM, WV_SC_KINDS, WV_SC_PARTS, wvScAll, wvScAuthorsSteps, wvScChip, wvScCounts, wvScFrom, wvScModelSteps, wvScPass, wvScPercent, wvScPress, wvScShare, wvScSigSteps, wvScSummary, wvScTypePass, wvScTypes } from "../lib/people-scope";
import type { WvPpCut } from "../lib/people-rest";
import { wvStepClock } from "../lib/ref-citedby";
import type { WvCbSteps } from "../lib/ref-citedby";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvPpCutSay } from "../lib/people-cut-say";
import { wvRefsDrawMark } from "./refs";
import { WV_TY_CSS, WvTypeRow } from "./type-row";

interface ScItem { libraryID: number; itemTypeID: number; getCreators(): Array<{ lastName?: string; firstName?: string; creatorTypeID: number }>; getCollections(): number[] }
declare const Zotero: {
    debug(s: string): void;
    Items: { get(id: number): ScItem | false };
    Collections: { get(id: number): { name?: string } | false };
    Libraries: { userLibraryID: number };
    ItemTypes: { getLocalizedString(type: string): string };
    isMac: boolean;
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
/** Each window's row of item types: ONE, put into each drawing of the chips, so that its menu stays open while one chooses in it. */
const rowOf = new WeakMap<Window, WvTypeRow>();
/** How many types have a button before one is chosen; how many names there must be room for beside the tabs. */
const TYPE_WORDS = 3, TYPE_BESIDE = 2;
/** What each drawn overview was drawn from: the papers and the choice. */
const drawnFrom = new WeakMap<Element, string>();

export const WV_PP_SCOPE_CSS = `${WV_TY_CSS}
.wv-pp-scope.wv-scope-counts { margin-inline-start: 0; font-size: 0.95em; }
.wv-pp-scope .wv-scope-count { gap: 4px; padding: 1px 6px; }
.wv-pp-scope .wv-scope-count[data-wv-pp-none] { opacity: 0.5; }
/* "All" is a state too, and no filter: a pressed button's neutral fill, the accent kept for the parts that filter. */
.wv-pp-scope .wv-scope-count[data-wv-pp-part="all"][aria-pressed="true"] { color: var(--fill-primary); background: var(--fill-quarternary, rgba(127,127,127,.2)); border-color: var(--fill-tertiary, rgba(127,127,127,.45)); }
.wv-pp-scmark { display: inline-flex; align-items: center; justify-content: center; width: 10px; height: 14px; }
.wv-pp-scmark > svg { width: 10px; height: 10px; }
.wv-pp-scmark[data-off] { opacity: 0.25; }
.wv-pp-scope .wv-scope-count-n { font-variant-numeric: tabular-nums; }
/* The item types after them (type-row.ts), past a thin line. */
.wv-pp-scope > .wv-ty { margin-inline-start: 5px; position: relative; }
.wv-pp-scope > .wv-ty::before { content: ""; position: absolute; inset-block: 2px; inset-inline-start: -5px; width: 1px; background: var(--color-panedivider, rgba(127,127,127,.45)); }
@media (forced-colors) { .wv-pp-scope > .wv-ty::before { background: CanvasText; } }
/* A part shown with one of its marks only (chosen in the funnel): the outline, not the fill. */
.wv-pp-scope .wv-scope-count[data-wv-pp-some] { color: var(--fill-primary); border-color: rgba(94,106,210,0.95); }
:root.wv-ui-dark .wv-pp-scope .wv-scope-count[data-wv-pp-some] { border-color: rgba(150,162,255,1); }
.wv-pp-uhead[data-wv-pp-scw="line-marks"] .wv-pp-scword { display: none; }
/* "All" has no mark: its word stays. */
.wv-pp-uhead .wv-scope-count[data-wv-pp-part="all"] > .wv-pp-scword { display: inline; }
/* No room beside the tabs: a line of its own under them, over the content it filters. The tabs stay where they are, on their line, which is
   drawn here between the two: the row's own border would be under both. */
.wv-pp-uhead[data-wv-pp-scw^="line"] { flex-wrap: wrap; row-gap: 0; border-bottom: none; }
.wv-pp-uhead[data-wv-pp-scw^="line"] > .wv-pp-ptabs { flex: 1 1 100%; position: relative; z-index: 1; }
.wv-pp-uhead[data-wv-pp-scw^="line"]::after { content: ""; order: 1; flex: 0 0 100%; height: 0; border-bottom: 1px solid var(--color-panedivider, rgba(127,127,127,.45)); }
.wv-pp-uhead[data-wv-pp-scw^="line"] > .wv-pp-uend { order: 2; flex: 1 0 100%; justify-content: flex-start; padding-block: 6px 0; --wv-ty-clear: 0; }
@media (forced-colors) { .wv-pp-uhead[data-wv-pp-scw^="line"]::after { border-bottom-color: CanvasText; } }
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
        const old = end.querySelector<HTMLElement>(":scope > .wv-pp-scope"), KEYS = ["data-wv-pp-part", "data-wv-ty"];
        const act = doc.activeElement, held = old && act && old.contains(act) ? act : null;
        const had = held && KEYS.map((k) => ({ k, v: held.getAttribute(k) })).find((x) => x.v !== null);
        if (old) old.remove();
        const head = end.parentElement as HTMLElement;
        (this as unknown as ScLive)._wvPeopleUtabTip(head, wvStr(s.model ? "weavero-people-scope-how" : "weavero-people-pane-lib-title", null, null));
        // Nothing to choose from: never looked up, or a list with no paper.
        if (!s.model || !s.model.papers.length) { head.removeAttribute("data-wv-pp-scw"); rowOf.get(win)?.close(); return; }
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
            if (shown) wvHtmlEl(doc, "span", "wv-pp-scword", word, c);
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
        let row: WvTypeRow | null = null;
        if (types.length > 1) {
            row = rowOf.get(win) || null;
            if (!row) rowOf.set(win, row = new WvTypeRow(win, "wv-pp-types-menu"));
            // Of a list read in part, at least so many, as the part of OpenAlex's.
            const least = s.cut ? "+" : "", accel = Zotero.isMac ? "metaKey" : "ctrlKey";
            row.draw({
                words: TYPE_WORDS, name: wvStr("weavero-lo-types", null, null), more: wvStr("weavero-type-row-more", null, null), moreTip: wvStr("weavero-type-row-more-tip", null, null),
                all: { name: wvStr("weavero-type-row-all", null, null), n: all + least },
                entries: types.map((t) => {
                    const name = typeName(t.type);
                    return { key: t.type, name, ...(t.type ? { type: t.type } : {}), n: t.all + least, none: !t.n, state: t.state, said: now(wvScTypePass(cur, t.type) ? t.n : 0, t.all, t.n), tip: [wvStr("weavero-people-filter-tile-tip", { value: name, count: t.all }, null), ...(least ? [cutTip] : [])] };
                }),
                pick: (key, how) => { const lp = live(); if (lp) lp._wvPeopleWfPick(win, "type", [key], { altKey: how.alt, [accel]: how.add } as unknown as MouseEvent); },
                clear: () => { const lp = live(); if (lp) lp._wvPeopleWfClear(win, "type"); },
            });
            el.append(row.el);
        }
        else rowOf.get(win)?.close();
        end.insertBefore(el, end.firstChild);
        this._wvPeopleScopePlace(win, head);
        if (had) {
            if (had.k === KEYS[1]) { if (row) row.focus(had.v || ""); }
            else { const c = (Array.from(el.querySelectorAll("[" + had.k + "]")) as HTMLElement[]).find((x) => x.getAttribute(had.k) === had.v); if (c) c.focus(); }
        }
    }

    /** The chips in the room there is: beside the tabs, where their words, their numbers and two item types with their name fit; else on a line of
     *  their own under them, with the words while one type's name fits too, then without. That place is decided by the row with nothing chosen
     *  (type-row.ts usual), as is the share beside your part's number (its tooltip says it always): by the width, the tabs and the language,
     *  never by a click. The share is there only where Clear has room beside it: what one has set is easy to take off. There, as many types with
     *  their name as fit, those of More after Clear; Clear gives way before the others do. Where two names do not fit even on
     *  that line, the types keep their icons, and their buttons go into More, one by one.
     *  The same while the Notes or Sources disagree are shown, whose row has no chips: measured as if they were there. */
    _wvPeopleScopeFit(win: Window) {
        const main = (this as unknown as ScLive)._wvPeopleRootOf(win);
        const head = main && main.querySelector<HTMLElement>(".wv-pp-upane > .wv-pp-uhead");
        const end = head && head.querySelector<HTMLElement>(":scope > .wv-pp-uend"), el = end && end.querySelector<HTMLElement>(":scope > .wv-pp-scope");
        if (!head || !end || !el) return;
        const row = rowOf.get(win), types = row && row.el.parentElement === el ? row : null;
        head.setAttribute("data-wv-pp-scfit", "true");
        try { this._wvPeopleScopeFitIn(head, end, el, types); }
        finally { head.removeAttribute("data-wv-pp-scfit"); }
    }

    _wvPeopleScopeFitIn(head: HTMLElement, end: HTMLElement, el: HTMLElement, types: WvTypeRow | null) {
        const pct = el.querySelector<HTMLElement>(".wv-pp-wkpct");
        const fits = (): boolean => {
            let need = el.getBoundingClientRect().width;
            for (let e = el.nextElementSibling; e; e = e.nextElementSibling) need += 8 + e.getBoundingClientRect().width;
            return need <= end.clientWidth;
        };
        const usual = (k: number, clear = false): boolean => { if (types) types.usual(k, clear); return fits(); };
        const at = (how: string, k: number): boolean => { head.setAttribute("data-wv-pp-scw", how); return usual(k); };
        if (pct) pct.hidden = true;
        head.setAttribute("data-wv-pp-scw", "line");
        // The whole column folded away.
        if (!end.clientWidth) { if (types) types.show(true, types.count); return; }
        const names = at("words", TYPE_BESIDE) || at("line", 1) || at("line-marks", TYPE_BESIDE);
        let most = TYPE_WORDS;
        while (names && most > 1 && !usual(most)) most--;
        if (pct && names) { pct.hidden = false; if (!usual(most, true)) pct.hidden = true; }
        if (!types) return;
        const steps: Array<[boolean, number, boolean]> = [], n = types.count;
        if (names) {
            for (let k = n; k >= most; k--) steps.push([true, k, true]);
            for (let k = n; k > 0; k--) steps.push([true, k, true], [true, k, false]);
        }
        for (let k = n; k >= 0; k--) steps.push([false, k, true], [false, k, false]);
        for (const [words, k, clear] of steps) { types.show(words, k, clear); if (fits()) return; }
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
