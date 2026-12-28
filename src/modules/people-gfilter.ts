// What filters the Grants tab of a researcher's page (people-gtable.ts), on the line of the lower part's tabs (people-ptools.ts): the filter
// tiles, the search, the funnel with its popup, and the chips of what is chosen, under that line (grantstab141; the tiles: taboneline150, MJT
// 2026-12-26, on that line's empty middle). One state for all of them (lib/people-gtable.ts WvPpGtView), so they always agree.
//   - The tiles are Weavero's own (constants.ts .wv-scope-count): a click shows only these, Alt+click hides them, again lets them go; the
//     count beside, where it comes from in the tooltip. Theirs, To Check, In Their Papers -- the table's sections --, then Running Now: the
//     grants whose years hold this one. Only a tile that tells something: none that holds every grant, or none.
//   - The funnel has the same choices, and the funders.
//
// Mixed onto WeaveroPlugin.prototype beside people-gtable.ts (index.ts). Specs: test/people-gtable.spec.js, unit/people-gtable.unit.ts.

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvDismissOff, wvOutsideClick } from "../lib/dismiss";
import { wvPopupFocus, wvPopupKeys, wvPopupKeysOff } from "../lib/popup-keys";
import { wvChipFocusKeep, wvFilterChipEl } from "../lib/filter-chip";
import { wvFilterTileFocus } from "../lib/filter-tile";
import { WvSfSel, wvSfClick } from "../lib/people-srcfilter";
import { WvPpGtGroup, WvPpGtRow, WvPpGtTileKey, WvPpGtView, wvPpGtChosen, wvPpGtFunders, wvPpGtPress, wvPpGtTiles } from "../lib/people-gtable";
import { wvFunnelStemEl } from "./constants";

/** What this file calls on the plugin. */
interface GfHost {
    _wvWireTag(): string;
    _wvPeopleTabOf(win: Window): { id: string } | null;
    _wvPeopleTabSelected(win: Window): boolean;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPpGtData(win: Window, id: string): { rows: WvPpGtRow[] };
    _wvPpGtView(win: Window, id: string): WvPpGtView;
    _wvPpGtAgain(win: Window): void;
}
type GfLive = GfHost & _PeopleGfilterMixin;
const live = (): GfLive | null => wvLivePlugin() as GfLive | null;

export const WV_PP_GT_POPUP = "wv-pp-gfilter-popup";
const GT_ESC = "lazy:pp-gfilter-esc";
const NONE: Pick<WvPpGtView, "by" | "part" | "now"> = { by: { inc: [], exc: [] }, part: { inc: [], exc: [] }, now: "" };
type GtPopup = HTMLElement & { _wvFill?: () => void; _wvRec?: string };
interface GfState { dismiss?: () => void }
const open = new WeakMap<Window, GfState>();

export const wvPpGtYear = (): number => new Date().getFullYear();
/** The words of a section, the same on its head, its tile and in the funnel; "now": the grants running. */
export const wvPpGtKindText = (k: WvPpGtTileKey): string => wvStr("weavero-people-grants-kind", { group: k }, null);
/** What is in it, and who says so. */
export const wvPpGtKindTip = (k: WvPpGtTileKey): string => (k === "probable" ? wvStr("weavero-people-grants-probable-tip", null, null) : k === "papers" ? wvStr("weavero-people-grants-papers-tip", null, null)
    : wvStr("weavero-people-grants-kind-tip", { group: k, year: String(wvPpGtYear()) }, null));
const fieldText = (f: "part" | "now"): string => wvStr("weavero-people-grants-field", { field: f }, null);
const funderText = (k: string): string => k || wvStr("weavero-people-filter-unknown", null, null);

export const WV_PP_GF_CSS = `
#${WV_PP_GT_POPUP} .wv-filter-options { flex-direction: column; flex-wrap: nowrap; }
#${WV_PP_GT_POPUP} .wv-pp-gfopt { display: flex; align-items: center; gap: 10px; width: 100%; text-align: start; }
#${WV_PP_GT_POPUP} .wv-pp-gfopt > .wv-pp-flab { flex: 1 1 auto; }
`;

