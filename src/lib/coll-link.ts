// A zotero://select link to a COLLECTION: which addresses are one, the
// collection's chain up to its top, its path as one line. Pure (no Zotero):
// links.ts resolves the collection and draws its hover card (MJT 2026-12-04,
// "Card for collections (Recommended)": hovering "Collection RainDrone" in a
// note showed nothing at all, the backlinks index keying only the links that
// name an item). Unit tests: test/unit/coll-link.unit.ts.

/** A collection link: its group's id (null: My Library) and its key. */
export interface WvCollLink {
    group: number | null;
    key: string;
}

/** The collection a link selects, in Zotero's own select routes
 *  (ZoteroProtocolHandler.mjs SelectExtension):
 *    zotero://select/library/collections/<key>
 *    zotero://select/groups/<groupID>/collections/<key>
 *  A trailing slash, a query or a fragment is ignored. An item inside a
 *  collection (`.../collections/<ck>/items/<key>`) is the item's link, a
 *  saved search's or a library's is none: null. So is `g/<id>`, which
 *  Zotero's select does not route. */
export function wvParseCollectionLink(href: string): WvCollLink | null {
    try {
        const s = String(href == null ? "" : href).trim();
        const m = /^zotero:\/\/select\/([^?#]*)/i.exec(s);
        if (!m) return null;
        const parts = m[1].split("/");
        if (parts.length && parts[parts.length - 1] === "") parts.pop();
        let group: number | null = null;
        let rest: string[];
        if (parts[0] === "library") rest = parts.slice(1);
        else if (parts[0] === "groups" && /^\d+$/.test(parts[1] || "")) {
            group = Number(parts[1]);
            rest = parts.slice(2);
        }
        else return null;
        if (rest.length !== 2 || rest[0] !== "collections" || !/^[A-Za-z0-9]+$/.test(rest[1])) return null;
        return { group, key: rest[1] };
    }
    catch (e) { return null; }
}

/** `leaf` and its parents, the top one first. A parent seen twice (a loop in
 *  corrupt data) or a lookup that throws ends the climb; at most `max`. */
export function wvCollChain<T>(leaf: T, parentOf: (c: T) => T | null | undefined, max = 64): T[] {
    const out: T[] = [leaf];
    const seen = new Set<T>([leaf]);
    let cur: T = leaf;
    while (out.length < max) {
        let p: T | null | undefined = null;
        try { p = parentOf(cur); } catch (e) { p = null; }
        if (!p || seen.has(p)) break;
        seen.add(p);
        out.unshift(p);
        cur = p;
    }
    return out;
}

/** Whether `leaf` or any of its parents is in the trash. Zotero's Delete
 *  Collection moves a collection there with its descendants (collection.js
 *  trash()), the collection tree draws no deleted one (collectionTree.jsx,
 *  `if (collections[i].deleted) continue`) and so a click on its link selects
 *  nothing: no card, the address tooltip stays, as for a collection gone
 *  (review of 2026-12-04). A state that cannot be read counts as trashed. */
export function wvCollTrashed<T>(leaf: T, parentOf: (c: T) => T | null | undefined, isDeleted: (c: T) => boolean): boolean {
    try {
        for (const c of wvCollChain(leaf, parentOf)) {
            if (isDeleted(c)) return true;
        }
        return false;
    }
    catch (e) { return true; }
}

/** The path as one line: the library, then each collection, top first
 *  ("My Library › Projects › RainDrone"); an empty name is left out. */
export function wvCollPathText(library: string, names: string[]): string {
    return [library, ...names].filter((s) => !!s).join(" › ");
}
