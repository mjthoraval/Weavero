// The icon tile of Weavero's filter popups: a 26-px button that holds one 16-px icon, its name in the tooltip
// (lib/style.ts wvFilterTileRules: its looks and its two states). The items filter's item types (modules/filter.ts), the
// Publications funnel of a researcher's page (modules/people.ts) and Citing My Work's (modules/citing.ts) build theirs
// here (funicon140; MJT 2026-12-22 13:07: "Try making the funnel options with a single icon, as in the library tab, as
// much as possible and usable, to make it more compact").

import { wvHtmlEl } from "./dom";

export interface WvFilterTile {
    /** The icon: an item type's, or drawn by the caller in the button. */
    type?: string;
    draw?: (into: HTMLElement) => void;
    /** The tooltip, and the accessible name. */
    tip: string;
    /** The name, written beside the icon only when the icon alone does not say it (wvTypeIconNamed). */
    name?: string;
    cls?: string;
}

/** The types whose icon does not say which one it is, so the tile keeps the name beside it:
 *  - `document`: Zotero's plain sheet, also its icon for anything without one of its own (_item-tree.scss, "default
 *    icon"), and at 16 px a Journal Article's but for two short lines;
 *  - `manuscript`: a sheet and a pencil, as Preprint, which a publication list has far more often.
 *  Every other pair a publication list can hold differs by its colour or its shape (measured on Zotero's own drawings,
 *  2026-12-22: ~/handover funicon140, REPORT.md). */
const NAMED: ReadonlySet<string> = new Set(["document", "manuscript"]);
export function wvTypeIconNamed(type: string): boolean { return NAMED.has(type); }

/** A tile, in `parent` when given. Its state (`data-selected` / `data-excluded`) and its click are the caller's. */
export function wvFilterIconTile(doc: Document, parent: Element | null, t: WvFilterTile): HTMLButtonElement {
    const b = wvHtmlEl(doc, "button", "wv-filter-opt" + (t.name ? "" : " wv-filter-opt-icon") + (t.cls ? " " + t.cls : ""), undefined, parent || undefined) as HTMLButtonElement;
    b.type = "button";
    b.title = t.tip;
    b.setAttribute("aria-label", t.tip);
    if (t.type) wvHtmlEl(doc, "span", "icon icon-css icon-item-type", undefined, b).setAttribute("data-item-type", t.type);
    else if (t.draw) t.draw(b);
    if (t.name) wvHtmlEl(doc, "span", "wv-filter-opt-label", t.name, b);
    return b;
}

/** The tile of `box` that has the focus, by its `keys` attributes: `box` is about to be drawn again. The function gives
 *  the focus back to the same tile, or to `box` when it is gone (a tile pressed from the keyboard keeps the keyboard). */
export function wvFilterTileFocus(box: HTMLElement, keys: readonly string[]): () => void {
    const ae = box.ownerDocument.activeElement;
    if (!ae || (ae !== box && !box.contains(ae))) return () => {};
    const at = ae === box ? null : keys.map((k) => ae.getAttribute(k));
    return () => {
        const again = at && at[0] != null
            ? Array.from(box.querySelectorAll<HTMLElement>("[" + keys[0] + "]")).find((b) => keys.every((k, i) => b.getAttribute(k) === at[i])) : null;
        try { (again || box).focus({ preventScroll: true }); } catch (e) {}
    };
}
