// The funnel of a researcher's page (srcfilter140, MJT 2026-12-22 16:01: "Yes, but the filters should be designed in a
// Weavero way"): the whole page as some of its sources of data tell it. Beside the Data Sources button in the page's top
// line; its popup has one tile per source that gave something for this researcher, with how many values and papers; a click
// shows only that source, Alt+click hides it, several at once -- the tiles, the dot and the chip of every Weavero funnel.
//
//   - What it filters is the page: the identifiers, the career, the mentors and trainees, the contact details and the
//     events, the overview, the Publications and their figures. The Publications have a funnel of their own, in their
//     toolbar: it filters that list alone, among the papers this one leaves. The name, the tags, the notes and the Academic
//     Family Tree's drawing stay.
//   - A section that only the sources left out fill keeps its title and says so in one line, so that nothing looks lost.
//   - The choice is the page's while it is open: going back to the list or to another researcher drops it (a forgotten one
//     would hide data), and so does nothing else. The edit mode shows everything.
//   - Nothing is saved or changed: the page draws a copy of the record (lib/people-srcfilter.ts wvSfRec).
//
// Mixed onto WeaveroPlugin.prototype after people-sources-page.ts (index.ts).

import { wvHtmlEl } from "../lib/dom";
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvDismissOff, wvOutsideClick } from "../lib/dismiss";
import { wvPopupFocus, wvPopupKeys, wvPopupKeysOff } from "../lib/popup-keys";
import { wvFilterChipEl } from "../lib/filter-chip";
import { wvFilterTileFocus } from "../lib/filter-tile";
import type { WvPpRecord } from "../lib/people-record";
import { WvPsInput, WvPsStats, wvPsStats } from "../lib/people-srcstat";
import { WvSfSel, wvSfClick, wvSfLines, wvSfOn } from "../lib/people-srcfilter";
import { wvFunnelStemEl } from "./constants";
import { wvPpSourceName } from "./people-sources-page";
import { wvPpSrcMark } from "./people-srctip";

declare const Zotero: { debug(s: string): void; locale: string };

/** The page's choice: whose page, the sources. */
export type WvSfState = WvSfSel & { rec: string };

interface SfView { sel?: string | null; src?: unknown; pageEdit?: boolean; srcf?: WvSfState | null; srcfDismiss?: () => void }
interface SfHost {
    _wvPeopleTabSelected(win: Window): boolean;
    _wvPeopleViewOf(win: Window): SfView | null;
    _wvPeopleTabOf(win: Window): { id: string } | null;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeopleGetRec(id: string | null): WvPpRecord | null;
    _wvPeopleTabRender(win: Window): void;
    _wvPeopleTabsPersistSoon(): void;
    _wvPeopleSourcesInput(win: Window, rec: WvPpRecord): Promise<{ input: WvPsInput }>;
    _wvWireTag(): string;
}
type SfLive = SfHost & _PeopleSrcFilterMixin;
const live = (): SfLive | null => wvLivePlugin() as SfLive | null;

export const WV_PP_SRCF_ID = "wv-pp-srcf-popup";
const SRCF_ESC = "lazy:pp-srcf-esc";
type SfPopup = HTMLElement & { _wvFill?: () => void; _wvRec?: string };
const BUTTON = ".wv-pp-head [data-wv-pp-act='srcfilter']";

