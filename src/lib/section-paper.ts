/** Which paper the item pane's section that holds `body` shows now, asked by the function given: its id, 0 for none. Zotero has
 *  one element per section and stops no render when another item is selected, so a render that waited asks before and after:
 *  another paper keeps its own list and its section (2026-12-31; refs.ts _wvRefsSecAsyncRender does the same). */
export function wvSectionPaper(body: Element): () => number {
    const el = body.closest("item-pane-custom-section") as (Element & { item?: { id: number } | null }) | null;
    return () => (el && el.item ? el.item.id : 0);
}
