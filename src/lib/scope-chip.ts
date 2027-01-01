// A count chip that filters its section (`.wv-scope-count`, its look in constants.ts): References' and Citing Papers' head
// (refs.ts _wvRefsChipsDraw), and the one-section design's four kinds (connections.ts). A click shows that kind alone, a
// click on another adds it, Alt+click hides one, a click brings a hidden one back (lib/tri-state.ts).

import { wvStr } from "./l10n";
import { wvTriLists } from "./tri-state";
import type { WvTriHow } from "./tri-state";

/** `inc` the kinds shown alone (none: all), `exc` the hidden ones. */
export interface WvScopeState { inc: string[]; exc: string[] }

/** The state after a click (`alt`: Alt+click) on the chip of `k`. */
export function wvScopeNext(cur: WvScopeState, k: string, alt: boolean): WvScopeState {
    return wvTriLists(k, cur.inc, cur.exc, alt);
}

/** The state after a click on a tile of a filter popup (lib/filter-tile.ts): as above, but never both at once: a value shown alone lets go of all the
 *  hidden ones, a hidden one of all those shown. As the items filter's (filter.ts _toggleIncludeExclude); `how`: lib/tri-state.ts. */
export function wvTileNext(cur: WvScopeState, k: string, how: WvTriHow): WvScopeState {
    return wvTriLists(k, cur.inc, cur.exc, how, true);
}

/** Does a paper pass the chips? The kinds shown alone are alternatives, a hidden kind is out; "away" (only in another
 *  library) is asked on its own, whatever the kind. */
export function wvScopePass(st: WvScopeState, kind: string, away: boolean): boolean {
    const inc = st.inc.filter((x) => x !== "away");
    if (inc.length && inc.indexOf(kind) < 0) return false;
    if (st.exc.indexOf(kind) >= 0) return false;
    if (st.inc.indexOf("away") >= 0 && !away) return false;
    return !(away && st.exc.indexOf("away") >= 0);
}
export const wvScopeOn = (st: WvScopeState): boolean => st.inc.length + st.exc.length > 0;

/** Makes `c` the chip of `k`: its state shown and said, `name` and what a click does in its tooltip; a press, by mouse or
 *  keyboard, calls `fire`. */
export function wvScopeChip(c: HTMLElement, k: string, st: WvScopeState, name: string, fire: (alt: boolean) => void): void {
    const v = st.inc.indexOf(k) >= 0 ? 1 : st.exc.indexOf(k) >= 0 ? -1 : 0;
    if (v === 1) c.dataset.selected = "true";
    else if (v === -1) c.dataset.excluded = "true";
    c.setAttribute("role", "button");
    c.setAttribute("tabindex", "0");
    c.setAttribute("aria-pressed", v === 1 ? "true" : v === -1 ? "mixed" : "false");
    c.setAttribute("aria-label", name);
    c.title = name + "\n" + wvStr("weavero-scope-toggle-hint", { state: v === 1 ? "only" : v === -1 ? "hidden" : "off" });
    // The press is the chip's: in a head, the section must not fold (collapsibleSection.js).
    c.addEventListener("click", (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); fire(!!e.altKey); });
    c.addEventListener("keydown", (e: KeyboardEvent) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault(); e.stopPropagation();
        fire(!!e.altKey);
    });
}
