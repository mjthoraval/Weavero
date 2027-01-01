// What is chosen in the Library Overview, and what a click does to it. No index, no document: keys alone (lib/libover-types.ts).
// As everywhere in Weavero: a click keeps only this, another one adds, Alt+click hides, a click brings a hidden one back (lib/tri-state.ts); the
// years as in the Connections window's filter (lib/conn-filter.ts).

import { wvCfNone, wvCfYear } from "./conn-filter";
import type { WvCfSpan } from "./conn-filter";
import { WV_LO_ANY, WV_LO_CARDS, WV_LO_CLOCKS, WV_LO_ENDS, WV_LO_LAYOUTS, WV_LO_LISTS, WV_LO_REVIEW, WV_LO_SMALL, WV_LO_TAGS } from "./libover-types";
import type { WvLoClock, WvLoColumn, WvLoCounting, WvLoLayout, WvLoList, WvLoLook, WvLoOrder, WvLoPick, WvLoPlaceOf, WvLoSaved, WvLoScope, WvLoSmall, WvLoState, WvLoYears } from "./libover-types";
import { wvScopeNext, wvScopePass, wvTileNext } from "./scope-chip";
import type { WvScopeState } from "./scope-chip";
import type { WvTriHow } from "./tri-state";

type Part = Pick<WvLoCounting, "state" | "look" | "saved" | "click" | "turn" | "others" | "othersOn" | "years" | "picks" | "drop" | "clear" | "position" | "counts" | "posWord">;
type Valued = WvLoList | WvLoSmall;
const VALUED: readonly Valued[] = [...WV_LO_LISTS, ...WV_LO_SMALL];
const ORDERS: readonly WvLoOrder[] = ["n", "cited", "name"];
const COLUMNS: readonly WvLoColumn[] = ["mark", "title", "creator", "year", "pub", "added", "cited", "lacks"];

const noYears = (): WvLoYears => ({ inc: [], exc: [], at: null });
const nothing = (): Pick<WvLoState, "years" | "of"> => ({
    years: { pub: noYears(), add: noYears(), mod: noYears() },
    of: { au: { inc: [], exc: [] }, jo: { inc: [], exc: [] }, co: { inc: [], exc: [] }, tag: { inc: [], exc: [] }, pdf: { inc: [], exc: [] }, type: { inc: [], exc: [] }, ann: { inc: [], exc: [] }, todo: { inc: [], exc: [] } },
});
const state = (): WvLoState => ({ q: "", pos: { inc: [], exc: [] }, aside: false, ...nothing() });
/** Papers Below, until the user has chosen a place (MJT 2026-12-29). */
const look = (): WvLoLook => ({ layout: "above", low: "add", third: "co", kind: "type", tags: { inc: [], exc: [] }, order: { au: "n", jo: "n", co: "n", tag: "n" }, small: true, dense: false, papers: { by: "year", down: true }, size: {}, facts: { open: {}, cards: {}, wide: 0 }, pane: { shut: {}, wide: 0, high: 0 } });

// ---- what a file gives ---------------------------------------------------------------------------

type Loose = Record<string, unknown>;
const loose = (x: unknown): Loose => (x && typeof x === "object" && !Array.isArray(x) ? x as Loose : {});
const one = <T extends string>(x: unknown, of: readonly T[], or: T): T => (of.includes(x as T) ? x as T : or);
const listOf = (x: unknown): unknown[] => (Array.isArray(x) ? x as unknown[] : []);
const keys = (x: unknown): string[] => Array.from(new Set(listOf(x).filter((k): k is string => typeof k === "string" && !!k)));
function span(x: unknown): WvCfSpan | null {
    const l = listOf(x);
    if (l.length !== 2 || !l.every((y) => Number.isInteger(y) && (y as number) >= 0)) return null;
    const [lo, hi] = l as WvCfSpan;
    // The papers without a date are a span of their own, never the start of one.
    return lo <= hi && (lo > 0 || hi === 0) ? [lo, hi] : null;
}
const spans = (x: unknown): WvCfSpan[] => listOf(x).map(span).filter((s): s is WvCfSpan => !!s);

/** Of two tiles. Before 1.4.0-libover.15 one word: the one shown alone, or "any", "all". */
function tiles(x: unknown, of: readonly string[]): WvScopeState {
    const s = typeof x === "string" ? { inc: [x] } : loose(x), l = (y: unknown): string[] => keys(y).filter((k) => of.includes(k)), inc = l(s.inc);
    return { inc, exc: inc.length ? [] : l(s.exc) };
}

