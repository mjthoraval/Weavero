// Citation Graph, phase P0 (plan work/citation-graph-plan-2026-12-11.md §3.1, §7):
// the graph of who cites whom among the papers of a scope, built from the Cited by
// index (lib/ref-citedby.ts) -- its records (citing PDF -> matched entries) and its
// entries store's keys (the entries no item matched: the missing papers). Pure: no
// Zotero, no IO, so a unit test and an offline script drive it directly. Wired to
// nothing yet (the tab is P1).
//
// - A WORK is an item and its copies folded: the ids a match names together (the
//   cited item and its copies, ref-match's copiesOf), items sharing a DOI, and items
//   with the same compact title whose first author, year and DOIs do not disagree
//   (ref-citedby.ts cbTitleCopies' rule). Two groups whose DOIs are known on both
//   sides and share none stay apart, whatever a title-only copy between them says.
// - An EDGE is citing work -> cited work: the citing paper is a record's parent item;
//   no self-loops, one edge per pair whatever the number of PDFs or copies.
// - A MISSING work is a group of UNMATCHED entries (an entry index of a citing PDF
//   that no match names), grouped by DOI, else first author + year + title head, else
//   first author + year + first volume|page key -- the keys of one entry joined
//   (work-keys.ts wvSwKeys: never two works with two DOIs). Kept
//   with its distinct citing works; cited by `minMissing` or more works -> shown, the
//   rest counted. A DOI cut short by the PDF's text ("10.1016/j") is no key.
// - CLUSTERS: Louvain's modularity local moving over the undirected graph, in a fixed
//   order with tie-breaks on the smaller id: the same input gives the same clusters.
// - The TIME layout: x = year, one horizontal lane per large cluster, deterministic.

import { wvCbRun } from "./ref-citedby";
import { wvSwKeys } from "./work-keys";
import type { WvCbRec, WvCbEntryKey, WvCbSteps } from "./ref-citedby";

/** What the graph needs of a library item (the References index's record plus what
 *  the card shows). `ct`: the compact title (ref-match.ts wvRefCompact); `first`: the
 *  first author compact; `year`: "" when unknown. */
export interface WvCgItem {
    id: number;
    lib: number;
    title: string;
    ct: string;
    dois: string[];
    first: string;
    year: string;
    creators: string[];
    journal: string;
    collections: number[];
}

/** The input: the index's records by citing attachment id, each PDF's entry keys
 *  (its entries document's `k`, in the order the records' matches number them), the
 *  library items by id, and the scope -- the libraries whose works are the graph's
 *  papers (null: every library). */
export interface WvCgInput {
    recs: Map<number, WvCbRec>;
    keys: Map<number, WvCbEntryKey[]>;
    items: Map<number, WvCgItem>;
    libs: number[] | null;
    /** The items of the scope (a collection with its subcollections, a saved search, a
     *  selection: plan D1), or null for every item of `libs`. A work is in the scope
     *  when one of its items is. */
    scope?: number[] | null;
    /** A missing work is shown when this many works of the scope cite it (plan D3: 2). */
    minMissing?: number;
    /** Keep the missing works below the threshold too, in `below` (D3: the side list
     *  shows them folded at its end). */
    listBelow?: boolean;
}

/** One work of the scope. `id`: its best item (in the scope, then the lowest library
 *  id, then the lowest item id); `ids`: every item folded in it. `refs`: a PDF of it
 *  has reference data (a record whose source is not "none"). */
export interface WvCgWork {
    id: number;
    ids: number[];
    lib: number;
    title: string;
    first: string;
    year: number;
    creators: string[];
    journal: string;
    dois: string[];
    collections: number[];
    /** The libraries its items are in, ascending (the overlay "in My Library or
     *  not" reads it; VOSviewer idea (a), MJT 2026-12-19). */
    libs: number[];
    refs: boolean;
    cites: number;
    citedBy: number;
}

/** One citation: work `from` cites work `to`; `att` and `entry` name one stored
 *  entry it was read from (the first met). */
export interface WvCgEdge { from: number; to: number; att: number; entry: number }

/** A missing work: entries of the scope's papers that name no library item, grouped.
 *  `citers`: the citing works' ids, ascending; `att` / `entry`: one of its entries. */
