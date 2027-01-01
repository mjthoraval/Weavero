// Node-tier unit tests for src/lib/prefs-reset.ts (Reset All Settings to Default and
// Restore Settings from a Saved Copy, the pure part: which prefs a reset clears and
// which it keeps, the saved copy's name and content, what a restore changes) -- plain
// Node via `npm run test:unit`. The in-Zotero test/prefs-reset.spec.js keeps the prefs,
// the files and the dialogs.
import { expect } from "chai";
import {
    WV_PR_BRANCH, WV_PR_KEEP_STATE, wvPrKeep, wvPrPlan, wvPrTypeOf, wvPrValidKey, wvPrFileName, wvPrDoc, wvPrSamePrefs,
    wvPrParse, wvPrRestorePlan, wvPrErrText,
} from "../../src/lib/prefs-reset";
import { WV_BK_SETTINGS_FORMAT, WV_BK_SCHEMA, wvBkSettingsRecords } from "../../src/lib/backup";

describe("lib/prefs-reset -- what a reset clears and keeps", () => {
    it("a setting is reset: a table pref, a family member, a key the table does not declare", () => {
        for (const k of ["enableFilters", "listSort.references", "outlineKey.pin", "readerBmSort.doc", "tabsMenuGroupByLibrary", "debug", "some.future.key"]) {
            expect(wvPrKeep(k), k).to.equal(null);
        }
    });
    it("the window, tab and pane state is kept", () => {
        for (const k of ["tabGroups", "tabSplits", "pinnedTabs", "pinnedTabNames", "windowState", "windowTitles", "advSearchWindowSize", "readerItemPaneWidth", "paneLock.heights", "people.pane", "people.columns", "groupLibrariesCollapsed", "appLinkHandlersSkipped", "appLinkPromptsSkipped"]) {
            expect(wvPrKeep(k), k).to.equal("state");
        }
    });
    it("the installation's records are kept (the keys a backup leaves out)", () => {
        for (const k of ["_prefsCollapsed", "_reopenOnInit", "windowTitlesMigrated", "defaultChildMigrated", "nextWindowId", "windowsTransferred", "defaultChildLegacyPending"]) {
            expect(wvPrKeep(k), k).to.equal("record");
        }
    });
    it("the app links Weavero itself changed: a reset keeps the list, a restore leaves the one there is, a backup has none", () => {
        for (const k of ["appLinkHandlersSkipped", "appLinkPromptsSkipped"]) {
            expect(wvPrPlan([k, "debug"]), k).to.deep.equal({ reset: ["debug"], state: [k], record: [] });
            // It says what is set in Zotero now: a copy's older one would name other links.
            for (const own of [true, false]) {
                expect(wvPrRestorePlan({ [k]: "older", debug: true }, { [k]: "now" }, own), k + ", there is one").to.deep.equal({ set: { debug: true }, clear: [] });
                expect(wvPrRestorePlan({ [k]: "older" }, {}, own), k + ", there is none").to.deep.equal({ set: {}, clear: [] });
                expect(wvPrRestorePlan({}, { [k]: "now" }, own), k + ", none in the copy").to.deep.equal({ set: {}, clear: [] });
            }
            expect([...wvBkSettingsRecords({ [k]: "x", debug: true }).settings.keys()], k + ", in a backup").to.deep.equal(["debug"]);
        }
    });
    it("a near name is not kept: the match is exact", () => {
        expect([wvPrKeep("tabGroupsX"), wvPrKeep("paneLock.library"), wvPrKeep("people.filters")]).to.deep.equal([null, null, null]);
    });
    it("every kept state key says why", () => {
        for (const k of Object.keys(WV_PR_KEEP_STATE)) expect(WV_PR_KEEP_STATE[k], k).to.be.a("string").and.not.equal("");
    });
    it("the plan sorts each key into one list, duplicates once", () => {
        const p = wvPrPlan(["enableFilters", "tabGroups", "_prefsCollapsed", "debug", "debug", "nextWindowId"]);
        expect(p).to.deep.equal({ reset: ["debug", "enableFilters"], state: ["tabGroups"], record: ["_prefsCollapsed", "nextWindowId"] });
        expect(wvPrPlan([])).to.deep.equal({ reset: [], state: [], record: [] });
    });
});

