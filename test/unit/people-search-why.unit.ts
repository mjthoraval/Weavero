// Why a search lists a researcher (srchwhy140; MJT 2026-12-22 12:32, on "lostrel" listing somebody whose PhD advisor is
// Dorvin Lostrel: "It should show why the other researcher matches the search"). Contracts:
//  - the text searched and the reasons come from one list (wvPpSearchSources): nothing matches without a reason;
//  - no reason for a word already in view in the row; the reason explains the words that are not;
//  - what matches is as before.
// Written before the code: on 1.4.0-dev.103 the lib has no wvPpHitSourcesOf, and wvPpHitSourceOf knows neither the
// facts, the links, the identifiers, the other names nor the tags.
import { assert } from "chai";
import {
    WV_PP_SEARCH_MODES, wvPpHayHas, wvPpHitLineOf, wvPpHitSourcesOf, wvPpListFilter, wvPpInfos, wvPpSearchHay, wvPpSearchSources, wvPpSearchWords, wvPpHitFit, wvPpSearchModeOf,
} from "../../src/lib/people-list";
import {
    WV_PP_CONTACT_KINDS, WV_PP_FACTS_LIVE, WV_PP_NAME_FACT, WvPpLine, WvPpRecord, wvPpCountryName, wvPpFold, wvPpNameForms, wvPpNewRecord, wvPpShown,
} from "../../src/lib/people-record";

const NAME = "Quill, Ada";
const cname = (c: string) => wvPpCountryName(c, "en-US") || c;
const person = (over: Partial<WvPpRecord> = {}): WvPpRecord => Object.assign(wvPpNewRecord("p-1", "Quill", "Ada"), over);
const line = (fact: string, value: string, over: Partial<WvPpLine> = {}): WvPpLine => ({ fact, value, source: "wikidata", status: "suggested", ...over });
const why = (r: WvPpRecord, q: string, visible: string[] = [NAME], mode: "name" | "all" = "all") =>
    wvPpHitSourcesOf(r, wvPpSearchWords(q), { mode, visible, cname });
const said = (r: WvPpRecord, q: string, visible?: string[], mode?: "name" | "all") =>
    why(r, q, visible, mode).map((h) => [h.kind, h.fact || "", h.text, h.words.join(" ")].join("|"));

