// Is an element's tab, or its pane, the one shown? And told when it is again.
//
// Zotero keeps the pages and panes of the tabs that are not shown laid out, at their size (_contextPane.scss: "Do not use display: none to
// avoid reflowing the layout"), so neither a width nor an observer of sizes or of what is in view tells: the decks do.
//
// Guard: test/connections-section.spec.js "what comes by itself is gathered".

/** The page or pane of a deck that holds `el` and is not the chosen one; null: `el` is shown. In a split view (tab-split.ts) several pages
 *  are shown, and the others have no box. */
export function wvDeckUnseen(el: Element): Element | null {
    for (let p = el, d = el.parentElement; d; p = d, d = d.parentElement) if (d.localName === "deck" && !p.classList.contains("deck-selected") && !d.hasAttribute("wv-tsplit")) return p;
    return null;
}

/** `go`, once, when `el`, not shown now, is shown. The way to give it up. */
export function wvWhenDeckShown(el: Element, go: () => void): () => void {
    const only = { attributes: true, attributeFilter: ["class"] };
    const mo = new (el.ownerDocument.defaultView as Window & typeof globalThis).MutationObserver(() => {
        // Its pane chosen, the page around it can still be another's.
        const still = wvDeckUnseen(el);
        if (still) { mo.observe(still, only); return; }
        mo.disconnect();
        go();
    });
    const now = wvDeckUnseen(el);
    if (now) mo.observe(now, only);
    return () => mo.disconnect();
}
