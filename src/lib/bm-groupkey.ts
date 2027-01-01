// Bookmarks of GROUP libraries keyed by the group's ID (decision DEC-1; MJT's
// item 36b of 2026-12-15, "key group bookmarks by group ID, with a one-time move
// of the old ones"). The parts that need no Zotero: the store's read (decode)
// and write (encode) translations and their counts. bookmarks.ts calls them at
// its two choke points, `_bmInit` and `_bmPersist`; the rest of the bookmarks
// code keeps working on LOCAL library numbers, as before.
//
// Why: a group's local library number differs between two computers (Zotero
// numbers libraries in the order they arrive), so a bookmarks.json made on one
// computer pointed at another group, or at nothing, on the other. The group ID
// is the same everywhere (sync-plan-2026-11-21.md §1: "a library as 'u' or
// 'g<groupID>' ... never a local libraryID").
//
// On disk (bookmarks.json, still `version: 2`):
//   - every record of a group library carries `groupID` (the key that decides)
//     BESIDE its `libraryID` (this computer's number, kept so that an older
//     Weavero on the same computer reads the file exactly as before);
//   - the same pair for a cross-document reader bookmark's source:
//     `srcGroupID` beside `srcLibraryID`;
//   - a reader document's entry (`readerBookmarks["<libraryID>:<itemKey>"]`)
//     and its sort seeds (`readerBmSort[...]`) carry `groupID` in their value;
//     the map key keeps the local number (an older Weavero looks it up by it);
//   - the document carries `groupKeys: 1` once the move has run (a hint only:
//     an older Weavero's write drops it, and the move then runs again, which
//     changes nothing that is already keyed).
// In memory, after decode:
//   - a record of a group present on this computer has THIS computer's
//     `libraryID` (rewritten from its `groupID` if the file came from elsewhere);
//   - a record of a group ABSENT here is kept, never dropped: its `libraryID`
//     becomes `-groupID`, a number no Zotero library has (Zotero's lookups
//     answer `false` for it without throwing: `Libraries.get`,
//     `DataObjects.getIDFromLibraryAndKey`, 10.0.8 and 11.0-beta.13 checked
//     2026-12-19), so the row shows as missing and never opens another group
//     that happens to hold the same number here. The number read from the file
//     is kept in memory (`wvLibHint`) and written back unchanged; when the
//     group arrives while Zotero runs, the memory is decoded again (bookmarks.ts
//     `_bmGroupArrived`), which changes nothing for the groups still absent;
//   - a tree-row bookmark of a library row (`rowID` "L5", "U5", "D5", "T5",
//     "R5", "P5", "Y5": Zotero's collectionTreeRow.js `id`) follows its
//     library's number.
// The move (legacy records, made before this change): a group record without
// `groupID` whose `libraryID` is a group library HERE gets that group's ID. A
// record whose number names no library here (a group left) cannot be moved
// and stays exactly as it was; a record of My Library or of a feed has no
// group and stays exactly as it was.
// A group LEFT while Zotero runs (rev-filters 5, 2026-12-23): the records in memory
// carry their group's ID from the first write on (wvBmGkStamp, called by
// `_bmPersist` before the copy is made), so the ID is known after the group is gone.
// Zotero gives the freed number to another group only after a restart (Zotero.ID counts
// up in memory from MAX + 1 at start; 10.0.11 and 11.0 read), and the load then decodes
// the records as those of an absent group. As a safeguard, a record whose own group is
// not here keeps its ID even so, and one that is live again has no hint left.
// A damaged value (a `groupID` that is not a positive integer, a node that is
// not an object, a key without a colon) is never "repaired" by guessing: the
// record is treated as having no group ID and the bad value stays on disk
// unless the record can be keyed from its own library number.
//
// Guard: test/unit/bm-groupkey.unit.ts; in Zotero: test/bm-groupid.spec.js.

/** What this computer knows about libraries and groups. */
export interface WvBmGkResolver {
    /** The group ID of a local library; null for My Library, a feed, or a library this computer does not have. */
    groupOf(libraryID: number): number | null;
    /** The local library of a group; null when this computer does not have the group. */
    libraryOf(groupID: number): number | null;
}

/** What a decode did, for the log and for the backup decision. */
export interface WvBmGkStats {
    /** Legacy records (and reader entries) that received their group ID: the move. */
    stamped: number;
    /** Records whose group lives under another local number here than in the file. */
    relinked: number;
    /** Records of a group this computer does not have (kept, shown as missing). */
    absent: number;
    /** Reader entries of one document found under two keys and merged into one. */
    merged: number;
}

