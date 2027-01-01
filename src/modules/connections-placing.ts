// connections-placing.ts -- the places of the Connections window's papers: worked out from what the legend's menus say, kept while the
// window is open, and made ready while nothing else is done (MJT 2026-12-26, "There is a time delay when I switch the distance data. Can it
// be switched faster?"). The long part is the direction of each paper, which only the position asks for: it is kept for each, and another
// distance or size is then placed from it at once (lib/conn-view.ts wvCvDirsSteps, wvCvLayoutSteps).

import { wvCvDirsKey, wvCvDirsSteps, wvCvFirst, wvCvInsideSteps, wvCvView, WV_CV_POSITIONS, WV_CV_VIEWS } from "../lib/conn-view";
import { wvCsLayoutSteps } from "../lib/conn-seeds";
import type { WvCvChoice, WvCvDirs, WvCvLayout, WvCvPos } from "../lib/conn-view";
import { wvCvRadius, wvCvScale } from "../lib/conn-scale";
import type { WvCvScale, WvCvSize } from "../lib/conn-scale";
import { WV_CP_MOST, wvCpFit } from "../lib/conn-places";
import type { WvCpWhy, WvCpWord } from "../lib/conn-places";
import { wvCuFirst } from "../lib/conn-cursor";
import { wvStepClock } from "../lib/ref-citedby";
import type { WvCbSteps } from "../lib/ref-citedby";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvConnCome, wvConnItem } from "./connections-api";
import type { WvConnRound } from "./connections-papers";

/** Behind what "What I Am Missing" counts, so many of the libraries' nearest papers stay, pale, to find one's way: a few in each direction. */
export const WV_CONN_BACK = 30;
/** Places and directions kept; asked for by a press they are worked out at once for so long (ms), then in slices; made ready so long after
 *  the last press, key or turn of the wheel. */
const KEPT = 24, DIRS = 8, AT_ONCE_MS = 24, CALM_MS = 900;

/** A layout, what its dots were made smaller by for the map (wvCpFit), the words of its groups as `read` (wvConnCome) and why each is one, the names of its collections and which they are. */
export interface WvConnLaid { L: WvCvLayout; fit: number; read: number; words: Map<number, WvCpWord>; why: Map<number, WvCpWhy>; names: Map<number, string>; colls: Map<number, number> }
/** The places worked out: once for a paper, its papers, what the places mean, and the map's size. `sign`: the years, notes and
 *  collections it was worked out from, as they were known `at` (WvConnJob). `more`: for the papers a filter lets in, their places
 *  outside the others, or everything `anew`. `scale`: how large each is, from the numbers of all of them. */
export interface WvConnPlaced extends WvConnLaid { scale: WvCvScale; key: string; sign: string; at: string; more: { key: string; at: Map<number, [number, number, number]>; anew: WvConnLaid | null } | null }
/** The layout on the map. */
export const wvConnLaidOf = (p: WvConnPlaced): WvConnLaid => (p.more && p.more.anew) || p;
/** How long the dots are on their way (ms) from the places `a` to `b`: the same map at another size went along with the window already. */
export function wvConnGlide(a: WvConnPlaced, b: WvConnPlaced): number { const map = (p: WvConnPlaced): string => p.key.split("|").slice(0, -2).join("|"); return a !== b && map(a) === map(b) ? 0 : 300; }
/** What a size says of paper `i`; `inside`: how many of the map each is linked to. */
type Value = (size: WvCvSize, i: number, inside: Map<number, number>) => number;
type Worked = WvConnLaid & { sign: string; scale: WvCvScale };
/** One choice of the menus, on the map as large as it is: under what its places are kept, `at`: how many libraries came and how often collections and the
 *  numbers of notes had changed (a note written since makes its paper larger: the others make room), whether what is known of the items has its say, the
 *  radii of `sub`, and the working out (WvConnPlacing.steps), `as` large as in another one or by the numbers of `sub`. */
export interface WvConnJob { key: string; at: string; reads: boolean; rad: (sub: number[], inside: Map<number, number>, scale: WvCvScale) => number[]; steps: (sub: number[], like: string | null, as?: WvCvScale) => WvCbSteps<Worked | "same"> }
/** With several papers in the center, on a map so large: the part of it that is theirs (lib/conn-seeds.ts wvCsMiddle); null: one. */
export type WvConnHole = ((w: number, h: number) => number) | null;
type Run = { stop: boolean };
type Slices = <T>(g: WvCbSteps<T>, me: Run) => Promise<T | null>;

