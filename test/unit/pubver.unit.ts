// Node-tier unit tests of "this preprint has a published version" (src/lib/pubver.ts, pubver146). Invented papers only.
import { expect } from "chai";
import { WvPvAnswers, wvPvAnswers, wvPvBook, wvPvDoc, wvPvOf, wvPvPreprint, wvPvRead, wvPvUrl } from "../../src/lib/pubver";

const AX = "10.48550/arxiv.2101.01234";
const loc = (url: string, type: string | null, name: string, version: string | null) => ({ landing_page_url: url, version, source: type ? { display_name: name, type } : null });
const JOURNAL = loc("https://doi.org/10.5555/jfm.1", "journal", "Journal of Invented Fluids", "publishedVersion");
const ARXIV = loc("http://arxiv.org/abs/2101.01234", "repository", "arXiv", "submittedVersion");
const work = (o: Record<string, unknown> = {}) => ({
    doi: "https://doi.org/10.5555/JFM.1", display_name: "Drops that never fall on an invented plate", publication_year: 2022,
    primary_location: JOURNAL, locations: [JOURNAL, ARXIV], biblio: { volume: "912", first_page: "A17" }, authorships: [{ author: { display_name: "Ada Nobody" } }], ...o,
});
const answer = (...works: unknown[]) => ({ results: works });
const read = (json: unknown, asked = [AX]) => wvPvRead(json, asked)!;
const PUB = { doi: "10.5555/jfm.1", title: "Drops that never fall on an invented plate", journal: "Journal of Invented Fluids", year: "2022", volume: "912", page: "A17", authors: ["Nobody"] };

describe("lib/pubver -- the preprint a reference cites", () => {
    it("an arXiv identifier, whatever its form and version", () => {
        for (const t of ["Nobody, A. 2021 Drops. arXiv:2101.01234v2.", "Nobody A. (2021) Drops. https://arxiv.org/abs/2101.01234", "Nobody, A. Drops. arXiv preprint arXiv:2101.01234 (2021).", "Nobody. https://doi.org/10.48550/arXiv.2101.01234"])
            expect(wvPvPreprint(t), t).to.equal(AX);
        expect(wvPvPreprint("Nobody A., hep-th/9901001 (1999)")).to.equal("10.48550/arxiv.hep-th/9901001");
    });
    it("the DOI of a preprint server", () => {
        expect(wvPvPreprint("Nobody A. Drops. bioRxiv https://doi.org/10.1101/2021.02.08.430000 (2021).")).to.equal("10.1101/2021.02.08.430000");
        expect(wvPvPreprint("Nobody A. Drops. bioRxiv 10.1101/123456 (2017).")).to.equal("10.1101/123456");
        expect(wvPvPreprint("Nobody A. Drops. ChemRxiv 10.26434/chemrxiv-2021-abcde")).to.equal("10.26434/chemrxiv-2021-abcde");
        expect(wvPvPreprint("Nobody A. Drops. Research Square https://doi.org/10.21203/rs.3.rs-45350/v1")).to.equal("10.21203/rs.3.rs-45350/v1");
    });
    it("bioRxiv's and medRxiv's newer prefix, and the version at the end of an address", () => {
        expect(wvPvPreprint("Nobody A. Drops. bioRxiv https://doi.org/10.64898/2026.01.05.123456 (2026).")).to.equal("10.64898/2026.01.05.123456");
        expect(wvPvPreprint("Nobody A. Drops. https://www.biorxiv.org/content/10.1101/2021.02.08.430000v1")).to.equal("10.1101/2021.02.08.430000");
        expect(wvPvPreprint("Nobody A. Drops. https://www.medrxiv.org/content/10.64898/2026.01.05.123456v12")).to.equal("10.64898/2026.01.05.123456");
        expect(wvPvPreprint("Nobody A. Drops. 10.1101/2021.02.08.430000, https://www.biorxiv.org/content/10.1101/2021.02.08.430000v2")).to.equal("10.1101/2021.02.08.430000");
        for (const end of ["v2.full", "v1.full.pdf", "v1.full-text", "v3.abstract", "v1/reviews"])
            expect(wvPvPreprint("Nobody A. Drops. 10.1101/2021.02.08.430000, https://www.biorxiv.org/content/10.1101/2021.02.08.430000" + end), end).to.equal("10.1101/2021.02.08.430000");
    });
    it("a journal's DOI is no preprint, the same publisher's included", () => {
        expect(wvPvPreprint("Nobody A. Drops. Genes Dev. 10.1101/gad.123456.111")).to.equal("");
        expect(wvPvPreprint("Nobody A. Drops. J. Inv. Fluids 912, A17. https://doi.org/10.5555/jfm.1")).to.equal("");
        expect(wvPvPreprint("Nobody A. Drops, 2021.")).to.equal("");
    });
    it("a journal's DOI beside the preprint's, or two preprints: none", () => {
        expect(wvPvPreprint("Nobody A. Drops. 10.5555/jfm.1, arXiv:2101.01234")).to.equal("");
        expect(wvPvPreprint("Nobody A., arXiv:2101.01234; Nobody B., arXiv:2102.04321")).to.equal("");
    });
});

