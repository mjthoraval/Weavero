// Module: the item types of the Library Overview's page, beside its years (libover-view.ts), and what is to be completed: one list under two names,
// with the rows of the four others (libover-rowbox.ts). The reviews stand under the journal articles they are a part of; "Others", at the end of
// their row, keeps the articles that are not reviews. As many rows as the page gives it (lib/libover-plan.ts), always: "+N" shows the rest in the same height, from the last one already seen.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLo } from "../lib/libover-count";
import { WV_LO_REVIEW } from "../lib/libover-types";
import type { WvLoCtx, WvLoRow } from "../lib/libover-types";
import { WvLoRowBox } from "./libover-rowbox";
import type { WvLoBlock, WvLoDrawn, WvLoGroupOf } from "./libover-rowbox";
import { wvLoClickHint, wvLoLackHint, wvLoSmallName, wvLoWhole } from "./libover-small";
import { wvRefsDrawMark } from "./refs";

const ARTICLE = "journalArticle";
type Kind = "type" | "todo";
const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);

export const WV_LO_KINDS_CSS = `
.wv-lo-kinds { min-width: 0; container-type: inline-size; }
.wv-lo-kinds[hidden] { display: none; }
.wv-lo-icon[data-wv-lo-icon="type"] { background-image: url("chrome://zotero/skin/16/universal/page.svg"); }
.wv-lo-icon[data-wv-lo-icon="todo"] { background-image: url("chrome://zotero/skin/16/universal/info.svg"); }
.wv-lo-icon:is([data-wv-lo-icon="type"], [data-wv-lo-icon="todo"]) { background-position: center; background-size: 16px 16px; background-repeat: no-repeat; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; stroke: currentColor; }
/* In a narrow place the name not shown is cut. */
.wv-lo-kinds .wv-lo-side-name { flex: none; }
.wv-lo-kinds .wv-lo-side-name[aria-pressed="false"] { flex: 0 1 auto; min-width: 0; overflow: hidden; }
.wv-lo-kinds .wv-lo-side-name > span { display: block; overflow: hidden; text-overflow: ellipsis; }
/* As wide as in bold, whichever is shown: a press moves no name. */
.wv-lo-kinds .wv-lo-side-name::after { content: attr(data-wv-word); display: block; height: 0; overflow: hidden; visibility: hidden; font-weight: 600; }
.wv-lo-kinds .wv-lo-total:not(:last-child) { display: inline-flex; align-items: center; }
.wv-lo-kinds .wv-lo-total:not(:last-child)::after { content: ""; height: 1em; margin-inline-start: 8px; border-inline-start: 1px solid var(--fill-quarternary); }
/* Narrower, both names whole rather than how many types there are. */
@container (max-width: 235px) { .wv-lo-kinds .wv-lo-total:not(:last-child) { display: none; } }
.wv-lo-kinds .wv-lo-who > .icon { width: 16px; height: 16px; margin: 0; }
.wv-lo-kinds .wv-lo-row[data-wv-lo-key="${WV_LO_REVIEW}"] > .wv-lo-who { width: 32px; justify-content: flex-end; }
.wv-lo-kinds .wv-lo-row[data-wv-lo-key="${WV_LO_REVIEW}"] > .wv-lo-who::before { content: ""; width: 6px; height: 6px; margin-block-start: -5px; border: solid var(--fill-tertiary, GrayText); border-width: 0 0 1px 1px; }
.wv-lo-kinds:-moz-locale-dir(rtl) .wv-lo-row[data-wv-lo-key="${WV_LO_REVIEW}"] > .wv-lo-who::before { border-width: 0 1px 1px 0; }
.wv-lo-list button.wv-lo-others { flex: none; padding: 0 4px; border-radius: 4px; line-height: 1.54em; color: var(--fill-secondary); }
.wv-lo-list button.wv-lo-others:hover { background: var(--fill-quarternary); color: var(--fill-primary); }
.wv-lo-list button.wv-lo-others[aria-pressed="true"] { background: var(--wv-lo-on); color: var(--fill-primary); box-shadow: inset 0 0 0 1px var(--wv-lo-on-line); }
`;

export class WvLoKinds extends WvLoRowBox<WvLoBlock> {
    private open = false;
    private top = 0;
    private kind: Kind | "" = "";
    private shown = 7;

    constructor(box: HTMLElement, private host: { draw(): void }) { super(box); }
    stop(): void { this.open = false; super.stop(); }

