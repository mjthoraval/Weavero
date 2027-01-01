// Module: the Overview, first of the Connections section's lines (connections.ts; MJT 2026-12-26, drawings accepted 12:52): the
// paper's references and citing papers by year in the researcher page's chart (works-chart.ts), a bar's works with a PDF, without
// one and not the user's one on the other, the paper's own year between what it cites and what cites it; then the tiles, the
// journals, the authors. In few words while no button is lit, whole while its own is.
//
// A bar, a journal, an author are filters (lib/conn-filter.ts, the gestures of the researcher page's overview and of the
// Connections window's funnel): the lists under it, their heads, the numbers beside the icons and the line under these count
// what is left (wvCoLeft); the Overview stays whole, what is chosen in it marked. Let go with another paper.
//
// It counts the rows the lists under it have (connections-api.ts) and that pass their tiles: nothing is asked of any service. A work
// in both lists counts once. Counted in slices (lib/overview.ts), 2,000 citing papers without a hold, after the drawing that asks for it
// when a paper is still to be read; the section is drawn again at the end. What is not known of a work is said, never guessed.

import { wvLivePlugin } from "../lib/live";
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvSvgEl } from "../lib/svg";
import { wvTimeout } from "../lib/timers";
import { wvCfActive, wvCfClick, wvCfNone, wvCfOldBar, wvCfSig, wvCfTest, wvCfYear } from "../lib/conn-filter";
import type { WvCfFact, WvCfSpan, WvCfState } from "../lib/conn-filter";
import { wvConnPeakAt } from "../lib/conn-section";
import { wvFitLate } from "../lib/fit-once";
import { wvLfFold } from "../lib/list-filter";
import { wvOvNameOf, wvOvPeopleSteps, wvOvWhoOf, wvOverviewSteps } from "../lib/overview";
import type { WvOverview, WvOvName, WvOvYear } from "../lib/overview";
import type { WvPwBar } from "../lib/people-works";
import type { WvCbSteps } from "../lib/ref-citedby";
import { wvStepClock } from "../lib/ref-citedby";
import { WV_RICH_TIP_CSS, wvRichTipAt, wvRichTipHead, wvRichTipHide, wvRichTipOf } from "../lib/rich-tip";
import type { WvRichTip } from "../lib/rich-tip";
import { wvScopeChip, wvScopeOn } from "../lib/scope-chip";
import type { WvScopeState } from "../lib/scope-chip";
import { wvFilterStateRules } from "../lib/style";
import type { WvCoWork } from "../lib/cited-online";
import type { WvRefEntry } from "../lib/ref-list";
import { WV_CHOSEN_CSS, wvChosenOf } from "./chosen-line";
import type { WvChosen } from "./chosen-line";
import { wvConnCome, wvConnGood, wvConnHeld, wvConnItem } from "./connections-api";
import type { WvConnRow } from "./connections-api";
import { WV_REFS_BLUE, wvRefsChipsEl, wvRefsDrawMark } from "./refs";
import { wvRtMarkEl, wvRtNow, wvRtOfEntry, wvRtOnSaid, wvRtSeen } from "./retraction";
import { WV_WORKS_CHART_CSS, wvPpWorksChartDraw, wvPpWorksChartPicks } from "./works-chart";

/** Counted this long at a time (ms), then the rest of Zotero has its turn. */
const SLICE_MS = 10;
/** The bars' area, in few words and whole (px); the line over it for "cited" and "citing". */
const PLOT = { short: 30, full: 48 }, WAY_H = 13;
/** The journals and the authors shown at first, and how many more a press brings; `narrow`: under WV_CO_NARROW px. */
const FIRST = { journal: 4, author: 5 }, MORE = 20, LINE = 5;
/** Under this width of the section the lists' words are shorter. */
export const WV_CO_NARROW = 250;