describe("lib/prefs-reset -- values and names", () => {
    it("types as Gecko stores them", () => {
        expect([wvPrTypeOf(true), wvPrTypeOf(7), wvPrTypeOf(""), wvPrTypeOf("x")]).to.deep.equal(["bool", "int", "string", "string"]);
        expect([wvPrTypeOf(1.5), wvPrTypeOf(2 ** 31), wvPrTypeOf(null), wvPrTypeOf(undefined), wvPrTypeOf({}), wvPrTypeOf([])]).to.deep.equal([null, null, null, null, null, null]);
    });
    it("valid keys: the branch's characters, bounded", () => {
        expect([wvPrValidKey("listSort.citedBy"), wvPrValidKey("_prefsCollapsed"), wvPrValidKey("a-b")]).to.deep.equal([true, true, true]);
        expect([wvPrValidKey(""), wvPrValidKey("a b"), wvPrValidKey("a/b"), wvPrValidKey("x".repeat(201)), wvPrValidKey(3)]).to.deep.equal([false, false, false, false, false]);
    });
    it("the file name is local time, zero-padded, with a counter after the first", () => {
        const d = new Date(2026, 0, 2, 3, 4, 5);
        expect(wvPrFileName("reset", d)).to.equal("prefs-before-reset-20260102-030405.json");
        expect(wvPrFileName("reset", d, 1)).to.equal("prefs-before-reset-20260102-030405.json");
        expect(wvPrFileName("restore", d, 2)).to.equal("prefs-before-restore-20260102-030405-2.json");
    });
    it("the lowest whole number Gecko holds, and one below it", () => {
        expect([wvPrTypeOf(-(2 ** 31)), wvPrTypeOf(-(2 ** 31) - 1)]).to.deep.equal(["int", null]);
    });
    it("an error's text", () => {
        expect([new Error("full"), "x", { message: 5 }, null, undefined].map(wvPrErrText)).to.deep.equal(["full", "x", "5", "null", ""]);
    });
});

describe("lib/prefs-reset -- the saved copy", () => {
    const at = new Date(Date.UTC(2026, 11, 3, 9, 15, 0));
    const prefs = { enableFilters: false, titleLinesCount: 4, sessionSort: "name", tabGroups: "[]" };
    it("holds the prefs with their types, the plan, and the backup settings format", () => {
        const doc = wvPrDoc(prefs, { kind: "before-reset", at, version: "1.3.0-resetprefs.1", reset: ["titleLinesCount", "enableFilters", "sessionSort"] });
        expect(doc).to.deep.equal({
            format: WV_BK_SETTINGS_FORMAT,
            schema: WV_BK_SCHEMA,
            kind: "before-reset",
            branch: WV_PR_BRANCH,
            savedAt: "2026-12-03T09:15:00.000Z",
            weaveroVersion: "1.3.0-resetprefs.1",
            prefs: { enableFilters: false, sessionSort: "name", tabGroups: "[]", titleLinesCount: 4 },
            types: { enableFilters: "bool", sessionSort: "string", tabGroups: "string", titleLinesCount: "int" },
            reset: ["enableFilters", "sessionSort", "titleLinesCount"],
        });
    });
    it("leaves out what Gecko cannot hold", () => {
        const doc = wvPrDoc({ ok: true, half: 1.5, obj: {}, "bad key": true }, { kind: "before-restore", at, version: "" });
        expect(doc.prefs).to.deep.equal({ ok: true });
        expect(doc.reset).to.deep.equal([]);
    });
    it("never holds the user's keys for online services", () => {
        const doc = wvPrDoc({ ok: true, openalexApiKey: "wvFAKEkey0000", semanticScholarApiKey: "wvFAKEkey0000" }, { kind: "before-reset", at, version: "" });
        expect(doc.prefs).to.deep.equal({ ok: true });
        expect(doc.types).to.deep.equal({ ok: "bool" });
    });
    it("reads back what it wrote, through JSON", () => {
        const doc = wvPrDoc(prefs, { kind: "before-reset", at, version: "x" });
        const back = wvPrParse(JSON.parse(JSON.stringify(doc)));
        expect(back.ok).to.equal(true);
        if (back.ok) {
            expect(wvPrSamePrefs(back.prefs, doc.prefs)).to.equal(true);
            expect(back.savedAt).to.equal(at.getTime());
            expect(back.kind).to.equal("before-reset");
        }
    });
    it("a backup's settings.json is a copy too", () => {
        const back = wvPrParse({ format: WV_BK_SETTINGS_FORMAT, schema: 1, branch: WV_PR_BRANCH, prefs: { debug: true } });
        expect(back).to.deep.equal({ ok: true, prefs: { debug: true }, savedAt: null, kind: "" });
    });
    it("refuses what is not a copy, a newer one, and a damaged one", () => {
        expect(wvPrParse(null)).to.deep.equal({ ok: false, problem: "not-settings" });
        expect(wvPrParse([])).to.deep.equal({ ok: false, problem: "not-settings" });
        expect(wvPrParse({ format: "weavero-export", prefs: {} })).to.deep.equal({ ok: false, problem: "not-settings" });
        expect(wvPrParse({ format: WV_BK_SETTINGS_FORMAT, branch: "extensions.zotero.", prefs: {} })).to.deep.equal({ ok: false, problem: "not-settings" });
        expect(wvPrParse({ format: WV_BK_SETTINGS_FORMAT, schema: WV_BK_SCHEMA + 1, prefs: {} })).to.deep.equal({ ok: false, problem: "newer" });
        expect(wvPrParse({ format: WV_BK_SETTINGS_FORMAT, prefs: [] })).to.deep.equal({ ok: false, problem: "damaged" });
        expect(wvPrParse({ format: WV_BK_SETTINGS_FORMAT, prefs: { "a b": true } })).to.deep.equal({ ok: false, problem: "damaged" });
        expect(wvPrParse({ format: WV_BK_SETTINGS_FORMAT, prefs: { x: 1.5 } })).to.deep.equal({ ok: false, problem: "damaged" });
        expect(wvPrParse({ format: WV_BK_SETTINGS_FORMAT, prefs: { x: 1 }, types: { x: "bool" } })).to.deep.equal({ ok: false, problem: "damaged" });
    });
    it("the same prefs in another key order are the same", () => {
        expect(wvPrSamePrefs({ a: 1, b: true }, { b: true, a: 1 })).to.equal(true);
        expect(wvPrSamePrefs({ a: 1 }, { a: "1" })).to.equal(false);
        expect(wvPrSamePrefs({}, null)).to.equal(true);
    });
});

