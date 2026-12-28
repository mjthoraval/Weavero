// A post on ORCID runs, is over, or has not begun: today decides, both ends (peoplefix357, review P8). Every person and place is
// invented.
import { expect } from "chai";
import { WvPpPlacesInput, wvPpPlaces } from "../../src/lib/people-places";
import { WvPpLine, WvPpRecord, wvPpAct, wvPpNewRecord, wvPpShown } from "../../src/lib/people-record";
import { wvPpFromOrcid } from "../../src/lib/people-sources";
import { wvPpOldTaken } from "../../src/lib/people-asked";

const iD = "0000-0002-1825-0097", TODAY = "2026-06-15";
type D = string | null;
const date = (d: D) => { if (!d) return null; const [y, m, day] = d.split("-"), v = (x?: string) => (x ? { value: x } : null); return { year: v(y), month: v(m), day: v(day) }; };
const job = (role: string, name: string, from: D, to: D, country = "SE") => ({ summaries: [{ "employment-summary": { "role-title": role, "start-date": date(from), "end-date": date(to), organization: { name, address: { country } } } }] });
const orcid = (...jobs: unknown[]) => ({ "orcid-identifier": { path: iD }, "activities-summary": { employments: { "affiliation-group": jobs } } });
const FACTS = ["position", "institution", "country"];
const said = (ls: readonly WvPpLine[]) => ls.filter((l) => FACTS.includes(l.fact)).map((l) => [l.value, l.years || ""].filter(Boolean).join(" "));
const read = (today: string, ...jobs: unknown[]) => said(wvPpFromOrcid(orcid(...jobs), iD, today));
const places = (today: string, ...jobs: unknown[]) => wvPpPlaces({ orcid: orcid(...jobs), today } as WvPpPlacesInput).map((p) => [p.name, p.now, p.over, p.runs]);

