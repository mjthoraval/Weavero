// Node-tier unit tests for src/lib/people-record.ts (a researcher's record:
// the facts, every source's value, the user's word on each) -- plain Node via
// `npm run test:unit`, no Zotero. The in-Zotero people*.spec.js keep the tab,
// the cards and the store; this file pins the record's rules, above all the
// promise that a Refresh never undoes what the user kept or rejected.
import { expect } from "chai";
import {
    wvPpFold, wvPpNormId, wvPpSame, wvPpSameRef, wvPpNameMatch, wvPpSplitName, wvPpFormKey, wvPpContactCheck, wvPpContactNorm,
    wvPpEventLink, wvPpEventNorm, wvPpEventsSorted, wvPpNewRecord, wvPpNormalizeRecord, wvPpMerge, wvPpAct, wvPpEdit, wvPpShown,
    wvPpFiguresDate, wvPpIds, wvPpRecordIs, wvPpToday, wvPpWorksDate,
} from "../../src/lib/people-record";
import type { WvPpRecord, WvPpLine, WvPpEvent } from "../../src/lib/people-record";

const NOW = new Date("2026-11-29T10:00:00Z");
const fresh = (): WvPpRecord => wvPpNewRecord("p1", "Thoranel", "Mette-Jane", NOW);
const L = (fact: string, value: string, source: WvPpLine["source"], extra: Partial<WvPpLine> = {}): WvPpLine => ({ fact, value, source, status: "suggested", ...extra });
const statuses = (r: WvPpRecord, fact: string) => r.lines.filter((l) => l.fact === fact).map((l) => [l.value, l.source, l.status, !!l.isNew]);

describe("lib/people-record -- names and ids", () => {
    const split: Array<[string, { last: string; first: string }]> = [
        ["Mette-Jane Thoranel", { last: "Thoranel", first: "Mette-Jane" }],
        ["Thoranel, Mette-Jane", { last: "Thoranel", first: "Mette-Jane" }],
        ["Stévane Le Dizèrn", { last: "Le Dizèrn", first: "Stévane" }],
        ["Johannes  van der Waals", { last: "van der Waals", first: "Johannes" }],
        ["Pierre-Gilles de Gessard", { last: "de Gessard", first: "Pierre-Gilles" }],
        ["Rayleigh", { last: "Rayleigh", first: "" }],
        ["", { last: "", first: "" }],
    ];
    for (const [s, want] of split) it("wvPpSplitName(" + JSON.stringify(s) + ")", () => expect(wvPpSplitName(s)).to.deep.equal(want));

    it("a form of a name is one key in either written order", () => {
        expect(wvPpFormKey("Saubrel, A")).to.equal(wvPpFormKey("A Saubrel"));
        expect(wvPpFormKey("A. SAUBREL")).to.equal(wvPpFormKey("Saubrel, A."));
        expect(wvPpFormKey("")).to.equal("");
    });

    const match: Array<[string, string, string, string, "exact" | "initials" | null]> = [
        ["Thoranel", "Mette-Jane", "THORANEL", "Mette Jane", "exact"],
        ["Saubrel", "Aldwin", "Saubrel", "A.", "initials"],
        ["Saubrel", "A. B.", "Saubrel", "Aldwin", "initials"],
        // Full first names on both sides must agree.
        ["Saubrel", "Aldwin", "Saubrel", "Albert", null],
        ["Saubrel", "Aldwin", "Saubrel", "B.", null],
        ["Saubrel", "Aldwin", "Saubrel", "", null],
        ["Saubrel", "", "Saubrel", "", "exact"],
        ["Saubrel", "Aldwin", "Saurer", "Aldwin", null],
        ["", "Aldwin", "", "Aldwin", null],
    ];
    for (const [al, af, bl, bf, want] of match) {
        it("wvPpNameMatch " + al + ", " + af + " / " + bl + ", " + bf + " = " + want, () => {
            expect(wvPpNameMatch(al, af, bl, bf)).to.equal(want);
            expect(wvPpNameMatch(bl, bf, al, af)).to.equal(want);
        });
    }

    const ids: Array<[string, string, string]> = [
        ["orcid", "https://orcid.org/0000-0002-1234-567x", "0000-0002-1234-567X"],
        ["orcid", "0000-0002-1234", ""],
        ["openalex", "https://openalex.org/a9900007101", "A9900007101"],
        ["idref", "https://www.idref.fr/03123456X", "03123456X"],
        ["idref", "1234567890", ""],
        ["wikidata", "http://www.wikidata.org/entity/q42", "Q42"],
        ["web", "https://x.org", ""],
    ];
    for (const [f, v, want] of ids) it("wvPpNormId(" + f + ", " + JSON.stringify(v) + ") = " + JSON.stringify(want), () => expect(wvPpNormId(f, v)).to.equal(want));
    it("normalizing an id twice changes nothing", () => {
        for (const [f, , want] of ids) if (want) expect(wvPpNormId(f, want)).to.equal(want);
    });

    it("wvPpSame: ids case aside, web without scheme or slash, names as forms, the rest folded", () => {
        expect(wvPpSame("orcid", "0000-0002-1234-567x", "0000-0002-1234-567X")).to.equal(true);
        expect(wvPpSame("web", "https://www.x.org/a/", "http://WWW.X.ORG/a")).to.equal(true);
        expect(wvPpSame("name.other", "Saubrel, A", "A. Saubrel")).to.equal(true);
        expect(wvPpSame("institution", "École polytechnique", "ecole  POLYTECHNIQUE.")).to.equal(true);
        expect(wvPpSame("institution", "MarFlo", "LMS")).to.equal(false);
    });
    it("wvPpSameRef: an id both name decides, else the names", () => {
        expect(wvPpSameRef("A", { orcid: "0000-0001-0000-0001" }, "B", { orcid: "0000-0001-0000-0001" })).to.equal(true);
        expect(wvPpSameRef("Same Name", { orcid: "0000-0001-0000-0001" }, "Same Name", { orcid: "0000-0001-0000-0002" })).to.equal(false);
        expect(wvPpSameRef("Lostrel, D.", { orcid: "0000-0001-0000-0001" }, "lostrel d", { wikidata: "Q1" })).to.equal(true);
        expect(wvPpSameRef("", undefined, "", undefined)).to.equal(false);
    });
    it("wvPpFold", () => expect(wvPpFold("  Le Dizèrn, S.-J. ")).to.equal("le dizern s j"));
});