export interface WvCgMissing {
    key: string;
    doi: string;
    first: string;
    year: number;
    head: string;
    citers: number[];
    entries: number;
    att: number;
    entry: number;
}

/** What was left out, counted. */
export interface WvCgSkipped {
    /** Records whose parent item is not in the item table (a standalone PDF, an item
     *  gone or in the trash, an item newer than the item table). */
    citingUnknown: number;
    /** Matched item ids that are not in the item table. */
    citedUnknown: number;
    /** Citations from a work of the scope to a work outside it. */
    citedOutOfScope: number;
    /** Unmatched entries whose DOI is a library item's (a matcher miss, not a missing work). */
    missingInLibrary: number;
    /** Unmatched entries with nothing to group them by. */
    missingUnkeyed: number;
    /** Records of the scope's papers with no entry keys (no entries file). */
    noKeys: number;
}

export interface WvCgGraph {
    works: WvCgWork[];
    edges: WvCgEdge[];
    /** Missing works cited by `minMissing` or more works of the scope, most cited first. */
    missing: WvCgMissing[];
    /** Missing works below the threshold. */
    missingBelow: number;
    /** Those works, ranked as `missing`, when `listBelow` was asked; else empty. */
    below: WvCgMissing[];
    skipped: WvCgSkipped;
}

const COPY_TITLE = 10;

/** A DOI an entry's keys hold is a group key only when it looks whole: a digit in its
 *  suffix. A line break in a PDF's text cuts DOIs ("10.1016/j", "10.1103/physrevlett"),
 *  and one cut prefix chained thousands of different works into one "missing paper"
 *  (MJT's library, 2026-12-17: 991 citers). */
const DOI_WHOLE = /^10\.\d{4,9}\/(?=.*\d).{2,}$/;
const TITLE_CROWD = 8;

/** An entry's volume|page: the first of its pairs (wvRefVolPages, in the entry's order), but for
 *  "J. Name 2001, 12, 345" (ACS, RSC), read as 2001|12 then 12|345: the year is no volume, the
 *  next pair is the place. "2006, 973" of a journal numbered by the year has no such next pair. */
function wvCgPlace(vps: string, year: string): string {
    if (!vps.includes(" ")) return vps;
    const [a, b] = vps.split(" "), [v, x] = a.split("|");
    return b && v === year && b.startsWith(x + "|") ? b : a;
}

/** What an entry no item matched is grouped by (see the header): none when nothing names it, null when its DOI is a library item's. */
export function wvCgEntryKeys(k: WvCbEntryKey, libDois: Set<string>): string[] | null {
    const first = k[0] || "", year = k[1] || "", head = k[2] || "", vp = wvCgPlace(k[4] || "", year);
    const ds = k[3] || "", doi = ds.includes(" ") ? ds.split(" ").find((d) => DOI_WHOLE.test(d)) || "" : ds && DOI_WHOLE.test(ds) ? ds : "";
    if (doi && libDois.has(doi)) return null;
    const gk: string[] = [];
    if (doi) gk.push("d:" + doi);
    if (first && year && head) gk.push("t:" + first + "|" + year + "|" + head);
    if (first && year && vp) gk.push("v:" + first + "|" + year + "|" + vp);
    return gk;
}

/** A union-find over numbers, with each root's DOIs: two roots whose DOIs are both
 *  known and share none are not joined. */
function wvCgUnion() {
    const up = new Map<number, number>();
    const dois = new Map<number, Set<string>>();
    const find = (x: number): number => {
        if (!up.has(x)) { up.set(x, x); return x; }
        let r = x;
        while (up.get(r) !== r) r = up.get(r) as number;
        for (let y = x; up.get(y) !== r;) { const n = up.get(y) as number; up.set(y, r); y = n; }
        return r;
    };
    const join = (a: number, b: number): boolean => {
        const ra = find(a), rb = find(b);
        if (ra === rb) return true;
        const da = dois.get(ra), db = dois.get(rb);
        if (da && db) {
            let shared = false;
            for (const d of da) if (db.has(d)) { shared = true; break; }
            if (!shared) return false;
        }
        // The smaller id is the root: the same input, the same roots.
        const [lo, hi] = ra < rb ? [ra, rb] : [rb, ra];
        up.set(hi, lo);
        const dh = dois.get(hi);
        if (dh) {
            const dl = dois.get(lo);
            if (dl) { for (const d of dh) dl.add(d); } else dois.set(lo, dh);
            dois.delete(hi);
        }
        return true;
    };
    const seed = (x: number, ds: string[]) => {
        find(x);
        if (ds.length) dois.set(x, new Set(ds));
    };
    return { find, join, seed };
}

