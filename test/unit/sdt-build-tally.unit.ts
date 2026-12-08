// "Build structure data for all PDFs": Settings' "Your libraries" counts
// (lib/sdt-build.ts wvSbTally). Every PDF in exactly one count. Until 4 Dec 2026 the
// status line said "Done: every PDF has its structure data but { $failed }", from the
// failure memo alone. MJT's library that day: 18,854 PDFs, 18,807 with structure data,
// 47 without, only 9 of them in the memo. The other 38 were 28 PDFs in a library of the
// hidden skip list and 10 with no file on the computer: they were in no figure at all.
import { expect } from "chai";
import { wvSbTally, wvSbTallyOther, wvSbQueue, WvSbCand } from "../../src/lib/sdt-build";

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
});