/** The marker the document carries once the move has run. */
export const WV_BM_GROUP_KEYS = 1;

/** Library-scoped tree rows: Zotero's id is the letter + the libraryID. */
const ROW_RE = /^([LDUYRPT])(-?\d+)$/;

type Rec = Record<string, unknown>;

const isObj = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const isLib = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v !== 0;
const isGid = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0;

export function wvBmGkEmptyStats(): WvBmGkStats {
    return { stamped: 0, relinked: 0, absent: 0, merged: 0 };
}

/** The file changes when the store is next written (so a backup comes first). */
export function wvBmGkChanges(s: WvBmGkStats): boolean {
    return s.stamped + s.relinked + s.merged > 0;
}

/** One library field pair of a record, read from the file: `lf` the library
 *  number field, `gf` the group ID field, `hf` the in-memory hint field. */
function decodePair(r: Rec, lf: string, gf: string, hf: string, R: WvBmGkResolver, st: WvBmGkStats): void {
    const lib = r[lf];
    const gid = r[gf];
    if (isGid(gid)) {
        const here = R.libraryOf(gid);
        if (here != null) {
            delete r[hf];   // the number of its absence: left on, a live record would read as moved by hand (groupFor)
            if (lib !== here) {
                r[lf] = here;
                st.relinked++;
            }
        }
        else {
            // Absent here: kept, pointing nowhere; the number read comes back on write (kept already when the
            // memory is read again for another group that arrived: bookmarks.ts _bmGroupArrived).
            if (lib !== undefined && lib !== -gid) r[hf] = lib;
            r[lf] = -gid;
            st.absent++;
        }
        return;
    }
    if (!isLib(lib) || lib < 0) return;
    const g = R.groupOf(lib);
    if (g != null) {
        r[gf] = g;
        st.stamped++;
    }
}

/** The group a record of the local library `lib` belongs to, `gid` the ID it carries: the
 *  library's group, except that the ID of a group no longer here stays, should its
 *  number ever be another group's. `moved`: the record was pointed at `lib` by hand. */
function groupFor(lib: number, gid: unknown, moved: boolean, R: WvBmGkResolver): number | null {
    const g = R.groupOf(lib);
    if (g != null && !moved && isGid(gid) && gid !== g && R.libraryOf(gid) == null) return gid;
    return g;
}

/** The same pair, written back. */
function encodePair(r: Rec, out: Rec, lf: string, gf: string, hf: string, R: WvBmGkResolver): void {
    const lib = r[lf];
    if (isLib(lib) && lib < 0) {
        // A group absent here (or never resolved): its ID is -lib; the number as read.
        out[gf] = isGid(r[gf]) ? r[gf] : -lib;
        out[lf] = (hf in r) ? r[hf] : lib;
    }
    else if (isLib(lib)) {
        const g = groupFor(lib, r[gf], hf in r, R);
        if (g != null) out[gf] = g;
        // A library this computer no longer has (a group left while Zotero ran): the
        // group ID the record had is kept. A record now of My Library or a feed
        // while its group is still here: the live number wins, no group ID.
        // So too for a record of a group absent here, pointed at such a library by hand (its hint is left).
        else if (isGid(r[gf]) && (hf in r || R.libraryOf(r[gf] as number) != null)) delete out[gf];
    }
    delete out[hf];
}

/** A record's rowID follows its library number (both directions). */
function rekeyRow(r: Rec, out: Rec, from: unknown, to: unknown): boolean {
    if (r.type !== "treerow" || typeof r.rowID !== "string" || !isLib(from) || !isLib(to) || from === to) return false;
    const m = ROW_RE.exec(r.rowID);
    if (!m || Number(m[2]) !== from) return false;
    out.rowID = m[1] + String(to);
    return true;
}

function decodeRecord(r: Rec, R: WvBmGkResolver, st: WvBmGkStats): void {
    const before = r.libraryID;
    decodePair(r, "libraryID", "groupID", "wvLibHint", R, st);
    rekeyRow(r, r, before, r.libraryID);
    decodePair(r, "srcLibraryID", "srcGroupID", "wvSrcLibHint", R, st);
}

function encodeRecord(r: Rec, R: WvBmGkResolver): Rec {
    const out: Rec = Object.assign({}, r);
    encodePair(r, out, "libraryID", "groupID", "wvLibHint", R);
    rekeyRow(r, out, r.libraryID, out.libraryID);
    encodePair(r, out, "srcLibraryID", "srcGroupID", "wvSrcLibHint", R);
    return out;
}

