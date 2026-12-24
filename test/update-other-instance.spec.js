/* global describe, it, before, afterEach, assert, Zotero, Services, Components, ChromeUtils, Ci */

// Zotero's updater keeps Firefox's "only instance" safeguard: while ANOTHER
// instance of the SAME installation runs (another profile, another user of the
// computer), its update CHECK awaits waitForOtherInstances() -- a poll every
// 5 min, for up to 6 h -- and canApplyUpdates stays false (UpdateService.sys.mjs
// isOtherInstanceRunning / waitForOtherInstances, read in the omni.ja of 10.0.6
// and of 11, 2026-11-27). The Software Update window then sits on "Checking for
// Updates", or ends on "Unable to Update" (no permissions, it says), with no
// word of the real cause. MJT runs two profiles of one installation. Weavero
// adds a line to that window, under its "Currently installed" version, shown
// only while another instance runs, kept in step at every page change.
//
// The spec overrides the plugin's one probe, `_wvUpdOtherInstanceRunning`; only
// the probe's own case stands in for the real test (nsIUpdateSyncManager). The
// window is Zotero's own (Zotero.openCheckForUpdatesWindow): it starts a real
// update check, whose result (any page) the spec never depends on -- the line
// sits on EVERY page, so a page change the check makes meanwhile changes
// nothing asserted here.
//
// The Weavero mark (MJT 2026-11-28, "it will be confusing to the user where it
// is coming from"; work/wvmark-plan-2026-11-28.md): both lines sit in ONE box
// per page, lib/notice.ts's `.wv-notice` -- Weavero's icon (decorative), the
// label "Weavero", the accessible name "Added by Weavero" -- selectable like the
// rest of the window, and gone with everything else at Weavero's teardown.
//
// FAILS before 1.3.0 updhint (no line, no probe); the box before 1.3.0-wvmark
// (the lines were bare XUL descriptions in the page, no `.wv-notice`).

