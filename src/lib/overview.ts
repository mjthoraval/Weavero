// What a list of works holds, at a glance: its works by year, what the user has of them apart, its journals, its authors (listview148, 2026-12-26).
// One piece for the Overview, the lists' funnel and the Connections window's; over any mix of kinds: the caller hands in the rows
// it wants counted. A work in several of them counts once. The counting and what a click does are lib/conn-filter.ts's. Pure.
//
// NOTHING IS GUESSED: a work whose year, journal or authors are not known (a reference that is only text) is counted as such.

import { wvCfValues } from "./conn-filter";
import type { WvCfFact, WvCfState, WvCfValue } from "./conn-filter";
import { wvLfFold } from "./list-filter";
import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";

/** A list of fewer works has no overview. */
export const WV_OV_LEAST = 8;

// ---- who is who -----------------------------------------------------------------------------

export interface WvOvName { last: string; first: string }
/** An author of the list. `key`: what the filter keeps; `label`: how they are shown. */
export interface WvOvWho { key: string; label: string }

const HAN = /^\p{Script=Han}/u;
const PARTICLES = new Set(["van", "von", "der", "den", "de", "la", "le", "di", "da", "del", "dos", "el", "al", "bin", "ten", "ter"]);
/** "Thoranel, Jr.", "Thoranel III": the name, and what tells a son from his father, which is no name ("Ii" is one; "JR" are initials). */
const TAIL = /^(.*[^\s,]),?\s+([JS]r\.?|I{2,3}|IV)$/;
const tailOf = (s: string): { name: string; tail: string } => { const m = TAIL.exec(s.trim()); return m ? { name: m[1], tail: m[2] } : { name: s.trim(), tail: "" }; };
/** A name printed in one piece ("Mette-Jane van Thoranel"): its last word, with the "III" after it, and what stands before it. */
export function wvOvNameOf(text: string): WvOvName {
    const { name, tail } = tailOf(text), p = name.split(/\s+/), last = p.pop() || "";
    return { last: tail ? last + " " + tail : last, first: p.join(" ") };
}
/** The given names, folded, a word each; initials written together ("MJ") are two. */
function given(first: string): string[] {
    return first.trim().split(/[\s.‐-]+/).filter((x) => !!x).flatMap((x) => (/^\p{Lu}{2,3}$/u.test(x) ? Array.from(x) : [x])).map((x) => wvLfFold(x)).filter((x, i) => !!x && !(i && PARTICLES.has(x)));
}
/** Can both be one person's given names? Word by word, as far as both go: the same, or one is the initial of the other. "Jan" and "Janet",
 *  "Wei" and "Weimin" are two people; so are "Chr." and "Christa". One Chinese character is a name, not a letter of one. Or the whole names
 *  are the same but for where they are parted: "Wei-Min", "Wei Min", "Weimin"; not initials alone, "W. M. K." is no "Wm K.". */
const letter = (x: string): boolean => /^\p{Ll}$/u.test(x), initial = (x: string, of: string): boolean => letter(x) && of.startsWith(x);
const fit = (a: string[], b: string[]): boolean => a.every((x, i) => i >= b.length || x === b[i] || initial(x, b[i]) || initial(b[i], x))
    || (a.join("") === b.join("") && !a.every(letter) && !b.every(letter));
/** Usual short forms of given names, each with the names it stands for. Only those that begin with the same letter: the key is an initial. */
const SHORT: ReadonlyMap<string, readonly string[]> = new Map(("alex alexander alexandra alexandre|andy andrew andreas|ben benjamin|cam cameron|charlie charles charlotte|chris christopher christian christine christina"
    + "|dan daniel|dave david|doug douglas|ed edward edwin edmund|fred frederick frederic|greg gregory|jeff jeffrey|jen jennifer|jim james|joe joseph|jon jonathan|josh joshua|kate katherine katharine kathryn kathleen"
    + "|ken kenneth|matt matthew|max maximilian maxwell|mike michael|nick nicholas nicolas|pat patrick patricia|pete peter|phil philip phillip|ray raymond|rob robert|ron ronald|sam samuel samantha|steve stephen steven stephan"
    + "|sue susan susanne suzanne|tim timothy|tom thomas|vicky victoria|will william|zach zachary").split("|").map((l) => { const [x, ...of] = l.split(" "); return [x, of]; }));