describe("lib/pubver -- OpenAlex's answer", () => {
    it("one work with both: the published version, its journal and its year", () => {
        expect(read(answer(work())).get(AX)).to.deep.equal(PUB);
    });
    it("a work without the preprint among its places says nothing of it", () => {
        expect(read(answer(work({ locations: [JOURNAL] }))).get(AX)).to.equal(undefined);
    });
    it("a preprint alone: none", () => {
        expect(read(answer(work({ doi: "https://doi.org/" + AX, primary_location: ARXIV, locations: [ARXIV] }))).get(AX)).to.equal(null);
    });
    it("another preprint server's DOI, a repository's copy, or a version not published: none", () => {
        const other = loc("https://doi.org/10.21203/rs.3.rs-1/v1", "repository", "Research Square", "submittedVersion");
        expect(read(answer(work({ doi: "https://doi.org/10.21203/rs.3.rs-1/v1", primary_location: other, locations: [other, ARXIV] }))).get(AX)).to.equal(null);
        expect(read(answer(work({ primary_location: { ...JOURNAL, version: "submittedVersion" } }))).get(AX)).to.equal(null);
        expect(read(answer(work({ primary_location: { ...JOURNAL, source: { display_name: "Zenodo", type: "repository" } } }))).get(AX)).to.equal(null);
    });
    it("the published DOI must be the journal's page", () => {
        expect(read(answer(work({ doi: "https://doi.org/10.5555/other" }))).get(AX)).to.equal(null);
    });
    it("two works that disagree: none", () => {
        const J2 = loc("https://doi.org/10.5555/jfm.2", "journal", "Annals of Nothing", "publishedVersion");
        expect(read(answer(work(), work({ doi: "https://doi.org/10.5555/jfm.2", primary_location: J2, locations: [J2, ARXIV] }))).get(AX)).to.equal(null);
    });
    it("what is no answer is not one", () => {
        expect(wvPvRead(null, [AX])).to.equal(null);
        expect(wvPvRead({ error: "x" }, [AX])).to.equal(null);
    });
    it("the request: the preprints' DOIs alone, at most 50", () => {
        const url = wvPvUrl([AX, "10.1101/123456"]);
        expect(url).to.contain("https://api.openalex.org/works?filter=doi:10.48550/arxiv.2101.01234|10.1101/123456&");
        expect(url).to.contain("&select=");
        // A comma parts two filters of OpenAlex's, unless the value is quoted: the whole request is refused.
        expect(wvPvUrl([AX, "10.31234/a,b"])).to.contain("filter=doi:10.48550/arxiv.2101.01234|%2210.31234/a%2Cb%22&");
    });
    it("a preprint server filed as a journal, or a work without a DOI: none", () => {
        const S = loc("https://doi.org/10.2139/ssrn.1234567", "journal", "Invented Electronic Journal", "publishedVersion");
        expect(read(answer(work({ doi: "https://doi.org/10.2139/ssrn.1234567", primary_location: S, locations: [S, ARXIV] }))).get(AX)).to.equal(null);
        expect(read(answer(work({ doi: null, primary_location: { ...JOURNAL, landing_page_url: null } }))).get(AX)).to.equal(null);
    });
    it("two works that agree: the published version", () => {
        expect(read(answer(work(), work())).get(AX)).to.deep.equal(PUB);
    });
});