describe("lib/people-record -- contacts and events", () => {
    const checks: Array<[string, string, string]> = [
        ["email", "a@b.fr", ""], ["email", "a@b", "email"], ["email", "a b@c.fr", "email"],
        ["phone", "+33 (0)1 69-33.52/00", ""], ["phone", "12", "phone"], ["phone", "call me", "phone"],
        ["web", "www.marflo.example", ""], ["web", "ftp://x.org", "web"],
        ["address", "1 rue X", ""], ["address", "  ", "empty"], ["fax", "1", "kind"],
    ];
    for (const [k, v, want] of checks) it("wvPpContactCheck(" + k + ", " + JSON.stringify(v) + ") = " + JSON.stringify(want), () => expect(wvPpContactCheck(k, v)).to.equal(want));

    it("a contact as stored: an address's lines trimmed, a site given its https://, a default label; none when refused", () => {
        expect(wvPpContactNorm({ id: "c1", kind: "address", value: " MarFlo \r\n\r\n Palaiseau ", label: "" })).to.deep.equal({ id: "c1", kind: "address", label: "other", value: "MarFlo\nPalaiseau" });
        expect(wvPpContactNorm({ id: "c2", kind: "web", value: "www.x.fr/a", label: "work" })).to.deep.equal({ id: "c2", kind: "web", label: "work", value: "https://www.x.fr/a" });
        expect(wvPpContactNorm({ kind: "email", value: "nope" })).to.equal(null);
        expect(wvPpContactNorm(null)).to.equal(null);
    });

    it("wvPpEventLink: http(s) only", () => {
        expect(wvPpEventLink("x.org/seminar")).to.equal("https://x.org/seminar");
        expect(wvPpEventLink("http://x.org")).to.equal("http://x.org/");
        expect(wvPpEventLink("javascript:alert(1)")).to.equal("");
        expect(wvPpEventLink("")).to.equal("");
    });

    const dates: Array<[string, boolean]> = [["2026", true], ["2026-11", true], ["2026-11-29", true], ["2026-13", false], ["2026-02-32", false], ["26-11", false], ["", false]];
    for (const [d, ok] of dates) it("an event dated " + JSON.stringify(d) + (ok ? " is kept" : " is not one"), () => expect(!!wvPpEventNorm({ id: "e", date: d, what: "Seminar" })).to.equal(ok));
    it("an event needs what it was; a bad link is dropped, not the event", () => {
        expect(wvPpEventNorm({ date: "2026", what: "  " })).to.equal(null);
        expect(wvPpEventNorm({ id: "e1", date: "2026-11", what: "Seminar", where: " MarFlo ", link: "javascript:x" })).to.deep.equal({ id: "e1", date: "2026-11", what: "Seminar", where: "MarFlo" });
    });
    it("events newest first; a month after its days, a year after its months; one date by what", () => {
        const ev = (date: string, what: string): WvPpEvent => ({ id: date + what, date, what });
        const sorted = wvPpEventsSorted([ev("2025", "a"), ev("2026-11", "m"), ev("2026-11-29", "d"), ev("2026", "y"), ev("2026-11-29", "c")]);
        expect(sorted.map((e) => e.date + " " + e.what)).to.deep.equal(["2026-11-29 c", "2026-11-29 d", "2026-11 m", "2026 y", "2025 a"]);
    });
});

