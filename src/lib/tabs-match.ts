// The List all Tabs search by tags, creators, year and titles (issue #78, A;
// DEC-49, plan work/issue-78-impl-plan.md §1). Pure: no Zotero, no DOM. The
// Zotero side reads an item into WvTmFields (wvTmMakeFields) through a
// WvTmIndex; the panels pass each row's text AS DRAWN and the parsed query.
//
// The rule (DEC-49 A): a row is kept when its text holds the whole typed
// text, lower-cased, as Zotero's own filter does (tabsMenuPanel.js:116: raw,
// untrimmed, no folding -- `whole`, Zotero's bold applies); else when EVERY
// word of the query is found in the folded row text, or in one item title,
// one creator ("First Last", or Zotero's firstCreator string), the year or
// one tag -- or, for a quoted phrase only, in one of the two title formats
// built from the fields (AND across words, OR across fields, as Zotero's
// quick search, search.js:315-377). The tab-title format never decides: the
// fields come from the item, and the format's own pieces (" - ", a lone "&",
// trailing "," ";" ":") leave the word rule (plan §1.1 F9). The attachment's
// file name is no field (Q20 option 1): in Filename format its extension is
// cut off the row text for the word rule.

import { wvFoldForSearch, wvFoldMap, wvFoldRawRanges } from "./fold";
import type { WvFoldMapped } from "./fold";

export interface WvTmTag {
    name: string;
    folded: string;
    /** The attachment's own tag, its parent's, or both (one entry per folded name). */
    from: "own" | "parent" | "both";
}

export interface WvTmCreator {
    first: string;
    last: string;
    /** "First Last" (or the one-field name). */
    full: string;
    folded: string;
    lastFolded: string;
}

/** What an ITEM gives the search (cached per item; the row text is never here: one item shows other texts on other rows). */
export interface WvTmFields {
    /** The parent's display title and the attachment's own (every attachment, primary or not); a note's title and its parent's. */
    itemTitles: string[];
    titlesFolded: string[];
    /** Every creator, every creator type. */
    creators: WvTmCreator[];
    /** Zotero's firstCreator ("X et al.", the localized "X and Y"): a creator entry of its own. */
    firstCreator: string;
    firstCreatorFolded: string;
    /** "" when none or "0000". */
    year: string;
    /** Read only to cut the extension off a Filename-format row text; never matched. */
    fileName: string;
    /** For the search and its labels: one entry per FOLDED name (the search ignores case and accents). */
    tags: WvTmTag[];
    /** Every distinct tag name as Zotero stores it (trimmed, NFC; case and accents kept): for
     *  the tag funnel, its chips and the tag tabs. Zotero keys a tag by its exact name
     *  (xpcom/data/tags.js `_idsByTag`) and its tag selector lists "Foo" and "foo" apart
     *  (tagSelectorContainer.jsx `_dedupeTags`, type + name): the folded merge of `tags`
     *  lost one of them there (review 2026-12-12). */
    tagNames?: string[];
    /** "Title - Creator - Year" and "Creator - Year - Title" from the fields (parent title always in): for phrases. */
    formatTexts: string[];
    formatFolded: string[];
}

/** What the Zotero side reads from an item and its parent. */
export interface WvTmFieldsInput {
    itemTitles?: string[];
    creators?: Array<{ firstName?: string; lastName?: string; name?: string }>;
    firstCreator?: string;
    year?: string;
    fileName?: string;
    tags?: Array<{ name: string; from: "own" | "parent" }>;
    /** The title the two title formats are built with (the parent's display title); default: itemTitles[0]. */
    formatTitle?: string;
}

export interface WvTmPart {
    /** Folded. */
    text: string;
    /** A "double-quoted phrase". */
    quoted: boolean;
}

