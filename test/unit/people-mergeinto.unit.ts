// Node-tier unit tests for lib/people-list.ts wvPpMergeInto (what the user did on the record that goes) and
// lib/people-sources.ts wvPpMetrics (a profile that was not read), pplrev141. Every record is invented.
import { expect } from "chai";
import { WvPpLine, WvPpRecord, wvPpMatchLines, wvPpNewRecord, wvPpNormalizeRecord, wvPpShown, wvPpPlaceAs } from "../../src/lib/people-record";
import { wvPpMergeInto } from "../../src/lib/people-list";
import { wvPpPlaceAct, wvPpPlaceRows, wvPpPlaces } from "../../src/lib/people-places";
import { wvPpMetrics } from "../../src/lib/people-sources";

const rec = (first: string, lines: Array<Partial<WvPpLine>>) => {
    const r = wvPpNewRecord("p" + first, "Testa", first, new Date("2026-12-23T00:00:00Z"));
    r.lines = lines.map((l) => ({ source: "openalex", status: "suggested", ...l } as WvPpLine));
    return r;
};

describe("lib/people-list -- wvPpMergeInto(), the user's word", () => {
    it("one value kept, one years and one evidence for a line both records hold", () => {
        const ev = { uri: "zotero://select/library/items/ABCD2345" } as unknown as WvPpLine["ev"];
        const keep = rec("Ann", [{ fact: "link.advisor", value: "Nemo Nobodi" }, { fact: "position", value: "Reader" }]);
        const drop = rec("A.", [{ fact: "link.advisor", value: "Nemo Nobodi", ev }, { fact: "position", value: "Reader", years: "2018\u2013" }]);
        wvPpMergeInto(keep, drop);
        expect(keep.lines.find((l) => l.fact === "link.advisor")!.ev).to.deep.equal(ev);
        expect(keep.lines.find((l) => l.fact === "link.advisor")!.ev, "a copy").to.not.equal(ev);
        expect(keep.lines.find((l) => l.fact === "position")!.years).to.equal("2018\u2013");
    });
    for (const fact of ["phd.institution", "institution"]) {
        it(fact + ": a different value kept on each record leaves the kept record's, the other an alternative", () => {
            const keep = rec("Ann", [{ fact, value: "Nowhere", status: "chosen", source: "me" }]), drop = rec("A.", [{ fact, value: "Elsewhere", status: "chosen", source: "me" }]);
            wvPpMergeInto(keep, drop);
            expect(keep.lines.filter((l) => l.fact === fact).map((l) => [l.value, l.status])).to.deep.equal([["Nowhere", "chosen"], ["Elsewhere", "alternative"]]);
        });
        it(fact + ": both hold the two values, each kept another", () => {
            const two = (a: "chosen" | "suggested", b: "chosen" | "suggested") => [{ fact, value: "Elsewhere", status: a }, { fact, value: "Nowhere", status: b }];
            const keep = rec("Ann", two("suggested", "chosen")), drop = rec("A.", two("chosen", "suggested"));
            wvPpMergeInto(keep, drop);
            expect(keep.lines.filter((l) => l.fact === fact && l.status === "chosen").map((l) => l.value)).to.deep.equal(["Nowhere"]);
            expect(wvPpShown(keep, fact)[0].value).to.equal("Nowhere");
        });
    }
    it("a value kept on the record that goes alone: the kept record's others become alternatives", () => {
        const keep = rec("Ann", [{ fact: "institution", value: "Nowhere" }]), drop = rec("A.", [{ fact: "institution", value: "Elsewhere", status: "chosen", source: "me" }]);
        wvPpMergeInto(keep, drop);
        expect(keep.lines.map((l) => [l.value, l.status]).slice(0, 2)).to.deep.equal([["Nowhere", "alternative"], ["Elsewhere", "chosen"]]);
    });
    // pplrev141c (2026-12-23): the word was looked for on the same source's line only.
    const of = (r: ReturnType<typeof rec>, fact: string) => r.lines.filter((l) => l.fact === fact).map((l) => [l.value, l.source, l.status].join(" "));
    it("a value rejected on one record stays rejected when another source gives it on the other, either way", () => {
        for (const [fact, value] of [["institution", "Wrong Hall"], ["link.advisor", "Nemo Nobodi"], ["phd.year", "1901"]]) {
            const no = () => rec("Ann", [{ fact, value, status: "rejected" }]), says = () => rec("A.", [{ fact, value, source: "wikidata" }, { fact, value, source: "orcid", status: "confirmed" }]);
            for (const [keep, drop] of [[no(), says()], [says(), no()]]) {
                wvPpMergeInto(keep, drop);
                expect(of(keep, fact).every((x) => x.endsWith(" rejected")), fact + ": " + of(keep, fact)).to.equal(true);
                expect(wvPpShown(keep, fact)).to.deep.equal([]);
            }
        }
    });
    it("the user's word on both: the kept record's, whichever the sources", () => {
        const line = (status: WvPpLine["status"], source: WvPpLine["source"]) => ({ fact: "topics", value: "Foams", status, source });
        const kept = rec("Ann", [line("chosen", "openalex")]);
        wvPpMergeInto(kept, rec("A.", [line("rejected", "wikidata")]));
        expect(wvPpShown(kept, "topics").map((s) => s.why)).to.deep.equal(["chosen"]);
        const not = rec("Ann", [line("rejected", "openalex")]);
        wvPpMergeInto(not, rec("A.", [line("chosen", "wikidata")]));
        expect(wvPpShown(not, "topics")).to.deep.equal([]);
    });
    it("a value rejected from one source and typed by the user stands, on either record", () => {
        const both = () => rec("Ann", [{ fact: "topics", value: "Foams", status: "rejected" }, { fact: "topics", value: "Foams", status: "chosen", source: "me" }]);
        const says = () => rec("A.", [{ fact: "topics", value: "Foams", source: "wikidata" }]);
        for (const [keep, drop] of [[both(), says()], [says(), both()]]) {
            wvPpMergeInto(keep, drop);
            expect(wvPpShown(keep, "topics").map((s) => s.why)).to.deep.equal(["chosen"]);
        }
    });
    it("a Reject on the record that goes holds beside another value kept; a source's own status is not the user's word", () => {
        const fact = "phd.institution";
        const a = rec("Ann", [{ fact, value: "Nowhere", source: "me", status: "chosen" }, { fact, value: "Elsewhere" }]);
        wvPpMergeInto(a, rec("A.", [{ fact, value: "Elsewhere", status: "rejected" }]));
        expect(of(a, fact)).to.deep.equal(["Nowhere me chosen", "Elsewhere openalex rejected"]);
        const b = rec("Ann", [{ fact, value: "Dune College", source: "thesesfr", status: "confirmed" }]);
        wvPpMergeInto(b, rec("A.", [{ fact, value: "Dune College", source: "thesesfr", status: "suggested", unsure: true }]));
        expect(of(b, fact)).to.deep.equal(["Dune College thesesfr confirmed"]);
        const c = rec("Ann", [{ fact: "topics", value: "Foams", status: "rejected" }, { fact: "topics", value: "Foams", status: "chosen", source: "me" }]);
        wvPpMergeInto(c, rec("A.", [{ fact: "topics", value: "Foams", source: "wikidata" }]));
        expect(of(c, "topics")).to.deep.equal(["Foams openalex rejected", "Foams me chosen", "Foams wikidata suggested"]);
    });
    it("the kept record's evidence and years stay, years taken off too; the posts a country is read from add up", () => {
        const ev = (page: string) => ({ group: null, key: "ABCD2345", page });
        const keep = rec("Ann", [{ fact: "link.advisor", value: "Nemo Nobodi", ev: ev("3") }, { fact: "position", value: "Reader", years: "2018–" },
            { fact: "institution", value: "Nowhere", source: "me", status: "chosen", noYears: true }, { fact: "country", value: "NL", source: "orcid", status: "confirmed", at: ["Dune College"] }]);
        wvPpMergeInto(keep, rec("A.", [{ fact: "link.advisor", value: "Nemo Nobodi", ev: ev("7") }, { fact: "position", value: "Reader", years: "2015–2017" },
            { fact: "institution", value: "Nowhere", source: "me", status: "chosen", years: "2018–" }, { fact: "country", value: "NL", source: "orcid", status: "confirmed", at: ["Fjord University"] }]));
        const l = (fact: string) => keep.lines.find((x) => x.fact === fact)!;
        expect([l("link.advisor").ev!.page, l("position").years, l("institution").years]).to.deep.equal(["3", "2018–", undefined]);
        expect(l("country").at).to.deep.equal(["Dune College", "Fjord University"]);
        expect(l("country")).to.not.have.property("ev");
    });
    it("the record's own fields: keep's first, drop's where keep has none; the counted works of both", () => {
        const from = (key: string) => ({ lib: 1, key, title: "On " + key });
        const keep = rec("Ann", []), drop = rec("A.", []);
        keep.check = drop.check = false;
        Object.assign(keep, { from: from("AAAA2222"), aft: "11", created: "2026-01-01T00:00:00.000Z", notSame: [drop.id, "p5"], own: { add: ["W1"], drop: ["W2"] } });
        Object.assign(drop, { from: from("BBBB3333"), aft: "22", created: "2026-05-01T00:00:00.000Z", own: { add: ["W2", "W3"], drop: ["W1", "W4"] } });
        wvPpMergeInto(keep, drop);
        expect([keep.followed, keep.check, keep.from!.key, keep.aft, keep.created, keep.notSame]).to.deep.equal([false, false, "AAAA2222", "11", "2026-01-01T00:00:00.000Z", ["p5"]]);
        expect(keep.own).to.deep.equal({ add: ["W1", "W3"], drop: ["W2", "W4"] });
        const bare = wvPpMergeInto(rec("Ann", []), drop);
        expect([bare.from!.key, bare.aft, bare.own]).to.deep.equal(["BBBB3333", "22", { add: ["W2", "W3"], drop: ["W1", "W4"] }]);
    });
    it("the name of the record that goes, already a form of the kept one: one line", () => {
        const keep = rec("Ann", [{ fact: "name.other", value: "A. Testa", source: "orcid", status: "confirmed" }]);
        wvPpMergeInto(keep, rec("A.", []));
        expect(of(keep, "name.other")).to.deep.equal(["A. Testa orcid confirmed"]);
    });
});

