// Generated inputs for the unit tests: a property that must hold for EVERY input is tried on many made-up ones.
//
//   holds("a sorted list keeps its rows", (d) => d.list(() => d.int(0, 9), 12), (rows) => { expect(...) });
//
// `make` draws an input from `d`; `check` throws (or returns false) when the property does not hold for it. It may be async.
// - The same inputs at every run: the seed is fixed (SEED, mixed with the property's name) and so is the number of
//   inputs -- never a time, so that a slow computer tries no fewer and the suite is never red by chance.
// - A failure is made small before it is shown, and says how to see it again:
//       WV_GEN_SEED=<seed> WV_GEN_CASE=<case> npm run test:gen
// - By hand, with new inputs each time: `npm run test:gen` (WV_GEN_MS: milliseconds for each property, 5000 by default). The
//   seeds already tried are in gen-seeds.txt: no two seeds share an input.
//
// How it is made small: `d` hands out whole numbers and records them; an input IS its row of numbers. A shorter row, or
// one of lower numbers, gives a simpler input, whatever `make` does with it: 0 stands for the simplest choice (the end of
// a list, the first of a choice), and a row that is too short goes on with 0. So `make` must draw from `d` alone: no
// Math.random, no clock. (The idea is Hypothesis'; no package is used.)

// @ts-ignore
import { env } from "node:process";

const ENV: Record<string, string | undefined> = env;
/** The seed of the normal run. Another one gives other inputs: change it only on purpose. */
const SEED = 20261231;
/** How many inputs a property is tried on in the normal run. */
const RUNS = 300;
/** How many simpler inputs are tried, at most, to make a failure small. */
const SHRINKS = 3000;

/** What `make` draws its input from. */
export class Draw {
    /** The numbers handed out, in order. */
    readonly row: number[] = [];
    /** `next(n)`: a whole number from 0 to n - 1. */
    constructor(private readonly next: (n: number) => number) {}
    /** From 0 to n - 1; 0 is the simplest. */
    below(n: number): number {
        const v = Math.min(Math.max(0, Math.floor(this.next(n))), Math.max(0, n - 1));
        this.row.push(v);
        return v;
    }
    /** From lo to hi, both included; lo is the simplest. */
    int(lo: number, hi: number): number { return lo + this.below(hi - lo + 1); }
    /** True `inTen` times in ten; false is the simplest. */
    yes(inTen = 5): boolean { return this.below(10) >= 10 - inTen; }
    /** One of `list`; the first is the simplest. */
    of<T>(list: readonly T[]): T { return list[this.below(list.length)]; }
    /** At most `most` things, at least `least`; the shorter the simpler. */
    list<T>(one: (i: number) => T, most: number, least = 0): T[] {
        const out: T[] = [], go = 2 + Math.floor(most / 2);
        while (out.length < most && (out.length < least || this.below(go) > 0)) out.push(one(out.length));
        return out;
    }
    /** A text of at most `most` pieces, each one of `from` (its characters, or a list of pieces). */
    text(from: string | readonly string[], most: number, least = 0): string {
        const l = typeof from === "string" ? Array.from(from) : from;
        return this.list(() => this.of(l), most, least).join("");
    }
    /** `list` in another order; as it is, the simplest. */
    shuffled<T>(list: readonly T[]): T[] {
        const from = list.slice(), out: T[] = [];
        while (from.length) out.push(from.splice(this.below(from.length), 1)[0]);
        return out;
    }
    /** Some of `list`, in its order; none, the simplest. */
    some<T>(list: readonly T[], inTen = 5): T[] { return list.filter(() => this.yes(inTen)); }
}

/** Numbers that look like chance, the same for the same seed (mulberry32). */
function chance(seed: number): (n: number) => number {
    let a = seed >>> 0;
    return (n) => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
    };
}

/** A name as a number (FNV-1a): each property has its own inputs, and keeps them when another one is added. */
function hash(s: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    return h >>> 0;
}

/** One input tried: the numbers it was made of, and what was wrong with it. */
interface Tried<T> { row: number[]; value: T; error: Error | null }

async function attempt<T>(next: (n: number) => number, make: (d: Draw) => T, check: (v: T) => unknown): Promise<Tried<T>> {
    const d = new Draw(next), value = make(d);
    let error: Error | null = null;
    try { if (await check(value) === false) error = new Error("the property does not hold"); }
    catch (e) { error = e instanceof Error ? e : new Error(String(e)); }
    return { row: d.row, value, error };
}

