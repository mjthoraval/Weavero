// What one bookmark undo step did, for its name in the History menu and the notes ("Add Bookmark", "Move 2 Folders"):
// modules/bookmarks.ts `_wvBmUndoLabel` puts it in words. No Zotero here.
//
// Guard: test/unit/bm-undo-label.unit.ts; in Zotero: test/bookmark-undo.spec.js.

interface WvBmRec { type?: string; name?: string; label?: string; [k: string]: unknown }
interface WvBmPos { parentId?: string | null }

/** One record of a step: as it was and as it is, null where it is not in the list. */
export interface WvBmChange { id: string; before: WvBmRec | null; after: WvBmRec | null; bpos?: WvBmPos | null; apos?: WvBmPos | null; moved?: boolean }

export interface WvBmDid { verb: "add" | "delete" | "rename" | "move" | "edit"; count: number; folders: boolean }

/** The bookmarks moved between a document's list and the library's in this gesture. Each list holds one half: the old
 *  record gone, a copy under a new id come. By id, how many moved ones it stands for. */
export type WvBmMoves = Map<string, number>;

/** Bookmark `id` left its list and came to the other as `copies`: one, or two when a folder is divided over a document's
 *  two sections (lib/bm-transfer.ts), which is still one folder moved. */
export function wvBmMoved(moves: WvBmMoves, id: string, copies: string[]): void {
    moves.set(String(id), 1);
    copies.forEach((c, i) => moves.set(String(c), i ? 0 : 1));
}

/** The one thing a step did, how often, and whether to folders alone; null for a mix. A folder added, deleted or moved with
 *  what is in it is one folder. */
export function wvBmDid(changes: WvBmChange[], moves?: WvBmMoves | null): WvBmDid | null {
    const n = { add: 0, delete: 0, rename: 0, move: 0, edit: 0 };
    let folders = 0, bms = 0;
    const ids = (of: (c: WvBmChange) => boolean) => new Set(changes.filter(of).map((c) => String(c.id)));
    const gone = ids((c) => !c.after), come = ids((c) => !c.before);
    const inside = (pos: WvBmPos | null | undefined, of: Set<string>) => !!(pos && pos.parentId && of.has(String(pos.parentId)));
    for (const c of changes) {
        const a = c.before, b = c.after, isFolder = (b || a)?.type === "folder";
        if (!a || !b) {
            if (a ? inside(c.bpos, gone) : inside(c.apos, come)) continue;
            const m = moves ? moves.get(String(c.id)) : undefined;
            if (m !== undefined) n.move += m; else if (a) n.delete++; else n.add++;
        }
        else {
            const rest = (r: WvBmRec) => JSON.stringify(Object.entries(r).filter(([k]) => k !== "label" && k !== "name" && k !== "renamed"));
            const name = (r: WvBmRec) => (isFolder ? r.name : r.label);
            if (!c.moved && name(a) !== name(b) && rest(a) === rest(b)) n.rename++;
            else if (c.moved && JSON.stringify(a) === JSON.stringify(b)) n.move++;
            else n.edit++;
        }
        if (isFolder) folders++; else bms++;
    }
    const did = (Object.keys(n) as WvBmDid["verb"][]).filter((k) => n[k] > 0);
    return did.length === 1 ? { verb: did[0], count: n[did[0]], folders: folders > 0 && !bms } : null;
}
