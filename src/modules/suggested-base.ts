// Module: what the Suggested tab is based on: which of the user's papers, their name on the button, whether they are still there
// (MJT 2026-12-26 06:59, "with different options in there to make it library wide or more focused on sub-sets, like opening it
// from several selected papers or other ways that could be useful"). suggested-view.ts counts them, suggested.ts opens the tab on them.
//
// A base names a place, never the papers in it, but for the papers selected: read again each time the tab counts, it follows the
// collection, the search, the note. Everything by key: kept across restarts.

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvLoadLibraries } from "../lib/load-items";
import { wvPpDisplayName } from "../lib/people-record";
import type { WvPpRecord } from "../lib/people-record";
import { wvPpLibStatOf } from "../lib/people-list";
import type { WvPpLibIndex } from "../lib/people-list";
import { wvSgTagsAny, wvSgTagsKey, wvSgTagsOf, wvSgTagsPapers } from "../lib/suggest-tags";
import { wvBlExtractRefs } from "./backlinks";

export const WV_SG_KINDS = ["library", "collection", "collections", "search", "tag", "recent", "note", "person", "items"] as const;
/** `key`: of the collection, the search, the note; `keys`: of the collections, the papers; `sub`: with the subcollections;
 *  `alone`: one paper, without those linked to it (lib/paper-set.ts); `tag`: its name; `tags`, `any`: several (lib/suggest-tags.ts); `days`: added or annotated since; `id`: the researcher's. A researcher's papers are those of every library,
 *  the others' of `lib` alone. */
export interface WvSgBase { kind: typeof WV_SG_KINDS[number]; lib: number; key?: string; sub?: boolean; keys?: string[]; tag?: string; tags?: string[]; any?: boolean; days?: number; id?: string; alone?: boolean }
/** The days "recent" is offered with. */
export const WV_SG_DAYS = [30, 90] as const;

export type WvSgColl = { id: number; key: string; name: string; libraryID: number; objectType: string; getChildItems(ids: boolean): number[]; getDescendents(nested: boolean, type: string): Array<{ id: number }> };
interface Host {
    _wvPeopleLoad(): Promise<unknown>;
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPpLibIndexSoon(): Promise<WvPpLibIndex | null>;
    _wvPpLibIx?: { ix: WvPpLibIndex } | null;
    _wvRefsItemLoad(id: number): Promise<Zotero.Item | null>;
}
const live = (): Host | null => wvLivePlugin() as Host | null;
const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-suggested-" + id, args, null);

const collBy = (lib: number, key: string): WvSgColl | null => (Zotero.Collections.getByLibraryAndKey(lib, key) as unknown as WvSgColl) || null;
/** The one collection of a base on one. */
export const wvSgCollOf = (b: WvSgBase): WvSgColl | null => (b.kind === "collection" && b.key ? collBy(b.lib, b.key) : null);
const collsOf = (b: WvSgBase): WvSgColl[] => (b.kind === "collection" ? [b.key || ""] : b.keys || []).map((k) => collBy(b.lib, k)).filter((c): c is WvSgColl => !!c);
const searchOf = (b: WvSgBase): Zotero.Search | null => (b.key && (Zotero.Searches.getByLibraryAndKey(b.lib, b.key) as unknown as Zotero.Search)) || null;
const noteOf = (b: WvSgBase): Zotero.Item | null => { const it = b.key ? Zotero.Items.getByLibraryAndKey(b.lib, b.key) as Zotero.Item | false : false; return it && it.isNote() && !it.deleted ? it : null; };

/** Is `b` one paper? With it stand the user's papers linked to it, unless `alone`. */
export const wvSgIsOne = (b: WvSgBase): boolean => b.kind === "items" && (b.keys || []).length === 1;
const paperOf = (b: WvSgBase): Zotero.Item | null => { const it = Zotero.Items.getByLibraryAndKey(b.lib, (b.keys || [])[0]) as Zotero.Item | false; return it && !it.deleted ? it : null; };
/** Its number, 0 when it is gone. */
export const wvSgPaperID = (b: WvSgBase): number => Number(Zotero.Items.getIDFromLibraryAndKey(b.lib, (b.keys || [])[0]) || 0);
/** Its title; "" when it is gone, or its library not loaded yet. */
const titleOf = (b: WvSgBase): string => { try { return String(paperOf(b)?.getDisplayTitle() || ""); } catch (e) { return ""; } };

