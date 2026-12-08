// Weavero's funnel as an HTML button (the bookmarks tools of the library window's left pane,
// bookmarks.ts; next, the left pane's tabs toolbar): the parts and the box, in one place.
//
// One funnel box in the left pane (MJT 2026-12-01, "One magnifier, funnel in the field"; design
// rule 3.1): 28 x 28 = 2 + 16 + 8 + 2 -- Zotero's 16-px filter.svg with the amber stem at its
// native 16 px, Zotero's 8-px chevron-6.svg right beside it, the lit dot on the icon's top
// corner. The collections funnel (coll-funnel.ts CF_CSS, a XUL toolbarbutton) has the same box
// and the same dot place; its stem is an overlay (constants.ts wvFunnelStemEl), since a chrome
// image can read light-dark() and a data URI cannot.
//
// Not a builder for every funnel of Weavero: the items toolbar's, the reader's and the tabs
// menu's keep their own drawing (their sizes are another change).
//
// What a list with a search field and a funnel shows (the contract both lists of the left pane
// follow, and the tabs toolbar will): three states -- field open, filter on, popup open -- and
// ONE rule, "a lit funnel is never hidden". Field open: the funnel ends the field's line. Field
// closed and the filter on (or its popup open): the funnel, with its dot, right before the
// magnifier. Field closed and the filter off: the magnifier alone. The magnifier ends the row
// and never moves.

import { WV_FUNNEL_DATA_URI } from "../modules/constants";
import { wvHtmlEl } from "./dom";

/** Zotero's 8-px menu arrow: the drawing of its toolbar dropmarker and of the Tag Selector's
 *  button (scss/components/_toolbarbutton.scss, _icons.scss). */
export const WV_FUNNEL_ARROW_URL = "chrome://zotero/skin/8/universal/chevron-6.svg";

export interface WvFunnelParts {
    /** Zotero's funnel with the amber stem, 16 px (WV_FUNNEL_DATA_URI: it carries its size). */
    icon: HTMLImageElement;
    /** The 8-px arrow that says "opens a menu". */
    arrow: HTMLImageElement;
}

/** The two pictures of an HTML funnel button, in the order they go into it. Their sizes and
 *  places come from `wvFunnelBoxCss`; the width and height attributes hold them until a sheet
 *  is there. */
export function wvFunnelHtmlParts(doc: Document): WvFunnelParts {
    const icon = wvHtmlEl(doc, "img", "wv-funnel-icon") as HTMLImageElement;
    icon.setAttribute("src", WV_FUNNEL_DATA_URI);
    icon.setAttribute("width", "16");
    icon.setAttribute("height", "16");
    icon.setAttribute("alt", "");
    const arrow = wvHtmlEl(doc, "img", "wv-funnel-arrow") as HTMLImageElement;
    arrow.setAttribute("src", WV_FUNNEL_ARROW_URL);
    arrow.setAttribute("width", "8");
    arrow.setAttribute("height", "8");
    arrow.setAttribute("alt", "");
    return { icon, arrow };
}

/** The box rules of an HTML funnel button matched by `sel`, lit while it also matches `lit`
 *  (a class suffix: ".wv-x-active").
 *  - `sel` must out-rank the host's own button and image rules (the bookmarks tools size every
 *    tool image at 20 px: pass the doubled class), since the box and the picture sizes are
 *    what is unified.
 *  - The look of the button at rest and hovered (no border, 5-px corners, Zotero's
 *    toolbar-button hover fill) is given at zero specificity (`:where`): a host that already
 *    has its own rules for them keeps them.
 *  - The PRESSED fill is given at `sel`'s own specificity: Zotero's toolbarbutton darkens
 *    under a press (`:active`, --fill-quarternary: _toolbarbutton.scss), a pressed button is
 *    hovered too, and at zero specificity the rule lost to the host's hover rule (the
 *    bookmarks tools' `.wv-bm-iconbtn:hover`), so the pressed funnel kept the hover fill
 *    while the collections funnel darkened (review 2026-12-02). It is the fill a host shows
 *    while the funnel's popup is open (`.wv-active` on the bookmarks tools), so the two never
 *    disagree.
 *  - The host gives the pictures their fill (they read it through context-fill), and decides
 *    whether a hover changes it: the bookmarks tools brighten every tool's picture on hover,
 *    the funnel's with its row; Zotero's toolbarbutton, and so the collections funnel,
 *    changes the background only. A difference between the two funnels, kept so that the
 *    five tools of one row answer a hover alike; to unify with the bookmarks tools' hover.
 *  2 + 16 + 8 + 2 = 28; the dot at top 5 / inline-start 14: the icon is at 2..18 x 6..22, so
 *  the dot covers its top corner (icon right - 4, icon top - 1), as on the collections and the
 *  items funnels. */
export function wvFunnelBoxCss(sel: string, lit: string): string {
    // PROVISIONAL (open point 2 of the bookmarks-tabs plan's "Open since 2 Dec" list, MJT has
    // not answered): the 28-px box for both lists' funnels, not the Tag Selector's 36 x 24.
    return [
        ":where(" + sel + "){border:none;border-radius:5px;background:none;}",
        ":where(" + sel + "):hover{background:var(--fill-quinary);}",
        sel + ":active{background:var(--fill-quarternary);}",
        sel + "{position:relative;box-sizing:border-box;flex:none;display:flex;align-items:center;justify-content:flex-start;gap:0;"
            + "width:28px;min-width:28px;height:28px;padding:0 2px;}",
        sel + ">img{-moz-context-properties:fill,fill-opacity,stroke,stroke-opacity;}",
        sel + ">img.wv-funnel-icon{flex:none;width:16px;height:16px;margin:0;}",
        sel + ">img.wv-funnel-arrow{flex:none;width:8px;height:8px;margin:0;}",
        sel + lit + "::after{content:'';position:absolute;top:5px;inset-inline-start:14px;width:6px;height:6px;border-radius:50%;"
            + "background:var(--color-accent);pointer-events:none;}",
    ].join("\n");
}