/** The popup of `win` gone with its keys; `keep`: not when it is that researcher's. */
export function wvPpGfilterDrop(win: Window, keep?: string) {
    const p = win.document.getElementById(WV_PP_GT_POPUP) as GtPopup | null, st = open.get(win);
    if (keep !== undefined && p && p._wvRec === keep) return;
    if (st) wvDismissOff(st, "dismiss");
    open.delete(win);
    wvPopupKeysOff(win, GT_ESC);
    if (p) p.remove();
}

/** `el` marked as chosen ("in"), left out ("out") or neither. */
function mark(el: HTMLElement, state: "" | "in" | "out") {
    if (state === "in") el.dataset.selected = "true";
    if (state === "out") el.dataset.excluded = "true";
    el.setAttribute("aria-pressed", state === "in" ? "true" : state === "out" ? "mixed" : "false");
}
const stateOf = (sel: WvSfSel, k: string): "" | "in" | "out" => (sel.inc.includes(k) ? "in" : sel.exc.includes(k) ? "out" : "");

class _PeopleGfilterMixin {
    /** The tools of researcher `id`'s grants: the search and the funnel, as the Publications' toolbar has them; the tiles: _wvPpGtMarks. */
    _wvPpGtTools(win: Window, id: string): HTMLElement {
        const doc = win.document, gv = (this as unknown as GfLive)._wvPpGtView(win, id);
        const tb = wvHtmlEl(doc, "div", "toolbar wv-pp-tb wv-pp-wtools", undefined) as HTMLElement;
        const grp = wvHtmlEl(doc, "div", "wv-pp-wsgroup", undefined, wvHtmlEl(doc, "div", "zotero-items-toolbar wv-pp-tbrow", undefined, tb));
        const search = doc.createXULElement("search-textbox") as XULElement & { value: string };
        search.className = "wv-pp-search";
        const words = wvStr("weavero-people-grants-search", null, "placeholder");
        for (const [k, x] of [["data-wv-pp-gsearch", "true"], ["data-wv-pp-focus", "gt-search"], ["placeholder", words], ["aria-label", words]]) search.setAttribute(k, x);
        if (gv.q) search.setAttribute("value", gv.q);
        grp.appendChild(search);
        try { if (gv.q && search.value !== gv.q) search.value = gv.q; } catch (e) {}   // ignored: the attribute above holds the words already
        const onSearch = () => { const q = String(search.value || ""), lp = live(); if (!lp) return; const g = lp._wvPpGtView(win, id); if (q !== g.q) { g.q = q; lp._wvPpGtAgain(win); } };
        search.addEventListener("input", onSearch);
        search.addEventListener("command", onSearch);
        const tip = wvStr("weavero-people-grants-funnel-tip", null, null);
        const f = wvHtmlEl(doc, "button", "wv-pp-funnel", undefined, grp) as HTMLButtonElement;
        for (const [k, x] of [["type", "button"], ["data-wv-pp-gfunnel", "true"], ["data-wv-pp-focus", "gt-funnel"], ["aria-haspopup", "dialog"], ["aria-expanded", doc.getElementById(WV_PP_GT_POPUP) ? "true" : "false"], ["aria-label", tip], ["title", tip]]) f.setAttribute(k, x);
        const img = doc.createXULElement("image") as XULElement;
        img.className = "wv-pp-funnel-icon";
        img.setAttribute("src", "chrome://zotero/skin/16/universal/filter.svg");
        const drop = doc.createXULElement("image") as XULElement;
        drop.className = "toolbarbutton-menu-dropmarker";
        f.append(img, wvFunnelStemEl(doc), drop);
        f.addEventListener("click", (e: MouseEvent) => {
            const lp = live();
            if (e.button !== 0 || !lp) return;
            if (doc.getElementById(WV_PP_GT_POPUP)) lp._wvPpGtFunnelClose(win, true); else lp._wvPpGtFunnelOpen(win, id);
        });
        return tb;
    }

    /** What is chosen, shown everywhere it can be changed: the tiles of the tools `tb`, the funnel's mark, the chips in `bar`, the popup. */
    _wvPpGtMarks(win: Window, bar: HTMLElement | null, tb: HTMLElement, id: string) {
        const gv = (this as unknown as GfLive)._wvPpGtView(win, id), f = tb.querySelector<HTMLElement>(".wv-pp-funnel"), on = wvPpGtChosen(gv);
        this._wvPpGtTiles(win, tb, id);
        if (bar) this._wvPpGtChips(win, bar, f, id);
        if (f) { f.classList.toggle("wv-pp-funnel-active", on); wvSetBoolAttr(f, "data-wv-pp-active", on); }
        const pop = win.document.getElementById(WV_PP_GT_POPUP) as GtPopup | null;
        if (pop && pop._wvFill) pop._wvFill();
    }

