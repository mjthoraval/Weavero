// Node-tier unit tests for src/lib/people-record.ts (a researcher's record:
// the facts, every source's value, the user's word on each) -- plain Node via
// `npm run test:unit`, no Zotero. The in-Zotero people*.spec.js keep the tab,
// the cards and the store; this file pins the record's rules, above all the
// promise that a Refresh never undoes what the user kept or rejected.
import { expect } from "chai";
import {
    wvPpFold, wvPpNormId, wvPpSame, wvPpSameRef, wvPpNameMatch, wvPpSplitName, wvPpFormKey, wvPpContactCheck, wvPpContactNorm,
    wvPpEventLink, wvPpEventNorm, wvPpEventsSorted, wvPpNewRecord, wvPpNormalizeRecord, wvPpMerge, wvPpAct, wvPpEdit, wvPpShown,
    wvPpIds, wvPpRecordIs, wvPpToday,
} from "../../src/lib/people-record";
import type { WvPpRecord, WvPpLine, WvPpEvent } from "../../src/lib/people-record";

const NOW = new Date("2026-11-29T10:00:00Z");
const fresh = (): WvPpRecord => wvPpNewRecord("p1", "Thoraval", "Marie-Jean", NOW);
const L = (fact: string, value: string, source: WvPpLine["source"], extra: Partial<WvPpLine> = {}): WvPpLine => ({ fact, value, source, status: "suggested", ...extra });
const statuses = (r: WvPpRecord, fact: string) => r.lines.filter((l) => l.fact === fact).map((l) => [l.value, l.source, l.status, !!l.isNew]);

describe("lib/people-record -- names and ids", () => {
    const split: Array<[string, { last: string; first: string }]> = [
        ["Marie-Jean Thoraval", { last: "Thoraval", first: "Marie-Jean" }],
        ["Thoraval, Marie-Jean", { last: "Thoraval", first: "Marie-Jean" }],
        ["Stéphane Le Dizès", { last: "Le Dizès", first: "Stéphane" }],
        ["Johannes  van der Waals", { last: "van der Waals", first: "Johannes" }],
        ["Pierre-Gilles de Gennes", { last: "de Gennes", first: "Pierre-Gilles" }],
        ["Rayleigh", { last: "Rayleigh", first: "" }],
        ["", { last: "", first: "" }],
    ];
    for (const [s, want] of split) it("wvPpSplitName(" + JSON.stringify(s) + ")", () => expect(wvPpSplitName(s)).to.deep.equal(want));

    it("a form of a name is one key in either written order", () => {
        expect(wvPpFormKey("Sauret, A")).to.equal(wvPpFormKey("A Sauret"));
        expect(wvPpFormKey("A. SAURET")).to.equal(wvPpFormKey("Sauret, A."));
        expect(wvPpFormKey("")).to.equal("");
    });

    const match: Array<[string, string, string, string, "exact" | "initials" | null]> = [
        ["Thoraval", "Marie-Jean", "THORAVAL", "Marie Jean", "exact"],
        ["Sauret", "Alban", "Sauret", "A.", "initials"],
        ["Sauret", "A. B.", "Sauret", "Alban", "initials"],
        // Full first names on both sides must agree.
        ["Sauret", "Alban", "Sauret", "Albert", null],
        ["Sauret", "Alban", "Sauret", "B.", null],
        ["Sauret", "Alban", "Sauret", "", null],
        ["Sauret", "", "Sauret", "", "exact"],
        ["Sauret", "Alban", "Saurer", "Alban", null],
        ["", "Alban", "", "Alban", null],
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
        ["openalex", "https://openalex.org/a5023888391", "A5023888391"],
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
        expect(wvPpSame("name.other", "Sauret, A", "A. Sauret")).to.equal(true);
        expect(wvPpSame("institution", "École polytechnique", "ecole  POLYTECHNIQUE.")).to.equal(true);
        expect(wvPpSame("institution", "LadHyX", "LMS")).to.equal(false);
    });
    it("wvPpSameRef: an id both name decides, else the names", () => {
        expect(wvPpSameRef("A", { orcid: "0000-0001-0000-0001" }, "B", { orcid: "0000-0001-0000-0001" })).to.equal(true);
        expect(wvPpSameRef("Same Name", { orcid: "0000-0001-0000-0001" }, "Same Name", { orcid: "0000-0001-0000-0002" })).to.equal(false);
        expect(wvPpSameRef("Lohse, D.", { orcid: "0000-0001-0000-0001" }, "lohse d", { wikidata: "Q1" })).to.equal(true);
        expect(wvPpSameRef("", undefined, "", undefined)).to.equal(false);
    });
    it("wvPpFold", () => expect(wvPpFold("  Le Dizès, S.-J. ")).to.equal("le dizes s j"));
});