/** Is item `key` there? Of a library not loaded yet, Zotero knows the key alone and throws for the item (dataObjects.js `get`). */
const itemThere = (b: WvSgBase, key: string | undefined, get: (b: WvSgBase) => Zotero.Item | null): boolean => { try { return !!get(b); } catch (e) { return !!key && !!Zotero.Items.getIDFromLibraryAndKey(b.lib, key); } };

const tagThere = (t: string): boolean => !!Zotero.Tags.getID(t);

/** Is there still what `b` names? A researcher's record may not be read yet at a start: they are taken to be there. */
export function wvSgBaseThere(b: WvSgBase): boolean {
    try {
        if (!Zotero.Libraries.get(b.lib)) return false;
        switch (b.kind) {
            case "collection": case "collections": return collsOf(b).length > 0;
            case "search": return !!searchOf(b);
            case "tag": { const l = wvSgTagsOf(b); return l.length > 0 && (wvSgTagsAny(b) ? l.some(tagThere) : l.every(tagThere)); }
            case "recent": return (b.days || 0) > 0;
            case "note": return itemThere(b, b.key, noteOf);
            case "person": return !!b.id;
            case "items": return !wvSgIsOne(b) || itemThere(b, b.keys![0], paperOf);
            case "library": return true;
        }
    } catch (e) { return false; }
}

/** Its name, on the button and in the middle of the map. */
export function wvSgBaseName(b: WvSgBase): string {
    const gone = say("base-gone");
    switch (b.kind) {
        case "items": return (wvSgIsOne(b) && (titleOf(b) || (wvSgBaseThere(b) ? "" : gone))) || say("base-items", { count: (b.keys || []).length });
        case "collection": return wvSgCollOf(b)?.name || gone;
        case "collections": return collsOf(b).map((c) => c.name).join(", ") || gone;
        case "search": return searchOf(b)?.name || gone;
        case "tag": {
            if (!wvSgBaseThere(b)) return gone;
            // Of several where one is enough, those that are left.
            const l = wvSgTagsOf(b).filter(tagThere);
            return l.length === 1 ? say("base-tag", { tag: l[0] }) : say("base-tags", { any: wvSgTagsAny(b) ? "yes" : "no", first: l[0], second: l[1], more: l.length - 2 });
        }
        case "recent": return say("base-recent", { days: b.days });
        case "note": try { const n = noteOf(b); return n ? say("base-note", { title: n.getDisplayTitle() }) : gone; } catch (e) { return wvSgBaseThere(b) ? say("base-note", { title: "…" }) : gone; }
        case "person": { const r = live()?._wvPeopleGetRec(b.id || ""); return r ? say("base-person", { name: wvPpDisplayName(r) }) : gone; }
        case "library": return (Zotero.Libraries.get(b.lib) as { name: string } | false || { name: gone }).name;
    }
}

/** All its tags, for a tooltip: the name has two of them; "" where it says it all. */
export function wvSgBaseWhole(b: WvSgBase): string {
    const l = b.kind === "tag" ? wvSgTagsOf(b) : [];
    return l.length > 1 && wvSgBaseThere(b) ? say("base-tags-whole", { any: wvSgTagsAny(b) ? "yes" : "no", tags: l.filter(tagThere).join(", ") }) : "";
}

/** Do both name the same place, with or without its subcollections, or a paper's linked ones? */
export function wvSgSameBase(a: WvSgBase, b: WvSgBase): boolean {
    const id = (x: WvSgBase): string => JSON.stringify([x.kind, x.lib, x.key, x.kind === "tag" ? wvSgTagsKey(x) : "", x.days, x.id, (Array.isArray(x.keys) ? x.keys : []).slice().sort()]);
    return id(a) === id(b);
}

