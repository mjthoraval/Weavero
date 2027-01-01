// Citing my work: the pure rules (plan work/my-citations-mvp-plan-2026-12-06.md,
// approved by MJT 2026-12-06, "Approve, start building"; design
// work/my-citations-design-2026-12-06.md). No Zotero object here: the module
// (modules/citing.ts) hands in what it read.
//
// - Which works of the You record count as the user's papers: OpenAlex's type
//   decides by default (MJT's Q3: datasets and conference abstracts off), the
//   user's toggles (`own`) win.
// - The works of the libraries that cite them: one row per citing WORK, its
//   copies in other libraries folded in as Cited by folds them
//   (lib/ref-citedby.ts wvCbWorksSteps), with the counted papers it cites.
// - "New" = first seen by Weavero on this computer, stamped by a diff of that
//   list against the store; the first look (the baseline, MJT's Q4): published
//   in the last 90 days new, older or undated seen. Citers a newly counted paper
//   brings get the baseline too.
// - The section's month groups, sorts, funnel and search.

import { WvCbIndex, WvCbRec, WvCbSteps, WvCbWorkItem, WvStepClock, WV_STEP_MS, wvCbRun, wvCbWorksSteps, wvStepClock } from "./ref-citedby";
import { WvPpHiddenWork, wvPpHiddenWorkIn, wvPpNameMatch } from "./people-record";

/** The first look: a citer published this many days back or less is new. */
export const WV_CT_NEW_DAYS = 90;
/** The diffs the store keeps (the last ones). */
export const WV_CT_DIFFS_KEPT = 20;

// ---- the counted works ----------------------------------------------------------

/** The user's departures from the type defaults: work ids switched on (`add`)
 *  and off (`drop`). A work id is an OpenAlex W id, or `item:<libraryID>/<key>`
 *  for a library item no OpenAlex work matches. */
export interface WvCtOwn { add: string[]; drop: string[] }

/** What the rules read of a work: its id, OpenAlex's own type (`oaType`, since
 *  1.3.0-citing.1) and Zotero's item type (`type`, older caches). */
export interface WvCtWorkLike { id: string; oaType?: string; type?: string; doi?: string }

/** OpenAlex types that are not the user's papers by default (MJT's Q3, 2026-12-06:
 *  "datasets + APS abstracts off by default"). Every other type counts. */
const OA_OFF = new Set(["dataset", "conference-abstract", "erratum", "paratext", "peer-review"]);

/** Counted by default? OpenAlex's type when the cache has it; else Zotero's type,
 *  which cannot tell an abstract from a conference paper (both `conferencePaper`,
 *  people-sources.ts wvPpWorkItemType): those count until a Refresh. */
export function wvCtTypeDefault(w: { oaType?: string; type?: string }): boolean {
    if (w && w.oaType) return !OA_OFF.has(String(w.oaType));
    return String((w && w.type) || "") !== "dataset";
}

/** Taken out by hand ("Not My Paper"), whatever its type says now. */
export const wvCtOut = (w: { id: string }, own?: WvCtOwn | null): boolean => !!(own && own.drop && own.drop.includes(w.id));

/** The user's word first: dropped beats added beats the type default. A work
 *  the user said is not theirs (`hidden`, the You record's hiddenWorks; trees
 *  plan Q5 = A, MJT 2026-12-11 06:32) is never counted. */
export function wvCtCounted(w: WvCtWorkLike, own?: WvCtOwn | null, hidden?: readonly WvPpHiddenWork[] | null): boolean {
    if (wvPpHiddenWorkIn(hidden, w)) return false;
    if (wvCtOut(w, own)) return false;
    if (own && own.add && own.add.includes(w.id)) return true;
    return wvCtTypeDefault(w);
}

/** `own` after the user set `w` counted (`on`) or not: only departures from the
 *  default are kept. `items`: its copies in the library ("item:<lib>/<key>"), counted by hand before OpenAlex listed
 *  it: off, they go too, or the paper would stay counted (review349 G12). A fresh object. */
