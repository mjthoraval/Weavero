// Module: the two tabs at the top of the Connections window's right side (connections-window.ts; MJT 2026-12-26, "two tabs ... On
// the Map ... Suggested"): the papers of the map, and the similar ones in none of the user's libraries. Drawn as the switch of
// Zotero's reader sidebar. The diamond among the filter line's kinds is the same switch: one state, which this file reads from
// what the line says and puts into what it is told. The other kinds stay filters, of the map.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvPpTabKey } from "../lib/people-ptab";
import { wvSplitRtl } from "../lib/split-handle";
import type { WvCfState } from "../lib/conn-filter";

export const WV_CONN_TABS = ["map", "similar"] as const;
export type WvConnTab = typeof WV_CONN_TABS[number];
const KIND = "similar";

/** What the filter line shows: `st`, with the diamond lit while its tab is open. */
export function wvConnTabJoin(st: WvCfState, tab: WvConnTab): WvCfState {
    return tab === "map" ? st : { ...st, kinds: { inc: [...st.kinds.inc, KIND], exc: st.kinds.exc } };
}
/** What the line was set to: the filters alone, and the tab its diamond says. */
export function wvConnTabSplit(st: WvCfState): { tab: WvConnTab; st: WvCfState } {
    const { inc, exc } = st.kinds, but = (l: string[]): string[] => l.filter((k) => k !== KIND);
    return { tab: inc.includes(KIND) ? "similar" : "map", st: { ...st, kinds: { inc: but(inc), exc: but(exc) } } };
}

export const WV_CONN_TABS_CSS = `
.wv-conn-tabs { flex: none; box-sizing: border-box; height: 40px; display: flex; align-items: center; gap: 4px; padding: 0 8px; }
.wv-conn-tabs[hidden] { display: none; }
.wv-conn-tab { flex: 0 1 auto; min-width: 0; height: 28px; display: inline-flex; align-items: center; gap: 6px; margin: 0; padding: 0 8px; border: 0; border-radius: 5px; background: none; color: var(--fill-secondary, GrayText); font: inherit; white-space: nowrap; appearance: none; }
.wv-conn-tab:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-tab[aria-selected="true"] { background: var(--fill-quarternary, rgba(128,128,128,0.25)); color: var(--fill-primary, CanvasText); }
.wv-conn-tab:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
.wv-conn-tab > :first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-conn-tab > .wv-conn-tab-n { flex: none; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
`;

/** `n`: how many papers each holds, null where that is not known. */
export interface WvConnTabsOf { tab: WvConnTab; n: Record<WvConnTab, number | null>; tips: Record<WvConnTab, string> }

export class WvConnTabs {
    readonly box: HTMLElement;
    private btns: Record<WvConnTab, { el: HTMLElement; n: HTMLElement }>;
    constructor(side: HTMLElement, pick: (tab: WvConnTab) => void) {
        const doc = side.ownerDocument, box = this.box = wvHtmlEl(doc, "div", "wv-conn-tabs") as HTMLElement;
        side.insertBefore(box, side.firstChild);
        box.setAttribute("role", "tablist");
        box.hidden = true;
        const make = (tab: WvConnTab): { el: HTMLElement; n: HTMLElement } => {
            const el = wvHtmlEl(doc, "button", "wv-conn-tab", undefined, box) as HTMLElement;
            el.dataset.tab = tab;
            el.setAttribute("role", "tab");
            wvHtmlEl(doc, "span", "", wvStr("weavero-conn-tab", { tab }, null), el);
            el.addEventListener("click", () => pick(tab));
            return { el, n: wvHtmlEl(doc, "span", "wv-conn-tab-n", undefined, el) as HTMLElement };
        };
        this.btns = { map: make("map"), similar: make("similar") };
        box.addEventListener("keydown", (e) => {
            const rtl = doc.defaultView!.getComputedStyle(box)!.direction === "rtl", to = e.altKey || e.ctrlKey || e.metaKey ? null : ({ ArrowLeft: rtl ? "similar" : "map", ArrowRight: rtl ? "map" : "similar", Home: "map", End: "similar" } as Record<string, WvConnTab>)[e.key];
            if (!to) return;
            e.preventDefault();
            pick(to);
            this.btns[to].el.focus();
        });
    }
    /** Null: there is nothing to choose, or the paper selected covers both. */
    draw(o: WvConnTabsOf | null): void {
        this.box.hidden = !o;
        if (!o) return;
        for (const tab of WV_CONN_TABS) {
            const { el, n } = this.btns[tab], on = o.tab === tab, count = o.n[tab];
            el.setAttribute("aria-selected", String(on));
            el.tabIndex = on ? 0 : -1;
            el.title = o.tips[tab];
            n.textContent = count === null ? "" : count.toLocaleString(Zotero.locale);
            n.hidden = count === null;
        }
    }
}

/** The two buttons of a narrow window, the map or the list, put into `pages`: a press or an arrow key goes to the other. */
export function wvConnPages(pages: HTMLElement, go: (page: "map" | "list") => void): void {
    pages.setAttribute("role", "radiogroup");
    for (const page of ["map", "list"] as const) {
        const b = wvHtmlEl(pages.ownerDocument, "button", "wv-conn-view", wvStr(page === "map" ? "weavero-conn-map" : "weavero-conn-list", null, null), pages) as HTMLElement;
        b.dataset.page = page;
        b.setAttribute("role", "radio");
        b.addEventListener("click", () => go(page));
        b.addEventListener("keydown", (e) => {
            const next = e.altKey || !e.key.startsWith("Arrow") ? null : wvPpTabKey(["map", "list"] as const, e.key, page, wvSplitRtl(pages));
            if (!next) return;
            e.preventDefault();
            go(next);
            (pages.querySelector(`[data-page="${next}"]`) as HTMLElement).focus();
        });
    }
}
