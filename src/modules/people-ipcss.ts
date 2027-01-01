// The look of the item pane that Weavero draws for a paper, wherever it stands (people-iphost.ts): its message, its head and buttons, its sections, its
// side navigation. Where it is in the page, and what is left of it folded, is said by the page: people-ipane.ts and people-ipform.ts for the
// Researchers, libover-ipane.ts for the Library Overview.

import { WV_PP_MARK, wvPpMarkCSS } from "../lib/people-mark";
import { WV_IP_HEAD_CSS } from "./people-iphead";
import { wvRefsAbsCSS, wvRefsBtnCSS } from "./refs";

/** The side pane's material, no box of its own, the line before it Zotero's pane divider. */
export const WV_IP_BASE_CSS = `.wv-pp-ip { align-self: stretch; min-width: 0; min-height: 0; box-sizing: border-box;
  border: none; border-inline-start: var(--material-panedivider, 1px solid rgba(127,127,127,.3)); border-radius: 0;
  background: var(--material-sidepane, var(--material-background, Canvas));
  display: flex; contain: inline-size; }
`;

export const WV_IP_PARTS_CSS = `/* The message with no publication selected ("N publications in this view", "Select a publication...") is drawn as
   Zotero's own "N items in this view" (elements/itemMessagePane.js, a description in the item pane): that description
   takes no rule of its own -- _itemDetails.scss's ".zotero-item-pane-message-box description { color: var(--fill-tertiary) }"
   is a class selector on an element that carries the id, so it never applies --, and inherits the window's :root
   (scss/base/_base.scss: system-ui, 13 px at Font Size 1.00, line-height 1.3333333333) in the window's text colour,
   CanvasText (measured on Z11 and Z10, light and dark: the same as Zotero's; MJT 2026-12-22 07:48, "Use the correct font
   color in the item pane"; test/people-ipane-message.spec.js). The size is the pane's own, which follows Font Size. */
.wv-pp-ip-empty { color: CanvasText; font-family: system-ui, -apple-system, sans-serif; line-height: 1.3333333333; padding: 0 2em; text-align: center; }
.wv-pp-ip-link { color: var(--wv-link-http, LinkText); cursor: pointer; }
.wv-pp-ip-link:hover { text-decoration: underline; }
/* References' button look first: the pane's sizes below win over its 20-px box (same specificity, later). */
${wvRefsBtnCSS(".wv-pp-ip")}
/* The References card's button line (refs.ts CARD_CSS menugroup.wv-refs-btn-row, DEC-55; ppcols140 parts 4-5): 24-px
   buttons (4 px around a 16-px icon), 2 px apart; the library button framed at the start, the open buttons and
   Copy As ▾ (8 px before it) at the end; the card's icons in the button's colour (context-fill), the library's in
   its own. At the pane's floor the line wraps, the library name cut first. */
.wv-pp-ip-btns { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 2px; align-items: center; }
.wv-pp-ip-btns .wv-refs-btn, .wv-pp-ip-cbtns .wv-refs-btn { width: auto; height: auto; min-width: 24px; box-sizing: border-box; padding: 4px; gap: 4px; }
.wv-pp-ip-btns .wv-refs-btn-img, .wv-pp-ip-cbtns .wv-refs-btn-img { display: block; flex: none; width: 16px; height: 16px; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; stroke: currentColor; }
.wv-pp-ip-btns .wv-refs-btn-words { flex: 0 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wv-pp-ip-btns > .wv-pp-ip-libbtn { flex: 0 1 auto; min-width: 0; max-width: 190px; padding: 3px 6px 3px 5px; border: 1px solid var(--fill-quinary, GrayText); border-radius: 5px; color: var(--fill-primary, CanvasText); }
.wv-pp-ip-btns > [data-wv-pp-ip-act="libraries"] { flex: none; padding: 3px 5px 3px 6px; border: 1px solid var(--fill-quinary, GrayText); border-radius: 5px; margin-inline-start: 2px; font-variant-numeric: tabular-nums; }
.wv-pp-ip-btns > .wv-pp-ip-libend { margin-inline-end: auto; }
.wv-pp-ip-btns > [data-wv-pp-ip-act="copy-as"] { margin-inline-start: 8px; }
/* An attachment row's buttons (ppcols140 part 6) at its end, as the References card's rows (refs.ts
   _wvRefsChildRow, MJT 2026-12-03: "The same icon buttons as above appear at the row's end on hover or keyboard
   focus"): shown while the row is under the pointer or holds the focus, their room always kept (visibility); one
   whose document is open already (data-wv-open) stays shown, as the card's. The name gives way before they wrap. */
.wv-pp-ip-child > .wv-pp-ip-ctitle { flex: 1 1 auto; }
.wv-pp-ip-cbtns { flex: none; display: inline-flex; gap: 2px; align-items: center; margin-inline-start: auto; }
.wv-pp-ip-child:not(:hover, :focus-within) > .wv-pp-ip-cbtns > .wv-refs-btn:not([data-wv-open]) { visibility: hidden; }
/* The References rows' drawing rules (refs.ts, the reader rows' and the section's): the icons are outlines in the
   button's colour, their .wv-fill parts filled. Without them the Split View icon drew as a black block (rtab1s2). */
.wv-pp-ip-btns .wv-refs-btn svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1; overflow: visible; }
.wv-pp-ip-btns .wv-refs-btn svg .wv-fill { fill: currentColor; stroke: none; }
.wv-pp-ip-btns .wv-refs-btn > svg.wv-refs-btn-chev { flex: none; width: 8px; height: 8px; fill: currentColor; stroke: none; }
.wv-pp-ip-child { display: flex; align-items: center; gap: 4px; padding: 2px 4px; border-radius: 5px; min-width: 0; cursor: default; }
.wv-pp-ip-child:hover { background: var(--fill-quinary, rgba(127,127,127,.12)); }
/* Its file gone (refsMarkMissing): greyed as the card's greyed entries; the click opens nothing. */
.wv-pp-ip-child[aria-disabled="true"] { color: var(--fill-tertiary, GrayText); }
.wv-pp-ip-child[aria-disabled="true"]:hover { background: transparent; }
.wv-pp-ip-child > .icon { flex: none; width: 16px; height: 16px; }
.wv-pp-ip-child > .wv-pp-ip-ctitle { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pp-ip-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.wv-pp-ip-chip { padding: 0 7px; border-radius: 10px; font-size: 0.92em; background: var(--fill-quinary, rgba(127,127,127,.15)); max-width: 100%;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; box-sizing: border-box; }
.wv-pp-ip-chip[data-wv-pp-ip-chip="tag"]::before { content: "#"; color: var(--fill-secondary, GrayText); margin-inline-end: 1px; }
.wv-pp-ip-abs-src { font-size: 0.85em; color: var(--fill-secondary, GrayText); margin-top: 2px; }
.wv-pp-ip-open { align-self: flex-start; font: inherit; font-size: 0.92em; padding: 1px 9px; margin: 0; }
`;

