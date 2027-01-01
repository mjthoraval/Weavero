// The researcher page's overview as filters of its Publications (ppcols140 part 10; MJT 2026-12-20 15:37: "All the
// top buttons here should work as filters for the list of publications below").
//
// In the Researchers tab's view mode, the block on what your libraries hold (people-pane.ts _wvPeoplePaneWorksSec)
// sits above the Publications table (people-wtable.ts). Its parts filter that table, in the funnel's own state (the
// view's `wk.inc` / `wk.exc`, people.ts WORKS_FILTERS), so the funnel and the overview show the same filters:
//   - the chart: a bar is its year(s) (`year`); Shift+click takes every year from the last one clicked to this one;
//   - the co-author chips (`coauthor`: "Last, First", matched by name, the initials too);
//   - Published in (`venue`, the funnel's Journal);
//   - In collections (`coll`: a collection id, the publications whose copy is in it).
// The gestures are the funnel tiles' and Weavero's chips': a click shows only these (again: shows all), Alt+click
// hides them (a click on hidden ones shows them). The clicks they replace are in each part's right-click menu: Open Researcher Page
// (a co-author with a page), Show in Library (a collection). Latest works and Show All are unchanged. In the side
// pane (no Publications under it) and on a page whose publications are not looked up yet, the parts keep their old
// clicks.
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import { wvAccel } from "../lib/keys";
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvMenuItem } from "../lib/menu";
import { wvFilterStateRules } from "../lib/style";
import { WvRichTip, wvRichTipAt, wvRichTipHide, wvRichTipOf, wvRichTipText, wvRichTipWire } from "../lib/rich-tip";
import { wvPpPopOf } from "./people-popwin";
import { wvPpWorksChartPicks } from "./works-chart";

interface WvZotero {
    debug(s: string): void; isMac?: boolean;
    Collections: { get(id: number): { libraryID: number; name: string; parentID: number | false } | false | null };
    Libraries: { get(id: number): { name?: string } | false | null };
}
declare const Zotero: WvZotero;

/** The funnel's state of a researcher's publications (people.ts WvPpWorksView). */
interface WfWorks { q: string; inc: Record<string, string[]>; exc: Record<string, string[]> }
interface WfView { wheld?: { rec: string; el: Element } | null; wk?: WfWorks; wfAnchor?: string | null }

/** What this file calls on the plugin. */
interface WfHost {
    _wvPeopleViewOf(win: Window): WfView | null;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeopleMenuAt(win: Window, id: string, anchor: Element | null, x: number, y: number, fill: (pop: Element) => void): Element | null;
}
type WfLive = WfHost & _PeopleWfilterMixin;
const live = (): WfLive | null => wvLivePlugin() as WfLive | null;

/** The overview's filter dimensions (people.ts WORKS_FILTERS holds them too). */
export type WvPpWfKey = "year" | "coauthor" | "venue" | "coll" | "kind" | "type";
const MENU_WF = "wv-pp-wfmenu";

/** Each main window's Publications redraw (people.ts _wvPeopleWorksTools: the table drawn again with the filters,
 *  the funnel's dot), set by each draw of the list; gone with the list. */
const draws = new WeakMap<Window, () => void>();
export function wvPpWfSetDraw(win: Window, draw: (() => void) | null) {
    if (draw) draws.set(win, draw); else draws.delete(win);
}

/** The years of a chart bar (one year, or the span a narrow chart groups). */
export function wvPpWfYears(from: number, to: number): string[] {
    const out: string[] = [];
    for (let y = Math.min(from, to); y <= Math.max(from, to); y++) out.push(String(y));
    return out;
}

/** A filter choice: `values` (one part's: a bar's years, a chip's name...) in `cur`, the dimension's included and
 *  excluded values. A click: only these (again: none); Alt+click: hide these; either on hidden ones: they show again
 *  (lib/tri-state.ts); Shift+click on the
 *  chart: every year from `anchor` to these; Ctrl+click (Cmd+click on macOS: `toggle`; psplit140, MJT 2026-12-20
 *  21:55 "The Ctrl+click shortcut should also work to select multiple years"): these added to the ones shown, or
 *  taken out when they all are in -- as a Ctrl+click adds a row to a selection in Zotero's lists. Pure: the specs
 *  call it. */
