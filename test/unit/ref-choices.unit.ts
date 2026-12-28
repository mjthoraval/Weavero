// The user's choice for a reference that matches several items (src/lib/ref-choices.ts,
// MJT 2026-12-18 "R"): the store's rules, how a choice is found again, what it becomes when
// the chosen item is trashed, restored or merged, and what it does to a match.

import { expect } from "chai";
import {
    WvRcChoice, WvRcStore, WvRcRef, WvRcLive, wvRcEmpty, wvRcParse, wvRcFromRead, wvRcHash, wvRcFind, wvRcPut, wvRcForget, wvRcMove, wvRcWorkOf,
    wvRcFollow, wvRcApply, wvRcSplit, wvRcSig,
} from "../../src/lib/ref-choices";
import { wvRefIndexNew, wvRefIndexPut, wvRefMatch, wvRefCopiesOfItem, WvRefItem } from "../../src/lib/ref-match";

const E = "[12] Smith J. 2008. Drop impact on a dry surface. J. Fluid Mech. 12, 345-367.";
const who = { lib: "u", item: "CITINGAA", att: "PDFAAAAA" };
const A: WvRcRef = { lib: "u", key: "AAAAAAAA" }, B: WvRcRef = { lib: "g7", key: "BBBBBBBB" };
const T = "2026-12-18T04:30:00.000Z";

describe("a reference's chosen item: the store", () => {
    it("keeps a choice by the citing paper and the entry's text, and gives back what it replaced", () => {
        const s = wvRcEmpty();
        expect(wvRcPut(s, who, 11, wvRcHash(E), A, [B], T)).to.equal(null);
        expect(s.choices).to.deep.equal([{ lib: "u", item: "CITINGAA", att: "PDFAAAAA", i: 11, h: wvRcHash(E), to: A, others: [B], t: T }]);
        const before = wvRcPut(s, who, 11, wvRcHash(E), B, [A], T);
        expect(before && before.to).to.deep.equal(A);
        expect(s.choices.length).to.equal(1);
        expect(s.choices[0].to).to.deep.equal(B);
    });

    it("finds it whatever the entry's number, label, case, accents and spacing are", () => {
        const s = wvRcEmpty();
        wvRcPut(s, who, 11, wvRcHash(E), A, [B], T);
        for (const x of ["[13] Smith J. 2008. Drop impact on a dry surface. J. Fluid Mech. 12, 345-367.",
            "13. Smith J. 2008. Drop  impact on a dry surface. J. Fluid Mech. 12, 345-367.", "SMITH J. 2008. Drop impact on a dry surface. J Fluid Mech 12 345-367"]) {
            expect(wvRcFind(s, who, wvRcHash(x)), x).to.not.equal(null);
        }
        expect(wvRcFind(s, who, wvRcHash(E.replace("2008", "2009"))), "another year is another entry").to.equal(null);
    });

    it("an entry with no text has no identity: nothing is stored for it", () => {
        const s = wvRcEmpty();
        expect(wvRcHash("  [3] ")).to.equal("");
        wvRcPut(s, who, 3, "", A, [B], T);
        expect(s.choices).to.deep.equal([]);
        expect(wvRcFind(s, who, "")).to.equal(null);
    });

    it("finds it by the paper or by its PDF (a citing paper merged into another keeps its choices), never across libraries", () => {
        const s = wvRcEmpty(), h = wvRcHash(E);
        wvRcPut(s, who, 11, h, A, [B], T);
        expect(wvRcFind(s, { lib: "u", item: "MASTERAA", att: "PDFAAAAA" }, h), "the PDF moved to the master").to.not.equal(null);
        expect(wvRcFind(s, { lib: "u", item: "CITINGAA", att: "PDFBBBBB" }, h), "the paper's other PDF").to.not.equal(null);
        expect(wvRcFind(s, { lib: "u", item: "OTHERAAA", att: "PDFCCCCC" }, h), "another paper").to.equal(null);
        expect(wvRcFind(s, { lib: "g7", item: "CITINGAA", att: "PDFAAAAA" }, h), "another library").to.equal(null);
        // A PDF of its own has no paper: an empty key never matches another empty key.
        wvRcPut(s, { lib: "u", item: "", att: "ALONEAAA" }, 0, h, B, [A], T);
        expect(wvRcFind(s, { lib: "u", item: "", att: "ALONEBBB" }, h)).to.equal(null);
        expect(s.choices.length).to.equal(2);
    });

    it("forgets one entry's choice, and one undo step puts back exactly what was there", () => {
        const s = wvRcEmpty(), h = wvRcHash(E), h2 = wvRcHash("Jones 1999");
        wvRcPut(s, who, 11, h, A, [B], T);
        wvRcPut(s, who, 12, h2, A, [B], T);
        const was = JSON.parse(JSON.stringify(s)) as WvRcStore;
        const gone = wvRcForget(s, who, h) as WvRcChoice;
        expect(gone.to).to.deep.equal(A);
        expect(s.choices.map((c) => c.h)).to.deep.equal([h2]);
        expect(wvRcForget(s, who, h)).to.equal(null);
        wvRcPut(s, gone, gone.i, gone.h, gone.to, gone.others, gone.t);
        expect(s.choices.slice().sort((a, b) => a.i - b.i)).to.deep.equal(was.choices);
    });

    it("reads its own file back, drops what is no choice, and never writes over a file it cannot read", () => {
        const s = wvRcEmpty();
        wvRcPut(s, who, 11, wvRcHash(E), A, [B], T);
        expect(wvRcParse(JSON.parse(JSON.stringify(s)))).to.deep.equal(s);
        const doc = { format: "weavero-ref-choices", version: 1, choices: [null, 3, { lib: "x" }, { ...s.choices[0], to: { lib: "u", key: "../x" } }, { ...s.choices[0], others: [B, { lib: "?" }] }] };
        expect((wvRcParse(doc) as WvRcStore).choices).to.deep.equal(s.choices);
        expect(wvRcParse({ format: "other", version: 1, choices: [] })).to.equal(null);
        expect(wvRcFromRead({ status: "ok", doc: { format: "other" } }).readOnly).to.equal(true);
        expect(wvRcFromRead({ status: "ok", doc: { ...s, version: 2 } }).readOnly, "a later version's file").to.equal(true);
        expect(wvRcFromRead({ status: "read-error" }).readOnly).to.equal(true);
        expect(wvRcFromRead({ status: "parse-error" }).readOnly, "not moved aside").to.equal(true);
        expect(wvRcFromRead({ status: "parse-error", movedTo: "x" }).readOnly).to.equal(false);
        expect(wvRcFromRead({ status: "missing" })).to.deep.equal({ store: wvRcEmpty(), readOnly: false });
    });
    it("a good file read gives its choices, and may be written", () => {
        const s = wvRcEmpty();
        wvRcPut(s, who, 11, wvRcHash(E), A, [B], T);
        expect(wvRcFromRead({ status: "ok", doc: JSON.parse(JSON.stringify(s)) })).to.deep.equal({ store: s, readOnly: false });
    });
    it("the hash is written to disk: its form is fixed", () => {
        expect(wvRcHash("a")).to.equal("1r9wi7g.18ovp4h.1");
    });
    it("a choice without a paper or a PDF is not kept", () => {
        const s = wvRcEmpty();
        wvRcPut(s, { lib: "u", item: "", att: "" }, 0, wvRcHash(E), A, [B], T);
        expect(s.choices).to.deep.equal([]);
    });
});