const PICKED = wvFilterStateRules(".wv-co-v[data-selected]", ".wv-co-v[data-excluded]", "media");
export const WV_CO_CSS = WV_WORKS_CHART_CSS + WV_RICH_TIP_CSS + WV_CHOSEN_CSS + `
.wv-conn-over .wv-pp-wkaxis { color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-conn-over .wv-pp-wbar.wv-co-lib { --wv-pp-bar: ${WV_REFS_BLUE}; }
@media (forced-colors) { .wv-conn-over .wv-pp-wbar.wv-co-lib { --wv-pp-bar: Highlight; } }
.wv-co { display: grid; grid-template-columns: minmax(58px, max-content) minmax(0, 1fr); gap: 5px 4px; padding: 2px 2px 7px 4px; }
.wv-co[data-short] { padding-block-end: 4px; }
.wv-co > :not(.wv-co-name, .wv-co-vals) { grid-column: 1 / -1; min-width: 0; }
.wv-co-plot { position: relative; direction: ltr; overflow: hidden; }
.wv-co-plot > .wv-pp-wkchart { margin: 0; }
.wv-co-plot[data-way] > .wv-pp-wkchart { margin-top: ${WAY_H}px; }
.wv-co-way { position: absolute; top: 0; font-size: 0.9em; line-height: ${WAY_H}px; white-space: nowrap; color: var(--fill-secondary, GrayText); }
.wv-co-mark { position: absolute; top: 0; left: 0; pointer-events: none; }
.wv-co-mark > line { stroke: var(--fill-primary, CanvasText); stroke-width: 1.2; stroke-dasharray: 3 2; }
.wv-co .wv-pp-wkaxis > .wv-co-this { color: var(--fill-primary, CanvasText); font-weight: 600; font-size: 1.06em; }
.wv-co > .wv-refs-chips { justify-self: start; margin: 0; font-variant-numeric: tabular-nums; }
.wv-co > .wv-refs-chips .wv-scope-count { padding: 1px 4px; }
.wv-co > .wv-refs-chips .wv-rt-mark { margin-inline-end: 3px; }
.wv-co-name, .wv-co-note { color: var(--fill-secondary, GrayText); }
.wv-co-vals { display: flex; flex-wrap: wrap; gap: 1px 3px; min-width: 0; }
.wv-co-vals > * { box-sizing: border-box; max-width: 100%; padding: 0 3px; border: 1px solid transparent; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-co-v { display: inline-flex; border-radius: 4px; cursor: default; }
.wv-co-v:not([data-selected], [data-excluded]):hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-co-v:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: -2px; }
.wv-co-t { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: pre; }
${PICKED.light.join("\n")}
${PICKED.dark.join("\n")}
.wv-co-n { flex: none; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
/* One line of journals: those that do not fit whole go to a second one, cut off. */
.wv-co-vals[data-line] { height: calc(1lh + 2px); overflow: hidden; }
.wv-co-more { border-radius: 3px; color: var(--fill-secondary, GrayText); text-decoration: underline; cursor: default; }
.wv-co-more:hover { color: var(--fill-primary, CanvasText); }
.wv-co-more:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: -2px; }
`;

type Mark = "pdf" | "nopdf" | "web";
/** A list of papers: its `rows`, those that `pass` its tiles as `st` has them; `on`: the Overview counts it; `count`: how many
 *  it says it has. */
export interface WvCoList { on: boolean; kind: "references" | "citing"; rows: WvConnRow[]; pass: WvConnRow[]; st: WvScopeState; count: number }
/** What was counted. `have`: of all the rows, as the tiles; `gone`: the retracted ones, as far as is known without asking; `o`: of those that pass; `sig`: the same for the same numbers. */
export interface WvCoGot { o: WvOverview | null; names: Map<string, string>; have: { [M in Mark]: number }; gone: number; sig: string }

const NONE = wvCfNone();
const HAVE = { pdf: "pdf", nopdf: "lib", web: "web" } as const, RANK = { web: 0, nopdf: 1, pdf: 2 };
interface Known { year: number; pub: string; names: WvOvName[] }
/** What is known of a row, while the item it is read from is the same. */
const known: WeakMap<WvConnRow, { got: Known; at: number }> = new WeakMap();

const yearIn = (s: string): number => { const m = /(?<!\d)\d{4}(?!\d)/.exec(s); return m ? Number(m[0]) : 0; };
export function wvCoYearOf(it: Zotero.Item | null): number {
    return it && it.isRegularItem() ? yearIn(String(it.getField("date", true, true) || "")) : 0;
}

function knownOf(r: WvConnRow): Known {
    const had = known.get(r);
    if (had && wvConnGood(had.at)) return had.got;
    const now = wvConnHeld((): Known => {
        // A reference that several works fit is none of them for sure.
        const it = r.ids.length && !(r.unsure && r.kind === "references") ? wvConnItem(r.ids[0]) : null;
        if (it && it.isRegularItem()) {
            const by = Zotero.CreatorTypes.getPrimaryIDForType(it.itemTypeID);
            return { year: wvCoYearOf(it) || r.year, pub: String(it.getField("publicationTitle", false, true) || "").trim(),
                names: it.getCreators().filter((c) => c.creatorTypeID === by).map((c) => ({ last: c.lastName || "", first: c.firstName || "" })) };
        }
        const co = !r.ids.length && "co" in r.raw ? (r.raw as { co: WvCoWork }).co : null;
        return co ? { year: Number(co.year) || 0, pub: co.pub.trim(), names: co.authors.map(wvOvNameOf) } : { year: r.year, pub: "", names: [] };
    });
    known.set(r, now);
    return now.got;
}
/** Is a row's paper retracted, as known now: Zotero's word on the user's items, for the others its list on this computer and
 *  what the rows drawn have asked for. */
