// What is chosen on the map of researchers, in one line over it: the color, the group, the years, each with its own ×, then Clear. The papers'
// map's own line (chosen-line.ts), here at the start of the line whose end says how many are drawn: its room is always kept, so nothing
// moves when it comes, grows or goes (MJT 2026-12-27, of the Connections window: "the way to remove the filter is not in the same place, which
// makes it very confusing").
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { WV_CHOSEN_CSS, wvChosenFit, wvChosenLine } from "./chosen-line";
import { wvPmMark } from "./people-map-legend";

export const WV_PM_CHOSEN_CSS = `${WV_CHOSEN_CSS}
/* As high when it is empty; where both have no room beside each other, on a line of its own, first. */
.wv-pm-chosen { flex: 1 1 150px; min-width: 0; height: 24px; display: flex; align-items: center; overflow: hidden; }
.wv-pm-chosen > .wv-chosen { flex: 1 1 auto; padding: 0; }
.wv-pm-chosen .wv-chosen-n { display: none; }
.wv-pm-chosen .wv-chip-value > .wv-pm-mark { display: block; width: 12px; height: 14px; }
`;

/** `count`: how many the color has; `group`: its words on the map; `years`: the last so many, 0 all. */
export interface WvPmChosenNow { kind: "" | "kept" | "ring"; count: number; group: string; years: number }
/** Each lets go of one alone; `clear` of them all; `away`: the line went with the focus in it. */
export interface WvPmChosenActs { kind: () => void; group: () => void; years: () => void; clear: () => void; away: () => void }

export class WvPmChosen {
    readonly el: HTMLElement;
    private said = "";
    constructor(top: HTMLElement, private readonly acts: WvPmChosenActs) { this.el = wvHtmlEl(top.ownerDocument, "div", "wv-pm-chosen", undefined, top) as HTMLElement; }

    draw(o: WvPmChosenNow): void {
        const said = JSON.stringify([o.kind, o.kind && o.count, o.group, o.years]), was = this.el.firstElementChild as HTMLElement | null, doc = this.el.ownerDocument;
        // The same: only its width may be another. Under the pointer nothing is made anew.
        if (said === this.said) { if (was) wvChosenFit(was); return; }
        this.said = said;
        const had = this.el.contains(doc.activeElement), acts = this.acts, kind = o.kind;
        this.el.replaceChildren();
        if (!kind && !o.group && !o.years) { if (had) acts.away(); return; }
        const line = wvChosenLine(doc, {
            count: "", clearTip: wvStr("weavero-people-map-tile-hint", { on: "yes" }, null),
            chosen: [
                ...(kind ? [{ key: "kind", name: wvStr("weavero-people-map-tile", { kind, count: o.count }, null), out: false, draw: (at: HTMLElement) => wvPmMark(doc, at, kind === "kept"), drop: acts.kind }] : []),
                ...(o.group ? [{ key: "group", name: o.group, out: false, drop: acts.group }] : []),
                ...(o.years ? [{ key: "years", name: wvStr("weavero-people-map-years", { n: o.years }, null), out: false, drop: acts.years }] : []),
            ],
            press: (el) => {
                el.addEventListener("click", (e) => { if (e.button === 0) acts.clear(); });
                el.addEventListener("keydown", (e) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); acts.clear(); });
            },
        });
        this.el.append(line);
        wvChosenFit(line);
        if (had) line.querySelector<HTMLElement>(".wv-chosen-clear")!.focus({ preventScroll: true });
    }
}