describe("a reference's chosen item: where it is now", () => {
    type It = { id: number; key: string; deleted: boolean };
    const lib = (items: It[], merged: Record<string, string> = {}) => ({
        get: async (key: string) => items.find((x) => x.key === key) || null,
        master: async (key: string) => items.find((x) => x.key === merged[key]) || null,
    });

    it("a live item is itself; one in the trash is not applied, and applies again once restored", async () => {
        const it1: It = { id: 5, key: "AAAAAAAA", deleted: false };
        const l = lib([it1]);
        expect(await wvRcFollow("AAAAAAAA", l.get, l.master)).to.equal(5);
        it1.deleted = true;
        expect(await wvRcFollow("AAAAAAAA", l.get, l.master)).to.equal(0);
        it1.deleted = false;
        expect(await wvRcFollow("AAAAAAAA", l.get, l.master)).to.equal(5);
    });

    it("an item gone is not applied", async () => {
        const l = lib([]);
        expect(await wvRcFollow("AAAAAAAA", l.get, l.master)).to.equal(0);
    });

    it("a merged item is its master, through several merges; a merge that loops ends", async () => {
        const items: It[] = [{ id: 1, key: "AAAAAAAA", deleted: true }, { id: 2, key: "BBBBBBBB", deleted: true }, { id: 3, key: "CCCCCCCC", deleted: false }];
        const l = lib(items, { AAAAAAAA: "BBBBBBBB", BBBBBBBB: "CCCCCCCC" });
        expect(await wvRcFollow("AAAAAAAA", l.get, l.master)).to.equal(3);
        const loop = lib(items.slice(0, 2), { AAAAAAAA: "BBBBBBBB", BBBBBBBB: "AAAAAAAA" });
        expect(await wvRcFollow("AAAAAAAA", loop.get, loop.master)).to.equal(0);
    });
});