function decodeNodes(nodes: unknown, R: WvBmGkResolver, st: WvBmGkStats, depth: number): void {
    if (!Array.isArray(nodes) || depth > 64) return;
    for (const n of nodes) {
        if (!isObj(n)) continue;
        if (n.type === "folder") decodeNodes(n.children, R, st, depth + 1);
        else decodeRecord(n, R, st);
    }
}

function encodeNodes(nodes: unknown, R: WvBmGkResolver, depth: number): unknown {
    if (!Array.isArray(nodes) || depth > 64) return nodes;
    return nodes.map((n) => {
        if (!isObj(n)) return n;
        if (n.type === "folder") {
            if (!Array.isArray(n.children)) return n;
            return Object.assign({}, n, { children: encodeNodes(n.children, R, depth + 1) });
        }
        return encodeRecord(n, R);
    });
}

/** "<libraryID>:<itemKey>" split; null for a key of another shape (left as it is). */
function splitKey(k: string): { lib: number; item: string } | null {
    const c = k.indexOf(":");
    if (c <= 0) return null;
    const lib = Number(k.slice(0, c));
    const item = k.slice(c + 1);
    if (!isLib(lib) || !item) return null;
    return { lib, item };
}

/** Where a reader map entry lives in memory, from its file key and value. */
function decodeEntryKey(k: string, v: unknown, R: WvBmGkResolver, st: WvBmGkStats, count: boolean): string {
    const p = splitKey(k);
    if (!p || !isObj(v)) return k;
    const gid = v.groupID;
    if (isGid(gid)) {
        const here = R.libraryOf(gid);
        if (here != null) {
            delete v.wvKeyHint;
            if (here !== p.lib && count) st.relinked++;
            return here + ":" + p.item;
        }
        if (p.lib !== -gid) v.wvKeyHint = p.lib;
        if (count) st.absent++;
        return -gid + ":" + p.item;
    }
    if (p.lib < 0) return k;
    const g = R.groupOf(p.lib);
    if (g != null) {
        v.groupID = g;
        if (count) st.stamped++;
    }
    return k;
}

/** Two entries of one document (an older Weavero wrote the second under this
 *  computer's number beside one keyed elsewhere): one entry, every node kept,
 *  a node id that is in both kept once. */
function mergeEntry(into: Rec, from: Rec): void {
    const at = new Map<unknown, Rec>();   // what `into` has, at any depth
    const own = (nodes: unknown, depth: number): unknown[] => (Array.isArray(nodes) ? nodes as unknown[] : []).map((n) => {
        if (!isObj(n)) return n;
        const c = n.type === "folder" ? Object.assign({}, n) : n;   // the memory's folders stay as they are
        if (n.id != null && !at.has(n.id) && (n.type !== "folder" || depth < 64)) at.set(n.id, c);
        if (n.type === "folder" && Array.isArray(n.children) && depth < 64) c.children = own(n.children, depth + 1);
        return c;
    });
    // A folder in both is one, where `into` has it, with what each has in it (that of `from` was dropped with its bookmarks
    // until 2026-12-30); a bookmark in both stays where `into` has it.
    const add = (to: unknown[], nodes: unknown, depth: number): void => {
        for (const n of Array.isArray(nodes) ? nodes as unknown[] : []) {
            const held = isObj(n) && n.id != null ? at.get(n.id) : undefined;
            if (!isObj(n) || n.type !== "folder" || depth >= 64) { if (!held) to.push(n); continue; }
            const f = held && held.type === "folder" ? held : Object.assign({}, n, { children: [] });
            if (f !== held) to.push(f);
            if (!Array.isArray(f.children)) f.children = [];
            add(f.children as unknown[], n.children, depth + 1);
        }
    };
    for (const side of ["local", "global"]) into[side] = own(into[side], 0);
    for (const side of ["local", "global"]) add(into[side] as unknown[], from[side], 0);
}

/** An entry as { local, global }: the plain list of the first builds (bookmarks.ts _bmReaderDoc, which makes the same of
 *  one alone when its document is opened) is divided by what each record says; an annotation of the document goes with the
 *  rest and is put right by bookmarks.ts, which can look it up. Null for what is no entry. `k`: its key in memory. */
function asEntry(k: string, v: unknown): Rec | null {
    if (isObj(v)) return v;
    if (!Array.isArray(v)) return null;
    const p = splitKey(k);
    const own = (r: Rec): boolean => {
        if (r.type === "folder") return r._section !== "global";
        if (r.type === "item") return !!p && r.libraryID === p.lib && r.itemKey === p.item;
        if (r.type !== "position" && r.type !== "page" && r.type !== "text") return false;
        return !r.srcItemKey || (!!p && r.srcLibraryID === p.lib && r.srcItemKey === p.item);
    };
    const here = (n: unknown) => isObj(n) && own(n);
    return { local: v.filter(here), global: v.filter((n) => !here(n)) };
}