export function wvPpWfNext(cur: { inc: string[]; exc: string[] }, values: string[], how: { alt?: boolean; range?: string | null; toggle?: boolean }): { inc: string[]; exc: string[] } {
    const has = (list: string[]) => values.length > 0 && values.every((x) => list.includes(x));
    let inc = cur.inc.slice(), exc = cur.exc.slice();
    if (how.alt || (!how.toggle && how.range == null && has(cur.exc))) {
        inc = inc.filter((x) => !values.includes(x));
        exc = has(cur.exc) ? exc.filter((x) => !values.includes(x)) : [...exc, ...values.filter((x) => !exc.includes(x))];
    }
    else if (how.toggle) {
        inc = has(cur.inc) ? inc.filter((x) => !values.includes(x)) : [...inc, ...values.filter((x) => !inc.includes(x))];
        exc = exc.filter((x) => !values.includes(x));
    }
    else if (how.range != null && values.length) {
        const nums = [Number(how.range), ...values.map(Number)].filter((n) => isFinite(n));
        const all = wvPpWfYears(Math.min(...nums), Math.max(...nums));
        inc = all;
        exc = exc.filter((x) => !all.includes(x));
    }
    else {
        const only = inc.length === values.length && has(cur.inc);
        inc = only ? [] : values.slice();
        exc = exc.filter((x) => !values.includes(x));
    }
    return { inc, exc };
}

/** The parts' states, the filter tiles' own rules (lib/style.ts wvFilterStateRules, the Researchers tab's dark theme
 *  by the `wv-ui-dark` class as its funnel's): shown alone, the tiles' blue; hidden, their red slash; each with the
 *  tiles' hover. At rest a part that filters shows the pointer and a hover fill (the chips' old link hover, now
 *  buttons, and the journal / collection rows). A transparent border (its room taken back by the margin) carries
 *  the states' outline, as the tiles' border. A row takes it back under it alone: a margin above is dropped at the
 *  head of a column, and the second column stood 1 px lower than the first. The chart's are works-chart.ts's. */
const WF_PART = ":is(.wv-pp-cochip, .wv-pp-wkrow)";
const WF_STATE = wvFilterStateRules(WF_PART + "[data-wv-pp-fstate=\"in\"]", WF_PART + "[data-wv-pp-fstate=\"out\"]", "class");
export const WV_PP_WF_CSS = `
${WF_PART}[data-wv-pp-wf] { cursor: pointer; border: 1px solid transparent; margin: -1px; }
${WF_PART}[data-wv-pp-wf]:not([data-wv-pp-fstate]):hover { background: var(--fill-quarternary); }
${WF_STATE.light.join("\n")}
${WF_STATE.dark.join("\n")}
.wv-pp-wkrow[data-wv-pp-wf] { border-radius: 4px; margin-top: 0; }
`;

/** The online guide's section on the researcher page's filters (docs/features/researchers.md, {#page-filters}). */
export const WV_PP_WF_DOC = "https://mjthoraval.github.io/Weavero/features/researchers#page-filters";

/** The gestures, one a line, said of "these works" (any part). */
export function wvPpWfHelpTip(): { info: string[]; hints: string[] } {
    return {
        info: [wvStr("weavero-people-wf-help", null, null)],
        hints: [
            wvStr("weavero-people-wf-h-click", null, null),
            wvStr("weavero-people-wf-h-alt", null, null),
            wvStr("weavero-people-wf-h-accel", { platform: Zotero.isMac ? "mac" : "other" }, null),
            wvStr("weavero-people-wf-h-shift", null, null),
            wvStr("weavero-people-wf-h-menu", null, null),
        ],
    };
}

/** The tabs whose tooltip is wired. */
const tipped = new WeakSet<HTMLElement>();

class _PeopleWfilterMixin {
    /** The overview's parts filter the Publications of `el`'s page: a researcher page whose publications are looked up
     *  (the table is there). Else the parts keep their old clicks. */
    _wvPeopleWfOn(win: Window, el: Element): boolean {
        try {
            const page = el.closest("[data-wv-pp-record]");
            if (!page || !draws.has(win)) return false;
            if (page.querySelector("[data-wv-pp-works='openalex']")) return true;
            // The list in its own window (people-popwin.ts): the same researcher's there.
            const pw = wvPpPopOf(win);
            const rec = page.getAttribute("data-wv-pp-record") || "";
            // The page drawn again, its list being read: the one before is still there (people.ts _wvPeopleWorksHold).
            const v = (this as unknown as WfLive)._wvPeopleViewOf(win), held = v && v.wheld;
            if (held && held.rec === rec && held.el.querySelector("[data-wv-pp-works='openalex']")) return true;
            const there = pw ? pw.document.querySelector("[data-wv-pp-record] [data-wv-pp-works='openalex']") : null;
            const pmain = there ? there.closest("[data-wv-pp-record]") : null;
            return !!(pmain && pmain.getAttribute("data-wv-pp-record") === rec);
        }
        catch (e) { return false; }
    }