export const WV_PP_SRCF_CSS = `
.wv-pp-actions > .wv-pp-srcf { align-self: center; height: 24px; box-sizing: border-box; }
.wv-pp-srcf-chips { display: inline-flex; flex-wrap: wrap; gap: 4px; align-self: center; min-width: 0; font-size: 0.92em; }
/* A narrow page: under the line, the buttons stay beside the name. On the Data Sources page too, the same line. */
.wv-pp-main[data-wv-pp-ds] { container-type: inline-size; }
@container (max-width: 760px) { .wv-pp-head > .wv-pp-srcf-chips { order: 1; flex: 1 0 100%; } }
/* The narrowest page: the six buttons closer, so that they stay on the name's line as the five did. */
@container (max-width: 480px) {
    .wv-pp-main > .wv-pp-head { column-gap: 6px; }
    .wv-pp-main > .wv-pp-head > .wv-pp-actions { gap: 0; }
    .wv-pp-actions > .wv-pp-srcf > .toolbarbutton-menu-dropmarker { display: none; }
}
.wv-pp-srcf-none { color: var(--fill-secondary, GrayText); }
[data-wv-pp-srcf-empty] .wv-pp-wnone { display: none; }
#${WV_PP_SRCF_ID} .wv-pp-srcf-opt { display: flex; align-items: center; gap: 10px; width: 100%; text-align: start; }
#${WV_PP_SRCF_ID} .wv-pp-srcf-opt > .wv-pp-flab { flex: 1 1 auto; }
#${WV_PP_SRCF_ID} .wv-pp-srcf-opt > .wv-pp-fn { flex: none; }
#${WV_PP_SRCF_ID} .wv-filter-options { flex-direction: column; flex-wrap: nowrap; }
.wv-pp-ds-kinds[role="button"] { cursor: pointer; border-radius: 4px; }
.wv-pp-ds-kinds[role="button"]:hover { text-decoration: underline; }
`;

/** The names as a list "A, B or C". */
const orList = (names: string[]): string => {
    try { return new Intl.ListFormat(Zotero.locale || undefined, { style: "long", type: "disjunction" }).format(names); } catch (e) { return names.join(", "); }
};
const errText = (e: unknown): string => (e instanceof Error ? e.message : "");

class _PeopleSrcFilterMixin {
    /** The sources chosen on the page of researcher `id` in `win`; null: none, or the edit mode, which shows everything. */
    _wvPeopleSrcfOf(win: Window, id: string): WvSfSel | null {
        const v = (this as unknown as SfHost)._wvPeopleViewOf(win);
        const s = v && !v.pageEdit ? v.srcf : null;
        return s && s.rec === id && wvSfOn(s) ? s : null;
    }

    /** The page of `id` (null: none) is what `win` draws now: another one's choice is dropped, its popup closed. */
    _wvPeopleSrcfKeep(win: Window, id: string | null) {
        const v = (this as unknown as SfHost)._wvPeopleViewOf(win);
        if (v && v.srcf && v.srcf.rec !== id) v.srcf = null;
        const p = win.document.getElementById(WV_PP_SRCF_ID) as SfPopup | null;
        if (p && (p._wvRec !== id || !v || v.pageEdit)) this._wvPeopleSrcfClose(win);
    }

    /** `sel` chosen for the page of `id`, drawn again. */
    _wvPeopleSrcfSet(win: Window, id: string, sel: WvSfSel | null) {
        const P = this as unknown as SfHost;
        const v = P._wvPeopleViewOf(win);
        if (!v || v.sel !== id) return;
        v.srcf = wvSfOn(sel) ? { rec: id, inc: (sel as WvSfSel).inc.slice(), exc: (sel as WvSfSel).exc.slice() } : null;
        P._wvPeopleTabRender(win);
        const p = win.document.getElementById(WV_PP_SRCF_ID) as SfPopup | null;
        if (p && p._wvFill) p._wvFill();
    }

    /** From the Data Sources page: the researcher's page, only what `key` gave, the keyboard on the funnel. */
    _wvPeopleSrcfOnly(win: Window, id: string, key: string) {
        const P = this as unknown as SfHost;
        const v = P._wvPeopleViewOf(win);
        if (!v || v.sel !== id) return;
        v.src = null;
        v.pageEdit = false;
        this._wvPeopleSrcfSet(win, id, { inc: [key], exc: [] });
        const root = P._wvPeopleRootOf(win), b = root ? root.querySelector<HTMLElement>(BUTTON) : null;
        if (b) try { b.focus({ preventScroll: true }); } catch (e) {}
        P._wvPeopleTabsPersistSoon();
    }

