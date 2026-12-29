// The map of a researcher's people (MJT 2026-12-26: "a graph of people interconnections, similar to the interconnections
// between papers, but between researchers"; "the academic family should serve as the backbone of the graph"). Pure, in steps:
//   - who is on it: the family a source names (lib/people-tree.ts), and the co-authors as the Researchers page tells them
//     apart (lib/people-works.ts), so that a dot, a chip and the list say the same number. A family member who is a
//     co-author too is one person, by the OpenAlex profile, else by a whole name that fits one co-author alone;
//   - how strongly: each paper together counts 1 shared among its other authors, so that a paper of three hundred says little;
//   - in which group: those who sign together (lib/conn-places.ts), named by their papers' titles, always by their years;
//   - where: mentors above, students below, the co-authors around, closer the stronger, on the side of the family member
//     they sign with. Family lines are kept free of dots.
// Nothing about the family is concluded from papers signed together.

import { wvPpHanWhole, wvPpFold, wvPpOwnText } from "./people-record";
import { wvLtDedupe, wvLtLastYear } from "./people-tree";
import type { WvLtEdge, WvLtGraph } from "./people-tree";
import { wvPwNameFits } from "./people-works";
import type { WvPwPerson } from "./people-works";
import type { WvScModel } from "./people-scope";
import { wvCpByRank, wvCpGroupsSteps, wvCpGroupWordsSteps } from "./conn-places";
import { wvCmFree } from "./conn-map";
import { wvCvRadius } from "./conn-scale";
import type { WvCvScale } from "./conn-scale";
import { wvCvHalf } from "./conn-view";
import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";
import { wvPpGivenWhole, wvPpLastKey, wvPpLastKeyOf } from "./people-record";

/** Students drawn at most; the others are a number under the center. */
export const WV_PM_TRAINEES = 36;

/** Titles read at most for a group's name. */
const TITLES = 400;

/** What they are to the center: "grand" a mentor's mentor. */
export type WvPmRel = "" | "mentor" | "grand" | "student";
export interface WvPmWho { last: string; first: string; ids: readonly string[] }

// ---- the family ------------------------------------------------------------------------

/** People not drawn, a number beside `of` ("": the center): the other students of a mentor, or students past WV_PM_TRAINEES. */
export interface WvPmFolded { of: string; rel: "same" | "student"; keys: string[]; n: number }
/** `self`: the center's key; `rel`: the others', in the order they are drawn; `edges`: between them, each once. */
export interface WvPmFamily { self: string; rel: Map<string, WvPmRel>; edges: WvLtEdge[]; folded: WvPmFolded[] }

/** The family that `graph` knows of `self`: mentors, their mentors, students; the mentors' other students as a number. Asks nothing. */
export function wvPmFamily(graph: WvLtGraph, self: string): WvPmFamily {
    const rel: WvPmFamily["rel"] = new Map(), edges: WvLtEdge[] = [], folded: WvPmFolded[] = [], seen: Set<string> = new Set();
    const add = (e: WvLtEdge, key: string, as: WvPmRel): void => {
        const id = e.mentor + "\n" + e.trainee;
        if (e.mentor === e.trainee || seen.has(id) || seen.has(e.trainee + "\n" + e.mentor)) return;
        seen.add(id);
        if (key !== self && !rel.has(key)) rel.set(key, as);
        edges.push(e);
    };
    const mentors = wvLtDedupe(graph.mentorsOf(self), "mentor").filter((e) => e.mentor !== self);
    for (const e of mentors) add(e, e.mentor, "mentor");
    const students = wvLtDedupe(graph.traineesOf(self), "trainee"), own = new Set(students.map((e) => e.trainee));
    for (const m of mentors) for (const e of wvLtDedupe(graph.mentorsOf(m.mentor), "mentor")) add(e, e.mentor, own.has(e.mentor) ? "student" : "grand");
    for (const e of students) add(e, e.trainee, "student");
    for (const m of mentors) {
        const keys = wvLtDedupe(graph.traineesOf(m.mentor), "trainee").map((e) => e.trainee).filter((k) => k !== self && !rel.has(k));
        const n = keys.length + (graph.moreTrainees?.(m.mentor) || 0);
        if (n) folded.push({ of: m.mentor, rel: "same", keys, n });
    }
    return { self, rel, edges, folded };
}

