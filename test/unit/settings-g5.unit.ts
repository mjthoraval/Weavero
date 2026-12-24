// Node-tier tests for the G5 Settings migration's plan (lib/settings-g5.ts; no
// Zotero): which switches a 1.3.x profile's sections turn off, and the lists held
// against the prefs table and the feature registry. The before / after predicates
// on real profiles: test/settings-g5-migrate.spec.js.
import { expect } from "chai";
import {
    WV_G5_SECTION_SWITCHES, WV_G5_NEW_SWITCHES, WV_G5_MIGRATED_PREF, WV_G5_MARK_PREF, WV_G5_SECTIONS_PREF, wvG5SectionOn, wvG5MigrationPlan,
    wvG5SavedIsPreG5, WV_G5_SECTION_RESET, WV_G5_OWN_PREF, WV_G5_OWN_SWITCHES, wvG5OwnPlan,
} from "../../src/lib/settings-g5";
import { wvPrKeep } from "../../src/lib/prefs-reset";
import { wvBkPrefExcluded } from "../../src/lib/backup";
import { WV_PREFS, WV_PREF_VALUES, WV_OLD_SECTION_KEYS } from "../../src/modules/prefs-table";
import { WV_FEATURES, WV_SECTION_MASTERS } from "../../src/features";

const from = (o: Record<string, unknown>) => (k: string) => o[k];