    /** A part clicked: its values (`values`) in the dimension `key` as the gesture says; the list drawn again, the
     *  funnel's popup too when open, the parts marked. */
    _wvPeopleWfPick(win: Window, key: WvPpWfKey, values: string[], e: MouseEvent | KeyboardEvent | null) {
        const P = this as unknown as WfLive;
        const v = P._wvPeopleViewOf(win);
        if (!v || !v.wk) return;
        const wk = v.wk;
        if (!wk.inc) wk.inc = {};
        if (!wk.exc) wk.exc = {};
        const alt = !!(e && e.altKey);
        // The platform's accelerator (lib/keys.ts wvAccel: Cmd on macOS, where Control-click is the context click).
        const toggle = !alt && !!e && wvAccel(e);
        const range = key === "year" && !toggle && !!(e && e.shiftKey) && v.wfAnchor ? v.wfAnchor : null;
        const next = wvPpWfNext({ inc: wk.inc[key] || [], exc: wk.exc[key] || [] }, values, { alt, range, toggle });
        if (next.inc.length) wk.inc[key] = next.inc; else delete wk.inc[key];
        if (next.exc.length) wk.exc[key] = next.exc; else delete wk.exc[key];
        // The last year clicked or Ctrl+clicked: where a Shift+click's range starts.
        if (key === "year" && !alt && !range) v.wfAnchor = values[0] || null;
        this._wvPeopleWfDrawn(win);
    }

    /** The dimensions `keys` with no value chosen nor hidden. */
    _wvPeopleWfClear(win: Window, ...keys: WvPpWfKey[]) {
        const v = (this as unknown as WfLive)._wvPeopleViewOf(win);
        if (!v || !v.wk) return;
        for (const key of keys) { if (v.wk.inc) delete v.wk.inc[key]; if (v.wk.exc) delete v.wk.exc[key]; }
        this._wvPeopleWfDrawn(win);
    }

    /** No filter chosen, of the overview's or of the funnel's, and no words in the list's search: all their papers. */
    _wvPeopleWfNone(win: Window) {
        const P = this as unknown as WfLive, v = P._wvPeopleViewOf(win);
        if (!v || !v.wk) return;
        const wk = v.wk, pop = wvPpPopOf(win);
        wk.inc = {};
        wk.exc = {};
        v.wfAnchor = null;
        // As its clear icon does (people.ts _wvPeopleWorksTools): the search under the works ends too.
        for (const root of [P._wvPeopleRootOf(win), pop && pop.document]) {
            const field = root ? root.querySelector<HTMLInputElement>("[data-wv-pp-wsearch]") : null;
            if (field && wk.q) { field.value = ""; field.dispatchEvent(new (field.ownerDocument.defaultView as unknown as { Event: typeof Event }).Event("command")); }
        }
        wk.q = "";
        this._wvPeopleWfDrawn(win);
    }

    /** The filters changed: the list drawn again, the funnel's popup when it is open, the parts' marks. */
    _wvPeopleWfDrawn(win: Window) {
        const draw = draws.get(win);
        try { if (draw) draw(); } catch (er) { Zotero.debug("[Weavero] people works filter err: " + (er instanceof Error ? er.message : "")); }
        // The funnel's popup open: its tiles follow (people.ts _wvPeopleWorksFunnelOpen keeps its fill on it).
        // The list's window too (people-popwin.ts): its funnel's popup is in its own document.
        for (const w of [win, wvPpPopOf(win)]) {
            try {
                const pop = w ? w.document.getElementById("wv-pp-wfilter-popup") as (HTMLElement & { _wvFill?: () => void }) | null : null;
                if (pop && pop._wvFill) pop._wvFill();
            }
            catch (er) {}
        }
        this._wvPeopleWfMark(win);
    }