    /** The filter tiles, before the search; none beside a list without one. */
    _wvPpGtTiles(win: Window, tb: HTMLElement, id: string) {
        const P = this as unknown as GfLive, doc = win.document, group = tb.querySelector<HTMLElement>(".wv-pp-wsgroup"), had = tb.querySelector<HTMLElement>(".wv-pp-gtiles");
        const ae = doc.activeElement, key = had && ae && had.contains(ae) ? ae.getAttribute("data-wv-pp-ttile") : null;
        if (had) had.remove();
        if (!group || group.hidden) return;
        const tiles = wvPpGtTiles(P._wvPpGtData(win, id).rows, P._wvPpGtView(win, id), wvPpGtYear());
        if (!tiles.length) return;
        const box = wvHtmlEl(doc, "span", "wv-scope-counts wv-pp-gtiles", undefined) as HTMLElement;
        box.setAttribute("role", "group");
        box.setAttribute("aria-label", wvStr("weavero-people-grants-funnel-tip", null, null));
        // A grant is in one of the sections: one card. The years are another question: a card of their own.
        const card = () => wvHtmlEl(doc, "span", "wv-scope-kinds wv-scope-or-group", undefined, box), parts = tiles.some((t) => t.k !== "now") ? card() : null;
        for (const t of tiles) {
            const word = wvPpGtKindText(t.k), c = wvHtmlEl(doc, "span", "wv-scope-count", undefined, t.k === "now" || !parts ? card() : parts) as HTMLElement;
            wvHtmlEl(doc, "span", undefined, word, c);
            wvHtmlEl(doc, "span", "wv-scope-count-n", String(t.n), c);
            for (const [k, x] of [["data-wv-pp-ttile", t.k], ["data-wv-pp-focus", "gt-tile-" + t.k], ["role", "button"], ["tabindex", "0"], ["aria-label", word + " " + t.n]]) c.setAttribute(k, x);
            c.setAttribute("title", [wvStr("weavero-people-filter-tile-tip", { value: word, count: t.n }, null), wvPpGtKindTip(t.k), wvStr("weavero-scope-toggle-hint", { state: t.state === "in" ? "only" : t.state === "out" ? "hidden" : "off" }, null)].join("\n"));
            mark(c, t.state);
            const press = (e: MouseEvent | KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); const lp = live(); if (lp) lp._wvPpGtSet(win, id, wvPpGtPress(lp._wvPpGtView(win, id), t.k, e.altKey)); };
            c.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) press(e); });
            c.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") press(e); });
        }
        group.before(box);
        const to = key ? box.querySelector<HTMLElement>("[data-wv-pp-ttile='" + key + "']") || box.querySelector<HTMLElement>("[data-wv-pp-ttile]") : null;
        if (to) to.focus();
    }

    /** What is chosen, as chips under the line of the tools; `f`: the funnel, which takes the keys of a chip that goes. */
    _wvPpGtChips(win: Window, bar: HTMLElement, f: HTMLElement | null, id: string) {
        const doc = win.document, gv = (this as unknown as GfLive)._wvPpGtView(win, id), refocus = wvChipFocusKeep(bar, () => f);
        bar.textContent = "";
        const set = (p: Partial<typeof NONE>) => { const lp = live(); if (lp) lp._wvPpGtSet(win, id, p); };
        const chip = (at: string, side: "in" | "out", field: string, value: string, remove: () => void) => {
            const el = wvFilterChipEl(doc, {
                field, op: wvStr(side === "out" ? "weavero-filter-chip-op-is-not" : "weavero-filter-chip-op-is"),
                fillValue: (seg) => { seg.textContent = value; },
                tip: wvStr("weavero-people-grants-funnel-tip", null, null),
                removeTip: wvStr("weavero-filter-chip-remove-tip"),
                keys: true, remove,
                edit: () => { const lp = live(); if (lp && !doc.getElementById(WV_PP_GT_POPUP)) lp._wvPpGtFunnelOpen(win, id); },
            });
            el.setAttribute("data-wv-pp-gfchip", side);
            el.setAttribute("data-wv-pp-gfchipof", at);
            bar.appendChild(el);
        };
        const lists: Array<["part" | "by", string, (k: string) => string]> = [["part", fieldText("part"), (k) => wvPpGtKindText(k as WvPpGtGroup)], ["by", wvStr("weavero-people-gcol", { col: "by" }, null), funderText]];
        for (const [at, field, words] of lists) {
            const sel = gv[at];
            if (sel.inc.length) chip(at, "in", field, sel.inc.map(words).join(", "), () => set({ [at]: { inc: [], exc: sel.exc } }));
            if (sel.exc.length) chip(at, "out", field, sel.exc.map(words).join(", "), () => set({ [at]: { inc: sel.inc, exc: [] } }));
        }
        if (gv.now) chip("now", gv.now, fieldText("now"), wvPpGtKindText("now"), () => set({ now: "" }));
        bar.hidden = !wvPpGtChosen(gv);
        if (!bar.hidden) {
            const c = wvHtmlEl(doc, "button", "wv-filter-clear", wvStr("weavero-filter-bar-clear-all"), bar);
            c.setAttribute("type", "button");
            c.title = wvStr("weavero-filter-bar-clear-all-tip");
            c.addEventListener("click", (e: Event) => { e.stopPropagation(); set(NONE); });
        }
        refocus();
    }

    /** `p` chosen, the rest of the filter as it was. */
    _wvPpGtSet(win: Window, id: string, p: Partial<typeof NONE>) {
        const P = this as unknown as GfLive, gv = P._wvPpGtView(win, id), copy = (s: WvSfSel): WvSfSel => ({ inc: s.inc.slice(), exc: s.exc.slice() });
        if (p.by) gv.by = copy(p.by);
        if (p.part) gv.part = copy(p.part);
        if (p.now !== undefined) gv.now = p.now;
        P._wvPpGtAgain(win);
    }

    _wvPpGtFunnelOpen(win: Window, id: string) {
        const P = this as unknown as GfLive, doc = win.document, t = P._wvPeopleTabOf(win), box = t ? doc.getElementById(t.id) : null;
        const at = (): HTMLElement | null => { const root = P._wvPeopleRootOf(win); return root ? root.querySelector<HTMLElement>("[data-wv-pp-gfunnel]") : null; };
        const anchor = at();
        if (!box || !anchor) return;
        this._wvPpGtFunnelClose(win);
        const p = wvHtmlEl(doc, "div", undefined, undefined, box) as GtPopup;
        p.id = WV_PP_GT_POPUP;
        p._wvRec = id;
        p.setAttribute("data-wv-tag", P._wvWireTag());
        p.setAttribute("role", "dialog");
        p.setAttribute("aria-label", wvStr("weavero-people-grants-funnel-tip", null, null));
        wvPopupKeys({ win, key: GT_ESC, panel: p, tag: String(P._wvWireTag()), active: () => { const lp = live(); return !!lp && lp._wvPeopleTabSelected(win); }, close: () => { const lp = live(); if (lp) lp._wvPpGtFunnelClose(win, true); } });
        anchor.setAttribute("aria-expanded", "true");
        const st: GfState = {};
        open.set(win, st);
        // The chips and the tiles change the same choice: the popup stays, and follows.
        st.dismiss = wvOutsideClick({ panel: p, owner: this, keep: () => { const root = P._wvPeopleRootOf(win); return [at(), ...(root ? [root.querySelector("[data-wv-pp-gfbar]"), root.querySelector(".wv-pp-gtiles")] : [])].filter(Boolean); }, onOutside: () => { const lp = live(); if (lp) lp._wvPpGtFunnelClose(win); } });
        const fill = () => {
            const lp = live();
            if (!lp) return;
            const refocus = wvFilterTileFocus(p, ["data-wv-pp-gfby", "data-wv-pp-gfpart"]), y = p.scrollTop;
            const rows = lp._wvPpGtData(win, id).rows, gv = lp._wvPpGtView(win, id), set = (x: Partial<typeof NONE>) => { const l2 = live(); if (l2) l2._wvPpGtSet(win, id, x); };
            p.textContent = "";
            const top = wvHtmlEl(doc, "div", "wv-filter-top-bar", undefined, p);
            wvHtmlEl(doc, "span", "wv-filter-top-hint", wvStr("weavero-people-filter-hint", null, null), top);
            const clear = wvHtmlEl(doc, "button", "wv-filter-clear-btn", wvStr("weavero-people-filter-clear-all", null, null), top), close = wvHtmlEl(doc, "button", "wv-filter-clear-icon", undefined, top);
            const shut = wvStr("weavero-people-filter-clear-close", null, null);
            for (const [k, x] of [["title", shut], ["aria-label", shut], ["type", "button"]]) close.setAttribute(k, x);
            clear.setAttribute("type", "button");
            clear.addEventListener("click", (e: Event) => { e.stopPropagation(); set(NONE); });
            close.addEventListener("click", (e: Event) => { e.stopPropagation(); set(NONE); const l2 = live(); if (l2) l2._wvPpGtFunnelClose(win, true); });
            if (!wvPpGtChosen(gv)) { clear.style.visibility = "hidden"; close.style.visibility = "hidden"; }
            const block = (title: string): HTMLElement => {
                const sec = wvHtmlEl(doc, "div", "wv-pp-fsec wv-filter-or-group", undefined, p);
                wvHtmlEl(doc, "span", undefined, title, wvHtmlEl(doc, "div", "wv-pp-fhead", undefined, sec));
                return wvHtmlEl(doc, "div", "wv-filter-options", undefined, sec) as HTMLElement;
            };
            const option = (opts: HTMLElement, attr: string, key: string, words: string, n: number, state: "" | "in" | "out", pick: (alt: boolean) => void) => {
                const b = wvHtmlEl(doc, "button", "wv-filter-opt wv-pp-fchip wv-pp-gfopt", undefined, opts) as HTMLElement;
                b.setAttribute("type", "button");
                b.setAttribute(attr, key);
                mark(b, state);
                wvHtmlEl(doc, "span", "wv-pp-flab", words, b);
                wvHtmlEl(doc, "span", "wv-pp-fn", String(n), b);
                b.addEventListener("click", (e: MouseEvent) => { e.stopPropagation(); pick(e.altKey); });
            };
            const tiles = wvPpGtTiles(rows, gv, wvPpGtYear());
            for (const f of ["part", "now"] as const) {
                const own = tiles.filter((x) => (x.k === "now") === (f === "now")), opts = own.length ? block(fieldText(f)) : null;
                for (const x of opts ? own : []) option(opts as HTMLElement, "data-wv-pp-gfpart", x.k, wvPpGtKindText(x.k), x.n, x.state, (alt) => set(wvPpGtPress(gv, x.k, alt)));
            }
            const funders = block(wvStr("weavero-people-gcol", { col: "by" }, null));
            for (const f of wvPpGtFunders(rows)) option(funders, "data-wv-pp-gfby", f.by, funderText(f.by), f.n, stateOf(gv.by, f.by), (alt) => set({ by: wvSfClick(gv.by, f.by, alt) }));
            p.scrollTop = y;
            refocus();
        };
        p._wvFill = fill;
        fill();
        const fr = anchor.getBoundingClientRect(), br = box.getBoundingClientRect(), w = p.getBoundingClientRect().width || 330;
        // Over the funnel when there is more room there: the pane is at the window's bottom.
        const under = br.bottom - fr.bottom - 12, over = fr.top - br.top - 12, up = under < 220 && over > under;
        p.style.left = Math.round(Math.max(8, Math.min(fr.left - br.left, br.width - w - 8))) + "px";
        if (up) p.style.bottom = Math.round(br.bottom - fr.top + 4) + "px"; else p.style.top = Math.round(fr.bottom - br.top + 4) + "px";
        p.style.maxHeight = Math.max(120, Math.round(up ? over : under)) + "px";
        wvPopupFocus(p);
    }

    _wvPpGtFunnelClose(win: Window, focus?: boolean) {
        wvPpGfilterDrop(win);
        const root = (this as unknown as GfLive)._wvPeopleRootOf(win), b = root ? root.querySelector<HTMLElement>("[data-wv-pp-gfunnel]") : null;
        if (!b) return;
        b.setAttribute("aria-expanded", "false");
        if (focus) b.focus({ preventScroll: true });
    }
}

const _gfDescriptors = Object.getOwnPropertyDescriptors(_PeopleGfilterMixin.prototype);
delete (_gfDescriptors as { constructor?: unknown }).constructor;
export const peopleGfilterMethods = _gfDescriptors;