/** A row of the collections tree. */
export type WvSgTreeRow = { ref: { libraryID: number; key: string }; getName(): string; isLibrary(all: boolean): boolean; isGroup(): boolean; isCollection(): boolean; isSearch(): boolean; isTrash(): boolean; isDuplicates(): boolean; isFeedsOrFeed(): boolean };
/** The base the rows selected in the collections tree make, null for none. */
export function wvSgBaseOfRows(l: WvSgTreeRow[]): WvSgBase | null {
    const r = l[0];
    if (l.length > 1) return l.every((x) => x.isCollection() && x.ref.libraryID === r.ref.libraryID) ? { kind: "collections", lib: r.ref.libraryID, keys: l.map((x) => x.ref.key), sub: true } : null;
    if (!r) return null;
    if (r.isSearch()) return { kind: "search", lib: r.ref.libraryID, key: r.ref.key };
    return r.isCollection() ? { kind: "collection", lib: r.ref.libraryID, key: r.ref.key, sub: true } : r.isLibrary(true) || r.isGroup() ? { kind: "library", lib: r.ref.libraryID } : null;
}
/** The base selected items make: a paper, several of one library, or a note that cites some; null for none. */
export function wvSgBaseOfItems(items: Zotero.Item[]): WvSgBase | null {
    const only = items.length === 1 ? items[0] : null;
    if (only && only.isNote()) return wvSgNoteCites(only) ? { kind: "note", lib: only.libraryID, key: only.key } : null;
    const l = items.filter((it) => it.isRegularItem()), lib = l.length ? l[0].libraryID : 0;
    return l.length > 0 && l.every((it) => it.libraryID === lib) ? { kind: "items", lib, keys: l.map((it) => it.key) } : null;
}

/** Does this note cite something? Asked while a menu opens: the words of the note are not read through. */
export function wvSgNoteCites(note: Zotero.Item): boolean {
    try { return note.getNote().includes("data-citation="); } catch (e) { return false; }
}
/** Has this researcher a paper in the libraries, as far as they are counted? */
export function wvSgPersonHas(id: string): boolean {
    const P = live(), cur = P && P._wvPpLibIx, rec = P && P._wvPeopleGetRec(id);
    return !!cur && !!rec && wvPpLibStatOf(rec, cur.ix).n > 0;
}

/** The paper of a file, a note or an annotation. */
const PAPER_OF = "SELECT DISTINCT COALESCE(F.parentItemID, N.parentItemID) FROM items I LEFT JOIN itemAnnotations A ON A.itemID=I.itemID "
    + "LEFT JOIN itemAttachments F ON F.itemID=COALESCE(A.parentItemID, I.itemID) LEFT JOIN itemNotes N ON N.itemID=I.itemID "
    + "WHERE COALESCE(F.parentItemID, N.parentItemID) IS NOT NULL AND I.itemID NOT IN (SELECT itemID FROM deletedItems) AND I.itemID IN ";
/** The papers `ids` belong to: a search, a tag, a citation may name a paper's file, note or annotation. Asked of the database:
 *  Zotero's items throw while their library is not loaded, a group nobody looked at since the start. */
async function papersOf(ids: number[], has: (id: number) => boolean): Promise<Set<number>> {
    const out: Set<number> = new Set(ids.filter(has)), rest = ids.filter((id) => !has(id));
    for (let i = 0; i < rest.length; i += 500) for (const id of await Zotero.DB.columnQueryAsync(PAPER_OF + "(" + rest.slice(i, i + 500).map(Number).join(",") + ")") as number[]) if (has(id)) out.add(id);
    return out;
}

/** The tags of a library, each with how many papers it leads to by the same rule (0: files and notes of no paper alone). */
export const WV_SG_LIB_TAGS = "SELECT T.name AS name, COUNT(DISTINCT P.itemID) AS n FROM itemTags IT JOIN items I ON I.itemID=IT.itemID JOIN tags T ON T.tagID=IT.tagID "
    + "LEFT JOIN itemAnnotations A ON A.itemID=I.itemID LEFT JOIN itemAttachments F ON F.itemID=COALESCE(A.parentItemID, I.itemID) LEFT JOIN itemNotes N ON N.itemID=I.itemID "
    + "LEFT JOIN items P ON P.itemID=COALESCE(F.parentItemID, N.parentItemID, I.itemID) AND P.itemTypeID NOT IN (SELECT itemTypeID FROM itemTypes WHERE typeName IN ('attachment', 'note', 'annotation')) "
    + "AND P.itemID NOT IN (SELECT itemID FROM deletedItems) WHERE I.libraryID=? AND I.itemID NOT IN (SELECT itemID FROM deletedItems) GROUP BY T.tagID";