    /** Each part of the overview marked as the filters are: `data-wv-pp-fstate` "in" (shown alone) or "out" (hidden),
     *  its pressed state and its tooltip's last line; the chart says when some years are chosen (the others dimmed). */
    _wvPeopleWfMark(win: Window) {
        try {
            const P = this as unknown as WfLive;
            const root = P._wvPeopleRootOf(win);
            const v = P._wvPeopleViewOf(win);
            if (!root || !v) return;
            const wk = v.wk || { q: "", inc: {}, exc: {} };
            const stateOf = (key: string, vals: string[]): "in" | "out" | "" => {
                const inc = (wk.inc && wk.inc[key]) || [], exc = (wk.exc && wk.exc[key]) || [];
                if (vals.length && vals.every((x) => inc.includes(x))) return "in";
                if (vals.length && vals.every((x) => exc.includes(x))) return "out";
                return "";
            };
            for (const el of Array.from(root.querySelectorAll<HTMLElement>("[data-wv-pp-wf][data-wv-pp-wfv]"))) {
                if (!this._wvPeopleWfOn(win, el)) continue;
                let vals: string[] = [];
                try { vals = JSON.parse(el.getAttribute("data-wv-pp-wfv") || "[]"); } catch (e) {}
                const s = stateOf(el.getAttribute("data-wv-pp-wf") || "", vals);
                if (s) el.setAttribute("data-wv-pp-fstate", s); else el.removeAttribute("data-wv-pp-fstate");
                // Pressed = shown alone. Hidden is not a "mixed" press (that means partly on): not pressed, the state
                // said by the tooltip's last line ("hidden"), the button's description.
                el.setAttribute("aria-pressed", s === "in" ? "true" : "false");
                // Its tooltip's lines (lib/rich-tip.ts), the state with them, for a screen reader.
                const t = this._wvPeopleWfTip(win, el);
                if (t) el.setAttribute("aria-description", wvRichTipText(t));
            }
            for (const host of Array.from(root.querySelectorAll<HTMLElement>("[data-wv-pp-chart][data-wv-pp-wf='year']"))) {
                // The pointer and the gestures' line only where a click filters (review 2026-12-20 17:43: they showed
                // before the publications were looked up).
                const ok = this._wvPeopleWfOn(win, host);
                if (ok) host.setAttribute("data-wv-pp-wfok", "true"); else host.removeAttribute("data-wv-pp-wfok");
                if (!ok) continue;
                const chosen = ((wk.inc && wk.inc.year) || []).length > 0;
                if (chosen) host.setAttribute("data-wv-pp-fon", "true"); else host.removeAttribute("data-wv-pp-fon");
                for (const slot of Array.from(host.querySelectorAll<SVGGElement>(".wv-pp-wkslot"))) {
                    const from = Number(slot.getAttribute("data-wv-pp-year")), to = Number(slot.getAttribute("data-wv-pp-year-to") || from);
                    const s = stateOf("year", wvPpWfYears(from, to));
                    if (s) slot.setAttribute("data-wv-pp-fstate", s); else slot.removeAttribute("data-wv-pp-fstate");
                }
                wvPpWorksChartPicks(host, ((wk.inc && wk.inc.year) || []).map(Number).filter((y) => y > 0).map((y): [number, number] => [y, y]));
            }
            // The gestures, in the Overview tab's tooltip, where the parts filter.
            const tab = root.querySelector<HTMLElement>(".wv-pp-upane > .wv-pp-uhead .wv-pp-ptab[data-wv-pp-ptabof='overview']");
            if (tab) this._wvPeopleWfTabTip(win, tab, !!root.querySelector(".wv-pp-upane [data-wv-pp-wkhead]"));
        }
        catch (e) { Zotero.debug("[Weavero] people works filter mark err: " + (e instanceof Error ? e.message : "")); }
    }

