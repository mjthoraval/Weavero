// Node-tier unit tests for src/lib/rel-people.ts: the Researchers' link.* facts
// read as relation views, row by row of the plan's table; people.json's records
// are never changed (plan work/typed-relations-plan-phase01-2026-12-08.md §8, §11).
import { expect } from "chai";
import { WvPpLine } from "../../src/lib/people-record";
import { WV_TR_PEOPLE_MAP, WvTrPeopleRecord, wvTrPeopleViews } from "../../src/lib/rel-people";
import { wvTrType } from "../../src/lib/rel-vocab";

const ORC_X = "0000-0002-1825-0097", ORC_Y = "0000-0000-0007-1010", ORC_Z = "0000-0003-1415-9269";
const idLine = (orcid: string): WvPpLine => ({ fact: "orcid", value: orcid, source: "orcid", status: "confirmed" });
const link = (fact: string, name: string, orcid: string, extra: Partial<WvPpLine> = {}): WvPpLine =>
    ({ fact, value: name, source: "me", status: "chosen", ref: { orcid }, ...extra });
const rec = (id: string, orcid: string, ...lines: WvPpLine[]): WvTrPeopleRecord => ({ id, lines: [idLine(orcid), ...lines] });
const ends = (v: { from: unknown; to: unknown }) => [v.from, v.to];
const P = (id: string) => ({ kind: "person", id });

describe("lib/rel-people — the table (plan §8)", () => {
    it("maps every link fact of people-record.ts onto a vocabulary type", () => {
        expect(WV_TR_PEOPLE_MAP.map((r) => r.fact)).to.deep.equal(
            ["link.advisor", "link.coadvisor", "link.student", "link.postdoc", "link.lab", "link.linked"]);
        for (const r of WV_TR_PEOPLE_MAP) expect(wvTrType(r.type), r.fact).to.not.equal(null);
    });
    it("link.advisor on X, ref Y -> Y advisorOf X, years kept", () => {
        const v = wvTrPeopleViews([rec("px", ORC_X, link("link.advisor", "Y", ORC_Y, { years: "2010–2014" })), rec("py", ORC_Y)]);
        expect(v).to.have.length(1);
        expect(v[0].type).to.equal("advisorOf");
        expect(ends(v[0])).to.deep.equal([P("py"), P("px")]);
        expect(v[0].years).to.equal("2010–2014");
        expect(v[0]).to.not.have.property("role");
    });
    it("link.coadvisor on X, ref Y -> Y advisorOf X, role co", () => {
        const v = wvTrPeopleViews([rec("px", ORC_X, link("link.coadvisor", "Y", ORC_Y)), rec("py", ORC_Y)]);
        expect(v[0]).to.deep.include({ type: "advisorOf", role: "co" });
        expect(ends(v[0])).to.deep.equal([P("py"), P("px")]);
    });
    it("link.student on Y, ref X -> Y advisorOf X", () => {
        const v = wvTrPeopleViews([rec("py", ORC_Y, link("link.student", "X", ORC_X)), rec("px", ORC_X)]);
        expect(v[0].type).to.equal("advisorOf");
        expect(ends(v[0])).to.deep.equal([P("py"), P("px")]);
    });
    it("link.postdoc on X, ref Y -> Y hostOf X, years kept", () => {
        const v = wvTrPeopleViews([rec("px", ORC_X, link("link.postdoc", "Y", ORC_Y, { years: "2015–2017" })), rec("py", ORC_Y)]);
        expect(v[0]).to.deep.include({ type: "hostOf", years: "2015–2017" });
        expect(ends(v[0])).to.deep.equal([P("py"), P("px")]);
    });
    it("link.lab on X, ref Y -> X colleague Y", () => {
        const v = wvTrPeopleViews([rec("px", ORC_X, link("link.lab", "Y", ORC_Y, { years: "2019–" })), rec("py", ORC_Y)]);
        expect(v[0]).to.deep.include({ type: "colleague", years: "2019–" });
        expect(ends(v[0])).to.deep.equal([P("px"), P("py")]);
    });
    it("link.linked on X, ref Y -> X related Y, no years", () => {
        const v = wvTrPeopleViews([rec("px", ORC_X, link("link.linked", "Y", ORC_Y, { years: "2019" })), rec("py", ORC_Y)]);
        expect(v[0].type).to.equal("related");
        expect(ends(v[0])).to.deep.equal([P("px"), P("py")]);
        expect(v[0]).to.not.have.property("years");
    });
});