// ---- the people ------------------------------------------------------------------------

/** `n`: the papers together that are surely theirs; `also`: those more under another profile of the name; `s`: the strength; `works`: the
 *  papers' places in the model; `key`: the family's, "" for a co-author alone; `by`: how the two were found to be one, "" when they are not. */
export interface WvPmPerson {
    last: string; first: string; id: string; key: string; rel: WvPmRel; by: "" | "id" | "name";
    n: number; also: number; s: number; from: number | null; to: number | null; works: number[];
    /** As WvPwPerson: the second one of a name. */
    twin?: string;
}
/** A line of the family; `from`, `to`: places in `people`, -1 the center. */
export interface WvPmLine { from: number; to: number; edge: WvLtEdge }
/** `people`: the family, then the co-authors, the strongest first. `total`: how many co-authors there are, `others`: those outside the family. `left`: names with initials that fit
 *  several people, no dot. */
export interface WvPmModel {
    people: WvPmPerson[]; total: number; others: number; lines: WvPmLine[];
    folded: Array<{ of: number; rel: WvPmFolded["rel"]; keys: string[]; n: number }>;
    left: Array<{ last: string; first: string; n: number }>;
    years: Array<number | null>;
}

/** The co-author who is `who`: of one of their profiles, else the only one whose whole name fits. */
function coauthorOf(who: WvPmWho, co: WvPwPerson[], byId: Map<string, number>, byLast: Map<string, number[]>): { at: number; by: WvPmPerson["by"] } {
    for (const id of who.ids) { const at = byId.get(id); if (at !== undefined) return { at, by: "id" }; }
    if (wvPpGivenWhole(who.last, who.first)) {
        const fit = (byLast.get(wvPpLastKey(who.last, who.first)) || []).filter((i) => wvPpGivenWhole(co[i].last, co[i].first) && wvPwNameFits(who.last, who.first, co[i].last, co[i].first));
        // Two profiles known, and not the same: two people.
        if (fit.length === 1 && !(who.ids.length && co[fit[0]].id)) return { at: fit[0], by: "name" };
    }
    return { at: -1, by: "" };
}