    /** The names there are: with nothing chosen, two types at least, something that is missing. */
    private names(c: WvLoCtx): Kind[] {
        const all = wvLoWhole(c), idle = wvLo.state(), on = (g: Kind): boolean => !!(c.st.of[g].inc.length + c.st.of[g].exc.length);
        const types = wvLo.small(c.ix, c.base, all, idle, "type").length, todo = wvLo.small(c.ix, c.base, all, idle, "todo").some((r) => r.n > 0);
        return [...(types > 1 || on("type") ? ["type" as const] : []), ...(todo || on("todo") ? ["todo" as const] : [])];
    }
    private rowsOf(c: WvLoCtx, g: Kind): WvLoRow[] {
        const l = wvLo.small(c.ix, c.base, c.got, c.st, g).map((r) => ({ ...r, name: wvLoSmallName(g, r.key) }));
        if (g === "todo") return l;
        const at = l.findIndex((r) => r.key === WV_LO_REVIEW), [review] = at >= 0 ? l.splice(at, 1) : [null];
        if (review) l.splice(l.findIndex((r) => r.key === ARTICLE) + 1, 0, review);
        return l;
    }
    /** The first ones, and in the last places what is chosen further down. */
    private few(all: WvLoRow[]): { rows: WvLoRow[]; seen: number } {
        const { shown } = this, rows = all.slice(0, shown), held = all.slice(shown).filter((r) => r.state).slice(0, shown);
        for (let i = rows.length - 1; i >= 0 && rows.length + held.length > shown; i--) if (!rows[i].state) rows.splice(i, 1);
        return { rows: [...rows, ...held].slice(0, shown), seen: rows.length };
    }

