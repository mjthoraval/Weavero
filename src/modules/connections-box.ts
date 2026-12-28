// The box beside a dot of the round maps, drawn: what lib/conn-box.ts says, for the Connections, the Suggested and the researchers' map
// alike (connections-round.ts shows and places it). The signs are the Legend's and the list's; the words beside them say the same, so
// neither a color nor a sign is ever alone.

import { wvHtmlEl } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { WV_CONN_KIND_ICONS } from "../lib/conn-kinds";
import { wvBoxParts } from "../lib/conn-box";
import type { WvBox, WvBoxRow } from "../lib/conn-box";
import { WV_CONN_LINES } from "./constants";
import { wvConnArrow } from "./connections-legend";
import { WV_CONN_SIMILAR_CSS, wvConnDiamond } from "./connections-similar";
import { wvRefWhereEl } from "./ref-line";
import { wvRefsMarkColorCSS } from "./refs";

export const WV_CONN_BOX_CSS = `
.wv-conn-tip { position: absolute; z-index: 5; box-sizing: border-box; width: max-content; max-width: 320px; padding: 6px 8px; border-radius: 5px; line-height: 16px; pointer-events: none; background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); box-shadow: 0 0 0 1px var(--fill-quarternary, rgba(128,128,128,0.4)), 0 3px 10px rgba(0,0,0,0.2); }
.wv-conn-tip[hidden] { display: none; }
.wv-conn-tip b { font-weight: 600; color: var(--fill-primary, CanvasText); }
.wv-conn-box-head { display: flex; align-items: flex-start; gap: 6px; }
.wv-conn-box-who { min-width: 0; overflow-wrap: anywhere; }
.wv-conn-box-lib { flex: none; margin-inline-start: auto; padding-inline-start: 10px; font-size: 11px; color: var(--fill-secondary, GrayText); }
.wv-conn-box-dot { flex: none; box-sizing: border-box; width: 9px; height: 9px; margin-top: 3.5px; border-radius: 50%; background: currentColor; }
${wvRefsMarkColorCSS(".wv-conn-box-dot")}
.wv-conn-box-dot[data-wv-refs-kind="web"] { background: none; border: 1.5px solid var(--fill-secondary, GrayText); }
.wv-conn-box-icon { flex: none; width: 16px; height: 16px; }
.wv-conn-box-title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; overflow-wrap: anywhere; }
.wv-conn-box-under { padding-inline-start: 15px; font-size: 11px; color: var(--fill-secondary, GrayText); }
.wv-conn-box-rows { margin-top: 4px; padding-top: 4px; border-top: 1px solid var(--fill-quarternary, rgba(128,128,128,0.3)); color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-conn-box-row { display: grid; grid-template-columns: 24px minmax(0, 1fr); column-gap: 8px; }
.wv-conn-box-rows[data-plain] > .wv-conn-box-row { grid-template-columns: minmax(0, 1fr); }
.wv-conn-box-rows[data-plain] .wv-conn-box-sign { display: none; }
.wv-conn-box-sign { height: 16px; display: flex; align-items: center; justify-content: center; }
.wv-conn-box-sign > svg { flex: none; width: 24px; height: 10px; overflow: visible; fill: none; stroke: currentColor; stroke-width: 1.2; }
.wv-conn-box-sign > svg [data-full] { fill: currentColor; stroke: none; }
.wv-conn-box-sign > .wv-conn-arrow { stroke-width: 1.8; }
.wv-conn-box-sign > .wv-conn-arrow > :is(path, rect) { stroke-dasharray: none; }
${(["references", "citing", "links"] as const).map((k) => `.wv-conn-box-sign > .wv-conn-arrow[data-kind="${k}"] { stroke: ${WV_CONN_LINES[k].color}; stroke-dasharray: ${WV_CONN_LINES[k].dash}; } .wv-conn-box-sign > .wv-conn-arrow[data-kind="${k}"] > :is(path, rect) { fill: ${WV_CONN_LINES[k].color}; }`).join("\n")}
${WV_CONN_SIMILAR_CSS}
.wv-conn-box-sign > .wv-conn-diamond { width: 10px; height: 10px; }
.wv-conn-box-art { width: 16px; height: 16px; background: center / 16px no-repeat; -moz-context-properties: fill; fill: currentColor; }
.wv-conn-box-art[data-art="works"] { background-image: url("${WV_CONN_KIND_ICONS.references}"); }
.wv-conn-box-art[data-art="notes"] { background-image: url("chrome://zotero/skin/16/universal/note.svg"); }
.wv-conn-box-art[data-art="why"] { background-image: url("chrome://zotero/skin/16/universal/info.svg"); }
.wv-conn-box-bar { box-sizing: border-box; width: 24px; height: 6px; border: 1px solid currentColor; border-radius: 3px; overflow: hidden; }
.wv-conn-box-bar > i { display: block; height: 100%; background: currentColor; }
`;