/** Could two items be copies by their title (ref-citedby.ts cbTitleCopies)? */
function wvCgTitleCopies(a: WvCgItem, b: WvCgItem): boolean {
    if (a.first && b.first && a.first !== b.first) return false;
    if (a.year && b.year && a.year !== b.year) return false;
    if (a.dois.length && b.dois.length && !a.dois.some((d) => b.dois.indexOf(d) >= 0)) return false;
    return true;
}

/** The graph of the scope (see the header). */
export function wvCgBuild(input: WvCgInput): WvCgGraph {
    return wvCbRun(wvCgBuildSteps(input));
}

/** The graph's build in steps (the Cited by pass's pattern, lib/ref-citedby.ts
 *  WvCbSteps): it yields every `every` records or items, where a caller on Zotero's main
 *  thread lets Zotero run (DEC-14; cited-by.ts _wvCbSteps). Measured in Node on a made-up
 *  library of 20,000 items: ~2.5 s in one piece -- far too long for one task. */
export function* wvCgBuildSteps(input: WvCgInput, every = 512): WvCbSteps<WvCgGraph> {
    let tick = 0;
    const { recs, keys, items } = input;
    const minMissing = input.minMissing ?? 2;
    const inLibs = input.libs ? new Set(input.libs) : null;
    const inScope0 = input.scope ? new Set(input.scope) : null;
    const skipped: WvCgSkipped = { citingUnknown: 0, citedUnknown: 0, citedOutOfScope: 0, missingInLibrary: 0, missingUnkeyed: 0, noKeys: 0 };

    // ---- works: items and their copies folded ----
    const u = wvCgUnion();
    const itemIds = Array.from(items.keys()).sort((a, b) => a - b);
    for (const id of itemIds) { u.seed(id, (items.get(id) as WvCgItem).dois); if (++tick % every === 0) yield; }
    const atts = Array.from(recs.keys()).sort((a, b) => a - b);
    for (const att of atts) {
        if (++tick % every === 0) yield;
        for (const m of (recs.get(att) as WvCbRec).c || []) {
            const known = m.slice(1).filter((id) => items.has(id));
            for (let i = 1; i < known.length; i++) u.join(known[0], known[i]);
        }
    }
    const byDoi = new Map<string, number>();
    const byTitle = new Map<string, number[]>();
    for (const id of itemIds) {
        if (++tick % every === 0) yield;
        const it = items.get(id) as WvCgItem;
        for (const d of it.dois) { const o = byDoi.get(d); if (o === undefined) byDoi.set(d, id); else u.join(o, id); }
        if (it.ct.length >= COPY_TITLE) {
            const list = byTitle.get(it.ct);
            if (!list) byTitle.set(it.ct, [id]);
            else {
                for (const o of list) if (wvCgTitleCopies(it, items.get(o) as WvCgItem)) u.join(o, id);
                // A title many items share (an editorial's "Preface") names no copy.
                if (list.length < TITLE_CROWD) list.push(id);
            }
        }
    }
    const members = new Map<number, number[]>();
    for (const id of itemIds) {
        if (++tick % every === 0) yield;
        const r = u.find(id);
        const g = members.get(r);
        if (g) g.push(id); else members.set(r, [id]);
    }
    // A work's id: its best item, so that it does not depend on the union's roots.
    const workOfRoot = new Map<number, WvCgWork>();
    const workOf = new Map<number, WvCgWork>();
    const inScope = (w: WvCgWork) => (!inLibs || w.ids.some((id) => inLibs.has((items.get(id) as WvCgItem).lib)))
        && (!inScope0 || w.ids.some((id) => inScope0.has(id)));
    for (const [root, ids] of members) {
        if (++tick % every === 0) yield;
        const rank = (id: number): number[] => {
            const it = items.get(id) as WvCgItem;
            return [inLibs && inLibs.has(it.lib) ? 0 : 1, it.lib, id];
        };
        const sorted = ids.slice().sort((a, b) => {
            const x = rank(a), y = rank(b);
            for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
            return 0;
        });
        const best = items.get(sorted[0]) as WvCgItem;
        const year = Number(best.year) || Number((sorted.map((id) => (items.get(id) as WvCgItem).year).find((y) => Number(y) > 0)) || 0);
        const dois: string[] = [];
        const colls: number[] = [];
        const libs: number[] = [];
        for (const id of sorted) {
            const it = items.get(id) as WvCgItem;
            for (const d of it.dois) if (dois.indexOf(d) < 0) dois.push(d);
            for (const c of it.collections) if (colls.indexOf(c) < 0) colls.push(c);
            if (libs.indexOf(it.lib) < 0) libs.push(it.lib);
        }
        const w: WvCgWork = {
            id: best.id, ids: ids.slice().sort((a, b) => a - b), lib: best.lib, title: best.title, first: best.first, year,
            creators: best.creators, journal: best.journal, dois, collections: colls.sort((a, b) => a - b),
            libs: libs.sort((a, b) => a - b), refs: false, cites: 0, citedBy: 0,
        };
        workOfRoot.set(root, w);
        for (const id of ids) workOf.set(id, w);
    }
    const scoped = new Set<WvCgWork>();
    for (const w of workOfRoot.values()) if (inScope(w)) scoped.add(w);

    // ---- edges and missing entries ----
    const edgeAt = new Map<string, WvCgEdge>();
    const keyed = wvSwKeys();
    const libDois = new Set(byDoi.keys());
    // Each unmatched entry: its group keys, its citing work, where it is.
    const loose: Array<{ ks: number[]; k: WvCbEntryKey; from: number; att: number; entry: number }> = [];
    for (const att of atts) {
        if (++tick % every === 0) yield;
        const rec = recs.get(att) as WvCbRec;
        const citing = rec.p ? workOf.get(rec.p) : undefined;
        if (!citing) { skipped.citingUnknown++; continue; }
        if (rec.src !== "none") citing.refs = true;
        if (!scoped.has(citing)) continue;
        const matched = new Set<number>();
        // A chapter of a book you have is not the book: its entry goes with the works in no library.
        const chapter = new Set(rec.b || []);
        for (const m of rec.c || []) {
            if (chapter.has(m[0])) continue;
            matched.add(m[0]);
            const id = m.slice(1).find((x) => items.has(x));
            if (id === undefined) { skipped.citedUnknown++; continue; }
            const cited = workOf.get(id) as WvCgWork;
            if (cited === citing) continue;
            if (!scoped.has(cited)) { skipped.citedOutOfScope++; continue; }
            const ek = citing.id + ">" + cited.id;
            if (!edgeAt.has(ek)) edgeAt.set(ek, { from: citing.id, to: cited.id, att, entry: m[0] });
        }
        const ks = keys.get(att);
        if (!ks) { if (rec.src !== "none") skipped.noKeys++; continue; }
        for (let i = 0; i < ks.length; i++) {
            if (matched.has(i)) continue;
            const k = ks[i];
            const first = k[0] || "", year = k[1] || "", head = k[2] || "";
            const doi = (k[3] || "").split(" ").find((d) => DOI_WHOLE.test(d) && !(chapter.has(i) && libDois.has(d))) || "";
            const vp = (k[4] || "").split(" ")[0];
            if (doi && libDois.has(doi)) { skipped.missingInLibrary++; continue; }
            const gk: string[] = [];
            if (doi) gk.push("d:" + doi);
            if (first && year && head) gk.push("t:" + first + "|" + year + "|" + head);
            if (first && year && vp) gk.push("v:" + first + "|" + year + "|" + vp);
            if (!gk.length) { skipped.missingUnkeyed++; continue; }
            const nk = gk.map(keyed.num);
            keyed.add(nk);
            loose.push({ ks: nk, k, from: citing.id, att, entry: i });
        }
    }
    const edges = Array.from(edgeAt.values()).sort((a, b) => a.from - b.from || a.to - b.to);
    const workById = new Map<number, WvCgWork>();
    for (const w of scoped) workById.set(w.id, w);
    for (const e of edges) { (workById.get(e.from) as WvCgWork).cites++; (workById.get(e.to) as WvCgWork).citedBy++; }

    // ---- missing works ----
    const groups = new Map<string, { citers: Set<number>; n: number; att: number; entry: number; k: WvCbEntryKey[] }>();
    for (const l of loose) { if (++tick % every === 0) yield; keyed.join(l.ks); }
    for (const l of loose) {
        if (++tick % every === 0) yield;
        const r = keyed.text(keyed.of(l.ks));
        let g = groups.get(r);
        if (!g) { g = { citers: new Set(), n: 0, att: l.att, entry: l.entry, k: [] }; groups.set(r, g); }
        g.citers.add(l.from);
        g.n++;
        g.k.push(l.k);
    }
    const missing: WvCgMissing[] = [];
    const below: WvCgMissing[] = [];
    let missingBelow = 0;
    for (const [key, g] of groups) {
        if (++tick % every === 0) yield;
        const under = g.citers.size < minMissing;
        if (under) missingBelow++;
        if (under && !input.listBelow) continue;
        // The label: each field's most frequent non-empty value, ties to the smaller.
        const pick = (f: number): string => {
            const c = new Map<string, number>();
            for (const k of g.k) {
                const v = f === 3 ? ((k[3] || "").split(" ").find((d) => DOI_WHOLE.test(d)) || "") : f === 4 ? (k[4] || "").split(" ")[0] : k[f];
                if (v) c.set(v, (c.get(v) || 0) + 1);
            }
            let best = "", bn = 0;
            for (const [v, n] of c) if (n > bn || (n === bn && v < best)) { best = v; bn = n; }
            return best;
        };
        (under ? below : missing).push({
            key, doi: pick(3), first: pick(0), year: Number(pick(1)) || 0, head: pick(2),
            citers: Array.from(g.citers).sort((a, b) => a - b), entries: g.n, att: g.att, entry: g.entry,
        });
    }
    const rank = (a: WvCgMissing, b: WvCgMissing) => b.citers.length - a.citers.length || b.year - a.year || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    missing.sort(rank);
    below.sort(rank);

    const works = Array.from(scoped).sort((a, b) => a.id - b.id);
    return { works, edges, missing, missingBelow, below, skipped };
}

