// The Weavero mark on a message Weavero adds to one of Zotero's own windows.
//
// MJT 2026-11-28, on the Software Update window's Weavero line: "it will be
// confusing to the user where it is coming from ... a small box with a
// different background color and the Weavero icon". So every Weavero message
// inside a Zotero window -- the update window's lines, the toasts -- is ONE
// box: Weavero's icon, the bold label "Weavero", then the text, on a tint of
// Weavero's blue with a 3-px bar at its start (work/wvmark-plan-2026-11-28.md).
// Nothing else styles a Weavero message: a caller builds the box here and puts
// its own text in it.
//
// Colours: light #253c97 (Weavero's blue) on a 10 % tint of it; dark a lighter
// blue of the same hue, #8ea2f2 (#253c97 is near invisible on #1e1e1e), label
// #a9b8f6, on a 16 % tint; the WARNING variant keeps the icon and the label
// and takes an amber bar and tint (#a35f00 light, #e0a030 dark). WCAG ratios,
// computed with Zotero's tokens (2026-11-28; the commit lists them all): text
// on the tint 10.3-13.3:1, the secondary line 4.5-5.0:1, the label 6.4-8.2:1,
// the bar on the window 4.4-9.7:1 -- AA (4.5 for text, 3 for a UI part). The
// tint is mixed with Zotero's own window background token
// (`--material-background`, scss/themes), with a plain colour first for an
// engine without color-mix.
// The theme is read as Zotero's own tokens read it, through
// prefers-color-scheme. Logical properties throughout: Zotero ships RTL
// locales. Forced colours keep the bar and the label, so nothing is said by
// colour alone.

import { wvStr } from "./l10n";
import { wvInjectStyle, wvRemoveStyle } from "./style";
import { wvHtmlEl, winOf } from "./dom";
import { wvLivePlugin } from "./live";

export type WvNoticeVariant = "info" | "warn";

export const WV_NOTICE_STYLE_ID = "wv-notice-style";

/** Weavero's blue as TEXT, a pair per theme: the label above, and any small blue text or mark on a blue tint
 *  (the feed score's bars and tags, feeds.ts). Zotero's --accent-blue is one colour for both themes: 3.5:1 on
 *  its own light tint, 2.2:1 on the dark one. */
export const WV_BLUE_INK_LIGHT = "#253c97";
export const WV_BLUE_INK_DARK = "#a9b8f6";

/** A box's pending close (wvNoticeCloseAfter): the id of a timer on the box's
 *  own window, so the close cancels it on the clock that set it. Keyed by the
 *  box; nothing here names a window. */
const WV_NOTICE_TIMERS = new WeakMap<any, any>();

/** The notice sheet's text, its icons taken from `root` (the add-on's root
 *  URI, ending in "/"). The PNG pair the column picker's menu mark uses
 *  (pane.ts `_wvEnsureColPickStyles`): icon-light-16.png is the dark artwork
 *  for a light theme, icon-dark-16.png the light artwork for a dark one. */
