/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils, Services */

// Undo of the move once its only "Which one?" name is answered (master's review of round 3, 2026-12-16 04:4x): a move
// whose one typed name matched two records holds nothing of its own once None of Them answers it -- no ★, no record,
// no other form, no To check mark -- yet that answer changed what counts (the name no longer counts as a plain name).
// Settings -> Feeds still offers Undo, with a line that reads true at those counts; Undo makes the name a plain name
// again and the Review is due again. The pure rule: test/unit/feeds-follow.unit.ts ("Undo offered ...").

describe("Weavero — Feeds: Undo of the move after None of Them on its only name", function () {
    this.timeout(90000);
    let wv, pw = null;
    let origPeople = null, origSettings = null, origMove = null, origOpen = null;
    const prefsSaved = {};
    const BR = "extensions.zotero.weavero.";
    const NAME = "Wvmua, Ivo";
    const dir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero");
    const peoplePath = () => PathUtils.join(dir(), "people.json");
    const settingsPath = () => PathUtils.join(dir(), "feeds", "settings.json");
    const movePath = () => PathUtils.join(dir(), "feeds", "move.json");
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    const $ = (id) => pw.document.getElementById(id);
    const shown = (el) => !!el && !el.hidden && el.getAttribute("hidden") !== "true";
    const until = async (fn, ms, why) => {
        const v = await wvT.waitFor(fn, ms, 50);
        assert.ok(v, why ? why() : "timed out");
        return v;
    };
    const mv = () => (wv._wvFdSettings && wv._wvFdSettings.move) || null;
    const followsNow = async () => (await wv._wvFdFollowState()).follows.map((f) => [f.id, f.name]);
    const line = () => $("wv-fd-move").textContent;
    const groupKeys = () => [...$("wv-fd-move-list").children].map((p) => p.id.replace("wv-fd-move-g-", ""));
    const setPref = (k, v) => {
        if (!(k in prefsSaved)) prefsSaved[k] = Services.prefs.prefHasUserValue(BR + k) ? Services.prefs.getBoolPref(BR + k) : null;
        Services.prefs.setBoolPref(BR + k, v);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvFdAskAnswer", "_wvFdMoveApply", "_wvFdMoveUndo", "_wvFdMovePlan", "_wvFdFollowState", "_wvFdSettingsGet",
            "_wvFdSettingsSet", "_wvPeopleLoad", "_wvPeopleCreate", "_wvPeopleSetFlag", "_wvPeopleGetRec"]) wvT.method(m);
        setPref("enableFeeds", true);
        setPref("enablePeople", true);
        try { origPeople = await IOUtils.readUTF8(peoplePath()); } catch (e) { origPeople = null; }
        try { origSettings = await IOUtils.readUTF8(settingsPath()); } catch (e) { origSettings = null; }
        try { origMove = await IOUtils.readUTF8(movePath()); } catch (e) { origMove = null; }
        try { origOpen = Services.prefs.getStringPref(BR + "_prefsOpenG11"); } catch (e) { origOpen = null; }
        for (const p of [peoplePath(), settingsPath(), movePath()]) await IOUtils.remove(p, { ignoreAbsent: true });
        wv._wvFdSettings = null;
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        // Two namesakes: the move cannot pick, so the name is its only "Which one?".
        const a = await wv._wvPeopleCreate("Wvmua", "Ivo");
        const b = await wv._wvPeopleCreate("Wvmua", "Ivo");
        for (const r of [a, b]) await wv._wvPeopleSetFlag(r.id, "check", false);
        await wv._wvFdSettingsSet({ followed: [NAME], myNames: [], move: null });
    });

    after(async function () {
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await wvT.waitFor(() => !prefsOpen(), 8000, 50);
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
        try {
            if (origOpen == null) Services.prefs.clearUserPref(BR + "_prefsOpenG11");
            else Services.prefs.setStringPref(BR + "_prefsOpenG11", origOpen);
        }
        catch (e) {}
        for (const k of Object.keys(prefsSaved)) {
            try { if (prefsSaved[k] == null) Services.prefs.clearUserPref(BR + k); else Services.prefs.setBoolPref(BR + k, prefsSaved[k]); } catch (e) {}
        }
        wv._wvFdSettings = null;
        wv._wvPeopleDB = null;
    });

    it("None of Them on the only name leaves nothing of the move's own; Settings still offers Undo, with a true line", async function () {
        await wv._wvFdMoveApply();
        assert.deepEqual(mv().ask, [NAME], "the one name to pick");
        await wv._wvFdAskAnswer(NAME, null);
        const m = mv();
        assert.deepEqual([m.ask, m.starred, m.created, m.forms, m.checked || []], [[], [], [], [], []], "nothing of the move's own: " + JSON.stringify(m));
        assert.deepEqual(m.seen, [NAME], "the name was reviewed");
        assert.notDeepInclude(await followsNow(), [null, NAME], "answered: no longer counted as a plain name");
        await until(() => !prefsOpen(), 8000, () => "no Settings window left from an earlier spec");
        pw = Zotero.Utilities.Internal.openPreferences("general");
        const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
        await until(() => !!paneID(), 10000, () => "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneID());
        await until(() => pw.document.getElementById("wv-fd-move-block") && $("wv-fd-move-block").getAttribute("data-wv-bound") === "true", 15000,
            () => "the band's move block, bound");
        await until(() => shown($("wv-fd-move-undo")), 15000, () => "Undo offered: line " + JSON.stringify(line()));
        assert.isTrue(shown($("wv-fd-move-block")), "the move block shown");
        assert.match(line(), /^Moved to Researchers on .+\. Your typed names were reviewed; the move followed or added nobody\.$/, "the line at counts 0");
        assert.deepEqual(groupKeys(), [], "no name left to pick");
        assert.isFalse(shown($("wv-fd-move-apply")), "no move due");
        this.test.title += " [" + line() + "]";
    });

    it("Undo: the name counts as a plain name again and the Review is due again", async function () {
        $("wv-fd-move-undo").click();
        await until(() => shown($("wv-fd-move-apply")), 15000, () => "the move offered again: " + line() + " / " + $("wv-fd-move-status").textContent);
        assert.equal($("wv-fd-move-status").textContent, "Undone: your typed names count as before.");
        assert.isNull(mv(), "the mark cleared");
        assert.isFalse(shown($("wv-fd-move-undo")), "nothing left to undo");
        assert.equal(line(), "Your typed names are not in Researchers yet. To follow: 0. New researchers, To check: 0. To pick: 1. Your other names: 0.");
        const p = await wv._wvFdMovePlan();
        assert.isTrue(p.due, "the Review is due again");
        assert.deepEqual(p.ask.map((x) => x.name), [NAME]);
        assert.deepInclude(await followsNow(), [null, NAME], "a plain name again");
    });
});
