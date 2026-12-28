// lib/store-aside.ts: the unreadable files lib/store.ts set aside (`<file>.corrupt-<time>`) of the caches
// Weavero builds again go away; every other store's stay, whatever their age. Found on 2026-12-26: 95 of
// them under cited-by/, 23.6 MB of zero bytes, after a computer stopped in the middle of its writes.
import { expect } from "chai";
import { wvAsideOf, wvAsideSweep, WV_ASIDE_KEEP_MS } from "../../src/lib/store-aside";
import { WV_BK_REBUILT, wvBkClassify, wvBkRebuilt } from "../../src/lib/backup";

const NOW = Date.UTC(2026, 11, 26, 12), DAY = 86400000;
const OLD = NOW - 8 * DAY, YOUNG = NOW - 6 * DAY;
const W = "/d/weavero";

describe("lib/backup: the caches whose set-aside copies may go", () => {
    it("each one is a cache of the table", () => {
        for (const s of WV_BK_REBUILT) expect(wvBkClassify(s.endsWith(".json") ? s : s + "/x.json"), s).to.equal("cache");
    });

    it("their files, at any depth", () => {
        for (const rel of ["cited-by/idx-3.json", "cited-by/entries/99/AB.jsonlz4", "cited-by/online/x.jsonlz4", "people-cache/p1.jsonlz4", "doc-layer/u/A/ABCD.jsonlz4",
            "refs-online/published.jsonlz4", "suggested/similar.jsonlz4", "sdt-build.json"]) expect(wvBkRebuilt(rel), rel).to.equal(true);
    });

    it("never the user's own stores, the windows' state, the feeds, nor a store nobody listed", () => {
        for (const rel of ["bookmarks.json", "outlines.json", "tab-sessions.json", "tab-groups.json", "people.json", "colstore.json", "windows.json", "suggested.json", "citing/p1.json",
            "feeds/settings.json", "feeds/scores.json", "aft-subset.json", "tomorrow.json", "tomorrow/x.json", "cited-by", "x/cited-by/a.json", "backups/2026/data/cited-by/a.json"]) expect(wvBkRebuilt(rel), rel).to.equal(false);
    });
});

describe("lib/store-aside: a set-aside copy's name", () => {
    it("the file it was, and when", () => {
        expect(wvAsideOf("idx-3.json.corrupt-" + OLD)).to.deep.equal({ name: "idx-3.json", at: OLD });
        expect(wvAsideOf("AB.jsonlz4.corrupt-" + OLD)).to.deep.equal({ name: "AB.jsonlz4", at: OLD });
    });
    it("no other name", () => {
        for (const n of ["idx-3.json", "idx-3.json.bak", "idx-3.json.corrupt-", "idx-3.json.corrupt-12", "idx-3.json.corrupt-" + OLD + ".zip", ".corrupt-" + OLD]) expect(wvAsideOf(n), n).to.equal(null);
    });
});

