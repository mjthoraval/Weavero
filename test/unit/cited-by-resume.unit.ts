// The Cited by pass across sessions, run for real in Node: the module's own
// _wvCbLoad / _wvCbPass / _wvCbFlush over an in-memory file store (IOUtils,
// PathUtils and the few Zotero calls the pass makes, stubbed), a "quit" being
// what destroy() does -- the instance marked destroyed, its dirty shards and
// filters flushed. Built on the review verifier's harness (code review
// 2026-12-02, citedby-2 = upgrade-2).
//
// citedby-2: a first pass cut by a quit wrote no signatures (sigs.json only at
// a pass's end); the next start had nothing to compare the library with, saw
// no change, and the PDFs read before the quit (their records current) never
// met the items added meanwhile -- 80 of 100 citing PDFs found, still 80 the
// session after, until the weekly full match.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const files = new Map<string, string>();
const mtimes = new Map<string, number>();
/** A write the OS refuses (the safety-5 test sets it). */
let refuse: (p: string) => boolean = () => false;
/** A crash in the middle of a flush (fix 2's test): once armed, the index files of
 *  the FIRST kind written (shards or filters) still land, and from the first write
 *  of another kind on, no index file reaches the disk any more -- Zotero died
 *  there. The entries files (written per PDF, before its record) still land. */
let crash: { first?: string; dead?: boolean } | null = null;
const idxKind = (p: string): string => /\/filter-\d+\.json$/.test(p) ? "filter" : /\/shard-\d+\.json$/.test(p) ? "shard" : p.endsWith("/sigs.json") ? "sigs" : "";
function crashDrops(p: string): boolean {
    const k = idxKind(p);
    if (!crash || !k) return false;
    if (!crash.dead) {
        if (!crash.first) crash.first = k;
        if (k !== crash.first) crash.dead = true;
    }
    return !!crash.dead;
}
const DIR = "D/weavero/cited-by";
const N = 100;
const saved: Record<string, any> = {};
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"];

let citedByMethods: any, wvRefIndexNew: any, wvRefIndexPut: any, wvCbCiters: any, wvStoreSettled: any, CB: any;
const cands: any[] = [];

const REFS = "\nReferences\n"
    + "[1] Worthington A. M. 1908 A study of splashes on deep liquid pools. Longmans 1, 1-20.\n"
    + "[2] Harlow F. H. 1967 The splash of a liquid drop numerically computed. J. Appl. Phys. 38, 3866-3880.\n"
    + "[3] Rein M. 1993 Phenomena of liquid drop impact on solid surfaces. Fluid Dyn. Res. 12, 61-93.\n";

/** One Zotero session: a plugin instance over the library (item 1 always,
 *  item 2 when `withNew`), its store loaded, one start pass; quit after
 *  `stopAfter` records marked for writing (0: the pass runs to its end). A PDF
 *  read marks two (_wvCbDirty, then _wvCbFilterSet), a record matched again
 *  from its entries one. */
/** A plugin instance carrying the module's methods, over library index `rix`,
 *  the rest of the plugin stubbed; the live plugin from now on. No pacing
 *  (`_wvCbPace` a no-op) unless `paced`. */
function mkPlugin(rix: any, paced?: boolean): any {
    class P {}
    Object.defineProperties(P.prototype, citedByMethods);
    const p: any = new (P as any)();
    Object.assign(p, {
        _wvRefsOn: () => true, _wvPref: () => true, _wvWireTag: () => "t", _wvRefsLinkedUrlMode: () => 3,
        _wvRefsIndexEnsure: async () => { p._wvRefsIx = rix; return rix; }, _wvRefsIx: rix, _wvRefsLibRecheck() {},
        _wvCbCandidates: async () => cands, _wvCbSdtUsable: () => null, _wvCbSecRefreshAll() {},
        _wvCbSchedule() {}, _wvCbScheduleTargeted() {},
        // No reference of these papers has an item the user chose (modules/ref-choices.ts).
        _wvRcOf: () => null, _wvRcSigOf: () => "",
    });
    if (!paced) p._wvCbPace = async () => {};
    G.Zotero.Weavero = { plugin: p };
    return p;
}

/** What a pass leaves to write at its end, written: its closing flush, then the
 *  signatures (_wvCbFlushSigs `after`), whose write starts a few tasks after it. */
async function passWritten(p: any): Promise<void> {
    for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
    await p._wvCbFlushing;
    for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
    await wvStoreSettled(DIR);
}

async function session(withNew: boolean, stopAfter: number, prep?: (p: any) => void, onMark?: (p: any, marks: number) => void) {
    const rix: any = wvRefIndexNew();
    wvRefIndexPut(rix, { id: 1, lib: 1, title: "The splash of a liquid drop numerically computed", date: "1967", first: "Harlow" });
    if (withNew) wvRefIndexPut(rix, { id: 2, lib: 1, title: "Phenomena of liquid drop impact on solid surfaces", date: "1993", first: "Rein" });
    const p = mkPlugin(rix);
    if (prep) prep(p);
    const put = p._wvCbDirty.bind(p);
    let marks = 0;
    p._wvCbDirty = (a: number) => {
        put(a);
        ++marks;
        if (onMark) onMark(p, marks);
        if (stopAfter && marks === stopAfter) { p._wvDestroyed = true; p._wvCbFlush(); }
    };
    await p._wvCbLoad();
    await p._wvCbPass("start");
    await passWritten(p);
    const ix = p._wvCbIx;
    const st = p._wvCbStatsObj();
    return { records: ix.recs.size, read: st.read.ft, rematched: st.rematched, citersOfOld: wvCbCiters(ix, 1).length, citersOfNew: wvCbCiters(ix, 2).length,
        gen: ix.gen, fullAt: p._wvCbFullAt || 0, marks, p };
}

