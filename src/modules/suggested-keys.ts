// Module: the keys of the Suggested tab's list, and the map that follows what is chosen in it (suggested-view.ts).

export interface WvSgKeysActs {
    /** The paper of a row; "" when it is none of the list's. */
    key(row: Element): string;
    /** The paper chosen, on the map or in the list. */
    sel(): string;
    pick(key: string, show: boolean): void;
    /** Is the map shown without the list, or was it and the list not drawn since? */
    alone(): boolean;
    /** Not Interested, or taken back. */
    away(key: string): void;
}

/** `one`: the list of the row under the map alone. */
export function wvSgKeys(win: Window, { root, rows, one }: { root: HTMLElement; rows: HTMLElement; one: HTMLElement }, a: WvSgKeysActs): void {
    // A row chosen in whatever way, by a press or by the keys: the map follows.
    new (win as unknown as { MutationObserver: typeof MutationObserver }).MutationObserver(() => {
        const on = Array.from(rows.children).filter((r) => r.hasAttribute("data-wv-refs-sel")), key = on.length === 1 ? a.key(on[0]) : "";
        // None any more (Ctrl or Cmd with a click): its dot goes too. Not where the list has no row of what is chosen: a paper at the edge.
        // Nor with the map alone, where the row under it was pressed.
        if (on.length ? key !== a.sel() : a.sel() && !a.alone() && Array.from(rows.children).some((r) => a.key(r) === a.sel())) a.pick(key, false);
    }).observe(rows, { subtree: true, attributes: true, attributeFilter: ["data-wv-refs-sel"] });
    const away = (e: KeyboardEvent): void => {
        const row = (e.target as Element).closest(".wv-sg-row"), key = row && e.target === row ? a.key(row) : "";
        if (!key || (e.key !== "Delete" && e.key !== "Backspace")) return;
        e.preventDefault();
        a.away(key);
    };
    for (const l of [rows, one]) l.addEventListener("keydown", away);
    // As in the Connections window: what is chosen is let go, but from a field, whose Escape is its own.
    root.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || !a.sel() || e.defaultPrevented || (e.target as Element).closest("input:not([type='range'])")) return;
        e.preventDefault();
        a.pick("", true);
    });
}
