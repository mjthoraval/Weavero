// Module: the Suggested button in the collections pane's toolbar (MJT 2026-12-26 11:20, of the tab: "it is difficult to discover
// and access"), beside the Researchers button (people-toolbar.ts), whose ways it follows: one in every library view, its own
// setting, Hide on its right-click, back from row 1's menu (left-tabs.ts _wvLtMenuFill).
//
// WHERE: on row 1 right BEFORE Researchers, in Zotero's toolbar right AFTER it: Researchers stays where it was in both. In a
// narrow pane it goes first, whole, never clipped: left-pins.ts _wvTbPinFit where row 1 has pins, _wvSgTbFit elsewhere.
// ON WHAT: what the user is looking at when it is pressed: two or more selected papers; else the collections, the saved search or
// the library selected in the pane; the library for a place that is none of these, which the tooltip says. Read when the pointer
// or the focus comes, and at the press: nothing follows the selection meanwhile.
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties. Guard: test/suggested-toolbar.spec.js.

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvPopupHost } from "../lib/dom";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvMenuItem } from "../lib/menu";
import { wvLibraryViews, wvMainWins, wvViewEls } from "../lib/windows";
import type { WvOpenWhere } from "../lib/keys";
import { WV_AMBER_THEMED, wvAmberHalfIconUri } from "./constants";
import { wvSgIconBody20 } from "../lib/suggest-icons";
import type { WvSgTabView } from "./suggested-view";
import { wvSgBaseName, wvSgBaseOfItems, wvSgBaseOfRows, wvSgIsOne, wvSgSameBase } from "./suggested-base";
import type { WvSgBase, WvSgTreeRow } from "./suggested-base";

const BTN_ID = "wv-sg-tb-button", MENU_ID = "wv-sg-tb-menu", STYLE_ID = "wv-sg-tb-style", PP_ID = "wv-pp-tb-button", TIGHT = "data-wv-tight";
export const WV_SG_TB_PREF = "suggestedToolbarButton";
/** The first to shrink by far, so that a row too short shows in its width; then not drawn at all. */
const CSS = `#${BTN_ID} { flex: 0 1000000 28px; width: auto; min-width: 0; max-width: 28px; overflow: hidden; margin-inline-start: 8px; }
#${BTN_ID}[${TIGHT}], .wv-lt-bar[data-wv-pins-first] > #${BTN_ID} { display: none; }
#zotero-collections-pane[collapsed] #${BTN_ID} { visibility: hidden; }
.wv-lt-bar > #${BTN_ID} { margin-inline: auto 0 !important; }
.wv-lt-bar > #${BTN_ID}:not([${TIGHT}]) + #${PP_ID}.wv-pp-tb-apart { margin-inline-start: 0 !important; }`;

interface Tab { id: string }
type Win = Window & { Zotero_Tabs?: { selectedID: string }; ZoteroPane?: Pane };
/** What Zotero's pane, or one library view of it, says of the selection. */
interface Pane { getCollectionTreeRows?(): WvSgTreeRow[]; getCollectionTreeRow?(): WvSgTreeRow | null; getSelectedItems?(): Zotero.Item[]; getElement?(id: string): Element | null }
interface Host {
    _wvDestroyed?: boolean;
    _wvPref(name: string): unknown;
    _wvWireTag(): string;
    _wvSgOn(): boolean;
    _wvSgOpen(win: Window, o: { base?: WvSgBase; select?: boolean }): Tab | null;
    _wvSgViewOf(win: Window): WvSgTabView | null;
    _wvSgTabID(win: Window): string;
    _wvOpenWhere(e: Event): WvOpenWhere | null;
    _wvOpenSourceTab(win: Window, from: Element): string | null;
    _wvOpenArrange(win: Window, src: string, to: string, location: null, navigate: boolean): Promise<void>;
    _wvTabSplitOn(): boolean;
    _wvTbPinFit(lbar: Element): void;
}
type Self = Host & _SuggestedToolbarMixin;
const live = (): Self | null => { const p = wvLivePlugin() as Self | null; return p && !p._wvDestroyed ? p : null; };
const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-suggested-" + id, args, null);

const watched: WeakMap<Element, ResizeObserver> = new WeakMap();

