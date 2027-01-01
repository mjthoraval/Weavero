// The pill: the small gray bar in the middle of an edge that folds what is behind it at a click and brings it back at the
// next. One drawing for the Tag Selector's (constants.ts `.wv-ts-handle`; issue #58) and a locked item-pane section's
// (pane-lock.ts; MJT 2026-12-30: "same as the one I did for the tag selector"). The place and the height of the target are
// the caller's: they depend on the room each edge has.

/** The pill's rules on `sel`, its target: a XUL box, or any element that paints ::before. */
export function wvPillCss(sel: string): string[] {
    return [
        sel + " { width: 48px; display: flex; align-items: center; justify-content: center; cursor: pointer; margin: 0; padding: 0; }",
        // The display rule above would outrank the UA's [hidden].
        sel + "[hidden] { display: none; }",
        sel + "::before { content: \"\"; width: 32px; height: 4px; border-radius: 2px; background: var(--fill-tertiary); }",
        sel + ":hover::before { background: var(--fill-secondary); }",
    ];
}
