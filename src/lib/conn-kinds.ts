// The line of buttons that says which of a paper's connections are shown -- References, Citing Papers, Item Links,
// Backlinks, each by its section's own glyph (in the item pane the Overview before them, and each kind's number, MJT
// 2026-12-26): under the title of the one section (connections.ts; MJT
// 2026-12-25 18:37, "Multiple tabs can be selected at once, behaving like Weavero filters rather than tabs") and over the
// Connections window's map. The caller holds the state and draws again; the gestures and their words are the count
// chips' (lib/scope-chip.ts), the states' look PLUGIN_CSS's `.wv-scope-count`.

import { wvHtmlEl, wvSetBoolAttr } from "./dom";
import { wvFit } from "./fit-once";
import { WV_HEAD_VIEWBOX, wvLinkHeadBody, wvPaperHeadBody } from "./link-glyph";
import { wvStr } from "./l10n";
import { WvScopeState, wvScopeChip, wvScopeOn } from "./scope-chip";

/** One button: `name` its tooltip's first line and what a screen reader says ("80 References"); `none`: nothing of that
 *  kind, drawn dimmed. `n`: its number beside the icon, or under it where the pane is narrow (wvConnKindsFit); none: the
 *  icon alone. */
export interface WvConnKindBtn { kind: string; name: string; none?: boolean; n?: string }

/** A kind's icon: its section's head glyph in the text's grey, one colour (drawing B1). */
const icon = (body: string): string => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="' + WV_HEAD_VIEWBOX + '">' + body + "</svg>");
const ICONS: Record<string, string> = {
    overview: icon('<path fill="context-fill" fill-rule="evenodd" d="M1,9H5V14H4V10H2V14H1ZM6,3H10V14H9V4H7V14H6ZM11,6H15V14H14V7H12V14H11ZM1,14H15V15H1Z"/>'),
    references: icon(wvPaperHeadBody("context-fill", "out")),
    citing: icon(wvPaperHeadBody("context-fill", "in")),
    links: icon(wvLinkHeadBody("context-fill", "out")),
    backlinks: icon(wvLinkHeadBody("context-fill", "in")),
    // The Suggested tab's (lib/suggest-icons.ts wvSgIconBody).
    suggested: icon('<path d="M4,3L10.500,3.500M3.500,4.500L8.500,9M3.500,12.500L8,11.500" stroke="context-fill" fill="none"/><g fill="context-fill"><circle cx="2.500" cy="2.500" r="1.500"/><circle cx="2.500" cy="13" r="1.500"/><circle cx="12.500" cy="3.500" r="1.500"/></g><circle cx="11" cy="11" r="3" stroke="context-fill" fill="none"/>'),
    // In the Connections window alone: the similar papers' diamond (modules/connections-similar.ts).
    similar: icon('<path fill="context-fill" fill-rule="evenodd" d="M8,2L14,8L8,14L2,8ZM8,3.6L3.6,8L8,12.4L12.4,8Z"/>'),
};

export { ICONS as WV_CONN_KIND_ICONS };

/** The buttons' sheet, and `.wv-conn-ic`, a kind's icon inside anything that carries its `data-kind`. */
export const WV_CONN_KINDS_CSS = `
.wv-conn-ic { flex: none; width: 16px; height: 16px; background: center / 16px no-repeat; -moz-context-properties: fill; fill: var(--fill-secondary, GrayText); }
${Object.keys(ICONS).map((k) => `[data-kind="${k}"] .wv-conn-ic { background-image: url("${ICONS[k]}"); }`).join("\n")}
/* Each button is a box of its own, faint at rest, its number close to its icon and clearly more room to the next one (MJT
   2026-12-26, "Separate the buttons better"); hover and pressed are Zotero's toolbar button's, one step up for the box. */
.wv-conn-show.wv-conn-show { align-self: flex-start; flex-wrap: wrap; gap: 6px; max-width: 100%; margin: 0; }
.wv-conn-show > .wv-scope-count { box-sizing: border-box; justify-content: center; min-width: 28px; gap: 3px; padding: 3px 5px; border-radius: 5px; }
.wv-conn-show > .wv-scope-count:not([data-selected], [data-excluded]) { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-show > .wv-scope-count:not([data-selected], [data-excluded]):hover { background: var(--fill-quarternary, rgba(128,128,128,0.25)); }
.wv-conn-show .wv-conn-ic { fill: currentColor; }
.wv-conn-show > .wv-scope-count[data-none] > * { opacity: 0.45; }
.wv-conn-n { font-size: 0.9em; line-height: 16px; font-variant-numeric: tabular-nums; }
/* Narrow: the numbers under the icons, then less room in and between the boxes (wvConnKindsFit). */
.wv-conn-show[data-under] { align-items: stretch; }
.wv-conn-show[data-under] > .wv-scope-count { flex-direction: column; gap: 0; padding: 2px 3px; }
.wv-conn-show[data-under] > .wv-scope-count:has(> .wv-conn-n) { justify-content: flex-start; padding-bottom: 0; }
.wv-conn-show[data-under] .wv-conn-n { line-height: 13px; }
.wv-conn-show.wv-conn-show[data-tight] { gap: 4px; }
.wv-conn-show[data-tight] > .wv-scope-count { min-width: 24px; padding-inline: 1px; }
/* After the buttons, none of which moves when it comes. */
.wv-conn-let { flex: none; align-self: center; width: 16px; height: 20px; border-radius: 4px; background: url("chrome://zotero/skin/16/universal/x-8.svg") center / 16px no-repeat; -moz-context-properties: fill; fill: var(--fill-secondary, GrayText); }
.wv-conn-let:hover { background-color: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-let:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: -2px; }
`;

