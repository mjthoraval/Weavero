// The pill of a locked item-pane section (pane-lock.ts): on the section's divider, a click folds the section to its header
// and the next brings it back (MJT 2026-12-30: "Make the pill clickable, so that it can be collapsed quickly, same as the
// one I did for the tag selector"). No state of its own: it turns Zotero's `open`, as the section's twisty does, so the two
// always agree. It stays while the section is folded. A press on it that moves is the divider's drag.
//
// Its target is the room there is between the divider's line and the section's first (locked at the top: last) row: 9 px, the
// 1-px line, the section's 4 px and collapsible-section's 4 px (_collapsibleSection.scss `padding-block`). The Tag Selector's
// is 12 px high; 12 here would lie 3 px over the header, or over the last row of what is above.
//
// Mouse only, as the Tag Selector's: the header and its twisty are the keyboard's and the screen reader's.

import { wvPillCss } from "../lib/pill";
import { wvL10n } from "../lib/l10n";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvSetBoolAttr } from "../lib/dom";
import { wvLivePlugin } from "../lib/live";

const PL_PILL = "wv-panelock-pill";
const PL_PILL_KEY = "paneLock:pill";
/** How far a press on the pill moves before it is a drag (px), as on the researcher page's pill (people.ts). */
export const PL_PILL_SLOP = 4;

/** Zotero's collapsible-section, what the pill reads and turns. */
export type PlSection = Element & { open: boolean; empty: boolean; collapsible: boolean };

/** The sheet's rules; `locked`: a locked section's selector, `top`: what one locked at the top adds to it. */
export function plPillCss(locked: string, top: string): string[] {
    const sel = locked + " > ." + PL_PILL;
    return [
        ...wvPillCss(sel),
        sel + " { position: absolute; inset-inline-start: calc(50% - 24px); height: 9px; z-index: 1; }",
        // From the line's outer edge (the border): the line, 1 px, the pill, 3 px, the header.
        locked + ":not(" + top + ") > ." + PL_PILL + " { top: -1px; align-items: flex-start; }",
        locked + top + " > ." + PL_PILL + " { bottom: -1px; align-items: flex-end; }",
        sel + "::before { margin-block: 2px; }",
    ];
}

/** `el` is a locked section's pill. */
export function plIsPill(el: EventTarget | null): boolean {
    return !!el && !!(el as Element).classList && (el as Element).classList.contains(PL_PILL);
}

/** Locked section `p`'s pill, made if it has none, as its section `sec` is now: none drawn on an empty section (nothing to
 *  fold) nor on one Zotero does not fold. Writes nothing when nothing changed. */
export function plPillEnsure(p: Element, sec: PlSection | null, owned: string, tag: string) {
    let pill = p.querySelector(":scope > ." + PL_PILL);
    if (!pill) {
        pill = p.ownerDocument.createXULElement("box");
        pill.className = PL_PILL;
        pill.setAttribute("data-wv-owned", owned);
        p.appendChild(pill);
    }
    wvSetBoolAttr(pill, "hidden", !sec || sec.empty || !sec.collapsible);
    const tip = sec && sec.open ? "weavero-panelock-pill-collapse" : "weavero-panelock-pill-expand";
    if (pill.getAttribute("data-l10n-id") !== tip) wvL10n(pill, tip);
    wvListen(pill, PL_PILL_KEY, "click", (ev: MouseEvent) => {
        const lp = wvLivePlugin() as { _wvPaneLockPillClick?: (p: Element, ev: MouseEvent) => void } | null;
        if (lp && typeof lp._wvPaneLockPillClick === "function") lp._wvPaneLockPillClick(p, ev);
    }, undefined, tag);
}

export function plPillRemove(p: Element) {
    for (const pill of Array.from(p.querySelectorAll(":scope > ." + PL_PILL))) {
        wvUnlisten(pill, PL_PILL_KEY);
        pill.remove();
    }
}