    /** The funnel before the info button of the top line `head` (`acts`: its buttons), the chips after the name. */
    _wvPeopleSrcfHead(win: Window, head: HTMLElement, acts: HTMLElement, rec: WvPpRecord) {
        const doc = win.document, id = rec.id;
        const sel = this._wvPeopleSrcfOf(win, id);
        const tip = wvStr("weavero-people-srcf-tip", null, null);
        const b = wvHtmlEl(doc, "button", "wv-pp-funnel wv-pp-srcf", undefined) as HTMLElement;
        b.setAttribute("type", "button");
        b.setAttribute("data-wv-pp-act", "srcfilter");
        b.setAttribute("data-wv-pp-focus", "srcfilter");
        b.setAttribute("aria-haspopup", "dialog");
        const p = doc.getElementById(WV_PP_SRCF_ID);
        b.setAttribute("aria-expanded", p ? "true" : "false");
        b.setAttribute("aria-label", tip);
        b.setAttribute("title", tip);
        // The drawing of Weavero's other funnels (people.ts .wv-pp-funnel).
        const img = doc.createXULElement("image") as XULElement;
        img.className = "wv-pp-funnel-icon";
        img.setAttribute("src", "chrome://zotero/skin/16/universal/filter.svg");
        b.appendChild(img);
        b.appendChild(wvFunnelStemEl(doc));
        const mark = doc.createXULElement("image") as XULElement;
        mark.className = "toolbarbutton-menu-dropmarker";
        b.appendChild(mark);
        if (sel) { b.classList.add("wv-pp-funnel-active"); b.setAttribute("data-wv-pp-active", "true"); }
        b.addEventListener("click", () => {
            const lp = live();
            if (!lp) return;
            if (doc.getElementById(WV_PP_SRCF_ID)) lp._wvPeopleSrcfClose(win, true); else lp._wvPeopleSrcfOpen(win, id);
        });
        acts.insertBefore(b, acts.querySelector(":scope > [data-wv-pp-act='sources']"));
        this._wvPeopleSrcfChips(win, head, acts, id);
    }

    /** "Source | is | ORCID | x" (and "is not") in `host`, before `before`: the choice of `win`'s page of `id`. */
    _wvPeopleSrcfChips(win: Window, host: HTMLElement, before: Element | null, id: string) {
        const doc = host.ownerDocument;
        const sel = this._wvPeopleSrcfOf(win, id);
        if (!sel) return;
        const box = wvHtmlEl(doc, "span", "wv-pp-srcf-chips", undefined) as HTMLElement;
        for (const [side, keys] of [["in", sel.inc], ["out", sel.exc]] as Array<["in" | "out", string[]]>) {
            if (!keys.length) continue;
            const chip = wvFilterChipEl(doc, {
                field: wvStr("weavero-people-srcf-field", null, null),
                op: wvStr(side === "out" ? "weavero-filter-chip-op-is-not" : "weavero-filter-chip-op-is"),
                fillValue: (seg) => { seg.textContent = keys.map((k) => wvPpSrcMark(k, wvPpSourceName(k))).join(", "); },
                tip: wvStr("weavero-people-srcf-tip", null, null),
                removeTip: wvStr("weavero-filter-chip-remove-tip"),
                keys: true,
                remove: () => { const lp = live(); if (lp) lp._wvPeopleSrcfSet(win, id, side === "in" ? { inc: [], exc: sel.exc } : { inc: sel.inc, exc: [] }); },
                edit: () => { const lp = live(); if (lp && doc === win.document && !doc.getElementById(WV_PP_SRCF_ID)) lp._wvPeopleSrcfOpen(win, id); },
            });
            chip.setAttribute("data-wv-pp-srcf-chip", side);
            // The page is drawn again at each change (people.ts _wvPeopleTabRender).
            chip.querySelectorAll("[role='button']").forEach((x, i) => x.setAttribute("data-wv-pp-focus", "srcf-" + side + "-" + i));
            box.appendChild(chip);
        }
        host.insertBefore(box, before);
    }

