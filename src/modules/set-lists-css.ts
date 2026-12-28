// The sheet of the lists of a set of papers (set-lists.ts).

import { WV_AMBER_DARK, WV_AMBER_LIGHT } from "./constants";
import { wvCbHeadIcon } from "./cited-by";
import { WV_LF_BUTTON, WV_LF_ICON } from "./list-filter";
import { wvRefsHeadIcon } from "./refs";
import { WV_SC_CSS } from "./set-connections";
import { slPaneOf, WV_SL_KINDS } from "./set-lists";
import type { WvSlKind } from "./set-lists";

/** Made when it is asked for: set-lists.ts, which names the lists, reads this file too. */
const css = (): string => `
.wv-sl { flex: none; align-self: stretch; box-sizing: border-box; width: 100%; contain: inline-size; padding-inline: 8px; border-top: 1px solid var(--fill-quinary); text-align: start; }
.wv-sl[hidden] { display: none; }
/* Zotero's message in what is left of the pane; while a list is open, at the top, and the pane scrolls. */
#batch-edit-prompt[data-wv-sl] > #batch-edit-prompt-message { margin-top: auto; }
#batch-edit-prompt[data-wv-sl] > .wv-sl { margin-top: auto; }
[data-wv-sl="open"] { overflow-y: auto; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); }
/* Not counted yet, and folded: no room kept for the tiles and the sort. */
.wv-sl > collapsible-section[data-wv-sl-blank]:not([open]) > .head[data-wv-sh] { min-height: 0; }
#batch-edit-prompt[data-wv-sl="open"] > #batch-edit-prompt-message { margin-top: 16px; }
#batch-edit-prompt[data-wv-sl="open"] > .wv-sl { margin-top: 16px; }
item-message-pane[data-wv-sl="open"] > #zotero-item-pane-groupbox { flex: none; padding-block: 16px; }
${WV_SL_KINDS.map((k) => `.wv-sl > collapsible-section[data-pane="${slPaneOf(k)}"] > .head .title::before { content: ""; width: 16px; height: 16px; background: ICON-${k}-light no-repeat center; }
@media (prefers-color-scheme: dark) { .wv-sl > collapsible-section[data-pane="${slPaneOf(k)}"] > .head .title::before { background: ICON-${k}-dark no-repeat center; } }`).join("\n")}
.wv-sl toolbarbutton.${WV_LF_BUTTON} { list-style-image: url("${WV_LF_ICON}"); -moz-context-properties: fill, fill-opacity; fill: currentColor; }
.wv-sl-body { display: flex; flex-direction: column; min-width: 0; }
.wv-sl-body [hidden] { display: none; }
.wv-sl-line { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 8px; padding: 2px 4px; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-sl-said { min-width: 0; overflow-wrap: anywhere; }
.wv-sl-act { border-radius: 3px; text-decoration: underline; cursor: default; }
.wv-sl-act[aria-pressed="true"] { padding-inline: 4px; background: var(--fill-quinary); color: var(--fill-primary, CanvasText); text-decoration: none; }
.wv-sl-act:hover { color: var(--fill-primary, CanvasText); }
.wv-sl-act:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); }
.wv-sl-empty { padding: 2px 4px 4px; color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
.wv-sl-h { padding: 6px 4px 2px; color: var(--fill-secondary, GrayText); font-weight: 600; font-variant-numeric: tabular-nums; }
.wv-refs-sec-row.wv-sl-row { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 4px; row-gap: 1px; align-items: start; }
.wv-sl-row > .wv-sl-n { grid-column: 2; font-size: 0.92em; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-refs-btn.wv-sl-file { width: auto; max-width: 11em; display: inline-flex; align-items: center; gap: 3px; padding-inline: 3px 5px; }
/* Filed: said without the pointer on the row. */
.wv-refs-sec-row.wv-sl-row:not(:hover, :focus-within, [data-wv-refs-sel]) > .wv-refs-sec-btns:has(> .wv-sl-file[data-wv-sl-file="out"]) { display: flex; background: var(--material-sidepane, Canvas); }
.wv-refs-sec-row.wv-sl-row:not(:hover, :focus-within, [data-wv-refs-sel]) > .wv-refs-sec-btns:has(> .wv-sl-file[data-wv-sl-file="out"])::before { display: block; }
.wv-refs-sec-row.wv-sl-row:not(:hover, :focus-within, [data-wv-refs-sel]) > .wv-refs-sec-btns:has(> .wv-sl-file[data-wv-sl-file="out"]) > .wv-refs-btn:not(.wv-sl-file) { display: none; }
.wv-refs-sec-row.wv-sl-row:not(:hover, :focus-within, [data-wv-refs-sel]) > .wv-refs-sec-btns:has(> .wv-sl-file[data-wv-sl-file="out"]) > .wv-refs-btn.wv-sl-file { visibility: inherit; }
.wv-sl-file > svg { flex: none; }
.wv-sl-file > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
` + WV_SC_CSS;

export function wvSlSheet(): string {
    const of = (k: WvSlKind, ink: string, amber: string) => (k === "common" ? wvRefsHeadIcon : wvCbHeadIcon)(ink, amber);
    let out = css();
    for (const k of WV_SL_KINDS) out = out.replace(`ICON-${k}-light`, `url("${of(k, "#5a5a5a", WV_AMBER_LIGHT)}")`).replace(`ICON-${k}-dark`, `url("${of(k, "#c8c8c8", WV_AMBER_DARK)}")`);
    return out;
}

/** Zotero centers what #batch-edit-prompt holds with pack="center", !important in Gecko's xul.css: no rule of ours wins over it,
 *  and a centered column longer than its box starts above its top, where no scroll goes. While the lists are in the box its pack
 *  is "start" (the margins of CSS keep a short content centered); Zotero's own value is put back when they go. */
export function slPack(box: Element, on: boolean) {
    const kept = box.getAttribute("data-wv-sl-pack");
    if (on) {
        const own = box.getAttribute("pack");
        if (kept !== null || own === null) return;
        box.setAttribute("data-wv-sl-pack", own);
        box.setAttribute("pack", "start");
    }
    else if (kept !== null) {
        box.setAttribute("pack", kept);
        box.removeAttribute("data-wv-sl-pack");
    }
}
/** `box` as Zotero made it. */
export function slUnmark(box: Element) {
    slPack(box, false);
    box.removeAttribute("data-wv-sl");
}
