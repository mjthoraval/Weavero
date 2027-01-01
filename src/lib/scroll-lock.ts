// The scrollers of a reader's pages held still during a tab drag, and let go after it (modules/reader.ts,
// _wvShowReaderDragOverlays / _wvHideReaderDragOverlays). Guard: test/drag-overlay-locks.spec.js.

/** A scroller held still, and its own `overflow` declarations: name, value, priority. */
export interface WvScrollLock { el: HTMLElement; prev: Array<[string, string, string]> }

/** Hold still every element of `docs` that can scroll.
 *
 *  ALL READS FIRST, WRITES LAST, and only real scroll containers. The old walk wrote `overflow: hidden` on every
 *  element whose scrollHeight beat its clientHeight and read the next element's layout right after: in a snapshot
 *  6,709 of 8,624 elements matched (every inline element does -- its clientHeight is 0), so each tab-drag start
 *  reflowed the document thousands of times, synchronously, and dragend repeated it on the restore. That was "Zotero
 *  froze while reordering pinned tabs" (MJT, three times on 2026-10-15); PDFs match a handful, which is why only
 *  drags with a snapshot or EPUB loaded hung, and why small fixtures never reproduced it. The OS drag-autoscroll only
 *  moves elements that CAN scroll: overflow auto/scroll, or the document's scroller. */
export function wvLockScrollers(docs: Document[]): WvScrollLock[] {
    const locks: WvScrollLock[] = [];
    for (const cd of docs) {
        try {
            const win = cd.defaultView, sized: HTMLElement[] = [];
            for (const el of cd.querySelectorAll<HTMLElement>("*")) {
                const ch = el.clientHeight, cw = el.clientWidth;
                if (!ch && !cw) continue;   // inline / not laid out: never a scroll container
                if (el.scrollHeight > ch + 4 || el.scrollWidth > cw + 4) sized.push(el);
            }
            const roots: Array<Element | null> = [cd.scrollingElement, cd.documentElement, cd.body];
            const scrolls = (v: string) => v === "auto" || v === "scroll";
            const keep = sized.filter((el) => {
                if (roots.includes(el)) return true;
                const cs = win && win.getComputedStyle(el);
                return !!cs && (scrolls(cs.overflowY) || scrolls(cs.overflowX));
            });
            for (const el of keep) {
                if (!el.style) continue;   // an element of no HTML, SVG or MathML kind has none
                locks.push({ el, prev: ["overflow", "overflow-x", "overflow-y"].map((p) => [p, el.style.getPropertyValue(p), el.style.getPropertyPriority(p)]) });
                el.style.overflow = "hidden";
            }
        } catch (e) { Zotero.logError(e as Error); }   // that document only: gone meanwhile
    }
    return locks;
}

/** Give them back what they had. Returns how many. */
export function wvUnlockScrollers(locks: WvScrollLock[]): number {
    let n = 0;
    for (const { el, prev } of locks) {
        try {
            el.style.removeProperty("overflow");
            for (const [p, v, priority] of prev) if (v) el.style.setProperty(p, v, priority);
            n++;
        } catch (e) { Zotero.logError(e as Error); }   // its page is gone
    }
    return n;
}
