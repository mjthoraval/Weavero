// "Not Duplicates" in Duplicate Items (modules/nondup.ts): pure helpers, no Zotero
// (test/unit/nondup.unit.ts). Plan: the private work/nondup-plan-2026-12-04.md,
// approved by MJT 2026-12-04.
//
// THE STORE: `<data dir>/weavero/nondup.json`, Weavero's own data -- nothing is
// written to an item, a relation, a tag or a library. Pairs by LIBRARY + ITEM KEY,
// the library named portably ("u" = My Library, "g<groupID>" = a group), never the
// local libraryID: the file travels between computers (backups, Export/Import
// Weavero's Data) and the Zoplicate format carries the same two facts.
//
// THE REGROUPING (wvNdRegroup): Zotero joins duplicates in a disjoint-set forest
// (xpcom/duplicates.js), transitively: A-B refused but A-C and B-C matching still
// makes one set {A, B, C} -- Zoplicate's result. Here a set holding a marked pair
// is rebuilt from the pairs Zotero itself joined (plus the DOI / ISBN pairs its
// "star" pass never compares, duplicates.js processRows `i = lastMatch`), minus the
// marked pairs, so that no shown set contains a marked pair and no true pair is
// lost because of a mark on another one.

/** A stored pair: two item keys of one library, sorted (`a < b`), and when it was marked. */
export interface WvNdPair { a: string; b: string; t?: string }
export interface WvNdLib { pairs: WvNdPair[] }
export interface WvNdStore { format: "weavero-nondup"; version: 1; libraries: Record<string, WvNdLib> }

export const WV_ND_FORMAT = "weavero-nondup";
export const WV_ND_ZOPLICATE_FORMAT = "zoplicate-nonduplicates";

/** Zotero's item keys: 8 characters of its own alphabet (Zotero.Utilities.generateObjectKey);
 *  accepted loosely here (any 1-32 letters or digits) so a key from another tool is kept,
 *  never a path or a blank. */
const KEY_RX = /^[A-Za-z0-9]{1,32}$/;

export function wvNdKeyOk(k: unknown): k is string {
    return typeof k === "string" && KEY_RX.test(k);
}

/** "u" (My Library) or "g<groupID>". */
export function wvNdLibKeyOk(k: unknown): k is string {
    return typeof k === "string" && (k === "u" || /^g[1-9][0-9]*$/.test(k));
}

/** The pair's identity, order-free: "A|B" with the keys sorted. */
export function wvNdPairId(a: string, b: string): string {
    return a < b ? a + "|" + b : b + "|" + a;
}

/** A normalised pair, or null for a pair that is no pair (same key twice, a bad key). */
export function wvNdPair(a: unknown, b: unknown, t?: unknown): WvNdPair | null {
    if (!wvNdKeyOk(a) || !wvNdKeyOk(b) || a === b) return null;
    const p: WvNdPair = a < b ? { a, b } : { a: b, b: a };
    if (typeof t === "string" && t) p.t = t;
    return p;
}

export function wvNdEmptyStore(): WvNdStore {
    return { format: WV_ND_FORMAT, version: 1, libraries: {} };
}

/** The store read from disk, normalised: bad pairs dropped, duplicates merged (the
 *  earliest date kept), keys sorted. Null when `doc` is not a store of this format
 *  (the caller keeps the file and starts no new one over it). */
export function wvNdParseStore(doc: unknown): WvNdStore | null {
    if (!doc || typeof doc !== "object") return null;
    const d = doc as { format?: unknown; version?: unknown; libraries?: unknown };
    if (d.format !== WV_ND_FORMAT || typeof d.version !== "number" || d.version < 1) return null;
    const out = wvNdEmptyStore();
    const libs = d.libraries && typeof d.libraries === "object" ? d.libraries as Record<string, unknown> : {};
    for (const lk of Object.keys(libs)) {
        if (!wvNdLibKeyOk(lk)) continue;
        const raw = libs[lk] as { pairs?: unknown } | null;
        const pairs = raw && Array.isArray(raw.pairs) ? raw.pairs : [];
        for (const r of pairs) {
            const o = r as { a?: unknown; b?: unknown; t?: unknown } | null;
            const p = o ? wvNdPair(o.a, o.b, o.t) : null;
            if (p) wvNdAddPair(out, lk, p);
        }
    }
    return out;
}