export interface WvTmQuery {
    raw: string;
    rawLower: string;
    parts: WvTmPart[];
    /** The running Zotero's own rule for "the whole typed text is in the row
     *  text", when it is not lower-casing: from zotero f56e4691 (#6116, after
     *  11.0-beta.10) the List all Tabs panel keeps `_filterText` as
     *  normalizeForSearch(value) and bolds with `_getMatchRanges`. Set by the
     *  caller that holds the panel (tabs.ts `_wvTmZoteroWhole`); absent, the
     *  older rule: the row text lower-cased (branch tabfold, 2026-12-12). */
    wholeIn?: (rowText: string) => boolean;
}

/** `whole`: the caller's rule when it set one, else Zotero's older one. */
function tmWhole(text: string, q: WvTmQuery): boolean {
    if (q.wholeIn) {
        try { return !!q.wholeIn(text); }
        catch (e) { /* the older rule below */ }
    }
    return text.toLowerCase().includes(q.rawLower);
}

export interface WvTmWhy {
    kind: "tag" | "creator" | "year" | "title";
    text: string;
    from?: "own" | "parent" | "both";
}

export interface WvTmResult {
    /** Keep the row. */
    ok: boolean;
    /** The whole typed text is in the row text (Zotero's rule): Zotero's own bold applies. */
    whole: boolean;
    /** The query's words found in the row text (Weavero's bold when !whole). */
    titleWords: string[];
    /** What kept the row and is not shown in the row text, in the order drawn: tags, creators, year, title. */
    why: WvTmWhy[];
    /** The item is not loaded: kept, never "no match" (plan §1.4). */
    unknown: boolean;
}

/** The fold the matcher uses everywhere: Zotero's search fold, final sigma
 *  as sigma (the only lower-casing that depends on the context, so that a
 *  text folded whole and folded piece by piece agree). Same length out. */
export function wvTmFold(s: string): string {
    return wvFoldForSearch(s).replace(/ς/g, "σ");
}

function tmMapped(s: string): WvFoldMapped {
    const m = wvFoldMap(s);
    if (m.folded.includes("ς")) m.folded = m.folded.replace(/ς/g, "σ");
    return m;
}

/** Folded strings and their offset maps, cached per string (plan §15 measure 7): one per panel opening. */
export class WvTmFolds {
    private maps = new Map<string, WvFoldMapped>();
    private perChar = new Map<string, string>();
    /** How many strings were folded (a count for the speed tests). */
    calls = 0;
    map(s: string): WvFoldMapped {
        const k = s == null ? "" : String(s);
        let m = this.maps.get(k);
        if (!m) {
            this.calls++;
            m = tmMapped(k);
            this.maps.set(k, m);
        }
        return m;
    }
    fold(s: string): string {
        return this.map(s).folded;
    }
    /** `s` folded one code point at a time with `normalize` and joined: the
     *  text zotero f56e4691's `_getMatchRanges` (tabsMenuPanel.js) searches,
     *  so `byChar(t, normalizeForSearch).includes(filter)` is exactly "its
     *  ranges are not empty". Not the fold of the whole string: per code
     *  point a formatting tag (`<i>`) is kept and a final capital sigma folds
     *  to σ, never ς (review of tabfold, 2026-12-12). Cached per string, one
     *  `normalize` per cache. */
    byChar(s: string, normalize: (c: string) => string): string {
        const k = s == null ? "" : String(s);
        let out = this.perChar.get(k);
        if (out === undefined) {
            out = "";
            for (const ch of k) out += normalize(ch);
            this.perChar.set(k, out);
        }
        return out;
    }
    clear(): void {
        this.maps.clear();
        this.perChar.clear();
    }
}

const DASH_QUOTE_PRE: Array<[RegExp, string]> = [
    [/[‘’‚‛′]/g, "'"],
    [/[“”„‟″]/g, "\""],
    [/[‐‑‒–—―−]/g, "-"],
];
/** Zotero's parseSearchString split (searchConditions.js:965-990). */
const ZOTERO_SPLIT = /\s*("[^"]*")\s*|"\s|\s"|^"|"$|'\s|\s'|^'|'$|\s/m;
/** A part that asks for nothing: only punctuation, spaces, characters without a shape (a joiner, a mark alone) and the ASCII signs, which people
 *  type as punctuation -- what the title formats and a typed list put between words. Any other symbol (an emoji, a star, an arrow) is a word: it
 *  can be a whole tag (rolling review of 2026-12-27, I1). */
