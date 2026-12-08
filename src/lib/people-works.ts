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
//     as Researchers matches names, the researcher never among them under any
//     form of the name;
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

import { wvPpFold, wvPpNameMatch } from "./people-record";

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
 *  counted apart and naming no one. */
export interface WvPwCoauthor { last: string; first: string; n: number; label: string; ambiguous: boolean }

export interface WvPwSummary {
    /** Items read, and the works they fold into. */
    items: number;
    works: number;
    /** Works with a copy in My Library, with a copy in a group library (a work in both counts in both). */
    mine: number;
    groups: number;
    first: number | null;
    last: number | null;
    /** The years with at least one work, oldest first. */
    years: Array<{ year: number; n: number }>;
    coauthors: WvPwCoauthor[];
    venues: Array<{ name: string; n: number }>;
    collections: Array<{ id: number; n: number }>;
    latest: WvPwWork[];
    /** The items per library, most first, My Library first on a tie. */
    libs: Array<{ lib: number; n: number; mine: boolean }>;
}

export interface WvPwCaps { coauthors?: number; venues?: number; collections?: number; latest?: number }

const CAPS: Required<WvPwCaps> = { coauthors: 6, venues: 3, collections: 3, latest: 5 };

/** A DOI as written in a field, an Extra line or an address: lower case, no
 *  "https://doi.org/" nor "doi:"; "" when it is no DOI. */
