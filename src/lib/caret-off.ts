// A window's text caret, left on by a field that went away with the keyboard in it (caretoff1313, 2026-12-27).
//
// Gecko's editor switches the caret of its window on at the field's focus and off at its blur (EditorBase::InitializeSelection,
// FinalizeSelection). A focused field taken out of the document gets no blur (nsFocusManager::ContentRemoved: "don't fire any
// events"), and nothing else switches the caret of a chrome window off: Page Up, Page Down, Home and End then move it, and the
// focus with it, where they should scroll (nsGlobalWindowCommands.cpp, nsSelectMoveScrollCommand), until some text field is
// entered and left. Read in mozilla-firefox/firefox, main. Guard: test/caret-off.spec.js.

type Focused = Element & { type?: string; isContentEditable?: boolean };

/** The input types that take no typed text: a focused one has no caret to keep. */
const NO_TEXT = /^(button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/;

/** Called after a part of `win`'s page was taken out: its caret off, unless a text field has the keys (it was given them back,
 *  or never lost them), or caret browsing is on (accessibility.browsewithcaret: that caret is the user's own). It fires no
 *  blur, so no field saves or drops anything by it; it never moves the focus and never throws. */
export function wvCaretOff(win: Window): void {
    try {
        if (!win || win.closed || Services.prefs.getBoolPref("accessibility.browsewithcaret", false)) return;
        // Inside a shadow root too: the field of a search-textbox.
        const f = Services.focus.getFocusedElementForWindow(win as never, false, {}) as Focused | null;
        if (f && (f.isContentEditable || f.localName === "textarea" || (f.localName === "input" && !NO_TEXT.test(String(f.type || ""))))) return;
        const I = Components.interfaces as unknown as Record<string, never>;
        const shell = (win as unknown as { docShell: { QueryInterface(i: never): { getInterface(i: never): { QueryInterface(i: never): { getCaretEnabled(): boolean; setCaretEnabled(on: boolean): void } } } } }).docShell;
        const caret = shell.QueryInterface(I.nsIInterfaceRequestor).getInterface(I.nsISelectionDisplay).QueryInterface(I.nsISelectionController);
        if (caret.getCaretEnabled()) caret.setCaretEnabled(false);
    }
    catch (e) { Zotero.debug("[Weavero] caret off err: " + (e instanceof Error ? e.message : "")); }
}
