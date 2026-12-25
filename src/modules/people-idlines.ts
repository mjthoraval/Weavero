// The lines of Identifiers and Profiles that do more than show an id (gsqrow141, MJT 2026-12-23 11:41 "Should the Google
// profile go to the identifiers and profiles together?"): on a researcher's page, Google Scholar's line holds the question
// about a profile nobody confirmed (people-scholar.ts), Add, its form, Read, and what went wrong. Until then all this stood
// over the Publications and took their room; their toolbar keeps the figures. Semantic Scholar's line (MJT 11:45 "Is semantic
// scholar also a profile page, or only bibliographic database?": both) is made here alone: the author number their papers led
// to, or the button that asks.
//
// Drawn with the page from the cache in memory, so nothing moves afterwards; once more after the cache's first read.
//
// Mixed onto WeaveroPlugin.prototype after people-scholar.ts (index.ts).

import { wvStr } from "../lib/l10n";
import { wvNetOn } from "../lib/net-gate";
import { wvHtmlEl } from "../lib/dom";
import { wvFocusKeep } from "../lib/focus-keep";
import { wvLivePlugin } from "../lib/live";
import { wvPpCacheOf, wvPpS2Off } from "../lib/people-asked";
import { WV_PP_ID_ROWS, WvPpRecord, wvPpScholarOf } from "../lib/people-record";
import { WvPpS2, WvPpWork, wvPpScholarLinks } from "../lib/people-sources";
import { WvPpScholarAsk, WvPpScholarCheck, wvPpScholarAsks } from "../lib/people-gscheck";
import { WvSfSel, wvSfPass } from "../lib/people-srcfilter";
import { wvMenuItem } from "../lib/menu";
import { wvPpSrcName, wvPpSrcOffNote, wvPpSrcOrder } from "./people-srctip";

declare const Zotero: { debug(s: string): void };

interface IlCache { v?: number; works?: WvPpWork[]; scholarChecks?: Record<string, WvPpScholarCheck>; s2?: WvPpS2 | null;
    /** Semantic Scholar's records the user rejected, as the record's own `s2off` (lib/people-asked.ts wvPpS2Off): here too, moved
     *  from `s2`, for the versions that read the cache alone. */
    s2off?: WvPpS2[]; asked?: Record<string, { date: string; found: boolean }> }
interface IlS2Status { busy?: boolean; msg?: string; tip?: string; noKey?: boolean; waits?: boolean }
interface IlView { pageEdit?: boolean; src?: unknown; ime?: Element | null; imeDraw?: boolean }
interface IlHost {
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPeopleCacheRead(id: string): Promise<IlCache | null>;
    _wvPeopleSave(recs: WvPpRecord[]): Promise<boolean>;
    _wvPpCacheMem?: Map<string, IlCache | null>;
    _wvPeopleSrcfOf(win: Window, id: string): WvSfSel | null;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeopleSplitFolded(win: Window): boolean;
    _wvPeopleSplitFoldSet(win: Window, on: boolean): void;
    _wvPeoplePsplitState(win: Window): string;
    _wvPeoplePsplitSet(win: Window, s: "" | "fold" | "max"): void;
    _wvPeopleCardsFolded(): Set<string>;
    _wvPeopleCardsFoldSet(win: Window, keys: Set<string>): void;
    _wvPeopleScholarLine(win: Window, row: HTMLElement, rec: WvPpRecord, q: WvPpScholarAsk, o: { edit?: boolean; busy?: boolean }): void;
    _wvPeopleScholarRead(id: string): Promise<boolean>;
    _wvPeopleProfileAsk(win: Window, what: { id: string; at: "gs" | "ids" } | null): void;
    /** The form open for `id` on Google Scholar's line, drawn into `parent`; false when none is (people.ts). */
    _wvPeopleProfileFormAt(win: Window, parent: HTMLElement, rec: WvPpRecord, at: "gs"): boolean;
    _wvPpGsStatus?: Map<string, { busy: boolean; msg: string }>;
    _wvPpS2Status?: Map<string, IlS2Status>;
    _wvPeopleS2FromTab(id: string): Promise<unknown>;
    _wvPeopleS2KeyLink(parent: HTMLElement, focus?: string): HTMLElement;
    _wvPeopleS2StopButton(parent: HTMLElement, id: string, focus?: string): HTMLElement;
    _wvPeopleCacheWrite(id: string, doc: IlCache): Promise<void>;
    _wvPeopleWorksForget(id: string): void;
    _wvPeopleRenderAll(): void;
    _wvPeopleLinkTip(el: Element, url: string | null, o: { from?: string; text?: string }): void;
    _wvPeopleVtextKeys(vt: HTMLElement): void;
    _wvPeopleOpenMenu(win: Window, anchor: Element, id: string, fill: (pop: Element) => void): void;
    _launchURL(url: string): void;
}
type IlLive = IlHost & _PeopleIdLinesMixin;
const live = (): IlLive | null => wvLivePlugin() as IlLive | null;

