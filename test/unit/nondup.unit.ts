// Node-tier unit tests for src/lib/nondup.ts: "Not Duplicates" -- the store, the
// A-B-C regrouping, the Zoplicate format (the in-Zotero guard is test/nondup.spec.js).
import { expect } from "chai";
import {
    wvNdPair, wvNdPairId, wvNdEmptyStore, wvNdParseStore, wvNdMark, wvNdUnmark, wvNdCount, wvNdPairsAmong,
    wvNdIdPair, wvNdRegroup, wvNdRegroupSet, wvNdSameValuePairs, wvNdDoiKey, wvNdMergeSets, wvNdComponents,
    wvNdToZoplicate, wvNdParseZoplicate, wvNdImport, wvNdLibKeyOf, wvNdLibKeyOk, wvNdStoreFromRead,
} from "../../src/lib/nondup";

const A = 1, B = 2, C = 3, D = 4;
const marks = (...ps: Array<[number, number]>) => new Set(ps.map(([x, y]) => wvNdIdPair(x, y)));

describe("lib/nondup — pairs and the store", () => {
    // Review r3 (2026-12-23), finding 8: each pair added was compared with every stored one
    // (5,050 pairs: about 1.4 s, the interface frozen; 20,100: about 20 s). FAILS before the fix.
    it("200 items marked at once, and that store read at start, stay quick; a pair added twice still counts once", function () {
        this.timeout(120000);
        const keys = Array.from({ length: 201 }, (_, i) => "K" + String(i).padStart(7, "0"));
        const s = wvNdEmptyStore();
        const t0 = performance.now();
        expect(wvNdMark(s, "u", keys, "2026-01-02")).to.have.length(20100);
        const back = wvNdParseStore(JSON.parse(JSON.stringify(s)))!;
        expect(performance.now() - t0).to.be.below(3000);
        expect(wvNdCount(back)).to.equal(20100);
        expect(wvNdMark(back, "u", keys, "2026-01-01")).to.have.length(0);
        expect(back.libraries.u.pairs[0].t).to.equal("2026-01-01", "the earlier date is kept");
        // After a removal, and after a change of the list by hand, a pair is found all the same.
        wvNdUnmark(back, "u", [keys[0], keys[1]]);
        expect(wvNdMark(back, "u", [keys[0], keys[1]], "2026-01-03")).to.have.length(1);
        back.libraries.u.pairs.push({ a: "ZZZZ1111", b: "ZZZZ2222" });
        expect(wvNdMark(back, "u", ["ZZZZ1111", "ZZZZ2222"], "2026-01-03")).to.have.length(0);
    });

    it("a pair is sorted; same key twice or a bad key is no pair", () => {
        expect(wvNdPair("ZZZZ2222", "AAAA1111")).to.deep.equal({ a: "AAAA1111", b: "ZZZZ2222" });
        expect(wvNdPair("AAAA1111", "AAAA1111")).to.equal(null);
        expect(wvNdPair("AAAA1111", "../etc")).to.equal(null);
        expect(wvNdPair("AAAA1111", 42)).to.equal(null);
        expect(wvNdPairId("B", "A")).to.equal(wvNdPairId("A", "B"));
    });
    it("marking 3 items stores 3 pairs; marking again adds none", () => {
        const s = wvNdEmptyStore();
        expect(wvNdMark(s, "u", ["K1", "K2", "K3"], "2026-12-04T09:00:00Z")).to.have.length(3);
        expect(wvNdMark(s, "u", ["K2", "K1"], "2026-12-05T09:00:00Z")).to.have.length(0);
        expect(wvNdCount(s)).to.equal(3);
        expect(s.libraries.u.pairs.every((p) => p.a < p.b)).to.equal(true);
    });
    it("a bad library key marks nothing", () => {
        const s = wvNdEmptyStore();
        expect(wvNdMark(s, "1", ["K1", "K2"], "t")).to.have.length(0);
        expect(wvNdLibKeyOk("g123")).to.equal(true);
        expect(wvNdLibKeyOk("g0")).to.equal(false);
    });
    it("Remove Mark removes the pairs among the selection only; an empty library goes", () => {
        const s = wvNdEmptyStore();
        wvNdMark(s, "u", ["K1", "K2", "K3"], "t");
        expect(wvNdUnmark(s, "u", ["K1", "K2"])).to.have.length(1);
        expect(wvNdCount(s)).to.equal(2);
        wvNdUnmark(s, "u", ["K1", "K2", "K3"]);
        expect(s.libraries).to.not.have.property("u");
    });
    it("the store read back: bad pairs dropped, duplicates merged with the earliest date", () => {
        const s = wvNdParseStore({
            format: "weavero-nondup", version: 1, libraries: {
                u: { pairs: [{ a: "K2", b: "K1", t: "2026-12-05" }, { a: "K1", b: "K2", t: "2026-12-04" }, { a: "K1", b: "K1" }, { a: "K1" }] },
                "not-a-lib": { pairs: [{ a: "K1", b: "K2" }] },
            },
        });
        expect(s).to.not.equal(null);
        expect(s!.libraries.u.pairs).to.deep.equal([{ a: "K1", b: "K2", t: "2026-12-04" }]);
        expect(Object.keys(s!.libraries)).to.deep.equal(["u"]);
    });
    it("a file of another format is refused (null), not read as empty", () => {
        expect(wvNdParseStore({ format: "zoplicate-nonduplicates", version: 1, libraries: [] })).to.equal(null);
        expect(wvNdParseStore(null)).to.equal(null);
        expect(wvNdParseStore("x")).to.equal(null);
    });
    it("a corrupt file that could not be moved aside is never written over (review 2026-12-04)", () => {
        expect(wvNdStoreFromRead({ status: "parse-error" }).readOnly).to.equal(true);
        expect(wvNdStoreFromRead({ status: "parse-error", movedTo: "/d/nondup.json.corrupt-1" }).readOnly).to.equal(false);
        expect(wvNdStoreFromRead({ status: "io-error" }).readOnly).to.equal(true);
        expect(wvNdStoreFromRead({ status: "missing" }).readOnly).to.equal(false);
        expect(wvNdStoreFromRead({ status: "ok", doc: { format: "other" } }).readOnly).to.equal(true);
        const ok = wvNdStoreFromRead({ status: "ok", doc: { format: "weavero-nondup", version: 1, libraries: { u: { pairs: [{ a: "K1", b: "K2" }] } } } });
        expect(ok.readOnly).to.equal(false);
        expect(wvNdCount(ok.store)).to.equal(1);
    });
    it("a later version's file: nothing read, never written over", () => {
        const r = wvNdStoreFromRead({ status: "ok", doc: { format: "weavero-nondup", version: 2, libraries: { u: { pairs: [{ a: "K1", b: "K2" }] } } } });
        expect([r.readOnly, wvNdCount(r.store)]).to.deep.equal([true, 0]);
    });
    it("pairs among a list: n(n-1)/2, duplicates ignored", () => {
        expect(wvNdPairsAmong(["a", "b", "c", "d", "a"])).to.have.length(6);
    });
});

