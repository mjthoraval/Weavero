// Node-tier unit tests for a researcher's Google Scholar profile as a fact of the record (ids140, MJT 2026-12-22
// 11:33 "Is there an automatic way to fill this information, and add it to the profile?"): its id read from Wikidata
// (P1960) and from the ORCID record's links, by the same status rules as the other identifiers; the user's own id never
// overwritten, a forgotten one never back. Every name and id here is invented.
import { expect } from "chai";
import {
    WV_PP_FACTS_SHOWN, WV_PP_ID_KEYS, WV_PP_ID_ROWS, wvPpAct, wvPpEdit, wvPpMerge, wvPpNewRecord, wvPpNormId, wvPpNormalizeRecord,
    wvPpRecordIs, wvPpRefOf, wvPpSame, wvPpScholarOf, wvPpShown,
} from "../../src/lib/people-record";
import type { WvPpLine, WvPpRecord } from "../../src/lib/people-record";
import { WV_PP_PROFILE_KEYS, wvPpProfileRead } from "../../src/lib/people-profiles";
import { wvPpFromOrcid, wvPpFromWikidata, wvPpScholarFindName, wvPpScholarFindURL, wvPpScholarId, wvPpWikidataQuery, wvPpScholarFigures } from "../../src/lib/people-sources";
import { wvPpConflicts, wvPpMergeInto } from "../../src/lib/people-list";
import { wvPpStoreDoc, wvPpStoreReadOnly } from "../../src/lib/people-store";

const A = "AbCdEfGhIjKl", B = "Zz_9-yXwVuTs", D = "2026-12-22";
const ORCID = "0000-0002-1825-0097";
const orcidRecord = (...urls: string[]) => ({
    person: { name: { "given-names": { value: "Ute" }, "family-name": { value: "Ondarra" } },
        "researcher-urls": { "researcher-url": urls.map((u) => ({ "url-name": "x", url: { value: u } })) } },
});
const lit = (value: string) => ({ type: "literal", value });
const wdRows = (...rows: Array<Record<string, string>>) => ({ results: { bindings: rows.map((r) => {
    const o: Record<string, unknown> = { p: { type: "uri", value: "http://www.wikidata.org/entity/Q999" } };
    for (const k of Object.keys(r)) { if (k === "pGs") Object.assign(o, { idp: { type: "uri", value: "http://www.wikidata.org/prop/direct/P1960" }, idv: lit(r[k]) }); else o[k] = lit(r[k]); }
    return o;
}) } });
const of = (lines: WvPpLine[]) => lines.filter((l) => l.fact === "scholar").map((l) => [l.value, l.source, l.status]);
const rec = (): WvPpRecord => wvPpNewRecord("p1", "Ondarra", "Ute", new Date("2026-12-22T10:00:00Z"));
const fromWd = (r: WvPpRecord, id: string) => wvPpMerge(r, wvPpFromWikidata(wdRows({ pGs: id }))!.lines, D);
const fromOrcid = (r: WvPpRecord, id: string) => wvPpMerge(r, wvPpFromOrcid(orcidRecord("https://scholar.google.com/citations?user=" + id), ORCID), D);

