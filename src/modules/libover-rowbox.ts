// Module: what every list of the Library Overview's page does with its rows, the four lists (libover-lists.ts) and the item types (libover-kinds.ts):
// a row's number and bar, its tooltip; a click, the arrows between the rows, Enter; the keys kept where they were when the lists are made again. The
// pointer on a row changes its background alone: only a click filters (MJT 2026-12-29).

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLo } from "../lib/libover-count";
import { WV_LO_LISTS } from "../lib/libover-types";
import type { WvLoCtx, WvLoList, WvLoRow, WvLoSmall } from "../lib/libover-types";
import { wvLoScopeName } from "./libover-scope";

const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);

export type WvLoGroupOf = WvLoList | WvLoSmall;
export interface WvLoDrawn { row: WvLoRow; el: HTMLElement; n: HTMLElement; bar: HTMLElement; chart: SVGElement | null; cited: HTMLElement | null }
/** A list as it is drawn. `part`: "of N" says something; `full`: the papers of a whole bar. */
export interface WvLoBlock { box: HTMLElement; group: WvLoGroupOf; part: boolean; full: number; rows: WvLoDrawn[] }
/** A name nothing has any more. The rows of the item types have no place in the index either. */
const lost = (g: WvLoGroupOf, r: WvLoRow): boolean => r.at < 0 && (WV_LO_LISTS as readonly string[]).includes(g);

export abstract class WvLoRowBox<B extends WvLoBlock> {
    protected lists: B[] = [];
    protected ctx: WvLoCtx | null = null;

    constructor(protected box: HTMLElement) {
        box.addEventListener("pointerover", (e) => this.over(e.target));
        box.addEventListener("click", (e) => this.click(e));
        box.addEventListener("keydown", (e) => this.key(e));
    }

    stop(): void { this.clear(); }
    clear(): void { this.lists = []; this.ctx = null; this.box.textContent = ""; }

    /** Makes the lists again: what had the keys has them again, by its mark data-wv-lo-at. Where it is gone (a row let go of, the field of a list
     *  closed): the row beside it, else "+N", else the first row of its list; never nothing, or no key would reach the page. */
    protected keep(make: () => void): void {
        const doc = this.box.ownerDocument, ae = doc.activeElement as HTMLElement | null, had = ae && this.box.contains(ae) ? { at: ae.dataset.wvLoAt || "", near: this.near(ae), group: this.groupOf(ae), ring: ae.matches(":focus-visible"), sel: (ae as HTMLInputElement).selectionStart ?? null } : null;
        make();
        if (!had || !had.at) return;
        const all = Array.from(this.box.querySelectorAll<HTMLElement>("[data-wv-lo-at]")), find = (at: string | undefined): HTMLElement | undefined => (at ? all.find((x) => x.dataset.wvLoAt === at) : undefined), own = find(had.at);
        const to = own || had.near.map(find).find((x) => !!x) || all.find((x) => x.classList.contains("wv-lo-row") && this.groupOf(x) === had.group) || all.find((x) => this.groupOf(x) === had.group);
        if (!to) return;
        to.focus({ preventScroll: true, focusVisible: had.ring } as FocusOptions);
        if (own && had.sel !== null) (to as HTMLInputElement).setSelectionRange?.(had.sel, had.sel);
    }

    private groupOf(el: Element): string { return el.closest<HTMLElement>("[data-wv-lo-group]")?.dataset.wvLoGroup || ""; }
    /** The marks of what has the keys where `el` is gone. */
    private near(el: HTMLElement): Array<string | undefined> {
        const by = el.dataset.wvLoKey ? [el.nextElementSibling, el.previousElementSibling].map((x) => (x as HTMLElement | null)?.dataset.wvLoAt) : [];
        return [...by, "more " + this.groupOf(el)];
    }