describe("lib/nondup — the A-B-C regrouping (plan section 4)", () => {
    const all3: Array<[number, number]> = [[A, B], [A, C], [B, C]];
    it("A, B, C same title, A-B marked: {A, C}", () => {
        expect(wvNdRegroup([[A, B, C]], all3, marks([A, B]))).to.deep.equal([[A, C]]);
    });
    it("then A-C marked too: {B, C}", () => {
        expect(wvNdRegroup([[A, B, C]], all3, marks([A, B], [A, C]))).to.deep.equal([[B, C]]);
    });
    it("same DOI (Zotero records A-B, A-C only), A-B and A-C marked: B-C put back keeps {B, C}", () => {
        const doi = new Map([[A, wvNdDoiKey(" 10.1/x ")], [B, wvNdDoiKey("10.1/X")], [C, wvNdDoiKey("10.1/x")]]);
        const links: Array<[number, number]> = [[A, B], [A, C], ...wvNdSameValuePairs(doi)];
        expect(wvNdRegroup([[A, B, C]], links, marks([A, B], [A, C]))).to.deep.equal([[B, C]]);
        // Without the star's pairs the true pair would be lost:
        expect(wvNdRegroup([[A, B, C]], [[A, B], [A, C]], marks([A, B], [A, C]))).to.deep.equal([]);
    });
    it("the whole set marked: nothing", () => {
        expect(wvNdRegroup([[A, B, C]], all3, marks([A, B], [A, C], [B, C]))).to.deep.equal([]);
    });
    it("a set without a marked pair is untouched; a mark across two sets touches neither", () => {
        expect(wvNdRegroup([[A, B], [C, D]], [[A, B], [C, D]], marks([A, C]))).to.deep.equal([[A, B], [C, D]]);
    });
    it("no shown set ever holds a marked pair (every subset of marks on 4 items)", () => {
        const items = [1, 2, 3, 4];
        const allPairs: Array<[number, number]> = [];
        for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) allPairs.push([items[i], items[j]]);
        for (let mask = 0; mask < 1 << allPairs.length; mask++) {
            const m = marks(...allPairs.filter((_, k) => mask & (1 << k)));
            const groups = wvNdRegroup([items], allPairs, m);
            for (const g of groups) {
                expect(g.length).to.be.greaterThan(1);
                for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) expect(m.has(wvNdIdPair(g[i], g[j]))).to.equal(false);
            }
        }
    });
    it("an item with no mark of its own stays (review 2026-12-04: placed before its links' group)", () => {
        // X=1, W=2, Y=3, Z1..Z3=4..6, M=7; M-W marked. Y has links to the Zi only and no mark.
        const links: Array<[number, number]> = [[1, 2], [1, 4], [1, 5], [1, 6], [1, 7], [2, 4], [2, 5], [2, 6], [3, 4], [3, 5], [3, 6]];
        expect(wvNdRegroupSet([1, 2, 3, 4, 5, 6, 7], links, marks([7, 2]))).to.deep.equal([[1, 2, 3, 4, 5, 6]]);
    });
    it("a mark between two leaves of one hub does not split the other hub away (review 2026-12-04)", () => {
        // Hubs 1 and 2 joined through 9; only 3-4 marked: 4 leaves, the rest stays one set.
        const links: Array<[number, number]> = [[1, 3], [1, 4], [1, 5], [2, 6], [2, 7], [2, 8], [1, 9], [2, 9]];
        expect(wvNdRegroupSet([1, 2, 3, 4, 5, 6, 7, 8, 9], links, marks([3, 4]))).to.deep.equal([[1, 2, 3, 5, 6, 7, 8, 9]]);
    });
    it("deterministic: the input order of links does not change the groups", () => {
        const l1: Array<[number, number]> = [[A, B], [A, C], [B, C], [C, D]];
        const l2 = l1.slice().reverse();
        expect(wvNdRegroupSet([D, C, B, A], l1, marks([A, B]))).to.deep.equal(wvNdRegroupSet([A, B, C, D], l2, marks([A, B])));
    });
    it("ISBN-13 pairs: every pair of the same value; empty values ignored", () => {
        const v = new Map([[1, "978X"], [2, "978X"], [3, "978X"], [4, ""]]);
        expect(wvNdSameValuePairs(v)).to.deep.equal([[1, 2], [1, 3], [2, 3]]);
    });
    it("a DOI not starting 10. is no DOI key", () => {
        expect(wvNdDoiKey("doi:10.1/x")).to.equal("");
        expect(wvNdDoiKey(null)).to.equal("");
    });
    it("an item linked to two groups goes to the one it has more links with", () => {
        // 1-4 marked; 7 has one link to 1's group, two to 4's.
        const links: Array<[number, number]> = [[1, 2], [1, 3], [1, 7], [4, 5], [4, 6], [5, 6], [4, 7], [5, 7]];
        expect(wvNdRegroupSet([1, 2, 3, 4, 5, 6, 7], links, marks([1, 4]))).to.deep.equal([[1, 2, 3], [4, 5, 6, 7]]);
    });
    it("a link of an item to itself, a marked one, or one to an item outside the set counts for nothing", () => {
        expect(wvNdRegroupSet([1, 2, 3], [[1, 3], [2, 3], [2, 2]], marks([1, 2]))).to.deep.equal([[1, 3]]);
        expect(wvNdRegroupSet([1, 2, 3, 4], [[1, 3], [2, 3], [1, 2], [2, 4]], marks([1, 2], [2, 4]))).to.deep.equal([[1, 3]]);
        expect(wvNdRegroupSet([1, 2, 3], [[1, 3], [2, 3], [2, 9]], marks([1, 2]))).to.deep.equal([[1, 3]]);
    });
    it("marked again later: the first date stays; a pair removed can be marked again, the others not twice", () => {
        const s = wvNdEmptyStore();
        wvNdMark(s, "u", ["K1", "K2", "K3"], "2026-12-04");
        wvNdMark(s, "u", ["K1", "K2", "K3"], "2026-12-05");
        expect(s.libraries.u.pairs.map((p) => p.t)).to.deep.equal(["2026-12-04", "2026-12-04", "2026-12-04"]);
        wvNdUnmark(s, "u", ["K1", "K2"]);
        expect(wvNdMark(s, "u", ["K1", "K2", "K3"], "2026-12-06")).to.have.length(1);
        expect(wvNdCount(s)).to.equal(3);
    });
    it("two marks that meet in their second item are one group", () => {
        expect(wvNdComponents([[1, 2], [3, 2]])).to.deep.equal([[1, 2, 3]]);
    });
    it("a set no mark touches needs no links; a set of one is not shown", () => {
        expect(wvNdRegroup([[1, 2], [3, 4], [5]], [], marks([1, 3]))).to.deep.equal([[1, 2], [3, 4]]);
    });
    it("version 0 is no store; group 0 is no library", () => {
        expect(wvNdParseStore({ format: "weavero-nondup", version: 0, libraries: {} })).to.equal(null);
        for (const g of [0, -5, ""]) expect(wvNdLibKeyOf("group", g), String(g)).to.equal(null);
    });
});

