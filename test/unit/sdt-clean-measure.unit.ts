// Remove Built Data's measure (sdt-build.ts _wvSbCleanMeasure), run for real in
// Node over an in-memory folder tree: Settings' line names "the Cited by index"
// only when the Cited by folder has files -- it named it for any folder store with
// files, the document layer's too (outlines computed, Cited by never run; code
// review 2026-12-02, citedby-11).
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
/** path -> size (files); folders are the paths' parents. */
const files = new Map<string, number>();
const saved: Record<string, any> = {};
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"];
let sdtBuildMethods: any;

function isDir(p: string): boolean {
    for (const f of files.keys()) if (f.startsWith(p + "/")) return true;
    return false;
}

function mk(): any {
    class P {}
    Object.defineProperties(P.prototype, sdtBuildMethods);
    const p: any = new (P as any)();
    G.Zotero.Weavero = { plugin: p };
    return p;
}

describe("modules/sdt-build -- Settings names the Cited by index only when it has files (citedby-11)", function () {
    this.timeout(5000);

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/"), parent: (p: string) => p.replace(/\/[^/]*$/, ""), filename: (p: string) => p.replace(/^.*\//, "") };
        G.IOUtils = {
            getChildren: async (d: string) => {
                if (!isDir(d)) throw new Error("nf");
                const kids = new Set<string>();
                for (const f of files.keys()) if (f.startsWith(d + "/")) kids.add(d + "/" + f.slice(d.length + 1).split("/")[0]);
                return Array.from(kids);
            },
            stat: async (p: string) => {
                if (files.has(p)) return { type: "regular", size: files.get(p) };
                if (isDir(p)) return { type: "directory", size: 0 };
                throw new Error("nf");
            },
        };
        G.Zotero = {
            DataDirectory: { dir: "D" }, debug: () => {},
            DB: { queryAsync: async () => {} },
            Attachments: { LINK_MODE_LINKED_URL: 3, getStorageDirectoryByLibraryAndKey: () => ({ path: "S/x" }) },
            Prefs: { get: () => "" },
        };
        G.Components = {}; G.Services = {};
        ({ sdtBuildMethods } = await import("../../src/modules/sdt-build"));
    });

    after(() => {
        for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; }
    });

    beforeEach(() => files.clear());

    it("outlines computed, Cited by never run: the built data counted, no Cited by index", async () => {
        files.set("D/weavero/doc-layer/0a/1234.json", 5000);
        const m = await mk()._wvSbCleanMeasure(true);
        expect(m.bytes).to.equal(5000);
        expect(m.index, "no file under cited-by/").to.equal(false);
    });

    it("Cited by files there: the Cited by index named", async () => {
        files.set("D/weavero/doc-layer/0a/1234.json", 5000);
        files.set("D/weavero/cited-by/shard-00.json", 700);
        const m = await mk()._wvSbCleanMeasure(true);
        expect(m.bytes).to.equal(5700);
        expect(m.index).to.equal(true);
    });

    // A file store's unreadable copies lie beside it, not in a folder that goes whole (2026-12-26).
    it("the unreadable copies of sdt-build.json are counted with it, the user's are not", async () => {
        files.clear();
        files.set("D/weavero/sdt-build.json", 10);
        files.set("D/weavero/sdt-build.json.corrupt-1790000000000", 200);
        files.set("D/weavero/bookmarks.json.corrupt-1790000000000", 4000);
        const m = await mk()._wvSbCleanMeasure(true);
        expect([m.storeFiles, m.storeBytes]).to.deep.equal([2, 210]);
    });
});
