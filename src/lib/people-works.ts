// What the Researchers tab's right pane shows of a researcher's items in your
// libraries (MJT 2026-12-02, on a pane listing 293 titles one per line, the
// same title two or three times -- copies in My Library and in group
// libraries: "This is completely useless. Please find better data to display
// in a better graphical design"). The pane (people-pane.ts) reads the items;
// this file, which knows no Zotero, folds them into WORKS and ranks:
//   - a work: the copies of one publication -- the same DOI, else the same
//     title and year (folded: case, accents, punctuation) in the same kind of
//     work (sameKind: a talk is not the paper); two different DOIs are never
//     one work;
//   - the works per year (the bar chart) and their span;
//   - the co-authors who appear most often with the researcher, told apart
//     as Researchers matches names -- given names that differ by spaces,
//     hyphens or apostrophes alone are one form --, the researcher never
//     among them under any form of the name;
//   - the venues (journal or proceedings, else publisher or university,
//     through Zotero's base fields: the caller reads them)
//     and the collections holding the most works;
//   - the latest works, newest first, each with its copies.
// And the chart's geometry, in whole pixels (wvPwBars, wvPwBarPath).
//
// Speed: 2,000 items in 16-27 ms in Node on the maintainer's PC
// (test/unit/people-works.unit.ts, 2026-12-02); every fold is done once per
// distinct string. Reading the 2,000 items from Zotero (people-pane.ts
// _wvPeoplePaneWorks) took 57 ms more in his running Zotero, once per
// researcher: the result is remembered until the library index changes.