    /** A row's own chart of years: the four lists' alone. */
    protected chart(_D: WvLoDrawn, _x: B, _c: WvLoCtx): void {}
    /** A row's number, bar and Cited Here. */
    protected numbers(D: WvLoDrawn, x: B, c: WvLoCtx): void {
        const r = D.row, { doc } = c, { n, all, noPdf: no } = r, ann = Math.min(n, r.ann), of = x.part;
        const unit = 100 / x.full, num = n.toLocaleString();
        D.n.textContent = "";
        if (of) { const at = say("n-of", { n: "\u0001", all: all.toLocaleString() }).split("\u0001"); D.n.append(at[0] || ""); wvHtmlEl(doc, "b", "", num, D.n); D.n.append(at[1] || ""); }
        else wvHtmlEl(doc, "b", "", num, D.n);
        D.el.toggleAttribute("data-wv-lo-zero", !n);
        D.bar.textContent = "";
        const part = (kind: string, w: number): void => { if (w > 0) { const s = wvHtmlEl(doc, "span", "", undefined, D.bar) as HTMLElement; s.dataset.wvLoBar = kind; s.style.width = w.toFixed(2) + "%"; } };
        const mine = Math.min(100, n * unit), rest = of ? Math.min(100, all * unit) - mine : 0;
        // One annotated without a PDF (a web page) is among the annotated.
        const yes = Math.max(0, n - no - ann);
        part("ann", ann * unit);
        part("yes", yes * unit);
        part("no", (n - ann - yes) * unit);
        part(all * unit > 100.01 ? "cut" : "rest", rest);
        if (D.cited) D.cited.textContent = r.cited.toLocaleString();
        this.chart(D, x, c);
    }

    // ---- the pointer and the keys -------------------------------------------------------------------------

    protected rowAt(t: EventTarget | null): { g: WvLoGroupOf; el: HTMLElement; D: WvLoDrawn | null } | null {
        const el = t && (t as Element).closest ? (t as Element).closest<HTMLElement>("[data-wv-lo-key]") : null, x = el && this.lists.find((y) => y.box.contains(el));
        return el && x ? { g: x.group, el, D: x.rows.find((D) => D.el === el) || null } : null;
    }
    /** The tooltip of a row is made once somebody wants to know. */
    private over(t: EventTarget | null): void {
        const at = this.rowAt(t), c = this.ctx;
        if (at && at.D && c && !at.el.title) at.el.title = this.tip(at.g, at.D.row, c).join("\n");
    }
    /** What a row's number is made of, line by line. */
    protected tip(g: WvLoGroupOf, r: WvLoRow, c: WvLoCtx): string[] {
        if (lost(g, r)) return [say("gone")];
        const lines = [r.name, say("row-tip", { n: r.n, all: r.all, library: wvLoScopeName({ lib: c.base.scope.lib }) })];
        if (r.noPdf) lines.push(say("year-tip-nopdf", { n: r.noPdf }));
        if (r.ann) lines.push(say("n-ann", { n: r.ann }));
        return lines;
    }
    private press(g: WvLoGroupOf, key: string, alt: boolean): void {
        const c = this.ctx;
        if (c) c.set(wvLo.click(c.st, g, key, alt));
    }
    protected click(e: MouseEvent): void {
        const at = this.rowAt(e.target);
        if (at && e.button === 0) this.press(at.g, at.el.dataset.wvLoKey || "", e.altKey);
    }
    protected key(e: KeyboardEvent): void {
        const at = this.rowAt(e.target);
        if (!at || !at.D || at.el !== e.target) return;
        const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        if (step) {
            const to = (step > 0 ? at.el.nextElementSibling : at.el.previousElementSibling) as HTMLElement | null;
            e.preventDefault();
            if (to && to.dataset.wvLoKey) { at.el.setAttribute("tabindex", "-1"); to.setAttribute("tabindex", "0"); to.focus(); }
        }
        else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.press(at.g, at.D.row.key, e.altKey); }
    }
}
