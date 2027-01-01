// src/modules/online-lists.ts run for real in Node, over a file store in memory and an invented OpenAlex: how long a reference list got online is
// used, and which items it goes to (review of counts150, 2026-12-26, F1, M1 and M6). Invented works only.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {}, realNow = Date.now;
const files = new Map<string, string>(), DOI = "10.5555/wv-list", DAY = 86400000, LISTS = "D/weavero/cited-by/lists.jsonlz4";
const day = (ago: number): string => new Date(realNow() - ago * DAY).toISOString().slice(0, 10);
const kept = (ago: number): string => JSON.stringify({ v: 1, papers: [[DOI, day(ago), ["W1"]]], works: [["W1", "10.5555/wv-old", "1999", ["Ann Quill"], "An invented work of the old list"]] });

describe("modules/online-lists — how long a list is used, and whose it is", () => {
    let M: any, D: any, A: any, rix: any, P: any, own: Record<number, string>, asked: string[];
    const lists = async (): Promise<Map<number, any>> => M.wvOlLists(P, rix, { has: () => false }, { stop: false }, null);
    /** The window opens on a map with item 1 on it. */
    const open = async (got: Map<number, any>): Promise<void> => {
        const c = new M.WvConnLists(P, () => {});
        c.want({ whole: true, item: 9, items: [9], ids: () => [1], read: () => got.has(-1), from: () => (got.get(-1) ? got.get(-1).from : ""), away: () => false, empty: () => false }, [0]);
        for (let i = 0; i < 200 && c.busy; i++) await new Promise((r) => setTimeout(r, 5));
        expect(c.busy).to.equal(false);
    };

    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        const set = (k: string, value: unknown): void => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); };
        set("PathUtils", { join: (...a: string[]) => a.join("/"), filename: (p: string) => p.split("/").pop() });
        const under = (d: string): string[] => Array.from(files.keys()).filter((p) => p.startsWith(d + "/"));
        set("IOUtils", { exists: async (p: string) => files.has(p) || under(p).length > 0, readUTF8: async (p: string) => files.get(p), getChildren: async (d: string) => under(d), stat: async () => ({ lastModified: 7 }) });
        set("Zotero", { locale: "en-US", Prefs: { get: (k: string) => (k === "weavero.adsTrial" ? true : undefined) }, debug() {}, logError(e: unknown) { throw e; }, DataDirectory: { dir: "D" }, Items: { get: (id: number) => ({ id, isRegularItem: () => true, getAttachments: () => [] }) } });
        set("Services", new Proxy(any, { get: (_t: any, k: any) => (k === "tm" ? { dispatchToMainThread: (f: () => void) => { setTimeout(f, 0); } } : any) })); set("Components", any);
        M = await import("../../src/modules/online-lists");
        D = await import("../../src/modules/refs-online");
        A = await import("../../src/modules/ads");
        const R = await import("../../src/lib/ref-match");
        rix = R.wvRefIndexNew();
        const put = (o: any): void => R.wvRefIndexPut(rix, { lib: 1, pdf: false, itemType: "journalArticle", date: "2001", ...o } as any);
        put({ id: 1, DOI, title: "The invented paper of the list", first: "Quill" });
        put({ id: 2, title: "A chapter of the invented book", first: "Reed", url: "https://doi.org/" + DOI });
        put({ id: 3, DOI: "10.5555/wv-other", title: "Quite another invented paper", first: "Marsh", extra: "DOI: " + DOI });
    });
    after(() => { Date.now = realNow; for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
    beforeEach(() => {
        Date.now = realNow;
        files.clear();
        M.wvOlDrop();
        A.wvAdDrop();
        asked = [];
        own = { 1: DOI, 2: "", 3: "10.5555/wv-other" };
        P = {
            _wvCbEpoch: 0, _wvCbIx: { recs: new Map() }, _wvCbOaAuto: () => true, _wvOaHoldNow: () => null, _wvCbDiskOk: () => false, _wvCbOnlineDoi: (it: { id: number }) => own[it.id],
            async _wvSlSteps(g: any) { let r = g.next(); while (!r.done) r = g.next(); return r.value; },
            async _wvCbOaGet(u: string) { asked.push(u); return /referenced_works/.test(u) ? { results: [{ doi: "https://doi.org/" + DOI, referenced_works: ["https://openalex.org/W2"] }] } : { results: [{ id: "https://openalex.org/W2", doi: "https://doi.org/10.5555/wv-new", display_name: "An invented work of the new list", publication_year: 2003, authorships: [] }] }; },
        };
    });

    it("a list of today: used, nothing asked", async () => {
        files.set(LISTS, kept(0));
        const got = await lists();
        expect(got.get(-1).x[0]).to.contain("the old list");
        await open(got);
        expect(asked).to.deep.equal([]);
    });
    it("a list past its 30 days: on the map until the new one is there, asked for again once", async () => {
        files.set(LISTS, kept(40));
        const got = await lists();
        expect(got.get(-1).x[0]).to.contain("the old list");
        await open(got);
        expect(asked).to.have.length(2);
        const next = await lists();
        expect(next.get(-1).x[0]).to.contain("the new list");
        await open(next);
        expect(asked).to.have.length(2);
    });
    it("not asked again where OpenAlex is not asked by itself, and the old list stays when it does not answer", async () => {
        files.set(LISTS, kept(40));
        P._wvCbOaAuto = () => false;
        await open(await lists());
        expect(asked).to.deep.equal([]);
        P._wvCbOaAuto = () => true;
        P._wvCbOaGet = async () => { throw new Error("invented"); };
        await open(await lists());
        expect((await lists()).get(-1).x[0]).to.contain("the old list");
    });
    it("only the item whose own DOI it is: not a chapter that links to it, nor a paper that names it in Extra", async () => {
        files.set(LISTS, kept(0));
        expect(Array.from((await lists()).values(), (l) => l.item)).to.deep.equal([1]);
    });
    it("a list from Crossref grows too old while Zotero stays open", async () => {
        files.set("D/weavero/" + D.WV_RO_DIR + "/a.jsonlz4", JSON.stringify({ v: 4, doi: DOI, at: realNow(), date: day(0), refs: [{ doi: "10.5555/wv-cr", author: "Quill, A.", year: "1998", title: "An invented work that Crossref names" }] }));
        expect((await lists()).get(-1).from).to.equal("crossref");
        Date.now = () => realNow() + 40 * DAY;
        expect((await lists()).size).to.equal(0);
    });
    it("the DOI is the item's own now: typed, changed or removed while the window is open", async () => {
        const c = new M.WvConnLists(P, () => {}), R = { whole: true, item: 9, items: [9], ids: () => [2], read: () => false, from: () => "", away: () => false, empty: () => false }, said = async (): Promise<unknown> => { await null; const f = c.facts(R, 0); return [f.doi, c.kind(R, 0)]; };
        expect(await said()).to.deep.equal(["", "nodoi"]);
        own[2] = "10.5555/wv-typed";
        expect(await said()).to.deep.equal(["10.5555/wv-typed", "ask"]);
        own[2] = "10.5555/wv-changed";
        expect(await said()).to.deep.equal(["10.5555/wv-changed", "ask"]);
        own[2] = "";
        expect(await said()).to.deep.equal(["", "nodoi"]);
    });
    describe("the DOIs kept from one drawing to the next, where Zotero tells what changes", () => {
        let obs: Map<string, any>, read: number[], item: (id: number) => any, loaded: boolean, dirty: number, was: any;
        const R = { whole: true, item: 9, items: [9], ids: (i: number) => [i + 1], read: () => false, from: () => "", away: () => false, empty: () => false };
        const draw = async (c: any): Promise<string[]> => { await null; read = []; return [0, 1, 2, 0, 1, 2].map((i) => c.facts(R, i).doi).slice(0, 3); };
        const tell = async (event: string, ids: unknown[]): Promise<void> => { for (const o of obs.values()) await o.notify(event, "item", ids, {}); };
        beforeEach(() => {
            obs = new Map();
            loaded = true;
            dirty = 0;
            was = G.Zotero.Items;
            G.Zotero.Notifier = { registerObserver: (o: any, types: string[]) => { expect(types).to.include("item"); obs.set("o" + obs.size, o); return "o" + (obs.size - 1); }, unregisterObserver: (id: string) => { obs.delete(id); } };
            G.Zotero.Libraries = { get: () => ({ getDataLoaded: () => loaded }) };
            item = (id) => ({ id, libraryID: 1, isRegularItem: () => true, getAttachments: () => [], hasChanged: () => id === dirty });
            G.Zotero.Items = { get: (id: number) => item(id) };
            P._wvCbOnlineDoi = (it: { id: number }) => { read.push(it.id); return own[it.id]; };
        });
        afterEach(() => { G.Zotero.Items = was; delete G.Zotero.Notifier; delete G.Zotero.Libraries; });

        it("a change that comes in by sync, several items at once: only those are read again", async () => {
            const c = new M.WvConnLists(P, () => {});
            expect(await draw(c)).to.deep.equal([DOI, "", "10.5555/wv-other"]);
            expect(read).to.deep.equal([1, 2, 3]);
            await draw(c);
            expect(read).to.deep.equal([], "nothing changed, nothing read");
            Object.assign(own, { 2: "10.5555/wv-synced", 3: "" });
            await tell("modify", [2, 3, 77]);
            expect(await draw(c)).to.deep.equal([DOI, "10.5555/wv-synced", ""]);
            expect(read).to.deep.equal([2, 3]);
            c.stop();
            expect(obs.size).to.equal(0, "heard no longer once the window is closed");
        });
        it("a change that does not say of which items: all are read again", async () => {
            const c = new M.WvConnLists(P, () => {});
            await draw(c);
            own[1] = "10.5555/wv-changed";
            await tell("refresh", []);
            expect((await draw(c))[0]).to.equal("10.5555/wv-changed");
            expect(read).to.deep.equal([1, 2, 3]);
            c.stop();
        });
        it("not kept: what is typed and not saved yet, nor what is read while the library is still loading", async () => {
            const c = new M.WvConnLists(P, () => {});
            dirty = 2;
            own[2] = "10.5555/wv-typed";
            expect((await draw(c))[1]).to.equal("10.5555/wv-typed");
            own[2] = "";
            dirty = 0;
            expect((await draw(c))[1]).to.equal("", "the change was given up: Zotero tells nothing");
            c.stop();
            const d = new M.WvConnLists(P, () => {});
            loaded = false;
            own[1] = "";
            expect((await draw(d))[0]).to.equal("");
            loaded = true;
            own[1] = DOI;
            expect((await draw(d))[0]).to.equal(DOI);
            d.stop();
        });
    });
    it("a list from SciX: used 30 days, no longer while Zotero stays open; one from OpenAlex goes before it", async () => {
        files.set("D/weavero/cited-by/ads/lists.jsonlz4", kept(0).replace("the old list", "the SciX list"));
        expect((await lists()).get(-1).from).to.equal("ads");
        Date.now = () => realNow() + 40 * DAY;
        expect((await lists()).size).to.equal(0);
        Date.now = realNow;
        files.set(LISTS, kept(0));
        M.wvOlDrop();
        expect((await lists()).get(-1).from).to.equal("openalex");
    });
    describe("several papers in the center (review of 353, L2)", () => {
        // Around each paper of the center one paper whose list names 2,000 works: 1 request for the list, 20 for the works.
        const AROUND = ["10.5555/wv-list", "10.5555/wv-other"];
        const round = (items: number[], papers: number[]): any => ({ whole: true, item: items[0], items, ids: (i: number) => [papers[i]], read: () => false, from: () => "", away: () => false, empty: () => false });
        const many = async (u: string): Promise<unknown> => {
            asked.push(decodeURIComponent(u));
            const all = AROUND.map((d, k) => ({ doi: "https://doi.org/" + d, referenced_works: Array.from({ length: 2000 }, (_x, i) => "https://openalex.org/W" + (k + 1) + String(i).padStart(4, "0")) }));
            return /referenced_works/.test(u) ? { results: all.filter((w) => asked[asked.length - 1].includes(w.doi.slice(16))) }
                : { results: (asked[asked.length - 1].match(/W\d{5}/g) || []).map((w) => ({ id: "https://openalex.org/" + w, doi: null, display_name: "An invented work " + w, publication_year: 2003, authorships: [] })) };
        };
        const settle = async (c: any): Promise<number> => { for (let i = 0; i < 400 && c.busy; i++) await new Promise((r) => setTimeout(r, 5)); expect(c.busy).to.equal(false); return asked.length; };

        it("one more in the center brings its own 11 requests; none taken out, put first or put back brings any more", async () => {
            P._wvCbOaGet = many;
            const c = new M.WvConnLists(P, () => {});
            c.want(round([9], [1]), [0]);
            expect(await settle(c), "one paper").to.equal(11);
            c.want(round([9, 8], [1, 3]), [0, 1]);
            expect(await settle(c), "two").to.equal(22);
            expect(asked.slice(11).some((u) => u.includes("10.5555/wv-other")), "for what is around the second").to.equal(true);
            for (const items of [[8, 9], [8], [9], [9, 8]]) {
                const d = c;
                d.tried.clear();   // as if other papers came: it is the number of requests that stops it
                d.want(round(items, [1, 3]), [0, 1]);
                expect(await settle(d), items.join()).to.equal(22);
            }
        });
        it("two at once have what each would have alone", async () => {
            P._wvCbOaGet = many;
            const c = new M.WvConnLists(P, () => {});
            c.want(round([9, 8], [1, 3]), [0, 1]);
            expect(await settle(c)).to.equal(22);
        });
    });

    describe("lists got whose works are not all named yet", () => {
        const many = (from: number, n: number): string[] => Array.from({ length: n }, (_x, i) => "W" + (from + i));
        let lens: number[], moved: number, c: any;
        const D2 = "10.5555/wv-other", R = { whole: true, item: 9, items: [9], ids: (i: number) => [i === 0 ? 1 : 3], read: () => false, from: () => "", away: () => false, empty: () => false };
        const until = async (f: () => boolean, ms = 3000): Promise<void> => { for (const t = realNow(); !f() && realNow() - t < ms;) await new Promise((r) => setTimeout(r, 2)); };
        const names = (): number => asked.filter((u) => /ids\.openalex/.test(u)).length;
        beforeEach(() => {
            lens = [1050, 150];
            moved = 0;
            P._wvCbOaGet = async (u: string) => {
                asked.push(u);
                if (/referenced_works/.test(u)) return { results: [DOI, D2].map((d, k) => ({ doi: "https://doi.org/" + d, referenced_works: many(k * 100000 + 1, lens[k]).map((w) => "https://openalex.org/" + w) })) };
                return { results: decodeURIComponent(u.split("ids.openalex:")[1].split("&")[0]).split("|").map((id) => ({ id: "https://openalex.org/" + id, doi: null, display_name: "Invented work " + id, publication_year: 2003, authorships: [] })) };
            };
        });
        afterEach(() => c.stop());
        const start = async (every: number): Promise<void> => { c = new M.WvConnLists(P, () => { moved++; c.want(R, [0, 1]); }, { every }); c.want(R, [0, 1]); await until(() => !c.busy && asked.length >= 11); };

        it("11 requests at once; the rest one at a time while the window is open, and the map is told once more, at the end", async () => {
            await start(5);
            expect(asked).to.have.length(11);
            await until(() => asked.length >= 13 && moved >= 2);
            await new Promise((r) => setTimeout(r, 40));
            // 1050 + 150 = 1200 works, 100 a request: 12, and one for the two lists.
            expect(asked).to.have.length(13);
            expect(moved).to.equal(2);
            expect(Array.from((await lists()).keys()).sort()).to.deep.equal([-1, -3]);
        });
        it("30 more at most for a paper in the center, and no list is begun by them", async () => {
            lens = [3000, 3000];
            await start(0);
            await until(() => asked.length >= 41);
            await new Promise((r) => setTimeout(r, 60));
            expect(asked).to.have.length(41);
            expect(names()).to.equal(40);
        });
        it("two in the center: 30 more for each, whichever is first, and as many at once as both have", async () => {
            lens = [6000, 6000];
            let at: any = { ...R, items: [9, 8] };
            c = new M.WvConnLists(P, () => { at = { ...R, item: at.items[1], items: [at.items[1], at.items[0]] }; c.want(at, [0, 1]); }, { every: 0 });
            c.want(at, [0, 1]);
            await until(() => asked.length >= 82, 6000);
            await new Promise((r) => setTimeout(r, 60));
            // 2 x 11 at once, 2 x 30 at rest: 22 + 60 = 82.
            expect(asked).to.have.length(82);
        });
        it("another paper in the center goes on with them at once: they were not tried in vain", async () => {
            await start(1e6);
            c.want({ ...R, item: 10, items: [10] }, [0, 1]);
            await until(() => !c.busy && asked.length >= 13);
            expect(asked).to.have.length(13);
        });
        it("the next one in the center has nothing left to finish: the map is told of what was named at rest, once", async () => {
            let at: any = R, on: number[] = [0, 1];
            c = new M.WvConnLists(P, () => { moved++; c.want(at, on); }, { every: 30 });
            c.want(at, on);
            await until(() => !c.busy && asked.length >= 12);
            expect([asked.length, moved]).to.deep.equal([12, 1]);
            await new Promise((r) => setTimeout(r, 5));
            at = { ...R, item: 10, items: [10] }; on = [];
            c.spent.set(10, 11);
            c.want(at, on);
            await until(() => moved >= 2, 300);
            await new Promise((r) => setTimeout(r, 60));
            expect([asked.length, moved]).to.deep.equal([12, 2]);
        });
        it("nothing more once the window is closed, nor while OpenAlex refuses or is not to be asked by itself", async () => {
            await start(20);
            c.stop();
            await new Promise((r) => setTimeout(r, 60));
            expect(asked).to.have.length(11);
            asked = []; M.wvOlDrop();
            await start(20);
            P._wvCbOaAuto = () => false;
            await new Promise((r) => setTimeout(r, 60));
            expect(asked).to.have.length(11);
        });
        it("a failed request is not repeated", async () => {
            const get = P._wvCbOaGet;
            await start(5);
            P._wvCbOaGet = async (u: string) => { asked.push(u); throw new Error("invented"); };
            await new Promise((r) => setTimeout(r, 80));
            expect(asked).to.have.length(12);
            P._wvCbOaGet = get;
        });
    });

    describe("a PDF that was read and gave no reference", () => {
        const ATT = 5000, whole = async (k: Record<number, string[]>): Promise<any> => {
            const S = await import("../../src/modules/set-lists-made"), C = await import("../../src/lib/ref-citedby"), X = await import("../../src/lib/ref-match"), ix: any = C.wvCbIndexNew();
            for (const id of Object.keys(k).map(Number)) C.wvCbPut(ix, ATT + id, { s: "ft:1:" + id, src: "ft", p: id, l: 1, g: 1, c: [] } as any);
            const lib: any = { itemOf: (id: number) => rix.items.get(id), copiesOf: (id: number) => X.wvRefCopiesOfItem(rix, id), byDoi: (d: string) => Array.from(rix.byDOI.get(d) || []), prefLib: 1, userLib: 1 };
            const docs = new Map(Object.entries(k).map(([id, x]) => [ATT + Number(id), { x: [], k: x.map((t) => C.wvCbEntryKeys(t)) }]));
            S.wvSlDocsForget();
            return S.wvSlWholeSet(P, ix, rix, () => lib, (set, take) => S.wvSlDocs(async (att) => (docs.get(att) as any) || null, set, ix, { stop: false }, false, undefined, take), { stop: false }, null);
        };
        const LINE = "[1] A. Marsh, An invented line of a list. J. Test Mech. 12, 34 (1998). doi:10.5555/wv-line";
        it("known as such; one with references is not", async () => {
            const w = await whole({ 1: [], 3: [LINE] });
            expect(Array.from(w.none)).to.deep.equal([1]);
            expect(w.more.size).to.equal(0);
        });
        it("a list got online stands for it, never for a PDF's own", async () => {
            files.set(LISTS, kept(0));
            const w = await whole({ 1: [], 3: [LINE] });
            expect(Array.from(w.none)).to.deep.equal([]);
            expect([w.papers[w.of.get(1)].atts, w.more.get(-1).from]).to.deep.equal([[-1], "openalex"]);
            const o = await whole({ 1: [LINE], 3: [LINE] });
            expect([o.papers[o.of.get(1)].atts, o.more.size, o.none.size]).to.deep.equal([[ATT + 1], 0, 0]);
        });
        it("lists that need no file, taken in long turns: Zotero has its own between them", async () => {
            const S = await import("../../src/modules/set-lists-made"), C = await import("../../src/lib/ref-citedby");
            let turns = 0, on = true;
            const beat = (): void => { if (on) { turns++; setTimeout(beat, 0); } }, busy = (ms: number): void => { const t = realNow(); while (realNow() - t < ms); };
            setTimeout(beat, 0);
            const got = await S.wvSlDocs(async () => { throw new Error("no file is read"); }, { papers: [{ items: [1], atts: Array.from({ length: 80 }, (_x, i) => -1 - i) }] } as any, C.wvCbIndexNew(), { stop: false }, false, undefined, async () => { busy(5); return true; });
            on = false;
            expect(got!.size).to.equal(0);
            // 50 ms of work, a turn given after 8.
            expect(turns).to.be.at.least(3);
        });
        it("it is asked for after the others, of OpenAlex alone, and not by itself", async () => {
            own = { 1: DOI, 3: "10.5555/wv-other" };
            const went: string[] = [], R = { whole: true, item: 9, items: [9], ids: (i: number) => [i ? 3 : 1], read: (i: number) => i === 0, from: () => "", away: () => false, empty: (i: number) => i === 0 };
            Object.defineProperties(P, D.refsOnlineMethods);
            P._wvRefsOnlineDrop();
            Object.assign(P, { _wvRefsSecRefreshFor: () => {}, _wvRefsOnlineKeep: async () => {}, _wvRefsOnlineFetch: async (u: string) => { went.push(decodeURIComponent(u)); return { message: { "total-results": 0, items: [] } }; } });
            P._wvCbOaGet = async (u: string) => { asked.push(decodeURIComponent(u)); return { results: [] }; };
            const c = new M.WvConnLists(P, () => {});
            c.want(R, [0]);
            expect(c.busy).to.equal(false);
            c.press(R, [0, 1]);
            for (let i = 0; i < 300 && c.busy; i++) await new Promise((r) => setTimeout(r, 5));
            expect(asked).to.have.length(1);
            expect(asked[0].indexOf("wv-other")).to.be.within(1, asked[0].indexOf("wv-list"));
            expect(went).to.have.length(1);
            expect([went[0].includes("wv-other"), went[0].includes("wv-list")]).to.deep.equal([true, false]);
            expect(c.kind(R, 0)).to.equal("empty");
            c.stop();
        });
    });
    describe("a press: Crossref first, then OpenAlex for the papers Crossref has no list of", () => {
        const D2 = "10.5555/wv-other", D3 = "10.5555/wv-third", R = { whole: true, item: 9, items: [9], ids: (i: number) => [i + 1], read: () => false, from: () => "", away: () => false, empty: () => false };
        /** `refs`: OpenAlex's lists, by their length; `cr`: Crossref's, null for a paper it has without a list. `seen`: every request, in order. */
        let refs: Record<string, number>, cr: Record<string, unknown[] | null>, seen: string[], tries: number[], c: any, moved: number, told: string[], gate: (() => void) | null, refuse: (what: string, nth: number) => boolean;
        const entry = (doi: string, o: object = {}): object => ({ DOI: doi, "doi-asserted-by": "publisher", author: "Marsh", year: "1998", ...o }), many = (n: number, of = "wv-r"): object[] => Array.from({ length: n }, (_x, i) => entry("10.5555/" + of + (i + 1)));
        const until = async (f: () => boolean, ms = 3000): Promise<void> => { for (const t = realNow(); !f() && realNow() - t < ms;) await new Promise((r) => setTimeout(r, 2)); expect(f()).to.equal(true); };
        const press = async (papers: number[], round: any = R): Promise<void> => { expect(c.press(round, papers)).to.equal(true); await until(() => !c.busy); };
        const doisOf = (u: string): string[] => (/filter=doi:/.test(u) ? decodeURIComponent(u).split("filter=")[1].split("&")[0].split(/[,|]/).map((d) => d.replace(/^doi:/, "")) : []);
        beforeEach(() => {
            own = { 1: DOI, 2: D2, 3: D3, 4: "" };
            refs = { [DOI]: 1500, [D2]: 0, [D3]: 0 };
            cr = { [D2]: many(4), [D3]: null };
            seen = []; tries = []; told = []; moved = 0; gate = null; refuse = () => false;
            Object.defineProperties(P, D.refsOnlineMethods);
            P._wvRefsOnlineDrop();
            P._wvCbOaAuto = () => false;
            P._wvRefsSecRefreshFor = () => {};
            P._wvRefsIndexEnsure = async () => {};
            // What is kept goes to the files in memory, where the map reads it.
            P._wvRefsOnlineKeep = async (a: any) => { files.set("D/weavero/" + D.WV_RO_DIR + "/" + a.doi.replace(/\W/g, "_") + ".jsonlz4", JSON.stringify({ v: 4, ...a })); };
            const wait = async (): Promise<void> => { if (gate) await new Promise<void>((r) => { gate = r; }); };
            P._wvCbOaGet = async (u: string) => {
                asked.push(u);
                const lists = /referenced_works/.test(u), of = doisOf(u);
                seen.push("openalex " + (lists ? "lists " + of.length : "works"));
                await wait();
                if (lists) return { results: of.filter((d) => d in refs).map((d) => ({ doi: "https://doi.org/" + d, referenced_works: Array.from({ length: refs[d] }, (_x, i) => "https://openalex.org/W" + (i + 1)) })) };
                return { results: decodeURIComponent(u.split("ids.openalex:")[1].split("&")[0]).split("|").map((id) => ({ id: "https://openalex.org/" + id, doi: null, display_name: "Invented work " + id, publication_year: 2003, authorships: [] })) };
            };
            P._wvRefsOnlineFetch = async (u: string, _ms: number, _off: unknown, n: number) => {
                const lists = /select=DOI,reference&/.test(u), of = doisOf(u), what = "crossref " + (lists ? "lists" : "names");
                seen.push(what + " " + of.length);
                tries.push(n);
                await wait();
                if (refuse(what, seen.filter((s) => s.startsWith(what)).length)) throw Object.assign(new Error("HTTP 429"), { status: 429 });
                const items = lists ? of.filter((d) => d in cr).map((d) => ({ DOI: d.toUpperCase(), ...(cr[d] ? { reference: cr[d] } : {}) })) : of.map((d) => ({ DOI: d, title: ["An invented work " + d.slice(8)], author: [{ family: "Marsh", given: "Ada" }] }));
                return { message: { "total-results": items.length, items } };
            };
            c = new M.WvConnLists(P, () => { moved++; }, { told: () => { if (c.job) told.push(c.job.at + " " + c.job.sent + "/" + c.job.all); } });
        });
        afterEach(() => c.stop());
        /** `n` more papers, their items from 101 on. */
        const papers = (n: number, f: (d: string, k: number) => void): number[] => Array.from({ length: n }, (_x, k) => { const d = "10.5555/wv-p" + (k + 1); own[101 + k] = d; f(d, k); return 100 + k; });

        it("past the 11 requests; the map is told once; one with no DOI is left alone, and nothing is asked twice", async () => {
            expect(c.press(R, [0, 1, 2, 3])).to.equal(true);
            expect(c.press(R, [0])).to.equal(false);
            await until(() => !c.busy);
            // 1500 / 100 = 15 requests for the works.
            expect(seen).to.deep.equal(["crossref lists 3", "crossref names 4", "openalex lists 2", ...Array.from({ length: 15 }, () => "openalex works")]);
            expect(c.last).to.deep.equal({ item: 9, got: { openalex: 1, crossref: 1, ads: 0 }, end: "" });
            expect(moved).to.equal(1);
            expect(told[0]).to.match(/^crossref 0\//);
            expect(told[told.length - 1]).to.equal("openalex 18/18");
            expect([c.kind(R, 2), c.kind(R, 3)]).to.deep.equal(["nowhere", "nodoi"]);
            expect(c.press(R, [2, 3])).to.equal(false);
        });
        it("a list at Crossref only", async () => {
            own[2] = ""; own[3] = D2;   // the libraries' item with that DOI
            await press([2]);
            expect(seen).to.deep.equal(["crossref lists 1", "crossref names 4"]);
            expect(c.last).to.deep.equal({ item: 9, got: { openalex: 0, crossref: 1, ads: 0 }, end: "" });
            const l = (await lists()).get(-3);
            expect([l.from, l.x.length]).to.deep.equal(["crossref", 4]);
        });
        it("a list at OpenAlex only, with OpenAlex's name", async () => {
            refs[DOI] = 3;
            await press([0]);
            expect(seen).to.deep.equal(["crossref lists 1", "openalex lists 1", "openalex works"]);
            expect(c.last).to.deep.equal({ item: 9, got: { openalex: 1, crossref: 0, ads: 0 }, end: "" });
            expect((await lists()).get(-1).from).to.equal("openalex");
        });
        it("a list at both: Crossref's, with its name, and OpenAlex is not asked", async () => {
            cr[DOI] = many(4);
            await press([0]);
            expect(seen).to.deep.equal(["crossref lists 1", "crossref names 4"]);
            const l = (await lists()).get(-1);
            expect([l.from, l.x.length]).to.deep.equal(["crossref", 4]);
            expect(l.x[0]).to.equal("Marsh, A. (1998). An invented work wv-r1. doi:10.5555/wv-r1");
        });
        it("a list at none: both asked once, and it is said", async () => {
            await press([2]);
            expect(seen).to.deep.equal(["crossref lists 1", "openalex lists 1"]);
            expect(c.last).to.deep.equal({ item: 9, got: { openalex: 0, crossref: 0, ads: 0 }, end: "" });
            expect(c.kind(R, 2)).to.equal("nowhere");
        });
        it("a hundred papers: 100 DOIs in a request at most, none for one reference, each asked in one try", async () => {
            // 24 references each, a third of them cited by all: 100 x 16 + 8 = 1608 works.
            await press(papers(100, (d, k) => { cr[d] = [...many(8), ...many(16, "wv-own" + k + "-")]; }));
            expect(seen).to.deep.equal(["crossref lists 100", ...Array.from({ length: 16 }, () => "crossref names 100"), "crossref names 8"]);
            expect(c.last.got.crossref).to.equal(100);
            expect(new Set(tries)).to.deep.equal(new Set([1]));
        });
        it("Crossref refuses in the middle: not asked again, the rest goes to OpenAlex, and the press ends with its count", async () => {
            refuse = (what, nth) => what === "crossref lists" && nth === 2;
            await press(papers(250, (d) => { cr[d] = many(4); refs[d] = 2; }));
            expect(seen).to.deep.equal(["crossref lists 100", "crossref names 4", "crossref lists 100", "openalex lists 100", "openalex lists 50", "openalex works"]);
            expect(c.last).to.deep.equal({ item: 9, got: { openalex: 150, crossref: 100, ads: 0 }, end: "" });
        });
        it("refused when the names were asked: OpenAlex's lists; Crossref's own, without the names, where OpenAlex has none; what nobody could say is said", async () => {
            cr[DOI] = many(4);
            refs[DOI] = 2;
            refuse = (what) => what === "crossref names";
            await press([0, 1]);
            expect(seen).to.deep.equal(["crossref lists 2", "crossref names 4", "openalex lists 2", "openalex works"]);
            expect(c.last).to.deep.equal({ item: 9, got: { openalex: 1, crossref: 1, ads: 0 }, end: "" });
            const kept = JSON.parse(files.get("D/weavero/" + D.WV_RO_DIR + "/" + D2.replace(/\W/g, "_") + ".jsonlz4")!);
            expect([kept.refs.length, kept.short]).to.deep.equal([4, true]);
        });
        it("refused, and OpenAlex has no list either: a service did not answer, and it can be asked for again", async () => {
            refuse = () => true;
            await press([1, 2]);
            expect(seen).to.deep.equal(["crossref lists 2", "openalex lists 2"]);
            expect(c.last.end).to.equal("failed");
            expect(c.kind(R, 1)).to.equal("none");
            refuse = () => false;
            await press([1]);
            expect(c.last.got.crossref).to.equal(1);
        });
        it("a list already kept is never replaced by a shorter one, neither Crossref's nor a new one of OpenAlex's", async () => {
            files.set(LISTS, JSON.stringify({ v: 1, papers: [[DOI, day(40), ["W1", "W2", "W3", "W4", "W5", "W6"]]], works: [["W1", "", "1999", ["Ann Quill"], "An invented work of the old list"]] }));
            cr[DOI] = many(4);
            refs[DOI] = 3;
            await press([0]);
            expect(seen).to.deep.equal(["crossref lists 1", "openalex lists 1", "openalex works"]);
            const l = (await lists()).get(-1);
            expect([l.from, l.x.length]).to.deep.equal(["openalex", 6]);
            expect(c.last.got).to.deep.equal({ openalex: 1, crossref: 0, ads: 0 });
        });
        it("a list begun at OpenAlex is gone on with there; one Crossref was found to have none of is not asked of it again", async () => {
            files.set(LISTS, JSON.stringify({ v: 1, papers: [[DOI, day(1), ["W1", "W2"]]], works: [["W1", "", "1999", ["Ann Quill"], "An invented work of the old list"]] }));
            await lists();
            cr[DOI] = many(9);
            await press([0]);
            expect(seen).to.deep.equal(["openalex works"]);
        });
        it("a reference without a DOI is matched by its words, as those of OpenAlex are; one that only resembles is not", async () => {
            cr[D2] = [{ author: "Quill", year: "2001", "article-title": "The invented paper of the list" }, { author: "Quill", year: "2001", "article-title": "The invented paper of the lists, part two" }, { author: "Marsh", year: "2001", "article-title": "The invented paper of the list" }];
            own[2] = ""; own[3] = D2;
            await press([2]);
            const l = (await lists()).get(-3);
            expect([l.from, l.x.length]).to.deep.equal(["crossref", 3]);
            expect(l.c).to.deep.equal([[0, 1]]);
        });
        it("Stop: no request after it, what came is kept, and the rest can be asked for again", async () => {
            cr = {};
            gate = () => {};
            c.press(R, [0, 1, 2]);
            for (const n of [1, 2]) { await until(() => seen.length === n); const go = gate; gate = () => {}; go!(); }
            await until(() => seen.length === 3);
            c.job.stop = true;
            const go = gate; gate = null; go!();
            await until(() => !c.busy);
            expect([seen, c.last.end, moved]).to.deep.equal([["crossref lists 3", "openalex lists 3", "openalex works"], "stop", 1]);
            expect(c.facts(R, 0).openalex).to.deep.equal({ refs: 1500, left: 1400 });
            await press([0]);
            expect(seen).to.have.length(3 + 14);
        });
        it("Stop while Crossref is asked: OpenAlex is not asked at all", async () => {
            gate = () => {};
            c.press(R, [0, 1]);
            await until(() => seen.length === 1);
            c.job.stop = true;
            const go = gate; gate = null; go!();
            await until(() => !c.busy);
            expect([seen, c.last.end, c.last.got.crossref]).to.deep.equal([["crossref lists 2"], "stop", 0]);
        });
        it("OpenAlex's day used up: said, and Crossref was asked all the same", async () => {
            P._wvOaHoldNow = () => ({});
            await press([0, 1]);
            expect([seen, c.last.end, c.last.got.crossref]).to.deep.equal([["crossref lists 2", "crossref names 4"], "hold", 1]);
        });
    });
});