/** The given names `g` with a short form written out: "Cam" is Cameron where `there`, the given names of that family name in the list, have
 *  one such name at its place. With two ("Alexander", "Alexandra"), or another that begins with it ("Camille"), nothing is guessed. */
function longOf(g: string[], there: string[][]): string[] {
    return g.map((x, i) => {
        const of = SHORT.get(x);
        if (!of) return x;
        const can = new Set(there.map((o) => o[i] || "").filter((y) => of.includes(y) || (y !== x && y.startsWith(x))));
        const y = can.size === 1 ? Array.from(can)[0] : "";
        return of.includes(y) ? y : x;
    });
}
const nameId = (n: WvOvName): string => n.last.trim() + "\n" + n.first.trim();

/** Who the names of a list are, for wvOvWhoOf. The last word of the family name and the given names are compared: "M. Thoranel" is Mette
 *  Thoranel where no other Thoranel of the list can be meant. Two given names that differ are two people; a name that fits both of them,
 *  or that has no given name, stays an entry of its own. A usual short form is the name it stands for (longOf). "Jr." and
 *  "III" are two people too, a name without either can be one of them. */
export function* wvOvPeopleSteps(names: Iterable<WvOvName>): WvCbSteps<Map<string, WvOvWho>> {
    type Form = { id: string; n: WvOvName; g: string[]; tail: string; short?: boolean };
    const one = (a: Form, b: Form): boolean => fit(a.g, b.g) && (!a.tail || !b.tail || a.tail === b.tail), whole = (f: Form): string => f.g.join(" ") + (f.tail ? " " + f.tail : "");
    type One = { forms: Form[]; shut: boolean };
    const clk = wvStepClock(), seen: Set<string> = new Set(), by: Map<string, Form[]> = new Map(), out: Map<string, WvOvWho> = new Map();
    for (const n of names) {
        if (clk.due()) { yield; clk.resumed(); }
        const id = nameId(n), { name, tail } = tailOf(n.last), family = wvLfFold(name).split(/\s+/).pop() || "";
        if (!family || seen.has(id)) continue;
        seen.add(id);
        const f: Form = { id, n, g: given(n.first), tail: tail.replace(".", "").toLowerCase() }, l = by.get(family);
        if (l) l.push(f); else by.set(family, [f]);
    }
    const full = (f: Form): number => f.g.join("").length;
    for (const [family, forms] of by) {
        const there = forms.map((f) => f.g);
        for (const f of forms) {
            if (clk.due()) { yield; clk.resumed(); }
            const g = longOf(f.g, there);
            if (g.some((x, i) => x !== f.g[i])) { f.g = g; f.short = true; }
        }
        // The names that say most first, the one written out before its short form; the order of the list decides nothing.
        forms.sort((a, b) => full(b) - full(a) || Number(!!a.short) - Number(!!b.short) || Number(!a.tail) - Number(!b.tail) || (a.id < b.id ? -1 : 1));
        const all: One[] = [], bare: Form[] = [];
        for (const f of forms) {
            if (clk.due()) { yield; clk.resumed(); }
            if (!f.g.length) { bare.push(f); continue; }
            const can = all.filter((o) => o.forms.some((x) => one(x, f)));
            if (can.length === 1 && !can[0].shut && can[0].forms.every((x) => one(x, f))) can[0].forms.push(f);
            // Several can be meant: with the names written alike, no one else.
            else { const same = can.find((o) => o.shut && whole(o.forms[0]) === whole(f)); if (same) same.forms.push(f); else all.push({ forms: [f], shut: can.length > 0 }); }
        }
        const letters: Map<string, number> = new Map();
        for (const o of all) { const c = Array.from(o.forms[0].g[0])[0]; letters.set(c, (letters.get(c) || 0) + 1); }
        for (const o of all) {
            const f = o.forms[0], c = Array.from(f.g[0])[0], alone = letters.get(c) === 1;
            // The initial while it is enough: the key stays the same when a fuller name comes.
            const key = family + " " + (alone ? c : whole(f)), last = f.n.last.trim();
            const first = f.n.first.trim(), who = { key, label: HAN.test(last) ? last + first : (alone ? Array.from(first)[0].toUpperCase() + "." : first) + " " + last };
            for (const x of o.forms) out.set(x.id, who);
        }
        // The whole of it: two institutions can end on one word.
        for (const f of bare) out.set(f.id, { key: wvLfFold(f.n.last.trim()), label: f.n.last.trim() });
    }
    return out;
}
/** The people of a work's author list, each once. */
export function wvOvWhoOf(who: ReadonlyMap<string, WvOvWho>, names: WvOvName[]): WvOvWho[] {
    const out: Map<string, WvOvWho> = new Map();
    for (const n of names) { const w = who.get(nameId(n)); if (w) out.set(w.key, w); }
    return Array.from(out.values());
}