import { wvPpFold, wvPpHanWhole, wvPpLastKeyOf, wvPpNameKey, wvPpNameMatch } from "./people-record";
import { wvCbRun, wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";
import { wvDoiEscaped } from "./ref-match";

/** One item of the researcher's, as the pane reads it. `mine`: in the user's
 *  own library. `type`: Zotero's item type name ("journalArticle"; "" when
 *  unknown). `date`: sortable, "YYYY-MM-DD" with zeros for what is
 *  unknown ("" when there is no date). `venue`: the journal, proceedings,
 *  book or publisher as the caller reads it (through Zotero's base fields).
 *  `authors`: its authors only (the item type's primary creators), the
 *  researcher included. */
export interface WvPwItem {
    id: number;
    lib: number;
    mine: boolean;
    type: string;
    title: string;
    year: number | null;
    date: string;
    doi: string;
    venue: string;
    authors: Array<{ last: string; first: string }>;
    collections: number[];
    /** How it is told from the other works, when the caller has it already (the library index's own reading, so that the
     *  list and the pane count the same); else read from the fields above. */
    key?: WvPwKey;
}

/** What tells a copy's work: its DOI (wvPwDoi), its title and year ("" without a title), its item type and its venue,
 *  folded. */
export interface WvPwKey { doi: string; title: string; type: string; venue: string }

/** The key of an item's fields. `fold`: wvPpFold, or one that remembers. */
export function wvPwKeyOf(it: { doi: string; title: string; year: number | null; type: string; venue: string }, fold: (s: string) => string = wvPpFold): WvPwKey {
    const t = fold(String(it.title || ""));
    return { doi: wvPwDoi(it.doi), title: t ? t + "|" + (it.year == null ? "" : it.year) : "", type: String(it.type || ""), venue: it.venue ? fold(String(it.venue)) : "" };
}

/** One work: its copies (`ids`, the one to show first: `best`, My Library's
 *  when there is one), its title, year and date as that copy has them. */
export interface WvPwWork {
    ids: number[];
    best: number;
    title: string;
    year: number | null;
    date: string;
    mine: boolean;
    groups: boolean;
}

/** A co-author: the fullest spelling seen (`last`, `first`), the works shared
 *  (`n`), the chip's words (`label`). `ambiguous`: a form with initials only
 *  ("J.") that fits two or more people of that last name ("Jing", "Jun"),
 *  counted apart and naming no one. `also`: the works more that bear the same name under another OpenAlex profile, not
 *  counted in `n` (WvPwPerson); absent when there is none. `twin`: as WvPwPerson. */
export interface WvPwCoauthor { last: string; first: string; n: number; label: string; ambiguous: boolean; also?: number; twin?: string }

export interface WvPwSummary {
    /** Items read, and the works they fold into. */
    items: number;
    works: number;
    /** Works with a copy in My Library, with a copy in a group library (a work in both counts in both). */
    mine: number;
    groups: number;
    first: number | null;
    last: number | null;
    /** The years with at least one work, oldest first; `lib`: how many of them are in your libraries, when the works
     *  are not all (lib/people-scope.ts). */
    years: Array<{ year: number; n: number; lib?: number }>;
    coauthors: WvPwCoauthor[];
    venues: Array<{ name: string; n: number }>;
    collections: Array<{ id: number; n: number }>;
    /** How many of each there are in all, before the caps: what a list's "+N" stands for (people-pane.ts). */
    totals: { coauthors: number; venues: number; collections: number };
    latest: WvPwWork[];
    /** The papers by where they come from (lib/people-scope.ts wvScFrom), when they are not your items alone. */
    from?: Readonly<Record<string, number>>;
    /** The items per library, most first, My Library first on a tie. */
    libs: Array<{ lib: number; n: number; mine: boolean }>;
}

export interface WvPwCaps { coauthors?: number; venues?: number; collections?: number; latest?: number }

export const WV_PW_CAPS: Required<WvPwCaps> = { coauthors: 6, venues: 3, collections: 3, latest: 5 };

/** The Researcher TAB's caps (DEC-46 Q6, settled 2026-12-19 on the options page's recommendation: "Yes as a start ...
 *  adjust after seeing it built"): the tab is wide, so it lists more of each than the side pane; the latest works stay
 *  five, the Publications below list them all. The side pane keeps CAPS. Revisit when: MJT finds a list too long or
 *  too short on his own researchers. */
export const WV_PW_TAB_CAPS: Required<WvPwCaps> = { coauthors: 12, venues: 8, collections: 8, latest: 5 };

/** A DOI as written in a field, an Extra line or an address: lower case, no
 *  "https://doi.org/" nor "doi:"; "" when it is no DOI. An address's escapes are undone ("%23" is "#"): Add from a Citing
 *  Papers row's menu reads the DOI back from the address (joinrev141, 2026-12-23). A bare DOI's "%" is its own,
 *  unless its "/" is written "%2F". */
export function wvPwDoi(s: string): string {
    let v = String(s || "").trim().toLowerCase();
    const bare = v.replace(/^(?:https?:\/\/)?(?:dx\.|www\.)?doi\.org\//, "");
    if (bare !== v) { v = bare; try { v = decodeURIComponent(bare).toLowerCase(); } catch (e) {} }
    v = v.replace(/^doi:\s*/, "");
    if (/^10\.\d+%2f\S+$/.test(v)) v = wvDoiEscaped(v).toLowerCase();
    return /^10\.\d{4,9}\/\S+$/.test(v) ? v : "";
}

/** A given name written as one word: "Mei Lan", "Mei-Lan" and "Meilan" are all "meilan", "D'Arcy" is "darcy" -- case,
 *  accents, spaces, hyphens and apostrophes aside, nothing else. "" for a name holding an initial: a dot, or a letter
 *  standing alone ("M. L.", "M L", "M-L"), which is never read into a word: Researchers' rule fits initials. "ML" with no
 *  dot nor space is a word like another: nothing in it says it is two initials. */
function oneWord(first: string): string {
    // The apostrophes first: the modifier letter U+02BC is a letter to a \p{L} test.
    const v = String(first || "").normalize("NFKD").replace(/[\u0300-\u036f'\u2018\u2019\u02bc]/g, "").toLowerCase().trim();
    if (!v || /[^\p{L}\p{N}\s\p{Pd}]/u.test(v)) return "";
    const words = v.split(/[\s\p{Pd}]+/u).filter(Boolean);
    return words.some((w) => w.length === 1) ? "" : words.join("");
}

/** Two names are one co-author of the overview: Researchers' own rule (wvPpNameMatch), or the same last name with given
 *  names that differ by spaces, hyphens or apostrophes alone (pwmore140, 2026-12-22: "Mei Lan" and "Meilan" were two
 *  chips, and "M. L.", fitting both, a third). The summary counts with it and the co-author filter (people.ts worksHas)
 *  matches with it, so a chip's click shows the publications its count counts. */
export function wvPwNameFits(aLast: string, aFirst: string, bLast: string, bFirst: string): boolean {
    if (wvPpNameMatch(aLast, aFirst, bLast, bFirst)) return true;
    const w = oneWord(aFirst);
    return !!w && w === oneWord(bFirst) && !!wvPpFold(aLast) && wvPpFold(aLast) === wvPpFold(bLast);
}

interface Group<T> {
    copies: T[];
    doi: string;
    /** Its copies' item types and folded venues. */
    types: Set<string>;
    venues: Set<string>;
}

/** The item types that are versions of one article: a preprint or an
 *  author's manuscript of a journal article is that article. */
const ARTICLE_TYPES = new Set(["journalArticle", "preprint", "manuscript"]);

/** A copy (`type`, folded `venue`) may join `g` by title and year: the same
 *  kind of work (one type, or two versions of an article), or another kind
 *  under the same venue. A conference abstract or a talk usually has no DOI
 *  and the paper's title: never folded into the paper (review 2026-12-02).
 *  An unknown type ("") joins anything. */
function sameKind(g: Group<unknown>, type: string, venue: string): boolean {
    if (!type || g.types.has("") || g.types.has(type)) return true;
    if (ARTICLE_TYPES.has(type)) for (const t of g.types) if (ARTICLE_TYPES.has(t)) return true;
    return !!venue && g.venues.has(venue);
}

/** The works `items` make: by DOI, else by title and year; a copy with a DOI joins a title-and-year work that has none or
 *  the same one, a copy of the same kind only (sameKind). The one place where copies become a work: the summary of the
 *  pane and the counts of the list (wvPwCount) both come from here. */
function groupsOf<T>(items: Iterable<T>, keyOf: (it: T) => WvPwKey): Array<Group<T>> { return wvCbRun(groupsSteps(items, keyOf)); }
/** The works that some copies make, as rows of a list: each its copies, the first one's words, and a DOI when any of them has one.
 *  As many as wvPwCount says. */
export function wvPwRowsOf<T extends { doi: string; title: string; year: number | null; type: string; venue: string }>(items: Iterable<T>): Array<{ first: T; copies: T[]; doi: string }> {
    return groupsOf(items, (it) => wvPwKeyOf(it)).map(({ copies }) => ({ first: copies[0], copies, doi: (copies.find((c) => c.doi) || copies[0]).doi }));
}
/** The copies of each work of `items`, for a whole library. */
export function* wvPwWorksSteps<T>(items: Iterable<T>, keyOf: (it: T) => WvPwKey): WvCbSteps<T[][]> { return (yield* groupsSteps(items, keyOf)).map((g) => g.copies); }
function* groupsSteps<T>(items: Iterable<T>, keyOf: (it: T) => WvPwKey): WvCbSteps<Array<Group<T>>> {
    const clk = wvStepClock();
    const groups: Array<Group<T>> = [];
    const byDoi = new Map<string, Group<T>>();
    const byTitle = new Map<string, Array<Group<T>>>();
    for (const it of items) {
        if (clk.due()) { yield; clk.resumed(); }
        const { doi, title, type, venue } = keyOf(it);
        let g = doi ? byDoi.get(doi) : undefined;
        const same = title ? byTitle.get(title) : undefined;
        if (!g && same) {
            for (const h of same) {
                if ((!doi || !h.doi || h.doi === doi) && sameKind(h, type, venue)) { g = h; break; }
            }
        }
        else if (g && same) {
            // Found by its DOI: a work without one, of its title and year, is that work too.
            for (const h of same.filter((x) => x !== g && !x.doi && sameKind(x, type, venue))) {
                g.copies.unshift(...h.copies);
                for (const x of h.types) g.types.add(x);
                for (const x of h.venues) g.venues.add(x);
                same.splice(same.indexOf(h), 1);
                groups.splice(groups.indexOf(h), 1);
            }
        }
        if (!g) { g = { copies: [], doi: "", types: new Set(), venues: new Set() }; groups.push(g); }
        g.copies.push(it);
        g.types.add(type);
        if (venue) g.venues.add(venue);
        if (doi && !g.doi) { g.doi = doi; byDoi.set(doi, g); }
        if (title) {
            if (!same) byTitle.set(title, [g]);
            else if (!same.includes(g)) same.push(g);
        }
    }
    return groups;
}

/** How many works `items` make: all of them (`n`), those with a copy in My Library, with one in a group library, with
 *  both: n = mine + groups - both. */
export function wvPwCount(items: Array<WvPwKey & { mine: boolean }>): { n: number; mine: number; groups: number; both: number } {
    const out = { n: 0, mine: 0, groups: 0, both: 0 };
    for (const g of groupsOf(items, (it) => it)) {
        const mine = g.copies.some((c) => c.mine), groups = g.copies.some((c) => !c.mine);
        out.n++;
        if (mine) out.mine++;
        if (groups) out.groups++;
        if (mine && groups) out.both++;
    }
    return out;
}

const byCountThenName = <T extends { n: number }>(key: (x: T) => string) => (a: T, b: T): number =>
    (b.n - a.n) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);

/** An author of a work. `self`: known to be the researcher (true) or a namesake (false) by an identifier; absent: by name.
 *  `id`: their OpenAlex profile, when one is known. */
export interface WvPwAuthor { last: string; first: string; self?: boolean; id?: string }

/** One co-author of `works`: the fullest spelling, its folded form, the works (their places in the list given) that are
 *  surely theirs. `also`: the works more that bear the same name under another profile, or under none: another person, or
 *  the same one, which nothing here tells. `id`: their profile, "" when none is known. `twin`: that profile, for somebody whose
 *  name another person here has too: they signed a paper together, so they are two (peoplefix357, P9). */
export interface WvPwPerson { last: string; first: string; fl: string; ff: string; ambiguous: boolean; works: Set<number>; also: Set<number>; id: string; twin?: string }

/** Two given names of one last name may be one person's: they fit (wvPwNameFits) and, when both have a word written out,
 *  share one. "A. Ashok" may be "Ashok" or "A.", never "Amit", whose initial alone fits. */
function maybeOne(a: string, b: string): boolean {
    const wa = oneWord(a);
    if (wa && wa === oneWord(b)) return true;
    if (!wvPpNameMatch("x", a, "x", b)) return false;
    const long = (s: string) => wvPpFold(s).split(" ").filter((w) => w.length > 1);
    const la = long(a), lb = long(b);
    return !la.length || !lb.length || la.some((w) => lb.includes(w));
}

interface PwName { last: string; first: string; fl: string; ff: string; letters: number }
/** The works of one name by profile ("" none), each profile under its fullest form. */
type PwProfiles = Map<string, { name: PwName; works: Set<number> }>;

function addProfile(to: PwProfiles, id: string, name: PwName, works: Iterable<number>) {
    const e = to.get(id);
    if (!e) { to.set(id, { name, works: new Set(works) }); return; }
    if (name.letters > e.name.letters) e.name = name;
    for (const wi of works) e.works.add(wi);
}

/** The people one name stands for, by their profiles: the profile with the most works counts, the others that may be the
 *  same person are its `also`; one whose name says otherwise ("Amit" beside "Ashok"), or who signs a paper with it, is a person of
 *  their own, told apart in the same way. Works of no profile belong to the person when there is one profile only, else nothing tells whose they are. */
function byProfile(all: { rep: PwName; ambiguous: boolean; profiles: PwProfiles; works: Set<number> }): WvPwPerson[] {
    const person = (n: PwName, works: Set<number>, also: Set<number>, id: string): WvPwPerson => ({ last: n.last, first: n.first, fl: n.fl, ff: n.ff, ambiguous: all.ambiguous, works, also, id });
    let rest = [...all.profiles.entries()].filter(([id]) => id).map(([id, p]) => ({ id, name: p.name, works: p.works }));
    if (rest.length < 2) return [person(all.rep, all.works, new Set(), rest.length ? rest[0].id : "")];
    rest.sort((a, b) => (b.works.size - a.works.size) || (b.name.letters - a.name.letters) || (a.id < b.id ? -1 : 1));
    const out: WvPwPerson[] = [];
    while (rest.length) {
        const main = rest[0], also = new Set<number>();
        const mine = rest.slice(1).filter((p) => maybeOne(main.name.first, p.name.first) && ![...p.works].some((wi) => main.works.has(wi)));
        for (const p of mine) for (const wi of p.works) also.add(wi);
        const one = person(main.name, main.works, also, main.id);
        if (out.some((p) => p.last === one.last && p.first === one.first)) one.twin = one.id;
        out.push(one);
        rest = rest.filter((p) => p !== main && !mine.includes(p));
    }
    const none = all.profiles.get("");
    if (none) for (const wi of none.works) out[0].also.add(wi);
    for (const p of out) for (const wi of p.works) p.also.delete(wi);
    return out;
}

/** The co-authors of works given by their authors, the researcher (`self`: the name and its other forms) never one.
 *  Told apart as Researchers matches names (wvPpNameMatch): every form of a name (last and first names, folded) with the
 *  works it signs; then, per last name, the forms from the fullest down, each joining the one person it fits ("Lostrel, D."
 *  is "Lostrel, Dorvin") -- two full first names that differ are two people ("Wang, Jing", "Wang, Jun"; review 2026-12-02),
 *  and a form that fits two of them ("Wang, J.") stays apart, ambiguous. Once per work; under their fullest form.
 *  First, the forms that differ by spaces, hyphens or apostrophes alone are one (oneWord): "Meilan" with "Mei Lan", under
 *  the form with the most words, whose initials are the person's ("M. L." fits it, "M. E." does not). Last, by their
 *  OpenAlex profiles where they are known (byProfile): a name alone joined the works of an "Ashok" and an "Amit" under one
 *  "A. Ashok" (coauthors150, 2026-12-26). */
export function wvPwPeople(works: WvPwAuthor[][], self: Array<{ last: string; first: string }>): WvPwPerson[] { return wvCbRun(wvPwPeopleSteps(works, self)); }

/** A form of a name: its given names' words, folded; the works it signs. */
interface Form extends PwName { words: string[]; works: Set<number>; profiles: PwProfiles }
interface Told { rep: Form; works: Set<number>; profiles: PwProfiles; ambiguous: boolean }

/** wvPpNameMatch for two forms of one last name, not the same: their words agree as far as the shorter goes, an initial with
 *  any word it starts. The names are folded once: 1,000 forms of "Wang" are compared a hundred thousand times. */
function formsFit(a: string[], b: string[]): boolean {
    const n = Math.min(a.length, b.length);
    if (!n) return false;
    for (let i = 0; i < n; i++) if (a[i].length > 1 && b[i].length > 1 ? a[i] !== b[i] : a[i][0] !== b[i][0]) return false;
    return true;
}

const letters = (s: string): number => s.replace(/[^\p{L}]/gu, "").length;

function joinForm(to: { works: Set<number>; profiles: PwProfiles }, e: Form) {
    for (const wi of e.works) to.works.add(wi);
    for (const [id, p] of e.profiles) addProfile(to.profiles, id, p.name, p.works);
}

/** wvPwPeople in steps (lib/ref-citedby.ts): 3,700 papers with 5,500 co-authors held the window for 0.7 s. */
export function* wvPwPeopleSteps(works: WvPwAuthor[][], self: Array<{ last: string; first: string }>): WvCbSteps<WvPwPerson[]> {
    const clk = wvStepClock();
    const isSelf = new Map<string, boolean>();
    const selfOf = (a: WvPwAuthor, raw: string): boolean => {
        if (a.self !== undefined) return a.self;
        let v = isSelf.get(raw);
        if (v === undefined) {
            v = (self || []).some((s) => wvPwNameFits(a.last, a.first, s.last, s.first));
            isSelf.set(raw, v);
        }
        return v;
    };
    const forms = new Map<string, Form>(), written = new Map<string, Form>();
    const formOf = (last: string, first: string, raw: string): Form => {
        // A name in Chinese characters whole: a source cuts it, another does not.
        const han = wvPpHanWhole(last, first), fl = han || wvPpFold(last), ff = han ? "" : wvPpFold(first);
        const key = fl + "|" + ff;
        let e = forms.get(key);
        if (!e) { e = { last, first, fl, ff, words: ff ? ff.split(" ") : [], letters: letters(ff), works: new Set(), profiles: new Map() }; forms.set(key, e); }
        else if (letters(first) > letters(e.first)) { e.last = last; e.first = first; }
        written.set(raw, e);
        return e;
    };
    const read = (authors: WvPwAuthor[], wi: number) => {
        for (const a of authors) {
            const last = String(a.last || "").trim(), first = String(a.first || "").trim();
            if (!last) continue;
            const raw = last + "\u0001" + first;
            if (selfOf({ last, first, self: a.self }, raw)) continue;
            const e = written.get(raw) || formOf(last, first, raw);
            e.works.add(wi);
            addProfile(e.profiles, a.id || "", e, [wi]);
        }
    };
    for (let wi = 0; wi < works.length; wi++) {
        read(works[wi], wi);
        if (clk.over()) { yield; clk.resumed(); }
    }
    const byLast = new Map<string, Form[]>();
    for (const e of forms.values()) {
        const l = byLast.get(e.fl);
        if (l) l.push(e); else byLast.set(e.fl, [e]);
    }
    const co: WvPwPerson[] = [];
    for (const all of byLast.values()) {
        let list = all;
        if (list.length > 1) {
            const byWord = new Map<string, Form>(), gone = new Set<Form>();
            for (const e of list.slice().sort((a, b) => (b.words.length - a.words.length) || (a.ff < b.ff ? -1 : a.ff > b.ff ? 1 : 0))) {
                const w = oneWord(e.first);
                const had = w ? byWord.get(w) : undefined;
                if (!had) { if (w) byWord.set(w, e); continue; }
                joinForm(had, e);
                gone.add(e);
            }
            if (gone.size) list = list.filter((e) => !gone.has(e));
            if (clk.over()) { yield; clk.resumed(); }
        }
        list.sort((a, b) => (b.letters - a.letters) || (a.ff < b.ff ? -1 : a.ff > b.ff ? 1 : 0));
        // The people by their first initial: a form fits none of another one.
        const people: Told[] = [], under = new Map<string, Told[]>();
        for (const e of list) {
            const k = e.words.length ? e.words[0][0] : "";
            let near = under.get(k);
            if (!near) under.set(k, near = []);
            const fits = near.filter((p) => !p.ambiguous && formsFit(e.words, p.rep.words));
            if (fits.length === 1) joinForm(fits[0], e);
            else {
                const p: Told = { rep: e, works: e.works, profiles: e.profiles, ambiguous: fits.length > 1 };
                people.push(p);
                near.push(p);
            }
            if (clk.due()) { yield; clk.resumed(); }
        }
        for (const p of people) {
            co.push(...byProfile(p));
            if (clk.due()) { yield; clk.resumed(); }
        }
    }
    return joinCuts(co);
}

/** One name cut two ways ("Nguyen" | "Hung Van", "Van Nguyen" | "Hung") was two people: one, when nothing says two (a paper together,
 *  two profiles, a third of that name, initials alone). Under the name of the more works, never "Jr." */
function joinCuts(co: WvPwPerson[]): WvPwPerson[] {
    // Of two cuts of one name, one has another last name than its last word (several words, or "Jr." alone): only those, and who has that word as last name and more than one first name.
    const by = new Map<string, WvPwPerson[]>(), ends = new Set<string>(), endOf = (p: WvPwPerson) => wvPpLastKeyOf(p.fl, p.last, p.first), noName = (p: WvPwPerson) => Number(!p.fl.includes(" ") && endOf(p) !== p.fl);
    const other = new Set<string>();
    let was = "";
    // Those of one last name follow one another.
    for (const p of co) { if (p.fl === was && p.fl.length > 3) continue; was = p.fl; const e = endOf(p); if (e !== p.fl) { ends.add(e); other.add(p.fl); } }
    if (!ends.size) return co;
    for (const p of co) {
        if (!other.has(p.fl) && !(ends.has(p.fl) && p.ff.includes(" "))) continue;
        const k = wvPpNameKey(p.last, p.first), l = by.get(k);
        if (l) l.push(p); else by.set(k, [p]);
    }
    const gone = new Set<WvPwPerson>();
    for (const [k, l] of by) {
        // Initials alone fit too many.
        if (l.length !== 2 || !/\|(?:.* )?[^ ]{2}/.test(k) || l[0].fl === l[1].fl || l.some((p) => p.ambiguous || p.twin) || (l[0].id && l[1].id && l[0].id !== l[1].id)) continue;
        const [a, b] = l.slice().sort((x, y) => (noName(x) - noName(y)) || (y.works.size - x.works.size) || (x.fl.length - y.fl.length) || (x.fl < y.fl ? -1 : 1));
        if ([...b.works].some((wi) => a.works.has(wi))) continue;
        for (const wi of b.works) a.works.add(wi);
        for (const wi of b.also) a.also.add(wi);
        for (const wi of a.works) a.also.delete(wi);
        a.id = a.id || b.id;
        gone.add(b);
    }
    return gone.size ? co.filter((p) => !gone.has(p)) : co;
}

/** The chips of the co-authors `people`, the most works first, at most `cap`. A chip's words: the last name; with its
 *  initial when another chip has that last name; with the first name as written when the initial is not enough ("Wang
 *  Jing", "Wang Jun"). A name in Chinese characters is written whole: its family name says little ("奎", twice). */
export function wvPwChips(people: readonly WvPwPerson[], cap: number): WvPwCoauthor[] {
    return wvPwChipsOf(people.map((p) => ({ p, n: p.works.size, also: p.also.size })), cap);
}
/** ... with the numbers of works to say of each (`n`, `also`), when they are not all of the person's. */
export function wvPwChipsOf(people: ReadonlyArray<{ p: WvPwPerson; n: number; also: number }>, cap: number): WvPwCoauthor[] {
    // Those that cannot be among the first `cap` are not sorted: most of 5,000 sign one paper.
    const least = cap < people.length && cap > 0 ? people.map((x) => x.n).sort((a, b) => b - a)[cap - 1] : 0;
    const top = people.filter((x) => x.n >= least).map(({ p, n, also }) => ({ last: p.last, first: p.first, fl: p.fl, ff: p.ff, ambiguous: p.ambiguous, n, also, twin: p.twin }))
        .sort(byCountThenName((e) => e.fl + "|" + e.ff)).slice(0, cap);
    const initial = (e: { last: string; first: string }): string => {
        const m = /\p{L}/u.exec(e.first);
        return m ? e.last + " " + m[0].toUpperCase() + "." : e.last;
    };
    const lastSeen = new Map<string, number>(), initSeen = new Map<string, number>();
    for (const e of top) {
        lastSeen.set(e.fl, (lastSeen.get(e.fl) || 0) + 1);
        const k = wvPpFold(initial(e));
        initSeen.set(k, (initSeen.get(k) || 0) + 1);
    }
    return top.map((e) => {
        const han = wvPpHanWhole(e.last, e.first);
        let label = han || e.last;
        if (!han && (lastSeen.get(e.fl) || 0) > 1 && e.first) {
            label = initial(e);
            if ((initSeen.get(wvPpFold(label)) || 0) > 1) label = e.last + " " + e.first;
        }
        const c: WvPwCoauthor = { last: e.last, first: e.first, n: e.n, label, ambiguous: e.ambiguous };
        if (e.also) c.also = e.also;
        if (e.twin) { c.twin = e.twin; c.label += " (" + e.twin + ")"; }
        return c;
    });
}

/** The collections counted (`col`: id -> works), the most works first, then by name (`name`; without it, by id). */
export function wvPwColls(col: ReadonlyMap<number, number>, name?: (id: number) => string): Array<{ id: number; n: number }> {
    return [...col.entries()].map(([id, n]) => ({ id, n, key: name ? wvPpFold(name(id)) : "" }))
        .sort((a, b) => (b.n - a.n) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0) || (a.id - b.id)).map(({ id, n }) => ({ id, n }));
}

/** The researcher's works and what they share (the file's header). `self`:
 *  the researcher's name and its other forms, never a co-author. */
export function wvPwSummarize(items: WvPwItem[], self: Array<{ last: string; first: string }>, caps?: WvPwCaps, collName?: (id: number) => string): WvPwSummary {
    const cap = Object.assign({}, WV_PW_CAPS, caps || {});
    const fold = new Map<string, string>();
    const f = (s: string): string => {
        let v = fold.get(s);
        if (v === undefined) { v = wvPpFold(s); fold.set(s, v); }
        return v;
    };
    const groups = groupsOf(items || [], (it) => it.key || wvPwKeyOf(it, f));
    // Per work: the copy shown, its year and date, where its copies are.
    const works: Array<WvPwWork & { g: Group<WvPwItem> }> = groups.map((g) => {
        const best = g.copies.find((c) => c.mine) || g.copies[0];
        const dated = best.year != null ? best : g.copies.find((c) => c.year != null) || best;
        return {
            g, ids: g.copies.map((c) => c.id), best: best.id, title: String(best.title || ""),
            year: dated.year, date: String(dated.date || ""),
            mine: g.copies.some((c) => c.mine), groups: g.copies.some((c) => !c.mine),
        };
    });
    // Years.
    const perYear = new Map<number, number>();
    for (const w of works) if (w.year != null) perYear.set(w.year, (perYear.get(w.year) || 0) + 1);
    const years = [...perYear.entries()].sort((a, b) => a[0] - b[0]).map(([year, n]) => ({ year, n }));
    const co = wvPwPeople(works.map((w) => w.g.copies.flatMap((c) => c.authors || [])), self);
    const totals = { coauthors: co.length, venues: 0, collections: 0 };
    const coauthors = wvPwChips(co, cap.coauthors);
    // Venues: the shown copy's, else another copy's.
    const ven = new Map<string, { n: number; forms: Map<string, number>; key: string }>();
    for (const w of works) {
        const best = w.g.copies.find((c) => c.id === w.best);
        const v = String((best && best.venue) || (w.g.copies.find((c) => c.venue) || { venue: "" }).venue || "").trim();
        const k = v ? f(v) : "";
        if (!k) continue;
        let e = ven.get(k);
        if (!e) { e = { n: 0, forms: new Map(), key: k }; ven.set(k, e); }
        e.n++;
        e.forms.set(v, (e.forms.get(v) || 0) + 1);
    }
    totals.venues = ven.size;
    const venues = [...ven.values()].sort(byCountThenName((e) => e.key)).slice(0, cap.venues).map((e) => {
        let name = "", best = -1;
        for (const [form, n] of e.forms) if (n > best) { name = form; best = n; }
        return { name, n: e.n };
    });
    // Collections: every copy's, a work once in each.
    const col = new Map<number, number>();
    for (const w of works) {
        const ids = new Set<number>();
        for (const c of w.g.copies) for (const id of c.collections || []) ids.add(id);
        for (const id of ids) col.set(id, (col.get(id) || 0) + 1);
    }
    totals.collections = col.size;
    const collections = wvPwColls(col, collName).slice(0, cap.collections);
    // The latest: by date, then year; the undated last.
    const when = (w: WvPwWork): string => w.date || (w.year != null ? String(w.year).padStart(4, "0") + "-00-00" : "");
    const latest = works.slice().sort((a, b) => {
        const da = when(a), db = when(b);
        if (da !== db) return da < db ? 1 : -1;
        return a.title < b.title ? -1 : a.title > b.title ? 1 : 0;
    }).slice(0, cap.latest).map((w) => ({ ids: w.ids, best: w.best, title: w.title, year: w.year, date: w.date, mine: w.mine, groups: w.groups }));
    // Items per library.
    const lib = new Map<number, { lib: number; n: number; mine: boolean }>();
    for (const it of items || []) {
        let e = lib.get(it.lib);
        if (!e) { e = { lib: it.lib, n: 0, mine: !!it.mine }; lib.set(it.lib, e); }
        e.n++;
    }
    const libs = [...lib.values()].sort((a, b) => (b.n - a.n) || ((b.mine ? 1 : 0) - (a.mine ? 1 : 0)) || (a.lib - b.lib));
    return {
        items: (items || []).length, works: works.length,
        mine: works.filter((w) => w.mine).length, groups: works.filter((w) => w.groups).length,
        first: years.length ? years[0].year : null, last: years.length ? years[years.length - 1].year : null,
        years, coauthors, venues, collections, totals, latest, libs,
    };
}

// ---- the chart -------------------------------------------------------------------

/** One bar of the chart: the years it covers (`from`..`to`, one year unless
 *  the span is binned), its works, its slot's start (`slot` wide) and the
 *  bar inside it (`x`, `w`, `h`; `h` 0 for a year with none). `old`: the
 *  one of the oldest works, before the cut of the axis. */
export interface WvPwBar { from: number; to: number; n: number; x: number; w: number; h: number; slot: number; sx: number; old?: true }

/** The narrowest slot a bar gets (a 1- or 2-px bar and its gap); under it,
 *  years are grouped. The widest bar (the dataviz rule: never thicker). */
const MIN_SLOT = 3;
const MAX_BAR = 24;
/** Between the bar of the oldest works and the first year after it (px): the axis is cut there. */
export const WV_PW_CUT = 10;
/** That bar's slot, at the least: this and a digit's width for each of its number's, which so stands clear of the gridlines' figures
 *  at its left ("5" and "4" read as 54). */
const OLD_SLOT = 8, OLD_DIGIT = 6;

const barH = (n: number, max: number, H: number): number => (n > 0 ? Math.max(2, Math.round(n / max * H)) : 0);

/** The chart of `years` (wvPwSummarize's) in `width` x `height` px: one slot
 *  per year of the span, the years without a work an empty slot (a gap);
 *  more years than the width holds at MIN_SLOT are grouped into equal bins.
 *  Whole pixels everywhere (pixel-sharp at an SVG whose viewBox is its
 *  size); the chart's own width (`width` out) is the slots', at most the
 *  width given. A bar with works is at least 2 px high.
 *  The slots share the whole width -- the chart reaches its column's edge,
 *  short of it by the rounding alone (under one pixel per slot) -- and each
 *  bar, at most MAX_BAR wide, sits in the middle of its slot (ipcolor140
 *  cut 2, MJT 2026-12-22 08:07: "Use better the full width available"; a
 *  slot was at most MAX_BAR + 2 px, so 17 years stopped at 442 px in a
 *  930-px column). `old`: the works before that year are one bar, the first,
 *  as wide as a year's (oldbar357, MJT 2026-12-27: "The very old papers make
 *  the timeline difficult to read"). */
export function wvPwBars(years: Array<{ year: number; n: number }>, width: number, height: number, old = 0): { bars: WvPwBar[]; width: number; bin: number; max: number } {
    if (!years || !years.length) return { bars: [], width: 0, bin: 1, max: 0 };
    if (old > years[0].year && old <= years[years.length - 1].year) {
        const after = years.filter((y) => y.year >= old), n = years.reduce((s, y) => (y.year < old ? s + y.n : s), 0);
        const slot = Math.max(Math.min(MAX_BAR + 2, OLD_SLOT + OLD_DIGIT * String(n).length), Math.min(MAX_BAR + 2, Math.floor((width - WV_PW_CUT) / (years[years.length - 1].year - after[0].year + 2))));
        const g = wvPwBars(after, width - slot - WV_PW_CUT, height), w = slot - 2;
        const bars: WvPwBar[] = [{ from: years[0].year, to: after[0].year - 1, n, x: 1, w, h: 0, slot, sx: 0, old: true }, ...g.bars.map((b) => ({ ...b, x: b.x + slot + WV_PW_CUT, sx: b.sx + slot + WV_PW_CUT }))];
        const max = Math.max(n, g.max);
        for (const b of bars) b.h = barH(b.n, max, height);
        return { bars, width: g.width + slot + WV_PW_CUT, bin: g.bin, max };
    }
    const first = years[0].year, last = years[years.length - 1].year;
    const span = last - first + 1;
    const W = Math.max(1, Math.floor(Number(width) || 0));
    const H = Math.max(1, Math.floor(Number(height) || 0));
    let bin = 1;
    while (bin < span && Math.ceil(span / bin) * MIN_SLOT > W) bin++;
    const nb = Math.ceil(span / bin);
    const slot = Math.max(1, Math.floor(W / nb));
    const gap = slot >= 6 ? 2 : slot >= 3 ? 1 : 0;
    const bw = Math.max(1, Math.min(MAX_BAR, slot - gap));
    const off = Math.floor((slot - bw) / 2);
    const per = new Map<number, number>();
    for (const y of years) per.set(y.year, (per.get(y.year) || 0) + y.n);
    const bars: WvPwBar[] = [];
    for (let i = 0; i < nb; i++) {
        const from = first + i * bin, to = Math.min(last, from + bin - 1);
        let n = 0;
        for (let y = from; y <= to; y++) n += per.get(y) || 0;
        bars.push({ from, to, n, x: i * slot + off, w: bw, h: 0, slot, sx: i * slot });
    }
    const max = Math.max(...bars.map((b) => b.n));
    for (const b of bars) b.h = barH(b.n, max, H);
    return { bars, width: nb * slot, bin, max };
}

/** The bars' area of the works chart (px): what it always has, what it takes where there is room (yearhigh140, MJT
 *  2026-12-22 15:02: "There is more vertical space now to make the publications by year graph a bit higher"), and the
 *  step it grows by. */
export const WV_PW_PLOT = { min: 30, max: 72, step: 6 };

/** The bars' area for `free` px of room under the chart's column, the chart at its lowest: whole steps, never more than
 *  the room, between the two heights. */
export function wvPwPlotOf(free: number): number {
    const { min, max, step } = WV_PW_PLOT;
    return Math.min(max, min + Math.floor(Math.max(0, Number(free) || 0) / step) * step);
}

/** A list of the page's overview under the chart -- the journals, the collections -- as wvPwFit reads it: `total`, its
 *  short list `cap`, the columns its rows flow in and their height. `box`: the height (px) of the scrolling box of a list
 *  opened by its "+N", at its lowest. */
export interface WvPwFitList { total: number; cap: number; cols: number; rowH: number; box?: number }
/** A height such a list can take: `n` rows shown, `lines` high, `h` px more than its short list (an open one: than its
 *  box at the lowest). */
export interface WvPwFitStep { n: number; lines: number; h: number }

/** The px a list drawn with `n` rows (`more`: an open one's box, higher by as much) is higher than at its lowest. The
 *  "+N" of a list that hides some takes the place of one row. */
export function wvPwListExtra(l: WvPwFitList, n: number, more = 0): number {
    const cols = Math.max(1, l.cols), lines = (k: number) => Math.ceil((k + (k < l.total ? 1 : 0)) / cols);
    if (l.box == null) return (lines(n) - lines(Math.min(l.total, l.cap))) * l.rowH;
    const all = Math.ceil(l.total / cols) * l.rowH;
    return Math.min(l.box + more, all) - Math.min(l.box, all);
}

/** The heights a list can take, the lowest first: its short list; then whole lines, each filled, up to the whole list.
 *  A short list whose last line has room to spare is filled for nothing (`h` 0). */
export function wvPwListSteps(l: WvPwFitList): WvPwFitStep[] {
    const cols = Math.max(1, l.cols), all = Math.ceil(l.total / cols);
    if (!(l.rowH > 0)) return [{ n: Math.min(l.total, l.cap), lines: 0, h: 0 }];
    if (l.box != null) {
        const low = Math.floor(l.box / l.rowH), out: WvPwFitStep[] = [{ n: l.total, lines: low, h: 0 }];
        for (let k = 1; l.box + (k - 1) * l.rowH < all * l.rowH; k++) out.push({ n: l.total, lines: low + k, h: wvPwListExtra(l, l.total, k * l.rowH) });
        return out;
    }
    let n = Math.min(l.total, l.cap);
    const low = Math.ceil((n + (n < l.total ? 1 : 0)) / cols), out: WvPwFitStep[] = [{ n, lines: low, h: 0 }];
    for (let L = low; n < l.total && L <= all; L++) {
        const m = l.total <= L * cols ? l.total : L * cols - 1;
        if (m > n) out.push({ n: n = m, lines: L, h: (L - low) * l.rowH });
    }
    return out;
}

/** What the overview does with `free` px of room, the chart and the lists at their lowest (fillroom140, MJT 2026-12-22
 *  15:51: "Looks like a lot of empty space is wasted"): the chart first, up to its highest; then the lists line by line,
 *  the next line always to the one with the fewest (the first of them on a tie) that still hides something. No room: all
 *  at their lowest. So the lists give way before the chart, and the chart before a scroll bar. `steps`: each list's
 *  place in its wvPwListSteps. */
export function wvPwFit(free: number, lists: WvPwFitList[]): { plot: number; steps: number[] } {
    const plot = wvPwPlotOf(free), at = lists.map(() => 0);
    let rest = (Number(free) || 0) - (plot - WV_PW_PLOT.min);
    const all = lists.map(wvPwListSteps);
    const open = new Set(rest >= 0 ? lists.keys() : []);
    while (open.size) {
        let k = -1;
        for (const i of open) if (k < 0 || all[i][at[i]].lines < all[k][at[k]].lines) k = i;
        const now = all[k][at[k]], next = all[k][at[k] + 1];
        // A pixel kept back: the part's own height is a rounded one, and a scroll bar would take the columns' width.
        if (!next || (next.h > now.h && next.h - now.h > rest - 1)) { open.delete(k); continue; }
        rest -= next.h - now.h;
        at[k]++;
    }
    return { plot, steps: at };
}

/** How many gridlines a bars' area of `plotH` px takes at most: two in the lowest (MJT's "Peak + 2 gridlines"), about
 *  four in the highest. */
export function wvPwGridMost(plotH: number): number {
    return plotH >= 60 ? 5 : plotH >= 45 ? 3 : 2;
}

/** The chart's gridlines (ppage140, MJT 2026-12-20 21:52: "How can I get a faster understanding of what numbers
 *  correspond to the heights displayed?", 21:53 "Peak + 2 gridlines"): the round values under the peak `max` where a
 *  faint line goes, at most `most` (two), never one within `labelH` px of the peak's top in a plot `plotH` px high (the peak's
 *  own count is written there) nor two lines closer than `labelH` (their labels would overlap): the multiples of the
 *  first 1-2-5 step (1, 2, 5, 10, 20, 50, ...) that is that far apart and leaves no more such lines -- in a 30-px
 *  plot with 7-px figures, peak 29: 10 and 20; peak 21: 10; peak 8: 5; peak 7: 2 and 4; peak 4: 2; peak 3: 1 and 2. A peak of 1 or 2:
 *  none (its label alone says it). Ascending. */
export function wvPwGrid(max: number, plotH: number, labelH: number, most = 2): number[] {
    const M = Math.floor(Number(max) || 0), H = Number(plotH) || 0, L = Math.max(0, Number(labelH) || 0);
    if (M < 3 || H <= 0) return [];
    const clear = (v: number) => (M - v) / M * H >= L;
    for (let p = 1; p <= M; p *= 10) {
        for (const m of [1, 2, 5]) {
            const out: number[] = [];
            // Two lines' labels never overlap: a step at least a label's height apart.
            if (m * p / M * H < L) continue;
            for (let v = m * p; v < M; v += m * p) if (clear(v)) out.push(v);
            if (out.length <= most) return out;
        }
    }
    return [];
}

/** The chart of `years` in `width` px with its gridlines (wvPwGrid) and `left`, the px kept free at the bars' left for the
 *  gridlines' figures, which so never lie on a bar (chartaxis143: "4" and "2" were on the first one): the widest figure at
 *  `digitW` px a digit, and `gap`. No gridline, nothing kept. The bars' own `x` start after it, at 0; `width` out is theirs.
 *  Bars with less width may be grouped anew, for a higher peak and wider figures: until these fit. */
export function wvPwChart(years: Array<{ year: number; n: number }>, width: number, height: number, labelH: number, digitW: number, gap: number, old = 0): ReturnType<typeof wvPwBars> & { grid: number[]; left: number } {
    for (let left = 0; ;) {
        const g = wvPwBars(years, width - left, height, old), grid = wvPwGrid(g.max, height, labelH, wvPwGridMost(height));
        const need = grid.length ? Math.ceil(String(grid[grid.length - 1]).length * digitW) + gap : 0;
        if (need <= left) return { ...g, grid, left };
        left = need;
    }
}

/** A part of a chart, from `x0` to `x1` (px), with its own scale: its highest count `max` fills the height; its gridlines. */
export interface WvPwSide { x0: number; x1: number; max: number; grid: number[] }
/** One side's highest bar this many times the other's: each side its own scale, or the low one's bars all look the same. */
const TWO_SCALES = 5;

/** wvPwChart, with a scale for the years up to `split` and one for those after, where the highest of one is at least
 *  TWO_SCALES times the other's (simpane148: a paper cites 40 works and 2,000 cite it). The bar that holds `split` is of the
 *  first. `right`: the px kept free at the bars' right for the second's figures, as `left` for the first's. */
export function wvPwChartSides(years: Array<{ year: number; n: number }>, split: number, width: number, height: number, labelH: number, digitW: number, gap: number, old = 0): ReturnType<typeof wvPwChart> & { right: number; sides: WvPwSide[] } {
    const one = wvPwChart(years, width, height, labelH, digitW, gap, old), alone = { ...one, right: 0, sides: [{ x0: 0, x1: one.width, max: one.max, grid: one.grid }] };
    const need = (grid: number[]): number => (grid.length ? Math.ceil(String(grid[grid.length - 1]).length * digitW) + gap : 0);
    for (let left = 0, right = 0; ;) {
        const g = wvPwBars(years, width - left - right, height, old), k = g.bars.filter((b) => b.from <= split).length;
        const parts = [g.bars.slice(0, k), g.bars.slice(k)], [a, z] = parts.map((l) => Math.max(0, ...l.map((b) => b.n)));
        if (!a || !z || Math.max(a, z) < TWO_SCALES * Math.min(a, z)) return alone;
        const at = g.bars[k].sx, [ga, gz] = [a, z].map((m) => wvPwGrid(m, height, labelH, wvPwGridMost(height)));
        if (need(ga) <= left && need(gz) <= right) {
            parts.forEach((l, i) => { for (const b of l) b.h = barH(b.n, i ? z : a, height); });
            // Two px between the two, in the lines and the baseline.
            return { ...g, grid: ga, left, right, sides: [{ x0: 0, x1: at - 1, max: a, grid: ga }, { x0: at + 1, x1: g.width, max: z, grid: gz }] };
        }
        left = Math.max(left, need(ga));
        right = Math.max(right, need(gz));
    }
}

/** A year written under the chart: centred at `cx`, or `held` at the chart's left or right end. */
export interface WvPwAxisLabel { year: number; cx: number; held?: "start" | "end" }

/** The year axis's labels, ascending. The first and the last year, each centred under its own bar and held inside the
 *  chart at its ends, as the counts above the bars are (chartaxis143, master 2026-12-26); one year alone: one label. Where
 *  the two would come within `gap` px, each at its end. Between them (ppage140 cut 3b, MJT 2026-12-20 22:49: "I need more
 *  than the first and last years") the multiples of the first step of 5, 10, 20, 25, 50 or 100 years whose labels
 *  (`labelW` px wide, centred under their year) leave at least a label's width between them -- never less than `gap`
 *  px --, each with its centre `cx` in the chart of `bars` (wvPwBars'; a year inside a grouped bar at its share of the
 *  slot). One that would come within `gap` px of the first or the last year's label is dropped. 1987-2025 at 1014 px:
 *  1990, 1995, ... 2020; at 300 px: 2000 and 2010; at 176 px: 2000. `oldW`: how wide what is written under the bar of the oldest
 *  works is, in place of its first year; round years stand under the even part alone. */
export function wvPwAxisYears(bars: WvPwBar[], labelW: number, gap: number, oldW = 0): WvPwAxisLabel[] {
    if (!bars || !bars.length) return [];
    const LW = Math.max(1, Number(labelW) || 0), G = Math.max(0, Number(gap) || 0);
    const start = bars[0], end = bars[bars.length - 1];
    const first = start.from, last = end.to, W = end.sx + end.slot;
    const FW = start.old && oldW > 0 ? oldW : LW, even = start.old ? bars[1].from - 1 : first;
    const under = (year: number, b: WvPwBar): WvPwAxisLabel => {
        const cx = b.x + b.w / 2, w = b === start ? FW : LW;
        return cx < w / 2 ? { year, cx: w / 2, held: "start" } : cx > W - LW / 2 ? { year, cx: W - LW / 2, held: "end" } : { year, cx };
    };
    let a = under(first, start), z = under(last, end);
    if (first === last) return [a];
    if (z.cx - a.cx < (FW + LW) / 2 + G) { a = { year: first, cx: FW / 2, held: "start" }; z = { year: last, cx: W - LW / 2, held: "end" }; }
    const cxOf = (y: number): number => {
        const b = bars.find((x) => y >= x.from && y <= x.to);
        if (!b) return -1;
        return b.from === b.to ? b.x + b.w / 2 : b.sx + b.slot * (y - b.from + 0.5) / (b.to - b.from + 1);
    };
    const room = LW + Math.max(G, LW);
    for (const step of [5, 10, 20, 25, 50, 100]) {
        const pts: WvPwAxisLabel[] = [];
        for (let y = Math.ceil((even + 1) / step) * step; y < last; y += step) pts.push({ year: y, cx: cxOf(y) });
        if (pts.some((p, i) => i > 0 && p.cx - pts[i - 1].cx < room)) continue;
        return [a, ...pts.filter((p) => p.cx - a.cx >= (FW + LW) / 2 + G && z.cx - p.cx >= LW + G), z];
    }
    return [a, z];
}

/** The chosen years written under the chart: `text` from `x0` to `x1` px. */
export interface WvPwPick { text: string; x0: number; x1: number }
/** The years chosen as `spans` (both ends in, in any order), under the `bars` they are: one year under its bar, more the first and the last
 *  of them, or "2015–2019" in the middle where the two would touch. `one`, `two`: a year's width and a span's; `width`: the
 *  chart's, which none leaves. One that has no room beside those before it is left out. */
export function wvPwPicks(bars: ReadonlyArray<{ from: number; to: number; cx: number }>, spans: ReadonlyArray<readonly [number, number]>, o: { one: number; two: number; width: number; gap: number }): WvPwPick[] {
    const all: [number, number][] = [], out: WvPwPick[] = [];
    for (const s of spans.slice().sort((a, b) => a[0] - b[0])) { const l = all[all.length - 1]; if (l && s[0] <= l[1] + 1) l[1] = Math.max(l[1], s[1]); else all.push([s[0], s[1]]); }
    const at = (text: string, w: number, cx: number): WvPwPick => { const x0 = Math.max(0, Math.min(o.width - w, cx - w / 2)); return { text, x0, x1: x0 + w }; };
    for (const [lo, hi] of all) {
        const own = bars.filter((b) => b.from <= hi && b.to >= lo);
        if (!own.length) continue;
        const a = own[0], z = own[own.length - 1], from = Math.max(lo, a.from), to = Math.min(hi, z.to);
        let l = from === to ? [at(String(from), o.one, a.cx)] : [at(String(from), o.one, a.cx), at(String(to), o.one, z.cx)];
        if (l.length > 1 && l[0].x1 + o.gap > l[1].x0) l = [at(from + "–" + to, o.two, (a.cx + z.cx) / 2)];
        if (!l.some((x) => out.some((y) => x.x0 < y.x1 + o.gap && x.x1 > y.x0 - o.gap))) out.push(...l);
    }
    return out;
}

/** A bar's outline from the baseline (`y + h`) up: its top corners rounded
 *  2 px when it is 6 px wide and 4 px high or more (the dataviz rule's
 *  rounded data end, scaled to a pane-sized chart), square otherwise. */
export function wvPwBarPath(x: number, y: number, w: number, h: number): string {
    const b = y + h;
    if (w >= 6 && h >= 4) {
        const r = 2;
        return "M" + x + " " + b + "V" + (y + r) + "Q" + x + " " + y + " " + (x + r) + " " + y + "H" + (x + w - r)
            + "Q" + (x + w) + " " + y + " " + (x + w) + " " + (y + r) + "V" + b + "Z";
    }
    return "M" + x + " " + b + "V" + y + "H" + (x + w) + "V" + b + "Z";
}
