/* global describe, it, assert, Zotero */

// List All Tabs: where a dragged tab may be dropped. A saved window, a stored session and Recently Closed stand in the list
// with no window behind them: a tab dropped there went to the front of the window whose list it is (review of 2026-12-31).

describe("Weavero — List All Tabs: a tab dropped on a window that is not open", () => {
    it("is no place to drop it; the section of an open window is", () => {
        const wv = wvT.method("_wvResolvePopupDropTarget") && wvT.plugin(), win = Zotero.getMainWindow(), doc = win.document;
        const el = (cls, parent) => { const e = doc.createElement("div"); e.className = cls; if (parent) parent.appendChild(e); return e; };
        const panel = el("wv-test-panel", null);
        const saved = el("wv-winscope", panel), head = el("wv-winheader", saved);
        const open = /** @type {any} */ (el("wv-winscope", panel));
        open._wvWin = win;
        // Compared first: a wrong answer holds a window, which the assertion could not write out.
        assert.isTrue(wv._wvResolvePopupDropTarget(panel, head, null) === null, "a saved window: no place to drop");
        const r = wv._wvResolvePopupDropTarget(panel, open, null);
        assert.isTrue(!!r && r.container === open && r.target.win === win && r.target.isReader === false, "an open one");
    });
});