function sign(doc: Document, r: WvBoxRow, into: Element): void {
    const el = wvHtmlEl(doc, "span", "wv-conn-box-sign", undefined, into) as HTMLElement, svg = (): Element => wvSvgEl(doc, "svg", { viewBox: "0 0 24 10" }, el) as Element;
    const dot = (to: Element, cx: number, at: number, full = true): void => { wvSvgEl(doc, "circle", { cx, cy: 5, r: at, ...(full ? { "data-full": "" } : {}) }, to); };
    if (r.sign === "references" || r.sign === "citing" || r.sign === "links") wvConnArrow(doc, r.sign, el);
    else if (r.sign === "similar") wvConnDiamond(doc, el);
    else if (r.sign === "works" || r.sign === "notes" || r.sign === "why") wvHtmlEl(doc, "span", "wv-conn-box-art", undefined, el).setAttribute("data-art", r.sign);
    else if (r.sign === "size") dot(svg(), 12, 5);
    else if (r.sign === "near") (wvHtmlEl(doc, "i", "", undefined, wvHtmlEl(doc, "span", "wv-conn-box-bar", undefined, el)) as HTMLElement).style.width = (100 * (r.share || 0)).toFixed(1) + "%";
    // Two papers, with one between them, or with none.
    else if (r.sign === "through" || r.sign === "together") {
        const s = svg(), ends = r.sign === "through" ? 2 : 2.4;
        for (const d of r.sign === "through" ? ["M4,5H8.8", "M15.2,5H20"] : ["M4,5H20"]) wvSvgEl(doc, "path", { d }, s);
        dot(s, 3, ends); dot(s, 21, ends);
        if (r.sign === "through") dot(s, 12, 3.2, false);
    }
}

/** `box` in `into`, instead of what was there. `said`: all of it in sentences, for a screen reader. */
export function wvConnBoxDraw(into: HTMLElement, box: WvBox, said: string): void {
    const doc = into.ownerDocument, words = (text: string, el: Element): void => { for (const p of wvBoxParts(text)) if (p.strong) wvHtmlEl(doc, "b", "", p.text, el); else el.appendChild(doc.createTextNode(p.text)); };
    into.replaceChildren();
    into.setAttribute("role", "tooltip");
    into.setAttribute("aria-label", said);
    const head = wvHtmlEl(doc, "div", "wv-conn-box-head", undefined, into) as HTMLElement;
    if (box.dot) wvHtmlEl(doc, "span", "wv-conn-box-dot", undefined, head).setAttribute("data-wv-refs-kind", { green: "pdf", blue: "nopdf", ring: "web" }[box.dot]);
    else if (box.icon) wvHtmlEl(doc, "img", "wv-conn-box-icon", undefined, head).setAttribute("src", box.icon);
    if (box.who) wvHtmlEl(doc, "b", "wv-conn-box-who", box.who, head);
    if (box.title) wvHtmlEl(doc, "div", "wv-conn-box-title", box.title, box.who ? into : head);
    // A paper known by its printed line alone: that line is the head, and the color's words are under it.
    if (box.lib) wvHtmlEl(doc, "span", box.who ? "wv-conn-box-lib" : "wv-conn-box-under", box.lib, box.who ? head : wvHtmlEl(doc, "div", "", undefined, into));
    if (box.where && (box.where.pub || box.where.nums)) wvRefWhereEl(box.where, into);
    if (!box.rows.length) return;
    const rows = wvHtmlEl(doc, "div", "wv-conn-box-rows", undefined, into) as HTMLElement;
    if (!box.rows.some((r) => r.sign)) rows.setAttribute("data-plain", "");
    for (const r of box.rows) {
        const el = wvHtmlEl(doc, "div", "wv-conn-box-row", undefined, rows) as HTMLElement;
        el.dataset.sign = r.sign;
        sign(doc, r, el);
        words(r.text, wvHtmlEl(doc, "span", "", undefined, el));
    }
}
