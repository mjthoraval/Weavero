// Bookmarks of saved searches. Zotero keeps its saved searches in a table of their own: a search's key names nothing among the
// items. Until 1.4.0-dev.349 "Add Link…" stored a search's link as an item bookmark, which showed the bare key, counted as gone
// and opened nothing. A search is a `url` bookmark, its link opened by index.ts handleZoteroURI. Used by modules/bookmarks.ts at
// the load of the store. Guard: test/unit/bm-search.unit.ts, test/bookmark-search-link.spec.js.

export interface WvBmSearchNode {
    type?: string; children?: WvBmSearchNode[]; libraryID?: number; itemKey?: string;
    url?: string; label?: string; renamed?: boolean; originalLabel?: string;
}
export interface WvBmSearchDoc { bookmarks?: WvBmSearchNode[]; readerBookmarks?: { [doc: string]: WvBmSearchNode[] | { local?: WvBmSearchNode[]; global?: WvBmSearchNode[] } | null } }
export interface WvBmSearchAsk {
    /** Is there an item of that key? */
    item: (libraryID: number, key: string) => boolean;
    /** The name of the saved search of that key; null: there is none. */
    search: (libraryID: number, key: string) => Promise<string | null>;
    link: (libraryID: number, key: string) => string;
}

/** The item bookmarks of `doc` whose key is a saved search's become `url` bookmarks, in their places; how many. A name the user
 *  gave one stays; a key that names neither an item nor a search is left as it is. */
export async function wvBmSearchLinks(doc: WvBmSearchDoc, ask: WvBmSearchAsk): Promise<number> {
    const found: WvBmSearchNode[] = [];
    const walk = (l: WvBmSearchNode[] | undefined): void => {
        for (const n of Array.isArray(l) ? l : []) {
            if (!n) continue;
            if (n.type === "folder") walk(n.children);
            else if (n.type === "item" && n.libraryID && n.itemKey && !ask.item(n.libraryID, n.itemKey)) found.push(n);
        }
    };
    walk(doc.bookmarks);
    for (const d of Object.values(doc.readerBookmarks || {})) {
        if (Array.isArray(d)) walk(d);
        else if (d) { walk(d.local); walk(d.global); }
    }
    let n = 0;
    for (const b of found) {
        const name = await ask.search(b.libraryID!, b.itemKey!);
        if (name === null) continue;
        b.type = "url";
        b.url = ask.link(b.libraryID!, b.itemKey!);
        if (!b.renamed || !b.label) b.label = name || b.label || b.url;
        for (const k of ["libraryID", "itemKey", "renamed", "originalLabel"] as const) delete b[k];
        n++;
    }
    return n;
}
