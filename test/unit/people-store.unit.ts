// Node-tier unit tests for src/lib/people-store.ts -- the one serializer of
// people.json and the guard that keeps a file written by a newer Weavero
// (trees plan, step B0: "Read doc.v; write v: 2 only when a record holds a
// new-shape field; a file newer than the build opens read-only with a VISIBLE
// notice ... Both writers go through one serializer, which also fixes the
// tagColors drop", MJT's Q6 of 2026-12-11 06:35). The People tab's side of it
// (the notice, nothing written) is test/people-store-guard.spec.js.
import { expect } from "chai";
import { wvPpAct, wvPpNormalizeRecord } from "../../src/lib/people-record";
import { WV_PP_STORE_V, WV_PP_STORE_V_MAX, wvPpStoreDoc, wvPpStoreReadOnly } from "../../src/lib/people-store";

describe("lib/people-store -- the forward guard (trees plan B0)", () => {
    it("this build writes format 1, and reads up to format 7 (2: the genealogy model, trees plan Phase A; 3: the profiles elsewhere, ids140; 4: what a Google Scholar profile says, gsfacts140; 5: zbMATH Open, 6: grants and places, 7: INSPIRE-HEP, srcmore140)", () => {
        expect(WV_PP_STORE_V).to.equal(1);
        expect(WV_PP_STORE_V_MAX).to.equal(7);
    });

    it("a file of this build's format, an older one, a missing or a moved-aside one is writable", () => {
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: 1, people: [] } })).to.equal("");
        expect(wvPpStoreReadOnly({ status: "ok", doc: { people: [] } })).to.equal("");
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: 2, people: [] } })).to.equal("");
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: 3, people: [] } })).to.equal("");
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: 4, people: [] } })).to.equal("");
        expect(wvPpStoreReadOnly({ status: "missing", doc: null })).to.equal("");
        expect(wvPpStoreReadOnly({ status: "parse-error", doc: null })).to.equal("");
    });

    it("a file a newer Weavero wrote opens read-only", () => {
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: 8, people: [] } })).to.equal("newer");
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: 17, people: [] } })).to.equal("newer");
        // A format this build cannot read as a number is never written over either.
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: "2", people: [] } })).to.equal("newer");
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: "x", people: [] } })).to.equal("newer");
    });

    it("a file that could not be read stays read-only, as before", () => {
        expect(wvPpStoreReadOnly({ status: "io-error", doc: null })).to.equal("io-error");
    });
});

describe("lib/people-store -- one serializer for both writers", () => {
    const people = [{ id: "p1" }, { id: "p2" }];
    const colors = [{ name: "convection", color: "#ff6666" }];

    it("writes format 1 with the records", () => {
        const doc = wvPpStoreDoc(people, null);
        expect(doc.v).to.equal(1);
        expect(doc.people).to.deep.equal(people);
        expect(doc).to.not.have.property("tagColors");
    });

    it("keeps the coloured tags (the quiet save dropped them)", () => {
        expect(wvPpStoreDoc(people, colors).tagColors).to.deep.equal(colors);
    });

    it("the Google Scholar profile the user gave is also written as 1.3.x keeps it, and read back once", () => {
        const user = "AbCdEfGhIjKl";
        const from = (raw: object) => wvPpNormalizeRecord({ id: "p1", last: "L", first: "F", ...raw })!;
        const disk = (r: object) => JSON.parse(JSON.stringify(wvPpStoreDoc([r], null))).people[0];
        const mine = (r: { lines: Array<{ fact: string; source: string; value: string }> }) => r.lines.filter((l) => l.fact === "scholar").map((l) => l.source + " " + l.value);
        const r = from({ scholar: user });
        const raw = disk(r);
        expect(raw.scholar).to.equal(user);
        expect(r).to.not.have.property("scholar");
        expect(mine(from(raw))).to.deep.equal(["me " + user]);
        // Back in 1.3.10, which drops the line, another profile is given.
        expect(mine(from({ ...raw, lines: [], scholar: "ZyXwVuTsRqPo" }))).to.deep.equal(["me ZyXwVuTsRqPo"]);
        // Rejected in 1.4.0: not written, and not back.
        r.lines[0].status = "rejected";
        expect(disk(r)).to.not.have.property("scholar");
        expect(from(disk(r)).lines.map((l) => l.status)).to.deep.equal(["rejected"]);
        // A source's own value is no word of the user's.
        expect(disk(from({ lines: [{ fact: "scholar", value: user, source: "orcid", status: "confirmed" }] }))).to.not.have.property("scholar");
    });

    it("a Google Scholar profile a source suggested and the user kept is written the same way, and stays one line", () => {
        const user = "AbCdEfGhIjKl", other = "ZyXwVuTsRqPo";
        type Raw = { lines: Array<{ fact: string; source: string; value: string; status: string }>; scholar?: string };
        const from = (raw: object) => wvPpNormalizeRecord({ id: "p1", last: "L", first: "F", ...raw })!;
        const disk = (r: object): Raw => JSON.parse(JSON.stringify(wvPpStoreDoc([r], null))).people[0];
        const lines = (r: Pick<Raw, "lines">) => r.lines.filter((l) => l.fact === "scholar").map((l) => [l.source, l.value, l.status].join(" "));
        const r = from({ lines: [{ fact: "scholar", value: user, source: "orcid", status: "suggested" }] });
        expect(disk(r)).to.not.have.property("scholar");
        expect(wvPpAct(r, "scholar", user, "keep")).to.equal(true);
        const raw = disk(r);
        expect(raw.scholar).to.equal(user);
        // Read again in 1.4.0: the source's line alone, however many times.
        expect(lines(from(raw))).to.deep.equal(["orcid " + user + " chosen"]);
        expect(lines(from(disk(from(raw))))).to.deep.equal(["orcid " + user + " chosen"]);
        // Back in 1.3.10, which drops the line and keeps the field: the user's own on the return.
        expect(lines(from({ ...raw, lines: [] }))).to.deep.equal(["me " + user + " chosen"]);
        // Another one given there while a build left the line: the user's word in 1.3.10 is the latest.
        expect(lines(from({ ...raw, scholar: other }))).to.include("me " + other + " chosen");
        // Rejected since: neither written nor back.
        expect(wvPpAct(r, "scholar", user, "reject")).to.equal(true);
        expect(disk(r)).to.not.have.property("scholar");
    });

    it("writes no empty tagColors list", () => {
        expect(wvPpStoreDoc(people, [])).to.not.have.property("tagColors");
    });
    it("only the Google Scholar line goes in the field 1.3.x reads, not another value the user chose", () => {
        const disk = (lines: object[]) => JSON.parse(JSON.stringify(wvPpStoreDoc([wvPpNormalizeRecord({ id: "p1", last: "L", first: "F", lines })!], null))).people[0];
        const place = { fact: "institution", value: "Silt Institute", source: "me", status: "chosen" };
        expect(disk([place])).to.not.have.property("scholar");
        expect(disk([place, { fact: "scholar", value: "AbCdEfGhIjKl", source: "me", status: "chosen" }]).scholar).to.equal("AbCdEfGhIjKl");
    });
});