describe("Weavero — Software Update: the 'another Zotero is running' line", function () {
    this.timeout(60000);
    const MSG = "weavero-misc-update-other-instance";
    const HINT = ".wv-update-other-instance";
    const VER = ".wv-update-current-version";
    const BOX = ".wv-notice";
    const PREF = "app.update.checkOnlyInstance.enabled";
    let wv, lib;
    let opened = null;
    let state = { on: false };

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        if (!lib || typeof lib.wvStr !== "function") wvT.absent("Zotero.Weavero.lib.wvStr");
        wvT.method("_wvUpdOtherInstanceRunning");
        wvT.method("_wvUpdOtherInstanceSync");
        wvT.method("_setupUpdateWindowListener");
        wvT.method("_teardownUpdateWindowListener");
    });

    afterEach(async function () {
        try { delete wv._wvUpdOtherInstanceRunning; } catch (e) {}
        const w = opened;
        opened = null;
        if (w && !w.closed) {
            try { w.close(); } catch (e) {}
            await wvT.waitFor(() => w.closed, 5000);
        }
    });

    const text = () => {
        const t = lib.wvStr(MSG, null, null);
        assert.notStrictEqual(t, MSG, MSG + " is in weavero.ftl");
        assert.isAbove(t.length, 40, "a sentence, not a stub");
        return t;
    };

    // Open Zotero's own Software Update window with the probe answering
    // `state.on`, and wait for Weavero's version line (its injection done).
    const open = async () => {
        assert.isNull(Services.wm.getMostRecentWindow("Update:Wizard"), "no Software Update window open before the test");
        wv._wvUpdOtherInstanceRunning = () => state.on;
        Zotero.openCheckForUpdatesWindow();
        const w = await wvT.waitFor(() => Services.wm.getMostRecentWindow("Update:Wizard"), 10000);
        assert.isOk(w, "the Software Update window opened");
        opened = w;
        const ok = await wvT.waitFor(() => {
            const d = w.document;
            return !!(d && d.querySelector("wizard") && d.querySelector("wizardpage " + VER));
        }, 10000);
        assert.isOk(ok, "Weavero's 'Currently installed' line is in the window");
        return w;
    };
    const pages = (w) => [...w.document.querySelectorAll("wizardpage")];
    const hintsOf = (w) => [...w.document.querySelectorAll(HINT)];
    // The page's one Weavero box, holding the version line (and the hint when
    // it shows), marked: the icon, the label, the name.
    const boxOf = (page) => {
        const boxes = page.querySelectorAll(BOX);
        assert.equal(boxes.length, 1, "page " + page.id + ": one Weavero box");
        const box = boxes[0];
        const ver = page.querySelector(VER);
        assert.isOk(ver && box.contains(ver), "page " + page.id + ": the 'Currently installed' line is in the box");
        for (const h of page.querySelectorAll(HINT)) assert.isOk(box.contains(h), "page " + page.id + ": the hint is in the same box");
        const label = box.querySelector(".wv-notice-label");
        assert.isOk(label, "page " + page.id + ": the box carries the label");
        assert.equal(label.textContent, lib.wvStr("weavero-notice-label", null, null), "page " + page.id + ": the label's text");
        assert.equal(label.textContent, "Weavero", "page " + page.id + ": the label says Weavero (en-US runner)");
        const icon = box.querySelector(".wv-notice-icon");
        assert.isOk(icon, "page " + page.id + ": the box carries Weavero's icon");
        assert.equal(icon.getAttribute("aria-hidden"), "true", "page " + page.id + ": the icon is decorative");
        assert.equal(box.getAttribute("role"), "note", "page " + page.id + ": the box is a note");
        assert.equal(box.getAttribute("aria-label"), lib.wvStr("weavero-notice-name", null, null), "page " + page.id + ": the box's accessible name");
        assert.equal(box.getAttribute("aria-label"), "Added by Weavero", "page " + page.id + ": the name says who added it (en-US runner)");
        return box;
    };
    const userSelect = (w, el) => {
        const cs = w.getComputedStyle(el);
        return cs.userSelect || cs.getPropertyValue("user-select") || cs.getPropertyValue("-moz-user-select");
    };
    // Drawn: not display:none, visible, a box of its own, inside the window
    // (the wizard is a fixed 500x400 box: a line below its end is not seen).
    const geometry = (w, el) => {
        const cs = w.getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return { display: cs.display, visibility: cs.visibility, top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height), windowHeight: w.innerHeight };
    };

    it("another instance running: every page carries the line, shown on the current page under the version line", async () => {
        state.on = true;
        const w = await open();
        const expect = text();
        await wvT.waitFor(() => hintsOf(w).length >= pages(w).length, 5000);
        for (const page of pages(w)) {
            const hs = page.querySelectorAll(HINT);
            assert.equal(hs.length, 1, "page " + page.id + ": one line");
            assert.equal(hs[0].textContent, expect, "page " + page.id + ": the message's text");
            assert.equal(hs[0].localName, "description", "page " + page.id + ": a XUL description, as the version line");
            const ver = page.querySelector(VER);
            assert.isOk(ver, "page " + page.id + ": the 'Currently installed' line stays");
            assert.isOk(hs[0].compareDocumentPosition(ver) & 2 /* PRECEDING */, "page " + page.id + ": the version line comes before it (right under 'Currently installed:')");
            boxOf(page);
        }
        // updates.js sets the start page after an await (getStartPageID).
        const cur = await wvT.waitFor(() => w.document.querySelector("wizard").currentPage, 5000);
        assert.isOk(cur, "the wizard shows a page");
        const g = geometry(w, cur.querySelector(HINT));
        const msg = "page " + cur.id + ": the line is drawn inside the window " + JSON.stringify(g);
        assert.notEqual(g.display, "none", msg);
        assert.equal(g.visibility, "visible", msg);
        assert.isAbove(g.height, 0, msg);
        assert.isAtLeast(g.top, 0, msg);
        assert.isAtMost(g.bottom, g.windowHeight + 1, msg);
        // The box on the page shown: drawn, its icon drawn from the add-on's
        // PNG pair (a path is a claim: the file is fetched), its text selectable
        // as the rest of the window's (Weavero's select-text sheet).
        const box = boxOf(cur);
        const gb = geometry(w, box);
        assert.isAbove(gb.height, 0, "the box is drawn " + JSON.stringify(gb));
        assert.isAtMost(gb.bottom, gb.windowHeight + 1, "the box ends inside the window " + JSON.stringify(gb));
        const icon = box.querySelector(".wv-notice-icon");
        const ir = icon.getBoundingClientRect();
        assert.equal(Math.round(ir.width), 16, "the icon is 16 px wide");
        assert.equal(Math.round(ir.height), 16, "the icon is 16 px high");
        const bg = String(w.getComputedStyle(icon).backgroundImage);
        const url = (/url\("?([^")]+)"?\)/.exec(bg) || [])[1];
        assert.match(String(url), /\/icons\/icon-(light|dark)-16\.png$/, "the icon is Weavero's PNG for the theme: " + bg);
        const res = await fetch(url);
        assert.isOk(res.ok, "the icon file exists: " + url);
        assert.equal(userSelect(w, box), "text", "the box's text is selectable");
        assert.equal(userSelect(w, box.querySelector(".wv-notice-label")), "text", "the label is selectable");
        assert.equal(userSelect(w, box.querySelector(VER)), "text", "the version line is selectable");
        // "Currently installed:" on the label's line, after "Weavero" (MJT 2026-12-20 16:39, "Put
        // the Currently installed on the same line as Weavero"), the version on a line of its own
        // under it (13:23, "Move to a new line to make it more clear").
        const verEl = box.querySelector(VER);
        assert.match(verEl.textContent, /^Zotero \S/, "the version line starts with the version: " + JSON.stringify(verEl.textContent));
        const lead = box.querySelector(".wv-update-installed-lead");
        assert.isOk(lead, "the 'Currently installed:' words are in the box");
        assert.equal(lead.textContent, "Currently installed:", "its words (en-US runner)");
        assert.equal(userSelect(w, lead), "text", "they are selectable");
        const lr = box.querySelector(".wv-notice-label").getBoundingClientRect();
        const er = lead.getBoundingClientRect();
        const vr = verEl.getBoundingClientRect();
        const rects = JSON.stringify({ label: [lr.left, lr.top, lr.bottom], lead: [er.left, er.top, er.bottom], ver: [vr.top] });
        assert.isAtMost(Math.abs((lr.top + lr.bottom) / 2 - (er.top + er.bottom) / 2), 2, "on the label's line " + rects);
        assert.isAbove(er.left, lr.right - 0.5, "after the label " + rects);
        assert.isAtLeast(vr.top, er.bottom - 0.5, "the version under it " + rects);
    });

    it("no other instance: no line, and the 'Currently installed' line is there", async () => {
        state.on = false;
        const w = await open();
        await wvT.sleep(300);
        assert.deepEqual(hintsOf(w).map(n => n.parentNode && n.parentNode.id), [], "no line on any page");
        assert.equal(w.document.querySelectorAll("wizardpage " + VER).length, pages(w).length, "the version line on every page");
        // The box holds the version line alone.
        for (const page of pages(w)) boxOf(page);
    });

    it("a change while the window is open shows at the next page change, and at a direct sync", async () => {
        state.on = false;
        const w = await open();
        const wiz = w.document.querySelector("wizard");
        assert.lengthOf(hintsOf(w), 0, "no line to start with");
        // The next page change (the wizard's own goTo, as updates.js moves).
        state.on = true;
        wiz.goTo("noupdatesfound");
        assert.equal(wiz.currentPage && wiz.currentPage.id, "noupdatesfound");
        assert.lengthOf(hintsOf(w), pages(w).length, "the page change brought the line on every page");
        assert.equal(wiz.currentPage.querySelector(HINT).textContent, text());
        state.on = false;
        wiz.goTo("errors");
        assert.lengthOf(hintsOf(w), 0, "the other instance gone: the next page change took the line away");
        // A direct call of the sync.
        state.on = true;
        wv._wvUpdOtherInstanceSync(w);
        assert.lengthOf(hintsOf(w), pages(w).length, "a sync shows it");
        wv._wvUpdOtherInstanceSync(w);
        assert.lengthOf(hintsOf(w), pages(w).length, "a second sync adds nothing");
        // Shown again, the line goes back into the page's one box, under the version.
        for (const page of pages(w)) {
            const box = boxOf(page);
            assert.isOk(page.querySelector(HINT).compareDocumentPosition(page.querySelector(VER)) & 2 /* PRECEDING */, "page " + page.id + ": the hint under the version line");
            assert.equal(box.querySelectorAll(HINT).length, 1, "page " + page.id + ": one hint in the box");
        }
        state.on = false;
        wv._wvUpdOtherInstanceSync(w);
        assert.lengthOf(hintsOf(w), 0, "a sync hides it");
        assert.equal(w.document.querySelectorAll("wizardpage " + VER).length, pages(w).length, "the version line stays through it all");
        assert.equal(w.document.querySelectorAll(BOX).length, pages(w).length, "one box per page through it all");
    });

    it("Weavero's teardown removes the line with the version line; setting up again brings both back", async () => {
        state.on = true;
        const w = await open();
        const wiz = w.document.querySelector("wizard");
        await wvT.waitFor(() => hintsOf(w).length, 5000);
        assert.isAbove(lib.wvListenKeys(wiz).filter(k => k.type === "pageshow").length, 0, "the page-change listener is wired");
        assert.isOk(w.document.getElementById("wv-notice-style"), "the box's sheet is in the window");
        wv._teardownUpdateWindowListener();
        try {
            assert.lengthOf(hintsOf(w), 0, "teardown removed the line");
            assert.lengthOf(w.document.querySelectorAll(VER), 0, "and the version line, as before");
            assert.deepEqual(lib.wvListenKeys(wiz).filter(k => k.type === "pageshow"), [], "and its page-change listener");
            assert.lengthOf(w.document.querySelectorAll(BOX), 0, "and the box");
            assert.isNull(w.document.getElementById("wv-notice-style"), "and the box's sheet");
            assert.isNull(w.document.getElementById("wv-update-win-style"), "and the select-text sheet");
            const left = [...w.document.querySelectorAll("[id^='wv-notice'], [id^='wv-update'], [class*='wv-notice'], [class*='wv-update']")]
                .map(n => n.localName + "#" + n.id + "." + n.className);
            assert.deepEqual(left, [], "nothing of the box or the lines is left in the window");
            wiz.goTo("noupdatesfound");
            assert.lengthOf(hintsOf(w), 0, "a page change after the teardown adds nothing");
            assert.lengthOf(w.document.querySelectorAll(BOX), 0, "nor a box");
        }
        finally {
            wv._setupUpdateWindowListener();
        }
        assert.lengthOf(hintsOf(w), pages(w).length, "set up again (a reload): the line is back on the open window");
        assert.equal(w.document.querySelectorAll("wizardpage " + VER).length, pages(w).length, "and the version line");
        for (const page of pages(w)) boxOf(page);
    });

    it("the probe follows the updater's switch: app.update.checkOnlyInstance.enabled false answers false", () => {
        const probe = wvT.method("_wvUpdOtherInstanceRunning");
        assert.isBoolean(probe.call(wv), "the real probe answers a boolean");
        const had = Services.prefs.prefHasUserValue(PREF);
        const prev = had ? Services.prefs.getBoolPref(PREF) : null;
        // The updater's sync manager answers "another instance" (as Mozilla's MockRegistrar puts one in): the runner has none.
        const CONTRACT = "@mozilla.org/updates/update-sync-manager;1";
        const reg = Components.manager.QueryInterface(Ci.nsIComponentRegistrar);
        const real = reg.contractIDToCID(CONTRACT), cid = Services.uuid.generateUUID();
        const manager = { QueryInterface: ChromeUtils.generateQI(["nsIUpdateSyncManager"]), isOtherInstanceRunning: () => true };
        const factory = /** @type {any} */ ({ QueryInterface: ChromeUtils.generateQI(["nsIFactory"]), createInstance: (iid) => manager.QueryInterface(iid) });
        reg.registerFactory(cid, "wv-test update sync manager", CONTRACT, factory);
        try {
            Services.prefs.setBoolPref(PREF, true);
            assert.isTrue(probe.call(wv), "on, another instance: the updater waits");
            Services.prefs.setBoolPref(PREF, false);
            assert.isFalse(probe.call(wv), "off: the updater does not wait, so no line");
        }
        finally {
            reg.unregisterFactory(cid, factory);
            reg.registerFactory(real, "", CONTRACT, null);
            if (had) Services.prefs.setBoolPref(PREF, prev);
            else Services.prefs.clearUserPref(PREF);
        }
    });
});