export function wvCtToggle(own: WvCtOwn | null | undefined, w: WvCtWorkLike, on: boolean, items: readonly string[] = []): WvCtOwn {
    const add = ((own && own.add) || []).filter((x) => x !== w.id && (on || !items.includes(x)));
    const drop = ((own && own.drop) || []).filter((x) => x !== w.id);
    const def = w.id.startsWith("item:") ? false : wvCtTypeDefault(w);
    if (on && !def) add.push(w.id);
    if (!on && def) drop.push(w.id);
    return { add, drop };
}

/** Some work has no OpenAlex type (a cache from before 1.3.0-citing.1): the
 *  Publications title asks for one Refresh. */
export function wvCtNeedsRefresh(works: WvCtWorkLike[]): boolean {
    return (works || []).some((w) => w && !w.oaType);
}

/** The counted works of a list, in its order. */
export function wvCtCountedOf<T extends WvCtWorkLike>(works: T[], own?: WvCtOwn | null, hidden?: readonly WvPpHiddenWork[] | null): T[] {
    return (works || []).filter((w) => w && wvCtCounted(w, own, hidden));
}

/** The library items the user counted outright (`item:<lib>/<key>` in `add`, not dropped). */
export function wvCtOwnItems(own?: WvCtOwn | null): Array<{ lib: number; key: string }> {
    const out: Array<{ lib: number; key: string }> = [];
    for (const id of (own && own.add) || []) {
        const m = /^item:(\d+)\/([A-Z0-9]{8})$/.exec(id);
        if (m && !((own && own.drop) || []).includes(id)) out.push({ lib: Number(m[1]), key: m[2] });
    }
    return out;
}

/** A plain own as read back: two lists of non-empty strings, each once. */
export function wvCtOwnNorm(o: unknown): WvCtOwn | undefined {
    if (!o || typeof o !== "object") return undefined;
    const src = o as { add?: unknown; drop?: unknown };
    const r = { add: wvCtStrList(src.add), drop: wvCtStrList(src.drop) };
    return r.add.length || r.drop.length ? r : undefined;
}

/** A list as read back: its non-empty strings, each once. */
export function wvCtStrList(a: unknown): string[] {
    const out: string[] = [];
    for (const x of Array.isArray(a) ? (a as unknown[]) : []) if (typeof x === "string" && x && !out.includes(x)) out.push(x);
    return out;
}

// ---- the local aggregate ----------------------------------------------------------

/** One work citing the user's papers: its key (`L<lib>/<key>` of its best copy, as
 *  the store keys it), its copies' items best first, the PDF that opens, the DOIs
 *  of its copies, and the counted papers' items it cites. */
export interface WvCtCiter { key: string; ids: number[]; att: number; dois: string[]; cites: number[] }

/** The works of the libraries that cite any of `cited` (the counted papers' library
 *  items), ONE row per work: Cited by's own fold (wvCbWorksSteps) over the union of
 *  their citers, so copies in two libraries make one row, best copy first (My
 *  Library before the groups: `userLib` is also the preferred library). A citing
 *  PDF of the cited paper itself never counts for it (a matcher's slip); one of
 *  the user's papers citing another is kept (a self-citation). Steps as
 *  wvCbWorksSteps, for idle slices. */