describe("a reference's chosen item: what it does to a match", () => {
    // Works: 1 and its copy 101; 2 and its copy 102; 3; 4.
    const copies = (id: number) => (id % 100 < 3 ? [id, id > 100 ? id - 100 : id + 100] : [id]);
    const live = (to: number, others: number[]): WvRcLive => ({ to, others });
    const none = new Set<number>();

    it("the chosen item and its copies are the answer, and no doubt is left", () => {
        const r = wvRcApply({ ids: [1, 101], ambiguous: [1, 2] }, live(2, [1]), copies, none);
        expect(r && r.ids).to.deep.equal([2, 102]);
        expect(r && r.cands).to.deep.equal([1, 2]);
        expect(r && r.fresh).to.deep.equal([]);
    });

    it("a chosen item that is not there (trash, gone) leaves the match as it is", () => {
        expect(wvRcApply({ ids: [1, 101] }, live(0, [1]), copies, none)).to.equal(null);
    });

    it("an item the list did not know at the choice is told apart; the choice stays", () => {
        const r = wvRcApply({ ids: [3], ambiguous: [3, 1, 2] }, live(2, [1]), copies, none);
        expect(r && r.ids).to.deep.equal([2, 102]);
        expect(r && r.cands).to.deep.equal([1, 2]);
        expect(r && r.fresh).to.deep.equal([3]);
    });

    it("a copy of a candidate is no new candidate", () => {
        const r = wvRcApply({ ids: [101, 1], ambiguous: [101, 102] }, live(2, [1]), copies, none);
        expect(r && r.cands).to.deep.equal([101, 2]);
        expect(r && r.fresh).to.deep.equal([]);
    });

    it("the choice holds when the matcher now names one item, another, or none", () => {
        for (const m of [{ ids: [1, 101] }, { ids: [3] }, null]) {
            const r = wvRcApply(m, live(2, [1]), copies, none);
            expect(r && r.ids, JSON.stringify(m)).to.deep.equal([2, 102]);
        }
        // The other candidate keeps its row, whatever the matcher names now.
        const kept = wvRcApply({ ids: [2, 102] }, live(2, [1]), copies, none);
        expect(kept && kept.cands).to.deep.equal([2, 1]);
        // Both merged into one: nothing is left to choose between.
        const one = wvRcApply({ ids: [2, 102] }, live(2, [2]), copies, none);
        expect(one && one.cands).to.deep.equal([2]);
    });

    it("never names the citing paper itself", () => {
        expect(wvRcApply({ ids: [1], ambiguous: [1, 3] }, live(3, [1]), copies, new Set([3]))).to.equal(null);
        // Nor by its copy in another library.
        expect(wvRcApply({ ids: [2], ambiguous: [2, 1] }, live(1, [2]), copies, new Set([1]))).to.equal(null);
    });

    it("the rows: one item of each work, the chosen work's own item where the match has it", () => {
        expect(wvRcSplit([3, 1, 101, 2], [2, 102], copies)).to.deep.equal({ known: [2], fresh: [3, 1] });
    });

    it("a paper's signature is the same whatever the order, and changes with any answer", () => {
        const a = wvRcSig([["h1", 2], ["h2", 5]]);
        expect(a).to.equal(wvRcSig([["h2", 5], ["h1", 2]]));
        expect(a).to.not.equal(wvRcSig([["h1", 3], ["h2", 5]]));
        expect(a).to.not.equal(wvRcSig([["h1", 2]]));
        expect(wvRcSig([["h1", 0]]), "a choice that is not applied signs nothing").to.equal("");
        expect(wvRcSig([])).to.equal("");
    });
    it("a new candidate that is not the matcher's first is told too", () => {
        const r = wvRcApply({ ids: [1, 101], ambiguous: [1, 3, 2] }, live(2, [1]), copies, none);
        expect(r && [r.cands, r.fresh]).to.deep.equal([[1, 2], [3]]);
    });
});

