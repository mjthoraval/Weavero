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
//     articles"): the funnel's Type, its icons with their counts, the most frequent three or four; "+N" opens the funnel at
//     Type for the rest. A page of one type has none. Each count is what a click gives: a part's among the types chosen, a
//     type's among the parts chosen; All clears both.
//   - One count: the overview counts the rows of the Publications list (lib/people-scope.ts), which hand it their papers
//     each time they are read; a bar, a co-author, a journal or a collection filters the list down to its own number.
//   - A page whose researcher was never looked up has no such rows: the block counts the items of your libraries found by
//     the name, as the side pane does, and there is nothing to choose.
//
// Mixed onto WeaveroPlugin.prototype after people-wfilter.ts (index.ts).

import { wvHtmlEl } from "../lib/dom";
import { wvTypeIconNamed } from "../lib/filter-tile";
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { WvPpRecord, wvPpIds, wvPpNameForms, wvPpSplitName } from "../lib/people-record";
import { WvPpWork, wvPpWorkAuthors, wvPpWorkAuthorsAll } from "../lib/people-sources";
import { WvPwCaps, WvPwSummary } from "../lib/people-works";
import { WvScKinds, WvScModel, WvScPaper, WvScPart, WvScPick, WV_SC_KINDS, WV_SC_PARTS, wvScAll, wvScAuthors, wvScChip, wvScCounts, wvScModel, wvScPass, wvScPercent, wvScPress, wvScShare, wvScSummary, wvScTypeButtons, wvScTypePass, wvScTypes } from "../lib/people-scope";
import type { WvPpPtab } from "../lib/people-ptab";
import { wvPpPopOf } from "./people-popwin";
import type { WvPpCut } from "../lib/people-rest";
import { wvPpCutSay } from "./people-rest";
import { WvRefsMarkKind, wvRefsDrawMark } from "./refs";

interface ScItem { libraryID: number; itemTypeID: number; getCreators(): Array<{ lastName?: string; firstName?: string; creatorTypeID: number }>; getCollections(): number[] }
declare const Zotero: {
    debug(s: string): void;
    Items: { get(id: number): ScItem | false };
    Collections: { get(id: number): { name?: string } | false };
    Libraries: { userLibraryID: number };
    ItemTypes: { getLocalizedString(type: string): string };
    locale?: string;
    CreatorTypes: { getID(name: string): number | false; getPrimaryIDForType(type: number): number | false };
};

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
    _wvPeoplePtabOf(win: Window): WvPpPtab;
    _wvPeoplePtabSet(win: Window, tab: WvPpPtab): void;
    _wvPeopleWorksFunnelAt(win: Window, sec: string): void;
    _wvPeoplePaneWorksReady(rec: WvPpRecord): Promise<void>;
    _wvPeoplePaneWorksRedraw(win: Window, lib: HTMLElement, id: string): void;
    _wvPeopleUtabTip(head: HTMLElement, words: string): void;
}
type ScLive = ScHost & _PeopleScopeMixin;
const live = (): ScLive | null => wvLivePlugin() as ScLive | null;

/** What each main window's page counts: the researcher, the papers (null: never looked up), how many of them a cache of
 *  before scope140 holds with their first three authors only (their types), how far OpenAlex's list was read when it lacks some (lib/people-rest.ts);
 *  `epmc`: the types of the papers in no library that come from Europe PMC alone, not from OpenAlex (srcmore140);
 *  `sig`: the papers in short, to tell a new reading that changed nothing. */
