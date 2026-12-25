// The filter by source of Weavero's long item-pane lists (list-filter.ts): Citing Papers' today (MJT 2026-12-23
// 21:17, "For the Citing papers, also add a filter by source"); a list has it by handing its sources
// (WvLfList.src), so References could take the same.
//
//   - The funnel is Weavero's (lib/funnel.ts), at the place its rule gives it: the search field open, it ends the
//     field's line; closed, it is in the head right before the magnifier while the filter is on (a lit funnel is
//     never hidden) or its popup is open, else it is not there.
//   - Its popup is a researcher's page's (people-srcfilter.ts), the same tiles and gestures: a click shows only
//     that source's rows, Alt+click hides them (lib/list-filter.ts wvLfSourcePass). It is drawn in the window's own
//     document, over the pane.
//   - A list whose rows all come from one source has no funnel, as Weavero's other funnels leave out a group of one
//     value; a filter that is on keeps it.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { wvOutsideClick, wvReachableDocs } from "../lib/dismiss";
import { wvPopupFocus, wvPopupKeys, wvPopupKeysOff } from "../lib/popup-keys";
import { wvFilterTileFocus } from "../lib/filter-tile";
import { wvFunnelBoxCss, wvFunnelHtmlParts } from "../lib/funnel";
import { WvSfSel, wvSfClick, wvSfOn } from "../lib/people-srcfilter";
import { wvShFit } from "../lib/section-head";

/** One source: how many rows of the whole list it gives, and what it is (its tile's tooltip). */
export interface WvLsSource { key: string; name: string; tip: string; count: number }
/** What a list hands: its sources in their order, the choice, and what a choice does. */
export interface WvLsFilter { sources: WvLsSource[]; sel: WvSfSel | null; set: (sel: WvSfSel | null) => void }

export const WV_LS_BUTTON = "wv-ls-funnel";
/** A list has the funnel from this many rows on. */
export const WV_LS_MIN_ROWS = 8;
export const WV_LS_POPUP_ID = "wv-ls-popup";
const LS_ESC = "lazy:ls-esc";
const ON = "wv-ls-on";
const sel2 = "." + WV_LS_BUTTON + "." + WV_LS_BUTTON;

export const WV_LS_CSS = `
${wvFunnelBoxCss(sel2, "." + ON)}
/* As high as the search field and the head's buttons: the head keeps its height, the dot its place on the icon. */
${sel2} { height: 22px; margin: 0; color: inherit; fill: currentColor; appearance: none; }
${sel2}.${ON}::after { top: 2px; }
${sel2}[aria-expanded="true"] { background: var(--fill-quarternary, rgba(128,128,128,0.3)); }
${sel2}:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: -1px; }
.wv-lf-bar:has(> .${WV_LS_BUTTON}) { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 4px; }
#${WV_LS_POPUP_ID} { position: fixed; z-index: 2147483000; box-sizing: border-box; display: flex; flex-direction: column; gap: 6px; width: max-content; min-width: 200px; max-width: 300px; padding: 8px;
  overflow: auto; border-radius: 6px; border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.35)); background: var(--material-toolbar, Canvas); color: var(--fill-primary, CanvasText);
  box-shadow: 0 4px 16px rgba(0,0,0,0.25); font-size: 12px; outline: none; }
#${WV_LS_POPUP_ID} .wv-ls-sec { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
#${WV_LS_POPUP_ID} .wv-ls-head { font-size: 10px; opacity: 0.75; text-transform: uppercase; letter-spacing: 0.04em; }
#${WV_LS_POPUP_ID} .wv-ls-opts { display: flex; flex-direction: column; gap: 4px; }
#${WV_LS_POPUP_ID} .wv-ls-opt { width: 100%; margin: 0; text-align: start; }
#${WV_LS_POPUP_ID} .wv-ls-opt > .wv-ls-name { flex: 1 1 auto; min-width: 0; }
#${WV_LS_POPUP_ID} .wv-ls-opt > .wv-ls-n { flex: none; opacity: 0.65; font-variant-numeric: tabular-nums; }
`;

/** The last filter handed for a section's body: the popup reads it when it is filled. */
const latest: WeakMap<Element, WvLsFilter> = new WeakMap();
interface Open { body: Element; panel: HTMLElement; fill: () => void; place: () => void; stop: () => void }
const opens: Map<Document, Open> = new Map();

const tagOf = (): string => { const lp = wvLivePlugin() as { _wvWireTag?(): string } | null; return lp && lp._wvWireTag ? String(lp._wvWireTag()) : ""; };
const secOf = (body: Element): Element | null => body.closest("collapsible-section");
const buttonOf = (body: Element): HTMLElement | null => { const s = secOf(body); return s ? s.querySelector<HTMLElement>("." + WV_LS_BUTTON) : null; };
const seen = (el: Element | null): boolean => !!el && el.isConnected && el.getClientRects().length > 0;

/** The sources a funnel is for: more than one, or one that is chosen or hidden. */
const useful = (f: WvLsFilter | null): f is WvLsFilter => !!f && (wvSfOn(f.sel) || f.sources.filter((s) => s.count > 0).length > 1);

