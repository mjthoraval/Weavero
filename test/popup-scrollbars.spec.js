/* global describe, it, before, after, assert, Zotero, wvT, Services */
// The scrollbars of Weavero's popups follow the theme: Zotero's own scrollers' colours (scss/elements/_itemDetails.scss),
// not the platform's white bar on a dark popup (seen on the Publications funnel's pictures, 2026-12-22). The three
// funnels of the Researchers tab, opened for real: people-wfilter.spec.js, popups.spec.js, citing-section.spec.js.
describe("Weavero — the scrollbars of its popups follow the theme", function () {
    this.timeout(60000);
    const DARK = "ui.systemUsesDarkTheme";
    let wv, win, doc; const made = [];

    before(function () { wv = wvT.plugin(); wvT.method("_openFilterPanel"); win = Zotero.getMainWindow(); doc = win.document; });
    after(function () {
        for (const e of made) e.remove();
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        const p = doc.getElementById("wv-filter-popup"); if (p && p.hidePopup) p.hidePopup();
    });

    /** What a scroller of Zotero's own gets, in the theme shown now. */
    const zoteros = () => {
        const d = doc.createElement("div"); d.style.scrollbarColor = "var(--color-scrollbar) var(--color-scrollbar-background)";
        doc.documentElement.appendChild(d); const v = win.getComputedStyle(d).scrollbarColor; d.remove(); return v;
    };
    const barOf = (el) => win.getComputedStyle(el).scrollbarColor;
    /** A bare popup of that kind. Its own colour, which its lists inherit: what is in a closed menu has no style. */
    const standIn = (tag, attrs) => {
        const e = tag === "div" ? doc.createElement("div") : doc.createXULElement(tag);
        for (const k of Object.keys(attrs)) e.setAttribute(k, attrs[k]);
        doc.documentElement.appendChild(e); made.push(e);
        return e;
    };

    it("a panel or a menu of Weavero's, by its id or its class, and a popup of the page, in both themes", async function () {
        const popups = {
            "panel by id": standIn("panel", { id: "wv-test-bars" }),
            "panel by class": standIn("panel", { class: "wv-test-panel" }),
            "menu by id": standIn("menupopup", { id: "wv-test-bars-menu" }),
            "popup in the window": standIn("div", { id: "wv-test-bars-popup" }),
        };
        const other = standIn("panel", { id: "test-not-weaveros" });
        const seen = [];
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            assert.isOk(await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark ? true : null), 5000, 50), "the theme " + dark);
            const want = zoteros(); seen.push(want);
            assert.notEqual(want, "auto", "Zotero has its colours");
            for (const k of Object.keys(popups)) assert.equal(barOf(popups[k]), want, k + ", dark " + dark);
            assert.equal(barOf(other), "auto", "another plugin's panel is left alone");
        }
        assert.notEqual(seen[0], seen[1], "light and dark differ");
    });

    it("the library tab's funnel and Zotero's list of tabs", async function () {
        wv._wvWithFilterWin(win, () => wv._openFilterPanel());
        const p = await wvT.waitFor(() => doc.getElementById("wv-filter-popup"), 8000, 50);
        assert.isOk(p, "the funnel's popup");
        assert.equal(barOf(p), zoteros());
        const tabs = doc.getElementById("zotero-tabs-menu-list");
        assert.isOk(tabs, "Zotero's list of tabs");
        assert.equal(barOf(tabs), zoteros());
    });
});
