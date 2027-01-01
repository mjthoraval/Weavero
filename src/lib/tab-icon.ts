// The icon of a tab that holds a page of Weavero's (Researchers, Suggested, Library Overview): a 16-px drawing, its upper
// half in the tab's own ink, its lower half in the theme's amber, as every icon Weavero puts among Zotero's own (MJT
// 2026-12-30 23:30, "Yes" to "may I make the Researchers button and the three tabs half orange?"). One rule for the tab bar,
// the list of the tabs, another window's rows and a split's head, so they follow their tab.
//
// The amber comes through `stroke` (context-stroke): one picture for both themes, and `light-dark()` follows the window.
// In a list's highlighted row, whose ground is the accent, the lower half takes the row's ink too, as the row's other marks do: the
// amber on that blue is 1.12 to 1 in the light theme, 2.64 to 1 in the dark. Zotero's list has that ground while it has the focus.
// Guard: test/tab-icons-half.spec.js.

import { WV_AMBER_THEMED, wvAmberHalfIconUri } from "../modules/constants";

export function wvPageTabIconCSS(type: string, body: (paint: string) => string): string {
    const url = wvAmberHalfIconUri(16, "0 0 16 16", body, "context-fill", "context-stroke").replace(/[()']/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
    return `:is(#tab-bar-container, #zotero-tabs-menu-list, .wv-winscope) .tab-icon.icon-item-type[data-item-type="${type}"], .wv-tsplit-icon[data-item-type="${type}"] {
  background: url("${url}") center / 16px 16px no-repeat !important; -moz-context-properties: fill, stroke; fill: currentColor; stroke: ${WV_AMBER_THEMED}; }
:is(#zotero-tabs-menu-wrapper:focus-within #zotero-tabs-menu-list .row.selected, #wv-wtl-list .row:is(.selected, [data-selected="true"])) .tab-icon.icon-item-type[data-item-type="${type}"] { stroke: currentColor; }`;
}