function goneOf(r: WvConnRow): boolean {
    const raw = r.raw as { entry?: WvRefEntry; hit?: Parameters<typeof wvRtOfEntry>[2]; co?: WvCoWork };
    return !!wvRtNow(r.kind === "references" ? wvRtOfEntry(null, raw.entry, raw.hit) : { ids: r.ids, doi: raw.co ? raw.co.doi : null });
}
wvRtOnSaid(() => { const lp = wvLivePlugin() as unknown as { _wvConnSecRefresh?(): void } | null; if (lp && lp._wvConnSecRefresh) lp._wvConnSecRefresh(); });
const paperOf = (r: WvConnRow): string => (r.ids.length && !(r.unsure && r.kind === "references") ? "i" + Math.min(...r.ids) : r.kind + ":" + r.key);

function* wvCoSteps(lists: WvCoList[], markOf: (r: WvConnRow) => Mark): WvCbSteps<{ got: WvCoGot; rows: Map<string, WvCfFact> }> {
    const clk = wvStepClock(), have = { pdf: 0, nopdf: 0, web: 0 }, best: Map<string, Mark> = new Map(), gone: Set<string> = new Set(), names: Map<string, string> = new Map();
    // Of every row, whatever its tiles and the buttons: a filter chosen before them holds.
    const facts: WvCfFact[] = [], people: WvOvName[][] = [], rows: Map<string, WvCfFact> = new Map(), counted: WvCfFact[] = [];
    for (const l of lists) {
        const pass = l.pass === l.rows ? null : new Set(l.pass);
        for (const r of l.rows) {
            // Looked at for every row: the first look at a reference reads its text, 5 to 10 ms each.
            if (clk.over()) { yield; clk.resumed(); }
            const paper = paperOf(r), m = markOf(r), was = best.get(paper);
            if (l.on && (!was || RANK[m] > RANK[was])) best.set(paper, m);
            const k = knownOf(r), key = wvLfFold(k.pub).trim();
            if (key && !names.has("journal:" + key)) names.set("journal:" + key, k.pub);
            const f: WvCfFact = { paper, kinds: [r.kind], hay: "", year: k.year, cites: undefined, have: HAVE[m], of: key ? { journal: [key] } : {} };
            if (goneOf(r)) { f.of.retracted = ["yes"]; if (l.on) gone.add(paper); }
            facts.push(f);
            rows.set(r.kind + " " + r.key, f);
            if (l.on && (!pass || pass.has(r))) counted.push(f);
            people.push(k.names);
        }
    }
    for (const m of best.values()) have[m]++;
    const who = yield* wvOvPeopleSteps(people.flat());
    clk.resumed();
    for (let i = 0; i < facts.length; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        const l = wvOvWhoOf(who, people[i]);
        if (!l.length) continue;
        facts[i].of.author = l.map((w) => w.key);
        for (const w of l) names.set("author:" + w.key, w.label);
    }
    const o = yield* wvOverviewSteps(counted, NONE, 1);
    const sig = JSON.stringify([have, gone.size, o && [o.works, Array.from(o.by), o.all, [o.journal, o.author].map((p) => [p.none, p.values.length, p.values.slice(0, 60).map((v) => v.key + v.n)])]]);
    return { got: { o, names, have, gone: gone.size, sig }, rows };
}

/** What a section's body has counted, of which rows; `more`: the journals and authors asked for beyond the first. `cf`: the
 *  years, journals and authors chosen; `rows`: what is known of each row, by its kind and key; `at`: how often it was counted. */
interface Kept { item: number; of: unknown[]; got: WvCoGot | null; run: number; more: { journal: number; author: number }; cf: WvCfState; rows: Map<string, WvCfFact>; at: number; busy: boolean }
const kept: WeakMap<Element, Kept> = new WeakMap();

