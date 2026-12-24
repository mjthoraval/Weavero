/* global describe, it, before, after, assert, Zotero, Services, wvT */

// Weavero's windows built on Zotero's basic viewer (standalone/basicViewer.xhtml) put their own content in place of its
// <browser>. The viewer's load handler reads that browser after ours has run: taken away before it, the console got
// "can't access property ..., browser is null" (basicViewer.js) at each opening (the Publications window's audit,
// 2026-12-22; that window: people-popwin.spec.js). Each of the others, opened with the console listened to.

describe("Weavero — windows on Zotero's viewer: opening one leaves no error of the viewer's", function () {
    this.timeout(60000);
    let wv, win, rec;

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvHidOpenManager", "_wvSbDetailsOpen", "_wvFdAlertsOpen", "_wvLtOpenWindow"]) wvT.method(m);
        win = Zotero.getMainWindow();
        rec = await wv._wvPeopleCreate("Viewerby", "Ute");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
    });

    after(async function () {
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
    });

    /** @type {Array<[string, () => any, string]>} */
    const WINDOWS = [
        ["the Collections and Libraries Manager", () => wv._wvHidOpenManager(win), ".wv-hid-mgr-box"],
        ["the structure data's Details", () => wv._wvSbDetailsOpen(win), ".wv-sbd"],
        ["the feeds' alerts", () => wv._wvFdAlertsOpen(win), "#wv-fda"],
        ["the family tree", () => wv._wvLtOpenWindow(win, rec.id), ".wv-pp-lt-win"],
    ];
    for (const [name, open, content] of WINDOWS) {
        it(name, async function () {
            const seen = [];
            const on = { observe(m) { try { const t = String(m.message); if (/basicViewer\.js/.test(t)) seen.push(t.slice(0, 200)); } catch (e) {} } };
            let w = null;
            Services.console.registerListener(on);
            try {
                w = open();
                assert.isOk(w, "opened");
                assert.isOk(await wvT.waitFor(() => (w.document.querySelector(content) ? true : null), 10000, 20), "its content");
                assert.isOk(await wvT.waitFor(() => (!w.document.getElementById("browser") ? true : null), 3000, 20), "the viewer's browser away");
                await wvT.sleep(150);   // fixed-wait: the console's messages are handed over in their own turn
                assert.deepEqual(seen, [], "no error of the viewer's");
                assert.isNotEmpty(w.document.title, "a title");
                assert.notInclude(w.document.title, "about:", "its own title, not the viewer's page's");
            }
            finally {
                Services.console.unregisterListener(on);
                if (w && !w.closed) { w.close(); await wvT.waitFor(() => (w.closed ? true : null), 5000, 20); }
                await wvT.sleep(50);   // fixed-wait: the holds are dropped once the unload is over
            }
        });
    }
});