/** Is `a` a simpler row than `b`: shorter, or as long and lower at the first place where they differ? */
function simpler(a: readonly number[], b: readonly number[]): boolean {
    if (a.length !== b.length) return a.length < b.length;
    const i = a.findIndex((v, k) => v !== b[k]);
    return i >= 0 && a[i] < b[i];
}

/** The simplest input found that fails as `first` does (not always for the same reason). */
async function small<T>(first: Tried<T>, make: (d: Draw) => T, check: (v: T) => unknown): Promise<Tried<T>> {
    let best = first, left = SHRINKS;
    const better = async (row: number[]): Promise<boolean> => {
        if (left-- <= 0) return false;
        let i = 0, t: Tried<T>;
        try { t = await attempt(() => row[i++] ?? 0, make, check); }
        catch { return false; }   // `make` itself cannot do anything with this row
        if (!t.error || !simpler(t.row, best.row)) return false;
        best = t;
        return true;
    };
    for (let again = true; again && left > 0;) {
        again = false;
        for (const n of [16, 8, 4, 3, 2, 1]) {
            for (let i = best.row.length - n; i >= 0; i--) {
                if (await better([...best.row.slice(0, i), ...best.row.slice(i + n)])) again = true;
            }
        }
        for (let i = 0; i < best.row.length; i++) {
            // One thing fewer in a list that says its length first, or the lowest number that still fails.
            for (let lo = 0, hi = best.row[i]; lo < hi && i < best.row.length;) {
                const mid = Math.floor((lo + hi) / 2), row = best.row.slice();
                row[i] = mid;
                if (await better(row)) { again = true; hi = Math.min(mid, best.row[i] ?? 0); }
                else lo = mid + 1;
            }
        }
    }
    return best;
}

/** What `find` found: how many inputs were tried, and the first that failed, made small. */
export interface Found<T> { tried: number; seed: number; at: number; value?: T; error: Error | null }

/** Tries `runs` inputs (or as many as `ms` milliseconds allow) and stops at the first that fails. */
export async function find<T>(name: string, make: (d: Draw) => T, check: (v: T) => unknown, how: { seed?: number; runs?: number; ms?: number; only?: number } = {}): Promise<Found<T>> {
    const seed = how.seed ?? SEED, end = how.ms ? Date.now() + how.ms : 0;
    let at = how.only ?? 0, tried = 0;
    for (; how.only !== undefined ? tried < 1 : end ? Date.now() < end : tried < (how.runs ?? RUNS); at++, tried++) {
        const t = await attempt(chance(hash(`${name}|${seed}|${at}`)), make, check);
        if (t.error) { const s = await small(t, make, check); return { tried: tried + 1, seed, at, value: s.value, error: s.error }; }
    }
    return { tried, seed, at, error: null };
}

/** A value as the message of a failure shows it. */
const shown = (v: unknown): string => JSON.stringify(v, (_k, x) => x instanceof Map ? { map: [...x] } : x instanceof Set ? { set: [...x] } : x === undefined ? "(undefined)" : x, 1)
    .replace(/[\u007f-\uffff]/g, (c) => /[\p{L}\p{P}\p{S}]/u.test(c) ? c : "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));

/** A test: `check` holds for every input `make` draws. `runs`: how many in the normal run, for a slow check. */
export function holds<T>(name: string, make: (d: Draw) => T, check: (v: T) => unknown, runs = RUNS): void {
    it(name, async function () {
        const seed = ENV.WV_GEN_SEED ? Number(ENV.WV_GEN_SEED) : undefined, ms = Number(ENV.WV_GEN_MS || 0);
        const only = ENV.WV_GEN_CASE ? Number(ENV.WV_GEN_CASE) : undefined;
        this.timeout(30000 + 2 * ms);
        const r = await find(name, make, check, { seed, runs, ms, only });
        if (!r.error) return;
        r.error.message = `${r.error.message}\n  input ${r.at} of seed ${r.seed}, made small: ${shown(r.value)}`
            + `\n  again: WV_GEN_SEED=${r.seed} WV_GEN_CASE=${r.at} npm run test:gen -- -g ${JSON.stringify(name)}`;
        throw r.error;
    });
}