describe("lib/people-list -- why the search lists a researcher", () => {
    it("a link: the PhD advisor's name, the word not in the row", () => {
        const r = person({ lines: [line("link.advisor", "Bruno Marlow")] });
        assert.deepEqual(said(r, "marlow"), ["fact|link.advisor|Bruno Marlow|marlow"]);
        const h = why(r, "marlow")[0], l = wvPpHitLineOf(h, "PhD advisor:", h.words);
        assert.strictEqual(l.field, "PhD advisor:");
        assert.strictEqual(l.pre.join("") + l.rest.map((p) => p.text).join(""), "Bruno Marlow");
        assert.strictEqual(l.hit, "Marlow");
    });

    it("every kind of link, with its own fact", () => {
        for (const f of WV_PP_FACTS_LIVE.filter((d) => d.link)) {
            assert.deepEqual(said(person({ lines: [line(f.key, "Bruno Marlow")] }), "marlow"), ["fact|" + f.key + "|Bruno Marlow|marlow"]);
        }
    });

    it("no reason when each word is in view: the name, or a column that is on; with the column hidden, the reason", () => {
        const r = person({ lines: [line("link.advisor", "Bruno Marlow"), line("institution", "Kestrel University")], tags: ["soap films"] });
        assert.deepEqual(said(r, "quill"), []);
        assert.deepEqual(said(r, "ada quill"), []);
        assert.deepEqual(said(r, "kestrel", [NAME, "Kestrel University"]), []);
        assert.deepEqual(said(r, "kestrel"), ["fact|institution|Kestrel University|kestrel"]);
        assert.deepEqual(said(r, "marlow", [NAME, "Bruno Marlow"]), [], "the Advisor column");
        assert.deepEqual(said(r, "soap", [NAME, "soap films"]), [], "the Tags column");
        assert.deepEqual(said(r, "soap"), ["tag||soap films|soap"]);
    });

    it("a main field from zbMATH Open: found by the words of the page and by those kept; another source's topic as it is", () => {
        const say = (c: string, fact?: string) => (fact === "topics" ? (c === "Fluid mechanics" ? "Strömungsmechanik" : c) : cname(c));
        const r = person({ lines: [line("topics", "Fluid mechanics", { source: "zbmath" })] }), other = person({ lines: [line("topics", "Fluid mechanics", { source: "scholar" })] });
        const hits = (p: WvPpRecord, q: string) => wvPpHitSourcesOf(p, wvPpSearchWords(q), { mode: "all", visible: [NAME], cname: say }).map((h) => (h.fact || "") + "|" + h.text);
        assert.deepEqual(hits(r, "strömungsmechanik"), ["topics|Strömungsmechanik"]);
        assert.lengthOf(hits(r, "fluid"), 1);
        assert.deepEqual(hits(other, "strömungsmechanik"), []);
        assert.deepEqual(hits(other, "fluid"), ["topics|Fluid mechanics"]);
    });

    it("a query over two places explains the word not in view", () => {
        const r = person({ lines: [line("link.advisor", "Bruno Marlow")] });
        assert.deepEqual(said(r, "quill marlow"), ["fact|link.advisor|Bruno Marlow|marlow"]);
        assert.deepEqual(said(r, "marlow ada"), ["fact|link.advisor|Bruno Marlow|marlow"]);
    });

    it("words in two unseen places: both reasons, the one with the most words first", () => {
        const r = person({ lines: [line("link.advisor", "Bruno Marlow")], notes: "Asked about foam and soap" });
        assert.deepEqual(said(r, "marlow foam soap"), ["note||Asked about foam and soap|foam soap", "fact|link.advisor|Bruno Marlow|marlow"]);
        // One place that holds them all is enough.
        assert.deepEqual(said(person({ lines: [line("link.advisor", "Bruno Marlow")], notes: "Marlow on foam" }), "marlow foam"), ["note||Marlow on foam|marlow foam"]);
    });

    it("another form of the name, in both modes; a rejected form gives neither a match nor a reason", () => {
        const r = person({ lines: [line(WV_PP_NAME_FACT, "Ada Thistlewood", { source: "orcid" })] });
        for (const mode of WV_PP_SEARCH_MODES) assert.deepEqual(said(r, "thistle", [NAME], mode), ["name|" + WV_PP_NAME_FACT + "|Ada Thistlewood|thistle"], mode);
        assert.deepEqual(said(r, "ada", [NAME], "name"), []);
        const no = person({ lines: [line(WV_PP_NAME_FACT, "Ada Thistlewood", { source: "openalex", status: "rejected" })] });
        assert.isFalse(wvPpHayHas(wvPpSearchHay(no, "name"), "thistle"));
        assert.deepEqual(said(no, "thistle"), []);
    });

    it("Names explains names only: an advisor is no reason there, as it is no match", () => {
        const r = person({ lines: [line("link.advisor", "Bruno Marlow")] });
        assert.isFalse(wvPpHayHas(wvPpSearchHay(r, "name"), "marlow"));
        assert.deepEqual(said(r, "marlow", [NAME], "name"), []);
    });

    it("a country: by its name; its code said beside it when the code is what was typed", () => {
        const r = person({ lines: [line("country", "DE")] });
        assert.deepEqual(said(r, "germ"), ["fact|country|Germany|germ"]);
        assert.deepEqual(said(r, "de"), ["fact|country|Germany (DE)|de"]);
        assert.deepEqual(said(r, "de", [NAME, "Germany"]), ["fact|country|Germany (DE)|de"], "the column shows the name alone");
        assert.deepEqual(said(r, "germ", [NAME, "Germany"]), []);
    });

    it("a rejected value is no reason, as it is no match", () => {
        const r = person({ lines: [line("link.advisor", "Bruno Marlow", { status: "rejected" })] });
        assert.isFalse(wvPpHayHas(wvPpSearchHay(r, "all"), "marlow"));
        assert.deepEqual(said(r, "marlow"), []);
    });

    // One record a source: what the search reads there, alone.
    const VALUES: Record<string, string> = { "orcid": "0000-0002-1825-0097", "openalex": "A5012345678", "idref": "123456789", "wikidata": "Q4242424", "country": "DE", "phd.country": "FR",
        "phd.year": "1987", "birth.year": "1961", "web": "https://numbat.example/ada" };
    const one: Array<[string, WvPpRecord]> = [
        ...WV_PP_FACTS_LIVE.map((d): [string, WvPpRecord] => [d.key, person({ lines: [line(d.key, VALUES[d.key] || "Zebulon Wombat")] })]),
        ["tags", person({ tags: ["zebulon wombat"] })],
        ["note", person({ notes: "About a wombat,\nand Zebulon" })],
        ["event", person({ events: [{ id: "e", date: "2024-05-16", what: "Seminar", where: "Hydrohall", note: "wombats", link: "https://numbat.example/e" }] })],
        ...WV_PP_CONTACT_KINDS.map((k): [string, WvPpRecord] => ["contact " + k, person({ contact: [{ id: "c", kind: k, label: "Wombat desk", value: "zebulon@numbat.example" }] })]),
        ["custom", person({ custom: [{ id: "f", label: "Coffee", value: "ristretto" }] })],
    ];

    it("everything the search reads gives its reason: each fact in play, the tags, the note, the events, the contact details, the custom fields", () => {
        for (const [what, r] of one) {
            const list = wvPpSearchSources(r, "all", cname);
            assert.isNotEmpty(list, what);
            const own = new Set(["quill", "ada"]);
            const words = new Set(wvPpSearchHay(r, "all", cname).split(" ").filter((w) => !own.has(w)));
            assert.isAbove(words.size, 0, "fixture: " + what);
            for (const w of words) {
                // Whole, its start, and its middle, the ways a word is found.
                for (const q of new Set([w, w.slice(0, 2), w.slice(1)])) {
                    if (!q || !wvPpHayHas(wvPpSearchHay(r, "all", cname), q) || [...own].some((o) => o.startsWith(q))) continue;
                    const hits = why(r, q);
                    if (!hits.length) { assert.include(wvPpFold(NAME), q, what + ": " + q + " matches with no reason"); continue; }
                    assert.include(wvPpFold(hits[0].label + " " + hits[0].text), q, what + ": the reason holds " + q);
                }
            }
        }
    });

    it("the text searched is exactly the names and that list, in both modes", () => {
        for (const [what, r] of one) {
            for (const mode of WV_PP_SEARCH_MODES) {
                const all = [r.first, r.last, r.last, r.first, ...wvPpSearchSources(r, mode, cname).flatMap((s) => s.read)].join(" ");
                assert.strictEqual(wvPpSearchHay(r, mode, cname), wvPpFold(all), what + ", " + mode);
            }
        }
    });

    // dev.103's own text, written out: what matches has not changed.
    const before = (r: WvPpRecord, mode: string): string => {
        const name = wvPpFold([r.first, r.last, r.last, r.first, ...wvPpNameForms(r)].join(" "));
        if (mode === "name") return name;
        const vals: string[] = [];
        for (const d of WV_PP_FACTS_LIVE) {
            if (d.key === WV_PP_NAME_FACT) continue;
            for (const s of wvPpShown(r, d.key)) {
                vals.push(s.value);
                if (d.key === "country" || d.key === "phd.country") { const n = cname(s.value); if (n !== s.value) vals.push(n); }
            }
        }
        const flat = (s?: string) => (s || "").replace(/\s+/g, " ").trim();
        for (const e of r.events || []) vals.push(flat(e.date), [e.what, e.where, e.note, e.link].map(flat).filter(Boolean).join(", "));
        for (const c of r.contact || []) vals.push(["work", "home", "mobile", "other"].includes(c.label) ? "" : flat(c.label), flat(c.value));
        for (const c of r.custom || []) vals.push(flat(c.label), flat(c.value));
        return wvPpFold([name, ...vals, ...(r.tags || []), String(r.notes || "")].join(" "));
    };
    const full = person({
        lines: one.flatMap(([, r]) => r.lines).concat(line("institution", "Kestrel University", { source: "orcid", status: "confirmed" })),
        tags: ["soap", "films"], notes: "A note.\n Two lines", events: one.find((x) => x[0] === "event")![1].events,
        contact: [{ id: "a", kind: "email", label: "work", value: "ada@numbat.example" }, { id: "b", kind: "phone", label: "Desk", value: "+33 1" }],
        custom: [{ id: "f", label: "Coffee", value: "ristretto" }],
    });

    it("what matches is as in dev.103: the same text, for each source alone and all together", () => {
        for (const [what, r] of [...one, ["all", full] as [string, WvPpRecord]]) {
            for (const mode of WV_PP_SEARCH_MODES) assert.strictEqual(wvPpSearchHay(r, mode, cname), before(r, mode), what + ", " + mode);
        }
    });

    it("a query across two sources, matched as one run of letters, has its reasons too", () => {
        const hay = wvPpSearchHay(full, "all", cname), words = hay.split(" ");
        for (let i = 0; i + 1 < words.length; i++) {
            const q = words[i].slice(1) + " " + words[i + 1].slice(0, 3);
            if (words[i].length < 3 || !wvPpHayHas(hay, q)) continue;
            const seen = wvPpFold(NAME), told = why(full, q).flatMap((h) => h.words);
            for (const w of wvPpSearchWords(q)) assert.isTrue(told.includes(w) || seen.includes(w), JSON.stringify([q, w, told]));
        }
    });

    it("the list keeps finding by an advisor, a tag and another name; an empty search asks for no reason", () => {
        const r = full, infos = wvPpInfos([r]);
        for (const q of ["wombat", "soap", "ristretto"]) assert.lengthOf(wvPpListFilter([r], infos, { show: "all", q, filters: {}, mode: "all", cname }, null), 1, q);
        assert.deepEqual(why(r, ""), []);
    });
    it("a run of letters inside a word is found; a field added since is found; an unknown stored mode is All", () => {
        assert.isTrue(wvPpHayHas("bruno marlow", "arlow"));
        assert.isTrue(wvPpHayHas("bruno marlow", "uno mar"));
        const r = person();
        assert.notInclude(wvPpSearchHay(r, "all", cname), "ristretto");
        r.custom = [{ id: "f", label: "Coffee", value: "ristretto" }];
        r.modified = "2030-01-01T00:00:00.000Z";
        assert.include(wvPpSearchHay(r, "all", cname), "ristretto");
        assert.deepEqual(["name", "all", "bogus", undefined].map(wvPpSearchModeOf), ["name", "all", "all", "all"]);
    });
    it("one word in a fact and in the user's own field: the user's field is the reason", () => {
        const r = person({ lines: [line("link.advisor", "Bruno Marlow")], custom: [{ id: "f", label: "Lab mate", value: "Marlow" }] });
        assert.deepEqual(said(r, "marlow"), ["custom||Marlow|marlow"]);
    });
    describe("wvPpHitLineOf()", () => {
        const of = (text: string, q: string, max?: number, label = "", field = "Note:") => wvPpHitLineOf({ kind: label ? "custom" : "note", label, text }, field, wvPpSearchWords(q), max);
        const rest = (l: ReturnType<typeof of>) => l.rest.map((p) => p.text).join("");
        it("a closing bracket knows the piece of its opening one, and goes with it when that one is not drawn", () => {
            const l = of("Soap (Marlow) films", "marlow");
            assert.deepEqual(l.pre, ["Soap", " ("]);
            assert.deepEqual(l.rest, [{ text: "Marlow" }, { text: ")", open: 1 }, { text: " films" }]);
            assert.strictEqual(rest(of("Marlow on wet foams (see Bruno) here", "marlow bruno")), "Marlow … Bruno here");
        });
        it("two words side by side are one; far apart, only the dots stay between them", () => {
            assert.strictEqual(of("On wet jet paper folds", "jet paper").hit, "jet paper");
            assert.strictEqual(rest(of("Asked about foam in the winter of 2024 and about soap", "foam soap")), "foam … soap");
        });
        it("a long text is cut on a word's edge, before and after; a short one is not", () => {
            const l = of("Asked about wet foams and soap films by Marlow", "marlow", 20);
            assert.deepEqual([l.pre.join(""), l.more], [" and soap films by ", true]);
            assert.strictEqual(rest(of("Marlow writes about soap films and wet foams", "marlow", 20)), "Marlow writes about soap…");
            const s = of("Dr Bruno Marlow", "marlow");
            assert.deepEqual([s.pre.join(""), s.more, rest(s)], ["Dr Bruno ", false, "Marlow"]);
        });
        it("the word is in the field's own name: the line starts with it", () => {
            const l = of("ristretto", "marlow", undefined, "Marlow desk", "Marlow desk:");
            assert.deepEqual([l.named, l.field, l.hit, rest(l)], [true, "", "Marlow", "Marlow desk: ristretto"]);
        });
    });
    it("wvPpHitFit: the words found first, then the field's name, then the words before", () => {
        const r2 = (x: number) => Math.round(x * 100) / 100;
        const fit = (h: Partial<Parameters<typeof wvPpHitFit>[0]>) => {
            const f = wvPpHitFit({ field: "", pre: [], more: false, named: false, hit: "Marlow", rest: [{ text: "Marlow" }], ...h }, (t) => t.length);
            return [r2(f.name), f.pre.map(r2), f.dots.map(r2)];
        };
        assert.deepEqual(fit({ field: "Note:", pre: ["Soap", " "], rest: [{ text: "Marlow films" }] }), [15.6, [18.66, 15.6], [15.6, 18.66]]);
        assert.deepEqual(fit({}), [6.42, [], [1, 0]]);
        assert.deepEqual(fit({ named: true, pre: ["Lab of "], rest: [{ text: "Marlow: x" }] }), [0, [14.58], [1, 0]]);
    });
});
