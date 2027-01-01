// Node-tier tests of the Connections window and the Suggested tab at the first start where they are on by default, for who has the rest of
// Literature off (src/lib/settings-g5.ts wvLitTwoPlan, src/modules/settings-migrate.ts _wvLitTwo). In Zotero: test/connections-switches.spec.js.
import { expect } from "chai";
// @ts-ignore
import { readFileSync } from "node:fs";
import { WV_LIT_OLDER, WV_LIT_TWO, WV_LIT_TWO_PREF } from "../../src/lib/settings-g5";
import { wvBkPrefExcluded } from "../../src/lib/backup";
import { settingsMigrateMethods } from "../../src/modules/settings-migrate";

type Pref = boolean | number | string;
interface Host { _wvLitTwo(): void }

describe("Literature off before the Connections window and the Suggested tab were on by default", () => {
    const G = globalThis as unknown as Record<string, unknown>, was = { Services: G.Services, Zotero: G.Zotero };
    let prefs: Record<string, Pref> = {};
    before(() => {
        const get = (k: string) => prefs[k], set = (k: string, v: Pref) => { prefs[k] = v; };
        const branch = {
            PREF_BOOL: 128, PREF_INT: 64, PREF_STRING: 32, prefHasUserValue: (k: string) => k in prefs,
            getPrefType: (k: string) => (typeof prefs[k] === "boolean" ? 128 : typeof prefs[k] === "number" ? 64 : typeof prefs[k] === "string" ? 32 : 0),
            getBoolPref: get, getIntPref: get, getStringPref: get, setBoolPref: set, setIntPref: set, setStringPref: set,
        };
        G.Services = { prefs: { getBranch: () => branch } };
        G.Zotero = { debug: () => {} };
    });
    after(() => { for (const k of ["Services", "Zotero"] as const) if (was[k] === undefined) delete G[k]; else G[k] = was[k]; });

    const plugin = Object.defineProperties({}, settingsMigrateMethods) as Host;
    const off = (but: string[] = []): Record<string, Pref> => Object.fromEntries(WV_LIT_OLDER.filter((k) => !but.includes(k)).map((k) => [k, false]));
    /** The two after a start with these settings: their user values, undefined where none was written. */
    const start = (p: Record<string, Pref>): unknown[] => { prefs = { settingsG5Migrated: true, ...p }; plugin._wvLitTwo(); return WV_LIT_TWO.map((k) => prefs[k]); };

    it("all six off: the two are written off; five of six, or none: nothing is", () => {
        expect(start(off())).to.deep.equal([false, false]);
        for (const k of WV_LIT_OLDER) {
            expect(start(off([k])), k + " unset").to.deep.equal([undefined, undefined]);
            expect(start({ ...off(), [k]: true }), k + " on").to.deep.equal([undefined, undefined]);
        }
        expect(start({})).to.deep.equal([undefined, undefined]);
    });
    it("once only, whatever the first look found", () => {
        start({});
        Object.assign(prefs, off());
        plugin._wvLitTwo();
        expect(WV_LIT_TWO.map((k) => prefs[k])).to.deep.equal([undefined, undefined]);
        expect([prefs[WV_LIT_TWO_PREF], wvBkPrefExcluded(WV_LIT_TWO_PREF)], "this profile's, in no backup").to.deep.equal([true, true]);
    });
    it("a value the user set is left as it is", () => {
        expect(start({ ...off(), connectionsWindow: true })).to.deep.equal([true, false]);
    });
    it("Literature's box was unticked: it remembers the two with the rest, and nothing else changes in what the boxes remember", () => {
        start({ ...off(), _g5AggOn: JSON.stringify({ "g5-literature": ["enableFeeds"], "g5-reading": ["x"] }) });
        expect(JSON.parse(String(prefs._g5AggOn))).to.deep.equal({ "g5-literature": ["enableFeeds", ...WV_LIT_TWO], "g11-connections": [...WV_LIT_TWO], "g5-reading": ["x"] });
        for (const mem of [JSON.stringify({ "g5-reading": ["x"] }), "not JSON"]) {
            expect(start({ ...off(), _g5AggOn: mem })).to.deep.equal([false, false]);
            expect(prefs._g5AggOn).to.equal(mem);
        }
    });
    it("not before the Settings migration of 1.4 is done", () => {
        prefs = { ...off() };
        plugin._wvLitTwo();
        expect(prefs).to.deep.equal(off());
    });
    it("the switches named are those of Literature's box", () => {
        const page = readFileSync(new URL("../../src/prefs.html", import.meta.url), "utf8"), box = /weavero-pref-g5-literature"\s+data-wv-switches="([^"]*)"/.exec(page)!;
        expect(box[1].split(/\s+/).sort()).to.deep.equal([...WV_LIT_OLDER, ...WV_LIT_TWO].sort());
    });
});
