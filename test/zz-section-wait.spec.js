/* global describe, it, before, after, assert, Zotero, wvT */

// Weavero's item-pane sections are registered together after a removal: one `refresh` / `itempane`, each of which
// renders every item pane again.
//
// A section taken off less than 1.5 s ago waits 400 ms before it is registered again (backlinks.ts
// _wvBlRegisterSectionFor: Zotero's removal notice must land first), and the sections that wait go in one batch. A
// section with no recent removal of its own did not wait: at a plugin reload, "Cited by" -- not shown when the
// plugin stopped, wanted when it started again -- was registered at once and the five others 400 ms later, a third
// refresh in one reload (zz-reload-refresh-storm.spec.js, red in the full suite only, on Zotero 10 and 11; probe
// rlp1, 2026-12-16: removals 746 ms old for five sections, 295,772 ms for Cited by).
//
// Throwaway sections of the spec's own, so that the count does not depend on which sections the run left on.

describe("Weavero — the item-pane sections registered after a removal wait together", function () {
    this.timeout(60000);
    const desc = (k) => ({
        paneID: "wv-test-wait-" + k, inst: "_wvTestWait" + k, glob: "_wvTestWait" + k, at: "_wvTestWaitAt" + k, timer: "_wvTestWaitT" + k,
        header: { l10nID: "weavero-backlinks-header", icon: "chrome://zotero/skin/16/universal/related.svg", darkIcon: "chrome://zotero/skin/16/universal/related.svg" },
        sidenav: { l10nID: "weavero-backlinks-sidenav", icon: "chrome://zotero/skin/20/universal/related.svg", darkIcon: "chrome://zotero/skin/20/universal/related.svg" },
        bodyXHTML: "<html:div></html:div>",
        hooks: { init: "_wvTestNone", destroy: "_wvTestNone", itemChange: "_wvTestNone", render: "_wvTestNone", asyncRender: "_wvTestNone" },
        enabled: () => true,
    });
    const g = /** @type {any} */ (Zotero);
    const made = [];
    let p, lib, obsID, n = 0;

    before(function () {
        p = wvT.plugin();
        if (!p || typeof p._wvBlRegisterSectionFor !== "function") wvT.absent("plugin._wvBlRegisterSectionFor");
        lib = wvT.lib();
        if (!lib || typeof lib.wvPluginApiBatch !== "function") wvT.absent("lib.wvPluginApiBatch");
        obsID = Zotero.Notifier.registerObserver({ notify(ev, type) { if (ev === "refresh" && type === "itempane") n++; } }, ["itempane"], "wv-test-section-wait");
    });

    after(function () {
        try { Zotero.Notifier.unregisterObserver(obsID); } catch (e) {}
        for (const d of made) {
            try { p._wvBlUnregisterSectionFor(d); } catch (e) {}
            for (const k of [d.inst, d.timer]) { try { delete p[k]; } catch (e) {} }
            for (const k of [d.glob, d.at]) { try { delete g[k]; } catch (e) {} }
        }
    });

    const quiet = async () => {
        let last = -1;
        while (last !== n) { last = n; await wvT.sleep(1800); }   // fixed-wait: past the 1.5 s in which a removal makes a registration wait, with no refresh in between
    };

    // Both orders: the section with no removal registered before the one that waits, and after it.
    for (const [title, first] of /** @type {[string, boolean][]} */ ([["before", true], ["after", false]])) {
        it("a section never taken off, registered " + title + " one that was: one refresh for the two", async function () {
            const off = desc("Off" + title), fresh = desc("Fresh" + title);
            made.push(off, fresh);
            await quiet();
            assert.isTrue(p._wvBlRegisterSectionFor(off), "fixture: the first section is taken");
            assert.isOk(p[off.inst], "fixture: with nothing removed lately it is registered at once");
            await quiet();
            n = 0;
            lib.wvPluginApiBatch(() => { p._wvBlUnregisterSectionFor(off); });
            lib.wvPluginApiBatch(() => { for (const d of first ? [fresh, off] : [off, fresh]) p._wvBlRegisterSectionFor(d); });
            const both = await wvT.waitFor(() => !!(p[off.inst] && p[fresh.inst]), 10000, 50);
            assert.isOk(both, "both sections are registered");
            await wvT.waitFor(() => n >= 2, 10000, 50);
            await wvT.sleep(800);   // fixed-wait: a third refresh, if any, comes within the 400-ms wait
            assert.equal(n, 2, "itempane refreshes: one for the removal, one for the two registrations");
        });
    }
});