describe("G5 Settings migration plan (lib/settings-g5)", function () {
    it("reads a section as 1.3.x did (prefs-getters' recording): text only for Tabs and Windows", function () {
        const TW = "enableTabsAndWindows", LR = "enableLinksAndRelations";
        const rows: [unknown, string, boolean][] = [
            [undefined, LR, true], [null, LR, true], [true, LR, true], [false, LR, false],
            ["true", LR, true], ["false", LR, true], ["", LR, false], [0, LR, false], [1, LR, true],
            [undefined, TW, true], [false, TW, false], ["false", TW, false], ["true", TW, true], ["", TW, true], ["x", TW, true],
        ];
        for (const [v, k, on] of rows) expect(wvG5SectionOn(v, k), k + " " + JSON.stringify(v)).to.equal(on);
    });

    it("writes nothing for a profile with every section on", function () {
        expect(wvG5MigrationPlan(from({})).off).to.deep.equal([]);
        expect(wvG5MigrationPlan(from({ enableVisualExtras: true, enableTabsAndWindows: "true" })).off).to.deep.equal([]);
    });

    it("turns off a section's switches, and only those", function () {
        const p = wvG5MigrationPlan(from({ enableBookmarks: false }));
        expect(p.sections).to.deep.equal(["enableBookmarks"]);
        expect(p.off).to.deep.equal(["enableLibraryBookmarks", "enableReaderBookmarks"]);
    });

    it("reads Tabs and Windows stored as text (its row's strings)", function () {
        const p = wvG5MigrationPlan(from({ enableTabsAndWindows: "false" }));
        expect(p.off).to.include.members(["enableTabGroups", "newMainWindow", "windowIdentity", "tabsMenu", "pinnedLibraryTabName"]);
    });

    it("Links and Relations off turns Relations' features off too (its master in 1.3.x)", function () {
        const p = wvG5MigrationPlan(from({ enableLinksAndRelations: false }));
        expect(p.sections).to.deep.equal(["enableLinksAndRelations", "enableRelations"]);
        expect(p.off).to.include.members(["commentLinks", "enableBacklinks", "referencesCitedBy"]);
    });

    it("lists each switch once, whatever sections are off", function () {
        const p = wvG5MigrationPlan(from({ enableFilters: false, enableTabsAndWindows: false, enableVisualExtras: false,
            enableLinksAndRelations: false, enableBookmarks: false }));
        expect(p.off.length).to.equal(new Set(p.off).size);
    });

    // Pre-merge review of g5cf-m (2026-12-11): 1.3.x gated the tabs menu's two filters
    // under Sort and Filters, and the menu, File's New Tab and the Ctrl+T picker under
    // Tabs and Windows alone.
    it("Sort and Filters off turns off the tabs menu's filters, never the tabs menu", function () {
        const p = wvG5MigrationPlan(from({ enableFilters: false }));
        expect(p.off).to.include.members(["enableTabsLibraryFilter", "enableTabsFileTypeFilter"]);
        expect(p.off).to.not.include("tabsMenu");
        expect(wvG5MigrationPlan(from({ enableTabsAndWindows: false })).off).to.include("tabsMenu");
    });

    // Pre-merge review of g5cf-m (2026-12-11): the annotations pane's filtering ran only
    // under Extras in 1.3.x; its type boxes and saved default filter, inert there, are
    // cleared where Extras was off, and only where they hold a value.
    it("Extras off clears the pane's type boxes and default filter that hold a value; another section clears nothing", function () {
        const p = wvG5MigrationPlan(from({ enableVisualExtras: false, annListShowInk: false, annPaneDefault: "{}" }));
        expect(p.reset).to.deep.equal(["annListShowInk", "annPaneDefault"]);
        expect(wvG5MigrationPlan(from({ enableVisualExtras: false })).reset).to.deep.equal([]);
        expect(wvG5MigrationPlan(from({ enableFilters: false, annListShowInk: false })).reset).to.deep.equal([]);
        for (const keys of Object.values(WV_G5_SECTION_RESET)) {
            for (const k of keys) expect(k in WV_PREFS || k in WV_PREF_VALUES, k + ": a table pref").to.equal(true);
        }
    });

    it("covers exactly the 1.3.x section switches", function () {
        expect(Object.keys(WV_G5_SECTION_SWITCHES).sort()).to.deep.equal([...WV_OLD_SECTION_KEYS].sort());
        expect(Object.keys(WV_G5_SECTION_SWITCHES).sort()).to.deep.equal(Object.keys(WV_SECTION_MASTERS).sort());
    });

    it("writes only boolean prefs of the table, never a section and never the flag", function () {
        const table = WV_PREFS as Record<string, { def?: unknown }>;
        for (const [sec, keys] of Object.entries(WV_G5_SECTION_SWITCHES)) {
            for (const k of keys) {
                expect(table[k], sec + " -> " + k).to.be.an("object");
                expect(typeof table[k].def, k).to.equal("boolean");
                expect(WV_OLD_SECTION_KEYS, k).to.not.include(k);
                expect(k).to.not.equal(WV_G5_MIGRATED_PREF);
            }
        }
    });

    it("each new switch is a table pref, on by default, and its feature's master", function () {
        const table = WV_PREFS as Record<string, { def?: unknown }>;
        for (const [key, fid] of Object.entries(WV_G5_NEW_SWITCHES)) {
            expect(table[key], key).to.be.an("object");
            expect(table[key].def, key).to.equal(true);
            const f = WV_FEATURES.find((x) => x.id === fid);
            expect(f, fid).to.be.an("object");
            expect(f!.master, fid).to.equal(key);
        }
    });

    it("every feature switch a section gated is in some section's list", function () {
        const all = new Set(Object.values(WV_G5_SECTION_SWITCHES).flat());
        for (const key of Object.keys(WV_G5_NEW_SWITCHES)) expect(all.has(key), key).to.equal(true);
    });

    // Restored settings get the migration again only when they come from before G5
    // (master 2026-12-09 18:38; settings-migrate.ts "again after a restore").
    it("restored settings are pre-G5 without the mark and without a true flag", function () {
        const rows: [Record<string, unknown> | null, boolean][] = [
            [null, true],
            [{}, true],
            [{ enableVisualExtras: false }, true],                                   // 1.3.x copy or backup
            [{ enableVisualExtras: false, [WV_G5_MIGRATED_PREF]: false }, true],     // the flag re-armed
            [{ enableVisualExtras: false, [WV_G5_MARK_PREF]: true }, false],         // G5 shape (copy or backup)
            [{ enableVisualExtras: false, [WV_G5_MIGRATED_PREF]: true }, false],     // a setg5.1 Settings copy
            [{ [WV_G5_MARK_PREF]: "true" }, true],                                   // only a boolean true counts
        ];
        for (const [saved, want] of rows) expect(wvG5SavedIsPreG5(saved), JSON.stringify(saved)).to.equal(want);
    });

    it("the mark travels in backups and is kept by Reset and Restore; the flag stays out of both", function () {
        expect(wvBkPrefExcluded(WV_G5_MARK_PREF), "the mark is saved in backups").to.equal(false);
        expect(wvPrKeep(WV_G5_MARK_PREF), "Reset / Restore never touch the mark").to.equal("state");
        expect(wvBkPrefExcluded(WV_G5_MIGRATED_PREF), "the flag is never saved in a backup").to.equal(true);
        expect(wvPrKeep(WV_G5_MIGRATED_PREF)).to.equal("record");
        expect(wvBkPrefExcluded(WV_G5_SECTIONS_PREF), "the sections found off are saved with the mark").to.equal(false);
        expect(wvPrKeep(WV_G5_SECTIONS_PREF), "and kept with it").to.equal("state");
        expect(wvBkPrefExcluded(WV_G5_OWN_PREF), "the own-switches mark is saved in backups").to.equal(false);
        expect(wvPrKeep(WV_G5_OWN_PREF), "and kept with it").to.equal("state");
    });

    // Review of 1.4.0, 2026-12-23: builds up to dev.287 read three switches under another one, 1.3.x never did.
    it("settings of a build that read a switch under another: written off under an off parent only, and only those not off", function () {
        expect(wvG5OwnPlan(from({}))).to.deep.equal([]);
        expect(wvG5OwnPlan(from({ enableNotes: true, enableNotesPane: false }))).to.deep.equal([]);
        expect(wvG5OwnPlan(from({ enableNotes: false }))).to.deep.equal(["enableNotesList", "enableNotesPane"]);
        expect(wvG5OwnPlan(from({ enableNotes: false, enableNotesPane: false, enableNotesList: true }))).to.deep.equal(["enableNotesList"]);
        expect(wvG5OwnPlan(from({ enableAnnotationAddedBy: false }))).to.deep.equal(["enableAddedByColors"]);
    });

    it("those switches follow no other in the table, and their section turns them off", function () {
        const table = WV_PREFS as Record<string, { masters?: unknown; gate?: unknown }>;
        const all = Object.values(WV_G5_SECTION_SWITCHES).flat();
        for (const k of Object.values(WV_G5_OWN_SWITCHES).flat()) {
            expect(table[k].masters, k).to.equal(undefined);
            expect(table[k].gate, k).to.equal(undefined);
            expect(all, k).to.include(k);
        }
    });
});