// ---- clusters ----------------------------------------------------------------------

/** Communities of the undirected graph over `nodes` (edges in either direction, one
 *  weight per pair): Louvain -- local moving of each node to the neighbouring
 *  community of best modularity gain, in node order, ties to the smaller community,
 *  then the communities folded into nodes and again, until nothing moves. Returns
 *  node id -> community number, 0 for the largest community (then by smallest
 *  member id); a node without an edge is a community of its own. */
export function wvCgClusters(nodes: number[], edges: Array<{ from: number; to: number }>): Map<number, number> {
    const ids = nodes.slice().sort((a, b) => a - b);
    const ix = new Map<number, number>();
    ids.forEach((id, i) => ix.set(id, i));
    let n = ids.length;
    let adj: Array<Map<number, number>> = ids.map(() => new Map());
    for (const e of edges) {
        const a = ix.get(e.from), b = ix.get(e.to);
        if (a === undefined || b === undefined || a === b) continue;
        if (adj[a].has(b)) continue;
        adj[a].set(b, 1);
        adj[b].set(a, 1);
    }
    // Each original node's community, through the levels.
    let of: number[] = ids.map((_, i) => i);
    for (let level = 0; level < 20; level++) {
        const deg = adj.map((m) => { let s = 0; for (const w of m.values()) s += w; return s; });
        const m2 = deg.reduce((s, d) => s + d, 0);
        if (!m2) break;
        const comm = adj.map((_, i) => i);
        const tot = deg.slice();
        let movedAny = false;
        for (let pass = 0; pass < 50; pass++) {
            let moved = false;
            for (let i = 0; i < n; i++) {
                const ci = comm[i], ki = deg[i];
                if (!ki) continue;
                const wc = new Map<number, number>();
                for (const [j, w] of adj[i]) if (j !== i) wc.set(comm[j], (wc.get(comm[j]) || 0) + w);
                tot[ci] -= ki;
                let best = ci, bestGain = (wc.get(ci) || 0) - tot[ci] * ki / m2;
                const cands = Array.from(wc.keys()).sort((a, b) => a - b);
                for (const c of cands) {
                    const g = (wc.get(c) as number) - tot[c] * ki / m2;
                    if (g > bestGain + 1e-12) { best = c; bestGain = g; }
                }
                tot[best] += ki;
                if (best !== ci) { comm[i] = best; moved = true; movedAny = true; }
            }
            if (!moved) break;
        }
        if (!movedAny) break;
        // Fold: communities renumbered in order of first appearance.
        const renum = new Map<number, number>();
        for (let i = 0; i < n; i++) if (!renum.has(comm[i])) renum.set(comm[i], renum.size);
        const nn = renum.size;
        const nadj: Array<Map<number, number>> = Array.from({ length: nn }, () => new Map());
        for (let i = 0; i < n; i++) {
            const a = renum.get(comm[i]) as number;
            for (const [j, w] of adj[i]) {
                const b = renum.get(comm[j]) as number;
                nadj[a].set(b, (nadj[a].get(b) || 0) + w);
            }
        }
        of = of.map((c) => renum.get(comm[c]) as number);
        adj = nadj;
        n = nn;
    }
    // Numbered by size, then by smallest member id.
    const size = new Map<number, number>(), low = new Map<number, number>();
    ids.forEach((id, i) => {
        const c = of[i];
        size.set(c, (size.get(c) || 0) + 1);
        if (!low.has(c) || id < (low.get(c) as number)) low.set(c, id);
    });
    const order = Array.from(size.keys()).sort((a, b) => (size.get(b) as number) - (size.get(a) as number) || (low.get(a) as number) - (low.get(b) as number));
    const num = new Map<number, number>();
    order.forEach((c, k) => num.set(c, k));
    const out = new Map<number, number>();
    ids.forEach((id, i) => out.set(id, num.get(of[i]) as number));
    return out;
}