describe("lib/people-sources -- a Google Scholar profile from ORCID and Wikidata", () => {
    // wdmirror151 (2026-12-26): the mirror reads each OPTIONAL and each branch of a UNION on its own: one that did not name the
    // person was read for the whole of Wikidata, and the request ended in its 30 s limit.
    it("Wikidata's request names the person in each of its parts", () => {
        for (const [by, who] of [[{ qid: "Q42" }, "VALUES ?p { wd:Q42 }"], [{ orcid: ORCID }, "?p wdt:P496 \"" + ORCID + "\""]] as const) {
            const q = wvPpWikidataQuery(by)!, parts: string[] = [], open: number[] = [];
            for (let i = 0; i < q.length; i++) {
                if (q[i] === "{") open.push(i);
                else if (q[i] === "}") parts.push(q.slice(open.pop()! + 1, i).trim());
            }
            expect(open, "every bracket closed").to.deep.equal([]);
            // A list of values, and a group that holds groups only, read nothing themselves.
            const reads = parts.filter((x) => /[?|]/.test(x) && !x.startsWith("{") && !x.startsWith("OPTIONAL"));
            expect(reads.length).to.be.greaterThan(9);
            for (const x of reads) expect(x.startsWith(who), x).to.equal(true);
        }
    });
    it("the Wikidata query asks for it (P1960), beside the other ids; no other query", () => {
        const q = wvPpWikidataQuery({ orcid: ORCID })!;
        expect(q).to.match(/VALUES \?idp \{ wdt:P1960 [^}]*\} \?p \?idp \?idv/);
    });

    it("Wikidata's id: suggested, with the item as its source; two of them are two values; what is no id is left out", () => {
        const got = wvPpFromWikidata(wdRows({ pGs: A }, { pGs: A, pName: "Ute Ondarra" }))!;
        expect(of(got.lines)).to.deep.equal([[A, "wikidata", "suggested"]]);
        expect(got.lines.find((l) => l.fact === "scholar")!.url).to.include("Q999");
        expect(of(wvPpFromWikidata(wdRows({ pGs: A }, { pGs: B }))!.lines)).to.deep.equal([[A, "wikidata", "suggested"], [B, "wikidata", "suggested"]]);
        expect(of(wvPpFromWikidata(wdRows({ pGs: "short" }, { pGs: "much-too-long-to-be-one" }, {}))!.lines)).to.deep.equal([]);
    });

    it("ORCID's link: confirmed (the person's own word), its web page line kept; http, a country's address, more parameters", () => {
        for (const u of ["http://scholar.google.com/citations?user=" + A, "https://scholar.google.co.in/citations?hl=en&user=" + A + "&view_op=list_works", "https://scholar.google.fr/citations?user=" + A + "#x"]) {
            const got = wvPpFromOrcid(orcidRecord("https://example.org/me", u), ORCID);
            expect(of(got), u).to.deep.equal([[A, "orcid", "confirmed"]]);
            expect(got.filter((l) => l.fact === "web").map((l) => l.value), u).to.deep.equal(["https://example.org/me", u]);
        }
        // Another page of Scholar, another site, twelve letters that are no address: none.
        expect(of(wvPpFromOrcid(orcidRecord("https://scholar.google.com/scholar?q=x", "https://example.org/citations?user=" + A, "example12345"), ORCID))).to.deep.equal([]);
    });

    it("an address on the clipboard: only a profile's address, never twelve letters", () => {
        expect(wvPpProfileRead("  https://scholar.google.com/citations?user=" + A + "&hl=en ")).to.deep.equal({ key: "scholar", id: A });
        for (const t of [A, "", "see https://scholar.google.com/citations?user=" + A, "https://scholar.google.com/citations?user=" + A + "z"]) expect((wvPpProfileRead(t) || { id: "" }).id, t).to.equal("");
        expect(wvPpScholarId(A), "typed by hand, the bare id is one").to.equal(A);
    });

    it("the page that finds a profile by name, for the user's browser", () => {
        expect(wvPpScholarFindURL("Ute", "Ondarra & Co")).to.equal("https://scholar.google.com/citations?view_op=search_authors&mauthors=Ute%20Ondarra%20%26%20Co");
    });
});

