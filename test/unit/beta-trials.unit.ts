// The Connections window, the Suggested tab and a researcher's Connections tab, trials of the 1.4.0 betas that are on in every build
// since (MJT 2026-12-31); the trials that stay off in a beta and a release; what the switches reach with something on screen.
import { expect } from "chai";
// @ts-ignore
import { readFileSync } from "node:fs";
import { prefsTableMethods } from "../../src/modules/prefs-table";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const by = (key: string): boolean[] => ["1.4.0-beta.4", "1.4.0", "1.4.0-dev.360", "1.4.0-betaon357.1", "1.4.0-rc.1"].map((v) => (prefsTableMethods as any)._wvPrefDefault.value.call({}, key, v));

describe("the trials' defaults: a public beta, a release, the other builds", () => {
    for (const k of ["connectionsWindow", "suggestedTab", "peopleMap"]) it(k + ": on in every build, the release included", () => expect(by(k)).to.deep.equal([true, true, true, true, true]));
    for (const k of ["abstractFourLines", "collectionsSearchFolders", "collectionsSearchFoldersNames", "libraryOverview"]) it(k + ": off in a beta and a release", () => expect(by(k)).to.deep.equal([false, false, true, true, false]));
    it("the Suggested tab's button is on wherever the tab is", () => expect(by("suggestedToolbarButton")).to.deep.equal([true, true, true, true, true]));
});

describe("the Library Overview's line in Settings, there in every version, says that it is a trial (MJT 2026-12-31)", () => {
    const TRIAL: Record<string, string> = { "en-US": "(trial)", de: "(Test)", "es-ES": "(prueba)", "fr-FR": "(essai)", "it-IT": "(prova)", "zh-CN": "（试用）" };
    const read = (path: string): string => readFileSync(new URL("../../" + path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
    for (const [lang, word] of Object.entries(TRIAL)) it(lang + ": its name ends with the word the bookmarks layouts have, and remarks have a link", () => {
        const ftl = read("src/locale/" + lang + "/weavero.ftl"), row = /^weavero-pref-library-overview =\n    \.label = (.+)\nweavero-pref-library-overview-desc = (.+)$/m.exec(ftl)!;
        expect([row[1].endsWith(word), ftl.split("\n").find((l) => l.startsWith("weavero-pref-bm-layout = "))!.endsWith(word), /<a data-l10n-name="guide-link">[^<]+<\/a>$/.test(row[2])]).to.deep.equal([true, true, true]);
    });
    it("the link leads to the page on reports", () => expect(/weavero-pref-library-overview-desc"><html:a data-l10n-name="guide-link"[^>]* href="([^"]+)"/.exec(read("src/prefs.html"))![1]).to.equal("https://mjthoraval.github.io/Weavero/reporting"));
});

describe("from a 1.4.0 beta to 1.4.0", () => {
    // Gecko's two branches, as far as they matter here: a user value equal to the default is not kept, and prefs.js has the user's alone.
    const had = { Zotero: G.Zotero, Services: G.Services }, ROOT = "extensions.zotero.weavero.", user = new Map<string, unknown>(), def = new Map<string, unknown>();
    const start = (version: string) => {
        def.clear();
        const me = Object.defineProperties({ _version: version }, prefsTableMethods as any) as any;
        me._wvRegisterTableDefaults();
        return me;
    };
    const set = (k: string, v: unknown) => { if (def.get(k) === v) user.delete(k); else user.set(k, v); };
    before(() => {
        G.Zotero = { debug() {}, logError(e: unknown) { throw e; }, isWin: true, Prefs: { get: (k: string) => { const n = k.replace(/^weavero\./, ""); return user.has(n) ? user.get(n) : def.get(n); }, set: (k: string, v: unknown) => set(k.replace(/^weavero\./, ""), v) } };
        const put = (k: string, v: unknown) => { def.set(k, v); };
        G.Services = { prefs: { getDefaultBranch: (root: string) => { expect(root).to.equal(ROOT); return { setBoolPref: put, setIntPref: put, setStringPref: put, setCharPref: put }; }, prefHasUserValue: (k: string) => user.has(k.slice(ROOT.length)) } };
    });
    after(() => { for (const k of ["Zotero", "Services"] as const) if (had[k] === undefined) delete G[k]; else G[k] = had[k]; });
    for (const k of ["connectionsWindow", "suggestedTab", "peopleMap"]) it(k + ": switched off in the beta it stays off, never touched it is on, switched off and on again it is on", () => {
        const at = (did: boolean[]): boolean[] => {
            user.clear();
            const beta = start("1.4.0-beta.5"), was = beta._wvPref(k);
            for (const v of did) G.Zotero.Prefs.set("weavero." + k, v);
            return [was, beta._wvPref(k), start("1.4.0")._wvPref(k)];
        };
        expect([at([false]), at([]), at([false, true])]).to.deep.equal([[true, false, false], [true, true, true], [true, true, true]]);
    });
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