/** The papers that are placed, for any size of the window: the first `most`, those the cursor can show, or for "What I Am Missing" those in no library and a few of the others. */
export function wvConnPlacedSub(R: WvConnRound, missing: boolean, most = WV_CP_MOST): number[] {
    const ring = (i: number): boolean => R.dots[i] === "ring", order = R.order;
    return missing ? [...wvCuFirst(order.filter(ring), most - WV_CONN_BACK, R.direct), ...wvCvFirst(order, WV_CONN_BACK, (i) => !ring(i))] : wvCuFirst(order, most, R.direct);
}
/** Of each paper's collections, the one with the most papers of the map; -1: in none. */
function* collsSteps(R: WvConnRound, sub: number[]): WvCbSteps<number[]> {
    const clk = wvStepClock(), own: number[][] = [], n: Map<number, number> = new Map();
    for (const i of sub) {
        if (clk.due()) { yield; clk.resumed(); }
        own.push(R.ids(i).flatMap((id) => { const x = wvConnItem(id); return x && !x.deleted ? x.getCollections() : []; }));
    }
    for (const l of own) for (const k of l) n.set(k, (n.get(k) || 0) + 1);
    return own.map((l) => l.reduce((best, k) => (best < 0 || n.get(k)! > n.get(best)! || (n.get(k) === n.get(best) && k < best) ? k : best), -1));
}

export class WvConnPlacing {
    private kept: Map<string, WvConnPlaced> = new Map();
    private dirs: Map<string, WvCvDirs> = new Map();
    /** The words of the groups, by the groups: the same for every distance and size. */
    private words: WeakMap<number[], Pick<WvConnLaid, "read" | "words" | "why">> = new WeakMap();
    private ready: Run | null = null;
    private timer: unknown = null;
    private todo: (() => void) | null = null;

    constructor(private win: Window, private slices: Slices) {
        const calm = (): void => { if (this.todo) this.later(this.todo); };
        for (const e of ["mousedown", "keydown", "wheel"]) win.addEventListener(e, calm, { capture: true, passive: true });
    }

    find(key: string): WvConnPlaced | null {
        const p = this.kept.get(key);
        if (!p) return null;
        this.kept.delete(key);
        this.kept.set(key, p);
        return p;
    }
    keep(p: WvConnPlaced): void {
        this.kept.delete(p.key);
        this.kept.set(p.key, p);
        for (const k of this.kept.keys()) { if (this.kept.size <= KEPT) break; this.kept.delete(k); }
    }
    get size(): [number, number] { return [this.kept.size, this.dirs.size]; }
    /** Another paper comes to the middle, or the window goes. */
    clear(): void { this.kept.clear(); this.dirs.clear(); this.stop(); }

    /** What a press asked for: at once as far as it is short, then in slices. */
    async now<T>(g: WvCbSteps<T>, me: Run): Promise<T | null> {
        const t0 = Date.now();
        while (Date.now() - t0 < AT_ONCE_MS) { const r = g.next(); if (r.done) return r.value; }
        return this.slices(g, me);
    }

    private *dirsSteps(R: WvConnRound, pos: WvCvPos, sub: number[], colls: number[] | null): WvCbSteps<WvCvDirs> {
        // The years take the groups of the linked papers.
        const key = wvCvDirsKey(R.sig + "|" + R.whole, pos, sub, colls);
        let d = this.dirs.get(key);
        if (d) this.dirs.delete(key); else d = yield* wvCvDirsSteps({ g: R.g, mid: R.mid, sub, colls, pos });
        this.dirs.set(key, d);
        for (const k of this.dirs.keys()) { if (this.dirs.size <= DIRS) break; this.dirs.delete(k); }
        return d;
    }