describe("lib/people-record -- the Google Scholar profile as a fact", () => {
    it("a row of the Identifiers, never a key of who someone is, nor a row of the Facts", () => {
        expect([...WV_PP_ID_ROWS]).to.deep.equal([...WV_PP_ID_KEYS, "inspire", ...WV_PP_PROFILE_KEYS]);
        expect(WV_PP_ID_KEYS).to.not.include("scholar");
        expect(WV_PP_FACTS_SHOWN).to.not.include("scholar");
        const r = rec();
        fromWd(r, A);
        expect(wvPpRefOf(r)).to.not.have.property("scholar");
        expect(wvPpRecordIs(r, { scholar: A } as never)).to.equal(false);
    });

    it("its case counts (Google's ids differ by it), as typed or from the address", () => {
        expect(wvPpNormId("scholar", "https://scholar.google.com/citations?user=" + A)).to.equal(A);
        expect(wvPpNormId("scholar", "nope")).to.equal("");
        expect(wvPpSame("scholar", A, A)).to.equal(true);
        expect(wvPpSame("scholar", A, A.toLowerCase())).to.equal(false);
        expect(wvPpSame("orcid", "0000-0002-1825-009x", "0000-0002-1825-009X"), "the other ids as before").to.equal(true);
    });

    it("filled in by itself; the same id from both sources is one value; ORCID's word before Wikidata's", () => {
        const r = rec();
        expect(wvPpScholarOf(r)).to.equal("");
        fromWd(r, A);
        expect(wvPpScholarOf(r)).to.equal(A);
        expect(wvPpShown(r, "scholar")[0].why).to.equal("suggested");
        fromOrcid(r, A);
        expect(wvPpShown(r, "scholar")[0]).to.include({ why: "confirmed", source: "orcid", conflict: false });
        expect(wvPpShown(r, "scholar")[0].sources).to.have.members(["orcid", "wikidata"]);
    });

    it("two different ids: a disagreement like any other, both listed", () => {
        const r = rec();
        wvPpMerge(r, [...wvPpFromOrcid(orcidRecord("https://scholar.google.com/citations?user=" + A), ORCID), ...wvPpFromWikidata(wdRows({ pGs: B }))!.lines], D);
        expect(wvPpShown(r, "scholar")[0]).to.include({ value: A, conflict: true, values: 2 });
        const c = wvPpConflicts(r).find((x) => x.fact === "scholar")!;
        expect(c.values.map((v) => v.value)).to.deep.equal([A, B]);
    });

    // MJT 2026-12-22 15:18, a record with a middle initial: "It only searched the full name, so could not find the
    // profile". Google's search of the authors wants every word.
    it("the search by name: the first given name and the last name, the fewest sure words", () => {
        const cases: Array<[string, string, string, string]> = [
            ["Ute", "Ondarra", "Ute Ondarra", "as it is"],
            ["Ute K.", "Ondarra", "Ute Ondarra", "a middle initial"],
            ["Ute K", "Ondarra", "Ute Ondarra", "without its full stop"],
            ["Ute Maren", "Ondarra", "Ute Ondarra", "two given names"],
            ["K. Ute", "Ondarra", "Ute Ondarra", "an initial first"],
            ["Ute-Maren", "Ondarra", "Ute-Maren Ondarra", "a hyphenated one whole"],
            ["Ute-M.", "Ondarra", "Ute Ondarra", "its second part an initial"],
            ["U. K.", "Ondarra", "Ondarra", "initials only"],
            ["U.K.", "Ondarra", "Ondarra", "written together"],
            ["U.-K.", "Ondarra", "Ondarra", "hyphenated"],
            ["UK", "Ondarra", "Ondarra", "without full stops"],
            ["U", "Ondarra", "Ondarra", "one letter"],
            ["", "Ondarra", "Ondarra", "no given name"],
            ["UTE", "ONDARRA", "UTE ONDARRA", "a record all in capitals: a name"],
            ["Yu", "Ondarra", "Yu Ondarra", "a short name is no initials"],
            ["Ute K.", "van der Ondarra", "Ute van der Ondarra", "a particle"],
            ["Ute K.", "Ondarra Fewcombe", "Ute Ondarra Fewcombe", "a compound last name"],
            ["Zoë Ł.", "Öndärra", "Zoë Öndärra", "diacritics"],
            ["Xiao Ming", "Ondarra", "Xiao Ondarra", "two syllables written apart: the first"],
            ["Xiaoming", "Ondarra", "Xiaoming Ondarra", "together"],
            ["小明", "王", "小明 王", "in characters"],
            ["明", "王", "明 王", "one character is a name, not an initial"],
            ["  Ute   K. ", " Ondarra ", "Ute Ondarra", "spaces"],
        ];
        for (const [first, last, want, why] of cases) {
            expect(wvPpScholarFindName(first, last), why).to.equal(want);
            expect(wvPpScholarFindURL(first, last), why).to.equal("https://scholar.google.com/citations?view_op=search_authors&mauthors=" + encodeURIComponent(want));
        }
    });

    it("the id the user gave is never overwritten; another one from a source comes in as an alternative, new", () => {
        const r = rec();
        wvPpEdit(r, "scholar", "https://scholar.google.com/citations?user=" + A, D);
        fromWd(r, B); fromOrcid(r, B);
        expect(wvPpScholarOf(r)).to.equal(A);
        expect(wvPpShown(r, "scholar")[0].why).to.equal("chosen");
        expect(of(r.lines)).to.deep.equal([[A, "me", "chosen"], [B, "wikidata", "alternative"], [B, "orcid", "alternative"]]);
    });

    it("a forgotten id never comes back, from either source, at any update; given again by hand, it does", () => {
        const r = rec();
        fromWd(r, A);
        wvPpAct(r, "scholar", A, "reject");
        expect(wvPpScholarOf(r)).to.equal("");
        fromWd(r, A); fromOrcid(r, A);
        expect(wvPpScholarOf(r), "the next update").to.equal("");
        const back = wvPpNormalizeRecord(JSON.parse(JSON.stringify(wvPpStoreDoc([r], null))).people[0])!;
        fromOrcid(back, A);
        expect(wvPpScholarOf(back), "after a restart").to.equal("");
        wvPpEdit(back, "scholar", A, D);
        expect(wvPpScholarOf(back)).to.equal(A);
        // The user's own id forgotten: the same.
        const m = rec();
        wvPpEdit(m, "scholar", A, D);
        wvPpAct(m, "scholar", A, "reject");
        fromWd(m, A);
        expect(wvPpScholarOf(m)).to.equal("");
    });

    it("a record of before (the field `scholar`, only the prompt wrote it): the user's own id", () => {
        const old = { ...rec(), scholar: A };
        const r = wvPpNormalizeRecord(old)!;
        expect(r).to.not.have.property("scholar");
        expect(of(r.lines)).to.deep.equal([[A, "me", "chosen"]]);
        const both = wvPpNormalizeRecord({ ...rec(), scholar: A, lines: [{ fact: "scholar", value: B, source: "wikidata", status: "suggested" }] })!;
        expect(of(both.lines)).to.deep.equal([[B, "wikidata", "alternative"], [A, "me", "chosen"]]);
        expect(wvPpNormalizeRecord({ ...rec(), scholar: "short" })!.lines).to.deep.equal([]);
    });

    it("two records merged: the profile goes with them, the one kept first", () => {
        const keep = rec(), drop = { ...rec(), id: "p2" } as WvPpRecord;
        drop.lines = [];
        wvPpEdit(drop, "scholar", B, D);
        wvPpMergeInto(keep, drop);
        expect(wvPpScholarOf(keep)).to.equal(B);
        const k2 = rec();
        wvPpEdit(k2, "scholar", A, D);
        wvPpMergeInto(k2, drop);
        expect(wvPpScholarOf(k2), "keep's own").to.equal(A);
    });
});