/** In the People tab's sheet (people.ts). The line of a value with its question: the id, the mark, the buttons; the
 *  buttons go under the id together when the line is too narrow. */
export const WV_PP_IL_CSS = `
.wv-pp-sec[hidden] { display: none; }
.wv-pp-il { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 6px; flex: 1 1 100%; min-width: 0; }
.wv-pp-il-msg { flex: 0 1 auto; min-width: 0; font-size: 0.92em; overflow-wrap: anywhere; }
.wv-pp-fvals > .wv-pp-gsask { flex: 1 0 100%; box-sizing: border-box; margin: 2px 0 4px; }
/* A very narrow page, or a narrow one with large text (em: the page's own text): the names over the values, which else had
   no room left beside them. */
@container (max-width: 20em) {
  .wv-pp-main[data-wv-pp-mode="view"] [data-wv-pp-sec="ids"] .wv-pp-facts { grid-template-columns: minmax(0, 1fr); }
  .wv-pp-main[data-wv-pp-mode="view"] [data-wv-pp-sec="ids"] .wv-pp-fvals { margin-bottom: 5px; }
}
`;

class _PeopleIdLinesMixin {
    /** What `sec`, the Identifiers and Profiles of `rec` in the page, holds besides the ids. A `sec` with nothing to show is
     *  given hidden, and shown here when a line comes. */
    _wvPeopleIdLines(win: Window, sec: HTMLElement, rec: WvPpRecord, v: IlView) {
        const P = this as unknown as IlLive, id = rec.id, mem = P._wvPpCacheMem;
        this._wvPeopleIdLinesDraw(win, sec, id, v);
        // Nothing to show at all: no card.
        const end = () => { if (sec.hidden) sec.remove(); };
        if (mem && mem.has(id)) { end(); return; }
        P._wvPeopleCacheRead(id).then(() => {
            const lp = live();
            if (!lp || !sec.isConnected) return;
            // An input method is composing in the form: drawn, with the page, when it has done (people.ts _wvPeopleImeWatch).
            if (v.ime && v.ime.isConnected && sec.contains(v.ime)) { v.imeDraw = true; return; }
            // An address being typed in the form keeps the caret. Guard: test/people-profiles.spec.js.
            const focus = wvFocusKeep(sec);
            lp._wvPeopleIdLinesDraw(win, sec, id, v);
            focus();
            end();
        })
            .catch((e: unknown) => Zotero.debug("[Weavero] people id lines err: " + ((e as Error | null)?.message || "no message")));
    }

    _wvPeopleIdLinesDraw(win: Window, sec: HTMLElement, id: string, v: IlView) {
        const P = this as unknown as IlLive;
        const rec = P._wvPeopleGetRec(id), grid = sec.querySelector<HTMLElement>(":scope > .wv-pp-facts");
        if (!rec || !grid) return;
        for (const el of Array.from(grid.querySelectorAll("[data-wv-pp-il]"))) el.remove();
        const cache = wvPpCacheOf(rec, (P._wvPpCacheMem && P._wvPpCacheMem.get(id)) || null), sel = P._wvPeopleSrcfOf(win, id);
        this._wvPeopleIdLineScholar(win, grid, rec, cache, v, sel);
        if (wvSfPass(sel, ["s2"])) this._wvPeopleIdLineS2(win, grid, rec, cache, v);
        if (grid.firstChild) sec.hidden = false;
    }