export function wvPwDoi(s: string): string {
    let v = String(s || "").trim().toLowerCase();
    v = v.replace(/^(?:https?:\/\/)?(?:dx\.)?doi\.org\//, "").replace(/^doi:\s*/, "");
    return /^10\.\d{4,9}\/\S+$/.test(v) ? v : "";
}

interface Group {
    copies: WvPwItem[];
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
function sameKind(g: Group, type: string, venue: string): boolean {
    if (!type || g.types.has("") || g.types.has(type)) return true;
    if (ARTICLE_TYPES.has(type)) for (const t of g.types) if (ARTICLE_TYPES.has(t)) return true;
    return !!venue && g.venues.has(venue);
}

const byCountThenName = <T extends { n: number }>(key: (x: T) => string) => (a: T, b: T): number =>
    (b.n - a.n) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);

/** The researcher's works and what they share (the file's header). `self`:
 *  the researcher's name and its other forms, never a co-author. */
export function wvPwSummarize(items: WvPwItem[], self: Array<{ last: string; first: string }>, caps?: WvPwCaps): WvPwSummary {
    const cap = Object.assign({}, CAPS, caps || {});
    const fold = new Map<string, string>();
    const f = (s: string): string => {
        let v = fold.get(s);
        if (v === undefined) { v = wvPpFold(s); fold.set(s, v); }
        return v;
    };
    // The works: by DOI, else by title and year; a copy with a DOI joins a
    // title-and-year work that has none or the same one, a copy of the same
    // kind only (sameKind).
    const groups: Group[] = [];
    const byDoi = new Map<string, Group>();
    const byTitle = new Map<string, Group[]>();
    for (const it of items || []) {
        const doi = wvPwDoi(it.doi);
        const t = f(String(it.title || ""));
        const tkey = t ? t + "|" + (it.year == null ? "" : it.year) : "";
        const type = String(it.type || "");
        const vkey = it.venue ? f(String(it.venue)) : "";
        let g: Group | undefined = doi ? byDoi.get(doi) : undefined;
        const same = tkey ? byTitle.get(tkey) : undefined;
        if (!g && same) {
            for (const h of same) {
                if ((!doi || !h.doi || h.doi === doi) && sameKind(h, type, vkey)) { g = h; break; }
            }
        }
        if (!g) { g = { copies: [], doi: "", types: new Set(), venues: new Set() }; groups.push(g); }
        g.copies.push(it);
        g.types.add(type);
        if (vkey) g.venues.add(vkey);
        if (doi && !g.doi) { g.doi = doi; byDoi.set(doi, g); }
        if (tkey) {
            if (!same) byTitle.set(tkey, [g]);
            else if (!same.includes(g)) same.push(g);
        }
    }
    // Per work: the copy shown, its year and date, where its copies are.
    const works: Array<WvPwWork & { g: Group }> = groups.map((g) => {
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
    // Co-authors, told apart as Researchers matches names (wvPpNameMatch):
    // every form of a name (last and first names, folded) with the works it
    // signs; then, per last name, the forms from the fullest down, each joining
    // the one person it fits ("Lohse, D." is "Lohse, Detlef") -- two full first
    // names that differ are two people ("Wang, Jing", "Wang, Jun"; review
    // 2026-12-02), and a form that fits two of them ("Wang, J.") stays apart,
    // ambiguous. Counted once per work; shown under their fullest form.
    const isSelf = new Map<string, boolean>();
    const selfOf = (a: { last: string; first: string }, raw: string): boolean => {
        let v = isSelf.get(raw);
        if (v === undefined) {
            v = (self || []).some((s) => !!wvPpNameMatch(a.last, a.first, s.last, s.first));
            isSelf.set(raw, v);
        }
        return v;
    };
    interface Form { last: string; first: string; fl: string; ff: string; letters: number; works: Set<number> }
    const letters = (s: string): number => s.replace(/[^\p{L}]/gu, "").length;
    const forms = new Map<string, Form>();
    works.forEach((w, wi) => {
        for (const c of w.g.copies) {
            for (const a of c.authors || []) {
                const last = String(a.last || "").trim(), first = String(a.first || "").trim();
                if (!last) continue;
                const raw = last + "\u0001" + first;
                if (selfOf({ last, first }, raw)) continue;
                const fl = f(last), ff = f(first);
                const key = fl + "|" + ff;
                let e = forms.get(key);
                if (!e) { e = { last, first, fl, ff, letters: letters(ff), works: new Set() }; forms.set(key, e); }
                else if (letters(first) > letters(e.first)) { e.last = last; e.first = first; }
                e.works.add(wi);
            }
        }
    });
    const byLast = new Map<string, Form[]>();
    for (const e of forms.values()) {
        const l = byLast.get(e.fl);
        if (l) l.push(e); else byLast.set(e.fl, [e]);
    }
    const co: Array<{ last: string; first: string; fl: string; ff: string; n: number; ambiguous: boolean }> = [];
    for (const list of byLast.values()) {
        list.sort((a, b) => (b.letters - a.letters) || (a.ff < b.ff ? -1 : a.ff > b.ff ? 1 : 0));
        const people: Array<{ rep: Form; works: Set<number>; ambiguous: boolean }> = [];
        for (const e of list) {
            const fits = list.length === 1 ? [] : people.filter((p) => !p.ambiguous && !!wvPpNameMatch(e.fl, e.ff, p.rep.fl, p.rep.ff));
            if (fits.length === 1) { for (const wi of e.works) fits[0].works.add(wi); }
            else people.push({ rep: e, works: new Set(e.works), ambiguous: fits.length > 1 });
        }
        for (const p of people) co.push({ last: p.rep.last, first: p.rep.first, fl: p.rep.fl, ff: p.rep.ff, n: p.works.size, ambiguous: p.ambiguous });
    }
    const coTop = co.sort(byCountThenName((e) => e.fl + "|" + e.ff)).slice(0, cap.coauthors);
    // The chip's words: the last name; with its initial when another chip has
    // that last name; with the first name as written when the initial is not
    // enough ("Wang Jing", "Wang Jun").
    const initial = (e: { last: string; first: string }): string => {
        const m = /\p{L}/u.exec(e.first);
        return m ? e.last + " " + m[0].toUpperCase() + "." : e.last;
    };
    const lastSeen = new Map<string, number>(), initSeen = new Map<string, number>();
    for (const e of coTop) {
        lastSeen.set(e.fl, (lastSeen.get(e.fl) || 0) + 1);
        const k = f(initial(e));
        initSeen.set(k, (initSeen.get(k) || 0) + 1);
    }
    const coauthors: WvPwCoauthor[] = coTop.map((e) => {
        let label = e.last;
        if ((lastSeen.get(e.fl) || 0) > 1 && e.first) {
            label = initial(e);
            if ((initSeen.get(f(label)) || 0) > 1) label = e.last + " " + e.first;
        }
        return { last: e.last, first: e.first, n: e.n, label, ambiguous: e.ambiguous };
    });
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
    const collections = [...col.entries()].map(([id, n]) => ({ id, n }))
        .sort((a, b) => (b.n - a.n) || (a.id - b.id)).slice(0, cap.collections);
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
        years, coauthors, venues, collections, latest, libs,
    };
}

// ---- the chart -------------------------------------------------------------------

/** One bar of the chart: the years it covers (`from`..`to`, one year unless
 *  the span is binned), its works, its slot's start (`slot` wide) and the
 *  bar inside it (`x`, `w`, `h`; `h` 0 for a year with none). */
export interface WvPwBar { from: number; to: number; n: number; x: number; w: number; h: number; slot: number; sx: number }

/** The narrowest slot a bar gets (a 1- or 2-px bar and its gap); under it,
 *  years are grouped. The widest bar (the dataviz rule: never thicker). */
const MIN_SLOT = 3;
const MAX_BAR = 24;

/** The chart of `years` (wvPwSummarize's) in `width` x `height` px: one slot
 *  per year of the span, the years without a work an empty slot (a gap);
 *  more years than the width holds at MIN_SLOT are grouped into equal bins.
 *  Whole pixels everywhere (pixel-sharp at an SVG whose viewBox is its
 *  size); the chart's own width (`width` out) is the slots', at most the
 *  width given. A bar with works is at least 2 px high. */
export function wvPwBars(years: Array<{ year: number; n: number }>, width: number, height: number): { bars: WvPwBar[]; width: number; bin: number; max: number } {
    if (!years || !years.length) return { bars: [], width: 0, bin: 1, max: 0 };
    const first = years[0].year, last = years[years.length - 1].year;
    const span = last - first + 1;
    const W = Math.max(1, Math.floor(Number(width) || 0));
    const H = Math.max(1, Math.floor(Number(height) || 0));
    let bin = 1;
    while (bin < span && Math.ceil(span / bin) * MIN_SLOT > W) bin++;
    const nb = Math.ceil(span / bin);
    const slot = Math.max(1, Math.min(Math.floor(W / nb), MAX_BAR + 2));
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
    for (const b of bars) b.h = b.n > 0 ? Math.max(2, Math.round(b.n / max * H)) : 0;
    return { bars, width: nb * slot, bin, max };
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