describe("lib/prefs-reset -- what a restore changes", () => {
    it("sets what differs or is missing, clears what the copy has at its default", () => {
        const saved = { enableFilters: false, titleLinesCount: 4, sessionSort: "name" };
        const current = { enableFilters: false, titleLinesCount: 2, debug: true };
        expect(wvPrRestorePlan(saved, current)).to.deep.equal({ set: { sessionSort: "name", titleLinesCount: 4 }, clear: ["debug"] });
    });
    it("never touches kept state or records, either way", () => {
        const saved = { tabGroups: "[1]", nextWindowId: 9, debug: true };
        const current = { tabGroups: "[2]", pinnedTabs: "[]", _prefsCollapsed: "x" };
        expect(wvPrRestorePlan(saved, current)).to.deep.equal({ set: { debug: true }, clear: [] });
    });
    it("never touches what a file does not bring, either way (lib/prefs-guard.ts)", () => {
        const saved = { "updates.betaUrl": "https://example.org/u.json", "updates.beta": true, enableAppLinksSkipConfirm: true, enableFileScheme: true, remoteFileLinks: true, debug: true };
        const current = { enableAppLinks: true, enableMailtoScheme: true, "updates.auto": false, localFileLinksOpened: "[]" };
        expect(wvPrRestorePlan(saved, current)).to.deep.equal({ set: { debug: true }, clear: [] });
    });
    it("a copy saved here brings those back too, and clears those it lacks: the undo of a reset", () => {
        const saved = { "updates.beta": true, enableFileScheme: true, remoteFileLinks: true, tabGroups: "[1]" };
        const current = { enableAppLinks: true, tabGroups: "[2]" };
        expect(wvPrRestorePlan(saved, current, true)).to.deep.equal({ set: { "updates.beta": true, enableFileScheme: true, remoteFileLinks: true }, clear: ["enableAppLinks"] });
    });
    it("the copy of the settings it has: nothing to do", () => {
        expect(wvPrRestorePlan({ a: 1 }, { a: 1 })).to.deep.equal({ set: {}, clear: [] });
    });
    it("a value of a shape Gecko cannot hold is skipped", () => {
        expect(wvPrRestorePlan({ a: 1.5, b: null, "c d": true, e: "ok" } as Record<string, unknown>, {})).to.deep.equal({ set: { e: "ok" }, clear: [] });
    });
});