/** Added to the library in the last days, or with an annotation made in them. */
const RECENT = "SELECT itemID FROM items WHERE libraryID=? AND dateAdded>=? UNION SELECT F.parentItemID FROM itemAnnotations A JOIN items I ON I.itemID=A.itemID "
    + "JOIN itemAttachments F ON F.itemID=A.parentItemID WHERE I.libraryID=? AND I.dateAdded>=? AND F.parentItemID IS NOT NULL";

/** The papers of `b`, among those the index `items` knows (item to its library). */
export async function wvSgBaseItems(b: WvSgBase, items: ReadonlyMap<number, { lib: number }>): Promise<number[]> {
    const has = (id: number): boolean => items.has(id), P = live(), of = async (ids: Iterable<number>): Promise<number[]> => Array.from(await papersOf(Array.from(ids), has));
    switch (b.kind) {
        case "items": return (b.keys || []).map((k) => Zotero.Items.getIDFromLibraryAndKey(b.lib, k) as number | false).filter((id): id is number => id !== false && has(id));
        case "library": return Array.from(items).filter((x) => x[1].lib === b.lib).map((x) => x[0]);
        case "collection": case "collections": {
            const all: Set<number> = new Set();
            // getChildItems throws while the library's items are not loaded, a group nobody looked at since the start.
            await wvLoadLibraries([b.lib]);
            for (const c of collsOf(b)) {
                for (const id of c.getChildItems(true)) all.add(id);
                if (b.sub) for (const d of c.getDescendents(false, "collection")) for (const id of (Zotero.Collections.get(d.id) as unknown as WvSgColl).getChildItems(true)) all.add(id);
            }
            return Array.from(all).filter(has);
        }
        case "search": { const s = searchOf(b); return s ? of(await s.search() as number[]) : []; }
        case "tag": {
            const by: Array<Set<number>> = [];
            for (const x of wvSgTagsOf(b)) { const t = Zotero.Tags.getID(x); by.push(t ? await papersOf(await Zotero.Tags.getTagItems(b.lib, t) as number[], has) : new Set()); }
            return wvSgTagsPapers(by, wvSgTagsAny(b));
        }
        case "recent": {
            const since = Zotero.Date.dateToSQL(new Date(Date.now() - (b.days || 0) * 86400000), true);
            return ((await Zotero.DB.columnQueryAsync(RECENT, [b.lib, since, b.lib, since])) as number[]).filter(has);
        }
        case "note": {
            const at = Zotero.Items.getIDFromLibraryAndKey(b.lib, b.key || "") as number | false, n = at && P && await P._wvRefsItemLoad(at) ? noteOf(b) : null;
            if (!n) return [];
            await n.loadDataType("note");
            const ids = wvBlExtractRefs(n.getNote()).flatMap((r) => (r.cites || []).map((c) => Zotero.URI.getURIItemID(c.uri) as number | false));
            return of(ids.filter((id): id is number => id !== false));
        }
        case "person": {
            if (!P) return [];
            await P._wvPeopleLoad();
            const ix = await P._wvPpLibIndexSoon(), rec = P._wvPeopleGetRec(b.id || "");
            return ix && rec ? (wvPpLibStatOf(rec, ix).items || []).filter(has) : [];
        }
    }
}

/** Which papers, in a few letters: the same number of others is another set. */
export function wvSgIdsSig(ids: readonly number[]): string {
    let h = 0;
    // Added up: the order they are read in does not matter.
    for (const id of ids) { let x = Math.imul(id ^ (id >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); h = (h + ((x ^ (x >>> 16)) >>> 0)) % 0x1fffffffffffff; }
    return ids.length + "." + h.toString(36);
}