/** `years`: only the papers of these, both included. */
export function* wvPmModelSteps(m: WvScModel, family: WvPmFamily | null, who: (key: string) => WvPmWho, o: { years?: [number, number] } = {}): WvCbSteps<WvPmModel> {
    const clk = wvStepClock(), years = m.papers.map((p) => p.year), on = (wi: number): boolean => { const y = years[wi]; return !o.years || (y !== null && y >= o.years[0] && y <= o.years[1]); };
    const share = m.papers.map((p) => 1 / Math.max(1, p.authors.length - 1));
    const all: WvPmPerson[] = [], co: WvPwPerson[] = [], left: WvPmModel["left"] = [], byId: Map<string, number> = new Map(), byLast: Map<string, number[]> = new Map();
    // Only the family is looked up by name: nobody else's last name is kept.
    const kinOf = Array.from(family ? family.rel : [], ([key, rel]) => ({ key, rel, w: who(key) })), sought = new Set(kinOf.map(({ w }) => wvPpLastKey(w.last, w.first)));
    for (const p of m.people) {
        if (clk.due()) { yield; clk.resumed(); }
        const works = Array.from(p.works).filter(on);
        if (p.ambiguous) { if (works.length) left.push({ last: p.last, first: p.first, n: works.length }); continue; }
        let s = 0, from: number | null = null, to: number | null = null, also = 0;
        for (const wi of works) { s += share[wi]; const y = years[wi]; if (y !== null) { if (from === null || y < from) from = y; if (to === null || y > to) to = y; } }
        for (const wi of p.also) if (on(wi)) also++;
        const i = all.length;
        all.push({ last: p.last, first: p.first, id: p.id, key: "", rel: "", by: "", n: works.length, also, s, from, to, works, ...(p.twin ? { twin: p.twin } : {}) });
        co.push(p);
        if (p.id && !byId.has(p.id)) byId.set(p.id, i);
        if (!sought.size) continue;
        const lk = wvPpLastKeyOf(p.fl, p.last, p.first);
        if (sought.has(lk)) { const l = byLast.get(lk); if (l) l.push(i); else byLast.set(lk, [i]); }
    }
    const kin: WvPmPerson[] = [], taken: Set<number> = new Set();
    for (const { key, rel, w } of kinOf) {
        const got = coauthorOf(w, co, byId, byLast);
        if (got.at >= 0 && !taken.has(got.at)) {
            taken.add(got.at);
            // Nothing together in these years, but family all the same.
            kin.push(Object.assign(all[got.at], { key, rel, by: got.by }));
        }
        else kin.push({ last: w.last, first: w.first, id: w.ids[0] || "", key, rel, by: "", n: 0, also: 0, s: 0, from: null, to: null, works: [] });
    }
    const folded: WvPmFolded[] = family ? family.folded.slice() : [];
    let shown = kin;
    const students = kin.filter((p) => p.rel === "student");
    if (students.length > WV_PM_TRAINEES) {
        const last: Map<string, number> = new Map(family!.edges.map((e) => [e.trainee, wvLtLastYear(e)]));
        const stay = new Set(students.slice().sort((a, b) => b.s - a.s || (last.get(b.key) || 0) - (last.get(a.key) || 0)).slice(0, WV_PM_TRAINEES)), rest = students.filter((p) => !stay.has(p));
        folded.push({ of: "", rel: "student", keys: rest.map((p) => p.key), n: rest.length });
        shown = kin.filter((p) => p.rel !== "student" || stay.has(p));
    }
    const others = all.filter((p) => !p.key && p.n).sort((a, b) => b.s - a.s || b.n - a.n || (a.last + a.first < b.last + b.first ? -1 : 1));
    const people = [...shown, ...others], at: Map<string, number> = new Map(shown.map((p, i) => [p.key, i]));
    const place = (key: string): number | undefined => (family && key === family.self ? -1 : at.get(key));
    const lines: WvPmLine[] = [];
    for (const edge of family ? family.edges : []) { const from = place(edge.mentor), to = place(edge.trainee); if (from !== undefined && to !== undefined) lines.push({ from, to, edge }); }
    left.sort((a, b) => b.n - a.n || (a.last < b.last ? -1 : 1));
    return { people, total: all.filter((p) => p.n).length, others: others.length, lines, folded: folded.map((f) => ({ ...f, of: f.of ? at.get(f.of)! : -1 })), left, years };
}

/** Who is drawn, as places in `people`: the family, and of the others the `most` nearest that pass. */
export function wvPmShown(M: WvPmModel, o: { most: number; kept?: (p: WvPmPerson) => boolean }): number[] {
    const out: number[] = [];
    let n = 0;
    M.people.forEach((p, i) => { if (p.rel) out.push(i); else if (n < o.most && (!o.kept || o.kept(p))) { out.push(i); n++; } });
    return out;
}

/** Those whose name holds each word of `text`, whatever the case and accents: whole words of the name first, then those
 *  that begin so ("Li" is not "Ali" first), each in the order given. */
export function wvPmFind<T extends { last: string; first: string }>(people: readonly T[], text: string): T[] {
    const words = wvPpFold(text).split(" ").filter(Boolean);
    const by: T[][] = [[], [], []];
    for (const p of people) {
        const name = wvPpOwnText(p);
        if (words.every((w) => name.includes(w))) by[words.every((w) => name.includes(" " + w + " ")) ? 0 : words.every((w) => name.includes(" " + w)) ? 1 : 2].push(p);
    }
    return by.flat();
}

// ---- who signs with whom ---------------------------------------------------------------

