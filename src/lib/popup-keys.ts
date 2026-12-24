// The keyboard of Weavero's filter popups in the Researchers tab: the researchers' filter, a researcher's sources and
// Publications, Citing My Work. Each takes the focus when it opens, and Escape closes it wherever the focus is in the window
// (keyrev141, 2026-12-23: three of them listened on the popup alone and never took the focus, so Escape did nothing or closed
// the page under them; the researchers' filter had it right since the review of 2026-12-02).

import { winOf } from "./dom";
import { wvListen, wvUnlisten } from "./listen";

export interface WvPopupKeysSpec {
    win: Window;
    /** This popup's key of lib/listen.ts, one per kind of popup. */
    key: string;
    panel: HTMLElement;
    tag: string;
    /** False while the popup is not what the user sees: its tab is not the selected one. An Escape there -- in the library's
     *  quick search -- was swallowed and the focus sent to a hidden funnel (merge review 2026-12-04). */
    active: () => boolean;
    /** Close it, the focus back on its button. */
    close: () => void;
}

/** Escape heard first, on the window (a click on the button focuses nothing on macOS, and the caret may be in a search field
 *  whose own Escape would clear its text); for this opening only: `wvPopupKeysOff` at the close. */
export function wvPopupKeys(s: WvPopupKeysSpec): void {
    wvUnlisten(s.win, s.key);
    // Focusable itself: the focus goes to it at the opening, and back to it when the tile that had it is gone.
    s.panel.setAttribute("tabindex", "-1");
    s.panel.addEventListener("keydown", wvAltPress);
    wvListen(s.win, s.key, "keydown", (e: KeyboardEvent) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        if (!s.panel.isConnected) { wvUnlisten(s.win, s.key); return; }
        if (!s.active()) return;
        e.preventDefault(); e.stopPropagation();
        s.close();
    }, true, s.tag);
}

/** Alt+Enter or Alt+Space on a button: a click with its Alt, which hides what a click shows. Zotero presses the focused
 *  button itself (zoteroPane.js handleKeyDown, `event.target.click()`), and the Alt was lost: the tile's value was shown
 *  alone, the contrary of what was asked. A `keydown` listener of the box that holds the buttons; true when it acted. */
export function wvAltPress(e: KeyboardEvent): boolean {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== "Enter" && e.key !== " ") || e.defaultPrevented) return false;
    const t = e.target as Element | null;
    const b = t && typeof t.closest === "function" ? t.closest("button, [role='button']") : null;
    const w = b ? winOf(b) as (Window & typeof globalThis) | null : null;
    if (!b || !w) return false;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) b.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: true, view: w }));
    return true;
}

const escKey = (popup: Element): string => "lazy:" + popup.id + ":esc";

/** The popup is gone (tabs.ts _wvTabsMenuPopWatch hears it, whatever closed it): its listener off the window, unless the
 *  popup is open again. */
export function wvPopupEscapeOff(win: Window, popup: Element): void {
    if (!win.document.getElementById(popup.id)) wvUnlisten(win, escKey(popup));
}

/** Escape for a popup drawn inside one of Zotero's own panels (List All Tabs). Gecko closes the whole panel on a real Escape
 *  before any listener inside it hears the key; the window hears it first. While the focus is in `popup` or on its `anchor`,
 *  the key is kept from the panel and given again to the element that has the focus, whose own listeners decide (the tag
 *  field's text first, then the popup). It comes through this listener again, trusted as every event Weavero sends: `again`
 *  lets it pass; Gecko's panel goes by the key code, which it has not. For this opening only: `wvPopupEscapeOff`. */
export function wvPopupEscape(win: Window, popup: HTMLElement, anchor: Element, tag: string): void {
    const key = escKey(popup);
    let again = false;
    wvUnlisten(win, key);
    wvListen(win, key, "keydown", (e: KeyboardEvent) => {
        if (e.key !== "Escape" || again || e.defaultPrevented) return;
        if (!popup.isConnected) { wvUnlisten(win, key); return; }
        const t = e.target as Element | null, w = t ? winOf(t) as (Window & typeof globalThis) | null : null;
        if (!t || !w || !(popup.contains(t) || anchor.contains(t))) return;
        e.preventDefault(); e.stopPropagation();
        again = true;
        try { t.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true, composed: true })); }
        finally { again = false; }
    }, true, tag);
}

/** The keyboard starts in the popup: Tab then walks its tiles. Once it is filled and in its place. */
export function wvPopupFocus(panel: HTMLElement): void {
    try { panel.focus({ preventScroll: true }); } catch (e) {}
}

export function wvPopupKeysOff(win: Window, key: string): void {
    wvUnlisten(win, key);
}
