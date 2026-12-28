// What of a kept look-up is still theirs (the review of 2026-12-23, r3-lineage.md 2): lib/people-asked.ts. Invented people.
import { expect } from "chai";
import * as asked from "../../src/lib/people-asked";
import { WV_PP_YEAR_NONE, wvPpCutOf, wvPpYearRead, wvPpWalkNext } from "../../src/lib/people-rest";
import { WvPpLine, WvPpRecord, WvPpStatus, wvPpAct, wvPpNewRecord, wvPpNormalizeRecord, wvPpMatchLines } from "../../src/lib/people-record";
import { wvPpMergeInto } from "../../src/lib/people-list";
import { wvPpStoreFormat } from "../../src/lib/people-store";
import { wvPpWorks } from "../../src/lib/people-sources";

const { wvPpCacheOf, wvPpS2By } = asked;
const IA = "0000-0002-1825-0097", IB = "0000-0001-2345-6789", A = "A5000000001", B = "A5000000002";
const line = (fact: string, value: string, status: WvPpStatus = "suggested"): WvPpLine => ({ fact, value, source: "openalex", status, date: "2026-12-01" });
const rec = (...ls: WvPpLine[]) => { const r = wvPpNewRecord("pX", "Ondarra", "Ute"); r.lines.push(...ls); return r; };
// Two works of A, one of B, one of both, one whose authors are not kept.
const works = [{ id: "W1", aids: "5000000001 77" }, { id: "W2", aids: "- 5000000001" }, { id: "W3", aids: "5000000002" }, { id: "W4", aids: "5000000001 5000000002" }, { id: "W5" }];
type C = { works?: Array<{ id: string; aids?: string }>; worksBy?: string[]; worksCount?: number; epmc?: { by?: string; works: unknown[] }; grants?: Array<{ id: string }> };
const left = (r: ReturnType<typeof rec>, c: C) => (wvPpCacheOf(r, c).works || []).map((w) => w.id).join(" ");

