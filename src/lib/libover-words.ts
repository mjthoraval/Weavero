// What the user was collecting, month by month: of a month in which many more papers were added than around it, the words of their titles that
// stand out against the rest. A hint, not a classification: two words are preferred, one that is everywhere in the library says nothing.
// Pure, in steps (the titles of a big library are a second of work). Shown by modules/libover-facts.ts as a card of the facts, and by the bars of the
// years added (modules/libover-chart.ts) in their readout.

import type { WvLoBase, WvLoIndex } from "./libover-types";
import { wvStepClock } from "./ref-citedby";
import type { WvSteps } from "./steps";

/** `month`: 201204; `text`: the words as most titles write them; `find`: what finds them in a title, in the singular too; in `n` of the `all` titles added in it. */
export interface WvLoWord { month: number; text: string; find: string; n: number; all: number }

/** A month speaks when it has so many papers and so many times the median of the six months before and after; its words are in so many titles. */
const MONTH = { papers: 60, times: 1.8, around: 6, titles: 10 };
/** How far from chance (a z score), and what a second word is worth. */
const STANDS = 3, TWO = 1.35;
const STOP = new Set(("the of and in on a an for with by to from at its using use used study studies effect effects between via under into is as during two three some new their through based over within are how that not or be can this which part review "
    + "experimental experiments experiment numerical investigation investigations theory theoretical simulation simulations approach high low method methods model models modeling modelling introduction small large analysis case role one non "
    + "une et des le les du en un dans sur pour par aux der die das und von mit zur los las una del con per nel della").split(" "));
/** The singular: the last "s" off, where four letters stay and it is no part of the word (mass, porous, axis). The search finds a word anywhere:
 *  "ga" for "gas" is in "organic", "ion" for "ions" in "simulation". */
const stem = (w: string): string => w.replace(/(?<=\p{L}{3}[^siu\P{L}])s(?!\p{L})/gu, "");

