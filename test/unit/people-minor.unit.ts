// Researchers, the module's own steps without a Zotero (review349, 2026-12-26): a Build begun while another one is
// stopping (G5), what is written of a researcher removed meanwhile (G6), a number between brackets that is no year (G7),
// an identifier refused in its field (G8), "Not My Paper" for a paper counted by hand before OpenAlex listed it (G12).
import { expect } from "chai";
import { wvL10nStub } from "../../src/lib/l10n";
import { wvPpNewRecord, WvPpRecord } from "../../src/lib/people-record";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services", "ChromeUtils"];
const saved: Record<string, any> = {};
let people: any, citing: any;
const turns = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

describe("modules/people -- a Build, a removal, a value refused (review349)", function () {
    this.timeout(30000);
    let p: any, written: string[], rec: WvPpRecord;

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/"), parent: (x: string) => x.slice(0, x.lastIndexOf("/")) }; G.Components = {}; G.Services = {}; G.ChromeUtils = { importESModule: () => ({}) };
        G.IOUtils = {};
        G.Zotero = { debug: () => {}, logError: () => {}, Prefs: { get: () => undefined }, DataDirectory: { dir: "/data" }, getMainWindows: () => [] };
        ({ peopleMethods: people } = await import("../../src/modules/people") as any);
        ({ citingMethods: citing } = await import("../../src/modules/citing") as any);
        wvL10nStub((id: string) => id);
    });

    after(() => { wvL10nStub(null); for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });

    beforeEach(() => {
        written = [];
        class P {}
        Object.defineProperties(P.prototype, people); Object.defineProperties(P.prototype, citing);
        p = new (P as any)();
        rec = wvPpNewRecord("p1", "Thoranel", "Mette-Jane");
        p._wvPeopleDB = { people: [rec] };
        p._wvPeopleLoad = async () => {}; p._wvPeopleRenderAll = () => {}; p._wvPeopleTabRender = () => {}; p._wvPeopleSave = async () => true;
        p._wvPeopleCachePath = (id: string) => "/data/" + id;
        G.IOUtils = new Proxy({}, { get: (_t, k) => async (...a: unknown[]) => { if (/^write/.test(String(k))) written.push(String(a[0])); return k === "exists" ? false : undefined; } });
        G.Zotero.Weavero = { plugin: p };
    });

    it("Stop, then Build again at once: the second Build's people are looked up, after the request under way", async () => {
        const asked: string[] = [];
        let end: () => void = () => {};
        p._wvPeopleRefresh = async (id: string) => { asked.push(id); if (id === "a") await new Promise<void>((r) => { end = r; }); return { errors: [] }; };
        p._wvPeopleBuildRun(["a", "b"]);
        await turns();
        p._wvPeopleBuildStop();
        p._wvPeopleBuildRun(["c"]);
        await turns();
        expect(asked, "one at a time").to.deep.equal(["a"]);
        end();
        await turns();
        expect(asked, "b was stopped, c was not").to.deep.equal(["a", "c"]);
        expect([p._wvPpBuild.running, p._wvPpBuild.done, p._wvPpBuild.total]).to.deep.equal([false, 1, 1]);
    });

    it("a Build asked again while one runs joins it", async () => {
        const ends: Array<() => void> = [];
        p._wvPeopleRefresh = () => new Promise((r) => { ends.push(() => r({ errors: [] })); });
        p._wvPeopleBuildRun(["a", "b"]);
        await turns();
        p._wvPeopleBuildRun(["b", "c"]);
        expect([p._wvPpBuild.queue, p._wvPpBuild.total]).to.deep.equal([["b", "c"], 3]);
        p._wvPeopleBuildStop(); ends[0]();
        await turns();
    });

    it("the cache of a researcher removed meanwhile is not written again; one who is there keeps theirs", async () => {
        await p._wvPeopleCacheWrite("p1", { v: 1 });
        expect(written.some((x) => x.includes("/data/p1")), "fixture: the write is seen").to.equal(true);
        written.length = 0;
        p._wvPeopleDB.people = [];
        await p._wvPeopleCacheWrite("p1", { v: 1, works: [] });
        expect(written).to.deep.equal([]);
        expect(p._wvPpCacheMem.has("p1") || p._wvPpCacheHeld.has("p1"), "nor held for a later write").to.equal(false);
    });

    it("a laboratory's number between brackets stays in the name; years go to the years", async () => {
        const typed = async (text: string) => { rec.lines = []; await p._wvPeopleFactEdit({}, "p1", "institution", text, null); const l = rec.lines[0]; return [l.value, l.years || ""]; };
        for (const t of ["LadHyX (UMR 7646)", "Fen Institute (CNRS 5509)", "Fen Institute (UMR 2014)", "Fen Institute (ANR-19-CE30-0001)", "Fen Institute (Fen)"]) expect(await typed(t), t).to.deep.equal([t, ""]);
        for (const y of ["2010-2014", "2010–2014", "since 2019", "2019 – now", "Depuis 2019", "2019年至今", "2019-", "09/2012 - 08/2015", "CDD 2012-2014", "1998"]) expect(await typed("Fen Institute (" + y + ")"), y).to.deep.equal(["Fen Institute", y]);
    });

    it("an identifier that is none keeps its field open, with what was typed and why; Done stays too", async () => {
        const style = { localName: "style", textContent: "", setAttribute: () => {} }, tabs: any[] = [];
        const field: any = { value: "" };
        const win: any = { document: { getElementById: () => style, querySelector: () => field }, Zotero_Tabs: { _tabs: tabs, selectedID: "t", add: (o: any) => { tabs.push({ id: "t", type: o.type }); return { id: "t" }; }, select: () => {} } };
        for (const k of ["_wvPeopleOn", "_wvPeoplePrefShow", "_wvPeoplePrefFilters", "_wvPeopleWireNotifier", "_wvPeopleWireSelect", "_wvPeopleTabsPersistSoon", "_wvPeoplePlacesSweep", "_wvPeoplePaneOff", "_wvPeopleCardEdit", "_wvPeopleRootOf"]) p[k] = () => (k === "_wvPeopleOn" ? true : null);
        p._wvPeopleTabOpen(win, { personID: "p1", select: false });
        const v = p._wvPeopleViewOf(win);
        expect(!!v, "fixture: a view").to.equal(true);
        v.editing = { fact: "orcid", value: null };
        await p._wvPeopleFactEdit(win, "p1", "orcid", "0000-0002-1825-009", null);
        expect(v.editing && v.editing.text).to.equal("0000-0002-1825-009");
        expect(v.editing.err).to.equal("weavero-people-id-bad");
        expect(rec.lines).to.deep.equal([]);
        v.pageEdit = true; field.value = "0000-0002-1825-009";
        expect(await p._wvPeoplePageEdit(win, false, "done"), "Done").to.equal(false);
        expect([v.pageEdit, !!v.editing]).to.deep.equal([true, true]);
        await p._wvPeopleFactEdit(win, "p1", "orcid", "0000-0002-1825-0097", null);
        expect([v.editing, rec.lines.map((l) => l.value)]).to.deep.equal([null, ["0000-0002-1825-0097"]]);
        v.editing = { fact: "position", value: null };
        await p._wvPeopleFactEdit(win, "p1", "position", "", null);
        expect(v.editing, "nothing typed: the field closes").to.equal(null);
    });

    it("Not My Paper for a paper counted by hand before OpenAlex listed it", async () => {
        const item = { id: 7, libraryID: 1, key: "WVITEM01" }, w = { id: "W1", oaType: "article", title: "A drop", doi: "10.1/x" };
        rec.own = { add: ["item:1/WVITEM01", "item:1/WVITEM02"], drop: [] };
        p._wvCitingSelf = () => rec; p._wvCitingWorks = async () => [w]; p._wvCitingAfterPass = async () => {};
        p._wvPeopleWorksInLib = async (ws: any[]) => new Map(ws.map((x) => [x.id, [7]]));
        G.Zotero.Items = { getLibraryAndKeyFromID: (id: number) => (id === 7 ? { libraryID: 1, key: "WVITEM01" } : false) };
        await p._wvCitingItemMenuCommand(item, false);
        expect(rec.own).to.deep.equal({ add: ["item:1/WVITEM02"], drop: ["W1"] });
        await p._wvCitingItemMenuCommand(item, true);
        expect(rec.own).to.deep.equal({ add: ["item:1/WVITEM02"], drop: [] });
    });
});