    /** Is there anything to show? */
    any(c: WvLoCtx): boolean { return this.names(c).length > 0; }
    draw(c: WvLoCtx, shown: number): void {
        this.ctx = c;
        this.shown = shown;
        const names = this.names(c), g = names.includes(c.look.kind) ? c.look.kind : names[0];
        this.box.hidden = !g;
        if (!g) { this.lists = []; this.box.textContent = ""; return; }
        if (g !== this.kind) { this.open = false; this.top = 0; this.kind = g; }
        this.keep(() => this.fill(c, g, names));
    }
    private fill(c: WvLoCtx, g: Kind, names: Kind[]): void {
        const { doc } = c, el = (tag: string, cls: string, text: string | undefined, into: Element): HTMLElement => wvHtmlEl(doc, tag, cls, text, into) as HTMLElement;
        const all = this.rowsOf(c, g), few = this.few(all);
        if (all.length <= few.rows.length) this.open = false;
        const shown = this.open ? all : few.rows, most = Math.max(1, ...all.map((r) => r.n)), part = wvLo.part(c.base, c.got, g);
        this.box.textContent = "";
        const box = el("div", "wv-lo-list", undefined, this.box), x: WvLoBlock = { box, group: g, part, full: part ? most / 0.6 : most, rows: [] };
        box.dataset.wvLoGroup = g;
        this.lists = [x];
        const head = el("div", "wv-lo-list-head", undefined, box);
        el("span", "wv-lo-icon", undefined, head).dataset.wvLoIcon = g;
        // Right after its name, whichever is shown: after both it was read as so many papers to complete. The reviews are no type of their own.
        const total = (): void => { el("span", "wv-lo-total", (g === "type" ? all : this.rowsOf(c, "type")).filter((r) => r.key !== WV_LO_REVIEW).length.toLocaleString(), head); };
        if (names.length > 1) for (const k of names) {
            const b = el("button", "wv-lo-side-name", undefined, head);
            b.dataset.wvWord = el("span", "", say(k === "type" ? "types" : "todo"), b).textContent || "";
            b.setAttribute("aria-pressed", String(k === g));
            b.dataset.wvLoAt = "kind " + k;
            b.addEventListener("click", () => { if (k !== g) c.relook({ kind: k }); });
            if (k === "type") total();
        }
        else { el("span", "wv-lo-list-name", say(g === "type" ? "types" : "todo"), head); if (g === "type") total(); }
        const rows = el("div", "wv-lo-rows", undefined, box);
        rows.setAttribute("role", "group");
        rows.setAttribute("aria-label", say(g === "type" ? "types" : "todo"));
        rows.style.setProperty("--wv-lo-n", String(this.shown));
        if (c.st.of[g].inc.length) rows.dataset.wvLoSome = "1";
        x.rows = shown.map((r, i) => this.row(c, x, r, rows, !i));
        if (!all.length) el("div", "wv-lo-nothing", say(g === "todo" ? "todo-none" : "none"), rows);
        const foot = el("div", "wv-lo-foot", undefined, box);
        if (this.open) {
            rows.dataset.wvLoOpen = "1";
            rows.scrollTop = this.top;
            rows.addEventListener("scroll", () => { this.top = rows.scrollTop; });
        }
        if (!this.open && all.length === shown.length) return;
        const b = el("button", "wv-lo-more", this.open ? say("less") : say("more", { n: all.length - shown.length }), foot);
        b.dataset.wvLoAt = "more " + g;
        b.setAttribute("aria-expanded", String(this.open));
        b.addEventListener("click", () => this.unfold(!this.open, few.seen));
    }
    /** Opened, the last one already seen is the first row and the keys are on the first new one: something new is in sight at once. */
    private unfold(open: boolean, seen: number): void {
        this.open = open;
        this.top = 0;
        this.host.draw();
        const l = this.lists[0], to = open && l ? l.rows[seen] : null, from = to && l.rows[seen - 1];
        if (!to || !from) return;
        (from.el.parentElement as HTMLElement).scrollTop = from.el.offsetTop - l.rows[0].el.offsetTop;
        for (const D of l.rows) D.el.setAttribute("tabindex", D === to ? "0" : "-1");
        to.el.focus({ preventScroll: true });
    }
    private row(c: WvLoCtx, x: WvLoBlock, r: WvLoRow, into: HTMLElement, first: boolean): WvLoDrawn {
        const { doc } = c, el = (tag: string, cls: string, text: string | undefined, at: Element): HTMLElement => wvHtmlEl(doc, tag, cls, text, at) as HTMLElement, e = el("div", "wv-lo-row", undefined, into);
        e.setAttribute("role", "button");
        e.setAttribute("tabindex", first ? "0" : "-1");
        e.dataset.wvLoKey = r.key;
        e.dataset.wvLoAt = x.group + " " + r.key;
        e.setAttribute("aria-pressed", r.state > 0 ? "true" : r.state < 0 ? "mixed" : "false");
        if (r.state) e.dataset.wvLoChosen = String(r.state);
        const who = el("span", "wv-lo-who", undefined, e);
        if (x.group === "type" && r.key !== WV_LO_REVIEW) el("span", "icon icon-css icon-item-type", undefined, who).setAttribute("data-item-type", r.key);
        else if (r.key === "pdf") wvRefsDrawMark(doc, el("span", "wv-lo-fmark", undefined, who), "nopdf", { width: 10, height: 10 }, null);
        const main = el("span", "wv-lo-main", undefined, e), text = el("span", "wv-lo-text", undefined, main);
        el("span", "wv-lo-name", r.name, text);
        const D: WvLoDrawn = { row: r, el: e, n: el("span", "wv-lo-n", undefined, text), bar: el("span", "wv-lo-bar", undefined, main), chart: null, cited: null };
        if (x.group === "type" && r.key === WV_LO_REVIEW) this.others(c, e);
        this.numbers(D, x, c);
        return D;
    }
    /** The articles that are not reviews, by one click and let go of by another. */
    private others(c: WvLoCtx, into: HTMLElement): void {
        const b = wvHtmlEl(c.doc, "button", "wv-lo-others", say("others"), into) as HTMLElement;
        b.dataset.wvLoAt = "others";
        b.setAttribute("aria-pressed", String(wvLo.othersOn(c.st)));
        // Asked of the click itself, once somebody wants to know.
        const told = (): void => { if (!b.title) { b.title = say("others-tip", { n: wvLo.count(c.ix, c.base, wvLo.others({ ...c.st, of: { ...c.st.of, type: { inc: [], exc: [] } } })).papers.length }); b.setAttribute("aria-description", b.title); } };
        for (const t of ["pointerenter", "focus"]) b.addEventListener(t, told);
        b.addEventListener("click", (e) => { e.stopPropagation(); if (e.button === 0) c.set(wvLo.others(c.st)); });
    }

    protected tip(g: WvLoGroupOf, r: WvLoRow, c: WvLoCtx): string[] { return [...super.tip(g, r, c), ...(r.key === WV_LO_REVIEW ? [say("reviews-tip")] : g === "todo" ? [wvLoLackHint(r.key)] : []), wvLoClickHint(c.st, g as Kind, r.key, r.state)]; }
    protected key(e: KeyboardEvent): void {
        if (e.key === "Escape" && this.open) { e.preventDefault(); this.unfold(false, 0); this.box.querySelector<HTMLElement>(".wv-lo-more")?.focus({ preventScroll: true }); return; }
        super.key(e);
    }
}
