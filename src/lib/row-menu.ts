// The right-click menu of a row of papers (modules/row-menu.ts): what does not need Zotero.

export type WvRowOpen = "tab" | "split" | "window" | "external";

/** The Open entries, in order: Zotero's default place first (locateMenu.js ViewItem; `openReaderInNewWindow`), Split View beside
 *  New Tab. A document another application opens (`fileHandler.<type>`) has the one entry, with no place. */
export function wvRowOpenOrder(o: { external: boolean; windowFirst: boolean; split: boolean }): WvRowOpen[] {
    if (o.external) return ["external"];
    const tabs: WvRowOpen[] = o.split ? ["tab", "split"] : ["tab"];
    return o.windowFirst ? ["window", ...tabs] : [...tabs, "window"];
}

interface Node { localName: string; remove(): void }
/** The separators of `pop` that come first, last or right after another one taken out: each part of the menu puts its own
 *  before it, whether the part before it had an entry or not. */
export function wvRowMenuTidy(pop: { children: ArrayLike<Node> }): void {
    let sep: Node | null = null, any = false;
    for (const el of Array.from(pop.children)) {
        if (el.localName !== "menuseparator") { any = true; sep = null; continue; }
        if (!any || sep) el.remove();
        else sep = el;
    }
    if (sep) sep.remove();
}