// ---- the Time layout -----------------------------------------------------------------

/** A node to place: its id, year (0: unknown), cluster, and weight (the most cited
 *  first in its year). */
export interface WvCgPlaceNode { id: number; year: number; cluster: number; weight: number }

/** One lane: the clusters it holds (`other`: the small ones together), its first row
 *  and its row count. */
export interface WvCgLane { lane: number; clusters: number[]; other: boolean; top: number; rows: number; size: number }

export interface WvCgLayout {
    /** id -> [x, y]: x in years (the year's column spans year - 0.45 .. year + 0.45; an
     *  unknown year sits at `noYearX`), y in rows from the top. */
    pos: Map<number, [number, number]>;
    lanes: WvCgLane[];
    yearMin: number;
    yearMax: number;
    noYearX: number;
    rows: number;
}

/** The Time layout: x = year, one lane per cluster of `minLane` nodes or more (at most
 *  `maxLanes`, the largest), the rest in a last "other" lane. In a lane, the nodes of
 *  one year fill a grid of the lane's rows (ceil of the square root of its fullest
 *  year, at most `maxRows`), most weighty first, top to bottom then left to right.
 *  Deterministic: the order is by weight, then id. */
export function wvCgTimeLayout(nodes: WvCgPlaceNode[], opts: { maxLanes?: number; minLane?: number; maxRows?: number } = {}): WvCgLayout {
    const maxLanes = opts.maxLanes ?? 12, minLane = opts.minLane ?? 3, maxRows = opts.maxRows ?? 24;
    const size = new Map<number, number>();
    for (const nd of nodes) size.set(nd.cluster, (size.get(nd.cluster) || 0) + 1);
    const big = Array.from(size.keys()).filter((c) => (size.get(c) as number) >= minLane)
        .sort((a, b) => (size.get(b) as number) - (size.get(a) as number) || a - b).slice(0, maxLanes);
    const laneOf = new Map<number, number>();
    big.forEach((c, k) => laneOf.set(c, k));
    const otherLane = big.length;
    const laneNodes: WvCgPlaceNode[][] = Array.from({ length: big.length + 1 }, () => []);
    for (const nd of nodes) laneNodes[laneOf.has(nd.cluster) ? (laneOf.get(nd.cluster) as number) : otherLane].push(nd);
    let yearMin = Infinity, yearMax = -Infinity;
    for (const nd of nodes) if (nd.year > 0) { yearMin = Math.min(yearMin, nd.year); yearMax = Math.max(yearMax, nd.year); }
    if (yearMin === Infinity) { yearMin = 0; yearMax = 0; }
    const noYearX = yearMin - 2;
    const pos = new Map<number, [number, number]>();
    const lanes: WvCgLane[] = [];
    let top = 0;
    laneNodes.forEach((list, lane) => {
        if (!list.length) return;
        const byYear = new Map<number, WvCgPlaceNode[]>();
        for (const nd of list) { const b = byYear.get(nd.year); if (b) b.push(nd); else byYear.set(nd.year, [nd]); }
        let fullest = 0;
        for (const b of byYear.values()) fullest = Math.max(fullest, b.length);
        const rows = Math.max(1, Math.min(maxRows, Math.ceil(Math.sqrt(fullest))));
        for (const [year, b] of byYear) {
            b.sort((p, q) => q.weight - p.weight || p.id - q.id);
            const cols = Math.ceil(b.length / rows);
            const x0 = year > 0 ? year : noYearX;
            b.forEach((nd, k) => {
                const col = Math.floor(k / rows), row = k % rows;
                const x = cols > 1 ? x0 - 0.45 + 0.9 * (col + 0.5) / cols : x0;
                pos.set(nd.id, [x, top + row + 0.5]);
            });
        }
        lanes.push({ lane: lanes.length, clusters: lane === otherLane ? [] : [big[lane]], other: lane === otherLane, top, rows, size: list.length });
        top += rows + 1;
    });
    return { pos, lanes, yearMin, yearMax, noYearX, rows: Math.max(0, top - 1) };
}