function keptOf(body: Element, item: number): Kept {
    let s = kept.get(body);
    if (!s || s.item !== item) kept.set(body, s = { item, of: [], got: null, run: s ? s.run + 1 : 0, more: { journal: 0, author: 0 }, cf: wvCfNone(), rows: new Map(), at: 0, busy: false });
    return s;
}
/** The years, journals and authors chosen are now what `next` makes of those chosen until now. */
export function wvCoSet(body: Element, item: number, next: (was: WvCfState) => WvCfState): void { const s = keptOf(body, item); s.cf = next(s.cf); }

/** What the years, journals and authors chosen in `body`'s Overview leave: does a row pass; `sig`: the same for the same rows. */
export interface WvCoLeft { sig: string; pass: (kind: string, key: string) => boolean }
/** Null: nothing is chosen, all are left. Asked for another paper, also one without an Overview, what was chosen is let go. */
export function wvCoLeft(body: Element, item: number): WvCoLeft | null {
    const s = kept.get(body);
    if (s && s.item !== item) kept.delete(body);
    if (!s || s.item !== item || !wvCfActive(s.cf)) return null;
    const test = wvCfTest(s.cf), rows = s.rows;
    return { sig: wvCfSig(s.cf) + s.at, pass: (kind, key) => { const f = rows.get(kind + " " + key); return !!f && test(f); } };
}

/** How many papers of the Overview's `lists` are left, of how many: a paper in both counts once. */
export function wvCoLeftCount(lists: WvCoList[], passing: ReadonlyMap<string, WvConnRow[] | null>): { shown: number; total: number } {
    const n = (l: WvConnRow[][]): number => new Set(l.flat().map(paperOf)).size;
    return { shown: n(lists.map((l) => passing.get(l.kind) || l.rows)), total: n(lists.map((l) => l.rows)) };
}
const TILE_MARKS = ["pdf", "nopdf", "web", "away"];
/** All that is chosen in the Overview (`cf`) and on the tiles of its `lists`, for the line under the buttons (chosen-line.ts); `set`, `tile`:
 *  what lets go of one, a tile's mark in the lists that have it so. */
export function wvCoSaid(doc: Document, lists: WvCoList[], got: WvCoGot | null, cf: WvCfState, set: (next: (was: WvCfState) => WvCfState) => void, tile: (kind: WvCoList["kind"], next: WvScopeState) => void): WvChosen[] {
    const marks = TILE_MARKS.flatMap((k) => [false, true].map((out): WvChosen | null => {
        const of = (l: WvCoList): string[] => (out ? l.st.exc : l.st.inc), have = lists.filter((l) => of(l).indexOf(k) >= 0), less = (l: string[]): string[] => l.filter((x) => x !== k);
        // The tile's own words, without its number.
        return have.length ? { key: "tile " + k, out, name: wvStr("weavero-refs-chip", { kind: k, count: "" }, "title").replace(/\s*[:：]\s*$/, ""), draw: k === "away" ? undefined : (at) => { wvRefsDrawMark(doc, at, k as Mark, { width: 8, height: 8 }, null); },
            drop: () => { for (const l of have) tile(l.kind, out ? { inc: l.st.inc, exc: less(l.st.exc) } : { inc: less(l.st.inc), exc: l.st.exc }); } } : null;
    }).filter((x): x is WvChosen => !!x));
    return [...wvChosenOf(doc, cf, (p) => (got && got.names.get(p.part + ":" + p.key)) || "", set), ...marks];
}

/** The overview of `lists` for `body`, null while it is counted for the first time: `done` is called at its end. */
export function wvCoOf(body: Element, item: number, lists: WvCoList[], markOf: (r: WvConnRow) => Mark, done: () => void): { got: WvCoGot | null; more: Kept["more"]; cf: WvCfState; busy: boolean } {
    const now = keptOf(body, item), of: unknown[] = [wvConnCome(), wvRtSeen(), ...lists.flatMap((l) => [l.kind, l.on, l.rows, l.st.inc.join() + "/" + l.st.exc.join()])];
    if (now.of.length === of.length && now.of.every((x, i) => x === of[i])) return now;
    now.of = of;
    now.busy = true;
    const run = ++now.run, go = wvCoSteps(lists, markOf);
    /** True: at its end. */
    const slice = (): boolean => {
        try {
            for (const t = Date.now(); Date.now() - t < SLICE_MS;) { const r = go.next(); if (r.done) { now.busy = false; now.got = r.value.got; now.rows = r.value.rows; now.at++; return true; } }
            return false;
        }
        catch (e) { now.busy = false; Zotero.logError(e as Error); return true; }
    };
    const later = (): void => { wvTimeout(() => {
        if (kept.get(body) !== now || now.run !== run || !wvLivePlugin()) return;
        // Taken out meanwhile: counted when it is drawn again.
        if (!body.isConnected) { now.of = []; return; }
        if (slice()) done(); else later();
    }, 0); };
    // Within the drawing only what needs no paper read: what was counted before, a tile pressed.
    if (!lists.every((l) => l.rows.every((r) => { const had = known.get(r); return !!had && wvConnGood(had.at); })) || !slice()) later();
    return now;
}