describe("lib/people-store -- the file's format with a Scholar profile", () => {
    it("a profile found by itself leaves the format as it was (an older Weavero drops it, the next update finds it again)", () => {
        const r = rec();
        fromWd(r, A); fromOrcid(r, B);
        expect(wvPpStoreDoc([r], null).v).to.equal(1);
    });

    it("the user's word on one (given, kept, forgotten) is format 3: an older Weavero opens it read-only instead of losing it", () => {
        const given = rec(), kept = rec(), gone = rec();
        wvPpEdit(given, "scholar", A, D);
        fromWd(kept, A); wvPpAct(kept, "scholar", A, "keep");
        fromWd(gone, A); wvPpAct(gone, "scholar", A, "reject");
        for (const r of [given, kept, gone]) {
            const doc = wvPpStoreDoc([rec(), r], null);
            expect(doc.v).to.equal(3);
            expect(wvPpStoreReadOnly({ status: "ok", doc })).to.equal("");
        }
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: 8, people: [] } })).to.equal("newer");
    });
    it("the figures of a profile's page, the All column; a page without the whole table: none", () => {
        const page = (...n: string[]) => "<style>.x{}</style><table id=\"gsc_rsb_st\"><tr>" + n.map((x) => "<td class=\"gsc_rsb_std\">" + x + "</td>").join("") + "</tr></table>";
        expect(wvPpScholarFigures(page("1,234", "600", "17", "12", "25", "14"), A, D)).to.deep.equal({ user: A, cites: 1234, h: 17, i10: 25, date: D });
        for (const no of ["", "<p>Please show you're not a robot</p>", page("1234", "600", "17", "12")]) expect(wvPpScholarFigures(no, A, D), no).to.equal(null);
    });
});