// ---- the counts -----------------------------------------------------------------------

export interface WvCgStats {
    papers: number;
    links: number;
    papersNoLink: number;
    papersLinked: number;
    missingShown: number;
    missingBelow: number;
    largestGroup: number;
    groups: number;
    yearMin: number;
    yearMax: number;
    papersNoYear: number;
    papersNoRefData: number;
}

/** The counts of a graph: its papers (works of the scope), links, papers with no link
 *  either way, missing works shown and below the threshold, the largest connected group
 *  of papers (undirected) and the number of groups of two or more, the years the papers
 *  cover, the papers without a year, and the papers with no reference data (no PDF read,
 *  or only PDFs with no usable cache: the map cannot show what they cite). */
export function wvCgStats(g: WvCgGraph): WvCgStats {
    const linked = new Set<number>();
    const up = new Map<number, number>();
    const find = (x: number): number => {
        let r = x;
        while (up.has(r) && up.get(r) !== r) r = up.get(r) as number;
        for (let y = x; up.has(y) && up.get(y) !== r;) { const nx = up.get(y) as number; up.set(y, r); y = nx; }
        return r;
    };
    for (const w of g.works) up.set(w.id, w.id);
    for (const e of g.edges) {
        linked.add(e.from); linked.add(e.to);
        const a = find(e.from), b = find(e.to);
        if (a !== b) up.set(Math.max(a, b), Math.min(a, b));
    }
    const comp = new Map<number, number>();
    for (const id of linked) { const r = find(id); comp.set(r, (comp.get(r) || 0) + 1); }
    let largest = 0;
    for (const s of comp.values()) largest = Math.max(largest, s);
    let yearMin = 0, yearMax = 0, noYear = 0, noRefs = 0;
    for (const w of g.works) {
        if (!w.refs) noRefs++;
        if (!w.year) { noYear++; continue; }
        if (!yearMin || w.year < yearMin) yearMin = w.year;
        if (w.year > yearMax) yearMax = w.year;
    }
    return {
        papers: g.works.length, links: g.edges.length, papersNoLink: g.works.length - linked.size, papersLinked: linked.size,
        missingShown: g.missing.length, missingBelow: g.missingBelow, largestGroup: largest, groups: comp.size,
        yearMin, yearMax, papersNoYear: noYear, papersNoRefData: noRefs,
    };
}