// ---- drawn ------------------------------------------------------------------------------

const listed = (l: string[], type: "conjunction" | "unit"): string => { try { return new Intl.ListFormat(Zotero.locale || undefined, type === "unit" ? { type, style: "short" } : { type }).format(l); } catch (e) { return l.join(", "); } };
const said = (kind: string, count: number): string => wvStr(kind === "references" ? "weavero-conn-over-refs" : "weavero-conn-over-citing", { count }, null);

/** What follows "Overview" in its line: "of 33 references and 59 citing papers", `narrow` "of 92 papers". `below`: the numbers are in the
 *  line under the buttons (chosen-line.ts): only which lists they are of, when there are two. */
export function wvCoHead(lists: WvCoList[], got: WvCoGot | null, narrow: boolean, below: boolean): string {
    const on = lists.filter((l) => l.pass.length);
    if (below) return narrow || on.length < 2 ? "" : wvStr("weavero-conn-over-of", { what: listed(on.map((l) => wvStr("weavero-conn-over-list", { kind: l.kind }, null)), "conjunction") }, null);
    if (narrow && on.length > 1) return got && got.o ? wvStr("weavero-conn-over-of", { what: wvStr("weavero-conn-over-papers", { count: got.o.works }, null) }, null) : "";
    return wvStr("weavero-conn-over-of", { what: listed((on.length ? on : lists).map((l) => said(l.kind, l.pass.length)), "conjunction") }, null);
}

export interface WvCoDraw {
    lists: WvCoList[]; got: WvCoGot | null; more: { journal: number; author: number };
    /** Its button is lit: all of it. */
    full: boolean;
    /** The section's width, px. */
    room: number;
    /** The paper's year, 0: not known. */
    year: number;
    /** The tiles' state and what a press on one does; `press` makes a button of an element. */
    st: WvScopeState; tile: (kind: string, alt: boolean) => void;
    press: (el: HTMLElement, go: () => void) => void; again: () => void;
    /** What is chosen in it, as drawn; and what a press on a bar, a journal or an author makes of what is chosen by then: of two
     *  quick presses the second comes before the first is drawn. */
    cf: WvCfState; set: (next: (was: WvCfState) => WvCfState) => void;
}
/** What draws a chart again at a new width of its section. */
const fits: WeakMap<Element, (room: number) => void> = new WeakMap();
/** The section `host` is `room` px wide now. */
export function wvCoFit(host: Element, room: number): void {
    const el = host.querySelector(".wv-co-plot"), f = el && fits.get(el);
    if (f) f(room);
}

/** All of it under its line, in `under`. */
export function wvCoDraw(doc: Document, under: Element, d: WvCoDraw): void {
    const box = wvHtmlEl(doc, "div", "wv-co", undefined, under) as HTMLElement, o = d.got && d.got.o;
    if (!d.full) box.setAttribute("data-short", "true");
    const narrow = d.room < WV_CO_NARROW;
    if (o ? o.all.years.length : !d.got) chart(doc, box, d, o || null);
    if (!d.got) return;
    if (d.full || narrow) {
        const chips = wvRefsChipsEl(doc, { ...d.got.have, away: 0 }, { inc: d.st.inc.filter((k) => k !== "away"), exc: d.st.exc.filter((k) => k !== "away") }, d.tile, true);
        if (chips) { goneTile(doc, chips, d); box.append(chips); }
    }
    if (!o) return;
    if (!d.full) { if (!narrow && o.journal.values.length) values(doc, box, d, "journal", LINE, true); return; }
    for (const part of ["journal", "author"] as const) {
        if (!o[part].values.length) continue;
        wvHtmlEl(doc, "div", "wv-co-name", wvStr("weavero-conn-over-part", { part }, null), box);
        values(doc, box, d, part, FIRST[part] - (narrow ? 1 : 0) + d.more[part], false);
    }
    const lack = ([["year", o.all.none], ["journal", o.journal.none], ["author", o.author.none]] as const).filter(([, count]) => count).map(([part, count]) => wvStr("weavero-conn-over-lack", { part, count }, null));
    const note = (text: string) => { wvHtmlEl(doc, "div", "wv-co-note", text, box); };
    if (lack.length) note(wvStr("weavero-conn-over-lacks", { what: listed(lack, "unit") }, null));
    const citing = o.by.get("citing"), early = d.year && citing ? citing.years.reduce((n, y) => n + (y.year < d.year ? y.n : 0), 0) : 0;
    if (early) note(wvStr("weavero-conn-over-early", { count: early, year: String(d.year) }, null));
    for (const l of d.lists) if (l.count > l.rows.length) note(wvStr("weavero-conn-over-partly", { shown: l.rows.length, count: l.count }, null));
}