// ---- the overview ---------------------------------------------------------------------------

/** `values`: the most frequent first; `none`: the works it is not known of. */
export interface WvOvPart { values: WvCfValue[]; none: number }
/** The works of one year: with a PDF, in the libraries without one, not the user's; `n`: all three. */
export interface WvOvYear { year: number; n: number; pdf: number; lib: number; web: number }
/** Ascending, the years without a work left out (lib/people-works.ts wvPwChart draws them empty); `none`: the works without a year. */
export interface WvOvYears { years: WvOvYear[]; none: number }
export interface WvOverview {
    works: number;
    /** Every work once; and by kind, a work of two kinds in each of them. */
    all: WvOvYears;
    by: Map<string, WvOvYears>;
    journal: WvOvPart;
    author: WvOvPart;
}

type Have = NonNullable<WvCfFact["have"]>;
const RANK: { [H in Have]: number } = { web: 0, lib: 1, pdf: 2 };
interface Work { year: number; have: Have; kinds: Set<string>; journal: boolean; author: boolean }

function yearsOf(l: Iterable<Work>): WvOvYears {
    const by: Map<number, WvOvYear> = new Map();
    let none = 0;
    for (const w of l) {
        if (!w.year) { none++; continue; }
        let y = by.get(w.year);
        if (!y) by.set(w.year, y = { year: w.year, n: 0, pdf: 0, lib: 0, web: 0 });
        y.n++;
        y[w.have]++;
    }
    return { years: Array.from(by.values()).sort((a, b) => a.year - b.year), none };
}

/** How high each part of a bar of `h` px is drawn, its works being `ns`: 1 px at least for a part that has any, so the bar can be
 *  higher than `h`; the largest part takes what the rounding leaves. */
export function wvOvStack(h: number, ns: number[]): number[] {
    const n = ns.reduce((a, b) => a + b, 0);
    if (!n) return ns.map(() => 0);
    const out = ns.map((x) => (x ? Math.max(1, Math.round(h * x / n)) : 0)), high = Math.max(h, ns.filter((x) => x > 0).length);
    for (let d = high - out.reduce((a, b) => a + b, 0); d; d += d > 0 ? -1 : 1) out[out.indexOf(Math.max(...out))] += d > 0 ? 1 : -1;
    return out;
}

/** The overview of `facts` (links left out: they are no works), null under `least` works. Of a work's rows the first year known
 *  counts, and the most the user has of it; one whose row does not say is not theirs. */
export function* wvOverviewSteps(facts: Iterable<WvCfFact>, st: WvCfState, least = WV_OV_LEAST): WvCbSteps<WvOverview | null> {
    const clk = wvStepClock(), l: WvCfFact[] = [], works: Map<string, Work> = new Map(), kinds: Map<string, Work[]> = new Map();
    for (const f of facts) {
        if (clk.due()) { yield; clk.resumed(); }
        if (f.link) continue;
        l.push(f);
        let w = works.get(f.paper);
        if (!w) works.set(f.paper, w = { year: 0, have: "web", kinds: new Set(), journal: false, author: false });
        w.year = w.year || f.year;
        if (f.have && RANK[f.have] > RANK[w.have]) w.have = f.have;
        w.journal = w.journal || !!(f.of.journal && f.of.journal.length);
        w.author = w.author || !!(f.of.author && f.of.author.length);
        for (const k of f.kinds) {
            if (w.kinds.has(k)) continue;
            w.kinds.add(k);
            const of = kinds.get(k);
            if (of) of.push(w); else kinds.set(k, [w]);
        }
    }
    if (works.size < least) return null;
    const every = Array.from(works.values());
    yield; const all = yearsOf(every), by = new Map(Array.from(kinds, ([k, of]) => [k, yearsOf(of)]));
    yield; const journals = wvCfValues(l, "journal", st, true);
    yield; const authors = wvCfValues(l, "author", st, true);
    return { works: works.size, all, by, journal: { values: journals, none: every.filter((w) => !w.journal).length }, author: { values: authors, none: every.filter((w) => !w.author).length } };
}
