// The icon of what the Suggested tab is based on, on its Based On button and in the middle of its map: a circle there reads as a
// paper (MJT 2026-12-27, "A circle is confusing, suggesting that it is a paper"). Zotero's own artwork, the colored one of its left
// pane where it has one; a researcher's is Weavero's, Zotero has none.

import type { WvSgBase } from "../modules/suggested-base";
import { WV_PP_ICON_SOLID } from "./people-mark";
import { wvTargetIconUrl } from "./target-icons";
import type { WvTargetKind } from "./target-icons";

const SKIN = "chrome://zotero/skin/";
/** [light, dark], or the one drawn in the color given. */
const ICONS: Record<WvTargetKind | "search" | "tag" | "recent" | "note" | "person" | "papers", [string, string] | { url: string; fill: string }> = {
    "library": [wvTargetIconUrl("library", false), wvTargetIconUrl("library", true)],
    "library-group": [wvTargetIconUrl("library-group", false), wvTargetIconUrl("library-group", true)],
    "collection": [wvTargetIconUrl("collection", false), wvTargetIconUrl("collection", true)],
    "search": [SKIN + "collection-tree/16/light/search.svg", SKIN + "collection-tree/16/dark/search.svg"],
    "note": [SKIN + "item-type/16/light/note.svg", SKIN + "item-type/16/dark/note.svg"],
    "tag": { url: SKIN + "16/universal/tag.svg", fill: "currentColor" },
    "recent": { url: SKIN + "collection-tree/16/universal/recent.svg", fill: "currentColor" },
    // Two sheets; those of the left pane's Duplicate Items are yellow.
    "papers": { url: SKIN + "16/universal/duplicate.svg", fill: "currentColor" },
    "person": { url: WV_PP_ICON_SOLID, fill: "var(--accent-blue, #1a73e8)" },
};
export type WvSgIcon = keyof typeof ICONS;
export const WV_SG_ICONS = Object.keys(ICONS) as WvSgIcon[];

/** The icon of `b`; "" for ONE paper, which is a dot as any paper on the map. `libOf`: what library `lib` is. */
export function wvSgIconOf(b: WvSgBase, libOf: (lib: number) => WvTargetKind | ""): WvSgIcon | "" {
    if (b.kind === "items") return (b.keys || []).length === 1 ? "" : "papers";
    return b.kind === "library" ? libOf(b.lib) || "library" : b.kind === "collections" ? "collection" : b.kind;
}

/** The icons on the elements `sel` finds, by their `data-kind`. */
export const wvSgIconsCSS = (sel: string): string => WV_SG_ICONS.map((k) => {
    const x = ICONS[k], at = `${sel}[data-kind="${k}"]`;
    return Array.isArray(x) ? `${at} { background-image: url("${x[0]}"); }\n@media (prefers-color-scheme: dark) { ${at} { background-image: url("${x[1]}"); } }`
        : `${at} { background-image: url("${x.url}"); -moz-context-properties: fill; fill: ${x.fill}; }`;
}).join("\n");

// ---- the tab's own icon --------------------------------------------------------------------

/** Papers of yours, and the one they lead to: 16 px. */
export function wvSgIconBody(paint: string): string {
    const g = ' stroke="' + paint + '" stroke-width="1" fill="none"';
    return '<path d="M4,3L10.500,3.500M3.500,4.500L8.500,9M3.500,12.500L8,11.500"' + g + "/>"
        + [[2.5, 2.5], [2.5, 13], [12.5, 3.5]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="1.500" fill="' + paint + '"/>').join("") + '<circle cx="11" cy="11" r="3"' + g + "/>";
}
/** The same for a 20-px toolbar: the ring and one of the papers below the middle, where Weavero's icons turn amber. */
export function wvSgIconBody20(paint: string): string {
    const g = ' stroke="' + paint + '" stroke-width="1" fill="none"';
    return '<path d="M5.500,3.700L13,4.500M5,5L11.500,11.500M5.500,15.500L10.500,14.500"' + g + "/>"
        + [[3.5, 3.5], [3.5, 16], [15, 4.5]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="2" fill="' + paint + '"/>').join("") + '<circle cx="14" cy="14" r="3.500"' + g + "/>";
}