/** Translate a normalized bookmarks document READ from the file into memory,
 *  in place (see the module comment). Returns what it did. Never throws on a
 *  damaged document: what it cannot read stays as it is. */
export function wvBmGkDecode(doc: unknown, R: WvBmGkResolver): WvBmGkStats {
    const st = wvBmGkEmptyStats();
    if (!isObj(doc)) return st;
    try { decodeNodes(doc.bookmarks, R, st, 0); }
    catch (e) {}
    const rb = doc.readerBookmarks;
    if (isObj(rb)) {
        const next: Rec = {};
        for (const k of Object.keys(rb)) {
            const v = rb[k];
            let nk = k;
            try {
                nk = decodeEntryKey(k, v, R, st, true);
                if (isObj(v)) {
                    decodeNodes(v.local, R, st, 0);
                    decodeNodes(v.global, R, st, 0);
                }
                else if (Array.isArray(v)) decodeNodes(v, R, st, 0);
            }
            catch (e) {}
            if (!(nk in next)) { next[nk] = v; continue; }
            const held = asEntry(nk, next[nk]), more = asEntry(nk, v);
            if (held && more) {
                mergeEntry(held, more);
                if (!isGid(held.groupID) && isGid(more.groupID)) held.groupID = more.groupID;
                next[nk] = held;
                st.merged++;
            }
            else if (more) next[nk] = v;   // what was there is no entry (a null): it holds nothing
        }
        doc.readerBookmarks = next;
    }
    const sort = doc.readerBmSort;
    if (isObj(sort)) {
        const next: Rec = {};
        for (const k of Object.keys(sort)) {
            const v = sort[k];
            let nk = k;
            try { nk = decodeEntryKey(k, v, R, st, false); }
            catch (e) {}
            const held = next[nk];
            if (!isObj(held)) next[nk] = v;
            // Two of one document: the one under this computer's number is the choice made since (as wvBmGkEncode).
            else if (isObj(v)) next[nk] = nk === k ? Object.assign({}, held, v) : Object.assign({}, v, held);
        }
        doc.readerBmSort = next;
    }
    doc.groupKeys = WV_BM_GROUP_KEYS;
    return st;
}

/** The file key and value of a reader map entry held in memory. */
function encodeEntry(k: string, v: unknown, R: WvBmGkResolver): { key: string; value: unknown } {
    const p = splitKey(k);
    if (!p || !isObj(v)) return { key: k, value: v };
    const out: Rec = Object.assign({}, v);
    delete out.wvKeyHint;
    if (p.lib < 0) {
        const hint = v.wvKeyHint;
        out.groupID = isGid(v.groupID) ? v.groupID : -p.lib;
        return { key: (isLib(hint) ? hint : p.lib) + ":" + p.item, value: out };
    }
    const g = groupFor(p.lib, v.groupID, false, R);
    if (g != null) out.groupID = g;
    else if (isGid(v.groupID) && R.libraryOf(v.groupID) != null) delete out.groupID;
    return { key: k, value: out };
}

/** The group ID of every group record held in memory, in place, before a write: a bookmark
 *  made this session has only its local number, and once its group is left nothing else
 *  says which group it was. Adds, corrects or (moved by hand to a library of no group) takes off IDs only; numbers and keys stay. */
export function wvBmGkStamp(doc: unknown, R: WvBmGkResolver): void {
    if (!isObj(doc)) return;
    const pair = (r: Rec, lf: string, gf: string, hf: string) => {
        const lib = r[lf];
        if (!isLib(lib) || lib < 0) return;
        const g = groupFor(lib, r[gf], hf in r, R);
        if (g == null) {
            if (hf in r) { delete r[gf]; delete r[hf]; }   // pointed by hand at My Library or a feed: of no group now
            return;
        }
        r[gf] = g;
        delete r[hf];   // its ID is this library's now: the move by hand is settled
    };
    const nodes = (ns: unknown, depth: number): void => {
        if (!Array.isArray(ns) || depth > 64) return;
        for (const n of ns) {
            if (!isObj(n)) continue;
            if (n.type === "folder") { nodes(n.children, depth + 1); continue; }
            pair(n, "libraryID", "groupID", "wvLibHint");
            pair(n, "srcLibraryID", "srcGroupID", "wvSrcLibHint");
        }
    };
    nodes(doc.bookmarks, 0);
    for (const map of [doc.readerBookmarks, doc.readerBmSort]) {
        if (!isObj(map)) continue;
        for (const k of Object.keys(map)) {
            const v = map[k];
            if (Array.isArray(v)) { nodes(v, 0); continue; }
            const p = splitKey(k);
            if (!p || !isObj(v)) continue;
            const g = p.lib > 0 ? groupFor(p.lib, v.groupID, false, R) : null;
            if (g != null && v.groupID !== g) v.groupID = g;
            nodes(v.local, 0);
            nodes(v.global, 0);
        }
    }
}

