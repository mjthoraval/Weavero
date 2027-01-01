// The line that says what is chosen in a filter: "5 of 78 papers · 2019 × · J. Fluid Mech. × · Clear". One small chip per value, whose × lets go
// of that one alone; what does not fit is a number, "+2", with the names in its tooltip; Clear at its end. One pattern for every surface
// whose filters are pressed on something else than a chip (MJT 2026-12-27, "I cannot see that I have filtered by a year", then of the Connections
// window "the way to remove the filter is not in the same place, which makes it very confusing"): the Connections section, its window.
// Where all of it must be within reach (the Library Overview's bar), "+2" is a button: its menu is the surface's own (WvChosenRest).
import { wvHtmlEl } from "../lib/dom";
import { wvFilterChipShort } from "../lib/filter-chip";
import { WV_FUNNEL_ARROW_URL } from "../lib/funnel";
import { wvStr } from "../lib/l10n";
import { wvFilterStateRules } from "../lib/style";
import { wvCfDrop, wvCfPicks } from "../lib/conn-filter";
import type { WvCfPick, WvCfState } from "../lib/conn-filter";
import { wvRtMarkEl } from "./retraction";

/** Complete by itself: a window of its own has no other style of the chips. */
export const WV_CHOSEN_CSS = `
.wv-chosen { display: flex; align-items: center; gap: 4px; min-width: 0; padding: 0 2px 3px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.wv-chosen-n { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; margin-inline-end: 2px; }
.wv-chosen-clear, .wv-chosen-more { flex: none; }
.wv-chosen-more { color: var(--fill-secondary, GrayText); }
.wv-chosen-more[role="button"] { display: inline-flex; align-items: center; gap: 4px; padding: 1px 5px; border: 1px solid rgba(127,127,127,.4); border-radius: 4px; line-height: 1.25; cursor: default; }
.wv-chosen-more[role="button"]::after { content: ""; width: 8px; height: 8px; background: url("${WV_FUNNEL_ARROW_URL}") center / 8px no-repeat; -moz-context-properties: fill; fill: currentColor; }
.wv-chosen-more[role="button"]:is(:hover, [aria-expanded="true"]) { color: var(--fill-primary, CanvasText); background: rgba(127,127,127,.12); }
.wv-chosen-more[role="button"]:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); }
.wv-chosen > .wv-filter-chip { display: inline-flex; align-items: stretch; flex: 0 1 auto; box-sizing: border-box; min-width: 0; max-width: 14em; overflow: hidden; border: 1px solid rgba(127,127,127,.4); border-radius: 4px; font-size: inherit; line-height: 1.25; cursor: default; user-select: none; }
.wv-chosen > .wv-filter-chip[hidden], .wv-chosen-more[hidden] { display: none; }
.wv-chosen .wv-chip-seg { padding: 1px 4px; border: none; }
.wv-chosen .wv-chip-value { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; padding-inline-end: 1px; }
.wv-chosen .wv-chip-remove { display: inline-flex; align-items: center; flex: none; opacity: .6; font-size: 1.1em; line-height: 1; cursor: pointer; }
.wv-chosen .wv-chip-remove:hover { opacity: 1; background: rgba(127,127,127,.12); }
.wv-chosen .wv-chip-remove:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: -2px; border-radius: 3px; }
${wvFilterStateRules(":not(*)", ".wv-chosen > .wv-filter-chip[data-excluded]").light.slice(2).join("\n")}
.wv-chosen-clear { margin-inline-start: 2px; border-radius: 3px; color: var(--fill-secondary, GrayText); text-decoration: underline; cursor: default; }
.wv-chosen-clear:hover { color: var(--fill-primary, CanvasText); }
.wv-chosen-clear:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); }
`;

/** One thing chosen: `name` in words, `draw` its mark in their place (the name is then the tooltip's); `out`: hidden; `drop` lets go of it alone. */
export interface WvChosen { key: string; name: string; out: boolean; draw?: (at: HTMLElement) => void; drop: () => void }

/** All that is chosen in the funnel's groups of `cf`, the years first. `nameOf`: a value's words (a journal, an author; "": its key);
 *  `set` puts what its function makes of the state then in force. */
