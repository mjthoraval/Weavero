// Who is who, which journal is which and which tag is which, for the Library Overview (lib/libover-index.ts). Pure, in steps.
//
// People: the records of Researchers first, by the names the list of Researchers counts as theirs (lib/people-list.ts wvPpLibCreatorsOf), so
// that a person with a page has the same papers here and there; the names left go together as the item pane's Overview joins them
// (lib/overview.ts wvOvPeopleSteps): "M. Thoranel" is Mette Thoranel where no other Thoranel can be meant, else an entry of its own.
// The map of the Researchers (lib/people-net-lib.ts) keeps every spelling apart, which splits those with the most papers.
//
// Journals: the same but for capitals, "&" and a leading "The"; an abbreviation whose words each begin the other's, when only one
// journal can be meant, of a section (A to H at the end) the same one; or the same ISSN when all the words of one are in the other. An ISSN
// alone joins nothing: a journal and the one that followed it often share one.
//
// Tags: the same but for capitals, accents, hyphens and spaces, and for a last "s" where both are there. Never synonyms.

import { WV_LO_JO } from "./libover-types";
import type { WvLoJournal, WvLoPerson, WvLoTag } from "./libover-types";
import { wvLfFold } from "./list-filter";
import { wvOaNobodysName } from "./openalex";
import { wvOvPeopleSteps, wvOvWhoOf } from "./overview";
import type { WvOvName } from "./overview";
import { wvPpLibCreatorsOf, wvPpLibIndexCreator, wvPpLibIndexNew } from "./people-list";
import type { WvPlKept } from "./people-net-lib";
import { wvPpFold, wvPpHanWhole, wvPpNameForms, wvPpNameKey, wvPpSplitName } from "./people-record";
import { wvStepClock } from "./ref-citedby";
import type { WvSteps } from "./steps";

type Name = { last: string; first: string };
const made = <K, V>(m: Map<K, V>, k: K, make: () => V): V => { let v = m.get(k); if (v === undefined) m.set(k, v = make()); return v; };
const more = <K>(m: Map<K, number>, k: K, n: number): void => { m.set(k, (m.get(k) || 0) + n); };
/** The spellings with how many papers each has, the most frequent first; the alphabet between equals, so that the order read says nothing. */
const ranked = (m: ReadonlyMap<string, number>): Array<[string, number]> => Array.from(m).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
/** Keys made each once: a second owner of one takes the next of its own, else a number after it. */
function ownKey(taken: Set<string>, can: readonly string[]): string {
    let k = can.find((x) => !taken.has(x)) || "";
    for (let i = 2; !k; i++) if (!taken.has(can[0] + " #" + i)) k = can[0] + " #" + i;
    taken.add(k);
    return k;
}

// ---- people --------------------------------------------------------------------------------------

/** A name in Chinese characters, whole; "" for any other, most of them told at a glance. */
const han = (n: Name): string => (/[\u2e80-\u{10ffff}]/u.test(n.last || n.first) ? wvPpHanWhole(n.last, n.first) : "");
/** A name as it is shown and as its key is made: "Mette Thoranel"; in Chinese characters whole. */
const shown = (n: Name): string => han(n) || (n.first.trim() + " " + n.last.trim()).trim();
/** The key of somebody without a record: from any spelling of theirs. */
export const wvLoPersonKey = (form: string): string => "o:" + wvPpFold(form);
/** A name all in capitals as names are written; three letters stay ("LI", "VAN"). */
const letters = (s: string): number => s.replace(/[^\p{L}]/gu, "").length;
const cased = (s: string): string => (/\p{Ll}/u.test(s) || letters(s) < 4 ? s : s.replace(/\p{L}{4,}/gu, (w) => w[0] + w.slice(1).toLowerCase()));
const capped = (n: Name): string => han(n) || shown({ last: cased(n.last), first: cased(n.first) });
/** A given name written out: more than initials ("M.", "MJ"). */
const writtenOut = (n: Name): boolean => !!han(n) || n.first.split(/[\s.\p{Pd}]+/u).some((w) => letters(w) > 1 && !/^\p{Lu}{2,3}$/u.test(w));
/** Nobody: a name in one field (an institution), or one that says that no name is known. */
const nobody = (n: Name): boolean => (!n.first.trim() && !han(n)) || wvOaNobodysName(n.first + " " + n.last);