/** The funnel of `body`'s section as `f` says (null: none), in its place; the open popup filled again. `field`: the
 *  search field is open. Nothing is touched while nothing changed: the view runs at every draw. */
export function wvLsSync(body: Element, f: WvLsFilter | null, field: boolean): void {
    const doc = body.ownerDocument, sec = secOf(body);
    if (!sec) return;
    const open = opens.get(doc), mine = open && open.body === body ? open : null;
    let b = buttonOf(body);
    if (b && b.getAttribute("data-wv-tag") !== tagOf()) { b.remove(); b = null; }
    if (!useful(f)) {
        latest.delete(body);
        if (mine) wvLsClose(doc);
        if (b) { b.remove(); wvShFit(body); }
        return;
    }
    latest.set(body, f);
    const on = wvSfOn(f.sel);
    if (!field && !on && !mine) { if (b) { b.remove(); wvShFit(body); } return; }
    if (!b) b = build(body);
    const head = sec.querySelector(":scope > .head"), bar = body.querySelector(":scope > .wv-lf-bar");
    const before = field ? null : head && (head.querySelector(":scope > .wv-lf-toggle") || head.querySelector(":scope > .twisty"));
    const host = field ? bar : head;
    if (host && (b.parentNode !== host || (before && b.nextElementSibling !== before))) {
        const had = doc.activeElement === b;
        host.insertBefore(b, before);
        if (had) b.focus({ preventScroll: true });
        wvShFit(body);
    }
    b.classList.toggle(ON, on);
    say(b, f);
    if (mine) { mine.fill(); mine.place(); }
}

/** What the funnel `b` does and, while it is on, the sources it shows or hides: its light alone said that it filters
 *  (addrest141, 2026-12-24). Guard: test/cited-by.spec.js. */
function say(b: HTMLElement, f: WvLsFilter): void {
    const lines = [wvStr("weavero-lf-source-tip", null, null)], sel = f.sel;
    for (const s of sel ? f.sources : []) {
        const exclude = sel.exc.includes(s.key);
        if (exclude || sel.inc.includes(s.key)) lines.push(wvStr("weavero-filter-pill-tip", { exclude: exclude ? "yes" : "no", kind: wvStr("weavero-people-srcf-field", null, null), value: s.name }, null));
    }
    const words = { "aria-label": lines.join(", "), title: lines.join("\n") };
    for (const [k, v] of Object.entries(words)) if (b.getAttribute(k) !== v) b.setAttribute(k, v);
}

function build(body: Element): HTMLElement {
    const doc = body.ownerDocument;
    const b = wvHtmlEl(doc, "button", WV_LS_BUTTON) as HTMLElement;
    b.setAttribute("type", "button");
    b.setAttribute("data-wv-tag", tagOf());
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-expanded", "false");
    const parts = wvFunnelHtmlParts(doc);
    b.append(parts.icon, parts.arrow);
    // The head folds its section on a click, and on Enter and Space (collapsibleSection.js): the funnel keeps its own.
    const press = (e: Event) => { e.preventDefault(); e.stopPropagation(); if (!wvLivePlugin()) return; if (opens.get(doc)?.body === body) wvLsClose(doc, true); else wvLsOpen(body); };
    b.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) press(e); });
    b.addEventListener("keydown", (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") press(e);
        else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); }
    });
    b.addEventListener("contextmenu", (e: Event) => { e.stopPropagation(); });
    return b;
}

