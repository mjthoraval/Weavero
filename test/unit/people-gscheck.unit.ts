// Is this Google Scholar profile theirs (gscheck140, MJT 2026-12-22 15:19: "Make sure that the user should confirm if the
// profile found is not sure. Could you use the publications on the profile to validate if it is the right one?")? The
// page as Scholar writes it (its markup read once from one public profile, 2026-12-22); every name and title is invented.
import { expect } from "chai";
import { WvPpRecord, wvPpAct, wvPpEdit, wvPpMerge, wvPpNewRecord, wvPpNormalizeRecord, wvPpShown } from "../../src/lib/people-record";
import { wvPpStoreDoc } from "../../src/lib/people-store";
import { WvPpScholarCheck, wvPpScholarAgainst, wvPpScholarAsks, wvPpScholarCheck, wvPpScholarNameFits, wvPpScholarNeed, wvPpScholarNot, wvPpScholarPage, wvPpScholarSettle, wvPpScholarVerdict } from "../../src/lib/people-gscheck";

const A = "AbCdEfGhIjKl", B = "ZyXwVuTsRqPo", D = "2026-12-22";
const T = Array.from({ length: 30 }, (_x, i) => "Invented study number " + (i + 1) + " of falling pebbles");
const row = (t: string) => `<tr class="gsc_a_tr"><td class="gsc_a_t"><a href="/citations?view_op=view_citation&amp;hl=en" class="gsc_a_at">${t}</a><div class="gs_gray">R Fewcombe</div><div class="gs_gray">Journal of Pebbles 4 (2), 7<span class="gs_oph">, 2019</span></div></td></tr>`;
const page = (name: string, titles: string[], il = "Reader, <a href=\"/citations?org=1\" class=\"gsc_prf_ila\">Wold University</a>") =>
    `<title>${name} - Google Scholar</title><style>.gsc_prf_il{x:y}#gsc_prf_in{z:0}</style><div id="gsc_prf_i"><div id="gsc_prf_inw"><div id="gsc_prf_in">${name}</div></div><div class="gsc_prf_il">${il}</div>`
    + `<div class="gsc_prf_il" id="gsc_prf_ivh">Verified email at example.org</div></div><table><tbody id="gsc_a_b">${titles.map(row).join("")}</tbody></table>`;
const rec = (last = "Fewcombe", first = "Rae T."): WvPpRecord => wvPpNewRecord("r1", last, first);
const fromWd = (r: WvPpRecord, id: string) => wvPpMerge(r, [{ fact: "scholar", value: id, source: "wikidata", status: "suggested" }], D);
const fromOrcid = (r: WvPpRecord, id: string) => wvPpMerge(r, [{ fact: "scholar", value: id, source: "orcid", status: "confirmed" }], D);
const check = (r: WvPpRecord, name: string, titles: string[], known: string[]): WvPpScholarCheck => wvPpScholarCheck(wvPpScholarPage(page(name, titles)), r, known, A, D);

describe("lib/people-gscheck -- the profile's first page", () => {
    it("its name, position and titles; entities and markup read", () => {
        expect(wvPpScholarPage(page("Rae Fewcombe", ["Pebbles &amp; <i>sand</i> &#8222;in&#8221; w&#xe9;ather", T[0]]))).to.deep.equal({
            name: "Rae Fewcombe", position: "Reader, Wold University", titles: ["Pebbles & sand „in” wéather", T[0]],
            about: { line: "Reader, Wold University", before: "Reader", org: "Wold University", after: "", web: "", topics: [] } });
        expect(wvPpScholarPage(page("Rae Fewcombe", [], "Unknown affiliation"))).to.deep.include({ position: "", titles: [] });
    });

    it("a robot check, a sign-in page, nothing: no page", () => {
        for (const h of ["", "<html>unusual traffic</html>", "<form>Please show you're not a robot</form>", "<style>#gsc_prf_in{x:y}</style>"]) expect(wvPpScholarPage(h), h).to.equal(null);
    });
    it("a character number past the last one: the page is read all the same", () => { expect(wvPpScholarPage(page("Rae Fewcombe", ["Drops &#9999999; on sand"]))!.titles).to.deep.equal(["Drops &#9999999; on sand"]); });
});

