// One rule for "are these items one work?" (citedworks142, from the library map's of
// 1.4.1-cgraph.8): the Cited by section folds the copies of a citing paper with it
// (lib/ref-citedby.ts), the library map can take it over (lib/citegraph-build.ts). Pure.
//
// What JOINS items (a shared DOI, one title, a match naming them together) is the
// caller's. Here is what KEEPS THEM APART whatever joins them:
// - a book and its chapter (or paper of its proceedings, or entry of it), DOI or not;
// - each has a DOI and they share none -- with `versions`, but for a preprint and its article;
// - two chapters, each with a DOI of its own beside the book's;
// - their titles clearly differ: a DOI pasted on another paper -- but for one DOI, one first author
//   and one year, all known, not two parts of a book: a paper filed under its French title and
//   under its English one.
// Asked of EVERY two items of the groups to be joined, so that no third item chains them.

/** What the rule needs of an item: `ct` its compact title (ref-match.ts wvRefCompact), `first` its
 *  first author compact, `type` Zotero's item type name, `year` as written (absent: unknown). */
export interface WvSwItem { ct: string; dois: string[]; first: string; type?: string; year?: string }

/** The types of a part of a book, and of the book (Zotero files proceedings as one). */
const PART_TYPES = new Set(["bookSection", "conferencePaper", "encyclopediaArticle", "dictionaryEntry"]);
const WHOLE_TYPE = "book";

/** A title this short (compact) holds nothing and names no copy (ref-match.ts MIN_TITLE). */
const MIN_TITLE = 10;

/** A preprint server's DOI: arXiv, bioRxiv / medRxiv (10.1101 or 10.64898, then a date or a
 *  number: 10.1101 is also Cold Spring Harbor's journals'), ChemRxiv, SSRN, Research Square, OSF,
 *  EarthArXiv, Preprints.org, TechRxiv, Authorea. */
const PREPRINT_DOI = /^10\.(?:48550\/arxiv\.|(?:1101|64898)\/(?:\d{4}\.\d\d\.\d\d\.)?\d{6,}|26434\/chemrxiv|2139\/ssrn\.|21203\/rs\.|312(?:19|34)\/osf\.io\/|31223\/|20944\/preprints|36227\/techrxiv|22541\/)/;

/** Two compact titles this alike or more (alike) may be one work's. */
const TITLE_ALIKE = 0.6;
const NOT_LATIN = /[\u0250-\uffff]/g;

/** How alike two compact titles are, 0 to 1: the pairs of letters they share (Dice), so
 *  the words' order does not count; 1 when one holds the other (a subtitle left out). */
function alike(a: string, b: string): number {
    const [s, l] = a.length <= b.length ? [a, b] : [b, a];
    if (s === l || (s.length >= MIN_TITLE && l.indexOf(s) >= 0)) return 1;
    if (s.length < 2) return 0;
    const n = new Map<string, number>();
    for (let i = 0; i < l.length - 1; i++) { const g = l.slice(i, i + 2); n.set(g, (n.get(g) || 0) + 1); }
    let both = 0;
    for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2), k = n.get(g) || 0; if (k) { both++; n.set(g, k - 1); } }
    return 2 * both / (s.length + l.length - 2);
}

/** Is a text mostly in another script than the Latin one? */
const foreign = (t: string): boolean => (t.match(NOT_LATIN) || []).length * 2 > t.length;

/** Do the titles clearly differ? Not said of an item without a title, nor of two titles
 *  in two scripts (one paper filed in Chinese and in English). */
function otherTitle(a: WvSwItem, b: WvSwItem): boolean {
    if (!a.ct || !b.ct || a.ct === b.ct) return false;
    if (foreign(a.ct) !== foreign(b.ct)) return false;
    return alike(a.ct, b.ct) < TITLE_ALIKE;
}

/** A preprint and its article under two DOIs, not both publishers': one of the two is a
 *  preprint, its DOI a preprint server's, with the same title and first author, both known. */
function versionsOf(a: WvSwItem, b: WvSwItem): boolean {
    const pre = (x: WvSwItem) => (x.type === "preprint" || x.dois.length > 0) && x.dois.every((d) => PREPRINT_DOI.test(d));
    return pre(a) !== pre(b) && a.ct.length >= MIN_TITLE && a.ct === b.ct && !!a.first && a.first === b.first;
}

/** Is `a` a part of a book, `b` a book? */
export function wvSwPart(a: WvSwItem, b: WvSwItem): boolean { return b.type === WHOLE_TYPE && PART_TYPES.has(a.type || ""); }

