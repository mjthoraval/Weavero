/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils, Services, atob */

// The "Keyword Alerts and Watched Papers" window, DEC-48 (MJT 2026-12-15: Q12 "E2: small window", Q8 "Placeholder +
// live line", Q13 its name; page state E2). Two lists, each with an add box; the alert box shows the syntax as its
// placeholder (`words "a phrase" -excluded`) and a live line under it as the user types: how many feed items of the
// last 30 days it matches, or what is wrong (a quotation mark not closed, only exclusions). Each alert row says how
// many feed items it matched this month. Cancel writes nothing; Save writes the two lists (feeds/settings.json
// `alerts` and `watched`). Opened from the Feeds row's right-click and the Feeds tab's. Written before the code
// (feeds48, slice 3).
// A third list since 2026-12-16 (master's review 04:08, point 3; K13: no lists in Settings): the Citation alerts for a
// person, moved from the Settings band, under the same rules -- a stop-gap until a Researchers record carries it. The
// window keeps its size: the lists scroll inside it, Save and Cancel stay in view.

describe("Weavero — Feeds: the Keyword Alerts and Watched Papers window (DEC-48)", function () {
    this.timeout(60000);
    let wv, feed, w = null, orig = null;
    const settingsPath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "settings.json");
    const $ = (id) => w.document.getElementById(id);
    const rows = (id) => [...$(id).querySelectorAll(".wv-fda-row")].map((r) => r.querySelector(".wv-fda-text").textContent);
    const type = (input, text) => {
        input.value = text;
        input.dispatchEvent(new w.Event("input", { bubbles: true }));
    };
    const enter = (input) => input.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    const live = () => $("wv-fda-live").textContent;
    /** wvT.waitFor, failing with `why()` when the wait runs out (waitFor itself returns null). */
    const until = async (fn, ms, why) => {
        const v = await wvT.waitFor(fn, ms);
        assert.ok(v, why ? why() : "timed out");
        return v;
    };
    // The plugin lets the closed window go, whichever way it closed (T9 alertsleak, 2026-12-20): reader-leak.spec.js,
    // run after this file, found plugin._wvFdAlertsWin still naming a closed window -- the window and its DOM kept.
    const released = async (how) => {
        await until(() => !wv._wvFdAlertsWin, 3000, () => "closed by " + how + ": plugin._wvFdAlertsWin still holds the closed window");
    };
    /** Waits for the window to close by `how` (a button, a key, a script), then for the plugin to let it go. */
    const closedBy = async (how) => {
        await until(() => w.closed, 5000);
        await released(how);
    };
    const close = async () => {
        if (w && !w.closed) { w.close(); await until(() => w.closed, 5000); }
        if (w) await released("window.close()");
        w = null;
    };
    const open = async () => {
        await close();
        w = wv._wvFdAlertsOpen(Zotero.getMainWindow());
        assert.ok(w, "a window");
        await until(() => !w.closed && w.document && w.document.getElementById("wv-fda") && w.document.getElementById("wv-fda").getAttribute("data-wv-ready") === "true", 10000);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvFdAlertsOpen", "_wvFdAlertCount", "_wvFdSettingsGet", "_wvFdSettingsSet"]) wvT.method(m);
        try { orig = await IOUtils.readUTF8(settingsPath()); } catch (e) { orig = null; }
        await wv._wvFdSettingsSet({ alerts: ["wvfdaword splash"], watched: ["10.1234/wvfda.1 A watched paper"] });
        feed = new Zotero.Feed();
        feed.name = "Wvfda feed";
        feed.description = "";
        feed.url = "https://wv-feeds-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed.refreshInterval = 24 * 60;
        feed.cleanupReadAfter = 60;
        feed.cleanupUnreadAfter = 90;
        await feed.saveTx();
        for (const t of ["Wvfdaword splash on a thin film", "Wvfdaword bubble entrapment review", "An unrelated wvfda title"]) {
            const it = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
            it.libraryID = feed.libraryID;
            it.guid = "wv-fda-" + Zotero.Utilities.randomString();
            it.setField("title", t);
            await it.saveTx();
        }
    });

    after(async function () {
        // The switch-over mark's copy goes too: _wvFdSettingsGet reads it when settings.json has no mark, and a later
        // feeds spec in the same profile would run "switched over" (review of c59cfad9, Minor 6).
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "move.json"), { ignoreAbsent: true }); } catch (e) {}
        await close();
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        try {
            if (orig == null) await IOUtils.remove(settingsPath(), { ignoreAbsent: true });
            else await IOUtils.writeUTF8(settingsPath(), orig);
        } catch (e) {}
        wv._wvFdSettings = null;
    });

    it("counts an alert's feed items of the last 30 days", async function () {
        assert.equal(await wv._wvFdAlertCount("wvfdaword"), 2);
        assert.equal(await wv._wvFdAlertCount("wvfdaword -review"), 1);
        assert.equal(await wv._wvFdAlertCount('"bubble entrapment" wvfdaword'), 1);
    });

    it("opens on the two stored lists, each row with its count, the syntax as the placeholder", async function () {
        await open();
        assert.deepEqual(rows("wv-fda-alerts"), ["wvfdaword splash"]);
        assert.deepEqual(rows("wv-fda-watched"), ["10.1234/wvfda.1 A watched paper"]);
        assert.equal($("wv-fda-alert-in").getAttribute("placeholder"), 'words "a phrase" -excluded');
        assert.equal($("wv-fda-watched-in").getAttribute("placeholder"), "Add a DOI or a title");
        const count = () => $("wv-fda-alerts").querySelector(".wv-fda-row .wv-fda-count").textContent;
        await until(() => count() === "1 this month", 10000, () => "count: " + count());
        assert.equal(w.document.title, "Keyword Alerts and Watched Papers");
        assert.strictEqual(wv._wvFdAlertsOpen(Zotero.getMainWindow()), w, "a second open shows the same window");
    });

    it("the live line: a count as the user types, or what is wrong", async function () {
        const inp = $("wv-fda-alert-in");
        type(inp, "wvfdaword");
        await until(() => live() === "Matches 2 feed items this month", 10000, () => "live: " + live());
        type(inp, 'wvfdaword "bubble');
        await until(() => live() === "A quotation mark is not closed", 10000, () => "live: " + live());
        type(inp, "-review");
        await until(() => /at least one word/.test(live()), 10000, () => "live: " + live());
        enter(inp);
        assert.deepEqual(rows("wv-fda-alerts"), ["wvfdaword splash"], "an alert that cannot match is not added");
        type(inp, "");
        await until(() => live() === "", 10000, () => "live: " + live());
    });

    it("Enter adds, × removes, Cancel writes nothing", async function () {
        type($("wv-fda-alert-in"), "wvfdaword -review");
        enter($("wv-fda-alert-in"));
        assert.deepEqual(rows("wv-fda-alerts"), ["wvfdaword splash", "wvfdaword -review"]);
        assert.equal($("wv-fda-alert-in").value, "", "the box emptied");
        type($("wv-fda-watched-in"), "10.1234/wvfda.2");
        enter($("wv-fda-watched-in"));
        $("wv-fda-watched").querySelector(".wv-fda-row .wv-fda-remove").click();
        assert.deepEqual(rows("wv-fda-watched"), ["10.1234/wvfda.2"]);
        $("wv-fda-cancel").click();
        await closedBy("Cancel");
        wv._wvFdSettings = null;
        const s = await wv._wvFdSettingsGet();
        assert.deepEqual([s.alerts, s.watched], [["wvfdaword splash"], ["10.1234/wvfda.1 A watched paper"]]);
    });

    it("Save writes both lists and closes", async function () {
        await open();
        type($("wv-fda-alert-in"), "wvfdaword -review");
        enter($("wv-fda-alert-in"));
        $("wv-fda-alerts").querySelector(".wv-fda-row .wv-fda-remove").click();
        type($("wv-fda-watched-in"), "10.1234/wvfda.2");
        enter($("wv-fda-watched-in"));
        $("wv-fda-save").click();
        await closedBy("Save");
        wv._wvFdSettings = null;
        const s = await wv._wvFdSettingsGet();
        assert.deepEqual(s.alerts, ["wvfdaword -review"]);
        assert.deepEqual(s.watched, ["10.1234/wvfda.1 A watched paper", "10.1234/wvfda.2"]);
    });

    it("Save puts only the window's changes on the lists as they are then: a change made elsewhere meanwhile stays", async function () {
        await open();
        assert.deepEqual(rows("wv-fda-alerts"), ["wvfdaword -review"]);
        // Written elsewhere while the window is open (an import, Settings, the ranking).
        await wv._wvFdSettingsSet({ alerts: ["wvfdaword -review", "wvfdaoutside"], watched: ["10.1234/wvfda.1 A watched paper", "10.1234/wvfda.2", "10.1234/wvfda.out"] });
        $("wv-fda-alerts").querySelector(".wv-fda-row .wv-fda-remove").click();
        assert.deepEqual(rows("wv-fda-alerts"), []);
        $("wv-fda-save").click();
        await closedBy("Save (a change made elsewhere)");
        wv._wvFdSettings = null;
        const s = await wv._wvFdSettingsGet();
        assert.deepEqual(s.alerts, ["wvfdaoutside"], "the removal done, the outside alert kept");
        assert.deepEqual(s.watched, ["10.1234/wvfda.1 A watched paper", "10.1234/wvfda.2", "10.1234/wvfda.out"], "the watched papers as written elsewhere");
    });

    it("Save takes text typed but not entered, in either box, as Enter would", async function () {
        await open();
        type($("wv-fda-alert-in"), "wvfdaword thin");
        type($("wv-fda-watched-in"), "10.1234/wvfda.3");
        $("wv-fda-save").click();
        await closedBy("Save (typed text)");
        wv._wvFdSettings = null;
        const s = await wv._wvFdSettingsGet();
        assert.deepEqual(s.alerts, ["wvfdaoutside", "wvfdaword thin"]);
        assert.include(s.watched, "10.1234/wvfda.3");
    });

    it("Save with an alert that cannot match keeps the window open, its line said, the box focused, nothing written", async function () {
        /** @type {Array<{ text: string, line: RegExp }>} */
        const cases = [{ text: 'wvfdaword "open', line: /quotation mark is not closed/ }, { text: "-review", line: /at least one word/ }];
        for (const { text, line } of cases) {
            await open();
            type($("wv-fda-watched-in"), "10.1234/wvfda.never");
            type($("wv-fda-alert-in"), text);
            $("wv-fda-save").click();
            await until(() => line.test(live()), 5000, () => "live: " + live());
            await wvT.sleep(300); // fixed-wait: a close would come from the write's promise; none must come
            assert.isFalse(w.closed, "still open: " + text);
            assert.strictEqual(w.document.activeElement, $("wv-fda-alert-in"), "the alert box focused");
            assert.equal($("wv-fda-alert-in").value, text, "the text kept");
            wv._wvFdSettings = null;
            const s = await wv._wvFdSettingsGet();
            assert.deepEqual(s.alerts, ["wvfdaoutside", "wvfdaword thin"], "nothing written: " + text);
            assert.notInclude(s.watched, "10.1234/wvfda.never");
            await close();
        }
    });

    it("Escape closes the window as Cancel does", async function () {
        await open();
        type($("wv-fda-alert-in"), "wvfdaword escaped");
        enter($("wv-fda-alert-in"));
        $("wv-fda-alert-in").dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        await closedBy("Escape");
        wv._wvFdSettings = null;
        const s = await wv._wvFdSettingsGet();
        assert.notInclude(s.alerts, "wvfdaword escaped");
    });

    // The window's pictures (master's review 04:08, point 6), light and dark: only when WV_TEST_OUT names a folder
    // (.claude/rules/tests.md), as <WV_TEST_OUT>/feeds48-shots/<name>-z<major>.png.
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shotDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "feeds48-shots") : ""; }
        catch (e) { return ""; }
    };
    async function shot(win, name) {
        const dir = shotDir();
        if (!dir) return "";
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(0, 0, win.innerWidth, win.innerHeight), 1, "white");
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        const p = PathUtils.join(dir, name + "-z" + major() + ".png");
        await IOUtils.write(p, bytes);
        return p;
    }

    it("the Citation alerts for a person: a third list, under the same rules (only the window's changes saved, typed text taken)", async function () {
        await wv._wvFdSettingsSet({ citedPersons: ["Wvfdacited, Ann"] });
        await open();
        const heads = [...$("wv-fda-body").querySelectorAll("h2")].map((h) => h.textContent);
        assert.deepEqual(heads, ["Keyword Alerts", "Watched Papers", "Citation Alerts for a Person"]);
        assert.deepEqual(rows("wv-fda-cited"), ["Wvfdacited, Ann"]);
        assert.equal($("wv-fda-cited-in").getAttribute("placeholder"), "Add a person’s name");
        type($("wv-fda-cited-in"), "Wvfdacited, Bo");
        enter($("wv-fda-cited-in"));
        assert.deepEqual(rows("wv-fda-cited"), ["Wvfdacited, Ann", "Wvfdacited, Bo"]);
        $("wv-fda-cited").querySelector(".wv-fda-row .wv-fda-remove").click();
        assert.deepEqual(rows("wv-fda-cited"), ["Wvfdacited, Bo"]);
        type($("wv-fda-cited-in"), "Wvfdacited, Cy");
        // Written elsewhere while the window is open (an import from the right-click).
        await wv._wvFdSettingsSet({ citedPersons: ["Wvfdacited, Ann", "Wvfdacited, Out"] });
        $("wv-fda-save").click();
        await closedBy("Save (the third list)");
        wv._wvFdSettings = null;
        const s = await wv._wvFdSettingsGet();
        assert.deepEqual(s.citedPersons, ["Wvfdacited, Out", "Wvfdacited, Bo", "Wvfdacited, Cy"], "the removal done, the outside name kept, the typed one taken");
    });

    it("the window keeps its size with three long lists: they scroll inside it, Save and Cancel stay in view", async function () {
        const many = (p) => Array.from({ length: 14 }, (_, i) => p + String.fromCharCode(97 + i));
        await wv._wvFdSettingsSet({ alerts: many("wvfdalong "), watched: many("10.1234/wvfdalong."), citedPersons: many("Wvfdalong, ") });
        await open();
        const H = w.outerHeight;
        const body = $("wv-fda-body");
        assert.isAbove(body.scrollHeight, body.clientHeight + 50, "the lists scroll inside the window: " + body.scrollHeight + " > " + body.clientHeight);
        await wvT.sleep(300); // fixed-wait: a late resize would come from a layout pass; none must come
        assert.equal(w.outerHeight, H, "the window did not grow");
        for (const id of ["wv-fda-save", "wv-fda-cancel"]) {
            const r = $(id).getBoundingClientRect();
            assert.isAbove(r.height, 0, id + " drawn");
            assert.isAtMost(r.bottom, w.innerHeight, id + " in view: " + r.bottom + " / " + w.innerHeight);
        }
        // The pictures, light and dark.
        const DARK = "ui.systemUsesDarkTheme";
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => w.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), dark ? "dark" : "light");
                await wvT.sleep(300); // fixed-wait: the theme's repaint
                body.scrollTop = 0;
                await wvT.sleep(150); // fixed-wait: the repaint after the scroll
                await shot(w, "window-" + (dark ? "dark" : "light"));
                // Scrolled to the end: the third list, the Citation alerts.
                body.scrollTop = body.scrollHeight;
                await wvT.sleep(150); // fixed-wait: the repaint after the scroll
                await shot(w, "window-end-" + (dark ? "dark" : "light"));
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} }
        $("wv-fda-cancel").click();
        await closedBy("Cancel (long lists)");
    });

    it("the Feeds row's right-click opens it: Keyword Alerts and Watched Papers…", async function () {
        const entry = (wv._wvFdMenus || []).find((m) => m.l10nID === "weavero-feeds-menu-alerts");
        assert.ok(entry, "the entry is registered");
        const doc = Zotero.getMainWindow().document;
        const ctx = (feeds) => {
            const c = { collectionTreeRows: [{ isFeeds: () => feeds }], menuElem: doc.createXULElement("menuitem"), v: null };
            c.setVisible = (v) => { c.v = v; };
            return c;
        };
        assert.isFalse((() => { const c = ctx(false); entry.onShowing(null, c); return c.v; })(), "not on another row");
        const c = ctx(true);
        entry.onShowing(null, c);
        assert.isTrue(c.v);
        assert.equal(c.menuElem.getAttribute("label"), "Keyword Alerts and Watched Papers…");
        await close();
        entry.onCommand(null, c);
        await until(() => { const x = wv._wvFdAlertsWin; return !!(x && !x.closed); }, 5000);
        w = wv._wvFdAlertsWin;
        await close();
    });

    // A window closed before its document has loaded (a script, a disable, the window manager while it comes up): the
    // plugin's hold went in only at the window's `load`, so such a close kept the window in plugin._wvFdAlertsWin until
    // the next open or a disable (T9 alertsleak, 2026-12-20). Opening again must still work.
    it("a window closed before it has loaded is let go, and opens again", async function () {
        await close();
        w = wv._wvFdAlertsOpen(Zotero.getMainWindow());
        assert.ok(w, "a window");
        w.close();
        await closedBy("window.close() before the load");
        w = null;
        await open();
        assert.strictEqual(wv._wvFdAlertsWin, w, "the new window is the one held");
        assert.isAbove(rows("wv-fda-watched").length, 0, "it is built, its lists drawn");
        await close();
    });

    // ---- rev-feeds 3, 2026-12-23: 10 alerts on 2,331 abstracts took 8.9 s of the main thread at each redraw (Node, linux-a).
    it("counts from texts split once, and not again when another list changes", async function () {
        await wv._wvFdSettingsSet({ alerts: ["wvfdaword splash", "wvfdaword -review"], watched: ["10.1234/wvfda.1 A watched paper", "10.1234/wvfda.2"] });
        /** @type {any[]} */ const calls = [];
        const real = wv._wvFdAlertCount;
        wv._wvFdAlertCount = function (q, texts) { calls.push([q, texts]); return real.call(this, q, texts); };
        try {
            await open();
            const counts = () => [...$("wv-fda-alerts").querySelectorAll(".wv-fda-count")].map((e) => e.textContent);
            await until(() => counts().join("|") === "1 this month|1 this month", 10000, () => "counts: " + counts());
            assert.isAbove(calls.length, 0, "fixture: counted through the method");
            assert.isTrue(calls.every((c) => Array.isArray(c[1]) && c[1].every((t) => typeof t === "object")), "no abstract split again for each alert");
            const n = calls.length;
            $("wv-fda-watched").querySelector(".wv-fda-row .wv-fda-remove").click();
            await until(() => counts().join("|") === "1 this month|1 this month", 10000, () => "counts after: " + counts());
            assert.equal(calls.length, n, "a watched paper removed: no alert counted again");
        }
        finally { delete wv._wvFdAlertCount; await close(); }
    });

    it("splitting many abstracts leaves room for the window between slices", async function () {
        wvT.method("_wvFdAlertIndex");
        const text = "Splashing of viscous drops on thin liquid films above a threshold velocity ".repeat(20);
        const texts = Array.from({ length: 1500 }, (_, i) => text + i);
        let ticks = 0, on = true;
        const main = Zotero.getMainWindow();
        const tick = () => { if (!on) return; ticks++; main.setTimeout(tick, 0); };
        main.setTimeout(tick, 0);
        const ix = await wv._wvFdAlertIndex(texts);
        on = false;
        assert.lengthOf(ix, 1500);
        assert.isAbove(ticks, 2, "other work ran while it was splitting");
        assert.equal(await wv._wvFdAlertCount("viscous splash", ix), 1500);
        const part = await wv._wvFdAlertIndex(texts, () => true);
        assert.isBelow(part.length, 1500, "stops when its window is gone");
    });
});
