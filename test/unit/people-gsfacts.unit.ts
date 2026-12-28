// What a Google Scholar profile's page says of a researcher besides their figures (gsfacts140, MJT 2026-12-22 15:26: "Ok", to
// "should Weavero also import the position, institution, homepage and research topics from a Google Scholar profile?").
// The page's markup as Scholar writes it; every name, institution and address is invented.
import { expect } from "chai";
import { WvPpRecord, wvPpAct, wvPpEdit, wvPpMerge, wvPpNewRecord, wvPpNormalizeRecord, wvPpRecordIsV3, wvPpRecordIsV4, wvPpShown } from "../../src/lib/people-record";
import { WV_PP_STORE_V_MAX, wvPpStoreDoc, wvPpStoreReadOnly } from "../../src/lib/people-store";
import { wvPpScholarCheck, wvPpScholarLines, wvPpScholarNot, wvPpScholarPage, wvPpScholarTell, wvPpScholarBack, wvPpScholarGave } from "../../src/lib/people-gscheck";
import { wvPpConflicts, wvPpSearchHay } from "../../src/lib/people-list";

const A = "AbCdEfGhIjKl", B = "ZyXwVuTsRqPo", D = "2026-12-22";
const link = (org: string) => `<a href="/citations?view_op=view_org&amp;hl=en&amp;org=1" class="gsc_prf_ila">${org}</a>`;
const page = (il: string, more: { home?: string; topics?: string[] } = {}) =>
    `<div id="gsc_prf_i"><div id="gsc_prf_inw"><div id="gsc_prf_in">Rae Fewcombe</div></div><div class="gsc_prf_il">${il}</div>`
    + `<div class="gsc_prf_il" id="gsc_prf_ivh">Verified email at wold.example${more.home ? ` - <a href="${more.home}" rel="nofollow" class="gsc_prf_ila">Homepage</a>` : ""}</div>`
    + `<div class="gsc_prf_il" id="gsc_prf_int">${(more.topics || []).map((t) => `<a href="/citations?view_op=search_authors&amp;mauthors=label:x" class="gsc_prf_inta gs_ibl">${t}</a>`).join("")}</div></div>`;
const rec = (...orgs: string[]): WvPpRecord => {
    const r = wvPpNewRecord("r1", "Fewcombe", "Rae T.");
    if (orgs.length) wvPpMerge(r, orgs.map((value) => ({ fact: "institution", value, source: "openalex" as const, status: "suggested" as const })), "2026-12-01");
    return r;
};
const read = (r: WvPpRecord, il: string, more?: { home?: string; topics?: string[] }) => wvPpScholarLines(r, wvPpScholarPage(page(il, more))!.about, A, D);
const said = (r: WvPpRecord, il: string) => read(r, il).map((l) => l.fact + ": " + l.value);

describe("lib/people-gscheck -- the position and the institution of a profile", () => {
    it("the page's own link says which part is the institution", () => {
        expect(said(rec(), "Professor of Pebbles, " + link("Wold University"))).to.deep.equal(["position: Professor of Pebbles", "institution: Wold University"]);
        expect(said(rec(), "Reader, Dept. of Sand &amp; Silt, " + link("Wold University"))).to.deep.equal(["position: Reader, Dept. of Sand & Silt", "institution: Wold University"]);
        expect(said(rec(), link("Wold University"))).to.deep.equal(["institution: Wold University"]);
        // Words after the link: the position is the whole line.
        expect(said(rec(), "Reader, " + link("Wold University") + " and Fen Laboratory")).to.deep.equal(["position: Reader, Wold University and Fen Laboratory", "institution: Wold University"]);
    });
    it("no link: cut at an institution they already have, by its name or its short name, else the whole line is the position", () => {
        const known = "Wold University of Science and Technology";
        expect(said(rec(), "Professor of Pebbles, WUST")).to.deep.equal(["position: Professor of Pebbles, WUST"]);
        expect(said(rec(known), "Professor of Pebbles, WUST")).to.deep.equal(["position: Professor of Pebbles", "institution: " + known]);
        expect(said(rec(known), "Reader, Department of Sand, The Wold University of Science &amp; Technology")).to.deep.equal(["position: Reader, Department of Sand", "institution: " + known]);
        expect(said(rec(known), known + " (WUST)")).to.deep.equal(["institution: " + known]);
        expect(said(rec(known), "Professor at WUST")).to.deep.equal(["position: Professor at WUST"]);
        expect(said(rec(known), "Reader, Fen Laboratory")).to.deep.equal(["position: Reader, Fen Laboratory"]);
        // Not a short name: a word.
        expect(said(rec(known), "Reader, Wust")).to.deep.equal(["position: Reader, Wust"]);
        // The long name of an institution held by its short one.
        expect(said(rec("WUST"), "Reader, " + known)).to.deep.equal(["position: Reader", "institution: WUST"]);
    });
    it("a short name or another writing of an institution they have, or that their papers name, is written as that one, and makes no disagreement; another institution does", () => {
        for (const il of ["Reader, " + link("WUST"), "Reader, WUST", "Reader, " + link("Wold University of Science &amp; Technology (WUST)")]) {
            const r = rec("Wold University of Science and Technology");
            wvPpScholarTell(r, wvPpScholarPage(page(il))!.about, A, D);
            expect(wvPpConflicts(r), il).to.deep.equal([]);
            expect(wvPpShown(r, "institution").map((s) => [s.value, s.sources]), il).to.deep.equal([["Wold University of Science and Technology", ["scholar"]]]);
        }
        const r = rec("Wold University of Science and Technology");
        r.lines.forEach((l) => { if (l.fact === "institution") l.source = "orcid"; });
        wvPpScholarTell(r, wvPpScholarPage(page("Reader, " + link("Fen University")))!.about, A, D);
        expect(wvPpConflicts(r).map((c) => c.fact)).to.deep.equal(["institution"]);
        expect(wvPpShown(r, "institution")[0].value, "the value shown before stays").to.equal("Wold University of Science and Technology");
    });
    it("nothing said: nothing taken; the e-mail's domain never is", () => {
        expect(said(rec(), "Unknown affiliation")).to.deep.equal([]);
        expect(JSON.stringify(wvPpScholarPage(page("Reader", { home: "https://rae.example/", topics: ["Sand"] })))).to.not.contain("wold.example");
        expect(wvPpScholarLines(rec(), null, A, D)).to.deep.equal([]);
    });
});