/** The line, not in `doc` yet: a button for each of `btns`, lit or crossed out as `st` says. `press` is told of a click,
 *  Enter or Space on one, `alt` with Alt held (wvScopeNext gives the state after it). `clear`: with one lit or crossed out,
 *  a cross after them lets go all. */
export function wvConnKindsBar(doc: Document, btns: WvConnKindBtn[], st: WvScopeState, press: (kind: string, alt: boolean) => void, clear?: () => void): HTMLElement {
    const bar = wvHtmlEl(doc, "div", "wv-scope-counts wv-conn-show") as HTMLElement;
    for (const b of btns) {
        const c = wvHtmlEl(doc, "span", "wv-scope-count", undefined, bar) as HTMLElement;
        c.setAttribute("data-kind", b.kind);
        wvSetBoolAttr(c, "data-none", !!b.none);
        wvHtmlEl(doc, "span", "wv-conn-ic", undefined, c);
        if (b.n) wvHtmlEl(doc, "span", "wv-conn-n", b.n, c);
        wvScopeChip(c, b.kind, st, b.name, (alt) => press(b.kind, alt));
    }
    if (clear && wvScopeOn(st)) {
        const x = wvHtmlEl(doc, "span", "wv-conn-let", undefined, bar) as HTMLElement, name = wvStr("weavero-conn-let", { count: btns.length }, null);
        x.setAttribute("role", "button");
        x.setAttribute("tabindex", "0");
        x.setAttribute("aria-label", name);
        x.title = name;
        x.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) { e.stopPropagation(); clear(); } });
        x.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); clear(); } });
    }
    return bar;
}

/** From this width on, the numbers are beside their icons, under it under them (a pane of 352 px). */
export const WV_CONN_BESIDE = 297;
/** The cross and the room before it: kept free, so that no button moves when it comes. */
const LET_PX = 22;
/** Fits the line `bar`, in the document, to `room` px, or to the width it is in. What gives way, in this order: the numbers go under their icons, the boxes
 *  come closer and lose their padding, and last the line breaks. */
export function wvConnKindsFit(bar: Element, room = 0): void {
    const btns = Array.from(bar.querySelectorAll(":scope > [data-kind]"));
    if (!btns.length) return;
    const fits = (): boolean => {
        const r = btns.map((b) => b.getBoundingClientRect());
        return Math.max(...r.map((x) => x.right)) - Math.min(...r.map((x) => x.left)) + LET_PX <= room + 0.5 && Math.max(...r.map((x) => x.top)) - Math.min(...r.map((x) => x.top)) < 2;
    };
    const shape = (step: number): void => { wvSetBoolAttr(bar, "data-under", step > 0); wvSetBoolAttr(bar, "data-tight", step > 1); };
    const from = (): number => (room < WV_CONN_BESIDE ? 1 : 0);
    // Its width not known, it is read first (none: another bar is in its place by now).
    wvFit(bar, { steps: room ? 3 - from() : 3, ...(room ? {} : { can: () => (room = bar.parentElement ? bar.parentElement.clientWidth : 0) > 0 }), put: (s) => shape(s + from()), over: () => !fits() });
}
