// Module: the item types of the Library Overview's page and what is to be completed, in the head of its years (libover-chart.ts): the row every page
// has for them (type-row.ts), the most frequent types as buttons, all of them with their numbers in More; then To Complete, a menu of the same kind
// without buttons of its own: it filters the same papers, by what they lack. Until 2026-12-31 a list with bars beside the years. The reviews stand under
// the journal articles they are a part of, "Others" keeps the articles that are not reviews.
//
// At the end of the head's line where they fit with their names, else on a line of their own under it; there the names go before a button does.

import { wvStr } from "../lib/l10n";
import { wvLo } from "../lib/libover-count";
import { WV_LO_ANY, WV_LO_REVIEW, WV_LO_TODO } from "../lib/libover-types";
import type { WvLoCtx, WvLoRow } from "../lib/libover-types";
import { wvLoLackHint, wvLoSmallName, wvLoWhole } from "./libover-small";
import { WvTypeRow } from "./type-row";
import type { WvTyEntry, WvTyPart } from "./type-row";

const ARTICLE = "journalArticle", OTHERS = "others";
/** The types that have a button before one is chosen. */
const WORDS = 4;
type Kind = "type" | "todo";
const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);
const num = (n: number): string => n.toLocaleString(Zotero.locale || undefined);

export const WV_LO_KINDS_CSS = `
.wv-lo-kinds { flex: none; display: flex; align-items: center; gap: 8px; min-width: 0; margin-inline-start: auto; color: var(--fill-secondary); }
.wv-lo-kinds[hidden] { display: none; }
/* Without the room beside the years: a line of their own. */
.wv-lo-kinds[data-wv-lo-own] { flex: 1 0 100%; --wv-ty-clear: 0; }
.wv-lo-kinds > .wv-ty:not([hidden]) ~ .wv-ty { position: relative; }
.wv-lo-kinds > .wv-ty:not([hidden]) ~ .wv-ty::before { content: ""; position: absolute; inset-block: 2px; inset-inline-start: -5px; width: 1px; background: var(--fill-quarternary); }
`;

export class WvLoKinds {
    private rows: Record<Kind, WvTypeRow>;
    private ctx: WvLoCtx | null = null;
    private seen: ResizeObserver;
    private at: { head: Element | null; w: number } = { head: null, w: 0 };

    /** `tall`: the head of the years has another height. */
    constructor(win: Window, readonly box: HTMLElement, private host: { tall(): void }) {
        this.rows = { type: new WvTypeRow(win, "wv-lo-types-menu"), todo: new WvTypeRow(win, "wv-lo-todo-menu") };
        for (const k of ["type", "todo"] as const) { this.rows[k].el.dataset.wvLoGroup = k; box.append(this.rows[k].el); }
        this.seen = new (win as Window & typeof globalThis).ResizeObserver(() => { const h = box.parentElement; if (h && h.clientWidth && h.clientWidth !== this.at.w) this.fit(); });
    }
    stop(): void { this.seen.disconnect(); this.clear(); }
    clear(): void { this.ctx = null; this.box.hidden = true; for (const r of Object.values(this.rows)) r.close(); }

    /** In the head of the years, `head`. */
    draw(c: WvLoCtx, head: Element | null): void {
        this.ctx = c;
        if (head && this.box.parentElement !== head) head.append(this.box);
        if (head && this.at.head !== head) { this.seen.disconnect(); this.seen.observe(head); this.at = { head, w: 0 }; }
        const types = this.types(c), todo = this.todo(c), chosen = (g: Kind): boolean => c.st.of[g].inc.length + c.st.of[g].exc.length > 0;
        const there: Record<Kind, boolean> = { type: types.entries.filter((e) => !e.under).length > 1 || chosen("type"), todo: todo.entries.length > 0 };
        this.box.hidden = !there.type && !there.todo;
        for (const [k, p] of [["type", types], ["todo", todo]] as const) { const r = this.rows[k]; r.el.hidden = !there[k]; if (there[k]) r.draw(p); else r.close(); }
        this.fit();
    }