function savedScope(x: unknown): WvLoScope | null {
    const s = loose(x);
    if (!Number.isInteger(s.lib) || (s.lib as number) < 0) return null;
    const out: WvLoScope = { lib: s.lib as number };
    if (typeof s.coll === "string" && s.coll && out.lib) { out.coll = s.coll; out.sub = s.sub === true; }
    return out;
}
function savedState(x: unknown): WvLoState {
    const s = loose(x), years = loose(s.years), of = loose(s.of), out = state();
    if (typeof s.q === "string") out.q = s.q;
    out.pos = tiles(s.pos, WV_LO_ENDS);
    out.aside = s.aside === true;
    for (const c of WV_LO_CLOCKS) { const y = loose(years[c]); out.years[c] = { inc: spans(y.inc), exc: spans(y.exc), at: span(y.at) }; }
    for (const g of VALUED) { const v = loose(of[g]), inc = keys(v.inc); out.of[g] = { inc, exc: keys(v.exc).filter((k) => !inc.includes(k)) }; }
    return placed(out);
}
function savedLook(x: unknown): WvLoLook {
    const s = loose(x), order = loose(s.order), papers = loose(s.papers), size = loose(s.size), facts = loose(s.facts), open = loose(facts.open), cards = loose(facts.cards), pane = loose(s.pane), shut = loose(pane.shut), out = look(), px = (v: unknown): number => (typeof v === "number" && v > 0 && isFinite(v) ? Math.round(v) : 0);
    out.layout = one(s.layout, WV_LO_LAYOUTS, out.layout);
    out.low = one(s.low, ["add", "mod"] as const, out.low);
    out.third = one(s.third, ["co", "tag"] as const, out.third);
    out.kind = one(s.kind, ["type", "todo"] as const, out.kind);
    out.tags = tiles(s.tags, WV_LO_TAGS);
    for (const l of WV_LO_LISTS) out.order[l] = one(order[l], ORDERS, out.order[l]);
    if (typeof s.small === "boolean") out.small = s.small;
    out.dense = s.dense === true;
    if (COLUMNS.includes(papers.by as WvLoColumn)) out.papers = { by: papers.by as WvLoColumn, down: papers.down === true };
    for (const l of WV_LO_LAYOUTS) { const v = size[l]; if (typeof v === "number" && v > 0 && v < 1) (out.size as Record<WvLoLayout, number>)[l] = v; }
    for (const l of WV_LO_LAYOUTS) { const v = open[l]; if (typeof v === "boolean") out.facts.open[l] = v; }
    for (const k of WV_LO_CARDS) { const v = cards[k]; if (typeof v === "boolean") out.facts.cards[k] = v; }
    out.facts.wide = px(facts.wide);
    for (const l of WV_LO_LAYOUTS) { const v = shut[l]; if (typeof v === "boolean") out.pane.shut[l] = v; }
    out.pane.wide = px(pane.wide);
    out.pane.high = px(pane.high);
    return out;
}
function saved(x: unknown): WvLoSaved | null {
    const s = loose(x), scope = savedScope(s.scope);
    return scope && { scope, st: savedState(s.st), look: savedLook(s.look) };
}

// ---- what a click does ---------------------------------------------------------------------------

const withOf = (st: WvLoState, g: Valued, v: WvScopeState): WvLoState => ({ ...st, of: { ...st.of, [g]: v } });
const withYears = (st: WvLoState, c: WvLoClock, y: WvLoYears): WvLoState => ({ ...st, years: { ...st.years, [c]: y } });

const noDate = (s: WvCfSpan | null): boolean => !!s && s[1] === 0;
const meet = (a: WvCfSpan, b: WvCfSpan): boolean => a[0] <= b[1] && b[0] <= a[1];

function years(st: WvLoState, clock: WvLoClock, bar: WvCfSpan, how: { alt: boolean; shift: boolean; drag: boolean }): WvLoState {
    const Y = st.years[clock];
    if (how.drag) {
        if (!how.alt) return withYears(st, clock, { inc: [bar], exc: [], at: bar });
        // Hidden, inside the years chosen too, as a click on one bar does (wvCfYear); joined with the hidden periods it meets, or their other years would come back: now, or at a Shift+click that went on from `bar` alone.
        const all = Y.exc.filter((s) => meet(s, bar)).reduce((a, s): WvCfSpan => [Math.min(a[0], s[0]), Math.max(a[1], s[1])], bar);
        return withYears(st, clock, { inc: Y.inc.filter((s) => s[0] < bar[0] || s[1] > bar[1]), exc: [...Y.exc.filter((s) => !meet(s, bar)), all], at: all });
    }
    // From "No Date", or to it, no span: 0 to 2015 would take the papers without a date along.
    const shift = how.shift && !noDate(bar) && !noDate(Y.at);
    return withYears(st, clock, wvCfYear({ ...wvCfNone(), years: Y }, bar, { alt: how.alt, shift }).years);
}