export function wvChosenOf(doc: Document, cf: WvCfState, nameOf: (p: WvCfPick) => string, set: (next: (was: WvCfState) => WvCfState) => void): WvChosen[] {
    return wvCfPicks(cf).map((p) => {
        const one: WvChosen = { key: p.part + " " + p.key, out: p.out, drop: () => set((was) => wvCfDrop(was, p)), name: "" };
        if (p.span) one.name = p.span[0] === p.span[1] ? String(p.span[0]) : p.span[0] + "–" + p.span[1];
        else if (p.part === "retracted") {
            one.name = wvStr("weavero-filter-dim-retracted", null, null);
            one.draw = (at) => { const m = wvRtMarkEl(doc, { date: "", url: "", replaced: false }); for (const a of ["role", "title", "aria-label"]) m.removeAttribute(a); at.append(m); };
        }
        else one.name = nameOf(p) || p.key;
        return one;
    });
}

/** "+2" as a button: `most` chips at most stand before it; `name` says for a screen reader what `n` more are; `el` is the button, the surface's own,
 *  which outlives the line, so that its menu stays under it. */
export interface WvChosenRest { most: number; name: (n: number) => string; el: HTMLElement }
const rests: WeakMap<HTMLElement, WvChosenRest> = new WeakMap();

/** The line. `count`: its first words; `clearTip`: what Clear does; `press` makes a button of Clear (its role, name and place in the
 *  Tab order are set). In the document, call wvChosenFit, and again at each new width. */
export function wvChosenLine(doc: Document, o: { count: string; chosen: WvChosen[]; clearTip: string; press: (clear: HTMLElement) => void; rest?: WvChosenRest }): HTMLElement {
    const line = wvHtmlEl(doc, "div", "wv-chosen") as HTMLElement;
    (wvHtmlEl(doc, "span", "wv-chosen-n", o.count, line) as HTMLElement).title = o.count;
    for (const s of o.chosen) {
        const chip = wvFilterChipShort(doc, { name: wvStr("weavero-conn-filter-chip", { out: s.out ? "yes" : "no", name: s.name }, null), out: s.out, removeTip: wvStr("weavero-filter-chip-remove-tip"), remove: s.drop,
            fill: (seg) => { if (s.draw) s.draw(seg); else seg.textContent = s.name; } });
        chip.setAttribute("data-wv-said", s.key);
        line.append(chip);
    }
    if (o.rest) { const { el } = o.rest; el.classList.add("wv-chosen-more"); el.setAttribute("role", "button"); el.setAttribute("tabindex", "0"); line.append(el); el.hidden = true; rests.set(line, o.rest); }
    else (wvHtmlEl(doc, "span", "wv-chosen-more", undefined, line) as HTMLElement).hidden = true;
    const clear = wvHtmlEl(doc, "span", "wv-chosen-clear", wvStr("weavero-people-filter-clear-all", null, null), line) as HTMLElement;
    clear.title = o.clearTip;
    clear.setAttribute("role", "button");
    clear.setAttribute("tabindex", "0");
    clear.setAttribute("data-wv-at", "clear");
    o.press(clear);
    return line;
}

/** The least a chip is cut to (px): while others are beside it, and alone. One that says less is as wide as what it says. */
const CUT = 64, ALONE = 44;
/** What does not fit in the line is a number, "+2", with the names in its tooltip. The count and Clear stay whole; of the chips only the last one
 *  shown may be cut, and the first one always shows. */
export function wvChosenFit(line: HTMLElement): void {
    const chips = Array.from(line.querySelectorAll<HTMLElement>(":scope > .wv-filter-chip")), more = line.querySelector<HTMLElement>(":scope > .wv-chosen-more"), count = line.querySelector<HTMLElement>(":scope > .wv-chosen-n");
    if (!more || !count || !line.clientWidth) return;
    const over = (): boolean => line.scrollWidth > line.clientWidth + 0.5;
    count.style.flexShrink = "0";
    more.hidden = true;
    for (const c of chips) { c.hidden = false; c.style.flexShrink = "0"; c.style.minWidth = ""; }
    const own = chips.map((c) => c.offsetWidth), rest = rests.get(line), least = Math.min(chips.length, rest ? rest.most : Infinity);
    /** The chips from `i` on are behind the number. */
    const fold = (i: number): void => {
        chips[i].hidden = true;
        more.hidden = false;
        more.textContent = "+" + (chips.length - i);
        more.title = chips.slice(i).map((x) => x.title).join("\n");
        if (rest) more.setAttribute("aria-label", rest.name(chips.length - i));
    };
    for (let i = chips.length - 1; i >= least; i--) fold(i);
    for (let i = least - 1; i >= 0 && over(); i--) {
        const c = chips[i];
        c.style.flexShrink = "1";
        c.style.minWidth = Math.min(i ? CUT : ALONE, own[i]) + "px";
        if (!i || !over()) break;
        fold(i);
    }
    // Narrower still: the count too.
    if (over()) count.style.flexShrink = "";
}