describe("lib/pubver -- is it said beside this reference?", () => {
    const T = "Nobody, A. 2021 Drops that never fall on an invented plate. arXiv:2101.01234.";
    it("the preprint alone: yes", () => {
        expect(wvPvOf(T, PUB)).to.equal(PUB);
    });
    it("the journal reference printed beside the arXiv number: no", () => {
        expect(wvPvOf("Nobody, A. 2022 Drops that never fall on an invented plate. J. Inv. Fluids 912, A17. arXiv:2101.01234.", PUB)).to.equal(null);
        expect(wvPvOf("A. Nobody, J. Invented Fluids 912, 17 (2022), arXiv:2101.01234.", PUB)).to.equal(null);
        expect(wvPvOf("A. Nobody, Journal of Invented Fluids (2022), arXiv:2101.01234.", PUB)).to.equal(null);
    });
    it("no title printed: the first author must be the paper's", () => {
        expect(wvPvOf("A. Nobody, arXiv:2101.01234 (2021).", PUB)).to.equal(PUB);
        expect(wvPvOf("B. Somebody, arXiv:2101.01234 (2021).", PUB)).to.equal(null);
    });
    // OpenAlex gave a preprint on one thing the companion paper on another: titles alike but for a word (1 of 505 public
    // preprints, 2026-12-26).
    it("an erratum, another part, another number: another paper", () => {
        const at = (title: string) => ({ ...PUB, title }), ref = (t: string) => "Nobody, A. 2021 " + t + ". arXiv:2101.01234.", D = "Drops that never fall on an invented plate";
        expect(wvPvOf(ref(D), at("Erratum: " + D)), "its erratum").to.equal(null);
        expect(wvPvOf("A. Nobody, arXiv:2101.01234 (2021).", at("Erratum: " + D)), "no title printed").to.equal(null);
        expect(wvPvOf(ref(D + ". Part 1"), at(D + ". Part 2")), "the other part").to.equal(null);
        expect(wvPvOf(ref("Drops that never fall at 7 TeV"), at("Drops that never fall at 8 TeV")), "another number").to.equal(null);
        const same = at(D + ". Part 1");
        expect(wvPvOf(ref(D + ". Part I"), same), "the same part").to.equal(same);
    });
    it("a companion paper, a word of the title swapped for another: no", () => {
        expect(wvPvOf("Nobody, A. 2021 Drops that never fall on an imaginary plate. arXiv:2101.01234.", PUB)).to.equal(null);
    });
    it("a longer or shorter title, another spelling, a word cut at a line's end: yes", () => {
        expect(wvPvOf("Nobody, A. 2021 Drops that never fall. arXiv:2101.01234.", PUB)).to.equal(PUB);
        expect(wvPvOf("Nobody, A. 2021 Drops that never fall on an invented plate: a first study. arXiv:2101.01234.", PUB)).to.equal(PUB);
        expect(wvPvOf("Nobody, A. 2021 Drops that never fall on an in- vented plate. arXiv:2101.01234.", PUB)).to.equal(PUB);
        const M = { ...PUB, title: "Modelling the vapour of imaginary discs" };
        expect(wvPvOf("Nobody, A. 2021 Modeling the vapor of imaginary disks. arXiv:2101.01234.", M)).to.equal(M);
    });
    it("another title: no, even by the same authors", () => {
        expect(wvPvOf("Nobody, A. 2021 Bubbles in a glass of imaginary water. arXiv:2101.01234.", PUB)).to.equal(null);
    });
    it("a one-word journal in the title, and an author's initials, are no journal reference: yes", () => {
        const N = { ...PUB, title: "On the nature of invented drops", journal: "Nature" };
        expect(wvPvOf("Nobody, A. 2021 On the nature of invented drops. arXiv:2101.01234.", N)).to.equal(N);
        expect(wvPvOf("Nobody, J. I. F. 2021 Drops that never fall on an invented plate. arXiv:2101.01234.", PUB)).to.equal(PUB);
    });
    it("one word written in two parts: yes", () => {
        const M = { ...PUB, title: "Microfluidic drops that never fall" };
        expect(wvPvOf("Nobody, A. 2021 Micro-fluidic drops that never fall. arXiv:2101.01234.", M)).to.equal(M);
    });
    it("the journal by its initials, its volume and page printed: no", () => {
        expect(wvPvOf("A. Nobody, JIF 912, A17 (2022), arXiv:2101.01234.", PUB)).to.equal(null);
    });
});