export function wvNoticeCss(root: string): string {
    const icon = (f: string) => "url('" + root + "icons/" + f + "')";
    return [
        ".wv-notice {",
        "  --wv-notice-accent: #253c97;",
        "  --wv-notice-label: " + WV_BLUE_INK_LIGHT + ";",
        "  --wv-notice-bg: var(--material-background, Canvas);",
        "  display: flex; align-items: flex-start; gap: 6px;",
        "  box-sizing: border-box; min-width: 0;",
        "  margin-block: 8px 0; margin-inline: 0;",
        "  padding-block: 6px; padding-inline: 8px;",
        "  border: none; border-inline-start: 3px solid var(--wv-notice-accent);",
        "  border-radius: 4px;",
        "  background-color: #e9ecf5;",
        "  background-color: color-mix(in srgb, var(--wv-notice-accent) 10%, var(--wv-notice-bg));",
        "  color: var(--fill-primary, CanvasText);",
        "  font: inherit; text-align: start;",
        "  -moz-user-select: text; user-select: text;",
        "}",
        ".wv-notice[hidden] { display: none; }",
        ".wv-notice.wv-notice-warn {",
        "  --wv-notice-accent: #a35f00;",
        "  background-color: #f2e9db;",
        "  background-color: color-mix(in srgb, var(--wv-notice-accent) 14%, var(--wv-notice-bg));",
        "}",
        ".wv-notice-icon {",
        "  flex: none; width: 16px; height: 16px; margin-block-start: 1px;",
        "  background: " + icon("icon-light-16.png") + " center / contain no-repeat;",
        "}",
        ".wv-notice-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }",
        ".wv-notice-label { font-weight: 600; color: var(--wv-notice-label); }",
        ".wv-notice-head { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 6px; min-width: 0; }",
        ".wv-notice-body { min-width: 0; }",
        // A XUL line in the body (the update window's): toolkit's global.css
        // gives label / description margins of their own, which would set the
        // text off the label's start.
        ".wv-notice-body > :is(label, description) { margin: 0; color: inherit; font: inherit; }",
        ".wv-notice .wv-notice-body > * + * { margin-block-start: 3px; }",
        ".wv-notice .wv-notice-secondary { color: var(--fill-secondary, GrayText); }",
        // A toast: the same box, floating at the window's bottom end.
        ".wv-notice.wv-notice-toast {",
        "  position: fixed; inset-block-end: 14px; inset-inline-end: 14px; z-index: 2147483647;",
        "  max-width: 420px; margin: 0;",
        "  padding-block: 9px; padding-inline: 10px 12px; border-radius: 7px;",
        "  box-shadow: 0 4px 18px rgba(0, 0, 0, .35);",
        "  font: message-box; font-size: 13px; line-height: 1.45;",
        "}",
        ".wv-notice-toast.wv-notice-dismiss { cursor: pointer; }",
        ".wv-notice-title { font-weight: 600; }",
        ".wv-notice .wv-notice-body > .wv-notice-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-block-start: 9px; }",
        ".wv-notice-actions > button {",
        "  padding-block: 4px; padding-inline: 9px; border-radius: 4px; cursor: pointer;",
        "  border: 1px solid var(--wv-notice-accent);",
        "  background: var(--wv-notice-bg); color: inherit;",
        "  font: inherit; font-size: 12px; line-height: 1.3;",
        "}",
        "@media (prefers-color-scheme: dark) {",
        "  .wv-notice {",
        "    --wv-notice-accent: #8ea2f2;",
        "    --wv-notice-label: " + WV_BLUE_INK_DARK + ";",
        "    background-color: #303340;",
        "    background-color: color-mix(in srgb, var(--wv-notice-accent) 16%, var(--wv-notice-bg));",
        "  }",
        "  .wv-notice.wv-notice-warn {",
        "    --wv-notice-accent: #e0a030;",
        "    background-color: #3d3321;",
        "    background-color: color-mix(in srgb, var(--wv-notice-accent) 16%, var(--wv-notice-bg));",
        "  }",
        "  .wv-notice-icon { background-image: " + icon("icon-dark-16.png") + "; }",
        "  .wv-notice.wv-notice-toast { box-shadow: 0 4px 18px rgba(0, 0, 0, .6); }",
        "}",
        "@media (forced-colors: active) {",
        "  .wv-notice, .wv-notice.wv-notice-warn {",
        "    border-inline-start: 3px solid CanvasText;",
        "    background-color: Canvas; color: CanvasText;",
        "  }",
        "  .wv-notice .wv-notice-label, .wv-notice .wv-notice-secondary { color: CanvasText; }",
        "  .wv-notice.wv-notice-toast { border: 1px solid CanvasText; border-inline-start-width: 3px; }",
        "}",
    ].join("\n");
}

/** The notice sheet in `doc`, written once per document (replaced, never
 *  skipped: lib/style.ts). `root` defaults to the live plugin's. */
export function wvNoticeStyle(doc: any, root?: string): any {
    if (!doc) return null;
    let r = root || "";
    if (!r) {
        try { r = String((wvLivePlugin() || {})._rootURI || ""); }
        catch (e) { r = ""; }
    }
    return wvInjectStyle(doc, WV_NOTICE_STYLE_ID, wvNoticeCss(r));
}