/** After the three marks, across them: the retracted ones, a filter as the journals are. */
function goneTile(doc: Document, chips: Element, d: WvCoDraw): void {
    const st = d.cf.of.retracted || { inc: [], exc: [] }, n = d.got!.gone;
    if (!n && !wvScopeOn(st)) return;
    const c = wvHtmlEl(doc, "span", "wv-scope-count", undefined, chips) as HTMLElement, mark = wvRtMarkEl(doc, { date: "", url: "", replaced: false });
    for (const a of ["role", "title", "aria-label"]) mark.removeAttribute(a);
    mark.setAttribute("aria-hidden", "true");
    c.append(mark);
    wvHtmlEl(doc, "span", "wv-scope-count-n", n.toLocaleString(Zotero.locale || undefined), c);
    c.setAttribute("data-wv-at", "retracted");
    wvScopeChip(c, "yes", st, wvStr("weavero-conn-over-gone", { count: n }, null), (alt) => d.set((was) => wvCfClick(was, "retracted", "yes", alt)));
}

function values(doc: Document, box: Element, d: WvCoDraw, part: "journal" | "author", most: number, line: boolean): void {
    const st = d.cf.of[part] || { inc: [], exc: [] }, whole = d.got!.o![part].values, there = new Set(whole.map((v) => v.key));
    // What is chosen is always there, also past the first ones.
    const held = new Set([...st.inc, ...st.exc]), all = [...whole, ...Array.from(held).filter((key) => !there.has(key)).map((key) => ({ key, n: 0 }))], l = all.filter((v, i) => i < most || held.has(v.key)), el = wvHtmlEl(doc, "div", "wv-co-vals", undefined, box) as HTMLElement;
    el.setAttribute("data-part", part);
    if (line) el.setAttribute("data-line", "true");
    for (const v of l) {
        const name = d.got!.names.get(part + ":" + v.key) || v.key, x = wvHtmlEl(doc, "span", "wv-co-v", undefined, el) as HTMLElement;
        wvHtmlEl(doc, "span", "wv-co-t", name + " ", x);
        wvHtmlEl(doc, "span", "wv-co-n", v.n.toLocaleString(Zotero.locale || undefined), x);
        x.setAttribute("data-wv-at", part + " " + v.key);
        wvScopeChip(x, v.key, st, name + ": " + wvStr("weavero-conn-over-papers", { count: v.n }, null), (alt) => d.set((was) => wvCfClick(was, part, v.key, alt)));
    }
    if (line || all.length <= l.length) return;
    const more = wvHtmlEl(doc, "span", "wv-co-more", wvStr("weavero-conn-over-more", { count: all.length - l.length }, null), el) as HTMLElement;
    more.setAttribute("data-more", part);
    more.setAttribute("data-wv-at", "more " + part);
    more.setAttribute("role", "button");
    more.setAttribute("tabindex", "0");
    d.press(more, () => { d.more[part] += MORE; d.again(); });
}