/** For each of `shown`, the others who signed papers of the center's with them, and how many. */
export function* wvPmPairsSteps(M: { people: ReadonlyArray<{ works: readonly number[] }> }, shown: readonly number[]): WvCbSteps<Array<Map<number, number>>> {
    const clk = wvStepClock(), by: Map<number, number[]> = new Map(), out = shown.map(() => new Map<number, number>());
    for (let i = 0; i < shown.length; i++) for (const wi of M.people[shown[i]].works) {
        if (clk.due()) { yield; clk.resumed(); }
        const l = by.get(wi); if (l) l.push(i); else by.set(wi, [i]);
    }
    for (const l of by.values()) for (const i of l) {
        if (clk.due()) { yield; clk.resumed(); }
        for (const j of l) if (j !== i) out[i].set(j, (out[i].get(j) || 0) + 1);
    }
    return out;
}

/** What is written at a group: the words its titles share ("": none does), and the years of eight in ten of its papers. */
export interface WvPmGroupName { word: string; from: number | null; to: number | null }

/** `of`: each one's group, -1 without a paper. `titles`: the papers', in the model's order. Named from four people on. */
export function* wvPmGroupsSteps(M: WvPmModel, shown: number[], pairs: Array<Map<number, number>>, titles: readonly string[]): WvCbSteps<{ of: number[]; names: Map<number, WvPmGroupName> }> {
    const clk = wvStepClock(), n = shown.length, off = new Int32Array(n + 2), to: number[] = [], sub: number[] = [];
    pairs.forEach((m, i) => { off[i] = to.length; for (const j of m.keys()) to.push(j); if (M.people[shown[i]].works.length) sub.push(i); });
    off[n] = off[n + 1] = to.length;
    const got = yield* wvCpGroupsSteps({ n: n + 1, off, to: Int32Array.from(to) }, sub, n), of: number[] = shown.map(() => -1), names: Map<number, WvPmGroupName> = new Map();
    sub.forEach((i, k) => { of[i] = got[k]; });
    // Each paper is the group's that signs it most.
    const votes: Map<number, Map<number, number>> = new Map(), size: Map<number, number> = new Map();
    for (const i of sub) {
        size.set(of[i], (size.get(of[i]) || 0) + 1);
        for (const wi of M.people[shown[i]].works) { if (clk.due()) { yield; clk.resumed(); } let v = votes.get(wi); if (!v) votes.set(wi, v = new Map()); v.set(of[i], (v.get(of[i]) || 0) + 1); }
    }
    const text: string[] = [], whose: number[] = [], heard: Map<number, string[]> = new Map(), when: Map<number, number[]> = new Map();
    for (const [wi, v] of votes) {
        if (clk.due()) { yield; clk.resumed(); }
        const g = Array.from(v).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0], y = M.years[wi];
        const t = heard.get(g);
        if (t) t.push(titles[wi] || ""); else heard.set(g, [titles[wi] || ""]);
        if (y !== null) { const l = when.get(g); if (l) l.push(y); else when.set(g, [y]); }
    }
    // A group is read in one go there: of thousands of titles, some hundreds evenly spread say the same.
    for (const [g, l] of heard) { const by = Math.ceil(l.length / TITLES); for (let i = 0; i < l.length; i += by) { text.push(l[i]); whose.push(g); } }
    const words = yield* wvCpGroupWordsSteps(text, whose);
    for (const [g, k] of size) {
        if (k < 4) continue;
        const l = (when.get(g) || []).sort((a, b) => a - b), at = (q: number): number | null => (l.length ? l[Math.round((l.length - 1) * q)] : null);
        names.set(g, { word: words.get(g)?.word || "", from: at(0.1), to: at(0.9) });
    }
    return { of, names };
}

// ---- where -----------------------------------------------------------------------------

/** `text`: what is written is so many times larger than at first (the widths too). `name`: the width of the center's name, written beside it when there is a family (its lines go up and down), else under it. */
export interface WvPmRoom { w: number; h: number; name: number; wide?: ArrayLike<number>; text?: number; held?: WvPmHeld | null }
/** The same people as they stood in a map of another size. */
export interface WvPmHeld { w: number; h: number; P: WvPmPlaces }
/** Places in the map, from its corner; `r`: how far a mark reaches. `folded`: where each number stands. */
export interface WvPmPlaces {
    x: Float64Array; y: Float64Array; r: Float64Array; hub: { x: number; y: number };
    folded: Array<{ of: number; rel: WvPmFolded["rel"]; keys: string[]; n: number; x: number; y: number }>;
}
interface Spot { x: number; y: number; r: number }

