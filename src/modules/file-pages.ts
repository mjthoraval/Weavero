// Module: file-pages -- how Weavero's pages (Researchers, Suggested Papers, Library Overview) stand in
// Zotero's File menu: each with its icon, its lower half amber, the group between two lines, and every label of the menu
// in one column (MJT 2026-12-30 22:24, 23:13, on "Should I indicate what is from Weavero?"). pane.ts registers them, with
// the other entries of the menu bar (_wvRegisterMenubarWindowEntries). On macOS the lines alone: the system draws the menu bar, and an icon in
// colour there does not turn white on the selected entry.
// Guard: test/file-menu-pages.spec.js.

import { wvMenuHalfIcons } from "./constants";
import { wvLoIconBody } from "./libover";
import { wvMenuGutter } from "../lib/menu";
import { wvPpSolidBody } from "../lib/people-mark";
import { wvSgIconBody } from "../lib/suggest-icons";

/** Which of the pages are on, asked of the live plugin. */
type Host = { _wvPeopleOn(): boolean; _wvSgOn(): boolean; _wvLoOn(): boolean; _wvLoOpenFile(win: Window | null): unknown };
type Ctx = { menuElem: HTMLElement; setVisible(on: boolean): void };
type Icons = { icon?: string; darkIcon?: string };

const half = (body: (paint: string) => string): Icons => (Zotero.isMac ? {} : wvMenuHalfIcons(body));

/** The icon of each entry, for its MenuManager data. */
export function wvFilePageIcons(): { people: Icons; suggested: Icons } {
    return {
        people: half((paint) => wvPpSolidBody(paint)),
        suggested: half(wvSgIconBody),
    };
}

/** Does File show one of the pages in the window of `el`? */
export function wvFilePagesOn(p: Host | null, el: Element): boolean {
    const win = el.ownerDocument.defaultView as (Window & { Zotero_Tabs?: unknown }) | null;
    return !!(p && win && win.Zotero_Tabs && (p._wvPeopleOn() || p._wvSgOn() || p._wvLoOn()));
}

/** The Library Overview entry (libover.ts), after the other pages. `place` is pane.ts's. */
export function wvFilePageLibOver(live: () => Host | null, place: (el: Element, index: number, after?: Element) => void) {
    return {
        menuType: "menuitem",
        l10nID: "weavero-lo-file",
        ...half(wvLoIconBody),
        onShowing: (_ev: unknown, ctx: Ctx) => {
            const el = ctx.menuElem, popup = el.parentNode as Element | null, p = live(), w = el.ownerDocument.defaultView as (Window & { Zotero_Tabs?: unknown }) | null;
            el.dataset.wvMenubar = "libover";
            const after = popup && ["suggested", "people"].map((k) => popup.querySelector(`:scope > [data-wv-menubar="${k}"]`)).find((x) => !!x);
            if (after) place(el, -1, after);
            ctx.setVisible(!!(p && p._wvLoOn()) && !!(w && w.Zotero_Tabs));
        },
        onCommand: (_ev: unknown, ctx: Ctx) => { const p = live(); if (p) p._wvLoOpenFile(ctx.menuElem.ownerDocument.defaultView); },
    };
}

/** The line above them. LAST of the menu's list: the pages are in place, shown or not, when it asks. First in the menu
 *  (opened from the hamburger, or the tabs menu off, on Zotero 10) the tidy that pane.ts's sep() armed hides it. */
export function wvFilePagesTop(live: () => Host | null) {
    return {
        menuType: "separator",
        onShowing: (_ev: unknown, ctx: Ctx) => {
            const el = ctx.menuElem, popup = el.parentNode as Element | null;
            el.dataset.wvMenubar = "pagesep";
            const first = popup && popup.querySelector(':scope > [data-wv-menubar="people"]');
            if (popup && first) popup.insertBefore(el, first);
            const on = wvFilePagesOn(live(), el);
            ctx.setVisible(on);
            wvMenuGutter(popup, on);
        },
    };
}

/** Teardown: Zotero's labels back where they were, in one window. */
export function wvFilePagesOff(doc: Document | null | undefined): void {
    wvMenuGutter(doc && doc.getElementById("menu_FilePopup"), false);
}