function chart(doc: Document, box: Element, d: WvCoDraw, o: WvOverview | null): void {
    const plotH = d.full ? PLOT.full : PLOT.short, plot = wvHtmlEl(doc, "div", "wv-co-plot", undefined, box) as HTMLElement;
    const way = !!d.year;
    if (way) plot.setAttribute("data-way", "true");
    const host = wvHtmlEl(doc, "div", "wv-pp-wkchart", undefined, plot) as HTMLElement, win = doc.defaultView!;
    // Its room held until it is counted.
    if (!o) { host.style.minHeight = "calc(" + (plotH + 14) + "px + 1.0625em)"; return; }
    const years: WvOvYear[] = o.all.years.slice();
    if (way && !years.some((y) => y.year === d.year)) { years.push({ year: d.year, n: 0, pdf: 0, lib: 0, web: 0 }); years.sort((a, b) => a.year - b.year); }
    const inBar = (l: readonly WvOvYear[], b: WvPwBar) => l.reduce((s, y) => (y.year < b.from || y.year > b.to ? s : { n: s.n + y.n, pdf: s.pdf + y.pdf, lib: s.lib + y.lib, web: s.web + y.web }), { n: 0, pdf: 0, lib: 0, web: 0 });
    // A few very old works in one bar: one of 1882 stretched the axis over 145 years (oldbar357, MJT 2026-12-27).
    const from = wvCfOldBar(new Map(years.map((y) => [y.year, y.n])), d.year), before = (form: "long" | "short"): string => wvStr("weavero-conn-over-before", { form, year: String(from) }, null);
    const own = {
        split: d.year || undefined, old: from ? { from, say: before("long"), short: before("short") } : null,
        parts: (b: WvPwBar) => { const s = inBar(years, b); return [{ n: s.pdf, cls: "wv-co-pdf" }, { n: s.lib, cls: "wv-co-lib" }, { n: s.web, cls: "wv-pp-wbar-oa" }]; },
        tip: (b: WvPwBar): WvRichTip => {
            const s = inBar(years, b), t: WvRichTip = { head: wvRichTipHead(b.from === b.to ? String(b.from) : b.from + "–" + b.to) };
            const of = d.lists.map((l) => ({ kind: l.kind, n: inBar((o.by.get(l.kind) || { years: [] }).years, b).n })).filter((x) => x.n);
            t.count = of.length ? listed(of.map((x) => said(x.kind, x.n)), "unit") : wvStr("weavero-conn-over-papers", { count: 0 }, null);
            t.more = ([["pdf", s.pdf], ["nopdf", s.lib], ["web", s.web]] as const).filter(([, n]) => n).map(([kind, count]) =>
                [{ text: wvStr("weavero-refs-chip", { kind, count }, "title"), draw: (at: HTMLElement) => { wvRefsDrawMark(at.ownerDocument, at, kind, { width: 8, height: 8 }, null); } }]);
            return t;
        },
    };
    let drawnAt = 0;
    const draw = (room: number): void => {
        const width = Math.max(60, Math.floor(room) - 6);
        if (width === drawnAt) return;
        drawnAt = width;
        for (const el of Array.from(plot.children)) if (el !== host) el.remove();
        const at = wvPpWorksChartDraw(doc, host, years, width, plotH, undefined, null, own);
        const b = way && at ? at.bars.find((x) => d.year >= x.from && d.year <= x.to) : null;
        marked(host, d.cf);
        wvFitLate(plot, () => {
            if (at && b) mark(doc, plot, d, { x: at.left + b.x + b.w / 2, left: at.left, width: at.width, even: at.bars[0].old ? at.bars[1].sx : 0, plotH });
            wvPpWorksChartPicks(host, d.cf.years.inc);
        });
    };
    fits.set(plot, draw);
    draw(d.room);
    let on: Element | null = null;
    const off = (): void => { if (on) { on = null; wvRichTipHide(win); } };
    host.addEventListener("mousemove", (e) => {
        const slot = (e.target as Element).closest(".wv-pp-wkslot"), tip = slot && wvRichTipOf(slot);
        if (slot === on) return;
        off();
        if (!slot || !tip) return;
        on = slot;
        const r = (slot.querySelector(".wv-pp-wbar") || slot).getBoundingClientRect();
        wvRichTipAt(win, tip, host.getBoundingClientRect(), r.left + r.width / 2, slot);
    });
    host.addEventListener("mouseleave", off);
    host.addEventListener("mousedown", () => { on = null; });
    host.addEventListener("click", (e) => {
        const slot = e.button === 0 && (e.target as Element).closest(".wv-pp-wkslot");
        // A year without papers ends a span, and is nothing to choose alone.
        const none = slot && slot.getAttribute("data-wv-pp-n") === "0";
        if (!slot || (none && !e.shiftKey)) return;
        off();
        d.set((was) => none && !was.years.at ? was : wvCfYear(was, spanOf(slot), { alt: e.altKey, shift: e.shiftKey }));
    });
}

const spanOf = (slot: Element): WvCfSpan => { const from = Number(slot.getAttribute("data-wv-pp-year")); return [from, Number(slot.getAttribute("data-wv-pp-year-to")) || from]; };
/** The years chosen and hidden, on the bars of the chart in `host` (works-chart.ts). */
function marked(host: Element, cf: WvCfState): void {
    const meets = (l: WvCfSpan[], b: WvCfSpan): boolean => l.some((s) => s[0] <= b[1] && b[0] <= s[1]);
    host.setAttribute("data-wv-pp-wfok", "true");
    if (cf.years.inc.length) host.setAttribute("data-wv-pp-fon", "true");
    for (const slot of Array.from(host.querySelectorAll(".wv-pp-wkslot"))) {
        const b = spanOf(slot), s = meets(cf.years.exc, b) ? "out" : meets(cf.years.inc, b) ? "in" : "";
        if (s) slot.setAttribute("data-wv-pp-fstate", s);
    }
}

