// Node-tier unit tests for src/lib/people-record.ts (a researcher's record:
// the facts, every source's value, the user's word on each) -- plain Node via
// `npm run test:unit`, no Zotero. The in-Zotero people*.spec.js keep the tab,
// the cards and the store; this file pins the record's rules, above all the
// promise that a Refresh never undoes what the user kept or rejected.
import { expect } from "chai";
import {
    wvPpFold, wvPpNormId, wvPpSame, wvPpSameRef, wvPpDisplayName, wvPpNameAs, wvPpNameJoin, wvPpNameMatch, wvPpSplitName, wvPpFormKey, wvPpContactCheck, wvPpContactNorm,
    wvPpEventLink, wvPpEventNorm, wvPpEventsSorted, wvPpNewRecord, wvPpNormalizeRecord, wvPpMerge, wvPpAct, wvPpEdit, wvPpShown,
    wvPpFiguresDate, wvPpIds, wvPpRecordIs, wvPpToday, wvPpWorksDate, WV_PP_FACTS_SHOWN, wvPpContactSorted, wvPpCountryCode, wvPpCountryName, wvPpCustomLabels, wvPpCustomNorm, wvPpEventDate, wvPpEventSuggest, wvPpEvidenceFromLink, wvPpEvidenceLink, wvPpGivenToo, wvPpGiversOf, wvPpNameForms, wvPpRefLines, wvPpRejectedForms, wvPpRename, wvPpS2Join,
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

    it("Jr., Sr., II, III, IV are no last name: after the first name, wherever they are written (peoplefix357, P2)", () => {
        const F = { last: "Farrow", first: "Orvin Jr." };
        for (const s of ["Orvin Farrow Jr.", "Orvin Farrow, Jr.", "Farrow, Orvin, Jr.", "Farrow, Jr., Orvin", "Farrow Jr., Orvin", "Farrow, Orvin Jr."]) expect(wvPpSplitName(s), s).to.deep.equal(F);
        expect(wvPpSplitName("Orvin B. van der Farrow III")).to.deep.equal({ last: "van der Farrow", first: "Orvin B. III" });
        expect(wvPpSplitName("ORVIN FARROW JR")).to.deep.equal({ last: "FARROW", first: "ORVIN JR" });
        expect(wvPpSplitName("Farrow, Jr."), "no given name").to.deep.equal({ last: "Farrow", first: "Jr." });
        expect(["Ada Ivy", "Ada Srin", "Ada Li", "Ada V", "Orvin Bly JR"].map((s) => wvPpSplitName(s).last), "names and initials").to.deep.equal(["Ivy", "Srin", "Li", "V", "JR"]);
    });
    it("written with the first name first, the suffix ends the name, and it reads back the same", () => {
        const n = wvPpSplitName("Orvin Farrow Jr.");
        expect([wvPpDisplayName(n), wvPpNameJoin(n.last, n.first), wvPpNameAs(n, "first"), wvPpNameAs(n, "last")]).to.deep.equal(["Orvin Farrow Jr.", "Orvin Farrow Jr.", "Orvin Farrow Jr.", "Farrow, Orvin Jr."]);
        expect(wvPpSplitName(wvPpNameJoin(n.last, n.first))).to.deep.equal(n);
    });
    it("a son is not surely his father, nor III II: the same name with initials to spare, or another", () => {
        const m = (a: string, b: string) => { const x = wvPpSplitName(a), y = wvPpSplitName(b); return wvPpNameMatch(x.last, x.first, y.last, y.first); };
        expect([m("Orvin Farrow Jr.", "Farrow, Orvin"), m("Orvin Farrow Jr.", "Farrow, O."), m("Orvin Farrow Jr.", "Orvin Farrow, Jr"), m("Orvin Farrow Jr.", "Orvin Farrow Sr."), m("Orvin Farrow II", "Orvin Farrow III"), m("Orvin Farrow Jr.", "Dorvin Lostrel Jr.")])
            .to.deep.equal(["initials", "initials", "exact", null, null, null]);
    });
    it("a group that signs is one name, never cut (peoplefix357, P10)", () => {
        for (const s of ["ATLAS Collaboration", "The Slate Rain Consortium", "Working Group", "for the Tarn Study Group", "Royal Society", "Tarn, Bly and Fen Network"]) expect(wvPpSplitName(s), s).to.deep.equal({ last: s, first: "" });
        expect(wvPpSplitName("Ada Teamer").last).to.equal("Teamer");
        const r = wvPpNormalizeRecord({ id: "p9", last: "Collaboration", first: "ATLAS", lines: [] })!;
        expect([r.last, r.first], "one saved cut").to.deep.equal(["ATLAS Collaboration", ""]);
    });
    it("a first name the user typed with a particle at its end stays as they typed it, at every read (peoplefix357, the master 27 Dec 16:40)", () => {
        const read = (r: object) => { const x = wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!; return [x.last, x.first, x.nameBy]; };
        // "van" was never cut wrongly: such a record is left alone, typed or not.
        expect(read({ id: "p9", last: "Dorn", first: "Anna van", lines: [] })).to.deep.equal(["Dorn", "Anna van", undefined]);
        for (const first of ["Anna van", "Anna zu", "Anna do", "Anna de los"]) expect(read({ id: "p9", last: "Dorn", first, nameBy: "me", lines: [] }), first).to.deep.equal(["Dorn", first, "me"]);
        // Not typed: put right once; typed back by the user, it is theirs.
        const rec = wvPpNormalizeRecord({ id: "p9", last: "Dorn", first: "Anna zu", lines: [] })!;
        expect([rec.last, rec.first]).to.deep.equal(["zu Dorn", "Anna"]);
        expect(wvPpRename(rec, "Dorn", "Anna zu", "me")).to.equal("ok");
        expect(read(rec)).to.deep.equal(["Dorn", "Anna zu", "me"]);
    });
    it("a record saved with the last name \"Jr.\" is put right when it is read", () => {
        const r = wvPpNormalizeRecord({ id: "p9", last: "Jr.", first: "Orvin Farrow", lines: [] })!;
        expect([r.last, r.first]).to.deep.equal(["Farrow", "Orvin Jr."]);
        const kept = wvPpNormalizeRecord({ id: "p9", last: "Farrow", first: "Orvin", lines: [] })!;
        expect([kept.last, kept.first]).to.deep.equal(["Farrow", "Orvin"]);
    });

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
    it("a plain stored record is read without a flag it does not have", () => {
        const raw = { id: "p9", last: "Quill", first: "Ada", variants: [], lines: [], followed: false, check: false, notes: "", created: "c", modified: "m", from: { lib: 1, key: "ABCD2345", title: "Drops" } };
        expect(wvPpNormalizeRecord(raw)).to.deep.equal(raw);
        expect(wvPpNormalizeRecord({ ...raw, aft: "12a" })).to.not.have.property("aft");
    });
    it("a second choice replaces the first, kept or typed; the value edited is an alternative, not rejected", () => {
        const k = fresh();
        wvPpMerge(k, [L("institution", "MarFlo", "orcid"), L("institution", "LMS", "scholar")], "2026-11-01");
        wvPpAct(k, "institution", "MarFlo", "keep");
        wvPpAct(k, "institution", "LMS", "keep");
        expect(statuses(k, "institution")).to.deep.equal([["MarFlo", "orcid", "alternative", false], ["LMS", "scholar", "chosen", false]]);
        const t = fresh();
        wvPpEdit(t, "institution", "MarFlo", "2026-11-29");
        wvPpEdit(t, "institution", "LMS", "2026-11-29");
        expect(statuses(t, "institution")).to.deep.equal([["MarFlo", "me", "alternative", false], ["LMS", "me", "chosen", false]]);
        expect(wvPpShown(t, "institution")[0].value).to.equal("LMS");
        const e = fresh();
        wvPpMerge(e, [L("country", "FR", "orcid")], "2026-11-01");
        wvPpEdit(e, "country", "DE", "2026-11-29", { replace: "FR" });
        expect(statuses(e, "country")).to.deep.equal([["FR", "orcid", "alternative", false], ["DE", "me", "chosen", false]]);
        const s = fresh();
        wvPpMerge(s, [L("country", "FR", "orcid")], "2026-11-01");
        wvPpMerge(s, [L("country", "DE", "scholar")], "2026-11-02");
        wvPpEdit(s, "country", "FR", "2026-11-29");
        expect(statuses(s, "country")).to.deep.equal([["FR", "orcid", "chosen", false], ["DE", "scholar", "alternative", false], ["FR", "me", "chosen", false]]);
        expect(wvPpShown(s, "country")[0]).to.deep.include({ sources: ["orcid"], conflict: false });
    });
    it("one university as PhD and as post, one title as topic and as grant: the word is on the fact alone", () => {
        const two = () => { const r = fresh(); wvPpMerge(r, [L("phd.institution", "MarFlo", "orcid"), L("institution", "MarFlo", "orcid")], "2026-11-01"); return r; };
        const k = two();
        wvPpAct(k, "institution", "MarFlo", "keep");
        expect(statuses(k, "phd.institution")).to.deep.equal([["MarFlo", "orcid", "confirmed", false]]);
        const e = two();
        wvPpEdit(e, "institution", "MarFlo", "2026-11-29");
        expect(statuses(e, "phd.institution")).to.deep.equal([["MarFlo", "orcid", "confirmed", false]]);
        const t = fresh();
        wvPpEdit(t, "phd.institution", "MarFlo", "2026-11-29");
        wvPpEdit(t, "institution", "MarFlo", "2026-11-29");
        expect(t.lines.map((l) => l.fact)).to.deep.equal(["phd.institution", "institution"]);
        const g = fresh();
        wvPpEdit(g, "topics", "Granular flows", "2026-11-29");
        g.lines.push(L("grant", "Granular flows", "orcid", { status: "confirmed" }));
        wvPpEdit(g, "topics", "Dry granular flows", "2026-11-29", { replace: "Granular flows" });
        expect(statuses(g, "grant")).to.deep.equal([["Granular flows", "orcid", "confirmed", false]]);
    });
    it("settling one fact leaves another's new value new; a new value makes no other fact new", () => {
        for (const how of ["keep", "edit"]) {
            const r = fresh();
            wvPpMerge(r, [L("web", "https://a.example", "orcid"), L("country", "FR", "orcid"), L("phd.year", "2008", "orcid")], "2026-11-01");
            wvPpMerge(r, [L("web", "https://b.example", "scholar"), L("country", "DE", "scholar")], "2026-11-02");
            expect(wvPpShown(r, "phd.year")[0].isNew).to.equal(false);
            if (how === "keep") wvPpAct(r, "country", "FR", "keep"); else wvPpEdit(r, "country", "FR", "2026-11-29");
            expect(statuses(r, "web").map((x) => x[3]), how).to.deep.equal([false, true]);
        }
    });
    it("a value read by a number nobody confirmed is still only suggested at the next update", () => {
        const r = fresh();
        for (const day of ["2026-11-01", "2026-11-02"]) wvPpMerge(r, [L("phd.institution", "MarFlo", "idref", { unsure: true })], day);
        expect(r.lines.map((l) => [l.status, l.unsure])).to.deep.equal([["suggested", true]]);
    });
    it("years are taken off only when the user empties them, and a source's only when it had some", () => {
        const src = L("position", "Reader", "orcid", { years: "2018–" }), years = (r: WvPpRecord) => wvPpShown(r, "position")[0].years;
        const typed = fresh();
        wvPpMerge(typed, [src], "2026-11-01");
        wvPpEdit(typed, "position", "Reader", "2026-11-29");
        expect(years(typed), "typed without a word on the years").to.equal("2018–");
        const own = fresh();
        wvPpEdit(own, "position", "Reader", "2026-11-29", { years: "2019–" });
        wvPpEdit(own, "position", "reader", "2026-11-29", { replace: "Reader" });
        expect(years(own), "edited without touching them").to.equal("2019–");
        wvPpEdit(own, "position", "Reader", "2026-11-29", { years: "", replace: "Reader" });
        expect(years(own)).to.equal(undefined);
        wvPpMerge(own, [src], "2026-11-30");
        expect(years(own), "only their own were taken off").to.equal("2018–");
    });
    it("an empty value or an unknown fact is left out; ids and funders add up; a value already there is not new", () => {
        const r = fresh();
        expect(wvPpMerge(r, [L("institution", "", "orcid"), L("nope", "x", "orcid")], "2026-11-01")).to.equal(0);
        expect(r.lines).to.deep.equal([]);
        const idref = "90000001X", orcid = "0000-0000-0000-9001";
        wvPpMerge(r, [L("link.advisor", "Dorvin Lostrel", "wikidata", { ref: { idref } })], "2026-11-01");
        wvPpMerge(r, [L("link.advisor", "Dorvin Lostrel", "wikidata", { ref: { orcid } })], "2026-11-02");
        expect(r.lines.map((l) => l.ref)).to.deep.equal([{ idref, orcid }]);
        const g = fresh();
        g.lines.push(L("grant", "Drops on mud", "orcid"));
        wvPpMerge(g, [L("grant", "Drops on mud", "orcid", { grant: { by: "Silt Fund" } })], "2026-11-02");
        expect(g.lines.map((l) => l.grant)).to.deep.equal([{ by: "Silt Fund" }]);
        const y = fresh();
        wvPpMerge(y, [L("phd.year", "2008", "wikidata"), L("phd.year", "2009", "orcid")], "2026-11-01");
        wvPpMerge(y, [L("phd.year", "2009", "idref")], "2026-11-02");
        expect(statuses(y, "phd.year").map((x) => x[3])).to.deep.equal([false, false, false]);
    });
    it("a value rejected, then typed: the user's alone, the source's line still rejected", () => {
        const r = fresh();
        wvPpMerge(r, [L("position", "Reader", "orcid", { years: "2018–" }), L("institution", "MarFlo", "orcid"), L("name.other", "THORANEL, M.", "orcid"), L("name.other", "Mette Quill", "orcid")], "2026-11-01");
        for (const [f, v] of [["position", "Reader"], ["name.other", "THORANEL, M."], ["name.other", "Mette Quill"]]) wvPpAct(r, f, v, "reject");
        wvPpEdit(r, "position", "Reader", "2026-11-29");
        wvPpEdit(r, "name.other", "M. Thoranel", "2026-11-29");
        expect(statuses(r, "position")).to.deep.equal([["Reader", "orcid", "rejected", false], ["Reader", "me", "chosen", false]]);
        const s = wvPpShown(r, "position")[0];
        expect([s.sources, s.years]).to.deep.equal([[], undefined]);
        expect(wvPpRejectedForms(r)).to.deep.equal(["Mette Quill"]);
        expect(wvPpNameForms(r)).to.deep.equal(["M. Thoranel"]);
    });
    it("a link is compared by its ids, an identifier as written; what is shown bears every source's ids", () => {
        const a = "0000-0000-0000-9001", b = "0000-0000-0000-9002";
        expect(wvPpSame("link.advisor", "D. Lostrel", "Dorvin Lostrel", { orcid: a }, { orcid: a })).to.equal(true);
        expect(wvPpSame("link.advisor", "Dorvin Lostrel", "Dorvin Lostrel", { orcid: a }, { orcid: b })).to.equal(false);
        expect(wvPpSame("inspire", "D.Lostrel-Mabe.1", "D.Lostrel.Mabe.1")).to.equal(false);
        const r = fresh();
        wvPpMerge(r, [L("link.advisor", "Dorvin Lostrel", "thesesfr", { ref: { idref: "90000001X" } }), L("link.advisor", "Dorvin Lostrel", "wikidata", { ref: { orcid: a } }),
            L("institution", "MarFlo", "orcid"), L("institution", "MarFlo", "scholar", { ref: { ror: "0zz00zz00" } })], "2026-11-01");
        expect(wvPpShown(r, "link.advisor").map((s) => s.ref)).to.deep.equal([{ idref: "90000001X", orcid: a }]);
        expect(wvPpShown(r, "institution")[0].ref).to.deep.equal({ ror: "0zz00zz00" });
        expect(wvPpEdit(r, "profile.other", "ExampleNet: 900-1", "2026-11-29")).to.equal(true);
        expect(wvPpNormId("profile.other", " ExampleNet: 900-1 ")).to.equal("ExampleNet: 900-1");
    });
    it("a link's name written better for the same person: the ids stay, and the new spelling is the one shown, over the user's line and over a source's (2026-12-31)", () => {
        const ref = { openalex: "A5000000011" }, shown = (r: WvPpRecord) => wvPpShown(r, "link.advisor").map((x) => [x.value, x.ref]);
        for (const source of ["me", "wikidata"] as const) {
            const r = fresh();
            r.lines.push(L("link.advisor", "Alma Nube", source, { ref: { ...ref }, status: source === "me" ? "chosen" : "suggested" }));
            expect(wvPpEdit(r, "link.advisor", "Alma Nubbe", "2026-12-31", { replace: "Alma Nube", replaceRef: { ...ref }, ref: { ...ref } })).to.equal(true);
            expect(shown(r), source).to.deep.equal([["Alma Nubbe", ref]]);
        }
    });
    it("wvPpRename: the user's name is theirs, no source changes it again", () => {
        const r = fresh();
        expect(wvPpRename(r, "Quill", "Ada", "orcid")).to.equal("ok");
        expect(r).to.not.have.property("nameBy");
        expect(wvPpRename(r, " Quill ", "Ada", "me")).to.equal("same");
        expect(wvPpRename(r, "  ", "Ada", "me")).to.equal("empty");
        expect(wvPpRename(r, " Quill  Mabe ", "Ada", "me")).to.equal("ok");
        expect([r.last, r.first, r.nameBy]).to.deep.equal(["Quill Mabe", "Ada", "me"]);
        expect(wvPpRename(r, "Quill", "A.", "orcid")).to.equal("kept");
        expect(r.last).to.equal("Quill Mabe");
    });
    it("a country's name from its code, and its code from a name", () => {
        expect([wvPpCountryName("fr", "en-US"), wvPpCountryName("DE", "fr")]).to.deep.equal(["France", "Allemagne"]);
        expect([wvPpCountryName(" Atlantis "), wvPpCountryName("")]).to.deep.equal(["Atlantis", ""]);
        expect(["France", "uk", "fr", "Atlantis", ""].map((s) => wvPpCountryCode(s))).to.deep.equal(["FR", "GB", "FR", "", ""]);
        expect(wvPpCountryCode("Allemagne", "fr"), "not DD, the code of before").to.equal("DE");
    });
    it("one page is no conflict; a grant has the years another source gives; one ended post has no others", () => {
        const r = fresh();
        r.lines.push(L("web", "https://a.example", "orcid"), L("grant", "Drops on mud", "orcid", { status: "confirmed" }), L("grant", "Drops on mud", "openalex", { years: "2020–2023" }), L("position", "Reader", "orcid", { years: "2010–2014" }));
        expect(wvPpShown(r, "web")[0].conflict).to.equal(false);
        expect(wvPpShown(r, "grant")[0].years).to.equal("2020–2023");
        expect(wvPpShown(r, "position")[0]).to.include({ more: false, conflict: false });
    });
    it("a zotero:// link is read as evidence, and written back", () => {
        expect(wvPpEvidenceFromLink(" zotero://open-pdf/library/items/abcd2345?annotation=X&page=S%2D12 ")).to.deep.equal({ group: null, key: "ABCD2345", page: "S-12" });
        expect(wvPpEvidenceFromLink("zotero://select/groups/900/items/ABCD2345")).to.deep.equal({ group: 900, key: "ABCD2345" });
        expect(wvPpEvidenceFromLink("zotero://open/library/items/ABCD2345?page=5%")!.page, "badly written: as it is").to.equal("5%");
        for (const s of ["", "https://a.example/items/ABCD2345", "zotero://select/library/collections/ABCD2345"]) expect(wvPpEvidenceFromLink(s), s).to.equal(null);
        const ev = { group: 900, key: "ABCD2345", page: "S 12&13" };
        expect(wvPpEvidenceLink(ev)).to.equal("zotero://open/groups/900/items/ABCD2345?page=S%2012%2613");
        expect(wvPpEvidenceFromLink(wvPpEvidenceLink(ev))).to.deep.equal(ev);
        expect(wvPpEvidenceLink({ group: null, key: "ABCD2345" })).to.equal("zotero://open/library/items/ABCD2345");
    });
    it("the labels offered, the order of contacts, a date in words", () => {
        expect([wvPpCustomNorm({ id: "f1", label: "Room", value: " " }), wvPpCustomNorm({ id: "f1", label: "", value: "12" })]).to.deep.equal([null, null]);
        const f = (label: string) => ({ id: label, label, value: "x" }), e = (what: string): WvPpEvent => ({ id: what, date: "2026", what });
        const all: WvPpRecord[] = [{ ...fresh(), custom: [f("Zone"), f("Room")], events: [e("Visit"), e("Seminar")] }, { ...fresh(), custom: [f("room"), f("Desk")], events: [e("seminar")] }];
        expect(wvPpCustomLabels(all)).to.deep.equal(["Room", "Desk", "Zone"]);
        expect(wvPpEventSuggest(all, "what", ["SEMINAR", "Jury"])).to.deep.equal(["Seminar", "Visit", "Jury"]);
        const c = (id: string, kind: "email" | "phone" | "web") => ({ id, kind, label: "work", value: "x" });
        expect(wvPpContactSorted([c("1", "web"), c("2", "phone"), c("3", "email"), c("4", "phone")]).map((x) => x.id)).to.deep.equal(["3", "2", "4", "1"]);
        expect(["2026-11-25", "2026-11", "2026", "soon"].map((d) => wvPpEventDate(d, "en-GB"))).to.deep.equal(["25 Nov 2026", "Nov 2026", "2026", "soon"]);
    });
    it("an id has the status of the source that gave it, and is there once; a page already known adds nothing", () => {
        const orcid = "0000-0000-0000-9001", idref = "90000001X";
        const link = [L("link.advisor", "D. Lostrel", "me", { ref: { orcid, wikidata: "Q9000001" } }), L("link.advisor", "D. Lostrel", "wikidata", { ref: { orcid } }), L("link.advisor", "D. Lostrel", "thesesfr", { ref: { idref } })];
        expect(wvPpRefLines({ orcid, idref, wikidata: "Q9000001" }, link)).to.deep.equal([L("orcid", orcid, "wikidata"), L("idref", idref, "thesesfr", { status: "confirmed" }), L("wikidata", "Q9000001", "me", { status: "chosen" })]);
        expect(wvPpRefLines(undefined, link)).to.deep.equal([]);
        const r = fresh();
        wvPpMerge(r, [L("openalex", "A9000001", "openalex"), L("openalex", "A9000001", "wikidata")], "2026-11-01");
        expect(wvPpIds(r, "openalex")).to.deep.equal(["A9000001"]);
        const url = "https://openalex.org/A9000001", l = L("topics", "Mud", "openalex", { url });
        expect(wvPpGivenToo(l, [url])).to.equal(false);
        expect(l).to.not.have.property("of");
        expect(wvPpGiversOf(L("grant", "Mud", "openalex", { url: "https://fund.example/1" }))).to.deep.equal([]);
        expect(WV_PP_FACTS_SHOWN).to.deep.equal(["position", "institution", "country", "phd.institution", "phd.country", "phd.year", "phd.thesis", "birth.year", "web", "topics"]);
    });
    it("restore on a value kept changes nothing", () => {
        const r = fresh();
        wvPpMerge(r, [L("country", "FR", "orcid")], "2026-11-01");
        wvPpAct(r, "country", "FR", "keep");
        wvPpAct(r, "country", "FR", "restore");
        expect(statuses(r, "country")).to.deep.equal([["FR", "orcid", "chosen", false]]);
    });
    it("a field on the wrong fact is dropped; what an old file says is kept", () => {
        const lines = (...ls: object[]) => wvPpNormalizeRecord({ id: "p9", last: "Quill", first: "Ada", lines: ls })!.lines, u = "https://a.example/1";
        const plain = { fact: "institution", value: "MarFlo", source: "orcid", status: "confirmed" };
        expect(lines({ ...plain, page: u, as: "phd", check: { n: 1, of: 2 }, grant: { by: "Silt Fund" }, at: ["MarFlo"], noYears: true })).to.deep.equal([plain]);
        expect(lines({ ...plain, of: [u, u] })[0].of).to.deep.equal([u]);
        expect(lines({ fact: "scholar", value: "AAAAAAAAAAAJ", source: "me", status: "chosen", check: { n: 5, of: 3 } })[0]).to.not.have.property("check");
        expect(lines({ fact: "grant", value: "Mud", source: "orcid", grant: {} })[0]).to.not.have.property("grant");
        const old = wvPpNormalizeRecord({ id: "p9", last: "Quill", first: "Ada", variants: ["A. Quill"], scholar: "AAAAAAAAAAAJ",
            lines: [{ fact: "link.linked", value: "A. Quill", source: "me" }, { fact: "scholar", value: "AAAAAAAAAAAJ", source: "wikidata", status: "suggested" }] })!;
        expect(old.lines.map((l) => [l.fact, l.source, l.status])).to.deep.equal([["link.linked", "me", "chosen"], ["scholar", "wikidata", "suggested"], ["name.other", "openalex", "suggested"], ["scholar", "me", "chosen"]]);
        const s2 = { id: "900001", name: "Ada Quill", url: "https://www.semanticscholar.org/author/Ada-Quill/900001", h: 1, cites: 2, papers: 3, date: "2026-12-01" };
        expect(wvPpS2Join([s2], [])).to.deep.equal([s2]);
    });
});