describe("lib/people-gscheck -- the name on it", () => {
    const fits = (name: string, last: string, first: string, forms: string[] = []) => {
        const r = wvPpNewRecord("r", last, first);
        for (const f of forms) wvPpEdit(r, "name.other", f, D);
        return wvPpScholarNameFits(name, r);
    };
    it("the same person, however it is written", () => {
        for (const [name, last, first] of [
            ["Rae Fewcombe", "Fewcombe", "Rae T."], ["Rae T. Fewcombe", "Fewcombe", "Rae"], ["R. Fewcombe", "Fewcombe", "Rae"], ["RT Fewcombe", "Fewcombe", "Rae Tamsin"],
            ["Fewcombe Rae", "Fewcombe", "Rae"], ["Dr. Rae Fewcombe, PhD", "Fewcombe", "Rae"], ["Prof. Rae Fewcombe", "Fewcombe", "R."], ["Zoë Ondřej", "Ondrej", "Zoe"],
            ["Ute van der Ondarra", "van der Ondarra", "Ute"], ["Ute van der Ondarra", "Ondarra", "Ute"], ["Ines Vale Marrow", "Vale Marrow", "Ines"],
            ["Xiaoming Quill", "Quill", "Xiao Ming"], ["Anne-Lise Quill", "Quill", "Annelise"], ["甲乙丙", "甲", "乙丙"], ["甲乙丙 (Ming Quill)", "Quill", "Ming"], ["Ming Quill (甲乙丙)", "甲", "乙丙"],
        ]) expect(fits(name, last, first), name + " / " + last + ", " + first).to.equal(true);
        expect(fits("Rae Marlow", "Fewcombe", "Rae", ["Marlow, Rae"]), "another form of the name").to.equal(true);
        for (const [name, last, first] of [["Md Fewcombe", "Fewcombe", "Md"], ["Dr. Md Fewcombe, PhD", "Fewcombe", "Md"], ["Md Rafiq Fewcombe", "Fewcombe", "Md Rafiq"], ["Rafiq Fewcombe, MD", "Fewcombe", "Rafiq"], ["Rae Ing", "Ing", "Rae"], ["Ing Rae", "Ing", "Rae"]])
            expect(fits(name, last, first), name + " / " + last + ", " + first).to.equal(true);
        expect([fits("Dr Fewcombe", "Fewcombe", "D."), fits("Dr Fewcombe", "Fewcombe", "Dorvin")], "a title is no first name").to.deep.equal([false, false]);
    });
    it("another person", () => {
        for (const [name, last, first] of [
            ["Ray Fewcombe", "Fewcombe", "Rae"], ["Tom Fewcombe", "Fewcombe", "Rae"], ["Rae Marlow", "Fewcombe", "Rae"], ["Fewcombe", "Fewcombe", "Rae"], ["Rae Fewcombe", "Fewcombe", ""],
            ["Fewcombe Research Group", "Fewcombe", "Rae"], ["", "Fewcombe", "Rae"], ["S. Fewcombe", "Fewcombe", "Rae"], ["甲丁", "甲", "乙丙"],
        ]) expect(fits(name, last, first), name + " / " + last + ", " + first).to.equal(false);
    });
    it("the institution after the name; a name that only begins or ends like theirs; a record without a first or a last name", () => {
        expect(fits("Rae Fewcombe, Wold University", "Fewcombe", "Rae")).to.equal(true);
        for (const [name, last, first] of [["Tom Rae", "Fewcombe", "Rae"], ["Rae Fewcombes", "Fewcombe", "Rae"], ["Fewcombe", "Fewcombe", ""], ["Rae", "", "Rae"], ["RaeFewcombe", "Fewcombe", "Rae"]])
            expect(fits(name, last, first), name + " / " + last + ", " + first).to.equal(false);
    });
});