/** The pane as a feed item's: the values of item-pane-header, .zotero-view-item, item-pane-sidenav and info-box
 *  (scss/elements/), whose rules are written on Zotero's own element names. */
export const WV_IP_FORM_CSS = `.wv-pp-ip { padding: 0; gap: 0; overflow: hidden; flex-direction: row; container: wvip / inline-size; }
.wv-pp-ip:is([data-wv-pp-ip="none"], [data-wv-pp-ip="multi"]) > .wv-pp-ip-main { justify-content: center; }
.wv-pp-ip-main { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.wv-pp-ip-head { flex: none; display: flex; flex-direction: column; padding: 8px; border-bottom: 1px solid var(--fill-quinary); line-height: 1.3333; }
.wv-pp-ip-aumore { cursor: pointer; }
.wv-pp-ip-aumore:hover { text-decoration: underline; }
/* An author who has a page: the library's mark (lib/people-mark.ts), 4 px before the name, at the end of the labels'
   column and out of the text, so that the names stay under one another and a label is where it is on every other row; the
   first author's label ends before the mark. */
${wvPpMarkCSS(".wv-pp-ip-val ." + WV_PP_MARK)}
.wv-pp-ip-val > div:has(> .${WV_PP_MARK}) { position: relative; }
.wv-pp-ip-val .${WV_PP_MARK} { position: absolute; inset-inline-end: calc(100% + 4px); top: calc((1lh - 18px) / 2); user-select: none; }
.wv-pp-ip-row:has(> .wv-pp-ip-val > div:first-child > .${WV_PP_MARK}) > .wv-pp-ip-lab { padding-inline-end: 18px; }
.wv-pp-ip-au[data-wv-self] { font-weight: 600; }
/* What the head says, whole, as in Zotero's item pane header (scss/elements/_itemPaneHeader.scss): no room kept for what a
   paper does not have, nothing cut; past a quarter of the pane's height (_wvPpIfFit) it scrolls. Zotero's buttons scroll
   with it, ours stay. */
.wv-pp-ip-words { min-height: 0; max-height: var(--wv-ip-words, none); overflow: hidden auto; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); }
${WV_IP_HEAD_CSS}
.wv-pp-ip-main[data-wv-low] { flex-direction: row; }
.wv-pp-ip-main[data-wv-low] > .wv-pp-ip-head { flex: 0 0 42%; box-sizing: border-box; min-width: 0; border-bottom: 0; border-inline-end: 1px solid var(--fill-quinary); }
.wv-pp-ip-main[data-wv-low] > .wv-pp-ip-body { min-width: 0; }
/* The least pane, under a table in a low window (_wvPpIfFit): the buttons whole, and more of what is over them. */
.wv-pp-ip-main[data-wv-least] > .wv-pp-ip-head { padding-block: 4px; }
.wv-pp-ip-main[data-wv-least] > .wv-pp-ip-head > .wv-pp-ip-acts { margin-top: 4px; }
.wv-pp-ip-acts { display: flex; gap: 8px; margin-top: 8px; }
.wv-pp-ip-acts > button { flex: 1 1 0; min-width: 0; margin: 0; height: 26px; padding: 0 8px; font: inherit; color: var(--fill-primary); -moz-context-properties: fill, fill-opacity; }
.wv-pp-ip-acts > button:not(.split-menu-button) { display: flex; align-items: center; justify-content: center; }
.wv-pp-ip-btxt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pp-ip-acts > button > img { display: none; flex: none; width: 16px; height: 16px; -moz-context-properties: fill, fill-opacity; fill: currentColor; }
/* Equal while their words fit; then each as wide as its words need; then short words, and the way to open the paper by its
   icon alone: no word is ever cut before that (_wvPpIfBtnFit). */
.wv-pp-ip-acts:is([data-wv-fit="words"], [data-wv-fit="icon"]) > button { flex: 1 1 auto; }
.wv-pp-ip-acts:is([data-wv-fit="words"], [data-wv-fit="icon"]) > .split-menu-button > [anonid="button-image-and-text-box"] { width: auto; min-width: 0; }
.wv-pp-ip-acts[data-wv-fit="icon"] > button:not(.split-menu-button) { flex: 0 0 34px; }
.wv-pp-ip-acts[data-wv-fit="icon"] > button:not(.split-menu-button) > img { display: block; }
.wv-pp-ip-acts[data-wv-fit="icon"] > button:is([data-wv-pp-ip-act="web"], [data-wv-pp-ip-act="online"], [data-wv-pp-ip-act="open"]) .wv-pp-ip-btxt { display: none; }
.wv-pp-ip-acts[data-wv-fit="icon"] > .split-menu-button[data-wv-pp-ip-act="open"] { flex: 0 0 auto; }
/* Zotero's 4 px after a split button's icon separate it from the words: with none, they put the icon 2 px off. */
.wv-pp-ip-acts[data-wv-fit="icon"] > .split-menu-button[data-wv-pp-ip-act="open"] [anonid="button-image"] { margin-inline-end: 0; }
.wv-pp-ip-acts > button[aria-disabled="true"] { opacity: .5; }
.wv-pp-ip-acts > .split-menu-button { --split-button-icon-color: var(--accent-blue); }
.wv-pp-ip-body { flex: 1 1 0; min-height: 0; overflow: hidden auto; padding: 0 8px 8px; display: flex; flex-direction: column; gap: 1px; }
.wv-pp-ip-body > collapsible-section { flex: none; min-width: 0; }
.wv-pp-ip-body > collapsible-section > .head, .wv-pp-ip-body > collapsible-section > .head > .title { min-width: 0; overflow: hidden; }
.wv-pp-ip-body > collapsible-section[data-wv-ip-icon] > .head .title::before { content: ""; width: 16px; height: 16px; background: var(--wv-ip-icon) center / 16px no-repeat; }
@media (prefers-color-scheme: dark) { .wv-pp-ip-body > collapsible-section[data-wv-ip-icon] > .head .title::before { background-image: var(--wv-ip-icon-dark); } }
.wv-pp-ip-sec { min-width: 0; contain: inline-size; }
.wv-pp-ip-nav { flex: none; box-sizing: border-box; width: 37px; border-inline-start: var(--material-panedivider); padding: 6px 4px 0; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.wv-pp-ip-nav > .wv-pp-ip-navline { flex: none; width: 20px; border-bottom: 1px solid var(--fill-quinary); }
.wv-pp-ip-navb { width: 28px; height: 28px; margin: 0; padding: 4px; box-sizing: border-box; border: 0; border-radius: 5px; background: transparent center / 20px no-repeat; appearance: none;
  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; background-image: var(--wv-ip-nav); fill: var(--wv-ip-color, var(--fill-secondary)); stroke: var(--wv-ip-color, var(--fill-secondary)); }
@media (prefers-color-scheme: dark) { .wv-pp-ip-navb[data-wv-ip-icon] { background-image: var(--wv-ip-nav-dark); } }
.wv-pp-ip-navb[disabled] { opacity: .6; pointer-events: none; }
.wv-pp-ip-navb[hidden] { display: none; }
.wv-pp-ip-navb[data-wv-pp-ip-act="toggle-pane"] { --wv-ip-nav: url("chrome://zotero/skin/20/universal/sidebar.svg"); }
.wv-pp-ip-navb[data-wv-pp-ip-act="toggle-pane"]:-moz-locale-dir(ltr) { transform: scaleX(-1); }
/* A pinned section, as Zotero marks it. */
.wv-pp-ip-navb[data-wv-pinned] { position: relative; }
.wv-pp-ip-navb[data-wv-pinned]::after { content: ""; position: absolute; top: 1px; inset-inline-end: 1px; width: 12px; height: 12px; border-radius: 50%; background: var(--accent-blue) url("chrome://zotero/skin/8/universal/pin.svg") center / 8px no-repeat; -moz-context-properties: fill; fill: #fff; }
.wv-pp-ip-navb:hover { background-color: var(--fill-quinary); }
.wv-pp-ip-navb:active { background-color: var(--fill-quarternary); }
:is(.wv-pp-ip-navb, .wv-pp-ip-val .${WV_PP_MARK}, .wv-pp-ip-aumore, .wv-pp-ip-sec .wv-refs-card-more):focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -1px; border-radius: 3px; }
/* The abstract: the card's rule (refs.ts), and whole in the pane, whose sections scroll. */
${wvRefsAbsCSS(".wv-pp-ip-sec")}
.wv-pp-ip-sec .wv-pp-ip-abstext[data-wv-whole] { display: block; -webkit-line-clamp: none; }
.wv-pp-ip-abstext { line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; user-select: text; cursor: text; }
/* info-box's rows. */
.wv-pp-ip-meta { display: grid; grid-template-columns: minmax(0, max-content) minmax(0, 1fr); column-gap: 8px; row-gap: 2px; line-height: 1.3333; }
.wv-pp-ip-row { display: contents; }
.wv-pp-ip-row > .wv-pp-ip-lab { color: var(--fill-secondary); text-align: end; padding-block: 2px; overflow-wrap: anywhere; max-width: 9em; }
.wv-pp-ip-row > .wv-pp-ip-val { padding-block: 2px; min-width: 0; overflow-wrap: anywhere; user-select: text; cursor: text; }
/* Very large text in a narrow pane: a field's name over its value. */
@container wvip (max-width: 14em) { .wv-pp-ip-meta { grid-template-columns: minmax(0, 1fr); } .wv-pp-ip-row > .wv-pp-ip-lab { text-align: start; max-width: none; padding-bottom: 0; }
  /* No column before the names: they all leave the marks their room. */
  .wv-pp-ip-row:has(.${WV_PP_MARK}) > .wv-pp-ip-lab { padding-inline-end: 0; }
  .wv-pp-ip-val:has(.${WV_PP_MARK}) > div { padding-inline-start: 22px; }
  .wv-pp-ip-val .${WV_PP_MARK} { inset-inline: 0 auto; } }
.wv-pp-ip-row[data-wv-wide] > .wv-pp-ip-val { grid-column: 1 / -1; color: var(--fill-secondary); }
.wv-pp-ip-val > div { width: fit-content; max-width: 100%; }
.wv-pp-ip-sec .wv-refs-card-ga img { max-width: 100%; }
`;

/** All of it, for a page that has only the pane. */
export const WV_IP_CSS = WV_IP_BASE_CSS + WV_IP_PARTS_CSS + WV_IP_FORM_CSS;