/** What a button is for now; `instead`: the place selected, when suggestions cannot be based on it. */
function targetOf(win: Window, btn: Element): { base: WvSgBase; instead: string } {
    const col = btn.closest("[id^='zotero-collections-pane']"), zp = (win as Win).ZoteroPane;
    const view = (wvLibraryViews(win) as Pane[]).find((v) => !!v && !!col && !!v.getElement && v.getElement("zotero-collections-pane") === col);
    const has = (k: "getCollectionTreeRows" | "getSelectedItems"): Pane | undefined => (view && typeof view[k] === "function" ? view : zp);
    const p = has("getCollectionTreeRows"), one = p && !p.getCollectionTreeRows && p.getCollectionTreeRow ? p.getCollectionTreeRow() : null;
    const rows = p && p.getCollectionTreeRows ? p.getCollectionTreeRows() || [] : one ? [one] : [], r = rows[0];
    // The papers there are deleted, in no library, or two of one.
    if (!rows.some((x) => x.isTrash() || x.isFeedsOrFeed() || x.isDuplicates())) {
        const papers = wvSgBaseOfItems(has("getSelectedItems")?.getSelectedItems?.() || []);
        // One row is selected nearly always: the button stays the place's; one paper is in the menu of its row.
        if (papers && papers.kind === "items" && !wvSgIsOne(papers)) return { base: papers, instead: "" };
    }
    const here = wvSgBaseOfRows(rows);
    if (here) return { base: here, instead: "" };
    const lib = r && r.ref ? Zotero.Libraries.get(r.ref.libraryID) as { libraryType: string } | false : false;
    return { base: { kind: "library", lib: lib && (lib.libraryType === "user" || lib.libraryType === "group") ? r.ref.libraryID : Zotero.Libraries.userLibraryID }, instead: rows.map((x) => x.getName()).filter((x) => !!x).join(", ") };
}

class _SuggestedToolbarMixin {
    _wvSgTbOn(): boolean { const P = this as unknown as Host; return P._wvSgOn() && !!P._wvPref(WV_SG_TB_PREF); }

