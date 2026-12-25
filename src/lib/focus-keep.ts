// The keyboard through a redraw of one part of the Researchers tab (a card, the side pane): its fields are made anew, and the
// one being typed in would leave the caret nowhere: the next letters are lost, and Ctrl+Z is then Zotero's own Undo, in the
// library. The whole tab's redraw does the same for itself (people.ts _wvPeopleTabRender).

type Field = HTMLElement & { selectionStart?: number | null; selectionEnd?: number | null; setSelectionRange?: (s: number, e: number) => void };

/** Called before `box` is drawn again: notes its focused element, by its `data-wv-pp-focus`, and the caret's place in the
 *  text. The function it returns, called after, gives both to the element of that key -- unless the focus is somewhere
 *  by then. */
export function wvFocusKeep(box: HTMLElement): () => void {
    const doc = box.ownerDocument, ae = doc.activeElement as Field | null;
    // Zotero's editable-text holds its field inside: the key is on the element around.
    const key = ae && box.contains(ae) ? (ae.closest("editable-text[data-wv-pp-focus]") || ae).getAttribute("data-wv-pp-focus") : null;
    if (!ae || !key) return () => {};
    const s = ae.selectionStart, e = ae.selectionEnd, ring = ae.matches(":focus-visible");
    return () => {
        const now = doc.activeElement;
        if (now && now !== doc.body && now !== doc.documentElement) return;
        let el = Array.from(box.querySelectorAll<Field>("[data-wv-pp-focus]")).find((x) => x.getAttribute("data-wv-pp-focus") === key) || null;
        if (el && el.localName === "editable-text") el = el.querySelector<Field>("textarea, input");
        if (!el) return;
        el.focus({ preventScroll: true, focusVisible: ring } as FocusOptions);
        if (typeof s === "number" && typeof e === "number" && typeof el.setSelectionRange === "function") el.setSelectionRange(s, e);
    };
}