// mergeword144 (2026-12-26): one university in the history twice, where they took their PhD (ORCID) and where they had a post
// (INSPIRE). The user's word on one of the two went to the other when two records became one.
describe("lib/people-list -- wvPpMergeInto(), the user's word on the PhD and on a post at one university", () => {
    const DAY = "2026-12-26", FJORD = "Fjord University", DUNE = "Dune College";
    const y = (n: number) => ({ year: { value: String(n) } });
    const study = (name: string) => ({ summaries: [{ "education-summary": { "role-title": "PhD", "start-date": y(2000), "end-date": y(2004), organization: { name, address: { country: "NO" } } } }] });
    const places = (...names: string[]) => wvPpPlaces({ thisYear: 2026,
        orcid: { "activities-summary": { educations: { "affiliation-group": names.map(study) } } },
        inspire: names.map((name, i) => ({ name, role: "Senior", phd: false, from: 2010 + i, to: null, now: true })) });
    type Word = "keep" | "reject";
    /** A record of these two sources, and the user's words on it: [university, PhD or post, word]. */
    const person = (first: string, ps: ReturnType<typeof places>, ...words: Array<[string, "phd" | "post", Word]>) => {
        const r = rec(first, ps.map((p) => ({ fact: p.phd ? "phd.institution" : "institution", value: p.name, source: p.source, status: "confirmed" })));
        for (const [name, as, word] of words) wvPpPlaceAct(r, ps.find((p) => p.name === name && p.phd === (as === "phd"))!, word, DAY, ps);
        return r;
    };
    /** What the page has of each line of the history: "phd rejected". */
    const seen = (r: WvPpRecord, ps: ReturnType<typeof places>) => wvPpPlaceRows(r, ps).filter((x) => x.place).map((x) => (ps.length > 2 ? x.name + " " : "") + (x.place!.phd ? "phd " : "post ") + (x.status || "-")).sort();
    const worded = (r: WvPpRecord) => r.lines.filter((l) => l.fact === "place").map((l) => [l.value, l.source, l.as || "-", l.status].join(" ")).sort();
    /** The word on a place of a Weavero of before `as`. */
    const old = (r: WvPpRecord) => { for (const l of r.lines) delete l.as; return r; };
    const again = (r: WvPpRecord) => wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!;

    it("the fixture: the university is there twice, the PhD's from ORCID and the post's from INSPIRE", () => {
        expect(places(FJORD).map((p) => [p.name, p.source, p.phd]).sort()).to.deep.equal([[FJORD, "inspire", false], [FJORD, "orcid", true]]);
    });
    const ps = places(FJORD);
    const rows: Array<[string, Array<["phd" | "post", Word]>, Array<["phd" | "post", Word]>, string[]]> = [
        ["the PhD kept here, the post removed there", [["phd", "keep"]], [["post", "reject"]], ["phd chosen", "post rejected"]],
        ["the PhD removed here, the post kept there", [["phd", "reject"]], [["post", "keep"]], ["phd rejected", "post chosen"]],
        ["the post kept here, the PhD removed there", [["post", "keep"]], [["phd", "reject"]], ["phd rejected", "post chosen"]],
        ["the post removed here, the PhD kept there", [["post", "reject"]], [["phd", "keep"]], ["phd chosen", "post rejected"]],
        ["both words there: the PhD removed, the post kept", [], [["phd", "reject"], ["post", "keep"]], ["phd rejected", "post chosen"]],
        ["both words there: the PhD kept, the post removed", [], [["phd", "keep"], ["post", "reject"]], ["phd chosen", "post rejected"]],
        ["both words here, both the other way there: the kept record's", [["phd", "reject"], ["post", "keep"]], [["phd", "keep"], ["post", "reject"]], ["phd rejected", "post chosen"]],
        ["both words here, one there", [["phd", "keep"], ["post", "reject"]], [["post", "keep"]], ["phd chosen", "post rejected"]],
        ["one word here, both there", [["phd", "keep"]], [["phd", "reject"], ["post", "reject"]], ["phd chosen", "post rejected"]],
        ["the PhD removed here alone", [["phd", "reject"]], [], ["phd rejected", "post -"]],
        ["the PhD removed there alone", [], [["phd", "reject"]], ["phd rejected", "post -"]],
    ];
    for (const [name, here, there, want] of rows) {
        it(name, () => {
            const of = (words: Array<["phd" | "post", Word]>) => words.map(([as, w]) => [FJORD, as, w] as [string, "phd" | "post", Word]);
            const drop = person("M.", ps, ...of(there)), before = JSON.stringify(drop), keep = wvPpMergeInto(person("Mette-Jane", ps, ...of(here)), drop);
            expect(seen(keep, ps)).to.deep.equal(want);
            expect(seen(again(keep), ps), "written and read again").to.deep.equal(want);
            // The institution goes from the page with the post, never with the PhD.
            expect(wvPpMatchLines(keep).some((l) => l.fact === "institution"), "Institution").to.equal(!want.includes("post rejected"));
            expect(JSON.stringify(drop), "the other record is as it was: a refused save puts it back").to.equal(before);
        });
    }
    it("one source for the PhD's word on one record and the post's on the other: two words still", () => {
        const word = (as: "phd" | "post", status: WvPpLine["status"]) => ({ fact: "place", value: FJORD, source: "orcid" as const, as, status });
        expect(worded(wvPpMergeInto(rec("Mette-Jane", [word("phd", "chosen")]), rec("M.", [word("post", "rejected")])))).to.deep.equal([FJORD + " orcid phd chosen", FJORD + " orcid post rejected"]);
        expect(worded(wvPpMergeInto(rec("Mette-Jane", [word("post", "chosen")]), rec("M.", [word("post", "rejected")]))), "one word on the post: the kept record's").to.deep.equal([FJORD + " orcid post chosen"]);
    });
    it("several universities: each word stays on its own line of its own university", () => {
        const two = places(FJORD, DUNE);
        const keep = wvPpMergeInto(person("Mette-Jane", two, [FJORD, "phd", "keep"], [DUNE, "post", "reject"]), person("M.", two, [FJORD, "post", "reject"], [DUNE, "phd", "keep"], [DUNE, "post", "keep"]));
        expect(seen(keep, two)).to.deep.equal([DUNE + " phd chosen", DUNE + " post rejected", FJORD + " phd chosen", FJORD + " post rejected"]);
    });
    it("words of before `as` on both records: one word on the university, the kept record's, as before", () => {
        for (const [mine, theirs, want] of [["keep", "reject", "chosen"], ["reject", "keep", "rejected"]] as Array<[Word, Word, string]>) {
            for (const [a, b] of [["phd", "post"], ["post", "phd"], ["phd", "phd"], ["post", "post"]] as Array<["phd" | "post", "phd" | "post"]>) {
                const keep = wvPpMergeInto(old(person("Mette-Jane", ps, [FJORD, a, mine])), old(person("M.", ps, [FJORD, b, theirs])));
                expect(worded(keep).map((x) => x.split(" ").slice(-2).join(" ")), a + " " + b).to.deep.equal(Array(a === b ? 1 : 2).fill("- " + want));
            }
        }
        // Alone, it goes over as it is.
        const one = wvPpMergeInto(person("Mette-Jane", ps), old(person("M.", ps, [FJORD, "phd", "reject"])));
        expect([worded(one), seen(one, ps)]).to.deep.equal([[FJORD + " orcid - rejected"], ["phd rejected", "post -"]]);
    });
    it("a word of before `as` and one that says which: the old one is on the line it was on", () => {
        const of = (as: "phd" | "post", w: Word, was: boolean) => { const r = person(was ? "M." : "Mette-Jane", ps, [FJORD, as, w]); return was ? old(r) : r; };
        for (const [mine, theirs] of [["keep", "reject"], ["reject", "keep"]] as Array<[Word, Word]>) {
            const st = (w: Word) => (w === "keep" ? "chosen" : "rejected");
            for (const oldKept of [true, false]) {
                const on = (a: "phd" | "post", b: "phd" | "post") => seen(wvPpMergeInto(of(a, mine, oldKept), of(b, theirs, !oldKept)), ps);
                const why = mine + "/" + theirs + (oldKept ? ", the old one kept" : ", the old one goes");
                expect(on("phd", "post"), why).to.deep.equal(["phd " + st(mine), "post " + st(theirs)]);
                expect(on("post", "phd"), why).to.deep.equal(["phd " + st(theirs), "post " + st(mine)]);
                expect(on("phd", "phd"), why).to.deep.equal(["phd " + st(mine), "post -"]);
                expect(on("post", "post"), why).to.deep.equal(["phd -", "post " + st(mine)]);
            }
        }
    });
    it("what a word is about is read again when it changes on the line", () => {
        const r = old(person("Mette-Jane", ps, [FJORD, "post", "reject"])), has = () => wvPpMatchLines(r).some((l) => l.fact === "institution");
        expect(has()).to.equal(false);
        r.lines.find((l) => l.fact === "place")!.as = "phd";
        expect(has()).to.equal(true);
    });
    it("a word of before `as`, its record without the source's lines: the PhD, as the same source's word there says", () => {
        const l: WvPpLine = { fact: "place", value: FJORD, source: "orcid", status: "chosen" };
        expect(wvPpPlaceAs(l, [l], [l, { ...l, as: "phd" }])).to.equal("phd");
        expect(wvPpPlaceAs(l, [l], [l, { ...l, as: "phd", source: "inspire" }])).to.equal("post");
    });
    it("a word of before `as` on the record that goes: that record is as it was", () => {
        const drop = old(person("A.", ps, [FJORD, "post", "reject"])), before = JSON.stringify(drop);
        wvPpMergeInto(person("Ann", ps, [FJORD, "phd", "keep"]), drop);
        expect(JSON.stringify(drop)).to.equal(before);
    });
});

describe("lib/people-sources -- wvPpMetrics(), a profile that was not read", () => {
    const a = { id: "A1", cited_by_count: 90, summary_stats: { h_index: 9, i10_index: 5 } };
    const works = [{ id: "W1", cited: 3 }, { id: "W2", cited: 1 }] as unknown as Parameters<typeof wvPpMetrics>[1];
    it("one of two: its figures are not said to be the whole person's", () => {
        const m = wvPpMetrics([a, undefined], works)!;
        expect([m.from, m.h, m.profiles]).to.deep.equal(["works", 1, 1]);
    });
    it("the only one, read: its own figures", () => { expect(wvPpMetrics([a], works)!.from).to.equal("openalex"); });
    it("the only one, not read: the figures of the works, no error", () => {
        expect(wvPpMetrics([undefined], works)).to.deep.equal({ h: 1, i10: 0, cites: 4, from: "works", profiles: 0, works: 2 });
    });
    it("the i10-index counts the works cited ten times or more", () => {
        const cited = [25, 10, 9].map((n, i) => ({ id: "W" + i, cited: n })) as unknown as Parameters<typeof wvPpMetrics>[1];
        expect(wvPpMetrics([], cited)).to.include({ h: 3, i10: 2, cites: 44 });
    });
});