    private entry(c: WvLoCtx, g: Kind, r: WvLoRow, now: WvLoRow | undefined, more: Partial<WvTyEntry>): WvTyEntry {
        const state = now ? now.state : 0, n = now ? now.n : 0, shown = state > 0 || (!state && !c.st.of[g].inc.length) ? n : 0, name = wvLoSmallName(g, r.key);
        return {
            key: r.key, name, n: num(r.n), state: state > 0 ? "in" : state < 0 ? "out" : "", none: !n, tip: [wvStr("weavero-people-filter-tile-tip", { value: name, count: r.n }, null)],
            said: shown === r.n ? [] : [wvStr("weavero-people-scope-now", { shown, count: r.n }, null)], ...more,
        };
    }
    private pairs(c: WvLoCtx, g: Kind): Array<[WvLoRow, WvLoRow | undefined]> {
        const now = wvLo.small(c.ix, c.base, c.got, c.st, g), all = wvLo.small(c.ix, c.base, wvLoWhole(c), wvLo.state(), g), keys = new Set(all.map((r) => r.key));
        // One chosen that nothing has here can be let go of.
        return [...all.map((r): [WvLoRow, WvLoRow | undefined] => [r, now.find((x) => x.key === r.key)]), ...now.filter((r) => r.state && !keys.has(r.key)).map((r): [WvLoRow, WvLoRow] => [{ ...r, n: 0 }, r])];
    }
    private part(c: WvLoCtx, g: Kind, p: Pick<WvTyPart, "entries" | "words" | "name" | "more" | "moreTip" | "all">): WvTyPart {
        return { ...p, pick: (key, how) => { const x = this.ctx || c; x.set(key === OTHERS ? wvLo.others(x.st) : wvLo.turn(x.st, g, key, how)); }, clear: () => { const x = this.ctx || c; x.set({ ...x.st, of: { ...x.st.of, [g]: { inc: [], exc: [] } } }); } };
    }
    private types(c: WvLoCtx): WvTyPart {
        const pairs = this.pairs(c, "type"), entries = pairs.filter(([r]) => r.key !== WV_LO_REVIEW).map(([r, now]) => this.entry(c, "type", r, now, { type: r.key })), review = pairs.find(([r]) => r.key === WV_LO_REVIEW), article = pairs.find(([r]) => r.key === ARTICLE);
        if (review) {
            const n = Math.max(0, (article ? article[0].n : 0) - review[0].n), under: WvTyEntry[] = [this.entry(c, "type", review[0], review[1], { under: true })];
            under[0].tip.push(say("reviews-tip"));
            if (n) under.push({ key: OTHERS, name: say("others"), n: num(n), state: wvLo.othersOn(c.st) ? "in" : "", none: false, tip: [say("others-tip", { n })], said: [], under: true, quiet: true });
            entries.splice(entries.findIndex((e) => e.key === ARTICLE) + 1, 0, ...under);
        }
        return this.part(c, "type", { entries, words: WORDS, name: say("types"), more: wvStr("weavero-type-row-more", null, null), moreTip: wvStr("weavero-type-row-more-tip", null, null), all: { name: wvStr("weavero-type-row-all", null, null), n: num(wvLoWhole(c).papers.length) } });
    }
    /** All that lack something first, then each thing that is missing. */
    private todo(c: WvLoCtx): WvTyPart {
        const pairs = this.pairs(c, "todo").filter(([r, now]) => r.n || (now && now.state)), order = (k: string): number => (WV_LO_TODO as readonly string[]).indexOf(k), any = c.st.of.todo, whole = wvLoWhole(c).of.todo.n[WV_LO_TODO.length], held = any.inc.includes(WV_LO_ANY) ? 1 : any.exc.includes(WV_LO_ANY) ? -1 : 0;
        const entries = pairs.sort((a, b) => order(a[0].key) - order(b[0].key)).map(([r, now]) => { const e = this.entry(c, "todo", r, now, {}), hint = wvLoLackHint(r.key); if (hint) e.tip.push(hint); return e; });
        if (whole || held) entries.unshift(this.entry(c, "todo", { ...(pairs[0] || [])[0], key: WV_LO_ANY, n: whole } as WvLoRow, { key: WV_LO_ANY, n: c.got.of.todo.n[WV_LO_TODO.length], state: held } as WvLoRow, {}));
        return this.part(c, "todo", { entries, words: 0, name: say("todo"), more: say("todo"), moreTip: wvStr("weavero-type-row-todo-tip", null, null), all: null });
    }

    /** Decided anew at each drawing and for each width. */
    private fit(): void {
        const { box } = this, head = box.parentElement, { type, todo } = this.rows;
        if (!head || !head.clientWidth || box.hidden) return;
        const was = head.offsetHeight, both = [type, todo].filter((r) => !r.el.hidden);
        this.at.w = head.clientWidth;
        box.removeAttribute("data-wv-lo-own");
        let used = 0;
        for (const e of Array.from(head.children)) { const w = e === box ? 0 : e.getBoundingClientRect().width; if (w) used += w + 8; }
        const show = (words: boolean, k: number): number => { for (const r of both) r.show(words, r === todo ? r.count : k); return box.getBoundingClientRect().width; };
        if (show(true, type.count) > head.clientWidth - used) {
            const room = head.clientWidth;
            let k = type.count;
            if (show(true, k) > room) while (show(false, k) > room && k > 0) k--;
            box.setAttribute("data-wv-lo-own", "");
        }
        if (head.offsetHeight !== was) this.host.tall();
    }
}
/** Where they are drawn: the head of the years in `box`. */
export const wvLoKindsHead = (box: Element): Element | null => box.querySelector(".wv-lo-yr-head");
