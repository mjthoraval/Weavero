// Module: bm-layout-v125 -- bookmarks layout "As in v1.2.5" (plan, APPROVED block, MJT 2026-12-05:
// "Keep in the settings option the main release version and the version in the latest beta, so
// that I can compare to them"): the Bookmarks button and its dropdown only. 1.2.5 had no list in
// the pane (no bookmarks-pane.ts), so this layout mounts nothing.

import type { WvBmLayout } from "./bm-layouts";
import { wvRow2SearchCss } from "../lib/row2-search-css";

/** Shown for layout D with its Bookmarks Toolbar hidden (bm-layouts.ts WV_BM_TB_HIDDEN_ATTR): the row's search end
 *  as D's row 2 (MJT 2026-12-07 ~17:4x); the left-hand buttons keep v1.2.5's order. Chosen in Settings: no change. */
const V125_TB_HIDDEN = '#zotero-collections-pane[data-wv-bm-tb-hidden]';

export const bmLayoutV125: WvBmLayout = {
    id: "v125",
    built: true,
    rowsIn: "none",
    dropdownButton: "popup",
    css: wvRow2SearchCss(V125_TB_HIDDEN),
    mount: () => null,
    apply: () => {},
    unmount: () => {},
    toolsBox: () => null,
    row2Box: () => null,
};
