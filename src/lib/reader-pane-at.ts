/**
 * The pane of a split reader under a point. The reader's context menu gives a click in the reader's own coordinates,
 * the ones its panes' iframes are placed in; whoever turns that point into a place in the document has to measure it in
 * the pane that was clicked, or it names another place (G-20261222-3: "Copy Link to This Position" from the second pane).
 */
export interface WvRdPane { _iframe?: Element | null }

/** Whether the point (reader coordinates) is over the pane `v`; false for a pane that is not there or has no frame. */
export function wvInPane(v: WvRdPane | null | undefined, x: number, y: number): boolean {
    try {
        const b = v && v._iframe && v._iframe.getBoundingClientRect();
        return !!b && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
    }
    catch (e) { return false; }
}
