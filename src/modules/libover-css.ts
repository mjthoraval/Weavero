// Module: the sheet of the Library Overview tab's page: its frame (libover-view.ts) and its lists (libover-lists.ts), with those of its other
// parts. The tab's own rules are libover.ts's. Heights are in em: Zotero's text size moves them.

import { wvPpMarkCSS } from "../lib/people-mark";
import { WV_AWAY_CSS } from "../lib/page-away";
import { WV_PF_CSS } from "../lib/page-frame";
import { WV_SPLIT_CSS } from "../lib/split-handle";
import { wvFilterTileRules } from "../lib/style";
import { WV_CHOSEN_CSS } from "./chosen-line";
import { WV_LO_BAR_CSS } from "./libover-bar";
import { WV_LO_CHART_CSS } from "./libover-chart";
import { WV_LO_FACTS_CSS } from "./libover-facts";
import { WV_LO_IPANE_CSS } from "./libover-ipane";
import { WV_LO_KINDS_CSS } from "./libover-kinds";
import { WV_LO_LEGEND_CSS } from "./libover-legend";
import { WV_LO_MISSING_CSS } from "./libover-missing";
import { WV_LO_PAPERS_CSS } from "./libover-papers";
import { WV_LO_PLACE_CSS } from "./libover-place";
import { WV_REFS_BLUE, WV_REFS_GREEN } from "./refs";

const SKIN = "chrome://zotero/skin/16/universal/";
const icon = (name: string): string => `background: url("${SKIN}${name}.svg") center / 16px 16px no-repeat; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; stroke: currentColor;`;
const CHEVRON = `content: ""; flex: none; width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-6.svg") center / contain no-repeat; -moz-context-properties: fill; fill: currentColor;`;

const FRAME = `
[data-wv-libover] { --wv-lo-yes: ${WV_REFS_GREEN}; --wv-lo-no: ${WV_REFS_BLUE}; --wv-lo-ann: #2f7d14; --wv-lo-on: rgba(94,106,210,.2); --wv-lo-on-line: rgba(94,106,210,.95); --wv-lo-out: rgba(220,72,72,.85); --wv-lo-out-wash: rgba(220,72,72,.1); }
:root.wv-ui-dark [data-wv-libover] { --wv-lo-ann: #b4ec94; --wv-lo-on: rgba(120,134,255,.32); --wv-lo-on-line: rgb(150,162,255); --wv-lo-out: rgba(240,100,100,.9); --wv-lo-out-wash: rgba(220,72,72,.18); }
[data-wv-libover] button:not([class*="wv-pp"]):focus-visible, .wv-lo-row:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
.wv-lo-head { container-type: inline-size; display: flex; align-items: center; gap: 8px; flex: 0 0 auto; box-sizing: border-box; min-height: 41px; padding: 4px 8px; border-bottom: 1px solid var(--fill-quinary); background: var(--material-toolbar, transparent); }
.wv-lo-button { appearance: none; flex: 0 1 auto; display: inline-flex; align-items: center; gap: 6px; box-sizing: border-box; min-width: 28px; height: 28px; margin: 0; padding: 0 6px; border: 0; border-radius: 5px; background: none; color: inherit; font: inherit; }
.wv-lo-button:hover { background: var(--fill-quinary); }
.wv-lo-button:is(:active, [aria-expanded="true"]) { background: var(--fill-quarternary); }
.wv-lo-scope { flex: 0 1 auto; max-width: 40%; font-size: 1.15em; font-weight: 600; }
.wv-lo-scope > .icon { flex: none; width: 16px; height: 16px; }
.wv-lo-scope > .wv-lo-name-of { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-lo-scope::after { ${CHEVRON} }
.wv-lo-view { flex: none; justify-content: center; width: 28px; padding: 0; color: var(--fill-secondary); }
.wv-lo-view::before { content: ""; width: 16px; height: 16px; ${icon("options")} }
/* Its grid: lib/page-frame.ts. All that scrolls in it: the colors of Zotero's items list (scss/components/_item-tree.scss), whose own rule does not reach here. */
.wv-lo-body { flex: 1 1 0; background: var(--material-background, Canvas); scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); }
.wv-lo-body[data-wv-lo-empty] > * { display: none; }
.wv-lo-over { min-width: 0; min-height: 0; overflow: hidden auto; scrollbar-gutter: stable; padding: 8px 6px 12px 14px; }
/* The years, and the item types beside them (lib/libover-plan.ts, as every size here: heights are counted there). */
.wv-lo-top { display: flex; align-items: flex-start; gap: 24px; margin-bottom: 8px; }
.wv-lo-top > .wv-lo-years { flex: 1 1 0; min-width: 0; }
.wv-lo-top > .wv-lo-kinds { flex: 0 0 var(--wv-lo-wide, 300px); }
.wv-lo-side { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.wv-lo-side > .wv-lo-top { flex: none; margin: 0; padding: 8px 14px 4px; }
.wv-lo-papers { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; flex-direction: column; position: relative; }
/* What it is doing: in the middle while there is nothing else, then in a corner. */
.wv-lo-note { position: absolute; z-index: 2; inset-block-end: 10px; inset-inline-start: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; padding: 4px 12px; border-radius: 6px; background: var(--material-menu, Canvas); box-shadow: 0 0 0 1px var(--fill-quarternary), 0 3px 10px rgba(0,0,0,.2); }
.wv-lo-note[hidden] { display: none; }
.wv-lo-note:-moz-locale-dir(rtl) { transform: translateX(50%); }
[data-wv-lo-empty] ~ .wv-lo-note { inset-block: 38% auto; flex-direction: column; background: none; box-shadow: none; color: var(--fill-secondary); }
.wv-lo-note > progress { width: 240px; }
.wv-lo-again { appearance: none; margin: 0; padding: 3px 10px; border: 1px solid var(--fill-quarternary); border-radius: 5px; background: var(--material-button, transparent); color: var(--fill-primary); font: inherit; }
`;