describe("lib/nondup — Not Duplicates and Both", () => {
    it("Not Duplicates: groups by their marks (A-B and B-D = one group)", () => {
        expect(wvNdMergeSets([], [[A, B], [B, D]])).to.deep.equal([[A, B, D]]);
    });
    it("Both: Zotero's sets plus the marked pairs it no longer joins, merged where they touch", () => {
        expect(wvNdMergeSets([[A, B]], [[B, C], [D, 5]])).to.deep.equal([[A, B, C], [D, 5]]);
    });
    it("components: groups of one dropped, sorted", () => {
        expect(wvNdComponents([[3, 3], [5, 4]])).to.deep.equal([[4, 5]]);
    });
});

describe("lib/nondup — Zoplicate's format", () => {
    it("round trip: export, parse, import gives the same pairs", () => {
        const s = wvNdEmptyStore();
        wvNdMark(s, "u", ["K1", "K2", "K3"], "t");
        wvNdMark(s, "g123", ["G1", "G2"], "t");
        const f = wvNdToZoplicate(s, (lk) => (lk === "u" ? "My Library" : "Test group"), "2026-12-04T10:00:00.000Z");
        expect(f.format).to.equal("zoplicate-nonduplicates");
        expect(f.version).to.equal(1);
        expect(f.libraries.map((l) => [l.libraryType, l.groupID])).to.deep.equal([["user", null], ["group", 123]]);
        expect(f.libraries[0].pairs[0]).to.have.keys(["key1", "key2"]);
        const back = wvNdEmptyStore();
        const r = wvNdImport(back, wvNdParseZoplicate(JSON.parse(JSON.stringify(f))), "t");
        expect(r).to.deep.equal({ added: 4, already: 0 });
        expect(back.libraries.u.pairs.map((p) => p.a + p.b)).to.deep.equal(s.libraries.u.pairs.map((p) => p.a + p.b));
        expect(f.libraries.map((l) => l.libraryName)).to.deep.equal(["My Library", "Test group"]);
    });
    it("import merges, never replaces: pairs already there are counted", () => {
        const s = wvNdEmptyStore();
        wvNdMark(s, "u", ["K1", "K2"], "t");
        const r = wvNdImport(s, wvNdParseZoplicate({ format: "zoplicate-nonduplicates", version: 1, libraries: [
            { libraryType: "user", groupID: null, libraryName: "", pairs: [{ key1: "K2", key2: "K1" }, { key1: "K1", key2: "K9" }] },
        ] }), "t2");
        expect(r).to.deep.equal({ added: 1, already: 1 });
        expect(wvNdCount(s)).to.equal(2);
    });
    it("a library not on this computer and keys of absent items are KEPT (they may come by sync)", () => {
        const p = wvNdParseZoplicate({ format: "zoplicate-nonduplicates", version: 1, libraries: [
            { libraryType: "group", groupID: 999999, libraryName: "Elsewhere", pairs: [{ key1: "X1", key2: "X2" }] },
        ] });
        const s = wvNdEmptyStore();
        wvNdImport(s, p, "t");
        expect(s.libraries.g999999.pairs).to.have.length(1);
    });
    it("bad libraries and bad pairs are counted, the rest read", () => {
        const p = wvNdParseZoplicate({ format: "zoplicate-nonduplicates", version: 1, libraries: [
            { libraryType: "feed", groupID: 1, pairs: [] },
            { libraryType: "group", groupID: null, pairs: [] },
            { libraryType: "user", groupID: null, pairs: [{ key1: "K1", key2: "K1" }, { key1: "K1" }, { key1: "K1", key2: "K2" }] },
        ] });
        expect(p.badLibraries).to.equal(2);
        expect(p.badPairs).to.equal(2);
        expect(p.libraries[0].pairs).to.have.length(1);
        expect(wvNdLibKeyOf("group", "42")).to.equal("g42");
    });
    it("a malformed file is refused whole", () => {
        expect(() => wvNdParseZoplicate({ format: "other", libraries: [] })).to.throw();
        expect(() => wvNdParseZoplicate({ format: "zoplicate-nonduplicates" })).to.throw();
        expect(() => wvNdParseZoplicate(null)).to.throw();
    });
});