describe("lib/store-aside: the copies that go", () => {
    const G = globalThis as unknown as Record<string, unknown>;
    const NAMES = ["IOUtils", "PathUtils", "Zotero"];
    const was: Record<string, unknown> = {};
    const files = new Map<string, string>();
    let removed: string[] = [], refuse = "", logged = 0;
    const LZ = "mozLz40\0";
    const isDir = (p: string) => [...files.keys()].some((f) => f.startsWith(p + "/"));

    before(() => {
        for (const k of NAMES) was[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/"), filename: (p: string) => p.slice(p.lastIndexOf("/") + 1), parent: (p: string) => p.slice(0, p.lastIndexOf("/")) };
        G.IOUtils = {
            exists: async (p: string) => files.has(p) || isDir(p),
            getChildren: async (d: string) => {
                if (!isDir(d)) throw new Error("NotFoundError");
                return [...new Set([...files.keys()].filter((f) => f.startsWith(d + "/")).map((f) => d + "/" + f.slice(d.length + 1).split("/")[0]))];
            },
            stat: async (p: string) => { if (isDir(p)) return { type: "directory" }; if (files.has(p)) return { type: "regular" }; throw new Error("NotFoundError"); },
            read: async (p: string, o?: { maxBytes?: number }) => new TextEncoder().encode((files.get(p) as string).slice(0, o && o.maxBytes)),
            readUTF8: async (p: string) => { const t = files.get(p) as string; if (!t.startsWith(LZ)) throw new Error("NotReadableError"); return t.slice(LZ.length); },
            remove: async (p: string) => { if (p === refuse) throw new Error("NotAllowedError"); files.delete(p); removed.push(p); },
        };
        G.Zotero = { DataDirectory: { dir: "/d" }, debug() {}, logError() { logged++; }, File: { getContentsAsync: async (p: string) => files.get(p) } };
    });
    after(() => { for (const k of NAMES) { if (was[k] === undefined) delete G[k]; else G[k] = was[k]; } });
    beforeEach(() => { files.clear(); removed = []; refuse = ""; logged = 0; });

    const put = (rel: string, text: string) => { files.set(W + "/" + rel, text); return W + "/" + rel; };
    const sweep = (quiet: () => boolean = () => true) => wvAsideSweep({ now: NOW, quiet, pause: async () => {} });

    it("older than 7 days, its file written well again: gone, JSON and compressed", async () => {
        expect(WV_ASIDE_KEEP_MS).to.equal(7 * DAY);
        put("cited-by/idx-3.json", "{}"); put("cited-by/entries/9/A.jsonlz4", LZ + "{}"); put("sdt-build.json", "{}");
        const gone = [put("cited-by/idx-3.json.corrupt-" + OLD, "\0\0"), put("cited-by/idx-3.json.corrupt-" + (OLD - DAY), ""), put("cited-by/entries/9/A.jsonlz4.corrupt-" + OLD, "\0"), put("sdt-build.json.corrupt-" + OLD, "\0")];
        const r = await sweep();
        expect(removed).to.have.members(gone);
        expect(r).to.deep.equal({ removed: 4, failed: 0, ended: true });
        expect([...files.keys()], "the files themselves stay").to.have.members([W + "/cited-by/idx-3.json", W + "/cited-by/entries/9/A.jsonlz4", W + "/sdt-build.json"]);
    });

    it("7 days or less, or a time to come (a clock put back): kept", async () => {
        put("cited-by/a.json", "{}");
        for (const at of [YOUNG, NOW - 7 * DAY, NOW + DAY]) put("cited-by/a.json.corrupt-" + at, "\0");
        await sweep();
        expect(removed).to.deep.equal([]);
    });

    it("its file not there, or not whole: kept", async () => {
        put("cited-by/gone.json.corrupt-" + OLD, "\0");
        put("cited-by/zeros.json", "\0\0\0"); put("cited-by/zeros.json.corrupt-" + OLD, "\0");
        put("cited-by/cut.json", "{\"a\": [1,"); put("cited-by/cut.json.corrupt-" + OLD, "\0");
        put("people-cache/z.jsonlz4", "\0\0\0"); put("people-cache/z.jsonlz4.corrupt-" + OLD, "\0");
        const n = files.size;
        await sweep();
        expect(removed).to.deep.equal([]);
        expect(files.size, "and nothing set aside by the look").to.equal(n);
    });

    it("the user's own data, whatever the age: never", async () => {
        for (const f of ["bookmarks.json", "outlines.json", "tab-sessions.json", "people.json", "colstore.json", "feeds/settings.json", "feeds/scores.json", "citing/p1.json", "tomorrow.json"]) {
            put(f, "{}"); put(f + ".corrupt-" + (NOW - 3000 * DAY), "{ \"theirs\": ");
        }
        const n = files.size;
        expect(await sweep()).to.deep.equal({ removed: 0, failed: 0, ended: true });
        expect(files.size).to.equal(n);
    });

    it("one at a time, and only while it is quiet: the rest at the next pass", async () => {
        put("cited-by/a.json", "{}");
        for (let i = 0; i < 5; i++) put("cited-by/a.json.corrupt-" + (OLD - i), "\0");
        const r = await sweep(() => removed.length < 2);
        expect(r).to.deep.equal({ removed: 2, failed: 0, ended: false });
        expect(await sweep()).to.deep.equal({ removed: 3, failed: 0, ended: true });
    });

    it("not quiet at the start: nothing is even listed", async () => {
        put("cited-by/a.json", "{}"); put("cited-by/a.json.corrupt-" + OLD, "\0");
        expect(await sweep(() => false)).to.deep.equal({ removed: 0, failed: 0, ended: false });
        expect(removed).to.deep.equal([]);
    });

    it("one that is refused is logged, and the others go", async function () {
        this.timeout(10000);
        put("cited-by/a.json", "{}");
        refuse = put("cited-by/a.json.corrupt-" + OLD, "\0");
        put("cited-by/a.json.corrupt-" + (OLD - 1), "\0");
        expect(await sweep()).to.deep.equal({ removed: 1, failed: 1, ended: true });
        expect(logged).to.equal(1);
    });
});
