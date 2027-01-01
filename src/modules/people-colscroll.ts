/**
 * The two columns of a researcher's page, each scrolling by itself (MJT 2026-12-31: "I would put different scrollbars on the
 * left and on the right"): the profile at the start, the Overview, Notes or Sources disagree at the end, under their row of tabs,
 * which stays. Until then one scroll (`.wv-pp-ptop`) moved both.
 *
 * Only where the columns stand side by side (over 900 px of page) and are all there is above the Publications: candidates to
 * pick, or a section under both (the You page's citing papers), keep the one scroll (`data-wv-pp-cols` not set); so does one
 * column. Each part's place is in the view (`colAt`), for the researcher shown: a drawing, a tab, a fold and the edit mode
 * give it back; another researcher starts at the top.
 */
import { wvLivePlugin } from "../lib/live";
import { wvTimeout } from "../lib/timers";
import type { WvPpView } from "./people";

/** The places of the parts that scroll, for the page of researcher `rec`. */
export interface WvPpColAt { rec: string; at: Partial<Record<Part, number>> }
type Part = "top" | "left" | "right" | "disagree";
const PARTS: Record<Exclude<Part, "top">, string> = { left: ".wv-pp-track-profile", right: ".wv-pp-overview", disagree: ".wv-pp-decide" };
const PAGE = ".wv-pp-main[data-wv-pp-psplit]";

const T = ".wv-pp-main[data-wv-pp-psplit]:not([data-wv-pp-pstate=\"max\"]) > .wv-pp-ptop[data-wv-pp-cols]";
const U = T + " > .wv-pp-tracks > .wv-pp-track-main > .wv-pp-upane";
/** The upper part holds still and its padding is the columns': a text scrolled passes to its edges, as before. A column keeps
 *  the room of its scrollbar (`scrollbar-gutter`), so that nothing changes width when the bar comes. The right one's stands in
 *  the page's own 18 px of margin (--wv-pp-gut: its width here, 0 where the system draws it over the text). No
 *  overscroll-behavior: past a column's end the wheel can only move the page, which scrolls in a window too low for both parts. */
export const WV_PP_COLSCROLL_CSS = `
@container wvpage (min-width: 900.02px) {
  ${T} { display: flex; flex-direction: column; overflow: hidden; padding-block: 0; }
  ${T} > * { flex: none; }
  ${T} > :first-child:not(.wv-pp-tracks) { margin-top: 6px; }
  ${T} > .wv-pp-tracks { flex: 1 1 0; min-height: 0; padding-bottom: 0; grid-template-rows: minmax(0, 1fr); align-items: stretch; }
  /* The line between them ends where their content does, over the control of the line below. */
  ${T} > .wv-pp-tracks > .wv-split { margin-block: 6px 12px; }
  ${T} > .wv-pp-tracks > .wv-pp-track-profile { box-sizing: border-box; min-height: 0; overflow: hidden auto; scrollbar-gutter: stable; background: var(--material-background, Canvas);
    margin-inline-start: -18px; padding-block: 6px 12px; padding-inline-start: 18px; }
  ${T} > .wv-pp-tracks > .wv-pp-track-main { position: static; display: flex; flex-direction: column; min-height: 0; background: var(--material-background, Canvas); }
  ${U} { flex: 1 1 0; box-sizing: border-box; min-height: 0; height: auto; max-height: none; display: flex; flex-direction: column; padding-top: 6px; }
  ${U}[data-wv-pp-utab="notes"] { padding-bottom: 14px; }
  ${U} > .wv-pp-uhead { flex: none; position: relative; top: 0; }
  ${U} > :is(.wv-pp-overview, .wv-pp-decide) { box-sizing: border-box; min-height: 0; overflow: hidden auto; scrollbar-gutter: stable; background: var(--material-background, Canvas);
    margin-inline: -6px -18px; padding-block: 0 12px; padding-inline: 6px max(0px, 18px - var(--wv-pp-gut, 0px)); }
  ${U} > .wv-pp-overview { flex: 1 1 0; }
  ${U} > .wv-pp-overview :is(button, [role="button"], [tabindex]) { scroll-margin-top: 4px; }
  ${T} > .wv-pp-tracks > .wv-pp-track-profile::after, ${U} > .wv-pp-overview::after { content: ""; display: block; height: var(--wv-pp-ufoot, 0px); }
  ${T} > .wv-pp-tracks[data-wv-pp-colfold] { grid-template-rows: auto minmax(0, 1fr); }
  ${T} > .wv-pp-tracks[data-wv-pp-colfold] > .wv-pp-track-profile { overflow: visible; margin-inline-start: 0; padding-block: 6px 0; padding-inline-start: 0; }
  ${T} > .wv-pp-tracks[data-wv-pp-colfold] > .wv-pp-track-main > .wv-pp-upane { padding-top: 0; }
}
`;