describe("lib/people-gscheck -- the homepage and the research topics", () => {
    it("the homepage is a web page: http and https alone, never a link back to Google Scholar", () => {
        const web = (home: string) => read(rec(), "", { home }).map((l) => l.fact + ": " + l.value);
        expect(web("https://rae.example/~rf?a=1&amp;b=2")).to.deep.equal(["web: https://rae.example/~rf?a=1&b=2"]);
        expect(web("http://rae.example")).to.deep.equal(["web: http://rae.example"]);
        for (const bad of ["javascript:alert(1)", "/citations?x=1", "mailto:rae@rae.example", "file:///etc/passwd", "https://scholar.google.com/citations?user=x", "https://" + "a".repeat(600) + ".example"]) expect(web(bad), bad).to.deep.equal([]);
    });
    it("the topics: one value each, once each, none ever \"new\" nor a disagreement; found by the search; suggested, with the profile's address", () => {
        const r = rec();
        const p = (topics: string[]) => wvPpScholarPage(page("", { topics }))!.about;
        expect(wvPpScholarTell(r, p(["Sand &amp; Silt", "Slow water", "slow water"]), A, D)).to.equal(2);
        expect(wvPpScholarTell(r, p(["Slow water", "Wet pebbles"]), A, "2027-02-01")).to.equal(1);
        const ls = r.lines.filter((l) => l.fact === "topics");
        expect(ls.map((l) => [l.value, l.date, l.status, !!l.isNew, l.source])).to.deep.equal([
            // Gone from the page: kept with its old date, as every source's values are (wvPpMerge).
            ["Sand & Silt", "2026-12-22", "suggested", false, "scholar"], ["Slow water", "2027-02-01", "suggested", false, "scholar"], ["Wet pebbles", "2027-02-01", "suggested", false, "scholar"]]);
        expect(ls[0].url).to.equal("https://scholar.google.com/citations?user=" + A);
        expect(wvPpConflicts(r)).to.deep.equal([]);
        expect(wvPpSearchHay(r, "all")).to.contain("wet pebbles");
        expect(wvPpSearchHay(r, "name")).to.not.contain("pebbles");
    });
    it("the user's own values stand before them, and a value they removed does not come back", () => {
        const r = rec();
        wvPpEdit(r, "position", "Head of Pebbles", D);
        const about = wvPpScholarPage(page("Reader, " + link("Wold University"), { topics: ["Sand", "Silt"] }))!.about;
        wvPpScholarTell(r, about, A, D);
        expect(wvPpShown(r, "position").map((s) => s.value)).to.deep.equal(["Head of Pebbles"]);
        wvPpAct(r, "topics", "Silt", "reject");
        wvPpScholarTell(r, about, A, "2027-01-01");
        expect(wvPpShown(r, "topics").map((s) => s.value)).to.deep.equal(["Sand"]);
    });
});