const NO_WORD = /^[\p{P}\p{Z}\p{M}\p{Cc}\p{Cf}$+<=>^`|~]*$/u;

/** The query: Zotero's words and "double-quoted phrases" (Q4), after the
 *  quotes and dashes are folded (a pasted “drop impact” is one phrase), each
 *  part folded; parts of punctuation alone (NO_WORD) leave the word rule, trailing
 *  , ; : are stripped (F9). */
export function wvTmParse(text: string): WvTmQuery {
    const raw = text == null ? "" : String(text);
    const q: WvTmQuery = { raw, rawLower: raw.toLowerCase(), parts: [] };
    let pre = raw;
    for (const [rx, to] of DASH_QUOTE_PRE) pre = pre.replace(rx, to);
    for (const piece of pre.split(ZOTERO_SPLIT)) {
        if (!piece) continue;
        const quoted = piece.length >= 2 && piece[0] === "\"" && piece[piece.length - 1] === "\"";
        const body = quoted ? piece.slice(1, -1) : piece;
        const folded = wvTmFold(body).trim().replace(/[,;:]+$/, "");
        if (NO_WORD.test(folded)) continue;
        q.parts.push({ text: folded, quoted });
    }
    return q;
}

/** True when the query keeps every row (nothing typed). */
export function wvTmQueryEmpty(q: WvTmQuery | null | undefined): boolean {
    return !q || q.raw === "";
}

/** Zotero's getTabTitle join (item.js:1344-1360): the parts present, " - " between. */
function tmJoin(parts: string[]): string {
    return parts.filter(Boolean).join(" - ");
}

/** The fields of one item, folded once. */
export function wvTmMakeFields(inp: WvTmFieldsInput): WvTmFields {
    const itemTitles: string[] = [];
    for (const t of inp.itemTitles || []) {
        const s = String(t || "");
        if (s && !itemTitles.includes(s)) itemTitles.push(s);
    }
    const creators: WvTmCreator[] = [];
    for (const c of inp.creators || []) {
        const first = String(c.firstName || "");
        const last = String(c.lastName || c.name || "");
        const full = [first, last].filter(Boolean).join(" ");
        if (!full) continue;
        creators.push({ first, last, full, folded: wvTmFold(full), lastFolded: wvTmFold(last) });
    }
    const tags: WvTmTag[] = [];
    const tagNames: string[] = [];
    const byFold = new Map<string, WvTmTag>();
    for (const t of inp.tags || []) {
        const name = String(t.name || "");
        if (!name) continue;
        const exact = name.trim().normalize();
        if (exact && !tagNames.includes(exact)) tagNames.push(exact);
        const folded = wvTmFold(name);
        const had = byFold.get(folded);
        if (had) {
            if (had.from !== t.from) had.from = "both";
            continue;
        }
        const tag: WvTmTag = { name, folded, from: t.from };
        byFold.set(folded, tag);
        tags.push(tag);
    }
    let year = String(inp.year || "");
    if (year === "0000") year = "";
    const firstCreator = String(inp.firstCreator || "");
    const title = String(inp.formatTitle != null ? inp.formatTitle : (itemTitles[0] || ""));
    const formatTexts: string[] = [];
    for (const s of [tmJoin([title, firstCreator, year]), tmJoin([firstCreator, year, title])]) {
        if (s && !formatTexts.includes(s)) formatTexts.push(s);
    }
    return {
        itemTitles,
        titlesFolded: itemTitles.map(wvTmFold),
        creators,
        firstCreator,
        firstCreatorFolded: wvTmFold(firstCreator),
        year,
        fileName: String(inp.fileName || ""),
        tags,
        tagNames,
        formatTexts,
        formatFolded: formatTexts.map(wvTmFold),
    };
}

/** An item's tag names for the tag funnel, its chips and the tag tabs: the exact
 *  names, or the search's merged names for fields built without them (an older
 *  shape handed in by a caller: tgab14, 2026-12-12). */
export function wvTmTagNames(fields: Pick<WvTmFields, "tags" | "tagNames">): string[] {
    if (Array.isArray(fields.tagNames)) return fields.tagNames;
    return (fields.tags || []).map((t) => t.name);
}

function tmOccurrences(hay: string, needle: string): number[] {
    const out: number[] = [];
    if (!needle) return out;
    for (let k = hay.indexOf(needle); k >= 0; k = hay.indexOf(needle, k + 1)) out.push(k);
    return out;
}

function tmSegs(hay: string, needles: string[]): Array<[number, number]> {
    const out: Array<[number, number]> = [];
    for (const n of needles) for (const k of tmOccurrences(hay, n)) out.push([k, k + n.length]);
    return out;
}

/** Whether `p` occurs in `hay` inside one of the segments. */
function tmInSegs(hay: string, p: string, segs: Array<[number, number]>): boolean {
    if (!segs.length) return false;
    for (const k of tmOccurrences(hay, p)) {
        for (const [a, b] of segs) if (k >= a && k + p.length <= b) return true;
    }
    return false;
}

const EXT_RX = /\.[^.\s/\\]{1,10}$/;

/** The row text the word rule reads: folded; in Filename format (the row
 *  shows the attachment's file name) without the extension (Q20). */
function tmRowHay(rowText: string, f: WvTmFields | null | undefined, folds: WvTmFolds): string {
    if (f && f.fileName && rowText === f.fileName) {
        const m = EXT_RX.exec(rowText);
        if (m) return folds.fold(rowText.slice(0, m.index));
    }
    return folds.fold(rowText);
}

/** The text around the first place `p` (folded) is in `text`, at most `width` characters, "…" where cut. */
export function wvTmExcerpt(text: string, p: string, width = 40, folds?: WvTmFolds): string {
    const s = String(text || "");
    if (s.length <= width) return s;
    const m = folds ? folds.map(s) : tmMapped(s);
    const k = p ? m.folded.indexOf(p) : -1;
    let a = 0;
    let b = 0;
    if (k >= 0) {
        a = m.start[k];
        b = m.end[k + p.length - 1];
    }
    let start = Math.max(0, a - Math.floor((width - (b - a)) / 2));
    const end = Math.min(s.length, start + width);
    start = Math.max(0, end - width);
    return (start > 0 ? "…" : "") + s.slice(start, end).trim() + (end < s.length ? "…" : "");
}

const WHY_ORDER: Record<WvTmWhy["kind"], number> = { tag: 0, creator: 1, year: 2, title: 3 };

/** One row against the query. `rowText`: the text the row DRAWS. `fields`:
 *  the item's (index.get), null when the item is not loaded (kept, unknown),
 *  undefined for a row without an item (library home, Researchers, itemless:
 *  the row text alone). */
export function wvTmMatch(rowText: string, fields: WvTmFields | null | undefined, q: WvTmQuery, folds?: WvTmFolds): WvTmResult {
    const text = rowText == null ? "" : String(rowText);
    const res: WvTmResult = { ok: true, whole: false, titleWords: [], why: [], unknown: fields === null };
    if (wvTmQueryEmpty(q)) return res;
    // Zotero's rule first; with it the row is kept and Zotero bolds, but the
    // labels are still drawn (plan H2: the why span follows either bold).
    res.whole = tmWhole(text, q);
    if (!q.parts.length) {
        // Spaces only: Zotero's raw rule alone (Zotero does not trim, tabsMenuPanel.js:527-533).
        res.ok = res.whole;
        return res;
    }
    const fc = folds || new WvTmFolds();
    const hay = tmRowHay(text, fields, fc);
    const shown: string[] = [];
    for (const p of q.parts) if (hay.includes(p.text)) shown.push(p.text);
    if (!res.whole) res.titleWords = shown;
    if (fields === null) return res;
    if (fields === undefined) {
        res.ok = res.whole || shown.length === q.parts.length;
        return res;
    }
    const f = fields;
    // The row text cut into segments (plan §1.1 F13): "visible" is tested per field, never on the whole text.
    const titleSegs = tmSegs(hay, f.titlesFolded);
    let creatorSegs = tmSegs(hay, [f.firstCreatorFolded]);
    if (!creatorSegs.length) {
        // The row shows another firstCreator (a saved row in another language): the surnames, outside the titles.
        creatorSegs = tmSegs(hay, f.creators.map((c) => c.lastFolded))
            .filter(([a, b]) => !titleSegs.some(([x, y]) => a >= x && b <= y));
    }
    const yearSegs = f.year ? tmSegs(hay, [f.year]) : [];
    const whys: WvTmWhy[] = [];
    /** Per creator: its label's index in `whys`, and how many parts landed on it. */
    const creatorWhy = new Map<number, { at: number; parts: number; full: boolean }>();
    for (const part of q.parts) {
        const p = part.text;
        const inRow = hay.includes(p);
        let found = inRow;
        let labelled = false;
        // 1. A tag equal to the word: labelled even when the word is elsewhere in the row.
        const exact = f.tags.find((t) => t.folded === p);
        if (exact) {
            found = true;
            labelled = true;
            whys.push({ kind: "tag", text: exact.name, from: exact.from });
        }
        // 2. Creators: a surname shown in the row's creator segment is visible; a first name never is.
        for (let i = 0; i < f.creators.length; i++) {
            const c = f.creators[i];
            if (!c.folded.includes(p)) continue;
            found = true;
            const inLast = c.lastFolded.includes(p);
            if (inLast && tmInSegs(hay, p, creatorSegs)) continue;
            if (labelled) continue;
            labelled = true;
            const had = creatorWhy.get(i);
            if (had) {
                had.parts++;
                had.full = true;
            }
            else {
                creatorWhy.set(i, { at: whys.length, parts: 1, full: !inLast });
                whys.push({ kind: "creator", text: inLast ? c.last : c.full });
            }
        }
        // The firstCreator string ("et al.", the joiner): a match, never a label of its own.
        if (!found && f.firstCreatorFolded.includes(p)) found = true;
        // 3. The year.
        if (f.year && f.year.includes(p)) {
            found = true;
            if (!labelled && !tmInSegs(hay, p, yearSegs)) {
                labelled = true;
                whys.push({ kind: "year", text: f.year });
            }
        }
        // 4. The item titles: an excerpt around the match.
        for (let i = 0; i < f.titlesFolded.length; i++) {
            if (!f.titlesFolded[i].includes(p)) continue;
            found = true;
            if (labelled || tmInSegs(hay, p, titleSegs)) continue;
            labelled = true;
            whys.push({ kind: "title", text: wvTmExcerpt(f.itemTitles[i], p, 40, fc) });
        }
        // 5. A tag that contains the word: labelled only when the word is nowhere in the row.
        const holds = f.tags.find((t) => t.folded.includes(p));
        if (holds) {
            found = true;
            if (!labelled && !inRow) {
                labelled = true;
                whys.push({ kind: "tag", text: holds.name, from: holds.from });
            }
        }
        // 6. A phrase across fields: the two title formats.
        if (!found && part.quoted && f.formatFolded.some((s) => s.includes(p))) found = true;
        if (!found && !res.whole) {
            res.ok = false;
            res.titleWords = [];
            return res;
        }
    }
    for (const [i, cw] of creatorWhy) if (cw.full || cw.parts > 1) whys[cw.at].text = f.creators[i].full;
    const seen = new Set<string>();
    res.why = whys
        .map((w, i) => ({ w, i }))
        .filter(({ w }) => {
            const k = w.kind + "\u0000" + wvTmFold(w.text);
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
        })
        .sort((x, y) => WHY_ORDER[x.w.kind] - WHY_ORDER[y.w.kind] || x.i - y.i)
        .map(({ w }) => w);
    return res;
}

/** Where to bold `words` (folded) in `rowText`: raw [start, end) ranges, merged. */
export function wvTmBoldRanges(rowText: string, words: string[], folds?: WvTmFolds): Array<[number, number]> {
    const s = rowText == null ? "" : String(rowText);
    if (!s || !words.length) return [];
    const m = folds ? folds.map(s) : tmMapped(s);
    const ranges: Array<[number, number]> = [];
    for (const w of words) {
        if (!w || NO_WORD.test(w)) continue;
        for (const k of tmOccurrences(m.folded, w)) ranges.push([k, k + w.length]);
    }
    return wvFoldRawRanges(m, ranges);
}

/** Item fields, read once per item per panel opening (plan §1.4, §15 measure 1).
 *  `read` returns null when the item (or its parent) is not loaded; a throw
 *  counts as null. Nulls are cached too: the panel drops a library's entries
 *  after its background load. */
export class WvTmIndex {
    private cache = new Map<number, WvTmFields | null>();
    private read: (itemID: number) => WvTmFields | null;
    /** How many times `read` ran (a count for the speed tests). */
    reads = 0;
    readonly folds = new WvTmFolds();
    constructor(read: (itemID: number) => WvTmFields | null) {
        this.read = read;
    }
    get(itemID: number): WvTmFields | null {
        if (this.cache.has(itemID)) return this.cache.get(itemID) as WvTmFields | null;
        this.reads++;
        let f: WvTmFields | null = null;
        try {
            f = this.read(itemID) || null;
        }
        catch (e) {
            f = null;
        }
        this.cache.set(itemID, f);
        return f;
    }
    has(itemID: number): boolean {
        return this.cache.has(itemID);
    }
    /** The ids read as not loaded. */
    pending(): number[] {
        const out: number[] = [];
        for (const [id, f] of this.cache) if (f === null) out.push(id);
        return out;
    }
    drop(itemID: number): void {
        this.cache.delete(itemID);
    }
    dropWhere(pred: (itemID: number, f: WvTmFields | null) => boolean): void {
        // Deleting the entry being visited is safe in a Map iteration (ECMAScript: a
        // deleted entry not yet visited is skipped, the rest still visited).
        for (const [id, f] of this.cache) if (pred(id, f)) this.cache.delete(id);
    }
    clear(): void {
        this.cache.clear();
        this.folds.clear();
    }
}

export interface WvTmPassOpts<T> {
    items: T[];
    each: (item: T) => void;
    /** Items per slice: no slice runs more calls than this. */
    chunk: number;
    /** The panel's generation (every refresh moves it): a pass started under another stops at its next slice. */
    gen: () => number;
    /** Runs a slice later (requestIdleCallback in the panel's window, else a 0-ms timer). */
    schedule: (fn: () => void) => void;
    done?: (finished: boolean, errors: number) => void;
}

/** The records pass (plan §15 measure 4): `each` over `items` in slices at
 *  idle, stopped by a newer generation. A throwing item is counted, the pass
 *  goes on. */
export function wvTmRunPass<T>(o: WvTmPassOpts<T>): void {
    const myGen = o.gen();
    const chunk = Math.max(1, Math.floor(o.chunk) || 1);
    let i = 0;
    let errors = 0;
    const step = (): void => {
        if (o.gen() !== myGen) {
            if (o.done) o.done(false, errors);
            return;
        }
        const stop = Math.min(o.items.length, i + chunk);
        for (; i < stop; i++) {
            try {
                o.each(o.items[i]);
            }
            catch (e) {
                errors++;
            }
        }
        if (i >= o.items.length) {
            if (o.done) o.done(true, errors);
            return;
        }
        o.schedule(step);
    };
    o.schedule(step);
}
