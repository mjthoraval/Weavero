import { expect } from "chai";
import { wvPpPickHolds, wvPpPickNext, type WvPpEntry, type WvPpPick, type WvPpPicked, type WvPpPickHow } from "../../src/lib/people-leftpick";
import type { WvPpInfo } from "../../src/lib/people-list";
import type { WvPpRecord } from "../../src/lib/people-record";

describe("lib/people-leftpick — a click in the Researchers page's left pane", () => {
    const at = (entries: WvPpEntry[] = [], ff: WvPpPick["ff"] = {}, view: WvPpPick["view"] = "table"): WvPpPick => ({ view, entries, ff });
    const e = (entry: "all" | WvPpEntry | "queue" | "dupes"): WvPpPicked => ({ entry }), c = (value: string): WvPpPicked => ({ field: "country", value });
    const go = (now: WvPpPick, on: WvPpPicked, how: WvPpPickHow = "only", away = false) => wvPpPickNext(now, on, how, away);

    it("a plain click switches: the clicked one alone, across every group", () => {
        expect(go(at([], { country: ["DE"] }), c("US"))).to.deep.equal(at([], { country: ["US"] }));
        expect(go(at(["followed"], { country: ["DE"], institution: ["Univ. One"] }), e("check"))).to.deep.equal(at(["check"]));
        expect(go(at(["followed", "noOrcid"]), c("US"))).to.deep.equal(at([], { country: ["US"] }));
        expect(go(at(["followed"], { country: ["DE"] }), e("queue"))).to.deep.equal(at([], {}, "queue"));
        expect(go(at([], {}, "queue"), e("notes"))).to.deep.equal(at(["notes"]));
    });
    it("one of several, or one left out, clicked: it alone", () => {
        expect(go(at([], { country: ["DE", "US"] }), c("US"))).to.deep.equal(at([], { country: ["US"] }));
        expect(go(at(["followed", "check"]), e("followed"))).to.deep.equal(at(["followed"]));
        expect(go(at([], { not: { country: ["US"] } }), c("US"))).to.deep.equal(at([], { country: ["US"] }));
    });
    it("on the only chosen one: all again; from a researcher's page, the list with it", () => {
        for (const [now, on] of [[at([], { country: ["DE"] }), c("DE")], [at(["check"]), e("check")]] as const) {
            expect(go(now, on)).to.deep.equal(at());
            expect(go(now, on, "only", true)).to.deep.equal(now);
        }
    });
    it("Suggested links and Duplicates, screens and no filters, stay at a second click, with any key, from a researcher's page too", () => {
        for (const s of ["queue", "dupes"] as const) for (const how of ["only", "add", "out"] as const) for (const away of [false, true]) {
            expect(go(at([], {}, s), e(s), how, away), s + " " + how).to.deep.equal(at([], {}, s));
            expect(go(at(["check"], { country: ["DE"] }), e(s), how, away), "to " + s + " " + how).to.deep.equal(at([], {}, s));
        }
    });
    it("Researchers: everything the pane chose goes", () => {
        for (const how of ["only", "add"] as const) expect(go(at(["followed"], { country: ["DE"], not: { position: ["Professor"] } }), e("all"), how)).to.deep.equal(at());
    });
    it("the funnel's other filters stay under every click", () => {
        const rest = { thesis: true, phdCountry: ["FR"], not: { web: true } };
        expect(go(at(["followed"], { ...rest, country: ["DE"] }), c("US")).ff).to.deep.equal({ ...rest, country: ["US"] });
        expect(go(at([], { ...rest, country: ["DE"] }), e("all")).ff).to.deep.equal(rest);
    });
    it("Ctrl adds or takes away one, of any group; Alt leaves a value out beside the others", () => {
        const two = go(at([], { country: ["DE"] }), c("US"), "add");
        expect(two).to.deep.equal(at([], { country: ["DE", "US"] }));
        expect(go(two, e("followed"), "add")).to.deep.equal(at(["followed"], { country: ["DE", "US"] }));
        expect(go(at(["followed", "check"], { country: ["DE"] }), e("followed"), "add")).to.deep.equal(at(["check"], { country: ["DE"] }));
        expect(go(two, c("DE"), "add")).to.deep.equal(at([], { country: ["US"] }));
        expect(go(at(["check"], { country: ["DE"] }), c("US"), "out")).to.deep.equal(at(["check"], { country: ["DE"], not: { country: ["US"] } }));
    });
    it("what is given is left as it is", () => {
        const now = at(["followed"], { country: ["DE"], not: { country: ["US"] } }), was = JSON.stringify(now);
        for (const how of ["only", "add", "out"] as const) for (const on of [c("DE"), c("US"), e("check"), e("all")]) go(now, on, how);
        expect(JSON.stringify(now)).to.equal(was);
    });
    it("two of one group: in either; of two groups: in both; none: everyone", () => {
        const r = (o: object) => o as WvPpRecord, i = (o: object) => o as WvPpInfo;
        const f = r({ followed: true }), k = r({ check: true }), id = i({ orcid: true, conflict: false }), no = i({ orcid: false, conflict: false });
        expect([f, k, r({})].map((x) => wvPpPickHolds(["followed", "check"], x, id))).to.deep.equal([true, true, false]);
        expect([wvPpPickHolds(["followed", "noOrcid"], f, no), wvPpPickHolds(["followed", "noOrcid"], f, id), wvPpPickHolds(["followed", "noOrcid"], k, no)]).to.deep.equal([true, false, false]);
        expect(wvPpPickHolds([], r({}), undefined)).to.equal(true);
    });
});