interface ScState { rec: string; model: WvScModel | null; short: string[]; cut: WvPpCut | null; epmc: string[]; sig: string }
const states = new WeakMap<Window, ScState>();
/** The "+N" of the item types: every type of the page as its tooltip says it, and whether it is chosen or hidden. */
type ScMore = HTMLElement & { _wvTypes?: Array<{ text: string; on: boolean }> };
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
.wv-pp-sctypes > .wv-scope-count[data-wv-pp-ptype="+"][data-wv-pp-some] { font-weight: 600; }
@media (forced-colors) { .wv-pp-scope > .wv-pp-sctypes::before { background: CanvasText; } }
/* A part shown with one of its marks only (chosen in the funnel): its outline, not its fill. */
.wv-pp-scope .wv-scope-count[data-wv-pp-some] { color: var(--fill-primary); border-color: rgba(94,106,210,0.95); }
:root.wv-ui-dark .wv-pp-scope .wv-scope-count[data-wv-pp-some] { border-color: rgba(150,162,255,1); }
.wv-pp-uhead:is([data-wv-pp-scw="marks"], [data-wv-pp-scw="tight"], [data-wv-pp-scw="line"]) .wv-pp-scword { display: none; }
/* Sources disagree gives its name before the chips change line, as it does in a narrow column (people-ptabs.ts). */
.wv-pp-upane[data-wv-pp-utab="overview"] > .wv-pp-uhead[data-wv-pp-scw="tight"] .wv-pp-ptab[data-wv-pp-ptabof="disagree"] { flex-shrink: 0; }
.wv-pp-upane[data-wv-pp-utab="overview"] > .wv-pp-uhead[data-wv-pp-scw="tight"] .wv-pp-ptab[data-wv-pp-ptabof="disagree"] > .wv-pp-ptablab { display: none; }
/* "All" has no mark: its word stays. */
.wv-pp-uhead .wv-scope-count[data-wv-pp-part="all"] > .wv-pp-scword { display: inline; }
/* No room beside the tabs: a line of its own over them, the tabs staying on their content. */
.wv-pp-uhead[data-wv-pp-scw="line"] { flex-wrap: wrap; row-gap: 4px; }
.wv-pp-uhead[data-wv-pp-scw="line"] > .wv-pp-uend { order: -1; flex-basis: 100%; justify-content: flex-start; }
/* The share of all the papers that you have, after its number where the row has the room (_wvPeopleScopeFit). */
.wv-pp-scope .wv-pp-wkpct { font-variant-numeric: tabular-nums; white-space: nowrap; }
.wv-pp-scope .wv-pp-wkpct::before { content: "·"; margin-inline-end: 4px; }
.wv-pp-wkheadrow { display: flex; align-items: baseline; gap: 4px 0; flex-wrap: wrap; }
.wv-pp-wkheadrow > .wv-pp-wkheadclip { flex: 0 1 auto; min-width: 0; }
/* Beside the legend, where your copies are takes the room left and no more: a part without its place falls on the next
   line, which is not shown (the empty first piece holds the first line). */
.wv-pp-wkhead.wv-pp-wksplits { flex: 1 1 0; min-width: 0; height: 1lh; margin-inline-start: 0; overflow: clip; }
.wv-pp-wksplits::before { content: "\\200b"; width: 0; }
.wv-pp-wksplits > span { max-width: none; flex: none; }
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

class _PeopleScopeMixin {
    /** The overview `lib` of researcher `id` is drawn from what the page counts now. */
    _wvPeopleScopeDrawn(win: Window, lib: HTMLElement, id: string) {
        const s = states.get(win);
        if (s && s.rec === id) drawnFrom.set(lib, s.sig + kindsSig(kindsOf(win))); else drawnFrom.delete(lib);
    }

    /** The rows just read for researcher `rec`'s Publications (null: never looked up) are what the page of main window
     *  `win` counts: their co-authors told apart, written on each row for the list's filter, and the overview drawn
     *  again. `cut`: OpenAlex's list was read in part. */
    async _wvPeopleScopeSet(win: Window, rec: WvPpRecord, rows: WvScRow[] | null, cut: WvPpCut | null = null): Promise<void> {
        let model: WvScModel | null = null;
        if (rows) {
            const read = this._wvPeopleScopePapers(rows, new Set(wvPpIds(rec, "openalex").map(String)));
            model = wvScModel(read, [{ last: rec.last, first: rec.first }, ...wvPpNameForms(rec).map(wvPpSplitName)]);
            for (let i = 0; i < rows.length; i++) { rows[i].co = model.co[i]; rows[i].coKeys = model.keys; }
        }
        const short = rows ? rows.filter((r) => r.kind === "web" && !wvPpWorkAuthorsAll(r.w)).map((r) => r.type || "") : [];
        const all = model ? wvScSummary(model, { inc: [], exc: [] }, { coauthors: Infinity, venues: Infinity, collections: Infinity }) : null;
        const epmc = rows ? rows.filter((r) => r.kind === "web" && !!r.epmc && !!r.epmc.own).map((r) => r.type || "") : [];
        states.set(win, { rec: rec.id, model, short, cut, epmc, sig: all ? JSON.stringify([short, cut, epmc, wvScCounts(model as WvScModel), (model as WvScModel).papers.map((p) => (p.type || "") + p.kind).join(" "), all]) : "" });
    }

