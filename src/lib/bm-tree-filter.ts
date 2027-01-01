// Which rows of a bookmark tree a search and the chips leave.

export interface WvBmNode { id: string; type?: string; name?: string | number | null; label?: string | number | null; children?: WvBmNode[] }

/** `q` in lower case ("": no search), `chip` null: no chips. A folder found by its name comes with what it holds (the chips
 *  still choose among that); another one only for what is found in it, dimmed, as with chips, which no folder answers.
 *  `shown`: the name a row has in the list where that is not the stored one (a collection renamed since). */
export function wvBmTreeFilter(nodes: WvBmNode[], q: string, chip: ((n: WvBmNode) => boolean) | null, shown?: (n: WvBmNode) => string | null): { visible: Set<string>; dimmed: Set<string> } {
    const visible = new Set<string>(), dimmed = new Set<string>();
    const has = (s: string | number | null | undefined) => !q || String(s || "").toLowerCase().includes(q);
    const walk = (arr: WvBmNode[] | undefined, named: boolean): boolean => {
        let any = false;
        for (const n of arr || []) {
            if (!n) continue;
            const folder = n.type === "folder", found = named || has(folder ? n.name : (shown && shown(n)) || n.label);
            // An empty search finds every name: an empty folder needs a real one.
            const show = folder ? walk(n.children, !!q && found) || (!!q && found && !chip) : found && (!chip || chip(n));
            if (!show) continue;
            visible.add(n.id);
            if (folder && (chip || !found)) dimmed.add(n.id);
            any = true;
        }
        return any;
    };
    walk(nodes, false);
    return { visible, dimmed };
}