    /** "Nothing from ORCID", or "Only from ORCID, hidden". */
    _wvPeopleSrcfWords(sel: WvSfSel): string {
        const only = sel.inc.length > 0;
        return wvStr("weavero-people-srcf-none", { how: only ? "only" : "hidden", sources: orList((only ? sel.inc : sel.exc).map(wvPpSourceName)) }, null);
    }

    /** The sections `full` draws with every source that `host` does not have with the ones left: their title and one line.
     *  One that keeps only buttons has the line too. */
    _wvPeopleSrcfMissing(win: Window, host: HTMLElement, sel: WvSfSel, full: (into: HTMLElement) => void) {
        const doc = win.document;
        const scratch = wvHtmlEl(doc, "div", undefined, undefined) as HTMLElement;
        full(scratch);
        for (const s of Array.from(scratch.querySelectorAll<HTMLElement>(":scope > [data-wv-pp-sec]"))) {
            const key = String(s.getAttribute("data-wv-pp-sec"));
            const there = host.querySelector<HTMLElement>(":scope > [data-wv-pp-sec='" + key + "']");
            if (there) {
                // Identifiers and Profiles with its buttons alone (people-idlines.ts: Ask Semantic Scholar, Add Google Scholar
                // profile): the ids are hidden all the same, and it says so over them (reds270, 2026-12-23).
                // So has one kept unseen for the figures of the publications (people-idlines.ts), which come under the line.
                const grid = there.querySelector(":scope > .wv-pp-facts");
                if (!grid || !(there.hidden || grid.querySelector("[data-wv-pp-il]")) || grid.querySelector(".wv-pp-vtext")) continue;
                there.hidden = false;
                there.setAttribute("data-wv-pp-srcf-none", "true");
                const line = wvHtmlEl(doc, "div", "wv-pp-srcf-none", this._wvPeopleSrcfWords(sel));
                if (sel.inc.length) line.setAttribute("data-wv-pp-srcf-only", "true");
                there.insertBefore(line, grid);
                continue;
            }
            const t = s.querySelector(".wv-pp-sectitle");
            const sec = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, host);
            sec.setAttribute("data-wv-pp-sec", key);
            sec.setAttribute("data-wv-pp-srcf-none", "true");
            wvHtmlEl(doc, "div", "wv-pp-sectitle", (t && t.textContent) || "", sec);
            wvHtmlEl(doc, "div", "wv-pp-srcf-none", this._wvPeopleSrcfWords(sel), sec);
        }
    }

    /** No publication is left on the page of `id`: its list `body` and its overview say it. */
    _wvPeopleSrcfNoPapers(win: Window, id: string, sel: WvSfSel, body: HTMLElement) {
        const words = this._wvPeopleSrcfWords(sel);
        const line = wvHtmlEl(body.ownerDocument, "div", "wv-pp-srcf-none", words) as HTMLElement;
        body.setAttribute("data-wv-pp-srcf-empty", "true");
        body.insertBefore(line, body.firstChild);
        const root = (this as unknown as SfHost)._wvPeopleRootOf(win);
        const main = root ? root.querySelector(".wv-pp-main[data-wv-pp-record]") : null;
        const lib = main && main.getAttribute("data-wv-pp-record") === id ? main.querySelector<HTMLElement>(".wv-pp-upane [data-wv-pp-libitems]") : null;
        if (!lib) return;
        lib.textContent = "";
        wvHtmlEl(win.document, "div", "wv-pp-srcf-none", words, lib);
    }

    /** The funnel's popup, under it. */
    _wvPeopleSrcfOpen(win: Window, id: string) {
        const P = this as unknown as SfHost;
        try {
            const doc = win.document, t = P._wvPeopleTabOf(win), box = t ? doc.getElementById(t.id) : null, v = P._wvPeopleViewOf(win);
            const at = (): HTMLElement | null => { const root = P._wvPeopleRootOf(win); return root ? root.querySelector<HTMLElement>(BUTTON) : null; };
            const anchor = at();
            if (!box || !v || !anchor) return;
            this._wvPeopleSrcfClose(win);
            const p = wvHtmlEl(doc, "div", undefined, undefined, box) as SfPopup;
            p.id = WV_PP_SRCF_ID;
            p._wvRec = id;
            p.setAttribute("data-wv-tag", P._wvWireTag());
            p.setAttribute("role", "dialog");
            p.setAttribute("aria-label", wvStr("weavero-people-srcf-tip", null, null));
            // Before the Data Sources page's own Escape, which closes that page (people-sources-page.ts).
            wvPopupKeys({
                win, key: SRCF_ESC, panel: p, tag: String(P._wvWireTag()),
                active: () => { const lp = live(); return !!lp && lp._wvPeopleTabSelected(win); },
                close: () => { const lp = live(); if (lp) lp._wvPeopleSrcfClose(win, true); },
            });
            anchor.setAttribute("aria-expanded", "true");
            // The page is drawn again at each choice: the funnel is looked for, not kept.
            v.srcfDismiss = wvOutsideClick({
                panel: p, owner: this,
                keep: () => { const root = P._wvPeopleRootOf(win); return [at(), ...(root ? Array.from(root.querySelectorAll(".wv-pp-srcf-chips")) : [])].filter(Boolean); },
                onOutside: () => { const lp = live(); if (lp) lp._wvPeopleSrcfClose(win); },
            });
            let stats: WvPsStats | null = null;
            const fill = () => {
                const refocus = wvFilterTileFocus(p, ["data-wv-pp-srcf-src"]);
                const scroll = p.scrollTop;
                p.textContent = "";
                const sel = live() ? (live() as SfLive)._wvPeopleSrcfOf(win, id) : null;
                const set = (s: WvSfSel | null) => { const lp = live(); if (lp) lp._wvPeopleSrcfSet(win, id, s); };
                const top = wvHtmlEl(doc, "div", "wv-filter-top-bar", undefined, p);
                wvHtmlEl(doc, "span", "wv-filter-top-hint", wvStr("weavero-people-filter-hint", null, null), top);
                const clear = wvHtmlEl(doc, "button", "wv-filter-clear-btn", wvStr("weavero-people-filter-clear-all", null, null), top);
                clear.setAttribute("type", "button");
                clear.setAttribute("data-wv-pp-srcf-clear", "true");
                clear.addEventListener("click", (e: Event) => { e.stopPropagation(); set(null); });
                const close = wvHtmlEl(doc, "button", "wv-filter-clear-icon", undefined, top);
                close.setAttribute("type", "button");
                close.setAttribute("data-wv-pp-srcf-close", "true");
                close.setAttribute("title", wvStr("weavero-people-filter-clear-close", null, null));
                close.setAttribute("aria-label", wvStr("weavero-people-filter-clear-close", null, null));
                close.addEventListener("click", (e: Event) => { e.stopPropagation(); set(null); const lp = live(); if (lp) lp._wvPeopleSrcfClose(win, true); });
                if (!sel) { clear.style.visibility = "hidden"; close.style.visibility = "hidden"; }
                const sec = wvHtmlEl(doc, "div", "wv-pp-fsec wv-filter-or-group", undefined, p);
                sec.setAttribute("data-wv-pp-fsec", "source");
                wvHtmlEl(doc, "span", undefined, wvStr("weavero-people-srcf-field", null, null), wvHtmlEl(doc, "div", "wv-pp-fhead", undefined, sec));
                const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, sec);
                if (!stats) { wvHtmlEl(doc, "div", "wv-pp-muted", "…", opts); return; }
                const lines = wvSfLines(stats, sel);
                if (!lines.length) wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-people-ds-nothing", null, null), opts);
                for (const l of lines) {
                    const name = wvPpSrcMark(l.key, wvPpSourceName(l.key), true);
                    const many = (kind: string, n: number) => wvStr("weavero-people-ds-kind", { kind, count: n }, null);
                    const parts = [l.values ? wvStr("weavero-people-srcf-values", { count: l.values }, null) : "", l.papers ? many("works", l.papers) : l.abs ? many("abstracts", l.abs) : ""].filter(Boolean);
                    if (!parts.length) parts.push(l.figures ? many("figures", l.figures) : wvStr("weavero-people-srcf-values", { count: 0 }, null));
                    const inc = !!sel && sel.inc.includes(l.key), exc = !!sel && sel.exc.includes(l.key);
                    const b = wvHtmlEl(doc, "button", "wv-filter-opt wv-pp-fchip wv-pp-srcf-opt", undefined, opts) as HTMLElement;
                    b.setAttribute("type", "button");
                    b.setAttribute("data-wv-pp-srcf-src", l.key);
                    b.setAttribute("data-wv-pp-srcf-values", String(l.values));
                    b.setAttribute("data-wv-pp-srcf-papers", String(l.papers || l.abs));
                    if (inc) b.dataset.selected = "true";
                    if (exc) b.dataset.excluded = "true";
                    b.setAttribute("aria-pressed", inc ? "true" : exc ? "mixed" : "false");
                    wvHtmlEl(doc, "span", "wv-pp-flab", name, b);
                    wvHtmlEl(doc, "span", "wv-pp-fn", parts.join(" · "), b);
                    b.addEventListener("click", (e: MouseEvent) => { e.stopPropagation(); set(wvSfClick(sel, l.key, e.altKey)); });
                }
                p.scrollTop = scroll;
                refocus();
            };
            p._wvFill = fill;
            fill();
            const rec = P._wvPeopleGetRec(id);
            if (rec) {
                P._wvPeopleSourcesInput(win, rec).then(({ input }) => {
                    if (!p.isConnected || !live()) return;
                    stats = wvPsStats(input);
                    fill();
                    p.setAttribute("data-wv-pp-srcf-ready", "true");
                }).catch((e: unknown) => Zotero.debug("[Weavero] people source filter err: " + errText(e)));
            }
            const fr = anchor.getBoundingClientRect(), br = box.getBoundingClientRect(), w = p.getBoundingClientRect().width || 330;
            const y = fr.bottom - br.top + 4;
            p.style.left = Math.round(Math.max(8, Math.min(fr.left - br.left, br.width - w - 8))) + "px";
            p.style.top = Math.round(y) + "px";
            p.style.maxHeight = Math.max(120, Math.round(br.height - y - 8)) + "px";
            wvPopupFocus(p);
        }
        catch (e) { Zotero.debug("[Weavero] people source filter err: " + errText(e)); }
    }

    _wvPeopleSrcfClose(win: Window, focus?: boolean) {
        const P = this as unknown as SfHost;
        const v = P._wvPeopleViewOf(win);
        if (v) wvDismissOff(v, "srcfDismiss");
        const p = win.document.getElementById(WV_PP_SRCF_ID);
        wvPopupKeysOff(win, SRCF_ESC);
        if (p) p.remove();
        const root = P._wvPeopleRootOf(win), b = root ? root.querySelector<HTMLElement>(BUTTON) : null;
        if (!b) return;
        b.setAttribute("aria-expanded", "false");
        if (focus) try { b.focus(); } catch (e) {}
    }
}

const _sfDescriptors = Object.getOwnPropertyDescriptors(_PeopleSrcFilterMixin.prototype);
delete (_sfDescriptors as { constructor?: unknown }).constructor;
export const peopleSrcFilterMethods = _sfDescriptors;