/** Whether `el` is on screen and scrolls what does not fit. */
const scrolls = (el: Element): boolean => { const w = el.ownerDocument.defaultView; return !!w && el.getClientRects().length > 0 && /^(auto|scroll)$/.test(w.getComputedStyle(el).overflowY); };

/** What moves when `el`, in the upper part of a page, is scrolled: its column, or the whole part. null: nothing does (the row
 *  of tabs over the right column). */
export function wvPpColOf(el: Element): HTMLElement | null {
    const top = el.closest<HTMLElement>(".wv-pp-ptop");
    if (!top || scrolls(top)) return top;
    const col = el.closest<HTMLElement>(Object.values(PARTS).join(", "));
    return col && scrolls(col) ? col : null;
}

/** The elements given their place already: one drawn or shown again is at its top until then. */
const placed = new WeakSet<Element>();
/** A place the content was not long enough for yet: where it stopped is not where the user left it. */
const short = new WeakMap<Element, { want: number; got: number }>();

const viewOf = (win: Window): WvPpView | null => { const P = wvLivePlugin() as { _wvPeopleViewOf(w: Window): WvPpView | null } | null; return P ? P._wvPeopleViewOf(win) : null; };
const partsOf = (page: Element): Array<[Part, HTMLElement]> => {
    const top = page.querySelector<HTMLElement>(":scope > .wv-pp-ptop");
    if (!top) return [];
    const out: Array<[Part, HTMLElement]> = [["top", top]];
    for (const k of Object.keys(PARTS) as Array<keyof typeof PARTS>) { const el = top.querySelector<HTMLElement>(PARTS[k]); if (el) out.push([k, el]); }
    return out;
};

/** Where the parts of the page in `root` are scrolled, kept in its view `v`. */
export function wvPpColsTake(root: Element | null, v: WvPpView | null): void {
    const page = root && root.querySelector(PAGE), rec = page && page.getAttribute("data-wv-pp-record");
    if (!page || !v || !rec) return;
    const s = v.colAt && v.colAt.rec === rec ? v.colAt : (v.colAt = { rec, at: {} });
    for (const [k, el] of partsOf(page)) {
        if (!placed.has(el) || !scrolls(el)) continue;
        const p = short.get(el), y = el.scrollTop;
        if (p && Math.abs(y - p.got) < 1) continue;
        short.delete(el);
        s.at[k] = y;
    }
}

/** The parts of the page in `root` that came on screen since the last time, where they were. */
export function wvPpColsBack(root: Element | null, v: WvPpView | null): void {
    if (!v) return;
    // No researcher open (the list): the next one, the same too, from the top.
    if (!v.sel) { v.colAt = null; return; }
    const page = root && root.querySelector(PAGE);
    if (!page) return;
    const s = v.colAt && v.colAt.rec === page.getAttribute("data-wv-pp-record") ? v.colAt : null;
    for (const [k, el] of partsOf(page)) {
        if (!scrolls(el)) { placed.delete(el); continue; }
        if (placed.has(el)) continue;
        placed.add(el);
        const want = (s && s.at[k]) || 0;
        if (el.scrollTop !== want) el.scrollTop = want;
        const got = el.scrollTop;
        if (got >= want - 1) continue;
        // The libraries' lists come a moment later (a timer): there then.
        const p = { want, got };
        short.set(el, p);
        wvTimeout(() => {
            if (!el.isConnected || short.get(el) !== p || Math.abs(el.scrollTop - got) >= 1) return;
            el.scrollTop = want;
            if (el.scrollTop >= want - 1) short.delete(el);
        }, 60);
    }
}

/** The columns of the page's upper part `top`, once it is made: whether each scrolls by itself, and their places followed. */
export function wvPpColsPlace(win: Window, top: HTMLElement): void {
    if (!top.querySelector(":scope > :is(.wv-pp-cands, [data-wv-pp-sec])")) top.setAttribute("data-wv-pp-cols", "true");
    const page = top.parentElement, root = page && page.parentElement;
    if (!page || !root) return;
    const gut = (): void => {
        const el = partsOf(page).find(([k, e]) => (k === "right" || k === "disagree") && scrolls(e));
        if (el) top.style.setProperty("--wv-pp-gut", el[1].offsetWidth - el[1].clientWidth + "px");
    };
    gut();
    const ro = new win.ResizeObserver(() => { if (page.isConnected && wvLivePlugin()) { gut(); wvPpColsBack(root, viewOf(win)); } });
    const seen = (): void => { if (page.isConnected) wvPpColsTake(root, viewOf(win)); };
    for (const [, el] of partsOf(page)) { ro.observe(el); el.addEventListener("scroll", seen, { passive: true }); }
}