describe("lib/people-gscheck -- whose values they are", () => {
    const about = wvPpScholarPage(page("Reader, " + link("Wold University"), { topics: ["Sand", "Silt"] }))!.about;
    it("the check keeps what the page's head says, so a later Yes needs no second request", () => {
        const c = wvPpScholarCheck(wvPpScholarPage(page("Reader, " + link("Wold University"), { topics: ["Sand"] })), rec(), [], A, D);
        expect(c.about && c.about.topics).to.deep.equal(["Sand"]);
        expect(wvPpScholarCheck(c, rec(), [], A, D).about, "compared again").to.deep.equal(c.about);
    });
    it("No to a profile, or another one theirs: its values go, but one the user kept", () => {
        const r = rec();
        wvPpEdit(r, "scholar", A, D);
        wvPpScholarTell(r, about, A, D);
        wvPpAct(r, "topics", "Sand", "keep");
        wvPpScholarNot(r, A, D);
        expect(r.lines.filter((l) => l.source === "scholar").map((l) => l.value)).to.deep.equal(["Sand"]);
        const r2 = rec();
        wvPpScholarTell(r2, about, A, D);
        wvPpScholarTell(r2, wvPpScholarPage(page("Fellow", { topics: ["Clay"] }))!.about, B, D);
        expect(r2.lines.filter((l) => l.source === "scholar").map((l) => l.value)).to.deep.equal(["Fellow", "Clay"]);
    });
    it("the choice undone, another profile refused, a value removed, a page read twice", () => {
        const has = (r: WvPpRecord) => r.lines.filter((l) => l.source === "scholar" && l.status !== "rejected").map((l) => l.value).sort();
        const other = (...topics: string[]) => wvPpScholarPage(page("Fellow", { topics }))!.about;
        const all = ["Reader", "Sand", "Silt", "Wold University"];
        const r = rec("Fen University"); wvPpScholarTell(r, about, A, D);
        const was = wvPpScholarGave(r);
        expect(was.map((l) => l.value).sort()).to.deep.equal(all);
        wvPpScholarTell(r, other("Clay"), B, D); wvPpScholarBack(r, was);
        expect(has(r)).to.deep.equal(all);
        wvPpScholarNot(r, B, D);
        expect(has(r), "No to another profile").to.deep.equal(all);
        wvPpAct(r, "topics", "Silt", "reject"); wvPpScholarBack(r, was);
        expect(has(r), "removed since").to.not.include("Silt");
        const topics = () => wvPpShown(r, "topics").map((s) => s.value);
        wvPpScholarTell(r, other("Silt", "Clay"), B, D);
        expect(topics(), "a refused profile's values are not shown").to.deep.equal([]);
        const C = "MnOpQrStUvWx"; r.lines.push({ fact: "scholar", value: C, source: "wikidata", status: "suggested" });
        wvPpScholarTell(r, other("Silt", "Clay"), C, D);
        expect(topics(), "a third profile: Clay, never the removed Silt").to.deep.equal(["Clay"]);
        const known = "Wold University of Science and Technology", k = rec(known);
        wvPpAct(k, "institution", known, "reject");
        expect(said(k, "Reader, WUST")).to.deep.equal(["position: Reader, WUST"]);
        const t = rec(); wvPpScholarTell(t, wvPpScholarPage(page("Reader, Fen Laboratory"))!.about, A, D);
        expect(said(t, "Reader, Fen Laboratory")).to.deep.equal(["position: Reader, Fen Laboratory"]);
        expect(other("Sand", "SAND", "", "x".repeat(121))!.topics).to.deep.equal(["Sand"]);
    });
});

describe("lib/people-store -- format 4: the user's word on a topic, or on a value of a profile", () => {
    const about = wvPpScholarPage(page("Reader, " + link("Wold University"), { topics: ["Sand"] }))!.about;
    const told = () => { const r = rec(); wvPpScholarTell(r, about, A, D); return r; };
    it("what the page alone gave leaves the format as it was: an older Weavero drops it, the next reading finds it again", () => {
        expect(wvPpStoreDoc([told()], null).v).to.equal(1);
    });
    it("a topic typed, kept or removed, a position kept: 4, which an older Weavero opens read-only and keeps whole", () => {
        const acts: Array<(r: WvPpRecord) => unknown> = [(r) => wvPpEdit(r, "topics", "Clay", D), (r) => wvPpAct(r, "topics", "Sand", "keep"), (r) => wvPpAct(r, "topics", "Sand", "reject"), (r) => wvPpAct(r, "position", "Reader", "keep")];
        for (const act of acts) {
            const r = told();
            act(r);
            const doc = wvPpStoreDoc([r], null);
            expect(doc.v).to.equal(4);
            expect(wvPpRecordIsV4(r)).to.equal(true);
            expect(wvPpRecordIsV3(r), "not format 3's rule").to.equal(false);
            expect(wvPpStoreReadOnly({ status: "ok", doc }), "this version writes it").to.equal("");
            const back = wvPpNormalizeRecord(JSON.parse(JSON.stringify(doc.people[0])))!;
            expect(back.lines).to.deep.equal(JSON.parse(JSON.stringify(r.lines)));
        }
        expect(WV_PP_STORE_V_MAX).to.equal(7);
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: 8, people: [] } })).to.equal("newer");
    });
});