// ---- both directions -------------------------------------------------------------------

/** A graph's links read both ways: what each work cites (`out`, works of the scope),
 *  what cites it (`inn`), and the missing works it cites (`missing`: indexes into the
 *  graph's `missing`, then `below` numbered after it). Every list ascending; a work
 *  with none has no entry. The views (focus, hover, coupling, co-citation) start
 *  from it. */
export interface WvCgAdj {
    out: Map<number, number[]>;
    inn: Map<number, number[]>;
    missing: Map<number, number[]>;
}

export function wvCgAdjacency(g: WvCgGraph): WvCgAdj {
    const out = new Map<number, number[]>(), inn = new Map<number, number[]>(), missing = new Map<number, number[]>();
    const push = (m: Map<number, number[]>, k: number, v: number) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
    for (const e of g.edges) { push(out, e.from, e.to); push(inn, e.to, e.from); }
    const all = g.missing.concat(g.below);
    all.forEach((m, i) => { for (const c of m.citers) push(missing, c, i); });
    for (const m of [out, inn, missing]) for (const a of m.values()) a.sort((x, y) => x - y);
    return { out, inn, missing };
}

// ---- the cap: clusters as bubbles --------------------------------------------------------

/** One cluster drawn as a bubble: its number, its papers (ascending), the most cited
 *  of them first in `top`, the years it covers (0 when none has a year), and the
 *  citations inside it. */
