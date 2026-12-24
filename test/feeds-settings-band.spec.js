/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils, Services, atob */

// Settings -> Feeds as ONE band, DEC-48 (MJT 2026-12-15 21:43, Q6 "Yes, one band (Recommended)"; page state SE4, with
// K13 "Settings = switches only"). The three bands (Feeds, Followed Authors and Keywords, Watched Papers and Alerts)
// become one: the Feeds switch and its description, the switches that act on the score (journals, followed
// researchers, your own papers, keyword alerts), who "you" are (the record marked This Is Me in Researchers, Q9), the
// way to the lists (Manage in Researchers; Keyword Alerts and Watched Papers...), the one-time move of the names typed
// in earlier versions to Researchers with its Undo. The text areas of the names, followed authors, keyword alerts and
// watched papers are gone: those lists live in Researchers and in the small window now. (feeds48, 3b)
// The band back to what SE4 drew (master's review, 2026-12-16 04:08; MJT's DEC-29 limit, half a screen = 520 px):
// the description one line, its long text behind the info button; the Alerts File in the right-click of Feeds; the
// Citation alerts in the small window (feeds-alerts-window.spec.js); the names of the move behind Show Names.

describe("Weavero — Feeds: the one Settings band (DEC-48 Q6)", function () {
    this.timeout(90000);
    let wv, pw = null, origS = null, origP = null, me = null;
    const settingsPath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "settings.json");
    const peoplePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    const $ = (id) => pw.document.getElementById(id);
    const shown = (el) => !!el && !el.hidden && el.getAttribute("hidden") !== "true";
    /** wvT.waitFor, failing with `why()` when the wait runs out (waitFor itself returns null). */
    const until = async (fn, ms, why) => {
        const v = await wvT.waitFor(fn, ms, 50);
        assert.ok(v, why ? why() : "timed out");
        return v;
    };
    const openSettings = async () => {
        await until(() => !prefsOpen(), 8000, () => "no Settings window left from an earlier spec");
        pw = Zotero.Utilities.Internal.openPreferences("general");
        const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
        await until(() => !!paneID(), 10000, () => "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneID());
        await until(() => pw.document.getElementById("wv-fd-move-block"), 15000, () => "the band's move block");
        await until(() => $("wv-fd-move-block").getAttribute("data-wv-bound") === "true", 15000, () => "the pane's script bound it");
    };
    const closeSettings = async () => {
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await wvT.waitFor(() => !prefsOpen(), 8000, 50);
        pw = null;
    };

    // The names typed in an earlier version (master's review of 3b, 2026-12-16 03:52, point 1: the
    // Review lists WHO moves, by group, a long group folded to its first 10): one name with a record
    // to follow, twelve with none (new records), one with two namesakes (to pick); Your names with one
    // form This Is Me lacks; and a ★ record never typed, which joins (Q2).
    // Letters, not digits: a name's key may keep letters only, and eleven "Wvfsbnew01".. would be one name.
    const NEW = ["Wvfsbtyped, Ola", ...Array.from({ length: 11 }, (_, i) => "Wvfsbnew" + String.fromCharCode(97 + i) + ", Xu")];
    const TYPED = ["Wvfsbfol, Ann", ...NEW, "Wvfsbask, Kim"];
    const MINE = ["Wvfsb, Mia", "Wvfsbmaiden, Mia"];
    const BR = "extensions.zotero.weavero.";
    let origOpen = null;

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvFdSettingsGet", "_wvFdSettingsSet", "_wvFdMovePlan", "_wvFdMoveApply", "_wvFdMoveUndo", "_wvFdBand", "_wvPeopleLoad", "_wvPeopleCreate", "_wvPeopleSetFlag"]) wvT.method(m);
        try { origS = await IOUtils.readUTF8(settingsPath()); } catch (e) { origS = null; }
        try { origP = await IOUtils.readUTF8(peoplePath()); } catch (e) { origP = null; }
        try { origOpen = Services.prefs.getStringPref(BR + "_prefsOpenG11"); } catch (e) { origOpen = null; }
        await IOUtils.remove(peoplePath(), { ignoreAbsent: true });
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        me = await wv._wvPeopleCreate("Wvfsb", "Mia");
        await wv._wvPeopleSetFlag(me.id, "self", true);
        await wv._wvPeopleCreate("Wvfsbfol", "Ann");
        await wv._wvPeopleCreate("Wvfsbask", "Kim");
        await wv._wvPeopleCreate("Wvfsbask", "Kim");
        await wv._wvPeopleCreate("Wvfsbjoin", "Jo", { followed: true });
        await wv._wvFdSettingsSet({ followed: TYPED, myNames: MINE, citedPersons: ["Wvfsbcited, Ann"], move: null });
    });

    after(async function () {
        // The switch-over mark's copy goes too: _wvFdSettingsGet reads it when settings.json has no mark, and a later
        // feeds spec in the same profile would run "switched over" (review of c59cfad9, Minor 6).
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "move.json"), { ignoreAbsent: true }); } catch (e) {}
        await closeSettings();
        try {
            if (origS == null) await IOUtils.remove(settingsPath(), { ignoreAbsent: true });
            else await IOUtils.writeUTF8(settingsPath(), origS);
            if (origP == null) await IOUtils.remove(peoplePath(), { ignoreAbsent: true });
            else await IOUtils.writeUTF8(peoplePath(), origP);
        } catch (e) {}
        try {
            if (origOpen == null) Services.prefs.clearUserPref(BR + "_prefsOpenG11");
            else Services.prefs.setStringPref(BR + "_prefsOpenG11", origOpen);
        }
        catch (e) {}
        wv._wvFdSettings = null;
        wv._wvPeopleDB = null;
        for (const m of ["_wvPeopleTabOpen", "_wvFdAlertsOpen"]) delete wv[m];
    });

    it("one band: the switches that act on the score, no list of names in it, no Alerts File, the description one line", async function () {
        await openSettings();
        const doc = pw.document;
        const heads = [...doc.querySelectorAll('.wv-pane [data-wv-head^="g11-"]')].map((g) => g.getAttribute("data-wv-head"));
        assert.include(heads, "g11-feeds");
        assert.notInclude(heads, "g11-followed", "no second band");
        assert.notInclude(heads, "g11-watched", "no third band");
        for (const id of ["wv-fd-names", "wv-fd-followed", "wv-fd-alerts", "wv-fd-watched"]) assert.isNull($(id), "no text area: " + id);
        for (const id of ["wv-fd-cited", "wv-fd-export", "wv-fd-export-as", "wv-fd-import", "wv-fd-status"]) assert.isNull($(id), "out of the band: " + id);
        // The description: one line in the band (as links47 did for Links); behind the info button one short paragraph
        // and the guide's Feeds page (MJT 2026-12-20 16:41, "Put a simple explanation with a link to the online
        // documentation").
        const desc = $("wv-fd-line");
        // One line at an 800-px window: checked in the height test, where the section is unfolded at that width.
        await until(() => desc.textContent === "A relevance score for feed items; pictures downloaded from publishers.", 5000, () => "line: " + desc.textContent);
        const pop = $("wv-info-feeds");
        const texts = () => [...pop.querySelectorAll("p")].map((p) => p.textContent);
        await until(() => texts().every((t) => t.length > 20), 5000, () => "the info texts: " + JSON.stringify(texts()));
        assert.lengthOf(texts(), 1, "one paragraph");
        // One line + the link (MJT 2026-12-20 16:45, "Any explanation should not be longer than one line"); its
        // width is checked by prefs-one-line.spec.js.
        assert.match(texts()[0], /^Feed items ranked by closeness to your libraries/, "the short text");
        assert.isBelow(texts()[0].length, 80, "short: " + texts()[0].length + " characters");
        const more = pop.querySelector("a.wv-info-more");
        assert.ok(more, "the guide link");
        assert.equal(more.getAttribute("href"), "https://mjthoraval.github.io/Weavero/features/feeds#settings-feeds", "to the Feeds page of the guide, its Settings part");
        await until(() => more.textContent === "More in the guide →", 5000, () => "link text: " + more.textContent);
        const ib = $("wv-fd-info-btn");
        assert.ok(ib.closest("#wv-sec-feeds"), "the info button on the Feeds head");
        // A popup anchored on a button that is not drawn never opens: the Feeds section is folded in a fresh profile
        // (f48s6, f48s7, f48r3a: "the info popup: closed" on both legs). Unfolded as the height test does.
        const lit = doc.getElementById("wv-g5-literature");
        if (lit.classList.contains("wv-collapsed")) lit.querySelector(".wv-tophead .wv-collapse-arrow").click();
        const fhead = doc.querySelector('.wv-pane .wv-g11[data-wv-head="g11-feeds"]');
        if (fhead.classList.contains("wv-sub-collapsed")) fhead.querySelector(":scope > label").click();
        await until(() => ib.getBoundingClientRect().width > 0, 5000, () => "the info button drawn");
        ib.click();
        await until(() => pop.state === "open", 5000, () => "the info popup: " + pop.state);
        assert.equal(ib.getAttribute("aria-expanded"), "true");
        // Closed as a user does, a second click on the button (f48s7: after hidePopup() the state never read "closed" in
        // 5 s on either leg; what it read is in the message): popuphidden sets aria-expanded back.
        ib.click();
        await until(() => ib.getAttribute("aria-expanded") === "false", 5000, () => "closed: state " + pop.state + ", aria-expanded " + ib.getAttribute("aria-expanded"));
        for (const pref of ["feedsJournals", "feedsFollowed", "feedsOwnPapers", "feedsKeywords"]) {
            const cb = doc.querySelector('.wv-pane checkbox[preference="extensions.zotero.weavero.' + pref + '"]');
            assert.ok(cb, "a switch: " + pref);
            const block = cb.closest(".wv-block");
            assert.ok(block, "in a block of its own: " + pref);
            assert.include((block.getAttribute("data-wv-in") || "").split(/\s+/), "g11-feeds", "in the Feeds band: " + pref);
            assert.include((block.getAttribute("data-gated-by") || "").split(/\s+/), "enableFeeds", "gated by Feeds: " + pref);
            assert.lengthOf(block.querySelectorAll("checkbox[preference]"), 1, "one setting per block: " + pref);
        }
        await until(() => doc.querySelector('.wv-pane checkbox[preference="extensions.zotero.weavero.feedsFollowed"]').getAttribute("label") === "Followed researchers count in the score",
            5000, () => "label: " + doc.querySelector('.wv-pane checkbox[preference="extensions.zotero.weavero.feedsFollowed"]').getAttribute("label"));
    });

    const youText = () => $("wv-fd-you").textContent;
    const line = () => $("wv-fd-move").textContent;
    const g = (key) => $("wv-fd-move-g-" + key);
    const groupKeys = () => [...$("wv-fd-move-list").children].map((p) => p.id.replace("wv-fd-move-g-", ""));

    it("You: what counts now -- the typed Your names before the move, This Is Me after it (review of 3b, point 2)", async function () {
        // A This Is Me record exists, but before the move the typed Your names are what counts (lib wvFdIdentity).
        await until(() => youText() === "You: Wvfsb, Mia; Wvfsbmaiden, Mia (typed in an earlier version)", 10000, () => "you: " + youText());
        assert.isFalse(shown($("wv-fd-people-off")), "Researchers on: no note");
        assert.isFalse(shown($("wv-fd-people-on-row")), "Researchers on: no Turn On");
    });

    it("the Review names who moves, by group behind Show Names, a long group folded to its first 10 (review of 3b, point 1)", async function () {
        assert.isTrue(shown($("wv-fd-move-block")), "shown: a move is due");
        assert.equal(line(), "Your typed names are not in Researchers yet. To follow: 1. New researchers, To check: 12. To pick: 1. Your other names: 1.");
        // Closed at first (master's review 04:08, point 4): the counts, Show Names, the buttons.
        const nb = $("wv-fd-move-names");
        assert.isTrue(shown(nb), "Show Names");
        assert.equal(nb.textContent, "Show Names");
        assert.equal(nb.getAttribute("aria-expanded"), "false");
        assert.isFalse(shown($("wv-fd-move-list")), "the names closed at first");
        assert.equal(pw.getComputedStyle($("wv-fd-move-list")).display, "none", "drawn closed, not only marked");
        nb.click();
        assert.isTrue(shown($("wv-fd-move-list")), "opened");
        assert.equal(nb.textContent, "Hide Names");
        assert.equal(nb.getAttribute("aria-expanded"), "true");
        const order = [...$("wv-fd-move-block").querySelectorAll("#wv-fd-move, #wv-fd-move-names, #wv-fd-move-list, #wv-fd-move-apply")].map((e) => e.id);
        assert.deepEqual(order, ["wv-fd-move", "wv-fd-move-names", "wv-fd-move-list", "wv-fd-move-apply"], "the counts, Show Names, the groups, the buttons");
        assert.deepEqual(groupKeys(), ["follow", "create", "ask", "forms", "joins"], "the groups, in this order; no empty one");
        assert.equal(g("follow").textContent, "To follow: Wvfsbfol, Ann");
        assert.equal(g("create").textContent, "New researchers, followed and To check: " + NEW.slice(0, 10).join("; ") + " and 2 more");
        assert.equal(g("ask").textContent, "To pick in Researchers, several researchers have these names: Wvfsbask, Kim");
        assert.equal(g("forms").textContent, "Your other names, added to This Is Me: Wvfsbmaiden, Mia");
        assert.equal(g("joins").textContent, "Followed in Researchers but never typed, which count too: Wvfsbjoin, Jo", "a ★ record never typed joins (Q2)");
        const more = $("wv-fd-move-g-create-more");
        assert.ok(more, "the fold's link");
        more.click();
        assert.equal(g("create").textContent, "New researchers, followed and To check: " + NEW.join("; "), "unfolded: all twelve");
        assert.isNull($("wv-fd-move-g-create-more"), "no link once unfolded");
    });

    it("Move to Researchers, then Undo; You follows what counts", async function () {
        assert.isTrue(shown($("wv-fd-move-apply")), "Move to Researchers");
        assert.isFalse(shown($("wv-fd-move-undo")), "no Undo before the move");
        $("wv-fd-move-apply").click();
        await until(() => shown($("wv-fd-move-undo")), 15000, () => "Undo after the move: " + line() + " / " + $("wv-fd-move-status").textContent);
        assert.match(line(), /^Moved to Researchers on .+\. Followed: 1\. New researchers, To check: 12\. Your other names: 1\.$/);
        assert.deepEqual(groupKeys(), ["ask"], "after the move, only the names still to pick");
        assert.isFalse(shown($("wv-fd-move-apply")), "no second move");
        assert.equal($("wv-fd-move-status").textContent, "Moved to Researchers.");
        await until(() => youText() === "You: Wvfsb, Mia (This Is Me, in Researchers)", 10000, () => "you after the move: " + youText());
        const made = (wv._wvPeopleAllSync() || []).filter((r) => r.last === "Wvfsbtyped");
        assert.lengthOf(made, 1, "a record for the typed name");
        assert.isTrue(made[0].followed && made[0].check, "followed, To check");
        $("wv-fd-move-undo").click();
        await until(() => shown($("wv-fd-move-apply")), 15000, () => "the move offered again after Undo: " + line());
        assert.equal($("wv-fd-move-status").textContent, "Undone: your typed names count as before.");
        assert.lengthOf((wv._wvPeopleAllSync() || []).filter((r) => r.last === "Wvfsbtyped"), 0, "the record it made is gone");
        await until(() => youText() === "You: Wvfsb, Mia; Wvfsbmaiden, Mia (typed in an earlier version)", 10000, () => "you after Undo: " + youText());
        const s = await wv._wvFdSettingsGet();
        assert.deepEqual(s.followed, TYPED, "the typed list never touched");
    });

    it("Researchers read-only: the move refused in words, then said on the line, no code word", async function () {
        const db = wv._wvPeopleDB;
        assert.isTrue(shown($("wv-fd-move-apply")), "a Review is shown");
        try {
            db.readOnly = true; db.roWhy = "newer";
            $("wv-fd-move-apply").click();
            await until(() => $("wv-fd-move-status").textContent === "Not done: these researchers were saved by a newer Weavero. Update Weavero to change them.",
                15000, () => "status: " + $("wv-fd-move-status").textContent);
            await until(() => line() === "Researchers cannot be written (saved by a newer Weavero): your typed names count as they are.", 10000, () => "line: " + line());
            db.roWhy = "io-error";
            await closeSettings();
            await openSettings();
            await until(() => line() === "Researchers cannot be written (not readable from disk): your typed names count as they are.", 10000, () => "line: " + line());
            assert.isFalse(shown($("wv-fd-move-apply")), "no move offered");
        }
        finally { db.readOnly = false; delete db.roWhy; }
        await closeSettings();
        await openSettings();
        await until(() => shown($("wv-fd-move-apply")), 10000, () => "the Review again: " + line());
    });

    it("Apply runs the Review shown: Researchers changed since, nothing moves and the new Review shows (review of 3b, point 4)", async function () {
        assert.isTrue(shown($("wv-fd-move-apply")), "a Review is shown");
        assert.notInclude(g("joins").textContent, "Wvfsbjoin, Lu");
        // A researcher followed in Researchers while Settings is open: the Review shown is no longer the plan.
        await wv._wvPeopleCreate("Wvfsbjoin", "Lu", { followed: true });
        $("wv-fd-move-apply").click();
        await until(() => $("wv-fd-move-status").textContent === "Researchers changed since this review was shown: nothing was moved. Check it again, then move.",
            15000, () => "status: " + $("wv-fd-move-status").textContent);
        await until(() => g("joins") && g("joins").textContent.includes("Wvfsbjoin, Lu"), 10000, () => "the new Review: " + (g("joins") ? g("joins").textContent : "no joins"));
        assert.notOk((await wv._wvFdSettingsGet()).move, "no move recorded");
        assert.lengthOf((wv._wvPeopleAllSync() || []).filter((r) => r.last === "Wvfsbtyped"), 0, "no record made");
        assert.isFalse(shown($("wv-fd-move-undo")), "nothing to undo");
        // The new Review, applied as shown.
        $("wv-fd-move-apply").click();
        await until(() => shown($("wv-fd-move-undo")), 15000, () => "moved: " + line() + " / " + $("wv-fd-move-status").textContent);
        assert.equal($("wv-fd-move-status").textContent, "Moved to Researchers.");
    });

    it("Researchers off with researchers followed: they still count, Turn Researchers On; nobody followed: nothing (Q4, 15:26)", async function () {
        const followedN = () => (wv._wvPeopleAllSync() || []).filter((r) => r.followed === true).length;
        const n = followedN();
        assert.isAbove(n, 1, "the move left researchers followed");
        await wvT.withPref("weavero.enablePeople", false, async () => {
            await until(() => shown($("wv-fd-people-off")), 10000, () => "the note: " + $("wv-fd-people-off").textContent);
            assert.equal($("wv-fd-people-off").textContent, "Researchers is switched off: the " + n + " researchers you follow still count in the score.");
            assert.isTrue(shown($("wv-fd-people-on-row")), "Turn Researchers On");
            assert.isFalse(shown($("wv-fd-manage")), "no Manage in Researchers while it is off");
            assert.equal(youText(), "You: Wvfsb, Mia (This Is Me, in Researchers)", "This Is Me still counts");
            $("wv-fd-people-on").click();
            await until(() => !shown($("wv-fd-people-off")) && shown($("wv-fd-manage")), 10000, () => "after Turn On: note " + shown($("wv-fd-people-off")));
            assert.isTrue(Zotero.Prefs.get("weavero.enablePeople"), "Researchers on");
            assert.isFalse(shown($("wv-fd-people-on-row")));
        });
        // Nobody followed: Researchers off says nothing about the feeds.
        for (const r of (wv._wvPeopleAllSync() || []).filter((x) => x.followed === true)) await wv._wvPeopleSetFlag(r.id, "followed", false);
        assert.equal(followedN(), 0);
        await wvT.withPref("weavero.enablePeople", false, async () => {
            await until(() => !shown($("wv-fd-manage")), 10000, () => "the band drawn again with Researchers off");
            assert.isFalse(shown($("wv-fd-people-off")), "nobody followed: no note");
            assert.isFalse(shown($("wv-fd-people-on-row")), "nobody followed, This Is Me set: no Turn On");
        });
        await until(() => shown($("wv-fd-manage")), 10000, () => "Researchers on again");
    });

    // The band's pictures (master's review 2026-12-16 04:08, point 6), light and dark, for MJT to judge: written only
    // when WV_TEST_OUT names a folder (.claude/rules/tests.md), as <WV_TEST_OUT>/feeds48-shots/<name>-z<major>.png.
    const DARK = "ui.systemUsesDarkTheme";
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shotDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "feeds48-shots") : ""; }
        catch (e) { return ""; }
    };
    /** `rect` of window `w` as drawn (verify skill §4: drawSnapshot), as a PNG in the shots folder. */
    async function shot(w, rect, name) {
        const dir = shotDir();
        if (!dir) return "";
        const bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(
            new w.DOMRect(Math.floor(rect.left), Math.floor(rect.top), Math.ceil(rect.width), Math.ceil(rect.height)), 1, "white");
        const c = w.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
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

    it("the band stays under half a screen at an 800-px window, the move block closed and without it (DEC-29: 520 px; SE4 drew 284)", async function () {
        const doc = pw.document;
        const lit = doc.getElementById("wv-g5-literature");
        if (lit.classList.contains("wv-collapsed")) lit.querySelector(".wv-tophead .wv-collapse-arrow").click();
        const head = doc.querySelector('.wv-pane .wv-g11[data-wv-head="g11-feeds"]');
        if (head.classList.contains("wv-sub-collapsed")) head.querySelector(":scope > label").click();
        assert.ok(await wvT.sizeInside(pw, 800, Math.max(pw.innerHeight, 900)), "the window's page 800 px wide, is " + pw.innerWidth);
        await wvT.sleep(300); // fixed-wait: one layout after the resize and the unfold
        // The description, one line in the band (master's review 04:08, point 1).
        const range = doc.createRange();
        range.selectNodeContents($("wv-fd-line"));
        const tops = [...new Set([...range.getClientRects()].map((r) => Math.round(r.top)))];
        assert.lengthOf(tops, 1, "the description on one line at an 800-px window: line tops " + tops.join(","));
        const blocks = () => [head, ...doc.querySelectorAll('.wv-pane .wv-block[data-wv-in~="g11-feeds"]')];
        const band = () => {
            const rs = blocks().map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0);
            const top = Math.min(...rs.map((r) => r.top)), bottom = Math.max(...rs.map((r) => r.bottom));
            const pane = head.closest(".wv-pane").getBoundingClientRect();
            return { top, bottom, left: pane.left, width: pane.width, height: bottom - top };
        };
        const measure = () => Math.round(band().height);
        // Each part's own height, named by its id, its first id inside, or its first string.
        const parts = () => blocks().map((e) => {
            const key = e.id || (e.querySelector("[id]") ? e.querySelector("[id]").id : "")
                || (e.querySelector("[data-l10n-id]") ? e.querySelector("[data-l10n-id]").getAttribute("data-l10n-id") : e.className);
            return key + ":" + Math.round(e.getBoundingClientRect().height);
        });
        // The move due again (Undo of the last test's move): its counts line, Show Names, Move to Researchers -- the
        // state a user who typed names meets first.
        const block = $("wv-fd-move-block");
        $("wv-fd-move-undo").click();
        await until(() => shown($("wv-fd-move-apply")), 15000, () => "the move due again: " + line());
        const nb = $("wv-fd-move-names");
        if (nb.getAttribute("aria-expanded") === "true") nb.click();
        await wvT.sleep(150); // fixed-wait: one layout
        assert.isFalse(shown($("wv-fd-move-list")), "the names closed");
        const closed = measure(), partsClosed = parts();
        nb.click();
        await wvT.sleep(150); // fixed-wait: one layout
        const open = measure();
        nb.click();
        block.setAttribute("hidden", "true");
        await wvT.sleep(150); // fixed-wait: one layout
        const without = measure(), partsWithout = parts();
        block.removeAttribute("hidden");
        await wvT.sleep(150); // fixed-wait: one layout
        const figs = "z" + major() + ": move block closed " + closed + " px, without it " + without + " px, names open " + open + " px; parts " + partsClosed.join(" ");
        // The figures in the run's log (the title is printed after the test) and, with WV_TEST_OUT, in a file.
        this.test.title += " [" + figs + "]";
        const dir = shotDir();
        if (dir) {
            await IOUtils.makeDirectory(dir, { ignoreExisting: true });
            await IOUtils.writeUTF8(PathUtils.join(dir, "band-height-z" + major() + ".json"),
                JSON.stringify({ window: pw.outerWidth, inner: pw.innerWidth, closed, without, open, partsClosed, partsWithout, zotero: Services.appinfo.version }));
        }
        // The pictures, light and dark: with the move block (names closed), and without it.
        try {
            for (const dark of [0, 1]) {
                const theme = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => pw.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), theme + " on");
                head.scrollIntoView({ block: "start" });
                await wvT.sleep(300); // fixed-wait: the theme's repaint
                const pad = (r) => ({ left: r.left, top: Math.max(0, r.top - 8), width: r.width, height: r.height + 16 });
                await shot(pw, pad(band()), "band-move-" + theme);
                block.setAttribute("hidden", "true");
                await wvT.sleep(150); // fixed-wait: one layout
                await shot(pw, pad(band()), "band-" + theme);
                block.removeAttribute("hidden");
            }
        }
        finally {
            try { Services.prefs.clearUserPref(DARK); } catch (e) {}
            block.removeAttribute("hidden");
        }
        // Nothing past the band's right edge and no button's text cut, at 800 px (master's review 2026-12-16 04:2x: the
        // Lists row ran past the Feeds head in the f48s6 pictures): in the running language, then with each button and
        // the Lists label set to the longest of its six translations, every button of the band shown.
        // And no button left of the band's text column: a wrapped Lists row started 24 px before it (2026-12-16 05:0x).
        const headRight = head.getBoundingClientRect().right;
        const textLeft = $("wv-fd-you").getBoundingClientRect().left;
        assert.isAbove(textLeft, head.getBoundingClientRect().left, "the text column, inside the head's left edge");
        // Zotero's own buttons on macOS have a margin of -2 px at each side (_button.scss).
        const slack = Zotero.isMac ? 2.5 : 1;
        const offenders = () => {
            const out = [];
            for (const b of blocks()) {
                for (const e of b.querySelectorAll("button, checkbox, p, div.wv-desc, span, h2, input, a")) {
                    if (e.closest("panel")) continue;
                    const r = e.getBoundingClientRect();
                    if (!r.width || !r.height) continue;
                    const name = e.id || e.getAttribute("data-l10n-id") || e.localName;
                    if (r.right > headRight + 1) out.push(name + " right " + Math.round(r.right) + " > " + Math.round(headRight));
                    if (e.localName === "button" && r.left < textLeft - slack) out.push(name + " left " + Math.round(r.left) + " < " + Math.round(textLeft));
                    if (e.localName === "button" && e.scrollWidth > e.clientWidth) out.push(name + " cut " + e.scrollWidth + " > " + e.clientWidth);
                }
            }
            return out;
        };
        assert.deepEqual(offenders(), [], "the band within its head's right edge at 800 px (z" + major() + ")");
        const LABELS = {
            "wv-fd-manage": ["weavero-pref-feeds-manage"], "wv-fd-alerts-open": ["weavero-pref-feeds-alerts-open"],
            "wv-fd-people-on": ["weavero-pref-feeds-people-on"], "wv-fd-move-apply": ["weavero-pref-feeds-move-apply"],
            "wv-fd-move-undo": ["weavero-pref-feeds-move-undo"],
            "wv-fd-move-names": ["weavero-pref-feeds-move-names-show", "weavero-pref-feeds-move-names-hide"],
        };
        const listsLabel = doc.querySelector("#wv-fd-lists-row > span");
        const ids = [...new Set([...Object.values(LABELS).flat(), "weavero-pref-feeds-lists"])];
        const tr = {};
        const MW = Zotero.getMainWindow();
        for (const loc of ["en-US", "de", "es-ES", "fr-FR", "it-IT", "zh-CN"]) {
            const vals = new MW.Localization(["weavero.ftl"], true, undefined, [loc]).formatValuesSync(ids.map((id) => ({ id })));
            ids.forEach((id, i) => { (tr[id] = tr[id] || []).push(vals[i] || ""); });
        }
        /** Sets `el` to the widest of `cands`, measured on one line. */
        const widest = (el, cands) => {
            let best = "", w = -1;
            el.style.whiteSpace = "nowrap";
            el.style.maxWidth = "none";
            for (const t of cands) {
                el.textContent = t;
                const sw = el.getBoundingClientRect().width;
                if (sw > w) { w = sw; best = t; }
            }
            el.style.whiteSpace = "";
            el.style.maxWidth = "";
            el.textContent = best;
            return best;
        };
        const saved = new Map();
        const shownAgain = [$("wv-fd-people-on-row"), $("wv-fd-move-undo"), $("wv-fd-move-names")];
        const hiddenWas = shownAgain.map((e) => e.getAttribute("hidden"));
        let longH = 0, longOff = [], longTexts = [];
        try {
            for (const e of shownAgain) e.removeAttribute("hidden");
            for (const [id, l10n] of Object.entries(LABELS)) {
                const el = $(id);
                saved.set(el, el.textContent);
                widest(el, l10n.flatMap((k) => tr[k]));
            }
            saved.set(listsLabel, listsLabel.textContent);
            widest(listsLabel, tr["weavero-pref-feeds-lists"]);
            await wvT.sleep(150); // fixed-wait: one layout
            longH = measure();
            longOff = offenders();
            longTexts = [...saved.keys()].map((e) => e.textContent);
        }
        finally {
            for (const [el, t] of saved) el.textContent = t;
            shownAgain.forEach((e, i) => { if (hiddenWas[i] != null) e.setAttribute("hidden", hiddenWas[i]); });
        }
        this.test.title += " [longest labels, every button shown: " + longH + " px]";
        assert.deepEqual(longOff, [], "with the longest translations: " + longTexts.join(" / "));
        assert.isAtMost(longH, 520, "the limit with the longest translations and every button shown: " + longTexts.join(" / "));
        assert.isAtMost(closed, 520, "the move block shown, its names closed (" + figs + ")");
        assert.isAtMost(without, 520, "without the move block (" + partsWithout.join(" ") + ")");
    });

    it("the way to the lists: Manage in Researchers opens Researchers in the main window; the alerts window from here too", async function () {
        const calls = [];
        wv._wvPeopleTabOpen = function (w, _o) { calls.push(["people", w]); return null; };
        wv._wvFdAlertsOpen = function (from) { calls.push(["alerts", from]); return null; };
        assert.isTrue(shown($("wv-fd-manage")), "shown with Researchers on");
        $("wv-fd-manage").click();
        $("wv-fd-alerts-open").click();
        await until(() => calls.length === 2, 5000, () => "calls: " + calls.length);
        assert.equal(calls[0][0], "people");
        assert.strictEqual(calls[0][1], Zotero.getMainWindow(), "in the main window");
        assert.equal(calls[1][0], "alerts");
        delete wv._wvPeopleTabOpen;
        delete wv._wvFdAlertsOpen;
        await closeSettings();
    });
});