    /** The places of `sub` as `ch` asks for them, on a map of `w` x `h`; "same": they were worked out as `like`, from what is still so.
     *  `reads`: what is known of the items has its say. `sizes`: how large each is, by how many of `sub` it is linked to. */
    *steps(R: WvConnRound, ch: WvCvChoice, sub: number[], w: number, h: number, reads: boolean, sizes: (inside: Map<number, number>) => { scale: WvCvScale; rad: number[]; fit: number }, like: string | null, hole: WvConnHole): WvCbSteps<Worked | "same"> {
        const clk = wvStepClock(), years: number[] = [];
        for (const i of sub) {
            if (clk.due()) { yield; clk.resumed(); }
            years.push(ch.pos === "time" || ch.dist === "years" ? R.year(i) : 0);
            if (ch.size === "notes") R.notes(i);
        }
        const colls = ch.pos === "collection" ? yield* collsSteps(R, sub) : null;
        const sign = reads ? JSON.stringify([years, ch.size === "notes" ? sub.map((i) => R.notes(i)) : 0, colls, ...new Set((colls || []).map((k) => { const x = k >= 0 && Zotero.Collections.get(k) as Zotero.Collection | false; return x ? x.name : ""; }))]) : "";
        if (like === sign) return "same";
        const inside = ch.size === "shown" ? yield* wvCvInsideSteps(R.g, sub) : new Map<number, number>(), dirs = R.mids.length > 1 && ch.pos !== "time" ? undefined : yield* this.dirsSteps(R, ch.pos, sub, colls), { scale, rad, fit } = sizes(inside);
        // One paper in the center: wvCvLayoutSteps itself.
        const L = yield* wvCsLayoutSteps({ g: R.g, mid: R.mid, s: R.base.s, sub, rad, years, colls, dist: ch.dist, pos: ch.pos, year: R.year(R.mid), w, h, dirs }, R.mids, R.mids.map((i) => R.year(i)), hole ? hole(w, h) : 0);
        const names: Map<number, string> = new Map(), of: Map<number, number> = new Map();
        if (colls) colls.forEach((k, j) => { if (k >= 0) of.set(L.grp[j], k); const x = k >= 0 && !names.has(L.grp[j]) ? Zotero.Collections.get(k) as Zotero.Collection | false : false; if (x) names.set(L.grp[j], x.name); });
        return { L, fit, read: -1, words: new Map(), why: new Map(), ...(dirs && this.words.get(dirs.g)), names, colls: of, sign, scale };
    }
    /** `ch` on the map `box`, `edge` px of it left free at its border; `rev`: which numbers of OpenAlex's are known, `moves`:
     *  how often collections changed. */
    job(R: WvConnRound, ch: WvCvChoice, box: HTMLElement, edge: number, value: Value, rev = "", hole: WvConnHole = null, moves = 0): WvConnJob {
        // All as large as each other: they stand as when their size says how often each is cited, so nobody moves.
        const time = ch.pos === "time", size = ch.size === "same" ? "cited" : ch.size;
        let w = box.clientWidth, h = box.clientHeight;
        // Not seen, in a narrow window: as large as it will be.
        if (w < 40 || h < 40) { const m = box.closest(".wv-conn-main") as HTMLElement; w = m.clientWidth; h = Math.max(120, m.clientHeight - 80); }
        // A library came: the same places, unless a year, a note or a collection they were worked out from says otherwise now.
        const reads = time || ch.pos === "collection" || ch.dist === "years" || ch.size === "notes", fit = wvCpFit(Math.min(WV_CP_MOST, R.order.length), w, h), rad: WvConnJob["rad"] = (l, inside, scale) => l.map((i) => fit * wvCvRadius(value(size, i, inside), scale));
        const sizes = (sub: number[], as?: WvCvScale) => (inside: Map<number, number>) => { const scale = as || wvCvScale(size, sub.map((i) => value(size, i, inside))); return { scale, rad: rad(sub, inside, scale), fit }; };
        return { key: [R.sig, R.whole, ch.dist, ch.pos, size === "total" ? size + rev : size, ch.view === "missing", w, h].join("|"), at: wvConnCome() + "/" + (ch.size === "notes" ? R.counted : 0) + "/" + (ch.pos === "collection" ? moves : 0), reads, rad, steps: (sub, like, as) => this.steps(R, ch, sub, time ? w : w - 2 * edge, h - (time ? 1 : 2) * edge, reads, sizes(sub, as), like, hole) };
    }
    said(laid: WvConnLaid): void { this.words.set(laid.L.grp, { read: laid.read, words: laid.words, why: laid.why }); }

    /** Once the map is drawn and all is calm: the places of the four views, which a press then only draws; and the directions of the other
     *  positions: then every entry of the menus is placed at once. A press, a key or the wheel puts it off; not on battery. */
    ahead(R: WvConnRound, job: (ch: WvCvChoice) => WvConnJob, still: () => boolean): void {
        this.later(() => {
            const me = this.ready = { stop: false }, nav = this.win.navigator as Navigator & { getBattery?: () => Promise<{ charging: boolean }> };
            (async () => {
                if (nav.getBattery && !(await nav.getBattery()).charging) return;
                for (const v of WV_CV_VIEWS) {
                    if (me.stop || !still()) return;
                    const { key, at, reads, steps } = job(wvCvView(v)), had = this.kept.get(key);
                    if (had && (!reads || had.at === at)) continue;
                    const L = await this.slices(steps(wvConnPlacedSub(R, v === "missing"), null), me);
                    if (!L || L === "same" || me.stop) return;
                    this.keep({ ...L, key, at, more: null });
                }
                for (const missing of [false, true]) {
                    const sub = wvConnPlacedSub(R, missing);
                    // Several papers in the center: with their places.
                    if (R.mids.length > 1) return;
                    for (const pos of WV_CV_POSITIONS) {
                        if (pos === "time" || (missing && pos !== "linked")) continue;
                        if (me.stop || !still()) return;
                        const colls = pos === "collection" ? await this.slices(collsSteps(R, sub), me) : null;
                        if (me.stop || !(await this.slices(this.dirsSteps(R, pos, sub, colls), me))) return;
                    }
                }
            })().catch((e) => Zotero.logError(e as Error)).finally(() => { if (this.ready === me) this.ready = this.todo = null; });
        });
    }
    /** Is something being made ready, or to be? */
    get readies(): boolean { return !!this.todo; }
    private later(f: () => void): void {
        this.stop();
        this.todo = f;
        this.timer = wvTimeout(() => { this.timer = null; if (!this.win.closed) f(); }, CALM_MS);
    }
    private stop(): void {
        if (this.ready) this.ready.stop = true;
        this.ready = this.todo = null;
        if (this.timer !== null) wvClearTimeout(this.timer);
        this.timer = null;
    }
}