    /** The papers of the list's rows as the overview counts them: OpenAlex's authors and those of the copies in your
     *  libraries; the copies' collections and libraries. */
    _wvPeopleScopePapers(rows: WvScRow[], selfIds: ReadonlySet<string>): WvScPaper[] {
        let userLib = -1, author = -1;
        try { userLib = Number(Zotero.Libraries.userLibraryID); author = Number(Zotero.CreatorTypes.getID("author")); } catch (e) {}
        const read = rows.map((r) => {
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
        });
        const authors = wvScAuthors(read, selfIds);
        return read.map((x, i) => ({ kind: x.r.kind, type: x.r.type || "", year: x.r.w.year || null, venue: x.r.venue, authors: authors[i], coll: x.coll, mine: x.mine, groups: x.groups, copies: x.copies.length }));
    }

    /** What the page of `win` counts for researcher `id`: null when never looked up, undefined while not known yet. */
    _wvPeopleScopeOf(win: Window, id: string): WvScModel | null | undefined {
        const s = states.get(win);
        return s && s.rec === id ? s.model : undefined;
    }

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

    /** The part of the papers (of the types chosen) that is in your libraries, for their chip; null when the page does not count the
     *  list's rows, or when no year of a list read in part is whole. */
    _wvPeopleScopeShare(win: Window, id: string): { n: number; of: number } | null {
        const s = states.get(win), cur = kindsOf(win), share = s && s.rec === id && s.model ? wvScShare(s.model.papers.filter((p) => wvScTypePass(cur, p.type)), s.cut ? s.cut.from : 0) : null;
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
        }
        catch (e) { Zotero.debug("[Weavero] people scope err: " + (e instanceof Error ? e.message : "")); }
    }

    /** The chips at the end of the tab row of the page `main`, drawn again at each change, the keyboard staying on its. */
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
        if (!s.model || !s.model.papers.length) { head.removeAttribute("data-wv-pp-scw"); return; }
        const has = wvScCounts(s.model), counts = wvScCounts(s.model, cur), all = s.model.papers.length;
        const el = wvHtmlEl(doc, "span", "wv-scope-counts wv-pp-scope");
        el.setAttribute("role", "group");
        el.setAttribute("aria-label", wvStr("weavero-people-scope-group", null, null));
        const card = wvHtmlEl(doc, "span", "wv-scope-kinds wv-scope-or-group", undefined, el);
        // A chip of `box`: `key` (KEYS) and its value; its marks or icon drawn by `icons`, its word (`shown`: written, else
        // for the accessible name only), its number.
        const chip = (box: HTMLElement, key: string, value: string, icons: ((c: HTMLElement) => void) | null, word: string, shown: boolean, n: string, tip: string[], pressed: string, fire: (e: MouseEvent | KeyboardEvent) => void): HTMLElement => {
            const c = wvHtmlEl(doc, "span", "wv-scope-count", undefined, box);
            c.setAttribute(key, value);
            if (icons) icons(c);
            if (shown) wvHtmlEl(doc, "span", key === KEYS[0] ? "wv-pp-scword" : "wv-pp-sctypename", word, c);
            wvHtmlEl(doc, "span", "wv-scope-count-n", n, c);
            c.setAttribute("role", "button");
            c.setAttribute("tabindex", "0");
            if (pressed) c.setAttribute("aria-pressed", pressed);
            c.setAttribute("aria-label", word + " " + n);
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
        const cutTip = s.cut ? wvPpCutSay(s.cut) : "";
        // Never "All" of a list read in part.
        const partWord = (part: "all" | WvScPart) => wvStr("weavero-people-scope-part", { part: part === "all" && s.cut ? "listed" : part }, null);
        const tipAll = [wvStr("weavero-people-scope-tip", { part: s.cut ? "listed" : "all", count: all }, null), wvStr("weavero-people-scope-how", null, null)];
        if (cutTip) tipAll.push(cutTip);
        if (!none) tipAll.push(wvStr("weavero-people-scope-all-hint", null, null));
        chip(card, KEYS[0], "all", null, partWord("all"), true, String(all), tipAll, none ? "true" : "false", () => { const lp = live(); if (lp) lp._wvPeopleWfClear(win, "kind", "type"); });
        for (const part of WV_SC_PARTS) {
            const x = wvScChip(part, cur, counts, has);
            const n = x.state === "some" ? wvStr("weavero-people-scope-some", { shown: x.shown, count: x.n }, null) : String(x.n) + (part === "oa" && s.cut ? "+" : "");
            // One mark for the part; the list's two, one of them faint, while only one is shown.
            const marks = x.state === "some" ? x.marks : [{ kind: part === "lib" ? "pdf" : "web", on: x.state !== "out" }];
            // How much of it all you have (MJT 2026-12-22 19:02), when it is a part of it; the other part is the rest.
            const share = part === "lib" && x.state !== "some" && x.state !== "out" ? this._wvPeopleScopeShare(win, s.rec) : null;
            const pct = share && share.n && share.n < share.of ? wvScPercent(share.n, share.of, String(Zotero.locale || "en-US")) : "";
            const year = s.cut ? String(s.cut.from + 1) : "", of = share && { lib: share.n, count: share.of };
            const tipPct = pct && of ? [(year ? wvStr("weavero-people-scope-of-since", { ...of, year }, null) : wvStr("weavero-people-scope-of", of, null)) + " (" + pct + ")", ...(cutTip ? [cutTip] : [])] : [];
            // Where the papers you do not have come from.
            const own = part === "oa" ? s.epmc.filter((t) => wvScTypePass(cur, t)).length : 0;
            const from = part === "oa" && x.n ? [wvStr("weavero-people-scope-from", { source: !own ? "oa" : own < x.n ? "both" : "epmc", oa: x.n - own, epmc: own }, null)] : [];
            const c = chip(card, KEYS[0], part, (at) => {
                for (const m of marks) {
                    if (m.kind === "lib") continue;   // not loaded yet: no mark (people-ipane.ts wvPpMarkDraw)
                    const ic = wvHtmlEl(doc, "span", "wv-pp-scmark", undefined, at);
                    if (!m.on) ic.setAttribute("data-off", "true");
                    wvRefsDrawMark(doc, ic, m.kind as WvRefsMarkKind, { width: 10, height: 10 }, null);
                }
            }, partWord(part), true, n, [wvStr("weavero-people-scope-tip", { part, count: x.n }, null), ...from,
                ...tipPct, ...(part === "oa" && cutTip ? [cutTip] : []), toggle(x.state)],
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
            const least = s.cut && wvScPass(cur, "web") ? "+" : "";
            for (const t of types.slice(0, wvScTypeButtons(types.length))) {
                const name = typeName(t.type);
                const c = chip(box, KEYS[1], t.type, t.type ? (at) => {
                    wvHtmlEl(doc, "span", "icon icon-css icon-item-type wv-scope-count-type", undefined, at).setAttribute("data-item-type", t.type);
                } : null, name, !t.type || wvTypeIconNamed(t.type), t.n + least, [wvStr("weavero-people-filter-tile-tip", { value: name, count: t.n }, null), ...(least ? [cutTip] : []), toggle(t.state)],
                t.state === "in" ? "true" : "false", (e) => { const lp = live(); if (lp) lp._wvPeopleWfPick(win, "type", [t.type], e); });
                marked(c, t.state);
                if (!t.n) c.setAttribute("data-wv-pp-none", "true");
            }
            // The rest, in the funnel. What it holds is said by _wvPeopleScopeFold, with the room.
            const more = chip(box, KEYS[1], "+", null, "", false, "", [], "", () => { const lp = live(); if (lp) lp._wvPeopleScopeMore(win); });
            more.setAttribute("aria-haspopup", "dialog");
            (more as ScMore)._wvTypes = types.map((t) => ({ text: wvStr("weavero-people-filter-tile-tip", { value: typeName(t.type), count: t.n }, null), on: !!t.state }));
        }
        end.insertBefore(el, end.firstChild);
        this._wvPeopleScopePlace(win, head);
        if (had) {
            const c = (Array.from(el.querySelectorAll("[" + had.k + "]")) as HTMLElement[]).find((x) => x.getAttribute(had.k) === had.v);
            // A type just folded: the button that holds it.
            const to: HTMLElement | null | undefined = c && c.hidden ? el.querySelector("[data-wv-pp-ptype='+']") : c;
            if (to) try { to.focus(); } catch (e) {}
        }
    }

    /** The first `k` item types of `box` each on its button, the others behind "+N", which says them. */
    _wvPeopleScopeFold(box: HTMLElement, k: number) {
        const more: ScMore | null = box.querySelector("[data-wv-pp-ptype='+']"), all = (more && more._wvTypes) || [];
        if (!more) return;
        [...box.querySelectorAll<HTMLElement>("[data-wv-pp-ptype]")].forEach((c, i) => { if (c !== more) c.hidden = i >= k; });
        const rest = all.slice(k), n = more.querySelector(".wv-scope-count-n");
        more.hidden = !rest.length;
        if (n) n.textContent = "+" + rest.length;
        const what = wvStr("weavero-people-scope-types", { all: k ? "no" : "yes" }, null);
        more.setAttribute("aria-label", what + ": " + rest.length);
        more.setAttribute("title", [what, ...rest.map((r) => r.text), wvStr("weavero-people-scope-types-hint", null, null)].join("\n"));
        if (rest.some((r) => r.on)) more.setAttribute("data-wv-pp-some", "true"); else more.removeAttribute("data-wv-pp-some");
    }

    /** "+N": the funnel of the Publications opened at Type, in the page (their tab shown) or in their own window. */
    _wvPeopleScopeMore(win: Window) {
        const P = this as unknown as ScLive, pop = wvPpPopOf(win);
        if (pop) { P._wvPeopleWorksFunnelAt(pop, "type"); try { pop.focus(); } catch (e) {} return; }
        P._wvPeoplePtabSet(win, "works");
        P._wvPeopleWorksFunnelAt(win, "type");
    }

    /** The chips in the room the tab row has: with their words; without; with the third tab down to its
     *  drawing and its number; then on a line of their own. The item types give way first at each of these, one by one, down
     *  to "+N"; then as many as there is room for. Last, the share beside your part's number, where it still fits (its
     *  tooltip says it always). Nothing to measure while Notes or Sources disagree is on
     *  screen: people-ptabs.ts _wvPeopleUtabDraw calls it when the Overview is back, since the row may have changed
     *  meanwhile (its width, its third tab gone). */
    _wvPeopleScopeFit(win: Window) {
        const main = (this as unknown as ScLive)._wvPeopleRootOf(win);
        const head = main && main.querySelector<HTMLElement>(".wv-pp-upane > .wv-pp-uhead");
        const end = head && head.querySelector<HTMLElement>(":scope > .wv-pp-uend"), el = end && end.querySelector<HTMLElement>(":scope > .wv-pp-scope");
        if (!head || !end || !el) return;
        const box = el.querySelector<HTMLElement>(":scope > .wv-pp-sctypes");
        const max = box ? box.querySelectorAll("[data-wv-pp-ptype]").length - 1 : 0;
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
            for (let k = max; k >= 0; k--) {
                if (box) this._wvPeopleScopeFold(box, k);
                if (!fits()) continue;
                if (pct) { pct.hidden = false; if (!fits()) pct.hidden = true; }
                return;
            }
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