/** The paper's own year on the chart: the dashed line, what is on its two sides, and its label among the years. */
function mark(doc: Document, plot: HTMLElement, d: WvCoDraw, at: { x: number; left: number; width: number; even: number; plotH: number }): void {
    const H = WAY_H + 10 + at.plotH + 4, end = at.left + at.width;
    const svg = wvSvgEl(doc, "svg", { class: "wv-co-mark", width: end, height: H, viewBox: "0 0 " + end + " " + H, "aria-hidden": "true" }, plot);
    wvSvgEl(doc, "line", { x1: at.x, x2: at.x, y1: 0, y2: H }, svg);
    const ways = d.lists.map((l) => ({ before: l.kind === "references", w: wvHtmlEl(doc, "span", "wv-co-way", wvStr("weavero-conn-over-way", { kind: l.kind }, null), plot) as HTMLElement }));
    const axis = plot.querySelector(".wv-pp-wkaxis"), me = axis && wvHtmlEl(doc, "span", "wv-co-this", at.width + at.left > 240 ? wvStr("weavero-conn-over-this", { year: String(d.year) }, null) : String(d.year), axis) as HTMLElement;
    // All is there: read together, then written, so that the window is laid out once for it.
    const wides = ways.map(({ w }) => w.getBoundingClientRect().width);
    const peaks = Array.from(plot.querySelectorAll(".wv-pp-wkpeak")), nums = [...peaks, ...Array.from(plot.querySelectorAll(".wv-pp-wklast, .wv-pp-wkold"))], base = plot.getBoundingClientRect().left;
    const box = (el: Element): [number, number] => { const r = el.getBoundingClientRect(); return [r.left - base, r.right - base]; };
    const boxes = new Map(nums.map((n) => [n, box(n)]));
    const left0 = axis ? axis.getBoundingClientRect().left : 0, meWide = me ? me.getBoundingClientRect().width : 0;
    const years = axis ? Array.from(axis.children).filter((el) => el !== me && !el.classList.contains("wv-pp-wktick")).map((el) => ({ el, r: el.getBoundingClientRect() })) : [];
    ways.forEach(({ before, w }, i) => {
        const wide = wides[i];
        const x = before ? at.x - 5 - wide : at.x + 6;
        // No room on its side: left out; nor over the bar of the oldest works, where the axis is cut (`even`: where it goes on).
        if (x < (at.even && at.left + at.even) || x + wide > end) w.remove(); else w.style.left = x + "px";
    });
    // The tallest bars' numbers beside the line, not under it.
    peaks.forEach((p, i) => {
        const x = wvConnPeakAt(boxes.get(p)!, at.x, [at.left, end], nums.filter((n) => n !== p).map((n) => boxes.get(n)!));
        if (x === null) return;
        p.setAttribute("text-anchor", "start");
        p.setAttribute("x", String(x - at.left));
        if (i < peaks.length - 1) boxes.set(p, box(p));
    });
    if (!axis || !me) return;
    const old = axis.querySelector("[data-wv-pp-before]"), own = at.x - at.left;
    let wide = meWide, x = 0;
    const lay = (): void => { x = Math.max(0, Math.min(at.width - wide, own - wide / 2)); };
    const put = (say: string): void => { me.textContent = say; wide = me.getBoundingClientRect().width; lay(); };
    lay();
    // What is under the bar of the oldest stays, in few words if need be; this one too, then goes to the right of it, where that is still by its line.
    if (old) {
        const end = (): number => old.getBoundingClientRect().right - left0 + 5;
        if (end() > x) { old.textContent = old.getAttribute("data-wv-pp-before"); const y = years.find((k) => k.el === old); if (y) y.r = old.getBoundingClientRect(); }
        for (const say of [me.textContent!, String(d.year)]) {
            if (end() <= x) break;
            put(say);
            if (end() > x && end() <= own + 8 && end() + wide <= at.width) x = end();
        }
    }
    me.style.left = x + "px";
    me.setAttribute("data-wv-pp-own", String(d.year));
    // The years it would touch give way.
    for (const { el, r } of years) {
        if (r.left - left0 < x + wide + 5 && r.right - left0 > x - 5) el.remove();
    }
}