/** The popup, under the funnel. */
export function wvLsOpen(body: Element): void {
    const doc = body.ownerDocument, win = doc.defaultView, anchor = buttonOf(body);
    if (!win || !anchor || !doc.documentElement) return;
    wvLsClose(doc);
    const p = wvHtmlEl(doc, "div", undefined, undefined, doc.documentElement) as HTMLElement;
    p.id = WV_LS_POPUP_ID;
    p.setAttribute("data-wv-tag", tagOf());
    p.setAttribute("role", "dialog");
    p.setAttribute("aria-label", wvStr("weavero-lf-source-tip", null, null));
    const fill = () => {
        const f = latest.get(body);
        if (!f) return;
        const refocus = wvFilterTileFocus(p, ["data-wv-ls-src"]);
        p.textContent = "";
        const set = (s: WvSfSel | null) => { const now = latest.get(body); if (wvLivePlugin() && now) now.set(s); };
        const top = wvHtmlEl(doc, "div", "wv-filter-top-bar", undefined, p);
        wvHtmlEl(doc, "span", "wv-filter-top-hint", wvStr("weavero-people-filter-hint", null, null), top);
        const clear = wvHtmlEl(doc, "button", "wv-filter-clear-btn", wvStr("weavero-people-filter-clear-all", null, null), top) as HTMLElement;
        clear.setAttribute("type", "button");
        clear.addEventListener("click", (e: Event) => { e.stopPropagation(); set(null); });
        const close = wvHtmlEl(doc, "button", "wv-filter-clear-icon", undefined, top) as HTMLElement;
        const words = wvStr("weavero-people-filter-clear-close", null, null);
        close.setAttribute("type", "button");
        close.setAttribute("title", words);
        close.setAttribute("aria-label", words);
        close.addEventListener("click", (e: Event) => { e.stopPropagation(); set(null); wvLsClose(doc, true); });
        if (!wvSfOn(f.sel)) { clear.style.visibility = "hidden"; close.style.visibility = "hidden"; }
        const sec = wvHtmlEl(doc, "div", "wv-ls-sec wv-filter-or-group", undefined, p);
        wvHtmlEl(doc, "div", "wv-ls-head", wvStr("weavero-people-srcf-field", null, null), sec);
        const opts = wvHtmlEl(doc, "div", "wv-ls-opts", undefined, sec);
        for (const s of f.sources) {
            const inc = !!f.sel && f.sel.inc.includes(s.key), exc = !!f.sel && f.sel.exc.includes(s.key);
            if (!s.count && !inc && !exc) continue;
            const t = wvHtmlEl(doc, "button", "wv-filter-opt wv-ls-opt", undefined, opts) as HTMLElement;
            t.setAttribute("type", "button");
            t.setAttribute("data-wv-ls-src", s.key);
            t.setAttribute("title", s.tip);
            t.setAttribute("aria-pressed", inc ? "true" : exc ? "mixed" : "false");
            if (inc) t.dataset.selected = "true";
            if (exc) t.dataset.excluded = "true";
            wvHtmlEl(doc, "span", "wv-ls-name", s.name, t);
            wvHtmlEl(doc, "span", "wv-ls-n", s.count.toLocaleString(), t);
            t.addEventListener("click", (e: MouseEvent) => { e.stopPropagation(); set(wvSfClick(f.sel, s.key, e.altKey)); });
        }
        refocus();
    };
    // Under the funnel, its end at the funnel's; above it when the window ends first.
    const place = () => {
        const b = buttonOf(body);
        if (!b || !seen(b)) return;
        const r = b.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, W = win.innerWidth, H = win.innerHeight;
        const rtl = win.getComputedStyle(b).direction === "rtl";
        p.style.left = Math.round(Math.max(8, Math.min(rtl ? r.left : r.right - w, W - w - 8))) + "px";
        p.style.top = Math.round(r.bottom + 4 + h > H - 8 && r.top - 4 - h >= 8 ? r.top - 4 - h : r.bottom + 4) + "px";
    };
    // The funnel gone from the screen (another tab, the pane closed) takes its popup with it; moved, the popup follows.
    let ro: ResizeObserver | null = null;
    const follow = () => { if (seen(body)) place(); else wvLsClose(doc); };
    if (win.ResizeObserver) { ro = new win.ResizeObserver(follow); ro.observe(body); }
    const onScroll = (e: Event) => { if (!p.contains(e.target as Node | null)) follow(); };
    win.addEventListener("scroll", onScroll, true);
    win.addEventListener("resize", follow);
    const owner = wvLivePlugin() as object | null;
    const undo = wvOutsideClick({ panel: p, docs: wvReachableDocs(doc), owner, keep: () => [buttonOf(body)].filter(Boolean), onOutside: () => wvLsClose(doc) });
    wvPopupKeys({ win, key: LS_ESC, panel: p, tag: tagOf(), active: () => seen(body), close: () => wvLsClose(doc, true) });
    opens.set(doc, { body, panel: p, fill, place, stop: () => {
        if (ro) ro.disconnect();
        win.removeEventListener("scroll", onScroll, true);
        win.removeEventListener("resize", follow);
        undo();
        wvPopupKeysOff(win, LS_ESC);
    } });
    anchor.setAttribute("aria-expanded", "true");
    fill();
    place();
    wvPopupFocus(p);
}

/** The popup of `doc` closed; `focus`: the keyboard back on its funnel -- else on the magnifier, a funnel that is
 *  not on goes when the field is closed. */
export function wvLsClose(doc: Document, focus = false): void {
    const o = opens.get(doc);
    if (!o) return;
    opens.delete(doc);
    o.stop();
    o.panel.remove();
    const b = buttonOf(o.body), f = latest.get(o.body) || null;
    if (b) b.setAttribute("aria-expanded", "false");
    const field = !!o.body.querySelector(":scope > .wv-lf-bar > .wv-lf-qline");
    wvLsSync(o.body, f, field);
    if (!focus) return;
    const to = buttonOf(o.body) || secOf(o.body)?.querySelector<HTMLElement>(":scope > .head > .wv-lf-toggle");
    if (to) try { to.focus({ preventScroll: true }); } catch (e) {}
}

/** A section's body goes: its popup with it. */
export function wvLsDrop(body: Element): void {
    for (const [doc, o] of opens) if (o.body === body) wvLsClose(doc);
    latest.delete(body);
}

/** destroy(): `body`'s funnel and popup gone. */
export function wvLsRemove(body: Element): void {
    wvLsDrop(body);
    const b = buttonOf(body);
    if (b) b.remove();
}