describe("a reference's chosen item: an item's copies from the index", () => {
    const item = (id: number, o: Partial<WvRefItem>): WvRefItem => ({ id, lib: 1, title: "", ...o });
    it("names the copies the matcher names, and nothing for an item that is not there", () => {
        const ix = wvRefIndexNew();
        const t = "Drop impact on a dry surface";
        wvRefIndexPut(ix, item(1, { title: t, first: "Smith", date: "2008", DOI: "10.1000/a" }));
        wvRefIndexPut(ix, item(2, { title: t, first: "Smith", date: "2007", DOI: "10.1000/b" }));
        wvRefIndexPut(ix, item(3, { lib: 2, title: t, first: "Smith", date: "2008", DOI: "10.1000/a" }));
        expect(wvRefCopiesOfItem(ix, 1)).to.deep.equal([1, 3]);
        expect(wvRefCopiesOfItem(ix, 2)).to.deep.equal([2]);
        expect(wvRefCopiesOfItem(ix, 9)).to.deep.equal([]);
        const m = wvRefMatch(ix, "Smith J. 2008. " + t + ". 10.1000/a", undefined);
        expect(m && m.ids).to.deep.equal([1, 3]);
    });
});

describe("a reference's chosen item: an entry cut in several works since (refslearn147)", () => {
    const live = (to: number, ...others: number[]): WvRcLive => ({ to, others });
    const none = null;
    it("goes to the one work that names the item chosen", () => {
        expect(wvRcWorkOf(live(7, 8), [{ ids: [8] }, { ids: [7] }])).to.equal(1);
        expect(wvRcWorkOf(live(7, 8), [{ ids: [1] }, { ids: [3], ambiguous: [3, 7] }])).to.equal(1);
        expect(wvRcWorkOf(live(7), [{ ids: [3], ambiguous: [3, 7] }, { ids: [7] }]), "a match before a doubt").to.equal(1);
    });
    it("to none of them when none names it, or two do: never a guess", () => {
        expect(wvRcWorkOf(live(7, 8), [none, none])).to.equal(-1);
        expect(wvRcWorkOf(live(7, 8), [{ ids: [1] }, { ids: [2] }])).to.equal(-1);
        expect(wvRcWorkOf(live(7, 8), [none, none, { ids: [8] }]), "an item not chosen says nothing").to.equal(-1);
        expect(wvRcWorkOf(live(7), [{ ids: [7] }, { ids: [7] }])).to.equal(-1);
    });
    it("to none when the item chosen is not there now (in the trash, its group not synced)", () => {
        expect(wvRcWorkOf(live(0), [none, { ids: [5] }])).to.equal(-1);
        expect(wvRcWorkOf(live(0, 5), [none, { ids: [5] }])).to.equal(-1);
        expect(wvRcWorkOf(undefined, [{ ids: [5] }, none])).to.equal(-1);
    });

    const WHOLE = wvRcHash("Alder A, Birch B. J. Wet 1, 2 (2001); J. Dry 3, 4 (2002)."), SECOND = wvRcHash("Alder A, Birch B. J. Dry 3, 4 (2002).");
    const made = () => { const s = wvRcEmpty(); wvRcPut(s, who, 4, WHOLE, A, [B], T); return s; };
    it("moved once, whoever asks: the reader's reading and the background's at the same time", () => {
        const s = made(), c = wvRcFind(s, who, WHOLE)!;
        expect(wvRcMove(s, who, c, 5, SECOND)).to.equal(true);
        expect(wvRcMove(s, who, c, 5, SECOND)).to.equal(false);
        expect(s.choices).to.deep.equal([{ ...who, i: 5, h: SECOND, to: A, others: [B], t: T }]);
    });
    it("a choice made meanwhile on the new row wins, the old one goes", () => {
        const s = made(), c = wvRcFind(s, who, WHOLE)!, later = "2026-12-26T11:00:00.000Z";
        wvRcPut(s, who, 5, SECOND, B, [A], later);
        expect(wvRcMove(s, who, c, 5, SECOND)).to.equal(true);
        expect(s.choices).to.deep.equal([{ ...who, i: 5, h: SECOND, to: B, others: [A], t: later }]);
    });
    it("a choice replaced or taken back meanwhile is not brought back", () => {
        const s = made(), c = wvRcFind(s, who, WHOLE)!;
        wvRcPut(s, who, 4, WHOLE, B, [A], T);
        expect(wvRcMove(s, who, c, 5, SECOND)).to.equal(false);
        expect(s.choices.map((x) => [x.h, x.to])).to.deep.equal([[WHOLE, B]]);
        wvRcForget(s, who, WHOLE);
        expect(wvRcMove(s, who, c, 5, SECOND)).to.equal(false);
        expect(s.choices).to.deep.equal([]);
    });
});