describe("lib/rel-people — folding, rejection, refs", () => {
    it("X's link.advisor and Y's link.student are one view, both lines listed", () => {
        const v = wvTrPeopleViews([
            rec("px", ORC_X, link("link.advisor", "Y", ORC_Y, { years: "2010–2014" })),
            rec("py", ORC_Y, link("link.student", "X", ORC_X)),
        ]);
        expect(v).to.have.length(1);
        expect(ends(v[0])).to.deep.equal([P("py"), P("px")]);
        expect(v[0].years).to.equal("2010–2014");
        expect(v[0].lines.map((l) => l.person + " " + l.fact)).to.deep.equal(["px link.advisor", "py link.student"]);
    });
    it("a co-advisor folded with the advisor's link.student keeps role co", () => {
        const v = wvTrPeopleViews([
            rec("py", ORC_Y, link("link.student", "X", ORC_X)),
            rec("px", ORC_X, link("link.coadvisor", "Y", ORC_Y)),
        ]);
        expect(v).to.have.length(1);
        expect(v[0].role).to.equal("co");
    });
    it("X's and Y's link.lab are one symmetric view", () => {
        const v = wvTrPeopleViews([
            rec("px", ORC_X, link("link.lab", "Y", ORC_Y)),
            rec("py", ORC_Y, link("link.lab", "X", ORC_X)),
        ]);
        expect(v).to.have.length(1);
        expect(v[0].lines).to.have.length(2);
    });
    it("two relations between the same people are two views", () => {
        const v = wvTrPeopleViews([
            rec("px", ORC_X, link("link.advisor", "Y", ORC_Y)),
            rec("py", ORC_Y, link("link.lab", "X", ORC_X)),
        ]);
        expect(v.map((w) => w.type)).to.deep.equal(["advisorOf", "colleague"]);
    });
    it("X with Y and Y with Z are two views of a symmetric relation", () => {
        const v = wvTrPeopleViews([
            rec("px", ORC_X, link("link.lab", "Y", ORC_Y)),
            rec("py", ORC_Y, link("link.lab", "Z", ORC_Z)),
            rec("pz", ORC_Z),
        ]);
        expect(v.map(ends)).to.deep.equal([[P("px"), P("py")], [P("py"), P("pz")]]);
    });
    it("a rejected line gives no view", () => {
        const v = wvTrPeopleViews([rec("px", ORC_X, link("link.advisor", "Y", ORC_Y, { status: "rejected" })), rec("py", ORC_Y)]);
        expect(v).to.deep.equal([]);
    });
    it("a ref with no record stays a ref, with its name", () => {
        const v = wvTrPeopleViews([rec("px", ORC_X, link("link.advisor", "Z", ORC_Z))]);
        expect(v[0].from).to.deep.equal({ kind: "ref", ref: { orcid: ORC_Z }, name: "Z" });
        expect(v[0].to).to.deep.equal(P("px"));
    });
    it("two refs to one person without a record fold by a shared id", () => {
        const v = wvTrPeopleViews([
            rec("px", ORC_X, link("link.lab", "Z", ORC_Z), link("link.lab", "Z. Zed", ORC_Z.toLowerCase())),
        ]);
        expect(v).to.have.length(1);
    });
    it("a ref resolves by any identifier, case aside", () => {
        const y: WvTrPeopleRecord = { id: "py", lines: [{ fact: "idref", value: "02798155x", source: "idref", status: "confirmed" }] };
        const v = wvTrPeopleViews([rec("px", ORC_X, { ...link("link.advisor", "Y", ""), ref: { idref: "02798155X" } }), y]);
        expect(v[0].from).to.deep.equal(P("py"));
    });
    it("a line about oneself gives no view", () => {
        expect(wvTrPeopleViews([rec("px", ORC_X, link("link.lab", "X", ORC_X))])).to.deep.equal([]);
    });
    it("the records are never changed", () => {
        const recs = [
            rec("px", ORC_X, link("link.advisor", "Y", ORC_Y, { years: "2010–2014" })),
            rec("py", ORC_Y, link("link.student", "X", ORC_X)),
        ];
        const before = JSON.stringify(recs);
        wvTrPeopleViews(recs);
        expect(JSON.stringify(recs)).to.equal(before);
    });
    it("facts that are not links give no view", () => {
        expect(wvTrPeopleViews([{ id: "px", lines: [{ fact: "position", value: "Professor", source: "me", status: "chosen" }] }])).to.deep.equal([]);
    });
    it("two people without a record are two views; a line without ids gives one too", () => {
        const v = wvTrPeopleViews([
            rec("px", ORC_X, link("link.lab", "Z", ORC_Z), link("link.lab", "W", "0000-0001-0000-0009")),
        ]);
        expect(v.map((w) => (w.to as { name: string }).name)).to.deep.equal(["Z", "W"]);
        const bare: WvPpLine = { fact: "link.lab", value: "V", source: "me", status: "chosen" };
        expect(wvTrPeopleViews([rec("px", ORC_X, bare)])).to.have.length(1);
    });
    it("the first record with an id wins; the second line's silence keeps role co; its years are taken", () => {
        const two = wvTrPeopleViews([rec("px", ORC_X, link("link.advisor", "Y", ORC_Y)), rec("p1", ORC_Y), rec("p2", ORC_Y)]);
        expect(two[0].from).to.deep.equal(P("p1"));
        const co = wvTrPeopleViews([rec("px", ORC_X, link("link.coadvisor", "Y", ORC_Y)), rec("py", ORC_Y, link("link.student", "X", ORC_X))]);
        expect(co.map((v) => v.role)).to.deep.equal(["co"]);
        const lab = wvTrPeopleViews([rec("px", ORC_X, link("link.lab", "Y", ORC_Y)), rec("py", ORC_Y, link("link.lab", "X", ORC_X, { years: "2019–" }))]);
        expect(lab.map((v) => v.years)).to.deep.equal(["2019–"]);
    });
});