export function* wvCtAggregateSteps(ix: WvCbIndex, cited: number[], itemOf: (id: number) => WvCbWorkItem | null | undefined, userLib: number,
    keyOf: (id: number) => string | null, standalone?: (att: number, rec: WvCbRec) => WvCbWorkItem | null, clk: WvStepClock = wvStepClock()): WvCbSteps<WvCtCiter[]> {
    clk.resumed();
    const atts: number[] = [];
    const inAtts = new Set<number>();
    const citesOf = new Map<number, Set<number>>();
    let n = 0;
    for (const c of cited) {
        for (const att of ix.rev.get(c) || []) {
            if (++n % 1000 === 0 || clk.due()) { yield; clk.resumed(); }
            const rec = ix.recs.get(att);
            // The paper's own PDF, also when `c` is its copy in another library: the slip names both.
            if (!rec || rec.p === c || (rec.c || []).some((m) => m.indexOf(rec.p, 1) > 0 && m.indexOf(c, 1) > 0)) continue;
            const pid = rec.p || att;
            let s = citesOf.get(pid);
            if (!s) { s = new Set(); citesOf.set(pid, s); }
            s.add(c);
            if (!inAtts.has(att)) { inAtts.add(att); atts.push(att); }
        }
    }
    if (!atts.length) return [];
    // The union as one "cited" entry of a view on the index (its records shared).
    const view: WvCbIndex = { recs: ix.recs, rev: new Map([[-1, atts]]), gen: ix.gen, seq: ix.seq };
    // One clock for the whole aggregate: the works' steps end on its time too.
    const works = yield* wvCbWorksSteps(view, -1, itemOf, userLib, userLib, standalone, clk);
    const out: WvCtCiter[] = [];
    for (let i = 0; i < works.length; i++) {
        if ((i && i % 1000 === 0) || clk.due()) { yield; clk.resumed(); }
        const w = works[i];
        const key = keyOf(w.ids[0]);
        if (!key) continue;
        const cites = new Set<number>();
        const dois: string[] = [];
        for (const id of w.ids) {
            for (const c of citesOf.get(id) || []) cites.add(c);
            const it = itemOf(id);
            for (const d of (it && it.dois) || []) if (!dois.includes(d)) dois.push(d);
        }
        out.push({ key, ids: w.ids.slice(), att: w.att, dois, cites: [...cites].sort((a, b) => a - b) });
    }
    return out;
}

/** One idle slice of a steps generator: its result when the slice ends, and the
 *  slice's length. The steps are resumed only while a whole step (WV_STEP_MS) still
 *  fits in the slice: their clock starts a fresh step after every yield, a count yield
 *  included, so a slice that went on while merely "under `sliceMs`" ran a whole step
 *  past it -- the 2,000-citer diff's slices reached 15-17 ms against 8 + 7 (H1 / M1
 *  of the 1.3.1 list; probe prb131c, 2026-12-09). Guard: test/unit/citing.unit.ts
 *  "one idle slice of the steps". */
export function wvCtSlice<T>(g: WvCbSteps<T>, sliceMs: number, now: () => number = Date.now): { r: IteratorResult<void, T>; ms: number } {
    const t0 = now();
    let r = g.next();
    while (!r.done && now() - t0 <= sliceMs - WV_STEP_MS) r = g.next();
    return { r, ms: now() - t0 };
}

/** wvCtAggregateSteps at once. */
export function wvCtAggregate(ix: WvCbIndex, cited: number[], itemOf: (id: number) => WvCbWorkItem | null | undefined, userLib: number,
    keyOf: (id: number) => string | null, standalone?: (att: number, rec: WvCbRec) => WvCbWorkItem | null): WvCtCiter[] {
    return wvCbRun(wvCtAggregateSteps(ix, cited, itemOf, userLib, keyOf, standalone));
}

// ---- the store and "new" ------------------------------------------------------------

/** What the store keeps of a citer: when Weavero first saw it, whether the user has
 *  seen it, gone (no longer in the list: kept, never shown, not new when back), the
 *  DOIs of its copies (P2 merges OpenAlex's rows by them). */
export interface WvCtState { first: string; seen: boolean; gone?: boolean; dois?: string[] }

/** `citing/<recordId>.json`: the baseline's date (null before the first look), the
 *  counted papers' items at the last diff, the citers, the last diffs. State only:
 *  what a row shows comes from the library. */
export interface WvCtStore { v: 1; base: string | null; cited: number[]; citers: Record<string, WvCtState>; diffs: Array<{ date: string; added: number; seq: number }> }