describe("lib/people-record -- contacts and events", () => {
    const checks: Array<[string, string, string]> = [
        ["email", "a@b.fr", ""], ["email", "a@b", "email"], ["email", "a b@c.fr", "email"],
        ["phone", "+33 (0)1 69-33.52/00", ""], ["phone", "12", "phone"], ["phone", "call me", "phone"],
        ["web", "www.ladhyx.polytechnique.fr", ""], ["web", "ftp://x.org", "web"],
        ["address", "1 rue X", ""], ["address", "  ", "empty"], ["fax", "1", "kind"],
    ];
    for (const [k, v, want] of checks) it("wvPpContactCheck(" + k + ", " + JSON.stringify(v) + ") = " + JSON.stringify(want), () => expect(wvPpContactCheck(k, v)).to.equal(want));

    it("a contact as stored: an address's lines trimmed, a site given its https://, a default label; none when refused", () => {
        expect(wvPpContactNorm({ id: "c1", kind: "address", value: " LadHyX \r\n\r\n Palaiseau ", label: "" })).to.deep.equal({ id: "c1", kind: "address", label: "other", value: "LadHyX\nPalaiseau" });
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
        expect(wvPpEventNorm({ id: "e1", date: "2026-11", what: "Seminar", where: " LadHyX ", link: "javascript:x" })).to.deep.equal({ id: "e1", date: "2026-11", what: "Seminar", where: "LadHyX" });
    });
    it("events newest first; a month after its days, a year after its months; one date by what", () => {
        const ev = (date: string, what: string): WvPpEvent => ({ id: date + what, date, what });
        const sorted = wvPpEventsSorted([ev("2025", "a"), ev("2026-11", "m"), ev("2026-11-29", "d"), ev("2026", "y"), ev("2026-11-29", "c")]);
        expect(sorted.map((e) => e.date + " " + e.what)).to.deep.equal(["2026-11-29 c", "2026-11-29 d", "2026-11 m", "2026 y", "2025 a"]);
    });
});

describe("lib/people-record -- reading a stored record", () => {
    it("a new record is whole", () => {
        expect(fresh()).to.deep.equal({ id: "p1", last: "Thoraval", first: "Marie-Jean", variants: [], lines: [], followed: false, check: true, notes: "",
            created: NOW.toISOString(), modified: NOW.toISOString() });
    });
    it("not a record: no id", () => {
        for (const r of [null, {}, { id: 3 }, { id: "" }]) expect(wvPpNormalizeRecord(r)).to.equal(null);
    });
    it("bad lines go; a missing status is its source's; legacy variants become OpenAlex's name forms, not the name itself nor twice", () => {
        const r = wvPpNormalizeRecord({ id: "p9", last: "Sauret", first: "Alban", variants: ["A. Sauret", "Alban Sauret", "Sauret, A.", 3],
            lines: [{ fact: "orcid", value: "0000-0002-1234-5678", source: "orcid" }, { fact: "nope", value: "x", source: "me" }, { fact: "orcid", value: "", source: "me" },
                { fact: "position", value: "Prof", source: "elsewhere" }, { fact: "link.advisor", value: "Lohse", source: "thesesfr", ref: { orcid: "orcid.org/0000-0001-0000-0001", idref: "bad" } }],
            tags: [" a  b ", "a b", 4], scholar: "short" }) as WvPpRecord;
        expect(r.lines.map((l) => [l.fact, l.value, l.source, l.status])).to.deep.equal([
            ["orcid", "0000-0002-1234-5678", "orcid", "confirmed"],
            ["link.advisor", "Lohse", "thesesfr", "confirmed"],
            ["name.other", "A. Sauret", "openalex", "suggested"],
        ]);
        expect(r.lines[1].ref).to.deep.equal({ orcid: "0000-0001-0000-0001" });
        expect(r.tags).to.deep.equal(["a b"]);
        expect(r.scholar).to.equal(undefined);
        expect(r.variants).to.deep.equal([]);
    });
});

describe("lib/people-record -- the rules: merge, keep, reject, edit", () => {
    it("a fetch's values come in with their source's status; who shows: confirmed before suggested", () => {
        const r = fresh();
        expect(wvPpMerge(r, [L("institution", "LadHyX", "openalex"), L("institution", "LadHyX", "orcid")], "2026-11-01")).to.equal(2);
        expect(statuses(r, "institution")).to.deep.equal([["LadHyX", "openalex", "suggested", false], ["LadHyX", "orcid", "confirmed", false]]);
        const s = wvPpShown(r, "institution");
        expect(s.map((x) => [x.value, x.why, x.source, x.sources, x.conflict])).to.deep.equal([["LadHyX", "confirmed", "orcid", ["openalex", "orcid"], false]]);
    });

    it("values that come in together are never new to each other; a later different value is new, and a conflict", () => {
        const r = fresh();
        wvPpMerge(r, [L("institution", "LadHyX", "orcid"), L("institution", "LMS", "openalex")], "2026-11-01");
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

    it("name forms add up: never new, never a conflict", () => {
        const r = fresh();
        wvPpMerge(r, [L("name.other", "M.-J. Thoraval", "orcid")], "2026-11-01");
        wvPpMerge(r, [L("name.other", "Marie Jean Thoraval", "openalex")], "2026-11-02");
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

    it("wvPpToday is the local date", () => {
        expect(wvPpToday(new Date(2026, 0, 5, 23, 59))).to.equal("2026-01-05");
    });
});