describe("lib/pubver -- wvPvBook()", () => {
    const rig = (o: { fail?: boolean; auto?: boolean } = {}) => {
        const st = { asked: [] as string[][], now: 1_000_000_000_000, fail: !!o.fail, auto: o.auto !== false, due: [] as Array<() => void>, kept: 0 };
        const book = wvPvBook({
            ask: async (ds) => { st.asked.push(ds); if (st.fail) throw new Error("503"); return answer(work()); },
            auto: () => st.auto, now: () => st.now, soon: (fn) => { st.due.push(fn); }, keep: () => { st.kept++; },
        });
        const run = async () => { while (st.due.length) st.due.shift()!(); for (let i = 0; i < 30; i++) await Promise.resolve(); };
        return { st, book, run };
    };
    it("a list asked row by row is one request, and each is told once", async () => {
        const { st, book, run } = rig();
        let told = 0;
        for (const d of [AX, "10.1101/1", AX]) book.want([d], () => told++);
        expect(book.get(AX)).to.equal(undefined);
        await run();
        expect(st.asked).to.deep.equal([[AX, "10.1101/1"]]);
        expect(book.get(AX)).to.deep.equal(PUB);
        expect(book.get("10.1101/1"), "asked about, nothing said").to.equal(null);
        expect(told, "the two that asked for the one found").to.equal(2);
        expect(st.kept).to.equal(1);
    });
    it("who asks while the request is on its way is told too, without another request", async () => {
        const { st, book, run } = rig();
        let told = 0;
        book.want([AX], () => told++);
        st.due.shift()!();
        book.want([AX], () => told++);
        await run();
        expect(st.asked.length).to.equal(1);
        expect(told).to.equal(2);
    });
    it("nothing is asked while it may not ask by itself; what is kept is still said", async () => {
        const { st, book, run } = rig({ auto: false });
        book.put(wvPvAnswers(wvPvDoc(new Map([[AX, { at: st.now, pub: PUB }]])), st.now));
        book.want([AX, "10.1101/1"]);
        await run();
        expect(st.asked).to.deep.equal([]);
        expect(book.get(AX)).to.deep.equal(PUB);
    });
    it("a list whose redraw throws stops neither the others nor the next request", async () => {
        const { st, book, run } = rig();
        let told = 0;
        // A reader closed meanwhile: its popup is a dead object.
        book.want([AX], () => { throw new Error("can't access dead object"); });
        book.want([AX], () => told++);
        await run();
        expect(told, "the other list").to.equal(1);
        book.want(["10.1101/1"]);
        await run();
        expect(st.asked.length, "asked after it").to.equal(2);
        expect(book.get("10.1101/1")).to.equal(null);
    });
    it("a request that failed is no answer, and is asked again later, not before", async () => {
        const { st, book, run } = rig({ fail: true });
        book.want([AX]);
        await run();
        expect(book.get(AX)).to.equal(undefined);
        book.want([AX]);
        await run();
        expect(st.asked.length).to.equal(1);
        st.now += 61000; st.fail = false;
        book.want([AX]);
        await run();
        expect(book.get(AX)).to.deep.equal(PUB);
    });
    it("more than fifty preprints: fifty a request", async () => {
        const { st, book, run } = rig();
        book.want(Array.from({ length: 51 }, (_, i) => "10.1101/" + (1000 + i)));
        await run();
        expect(st.asked.map((x) => x.length)).to.deep.equal([50, 1]);
    });
    it("an answer is kept 30 days, one of none 7", () => {
        const day = 86400000, now = 1_000_000_000_000;
        const all: WvPvAnswers = new Map([[AX, { at: now, pub: PUB }], ["10.1101/1", { at: now, pub: null }]]);
        const doc = JSON.parse(JSON.stringify(wvPvDoc(all)));
        expect(wvPvAnswers(doc, now + day).size).to.equal(2);
        expect(Array.from(wvPvAnswers(doc, now + 8 * day).keys())).to.deep.equal([AX]);
        expect(wvPvAnswers(doc, now + 31 * day).size).to.equal(0);
        expect(wvPvAnswers({ v: 9 }, now).size).to.equal(0);
        expect(wvPvAnswers({ v: 1, answers: { [AX]: { at: now, pub: { doi: 3 } } } }, now).size).to.equal(0);
    });
    it("another version's file, and answers dated in the future, are left out", () => {
        const day = 86400000, now = 1_000_000_000_000;
        const doc = JSON.parse(JSON.stringify(wvPvDoc(new Map([[AX, { at: now, pub: PUB }], ["10.1101/1", { at: now, pub: null }]]))));
        expect(wvPvAnswers({ ...doc, v: 2 }, now).size).to.equal(0);
        expect(wvPvAnswers(doc, now - 2 * day).size).to.equal(0);
    });
    it("what was just answered is not replaced by what was kept, and ends after 30 days", async () => {
        const { st, book, run } = rig();
        book.want([AX]);
        await run();
        book.put(new Map([[AX, { at: st.now, pub: null }]]));
        expect(book.get(AX)).to.deep.equal(PUB);
        st.now += 31 * 86400000;
        expect(book.get(AX)).to.equal(undefined);
    });
    it("forgotten while the request is on its way: its answer is neither kept nor told", async () => {
        let give: (x: unknown) => void = () => {}, kept = 0, told = 0;
        const due: Array<() => void> = [];
        const book = wvPvBook({ ask: () => new Promise((r) => { give = r; }), auto: () => true, now: () => 1_000_000_000_000, soon: (fn) => { due.push(fn); }, keep: () => { kept++; } });
        const rest = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
        book.want([AX], () => told++);
        due.shift()!();
        await rest();
        book.forget();
        give(answer(work()));
        await rest();
        expect([book.get(AX), kept, told]).to.deep.equal([undefined, 0, 0]);
    });
});
