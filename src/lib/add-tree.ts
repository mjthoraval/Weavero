// The tree of places in Add to My Library's popup (modules/add-tree.ts): its rows and its filter, pure; unit-tested in
// test/unit/add-tree.unit.ts. The rules are the Zotero Connector's (zotero-connectors src/common/ui/ProgressWindow.jsx, read
// 2026-12-23): a filter keeps the rows whose name holds the text and the rows above them, those last ones dimmed, all of
// them unfolded; the folds of before come back when it is cleared.

/** A library or a collection. `kids` is asked only for what is unfolded, or searched. */
export interface WvAtrNode {
    /** Zotero's tree-view id: "L1", "C5". */
    id: string;
    name: string;
    /** It holds collections. */
    has: boolean;
    kids(): readonly WvAtrNode[];
}

export interface WvAtrRow {
    node: WvAtrNode;
    level: number;
    /** The index of the row above it in the tree, -1 for a library. */
    parent: number;
    /** It can be unfolded; and it is. */
    has: boolean;
    open: boolean;
    /** Shown only for a row under it that passes the filter. */
    context: boolean;
}

/** What a filter leaves: each node shown, by id -> it passes itself (false: only something under it does). */
export type WvAtrShown = Map<string, boolean>;

/** The rows on show, from top to bottom. */
export function wvAtrRows(roots: readonly WvAtrNode[], open: (id: string) => boolean, shown?: WvAtrShown | null): WvAtrRow[] {
    const out: WvAtrRow[] = [];
    const walk = (nodes: readonly WvAtrNode[], level: number, parent: number) => {
        for (const node of nodes) {
            if (shown && !shown.has(node.id)) continue;
            const has = node.has && (!shown || node.kids().some((k) => shown.has(k.id)));
            const at = out.length, isOpen = has && open(node.id);
            out.push({ node, level, parent, has, open: isOpen, context: !!shown && !shown.get(node.id) });
            if (isOpen) walk(node.kids(), level + 1, at);
        }
    };
    walk(roots, 0, -1);
    return out;
}

/** The nodes whose name passes, and those above them. */
export function wvAtrFilter(roots: readonly WvAtrNode[], passes: (name: string) => boolean): WvAtrShown {
    const shown: WvAtrShown = new Map();
    const walk = (nodes: readonly WvAtrNode[]): boolean => {
        let any = false;
        for (const node of nodes) {
            const under = node.has && walk(node.kids()), self = passes(node.name);
            if (self || under) { shown.set(node.id, self); any = true; }
        }
        return any;
    };
    walk(roots);
    return shown;
}

/** The ids of `root` and of everything under it that can be unfolded (the "+" key). */
export function wvAtrAll(root: WvAtrNode): string[] {
    const out: string[] = [];
    const walk = (n: WvAtrNode) => { if (n.has) { out.push(n.id); n.kids().forEach(walk); } };
    walk(root);
    return out;
}

/** The library row over row `i`. */
export function wvAtrRoot(rows: readonly WvAtrRow[], i: number): number {
    let at = i;
    while (rows[at] && rows[at].parent >= 0) at = rows[at].parent;
    return at;
}

/** The tree's height: what the window leaves under the popup's top once the rest of the popup is in it, at least `min`, at
 *  most `max`. */
export function wvAtrHeight(room: number, rest: number, min: number, max: number): number {
    return Math.round(Math.max(min, Math.min(max, room - rest)));
}