/** The words of a title and its pairs of neighbours, each once. */
export function wvLoTerms(title: string): string[] {
    const out: Set<string> = new Set();
    for (const seg of title.toLowerCase().split(/[^\p{L}\p{M}\p{N}\s'’-]+/u)) {
        const w = seg.match(/[\p{L}\p{M}]+/gu) || [], says = (x: string | undefined): boolean => !!x && x.length > 2 && !STOP.has(x);
        w.forEach((x, i) => {
            if (!says(x)) return;
            if (x.length > 3) out.add(x);
            if (says(w[i + 1])) out.add(x + " " + w[i + 1]);
        });
    }
    return Array.from(out);
}
const median = (l: number[]): number => { const s = l.slice().sort((a, b) => a - b), k = s.length >> 1; return !s.length ? 0 : s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

/** The papers by the month they were added in, years times 12 and the month; `loud`: the months of many more papers than around them. */
function monthsOf(ix: WvLoIndex, b: WvLoBase): { in_: Map<number, number[]>; loud: number[] } {
    const in_: Map<number, number[]> = new Map(), at = (day: number): number => Math.floor(day / 10000) * 12 + (Math.floor(day / 100) % 100) - 1;
    for (const p of b.papers) if (ix.added[p]) { const m = at(ix.added[p]), l = in_.get(m); if (l) l.push(p); else in_.set(m, [p]); }
    const months = Array.from(in_.keys()), lo = Math.min(...months), hi = Math.max(...months), loud = months.filter((m) => {
        const near: number[] = [];
        for (let d = -MONTH.around; d <= MONTH.around; d++) if (d && m + d >= lo && m + d <= hi) near.push(in_.get(m + d)?.length || 0);
        const n = in_.get(m)!.length;
        return n >= MONTH.papers && n > MONTH.times * median(near);
    });
    return { in_, loud };
}
const named = (m: number): number => Math.floor(m / 12) * 100 + (m % 12) + 1;
/** The months that may say something, the newest first (201204): known from their numbers alone, before a title is read. */
export function wvLoLoud(ix: WvLoIndex, b: WvLoBase): number[] { return monthsOf(ix, b).loud.map(named).sort((x, y) => y - x); }

/** A line of the card: a month and what stands out in it, null while the titles are read. */
export interface WvLoTopic { month: number; word: WvLoWord | null }
/** The lines of the card, the newest first. Until the words are `read`, the `loud` months keep their place. */
export function wvLoTopics(words: readonly WvLoWord[], read: boolean, loud: readonly number[]): WvLoTopic[] {
    return read ? words.map((word) => ({ month: word.month, word })).sort((x, y) => y.month - x.month) : loud.map((month) => ({ month, word: null }));
}
/** Topics shown before "+N"; where the pane is low, at least so many. */
const MOST = 8, FEWEST = 3;
/** How many of the card's `n` topics are shown where `over` lines are too many. With all of them in sight "+N" is a line more: it is worth it only for two of them at least. */
export function wvLoTopicsShown(n: number, over: number): number {
    const all = n <= MOST, k = Math.max(FEWEST, Math.min(n, MOST) - over - (all && over > 0 ? 1 : 0));
    return all && k >= n - 1 ? n : k;
}
/** Of the years `lo` to `hi`, the `most` months that stand out most, in the order of time. */
export function wvLoTopicsIn(words: readonly WvLoWord[], lo: number, hi: number, most: number): WvLoWord[] {
    return words.filter((w) => { const y = Math.floor(w.month / 100); return y >= lo && y <= hi; }).slice(0, most).sort((x, y) => x.month - y.month);
}

/** The months that say something, those that stand out most first; no two with the same words. */
export function* wvLoWordsSteps(ix: WvLoIndex, b: WvLoBase): WvSteps<WvLoWord[]> {
    const clk = wvStepClock(), { in_, loud } = monthsOf(ix, b);
    if (!loud.length) return [];
    const every: Map<string, number> = new Map(), forms: Map<string, Map<string, number>> = new Map(), plain: Set<string> = new Set(), termsOf: Map<number, string[]> = new Map(), wanted = new Set(loud.flatMap((m) => in_.get(m)!));
    for (const p of b.papers) {
        if (clk.due()) { yield; clk.resumed(); }
        const mine: Set<string> = new Set();
        for (const w of wvLoTerms(ix.title[p])) {
            const s = stem(w);
            mine.add(s);
            if (s === w) plain.add(s);
            if (wanted.has(p) && s !== w) { let f = forms.get(s); if (!f) forms.set(s, f = new Map()); f.set(w, (f.get(w) || 0) + 1); }
        }
        for (const s of mine) every.set(s, (every.get(s) || 0) + 1);
        if (wanted.has(p)) termsOf.set(p, Array.from(mine));
    }
    const out: Array<WvLoWord & { z: number }> = [], N = b.papers.length;
    for (const m of loud) {
        const l = in_.get(m)!, n = l.length, count: Map<string, number> = new Map();
        for (const p of l) { if (clk.due()) { yield; clk.resumed(); } for (const s of termsOf.get(p) || []) count.set(s, (count.get(s) || 0) + 1); }
        let best: { s: string; a: number; z: number } | null = null;
        for (const [s, a] of count) {
            if (a < MONTH.titles) continue;
            // The log of the odds here over those elsewhere, by its own spread: titles with it and without, here and elsewhere.
            const c = every.get(s)! - a, t = [a, n - a, c, N - n - c].map((x) => x + 0.5), z = Math.log((t[0] * t[3]) / (t[1] * t[2])) / Math.sqrt(t.reduce((sum, x) => sum + 1 / x, 0));
            if (z <= STANDS) continue;
            const v = z * (s.includes(" ") ? TWO : 1);
            if (!best || v > best.z || (v === best.z && s < best.s)) best = { s, a, z: v };
        }
        if (!best) continue;
        const f = Array.from(forms.get(best.s) || []).sort((x, y) => y[1] - x[1])[0], other = f ? f[1] : 0, text = f && other * 2 >= best.a ? f[0] : best.s;
        // The singular is looked for where it is there to be found: "chao" for "chaos" would find an author.
        const own = forms.get(best.s), find = own && own.size === 1 && !plain.has(best.s) ? f[0] : best.s;
        out.push({ month: named(m), text: text[0].toUpperCase() + text.slice(1), find, n: best.a, all: n, z: best.z });
    }
    const said: Set<string> = new Set();
    return out.sort((x, y) => y.z - x.z || x.month - y.month).filter((w) => !said.has(w.find) && !!said.add(w.find)).map(({ z: _z, ...w }) => w);
}
