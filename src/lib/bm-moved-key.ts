// The annotation a bookmark names, after a conversion: the reader makes another one under a new key and erases the first
// (reader-panels.ts _wvAnnKeepRelated), and a bookmark that kept the old key was a dead row. The moves of this session, each
// old key to the one that took its place.

export type WvKeyMoves = Map<string, string>;
export const WV_ANN_MOVES: WvKeyMoves = new Map();
interface Node { id?: string; type?: unknown; libraryID?: unknown; itemKey?: unknown; children?: unknown }

const at = (lib: number, key: string): string => lib + "/" + key;

export function wvKeyMoved(moves: WvKeyMoves, lib: number, from: string, to: string): void {
    if (from !== to) moves.set(at(lib, from), to);
}

/** The last key `key` leads to whose annotation is `there`; `key` itself when none is. A step never saved (converted, then
 *  undone at once) is passed over. */
export function wvKeyNow(moves: WvKeyMoves, lib: number, key: string, there: (key: string) => boolean): string {
    let best = key;
    const seen = new Set([key]);
    for (let k = moves.get(at(lib, key)); k !== undefined && !seen.has(k); k = moves.get(at(lib, k))) {
        seen.add(k);
        if (there(k)) best = k;
    }
    return best;
}

/** Every bookmark in `nodes`, folders included, put on the annotation that stands now: [id, the field changed] of each. */
export function wvBmFollow(moves: WvKeyMoves, nodes: unknown, there: (lib: number, key: string) => boolean): Array<[string, { itemKey: string }]> {
    const out: Array<[string, { itemKey: string }]> = [];
    if (!Array.isArray(nodes) || !moves.size) return out;
    for (const n of nodes as Array<Node | null>) {
        if (!n) continue;
        if (n.type === "item" && typeof n.itemKey === "string") {
            const lib = Number(n.libraryID), now = wvKeyNow(moves, lib, n.itemKey, (k) => there(lib, k));
            if (now !== n.itemKey) { n.itemKey = now; out.push([n.id || "", { itemKey: now }]); }
        }
        out.push(...wvBmFollow(moves, n.children, there));
    }
    return out;
}
