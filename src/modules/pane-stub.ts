// Module: the "pane stub" behind a pane toggle that travels (MJT 2026-12-06 ~23:25, option A,
// confirmed 2026-12-15 18:07; work/toggle-mark-proposal-2026-12-06.md).
//
// Two of the four pane toggles go with their pane's own bar and come back on a neighbouring bar
// when the pane collapses: the collections pane's (Weavero's `#wv-tb-toggle-collections-pane`,
// row 1 of the pane, then the start of the items toolbar) and the context pane's (Zotero's: the
// top of the pane's icon column, then the end of the reader toolbar, `.context-pane-toggle`;
// zotero/zotero#3648). MJT: "This is a fondamental behaviour difference, which should be marked
// clearly in the UI" -- "Keep it, mark it". Option A: once parked, the toggle sits in a STUB of
// its pane -- a 37-px cell at the window's edge (Zotero's `$width-sidenav`, the item pane's
// collapsed strip, scss/elements/_itemPane.scss), the bar's full height, in the stub's fill, with
// Zotero's pane divider (`--color-panedivider`, item-pane-sidenav's `border-inline-start`) on its
// inner side. The toggles that stay (the item pane's side navigation, the reader's sidebar
// toggle) and the stacked layouts' toolbar toggles are not touched; the open state neither.
//
// The stub is a background band of the bar, not a box around the button: the button keeps
// Zotero's own hover / pressed backgrounds over it (design §2.9), and no element is added to
// Zotero's toolbars nor to the reader's React toolbar. The button is centred in the band: the
// item pane's side navigation centres its 28-px buttons in 36 px (padding 4px, a 1-px border),
// so the button's centre is 18 px from the window's edge.
//
// The FILL (MJT 2026-12-06: "Light-theme contrast of the stub to be solved in the build and shown
// to MJT"): Zotero's pane material is only 1.06:1 on the toolbar in light. MJT chose 2026-12-15
// 21:39 (q:20261215-2139-3537bc02-3) "V1: hover fill": Zotero's `--fill-quinary` laid over the bar
// -- 1.12:1 light, 1.20:1 dark on the toolbar, the divider still 1.18:1 on it (variants page
// work/mockups/togglestub-fill-2026-12-15). It stays one custom property, `--wv-pane-stub-fill`.

import { wvInjectStyle, wvRemoveStyle } from "../lib/style";

/** The sheet's id, in the main window and in every reader page. */
export const WV_PANE_STUB_STYLE_ID = "wv-pane-stub-style";
/** On the library view's items toolbar (`toolbar.zotero-toolbar-item-tree`) while the collections
 *  pane's toggle is parked there. */
export const WV_PANE_STUB_ATTR = "wv-pane-stub";
/** The stub's width, the side navigation's (`$width-sidenav`, scss/abstracts/_variables.scss). */
export const WV_PANE_STUB_W = 37;
/** The parked button's start from the window's edge: (36 - 28) / 2 = 4, the side navigation's. */
export const WV_PANE_STUB_BTN_INSET = 4;
/** After the stub, the next button keeps Zotero's toolbar rhythm from the divider: 8 px (the
 *  toolbar's own `$toolbar-padding-inline`, scss/components/_toolbar.scss). */
export const WV_PANE_STUB_GAP_AFTER = 8;

/** The stub's fill: Zotero's hover fill (black 5 % light, white 6 % dark), drawn as a background
 *  image over the bar's own background colour, so it is a tint of the bar (MJT 2026-12-15, V1). */
export const WV_PANE_STUB_FILL = "var(--fill-quinary)";
const FILL = WV_PANE_STUB_FILL;

/** The band: the fill up to the divider, the 1-px divider, then nothing. `--wv-pane-stub-w` is
 *  the band's width ON THIS BAR (the library sets it from where its toolbar starts). */
const band = (dir: "to right" | "to left") =>
    `linear-gradient(${dir}, var(--wv-pane-stub-fill) 0 calc(var(--wv-pane-stub-w, ${WV_PANE_STUB_W}px) - 1px), `
    + `var(--color-panedivider) calc(var(--wv-pane-stub-w, ${WV_PANE_STUB_W}px) - 1px) var(--wv-pane-stub-w, ${WV_PANE_STUB_W}px), `
    + `transparent var(--wv-pane-stub-w, ${WV_PANE_STUB_W}px))`;

const LIB_BAR = `:is(#zotero-toolbar-item-tree, .zotero-toolbar-item-tree)[${WV_PANE_STUB_ATTR}]`;

/** Main window: the library's stub at the start of the items toolbar. */
export const WV_PANE_STUB_MAIN_CSS = `
:root { --wv-pane-stub-fill: ${FILL}; }
${LIB_BAR} { background-image: ${band("to right")} !important; background-repeat: no-repeat !important; }
:root:-moz-locale-dir(rtl) ${LIB_BAR} { background-image: ${band("to left")} !important; }
`;

// The reader toolbar draws `.context-pane-toggle` only while the context pane is closed, and in the
// standard layout with `IconSidebar className="standard-view"` (reader src/common/components/
// toolbar.js); the stacked layout's button (IconSidebarBottom) stays on a fixed bar and is left as
// it is. The toolbar's end padding is 4 px (_toolbar.scss `padding-inline: 8px 4px`), so the 28-px
// button's centre is already 18 px from the edge; the 4-px start margin gives the button before it
// (Find, 9-px gap) 8 px from the divider.
const RD_BAR = ".toolbar:has(> .end > .context-pane-toggle > .standard-view)";

/** Every reader page (tabs and Weavero's reader windows): the context pane's stub at the end of
 *  the reader toolbar. */
const WV_PANE_STUB_READER_CSS = `
:root { --wv-pane-stub-fill: ${FILL}; }
${RD_BAR} { background-image: ${band("to left")} !important; background-repeat: no-repeat !important; }
${RD_BAR}:dir(rtl) { background-image: ${band("to right")} !important; }
.toolbar > .end > .context-pane-toggle:has(> .standard-view) { margin-inline-start: 4px; }
`;

/** Put the reader page's sheet in (replaced on every call: a reload brings the new rules). */
export function wvPaneStubReaderEnsure(idoc: Document | null | undefined) {
    if (!idoc) return;
    wvInjectStyle(idoc, WV_PANE_STUB_STYLE_ID, WV_PANE_STUB_READER_CSS);
}

/** Take the reader page's sheet out (disable, reader page teardown). */
export function wvPaneStubReaderRemove(idoc: Document | null | undefined) {
    if (!idoc) return;
    wvRemoveStyle(idoc, WV_PANE_STUB_STYLE_ID);
}