export interface WvCgBubble { cluster: number; size: number; ids: number[]; top: number[]; yearMin: number; yearMax: number; inner: number }

/** Citations between two bubbles, both directions counted together (`a` < `b`). */
export interface WvCgBubbleLink { a: number; b: number; n: number }

/** Above `cap` papers (plan §1.3: ~2,000 drawn nodes, from the force layout's
 *  timing) the tab draws each cluster as a bubble with its count, opened on a click:
 *  the bubbles and the links between them, both ordered (size, then cluster number;
 *  a, then b). Null when the scope fits under the cap. */
export function wvCgBubbles(g: WvCgGraph, clusterOf: Map<number, number>, cap = 2000, topN = 5): { bubbles: WvCgBubble[]; links: WvCgBubbleLink[] } | null {
    if (g.works.length <= cap) return null;
    const by = new Map<number, WvCgBubble>();
    const citedBy = new Map<number, number>();
    for (const w of g.works) {
        citedBy.set(w.id, w.citedBy);
        const c = clusterOf.has(w.id) ? (clusterOf.get(w.id) as number) : -1;
        let b = by.get(c);
        if (!b) { b = { cluster: c, size: 0, ids: [], top: [], yearMin: 0, yearMax: 0, inner: 0 }; by.set(c, b); }
        b.size++;
        b.ids.push(w.id);
        if (w.year) {
            if (!b.yearMin || w.year < b.yearMin) b.yearMin = w.year;
            if (w.year > b.yearMax) b.yearMax = w.year;
        }
    }
    const link = new Map<string, WvCgBubbleLink>();
    for (const e of g.edges) {
        const ca = clusterOf.has(e.from) ? (clusterOf.get(e.from) as number) : -1;
        const cb = clusterOf.has(e.to) ? (clusterOf.get(e.to) as number) : -1;
        if (ca === cb) { (by.get(ca) as WvCgBubble).inner++; continue; }
        const [a, b] = ca < cb ? [ca, cb] : [cb, ca];
        const k = a + ":" + b;
        const l = link.get(k);
        if (l) l.n++; else link.set(k, { a, b, n: 1 });
    }
    const bubbles = Array.from(by.values());
    for (const b of bubbles) {
        b.ids.sort((x, y) => x - y);
        b.top = b.ids.slice().sort((x, y) => (citedBy.get(y) as number) - (citedBy.get(x) as number) || x - y).slice(0, topN);
    }
    bubbles.sort((x, y) => y.size - x.size || x.cluster - y.cluster);
    const links = Array.from(link.values()).sort((x, y) => x.a - y.a || x.b - y.b);
    return { bubbles, links };
}
