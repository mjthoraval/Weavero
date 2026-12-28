// Module: the look of the round map (connections-round.ts, WvConnMap), for the windows and panes that show one.

import { WV_CP_ROW_LINE } from "../lib/conn-places";
import { WV_CONN_LINES } from "./constants";
import { wvRefsMarkColorCSS } from "./refs";
import { WV_CONN_BOX_CSS } from "./connections-box";
import { WV_CONN_ZOOM_CSS } from "./connections-zoom";

/** The icon in the center; a name's letters; how wide a group's words written whole may be: the map measures with all three. */
export const MID_PX = 32, NAME_PX = 11, WIDE_PX = 280;
const WORD_PX = 13;

const LINE = (k: keyof typeof WV_CONN_LINES): string => `stroke: ${WV_CONN_LINES[k].color}; stroke-dasharray: ${WV_CONN_LINES[k].dash};`;
export const WV_CONN_ROUND_CSS = `
.wv-conn-map { position: relative; flex: 1 1 0; min-width: 0; min-height: 0; overflow: hidden; background: var(--material-background, Canvas); }
/* What can be pressed shows it, over the hand that says that the map moves (connections-zoom.ts), but not during a move. */
.wv-conn-map[data-answers]:not([data-dragged]) { cursor: pointer; }
/* A name starts where the map placed it, in a window from right to left too. */
.wv-conn-map > svg { position: absolute; inset: 0; width: 100%; height: 100%; direction: ltr; }
.wv-conn-band { fill: var(--fill-quinary, rgba(128,128,128,0.1)); }
/* The papers whose distance is not known: a band of its own, between two edges. */
.wv-conn-apart { fill: var(--fill-quinary, rgba(128,128,128,0.1)); stroke: var(--fill-quarternary, rgba(128,128,128,0.35)); stroke-width: 1; }
.wv-conn-word[data-apart] { max-width: 260px; line-height: 18px; color: var(--fill-secondary, GrayText); -webkit-text-stroke-width: 3px; }
.wv-conn-word[data-apart="lane"] { font-weight: 600; font-size: 11px; }
.wv-conn-decade { stroke: var(--fill-quarternary, rgba(128,128,128,0.35)); stroke-width: 1; }
.wv-conn-nowyear { stroke: var(--fill-primary, CanvasText); stroke-width: 1.5; stroke-dasharray: 4 3; }
.wv-conn-tie { fill: none; stroke-width: 1.1; stroke-opacity: var(--wv-conn-line, 0.62); }
.wv-conn-tie[data-kind="references"] { ${LINE("references")} }
.wv-conn-tie[data-kind="citing"] { ${LINE("citing")} }
.wv-conn-tie[data-kind="links"] { ${LINE("links")} stroke-width: 1.6; stroke-opacity: 1; stroke-linecap: round; }
.wv-conn-head-at { fill-opacity: var(--wv-conn-head, 0.75); }
${(["references", "citing", "links"] as const).map((k) => `.wv-conn-head-at[data-kind="${k}"], .wv-conn-square[data-kind="${k}"] { fill: ${WV_CONN_LINES[k].color}; }`).join("\n")}
.wv-conn-tie[data-pale] { stroke-opacity: calc(var(--wv-conn-line, 0.62) * 0.4); }
.wv-conn-head-at[data-pale] { fill-opacity: calc(var(--wv-conn-head, 0.75) * 0.32); }
.wv-conn-tie[data-now] { stroke-width: 1.7; stroke-opacity: var(--wv-conn-lit, 1); }
.wv-conn-head-at[data-now] { fill-opacity: 1; }
/* Those of the paper one is on, beside the center's: the same colour and pattern, thinner. */
.wv-conn-tie[data-own] { stroke-width: 1.1; }
/* That between the center and the paper one is on: the center's, and the thickest. */
.wv-conn-tie[data-main] { stroke-width: 2.8; stroke-opacity: 1; }
.wv-conn-gap { fill: var(--material-background, Canvas); }
.wv-conn-dots { fill: currentColor; }
.wv-conn-dots[data-wv-refs-kind="web"] { fill: var(--material-background, Canvas); stroke: var(--fill-secondary, GrayText); stroke-width: 1.3; }
.wv-conn-dots[data-wv-refs-kind="web"][data-bold] { stroke: var(--fill-primary, CanvasText); stroke-width: 2; }
.wv-conn-dots[data-pale] { opacity: 0.26; }
.wv-conn-edge { fill: none; stroke: currentColor; stroke-width: 1.2; stroke-dasharray: 2 1.6; }
:is(.wv-conn-edge, .wv-conn-square, .wv-conn-plus)[data-pale] { opacity: 0.26; }
${wvRefsMarkColorCSS(":is(.wv-conn-dots, .wv-conn-edge, .wv-conn-seed)")}
/* A paper in the center has the color of any paper of the library and two rings in the text's: no color of its own to explain. */
.wv-conn-seed { fill: currentColor; stroke: var(--material-background, Canvas); stroke-width: 1.5; }
.wv-conn-seed-ring { fill: none; stroke: var(--fill-primary, CanvasText); stroke-width: 1.6; }
:is(.wv-conn-seed, .wv-conn-seed-ring, .wv-conn-seed-back, .wv-conn-name[data-hub])[data-pale] { opacity: 0.4; }
.wv-conn-seed-back { fill: var(--material-background, Canvas); }
/* A set of papers in the center: twice the size its icon was drawn for, so that its lines stay whole pixels. */
.wv-conn-mid { position: absolute; width: ${MID_PX}px; height: ${MID_PX}px; pointer-events: none; color: var(--fill-primary, CanvasText); background: center / contain no-repeat; }
.wv-conn-tie[data-kind="together"] { stroke: var(--accent-blue, #4072e5); }
.wv-conn-mesh { fill: none; stroke: var(--accent-blue, #4072e5); stroke-opacity: var(--wv-conn-mesh, 0.8); }
.wv-conn-mesh[data-pale] { stroke-opacity: 0.1; }
/* Over a co-authors' line between the same two, a mentor's or a student's keeps its own color. */
.wv-conn-mesh ~ .wv-conn-tie:not([data-pale], [data-now]) { stroke-width: 1.8; stroke-opacity: 1; }
.wv-conn-mesh ~ .wv-conn-head-at:not([data-pale], [data-now]) { fill-opacity: 1; }
/* A thin line has 3 to 1 at least against the map in both themes: 3.2 in light; in the dark the accent's blue is lost (1.4), this one has 3.5.
   The thicker the fainter: it is seen with less, and the people come first. */
@media (prefers-color-scheme: dark) { :is(.wv-conn-mesh, .wv-conn-tie[data-kind="together"]) { stroke: #8aadf4; } .wv-conn-mesh:not([data-pale]) { stroke-opacity: calc(0.75 * var(--wv-conn-mesh, 0.8)); } }
.wv-conn-tie[data-kind="kin"] { stroke: var(--fill-secondary, GrayText); }
.wv-conn-head-at[data-kind="kin"] { fill: var(--fill-secondary, GrayText); }
.wv-conn-name[data-lead] { font-weight: 600; fill: var(--fill-primary, CanvasText); }
.wv-conn-pill { fill: var(--material-background, Canvas); stroke: var(--fill-secondary, GrayText); stroke-width: 1.2; }
.wv-conn-pill-text { font-size: calc(${NAME_PX}px * var(--wv-conn-text, 1)); font-weight: 600; fill: var(--fill-primary, CanvasText); }
.wv-conn-lead { stroke: var(--fill-primary, CanvasText); stroke-width: 1; }
.wv-conn-ring { fill: none; stroke: var(--accent-blue, #4072e5); stroke-width: 2.4; }
/* A step darker than the secondary text: 4.5 on the shade around the center too, in light. */
.wv-conn-name { font-size: calc(${NAME_PX}px * var(--wv-conn-text, 1)); fill: color-mix(in srgb, var(--fill-secondary, GrayText) 90%, var(--fill-primary, CanvasText)); paint-order: stroke; stroke: var(--material-background, Canvas); stroke-width: 3px; stroke-linejoin: round; }
:is([data-layer="now"] > .wv-conn-name, .wv-conn-name[data-hub]) { fill: var(--fill-primary, CanvasText); }
.wv-conn-name[data-hub] { font-weight: 600; font-size: calc(12px * var(--wv-conn-text, 1)); }
.wv-conn-plus { font-size: 9px; font-weight: 600; fill: var(--material-background, Canvas); }
/* The groups' words are found before the authors' names: larger, bold, in the text's full color, with an edge in the map's own (MJT
   2026-12-26, "Maybe white text would be easier to read and find"). */
.wv-conn-word { position: absolute; box-sizing: border-box; max-width: calc(170px * var(--wv-conn-text, 1)); padding: 0 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: calc(${WORD_PX}px * var(--wv-conn-text, 1)); font-weight: 700; line-height: calc(18px * var(--wv-conn-text, 1)); color: var(--fill-primary, CanvasText); paint-order: stroke fill; -webkit-text-stroke: 4px var(--material-background, Canvas); }
.wv-conn-word[data-whole] { max-width: calc(${WIDE_PX}px * var(--wv-conn-text, 1)); }
.wv-conn-word[data-pale] { opacity: 0.45; }
.wv-conn-word[data-now] { text-decoration: underline; text-underline-offset: 3px; }
.wv-conn-word[data-on] { border-radius: 5px; background: var(--fill-quarternary, rgba(128,128,128,0.35)); color: var(--fill-primary, CanvasText); -webkit-text-stroke-width: 0; }
@media (forced-colors) { .wv-conn-word[data-on] { outline: 1px solid; outline-offset: -1px; } }
.wv-conn-word[data-lane] { font-weight: 600; font-size: 11px; line-height: 16px; -webkit-text-stroke-width: 3px; }
.wv-conn-word[data-lines] { display: -webkit-box; -webkit-box-orient: vertical; white-space: normal; overflow-wrap: break-word; line-height: ${WV_CP_ROW_LINE}px; }
.wv-conn-lane-year { position: absolute; bottom: 8px; transform: translateX(-50%); white-space: nowrap; font-size: 11px; color: var(--fill-secondary, GrayText); }
.wv-conn-lane-year[data-own] { font-weight: 600; color: var(--fill-primary, CanvasText); }
.wv-conn-empty { position: absolute; transform: translateX(-50%); display: flex; align-items: center; gap: 4px; white-space: nowrap; padding: 0 4px; border-radius: 4px; background: var(--material-background, Canvas); color: var(--fill-secondary, GrayText); }
.wv-conn-mapnote { position: absolute; box-sizing: border-box; max-width: calc(100% - 16px); padding: 0 4px; border-radius: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 16px; background: var(--material-background, Canvas); color: var(--fill-secondary, GrayText); }
${WV_CONN_BOX_CSS}
${WV_CONN_ZOOM_CSS}`;