    /** The values' box of line `key`: the one of its ids, else a new one, its name before it, at its place in the order. */
    _wvPeopleIdLineOf(win: Window, grid: HTMLElement, key: string, order: readonly string[]): HTMLElement {
        const had = grid.querySelector<HTMLElement>(":scope > [data-wv-pp-fact='" + key + "']");
        if (had) return had;
        const doc = win.document, at = order.indexOf(key);
        const next = Array.from(grid.querySelectorAll<HTMLElement>(":scope > [data-wv-pp-flabel]")).find((l) => { const i = order.indexOf(l.getAttribute("data-wv-pp-flabel") || ""); return i < 0 || i > at; }) || null;
        const lab: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-flabel", wvPpSrcName(key), undefined), vals: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-fvals", undefined, undefined);
        lab.setAttribute("data-wv-pp-flabel", key);
        for (const el of [lab, vals]) { el.setAttribute("data-wv-pp-il", key); grid.insertBefore(el, next); }
        return vals;
    }

    /** A compact button of a line. */
    _wvPeopleIdLineBtn(win: Window, parent: HTMLElement, act: string, text: string, tip: string, fn: (lp: IlLive) => void): HTMLButtonElement {
        const b: HTMLButtonElement = wvHtmlEl(win.document, "button", "wv-pp-vbtn", wvStr(text, null, null), parent);
        b.type = "button";
        b.setAttribute("data-wv-pp-act", act);
        b.setAttribute("data-wv-pp-focus", "il-" + act);
        b.setAttribute("title", wvStr(tip, null, null));
        b.addEventListener("click", () => { const lp = live(); if (lp) fn(lp); });
        return b;
    }

    /** Google Scholar: the questions, on their ids; out of the edit mode, Add when no profile is known (its form in its
     *  place), Read for one that is theirs, and what Google said. */
    _wvPeopleIdLineScholar(win: Window, grid: HTMLElement, rec: WvPpRecord, cache: IlCache | null, v: IlView, sel: WvSfSel | null) {
        const P = this as unknown as IlLive, doc = win.document;
        const st = P._wvPpGsStatus && P._wvPpGsStatus.get(rec.id), busy = !!(st && st.busy);
        const asks = wvPpScholarAsks(rec, cache && cache.scholarChecks);
        for (const row of Array.from(grid.querySelectorAll<HTMLElement>(":scope > [data-wv-pp-fact='scholar'] > .wv-pp-val"))) {
            const link = row.querySelector(":scope > .wv-pp-vtext"), q = asks.find((a) => a.user === row.getAttribute("data-value"));
            if (link) link.setAttribute("data-wv-pp-focus", "id-scholar");
            if (q) P._wvPeopleScholarLine(win, row, rec, q, { edit: !!v.pageEdit, busy });
        }
        if (v.pageEdit || !wvSfPass(sel, ["scholar"])) return;
        const user = wvPpScholarOf(rec), known = !!cache && Array.isArray(cache.works) && cache.works.length > 0, msg = st ? st.msg : "";
        const unsure = asks.length > 0 && wvPpScholarLinks(rec).length > 0;
        const at = () => this._wvPeopleIdLineOf(win, grid, "scholar", WV_PP_ID_ROWS);
        const part = (vals: HTMLElement): HTMLElement => { const el: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-il", undefined, vals); el.setAttribute("data-wv-pp-il", "scholar"); return el; };
        const form: HTMLElement = wvHtmlEl(doc, "div", undefined, undefined, undefined), open = P._wvPeopleProfileFormAt(win, form, rec, "gs");
        if (!user && (known || open)) {
            const b = this._wvPeopleIdLineBtn(win, part(at()), "gs-add", "weavero-people-gs-add", "weavero-people-gs-add-tip", (lp) => lp._wvPeopleProfileAsk(win, open ? null : { id: rec.id, at: "gs" }));
            b.setAttribute("aria-expanded", open ? "true" : "false");
        }
        // Its page, read again on this click: beside the id, which has the line's Reject in its right-click menu.
        else if (user && !unsure && wvNetOn("scholar")) {
            const vals = at(), row = vals.querySelector<HTMLElement>(":scope > .wv-pp-val");
            const b = this._wvPeopleIdLineBtn(win, row && !row.hasAttribute("data-wv-pp-gsq") ? row : part(vals), "gs-read", busy ? "weavero-people-gs-busy" : "weavero-people-gs-read", "weavero-people-gs-read-tip", (lp) => { void lp._wvPeopleScholarRead(rec.id); });
            b.disabled = busy;
            b.setAttribute("data-wv-pp-il", "scholar");
        }
        if (open) for (const el of Array.from(form.children)) { el.setAttribute("data-wv-pp-il", "scholar"); at().appendChild(el); }
        if (msg) wvHtmlEl(doc, "span", "wv-pp-muted wv-pp-il-msg wv-pp-gsmsg", msg, part(at())).setAttribute("role", "status");
    }

    /** Semantic Scholar: the author number their papers led to, linked to its page, how it was found in its tooltip; Ask, on a
     *  click only, and what it answered. In the edit mode Reject, and the rejected ones with Restore. Its place: that of
     *  the Data Sources page's order. */
    _wvPeopleIdLineS2(win: Window, grid: HTMLElement, rec: WvPpRecord, cache: IlCache | null, v: IlView) {
        const P = this as unknown as IlLive, doc = win.document, s2 = cache && cache.s2 && cache.s2.id ? cache.s2 : null;
        const srcs = wvPpSrcOrder(), order = WV_PP_ID_ROWS.slice(), before = srcs.slice(srcs.indexOf("s2") + 1).find((k) => order.includes(k));
        order.splice(before ? order.indexOf(before) : order.length, 0, "s2");
        const at = () => { const vals = this._wvPeopleIdLineOf(win, grid, "s2", order); vals.setAttribute("data-wv-pp-fact", "s2"); if (!v.pageEdit) vals.setAttribute("data-wv-pp-inline", "true"); return vals; };
        const value = (a: WvPpS2, off: boolean): HTMLElement => {
            const row: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-val", undefined, at());
            row.setAttribute("data-value", a.id);
            row.setAttribute("data-status", off ? "rejected" : "suggested");
            row.setAttribute("data-shown", off ? "false" : "true");
            const vt: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-vtext", a.id, row);
            vt.setAttribute("role", "link");
            vt.setAttribute("data-wv-pp-focus", "id-s2-" + a.id);
            const how = [wvStr("weavero-people-s2-how", { shared: a.shared || 0, of: a.of || 0 }, null)];
            if (a.others) how.push(wvStr("weavero-people-s2-others", { n: a.others }, null));
            how.push(wvStr("weavero-people-s2-figures", { h: a.h, cites: a.cites }, null), wvStr("weavero-people-s2-tip", { date: a.date, url: a.url }, null));
            vt.setAttribute("title", how.join("\n"));
            vt.setAttribute("data-wv-url", a.url);
            vt.addEventListener("click", () => { const lp = live(); if (lp) lp._launchURL(a.url); });
            P._wvPeopleVtextKeys(vt);
            const act = off ? "restore" : "reject", words = off ? ["weavero-people-restore", "weavero-people-row-restore"] : ["weavero-people-reject", "weavero-people-row-reject"], go = () => {
                const lp = live();
                if (lp) lp._wvPeopleS2Say(rec.id, a.id, off).catch((e: unknown) => Zotero.debug("[Weavero] people s2 say err: " + ((e as Error | null)?.message || "no message")));
            };
            if (v.pageEdit) {
                const side: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-vside", undefined, row), end: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-vend", undefined, side);
                const b: HTMLElement = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr(words[0], null, null), wvHtmlEl(doc, "span", "wv-pp-vbtns", undefined, end));
                b.setAttribute("type", "button");
                b.setAttribute("data-wv-pp-do", act);
                b.addEventListener("click", go);
            }
            else wvPpSrcOffNote(doc, ["s2"], row);
            row.addEventListener("contextmenu", (e: MouseEvent) => {
                e.preventDefault();
                const lp = live();
                if (lp) lp._wvPeopleOpenMenu(win, row, "wv-pp-row-menu", (pop) => { wvMenuItem(doc, { l10n: { id: words[1] }, attrs: { "data-wv-pp-do": act }, onCommand: go }, pop); });
            });
            return row;
        };
        const row = s2 ? value(s2, false) : null;
        if (v.pageEdit) { for (const a of wvPpS2Off(rec, cache)) value(a, true); return; }
        const st: IlS2Status = (P._wvPpS2Status && P._wvPpS2Status.get(rec.id)) || {};
        const can = wvNetOn("s2") && ((cache && cache.works) || []).some((w) => w && w.doi);
        // One line for the button and the words when they fit, under the number when there is one.
        let line: HTMLElement | null = null;
        const part = (): HTMLElement => line || (line = wvHtmlEl(doc, "div", "wv-pp-il", undefined, at()) as HTMLElement);
        if (can) {
            const b = this._wvPeopleIdLineBtn(win, row || part(), "s2", st.busy ? "weavero-people-s2-busy" : s2 || st.msg ? "weavero-people-s2-again" : "weavero-people-s2-ask",
                "weavero-people-s2-ask-tip", (lp) => { void lp._wvPeopleS2FromTab(rec.id); });
            // Asking, with its retries up to about a minute: no second request.
            b.disabled = !!st.busy;
            if (st.busy) b.setAttribute("aria-busy", "true");
        }
        if (!st.msg) return;
        const m: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-muted wv-pp-il-msg wv-pp-s2msg", st.msg, part());
        m.setAttribute("role", "status");
        if (st.tip) m.setAttribute("title", st.tip);
        if (st.noKey) P._wvPeopleS2KeyLink(m, "il-s2key");
        if (st.busy && st.waits) P._wvPeopleS2StopButton(m, rec.id, "il-s2stop");
    }

    /** The user's word on Semantic Scholar's record `author`, kept in the researcher's record: rejected, what it gave leaves the
     *  page and it is not taken again; restored, all is back. The cache can be gone. */
    async _wvPeopleS2Say(id: string, author: string, theirs: boolean): Promise<void> {
        const P = this as unknown as IlLive, cache = await P._wvPeopleCacheRead(id), rec = P._wvPeopleGetRec(id);
        if (!rec) return;
        const off = wvPpS2Off(rec, cache), s2 = theirs ? off.find((a) => a.id === author) : cache && cache.s2;
        if (!s2 || s2.id !== author) return;
        const was = rec.s2off;
        const word = async (): Promise<boolean> => {
            const left = wvPpS2Off(rec, null).filter((a) => a.id !== author).concat(theirs ? [] : s2);
            if (left.length) rec.s2off = left; else delete rec.s2off;
            if (await P._wvPeopleSave([rec])) return true;
            if (was) rec.s2off = was; else delete rec.s2off;
            P._wvPeopleRenderAll();
            return false;
        };
        // Rejected: the record first, the cache copies it. Restored: the cache first, or what it still says is taken over again.
        if (!theirs && !(await word())) return;
        const cur = await P._wvPeopleCacheRead(id), now: IlCache = { v: 1, ...cur, s2off: wvPpS2Off({}, cur).filter((a) => a.id !== author).concat(theirs ? [] : s2) };
        if (theirs && s2.date) now.s2 = s2; else if (now.s2 && now.s2.id === author) delete now.s2;
        // Look Up What Is Missing does not ask for figures the user has just taken away.
        now.asked = { ...now.asked, s2: { date: s2.date, found: theirs } };
        if (!s2.date) delete now.asked.s2;
        await P._wvPeopleCacheWrite(id, now);
        if (theirs) await word();
        const lp = live();
        if (lp) { lp._wvPeopleWorksForget(id); lp._wvPeopleRenderAll(); }
    }

    /** The Identifiers and Profiles in sight: their column, their part and their card opened when folded away. */
    _wvPeopleIdLinesReveal(win: Window) {
        const P = this as unknown as IlLive;
        if (P._wvPeopleSplitFolded(win)) P._wvPeopleSplitFoldSet(win, false);
        if (P._wvPeoplePsplitState(win) === "max") P._wvPeoplePsplitSet(win, "");
        const f = P._wvPeopleCardsFolded();
        if (f.delete("ids")) P._wvPeopleCardsFoldSet(win, f);
        const root = P._wvPeopleRootOf(win), sec = root && root.querySelector(".wv-pp-main [data-wv-pp-sec='ids']");
        if (sec) sec.scrollIntoView({ block: "nearest" });
    }
}

const _ilDescriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(_PeopleIdLinesMixin.prototype);
delete _ilDescriptors.constructor;
export const peopleIdLinesMethods = _ilDescriptors;