/** The entries of a reader map (`src`, by their keys in memory) under their file keys. Two can ask for one file key: a
 *  group's entry waiting under the number of its file, and the one of the document that has that number here now. The same
 *  group (it arrived since the load, and its document was opened): one entry, `join` of the two. Another group: the number
 *  is the live document's, the waiting one stays under its key in memory, which reads back the same. Until 2026-12-22 the
 *  second one, empty on a mere read, replaced the first (safe140). */
function encodeMap(src: Rec, R: WvBmGkResolver, join: (waiting: Rec, live: Rec) => Rec, inner?: (v: unknown) => unknown): Rec {
    const next: Rec = {};
    const from: Record<string, string> = {};
    for (const k of Object.keys(src)) {
        let e: { key: string; value: unknown } = { key: k, value: src[k] };
        try {
            e = encodeEntry(k, src[k], R);
            if (inner) e.value = inner(e.value);
        }
        catch (err) {}
        if (!(e.key in next)) { next[e.key] = e.value; from[e.key] = k; continue; }
        const held = next[e.key], live = k === e.key;
        if (isObj(held) && isObj(e.value) && isGid(held.groupID) && held.groupID === e.value.groupID) {
            next[e.key] = live ? join(held, e.value) : join(e.value, held);
        }
        else if (live) { next[from[k]] = held; next[k] = e.value; from[k] = k; }
        else next[k] = e.value;
    }
    return next;
}

/** The document to WRITE for the bookmarks held in memory: a copy (the memory
 *  is never changed), every group record keyed by its group ID beside its
 *  local number (see the module comment). */
export function wvBmGkEncode<T>(doc: T, R: WvBmGkResolver): T {
    if (!isObj(doc)) return doc;
    const out: Rec = Object.assign({}, doc);
    try { out.bookmarks = encodeNodes(doc.bookmarks, R, 0); }
    catch (e) {}
    if (isObj(doc.readerBookmarks)) {
        out.readerBookmarks = encodeMap(doc.readerBookmarks, R, (w, l) => { mergeEntry(w, l); return w; }, (v) => {
            if (Array.isArray(v)) return encodeNodes(v, R, 0);
            if (!isObj(v)) return v;
            // `v` is encodeEntry's copy, but for a key of another shape: that one's value is the memory's own.
            const o: Rec = Object.assign({}, v);
            if (Array.isArray(o.local)) o.local = encodeNodes(o.local, R, 0);
            if (Array.isArray(o.global)) o.global = encodeNodes(o.global, R, 0);
            return o;
        });
    }
    // Only a choice of order: the one made on the open document goes over the one that waited, side by side.
    if (isObj(doc.readerBmSort)) out.readerBmSort = encodeMap(doc.readerBmSort, R, (w, l) => Object.assign({}, w, l));
    out.groupKeys = WV_BM_GROUP_KEYS;
    return out as T;
}

/** Every bookmark record id in a document (folders included), for the
 *  "nothing dropped" checks of the move. */
export function wvBmGkIds(doc: unknown): string[] {
    const ids: string[] = [];
    const walk = (nodes: unknown, prefix: string, depth: number) => {
        if (!Array.isArray(nodes) || depth > 64) return;
        for (const n of nodes) {
            if (!isObj(n)) continue;
            const id = n.id;
            if (typeof id === "string" || typeof id === "number") ids.push(prefix + String(id));
            else if (id != null) ids.push(prefix + JSON.stringify(id));
            if (n.type === "folder") walk(n.children, prefix, depth + 1);
        }
    };
    if (!isObj(doc)) return ids;
    walk(doc.bookmarks, "lib/", 0);
    const rb = doc.readerBookmarks;
    if (isObj(rb)) {
        for (const k of Object.keys(rb)) {
            const v = rb[k];
            if (isObj(v)) { walk(v.local, "doc/", 0); walk(v.global, "doc/", 0); }
            else if (Array.isArray(v)) walk(v, "doc/", 0);
        }
    }
    return ids.sort();
}
