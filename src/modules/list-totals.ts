// Module: how often each paper of an item-pane list -- References, Citing Papers -- is cited in all, by OpenAlex's count, for the order
// "Cited in all (OpenAlex)" and the number at the end of each line (list-filter.ts; MJT 2026-12-31 06:40, option A of
// work/mockups/cited-counts-2026-12-31). Looked up, asked for and kept by the Connections window's code (totals-store.ts): one store,
// one request.
//
// WHEN OPENALEX IS ASKED (the master, 2026-12-31): only while that order is chosen; once for each paper opened, 100 DOIs in a request,
// kept 30 days; by itself only where "Ask OpenAlex for citing papers automatically" is on (_wvCbOaAuto), else for the paper in front,
// on the click alone; never while OpenAlex is off. After a failure not again by itself for that paper: the order clicked again does.
//
// The state is one a PAPER, not one a list drawn: the same paper in two windows is asked for once.

import { wvNetOn } from "../lib/net-gate";
import type { WvWtKnown } from "../lib/work-totals";
import { wvWtFind, wvWtKeep, wvWtLacks } from "./totals-store";
import type { WvWtHost } from "./totals-store";

/** What a list hands over (WvLfList.tot). */
export interface WvLfTot {
    list: "references" | "citing";
    /** All of its rows, also those its filters leave out. */
    rows: unknown[];
    /** The names by which a row's paper can be asked for -- its DOI, OpenAlex's id --, the surest first; none: not to be known. */
    keys(row: unknown): string[];
    /** The number the list's own answer brought. */
    gave?(row: unknown): WvWtKnown | null;
    /** May OpenAlex be asked for these papers? Not where their numbers come with the list. */
    ask: boolean;
    /** The list's own answer was kept from before it brought numbers. */
    old?: boolean;
}
/** Why a paper has no number: no DOI; OpenAlex does not have it; it is being asked, did not answer, is turned off, is asked on a click
 *  only, was not asked; the list's own answer has none. */
export type WvLtNone = "nodoi" | "none" | "busy" | "failed" | "off" | "click" | "unasked" | "list";
/** A paper's list now. `todo`: something is to be looked for (wvLtRun); `busy`: that is said in place of the numbers; `some`: a number
 *  is known; `gen` moves with each lot that comes. */
export interface WvLtNow { todo: boolean; busy: boolean; some: boolean; failed: string; gen: number }

interface Paper { pressed: boolean; failed: string; run: Promise<void> | null; gen: number }
let papers: Map<string, Paper> = new Map(), known: Map<string, WvWtKnown> = new Map(), looked: Set<string> = new Set(), answered: Set<string> = new Set(), at = 0;

/** Everything in memory forgotten: destroy(), Built Data removed, the suite. */
export function wvLtDrop(): void { papers = new Map(); known = new Map(); looked = new Set(); answered = new Set(); }

function paperOf(item: number, tot: WvLfTot): Paper {
    const key = tot.list + item;
    let p = papers.get(key);
    if (!p) papers.set(key, p = { pressed: false, failed: "", run: null, gen: 0 });
    return p;
}
const nameOf = (keys: string[]): string => keys.join(" ");
const seen = (k: string): WvWtKnown | undefined => known.get(k);
const may = (P: WvWtHost, p: Paper, tot: WvLfTot): boolean => tot.ask && wvNetOn("openalex") && !p.failed && (p.pressed || P._wvCbOaAuto());

/** The number of `row`'s paper, null when it is not known. */
export function wvLtOf(tot: WvLfTot, row: unknown): WvWtKnown | null {
    const own = tot.gave ? tot.gave(row) : null;
    if (own && own.n >= 0) return own;
    return tot.keys(row).map(seen).find((v) => !!v && v.n >= 0) || null;
}

/** The papers still to be looked for: in what is kept, or, where it may, by OpenAlex. */
function missing(P: WvWtHost, p: Paper, tot: WvLfTot): string[][] {
    const asks = may(P, p, tot);
    return tot.rows.filter((r) => !(tot.gave && tot.gave(r))).map((r) => tot.keys(r))
        .filter((keys) => keys.length > 0 && wvWtLacks(keys, seen, asks) && ((asks && !answered.has(nameOf(keys))) || keys.some((k) => !looked.has(k))));
}

/** Built Data was removed: what is known here came from there. */
function fresh(P: WvWtHost): void { if ((P._wvCbEpoch || 0) !== at) { wvLtDrop(); at = P._wvCbEpoch || 0; } }

export function wvLtNow(P: WvWtHost, item: number, tot: WvLfTot): WvLtNow {
    fresh(P);
    const p = paperOf(item, tot), todo = p.run === null && missing(P, p, tot).length > 0;
    // Nothing to ask for: a press is no leave to ask later, by itself.
    if (tot.ask && p.run === null && !todo) p.pressed = false;
    return { todo, busy: p.run !== null || todo, some: tot.rows.some((r) => !!wvLtOf(tot, r)), failed: p.failed, gen: p.gen };
}

/** The user chose the order, or chose it again, with this paper in front. */
export function wvLtPress(P: WvWtHost, item: number, tot: WvLfTot): void {
    fresh(P);
    const p = paperOf(item, tot);
    p.pressed = true;
    p.failed = "";
    for (const r of tot.rows) answered.delete(nameOf(tot.keys(r)));
}

/** What is missing is looked for, then asked for; ends when it is known, or not to be had. */
export function wvLtRun(P: WvWtHost, item: number, tot: WvLfTot): Promise<void> {
    const p = paperOf(item, tot);
    if (p.run !== null) return p.run;
    const l = missing(P, p, tot), got: Map<string, WvWtKnown> = new Map(), epoch = P._wvCbEpoch || 0, mine = papers, pressed = p.pressed && tot.ask;
    // Shown all at once, at the end: `got` until then.
    const run = wvWtFind(P, l.map((keys) => ({ keys, may: () => may(P, p, tot) })), { got, seen: (k) => got.get(k) || seen(k), looked, on: () => !P._wvDestroyed && papers === mine })
        .then((asked) => { if (asked) { for (const keys of l) answered.add(nameOf(keys)); wvWtKeep(P, epoch); } },
            (e: unknown) => {
                p.failed = "failed";
                Zotero.debug("[Weavero] numbers of citations: OpenAlex did not answer (" + (e instanceof Error ? e.message : "") + ")");
                if (got.size) wvWtKeep(P, epoch);
            })
        .then(() => {
            p.run = null;
            // The click was for this time; one made since, while only what is kept was read, is for the next.
            if (pressed) p.pressed = false;
            if (papers !== mine) return;
            for (const [k, v] of got) known.set(k, v);
            p.gen++;
        });
    p.run = run;
    return run;
}

/** Why `row`'s paper has no number. */
export function wvLtWhy(P: WvWtHost, item: number, tot: WvLfTot, row: unknown): WvLtNone {
    const p = paperOf(item, tot), keys = tot.keys(row);
    if (!tot.ask) return "list";
    if (!keys.length) return "nodoi";
    if (keys.every((k) => { const v = seen(k); return !!v && v.n < 0; })) return "none";
    if (p.run !== null) return "busy";
    if (!wvNetOn("openalex")) return "off";
    if (p.failed) return "failed";
    return P._wvCbOaAuto() ? "unasked" : "click";
}
