/* global describe, it, before, after, assert, Zotero, wvT */

// The filter popup's own tooltips took the nearest `title` above the pointer, and above the panel that is the main
// window's: hovering an untitled spot of the popup showed the window's title (G-20261220-14, GUI campaign).
// Red before the fix: the first case.
describe("Weavero — the filter popup's tooltip never shows the window's title (G-20261220-14)", function () {
    this.timeout(60000);
    let wv, win, doc, root, had;
    const TITLE = "WV-TEST window title";
    const popup = () => doc.getElementById("wv-filter-popup");
    const tip = () => doc.getElementById("wv-filter-tooltip");
    // Only the events sent here are heard: the machine's own pointer may rest where a tile of the popup comes (GitHub's Windows, 2026-12-26).
    let ours = false;
    const keepOut = (e) => { if (!ours) e.stopImmediatePropagation(); };
    const over = (el) => { ours = true; try { el.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true, cancelable: true })); } finally { ours = false; } };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_openFilterPanel", "_wvWithFilterWin"]) wvT.method(m);
        win = /** @type {any} */ (Zotero.getMainWindow());
        doc = win.document;
        root = doc.documentElement;
        had = root.getAttribute("title");
        root.setAttribute("title", TITLE);
        for (const t of ["mouseover", "mouseout"]) win.addEventListener(t, keepOut, true);
        wv._wvWithFilterWin(win, () => wv._openFilterPanel());
        const p = await wvT.waitFor(() => { const x = popup(); return x && x.state === "open" && x.querySelector(".wv-filter-popup-headbar") ? x : null; }, 10000, 50);
        assert.ok(p, "the filter popup opened");
    });

    after(function () {
        try { const p = popup(); if (p) p.hidePopup(); } catch (e) {}
        if (win) for (const t of ["mouseover", "mouseout"]) win.removeEventListener(t, keepOut, true);
        if (!root) return;
        if (had === null) root.removeAttribute("title");
        else root.setAttribute("title", had);
    });

    it("over an untitled spot: no tooltip; over a titled control: its own", async function () {
        const p = popup();
        const bare = p.querySelector(".wv-filter-panel-inner");
        assert.isOk(bare, "the popup's content");
        assert.strictEqual(bare.closest("[title]"), root, "fixture: nothing titled between that spot and the window");
        tip().removeAttribute("label");
        over(bare);
        await wvT.sleep(700);   // fixed-wait: the tooltip's 350-ms delay, and as much again: nothing must come
        assert.notStrictEqual(tip().getAttribute("label"), TITLE, "the window's title is not shown");
        assert.isNull(tip().getAttribute("label"), "no tooltip at all");
        const titled = Array.from(p.querySelectorAll("[title]")).find((e) => e.getAttribute("title") && e.getBoundingClientRect().width > 0);
        assert.isOk(titled, "fixture: a titled control in the popup");
        over(titled);
        await wvT.waitFor(() => tip().getAttribute("label") === titled.getAttribute("title"), 3000, 50);
        assert.strictEqual(tip().getAttribute("label"), titled.getAttribute("title"), "a titled control keeps its tooltip");
    });
});
