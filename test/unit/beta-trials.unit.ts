// The trials that are on in a public beta (MJT 2026-12-27 15:50: the Connections window and the Suggested tab "switched on for
// beta users"), those that stay off in it, and what their switches reach when they are turned with something on screen.
import { expect } from "chai";
import { prefsTableMethods } from "../../src/modules/prefs-table";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const by = (key: string): boolean[] => ["1.4.0-beta.4", "1.4.0", "1.4.0-dev.360", "1.4.0-betaon357.1", "1.4.0-rc.1"].map((v) => (prefsTableMethods as any)._wvPrefDefault.value.call({}, key, v));

describe("the trials' defaults: a public beta, a release, the other builds", () => {
    for (const k of ["connectionsWindow", "suggestedTab", "peopleMap"]) it(k + ": on in a beta and a development build, off in a release", () => expect(by(k)).to.deep.equal([true, false, true, true, false]));
    for (const k of ["abstractFourLines", "collectionsSearchFolders", "collectionsSearchFoldersNames"]) it(k + ": off in a beta and a release", () => expect(by(k)).to.deep.equal([false, false, true, true, false]));
    it("the Suggested tab's button is on wherever the tab is", () => expect(by("suggestedToolbarButton")).to.deep.equal([true, true, true, true, true]));
});

describe("the switches reach what is on screen", () => {
    const had = { Zotero: G.Zotero, Services: G.Services };
    before(() => { G.Zotero = { debug() {}, logError(e: unknown) { throw e; } }; G.Services = { wm: { getEnumerator: () => [] } }; });
    after(() => { for (const k of ["Zotero", "Services"] as const) if (had[k] === undefined) delete G[k]; else G[k] = had[k]; });
    for (const on of [false, true]) it("Suggested " + (on ? "on" : "off") + ": the Connections section is drawn again", async function () {
        this.timeout(30000);   // the module is read here, slow on a busy machine
        const { suggestedMethods } = await import("../../src/modules/suggested"), did: string[] = [];
        const me: any = new Proxy({ _wvSgOn: () => on }, { get: (t: any, k) => (k in t ? t[k] : (): unknown => { did.push(String(k)); return Promise.resolve(); }) });
        (suggestedMethods as any)._wvSgApply.value.call(me);
        expect(did).to.include("_wvConnSecRefresh");
    });
});