/** One letter wrong, missing, too many, or two that changed places: "Fredrika" of "Frederika". */
export function wvLoSlip(a: string, b: string): boolean {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0;
    while (i < a.length && a[i] === b[i]) i++;
    while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
    return Math.max(x.length, y.length) < 2 || (x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0]);
}
/** A given name as short as this is no slip of another: "Jan", "Jun". A spelling on one paper beside one on so many. */
const SLIP = { letters: 6, papers: 10 };
/** The names on one paper that are a slip of one on many. They stay apart, but are nobody that initials could mean: one "Fredrika Clarwen"
 *  would keep every paper of "F. Clarwen" from Frederika. */
function* slipsSteps(left: ReadonlyArray<[number, Name]>, papers: ReadonlyMap<number, number>): WvSteps<Set<number>> {
    const clk = wvStepClock(), out: Set<number> = new Set(), by: Map<string, Map<string, { n: number; ids: number[] }>> = new Map();
    for (const [id, n] of left) {
        if (clk.due()) { yield; clk.resumed(); }
        const last = wvPpFold(n.last), first = wvPpFold(n.first);
        if (first.length < SLIP.letters) continue;
        const m = made(by, last, () => new Map<string, { n: number; ids: number[] }>()), g = made(m, first, () => ({ n: 0, ids: [] as number[] }));
        g.n += papers.get(id) || 0;
        g.ids.push(id);
    }
    for (const m of by.values()) {
        if (clk.due()) { yield; clk.resumed(); }
        const often = Array.from(m).filter(([, g]) => g.n >= SLIP.papers).map(([f]) => f);
        if (often.length) for (const [f, g] of m) if (g.n <= 1 && often.some((o) => wvLoSlip(f, o))) for (const id of g.ids) out.add(id);
    }
    return out;
}

/** Whose the names `names` are (id -> its place in `people`); one of nobody is left out. `papers`: how many papers each is on. A record is among
 *  `people` without a paper too: what was chosen elsewhere keeps its name. */
export function* wvLoPeopleSteps(names: ReadonlyMap<number, Name>, papers: ReadonlyMap<number, number>, kept: readonly WvPlKept[]): WvSteps<{ people: WvLoPerson[]; of: Map<number, number> }> {
    const clk = wvStepClock(), ix = wvPpLibIndexNew();
    for (const [id, n] of names) { if (clk.due()) { yield; clk.resumed(); } wvPpLibIndexCreator(ix, id, n.last, n.first); }
    const claims: Map<number, number[]> = new Map();
    for (let r = 0; r < kept.length; r++) {
        if (clk.over()) { yield; clk.resumed(); }
        for (const id of wvPpLibCreatorsOf(kept[r], ix)) { const l = claims.get(id); if (l) l.push(r); else claims.set(id, [r]); }
    }
    const written: Map<number, Set<string>> = new Map();
    const formsOf = (r: number): Set<string> => {
        let s = written.get(r);
        if (!s) written.set(r, s = new Set([wvPpNameKey(kept[r].last, kept[r].first), ...wvPpNameForms(kept[r]).map((v) => { const n = wvPpSplitName(v); return wvPpNameKey(n.last, n.first); })]));
        return s;
    };
    // A name that fits several records is the only one's written so, else none of theirs, as on the map of the Researchers.
    const of: Map<number, number> = new Map(), left: Array<[number, Name]> = [];
    for (const [id, n] of names) {
        if (clk.due()) { yield; clk.resumed(); }
        const all = claims.get(id) || [], whose = all.length > 1 ? all.filter((r) => formsOf(r).has(wvPpNameKey(n.last, n.first))) : all;
        if (whose.length === 1) of.set(id, whose[0]);
        // A name in Chinese characters is one, wherever it is cut in two.
        else if (!nobody(n)) left.push([id, han(n) ? { last: han(n), first: "" } : /[^\P{Pd}-]/u.test(n.first) ? { last: n.last, first: n.first.replace(/\p{Pd}/gu, "-") } : n]);
    }
    const slips = yield* slipsSteps(left, papers), who = yield* wvOvPeopleSteps(left.filter((x) => !slips.has(x[0])).map((x) => x[1]));
    clk.resumed();
    const groups: number[][] = kept.map(() => []), at: Map<string, number> = new Map();
    for (const [id, r] of of) groups[r].push(id);
    for (const [id, n] of left) {
        if (clk.due()) { yield; clk.resumed(); }
        const w = slips.has(id) ? { key: "slip " + wvPpNameKey(n.last, n.first) } : wvOvWhoOf(who, [n as WvOvName])[0];
        if (!w) continue;
        let g = at.get(w.key);
        if (g === undefined) { at.set(w.key, g = groups.length); groups.push([]); }
        groups[g].push(id);
        of.set(id, g);
    }
    const people: WvLoPerson[] = [], taken: Set<string> = new Set();
    for (let g = 0; g < groups.length; g++) {
        if (clk.due()) { yield; clk.resumed(); }
        const count: Map<string, number> = new Map(), named: Map<string, Name> = new Map(), rec = kept[g];
        for (const id of groups[g]) { const n = names.get(id)!, s = shown(n); more(count, s, papers.get(id) || 0); named.set(s, n); }
        const forms = ranked(count), full = forms.find(([s]) => writtenOut(named.get(s)!)) || forms[0], n = rec || named.get(full[0])!;
        people.push({ key: rec ? "r:" + rec.id : ownKey(taken, forms.map(([s]) => wvLoPersonKey(s))), name: rec ? shown(n) : capped(n), family: han(n) || n.last.trim(), rec: rec ? rec.id : "", forms });
    }
    return { people, of };
}