const shareDoi = (a: string[], b: string[]): boolean => a.some((d) => b.indexOf(d) >= 0);
const lacks = (a: string[], b: string[]): boolean => a.some((d) => b.indexOf(d) < 0);

/** Two parts of a book. */
const bothParts = (a: WvSwItem, b: WvSwItem): boolean => PART_TYPES.has(a.type || "") && PART_TYPES.has(b.type || "");

/** One paper filed in two scripts, its first author's name too, so that no name can be compared
 *  (the caller has seen the shared DOI): the years equal or one unknown; no book, no part of one. */
export function wvSwTwoScripts(a: WvSwItem, b: WvSwItem): boolean {
    return !!a.ct && !!b.ct && !!a.first && !!b.first && foreign(a.ct) !== foreign(b.ct) && foreign(a.first) !== foreign(b.first)
        && (!a.year || !b.year || a.year === b.year) && !bothParts(a, b) && !wvSwPart(a, b) && !wvSwPart(b, a);
}

/** One paper under two titles: one DOI, first author and year, all known. Never two parts of a book,
 *  which may both carry the book's DOI, by one author the same year. */
function twoTitles(a: WvSwItem, b: WvSwItem): boolean {
    return shareDoi(a.dois, b.dois) && !!a.first && a.first === b.first && !!a.year && a.year === b.year && !bothParts(a, b);
}

/** Two works though one DOI names both: a book and its part; two parts, each with a DOI of its
 *  own beside the book's; two titles that clearly differ. Two copies of a paper that carry the
 *  DOIs of two preprints beside the paper's are one work. */
export function wvSwOther(a: WvSwItem, b: WvSwItem): boolean {
    if (wvSwPart(a, b) || wvSwPart(b, a)) return true;
    if (bothParts(a, b) && lacks(a.dois, b.dois) && lacks(b.dois, a.dois)) return true;
    return otherTitle(a, b) && !twoTitles(a, b);
}

/** Are two items surely two works (the header's list)? */
export function wvSwApart(a: WvSwItem, b: WvSwItem, versions = false): boolean {
    if (a.dois.length && b.dois.length && !shareDoi(a.dois, b.dois) && !(versions && versionsOf(a, b))) return true;
    return wvSwOther(a, b);
}

/** Items joined into works, a union-find over their ids: `join` says whether the two are one
 *  work after it -- refused when an item of the one group is apart from an item of the other. Two
 *  items without a common DOI are not apart for that when their GROUPS have one: an article, its
 *  copy that carries the preprint's DOI too, the preprint. The smaller id is a group's root: the
 *  same joins in the same order, the same roots. `ok`: what the caller asks of the two groups besides. */
export function wvSwUnion(itemOf: (id: number) => WvSwItem, versions = false): { find(x: number): number; join(a: number, b: number, ok?: (ga: number[], gb: number[]) => boolean): boolean } {
    const up = new Map<number, number>();
    const held = new Map<number, number[]>();
    const find = (x: number): number => {
        if (!up.has(x)) { up.set(x, x); return x; }
        let r = x;
        while (up.get(r) !== r) r = up.get(r) as number;
        for (let y = x; up.get(y) !== r;) { const n = up.get(y) as number; up.set(y, r); y = n; }
        return r;
    };
    const join = (a: number, b: number, ok?: (ga: number[], gb: number[]) => boolean): boolean => {
        const ra = find(a), rb = find(b);
        if (ra === rb) return true;
        const ha = held.get(ra) || [ra], hb = held.get(rb) || [rb];
        if (ok && !ok(ha, hb)) return false;
        const linked = ha.some((x) => hb.some((y) => shareDoi(itemOf(x).dois, itemOf(y).dois)));
        for (const x of ha) for (const y of hb) if (linked ? wvSwOther(itemOf(x), itemOf(y)) : wvSwApart(itemOf(x), itemOf(y), versions)) return false;
        const [lo, hi] = ra < rb ? [ra, rb] : [rb, ra];
        up.set(hi, lo);
        held.set(lo, ha.concat(hb));
        held.delete(hi);
        return true;
    };
    return { find, join };
}

// ---- works in no library, known only as reference lists print them ------------------------

/** May two printed DOIs be one work's, when the entries agree on its first author, year and title? A preprint's and its article's;
 *  one that the page cut short, or that has a version's number. */
export function wvSwOneDoi(a: string, b: string): boolean {
    return a.startsWith(b) || b.startsWith(a) || PREPRINT_DOI.test(a) !== PREPRINT_DOI.test(b)
        || (PREPRINT_DOI.test(a) && a.replace(/v\d+$/, "") === b.replace(/v\d+$/, ""));
}