describe("lib/people-asked", () => {
    it("a cache made while its file could not be read, and that file: the answers of both, the longer list of works", () => {
        const over = asked.wvPpCacheOver;
        const file = { v: 1, date: "2026-12-01T09:00:00Z", raw: { openalex: { A: 1 } }, asked: { s2: 1 }, works: [1, 2, 3], worksCount: 3, worksBy: ["A"], s2: { h: 4 } };
        expect(over(null, { v: 1 })).to.deep.equal({ v: 1 });
        expect(over(file, { v: 1, scholarChecks: { U: 1 } })).to.deep.equal({ ...file, worksDate: file.date, scholarChecks: { U: 1 } });
        const looked = over(file, { v: 1, date: "2026-12-24T09:00:00Z", raw: { orcid: 2 }, asked: { hal: 1 }, works: [9], worksCount: 3, worksFrom: 2020 }) as Record<string, unknown>;
        expect(looked).to.deep.equal({ ...file, date: "2026-12-24T09:00:00Z", worksDate: file.date, raw: { openalex: { A: 1 }, orcid: 2 }, asked: { s2: 1, hal: 1 } });
        const longer = over(file, { v: 1, works: [1, 2, 3, 4], worksCount: 4 }) as Record<string, unknown>;
        expect(longer.works).to.deep.equal([1, 2, 3, 4]);
        expect(longer.worksCount).to.equal(4);
    });

    it("Europe PMC's list only while the iD it was asked by is the record's", () => {
        const c: C = { epmc: { by: IA, works: [{}] } };
        const seen = (r: ReturnType<typeof rec>, x = c) => !!wvPpCacheOf(r, x).epmc;
        expect(seen(rec(line("orcid", IA)))).to.equal(true);
        expect(seen(rec(line("orcid", IA, "rejected")))).to.equal(false);
        expect(seen(rec(line("orcid", IB, "chosen"), line("orcid", IA, "alternative")))).to.equal(false);
        expect(seen(rec(line("orcid", IB), line("orcid", IA))), "one of two still standing").to.equal(true);
        const old: C = { epmc: { works: [{}] } };
        expect(seen(rec(line("orcid", IB, "chosen")), old), "an older cache: asked by the iD there now").to.equal(true);
        expect(seen(rec(line("orcid", IA, "rejected")), old)).to.equal(false);
    });

    it("OpenAlex's works: a rejected profile's go, one both sign stays, one whose authors are not known stays", () => {
        for (const c of [{ works, worksBy: [A, B], worksCount: 900 }, { works, worksCount: 900 }] as C[]) {
            expect(left(rec(line("openalex", A), line("openalex", B)), c)).to.equal("W1 W2 W3 W4 W5");
            const r = rec(line("openalex", A, "rejected"), line("openalex", B));
            expect(left(r, c)).to.equal("W3 W4 W5");
            expect(wvPpCacheOf(r, c).worksCount, "the total was for both").to.equal(3);
        }
    });

    // pplrev141c (2026-12-23): then the list counted as read to its end, and a work of theirs not read was said not to be in OpenAlex.
    it("a list that was cut: what was not read is still counted, at most what the profiles left have", () => {
        const by = (b: number) => ({ works, worksBy: [A, B], worksCount: 900, raw: { openalex: { [A]: { works_count: 700 }, [B]: { works_count: b } } } }) as C;
        const r = rec(line("openalex", A, "rejected"), line("openalex", B)), n = (c: C) => wvPpCacheOf(r, c).worksCount;
        expect(n(by(200))).to.equal(200);
        expect(n(by(5000)), "never more than what was left unread").to.equal(3 + (900 - 5));
        expect(n(by(2))).to.equal(3);
        expect(n({ ...by(200), worksCount: 5 }), "read to its end").to.equal(3);
        expect(wvPpCacheOf(rec(line("openalex", A, "rejected")), by(200)).worksCount).to.equal(0);
    });

    // The review of 2026-12-23 (j5-people-data.md 3): a profile added, restored or past the three asked for.
    it("a profile the list was never read by: never whole, no year of it", () => {
        const c = { works, worksBy: [A], worksCount: 5, worksFrom: 0 }, r = rec(line("openalex", A), line("openalex", B, "chosen"));
        expect(wvPpCutOf(wvPpCacheOf(r, c))).to.deep.equal({ read: 5, total: 0, from: WV_PP_YEAR_NONE, max: false, lack: 1 });
        expect(wvPpYearRead(2025, wvPpCutOf(wvPpCacheOf(r, c)))).to.equal(false);
        expect(wvPpCutOf(wvPpCacheOf(rec(line("openalex", A)), c))).to.equal(null);
        expect(wvPpCutOf(wvPpCacheOf(rec(line("openalex", B, "chosen")), { works: [], worksBy: [A] })), "and none of the first's works").to.deep.include({ read: 0, lack: 1 });
        expect(Object.keys(c), "the file does not say it").to.not.include("worksLack");
    });

    it("the list goes back as far as the profiles left do; one restored brings its own year back", () => {
        const c = { works, worksBy: [A, B], worksCount: 9, worksFrom: 2004, worksBack: { 5000000001: 0, 5000000002: 2004 }, raw: { openalex: { [A]: { works_count: 4 }, [B]: { works_count: 7 } } } };
        const cut = (...ls: WvPpLine[]) => wvPpCutOf(wvPpCacheOf(rec(...ls), c));
        expect(cut(line("openalex", A), line("openalex", B, "rejected"))).to.equal(null);
        expect(wvPpCacheOf(rec(line("openalex", A), line("openalex", B, "rejected")), c).worksCount, "and counts what it holds").to.equal(4);
        expect(cut(line("openalex", A), line("openalex", B))).to.deep.equal({ read: 5, total: 9, from: 2004, max: false });
        expect(cut(line("openalex", A, "rejected"), line("openalex", B))).to.deep.include({ total: 7, from: 2004 });
        expect(wvPpCutOf(wvPpCacheOf(rec(line("openalex", A, "rejected"), line("openalex", B)), { ...c, raw: {} })), "how many is not known").to.deep.include({ total: 0, from: 2004 });
    });

    // j6-people-data.md 2 (2026-12-23): the ids of its first 50 authors are kept.
    it("a rejected profile signs as the 51st author or later: its work goes, one both sign stays", () => {
        const page = (id: string, who: string[], crowd: number) => ({ id: "https://openalex.org/" + id, display_name: "Many hands " + id, authorships: [...Array.from({ length: crowd }, (_, i) => "A60000" + (100 + i)), ...who].map((a) => ({ author: { id: "https://openalex.org/" + a, display_name: "Signer " + a } })) });
        const read = (who: string[], ...ws: object[]) => wvPpWorks({ results: ws }, who);
        const c = { works: read([A, B], page("W1", [B], 60), page("W2", [A, B], 60), page("W3", [A], 3)), worksBy: [A, B], worksCount: 3, worksFrom: 0 };
        expect(c.works.map((w) => [w.own, String(w.aids).split(" ").length])).to.deep.equal([["5000000002", 50], ["5000000001 5000000002", 50], [undefined, 4]]);
        expect(left(rec(line("openalex", A), line("openalex", B, "rejected")), c)).to.equal("W2 W3");
        expect(left(rec(line("openalex", A, "rejected"), line("openalex", B)), c)).to.equal("W1 W2");
        expect(left(rec(line("openalex", A), line("openalex", B)), c)).to.equal("W1 W2 W3");
        // OpenAlex names 100 authors in a list: one asked by alone signs it, of two it is not known which.
        expect([read([B], page("W4", [], 100))[0].own, read([A, B], page("W4", [], 100))[0].own]).to.deep.equal(["5000000002", undefined]);
        // A list of before does not say: as it was, until the next look-up.
        expect(left(rec(line("openalex", A), line("openalex", B, "rejected")), { ...c, works: c.works.map((w) => ({ ...w, own: undefined })) })).to.equal("W1 W2 W3");
    });

    // j6-people-data.md 3: 1.3.x writes the list and its count again, and copies the rest.
    it("what was said of another list does not count: no work of it says its grants", () => {
        const kept = { worksCount: 900, worksFrom: 0, worksBack: { 5000000001: 0 }, worksBy: [A], worksDate: "2026-12-01", s2: { h: 9 } };
        const now = { ...kept, works: [{ id: "W1", year: 2020, gr: "" }, { id: "W2", year: 2019 }] };
        expect(asked.wvPpCacheOwn(now), "one read since says them").to.equal(now);
        const old = asked.wvPpCacheOwn({ ...kept, works: [{ id: "W1", year: 2020 }, { id: "W2", year: 2019 }] });
        expect(Object.keys(old).sort()).to.deep.equal(["s2", "works", "worksCount"]);
        expect(wvPpCutOf(old)).to.deep.include({ read: 2, total: 900, from: 2019 });
        for (const none of [null, {}, { ...kept, works: [] }, kept]) expect(asked.wvPpCacheOwn(none)).to.equal(none);
        // 1.3.x never wrote the three: the day is the one a look-up without its works kept for that very list.
        const day = { works: [{ id: "W1", year: 2020 }], worksCount: 900, date: "2026-12-23", worksDate: "2026-11-02" };
        expect(asked.wvPpCacheOwn(day), "its own day stays").to.equal(day);
    });

    it("no profile left of those asked by: none of the works", () => {
        for (const c of [{ works, worksBy: [A] }, { works }] as C[]) expect(left(rec(line("openalex", A, "rejected")), c)).to.equal("");
        expect(left(rec(line("openalex", B, "chosen")), { works, worksBy: [A] }), "another by hand, not looked up yet").to.equal("");
    });

    // joinrev141 (2026-12-23): the works of a rejected profile went, the grants those works name stayed.
    it("the grants the works name: gone with the last profile they were asked by, kept while one is left", () => {
        const grants = [{ id: "G1" }], of = (r: ReturnType<typeof rec>, c: C) => (wvPpCacheOf(r, c).grants || []).length;
        for (const c of [{ works, worksBy: [A], grants }, { works, grants }, { worksBy: [A], grants }] as C[]) {
            expect(of(rec(line("openalex", A)), c)).to.equal(1);
            expect(of(rec(line("openalex", A, "rejected")), c)).to.equal(0);
            expect(c.grants, "never erased").to.equal(grants);
        }
        expect(of(rec(line("openalex", A, "rejected"), line("openalex", B)), { works, worksBy: [A, B], grants })).to.equal(1);
        expect(of(rec(), { works, grants }), "a record without a profile's line").to.equal(1);
    });

    // pplrev141 (2026-12-23): a grant says, for each paper naming it, which of the profiles asked by wrote that paper.
    it("one of two profiles rejected: a grant only its papers name goes, one named by others' too counts those; \"signs\" is taken back", () => {
        const grants = [{ id: "G1", n: 3, asked: [A, B, A + " " + B], theirs: "signs", hold: { n: 3, of: 3, next: 0, lead: 3 } }, { id: "G2", n: 1, asked: [A] },
            { id: "G3", n: 2, asked: [B, B], theirs: "signs" }, { id: "G4", n: 2, asked: [A, B], theirs: "holder" }, { id: "G5", n: 9 }];
        const c = { works, worksBy: [A, B], grants } as unknown as C, r = rec(line("openalex", A, "rejected"), line("openalex", B));
        expect(wvPpCacheOf(r, c).grants).to.deep.equal([{ id: "G5", n: 9 }, { id: "G1", n: 2, asked: [B, A + " " + B], theirs: "" }, { id: "G3", n: 2, asked: [B, B], theirs: "signs" }, { id: "G4", n: 1, asked: [B], theirs: "holder" }]);
        expect(wvPpCacheOf(rec(line("openalex", A), line("openalex", B)), c)).to.equal(c);
        expect(c.grants).to.equal(grants);
        expect(grants[0].n, "never changed").to.equal(3);
    });

    // pplrev141d (2026-12-23): the works of a rejected profile went, the figures of the record those works had chosen stayed.
    it("Semantic Scholar's figures: only while a profile whose works chose that record is theirs", () => {
        type S = C & { s2?: { h: number; by?: string[] } };
        const has = (r: ReturnType<typeof rec>, c: S) => !!wvPpCacheOf(r, c).s2, s2 = { h: 9, by: [A] };
        for (const c of [{ works, worksBy: [A, B], s2 }, { worksBy: [B], s2 }, { s2 }] as S[]) {
            expect(has(rec(line("openalex", A), line("openalex", B)), c)).to.equal(true);
            expect(has(rec(line("openalex", A, "rejected"), line("openalex", B)), c), "chosen by the other's works").to.equal(false);
            expect(has(rec(line("openalex", A), line("openalex", B, "rejected")), c)).to.equal(true);
            expect(c.s2, "never erased").to.equal(s2);
        }
        for (const c of [{ works, worksBy: [A, B], s2: { h: 9 } }, { works, s2: { h: 9 } }, { works, worksBy: [A, B], s2: { h: 9, by: [] } }] as S[]) {
            expect(has(rec(line("openalex", A, "rejected"), line("openalex", B)), c), "it does not say whose: while one is left").to.equal(true);
            expect(has(rec(line("openalex", A, "rejected"), line("openalex", B, "rejected")), c)).to.equal(false);
        }
        expect(has(rec(), { s2: { h: 9 } }), "a record without a profile's line").to.equal(true);
        const off = { s2: { h: 9, id: "1" }, s2off: [{ id: "1" }] } as unknown as S;
        expect(has(rec(), off), "one the user rejected, asked for again by an older version").to.equal(false);
        expect(has(rec(), { ...off, s2: { h: 9, id: "2" } } as unknown as S), "another record").to.equal(true);
    });

    it("the profile whose works chose Semantic Scholar's record: the one most of the shared papers are from", () => {
        const p = (...ids: string[]) => ({ authors: ids.map((authorId) => ({ authorId })) });
        const ws = [{ doi: "10.5555/A1", aids: "5000000001 77" }, { doi: "10.5555/a2", aids: "5000000001" }, { doi: "10.5555/b1", aids: "5000000002" }, { doi: "10.5555/x" }];
        const dois = ["10.5555/a1", "10.5555/a2", "10.5555/b1", "10.5555/x"];
        expect(wvPpS2By([p("1"), p("1", "2"), p("1"), p("1")], dois, ws, "1", [A, B])).to.deep.equal([A]);
        expect(wvPpS2By([p("1"), p("2"), p("1"), null], dois, ws, "1", [A, B]), "as many of each").to.deep.equal([A, B]);
        expect(wvPpS2By([p("1"), p("1"), p("2"), p("2")], dois, ws, "2", [A, B])).to.deep.equal([B]);
        expect(wvPpS2By([null, null, null, p("1")], dois, ws, "1", [A, B]), "a paper whose authors are not kept").to.deep.equal([]);
    });

    it("nothing to hide: the cache itself; it is never changed", () => {
        for (const c of [null, undefined, {}, { works: [] }] as Array<C | null | undefined>) expect(wvPpCacheOf(rec(), c)).to.equal(c);
        const c: C = { works, worksCount: 5 };
        expect(wvPpCacheOf(rec(), c), "works of a record without a profile's line").to.equal(c);
        expect(wvPpCacheOf(rec(line("openalex", A)), c)).to.equal(c);
        wvPpCacheOf(rec(line("openalex", A, "rejected")), c);
        expect([c.works!.length, c.worksCount]).to.deep.equal([5, 5]);
    });

    // ---- "not theirs" on a Semantic Scholar record is in the record (j5 4) ----
    const fig = (id: string) => ({ id, name: "Ute Ondarra", url: "https://www.semanticscholar.org/author/" + id, h: 9, cites: 80, papers: 12, date: "2026-12-20", by: [A], shared: 3, of: 4, others: 1 });
    const again = (r: WvPpRecord) => wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!;
    const s2 = (r: WvPpRecord, id: string) => (wvPpCacheOf(r, { s2: fig(id) }) as { s2?: unknown }).s2;

    it("Semantic Scholar's record rejected: the record says so, read again and merged, with a cache that knows nothing", () => {
        const r = rec(line("openalex", A)), v = wvPpStoreFormat([r]);
        (r as { s2off?: unknown }).s2off = [fig("1"), { id: "<b>" }, null, fig("1"), { id: "3", url: "http://elsewhere.example/" }];
        const k = again(r);
        expect(k.s2off).to.deep.equal([fig("1"), { id: "3", name: "", url: "https://www.semanticscholar.org/author/3", h: 0, cites: 0, papers: 0, date: "" }]);
        expect(wvPpStoreFormat([k]), "older versions still write the file").to.equal(v);
        expect(s2(k, "1")).to.equal(undefined);
        expect(s2(k, "2")).to.not.equal(undefined);
        const keep = rec(line("openalex", A)), drop = again(k);
        expect(s2(keep, "1")).to.not.equal(undefined);
        drop.id = "pY";
        wvPpMergeInto(keep, drop);
        expect(s2(keep, "1"), "merged into another").to.equal(undefined);
        expect(wvPpMergeInto(again(k), drop).s2off).to.have.length(2);
    });

    it("a rejection only the cache has is taken over, once", () => {
        const r = rec(line("openalex", A)), c = { s2off: [fig("1")] };
        expect(asked.wvPpOldTaken(r, c)).to.equal(true);
        expect(asked.wvPpOldTaken(r, c)).to.equal(false);
        expect(s2(again(r), "1")).to.equal(undefined);
        expect(asked.wvPpS2Off(r, c).map((x) => x.id)).to.deep.equal(["1"]);
        expect(asked.wvPpOldTaken(r, null)).to.equal(false);
    });

    // ---- a line saved before its profiles were (j5 2) ----
    it("an old line: the profiles that gave it are read from the kept look-up", () => {
        const prof = (id: string, ...names: string[]) => ({ id: "https://openalex.org/" + id, display_name: "Ute Ondarra", display_name_alternatives: ["U. Both"], last_known_institutions: names.map((n) => ({ display_name: n, country_code: "NO" })) });
        const l = (fact: string, value: string): WvPpLine => ({ ...line(fact, value), url: "https://openalex.org/" + B });
        const old = () => rec({ ...line("openalex", A), url: "https://openalex.org/" + A }, l("openalex", B), l("institution", "Both U."), l("institution", "Two U."), l("country", "NO"), l("name.other", "U. Both"));
        const see = (r: WvPpRecord) => ["institution", "country", "name.other"].map((f) => wvPpMatchLines(r).filter((x) => x.fact === f && x.status !== "rejected").map((x) => x.value).join("|"));
        const cache = { raw: { openalex: { [A]: prof(A, "Both U."), [B]: prof(B, "Both U.", "Two U.") } } };
        const r = old();
        expect(asked.wvPpOldTaken(r, cache)).to.equal(true);
        expect(asked.wvPpOldTaken(r, cache)).to.equal(false);
        wvPpAct(r, "openalex", B, "reject");
        expect(see(r)).to.deep.equal(["Both U.", "NO", "U. Both"]);
        const late = old();
        wvPpAct(late, "openalex", B, "reject");
        expect(see(late), "nothing known: by its address, as before").to.deep.equal(["", "", ""]);
        asked.wvPpOldTaken(late, cache);
        expect(see(late), "rejected before this version").to.deep.equal(["Both U.", "NO", "U. Both"]);
        expect(asked.wvPpOldTaken(rec(l("openalex", B), l("country", "NO")), cache), "one profile: nothing to tell apart").to.equal(false);
    });
    it("an older cache: the record's other lines are no profile it was asked by", () => {
        expect(left(rec(line("openalex", A), line("institution", "Silt Institute")), { works, worksCount: 5 })).to.equal("W1 W2 W3 W4 W5");
    });
    it("a profile added to a list that was cut: it alone is read from its start, the first keeps its year", () => {
        const now = wvPpCacheOf(rec(line("openalex", A), line("openalex", B)), { works, worksBy: [A], worksCount: 9, worksFrom: 2004 });
        expect(wvPpWalkNext(now, [A, B], 3)).to.deep.equal({ who: [B], start: WV_PP_YEAR_NONE });
    });
    it("the profile left was read further back than the rejected one: the list goes back as far as it", () => {
        const cut = (back: number, count: number) => wvPpCutOf(wvPpCacheOf(rec(line("openalex", A), line("openalex", B, "rejected")),
            { works, worksBy: [A, B], worksCount: 9, worksFrom: 2004, worksBack: { 5000000001: back, 5000000002: 2004 }, raw: { openalex: { [A]: { works_count: count } } } }));
        expect(cut(0, 6), "to its end").to.equal(null);
        expect(cut(1990, 9)).to.deep.equal({ read: 4, total: 8, from: 1990, max: false });
    });
    it("an old line is left as it is with one profile alone, and when another source gave it", () => {
        const prof = (id: string) => ({ id: "https://openalex.org/" + id, display_name: "Ute Ondarra", last_known_institutions: [{ display_name: "Both U.", country_code: "NO" }] });
        const cache = { raw: { openalex: { [A]: prof(A), [B]: prof(B) } } };
        expect(asked.wvPpOldTaken(rec(line("openalex", A), line("institution", "Both U.")), cache)).to.equal(false);
        const two = rec(line("openalex", A), line("openalex", B), { ...line("institution", "Both U.", "confirmed"), source: "orcid" });
        expect(asked.wvPpOldTaken(two, cache)).to.equal(false);
        expect(two.lines[2]).to.not.have.property("of");
    });
});