// ---- journals ------------------------------------------------------------------------------------

/** What a journal's name is compared by: "" for none. A name of signs alone is itself. */
export function wvLoJournalFold(name: string): string {
    const k = wvPpFold(name.replace(/\s*&(?:amp;)?\s*/gi, " and "));
    return k.replace(/^the (?=.)/, "") || (name.trim() && "=" + name.trim());
}
export const wvLoJournalKey = (form: string): string => "j:" + wvLoJournalFold(form);
/** Preprint servers, which people write in the journal's field. */
const SERVER = /^(arxiv|biorxiv|medrxiv|chemrxiv|engrxiv|ssrn|research square|essoar|preprints?( org)?$|hal( open science| archives ouvertes( fr)?)?$|authorea|osf preprints|techrxiv)( |$)/;
const STOP = new Set("of the and in for on de des la le et a an der und".split(" "));
/** A single letter at the end is a section, never an article: "Physical Review A" is not "Physical Review". */
const words = (fold: string): string[] => fold.split(" ").filter((w, i, l) => !STOP.has(w) || (w.length === 1 && i > 0 && i === l.length - 1));
/** Is `a` a word of a name that `b` is written out? `last`: of a section only the same letter. Sections are A to H; a later letter at the end can
 *  be a word cut short, as in "Biophys. J." (2026-12-30: every letter was a section, and each "... J." left its journal). */
const shortOf = (a: string, b: string, last: boolean): boolean => (last && /^[a-h]$/.test(a) ? a === b : b.startsWith(a));
/** Are all the words of `a` in `b`? A section A is there too when a title of its own follows it ("Physics of Fluids A: Fluid Dynamics"), where
 *  words() takes the letter for an article. */
function allIn(a: string, b: string): boolean {
    const B = new Set(words(b)), l = words(a);
    return l.length > 0 && l.every((w, i) => B.has(w) || (w === "a" && i > 0 && (" " + b).includes(" " + l[i - 1] + " a ")));
}
/** Of the papers of a spelling that carry an ISSN, the share that has the one in common: of the rarer spelling, of the main one. */
const SHARE = { of: 0.3, main: 0.05 };