const UP = -Math.PI / 2, DOWN = Math.PI / 2, HUB = 19, TURNS = 90, PILL = 46;
const turned = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** The size of a co-author's dot: the largest from 40 papers together on, whoever is in the middle. */
export const WV_PM_SCALE: WvCvScale = { size: "cited", top: 40 };
/** A dot's reach: its area says the papers together, the family's too. */
const reach = (p: WvPmPerson): number => wvCvRadius(p.n, WV_PM_SCALE);

/** The mean direction of some, null for none. */
function mean(l: number[]): number | null {
    if (!l.length) return null;
    let c = 0, s = 0;
    for (const a of l) { c += Math.cos(a); s += Math.sin(a); }
    return Math.atan2(s, c);
}

export interface WvPmBox { x: number; y: number; w: number; h: number }
/** How far from its mark a name of the family is looked for. */
const KIN_FAR = 26;
/** Whose name is written first: the family's, then the strongest's. Places in `shown`. */
function nameOrder(M: WvPmModel, shown: number[]): number[] {
    const rank = (i: number): number => ["mentor", "grand", "student", ""].indexOf(M.people[shown[i]].rel);
    return shown.map((_p, k) => k).sort((a, b) => rank(a) - rank(b) || M.people[shown[b]].s - M.people[shown[a]].s || a - b);
}
/** What no name may cover, the dots aside: the center, the numbers; and what one covers only when it has no other place: the family's `lines`. */
function backboneBoxes(M: WvPmModel, shown: number[], P: WvPmPlaces): { solid: WvPmBox[]; lines: WvPmBox[] } {
    const at: Map<number, number> = new Map(shown.map((p, i) => [p, i])), solid: WvPmBox[] = [], lines: WvPmBox[] = [];
    const square = (x: number, y: number, r: number, boxes = lines): number => boxes.push({ x: x - r, y: y - r, w: 2 * r, h: 2 * r });
    const spot = (i: number): Spot | null => { if (i < 0) return { ...P.hub, r: HUB }; const k = at.get(i); return k === undefined ? null : { x: P.x[k], y: P.y[k], r: P.r[k] }; };
    square(P.hub.x, P.hub.y, HUB, solid);
    for (const f of P.folded) solid.push({ x: f.x - 17, y: f.y - 11, w: 34, h: 22 });
    for (const l of M.lines) {
        const a = spot(l.from), b = spot(l.to), long = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
        // Close enough for no letter to pass between two.
        if (a && b) for (let d = 0; d <= long; d += 4) square(a.x + (b.x - a.x) * d / long, a.y + (b.y - a.y) * d / long, 2);
    }
    return { solid, lines };
}

/** The places of a map `by` times larger, in one of the first size: names of 14 px are placed there. */
export function wvPmSmaller(P: WvPmPlaces, by: number): WvPmPlaces {
    if (by === 1) return P;
    const s = (l: Float64Array): Float64Array => l.map((v) => v / by);
    return { x: s(P.x), y: s(P.y), r: s(P.r), hub: { x: P.hub.x / by, y: P.hub.y / by }, folded: P.folded.map((f) => ({ ...f, x: f.x / by, y: f.y / by })) };
}

/** `grp`: wvPmGroupsSteps' `of`. The family first, then the others from the strongest: each at its distance, in the direction nearest its own
 *  where it has room. `held`: each keeps the direction and the part of the way they had there (MJT 2026-12-27: "they move around, so a dot at the
 *  top can suddenly go to the bottom"); only who would cover another looks for a place, near that one. */
