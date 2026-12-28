// lib/store.ts `guard`: a file another hand changed since Weavero last read or wrote it (a copy put back while Zotero
// runs, a data folder shared between two computers) is copied aside before a save goes over it. Until 2026-12-27 the
// save replaced it without a copy or a word.
import { expect } from "chai";
import { wvStoreRead, wvStoreRemove, wvStoreWrite, WV_REPLACED_BYTES, WV_REPLACED_KEEP } from "../../src/lib/store";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;

describe("lib/store: a file changed from outside", () => {
    const saved: Record<string, any> = {};
    const files = new Map<string, string>();
    /** Each file's date: any write gives it a new one. */
    const dates = new Map<string, number>();
    const put = (p: string, s: string) => { files.set(p, s); dates.set(p, ++clock); };
    let clock = 0, blocked = 0, unreadable = "";
    let path = "", n = 0, copyFails = false, locked = false, digests = 0;
    /** Run once, by the next write, when it is done. */
    let wrote: (() => void) | null = null;
    /** Run once by the next write, which is then refused. */
    let refused: (() => void) | null = null;
    const once = (f: (() => void) | null) => { if (f) f(); return null; };
    const copies = () => [...files.keys()].filter((p) => p.startsWith(path + ".replaced-"));
    const read = () => wvStoreRead(path, { guard: true });
    const write = (doc: unknown) => wvStoreWrite(path, doc, { report: true });
    before(() => {
        for (const k of ["IOUtils", "PathUtils", "Zotero", "Components"]) saved[k] = G[k];
        G.Components = { utils: { isDeadWrapper: () => false } };
        G.PathUtils = { parent: (p: string) => p.replace(/\/[^/]*$/, ""), filename: (p: string) => p.replace(/^.*\//, "") };
        G.Zotero = { debug() {}, logError() {}, File: { getContentsAsync: async (p: string) => files.get(p) } };
        G.IOUtils = {
            exists: async (p: string) => files.has(p),
            makeDirectory: async () => {},
            readUTF8: async (p: string) => files.get(p),
            writeUTF8: async (p: string, s: string) => { if (refused) { const f = refused; refused = null; f(); throw new Error("refused"); } put(p, s); wrote = once(wrote); return s.length; },
            copy: async (a: string, b: string, o?: any) => { if (copyFails || (o?.noOverwrite && files.has(b))) throw new Error("refused"); put(b, files.get(a) as string); },
            getChildren: async () => [...files.keys()],
            stat: async (p: string) => { if (locked || !files.has(p)) throw new Error("not readable"); return { size: (files.get(p) as string).length, lastModified: dates.get(p) }; },
            profileBeforeChange: { addBlocker() { blocked++; }, removeBlocker() { blocked--; } },
            move: async (a: string, b: string, o?: any) => { if (o?.noOverwrite && files.has(b)) throw new Error("refused"); put(b, files.get(a) as string); files.delete(a); },
            remove: async (p: string) => { files.delete(p); },
            computeHexDigest: async (p: string) => {
                digests++;
                if (locked || !files.has(p)) throw new Error("not readable");
                if (p === unreadable) throw new Error("not readable");
                return "digest of " + files.get(p);
            },
        };
    });
    after(() => { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });
    beforeEach(() => { files.clear(); dates.clear(); blocked = 0; path = "/d/" + (++n) + ".json"; copyFails = locked = false; digests = 0; wrote = refused = null; unreadable = ""; });

    it("changed since the read, or since the last write: copied aside, once, and the save goes on", async () => {
        put(path, "{\"a\":1}");
        await read();
        await write({ a: 2 });
        expect(copies(), "its own file: no copy").to.have.length(0);
        put(path, "{\"theirs\":1}");
        expect((await write({ a: 3 })).ok).to.equal(true);
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"theirs\":1}"]);
        expect(JSON.parse(files.get(path) as string)).to.deep.equal({ a: 3 });
        await write({ a: 4 });
        expect(copies()).to.have.length(1);
    });
    it("a file that came where there was none is one too; one that went is no loss", async () => {
        expect((await read()).status).to.equal("missing");
        put(path, "{\"theirs\":1}");
        await write({ a: 1 });
        expect(copies()).to.have.length(1);
        files.delete(path);
        await write({ a: 2 });
        expect(copies()).to.have.length(1);
        expect(files.has(path)).to.equal(true);
    });
    it("the copy refused: nothing is written, the save says it failed, and the next one tries again", async () => {
        put(path, "{}");
        await read();
        put(path, "{\"theirs\":1}");
        copyFails = true;
        expect((await write({ a: 1 })).ok).to.equal(false);
        expect(files.get(path)).to.equal("{\"theirs\":1}");
        expect(blocked, "a quit is not held any more").to.equal(0);
        copyFails = false;
        expect((await write({ a: 1 })).ok).to.equal(true);
        expect(copies()).to.have.length(1);
    }).timeout(10000);
    it("a file that is there and cannot be read is not written over", async () => {
        put(path, "{}");
        await read();
        locked = true;
        expect((await write({ a: 1 })).ok).to.equal(false);
        expect(files.get(path)).to.equal("{}");
    }).timeout(10000);
    it("moved aside as corrupt, or removed by Weavero: the next save has nothing to keep", async () => {
        put(path, "{ cut");
        expect((await read()).status).to.equal("parse-error");
        await write({ a: 1 });
        expect(copies()).to.have.length(0);
        await wvStoreRemove(path);
        await write({ a: 2 });
        expect(copies()).to.have.length(0);
    });
    it("a write of Weavero's that comes from elsewhere (Reset Settings) is still its own", async () => {
        put(path, "{}");
        await read();
        await wvStoreWrite(path, { reset: 1 });
        await write({ a: 1 });
        expect(copies()).to.have.length(0);
    });
    it("the same content under another date is no change; an unchanged date and size is not read again", async () => {
        put(path, "{}");
        await read();
        const n0 = digests;
        put(path, "{}");
        await write({ a: 1 });
        expect(copies()).to.have.length(0);
        expect(digests - n0, "looked into once before the write, once after it").to.equal(2);
        await write({ a: 2 });
        expect(digests - n0, "only after the write").to.equal(3);
    });
    it("two computers answering each other: a content is kept once, and the copies are at most " + WV_REPLACED_KEEP + ", the first and the last among them", async () => {
        const now = Date.now;
        let t = 1800000000000;
        Date.now = () => t;
        try {
            put(path, "{}");
            await read();
            for (let i = 0; i < 100; i++) {
                t += i === 50 ? 3600000 : 1000;   // an hour's rest in the middle
                put(path, JSON.stringify({ theirs: i }));
                await write({ mine: i });
                put(path, JSON.stringify({ theirs: i }));
                await write({ mine: i, again: true });
            }
        }
        finally { Date.now = now; }
        const kept = copies().map((p) => JSON.parse(files.get(p) as string).theirs);
        expect(kept).to.have.length(WV_REPLACED_KEEP);
        expect(new Set(kept).size).to.equal(WV_REPLACED_KEEP);
        expect(kept).to.include.members([0, 50, 99]);
    });
    for (const [mb, stay] of [[60, [0, 5, 9]], [150, [0, 9]], [900, [0, 9]]] as [number, number[]][])
        it("copies of " + mb + " MB: at most " + WV_REPLACED_BYTES / 1024 / 1024 + " MB in all, the first and the last whatever they take", async () => {
            const now = Date.now, real = G.IOUtils.stat;
            let t = 1800000000000;
            Date.now = () => t;
            G.IOUtils.stat = async (p: string) => { const st = await real(p); return p.includes(".replaced-") ? { ...st, size: mb * 1024 * 1024 } : st; };
            try {
                put(path, "{}");
                await read();
                for (let i = 0; i < 10; i++) {
                    t += i === 5 ? 3600000 : 1000;   // an hour's rest in the middle
                    put(path, JSON.stringify({ theirs: i }));
                    expect((await write({ mine: i })).ok).to.equal(true);
                }
            }
            finally { Date.now = now; G.IOUtils.stat = real; }
            expect(copies().map((p) => JSON.parse(files.get(p) as string).theirs)).to.deep.equal(stay);
        });
    it("a copy whose size cannot be read counts as one of no size, and the others are thinned", async () => {
        const now = Date.now, real = G.IOUtils.stat;
        let t = 1800000000000, first = "";
        Date.now = () => (t += 1000);
        G.IOUtils.stat = async (p: string) => { if (p === first) throw new Error("not readable"); return real(p); };
        try {
            put(path, "{}");
            await read();
            for (let i = 0; i < WV_REPLACED_KEEP + 5; i++) {
                put(path, JSON.stringify({ theirs: i }));
                expect((await write({ mine: i })).ok).to.equal(true);
                first = copies()[0];
            }
        }
        finally { Date.now = now; G.IOUtils.stat = real; }
        expect(copies()).to.have.length(WV_REPLACED_KEEP);
    });
    // A second reader's random runs, 2026-12-27.
    for (const [mb, n] of [[0, WV_REPLACED_KEEP], [90, 2]] as [number, number][])
        it("the copy just made stays, whatever the clocks say: " + n + " copies there, the last one dated ahead" + (mb ? ", " + mb + " MB each" : ""), async () => {
            const now = Date.now, real = G.IOUtils.stat;
            let t = 1800000000000;
            Date.now = () => t;
            if (mb) G.IOUtils.stat = async (p: string) => { const st = await real(p); return p.includes(".replaced-") ? { ...st, size: mb * 1024 * 1024 } : st; };
            try {
                for (let i = 0; i < n; i++) put(path + ".replaced-" + (i === n - 1 ? t + 3600000 : t - (n - i) * 1000 + 1900), "{\"before\":" + i + "}");
                put(path, "{}");
                await read();
                for (const theirs of [1, 2, 3]) {
                    t += 10;   // soonest after the one before it
                    put(path, JSON.stringify({ theirs }));
                    expect((await write({ mine: theirs })).ok).to.equal(true);
                    expect(copies().map((p) => files.get(p)), "their content is kept").to.include(JSON.stringify({ theirs }));
                    expect(copies(), "within the limits").to.have.length(n === 2 ? 2 : n);
                    expect(copies().map((p) => files.get(p)), "the first one too").to.include("{\"before\":0}");
                }
            }
            finally { Date.now = now; G.IOUtils.stat = real; }
        });
    it("a copy that cannot be removed does not keep the others from being thinned", async () => {
        const now = Date.now, real = G.IOUtils.remove;
        let t = 1800000000000, stuck = "";
        Date.now = () => t;
        G.IOUtils.remove = async (p: string) => { if (p === stuck) throw new Error("refused"); return real(p); };
        try {
            put(path, "{}");
            await read();
            for (let i = 0; i < 3 * WV_REPLACED_KEEP; i++) {
                t += i === 1 ? 10 : 1000;   // the second one, made soonest after the first, would go
                put(path, JSON.stringify({ theirs: i }));
                expect((await write({ mine: i })).ok).to.equal(true);
                if (i === 1) stuck = copies()[1];
            }
        }
        finally { Date.now = now; G.IOUtils.remove = real; }
        expect(copies()).to.have.length(WV_REPLACED_KEEP);
        expect(copies()).to.include(stuck);
    });
    it("a copy cut short by a full disk is not left behind", async () => {
        put(path, "{}");
        await read();
        put(path, "{\"theirs\":1}");
        const real = G.IOUtils.copy;
        G.IOUtils.copy = async (a: string, b: string) => { put(b, (files.get(a) as string).slice(0, 4)); throw new Error("no room"); };
        try { expect((await write({ a: 1 })).ok).to.equal(false); } finally { G.IOUtils.copy = real; }
        expect(files.get(path)).to.equal("{\"theirs\":1}");
        expect(copies()).to.have.length(0);
        expect((await write({ a: 1 })).ok).to.equal(true);
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"theirs\":1}"]);
    }).timeout(10000);
    it("the same, and what was cut short cannot be removed: never taken for a copy, one at most, and the next copy goes over it", async () => {
        put(path, "{}");
        await read();
        put(path, "{\"theirs\":1}");
        const real = { copy: G.IOUtils.copy, remove: G.IOUtils.remove };
        G.IOUtils.copy = async (a: string, b: string) => { put(b, (files.get(a) as string).slice(0, 4)); throw new Error("no room"); };
        G.IOUtils.remove = async () => { throw new Error("refused"); };
        try { for (const a of [1, 2]) expect((await write({ a })).ok).to.equal(false); } finally { Object.assign(G.IOUtils, real); }
        expect(copies()).to.have.length(1);
        expect(copies()[0]).to.match(/\.replaced-part-[0-9a-z]+$/);
        expect((await write({ a: 3 })).ok).to.equal(true);
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"theirs\":1}"]);
        expect(copies()[0]).to.match(/\.replaced-\d{13}$/);
    }).timeout(10000);
    it("two Weaveros without a common queue, one copying while the other does: each writes its own part", async () => {
        const parts = new Set<string>(), real = G.IOUtils.copy;
        G.IOUtils.copy = async (a: string, b: string, o: unknown) => { parts.add(b); return real(a, b, o); };
        try {
            for (const k of [5, 6]) {
                const w = await another(k);
                put(path, "{}");
                await w.wvStoreRead(path, { guard: true });
                put(path, JSON.stringify({ theirs: k }));
                expect((await w.wvStoreWrite(path, { a: k }, { report: true })).ok).to.equal(true);
            }
        }
        finally { G.IOUtils.copy = real; }
        expect(parts.size).to.equal(2);
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"theirs\":5}", "{\"theirs\":6}"]);
    }).timeout(10000);
    it("a part that a crash left goes when it is older than a day; a younger one, by either of its dates, stays", async () => {
        const now = Date.now, real = G.IOUtils.stat, day = 24 * 3600 * 1000, t = 1800000000000;
        const part = (own: string) => path + ".replaced-part-" + own;
        const parts: Record<string, { lastModified: number; creationTime?: number }> = {
            [part("old")]: { lastModified: t - day - 1 },
            [part("oldboth")]: { lastModified: t - 9 * day, creationTime: t - 2 * day },
            [part("young")]: { lastModified: t - day + 1000 },
            [part("oldfilecopiednow")]: { lastModified: t - 9 * day, creationTime: t - 1000 },
        };
        const other = "/d/other.json.replaced-part-old";
        Date.now = () => t;
        G.IOUtils.stat = async (p: string) => { const st = await real(p); return parts[p] ? { ...st, ...parts[p] } : p === other ? { ...st, lastModified: 1 } : st; };
        try {
            for (const p of [...Object.keys(parts), other]) put(p, "{");
            put(path, "{}");
            await read();
            put(path, "{\"theirs\":1}");
            expect((await write({ a: 1 })).ok).to.equal(true);
        }
        finally { Date.now = now; G.IOUtils.stat = real; }
        expect(Object.keys(parts).filter((p) => files.has(p))).to.deep.equal([part("young"), part("oldfilecopiednow")]);
        expect(files.has(other), "another store's").to.equal(true);
        expect(files.get(path + ".replaced-" + t)).to.equal("{\"theirs\":1}");
    });
    it("another program's copy that takes the name first is not removed", async () => {
        const now = Date.now, real = G.IOUtils.copy;
        Date.now = () => 1800000000000;
        let first = true;
        G.IOUtils.copy = async (a: string, b: string, o: unknown) => { if (first) { first = false; put(path + ".replaced-1800000000000", "{\"another\":\"copy\"}"); } return real(a, b, o); };
        try {
            put(path, "{}");
            await read();
            put(path, "{\"theirs\":1}");
            expect((await write({ a: 1 })).ok).to.equal(true);
        }
        finally { Date.now = now; G.IOUtils.copy = real; }
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"another\":\"copy\"}", "{\"theirs\":1}"]);
    }).timeout(10000);
    it("a copy with the last date of 13 figures: the next ones are copies too", async () => {
        put(path + ".replaced-9999999999999", "{\"before\":0}");
        put(path, "{}");
        await read();
        for (const theirs of [1, 2, 3]) {
            put(path, JSON.stringify({ theirs }));   // of one size
            expect((await write({ mine: theirs })).ok).to.equal(true);
        }
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"before\":0}", "{\"theirs\":1}", "{\"theirs\":2}", "{\"theirs\":3}"]);
    }).timeout(10000);
    it("read again after a change, the first answer kept (two that ask at once): the change is copied by the next save", async () => {
        put(path, "{}");
        await read();
        put(path, "{\"theirs\":1}");
        expect((await read()).doc).to.deep.equal({ theirs: 1 });
        await write({ from: "the first answer" });
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"theirs\":1}"]);
        // One that came where the first saw none.
        path = "/d/" + (++n) + ".json";
        await read();
        put(path, "{\"theirs\":2}");
        await read();
        await write({ from: "the first answer" });
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"theirs\":2}"]);
    });
    it("read twice, one after the other or at once, the file as it was: no copy", async () => {
        put(path, "{}");
        await Promise.all([read(), read(), read()]);
        await read();
        await write({ a: 1 });
        await Promise.all([read(), write({ a: 2 }), read()]);
        await write({ a: 3 });
        expect(copies()).to.have.length(0);
    });
    it("changed again while it is copied: that change is copied too, before the save", async () => {
        put(path, "{}");
        await read();
        put(path, "{\"theirs\":\"one\"}");
        const real = G.IOUtils.copy;
        let again = true;
        G.IOUtils.copy = async (a: string, b: string, o: unknown) => { await real(a, b, o); if (again) { again = false; put(path, "{\"theirs\":\"two\"}"); } };
        try { expect((await write({ a: 1 })).ok).to.equal(true); } finally { G.IOUtils.copy = real; }
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"theirs\":\"one\"}", "{\"theirs\":\"two\"}"]);
        expect(JSON.parse(files.get(path) as string)).to.deep.equal({ a: 1 });
    }).timeout(10000);
    // Weavero reloaded: each instance has a bundle, so a memory of the files, of its own.
    const another = async (n: number): Promise<typeof import("../../src/lib/store")> => import("../../src/lib/store" + ".ts?instance=" + n);
    it("a backup restored at a start, before the first read: Weavero's own, nothing is copied", async () => {
        const old = await another(5), next = await another(6);
        put(path, "{}");
        await old.wvStoreRead(path, { guard: true });
        await old.wvStoreWrite(path, { last: "before the restore" }, { report: true });
        put(path, "{\"back\":1}");
        expect((await next.wvStoreRead(path, { guard: true })).doc).to.deep.equal({ back: 1 });
        expect((await next.wvStoreWrite(path, { back: 2 }, { report: true })).ok).to.equal(true);
        expect(copies()).to.have.length(0);
    });
    it("Weavero reloaded while the last write of the instance before is under way: that write is waited for, and nothing is copied", async () => {
        const old = await another(1), next = await another(2);
        expect(next.wvStoreRead, "fixture: two instances").to.not.equal(old.wvStoreRead);
        put(path, "{}");
        await old.wvStoreRead(path, { guard: true });
        const last = old.wvStoreWrite(path, { old: "last" }, { report: true });
        const got = await next.wvStoreRead(path, { guard: true });
        expect(got.doc).to.deep.equal({ old: "last" });
        expect((await last).ok).to.equal(true);
        expect((await next.wvStoreWrite(path, { next: 1 }, { report: true })).ok).to.equal(true);
        expect(JSON.parse(files.get(path) as string)).to.deep.equal({ next: 1 });
        expect(copies()).to.have.length(0);
    });
    it("the same, the queue of the instance before lost: its write lands after the next one has read. One copy too many at most, both saves are there", async () => {
        const old = await another(3), next = await another(4);
        put(path, "{}");
        await old.wvStoreRead(path, { guard: true });
        const real = G.IOUtils.writeUTF8;
        let land = () => {};
        const held = new Promise<void>((r) => { land = r; });
        G.IOUtils.writeUTF8 = async (p: string, s: string) => { if (s.includes("last")) await held; return real(p, s); };
        try {
            const last = old.wvStoreWrite(path, { old: "last" }, { report: true });
            await new Promise((r) => setTimeout(r, 20));
            delete G.Zotero._wvStoreChains;   // as a table whose instance Zotero destroyed (wvStoreChainsIf)
            await next.wvStoreRead(path, { guard: true });
            land();
            expect((await last).ok).to.equal(true);
            for (const n of [1, 2, 3]) expect((await next.wvStoreWrite(path, { next: n }, { report: true })).ok).to.equal(true);
        }
        finally { G.IOUtils.writeUTF8 = real; }
        expect(JSON.parse(files.get(path) as string)).to.deep.equal({ next: 3 });
        expect(copies().map((p) => JSON.parse(files.get(p) as string))).to.deep.equal([{ old: "last" }]);
    });
    it("changed while Weavero takes note of its own write, just before or in the middle: a change all the same", async () => {
        put(path, "{}");
        await read();
        wrote = () => put(path, "{\"theirs\":\"one\"}");
        await write({ a: 1 });
        await write({ a: 2 });
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"theirs\":\"one\"}"]);
        // The file is changed after the date was taken, before its content is read.
        const real = G.IOUtils.stat;
        let looks = 0;
        G.IOUtils.stat = async (p: string) => { const st = await real(p); if (p === path && ++looks === 2) put(path, "{\"theirs\":\"two\"}"); return st; };
        try { await write({ a: 3 }); } finally { G.IOUtils.stat = real; }
        await write({ a: 4 });
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"theirs\":\"one\"}", "{\"theirs\":\"two\"}"]);
    }).timeout(10000);
    it("the write refused because another program is replacing the file: what that one put there is copied before the next attempt", async () => {
        put(path, "{}");
        await read();
        refused = () => put(path, "{\"theirs\":\"put while Weavero waited\"}");
        expect((await write({ a: 1 })).ok).to.equal(true);
        expect(copies().map((p) => files.get(p))).to.deep.equal(["{\"theirs\":\"put while Weavero waited\"}"]);
        expect(JSON.parse(files.get(path) as string)).to.deep.equal({ a: 1 });
        await write({ a: 2 });
        expect(copies()).to.have.length(1);
    });
    it("the write refused, the file as it was: no copy", async () => {
        put(path, "{}");
        await read();
        refused = () => {};
        expect((await write({ a: 1 })).ok).to.equal(true);
        expect(copies()).to.have.length(0);
    });
    it("no look, no copy: a save gives up after the waits of its own attempts, not of each part's", async () => {
        const waits: number[] = [], real = G.setTimeout;
        put(path, "{}");
        await read();
        put(path, "{\"theirs\":1}");
        copyFails = true;
        G.setTimeout = (f: () => void, ms?: number) => { if (ms) waits.push(ms); return real(f, 0); };
        try { expect((await write({ a: 1 })).ok).to.equal(false); } finally { G.setTimeout = real; }
        expect(waits).to.deep.equal([100, 300, 1000]);
    });
    it("Weavero's own file not to be looked at once, right after its write: one copy too many at most, and the next save makes none", async () => {
        put(path, "{}");
        await read();
        wrote = () => { locked = true; };
        const real = G.IOUtils.exists;
        G.IOUtils.exists = async (p: string) => { locked = false; return real(p); };   // refused once: the next look works
        try { expect((await write({ a: 1 })).ok, "written all the same").to.equal(true); } finally { G.IOUtils.exists = real; }
        await write({ a: 2 });
        expect(copies()).to.have.length(1);
        await write({ a: 3 });
        await write({ a: 4 });
        expect(copies()).to.have.length(1);
    });
    it("an earlier copy that cannot be read holds no save back", async () => {
        put(path, "{}");
        await read();
        put(path, "{\"theirs\":1}");
        await write({ a: 1 });
        unreadable = copies()[0];
        put(path, "{\"theirs\":2}");
        expect((await write({ a: 2 })).ok).to.equal(true);
        expect(copies()).to.have.length(2);
    }).timeout(10000);
    it("of the earlier copies, only those of the same size are read", async () => {
        const now = Date.now;
        let t = 1800000000000;
        Date.now = () => ++t;   // two copies of one millisecond would have one name, and the second a second try
        try {
            put(path, "{}");
            await read();
            for (const theirs of [1, 22, 333]) { put(path, JSON.stringify({ theirs })); await write({ a: theirs }); }
            const n0 = digests;
            put(path, "{\"theirs\":44}");
            await write({ a: 4 });
            expect(copies()).to.have.length(4);
            expect(digests - n0, "the file before the write, the one copy of its size, the file after it").to.equal(3);
        }
        finally { Date.now = now; }
    });
    it("a store without the guard is neither looked at nor copied", async () => {
        put(path, "{}");
        await wvStoreRead(path);
        put(path, "{\"theirs\":1}");
        await wvStoreWrite(path, { a: 1 });
        expect([copies().length, digests]).to.deep.equal([0, 0]);
    });
});