/** A store as read back: anything else is an empty store, bad entries dropped. */
export function wvCtStoreNorm(raw: unknown): WvCtStore {
    const out: WvCtStore = { v: 1, base: null, cited: [], citers: {}, diffs: [] };
    if (!raw || typeof raw !== "object") return out;
    const doc = raw as { v?: unknown; base?: unknown; cited?: unknown; citers?: unknown; diffs?: unknown };
    if (doc.v !== 1) return out;
    if (typeof doc.base === "string" && doc.base) out.base = doc.base;
    for (const c of Array.isArray(doc.cited) ? (doc.cited as unknown[]) : []) if (typeof c === "number" && Number.isInteger(c)) out.cited.push(c);
    const cs = (doc.citers && typeof doc.citers === "object" ? doc.citers : {}) as Record<string, unknown>;
    for (const k of Object.keys(cs)) {
        const s = cs[k] as { first?: unknown; seen?: unknown; gone?: unknown; dois?: unknown } | null;
        if (!s || typeof s !== "object" || typeof s.first !== "string" || !s.first) continue;
        const st: WvCtState = { first: s.first, seen: s.seen === true };
        if (s.gone === true) st.gone = true;
        const dois = wvCtStrList(s.dois);
        if (dois.length) st.dois = dois;
        out.citers[k] = st;
    }
    for (const x of Array.isArray(doc.diffs) ? (doc.diffs as unknown[]) : []) {
        const d = x as { date?: unknown; added?: unknown; seq?: unknown } | null;
        if (d && typeof d === "object" && typeof d.date === "string" && typeof d.added === "number" && Number.isFinite(d.added) && typeof d.seq === "number" && Number.isFinite(d.seq)) out.diffs.push({ date: d.date, added: d.added, seq: d.seq });
    }
    out.diffs = out.diffs.slice(-WV_CT_DIFFS_KEPT);
    return out;
}

/** A Zotero date (`multipartToSQL`: "YYYY-MM-DD", "00" where unknown) as a day:
 *  its day, else its month's first day; a year only, or nothing, is no date. */
export function wvCtPublished(date: string): Date | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ""));
    if (!m || m[1] === "0000" || m[2] === "00") return null;
    const t = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, m[3] === "00" ? 1 : Number(m[3])));
    return isNaN(t.getTime()) ? null : t;
}

/** Within the first look's window: published WV_CT_NEW_DAYS days back or less. */
function recent(date: string, now: Date): boolean {
    const t = wvCtPublished(date);
    return !!t && now.getTime() - t.getTime() <= WV_CT_NEW_DAYS * 86400000;
}

/** The list of citers now against the store: a citer not in it is first seen now --
 *  new, unless the baseline applies to it (the first look of a record, or a citer
 *  brought only by papers counted since the last diff), which marks it seen unless
 *  published in the last 90 days. A citer that left is kept, `gone`; back, it is as
 *  it was. `cited`: the counted papers' items now. `named`: one has another DOI than the store says. A fresh store. */
export function wvCtDiff(store: WvCtStore, now_: Array<{ key: string; date: string; cites: number[]; dois?: string[] }>, now: Date, seq: number, cited: number[]):
    { store: WvCtStore; added: string[]; gone: string[]; back: string[]; moved: string[]; named: boolean } {
    const iso = now.toISOString();
    const first = !store.base;
    const before = new Set(store.cited);
    const out: WvCtStore = { v: 1, base: store.base || iso, cited: cited.slice(), citers: {}, diffs: store.diffs.slice() };
    for (const k of Object.keys(store.citers)) out.citers[k] = Object.assign({}, store.citers[k]);
    let named = false;
    const added: string[] = [], back: string[] = [], gone: string[] = [];
    const present = new Set<string>(now_.map((c) => c.key));
    // A work's key is its best copy's: copied to My Library, it has another one. Its DOI tells it is the same.
    const left = new Map<string, string>(), moved: string[] = [];
    for (const k of Object.keys(out.citers)) if (!present.has(k)) for (const d of out.citers[k].dois || []) left.set(d, k);
    for (const c of now_) {
        const was = out.citers[c.key] ? undefined : (c.dois || []).map((d) => left.get(d)).find((k) => k && out.citers[k]);
        if (was) { out.citers[c.key] = out.citers[was]; delete out.citers[was]; moved.push(c.key); }
        const had = out.citers[c.key];
        if (had) {
            if (had.gone) { delete had.gone; back.push(c.key); }
            if (c.dois && c.dois.length) { if ((had.dois || []).join("\n") !== c.dois.join("\n")) named = true; had.dois = c.dois.slice(); }
            continue;
        }
        const broughtByNew = !first && c.cites.length > 0 && c.cites.every((x) => !before.has(x));
        const baseline = first || broughtByNew;
        const st: WvCtState = { first: iso, seen: baseline ? !recent(c.date, now) : false };
        if (c.dois && c.dois.length) st.dois = c.dois.slice();
        out.citers[c.key] = st;
        added.push(c.key);
    }
    for (const k of Object.keys(out.citers)) {
        if (present.has(k) || out.citers[k].gone) continue;
        out.citers[k].gone = true;
        gone.push(k);
    }
    out.diffs.push({ date: iso, added: added.length, seq });
    out.diffs = out.diffs.slice(-WV_CT_DIFFS_KEPT);
    return { store: out, added, gone, back, moved, named };
}