const LISTS = `
.wv-lo-lists { display: grid; grid-template-columns: repeat(var(--wv-lo-cols, 1), minmax(0, 1fr)); gap: 10px 24px; align-items: start; min-width: 0; }
.wv-lo-pile { display: grid; gap: 10px; min-width: 0; }
.wv-lo-list { min-width: 0; }
:is(.wv-lo-list, .wv-lo-head) button { cursor: default; }
.wv-lo-list button { appearance: none; margin: 0; border: 0; padding: 0; background: none; color: inherit; font: inherit; white-space: nowrap; }
/* A head measured (libover-lists.ts room): its field as narrow as it gets beside tiles. */
.wv-lo-sized { position: absolute; width: max-content; visibility: hidden; }
.wv-lo-sized .wv-lo-list-find { flex: none; width: 5em; }
.wv-lo-list-head { display: flex; align-items: center; gap: 6px; height: 2em; min-width: 0; white-space: nowrap; }
.wv-lo-icon { flex: none; width: 16px; height: 16px; color: var(--fill-secondary); }
.wv-lo-icon[data-wv-lo-icon="au"] { ${icon("group")} }
.wv-lo-icon[data-wv-lo-icon="jo"] { ${icon("book")} }
.wv-lo-icon[data-wv-lo-icon="co"] { ${icon("folder")} }
.wv-lo-icon[data-wv-lo-icon="tag"] { ${icon("tag")} }
.wv-lo-list-name, .wv-lo-list button.wv-lo-side-name { font-size: 1.08em; font-weight: 600; }
.wv-lo-list button.wv-lo-side-name { border-radius: 4px; padding: 1px 4px; }
.wv-lo-list button.wv-lo-side-name[aria-pressed="false"] { font-weight: 400; color: var(--fill-secondary); }
.wv-lo-list button.wv-lo-side-name:hover { background: var(--fill-quinary); }
.wv-lo-total { color: var(--fill-secondary); font-variant-numeric: tabular-nums; }
/* "24 at the top": words, which give way. */
.wv-lo-total[data-wv-lo-words] { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
/* Beside its field in a narrow list, once the field gives no more: whole in its tooltip. */
.wv-lo-total:has(~ .wv-lo-list-find) { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-lo-gap { flex: 1 1 0; min-width: 0; }
/* Empty, it asks for no gap of its own: the 6 px are the word's in a narrow head. */
.wv-lo-list-head > .wv-lo-gap { margin-inline-start: -6px; }
.wv-lo-list-find { appearance: none; box-sizing: border-box; flex: 1000 1 0; min-width: 4em; max-width: 11em; height: 1.75em; margin: 0; padding: 0 6px; border: 1px solid var(--fill-quarternary); border-radius: 5px; background: var(--material-background, Field); color: var(--fill-primary); font: inherit; }
.wv-lo-list-find:focus { outline: none; border-color: var(--accent-blue, AccentColor); }
/* As far apart as those of the items filter (constants.ts .wv-filter-options). */
.wv-lo-tiles { flex: none; display: inline-flex; gap: 3px; }
${wvFilterTileRules(".wv-lo-tiles", "class").join("\n")}
/* Under the name where the head has no room for them. */
.wv-lo-cap > .wv-lo-tiles > button.wv-filter-opt { height: 1.5em; padding: 0 5px; font-size: 1em; }
.wv-lo-sized .wv-lo-main { flex: none; }
.wv-lo-list button.wv-lo-pick { display: inline-flex; align-items: center; gap: 4px; height: 1.6em; padding: 0 5px; margin-inline-start: -5px; border-radius: 4px; color: var(--fill-secondary); }
.wv-lo-list-head > button.wv-lo-pick { margin-inline-start: 0; min-width: 0; overflow: hidden; }
.wv-lo-cap .wv-lo-pick { max-width: calc(100% + 5px); }
.wv-lo-pick > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-lo-list button.wv-lo-pick::after { ${CHEVRON} }
.wv-lo-list button.wv-lo-pick:is(:hover, [aria-expanded="true"]) { background: var(--fill-quinary); color: var(--fill-primary); }
.wv-lo-cap { display: flex; align-items: center; gap: 6px; height: 1.6em; padding: 0 2px; font-size: .93em; color: var(--fill-secondary); white-space: nowrap; }
.wv-lo-cap > .wv-lo-years-small { overflow: hidden; text-overflow: ellipsis; }
.wv-lo-list .wv-lo-cap > button.wv-lo-cited { color: var(--fill-secondary); border-radius: 4px; overflow: hidden; text-overflow: ellipsis; }
.wv-lo-list .wv-lo-cap > button.wv-lo-cited:hover { color: var(--fill-primary); background: var(--fill-quinary); }
.wv-lo-list .wv-lo-cap > button.wv-lo-cited[aria-pressed="true"] { color: var(--fill-primary); font-weight: 600; }
.wv-lo-rows { box-sizing: border-box; height: calc(var(--wv-lo-n) * 1.925em); overflow: hidden; }
/* Its scrollbar is beside the numbers, not over them; they stay under their titles. */
.wv-lo-rows[data-wv-lo-open] { overflow: hidden auto; scrollbar-gutter: stable; padding-inline-end: 6px; margin-inline-end: -6px; }
.wv-lo-nothing { padding: 4px 2px; color: var(--fill-secondary); }
.wv-lo-row { position: relative; display: flex; align-items: flex-start; gap: 6px; box-sizing: border-box; height: 1.925em; padding: 0 2px; border-radius: 4px; line-height: 1.54em; cursor: default; }
.wv-lo-row:hover { background: var(--fill-quinary); }
.wv-lo-rank { flex: none; width: 1.7em; text-align: end; color: var(--fill-secondary); font-variant-numeric: tabular-nums; }
.wv-lo-row > .wv-lo-rank { font-size: .93em; line-height: 1.65em; }
.wv-lo-who { flex: none; width: 16px; height: 1.54em; display: inline-flex; align-items: center; justify-content: center; }
.wv-lo-main { flex: 1 1 0; min-width: 0; display: block; position: relative; height: 100%; }
.wv-lo-text { display: flex; align-items: baseline; gap: 5px; white-space: nowrap; }
.wv-lo-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-lo-n { flex: none; color: var(--fill-secondary); font-variant-numeric: tabular-nums; white-space: pre; }
.wv-lo-n > b { font-weight: 600; color: var(--fill-primary); }
.wv-lo-row[data-wv-lo-zero] .wv-lo-n > b { font-weight: 400; color: var(--fill-secondary); }
.wv-lo-color { flex: none; align-self: center; width: 9px; height: 9px; border-radius: 50%; }
/* The 12 px drawing of Zotero's Tags section. */
.wv-lo-tag-mark { flex: none; align-self: center; width: 12px; height: 12px; background: url("chrome://zotero/skin/tag.svg") center / 12px 12px no-repeat; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; stroke: currentColor; color: var(--fill-secondary); }
.wv-lo-tag-mark[data-wv-lo-tag="own"] { color: var(--accent-blue); }
.wv-lo-bar { position: absolute; inset-inline: 0; bottom: 1px; height: 4px; display: flex; border-radius: 2px; overflow: hidden; }
.wv-lo-bar > span { flex: none; height: 4px; }
[data-wv-lo-bar="yes"] { background: var(--wv-lo-yes); fill: var(--wv-lo-yes); }
[data-wv-lo-bar="ann"] { background: var(--wv-lo-ann); }
[data-wv-lo-bar="no"] { background: var(--wv-lo-no); fill: var(--wv-lo-no); }
[data-wv-lo-bar="rest"], [data-wv-lo-bar="cut"] { background: var(--wv-lo-yes); opacity: .28; }
.wv-lo-bar > [data-wv-lo-bar="cut"] { mask-image: linear-gradient(90deg, #000 55%, transparent); }
.wv-lo-bar:-moz-locale-dir(rtl) > [data-wv-lo-bar="cut"] { mask-image: linear-gradient(270deg, #000 55%, transparent); }
.wv-lo-years-small { flex: none; display: block; width: var(--wv-lo-chart, 68px); }
.wv-lo-base { fill: none; stroke: var(--fill-quarternary); }
.wv-lo-cited { flex: none; width: 4.7em; text-align: end; color: var(--fill-secondary); font-variant-numeric: tabular-nums; }
.wv-lo-rows[data-wv-lo-some] .wv-lo-row:not([data-wv-lo-chosen="1"]) .wv-lo-bar { opacity: .4; }
.wv-lo-row[data-wv-lo-chosen="1"] { background: var(--wv-lo-on); box-shadow: inset 2px 0 var(--wv-lo-on-line); }
.wv-lo-row[data-wv-lo-chosen="1"]:-moz-locale-dir(rtl) { box-shadow: inset -2px 0 var(--wv-lo-on-line); }
.wv-lo-row[data-wv-lo-chosen="1"] .wv-lo-name { font-weight: 600; }
.wv-lo-row[data-wv-lo-chosen="-1"] { background: var(--wv-lo-out-wash); }
:is(.wv-lo-row[data-wv-lo-chosen="-1"] .wv-lo-name, .wv-lo-left[data-wv-lo-chosen="-1"]) { text-decoration: line-through; text-decoration-color: var(--wv-lo-out); }
.wv-lo-row[data-wv-lo-chosen="-1"] .wv-lo-bar { opacity: .3; }
.wv-lo-foot { display: flex; align-items: center; gap: 8px; height: 1.7em; padding-inline-start: 2px; min-width: 0; color: var(--fill-secondary); white-space: nowrap; }
.wv-lo-list .wv-lo-foot > button { border-radius: 3px; padding: 0 2px; }
.wv-lo-list .wv-lo-foot > button:hover { text-decoration: underline; }
.wv-lo-list .wv-lo-foot > button.wv-lo-more { flex: none; color: var(--accent-blue, LinkText); }
.wv-lo-list .wv-lo-foot > button.wv-lo-left { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-lo-list .wv-lo-foot > button.wv-lo-left[data-wv-lo-chosen="1"] { background: var(--wv-lo-on); color: var(--fill-primary); }
@media (forced-colors: active) { .wv-lo-bar > span { forced-color-adjust: none; } .wv-lo-row[data-wv-lo-chosen="1"] { forced-color-adjust: none; background: SelectedItem; color: SelectedItemText; } }
${wvPpMarkCSS(".wv-lo-who > .wv-pp-cmark")}
.wv-lo-who > .wv-pp-cmark { padding: 0; }
`;

export const WV_LO_CSS = `${WV_AWAY_CSS}${WV_SPLIT_CSS}
${WV_CHOSEN_CSS}
${WV_PF_CSS}
${FRAME}
${WV_LO_FACTS_CSS}
${WV_LO_BAR_CSS}
${WV_LO_PLACE_CSS}
${LISTS}
${WV_LO_CHART_CSS}
${WV_LO_LEGEND_CSS}
${WV_LO_KINDS_CSS}
${WV_LO_MISSING_CSS}
${WV_LO_PAPERS_CSS}
${WV_LO_IPANE_CSS}`;