export function* wvPmPlacesSteps(M: WvPmModel, shown: number[], pairs: Array<Map<number, number>>, grp: number[], { w, h, name, wide, text = 1, held = null }: WvPmRoom): WvCbSteps<WvPmPlaces> {
    const clk = wvStepClock(), n = shown.length, P = shown.map((i) => M.people[i]), { X, Y } = wvCvHalf(w, h), hub = { x: w / 2, y: h / 2 };
    const x = new Float64Array(n), y = new Float64Array(n), r = Float64Array.from(P, reach), dir: number[] = P.map(() => NaN), put: number[] = [], walls: Spot[] = [];
    const at = (i: number, a: number, d: number): void => { x[i] = hub.x + X * d * Math.cos(a); y[i] = hub.y + Y * d * Math.sin(a); dir[i] = a; put.push(i); };
    const of = (k: WvPmRel): number[] => P.flatMap((p, i) => (p.rel === k ? [i] : []));
    const mentors = of("mentor"), grands = of("grand"), students = of("student"), kin = mentors.length + grands.length + students.length > 0;

    // The backbone. Mentors side by side above, theirs above them.
    const fan = Math.min(1.9, 0.95 * (mentors.length - 1));
    mentors.forEach((i, k) => at(i, UP + (mentors.length > 1 ? fan * (k / (mentors.length - 1) - 0.5) : 0), 0.47));
    const place: Map<number, number> = new Map(shown.map((p, i) => [p, i])), above: Map<number, number[]> = new Map();
    for (const i of grands) { const l = M.lines.find((e) => e.from === shown[i]), m = l && place.get(l.to), k = m === undefined ? -1 : m, g = above.get(k); if (g) g.push(i); else above.set(k, [i]); }
    for (const [m, l] of above) { const step = Math.min(0.42, 0.95 / l.length); l.forEach((i, k) => at(i, (m < 0 ? UP : dir[m]) + step * (k - (l.length - 1) / 2), 0.86)); }
    // Students below, those of one group side by side, in rows when they are many.
    const line = students.slice().sort((a, b) => grp[a] - grp[b] || (P[a].from ?? 0) - (P[b].from ?? 0) || a - b), rows = line.length > 18 ? 3 : line.length > 8 ? 2 : 1, span = Math.min(2.5, 0.35 * (line.length - 1));
    line.forEach((i, k) => at(i, DOWN + (line.length > 1 ? span * (0.5 - k / (line.length - 1)) : 0), rows === 1 ? 0.5 : [0.44, 0.63, 0.82][k % rows]));
    // Its lines, the numbers and the center's name are kept free.
    const spot = (i: number): Spot => (i < 0 ? { ...hub, r: HUB } : { x: x[i], y: y[i], r: r[i] });
    for (const l of M.lines) {
        const a = l.from < 0 ? -1 : place.get(l.from), b = l.to < 0 ? -1 : place.get(l.to);
        if (a === undefined || b === undefined) continue;
        const p = spot(a), q = spot(b), long = Math.hypot(q.x - p.x, q.y - p.y);
        for (let d = p.r; d < long - q.r; d += 7) walls.push({ x: p.x + (q.x - p.x) * d / long, y: p.y + (q.y - p.y) * d / long, r: 3 });
    }
    const folded: WvPmPlaces["folded"] = [];
    for (const f of M.folded) {
        if (f.of < 0) { folded.push({ ...f, x: hub.x, y: h - 14 * text }); continue; }
        const m = place.get(f.of);
        if (m === undefined) continue;
        const side = x[m] < hub.x - 5 || mentors.length === 1 ? -1 : 1;
        folded.push({ ...f, x: x[m] + side * (PILL + 15 * (text - 1)), y: y[m] });
        for (const d of [20, 32, 46, 60]) walls.push({ x: x[m] + side * d * text, y: y[m], r: 10 * text });
    }
    for (const f of folded) if (f.of < 0) for (const d of [-28, -14, 0, 14, 28]) walls.push({ x: f.x + d * text, y: f.y, r: 10 * text });
    // The family's names too, where wvPmNames writes them: one with a co-author's dot at its side read as that dot's.
    if (kin && wide) {
        const S = wvPmSmaller({ x, y, r, hub, folded }, text), back = backboneBoxes(M, shown, S), boxes = [...back.solid, { x: S.hub.x + HUB / text, y: S.hub.y - 9, w: name / text + 8, h: 18 }];
        for (const i of put) boxes.push({ x: S.x[i] - S.r[i], y: S.y[i] - S.r[i], w: 2 * S.r[i], h: 2 * S.r[i] });
        for (const i of nameOrder(M, shown)) {
            if (!P[i].rel) break;
            const long = wide[i] / text, free = (taken: WvPmBox[]): ReturnType<typeof wvCmFree> => wvCmFree({ x: S.x[i], y: S.y[i], r: S.r[i] }, long, { w: w / text, h: h / text }, taken, KIN_FAR), got = free([...boxes, ...back.lines]) || free(boxes);
            if (!got) continue;
            boxes.push({ ...got, w: long, h: 14 });
            for (let d = 0; d <= long + 6; d += 7) walls.push({ x: (got.x + Math.min(d, long)) * text, y: (got.y + 7) * text, r: 9 * text });
        }
    }
    for (let d = 0; d <= name; d += 10) walls.push(kin ? { x: hub.x + HUB + 5 + d, y: hub.y, r: 9 * text } : { x: hub.x - name / 2 + d, y: hub.y + HUB + 1 + 9 * text, r: 9 * text });

    // The others: each group in its family's direction, or where fewest are.
    const rest = P.flatMap((p, i) => (p.rel ? [] : [i])), groups = Array.from(new Set(rest.map((i) => grp[i]))), size: Map<number, number> = new Map(), way: Map<number, number> = new Map();
    for (const i of rest) size.set(grp[i], (size.get(grp[i]) || 0) + 1);
    groups.sort((a, b) => size.get(b)! - size.get(a)! || a - b);
    if (kin) {
        const side = [0, 0], free: number[] = [], low = students.length > 8 ? -0.35 : 0;
        for (const g of groups) {
            const a = g < 0 ? null : mean(put.filter((i) => grp[i] === g).map((i) => dir[i]));
            if (a === null) { free.push(g); continue; }
            way.set(g, a);
            if (Math.abs(Math.cos(a)) > 0.2) side[Math.cos(a) > 0 ? 1 : 0] += size.get(g)!;
        }
        for (const g of free) { const k = side[1] <= side[0] ? 1 : 0, by = low + (side[k] ? 0.3 : 0); way.set(g, k ? by : Math.PI - by); side[k] += size.get(g)!; }
    }
    else { let a = -Math.PI * 0.8; for (const g of groups) { const part = 2 * Math.PI * size.get(g)! / rest.length; way.set(g, a + part / 2); a += part; } }
    const near = wvCpByRank(rest, P.map((p) => p.s)), order = rest.map((i, k) => ({ i, d: 0.17 + 0.8 * near[k] })).sort((a, b) => a.d - b.d || a.i - b.i);
    const kept: Map<number, number> = new Map();
    if (held) {
        const H = wvCvHalf(held.w, held.h), late: typeof order = [];
        for (const { i } of order) {
            const dx = (held.P.x[i] - held.P.hub.x) / H.X, dy = (held.P.y[i] - held.P.hub.y) / H.Y, a = Math.atan2(dy, dx), d = Math.max(0.1, Math.min(1, Math.hypot(dx, dy))), px = hub.x + X * d * Math.cos(a), py = hub.y + Y * d * Math.sin(a);
            if (put.every((j) => Math.hypot(x[j] - px, y[j] - py) - r[j] - r[i] >= 4) && walls.every((q) => Math.hypot(q.x - px, q.y - py) - q.r - r[i] >= 3)) at(i, a, d);
            else { late.push({ i, d }); kept.set(i, a); }
            if (clk.due()) { yield; clk.resumed(); }
        }
        order.splice(0, order.length, ...late);
    }
    for (const { i, d } of order) {
        const base = way.get(grp[i])!, was = kept.get(i);
        let with_ = -1, most = 0;
        for (const [j, k] of pairs[i]) if (P[j].rel && k > most) { most = k; with_ = j; }
        const want = was !== undefined ? was : with_ < 0 ? base : base + 0.6 * turned(dir[with_] - base), half = was !== undefined ? 0.12 : Math.max(0.45, 1.6 * Math.PI * size.get(grp[i])! / rest.length);
        let least = Infinity, best = want, far = d;
        // Where a narrow map has no room at the distance, a little nearer or farther.
        for (const by of [0, 0.02, -0.02, 0.05, -0.05, 0.1, -0.1]) {
            for (let k = 0; k <= TURNS; k++) {
                if (clk.due()) { yield; clk.resumed(); }
                const turn = (k % 2 ? 1 : -1) * Math.ceil(k / 2) / (TURNS / 2) * Math.PI, a = want + turn, e = Math.max(0.1, Math.min(1, d + by)), px = hub.x + X * e * Math.cos(a), py = hub.y + Y * e * Math.sin(a);
                let bad = (turn / half) ** 2 * 1.1 + Math.abs(by) * 200;
                for (const j of put) { const g = Math.hypot(x[j] - px, y[j] - py) - r[j] - r[i]; if (g < 4) bad += 1000 + 30 * (4 - g); else if (g < 46) bad += (46 - g) / 50; }
                for (const q of walls) { const g = Math.hypot(q.x - px, q.y - py) - q.r - r[i]; if (g < 3) bad += 60 + 4 * (3 - g); }
                if (bad < least) { least = bad; best = a; far = e; }
            }
            if (least < 60) break;
        }
        at(i, best, far);
    }
    return { x, y, r, hub, folded };
}