/** The You record's store `from` as the one of the record it is merged into, whose own is `to`: what was seen in either is
 *  seen, the baseline is `from`'s (a paper only `to` counts is then one counted since: wvCtDiff). A fresh store. */
export function wvCtMerged(from: WvCtStore, to: WvCtStore): WvCtStore {
    const out: WvCtStore = JSON.parse(JSON.stringify(from));
    for (const k of Object.keys(to.citers)) if (to.citers[k].seen) out.citers[k] = out.citers[k] ? { ...out.citers[k], seen: true } : { ...to.citers[k] };
    return out;
}

/** The store with `keys` marked seen (`on`) or not. A fresh store. */
export function wvCtMarkSeen(store: WvCtStore, keys: string[], on: boolean): WvCtStore {
    const out: WvCtStore = Object.assign({}, store, { citers: Object.assign({}, store.citers) });
    for (const k of keys) if (out.citers[k]) out.citers[k] = Object.assign({}, out.citers[k], { seen: !!on });
    return out;
}

/** How many citers are new (not seen, not gone). */
export function wvCtNewCount(store: WvCtStore | null): number {
    if (!store) return 0;
    let n = 0;
    for (const k of Object.keys(store.citers)) { const s = store.citers[k]; if (!s.seen && !s.gone) n++; }
    return n;
}

// ---- the section's rows -----------------------------------------------------------

/** One row as the section lists it: the key, what it shows (title, authors, venue,
 *  the Zotero date, the item type), when it was first seen, self, new, and the
 *  compact title the title sort uses. */
export interface WvCtRow {
    key: string; title: string; authors: string; venue: string; date: string; first: string; type: string;
    self: boolean; isNew: boolean; ct: string;
}

/** The section's view in one window: search, sort, the funnel's included and
 *  excluded values (new, self, type, since), how many rows are drawn. */
export interface WvCtView { q: string; sort: string; inc: Record<string, string[]>; exc: Record<string, string[]>; limit: number }

export const WV_CT_SORTS = ["new", "old", "seen", "title"];
/** The funnel's filters: on/off New and Self, the item types, Since (days). */
export const WV_CT_FILTERS = ["new", "self", "type", "since"];
export const WV_CT_SINCE = ["30", "90", "365"];
export const WV_CT_ROWS = 60;

/** No filter on (MJT's Q3): every citer, newest first. */
export function wvCtViewNew(): WvCtView { return { q: "", sort: "new", inc: {}, exc: {}, limit: WV_CT_ROWS }; }

/** How many filter values are on: the funnel's dot. */
export function wvCtFiltersOn(v: WvCtView): number {
    return WV_CT_FILTERS.reduce((n, k) => n + ((v.inc && v.inc[k]) || []).length + ((v.exc && v.exc[k]) || []).length, 0);
}

/** A date's group: its month ("2026-12"), a year only ("2026", after that year's
 *  months in the newest-first order), "" undated. */
