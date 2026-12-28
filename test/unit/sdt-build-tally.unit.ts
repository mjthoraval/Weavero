// "Build structure data for all PDFs": Settings' "Your libraries" counts
// (lib/sdt-build.ts wvSbTally). Every PDF in exactly one count. Until 4 Dec 2026 the
// status line said "Done: every PDF has its structure data but { $failed }", from the
// failure memo alone. MJT's library that day: 18,854 PDFs, 18,807 with structure data,
// 47 without, only 9 of them in the memo. The other 38 were 28 PDFs in a library of the
// hidden skip list and 10 with no file on the computer: they were in no figure at all.
import { expect } from "chai";
import { wvSbTally, wvSbTallyOther, wvSbQueue, WvSbCand, wvSbBytesRange, wvSbDurationRange, wvSbEstimate, wvSbEta, wvSbMemoPrune, wvSbOrder, wvSbPages } from "../../src/lib/sdt-build";

const c = (id: number, extra?: Partial<WvSbCand>): WvSbCand =>
    Object.assign({ id, lib: 1, key: "K" + id, added: "2026-01-01 00:00:" + String(id).padStart(2, "0"), bytes: 100, pages: 1, has: false, stamp: "100:" + id }, extra || {});

describe("sdt-build: the tally of every PDF (Settings' Your libraries)", () => {
    it("puts every PDF in exactly one count, in the queue's order of reasons", () => {
        const cands = [
            c(1, { has: true, cache: 5000 }), c(2, { has: true, cache: 7000 }),
            c(3, { bytes: 0, stamp: "" }),                 // no file on this computer
            c(4, { lib: 7 }),                              // a skipped library
            c(5, { lib: 7, bytes: 0, stamp: "" }),         // both: the missing file comes first
            c(6),                                          // failed on this file
            c(7),                                          // failed on an older file: to build again
            c(8),                                          // past the time limit on this file
            c(9), c(10),                                   // to build
            c(11, { has: true, lib: 7, cache: 1000 }),     // a cache wins over everything
        ];
        const failed = { "1/K6": "100:6", "1/K7": "an older file" };
        const slow = { "1/K8": "100:8" };
        const t = wvSbTally(cands, failed, slow, [7]);
        expect(t.pdfs).to.equal(11);
        expect(t.have).to.equal(3);
        expect(t.haveBytes).to.equal(5000 + 7000 + 1000);
        expect(t.file).to.equal(2);
        expect(t.library).to.equal(1);
        expect(t.failed).to.equal(1);
        expect(t.slow).to.equal(1);
        expect(t.todo).to.equal(3);
        expect(t.have + t.failed + t.slow + t.file + t.library + t.todo).to.equal(t.pdfs, "every PDF counted once");
        expect(wvSbTallyOther(t)).to.equal(4);
        expect(t.failedList.map((x) => x.id)).to.deep.equal([6]);
        expect(t.otherList.map((x) => x.c.id + ":" + x.why)).to.deep.equal(["3:file", "4:library", "5:file", "8:slow"]);
        // `todo` is what the run builds: the queue for the same memo and skip list.
        expect(wvSbQueue(cands, Object.assign({}, failed, slow), [7]).length).to.equal(t.todo);
    });

    it("MJT's library on 4 Dec 2026: 47 without structure data = 9 Zotero could not read + 38 for another reason", () => {
        const cands: WvSbCand[] = [];
        let id = 1;
        for (let i = 0; i < 18807; i++) cands.push(c(id++, { has: true, cache: 100 }));
        const failed: Record<string, string> = {};
        for (let i = 0; i < 9; i++) { const x = c(id++); failed["1/" + x.key] = x.stamp; cands.push(x); }
        for (let i = 0; i < 28; i++) cands.push(c(id++, { lib: 5 }));
        for (let i = 0; i < 10; i++) cands.push(c(id++, { bytes: 0, stamp: "" }));
        const t = wvSbTally(cands, failed, {}, new Set([5]));
        expect(t.pdfs).to.equal(18854);
        expect(t.pdfs - t.have).to.equal(47);
        expect(t.failed).to.equal(9);
        expect(wvSbTallyOther(t)).to.equal(38);
        expect(t.todo).to.equal(0, "nothing left to build: Structure data is up to date");
    });

    it("an empty library: all zero", () => {
        const t = wvSbTally([], {}, {});
        expect([t.pdfs, t.have, t.haveBytes, t.failed, t.slow, t.file, t.library, t.todo]).to.deep.equal([0, 0, 0, 0, 0, 0, 0, 0]);
    });
    it("the estimate, the time left and their ranges", () => {
        expect([wvSbPages({ pages: 12, bytes: 1 }), wvSbPages({ bytes: 1065760 }), wvSbPages({ bytes: 0 })]).to.deep.equal([12, 10, 1]);
        const e = wvSbEstimate([{ pages: 10, bytes: 500 }, { pages: 90, bytes: 700 }]);
        expect([e.pdfs, e.bytes, e.pages]).to.deep.equal([2, 1200, 100]);
        expect(e.secMid).to.be.closeTo(4.1136, 1e-6);    // 2 x 0.6353 + 100 x 0.02843
        expect(e.secHi).to.be.closeTo(6.1704, 1e-6);     // x 1.5
        expect(e.diskMid).to.be.closeTo(441543, 1e-3);   // 2 x 41988 + 100 x 3575.67
        const left = { pdfs: 10, pages: 100 };
        expect(wvSbEta({ pdfs: 50, pages: 1, ms: 1e6 }, { pdfs: 0, pages: 0 })).to.equal(0);
        expect(wvSbEta({ pdfs: 9, pages: 100, ms: 92000 }, left), "too few built: the model").to.be.closeTo(9.196, 1e-6);   // 10 x 0.6353 + 100 x 0.02843
        expect(wvSbEta({ pdfs: 10, pages: 100, ms: 92000 }, left), "this run's own pace").to.be.closeTo(92, 1e-6);
        expect(wvSbDurationRange(0, 0)).to.deep.equal({ lo: 1, hi: 1, unit: "minutes" });
        expect(wvSbDurationRange(1800, 3600)).to.deep.equal({ lo: 30, hi: 60, unit: "minutes" });
        expect(wvSbDurationRange(3600, 5400)).to.deep.equal({ lo: 1, hi: 1.5, unit: "hours" });
        expect(wvSbDurationRange(86400, 172800)).to.deep.equal({ lo: 1, hi: 2, unit: "days" });
        const MB = 1048576;
        expect(wvSbBytesRange(1.26 * MB, 20 * MB)).to.deep.equal({ lo: 1.3, hi: 20, unit: "MB" });
        expect(wvSbBytesRange(512 * MB, 2048 * MB)).to.deep.equal({ lo: 0.5, hi: 2, unit: "GB" });
    });
    it("the memo keeps only the same files still without structure data; newest first; an older slow file is to build", () => {
        const memo = { "1/K1": "100:1", "1/K2": "100:2", "1/K3": "an older file", "1/K9": "100:9" };
        expect(wvSbMemoPrune(memo, [c(1), c(2, { has: true }), c(3)])).to.deep.equal({ "1/K1": "100:1" });
        for (const o of [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]]) expect(wvSbOrder(o.map((i) => c(i))).map((x) => x.id), String(o)).to.deep.equal([3, 2, 1]);
        const t = wvSbTally([c(1, { has: true }), c(8)], {}, { "1/K8": "an older file" });
        expect([t.haveBytes, t.slow, t.todo]).to.deep.equal([0, 0, 1]);
    });
});
