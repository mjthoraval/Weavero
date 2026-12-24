/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils, Services, atob */

// "Which one?" (DEC-48 Q3, MJT 2026-12-11 14:51, "Follow none, ask me (Recommended)": a typed name that several
// researchers may be "goes to To check as 'Which one?' and keeps counting as a plain name until MJT picks"; master's
// review 2026-12-16 04:3x, point B) and the first ★ of a session (point A). The pure rule is in
// test/unit/feeds-follow.unit.ts ("Which one?"); this file drives the real stores and the card: the move marks the
// candidates To check, each candidate's card (the tab and the side pane, one renderer) asks with Follow This One and
// None of Them, both answers and the move's Undo after each, a restart (stores re-read) between the move and the
// answer, a ★ set another way, a read-only people.json. Pictures of the line, light and dark, when WV_TEST_OUT names a
// folder (.claude/rules/tests.md): <WV_TEST_OUT>/feeds48-shots/which-<surface>-<theme>-z<major>.png.

describe("Weavero — Feeds: Which one? on a candidate's card, and the first ★ of a session (DEC-48 Q3)", function () {
    this.timeout(120000);
    let wv, win, feed, FA, FT, T1, T2, INI, LATE;
    let origPeople = null, origSettings = null, origMove = null;
    const prefsSaved = {};
    const dir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero");
    const peoplePath = () => PathUtils.join(dir(), "people.json");
    const settingsPath = () => PathUtils.join(dir(), "feeds", "settings.json");
    const movePath = () => PathUtils.join(dir(), "feeds", "move.json");
    const TWIN = "Wvwtwin, Cy", INITIALS = "Wvwini, J.";
    const rec = (id) => wv._wvPeopleGetRec(id);
    const score = (it) => (wv._wvFdRecOf(it.id) || { score: -1 }).score;
    const mv = () => (wv._wvFdSettings && wv._wvFdSettings.move) || null;
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const until = async (fn, ms, why) => {
        const v = await wvT.waitFor(fn, ms, 50);
        assert.ok(v, why ? why() : "timed out");
        return v;
    };
    const lineOf = (host, name) => host ? host.querySelector("[data-wv-pp-which='" + name + "']") : null;
    const tabOn = async (id, name) => {
        const v = wv._wvPeopleViewOf(win);
        if (v) { v.pageEdit = false; v.editing = null; }
        wv._wvPeopleTabOpen(win, { personID: id });
        const main = () => { const r = root(); return r ? r.querySelector("[data-wv-pp-page]") || r : null; };
        if (name) await until(() => lineOf(main(), name), 15000, () => "the tab's Which one? line for " + name + " on " + id);
        return main();
    };
    const pane = () => q(".wv-pp-pane");
    const paneOn = async (id, name) => {
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.paneSel = id; v.pageEdit = false;
        wv._wvPeopleTabRender(win);
        await until(() => {
            const p = pane();
            if (!(p && p.getAttribute("data-wv-pp-person") === id)) { wv._wvPeoplePaneFill(win); return null; }
            return lineOf(p, name);
        }, 15000, () => "the pane's Which one? line for " + name);
        return pane();
    };
    // The answer is in memory before its two files are written (feeds.ts _wvFdSettingsSet): read until it is there.
    const written = async (name) => {
        let ask = null;
        for (const end = Date.now() + 5000; Date.now() < end; await wvT.sleep(30)) {   // fixed-wait: between two reads of the file.
            try { ask = JSON.parse(await IOUtils.readUTF8(settingsPath())).move.ask; } catch (e) { ask = null; }
            if (ask && !ask.includes(name)) return;
        }
        assert.fail("not written: " + JSON.stringify(ask));
    };
    const followsNow = async () => (await wv._wvFdFollowState()).follows.map((f) => [f.id, f.name]);
    const setPref = (k, v) => {
        const full = "extensions.zotero.weavero." + k;
        if (!(k in prefsSaved)) prefsSaved[k] = Services.prefs.prefHasUserValue(full) ? Services.prefs.getBoolPref(full) : null;
        Services.prefs.setBoolPref(full, v);
    };

    // The pictures (verify skill §4: drawSnapshot).
    const DARK = "ui.systemUsesDarkTheme";
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shotDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "feeds48-shots") : ""; }
        catch (e) { return ""; }
    };
    async function shot(rect, name) {
        const d = shotDir();
        if (!d) return "";
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(
            new win.DOMRect(Math.floor(rect.left), Math.floor(rect.top), Math.ceil(rect.width), Math.ceil(rect.height)), 1, "white");
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(d, { ignoreExisting: true });
        const p = PathUtils.join(d, name + "-z" + major() + ".png");
        await IOUtils.write(p, bytes);
        return p;
    }
    /** From the top of `host` to 24 px under the Which one? line, the host's width. */
    const around = (host, line) => {
        const h = host.getBoundingClientRect(), l = line.getBoundingClientRect();
        return { left: h.left, top: h.top, width: h.width, height: Math.max(40, l.bottom - h.top + 24) };
    };

    async function feedItem(f, fields, creators) {
        const it = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
        it.libraryID = f.libraryID;
        it.guid = "wv-which-" + Zotero.Utilities.randomString();
        for (const k of Object.keys(fields)) it.setField(k, fields[k]);
        it.setCreators(creators.map(([lastName, firstName]) => ({ creatorType: "author", lastName, firstName })));
        await it.saveTx();
        return it;
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvFdAskAnswer", "_wvFdAskFor", "_wvFdAskTidy", "_wvFdMoveApply", "_wvFdMoveUndo", "_wvFdMovePlan", "_wvFdFollowState",
            "_wvFdSettingsGet", "_wvFdSettingsSet", "_wvFdRefresh", "_wvFdRecOf", "_wvPeopleWhichOne", "_wvPeopleTabOpen", "_wvPeopleTabRender",
            "_wvPeopleRootOf", "_wvPeoplePaneFill", "_wvPeopleViewOf", "_wvPeopleLoad", "_wvPeopleCreate", "_wvPeopleSetFlag", "_wvPeopleGetRec"]) wvT.method(m);
        win = Zotero.getMainWindow();
        setPref("enableFeeds", true);
        setPref("enablePeople", true);
        try { origPeople = await IOUtils.readUTF8(peoplePath()); } catch (e) { origPeople = null; }
        try { origSettings = await IOUtils.readUTF8(settingsPath()); } catch (e) { origSettings = null; }
        try { origMove = await IOUtils.readUTF8(movePath()); } catch (e) { origMove = null; }
        for (const p of [peoplePath(), settingsPath(), movePath()]) await IOUtils.remove(p, { ignoreAbsent: true });
        wv._wvFdSettings = null;
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        // Two namesakes for TWIN, one record that fits INITIALS only by initials, one never typed.
        T1 = await wv._wvPeopleCreate("Wvwtwin", "Cy");
        T2 = await wv._wvPeopleCreate("Wvwtwin", "Cy");
        INI = await wv._wvPeopleCreate("Wvwini", "John");
        LATE = await wv._wvPeopleCreate("Wvwlate", "Lu");
        // A new record is To check; these are checked, so the move's own marks show.
        for (const r of [T1, T2, INI, LATE]) await wv._wvPeopleSetFlag(r.id, "check", false);
        await wv._wvFdSettingsSet({ followed: [TWIN, INITIALS], myNames: [], move: null });
        feed = /** @type {any} */ (new Zotero.Feed());
        feed.name = "WV-TEST which one";
        feed.description = "";
        feed.url = "https://wv-which-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed.refreshInterval = 24 * 60;
        feed.cleanupReadAfter = 60;
        feed.cleanupUnreadAfter = 90;
        await feed.saveTx();
        FA = await feedItem(feed, { title: "Wvw droplets on a late afternoon", date: "2026-12-01" }, [["Wvwlate", "Lu"]]);
        FT = await feedItem(feed, { title: "Wvw twin jets", date: "2026-12-02" }, [["Wvwtwin", "Cy"]]);
        await wv._wvFdMoveApply();
        await wv._wvFdRefresh("spec", { rebuild: true });
        await until(() => wv._wvFdRecOf(FA.id) && wv._wvFdRecOf(FT.id), 20000, () => "both feed items scored");
    });

    after(async function () {
        // The Researchers tab closed, as the people specs do: left selected, the next spec's item pane is not drawn
        // (f48r3a: feeds.spec.js's Why relevant lines and l10n-fit's Researchers table, both legs; base 2d4eb144 green).
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        const back = async (p, orig) => {
            try {
                if (orig == null) await IOUtils.remove(p, { ignoreAbsent: true });
                else await IOUtils.writeUTF8(p, orig);
            }
            catch (e) {}
        };
        await back(peoplePath(), origPeople);
        await back(settingsPath(), origSettings);
        await back(movePath(), origMove);
        for (const k of Object.keys(prefsSaved)) {
            const full = "extensions.zotero.weavero." + k;
            try { if (prefsSaved[k] == null) Services.prefs.clearUserPref(full); else Services.prefs.setBoolPref(full, prefsSaved[k]); } catch (e) {}
        }
        wv._wvFdSettings = null;
        wv._wvPeopleDB = null;
        delete wv._wvFdFollowSigLast;
    });

    it("the first ★ of a session rescores, with nothing else to start a pass (review of c59cfad9, Important 1)", async function () {
        // As after a start: the follow signature not seen yet this session.
        delete wv._wvFdFollowSigLast;
        const s0 = score(FA);
        await wv._wvPeopleSetFlag(LATE.id, "followed", true);
        const ok = await wvT.waitFor(() => score(FA) > s0, 20000, 100);
        assert.ok(ok, "the item by the researcher just followed is scored again: " + s0 + " -> " + score(FA));
        this.test.title += " [" + s0 + " -> " + score(FA) + "]";
    });

    it("the move marks the candidates To check, and each candidate's card asks Which one? (tab and pane)", async function () {
        const m = mv();
        assert.sameMembers(m.ask, [TWIN, INITIALS], "two names to pick");
        assert.sameMembers(m.checked || [], [T1.id, T2.id, INI.id], "the move's own To check marks");
        for (const r of [T1, T2, INI]) assert.isTrue(rec(r.id).check, "To check: " + r.id);
        assert.isFalse(!!rec(T1.id).followed || !!rec(T2.id).followed || !!rec(INI.id).followed, "no ★ on a guess");
        assert.deepInclude(await followsNow(), [null, TWIN], "the name counts as typed until picked");
        const p = await wv._wvFdMovePlan();
        assert.sameMembers(p.askOpen, [TWIN, INITIALS], "Settings lists them, where to answer");
        assert.deepEqual(p.askLost, []);
        const page = await tabOn(T1.id, TWIN);
        const line = lineOf(page, TWIN);
        assert.equal(line.querySelector(".wv-pp-which-text").textContent, "Which one? You follow “Wvwtwin, Cy”.");
        assert.deepEqual([...line.querySelectorAll("button")].map((b) => b.textContent), ["Follow This One", "None of Them"]);
        assert.isNull(lineOf(page, INITIALS), "only the names this record may be");
        const pn = await paneOn(INI.id, INITIALS);
        assert.deepEqual([...lineOf(pn, INITIALS).querySelectorAll("button")].map((b) => b.getAttribute("data-wv-pp-act")), ["which-this", "which-none"]);
        // The pictures, light and dark: the tab's header, the pane's.
        const shots = [];
        try {
            for (const dark of [0, 1]) {
                const theme = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), theme + " on");
                const pg = await tabOn(T1.id, TWIN);
                shots.push(await shot(around(pg, lineOf(pg, TWIN)), "which-tab-" + theme));
                const pp = await paneOn(INI.id, INITIALS);
                shots.push(await shot(around(pp, lineOf(pp, INITIALS)), "which-pane-" + theme));
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} }
        if (shots.some(Boolean)) this.test.title += " [" + shots.filter(Boolean).length + " pictures]";
    });

    it("Follow This One: ★ on that record, the name answered, its To check marks off; the move's Undo gives it all back", async function () {
        const page = await tabOn(T1.id, TWIN);
        lineOf(page, TWIN).querySelector("[data-wv-pp-act='which-this']").click();
        await until(() => rec(T1.id).followed === true && mv() && !mv().ask.includes(TWIN), 15000, () => "answered: " + JSON.stringify(mv()));
        assert.include(mv().starred, T1.id, "the ★ noted in the move, for its Undo");
        assert.isFalse(rec(T1.id).check, "T1 checked");
        assert.isFalse(rec(T2.id).check, "T2 checked: no open name needs it");
        assert.isTrue(rec(INI.id).check, "still asked by the other name");
        assert.isFalse(!!rec(T2.id).followed, "the other namesake not followed");
        const f = await followsNow();
        assert.deepInclude(f, [T1.id, "Wvwtwin, Cy"]);
        assert.notDeepInclude(f, [null, TWIN], "no longer a plain name as well");
        await written(TWIN);
        await until(() => !lineOf(q("[data-wv-pp-page]") || root(), TWIN), 10000, () => "the line goes once answered");
        // Undo of the move: back to before it.
        await wv._wvFdMoveUndo();
        assert.isNull(mv(), "the mark cleared");
        for (const r of [T1, T2, INI]) assert.isFalse(rec(r.id).check, "check mark off: " + r.id);
        assert.isFalse(!!rec(T1.id).followed, "the answer's ★ undone");
        assert.isTrue(rec(LATE.id).followed, "a ★ the move did not set stays");
        assert.deepInclude(await followsNow(), [null, TWIN], "the typed names rank again");
        await wv._wvFdMoveApply();
        assert.sameMembers(mv().ask, [TWIN, INITIALS], "moved again for the next test");
    });

    it("a restart between the move and the answer: None of Them from the re-read stores; the move's Undo after it", async function () {
        // Both stores read again, as at a start.
        wv._wvFdSettings = null;
        wv._wvPeopleDB = null;
        delete wv._wvFdFollowSigLast;
        await wv._wvPeopleLoad();
        const page = await tabOn(INI.id, INITIALS);
        lineOf(page, INITIALS).querySelector("[data-wv-pp-act='which-none']").click();
        await until(() => mv() && !mv().ask.includes(INITIALS), 15000, () => "answered: " + JSON.stringify(mv()));
        assert.isFalse(!!rec(INI.id).followed, "no ★");
        assert.isFalse(rec(INI.id).check, "its To check mark off");
        assert.isTrue(rec(T1.id).check && rec(T2.id).check, "the other name's candidates still asked");
        assert.notDeepInclude(await followsNow(), [null, INITIALS], "no longer counted as a plain name");
        assert.include(mv().seen, INITIALS, "still reviewed (never offered again)");
        // rev-feeds 5 (2026-12-23): the question stayed on the card, with buttons that did nothing more.
        // Asserted last: the tests below need the move undone and made again.
        const gone = await wvT.waitFor(() => !lineOf(q("[data-wv-pp-page]") || root(), INITIALS), 10000, 100);
        assert.isFalse((await wv._wvFdMovePlan()).due, "the move is not due again");
        await written(INITIALS);
        await wv._wvFdMoveUndo();
        assert.isNull(mv());
        for (const r of [T1, T2, INI]) assert.isFalse(rec(r.id).check, "check mark off: " + r.id);
        assert.deepInclude(await followsNow(), [null, INITIALS], "the typed names rank again");
        await wv._wvFdMoveApply();
        assert.ok(gone, "None of Them: the line goes too");
    });

    it("two answers in a row, the second before the first is written: both hold (rev-feeds 6)", async function () {
        assert.includeMembers(mv().ask, [TWIN, INITIALS], "fixture: both asked");
        try {
            await Promise.all([wv._wvFdAskAnswer(TWIN, null), wv._wvFdAskAnswer(INITIALS, null)]);
            assert.notInclude(mv().ask, TWIN, "the first answer");
            assert.notInclude(mv().ask, INITIALS, "the second answer");
            await written(TWIN);
        }
        finally {
            await wv._wvFdMoveUndo();
            await wv._wvFdMoveApply();
        }
        assert.includeMembers(mv().ask, [TWIN, INITIALS], "asked again for the next test");
    });

    it("an answer given while a name settled by the star is still being written: both hold (j4-filters)", async function () {
        assert.includeMembers(mv().ask, [TWIN, INITIALS], "fixture: both asked");
        const set = wv._wvFdSettingsSet, own = Object.hasOwn(wv, "_wvFdSettingsSet");
        let open, held = 0;
        const gate = new Promise((r) => { open = r; });
        wv._wvFdSettingsSet = async function (patch, ...rest) { if (patch && patch.move && !held++) await gate; return set.call(this, patch, ...rest); };
        try {
            await wv._wvPeopleSetFlag(T2.id, "followed", true);
            await until(() => held === 1, 8000, () => "fixture: the star's name being written");
            const a = wv._wvFdAskAnswer(INITIALS, null);
            await Promise.race([a, wvT.sleep(1500)]);   // fixed-wait: the answer written beside it, if it did not wait.
            open();
            await a;
            await until(() => !wv._wvFdTidying, 8000, () => "the star's write ends");
            assert.notInclude(mv().ask, INITIALS, "the answer");
            assert.notInclude(mv().ask, TWIN, "the star's");
        }
        finally {
            open();
            if (own) wv._wvFdSettingsSet = set; else delete wv._wvFdSettingsSet;
            await wv._wvPeopleSetFlag(T2.id, "followed", false);
            await wv._wvFdMoveUndo();
            await wv._wvFdMoveApply();
        }
        assert.includeMembers(mv().ask, [TWIN, INITIALS], "asked again for the next test");
    });

    it("a ★ set another way (the star) on a candidate settles its name, and the To check marks it set come off", async function () {
        assert.include(mv().ask, TWIN);
        await wv._wvPeopleSetFlag(T2.id, "followed", true);
        await until(() => mv() && !mv().ask.includes(TWIN) && rec(T1.id).check === false && rec(T2.id).check === false, 15000,
            () => "settled: " + JSON.stringify(mv()) + " T1 " + rec(T1.id).check + " T2 " + rec(T2.id).check);
        assert.deepEqual(wv._wvFdAskFor(T1.id).names, [], "T1's card asks nothing more");
        assert.include(mv().ask, INITIALS, "the other name still open");
    });

    it("an answer refused after the click: the reason in the interface's words, the buttons back", async function () {
        const db = wv._wvPeopleDB, own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleSave"), save = wv._wvPeopleSave;
        const plain = (s) => String(s).replace(/[\u2068\u2069]/g, "");
        const says = async (set, back, text) => {
            const page = await tabOn(INI.id, INITIALS);
            // The line on screen: a failed write draws the page again.
            const line = () => lineOf(q("[data-wv-pp-page]") || root(), INITIALS);
            set();
            try {
                lineOf(page, INITIALS).querySelector("[data-wv-pp-act='which-none']").click();
                await until(() => line() && plain(line().textContent).includes(text), 15000, () => "said: " + (line() ? line().textContent : "no line"));
                assert.isEmpty([...line().querySelectorAll("button")].filter((b) => b.disabled), "the buttons work again");
            }
            finally { back(); wv._wvPeopleTabRender(win); }
        };
        const ro = (why) => () => { db.readOnly = true; db.roWhy = why; };
        const rw = () => { db.readOnly = false; delete db.roWhy; };
        await says(ro("newer"), rw, "Not done: these researchers were saved by a newer Weavero. Update Weavero to change them.");
        await says(ro("io-error"), rw, "Not done: the researchers could not be read from disk.");
        await says(() => { wv._wvPeopleSave = async () => false; }, () => { if (own) wv._wvPeopleSave = save; else delete wv._wvPeopleSave; },
            "Not done: the file people.json could not be written.");
        assert.include(mv().ask, INITIALS, "the name still open");
    });

    it("people.json read-only: the line says it, with no button that cannot work", async function () {
        const db = wv._wvPeopleDB;
        db.readOnly = true;
        db.roWhy = "newer";
        try {
            const page = await tabOn(INI.id, INITIALS);
            const line = lineOf(page, INITIALS);
            assert.equal(line.querySelectorAll("button").length, 0, "no buttons");
            assert.match(line.textContent, /Which one\?/);
            let refused = null;
            try { await wv._wvFdAskAnswer(INITIALS, null); } catch (e) { refused = e; }
            assert.ok(refused && refused.wvFdPeopleReadOnly, "the answer refuses");
        }
        finally {
            db.readOnly = false;
            delete db.roWhy;
        }
    });
});