export function wvCtGroupKey(date: string): string {
    const m = /^(\d{4})-(\d{2})/.exec(String(date || ""));
    if (!m || m[1] === "0000") return "";
    return m[2] === "00" ? m[1] : m[1] + "-" + m[2];
}

/** Rows in their order, cut into groups of consecutive rows with the same key. */
export function wvCtGroups<T extends { date: string }>(rows: T[]): Array<{ key: string; rows: T[] }> {
    const out: Array<{ key: string; rows: T[] }> = [];
    for (const r of rows) {
        const k = wvCtGroupKey(r.date);
        const last = out[out.length - 1];
        if (last && last.key === k) last.rows.push(r); else out.push({ key: k, rows: [r] });
    }
    return out;
}

/** Sorted: "new" by date, newest first (a year only after that year's months,
 *  undated last); "old" the reverse (undated last too); "seen" by first sighting,
 *  newest first; "title" by title. Ties: newest, then title. A fresh array. */
export function wvCtSort<T extends WvCtRow>(rows: T[], sort: string): T[] {
    const d = (r: T) => (wvCtGroupKey(r.date) ? String(r.date) : "");
    const byDateDesc = (a: T, b: T) => (d(a) ? 0 : 1) - (d(b) ? 0 : 1) || (d(a) < d(b) ? 1 : d(a) > d(b) ? -1 : 0);
    const byTitle = (a: T, b: T) => String(a.title || "").localeCompare(String(b.title || ""));
    const out = rows.slice();
    if (sort === "old") out.sort((a, b) => (d(a) ? 0 : 1) - (d(b) ? 0 : 1) || (d(a) < d(b) ? -1 : d(a) > d(b) ? 1 : 0) || byTitle(a, b));
    else if (sort === "seen") out.sort((a, b) => (a.first < b.first ? 1 : a.first > b.first ? -1 : 0) || byDateDesc(a, b) || byTitle(a, b));
    else if (sort === "title") out.sort((a, b) => byTitle(a, b) || byDateDesc(a, b));
    else out.sort((a, b) => byDateDesc(a, b) || byTitle(a, b));
    return out;
}

const fold = (s: string) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** The rows the view shows, in its sort: every word of the search in the title,
 *  authors or venue; then the funnel -- New and Self on (Self Alt+clicked: off,
 *  hides them), any of the types included and none excluded, Since N days. */
export function wvCtFilter<T extends WvCtRow>(rows: T[], v: WvCtView, now: Date): T[] {
    const words = fold(v.q).split(/\s+/).filter(Boolean);
    const inc = v.inc || {}, exc = v.exc || {};
    const since = (inc.since || [])[0];
    const sinceMs = since ? Number(since) * 86400000 : 0;
    const keep = rows.filter((r) => {
        if (words.length) {
            const hay = fold(r.title + " " + r.authors + " " + r.venue);
            if (!words.every((w) => hay.includes(w))) return false;
        }
        if ((inc.new || []).length && !r.isNew) return false;
        if ((exc.new || []).length && r.isNew) return false;
        if ((inc.self || []).length && !r.self) return false;
        if ((exc.self || []).length && r.self) return false;
        if ((inc.type || []).length && !(inc.type as string[]).includes(r.type)) return false;
        if ((exc.type || []).includes(r.type)) return false;
        if (sinceMs) {
            const t = wvCtPublished(r.date);
            if (!t || now.getTime() - t.getTime() > sinceMs) return false;
        }
        return true;
    });
    return wvCtSort(keep, v.sort);
}

/** Self: one of the work's authors has one of the user's name forms (the record's
 *  name and its other forms), exactly or by initials (people-record.ts wvPpNameMatch). */
export function wvCtIsSelf(creators: Array<{ last: string; first: string }>, forms: Array<{ last: string; first: string }>): boolean {
    for (const c of creators || []) for (const f of forms || []) if (wvPpNameMatch(f.last, f.first, c.last, c.first)) return true;
    return false;
}