export interface WvLoJoIn { type: string; name: string; issn: string }
/** The journal of each of `papers` (its place in `journals`, or one of WV_LO_JO). */
export function* wvLoJournalSteps(papers: readonly WvLoJoIn[]): WvSteps<{ journals: WvLoJournal[]; of: Int32Array }> {
    const clk = wvStepClock(), of = new Int32Array(papers.length), keyOf: string[] = [], folds: Map<string, string> = new Map(), n: Map<string, number> = new Map();
    const fold = (s: string): string => { let k = folds.get(s); if (k === undefined) folds.set(s, k = wvLoJournalFold(s)); return k; };
    for (let i = 0; i < papers.length; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        const p = papers[i], k = p.name ? fold(p.name) : "", article = p.type === "journalArticle";
        keyOf.push(k);
        if (p.type === "preprint" || (article && SERVER.test(k))) of[i] = WV_LO_JO.pre;
        else if (!article) of[i] = WV_LO_JO.other;
        else if (!k) of[i] = WV_LO_JO.none;
        else more(n, k, 1);
    }
    const up: Map<string, string> = new Map(Array.from(n.keys(), (k) => [k, k]));
    const top = (k: string): string => { while (up.get(k) !== k) k = up.get(k)!; return k; };
    const join = (a: string, b: string): void => {
        let x = top(a), y = top(b);
        if (x === y) return;
        if (n.get(x)! < n.get(y)! || (n.get(x) === n.get(y) && x > y)) [x, y] = [y, x];
        up.set(y, x);
    };
    // Abbreviations: only names of as many words, beginning alike, are compared.
    const near: Map<string, Array<{ k: string; w: string[] }>> = new Map();
    for (const k of n.keys()) { const w = words(k), at = w.length + (w[0] || "").slice(0, 1); if (w.length < 2) continue; const l = near.get(at); if (l) l.push({ k, w }); else near.set(at, [{ k, w }]); }
    for (const l of near.values()) for (const a of l) {
        if (clk.due()) { yield; clk.resumed(); }
        const can = l.filter((b) => b !== a && a.w.every((x, i) => shortOf(x, b.w[i], i === a.w.length - 1)));
        if (can.length === 1) join(a.k, can[0].k);
    }
    // ISSN.
    const by: Map<string, Map<string, number>> = new Map(), withOne: Map<string, number> = new Map();
    for (let i = 0; i < papers.length; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        if (of[i] < 0 || !papers[i].issn) continue;
        const l = new Set((papers[i].issn.match(/\d{4}-?\d{3}[\dxX]/g) || []).map((x) => x.replace("-", "").toUpperCase()));
        if (l.size) more(withOne, keyOf[i], 1);
        for (const x of l) { let m = by.get(x); if (!m) by.set(x, m = new Map()); more(m, keyOf[i], 1); }
    }
    for (const m of by.values()) {
        if (clk.due()) { yield; clk.resumed(); }
        const [main, ...rest] = ranked(m);
        for (const [k, c] of rest) {
            if ((allIn(k, main[0]) || allIn(main[0], k)) && c / withOne.get(k)! >= SHARE.of && main[1] / withOne.get(main[0])! >= SHARE.main) join(main[0], k);
        }
    }
    const at: Map<string, number> = new Map(), forms: Array<Map<string, number>> = [];
    for (let i = 0; i < papers.length; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        if (of[i] < 0) continue;
        const r = top(keyOf[i]);
        let j = at.get(r);
        if (j === undefined) { at.set(r, j = forms.length); forms.push(new Map()); }
        of[i] = j;
        more(forms[j], papers[i].name, 1);
    }
    const taken: Set<string> = new Set();
    return { of, journals: forms.map((m) => { const l = ranked(m); return { key: ownKey(taken, l.map(([s]) => wvLoJournalKey(s))), name: l[0][0], forms: l }; }) };
}

// ---- tags ----------------------------------------------------------------------------------------

const tagFold = (name: string): string => wvLfFold(name).replace(/[\s\p{Pd}]+/gu, "") || name;
export const wvLoTagKey = (form: string): string => "t:" + tagFold(form);
/** Which tag each spelling is, of `names` with how many papers each has. `own` and `color` are the caller's to fill. */
export function* wvLoTagSteps(names: ReadonlyMap<string, number>): WvSteps<{ tags: WvLoTag[]; of: Map<string, number> }> {
    const clk = wvStepClock(), folds: Map<string, string[]> = new Map();
    for (const s of names.keys()) {
        if (clk.due()) { yield; clk.resumed(); }
        const k = tagFold(s), l = folds.get(k);
        if (l) l.push(s); else folds.set(k, [s]);
    }
    // "bubbles" goes with "bubble", where both are there and "bubble" does not go with another one itself.
    const goes = (k: string): boolean => /\p{L}{3}s$/u.test(k) && folds.has(k.slice(0, -1)) && !goes(k.slice(0, -1));
    const tags: WvLoTag[] = [], of: Map<string, number> = new Map(), taken: Set<string> = new Set();
    for (const [k, l] of folds) {
        if (clk.due()) { yield; clk.resumed(); }
        if (goes(k)) continue;
        const forms = ranked(new Map([...l, ...(goes(k + "s") && folds.get(k + "s")) || []].map((s) => [s, names.get(s)!])));
        for (const [s] of forms) of.set(s, tags.length);
        tags.push({ key: ownKey(taken, forms.map(([s]) => wvLoTagKey(s))), name: forms[0][0], own: 0, color: "", forms });
    }
    return { tags, of };
}
