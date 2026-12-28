/* global describe, it, before, after, assert, Zotero, wvT */

// G-20261220-11 (GUI campaign S11, 2026-12-20): Weavero disabled while the item pane showed one of its sections at
// its top left the pane blank under the title, until another item was selected. Measured on Zotero 11.0: the
// section gone, the pane stayed at scrollTop 1473 of the 1961 px Zotero had reserved, all its sections above the
// top edge. A section switched off in Settings goes the same way (_wvBlUnregisterSectionFor), used here.

describe("Weavero — the item pane when a section it shows goes", function () {
    this.timeout(60000);
    let wv, doc, item, det, par;
    const ours = () => [...det.querySelectorAll("item-pane-custom-section:not([hidden])")].filter((e) => /weavero-(links|backlinks)$/.test(e.dataset.pane));
    /** The px of the remaining sections drawn inside the pane's visible part. */
    const seen = () => {
        const p = par.getBoundingClientRect();
        return [...par.querySelectorAll(":scope > [data-pane]:not([hidden])")].reduce((n, e) => {
            const r = e.getBoundingClientRect();
            return n + Math.max(0, Math.min(r.bottom, p.bottom) - Math.max(r.top, p.top));
        }, 0);
    };

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBlUnregisterSection", "_wvLkDestroy", "_wvBlApplySectionPref", "_wvLkApplySectionPref"]) wvT.method(m);
        const win = Zotero.getMainWindow();
        doc = win.document;
        item = await wvT.createItem("journalArticle", { title: "WV-TEST pane", abstractNote: "x ".repeat(400) });
        await win.ZoteroPane.selectItem(item.id);
        det = doc.querySelector("#zotero-item-details");
        assert.isOk(det, "the item pane");
        par = det._paneParent;
    });
    after(async function () {
        try { wv._wvBlApplySectionPref(); wv._wvLkApplySectionPref(); } catch (e) {}
        if (item) await wvT.erase(item);
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("Item Links at the pane's top, then both link sections gone: the pane shows its last sections, not a blank", async function () {
        assert.isOk(await wvT.waitFor(() => ours().length === 2, 15000, 50), "fixture: Item Links and Backlinks shown");
        await det.scrollToPane(ours()[0].dataset.pane, "instant");
        const top = par.scrollTop;
        assert.isAbove(top, 0, "fixture: the pane is scrolled");
        assert.isAbove(seen(), 20, "fixture: something is shown");
        wv._wvLkDestroy();
        wv._wvBlUnregisterSection();
        assert.isOk(await wvT.waitFor(() => ours().length === 0, 5000, 50), "both sections gone");
        assert.isAbove(seen(), 20, "sections in view (px); scrollTop " + top + " -> " + par.scrollTop);
    });

    it("the pane at its top stays there", async function () {
        wv._wvBlApplySectionPref();
        assert.isOk(await wvT.waitFor(() => det.querySelector("item-pane-custom-section[data-pane$='weavero-backlinks']"), 15000, 50), "Backlinks back");
        par.scrollTop = 0;
        wv._wvBlUnregisterSection();
        assert.equal(par.scrollTop, 0);
        assert.isAbove(seen(), 100, "Info in view");
    });
});
