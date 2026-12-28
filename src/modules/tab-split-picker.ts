// Split view: the list of Add Split View (the empty side: search, then one row per tab). Out of tab-split.ts 2026-12-27.
// What is typed, the row reached and the scroll stay when a tab opens, closes or loads while the list is up: its rows alone are
// drawn again (`wvSplitPickerRenew`; review 2026-12-27, guard test/split-view.spec.js). The keyboard comes to it when it opens, not then.

import { wvHtmlEl } from "../lib/dom";
import { wvFoldForSearch } from "../lib/fold";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { wvIsLibraryTabID } from "../lib/windows";

declare const Zotero: { getString(k: string): string; logError(e: unknown): void };

interface Tab { id: string; title?: string }
interface Split { id: string; left: string; ratio: number }
type Win = Window & { Zotero_Tabs: { _tabs: Tab[] } };
interface Host {
    _wvTabSplitOf(win: Window, tabID: string): unknown;
    _wvTabSplitIcon(win: Window, tab: Tab, el: Element): void;
    _wvTabSplitRemove(win: Window, id: string): void;
    _wvTabSplitSync(win: Window): void;
    _wvTabSplitCreate(win: Window, left: string, right: string, opts: { select: "right"; ratio: number }): unknown;
}
const live = () => wvLivePlugin() as unknown as Host | null;

const RENEW = new WeakMap<Element, () => void>();
/** The list `pk` draws its rows again; null when it is none on screen. */
export const wvSplitPickerRenew = (pk: Element | null): (() => void) | null => (pk && RENEW.get(pk)) || null;

/** The list of split `s` in the empty box `pk`. */
export function wvSplitPickerFill(P: Host, win: Win, s: Split, pk: HTMLElement): void {
    const doc = win.document;
    const H = (tag: string, cls: string, parent: Element) => wvHtmlEl(doc, tag, cls || undefined, undefined, parent) as HTMLElement;
    const cancel = () => { const lp = live(); if (lp) { lp._wvTabSplitRemove(win, s.id); lp._wvTabSplitSync(win); } };
    const close = H("button", "wv-tsplit-close", pk);
    close.textContent = "✕";
    close.setAttribute("title", wvStr("weavero-common-cancel"));
    close.addEventListener("click", cancel);
    H("h2", "", pk).textContent = wvStr("weavero-split-picker-title");
    H("p", "", pk).textContent = wvStr("weavero-split-picker-desc");
    const input = H("input", "", pk) as HTMLInputElement;
    input.setAttribute("type", "search");
    input.setAttribute("placeholder", wvStr("weavero-split-picker-search"));
    const list = H("div", "wv-tsplit-list", pk);
    // Zotero's own name for the library tab when the tab has no title.
    let myLibrary = "";
    try { myLibrary = String(Zotero.getString("pane.collections.library") || ""); } catch (e) { Zotero.logError(e); }
    const render = () => {
        list.textContent = "";
        const tabs = win.Zotero_Tabs._tabs.filter((t) => t && t.id !== s.left && !P._wvTabSplitOf(win, t.id));
        // Case- and accent-blind as Zotero's tabs menu (lib/fold.ts, zotero f56e4691; tabfold 2026-12-12).
        const q = wvFoldForSearch(String(input.value || ""));
        for (const t of tabs) {
            const title = String(t.title || (wvIsLibraryTabID(t.id) ? myLibrary : ""));
            if (q && !wvFoldForSearch(title).includes(q)) continue;
            const row = H("div", "wv-tsplit-row", list);
            row.setAttribute("tabindex", "0");
            row.setAttribute("data-tab-id", t.id);
            P._wvTabSplitIcon(win, t, H("span", "wv-tsplit-icon", row));
            H("span", "", row).textContent = title;
            const pick = () => {
                const lp = live();
                if (!lp) return;
                lp._wvTabSplitRemove(win, s.id);
                lp._wvTabSplitCreate(win, s.left, t.id, { select: "right", ratio: s.ratio });
            };
            row.addEventListener("click", pick);
            row.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
        }
        if (!list.firstChild) H("p", "", list).textContent = wvStr("weavero-split-picker-empty");
    };
    input.addEventListener("input", render);
    pk.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); cancel(); } });
    render();
    const focus = () => { win.setTimeout(() => { if (pk.isConnected && !pk.contains(doc.activeElement)) input.focus(); }, 0); };
    focus();
    RENEW.set(pk, () => {
        const at = list.scrollTop, on = doc.activeElement, had = pk.contains(on);
        const id = on && list.contains(on) ? on.getAttribute("data-tab-id") : null;
        render();
        list.scrollTop = at;
        const row = id && (Array.from(list.children) as HTMLElement[]).find((r) => r.getAttribute("data-tab-id") === id);
        if (row) row.focus();
        // Only when it was here: the user may be typing in the document beside.
        if (had) focus();
    });
}