    /** A part of the overview made a filter of `key` with `values`: a click, Enter or Space picks it (Alt too); its
     *  old click (`old`) still runs where the parts do not filter; `menu` fills its right-click menu (null: none). */
    _wvPeopleWfWire(win: Window, el: HTMLElement, key: WvPpWfKey, values: string[], old: (() => void) | null, menu: ((pop: Element) => void) | null) {
        el.setAttribute("data-wv-pp-wf", key);
        el.setAttribute("data-wv-pp-wfv", JSON.stringify(values));
        const pick = (e: MouseEvent | KeyboardEvent) => {
            const lp = live();
            if (!lp) return;
            if (lp._wvPeopleWfOn(win, el)) lp._wvPeopleWfPick(win, key, values, e);
            else if (old) old();
        };
        el.addEventListener("click", (e: MouseEvent) => { if (e.button !== 0) return; e.preventDefault(); pick(e); });
        el.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            pick(e);
        });
        if (menu) {
            el.addEventListener("contextmenu", (e: MouseEvent) => {
                const lp = live();
                if (!lp || !lp._wvPeopleWfOn(win, el)) return;
                e.preventDefault();
                e.stopPropagation();
                lp._wvPeopleWfMenu(win, el, e.screenX, e.screenY, menu);
            });
        }
    }

    /** The readout of the chart's bars (one listener on its box: the bars are drawn again at each width), in the tab
     *  and in the side pane: the bar's year or years, then its works (lib/rich-tip.ts, never a second tooltip: the bars
     *  have no SVG <title>, the chart's label gives every year to a screen reader). It shows AT ONCE and goes from
     *  bar to bar, under the bar read and centred on it, below the chart (over its years; charttip140, MJT 2026-12-22:
     *  as on an OpenAlex author page), so it covers neither the chart nor the text above, inside the page at both ends;
     *  gone when the pointer leaves the chart: a stated departure from the house dwell (design skill §4.6, 500 ms), on MJT's word
     *  (2026-12-20 21:53: "The tooltip should appear immediately for this graph showing the number of publications per
     *  year, same as the OpenAlex page"). The other parts keep the dwell (wvRichTipSet). */
    _wvPeopleChartTipWire(win: Window, host: HTMLElement) {
        let at: Element | null = null;
        host.addEventListener("mousemove", (e: MouseEvent) => {
            const t = e.target as Element | null;
            const slot = t && t.closest ? t.closest(".wv-pp-wkslot") : null;
            const lp = live();
            if (!slot || !lp) { if (at) { at = null; wvRichTipHide(win); } return; }
            if (slot === at) return;
            at = slot;
            lp._wvPeopleChartTipShow(win, slot);
        });
        host.addEventListener("mouseleave", () => { if (at) { at = null; wvRichTipHide(win); } });
        host.addEventListener("mousedown", () => { at = null; });
    }

    /** The readout of the bar `slot`, now. */
    _wvPeopleChartTipShow(win: Window, slot: Element) {
        const tip = this._wvPeopleWfTip(win, slot), svg = slot.closest("svg");
        if (!tip || !svg || !slot.isConnected) return;
        const sr = (slot.querySelector(".wv-pp-wbar") || slot).getBoundingClientRect();
        const page = slot.closest(".wv-pp-pane, .wv-pp-ptop, .wv-pp-main");
        wvRichTipAt(win, tip, svg.getBoundingClientRect(), sr.left + sr.width / 2, slot, page ? page.getBoundingClientRect() : undefined);
    }

    /** The chart's bars as filters of `year`. */
    _wvPeopleWfChartWire(win: Window, host: HTMLElement) {
        host.setAttribute("data-wv-pp-wf", "year");
        host.addEventListener("click", (e: MouseEvent) => {
            if (e.button !== 0) return;
            const t = e.target as Element | null;
            const slot = t && t.closest ? t.closest(".wv-pp-wkslot") : null;
            const lp = live();
            if (!slot || !lp || !lp._wvPeopleWfOn(win, host)) return;
            e.preventDefault();
            const from = Number(slot.getAttribute("data-wv-pp-year")), to = Number(slot.getAttribute("data-wv-pp-year-to") || from);
            if (!isFinite(from)) return;
            lp._wvPeopleWfPick(win, "year", wvPpWfYears(from, to), e);
            // The readout says the bar's new state.
            lp._wvPeopleChartTipShow(win, slot);
        });
    }

    /** The tooltip of a part of the overview, now: what the part was given (people-pane.ts: the year, the co-author, the
     *  journal or the collection, bold; its works after it), and where it filters, instead of what its own click does,
     *  a collection's place in the library and the filter's state when on, as muted lines. No gesture there: they are
     *  said once, by the heading's ⓘ (_wvPeopleWfHelp; MJT 2026-12-20 22:44, "The instructions in the tooltip should
     *  be put in a better centralised place"). */
    _wvPeopleWfTip(win: Window, el: Element): WvRichTip | null {
        try {
            const base = wvRichTipOf(el);
            const part = el.closest("[data-wv-pp-wf]");
            if (!base || !part || !this._wvPeopleWfOn(win, part)) return base;
            const P = this as unknown as WfLive;
            const v = P._wvPeopleViewOf(win);
            const wk = (v && v.wk) || { q: "", inc: {}, exc: {} };
            const key = String(part.getAttribute("data-wv-pp-wf") || "");
            let vals: string[] = [];
            if (key === "year") {
                const from = Number(el.getAttribute("data-wv-pp-year")), to = Number(el.getAttribute("data-wv-pp-year-to") || from);
                if (isFinite(from)) vals = wvPpWfYears(from, isFinite(to) ? to : from);
            }
            else { try { vals = JSON.parse(el.getAttribute("data-wv-pp-wfv") || "[]"); } catch (e) {} }
            const inc = (wk.inc && wk.inc[key]) || [], exc = (wk.exc && wk.exc[key]) || [];
            const st = vals.length && vals.every((x) => inc.includes(x)) ? "only" : vals.length && vals.every((x) => exc.includes(x)) ? "hidden" : "off";
            const notes = (base.notes || []).slice();
            if (key === "coll") {
                try {
                    const c = Zotero.Collections.get(Number(vals[0]));
                    const lib = c ? Zotero.Libraries.get(c.libraryID) : null;
                    // A subcollection: the folders above it, up to its library (MJT 2026-12-20 22:44), in the
                    // collections pane's path style (pane.ts, " › ").
                    const path: string[] = lib && lib.name ? [String(lib.name)] : [];
                    const above: string[] = [];
                    let p = c && c.parentID ? Zotero.Collections.get(c.parentID) : null, g = 0;
                    while (p && g++ < 64) { above.unshift(String(p.name)); p = p.parentID ? Zotero.Collections.get(p.parentID) : null; }
                    if (path.length) notes.push(wvStr("weavero-people-wf-coll-in", { library: path.concat(above).join(" › ") }, null));
                }
                catch (e) {}
            }
            if (st !== "off") notes.push(wvStr("weavero-people-wf-state", { state: st }, null));
            // Its facts only: the gestures are said once, by the Overview tab's tooltip (_wvPeopleWfTabTip; MJT 2026-12-20 22:44,
            // "The instructions in the tooltip should be put in a better centralised place").
            return { ...base, notes, hints: [] };
        }
        catch (e) { return null; }
    }

    /** The gestures of the overview's parts, said once (MJT 2026-12-20 22:44, "a better centralised place"): in the
     *  tooltip of the Overview's tab, under its own words, one line each. Until notetop140 they had an ⓘ, the drawing of the
     *  header's Data Sources; the online guide's section is in the page's ⋮ menu (people.ts _wvPeopleHeadIcons). Where the
     *  parts do not filter (`here` false, a page whose publications are not looked up yet): the tab's own words alone. */
    _wvPeopleWfTabTip(win: Window, tab: HTMLElement, here: boolean) {
        const own = tab.getAttribute("data-wv-pp-tip") || tab.getAttribute("title") || "";
        const on = here && this._wvPeopleWfOn(win, tab), had = tab.hasAttribute("data-wv-pp-tip");
        if (on === had) return;
        if (!on) {
            tab.setAttribute("title", own);
            for (const a of ["data-wv-pp-tip", "aria-description"]) tab.removeAttribute(a);
            return;
        }
        tab.setAttribute("data-wv-pp-tip", own);
        tab.removeAttribute("title");
        tab.setAttribute("aria-description", wvPpWfHelpTip().hints.join("\n"));
        if (tipped.has(tab)) return;
        tipped.add(tab);
        wvRichTipWire(win, tab, () => {
            const words = tab.getAttribute("data-wv-pp-tip");
            if (words === null) return null;
            const t = wvPpWfHelpTip();
            return { info: [...words.split("\n"), ...t.info], hints: t.hints };
        });
    }

    /** A part's right-click menu, under the pointer (`x`, `y`: screen) or at the part (the keyboard). */
    _wvPeopleWfMenu(win: Window, el: Element, x: number, y: number, fill: (pop: Element) => void): Element | null {
        const P = this as unknown as WfLive;
        return P._wvPeopleMenuAt(win, MENU_WF, x || y ? null : el, x, y, fill);
    }

    /** One entry of a part's menu: `l10n` its label's message, `run` what it does. */
    _wvPeopleWfMenuItem(win: Window, pop: Element, l10n: string, act: string, run: () => void) {
        wvMenuItem(win.document, { l10n: { id: l10n }, attrs: { "data-wv-pp-wfmenu": act }, onCommand: run }, pop);
    }
}

const _wfDescriptors = Object.getOwnPropertyDescriptors(_PeopleWfilterMixin.prototype);
delete (_wfDescriptors as { constructor?: unknown }).constructor;
export const peopleWfilterMethods = _wfDescriptors;