/** A name to write: `i`, whose, a place in `shown`; its box's corner. */
export interface WvPmName { i: number; x: number; y: number }
/** The names that have room near their dot, on no dot and no other name, over a line of the family only without another place: the family's first, then the strongest
 *  co-authors', these at most `most`. One without room is not written: pointing at the dot and the list say it. `wide`: each name's width;
 *  `taken`: what else is written on the map; `only`: nobody but these (places in `shown`). */
export function wvPmNames(M: WvPmModel, shown: number[], P: WvPmPlaces, wide: ArrayLike<number>, room: { w: number; h: number }, taken: readonly WvPmBox[] = [], most = 24, only?: ReadonlySet<number>): WvPmName[] {
    const out: WvPmName[] = [], back = backboneBoxes(M, shown, P), boxes: WvPmBox[] = [...taken, ...back.solid];
    shown.forEach((_p, i) => boxes.push({ x: P.x[i] - P.r[i], y: P.y[i] - P.r[i], w: 2 * P.r[i], h: 2 * P.r[i] }));
    let others = 0;
    for (const i of nameOrder(M, shown)) {
        const kin = !!M.people[shown[i]].rel;
        if (!kin && others >= most) break;
        if (only && !only.has(i)) continue;
        const free = (all: WvPmBox[]): ReturnType<typeof wvCmFree> => wvCmFree({ x: P.x[i], y: P.y[i], r: P.r[i] }, wide[i], room, all, kin ? KIN_FAR : 1), got = free([...boxes, ...back.lines]) || free(boxes);
        if (!got) continue;
        if (!kin) others++;
        out.push({ i, ...got });
        boxes.push({ ...got, w: wide[i], h: 14 });
    }
    return out;
}

/** The names on the map: the last name; two of the same with an initial, or, that the same too, with the given name. */
export function wvPmShort(on: readonly WvPmPerson[]): string[] {
    const n = new Map<string, number>(), add = (k: string): void => { n.set(k, (n.get(k) || 0) + 1); }, brief = (p: WvPmPerson): string => Array.from(p.first)[0] + ". " + p.last;
    for (const p of on) { add(p.last); if (p.first) add("\n" + brief(p)); }
    return on.map((p) => wvPpHanWhole(p.last, p.first) || (!p.first || !p.last || n.get(p.last) === 1 ? p.last || p.first : n.get("\n" + brief(p)) === 1 ? brief(p) : p.first + " " + p.last));
}
