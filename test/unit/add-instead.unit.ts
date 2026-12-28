// "Add the Preprint Instead" (modules/add-missing.ts _wvAmInstead) when the preprint comes at a second try (review of beta.4's data,
// D2, 2026-12-27): one of the two papers stays, and only the one Weavero saved, as it saved it, goes. In Zotero: test/published-versions.spec.js.
import { expect } from "chai";
import { wvL10nStub } from "../../src/lib/l10n";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services", "ChromeUtils"], saved: Record<string, any> = {};

describe("modules/add-missing -- the preprint instead, at a second try (D2)", function () {
    this.timeout(30000);
    let methods: any[], p: any, items: Map<number, any>, ends: Array<(job: any) => void>, logged: string[];
    const item = (id: number, o = {}): any => {
        const it: any = { id, libraryID: 1, deleted: false, saves: 0, dateModified: "2026-12-27 10:00:00", notes: [], files: [], cols: [4], tags: [], annots: [], isAttachment: () => false,
            getNotes: () => it.notes, getAttachments: () => it.files, getCollections: () => it.cols, getTags: () => it.tags, getAnnotations: () => it.annots, isFileAttachment: () => true, saveTx: async () => { it.saves++; }, ...o };
        items.set(id, it);
        return it;
    };
    /** The popup's Add of a published version, ended as `o` says. */
    const job = (o: any): any => ({ win: {}, target: { libraryID: 1, collectionID: null }, tags: [], cites: { ids: { arxiv: "2026.00001", cited: true }, hint: "as printed" }, panel: { querySelector: () => null, id: "p" },
        chain: Promise.resolve(), ran: Promise.resolve(), state: "saved", item: null, error: "", ...o });
    const fails = (j: any): void => { j.state = "failed"; j.retry = true; }, saves = (it: any) => (j: any): void => { j.state = "saved"; j.item = it; }, has = (it: any) => (j: any): void => { j.state = "duplicate"; j.item = it; };
    const left = (): number[] => Array.from(items.values()).filter((x) => !x.deleted).map((x) => x.id);

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        Object.assign(G, { PathUtils: { join: (...x: string[]) => x.join("/"), parent: (x: string) => x }, Components: {}, Services: {}, ChromeUtils: { importESModule: () => ({}) }, IOUtils: {} });
        G.Zotero = { debug: () => {}, logError: (e: Error) => { logged.push(e.message); }, Prefs: { get: () => undefined }, getMainWindows: () => [], Items: { get: (id: number) => items.get(id) || false } };
        methods = [(await import("../../src/modules/add-missing") as any).addMissingMethods, (await import("../../src/modules/add-crossref") as any).addCrossrefMethods];
        wvL10nStub((id: string) => id);
    });
    after(() => { wvL10nStub(null); for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });
    beforeEach(() => {
        items = new Map(); ends = []; logged = [];
        class P {}
        for (const m of methods) Object.defineProperties(P.prototype, m);
        p = new (P as any)();
        p._wvAmRender = () => {};
        p._wvAmRun = async (j: any) => { ends.shift()!(j); };
    });
    /** The preprint asked for instead of `j`: a first try that fails, `meanwhile`, then Try Again, which ends as `end`. */
    const twice = async (j: any, end: (j: any) => void, meanwhile: () => void = () => {}): Promise<any> => {
        ends = [fails, end];
        const next = await p._wvAmInstead(j);
        expect([next.kept, left().length], "the first try: the published version stays, said").to.deep.equal([true, items.size]);
        meanwhile();
        await p._wvAmAgain(next);
        return next;
    };

    it("the preprint is there: the published version Weavero saved goes to the trash, and the popup says nothing of it", async () => {
        const pub = item(10), pre = item(11), next = await twice(job({ item: pub }), saves(pre));
        expect([left(), pub.saves, next.kept, logged]).to.deep.equal([[11], 1, false, []]);
    });
    it("it was in the library before: the same", async () => {
        const pre = item(3), pub = item(10);
        await twice(job({ item: pub }), has(pre));
        expect(left()).to.deep.equal([3]);
    });
    it("it fails again, then is there", async () => {
        const pub = item(10), pre = item(11), next = await twice(job({ item: pub }), fails);
        expect([left(), next.kept]).to.deep.equal([[10, 11], true]);
        ends = [saves(pre)];
        await p._wvAmAgain(next);
        expect(left()).to.deep.equal([11]);
    });
    it("a published version that was in the library before is never taken away, at either try", async () => {
        const old = item(3), pre = item(11), j = job({ state: "duplicate", item: old });
        ends = [fails, saves(pre)];
        const next = await p._wvAmInstead(j);
        await p._wvAmAgain(next);
        expect([left(), old.saves, !!next.kept]).to.deep.equal([[3, 11], 0, false]);
    });
    it("the paper found is the one Weavero saved: it stays", async () => {
        const pub = item(10);
        await twice(job({ item: pub }), has(pub));
        expect(left()).to.deep.equal([10]);
        ends = [has(pub)];
        await p._wvAmInstead(job({ item: pub }));
        expect(left(), "at the first try too").to.deep.equal([10]);
    });
    const used: Array<[string, (pub: any) => void]> = [
        ["edited", (x) => { x.dateModified = "2026-12-27 10:04:00"; }],
        ["given a note", (x) => { x.notes = [71]; }],
        ["given a file", (x) => { x.files = [72]; item(72); }],
        ["put in another collection", (x) => { x.cols = [4, 9]; }],
        ["annotated in the PDF Weavero had found", (x) => { items.get(x.files[0]).annots = [73]; }],
        ["no longer readable", (x) => { x.getNotes = () => { throw new Error("not loaded"); }; }],
    ];
    for (const [what, use] of used) {
        it("the published version was " + what + " since: both stay, and the popup says so", async () => {
            const pdf = item(12), pub = item(10, { files: [12] }), pre = item(11), next = await twice(job({ item: pub, pdfItem: pdf }), saves(pre), () => use(pub));
            if (what === "no longer readable") expect(logged).to.deep.equal(["not loaded"]);
            expect([pub.deleted, pub.saves, next.kept, next.state]).to.deep.equal([false, 0, true, "saved"]);
        });
    }
    // The popup can stay open while the paper is read: what is on it when the preprint is first asked for counts too.
    const onceAsked: Array<[string, (pub: any) => void]> = [
        ["annotated", (x) => { items.get(x.files[0]).annots = [73]; }],
        ["given a note", (x) => { x.notes = [71]; }],
        ["given a file", (x) => { x.files.push(72); item(72); }],
        ["no longer readable", (x) => { x.getNotes = () => { throw new Error("not loaded"); }; }],
    ];
    for (const [what, use] of onceAsked) {
        it("the published version was " + what + " before the preprint was asked for: both stay, and the popup says so, at the first try and at a later one", async () => {
            for (const again of [false, true]) {
                items.clear();
                const pdf = item(12), pub = item(10, { files: [12] }), pre = item(11), j = job({ item: pub, pdfItem: pdf });
                use(pub);
                let next;
                if (again) next = await twice(j, saves(pre));
                else { ends = [saves(pre)]; next = await p._wvAmInstead(j); }
                expect([pub.deleted, pub.saves, next.kept, next.state], again ? "Try Again" : "the first try").to.deep.equal([false, 0, true, "saved"]);
            }
        });
    }
    it("the first try, the published version as Weavero left it: its PDF, come late or not, and a change of place or tags in the popup are no use of it", async () => {
        for (const late of [false, true]) {
            items.clear();
            const pub = item(10, late ? {} : { files: [12] }), pre = item(11), j = job({ item: pub, pdfItem: late ? null : item(12) });
            ends = [(x) => { if (late) { j.pdfItem = item(12); pub.files = [12]; } Object.assign(pub, { cols: [9], tags: [{ tag: "to read" }], dateModified: "2026-12-27 10:09:00" }); saves(pre)(x); }];
            const next = await p._wvAmInstead(j);
            expect([pub.deleted, pub.saves, pre.deleted, !!next.kept], late ? "late" : "there").to.deep.equal([true, 1, false, false]);
        }
    });
    it("the PDF Weavero was still looking for came meanwhile: that is no use of it", async () => {
        const pub = item(10), pre = item(11), j = job({ item: pub });
        await twice(j, saves(pre), () => { j.pdfItem = item(12); pub.files = [12]; });
        expect([pub.deleted, pre.deleted]).to.deep.equal([true, false]);
    });
    it("Zotero refuses to put it in the trash: both stay, said, in its error log too", async () => {
        const pub = item(10, { saveTx: async () => { pub.deleted = false; throw new Error("refused"); } }), pre = item(11), next = await twice(job({ item: pub }), saves(pre));
        expect([left(), next.kept, logged]).to.deep.equal([[10, 11], true, ["refused"]]);
    });
});