function picks(st: WvLoState): WvLoPick[] {
    const out: WvLoPick[] = [];
    if (st.q.trim()) out.push({ group: "q", key: st.q.trim(), out: false });
    if (st.aside) out.push({ group: "aside", key: "", out: true });
    for (const c of WV_LO_CLOCKS) for (const [l, hid] of [[st.years[c].inc, false], [st.years[c].exc, true]] as const) {
        for (const s of l.slice().sort((a, b) => a[0] - b[0])) out.push({ group: c, key: s.join("-"), out: hid, span: s });
    }
    for (const g of VALUED) for (const [l, hid] of [[st.of[g].inc, false], [st.of[g].exc, true]] as const) for (const key of l) out.push({ group: g, key, out: hid });
    return out;
}
const isClock = (g: WvLoPick["group"]): g is WvLoClock => (WV_LO_CLOCKS as readonly string[]).includes(g);
function drop(st: WvLoState, p: WvLoPick): WvLoState {
    if (p.group === "q") return { ...st, q: "" };
    if (p.group === "aside") return { ...st, aside: false };
    if (isClock(p.group)) {
        const Y = st.years[p.group], less = (l: WvCfSpan[], hid: boolean): WvCfSpan[] => (hid === p.out ? l.filter((s) => s.join("-") !== p.key) : l);
        // A Shift+click starts where a bar was pressed: not from years let go.
        return withYears(st, p.group, { inc: less(Y.inc, false), exc: less(Y.exc, true), at: Y.at && p.span && meet(Y.at, p.span) ? null : Y.at });
    }
    const s = st.of[p.group], less = (l: string[]): string[] => l.filter((k) => k !== p.key);
    return withOf(st, p.group, p.out ? { inc: s.inc, exc: less(s.exc) } : { inc: less(s.inc), exc: s.exc });
}

const counts = (st: WvLoState, place: WvLoPlaceOf): boolean => wvScopePass(st.pos, place, false);
function posWord(st: WvLoState): ReturnType<WvLoCounting["posWord"]> {
    const first = counts(st, "first"), last = counts(st, "last");
    return counts(st, "mid") ? (first ? (last ? "" : "not-last") : last ? "not-first" : "neither") : first ? (last ? "both" : "first") : "last";
}
/** Without what no paper can be any more under these places. */
function placed(st: WvLoState): WvLoState {
    const s = st.of.au, first = counts(st, "first"), gone = [...(first ? ["only"] : []), ...(first || counts(st, "last") ? ["two"] : [])], less = (l: string[]): string[] => l.filter((k) => !gone.includes(k));
    return withOf(st, "au", { inc: less(s.inc), exc: less(s.exc) });
}
const position = (st: WvLoState, end: typeof WV_LO_ENDS[number], how: WvTriHow): WvLoState => placed({ ...st, pos: wvTileNext(st.pos, end, how) });

/** Reviews are journal articles: beside "Journal Article" chosen they would add nothing, so the one takes the other's place; one that only
 *  comes back from hidden is not chosen, and takes none. What else is hidden stays so: the row's number says it (lib/libover-count.ts). The same for
 *  "Incomplete" and one thing that is missing: each takes the other's place. */
function click(st: WvLoState, group: Valued, key: string, alt: boolean): WvLoState {
    const next = wvScopeNext(st.of[group], key, alt);
    if (group === "todo" && next.inc.includes(key)) return withOf(st, group, { inc: next.inc.filter((k) => (k === WV_LO_ANY) === (key === WV_LO_ANY)), exc: next.exc });
    const other = group === "type" ? (key === WV_LO_REVIEW ? "journalArticle" : key === "journalArticle" ? WV_LO_REVIEW : "") : "";
    return withOf(st, group, other && next.inc.includes(key) ? { inc: next.inc.filter((k) => k !== other), exc: next.exc } : next);
}

/** One control, one rule on every page (modules/type-row.ts; MJT 2026-12-30: "I would expect switching rather than adding, with adding done by
 *  Ctrl+click"): a click shows only this one, the same again lets go of it; `add` is what a second click does elsewhere here. */
function turn(st: WvLoState, group: WvLoSmall, key: string, how: { alt: boolean; add: boolean }): WvLoState {
    const { inc, exc } = st.of[group], alone = !inc.length || (inc.length === 1 && inc[0] === key);
    if (how.alt || how.add || alone || exc.includes(key)) return click(st, group, key, how.alt);
    return withOf(st, group, { inc: [key], exc: [] });
}

const ARTICLE = "journalArticle";
const othersOn = (st: WvLoState): boolean => st.of.type.inc.includes(ARTICLE) && st.of.type.exc.includes(WV_LO_REVIEW);
function others(st: WvLoState): WvLoState {
    const { inc, exc } = st.of.type, on = othersOn(st), less = (l: string[]): string[] => l.filter((k) => k !== ARTICLE && k !== WV_LO_REVIEW);
    return withOf(st, "type", on ? { inc: less(inc), exc: less(exc) } : { inc: [...less(inc), ARTICLE], exc: [...less(exc), WV_LO_REVIEW] });
}

export const wvLoState: Part = {
    state, look, saved, click, turn, others, othersOn, years, picks, drop, position, counts, posWord,
    clear: (st) => ({ ...state(), pos: st.pos }),
};