/** The store a read of nondup.json gives (`r`: lib/store.ts wvStoreRead's result), and
 *  whether the file must be kept as it is for the session (`readOnly`): a file that is
 *  not a store of this format, did not read, or did not parse and could not be moved
 *  aside (`movedTo` unset: the move was refused, the file is still there) is never
 *  written over. A missing file, or a corrupt one moved aside, starts a new store. */
export function wvNdStoreFromRead(r: { status: string; doc?: unknown; movedTo?: string }): { store: WvNdStore; readOnly: boolean } {
    if (r.status === "ok") {
        const s = wvNdParseStore(r.doc);
        return s ? { store: s, readOnly: false } : { store: wvNdEmptyStore(), readOnly: true };
    }
    const fresh = r.status === "missing" || (r.status === "parse-error" && !!r.movedTo);
    return { store: wvNdEmptyStore(), readOnly: !fresh };
}

function libOf(store: WvNdStore, lk: string, create: boolean): WvNdLib | null {
    let l = store.libraries[lk];
    if (!l && create) l = store.libraries[lk] = { pairs: [] };
    return l || null;
}

/** Each pair list's pairs by identity, made at its first add. Comparing a new pair with
 *  every stored one took over a second for 5,000 pairs, at every start too (2026-12-23). */
const BY_ID = new WeakMap<WvNdPair[], Map<string, WvNdPair>>();

function byId(pairs: WvNdPair[]): Map<string, WvNdPair> {
    let m = BY_ID.get(pairs);
    // Another length: the list was changed elsewhere (a removal makes a new list).
    if (!m || m.size !== pairs.length) {
        BY_ID.set(pairs, m = new Map());
        for (const q of pairs) { const id = wvNdPairId(q.a, q.b); if (!m.has(id)) m.set(id, q); }
    }
    return m;
}

/** Add one normalised pair; false when it was there already (the earlier date stays). */
export function wvNdAddPair(store: WvNdStore, lk: string, p: WvNdPair): boolean {
    const l = libOf(store, lk, true)!;
    const m = byId(l.pairs);
    const id = wvNdPairId(p.a, p.b);
    const q = m.get(id);
    if (q) {
        if (p.t && (!q.t || p.t < q.t)) q.t = p.t;
        return false;
    }
    const added = { ...p };
    l.pairs.push(added);
    m.set(id, added);
    return true;
}

/** Every pair among `keys` (3 items = 3 pairs), in the order of `keys`. */
export function wvNdPairsAmong(keys: readonly string[]): Array<[string, string]> {
    const ks = Array.from(new Set(keys.filter(wvNdKeyOk)));
    const out: Array<[string, string]> = [];
    for (let i = 0; i < ks.length; i++) {
        for (let j = i + 1; j < ks.length; j++) out.push([ks[i], ks[j]]);
    }
    return out;
}

/** Mark every pair among `keys` in library `lk`; the pairs added (not there before). */
export function wvNdMark(store: WvNdStore, lk: string, keys: readonly string[], t: string): WvNdPair[] {
    const added: WvNdPair[] = [];
    if (!wvNdLibKeyOk(lk)) return added;
    for (const [a, b] of wvNdPairsAmong(keys)) {
        const p = wvNdPair(a, b, t);
        if (p && wvNdAddPair(store, lk, p)) added.push(p);
    }
    return added;
}

/** Remove the given pairs (by identity) from library `lk`; the pairs removed. */
export function wvNdRemovePairs(store: WvNdStore, lk: string, pairs: ReadonlyArray<readonly [string, string]>): WvNdPair[] {
    const l = libOf(store, lk, false);
    if (!l) return [];
    const ids = new Set(pairs.map(([a, b]) => wvNdPairId(a, b)));
    const removed: WvNdPair[] = [];
    l.pairs = l.pairs.filter((q) => {
        if (!ids.has(wvNdPairId(q.a, q.b))) return true;
        removed.push(q);
        return false;
    });
    if (!l.pairs.length) delete store.libraries[lk];
    return removed;
}