describe("lib/people-record -- reading a stored record", () => {
    it("a new record is whole", () => {
        expect(fresh()).to.deep.equal({ id: "p1", last: "Thoranel", first: "Mette-Jane", variants: [], lines: [], followed: false, check: true, notes: "",
            created: NOW.toISOString(), modified: NOW.toISOString() });
    });
    it("not a record: no id", () => {
        for (const r of [null, {}, { id: 3 }, { id: "" }]) expect(wvPpNormalizeRecord(r)).to.equal(null);
    });
    it("bad lines go; a missing status is its source's; legacy variants become OpenAlex's name forms, not the name itself nor twice", () => {
        const r = wvPpNormalizeRecord({ id: "p9", last: "Saubrel", first: "Aldwin", variants: ["A. Saubrel", "Aldwin Saubrel", "Saubrel, A.", 3],
            lines: [{ fact: "orcid", value: "0000-0002-1234-5678", source: "orcid" }, { fact: "nope", value: "x", source: "me" }, { fact: "orcid", value: "", source: "me" },
                { fact: "position", value: "Prof", source: "elsewhere" }, { fact: "link.advisor", value: "Lostrel", source: "thesesfr", ref: { orcid: "orcid.org/0000-0001-0000-0001", idref: "bad" } }],
            tags: [" a  b ", "a b", 4], scholar: "short" }) as WvPpRecord;
        expect(r.lines.map((l) => [l.fact, l.value, l.source, l.status])).to.deep.equal([
            ["orcid", "0000-0002-1234-5678", "orcid", "confirmed"],
            ["link.advisor", "Lostrel", "thesesfr", "confirmed"],
            ["name.other", "A. Saubrel", "openalex", "suggested"],
        ]);
        expect(r.lines[1].ref).to.deep.equal({ orcid: "0000-0001-0000-0001" });
        expect(r.tags).to.deep.equal(["a b"]);
        expect(r).to.not.have.property("scholar");
        expect(r.variants).to.deep.equal([]);
    });
});

