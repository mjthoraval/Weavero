// Bookmark records on their way between a document's list and the library's
// (reader-panels.ts, `_wvBmTransferDocToLib` / `_wvBmTransferLibToDoc`). The
// parts that need no Zotero. A FOLDER is a whole tree: what holds for one
// bookmark holds for each one inside it.
//
// Guard: test/unit/bm-transfer.unit.ts; in Zotero: test/bookmark-transfer.spec.js.

/** The fields of a bookmark record these functions read or write. */
export interface WvBmNode {
    type?: string;
    children?: WvBmNode[];
    srcLibraryID?: number;
    srcItemKey?: string;
    /** The library's group, and what bm-groupkey.ts keeps beside it. */
    srcGroupID?: number;
    wvSrcLibHint?: unknown;
    _section?: string;
}

/** A document: the attachment whose bookmarks these are. */
export interface WvBmDocRef { libraryID: number; itemKey: string }

export type WvBmSection = "local" | "global";

const moving = new Set<string>();
/** `move` run, not while another of the same bookmark (`key`) is under way: its row is on screen until the first has written, and a
 *  second drop of it left two copies in the other list. "": a copy, which always adds one. */
export async function wvBmMoveOnce(key: string, move: () => Promise<void>): Promise<void> {
    if (!key) return move();
    if (moving.has(key)) return;
    moving.add(key);
    try { await move(); } finally { moving.delete(key); }
}

/** A record that is a place INSIDE a document (a page, a pin, a selection). */
function isPlace(n: WvBmNode): boolean {
    return n.type === "position" || n.type === "page" || n.type === "text";
}

/** The source goes whole: a group's ID left behind brings its library back at the next start (lib/bm-groupkey.ts). */
function dropSource(n: WvBmNode): void {
    delete n.srcLibraryID;
    delete n.srcItemKey;
    delete n.srcGroupID;
    delete n.wvSrcLibHint;
}

/** Make `node` (changed in place) stand on its own in the library: each place
 *  names its document, unless it already names one; any other record needs no
 *  source; a folder loses its section mark, which only a document's list has. */
export function wvBmForLibrary(node: WvBmNode, doc: WvBmDocRef): void {
    if (node.type === "folder") {
        delete node._section;
        for (const c of node.children || []) if (c) wvBmForLibrary(c, doc);
    }
    if (!isPlace(node)) {
        dropSource(node);
    } else if (!node.srcItemKey) {
        dropSource(node);
        node.srcLibraryID = doc.libraryID;
        node.srcItemKey = doc.itemKey;
    }
}

/** Make `node` (changed in place) a record of `doc`'s own list: a place that
 *  names `doc` itself drops the source, like a bookmark just made there. */
export function wvBmForDocument(node: WvBmNode, doc: WvBmDocRef): void {
    for (const c of node.children || []) if (c) wvBmForDocument(c, doc);
    if (isPlace(node) && node.srcItemKey === doc.itemKey && node.srcLibraryID === doc.libraryID) {
        dropSource(node);
    }
}

/** A folder divided over a document's two sections, order kept. The start-up
 *  repair (`_bmMigrateSectionPlacement`) takes a record that belongs to the
 *  other section OUT of its folder, so a folder may hold one kind only. A
 *  subfolder follows the same rule, and leaves no empty shell where it has
 *  nothing; one that was empty before stays, once, with its parent. `copy`
 *  makes the second folder (own ids). An empty folder is "local", where it
 *  was dropped. */
export function wvBmSplitFolder<T extends WvBmNode>(
    folder: T, sectionOf: (leaf: WvBmNode) => WvBmSection, copy: (folder: T) => T,
): { local: T | null; global: T | null } {
    const kids: Record<WvBmSection, WvBmNode[]> = { local: [], global: [] };
    /** Where an empty subfolder goes: known only once the rest is placed. */
    const place: Array<{ local?: WvBmNode | null; global?: WvBmNode | null; empty?: WvBmNode }> = [];
    let hasLocal = false, hasGlobal = false;
    for (const c of folder.children || []) {
        if (!c) continue;
        if (c.type !== "folder") {
            place.push({ [sectionOf(c)]: c });
        } else if (!wvBmHasLeaf(c)) {
            place.push({ empty: c });
            continue;
        } else {
            place.push(wvBmSplitFolder(c, sectionOf, copy as unknown as (f: WvBmNode) => WvBmNode));
        }
        const last = place[place.length - 1];
        if (last.local) hasLocal = true;
        if (last.global) hasGlobal = true;
    }
    const home: WvBmSection = hasGlobal && !hasLocal ? "global" : "local";
    for (const p of place) {
        if (p.empty) { markSection(p.empty, home); kids[home].push(p.empty); }
        if (p.local) kids.local.push(p.local);
        if (p.global) kids.global.push(p.global);
    }
    const make = (f: T, section: WvBmSection): T => { f.children = kids[section]; f._section = section; return f; };
    if (hasLocal && hasGlobal) {
        const second = copy(folder);
        return { local: make(folder, "local"), global: make(second, "global") };
    }
    return home === "global" ? { local: null, global: make(folder, "global") } : { local: make(folder, "local"), global: null };
}

function wvBmHasLeaf(folder: WvBmNode): boolean {
    return (folder.children || []).some(c => !!c && (c.type !== "folder" || wvBmHasLeaf(c)));
}

function markSection(folder: WvBmNode, section: WvBmSection): void {
    folder._section = section;
    for (const c of folder.children || []) if (c && c.type === "folder") markSection(c, section);
}