/** Remove every pair among `keys` (Remove Mark on a selection). */
export function wvNdUnmark(store: WvNdStore, lk: string, keys: readonly string[]): WvNdPair[] {
    return wvNdRemovePairs(store, lk, wvNdPairsAmong(keys));
}

export function wvNdCount(store: WvNdStore): number {
    let n = 0;
    for (const lk of Object.keys(store.libraries)) n += store.libraries[lk].pairs.length;
    return n;
}

// ---- The regrouping (plan section 4)

/** An id pair as a string, order-free. */
export function wvNdIdPair(x: number, y: number): string {
    return x < y ? x + "|" + y : y + "|" + x;
}

/** Group ids by the links between them (connected components); groups of one dropped;
 *  each group sorted, groups sorted by their first id. */
export function wvNdComponents(links: ReadonlyArray<readonly [number, number]>): number[][] {
    const parent = new Map<number, number>();
    const find = (x: number): number => {
        let r = x;
        while (parent.get(r) !== r) r = parent.get(r)!;
        let c = x;
        while (c !== r) { const n = parent.get(c)!; parent.set(c, r); c = n; }
        return r;
    };
    for (const [x, y] of links) {
        if (!parent.has(x)) parent.set(x, x);
        if (!parent.has(y)) parent.set(y, y);
        const rx = find(x), ry = find(y);
        if (rx !== ry) parent.set(rx < ry ? ry : rx, rx < ry ? rx : ry);
    }
    const groups = new Map<number, number[]>();
    for (const x of parent.keys()) {
        const r = find(x);
        let g = groups.get(r);
        if (!g) groups.set(r, g = []);
        g.push(x);
    }
    return Array.from(groups.values()).filter((g) => g.length > 1).map((g) => g.sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
}

/** One of Zotero's sets that holds a marked pair, rebuilt (plan section 4, step 2).
 *  `links`: the pairs Zotero joined inside the set, plus the DOI / ISBN pairs its star
 *  skipped; `marked`: the marked pairs (wvNdIdPair) among the set's items. The items
 *  are placed one by one, most links first, then by id: into the group they have the
 *  most links with and no mark against (ties: the earlier group), else a new group.
 *  Then two groups with a link between them and no mark across are joined, until none
 *  is left. Groups of one are dropped. Deterministic: the same input gives the same groups. */
export function wvNdRegroupSet(members: readonly number[], links: ReadonlyArray<readonly [number, number]>, marked: ReadonlySet<string>): number[][] {
    const inSet = new Set(members);
    const adj = new Map<number, Set<number>>();
    for (const m of inSet) adj.set(m, new Set());
    for (const [x, y] of links) {
        if (x === y || !inSet.has(x) || !inSet.has(y) || marked.has(wvNdIdPair(x, y))) continue;
        adj.get(x)!.add(y);
        adj.get(y)!.add(x);
    }
    const order = Array.from(inSet).sort((x, y) => (adj.get(y)!.size - adj.get(x)!.size) || (x - y));
    const groups: number[][] = [];
    for (const x of order) {
        let best = -1, bestN = 0;
        for (let gi = 0; gi < groups.length; gi++) {
            const g = groups[gi];
            if (g.some((y) => marked.has(wvNdIdPair(x, y)))) continue;
            let n = 0;
            for (const y of g) if (adj.get(x)!.has(y)) n++;
            if (n > bestN) { best = gi; bestN = n; }
        }
        if (best >= 0) groups[best].push(x);
        else groups.push([x]);
    }
    // The placement never joins groups: an item placed before its links' group existed,
    // or a group cut off from another by a mark between two OTHER items, left Duplicate
    // Items for a mark that was not its own (review 2026-12-04). Join any two groups with
    // a link between them and no mark across, the earliest pair first, until none is left.
    const linked = (g: number[], h: number[]) => g.some((x) => h.some((y) => adj.get(x)!.has(y)));
    const crossMarked = (g: number[], h: number[]) => g.some((x) => h.some((y) => marked.has(wvNdIdPair(x, y))));
    for (let joined = true; joined;) {
        joined = false;
        for (let i = 0; i < groups.length && !joined; i++) {
            for (let j = i + 1; j < groups.length; j++) {
                if (!linked(groups[i], groups[j]) || crossMarked(groups[i], groups[j])) continue;
                groups[i].push(...groups[j]);
                groups.splice(j, 1);
                joined = true;
                break;
            }
        }
    }
    return groups.filter((g) => g.length > 1).map((g) => g.sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
}

/** Zotero's sets with the marks applied: a set without a marked pair stays as it is,
 *  a set with one is rebuilt (wvNdRegroupSet). `links`: every pair Zotero joined (and
 *  the star's missing pairs); only those inside a touched set are read. */
export function wvNdRegroup(sets: ReadonlyArray<readonly number[]>, links: ReadonlyArray<readonly [number, number]>, marked: ReadonlySet<string>): number[][] {
    const out: number[][] = [];
    const setOf = new Map<number, number>();
    sets.forEach((s, i) => { for (const x of s) setOf.set(x, i); });
    const touched = new Set<number>();
    for (const p of marked) {
        const [x, y] = p.split("|").map(Number);
        const sx = setOf.get(x);
        if (sx !== undefined && sx === setOf.get(y)) touched.add(sx);
    }
    const linksBySet = new Map<number, Array<readonly [number, number]>>();
    if (touched.size) {
        for (const l of links) {
            const s = setOf.get(l[0]);
            if (s === undefined || !touched.has(s) || setOf.get(l[1]) !== s) continue;
            let a = linksBySet.get(s);
            if (!a) linksBySet.set(s, a = []);
            a.push(l);
        }
    }
    sets.forEach((s, i) => {
        if (!touched.has(i)) { if (s.length > 1) out.push(s.slice()); return; }
        for (const g of wvNdRegroupSet(s, linksBySet.get(i) || [], marked)) out.push(g);
    });
    return out;
}

/** The pairs Zotero's star pass skips: every pair of items sharing a value (a
 *  normalised DOI, an ISBN-13). `values`: item id -> value (empty values ignored). */
export function wvNdSameValuePairs(values: ReadonlyMap<number, string>): Array<[number, number]> {
    const by = new Map<string, number[]>();
    for (const [id, v] of values) {
        if (!v) continue;
        let a = by.get(v);
        if (!a) by.set(v, a = []);
        a.push(id);
    }
    const out: Array<[number, number]> = [];
    for (const ids of by.values()) {
        ids.sort((a, b) => a - b);
        for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) out.push([ids[i], ids[j]]);
    }
    return out;
}

/** A DOI as Zotero's duplicate pass compares it (duplicates.js: trimmed, upper-cased,
 *  "10." only), or "". */
export function wvNdDoiKey(v: unknown): string {
    const s = (typeof v === "string" ? v : typeof v === "number" ? String(v) : "").trim().toUpperCase();
    return s.startsWith("10.") ? s : "";
}

/** "Both": Zotero's sets plus the marked pairs it no longer joins, merged where they
 *  touch. "Not Duplicates": `sets` empty, the marked pairs alone. */
export function wvNdMergeSets(sets: ReadonlyArray<readonly number[]>, pairs: ReadonlyArray<readonly [number, number]>): number[][] {
    const links: Array<readonly [number, number]> = [];
    for (const s of sets) for (let i = 1; i < s.length; i++) links.push([s[0], s[i]]);
    for (const p of pairs) links.push(p);
    return wvNdComponents(links);
}

// ---- Zoplicate's exchange format (src/features/nonDuplicates/importExport.ts, read
// 2026-12-04 in the survey clone): {format: "zoplicate-nonduplicates", version: 1,
// exportedAt, libraries: [{libraryType: "user"|"group", groupID, libraryName,
// pairs: [{key1, key2}]}]}. Zotero MetaFlow and Duplicate Doctor read it too.

export interface WvNdZopLib { libraryType: "user" | "group"; groupID: number | null; libraryName: string; pairs: Array<{ key1: string; key2: string }> }
export interface WvNdZopFile { format: string; version: number; exportedAt: string; libraries: WvNdZopLib[] }

/** "u" / "g<id>" from Zoplicate's library fields; null when they name no library. */
export function wvNdLibKeyOf(libraryType: unknown, groupID: unknown): string | null {
    if (libraryType === "user") return "u";
    if (libraryType === "group") {
        const n = typeof groupID === "number" ? groupID : typeof groupID === "string" ? Number(groupID) : NaN;
        return Number.isInteger(n) && n > 0 ? "g" + n : null;
    }
    return null;
}

/** The store as Zoplicate's file. `nameOf(lk)`: the library's name as this computer
 *  knows it ("" when it does not). Libraries in key order ("u" first), pairs as stored. */
export function wvNdToZoplicate(store: WvNdStore, nameOf: (lk: string) => string, exportedAt: string): WvNdZopFile {
    const keys = Object.keys(store.libraries).filter(wvNdLibKeyOk)
        .sort((a, b) => (a === "u" ? -1 : b === "u" ? 1 : Number(a.slice(1)) - Number(b.slice(1))));
    const libraries: WvNdZopLib[] = [];
    for (const lk of keys) {
        const pairs = store.libraries[lk].pairs.map((p) => ({ key1: p.a, key2: p.b }));
        if (!pairs.length) continue;
        let name = "";
        try { name = nameOf(lk) || ""; } catch (e) {}
        libraries.push({ libraryType: lk === "u" ? "user" : "group", groupID: lk === "u" ? null : Number(lk.slice(1)), libraryName: name, pairs });
    }
    return { format: WV_ND_ZOPLICATE_FORMAT, version: 1, exportedAt, libraries };
}

export interface WvNdParsed { libraries: Array<{ lk: string; name: string; pairs: WvNdPair[] }>; badLibraries: number; badPairs: number }

/** A Zoplicate file read: its libraries as store keys and normalised pairs. Throws on a
 *  file that is not one (wrong format, no library list): the import shows the message
 *  and changes nothing. A library it cannot name, a pair it cannot read: counted. */
export function wvNdParseZoplicate(doc: unknown): WvNdParsed {
    const d = doc as { format?: unknown; libraries?: unknown } | null;
    if (!d || typeof d !== "object" || d.format !== WV_ND_ZOPLICATE_FORMAT || !Array.isArray(d.libraries)) {
        throw new Error("not a zoplicate-nonduplicates file");
    }
    const out: WvNdParsed = { libraries: [], badLibraries: 0, badPairs: 0 };
    for (const raw of d.libraries) {
        const l = raw as { libraryType?: unknown; groupID?: unknown; libraryName?: unknown; pairs?: unknown } | null;
        const lk = l ? wvNdLibKeyOf(l.libraryType, l.groupID) : null;
        if (!l || !lk) { out.badLibraries++; continue; }
        const pairs: WvNdPair[] = [];
        for (const r of Array.isArray(l.pairs) ? l.pairs : []) {
            const o = r as { key1?: unknown; key2?: unknown } | null;
            const p = o ? wvNdPair(o.key1, o.key2) : null;
            if (p) pairs.push(p);
            else out.badPairs++;
        }
        out.libraries.push({ lk, name: typeof l.libraryName === "string" ? l.libraryName : "", pairs });
    }
    return out;
}

/** Merge a parsed file into the store (never replaces): pairs added and pairs already there. */
export function wvNdImport(store: WvNdStore, parsed: WvNdParsed, t: string): { added: number; already: number } {
    let added = 0, already = 0;
    for (const l of parsed.libraries) {
        for (const p of l.pairs) {
            if (wvNdAddPair(store, l.lk, { a: p.a, b: p.b, t })) added++;
            else already++;
        }
    }
    return { added, already };
}