function sigsDoc(): any {
    return JSON.parse(files.get(DIR + "/sigs.json")!);
}

describe("modules/cited-by in Node -- passes across sessions, pacing, library changes (code review 2026-12-02)", function () {
    this.timeout(60000);

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/"), parent: (p: string) => p.replace(/\/[^/]*$/, "") };
        G.IOUtils = {
            exists: async (p: string) => files.has(p), makeDirectory: async () => {},
            // A full-text cache's stamp is its size and time (_wvCbStamp): the
            // fixture's caches, set directly, have a fixed time, so their stamps stay
            // until their text changes. (A write of the index is judged by the
            // store's own outcome, `report: true`, no longer by a stat after it.)
            stat: async (p: string) => { if (!files.has(p)) throw new Error("nf"); return { size: files.get(p)!.length, lastModified: mtimes.get(p) || 1 }; },
            readUTF8: async (p: string) => { if (!files.has(p)) throw new Error("nf"); return files.get(p)!; },
            writeUTF8: async (p: string, s: string) => { if (refuse(p)) throw new Error("refused"); if (crashDrops(p)) return; files.set(p, s); mtimes.set(p, Date.now()); },
            read: async () => new Uint8Array(1), remove: async (p: string) => { files.delete(p); },
            getChildren: async () => [], move: async () => {}, copy: async () => {},
        };
        G.Zotero = {
            DataDirectory: { dir: "D" }, debug: () => {}, File: { getContentsAsync: async (p: string) => files.get(p) },
            getMainWindow: () => null, getMainWindows: () => [], Items: { get: () => false }, Libraries: { userLibraryID: 1 },
            Notifier: { registerObserver: () => "x", unregisterObserver() {} },
            Attachments: { getStorageDirectoryByLibraryAndKey: (_l: number, k: string) => ({ path: "S/" + k }) },
            Prefs: { get: () => true, registerObserver: () => "y" },
        };
        G.Components = {}; G.Services = {};
        ({ citedByMethods } = await import("../../src/modules/cited-by"));
        ({ wvRefIndexNew, wvRefIndexPut } = await import("../../src/lib/ref-match"));
        CB = await import("../../src/lib/ref-citedby");
        ({ wvCbCiters } = CB);
        ({ wvStoreSettled } = await import("../../src/lib/store"));
        for (let i = 0; i < N; i++) {
            const key = "K" + i;
            cands.push({ id: 1000 + i, parent: 2000 + i, lib: 1, key, linkMode: 0, path: "storage:a.pdf", storageHash: "" });
        }
    });

    after(() => {
        for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; }
    });

    beforeEach(() => {
        files.clear();
        mtimes.clear();
        refuse = () => false;
        crash = null;
        for (const c of cands) files.set("S/" + c.key + "/.zotero-ft-cache", "Body text of the paper. ".repeat(50) + REFS);
    });

    // Every test ends with its writes done. The tests share one in-memory store, and
    // the PDFs of the sessions (1000-1099) share filter files with the 64 PDFs of the
    // citedby-5 test (1025 sits in att 1's): a flush still running when its test ended
    // wrote 1025's OLD filter over that test's, and "the same PDFs" missed exactly
    // 1025 (CI 48229366335, Ubuntu beta 1/3, 2026-12-09; the switched-off test's
    // last pass never waited for its closing flush).
    afterEach(async function () {
        await wvStoreSettled(DIR);
        const before = new Map(files);
        for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 5));
        await wvStoreSettled(DIR);
        const changed = [...new Set([...before.keys(), ...files.keys()])].filter((k) => before.get(k) !== files.get(k)).sort();
        expect(changed, "no write lands after the test ended (" + (this.currentTest ? this.currentTest.title : "?") + ")").to.deep.equal([]);
    });

    it("an item added after a first pass cut at 20 of 100 PDFs is found in all 100", async () => {
        const s1 = await session(false, 40);
        expect(s1.records, "session 1: the records kept at the quit").to.equal(20);
        const s2 = await session(true, 0);
        expect(s2.records).to.equal(N);
        expect(s2.citersOfOld).to.equal(N);
        expect(s2.citersOfNew, "session 2: every PDF cites the item added meanwhile").to.equal(N);
        const s3 = await session(true, 0);
        expect(s3.citersOfNew, "session 3").to.equal(N);
        expect(s3.read + s3.rematched, "session 3: nothing left to do").to.equal(0);
    });

    it("records left without signatures (an older build's cut pass) are matched again", async () => {
        await session(false, 40);
        // What a cut first pass left before the fix: records, no sigs.json.
        files.delete(DIR + "/sigs.json");
        const s2 = await session(true, 0);
        expect(s2.citersOfNew).to.equal(N);
        expect(s2.rematched, "the 20 records matched again from their entries").to.equal(20);
        const s3 = await session(true, 0);
        expect(s3.read + s3.rematched, "session 3: nothing left to do").to.equal(0);
    });

    // citedby-3: each start raised the generation again, so sessions shorter than the
    // weekly full match re-matched the same 30 PDFs and never finished it (the
    // verifier's harness, part B: generation 2, 3, 4, 5, 6).
    it("a weekly full match cut by quits goes on where it stopped, in one generation, and ends", async () => {
        const s0 = await session(false, 0);
        expect(s0.records).to.equal(N);
        const d = sigsDoc(); d.full = Date.now() - 8 * 86400000; files.set(DIR + "/sigs.json", JSON.stringify(d));
        const gens: number[] = [], done: number[] = [];
        for (let i = 0; i < 4; i++) {
            const s = await session(false, 30);
            gens.push(s.gen); done.push(s.rematched);
        }
        expect(gens, "one generation, carried across the quits").to.deep.equal([s0.gen + 1, s0.gen + 1, s0.gen + 1, s0.gen + 1]);
        expect(done, "30 a session, the last 10 to the end").to.deep.equal([30, 30, 30, 10]);
        const back = sigsDoc();
        expect(back.full, "the full match's time saved at its end").to.be.above(Date.now() - 60000);
        expect(back.fg || 0, "no full match under way").to.equal(0);
        const s5 = await session(false, 30);
        expect(s5.rematched + s5.read, "the next start: nothing to do").to.equal(0);
        expect(s5.gen).to.equal(s0.gen + 1);
    });

    it("an item added while a full match is under way reaches the PDFs an earlier session matched in it", async () => {
        await session(false, 0);
        const d = sigsDoc(); d.full = Date.now() - 8 * 86400000; files.set(DIR + "/sigs.json", JSON.stringify(d));
        await session(false, 30);
        const s2 = await session(true, 0);
        expect(s2.rematched, "the 70 left by the full match, then the 30 of the earlier session for the change").to.equal(N);
        expect(s2.citersOfNew).to.equal(N);
    });

    it("a first pass run to its end, then an item added: found in every PDF by the library-change path", async () => {
        const s1 = await session(false, 0);
        expect(s1.records).to.equal(N);
        expect(s1.citersOfNew).to.equal(0);
        const s2 = await session(true, 0);
        expect(s2.citersOfNew).to.equal(N);
        expect(s2.read, "no PDF read again").to.equal(0);
    });

    // citedby-4: a slice is timed with Date.now(), which goes on through a sleep, and the
    // pause after it was three times the slice with no bound (the verifier's harness,
    // part C: an 8-h slice, a 24-h pause).
    describe("the pause after a slice, the user at the computer (citedby-4)", () => {
        /** The longest timer _wvCbPace asks for after a slice of `sliceMs`. */
        async function pauseAfter(sliceMs: number, tune?: Record<string, number>): Promise<{ asked: number; st: any }> {
            const p = mkPlugin(wvRefIndexNew(), true);
            p._wvCbIdleMs = () => 2000;
            if (tune) p._wvCbTuneO = tune;
            p._wvCbSliceAt = Date.now() - sliceMs;
            const real = G.setTimeout;
            let asked = 0;
            G.setTimeout = (f: () => void, ms: number) => { asked = Math.max(asked, ms); return real(f, 1); };
            try { await p._wvCbPace(false); }
            finally { G.setTimeout = real; }
            return { asked, st: p._wvCbStatsObj() };
        }

        it("a slice that spans an 8-h sleep sets no long pause, and stays out of the stats", async () => {
            const r = await pauseAfter(8 * 3600000);
            expect(r.asked, "the gentle pause, not 3 x 8 h").to.equal(24);
            expect(r.st.maxSliceMs, "no 8-h slice in the stats").to.equal(0);
            expect(r.st.spans).to.equal(1);
        });

        it("a real long slice still sets three times its length", async () => {
            const r = await pauseAfter(2000);
            expect(r.asked).to.be.within(6000, 6100);
        });

        it("a clock set back is not 'within the slice': the pass still pauses", async () => {
            const r = await pauseAfter(-3600000);
            expect(r.asked).to.equal(24);
        });

        it("no pause is longer than 10 minutes", async () => {
            const r = await pauseAfter(10, { gentleMs: 24 * 3600000 });
            expect(r.asked).to.equal(10 * 60000);
        });
    });

    // citedby-5: every filter is tested against all the changed items' keys, and the
    // pass paced every 64 filters: 500 / 2,000 / 5,000 changed items made steps of
    // 125-130 / 382-423 / 589-593 ms (the verifier's targets.ts, the real lib functions).
    describe("the PDFs a big library change concerns, in short steps (citedby-5)", () => {
        const syl = ["ka", "ro", "mi", "tel", "bar", "non", "fli", "sur", "dro", "pex", "lin", "qua", "ver", "tos", "hem", "gra"];
        const w = (n: number) => { let s = "", x = n; for (let i = 0; i < 4; i++) { s += syl[x & 15]; x >>= 4; } return s; };
        let seed = 12345;
        const rnd = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed % n; };
        const title = () => { const s: string[] = []; for (let i = 0; i < 10; i++) s.push(w(rnd(8000))); return s.join(" "); };

        it("5,000 changed items against 64 PDFs' filters: no step longer than a slice, and the same PDFs as testing them all at once", async function () {
            this.timeout(120000);
            seed = 12345;
            const rix: any = wvRefIndexNew();
            const ids: number[] = [];
            for (let i = 0; i < 5000; i++) {
                const id = 50000 + i;
                wvRefIndexPut(rix, { id, lib: 1, title: title(), DOI: "10.1017/jfm." + id, date: String(1980 + rnd(40)), first: w(rnd(8000)), volume: String(rnd(900)), pages: rnd(900) + "-" + rnd(900) });
                ids.push(id);
            }
            const p = mkPlugin(rix, true);
            const ix: any = CB.wvCbIndexNew();
            p._wvCbIx = ix;
            const encs = new Map<number, string>();
            // 64 PDFs in ONE filter file, as a library of 18,600 has ~145 a file.
            const atts: number[] = [];
            for (let a = 1; atts.length < 64; a++) if (CB.wvCbShardOf(a, 128) === CB.wvCbShardOf(1, 128)) atts.push(a);
            for (const a of atts) {
                const tk = new Set<string>();
                for (let e = 0; e < 50; e++) CB.wvCbEntryTokens(`${w(rnd(8000))}, A. B. ${1980 + rnd(40)} ${title()}. J. Fluid Mech. ${rnd(900)}, ${rnd(900)}-${rnd(900)}.`, tk);
                const enc = CB.wvCbFilterEncode(CB.wvCbFilterOf(tk));
                encs.set(a, enc);
                CB.wvCbPut(ix, a, { s: "ft:1:1", src: "ft", p: 100 + a, l: 1, g: 1, c: [] });
                p._wvCbFilterSet(a, enc);
            }
            await p._wvCbFlush();
            // The clock goes by the work done, for the module and for this measure: the characters read (a key tested hashes its
            // words and reads the filter's text) and the items whose keys are made. By the computer's own clock a step was as long
            // as the computer was busy (86 to 108 ms, three branches that touch none of it, 2026-12-31).
            const PER_MS = 100000, ITEM = 2000;
            let work = 0;
            const realNow = Date.now, from = realNow(), get = rix.items.get;
            // eslint-disable-next-line @typescript-eslint/unbound-method
            const read = String.prototype.charCodeAt;
            // What a pass hands it: the module's own pacing, each step timed.
            let last = from, maxStep = 0, steps = 0;
            const pace = async () => {
                maxStep = Math.max(maxStep, Date.now() - last);
                steps++;
                await p._wvCbPace(false);
                last = Date.now();
            };
            let out: Set<number>;
            try {
                Date.now = () => from + Math.floor(work / PER_MS);
                String.prototype.charCodeAt = function (i: number) { work++; return read.call(this, i); };
                rix.items.get = (id: number) => { work += ITEM; return get.call(rix.items, id); };
                p._wvCbSliceAt = Date.now();
                out = await p._wvCbTargets(rix, ix, ids, pace);
                maxStep = Math.max(maxStep, Date.now() - last);
            }
            finally { Date.now = realNow; String.prototype.charCodeAt = read; delete rix.items.get; }
            expect(work / PER_MS, "fixture: far more work than one step may hold").to.be.above(200);
            const keys = ids.map((id) => CB.wvCbItemKeys(rix.items.get(id)));
            const want = Array.from(encs).filter(([, enc]) => { const f = CB.wvCbFilterDecode(enc); return keys.some((k: any) => CB.wvCbMayCite(f, k)); }).map(([a]) => a);
            expect(Array.from(out).sort((x, y) => x - y), "the same PDFs").to.deep.equal(want);
            expect(maxStep, "the longest step between two paces (" + steps + " steps, " + Math.round(work / PER_MS) + " ms of work)").to.be.below(12);
        });
    });

    // citedby-8: `modify` did nothing for a PDF's own record. A PDF moved to another
    // parent (Merge Items) kept a record naming the trashed parent, and a PDF restored
    // from the trash -- itself or its parent -- stayed out, until the next whole pass.
    describe("a PDF moved to another parent, or restored from the trash (citedby-8)", () => {
        /** Zotero.Items.get answering `items` (by id), then restored. */
        async function withItems(items: Record<number, any>, fn: () => Promise<void>) {
            const was = G.Zotero.Items.get;
            G.Zotero.Items.get = (id: number) => items[id] || false;
            try { await fn(); }
            finally { G.Zotero.Items.get = was; }
        }
        const pdfItem = (id: number, parent: number, deleted = false) => ({ id, parentItemID: parent, deleted, isPDFAttachment: () => true, isRegularItem: () => false });
        /** The PDFs queued by the event, its timers stopped. */
        const queued = (p: any): number[] => {
            clearTimeout(p._wvCbNewT); p._wvCbNewT = null;
            clearTimeout(p._wvCbLibT); p._wvCbLibT = null;
            clearTimeout(p._wvCbFlushT); p._wvCbFlushT = null;
            return Array.from((p._wvCbNewPdfs as Set<number>) || []).sort((a, b) => a - b);
        };

        it("merged: the PDF moved to the item kept is read again and names its new parent", async () => {
            const { p } = await session(false, 0);
            const c = cands[0];
            const oldParent = c.parent;
            try {
                c.parent = cands[1].parent;   // Merge Items: the attachment moves to the item kept
                await withItems({ [c.id]: pdfItem(c.id, c.parent) }, async () => {
                    p._wvCbOnItems("modify", [c.id]);
                    // A PDF whose record is right: nothing.
                    p._wvCbOnItems("modify", [cands[2].id]);
                });
                const list = queued(p);
                expect(list, "queued like a new PDF").to.deep.equal([c.id]);
                p._wvCbNewPdfs = new Set();
                await p._wvCbPass("new PDFs", list);
                await passWritten(p);
                expect(p._wvCbIx.recs.get(c.id).p, "its record names the item kept").to.equal(c.parent);
                expect(wvCbCiters(p._wvCbIx, 1)).to.include(c.id);
            }
            finally { c.parent = oldParent; }
        });

        it("restored from the trash, the PDF itself or its parent: read again", async () => {
            const { p } = await session(false, 0);
            const a = cands[3], b = cands[4];
            // Trashed: the PDF's record goes at once; the parent's PDF's at the next whole pass.
            p._wvCbOnItems("trash", [a.id]);
            CB.wvCbDrop(p._wvCbIx, b.id);
            queued(p);
            expect(p._wvCbIx.recs.has(a.id) || p._wvCbIx.recs.has(b.id)).to.equal(false);
            const parent = { id: b.parent, deleted: false, isPDFAttachment: () => false, isRegularItem: () => true, getAttachments: () => [b.id] };
            await withItems({ [a.id]: pdfItem(a.id, a.parent), [b.parent]: parent, [b.id]: pdfItem(b.id, b.parent) }, async () => {
                p._wvCbOnItems("modify", [a.id, b.parent]);
            });
            const list = queued(p);
            expect(list, "both queued").to.deep.equal([a.id, b.id].sort((x, y) => x - y));
            p._wvCbNewPdfs = new Set();
            await p._wvCbPass("new PDFs", list);
            await passWritten(p);
            const cited = wvCbCiters(p._wvCbIx, 1);
            expect(cited).to.include(a.id);
            expect(cited).to.include(b.id);
        });

        it("a PDF still in the trash, or a trashed parent's modify: nothing", async () => {
            const { p } = await session(false, 0);
            const a = cands[5];
            p._wvCbOnItems("trash", [a.id]);
            queued(p);
            const parent = { id: a.parent, deleted: true, isPDFAttachment: () => false, isRegularItem: () => true, getAttachments: () => [a.id] };
            await withItems({ [a.id]: pdfItem(a.id, a.parent, true), [a.parent]: parent }, async () => {
                p._wvCbOnItems("modify", [a.id, a.parent]);
            });
            expect(queued(p)).to.deep.equal([]);
        });
    });

    // safety-5: the index was written with no look at the free space, and a write the
    // OS refused went unnoticed (the store logs it and resolves).
    describe("the disk: free space and refused writes (safety-5)", () => {
        const GB = 1024 * 1024 * 1024;
        const schedules = (p: any): string[] => {
            const out: string[] = [];
            p._wvCbSchedule = (ms: number, why: string) => { out.push(why + "@" + ms); };
            return out;
        };

        it("under 1 GB free: the pass reads and writes nothing, says so, and tries again later; with room it goes on", async () => {
            let asked: string[] = [];
            let p1: any = null;
            const s1 = await session(false, 0, (p) => { p._wvCbFreeSpace = () => 0.5 * GB; asked = schedules(p); p1 = p; });
            expect(s1.records, "nothing read").to.equal(0);
            expect(files.has(DIR + "/shard-00.json") || Array.from(files.keys()).some((k) => k.includes("/entries/")), "nothing written").to.equal(false);
            expect(asked, "one whole pass later, nothing sooner").to.deep.equal(["room on the disk@" + 30 * 60000]);
            const note = p1._wvCbDiskNoteL10n();
            expect(note && note.id).to.equal("weavero-citedby-low-disk");
            const s2 = await session(false, 0, (p) => { p._wvCbFreeSpace = () => 5 * GB; });
            expect(s2.records, "room again: every PDF").to.equal(N);
            expect(s2.p._wvCbDiskNoteL10n()).to.equal(null);
        });

        it("the free space running out during a pass stops it there", async () => {
            let free = 5 * GB;
            let asked: string[] = [];
            const s = await session(false, 0, (p) => { p._wvCbFreeSpace = () => free; asked = schedules(p); }, (p, marks) => {
                // After 10 PDFs read (two marks each): the disk is full, looked at again.
                if (marks === 20) { free = 0.2 * GB; p._wvCbFreeAt = 0; }
            });
            expect(s.records, "stopped after the 10th PDF").to.equal(10);
            expect(asked).to.deep.equal(["room on the disk@" + 30 * 60000]);
        });

        it("a write of the index the OS refuses is counted and named in Settings' note", async function () {
            this.timeout(20000);
            refuse = (path: string) => path.endsWith("/sigs.json");
            const s = await session(false, 0);
            // The store's retries (lib/store.ts: 100, 300, 1000 ms) then its give-up.
            for (let i = 0; i < 40 && !s.p._wvCbStatsObj().writeFails; i++) await new Promise((r) => setTimeout(r, 100));
            expect(s.p._wvCbStatsObj().writeFails, "counted").to.be.above(0);
            const note = s.p._wvCbDiskNoteL10n();
            expect(note && note.id).to.equal("weavero-citedby-write-failed");
            expect(note.args.count).to.be.above(0);
            // The refusal holds until this pass's writes are over: its closing signatures
            // write comes after the first refusal is counted, and it landed in the next
            // test, which no longer refuses it (the guard in afterEach, 2026-12-09).
            for (let n = -1; n !== s.p._wvCbStatsObj().writeFails;) {
                n = s.p._wvCbStatsObj().writeFails;
                await new Promise((r) => setTimeout(r, 1500));   // fixed-wait: one whole retry schedule (lib/store.ts 100 + 300 + 1000 ms)
                await wvStoreSettled(DIR);
            }
        });

        it("Settings' note has its words in every locale", async () => {
            // @ts-ignore -- Node's own modules (tsconfig types the Zotero runner's world).
            const fs = await import("node:fs");
            for (const loc of ["de", "en-US", "es-ES", "fr-FR", "it-IT", "zh-CN"]) {
                const ftl = fs.readFileSync(new URL("../../src/locale/" + loc + "/weavero.ftl", import.meta.url), "utf8");
                for (const id of ["weavero-citedby-low-disk", "weavero-citedby-write-failed"]) expect(ftl, loc + ": " + id).to.match(new RegExp("^" + id + " =", "m"));
            }
        });
    });

    /** Two PDFs whose records sit in different shards. */
    const twoShards = (): [number, number] => {
        const a = cands[0].id;
        const b = cands.find((c) => CB.wvCbShardOf(c.id, 32) !== CB.wvCbShardOf(a, 32))!.id;
        return [a, b];
    };
    const shardRec = (att: number): any => {
        const doc = JSON.parse(files.get(DIR + "/shard-" + String(CB.wvCbShardOf(att, 32)).padStart(2, "0") + ".json")!);
        return doc.recs[String(att)];
    };

    // upgrade-10: _wvCbFlush waits for a write in flight, then reads the index, which
    // destroy() had dropped in the same task -- the changes made since were lost.
    it("a quit during a write of the index writes the changes made since (upgrade-10)", async () => {
        const { p } = await session(false, 0);
        const [a, b] = twoShards();
        p._wvCbIx.recs.get(a).p = 4141;
        p._wvCbDirty(a);
        const first = p._wvCbFlush();
        expect(p._wvCbFlushing, "a write in flight").to.not.equal(null);
        p._wvCbIx.recs.get(b).p = 4242;
        p._wvCbDirty(b);
        p._wvDestroyed = true;
        p._wvCbDestroy();
        await first;
        for (let i = 0; i < 20 && p._wvCbIx; i++) await new Promise((r) => setTimeout(r, 10));
        await wvStoreSettled(DIR);
        expect(shardRec(a).p, "the write in flight").to.equal(4141);
        expect(shardRec(b).p, "the change made after it began").to.equal(4242);
        expect(p._wvCbIx, "the index let go after the write").to.equal(null);
    });

    // safety-6, then the disk-writes review of 2026-12-03 (fix 1): the flush timer
    // rewrote the shards and the filter files every 20 s during a pass, and a pass
    // touches nearly all 32 + 128 of them each time (4.27 GB for a re-read of MJT's
    // 18,810 PDFs; 1.13 GB with crcb's filters at 3 min, records at 20 s; about 0.56 GB
    // with both at 5 min, the review's model). During a pass both wait 5 minutes and
    // go together; outside a pass, 20 s; a quit writes them at once.
    it("during a pass, the records and their filters go together 5 minutes after the first change; outside one, 20 s; a quit writes them (fix 1)", async () => {
        const p = mkPlugin(wvRefIndexNew());
        p._wvCbIx = CB.wvCbIndexNew();
        const a = cands[0].id;
        const filterFile = DIR + "/filter-" + String(CB.wvCbShardOf(a, 128)).padStart(3, "0") + ".json";
        const shardFile = DIR + "/shard-" + String(CB.wvCbShardOf(a, 32)).padStart(2, "0") + ".json";
        const real = G.setTimeout;
        const timers: Array<{ fn: () => void; ms: number }> = [];
        G.setTimeout = (f: () => void, ms: number) => { if (ms >= 1000) { timers.push({ fn: f, ms }); return { fake: true }; } return real(f, ms); };
        const fire = async () => {
            const t = timers.shift()!;
            t.fn();
            for (let i = 0; i < 5; i++) await new Promise((r) => real(r, 0));
            if (p._wvCbFlushing) await p._wvCbFlushing;
            await wvStoreSettled(DIR);
            for (let i = 0; i < 5; i++) await new Promise((r) => real(r, 0));
            return t.ms;
        };
        /** What a PDF of a pass does: its record put, then its filter set. */
        const step = (pp: number, enc: string) => {
            CB.wvCbPut(p._wvCbIx, a, { s: "ft:1:1", src: "ft", p: pp, l: 1, g: 1, c: [] });
            p._wvCbDirty(a);
            p._wvCbFilterSet(a, enc);
        };
        const onDisk = () => ({
            rec: files.has(shardFile) ? (JSON.parse(files.get(shardFile)!).recs[String(a)] || {}).p : undefined,
            filt: files.has(filterFile) ? JSON.parse(files.get(filterFile)!).f[String(a)] : undefined,
        });
        try {
            // A pass running: one timer, 5 minutes, for both.
            p._wvCbRunning = true;
            step(7, "enc-1");
            expect(timers.map((t) => t.ms), "one flush timer, 5 minutes").to.deep.equal([5 * 60000]);
            expect(onDisk(), "nothing before it").to.deep.equal({ rec: undefined, filt: undefined });
            await fire();
            expect(onDisk(), "the record and its filter, together").to.deep.equal({ rec: 7, filt: "enc-1" });
            expect(timers.length, "nothing left to arm").to.equal(0);
            // No pass: a change (a PDF trashed, say) goes 20 s later, both again.
            p._wvCbRunning = false;
            step(8, "enc-2");
            expect(timers.map((t) => t.ms), "outside a pass, 20 s").to.deep.equal([20000]);
            await fire();
            expect(onDisk()).to.deep.equal({ rec: 8, filt: "enc-2" });
            // A pass's change waiting when Zotero quits: destroy() writes both.
            p._wvCbRunning = true;
            step(9, "enc-3");
            expect(timers.map((t) => t.ms)).to.deep.equal([5 * 60000]);
            p._wvDestroyed = true;
            p._wvCbDestroy();
            for (let i = 0; i < 20 && p._wvCbIx; i++) await new Promise((r) => real(r, 10));
            await wvStoreSettled(DIR);
            expect(onDisk(), "written at the quit").to.deep.equal({ rec: 9, filt: "enc-3" });
        }
        finally { G.setTimeout = real; }
    });

    // Fix 2 of the disk-writes review (2026-12-03): the shards went to disk before their
    // filters (from crcb on, 20 s against 3 min). A crash between the two in a RE-READ
    // left records that look finished beside their OLD filters; an item added later
    // that only the new text cites is found through the filters (_wvCbTargets), so
    // those PDFs never met it until the weekly full match.
    describe("a crash between the filter and the record writes (fix 2)", () => {
        /** The caches without Rein 1993 (item 2), then with it: a new version of each
         *  PDF's text, so the next pass reads them all again. */
        const REFS_OLD = REFS.replace(/\[3\][^\n]*\n/, "");
        const setCaches = (refs: string) => { for (const c of cands) files.set("S/" + c.key + "/.zotero-ft-cache", "Body text of the paper. ".repeat(50) + refs); };

        it("a re-read cut by a crash mid-flush: the next start still finds the new item in every PDF", async () => {
            setCaches(REFS_OLD);
            const s1 = await session(false, 0);
            expect(s1.records).to.equal(N);
            expect(s1.citersOfNew, "item 2 not in the library yet, nor in the texts").to.equal(0);
            // The texts change (a new version of each PDF): the next pass reads them all
            // again. After 20 PDFs (two marks each) a flush starts and Zotero dies in it,
            // after its first kind of file and before the other.
            setCaches(REFS);
            await session(false, 0, undefined, (p, marks) => { if (marks === 40) { crash = {}; p._wvCbFlush(); p._wvDestroyed = true; } });
            const first = crash && crash.first;
            expect(first, "the flush started writing").to.be.a("string");
            expect(crash && crash.dead, "and died before its second kind of file").to.equal(true);
            crash = null;
            // The next start, Rein 1993 now in the library: every PDF cites it.
            const s3 = await session(true, 0);
            expect(s3.records).to.equal(N);
            expect(s3.citersOfNew, "every PDF, the 20 of the cut flush included (the flush wrote its " + first + " first)").to.equal(N);
            // On disk now: each record's filter is the one made from its stored text.
            const s4 = await session(true, 0);
            expect(s4.read + s4.rematched, "nothing left to do").to.equal(0);
        });

        it("a first pass cut by a crash before its first flush: the PDFs read are matched again from their entries, none read again", async () => {
            // After 20 PDFs (within the 5 minutes): Zotero dies -- no flush, no quit --
            // its entries files on disk, none of its records.
            const s2 = await session(false, 0, undefined, (p, marks) => { if (marks === 40) { crash = { first: "none", dead: true }; p._wvDestroyed = true; } });
            crash = null;
            // The dead instance's flush timer (5 minutes, armed by its pass): never fires
            // in a real crash, and would hold Node's event loop here.
            clearTimeout(s2.p._wvCbFlushT); s2.p._wvCbFlushT = null;
            const s3 = await session(false, 0);
            expect(s3.records).to.equal(N);
            expect(s3.rematched, "the 20 read before the crash, from their stored entries").to.equal(20);
            expect(s3.read, "the 80 others").to.equal(N - 20);
        });

        // destroy() with nothing new to write dropped the memory at once, also while a write
        // ran: a filter refused then found no pending list to go back to, and its record went
        // to disk without it (2026-12-03).
        it("the end of the plugin while a write runs, its filters refused by the OS: no record on disk without its filter", async () => {
            const rix: any = wvRefIndexNew();
            wvRefIndexPut(rix, { id: 1, lib: 1, title: "The splash of a liquid drop numerically computed", date: "1967", first: "Harlow" });
            const p = mkPlugin(rix);
            const put = p._wvCbDirty.bind(p);
            let marks = 0, running: any = null, dirtyAtEnd = -1;
            p._wvCbDirty = (a: number) => {
                put(a);
                if (++marks !== 40) return;
                refuse = (path: string) => /\/filter-\d+\.json$/.test(path);
                p._wvCbFlush();
                running = p._wvCbFlushing;
                dirtyAtEnd = p._wvCbDirtySet.size + p._wvCbFiltPending.size;
                p._wvDestroyed = true;
                p._wvCbDestroy();
            };
            await p._wvCbLoad();
            await p._wvCbPass("start");
            expect(running, "fixture: a write runs at the end").to.be.an.instanceOf(Promise);
            expect(dirtyAtEnd, "fixture: with nothing new to write").to.equal(0);
            await running;
            await wvStoreSettled(DIR);
            for (let i = 0; i < 200 && p._wvCbIx; i++) await new Promise((r) => setTimeout(r, 10));
            expect(p._wvCbIx, "the index let go once the write is over").to.equal(null);
            let recs = 0, filts = 0;
            for (const [path, s] of files) {
                if (idxKind(path) === "shard") recs += Object.keys(JSON.parse(s).recs).length;
                if (idxKind(path) === "filter") filts += Object.keys(JSON.parse(s).f).length;
            }
            expect([recs, filts], "[records, filters] on disk").to.deep.equal([0, 0]);
        });

        // A filters' file that cannot be read once was taken for an empty one, and written over (files141, 2026-12-24).
        it("a filters' file held by another program: not written over; its records wait with their filters, then go", async () => {
            await session(false, 0);
            const filters = () => { let n = 0; for (const [path, s] of files) if (idxKind(path) === "filter") n += Object.keys(JSON.parse(s).f).length; return n; };
            expect(filters(), "fixture").to.equal(N);
            const rix: any = wvRefIndexNew();
            wvRefIndexPut(rix, { id: 1, lib: 1, title: "The splash of a liquid drop numerically computed", date: "1967", first: "Harlow" });
            const p = mkPlugin(rix), F = G.Zotero.File, get = F.getContentsAsync;
            await p._wvCbLoad();
            const att = Array.from(p._wvCbIx.recs.keys())[0] as number;
            p._wvCbFiltPending = new Map([[att, "AAAA"]]);
            p._wvCbDirty(att);
            F.getContentsAsync = async (path: string) => { if (idxKind(path) === "filter") throw new Error("held"); return get(path); };
            try { await p._wvCbFlush(); } finally { F.getContentsAsync = get; }
            expect(filters(), "the filters of the other PDFs").to.equal(N);
            expect(p._wvCbFiltPending.has(att), "this one waits").to.equal(true);
            await p._wvCbFlush();
            clearTimeout(p._wvCbFlushT); p._wvCbFlushT = null;
            expect(filters()).to.equal(N);
            expect(p._wvCbFiltPending.size, "written now").to.equal(0);
            expect(Array.from(files.values()).filter((s) => s.includes('"' + att + '":"AAAA"')).length).to.equal(1);
        });

        // One wait was not enough: with a second write already waiting for the first (a pass's
        // end, _wvCbTargets), that one took the changes and destroy()'s own came back while it
        // ran -- 20 records on disk without a filter (skeptic's test, 2026-12-03).
        /** Records and filters on disk, and the records without one. */
        const diskState = () => {
            const R = new Set<string>(), F = new Set<string>();
            for (const [path, s] of files) {
                if (idxKind(path) === "shard") for (const k of Object.keys(JSON.parse(s).recs)) R.add(k);
                if (idxKind(path) === "filter") for (const k of Object.keys(JSON.parse(s).f)) F.add(k);
            }
            return { records: R.size, without: Array.from(R).filter((k) => !F.has(k)).length };
        };
        const harlow = () => {
            const rix: any = wvRefIndexNew();
            wvRefIndexPut(rix, { id: 1, lib: 1, title: "The splash of a liquid drop numerically computed", date: "1967", first: "Harlow" });
            return rix;
        };
        for (const waiting of [0, 1, 3]) {
            it("the end of the plugin, a write running and " + waiting + " more waiting, filters refused from then on: no record on disk without its filter", async () => {
                const p = mkPlugin(harlow());
                const put = p._wvCbDirty.bind(p);
                let marks = 0, f1: any = null, live = false, dirty = -1, droppedIn = "";
                const drop = p._wvCbDropMemory.bind(p);
                p._wvCbDropMemory = () => { droppedIn = p._wvCbFlushing ? "a write" : "no write"; drop(); };
                p._wvCbDirty = (a: number) => {
                    put(a);
                    ++marks;
                    if (marks === 40) { p._wvCbFlush(); f1 = p._wvCbFlushing; }
                    if (marks !== 42) return;
                    live = !!f1 && p._wvCbFlushing === f1;
                    dirty = p._wvCbDirtySet.size + p._wvCbFiltPending.size;
                    for (let i = 0; i < waiting; i++) p._wvCbFlush();
                    refuse = (path: string) => /\/filter-\d+\.json$/.test(path);
                    p._wvDestroyed = true;
                    p._wvCbDestroy();
                };
                await p._wvCbLoad();
                await p._wvCbPass("start");
                expect(live, "fixture: the first write still runs at the end").to.equal(true);
                expect(dirty, "fixture: with changes since").to.be.above(0);
                for (let i = 0; i < 1500 && !droppedIn; i++) await new Promise((r) => setTimeout(r, 10));
                expect(droppedIn, "the index let go while").to.equal("no write");
                await wvStoreSettled(DIR);
                expect(p._wvCbFlushT, "no timer left").to.equal(null);
                expect(diskState().without, "records without their filter, of " + diskState().records).to.equal(0);
            });
        }

        it("the setting off, a write running and one more waiting, filters refused from then on: the index let go after both, no record without its filter", async () => {
            const p = mkPlugin(harlow());
            let on = true;
            p._wvPref = () => on;
            const put = p._wvCbDirty.bind(p);
            let marks = 0, f1: any = null, live = false, droppedIn = "";
            const drop = p._wvCbDropMemory.bind(p);
            p._wvCbDropMemory = () => { droppedIn = p._wvCbFlushing ? "a write" : "no write"; drop(); };
            let released: any = null;
            p._wvCbDirty = (a: number) => {
                put(a);
                ++marks;
                if (marks === 40) { p._wvCbFlush(); f1 = p._wvCbFlushing; }
                if (marks !== 42) return;
                live = !!f1 && p._wvCbFlushing === f1;
                p._wvCbFlush();
                refuse = (path: string) => /\/filter-\d+\.json$/.test(path);
                on = false;
                p._wvCbStop();
                released = p._wvCbRelease();
            };
            await p._wvCbLoad();
            await p._wvCbPass("start");
            expect(live, "fixture: the first write still runs at the switch").to.equal(true);
            await released;
            expect(droppedIn, "the index let go while").to.equal("no write");
            await wvStoreSettled(DIR);
            expect(diskState().without, "records without their filter, of " + diskState().records).to.equal(0);
        });
    });

    // upgrade-7: switching Cited by off kept its index in memory, and its flush timer,
    // until a restart.
    it("switched off mid-pass: the index let go, its timers and observer stopped; on again, it goes on from disk (upgrade-7)", async () => {
        const rix: any = wvRefIndexNew();
        wvRefIndexPut(rix, { id: 1, lib: 1, title: "The splash of a liquid drop numerically computed", date: "1967", first: "Harlow" });
        const p = mkPlugin(rix);
        let on = true;
        p._wvPref = () => on;
        const put = p._wvCbDirty.bind(p);
        let marks = 0;
        // After 20 PDFs read (two marks each): the setting off, as its observer does.
        p._wvCbDirty = (a: number) => { put(a); if (++marks === 40) { on = false; p._wvCbApplyPrefs(); } };
        await p._wvCbLoad();
        await p._wvCbPass("start");
        for (let i = 0; i < 200 && p._wvCbIx; i++) await new Promise((r) => setTimeout(r, 10));
        expect(p._wvCbIx, "the index let go").to.equal(null);
        expect(p._wvCbSigs).to.equal(null);
        for (const k of ["_wvCbFlushT", "_wvCbPassT", "_wvCbNewT", "_wvCbLibT", "_wvCbTgtT", "_wvCbPrefT"]) expect(p[k], k).to.equal(null);
        expect(G.Zotero._wvCbObsID, "the item observer").to.equal(undefined);
        await wvStoreSettled(DIR);
        // On again: loaded from disk, the 20 kept, the 80 others read.
        on = true;
        p._wvCbDirty = put;
        const ix = await p._wvCbLoad();
        expect(ix.recs.size, "the records written before the release").to.equal(20);
        await p._wvCbPass("setting on");
        await passWritten(p);
        expect(p._wvCbStatsObj().lastPassReads, "only the PDFs not read before").to.equal(N - 20);
        expect(wvCbCiters(p._wvCbIx, 1).length).to.equal(N);
    });
});