describe("lib/people-gscheck -- the publications on it", () => {
    it("how many must be known: 5, or half of a short list, never under 3", () => {
        expect([1, 2, 3, 5, 6, 7, 8, 9, 10, 20].map(wvPpScholarNeed)).to.deep.equal([3, 3, 3, 3, 3, 4, 4, 5, 5, 5]);
    });

    it("sure: the name and enough titles, whatever their case, accents, dashes or markup", () => {
        const c = check(rec(), "Rae Fewcombe", T.slice(0, 20), [...T.slice(0, 18).map((t) => t.toUpperCase().replace(/ /g, " – ")), "Another one entirely"]);
        expect(c).to.deep.include({ user: A, date: D, name: "Rae Fewcombe", position: "Reader, Wold University", fits: true, shared: 18, listed: 20, known: 19, titles: T.slice(0, 20) });
        expect(wvPpScholarVerdict(c)).to.equal("sure");
        expect(wvPpScholarVerdict(check(rec(), "Rae Fewcombe", T.slice(0, 20), T.slice(15, 25)))).to.equal("sure");
        expect(wvPpScholarVerdict(check(rec(), "Rae Fewcombe", T.slice(0, 20), T.slice(16, 25)))).to.equal("few");
        expect(wvPpScholarVerdict(check(rec(), "Rae Fewcombe", T.slice(0, 4), T.slice(1, 9)))).to.equal("sure");
        expect(wvPpScholarVerdict(check(rec(), "Rae Fewcombe", T.slice(0, 2), T))).to.equal("few");
    });

    it("a close co-author's profile shares the titles, not the name", () => {
        expect(wvPpScholarVerdict(check(rec(), "Tom Marlow", T.slice(0, 20), T))).to.equal("name");
    });

    it("nothing to compare with, nothing listed, a page not shown", () => {
        expect(wvPpScholarVerdict(check(rec(), "Rae Fewcombe", T.slice(0, 20), []))).to.equal("nothing");
        expect(wvPpScholarVerdict(check(rec(), "Rae Fewcombe", [], T))).to.equal("nothing");
        expect(wvPpScholarVerdict(wvPpScholarCheck(null, rec(), T, A, D))).to.equal("refused");
        expect(wvPpScholarVerdict(wvPpScholarCheck(null, rec(), T, A, D, "error"))).to.equal("error");
    });

    it("a title anyone's list can hold is no evidence; one listed twice counts once", () => {
        const c = check(rec(), "Rae Fewcombe", ["Preface", "Editorial", "Erratum", "Introduction", T[0], T[0].toUpperCase(), T[1]], ["Preface", "Editorial", "Erratum", "Introduction", T[0]]);
        expect(c).to.include({ shared: 1, listed: 2 });
        // A Chinese title says much in few characters.
        expect(check(rec(), "Rae Fewcombe", ["液滴撞击深池"], ["液滴撞击深池"])).to.include({ shared: 1, listed: 1 });
    });
});