/** Remove the notice sheet from `doc`. */
export function wvNoticeUnstyle(doc: any): void {
    wvRemoveStyle(doc, WV_NOTICE_STYLE_ID);
}

/** A Weavero box in `doc`: `div.wv-notice[role=note]` named "Added by
 *  Weavero", holding the decorative icon, the label "Weavero" and a body
 *  with `parts` (a string becomes a `.wv-notice-line`; a node goes in as it
 *  is). Not attached: the caller places it. Ensures the sheet in `doc`.
 *  opts: variant "info" (default) or "warn"; id; cls (more classes);
 *  root (the add-on's root URI, for the icon). */
export function wvNoticeBox(doc: any, parts?: any, opts?: { variant?: WvNoticeVariant; id?: string; cls?: string; root?: string; head?: Node | null }): any {
    const o = opts || {};
    wvNoticeStyle(doc, o.root);
    const box: any = wvHtmlEl(doc, "div", "wv-notice" + (o.variant === "warn" ? " wv-notice-warn" : "") + (o.cls ? " " + o.cls : ""));
    if (o.id) box.id = o.id;
    box.setAttribute("role", "note");
    box.setAttribute("aria-label", wvStr("weavero-notice-name", null, null));
    const icon = wvHtmlEl(doc, "span", "wv-notice-icon", undefined, box);
    icon.setAttribute("aria-hidden", "true");
    const main = wvHtmlEl(doc, "div", "wv-notice-main", undefined, box);
    // opts.head: a node that goes on the label's own line, after "Weavero" (the update
    // window's "Currently installed:", MJT 2026-12-20 16:39, "Put the Currently installed
    // on the same line as Weavero").
    const headRow = o.head ? wvHtmlEl(doc, "div", "wv-notice-head", undefined, main) : main;
    wvHtmlEl(doc, "strong", "wv-notice-label", wvStr("weavero-notice-label", null, null), headRow);
    if (o.head) headRow.appendChild(o.head);
    const body = wvHtmlEl(doc, "div", "wv-notice-body", undefined, main);
    const list = parts == null ? [] : (Array.isArray(parts) ? parts : [parts]);
    for (const p of list) {
        if (p == null) continue;
        if (typeof p === "string") wvHtmlEl(doc, "div", "wv-notice-line", p, body);
        else body.appendChild(p);
    }
    return box;
}

/** The body of a box `wvNoticeBox` built (where its text goes), or null. */
export function wvNoticeBody(box: any): any {
    try { return (box && box.querySelector(":scope > .wv-notice-main > .wv-notice-body")) || null; }
    catch (e) { return null; }
}

/** Take `box` away: its pending close cancelled, and the sheet with the last
 *  box of its document. */
export function wvNoticeClose(box: any): void {
    if (!box) return;
    try {
        const t = WV_NOTICE_TIMERS.get(box);
        if (t != null) {
            WV_NOTICE_TIMERS.delete(box);
            const w = winOf(box);
            if (w) w.clearTimeout(t);
        }
    }
    catch (e) {}
    let doc: any = null;
    try { doc = box.ownerDocument; } catch (e) {}
    try { box.remove(); } catch (e) {}
    try { if (doc && !doc.querySelector(".wv-notice")) wvNoticeUnstyle(doc); } catch (e) {}
}

/** Close a placed `box` after `ms`, on its own window's clock (a window timer
 *  dies with its window, and so does the box). */
export function wvNoticeCloseAfter(box: any, ms: number): void {
    try {
        const w = winOf(box);
        if (!w || !(ms > 0)) return;
        const prev = WV_NOTICE_TIMERS.get(box);
        if (prev != null) w.clearTimeout(prev);
        WV_NOTICE_TIMERS.set(box, w.setTimeout(() => {
            WV_NOTICE_TIMERS.delete(box);
            wvNoticeClose(box);
        }, ms));
    }
    catch (e) {}
}
