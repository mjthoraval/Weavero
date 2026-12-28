// A text field of the reader's side pane that is being typed in keeps the focus.

/** Whether another text field than `left` is being typed in: one that Escape was pressed in gives the focus to its pane a
 *  moment later, and by then the user may have begun the next name. Zotero's own search box, which takes the focus back as
 *  it closes, does not count. */
export function wvTypesElsewhere(doc: Document, left?: Element): boolean {
    const a = doc.activeElement;
    return !!a && a !== left && a.matches("input, textarea, [contenteditable]:not([contenteditable='false'])") && !a.closest(".search-box");
}