    /** `win`: a button in every library view's column, at its place, or none. Run by the wiring table, by the settings, and by
     *  people-toolbar.ts _wvPpTbWire whenever row 1 or its neighbours change. One already in its place is left alone. */
    _wvSgTbWire(win: Window): void {
        const P = this as unknown as Host, doc = win.closed ? null : win.document;
        if (!doc || P._wvDestroyed) return;
        if (!this._wvSgTbOn() || !(win as Win).Zotero_Tabs) { this._wvSgTbRemove(win); return; }
        const tag = P._wvWireTag(), keep: Set<Element> = new Set();
        wvInjectStyle(doc, STYLE_ID, CSS);
        for (const bar of wvViewEls(doc, "zotero-collections-toolbar") as Array<Element | null>) {
            if (!bar) continue;
            const row1 = bar.closest("[id^='zotero-collections-pane']")?.querySelector(":scope > .wv-lt-bar") || null, host = row1 || bar;
            let btn = host.querySelector(":scope > #" + BTN_ID);
            if (btn && btn.getAttribute("data-wv-tag") !== tag) { btn.remove(); btn = null; }
            if (!btn) btn = this._wvSgTbMake(win, tag);
            keep.add(btn);
            const pp = host.querySelector(":scope > #" + PP_ID);
            if (row1) {
                const next = pp || row1.querySelector(":scope > .wv-bm-tb-button");
                if (btn.parentNode !== row1 || btn.nextElementSibling !== next) row1.insertBefore(btn, next);
            }
            else {
                const after = pp || bar.querySelector(":scope > :is(.wv-bm-tb-button, [id^='wv-bookmarks-toolbar-button'])") || bar.querySelector(":scope > :is(#zotero-tb-collection-add, .zotero-tb-collection-add)");
                if (after ? btn.previousElementSibling !== after : btn.parentNode !== bar) { if (after) after.after(btn); else bar.insertBefore(btn, bar.querySelector(":scope > spacer")); }
            }
            let ro = watched.get(host);
            if (!ro) watched.set(host, ro = new (win as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver(() => { const lp = live(); if (lp) lp._wvSgTbFit(host); }));
            // Beside the pane's width: the switch's tabs, Zotero's search box opening.
            for (const el of [host, btn, row1 ? row1.querySelector(":scope > .wv-lt-strip") : bar.lastElementChild]) if (el) ro.observe(el);
            this._wvSgTbFit(host);
        }
        // Those of a closed view, of a row 1 gone.
        for (const b of Array.from(doc.querySelectorAll("#" + BTN_ID))) if (!keep.has(b)) this._wvSgTbDrop(b);
    }
    /** Not drawn when `host` has no room for all of it, or when anything else there would be narrower or on another line for it
     *  (Zotero's toolbar wraps). Where row 1 has pins they are counted with it (left-pins.ts). */
    _wvSgTbFit(host: Element): void {
        const btn = host.querySelector(":scope > #" + BTN_ID);
        if (!btn) return;
        if (host.querySelector(":scope > .wv-lt-jumps")) { btn.removeAttribute(TIGHT); (this as unknown as Host)._wvTbPinFit(host); return; }
        const others = (): string => Array.from(host.querySelectorAll("toolbarbutton, search-textbox")).filter((x) => x !== btn).map((x) => { const r = x.getBoundingClientRect(); return Math.round(r.width) + "/" + Math.round(r.top); }).join(" ");
        if (!host.getBoundingClientRect().width) return;
        btn.setAttribute(TIGHT, "");
        const without = others();
        btn.removeAttribute(TIGHT);
        if (btn.getBoundingClientRect().width < 27.5 || others() !== without) btn.setAttribute(TIGHT, "");
    }
    _wvSgTbDrop(b: Element): void {
        const host = b.parentElement;
        b.remove();
        if (host) { watched.get(host)?.disconnect(); watched.delete(host); }
    }

    _wvSgTbMake(win: Window, tag: string): Element {
        const doc = win.document as Document & { createXULElement(n: string): Element }, btn = doc.createXULElement("toolbarbutton") as HTMLElement;
        btn.id = BTN_ID;
        btn.setAttribute("class", "zotero-tb-button");
        btn.setAttribute("tabindex", "-1");
        btn.setAttribute("data-wv-tag", tag);
        // Zotero's ink above, Weavero's amber below, as every icon of Weavero's beside Zotero's own.
        btn.style.setProperty("list-style-image", 'url("' + wvAmberHalfIconUri(20, "0 0 20 20", wvSgIconBody20, "context-fill", "context-stroke") + '")');
        btn.style.setProperty("-moz-context-properties", "fill, fill-opacity, stroke");
        // Its own ink, as the Bookmarks button's: Zotero's toolbar gives one to its own buttons only.
        btn.style.setProperty("fill", "currentColor");
        btn.style.setProperty("stroke", WV_AMBER_THEMED);
        const name = (): void => { const lp = live(); if (lp) lp._wvSgTbName(win, btn); };
        btn.addEventListener("mouseenter", name);
        btn.addEventListener("focus", name);
        btn.setAttribute("tooltiptext", say("tab-title"));
        btn.setAttribute("aria-label", say("tab-title"));
        const go = (where: WvOpenWhere | null | undefined): void => { const lp = live(); if (lp && where) void lp._wvSgTbOpen(win, btn, where).catch((e: unknown) => Zotero.logError(e as Error)); };
        btn.addEventListener("command", (e) => go(live()?._wvOpenWhere(e)));
        // A middle click makes no command.
        btn.addEventListener("auxclick", (e) => { if (e.button !== 1) return; e.preventDefault(); e.stopPropagation(); go("background"); });
        btn.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); const lp = live(); if (lp) lp._wvSgTbMenu(win, e); });
        return btn;
    }

    /** Its tooltip and its spoken name: what a press would show. */
    _wvSgTbName(win: Window, btn: Element): void {
        const { base, instead } = targetOf(win, btn), n = base.kind === "items" ? base.keys!.length : 0;
        const first = say("tb-tip", { kind: n ? "items" : "place", count: n, name: n ? "" : wvSgBaseName(base) });
        btn.setAttribute("aria-label", first);
        btn.setAttribute("tooltiptext", instead ? first + "\n" + say("tb-instead", { name: instead }) : first);
    }

    /** The window's Suggested tab on what the button is for: "background" not selected, "beside" next to the tab the button is in,
     *  else in front (it has no window of its own). In front already, it keeps what it shows. */
    async _wvSgTbOpen(win: Window, btn: Element, where: WvOpenWhere): Promise<Tab | null> {
        const P = this as unknown as Host, Z = (win as Win).Zotero_Tabs;
        if (win.closed || !Z || !P._wvSgOn()) return null;
        const v = P._wvSgViewOf(win), there = P._wvSgTabID(win);
        if (there && Z.selectedID === there) return P._wvSgOpen(win, {});
        const to = targetOf(win, btn).base, base = v && wvSgSameBase(v.base, to) ? undefined : to;
        if (where === "background") return P._wvSgOpen(win, { base, select: false });
        const src = where === "beside" && P._wvTabSplitOn() ? P._wvOpenSourceTab(win, btn) || Z.selectedID : null;
        if (!src) return P._wvSgOpen(win, { base });
        const t = P._wvSgOpen(win, { base, select: false });
        if (t && t.id !== src) await P._wvOpenArrange(win, src, t.id, null, false);
        return t;
    }

    _wvSgTbMenu(win: Window, e: MouseEvent): void {
        const doc = win.document as Document & { createXULElement(n: string): Element };
        doc.getElementById(MENU_ID)?.remove();
        const pop = doc.createXULElement("menupopup") as Element & { openPopupAtScreen(x: number, y: number, menu: boolean): void };
        pop.id = MENU_ID;
        wvMenuItem(doc, { l10n: { id: "weavero-suggested-tb-hide" }, onCommand: () => { Zotero.Prefs.set("weavero." + WV_SG_TB_PREF, false); } }, pop);
        wvPopupHost(doc).appendChild(pop);
        pop.addEventListener("popuphidden", () => pop.remove());
        pop.openPopupAtScreen(e.screenX, e.screenY, true);
    }

    _wvSgTbApplyAll(): void { for (const w of wvMainWins() as Window[]) this._wvSgTbWire(w); }
    /** `win` without the button, its sheet, its menu. */
    _wvSgTbRemove(win: Window): void {
        const doc = win.document;
        if (!doc) return;
        for (const b of Array.from(doc.querySelectorAll("#" + BTN_ID))) this._wvSgTbDrop(b);
        doc.getElementById(MENU_ID)?.remove();
        wvRemoveStyle(doc, STYLE_ID);
    }
}

const _stDescriptors = Object.getOwnPropertyDescriptors(_SuggestedToolbarMixin.prototype);
delete (_stDescriptors as { constructor?: unknown }).constructor;
export const suggestedToolbarMethods = _stDescriptors;
