// Node-tier unit tests for the tooltips that say where a value comes from (src/lib/people-srctip.ts; srctip140, MJT
// 2026-12-22 12:30: "Wherever possible and suitable, I should be able to see by hovering where the data is from").
// Written before the code. Every name is invented.
import { expect } from "chai";
import { wvPpFromEach, wvPpFromLines, wvPpFromSame, wvPpFromText, wvPpLinesOf, wvPpYearsFrom } from "../../src/lib/people-srctip";
import type { WvPpFromWords } from "../../src/lib/people-srctip";
import { wvPpAct, wvPpEdit, wvPpMerge, wvPpNewRecord } from "../../src/lib/people-record";
import type { WvPpLine, WvPpRecord } from "../../src/lib/people-record";

const NOW = new Date("2026-12-22T10:00:00Z");
const ORDER = ["openalex", "orcid", "thesesfr", "idref", "wikidata", "academictree", "s2", "scholar", "radar", "items", "me"];
const NAMES: Record<string, string> = { scholar: "Google Scholar", openalex: "OpenAlex", orcid: "ORCID", wikidata: "Wikidata", items: "your items", radar: "alerts file", me: "you" };
const W: WvPpFromWords = {
    name: (s) => NAMES[s] || s,
    list: (l) => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " and " + l[l.length - 1]),
    from: (s) => "From: " + s,
    read: (s, d) => "From: " + s + ", read on " + d,
    dated: (s, d) => s + " (" + d + ")",
};
let n = 0;
type Row = [string, string, WvPpLine["source"], Partial<WvPpLine>?];
const fetched = (r: WvPpRecord, date: string, rows: Row[]) =>
    wvPpMerge(r, rows.map(([fact, value, source, more]) => ({ fact, value, source, status: "suggested" as const, ...more })), date);
const blank = () => wvPpNewRecord("t" + (++n), "Kumquat", "Ada", NOW);
const tip = (r: WvPpRecord, fact: string, value: string) => wvPpFromText(wvPpFromLines(wvPpLinesOf(r, fact, value), ORDER), W);