describe("lib/people-when -- a post today", () => {
    it("an end still to come: the post they have", () => {
        expect(read(TODAY, job("Fellow", "Fjord University", "2024", "2028"))).to.deep.equal(["Fellow 2024–2028", "Fjord University 2024–2028", "SE"]);
        // The end's year alone is the whole year; with a month, the month; with a day, that day too.
        for (const end of ["2026", "2026-06", "2026-06-15"]) expect(read(TODAY, job("Fellow", "Fjord University", "2024", end)).length, end).to.equal(3);
        for (const end of ["2025", "2026-05", "2026-06-14"]) expect(read(TODAY, job("Fellow", "Fjord University", "2024", end)), end).to.deep.equal([]);
    });
    it("a start still to come: not theirs yet", () => {
        const two = [job("Lecturer", "Fjord University", "2010", null), job("Professor", "Silt Institute", "2027", null, "NO")];
        expect(read(TODAY, ...two)).to.deep.equal(["Lecturer 2010–", "Fjord University 2010–", "SE"]);
        expect(read("2027-01-01", ...two)).to.deep.equal(["Professor 2027–", "Silt Institute 2027–", "NO", "Lecturer 2010–", "Fjord University 2010–", "SE"]);
        for (const [start, n] of [["2026", 3], ["2026-06", 3], ["2026-06-15", 3], ["2026-06-16", 0], ["2026-07", 0]] as const) expect(read(TODAY, job("Reader", "Fjord University", start, null)).length, start).to.equal(n);
    });
    it("no start, no end, an end without a year: as before", () => {
        expect(read(TODAY, job("Reader", "Fjord University", null, null))).to.deep.equal(["Reader", "Fjord University", "SE"]);
        const odd = job("Reader", "Fjord University", "2010", null); (odd.summaries[0]["employment-summary"] as Record<string, unknown>)["end-date"] = { year: null };
        expect(read(TODAY, odd)).to.deep.equal([]);
    });
    it("the affiliations: the same day, and its years", () => {
        const all = [job("Lecturer", "Fjord University", "2010", "2023"), job("Fellow", "Reed School", "2024", "2028"), job("Professor", "Silt Institute", "2027", null)];
        expect(places(TODAY, ...all)).to.deep.equal([["Reed School", true, false, [[2024, 2028]]], ["Silt Institute", false, false, [[2027, null]]], ["Fjord University", false, true, [[2010, 2023]]]]);
        expect(places("2029-01-01", ...all)[0]).to.deep.equal(["Silt Institute", true, false, [[2027, null]]]);
    });
    it("the open post that started last is the one shown, a fixed term too", () => {
        const y = new Date().getFullYear(), r = wvPpNewRecord("p1", "Fewcombe", "Rae");
        r.lines = [job("PhD student", "Dune College", "1998", null), job("Fellow", "Fjord University", String(y - 2), String(y + 2))].map((j) => wvPpFromOrcid(orcid(j), iD)).flat().map((l) => ({ ...l, status: "confirmed" as const }));
        expect(wvPpShown(r, "position")[0].value).to.equal("Fellow");
        expect(wvPpShown(r, "institution")[0].value).to.equal("Fjord University");
        expect(wvPpShown(r, "position")[0].conflict).to.equal(false);
    });

    describe("a record saved before, from the answer it kept", () => {
        const kept = (json: unknown, day = "2026-05-01") => ({ date: day, raw: { orcid: json } });
        const rec = (...ls: Array<[string, string, string?, WvPpLine["status"]?]>): WvPpRecord => {
            const r = wvPpNewRecord("p1", "Fewcombe", "Rae");
            r.lines.push({ fact: "orcid", value: iD, source: "orcid", status: "confirmed", date: "2026-05-01" });
            for (const [fact, value, years, status] of ls) r.lines.push({ fact, value, ...(years ? { years } : {}), source: "orcid", status: status || "confirmed", date: "2026-05-01" });
            return r;
        };
        it("the post with an end to come is there, not marked new, and the one not begun goes; once", () => {
            const json = orcid(job("Fellow", "Fjord University", "2024", "2028"), job("Professor", "Silt Institute", "2027", null, "NO"));
            const r = rec(["position", "Professor", "2027–"], ["institution", "Silt Institute", "2027–"], ["country", "NO"]);
            expect(wvPpOldTaken(r, kept(json), TODAY)).to.equal(true);
            expect(said(r.lines)).to.deep.equal(["Fellow 2024–2028", "Fjord University 2024–2028", "SE"]);
            expect(r.lines.some((l) => l.isNew)).to.equal(false);
            expect(wvPpOldTaken(r, kept(json), TODAY)).to.equal(false);
        });
        it("a post that ended since the look-up goes, one that began since comes", () => {
            const json = orcid(job("Fellow", "Fjord University", "2024", "2026-05-31"), job("Reader", "Reed School", "2026-06-01", null));
            const r = rec(["position", "Fellow", "2024–2026"], ["institution", "Fjord University", "2024–2026"], ["country", "SE"]);
            expect(wvPpOldTaken(r, kept(json), TODAY)).to.equal(true);
            expect(said(r.lines)).to.deep.equal(["SE", "Reader 2026–", "Reed School 2026–"]);
        });
        it("no date to come: nothing is looked at; the user's word stays; an iD not theirs changes nothing", () => {
            const plain = rec(["position", "Lecturer"]), json = orcid(job("Fellow", "Fjord University", "2024", "2028"));
            expect(wvPpOldTaken(plain, kept(orcid(job("Reader", "Reed School", "2010", null), job("Clerk", "Dune College", "2001", "2009"))), TODAY)).to.equal(false);
            const r = rec(["institution", "Fjord University"]);
            wvPpAct(r, "institution", "Fjord University", "reject");
            wvPpOldTaken(r, kept(json), TODAY);
            expect(r.lines.filter((l) => l.fact === "institution").map((l) => l.status)).to.deep.equal(["rejected"]);
            const other = rec(["position", "Lecturer"]); other.lines[0].value = "0000-0000-0000-9305";
            expect(wvPpOldTaken(other, kept(json), TODAY)).to.equal(false);
        });
    });
});
