// The selection of a list's rows, as Zotero's items list keeps it (refmulti140; MJT 2026-12-20
// 21:31, "Allow multi-selection in the References to allow opening multiple at once").
//
// The model is Zotero's own: chrome/content/zotero/components/virtualized-table.jsx (TreeSelection
// and VirtualizedTable._onSelection / _onKeyDown / _handleMouseUp), read 2026-12-20:
//   - a plain click selects the row alone; it becomes the pivot (`anchor` here) and the focused row;
//   - Ctrl+click (Cmd on macOS) toggles the row; it becomes the pivot and the focused row
//     (TreeSelection.toggleSelect: `this.pivot = index`);
//   - Shift+click selects from the pivot to the row, the pivot kept (TreeSelection.shiftSelect,
//     `augment` false: the range replaces the selection); Ctrl+Shift+click adds the range;
//   - Up / Down select the next row alone; Shift+Up / Down extend from the pivot; Ctrl+Up / Down
//     move the focus only ("moveFocused"); Space toggles the focused row; Ctrl+A selects all.
//
// Pure: indices in, a new state out. The rows are the list's drawn rows in order; the caller
// maps them to its own keys.

export interface WvRsState {
    /** The selected rows' indices. */
    sel: Set<number>;
    /** Zotero's "pivot": where a Shift range starts. */
    anchor: number;
    /** The focused row (the keyboard's place). */
    focus: number;
}

export function wvRsEmpty(): WvRsState {
    return { sel: new Set(), anchor: -1, focus: -1 };
}

function range(a: number, b: number): number[] {
    const out: number[] = [];
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.push(i);
    return out;
}

/** A click on row `i` of `n`: `shift` the Shift key, `toggle` Ctrl (Cmd on macOS). */
export function wvRsClick(st: WvRsState, i: number, n: number, shift: boolean, toggle: boolean): WvRsState {
    if (i < 0 || i >= n) return st;
    if (shift) {
        const from = st.anchor >= 0 && st.anchor < n ? st.anchor : i;
        const sel = toggle ? new Set(st.sel) : new Set<number>();
        for (const k of range(from, i)) sel.add(k);
        return { sel, anchor: from, focus: i };
    }
    if (toggle) {
        const sel = new Set(st.sel);
        if (sel.has(i)) sel.delete(i);
        else sel.add(i);
        return { sel, anchor: i, focus: i };
    }
    return { sel: new Set([i]), anchor: i, focus: i };
}

/** A key on a list of `n` rows: "up" / "down" / "space" / "all", with Shift and Ctrl (Cmd).
 *  Null: the key is not the list's (Up from the first row: the caller's own move). */
export function wvRsKey(st: WvRsState, key: "up" | "down" | "space" | "all", n: number, shift: boolean, ctrl: boolean): WvRsState | null {
    if (n <= 0) return null;
    if (key === "all") return { sel: new Set(range(0, n - 1)), anchor: st.anchor, focus: st.focus };
    const at = st.focus >= 0 && st.focus < n ? st.focus : -1;
    if (key === "space") {
        if (at < 0) return null;
        return wvRsClick(st, at, n, false, true);
    }
    const to = at < 0 ? 0 : key === "down" ? at + 1 : at - 1;
    if (to < 0) return null;
    if (to >= n) return st;
    // Ctrl+Shift+arrow extends (virtualized-table: toggleSelection = shift && moveFocused, then shiftSelect).
    if (shift) return wvRsClick(st, to, n, true, ctrl);
    if (ctrl) return { sel: new Set(st.sel), anchor: to, focus: to };
    return wvRsClick(st, to, n, false, false);
}