describe("lib/people-record -- the rules: merge, keep, reject, edit", () => {
    it("a fetch's values come in with their source's status; who shows: confirmed before suggested", () => {
        const r = fresh();
        expect(wvPpMerge(r, [L("institution", "MarFlo", "scholar"), L("institution", "MarFlo", "orcid")], "2026-11-01")).to.equal(2);
        expect(statuses(r, "institution")).to.deep.equal([["MarFlo", "scholar", "suggested", false], ["MarFlo", "orcid", "confirmed", false]]);
        const s = wvPpShown(r, "institution");
        expect(s.map((x) => [x.value, x.why, x.source, x.sources, x.conflict])).to.deep.equal([["MarFlo", "confirmed", "orcid", ["scholar", "orcid"], false]]);
    });

    it("values that come in together are never new to each other; a later different value is new, and a conflict", () => {
        const r = fresh();
        wvPpMerge(r, [L("institution", "MarFlo", "orcid"), L("institution", "LMS", "scholar")], "2026-11-01");
        expect(r.lines.some((l) => l.isNew)).to.equal(false);
        expect(wvPpShown(r, "institution")[0].conflict).to.equal(true);
        wvPpMerge(r, [L("institution", "IRPHE", "wikidata")], "2026-11-02");
        expect(statuses(r, "institution").pop()).to.deep.equal(["IRPHE", "wikidata", "suggested", true]);
    });

    it("a Refresh never undoes the user's word: kept stays chosen, rejected stays rejected", () => {
        const r = fresh();
        wvPpMerge(r, [L("position", "Assistant Professor", "orcid"), L("position", "Postdoc", "openalex")], "2026-11-01");
        expect(wvPpAct(r, "position", "Postdoc", "keep")).to.equal(true);
        expect(statuses(r, "position")).to.deep.equal([["Assistant Professor", "orcid", "alternative", false], ["Postdoc", "openalex", "chosen", false]]);
        wvPpAct(r, "position", "Assistant Professor", "reject");
        // The same fetch again: nothing new, nothing moves; the dates follow.
        expect(wvPpMerge(r, [L("position", "Assistant Professor", "orcid", { url: "https://orcid.org/x" }), L("position", "Postdoc", "openalex")], "2026-11-29")).to.equal(0);
        expect(statuses(r, "position")).to.deep.equal([["Assistant Professor", "orcid", "rejected", false], ["Postdoc", "openalex", "chosen", false]]);
        expect(r.lines[0].date).to.equal("2026-11-29");
        expect(r.lines[0].url).to.equal("https://orcid.org/x");
        // The rejected value from another source comes in rejected.
        wvPpMerge(r, [L("position", "assistant professor", "wikidata")], "2026-11-29");
        expect(statuses(r, "position").pop()).to.deep.equal(["assistant professor", "wikidata", "rejected", false]);
        // Another value against a kept one: an alternative, marked new.
        wvPpMerge(r, [L("position", "Professor", "wikidata")], "2026-11-29");
        expect(statuses(r, "position").pop()).to.deep.equal(["Professor", "wikidata", "alternative", true]);
        expect(wvPpShown(r, "position").map((x) => x.value)).to.deep.equal(["Postdoc"]);
    });

    it("restore brings a rejected value back to its source's status; keep/reject on an absent value does nothing", () => {
        const r = fresh();
        wvPpMerge(r, [L("country", "FR", "orcid")], "2026-11-01");
        wvPpAct(r, "country", "FR", "reject");
        expect(wvPpShown(r, "country")).to.deep.equal([]);
        wvPpAct(r, "country", "FR", "restore");
        expect(statuses(r, "country")).to.deep.equal([["FR", "orcid", "confirmed", false]]);
        expect(wvPpAct(r, "country", "DE", "keep")).to.equal(false);
        expect(wvPpAct(r, "nope", "FR", "keep")).to.equal(false);
    });

    it("the user's own value: chosen, the others alternatives; an id normalized; a multi value replaced is rejected, not deleted", () => {
        const r = fresh();
        wvPpMerge(r, [L("orcid", "0000-0002-1234-5678", "openalex")], "2026-11-01");
        expect(wvPpEdit(r, "orcid", "https://orcid.org/0000-0002-9999-999x", "2026-11-29")).to.equal(true);
        expect(statuses(r, "orcid")).to.deep.equal([["0000-0002-1234-5678", "openalex", "alternative", false], ["0000-0002-9999-999X", "me", "chosen", false]]);
        expect(wvPpEdit(r, "orcid", "not an id", "2026-11-29")).to.equal(false);
        wvPpEdit(r, "web", "https://a.org", "2026-11-29");
        wvPpEdit(r, "web", "https://b.org", "2026-11-29", { replace: "https://a.org" });
        expect(statuses(r, "web")).to.deep.equal([["https://a.org", "me", "rejected", false], ["https://b.org", "me", "chosen", false]]);
        expect(wvPpShown(r, "web").map((x) => x.value)).to.deep.equal(["https://b.org"]);
    });
    // pplrev141c (2026-12-23): the years a source gives came back beside the value the user had taken them off.
    it("the years the user takes off a value stay off: not another source's, after a look-up and a restart too", () => {
        const L = (source: "orcid" | "wikidata") => ({ fact: "position", value: "Reader", source, status: "confirmed" as const, years: "2018\u2013" });
        for (const mine of [false, true]) {
            const r = wvPpNewRecord("p1", "Testa", "Ann"), of = (x = r) => { const s = wvPpShown(x, "position")[0]; return [s.value, s.years]; };
            r.lines.push(L("orcid"));
            if (mine) wvPpEdit(r, "position", "Reader", "2026-12-23", { years: "2019\u2013", replace: "Reader" });
            expect(of()).to.deep.equal(["Reader", mine ? "2019\u2013" : "2018\u2013"]);
            wvPpEdit(r, "position", "Reader", "2026-12-23", { years: "", replace: "Reader" });
            expect(of()).to.deep.equal(["Reader", undefined]);
            wvPpMerge(r, [L("orcid"), L("wikidata")], "2026-12-24");
            expect(of()).to.deep.equal(["Reader", undefined]);
            expect(of(wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!)).to.deep.equal(["Reader", undefined]);
            wvPpEdit(r, "position", "Reader", "2026-12-24", { years: "2020\u2013", replace: "Reader" });
            expect(of()).to.deep.equal(["Reader", "2020\u2013"]);
            expect(r.lines.some((l) => l.noYears)).to.equal(false);
        }
        const r = wvPpNewRecord("p2", "Testa", "Ann");
        r.lines.push({ ...L("orcid"), years: undefined });
        wvPpEdit(r, "position", "Reader", "2026-12-23", { years: "", replace: "Reader" });
        wvPpMerge(r, [L("orcid")], "2026-12-24");
        expect(wvPpShown(r, "position")[0].years, "none were there to take off: a source's are welcome").to.equal("2018\u2013");
    });

    it("name forms add up: never new, never a conflict", () => {
        const r = fresh();
        wvPpMerge(r, [L("name.other", "M.-J. Thoranel", "orcid")], "2026-11-01");
        wvPpMerge(r, [L("name.other", "Mette Jane Thoranel", "wikidata")], "2026-11-02");
        expect(r.lines.some((l) => l.isNew)).to.equal(false);
        expect(wvPpShown(r, "name.other").length).to.equal(2);
    });

    it("ids the fetches go by, and which record a link names", () => {
        const r = fresh();
        wvPpMerge(r, [L("openalex", "A1111", "openalex"), L("openalex", "A2222", "openalex"), L("orcid", "0000-0002-1234-5678", "orcid")], "2026-11-01");
        wvPpAct(r, "openalex", "A2222", "reject");
        expect(wvPpIds(r, "openalex")).to.deep.equal(["A1111"]);
        expect(wvPpRecordIs(r, { openalex: "a1111" })).to.equal(true);
        expect(wvPpRecordIs(r, { openalex: "A2222" })).to.equal(false);
        expect(wvPpRecordIs(r, { orcid: "0000-0002-1234-5678" })).to.equal(true);
        expect(wvPpRecordIs(r, undefined)).to.equal(false);
    });

    it("a list a Refresh could not read again bears the day it was read; OpenAlex's own figures the Refresh's", () => {
        const kept = { date: "2026-12-22", worksDate: "2026-12-01" };
        expect(wvPpWorksDate(kept)).to.equal("2026-12-01");
        expect(wvPpWorksDate({ date: "2026-12-22" })).to.equal("2026-12-22");
        expect(wvPpWorksDate(null)).to.equal("");
        expect(wvPpFiguresDate(kept, { from: "works" })).to.equal("2026-12-01");
        expect(wvPpFiguresDate(kept, null)).to.equal("2026-12-01");
        expect(wvPpFiguresDate(kept, { from: "openalex" })).to.equal("2026-12-22");
    });
    it("wvPpToday is the local date", () => {
        expect(wvPpToday(new Date(2026, 0, 5, 23, 59))).to.equal("2026-01-05");
    });
});
