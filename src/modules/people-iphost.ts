// Whose item pane it is. The pane of a paper that Weavero draws (people-ipane.ts, people-ipform.ts, its look: people-ipcss.ts) is one part with two
// places: beside a researcher's Publications, and beside or under the papers of the Library Overview (libover-ipane.ts; MJT 2026-12-29 23:14, "Also
// put the item pane next to the items list at the bottom"). What differs from one place to the other is asked of the pane's host: which tab asks,
// what is said with no paper or several, how the pane is folded and where that is kept. A pane that names no host is the Researchers'.
// The folds of its sections and the section it opens at are the pane's own, the same in both.

import { wvSetBoolAttr } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import type { WvPpWorkRowLike } from "./people-ipane";

/** The stand-in "reader" the References' functions take (refs.ts _wvRefsMenu / _wvRefsAct): a tab of a window, no citing paper. */
export interface WvIpCtx { wvLib: boolean; itemID: number; _window: Window; tabID: string | null; type: string }

export interface WvIpHost {
    ctx(win: Window): WvIpCtx;
    /** The pane's name for a screen reader. */
    label(): string;
    /** What it says with no paper: how many the list shows, once that is known (`n`). */
    none(ip: HTMLElement): { text: string; n: number | null };
    /** What it says with `n` papers selected. */
    many(n: number): string;
    /** Folded to its icons: is it, fold it or back, tell the page around it. */
    shut(): boolean;
    setShut(win: Window, on: boolean): void;
    mark(ip: Element, on: boolean): void;
    /** The paper again, once the library of a copy is loaded. */
    fresh(r: WvPpWorkRowLike): WvPpWorkRowLike;
    /** "Why relevant" has a place in it. */
    why: boolean;
    /** The page of a researcher of yours, asked for at an author's mark. */
    person(win: Window, id: string): void;
    /** Something to say over the paper. */
    over?(head: HTMLElement): void;
}

/** The Researchers' pane collapsed to its side navigation: one setting for every page and window. */
export const WV_PP_IPSHUT_PREF = "weavero.people.ipaneShut";

/** The Researchers' own. */
export const wvPpIpHost: WvIpHost = {
    ctx: (win) => (wvLivePlugin() as unknown as { _wvPeopleIpCtx(win: Window): WvIpCtx })._wvPeopleIpCtx(win),
    label: () => wvStr("weavero-people-ip-label", null, null),
    none: (ip) => {
        // Zotero's empty item pane says how many items the list shows ("N items in this view", item-pane-message-unselected): how many publications,
        // once the table is drawn (people.ts redraws it).
        const host = ip.parentElement ? ip.parentElement.querySelector(".wv-pp-wtable") : null;
        const n = host && !host.hasAttribute("data-wv-pp-wempty") ? Number(host.getAttribute("data-wv-pp-wshown")) : NaN;
        return isFinite(n) ? { text: wvStr("weavero-people-ip-count", { count: n }, null), n } : { text: wvStr("weavero-people-ip-empty", null, null), n: null };
    },
    many: (count) => wvStr("weavero-people-ip-selected", { count }, null),
    shut: () => Zotero.Prefs.get(WV_PP_IPSHUT_PREF) === 1,
    setShut: (win, on) => { const lp = wvLivePlugin() as unknown as { _wvPpIfShut(win: Window, on: boolean): void } | null; if (lp) lp._wvPpIfShut(win, on); },
    mark: (ip, on) => { const sec = ip.closest("[data-wv-pp-sec]"); if (sec) wvSetBoolAttr(sec, "data-wv-pp-ipshut", on); },
    fresh: (r) => Object.assign({}, r, (wvLivePlugin() as unknown as { _wvPeopleWorkInfo(w: WvPpWorkRowLike["w"], ids: number[] | null): Partial<WvPpWorkRowLike> })._wvPeopleWorkInfo(r.w, r.ids)),
    why: true,
    person: (win, id) => {
        const lp = wvLivePlugin() as unknown as { _wvOpenHostWin?(win: Window): Window | null; _wvPeopleTableOpen(win: Window, id: string, edit: boolean): void } | null;
        if (lp) lp._wvPeopleTableOpen((lp._wvOpenHostWin && lp._wvOpenHostWin(win)) || win, id, false);
    },
};

const hosts: WeakMap<Element, WvIpHost> = new WeakMap();
export const wvIpHostSet = (ip: Element, h: WvIpHost): void => { hosts.set(ip, h); };
export const wvIpHostOf = (ip: Element | null): WvIpHost => (ip && hosts.get(ip)) || wvPpIpHost;