describe("lib/people-srctip -- where a value comes from", () => {
    it("one source: its name and the day it was read", () => {
        const r = blank();
        fetched(r, "2026-12-10", [["institution", "Univ. A", "scholar"]]);
        expect(tip(r, "institution", "Univ. A")).to.equal("From: Google Scholar, read on 2026-12-10");
    });

    it("a source that gives another value is never named: Google Scholar's alone, its neighbour ORCID's", () => {
        const r = blank();
        fetched(r, "2026-12-10", [["institution", "Univ. A", "scholar"], ["institution", "Univ. B", "orcid"], ["position", "Reader", "orcid"]]);
        expect(tip(r, "institution", "Univ. A")).to.equal("From: Google Scholar, read on 2026-12-10");
        expect(tip(r, "institution", "Univ. B")).to.equal("From: ORCID, read on 2026-12-10");
        expect(tip(r, "position", "Reader")).to.equal("From: ORCID, read on 2026-12-10");
        expect(tip(r, "position", "Dean"), "a value nobody gives").to.equal("");
    });

    it("several sources: in the house order, whatever the order they were read in; the day once when it is the same", () => {
        const r = blank();
        fetched(r, "2026-12-10", [["birth.year", "1975", "wikidata"], ["birth.year", "1975", "orcid"], ["birth.year", "1975", "openalex"]]);
        expect(tip(r, "birth.year", "1975")).to.equal("From: OpenAlex, ORCID and Wikidata, read on 2026-12-10");
    });

    it("several sources read on different days: each with its own", () => {
        const r = blank();
        fetched(r, "2026-11-01", [["birth.year", "1975", "wikidata"]]);
        fetched(r, "2026-12-10", [["birth.year", "1975", "orcid"]]);
        expect(tip(r, "birth.year", "1975")).to.equal("From: ORCID (2026-12-10) and Wikidata (2026-11-01)");
    });

    it("typed: you, without a day; with a source that says the same, that one's day beside its name", () => {
        const r = blank();
        wvPpEdit(r, "institution", "Univ. C", "2026-12-12");
        expect(tip(r, "institution", "Univ. C")).to.equal("From: you");
        fetched(r, "2026-12-15", [["institution", "Univ. C", "orcid"]]);
        expect(tip(r, "institution", "Univ. C")).to.equal("From: ORCID (2026-12-15) and you");
    });

    it("your items and the alerts file, by their own names", () => {
        const r = blank();
        fetched(r, "2026-12-10", [["name.other", "Kumquat, A. Z.", "items"], ["openalex", "A5000000001", "radar"]]);
        expect(tip(r, "name.other", "Kumquat, A. Z.")).to.equal("From: your items, read on 2026-12-10");
        expect(tip(r, "openalex", "A5000000001")).to.equal("From: alerts file, read on 2026-12-10");
    });

    it("no day known: the names alone; only one has it: that one's; nothing: no line", () => {
        const l = (source: string, date?: string, status = "confirmed") => ({ source, date, status });
        expect(wvPpFromText(wvPpFromLines([l("orcid"), l("openalex")], ORDER), W)).to.equal("From: OpenAlex and ORCID");
        expect(wvPpFromText(wvPpFromLines([l("orcid", "2026-12-10"), l("openalex")], ORDER), W)).to.equal("From: OpenAlex and ORCID (2026-12-10)");
        expect(wvPpFromText([], W)).to.equal("");
        expect(wvPpFromText(wvPpFromLines([l("orcid", "2026-12-10T08:00:00Z")], ORDER), W), "an ISO time: its day").to.equal("From: ORCID, read on 2026-12-10");
        expect(wvPpFromLines([l("wikidata", "2026-11-01"), l("wikidata", "2026-12-10")], ORDER), "one source twice: its last day").to.deep.equal([{ source: "wikidata", date: "2026-12-10" }]);
        expect(wvPpFromLines([l("later", "2026-12-10"), l("me")], ORDER).map((f) => f.source), "a source the order does not know: after the others").to.deep.equal(["me", "later"]);
    });

    it("a value a source gave and you rejected there: not named for it", () => {
        const r = blank();
        fetched(r, "2026-12-10", [["web", "https://example.org/ada", "orcid"]]);
        wvPpAct(r, "web", "https://example.org/ada", "reject");
        expect(tip(r, "web", "https://example.org/ada")).to.equal("");
    });

    it("the years beside a value: said apart only when some of its sources do not give them", () => {
        const l = (source: string, years?: string) => ({ source, years, date: "2026-12-10", status: "confirmed" });
        const y = (ls: Array<ReturnType<typeof l>>, years: string) => wvPpYearsFrom(ls, years, ORDER).map((f) => f.source);
        expect(y([l("orcid"), l("wikidata", "1998–2002")], "1998–2002")).to.deep.equal(["wikidata"]);
        expect(y([l("orcid", "1998–2002"), l("wikidata", "1998–2002")], "1998–2002"), "both give them: the value's own line says it").to.deep.equal([]);
        expect(y([l("orcid", "1999"), l("wikidata", "1998–2002")], "1998–2002"), "other years are not these").to.deep.equal(["wikidata"]);
        expect(y([l("orcid")], ""), "no years shown").to.deep.equal([]);
    });

    it("several values under one tooltip: one line when they have the same sources, else each with its own", () => {
        const v = (text: string, from: string) => ({ text, from });
        expect(wvPpFromEach([v("Kumquat, A.", "From: ORCID"), v("Ada K.", "From: ORCID")], true)).to.deep.equal(["Kumquat, A.", "Ada K.", "From: ORCID"]);
        expect(wvPpFromEach([v("Kumquat, A.", "From: ORCID"), v("Ada K.", "From: your items")], true)).to.deep.equal(["Kumquat, A. — From: ORCID", "Ada K. — From: your items"]);
        expect(wvPpFromEach([v("Lime, Bo", "From: ORCID"), v("Fig, Cy", "From: ORCID")], false), "the values already read on the row").to.deep.equal(["From: ORCID"]);
        expect(wvPpFromEach([v("Lime, Bo", "")], false)).to.deep.equal([]);
    });

    it("a publication's cell: the source whose value it shows, both when they say the same", () => {
        const f = (shown: string, oa: string | null, item: string | null) => wvPpFromSame(shown, oa, item, "2026-12-10");
        expect(f("Drops", "Drops", null)).to.deep.equal([{ source: "openalex", date: "2026-12-10" }]);
        expect(f("Drops", "Drops", "Falling drops")).to.deep.equal([{ source: "openalex", date: "2026-12-10" }]);
        expect(f("J. Tests", "Journal of Tests", "J. Tests")).to.deep.equal([{ source: "items", date: "" }]);
        expect(f("Drops  on a Fibre", "drops on a fibre", "Drops on a fibre"), "case and spaces aside").to.deep.equal([{ source: "openalex", date: "2026-12-10" }, { source: "items", date: "" }]);
        expect(f("Drops", null, "Drops"), "not in OpenAlex").to.deep.equal([{ source: "items", date: "" }]);
        expect(f("", "", ""), "an empty cell").to.deep.equal([]);
        expect(wvPpFromText(f("Drops", "Drops", "Drops"), W)).to.equal("From: OpenAlex (2026-12-10) and your items");
    });
    it("of two days for one source, the later", () => {
        const l = (source: WvPpLine["source"], date: string) => ({ fact: "topics", value: "Mud", source, status: "suggested", date }) as WvPpLine;
        expect(wvPpFromLines([l("wikidata", "2026-12-10"), l("wikidata", "2026-11-01")], ORDER)).to.deep.equal([{ source: "wikidata", date: "2026-12-10" }]);
    });
});
