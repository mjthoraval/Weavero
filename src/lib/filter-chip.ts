// The filter chip of Weavero's chip bars: `Field | op | value(s) | ×`, an on / off filter's without the value (the items list's bar, filter.ts
// _renderFilterBar; the researcher page's Publications, people.ts _wvPeopleWorksTools since psplit140 -- MJT
// 2026-12-20 21:56, "Show filter reset buttons, similar to the Weavero funnel above the items tree"). One builder, so
// both bars draw the same chip; its look is PLUGIN_CSS's `.wv-filter-chip` / `.wv-chip-*` (constants.ts), the bar's
// Clear All `.wv-filter-clear`. A click on the chip (not its ×) edits it: its bar's filter popup.

import { wvHtmlEl } from "./dom";
import { wvStr } from "./l10n";

/** The order of a chip's three boxes in the UI's language: the message
 *  places $field, $op and $value, and only their order is read (English:
 *  field, op, value; any other text in it is not shown). Unreadable -> the
 *  English order. */
export function wvChipOrder(): ("field" | "op" | "value")[] {
    const keys: ("field" | "op" | "value")[] = ["field", "op", "value"];
    const marks = { field: "", op: "", value: "" };
    const s = wvStr("weavero-filter-chip-order", marks, null);
    if (keys.some(k => s.indexOf(marks[k]) < 0)) return keys;
    return keys.slice().sort((a, b) => s.indexOf(marks[a]) - s.indexOf(marks[b]));
}
export interface WvFilterChipOpts {
    field: string;
    op: string;
    fillValue(seg: HTMLElement): void;
    /** The × pressed (after it, the caller redraws its bar and applies the filter). */
    remove(): void;
    /** The chip clicked elsewhere than its ×. */
    edit(chip: HTMLElement): void;
    tip: string;
    removeTip: string;
    /** The chip and its × reached with Tab (a researcher's page; the items list's bar has Zotero's own keys around it). */
    keys?: boolean;
}

/** `el`, a span, is a button for the keyboard: Tab reaches it, Enter and Space press it. */
function asButton(el: HTMLElement, name: string, press: () => void): void {
    el.setAttribute("role", "button");
    el.setAttribute("tabindex", "0");
    el.setAttribute("aria-label", name);
    el.addEventListener("keydown", (e: KeyboardEvent) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        press();
    });
}

/** The focus over a redraw of the chips in `bar`: the function it returns gives it to the control now in the place of the
 *  one that had it, to `last` when none is left (a chip's × goes with its chip). */
export function wvChipFocusKeep(bar: HTMLElement, last: () => HTMLElement | null): () => void {
    const sel = "[role='button'], button", ae = bar.ownerDocument.activeElement;
    const at = ae ? Array.from(bar.querySelectorAll(sel)).indexOf(ae) : -1;
    if (!ae || at < 0) return () => {};
    const cls = ae.classList.contains("wv-chip-remove") ? ".wv-chip-remove" : sel;
    const nth = Array.from(bar.querySelectorAll(cls)).indexOf(ae), ring = ae.matches(":focus-visible");
    return () => {
        const now = Array.from(bar.querySelectorAll<HTMLElement>(cls));
        const to = now[Math.min(nth, now.length - 1)] || last();
        if (to) to.focus({ preventScroll: true, focusVisible: ring } as FocusOptions);
    };
}

/** A small chip that names one value alone, with its ×: for a line that says what is chosen, where the value says of what it is. `fill`
 *  writes it; `name`: the whole of it, for the tooltip and a screen reader; `out`: hidden, crossed out as elsewhere. */
export function wvFilterChipShort(doc: Document, o: { fill(seg: HTMLElement): void; name: string; out: boolean; removeTip: string; remove(): void }): HTMLElement {
    const chip = wvHtmlEl(doc, "span", "wv-filter-chip wv-chip-short") as HTMLElement, val = wvHtmlEl(doc, "span", "wv-chip-seg wv-chip-value", undefined, chip) as HTMLElement;
    chip.title = o.name;
    chip.setAttribute("role", "group");
    chip.setAttribute("aria-label", o.name);
    if (o.out) chip.setAttribute("data-excluded", "true");
    o.fill(val);
    const x = wvHtmlEl(doc, "span", "wv-chip-seg wv-chip-remove", "×", chip) as HTMLElement;
    x.title = o.removeTip;
    x.addEventListener("click", (e) => { e.stopPropagation(); if (e.button === 0) o.remove(); });
    asButton(x, o.removeTip + ": " + o.name, () => o.remove());
    return chip;
}

/** A chip (`.wv-filter-chip`): its field, operator and value in the order the UI's language reads them
 *  (weavero-filter-chip-order), the × last. */
export function wvFilterChipEl(doc: Document, o: WvFilterChipOpts): HTMLElement {
    const chip = wvHtmlEl(doc, "div") as HTMLElement;
    chip.className = "wv-filter-chip";
    chip.title = o.tip;
    const fieldSeg = wvHtmlEl(doc, "span", "wv-chip-seg wv-chip-field", o.field);
    const opSeg = wvHtmlEl(doc, "span", "wv-chip-seg wv-chip-op", o.op);
    const valSeg = wvHtmlEl(doc, "span", "wv-chip-seg wv-chip-value") as HTMLElement;
    o.fillValue(valSeg);
    const segs: Record<string, HTMLElement> = { field: fieldSeg, op: opSeg, value: valSeg };
    // An on / off filter has no value ("Has Comment is"): no empty box for it.
    for (const k of wvChipOrder()) if (k !== "value" || valSeg.textContent || valSeg.firstElementChild) chip.appendChild(segs[k]);
    const removeSeg = wvHtmlEl(doc, "span", "wv-chip-seg wv-chip-remove", "×");
    removeSeg.title = o.removeTip;
    removeSeg.addEventListener("click", (e: Event) => {
        e.stopPropagation();
        o.remove();
    });
    chip.appendChild(removeSeg);
    if (o.keys) {
        const words = Array.from(chip.children).slice(0, -1).map((x) => x.textContent || "").filter(Boolean).join(" ");
        chip.setAttribute("role", "group");
        chip.setAttribute("aria-label", words);
        // On its field: a button in a button would hide the × from a screen reader.
        asButton(fieldSeg as HTMLElement, words, () => o.edit(chip));
        asButton(removeSeg as HTMLElement, o.removeTip + ": " + words, () => o.remove());
    }
    chip.addEventListener("click", (e: Event) => {
        if (e.target === removeSeg) return;
        o.edit(chip);
    });
    return chip;
}