describe("lib/people-gscheck -- what is asked, what is kept", () => {
    const sure = (r: WvPpRecord) => check(r, "Rae Fewcombe", T.slice(0, 20), T.slice(0, 18));
    const users = (r: WvPpRecord, c?: Record<string, WvPpScholarCheck>) => wvPpScholarAsks(r, c || null).map((q) => q.user);

    it("from Wikidata alone: asked until the check is sure, which confirms it and says why", () => {
        const r = rec(); fromWd(r, A);
        expect(wvPpScholarAsks(r, null)).to.deep.equal([{ user: A, url: "https://scholar.google.com/citations?user=" + A, sources: ["wikidata"], check: null }]);
        const few = check(r, "Rae Fewcombe", T.slice(0, 20), T.slice(18, 30));
        expect(wvPpScholarSettle(r, few)).to.equal(false);
        expect(wvPpScholarAsks(r, { [A]: few })[0].check).to.equal(few);
        expect(wvPpScholarSettle(r, sure(r))).to.equal(true);
        expect(users(r)).to.deep.equal([]);
        expect(wvPpShown(r, "scholar")[0]).to.include({ value: A, why: "confirmed" });
        expect(r.lines[0].check).to.deep.equal({ n: 18, of: 20 });
        // Kept by the file, by a later look-up; the file's format is as it was.
        const back = wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!;
        fromWd(back, A);
        expect(back.lines.filter((l) => l.fact === "scholar")).to.have.length(1);
        expect(back.lines[0]).to.deep.include({ status: "confirmed", check: { n: 18, of: 20 } });
        expect(wvPpStoreDoc([r], null).v).to.equal(1);
        expect(wvPpNormalizeRecord({ ...r, lines: [{ ...r.lines[0], check: { n: "x", of: 2 } }] })!.lines[0]).to.not.have.property("check");
    });

    it("two of them: the sure one is kept, the other no longer asked about", () => {
        const r = rec(); fromWd(r, B); fromWd(r, A);
        expect(users(r)).to.have.members([A, B]);
        wvPpScholarSettle(r, sure(r));
        expect(users(r)).to.deep.equal([]);
        expect(wvPpShown(r, "scholar")[0].value).to.equal(A);
    });

    it("from ORCID: confirmed, asked about only when the name or the publications do not fit", () => {
        const r = rec(); fromOrcid(r, A);
        expect(users(r)).to.deep.equal([]);
        expect(users(r, { [A]: sure(r) })).to.deep.equal([]);
        expect(users(r, { [A]: wvPpScholarCheck(null, r, T, A, D) }), "a page not shown").to.deep.equal([]);
        expect(users(r, { [A]: check(r, "Rae Fewcombe", T.slice(0, 20), []) }), "nothing to compare").to.deep.equal([]);
        expect(users(r, { [A]: check(r, "Rae Fewcombe", T.slice(0, 20), T.slice(18, 21)) }), "too little to compare").to.deep.equal([]);
        expect(users(r, { [A]: check(r, "Rae Fewcombe", T.slice(0, 20), T.slice(18, 30)) }), "publications").to.deep.equal([A]);
        expect(users(r, { [A]: check(r, "Tom Marlow", T.slice(0, 20), T) }), "name").to.deep.equal([A]);
        expect(wvPpShown(r, "scholar")[0].why, "confirmed meanwhile").to.equal("confirmed");
    });

    it("the user's word ends it: yes, or no for good", () => {
        const bad = (r: WvPpRecord) => ({ [A]: check(r, "Tom Marlow", T.slice(0, 20), T) });
        const yes = rec(); fromOrcid(yes, A); wvPpAct(yes, "scholar", A, "keep");
        expect(users(yes, bad(yes))).to.deep.equal([]);
        const no = rec(); fromWd(no, A); wvPpScholarNot(no, A, D);
        expect(users(no, bad(no))).to.deep.equal([]);
        expect(no.lines.map((l) => l.status)).to.deep.equal(["rejected"]);
        // One pasted, then refused: the one they had stays, no source brings the other back.
        const p = rec(); wvPpEdit(p, "scholar", B, D); wvPpScholarNot(p, A, D);
        fromWd(p, A);
        expect(wvPpShown(p, "scholar")[0]).to.include({ value: B, why: "chosen" });
        expect(p.lines.filter((l) => l.value === A).every((l) => l.status === "rejected")).to.equal(true);
    });
    it("only the profile's own lines count; each confirmed one once with its sources; the user's word is not changed", () => {
        const bad = (r: WvPpRecord) => check(r, "Tom Marlow", T.slice(0, 20), T);
        const r = rec(); fromOrcid(r, A); wvPpEdit(r, "position", "Reader", D);
        expect(users(r, { [A]: bad(r) })).to.deep.equal([A]);
        const two = rec(); fromWd(two, B); fromWd(two, A); wvPpScholarSettle(two, sure(two));
        expect(users(two, { [A]: sure(two), [B]: bad(two) })).to.deep.equal([]);
        const m = rec(), l = (value: string, source: "orcid" | "wikidata") => ({ fact: "scholar", value, source, status: "confirmed" as const });
        m.lines.push(l(A, "orcid"), l(A, "wikidata"), l(B, "orcid"));
        expect(wvPpScholarAsks(m, { [A]: bad(m), [B]: bad(m) }).map((q) => [q.user, q.sources])).to.deep.equal([[A, ["orcid", "wikidata"]], [B, ["orcid"]]]);
        const mine = rec(); wvPpEdit(mine, "scholar", A, D);
        expect(wvPpScholarSettle(mine, sure(mine))).to.equal(true);
        expect(mine.lines.find((x) => x.fact === "scholar")!.status).to.equal("chosen");
        const no = rec(); fromWd(no, A); wvPpScholarNot(no, A, D);
        expect(wvPpScholarSettle(no, sure(no))).to.equal(false);
    });
});

describe("lib/people-gscheck -- \"probably not theirs\", said without opening anything (gsqrow141)", () => {
    const c = (more: Partial<WvPpScholarCheck>): WvPpScholarCheck => ({ user: "wvUnitAAAAAA", date: "2026-12-23", name: "Ines Marlow", position: "", fits: true, shared: 2, listed: 20, known: 40, titles: [], ...more });
    it("another name, or nothing in common with enough known; a few in common, a refused page or too few known: only not confirmed", () => {
        expect(wvPpScholarAgainst(c({ fits: false, shared: 20 })), "another name").to.equal(true);
        expect(wvPpScholarAgainst(c({ shared: 0 })), "nothing in common").to.equal(true);
        expect(wvPpScholarAgainst(c({})), "two in common").to.equal(false);
        expect(wvPpScholarAgainst(c({ shared: 0, known: 1 })), "too few known to tell").to.equal(false);
        expect(wvPpScholarAgainst(c({ none: "refused", name: "", fits: false, shared: 0, listed: 0 })), "refused").to.equal(false);
    });
});
