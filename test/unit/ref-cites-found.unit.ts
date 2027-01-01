// lib/ref-cites-found.ts -- R4 (MJT 2026-12-17 13:27): the "Cited on" places of an entry are
// Zotero's (backRefs) AND the ones Weavero's matcher finds over every page of the structure data,
// one list. Plain Node via `npm run test:unit`, no Zotero.
import { assert } from "chai";
import { wvRefList } from "../../src/lib/ref-list";
import { wvRefCitesAddFound, wvRefCitesFoundJob, wvRefFootnoteStyle, wvRefAuthorCount, wvRefFoundNearEntry, wvRefProveStyle, wvRefProveStyleJob, wvRefYearAfterEtAl, wvSdtPages } from "../../src/lib/ref-cites-found";
import { wvCfDocFor, wvCfMatchPage, wvCfProvenOf, wvCfZoteroForms } from "../../src/lib/cite-find";
import type { WvRefCite } from "../../src/lib/ref-cites";
import type { WvRefEntry } from "../../src/lib/ref-list";

interface Run { text: string; style?: { sup?: boolean }; anchor?: { textMap?: string }; refs?: number[][] }
interface Blk { type: string; content: Array<Blk | Run>; reference?: boolean; backRefs?: number[][]; anchor?: { pageRects: number[][] } }

/** A run of `text` on one line of page `page` at height `y`, each non-space character 5 points
 *  wide from `x0` points into the line's box (x 50 to 500). */
const run = (text: string, page = 0, y = 100, x0 = 0): Run => {
    const n = text.replace(/\s+/g, "").length;
    const ws: Array<number | number[]> = [];
    for (let i = 0; i < n; i++) ws.push(i === 0 ? [x0, 5] : 5);
    return { text, anchor: { textMap: JSON.stringify([[0, page, 50, y, 500, y + 10, ...ws]]) } };
};
const link = (text: string, refs: number[][], page: number, y: number, x0: number): Run => ({ ...run(text, page, y, x0), refs });
const para = (...content: Run[]): Blk => ({ type: "paragraph", content });
// A reference block has its place in the list (`anchor.pageRects`), as Zotero's structure data
// gives it: the matcher only points to an entry it can show (cite-find.ts matchGroup, `p.pos`).
const ref = (text: string, backRefs: number[][], page: number, y: number): Blk => ({ type: "listitem", reference: true, content: [run(text, page, y)], backRefs, anchor: { pageRects: [[page, 50, y, 500, y + 10]] } });

/** Page 1: "Lee (2001)" and "Smith (1990)" in prose, "Jones & Brown (1985)", then Zotero's own
 *  citation "(Lee 2001)" a line lower (linked, so the Lee entry's backRefs name it). Page 2: the
 *  list, Lee cited once more in its first line. */
const doc = () => ({
    content: [
        para(run("Introduction", 0, 400)),
        para(run("As Lee (2001) showed, drops were first filmed by Smith (1990) and later by Jones & Brown (1985).", 0, 300)),
        para(run("Others ", 0, 280, 0), link("(Lee 2001)", [[6]], 0, 280, 40), run(" disagree with this.", 0, 280, 100)),
        para(run("Here Lee (2001) is cited again.", 1, 500)),
        { type: "heading", content: [run("References", 1, 400)] },
        ref("Jones, A., Brown, B. 1985. Splashes of drops. J. Fluid Mech. 12: 1-20", [], 1, 380),
        ref("Lee, C. 2001. The sound of rain. J. Acoust. Soc. Am. 9: 30-40", [[2, 1]], 1, 360),
        ref("Smith, D. 1990. Drops on water. Phys. Fluids 3: 50-60", [], 1, 340),
    ],
    catalog: { pages: [{ label: "577" }, { label: "578" }] },
});

const byName = (entries: Array<{ text: string; cites?: WvRefCite[] }>, name: string) => entries.find((e) => e.text.startsWith(name))!;
const isFound = (c: WvRefCite) => !!(c as { found?: boolean }).found;

describe("lib/ref-cites-found -- the years after \"et al.\"", () => {
    it("two letters of one year, \"and\", a square bracket; not another author's", () => {
        for (const t of ["(Doe et al., 1982a,b, ", "(Doe et al., 1982 and ", "Doe et al. [1982, ", "(Doe et al. 1982, 1984a & "]) assert.isTrue(wvRefYearAfterEtAl("1986", t), t);
        for (const t of ["(Doe et al., 1982; Lee ", "(Doe et al., 1982, and Lee, ", "Doe et al. (1982) and in "]) assert.isFalse(wvRefYearAfterEtAl("1986", t), t);
    });
});

describe("lib/ref-cites-found -- wvRefCitesAddFound()", () => {
    it("before R4: Zotero's places only (the entries Zotero links nowhere have none)", () => {
        const { entries } = wvRefList(doc(), { cites: true });
        assert.lengthOf(entries, 3);
        assert.isUndefined(byName(entries, "Smith").cites);
        assert.lengthOf(byName(entries, "Lee").cites || [], 1);
    });

    it("adds the places Weavero's matcher finds, with the page label, boxes and sentence of Zotero's", () => {
        const { entries } = wvRefList(doc(), { cites: true });
        const { added } = wvRefCitesAddFound(doc(), entries);
        const smith = byName(entries, "Smith").cites || [];
        assert.lengthOf(smith, 1, JSON.stringify(smith));
        const c = smith[0];
        assert.isTrue(isFound(c));
        assert.strictEqual(c.page, 0);
        assert.strictEqual(c.label, "577");
        assert.strictEqual(c.cite, "Smith (1990)");
        assert.match(c.pre, /first filmed by $/);
        assert.match(c.post, /^ and later by Jones/);
        assert.lengthOf(c.rects, 1);
        assert.strictEqual(c.rects[0][0], 0, "the boxes carry their page, as Zotero's do");
        assert.lengthOf(c.rects[0], 5);
        assert.strictEqual(c.form, "");
        assert.lengthOf(byName(entries, "Jones").cites || [], 1);
        assert.isAtLeast(added, 4);
        // As JSON (a cache of entries), the same fields.
        assert.strictEqual(JSON.parse(JSON.stringify(c)).post, c.post);
    });

    it("one place per citation, Zotero's kept, in page and reading order", () => {
        const { entries } = wvRefList(doc(), { cites: true });
        wvRefCitesAddFound(doc(), entries);
        const lee = byName(entries, "Lee").cites || [];
        assert.deepEqual(lee.map((c) => [c.page, c.cite, isFound(c)]), [
            [0, "Lee (2001)", true],
            [0, "(Lee 2001)", false],
            [1, "Lee (2001)", true],
        ]);
        // A second pass finds the same places and adds none over the ones already there.
        const n = lee.length;
        wvRefCitesAddFound(doc(), entries);
        assert.lengthOf(byName(entries, "Lee").cites || [], n, "a place already listed is never listed twice");
    });

    it("the matcher's style is still decided from Zotero's places alone", () => {
        const { entries } = wvRefList(doc(), { cites: true });
        wvRefCitesAddFound(doc(), entries);
        const smith = byName(entries, "Smith").cites || [];
        assert.isTrue(smith.length > 0 && isFound(smith[0]));
        // A found place drawn raised would tip a paper to "superscript" if it counted as Zotero's.
        (smith[0] as { form: string }).form = "raised";
        const before = wvCfZoteroForms(wvRefList(doc(), { cites: true }).entries);
        assert.deepEqual(wvCfZoteroForms(entries), before);
    });

    it("an entry with no place gets no `cites` (never an empty list, never 'not cited')", () => {
        const d = doc();
        d.content[1] = para(run("Nothing is cited here.", 0, 300));
        d.content[3] = para(run("Nor here.", 1, 500));
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        assert.isUndefined(byName(entries, "Smith").cites);
        assert.isUndefined(byName(entries, "Jones").cites);
    });
    it("more than 100 places for one entry: none is added; a second pass changes no entry", () => {
        const body: Blk[] = [];
        for (let p = 0; p < 3; p++) for (let k = 0; k < 34; k++) body.push(para(run("Here Alder (1990) is cited.", p, 700 - k * 15)));
        const d = {
            content: [...body, para(run("Birch (1985) is cited once.", 2, 100)), { type: "heading", content: [run("References", 3, 400)] },
                ref("Alder, A. 1990. Drops on water. J. Tests 3: 50-60", [], 3, 380), ref("Birch, B. 1985. Splashes of drops. J. Tests 12: 1-20", [], 3, 360)],
            catalog: { pages: ["1", "2", "3", "4"].map((label) => ({ label })) },
        };
        const { entries } = wvRefList(d, { cites: true });
        assert.strictEqual(wvRefCitesAddFound(d, entries).added, 1);
        assert.isUndefined(byName(entries, "Alder").cites);
        const again = wvRefList(doc(), { cites: true }).entries;
        wvRefCitesAddFound(doc(), again);
        const job = wvRefCitesFoundJob(doc(), again);
        job.step(Infinity);
        assert.deepEqual([job.added, job.changed], [0, []]);
    });
});

/** One line of runs on page `page` at height `y`: plain text, or [text, refs] for a run Zotero links
 *  to reference blocks; each run starts where the one before it ended (5 points a character). */
const line = (page: number, y: number, ...parts: Array<string | [string, number[][]]>): Run[] => {
    let x = 0;
    return parts.map((p) => {
        const [text, refs] = typeof p === "string" ? [p, null] : p;
        const r = refs ? link(text, refs, page, y, x) : run(text, page, y, x);
        x += text.replace(/\s+/g, "").length * 5;
        return r;
    });
};

describe("lib/ref-cites-found -- the card shows what the reader shows (citefp cut 3, MJT 2026-12-20 23:05)", () => {
    // Josserand & Thoroddsen 2016's two sentences (Annual Review style: Vancouver initials before
    // the year). Zotero links the name "Kolinski" to all three Kolinski entries and "Nagel 2011"
    // alone to Driscoll & Nagel; the reader hides both and shows Weavero's whole citations.
    const arDoc = () => ({
        content: [
            para(...line(0, 300, ["Kolinski", [[5], [6], [7]]], " et al. (2012) used total internal reflection to see the film.")),
            para(...line(0, 280, "The air layer was imaged (Driscoll et al. 2010, Driscoll & ", ["Nagel 2011", [[4]]], ", Liu et al. 2013) in detail.")),
            { type: "heading", content: [run("Literature Cited", 1, 400)] },
            ref("Driscoll MM, Stevens CS, Nagel SR. 2010. Thin film formation during splashing of viscous liquids. Phys. Rev. E 82:036302", [], 1, 380),
            ref("Driscoll MM, Nagel SR. 2011. Ultrafast interference imaging of air in splashing dynamics. Phys. Rev. Lett. 107:154502", [[1, 1]], 1, 360),
            ref("Kolinski JM, Rubinstein SM, Mandre S, Brenner MP, Weitz DA, Mahadevan L. 2012. Skating on a film of air. Phys. Rev. Lett. 108:074503", [[0, 0]], 1, 340),
            ref("Kolinski JM, Mahadevan L, Rubinstein SM. 2014a. Drops can bounce from perfectly hydrophilic surfaces. Europhys. Lett. 108:24001", [[0, 0]], 1, 320),
            ref("Kolinski JM, Mahadevan L, Rubinstein SM. 2014b. Lift-off instability during the impact of a drop. Phys. Rev. Lett. 112:134501", [[0, 0]], 1, 300),
            ref("Liu Y, Tan P, Xu L. 2013. Compressible air entrapment in high-speed drop impacts on solid surfaces. J. Fluid Mech. 716:R9", [], 1, 280),
        ],
        catalog: { pages: [{ label: "368" }, { label: "369" }] },
    });
    const cites = (entries: Array<{ text: string; cites?: WvRefCite[] }>, name: string) => (byName(entries, name).cites || []).map((c) => [c.cite, isFound(c)]);

    it("before: Zotero's places as Zotero links them (the name under all three Kolinski entries, \"Nagel 2011\" alone)", () => {
        const { entries } = wvRefList(arDoc(), { cites: true });
        assert.deepEqual(cites(entries, "Kolinski JM, Mahadevan L, Rubinstein SM. 2014a"), [["Kolinski", false]]);
        assert.deepEqual(cites(entries, "Driscoll MM, Nagel SR. 2011"), [["Nagel 2011", false]]);
    });

    it("after: \"Kolinski et al. (2012)\" under the 2012 entry alone; \"Driscoll & Nagel 2011\" whole, from the first author", () => {
        const { entries } = wvRefList(arDoc(), { cites: true });
        wvRefCitesAddFound(arDoc(), entries);
        assert.deepEqual(cites(entries, "Kolinski JM, Rubinstein SM"), [["Kolinski et al. (2012)", true]]);
        assert.isUndefined(byName(entries, "Kolinski JM, Mahadevan L, Rubinstein SM. 2014a").cites, "no place left: no `cites`");
        assert.isUndefined(byName(entries, "Kolinski JM, Mahadevan L, Rubinstein SM. 2014b").cites);
        assert.deepEqual(cites(entries, "Driscoll MM, Nagel SR. 2011"), [["Driscoll & Nagel 2011", true]]);
        assert.deepEqual(cites(entries, "Driscoll MM, Stevens CS"), [["Driscoll et al. 2010", true]]);
        assert.deepEqual(cites(entries, "Liu Y"), [["Liu et al. 2013", true]]);
    });

    // A paper's case, numbered: Zotero links the bare word "Reynolds" to the entry whose
    // title holds it; the reader hides it, so the entry's "Cited on" loses it too.
    const numDoc = () => ({
        content: [
            para(...line(0, 300, "The flow at a high ", ["Reynolds", [[2]]], " number is unstable ", ["[2]", [[3]]], " in a pipe.")),
            { type: "heading", content: [run("References", 1, 400)] },
            ref("[1] M.-J. Ni, R. Munipalli and N. B. Morley, A current density conservative scheme at a low magnetic Reynolds number, J. Comput. Phys. 227, 174 (2007).", [[0, 1]], 1, 380),
            ref("[2] A. B. Smith, Drops on water, Phys. Fluids 3, 50 (1990).", [[0, 3]], 1, 360),
            ref("[3] C. Lee, The sound of rain, J. Acoust. Soc. Am. 9, 30 (2001).", [], 1, 340),
        ],
        catalog: { pages: [{ label: "1" }, { label: "2" }] },
    });

    it("numbered, a list Zotero cut right: its bare \"Reynolds\" is in no list, before or after (ref-cites.ts: a numbered entry's place holds its number or names its author); the true \"[2]\" stays", () => {
        const { entries } = wvRefList(numDoc(), { cites: true });
        assert.isUndefined(byName(entries, "[1] M.-J. Ni").cites, "before");
        wvRefCitesAddFound(numDoc(), entries);
        assert.isUndefined(byName(entries, "[1] M.-J. Ni").cites, "after");
        assert.deepEqual(cites(entries, "[2] A. B. Smith"), [["[2]", false]]);
    });

    // A number the matcher hides with nothing of its own in its place keeps Zotero's place: the
    // rebuilt text can differ from the reader's, and such hides took true places off the card in
    // the gold set (pool2022's "66" of "Refs. 48, 66, and 69", its raised "83"; card score
    // 2026-12-20 23:30). Here pool2022's shape: Zotero links "1" and "2" of "Refs. 1, 2, and 3";
    // the matcher hides the "2" (cite-find.ts hideFalse) and reads nothing over it.
    it("a hidden number with nothing in its place: Zotero's place stays (only a replaced citation or a bare word leaves)", () => {
        const d = {
            content: [
                para(...line(0, 300, "As observed by Refs. ", ["1", [[3]]], ", ", ["2", [[4]]], ", and 3 also seen.")),
                para(...line(0, 280, "Others saw it ", ["3", [[5]]], " too.")),
                { type: "heading", content: [run("References", 1, 400)] },
                ref("1 A. B. Smith, Drops on water, Phys. Fluids 3, 50 (1990).", [[0, 1]], 1, 380),
                ref("2 C. Lee, The sound of rain, J. Acoust. Soc. Am. 9, 30 (2001).", [[0, 3]], 1, 360),
                ref("3 D. Roe, Splashes, J. Fluid Mech. 12, 1 (1985).", [[1, 1]], 1, 340),
            ],
            catalog: { pages: [{ label: "1" }, { label: "2" }] },
        };
        const { entries } = wvRefList(d, { cites: true });
        assert.deepEqual(cites(entries, "2 C. Lee"), [["2", false]], "before");
        wvRefCitesAddFound(d, entries);
        assert.deepEqual(cites(entries, "2 C. Lee"), [["2", false]], "after: kept");
        assert.deepEqual(cites(entries, "1 A. B. Smith"), [["1", false]]);
    });
    it("a hidden name takes away no place on another line or another page", () => {
        const d = {
            content: [
                para(...line(0, 300, ["Alder", [[4]]], " et al. (2012) used light to see the film.")),
                para(...line(0, 280, ["(Birch et al. 2013)", [[5]]], " saw it too.")),
                para(...line(1, 500, "Later work agrees ", ["(Birch et al. 2013)", [[5]]], " with both.")),
                { type: "heading", content: [run("References", 1, 400)] },
                ref("Alder JM, Cedar SM, Dogwood S. 2012. Skating on a film of air. J. Tests 108:074503", [[0, 0]], 1, 380),
                ref("Birch Y, Elder P, Fir L. 2013. Air under fast drops on solid surfaces. J. Tests 716:R9", [[1, 0], [2, 1]], 1, 360),
            ],
            catalog: { pages: [{ label: "1" }, { label: "2" }] },
        };
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        assert.deepEqual(cites(entries, "Alder"), [["Alder et al. (2012)", true]]);
        assert.deepEqual(cites(entries, "Birch"), [["(Birch et al. 2013)", false], ["(Birch et al. 2013)", false]]);
    });
    // Zotero cuts one citation in pieces, each a link of its own. The matcher hides the piece that holds no
    // word of its own ("et al."): no reason to take the whole place off the list, its year still shown. Authors written
    // so ("Alder H. M., Cedar S. R. & ...") are read as two, so Weavero reads no "et al." there itself.
    type Part = string | [string, number[][]];
    const pieces = (said: Part[], ...list: Array<[string, number[][]]>) => ({
        content: [
            para(...line(0, 300, ...said)),
            { type: "heading", content: [run("References", 1, 400)] },
            ...list.map(([text, backRefs], k) => ref(text, backRefs, 1, 380 - 20 * k)),
        ],
        catalog: { pages: [{ label: "1" }, { label: "2" }] },
    });
    const ALDER: [string, number[][]] = ["Alder H. M., Cedar S. R. & Dogwood R. P. Ridges in a slow wind. J. Tests 68 (2002) 1259-1273.", [[0, 1], [0, 2], [0, 3]]];
    const SAID: Part[] = ["The ridge moves slowly (", ["Alder", [[2]]], ["et al.", [[2]]], [", 2002", [[2]]], ") in the wind."];
    const BIRCH: [string, number[][]] = ["Birch B. Drops on water. J. Tests 3 (1990) 50-60.", []];
    const both = (d: ReturnType<typeof pieces>, name: string) => {
        const { entries } = wvRefList(d, { cites: true });
        const before = cites(entries, name);
        assert.lengthOf(before, 1, "before: one place, of three pieces");
        wvRefCitesAddFound(d, entries);
        return [before, cites(entries, name)];
    };
    it("author-year: a citation in pieces stays when only its \"et al.\" is hidden", () => {
        const [before, after] = both(pieces(SAID, ALDER, BIRCH), "Alder");
        assert.deepEqual(after, before);
    });
    it("the same work twice in the list (two chapters' lists): it stays too", () => {
        const [before, after] = both(pieces(SAID, ALDER, BIRCH, [ALDER[0], []]), "Alder");
        assert.deepEqual(after, before);
    });
    it("not where another work of that name and year fits as well: Zotero took one of two", () => {
        assert.deepEqual(both(pieces(SAID, ALDER, BIRCH, ["Alder H. M., Fir K. & Hazel T. Dunes under the sea and their drift. J. Tests 70 (2002) 1-20.", []]), "Alder H. M., Cedar")[1], []);
    });
    it("nor an \"et al.\" on a work of two authors", () => {
        assert.deepEqual(both(pieces(SAID, ["Alder, H. M. & Cedar, S. R. 2002. Ridges in a slow wind. J. Tests 68: 1259-1273", ALDER[1]], BIRCH,
            ["Alder, H. M., Fir, K. & Hazel, T. 2002. Dunes under the sea and their drift. J. Tests 70: 1-20", []]), "Alder, H. M. & Cedar")[1], []);
    });
    it("nor a \"(1)\" whose brackets are hidden: most are an equation's number", () => {
        const d = pieces(["The heights follow from ", ["(", [[2]]], ["1", [[2]]], [")", [[2]]], " at once."],
            ["1. A. Alder, B. Birch, From bouncing to floating. J. Tests 94, 177801 (2005).", [[0, 1], [0, 2], [0, 3]]], ["2. C. Cedar, Walking on a bath. J. Tests 437, 208 (2006).", []]);
        assert.deepEqual(both(d, "1. A. Alder")[1], []);
    });
    it("nor a bare name, the number on its line being another citation's", () => {
        const d = pieces(["At a high ", ["Reynolds", [[2]]], " number ", ["(Birch 1990)", [[3]]], " the flow is unstable."],
            ["Alder, M., Cedar, R. 2007. A scheme for flows at a low magnetic Reynolds number. J. Tests 227: 174-204", [[0, 1]]], ["Birch, B. 1990. Drops on water. J. Tests 3: 50-60", [[0, 3]]]);
        assert.deepEqual(both(d, "Alder")[1], []);
        assert.lengthOf(both(d, "Birch")[1], 1);
    });
    it("a place on Zotero's own line and one below it are added, in reading order", () => {
        const d = {
            content: [
                para(...line(0, 300, "As Alder (1990) saw, others ", ["(Alder 1990)", [[3]]], " agree.")),
                para(run("Then Alder (1990) came back.", 0, 280)),
                { type: "heading", content: [run("References", 1, 400)] },
                ref("Alder, A. 1990. Drops on water. J. Tests 3: 50-60", [[0, 1]], 1, 380),
                ref("Birch, B. 1985. Splashes of drops. J. Tests 12: 1-20", [], 1, 360),
            ],
            catalog: { pages: [{ label: "1" }, { label: "2" }] },
        };
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        assert.deepEqual(cites(entries, "Alder"), [["Alder (1990)", true], ["(Alder 1990)", false], ["Alder (1990)", true]]);
    });
    it("author-year: a bare \"Reynolds\" Zotero links to a title leaves, whatever numbers the page has", () => {
        const d = {
            content: [
                para(...line(0, 300, "The flow at a high ", ["Reynolds", [[3]]], " number is unstable.")),
                para(run("It was seen by Birch (1990) first.", 0, 280)),
                { type: "heading", content: [run("References", 1, 400)] },
                ref("Alder, M., Cedar, R. 2007. A scheme for flows at a low magnetic Reynolds number. J. Tests 227: 174-204", [[0, 1]], 1, 380),
                ref("Birch, B. 1990. Drops on water. J. Tests 3: 50-60", [], 1, 360),
            ],
            catalog: { pages: [{ label: "1" }, { label: "2" }] },
        };
        const { entries } = wvRefList(d, { cites: true });
        assert.deepEqual(cites(entries, "Alder"), [["Reynolds", false]], "before");
        wvRefCitesAddFound(d, entries);
        assert.isUndefined(byName(entries, "Alder").cites);
    });
    it("a found \"[2]\" is drawn in square brackets", () => {
        const d = {
            content: [
                para(run("The flow is unstable [2] in a pipe.", 0, 300)),
                { type: "heading", content: [run("References", 1, 400)] },
                ref("[1] A. Alder, The sound of rain, J. Tests 9, 30 (2001).", [], 1, 380),
                ref("[2] B. Birch, Drops on water, J. Tests 3, 50 (1990).", [], 1, 360),
                ref("[3] C. Cedar, Splashes, J. Tests 12, 1 (1985).", [], 1, 340),
            ],
            catalog: { pages: [{ label: "1" }, { label: "2" }] },
        };
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        assert.deepEqual((byName(entries, "[2]").cites || []).map((c) => [c.cite, c.form]), [["[2]", "square"]]);
    });
    it("a place that goes on to the next page is compared on its first page only; one over no text comes first on its page", () => {
        const paper = (...body: Blk[]) => ({
            content: [...body, { type: "heading", content: [run("References", 2, 400)] },
                ref("Alder A, Cedar C, Elder E. 1990. Drops on water. J. Tests 3:50-60", [], 2, 380),
                ref("Birch B, Fir F, Hazel H. 1985. Splashes of drops. J. Tests 12:1-20", [], 2, 360)],
            catalog: { pages: ["1", "2", "3"].map((label) => ({ label })) },
        });
        const z = (cite: string, ...rects: number[][]): WvRefCite => ({ page: rects[0][0], label: String(rects[0][0] + 1), rects, pre: "", cite, post: "", form: "" });
        const read = (d: ReturnType<typeof paper>, name: string, ...own: WvRefCite[]) => {
            const { entries } = wvRefList(d, { cites: true });
            byName(entries, name).cites = own;
            wvRefCitesAddFound(d, entries);
            return cites(entries, name);
        };
        const low = para(run("Nothing more was seen after that day.", 0, 100));
        const cut = z("(cut)", [0, 100, 100, 130, 110], [1, 50, 700, 90, 710]);
        assert.deepEqual(read(paper(para(run("Alder et al. (1990) saw drops.", 0, 700)), low), "Alder", cut), [["Alder et al. (1990)", true], ["(cut)", false]]);
        const named = paper(para(...line(0, 700, ["Alder", [[3]]], " et al. (1990) saw drops.")), low);
        assert.deepEqual(read(named, "Birch", cut), [["(cut)", false]], "a name hidden at the top of the first page");
        const two = paper(para(run("Many small drops fall on the deep water here.", 0, 300)), para(run("As Alder et al. (1990) saw.", 1, 300)));
        assert.deepEqual(read(two, "Alder", z("one", [0, 150, 300, 160, 310]), z("two", [1, 300, 50, 310, 60])), [["one", false], ["two", false], ["Alder et al. (1990)", true]]);
    });
});

/** A longer paper: 40 pages of 60 runs each, "Smith (1990)" once per page, then doc()'s list
 *  on page 41 -- enough work for many slices. */
const longDoc = () => {
    const d = doc();
    const pages: Array<{ label: string }> = [];
    const body: Blk[] = [];
    for (let p = 0; p < 40; p++) {
        pages.push({ label: String(p + 1) });
        const runs: Run[] = [];
        for (let k = 0; k < 60; k++) runs.push(run("Filler text " + k + " ", p, 600 - k * 8));
        runs.push(run("As shown by Smith (1990) here.", p, 100));
        body.push(para(...runs));
    }
    const list = (d.content as Blk[]).slice(4).map((b) => {
        const c = JSON.parse(JSON.stringify(b)) as Blk;
        const fix = (n: Blk | Run) => {
            const a = (n as Run).anchor;
            if (a && a.textMap) { const m = JSON.parse(a.textMap) as unknown[][]; m[0][1] = 40; a.textMap = JSON.stringify(m); }
            const pr = (n as Blk).anchor && (n as Blk).anchor!.pageRects;
            if (pr) for (const r of pr) r[0] = 40;
            if ((n as Blk).content) (n as Blk).content.forEach(fix);
            if ((n as Blk).backRefs) (n as Blk).backRefs = [];
        };
        fix(c);
        return c;
    });
    pages.push({ label: "41" });
    return { content: [...body, ...list], catalog: { pages } };
};

// The two accuracy rules (the R4 accuracy check's report, section 3; MJT's R4 of 2026-12-17): wrong is
// worse than missing, so a found place of the two kinds that went wrong is dropped.
describe("lib/ref-cites-found -- the accuracy rules on found places", () => {
    it("footnote-style: entries on 5 or more pages, at least 3 of them in the first 75 % of the document", () => {
        // A book of 100 pages whose notes sit at the foot of pages 5, 12, 30, 41 and 60.
        assert.isTrue(wvRefFootnoteStyle([[5], [12], [30], [41], [60]], 100));
        // The same notes, only 4 pages: a list, not footnotes.
        assert.isFalse(wvRefFootnoteStyle([[5], [12], [30], [41]], 100));
        // Lists at chapter ends late in a book: 5 pages, only 2 before page 75.
        assert.isFalse(wvRefFootnoteStyle([[10], [70], [80], [90], [95]], 100));
        // One list at the end over several pages.
        assert.isFalse(wvRefFootnoteStyle([[96], [97], [98], [99]], 100));
        // An entry over two pages counts both; entries with no box count nothing.
        assert.isTrue(wvRefFootnoteStyle([[2, 3], [], [20], [50, 51]], 100));
    });

    it("a superscript found place stays only within 1 page of its note", () => {
        assert.isTrue(wvRefFoundNearEntry(40, [40]));
        assert.isTrue(wvRefFoundNearEntry(39, [40]));
        assert.isTrue(wvRefFoundNearEntry(41, [40]));
        assert.isFalse(wvRefFoundNearEntry(42, [40]));
        assert.isFalse(wvRefFoundNearEntry(300, [40]), "a note 181 of another chapter");
        // A note that runs on to the next page: either page.
        assert.isTrue(wvRefFoundNearEntry(42, [40, 41]));
        // A note with no box: nothing to measure from, not kept.
        assert.isFalse(wvRefFoundNearEntry(40, []));
    });

    it("a year after an 'X et al.' group: recognised, also with OCR-glued words", () => {
        assert.isTrue(wvRefYearAfterEtAl("1986", "[Doe and Roe, 1969; Doe et al., 1982, 1983b, "));
        assert.isTrue(wvRefYearAfterEtAl("1983b", "laboratory drops [Doeet al., 1980, 1982, "));
        assert.isTrue(wvRefYearAfterEtAl("1986", "drops (Doe etal., 1982,1983b, "));
        assert.isTrue(wvRefYearAfterEtAl("(1990)", "as Doe et al. (1988, "));
        assert.isTrue(wvRefYearAfterEtAl("1986", "drops [Doe et al . 1982, "), "the stop apart (etal368)");
        // Not a bare year: the named citation itself.
        assert.isFalse(wvRefYearAfterEtAl("Doe et al., 1982", "drops ["));
        // A year after a group with no "et al.".
        assert.isFalse(wvRefYearAfterEtAl("1967", "as shown by Day, 1964, "));
        assert.isFalse(wvRefYearAfterEtAl("1990", "Doe and Roe, 1988, "));
        // "et al." of an earlier group, another group in between.
        assert.isFalse(wvRefYearAfterEtAl("1990", "Doe et al., 1982; Roe, 1988, "));
    });

    it("an entry's authors: counted only when sure (particles, 'Ch.', full first names); unsure is -1, and a place is then kept", () => {
        assert.strictEqual(wvRefAuthorCount("Doe, E.C., and I. Roe,Whitecaps and the rain, Int. J. Drops, "), 2);
        assert.strictEqual(wvRefAuthorCount("Doe,E.C., D.E. Roe,andK.L. Poe,Model of drops, "), 3);
        assert.strictEqual(wvRefAuthorCount("Doe, J. "), 1);
        assert.strictEqual(wvRefAuthorCount("Barrow, A., Fernandez de la Rosa, J. & Lopez, I. G. "), 3, "small particles in a name");
        assert.strictEqual(wvRefAuthorCount("De La Alder, A., Le, K. & Du, B. "), 3, "a particle that is the name itself");
        const t0 = performance.now();
        wvRefAuthorCount("De La ".repeat(40) + "Alder (");
        assert.isBelow(performance.now() - t0, 200, "forty particles in a row");
        assert.strictEqual(wvRefAuthorCount("Clamp, Ch., Quere, D. & Lee, K. "), 3, "a two-letter initial");
        assert.strictEqual(wvRefAuthorCount("van der Berg, P. & Roe, K. "), 2, "a name that starts with its particles");
        assert.strictEqual(wvRefAuthorCount("Smith, John, Jones, K. & Lee, M. "), -1, "a full first name: not sure");
        assert.strictEqual(wvRefAuthorCount("Doe J, Roe K, Poe L "), -1, "no initials written: not sure");
        assert.strictEqual(wvRefAuthorCount("Doe, J., Roe, K., The Gang of Drops, Poe, L. "), -1, "more names after what looks like a title: not sure");
    });

    it("an entry's authors: a capitalised particle or a name of two words is a name, never the end of the list (review of tworefs, finding 3)", () => {
        // Read as 2 before: "Le Gal" stopped the list, and "& Le Gal, P." passed both checks.
        assert.strictEqual(wvRefAuthorCount("Smith, J., Jones, K. & Le Gal, P. "), 3, "a capitalised particle, last author");
        assert.strictEqual(wvRefAuthorCount("Smith, J., Jones, K. & Van Dyke, M. "), 3);
        assert.strictEqual(wvRefAuthorCount("Smith, J., Jones, K. & De Gennes, P.-G. "), 3);
        assert.strictEqual(wvRefAuthorCount("Smith, J., Jones, K. & L\u00f3pez Herrera, J. M. "), 3, "two capitalised words before ', I.'");
        assert.strictEqual(wvRefAuthorCount("Le Gal, P. & Smith, J. "), 2, "a capitalised particle, first author");
        // A last author the list cannot read: not sure, never 2.
        assert.strictEqual(wvRefAuthorCount("Smith, J., Jones, K. & 't Hooft, G. "), -1, "'&' then a name not read");
        assert.strictEqual(wvRefAuthorCount("Smith, J., Jones, K. and Ma, Yu-Wei "), -1, "'and' then a name not read");
    });

    it("footnote-style needs notes spread over the document: one list before a long appendix is not footnotes", () => {
        // A 30-page article: its numbered list on pp. 12-17, an appendix after it.
        assert.isFalse(wvRefFootnoteStyle([[12], [13], [14], [15], [16], [17]], 30));
        // The same list cut by a figure page: still one list.
        assert.isFalse(wvRefFootnoteStyle([[12], [13], [15], [16], [17]], 30));
        // Notes at the foot of pages spread through a book.
        assert.isTrue(wvRefFootnoteStyle([[5], [12], [30], [41], [60]], 100));
    });

    it("works read from endnotes, at every chapter's end, do not make a numbered list footnotes: its raised numbers stay (endnotes140)", () => {
        // A book of 40 pages cites its list of p. 40 by raised numbers; the works only its endnotes cite stand on
        // pp. 5, 10, 15, 20, 25 and 30. Text on p. 13, "fall" + a raised 3 Zotero did not link.
        const sup = (text: string, page: number, y: number, x0: number) => ({ ...run(text, page, y, x0), style: { sup: true } });
        const body = [para(run("Drops of rain always fall", 12, 300), sup("3", 12, 303, 120), run(" in the old books.", 12, 300, 130))];
        const pages = Array.from({ length: 40 }, (_x, i) => ({ label: String(i + 1) }));
        const raised = (page: number) => ({ page, label: String(page + 1), rects: [[page, 100, 500, 105, 506]], pre: "", cite: "1", post: "", form: "raised" }) as WvRefCite;
        const list = (): WvRefEntry[] => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ text: n + ". Smith, A. Drops " + n + ". London: Reed, 199" + n + ".", label: String(n), rects: [[39, 50, 400 - n * 20, 500, 410 - n * 20]], cites: [raised(n)] }));
        const notes = (endnote?: true): WvRefEntry[] => [4, 9, 14, 19, 24, 29].map((p) => ({ text: "Other, B. Book of page " + p + ". London: Reed, 2001.", rects: [[p, 50, 100, 500, 110]], ...(endnote ? { endnote } : {}) }));
        const third = (es: WvRefEntry[]) => { wvRefCitesAddFound({ content: body, catalog: { pages } }, es); return (es[2].cites || []).filter(isFound).map((c) => [c.page, c.cite, c.form]); };
        assert.deepEqual(third(list()), [[12, "3", "raised"]], "the list alone");
        assert.deepEqual(third(list().concat(notes(true))), [[12, "3", "raised"]], "with the endnotes' works after it");
        // The same entries as the list's own (footnotes spread through the book): the far place goes, as before.
        assert.deepEqual(third(list().concat(notes())), [], "notes that are the list's own entries");
    });

    it("a found place's sentence starts after a heading with no full stop, and ends with its block", () => {
        const d = doc();
        d.content[0] = { type: "heading", content: [run("Introduction", 0, 400)] } as unknown as Blk;
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        const lee = (byName(entries, "Lee").cites || []).filter(isFound);
        assert.strictEqual(lee[0].pre, "As ", JSON.stringify(lee[0]));
        const smith = (byName(entries, "Smith").cites || [])[0];
        assert.match(smith.pre, /^As Lee \(2001\) showed/, "the heading is not part of the quote");
    });

    it("Zotero's own places are never dropped by the rules: a place Zotero links far from its note stays", () => {
        const { entries } = wvRefList(doc(), { cites: true });
        const before = JSON.stringify(byName(entries, "Lee").cites);
        wvRefCitesAddFound(doc(), entries);
        const lee = byName(entries, "Lee").cites || [];
        assert.include(JSON.stringify(lee), JSON.parse(before)[0].cite);
        assert.lengthOf(lee.filter((c) => !isFound(c)), 1);
    });
    it("a plain \"Refs. 3 and 4\" far from its notes stays: the footnote rule is for raised numbers", () => {
        const pages = Array.from({ length: 40 }, (_x, i) => ({ label: String(i + 1) }));
        const raised = (page: number) => ({ page, label: String(page + 1), rects: [[page, 100, 500, 105, 506]], pre: "", cite: "1", post: "", form: "raised" }) as WvRefCite;
        const es: WvRefEntry[] = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ text: n + ". Alder, A. Drops " + n + ". London: Reed, 199" + n + ".", label: String(n), rects: [[39, 50, 400 - n * 20, 500, 410 - n * 20]], cites: [raised(n)] }));
        const notes: WvRefEntry[] = [4, 9, 14, 19, 24, 29].map((p) => ({ text: "Birch, B. Book of page " + p + ". London: Reed, 2001.", rects: [[p, 50, 100, 500, 110]] }));
        const all = es.concat(notes);
        wvRefCitesAddFound({ content: [para(run("Drops always fall, as shown in Refs. 3 and 4 of the list.", 12, 300))], catalog: { pages } }, all);
        assert.deepEqual((all[2].cites || []).filter(isFound).map((c) => [c.page, c.cite, c.form]), [[12, "3 and 4", "plain"]]);
    });
});

/** A clock that moves 1 ms each time it is read. */
const tick = () => { let t = 0; return () => ++t; };

describe("lib/ref-cites-found -- wvRefCitesFoundJob() (the work in slices)", () => {
    it("in slices of the budget: many slices, each ending once its budget is spent; the same places as all at once", () => {
        const all = wvRefList(longDoc(), { cites: true }).entries;
        const { added } = wvRefCitesAddFound(longDoc(), all);
        assert.isAtLeast(added, 40, "Smith on each of the 40 pages");
        const entries = wvRefList(longDoc(), { cites: true }).entries;
        const job = wvRefCitesFoundJob(longDoc(), entries, tick());
        let n = 0;
        while (!job.step(4)) n++;
        assert.isAbove(job.slices, 20, "the work is cut in many slices: " + job.slices);
        assert.strictEqual(job.slices, n + 1);
        // The clock moves 1 per read: a slice reads it at its start, after each step and at its
        // end, so a slice spent 4 "ms" at most before its end read (5 with that read).
        assert.isAtMost(job.longestMs, 5, "each slice stops once its budget is spent");
        assert.strictEqual(job.added, added);
        assert.deepEqual(entries.map((e) => e.cites || null), all.map((e) => e.cites || null), "the same places as in one go");
        assert.deepEqual(job.changed, all.map((e, i) => (e.cites || []).some(isFound) ? i : -1).filter((i) => i >= 0));
    });

    it("nothing in the entries changes before the last slice: a job stopped half-way leaves Zotero's places alone", () => {
        const entries = wvRefList(longDoc(), { cites: true }).entries;
        const before = JSON.stringify(entries);
        const job = wvRefCitesFoundJob(longDoc(), entries, tick());
        for (let k = 0; k < 10; k++) assert.isFalse(job.step(4), "not done after " + (k + 1) + " slices");
        assert.strictEqual(JSON.stringify(entries), before, "unchanged while under way");
        assert.isFalse(job.done);
        assert.strictEqual(job.added, 0);
        assert.deepEqual(job.changed, []);
    });

    it("stopped, then taken up again later: it goes on from where it stood, and ends as a run in one go", () => {
        const all = wvRefList(longDoc(), { cites: true }).entries;
        wvRefCitesAddFound(longDoc(), all);
        const entries = wvRefList(longDoc(), { cites: true }).entries;
        const job = wvRefCitesFoundJob(longDoc(), entries, tick());
        for (let k = 0; k < 5; k++) job.step(4);
        const at = job.slices;
        // ... a pause (the section folded) ...
        while (!job.step(4)) { /* taken up again */ }
        assert.isAbove(job.slices, at);
        assert.deepEqual(entries.map((e) => e.cites || null), all.map((e) => e.cites || null));
        // Done: a further step does nothing and changes nothing.
        const snap = JSON.stringify(entries);
        assert.isTrue(job.step(4));
        assert.strictEqual(JSON.stringify(entries), snap);
    });

    it("a list with nothing to find, or no list: done in one step, nothing changed", () => {
        const job = wvRefCitesFoundJob(longDoc(), [], tick());
        assert.isTrue(job.step(4));
        assert.strictEqual(job.added, 0);
    });
    it("a list with no number and no year is done in one step; the slices' times are kept", () => {
        const es: WvRefEntry[] = ["Alder, A. Drops on water. London: Reed.", "Birch, B. Splashes of drops. London: Reed."].map((text, k) => ({ text, rects: [[40, 50, 380 - 20 * k, 500, 390 - 20 * k]] }));
        assert.isTrue(wvRefCitesFoundJob(longDoc(), es, tick()).step(0));
        const job = wvRefCitesFoundJob(longDoc(), wvRefList(longDoc(), { cites: true }).entries, tick());
        while (!job.step(4)) { /* on */ }
        assert.strictEqual(job.longestMs, 5);
        assert.isAbove(job.busyMs, 5 * (job.slices - 1));
        assert.isAtMost(job.busyMs, 5 * job.slices);
    });
});

// refread145 (2026-12-26): a numbered list whose citations are raised, none of them linked by Zotero.
describe("lib/ref-cites-found -- raised citations Zotero links none of", () => {
    const up = (r: Run): Run => ({ ...r, style: { sup: true } });
    /** A line of words and raised numbers ("^12"), page `page`, height `y`. */
    const raisedLine = (page: number, y: number, ...parts: string[]): Blk => {
        let x = 0;
        return para(...parts.map((p) => {
            const text = p.startsWith("^") ? p.slice(1) : p;
            const r = run(text, page, y, x);
            x += text.replace(/\s+/g, "").length * 5;
            return p.startsWith("^") ? up(r) : r;
        }));
    };
    const names = ["Alder", "Birch", "Cedar", "Dogwood", "Elder", "Fir", "Ginkgo", "Hazel"];
    const list = (page: number, y: number): Blk[] => names.map((n, i) => ref((i + 1) + ". " + n + ", A. A study of falling water. J. Tests " + (20 + i) + ", 10 (" + (1981 + i) + ").", [], page, y - i * 20));
    const paper = (body: Blk[], after: Blk[] = []) => ({
        content: [...body, { type: "heading", content: [run("References", 1, 400)] }, ...list(1, 380), ...after],
        catalog: { pages: [{ label: "1" }, { label: "2" }, { label: "3" }] },
    });
    const body = [
        raisedLine(0, 700, "Drops fall and break in many ways", "^1,2", " when the wind is strong", "^3", " and long."),
        raisedLine(0, 680, "Their size was measured by several groups", "^4–6", " over ten years."),
        raisedLine(0, 660, "A drop of 22 mm", "^2", " moves with a speed of 3 m s", "^1", " in these tests."),
        raisedLine(0, 640, "The last results agree with the theory.", "^7", " Others do not."),
    ];
    const at = (entries: WvRefEntry[]) => names.map((n) => (entries.find((e) => e.text.includes(n))!.cites || []).map((c) => c.page + ":" + c.cite));

    it("are read when they cover the list: each entry gets its places, units and powers none", () => {
        const d = paper(body);
        const { entries } = wvRefList(d, { cites: true });
        assert.lengthOf(entries, 8);
        wvRefCitesAddFound(d, entries);
        assert.deepEqual(at(entries), [["0:1,2"], ["0:1,2"], ["0:3"], ["0:4–6"], ["0:4–6"], ["0:4–6"], ["0:7"], []]);
        assert.strictEqual(entries[2].cites![0].form, "raised");
    });

    it("another article's on the same pages stay out: before the first [1], and after the list", () => {
        const d = paper(
            [raisedLine(0, 740, "The end of the article before this one", "^3", " and its last words", "^5", " here."), ...body],
            [raisedLine(1, 200, "The next article starts on this page", "^1", " with its own list", "^8", " of works.")],
        );
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        assert.deepEqual(at(entries), [["0:1,2"], ["0:1,2"], ["0:3"], ["0:4–6"], ["0:4–6"], ["0:4–6"], ["0:7"], []]);
    });

    it("a range whose dash the font draws as another sign (the works' own pages too)", () => {
        const d = paper([body[0], raisedLine(0, 680, "Their size was measured by several groups", "^4±7", " over ten years.")]);
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        assert.deepEqual(at(entries).slice(3), [["0:4±7"], ["0:4±7"], ["0:4±7"], ["0:4±7"], []]);
    });

    it("a few raised numbers are footnote marks, not the list's: nothing is read", () => {
        const d = paper([
            raisedLine(0, 700, "Drops fall and break in many ways", "^1", " when the wind is strong", "^2", " and long."),
            raisedLine(0, 680, "Their size was measured by several groups", "^3", " over ten years."),
        ]);
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        assert.deepEqual(at(entries), names.map(() => []));
    });

    it("are looked for in slices, decided in the last one as in one go; a paper with none is done in the first", () => {
        // Pages of plain words before the citations, so that there is something to cut.
        const words = Array.from({ length: 300 }, (_, k) => para(run("Drops fall and break in many ways when it rains.", 0, 100 - (k % 50))));
        const d = paper([...words, ...body]);
        const whole = wvRefList(d, { cites: true }).entries;
        wvRefProveStyle(d, whole);
        assert.isOk(wvCfProvenOf(whole));
        const { entries } = wvRefList(d, { cites: true });
        const job = wvRefProveStyleJob(d, entries, tick());
        let n = 1;
        while (!job.step(0)) { n++; assert.isUndefined(wvCfProvenOf(entries), "undecided while under way"); }
        assert.isAbove(n, 5);
        assert.strictEqual(job.slices, n);
        assert.deepEqual(wvCfProvenOf(entries), wvCfProvenOf(whole));
        const none = wvRefList(longDoc(), { cites: true }).entries;
        assert.isTrue(wvRefProveStyleJob(longDoc(), none, tick()).step(0));
        assert.isNull(wvCfProvenOf(none));
    });

    it("the reader's pages read the same places once they are known, and no other raised number", () => {
        const d = paper(body);
        const { entries } = wvRefList(d, { cites: true });
        assert.isFalse(wvCfDocFor(entries).style.superscript);
        wvRefCitesAddFound(d, entries);
        const known = wvCfDocFor(entries);
        assert.isTrue(known.style.superscript);
        const chars = (text: string, raised: string, y: number) => {
            const out: Array<{ c: string; rect: number[]; sup: boolean; spaceAfter: boolean }> = [];
            for (const [part, sup] of [[text, false], [raised, true], [" and so on", false]] as Array<[string, boolean]>) {
                for (const c of part) {
                    if (c === " ") out[out.length - 1].spaceAfter = true;
                    else out.push({ c, rect: [50 + out.length * 5, y, 55 + out.length * 5, y + 10], sup, spaceAfter: false });
                }
            }
            return out;
        };
        const there = wvCfMatchPage({ pageIndex: 0, chars: chars("The last results agree with the theory.", "7", 640) }, known, []);
        assert.deepEqual(there.add.map((a) => a.text), ["7"]);
        // Zotero sends the number to the "7." of another article's list on the same pages.
        const line7 = chars("The last results agree with the theory.", "7", 640);
        const seven = line7.find((c) => c.sup)!;
        const other = wvCfMatchPage({ pageIndex: 0, chars: line7 }, known, [{ type: "citation", source: "sdt", rects: [seven.rect], refTexts: ["7. Walnut, B. Tides of the far seas. J. Trials 3, 4 (1990)."] }]);
        assert.deepEqual([other.hide, other.add.map((a) => a.entryIndexes)], [[0], [[6]]]);
        // Nothing to hide: the right entry, no entry named, or a link of the PDF.
        for (const o of [{ type: "citation", source: "sdt", rects: [seven.rect], refTexts: [entries[6].text] }, { type: "citation", source: "sdt", rects: [seven.rect], refTexts: [] },
            { type: "internal-link", source: "annotation", rects: [seven.rect], refTexts: ["7. Walnut, B. Tides of the far seas. J. Trials 3, 4 (1990)."] }]) {
            assert.deepEqual(wvCfMatchPage({ pageIndex: 0, chars: line7 }, known, [o]).hide, []);
        }
        const elsewhere = wvCfMatchPage({ pageIndex: 0, chars: chars("The last results agree with the theory.", "7", 100) }, known, []);
        assert.lengthOf(elsewhere.add, 0);
    });
    it("are read on the list's own page too, above it", () => {
        const d = paper([
            raisedLine(1, 700, "Drops fall and break in many ways", "^1,2", " when the wind is strong", "^3", " and long."),
            raisedLine(1, 680, "Their size was measured by several groups", "^4–6", " over ten years."),
            raisedLine(1, 640, "The last results agree with the theory.", "^7", " Others do not."),
        ]);
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        assert.deepEqual(at(entries), [["1:1,2"], ["1:1,2"], ["1:3"], ["1:4–6"], ["1:4–6"], ["1:4–6"], ["1:7"], []]);
    });
    it("a list labelled \"[1]\" cites in brackets: its raised numbers are not read", () => {
        const d = paper(body);
        d.content.splice(body.length + 1, 8, ...names.map((n, i) => ref("[" + (i + 1) + "] " + n + ", A. A study of falling water. J. Tests " + (20 + i) + ", 10 (" + (1981 + i) + ").", [], 1, 380 - i * 20)));
        const { entries } = wvRefList(d, { cites: true });
        assert.lengthOf(entries, 8);
        wvRefCitesAddFound(d, entries);
        assert.isNull(wvCfProvenOf(entries));
        assert.deepEqual(at(entries), names.map(() => []));
    });
    it("whatever the entries' order, with works from endnotes, or a list over two pages: the same places", () => {
        const want = [["0:1,2"], ["0:1,2"], ["0:3"], ["0:4–6"], ["0:4–6"], ["0:4–6"], ["0:7"], []];
        const next = (page: number, y: number) => raisedLine(page, y, "The next article starts on this page", "^1", " with its own list", "^8", " of works.");
        const d1 = paper(body), e1 = wvRefList(d1, { cites: true }).entries;
        wvRefCitesAddFound(d1, e1.slice().reverse());
        assert.deepEqual(at(e1), want, "the last entry first");
        const d2 = paper(body, [next(1, 200)]), e2 = wvRefList(d2, { cites: true }).entries;
        wvRefCitesAddFound(d2, e2.concat([{ text: "Other, B. Book of rain. London: Reed, 2001.", rects: [[2, 50, 100, 500, 110]], endnote: true } as WvRefEntry]));
        assert.deepEqual(at(e2), want, "an endnote's work on a later page");
        const d3 = paper(body, [next(2, 320)]);
        d3.content.splice(body.length + 1, 8, ...list(1, 380).slice(0, 5), ...list(2, 800).slice(5));
        const e3 = wvRefList(d3, { cites: true }).entries;
        assert.lengthOf(e3, 8);
        wvRefCitesAddFound(d3, e3);
        assert.deepEqual(at(e3), want, "after the list's end, at the height of an entry of the page before");
    });
    it("not where Zotero links a \"(1, 2)\": the raised numbers there are marks, the round brackets are read", () => {
        const d = paper([
            para(...line(0, 700, "Drops fall and break in many ways ", ["(1, 2)", [[5], [6]]], " when the wind is strong.")),
            para(run("Their size was measured by several groups (3–5) over ten years.", 0, 680)),
            para(run("It was measured again by others (6) later.", 0, 660)),
            raisedLine(0, 640, "Some words", "^1", " have marks", "^2", " of their own", "^3", " and more", "^4", " below."),
        ]);
        for (const k of [5, 6]) (d.content[k] as Blk).backRefs = [[0, 1]];
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        assert.deepEqual(at(entries), [["0:(1, 2)"], ["0:(1, 2)"], ["0:(3–5)"], ["0:(3–5)"], ["0:(3–5)"], ["0:(6)"], [], []]);
    });
    it("\"Refs. 4 and 5\" on the line prove nothing: only raised numbers count", () => {
        const d = paper([
            raisedLine(0, 700, "Drops fall and break in many ways", "^1", " when the wind is strong", "^2", " and long", "^3", " again."),
            para(run("Their size is given in Refs. 4 and 5, and in Ref. 6, for all drops.", 0, 680)),
        ]);
        const { entries } = wvRefList(d, { cites: true });
        wvRefProveStyle(d, entries);
        assert.isNull(wvCfProvenOf(entries));
    });
});

// refread145 (2026-12-26): "(3)", "(4-6)" in the text of a paper whose list is numbered "3.".
describe("lib/ref-cites-found -- citations in round brackets, the list's labels without", () => {
    const names = ["Alder", "Birch", "Cedar", "Dogwood", "Elder", "Fir", "Ginkgo", "Hazel"];
    const paper = (...lines: string[]) => ({
        content: [
            ...lines.map((l, i) => para(run(l, 0, 700 - i * 20))),
            { type: "heading", content: [run("References", 1, 400)] },
            ...names.map((n, i) => ref((i + 1) + ". " + n + ", A. A study of falling water. J. Tests " + (20 + i) + ", 10 (" + (1981 + i) + ").", [], 1, 380 - i * 20)),
        ],
        catalog: { pages: [{ label: "1" }, { label: "2" }] },
    });
    const at = (d: ReturnType<typeof paper>) => {
        const { entries } = wvRefList(d, { cites: true });
        assert.lengthOf(entries, 8);
        wvRefCitesAddFound(d, entries);
        return entries.map((e) => (e.cites || []).map((c) => c.cite).join(" "));
    };
    const text = ["Drops fall and break in many ways (1, 2) when the wind is strong (3).", "Their size was measured by several groups (4–6) over ten years."];

    it("are read, single numbers too, when lists of them are and they cover the list", () => {
        assert.deepEqual(at(paper(...text, "The value given in Eq. (7) agrees with Fig. (8) here.")), ["(1, 2)", "(1, 2)", "(3)", "(4–6)", "(4–6)", "(4–6)", "", ""]);
    });
    it("at a line's end too, after a word", () => {
        const lines = ["They range from the scale of a drop (1)", "to that of a cloud (2, 3) and of a whole storm", "seen by several groups (4–6)"];
        const d = paper();
        d.content.unshift(para(...lines.map((l, i) => run(l + (i < 2 ? " " : ""), 0, 700 - i * 12))));
        assert.deepEqual(at(d), ["(1)", "(2, 3)", "(2, 3)", "(4–6)", "(4–6)", "(4–6)", "", ""]);
    });
    it("equation numbers are not: a paper that numbers its equations so", () => {
        const eqs = ["a = b + c (1)", "d = e + f (2)", "g = h + k (3)"];
        assert.deepEqual(at(paper(...eqs, ...text)), names.map(() => ""));
        assert.deepEqual(at(paper("We insert (1) into the balance and get (2) at once.", "Then (3) and (4) follow, and (5) is the limit of (6) for thin sheets.")), names.map(() => ""), "no list among them");
    });
    it("nor an enumeration", () => {
        assert.deepEqual(at(paper("The model has steps: (1) the drop falls, (2) it spreads, (3) it stops, (4) it retracts, (5) it rests.")), names.map(() => ""));
    });
    it("nor single numbers, when the only lists in brackets are no entries' numbers", () => {
        assert.deepEqual(at(paper("The drops at (20, 30) and at (40, 50) fell first.", "They were seen by some (1) and by others (2) in the rain.", "Then by more (3) and by the rest (4) in the wind.")), names.map(() => ""));
    });
    it("their places say so", () => {
        const d = paper(...text, "The value given in Eq. (7) agrees with Fig. (8) here.");
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        assert.deepEqual([entries[0], entries[2]].map((e) => e.cites![0].form), ["round", "round"]);
    });
});

// A wrong place is worse than a missed one: rule 2 (wvRefYearAfterEtAl, wvRefAuthorCount) through the whole reading.
describe("lib/ref-cites-found -- a year after \"X et al.\"", () => {
    it("never goes to an entry of two authors, even when a title word glued to the last name makes the matcher count three", () => {
        const d = {
            content: [
                para(run("The wind was measured by Doe et al., 1982, 1986 over the sea.", 0, 300)),
                { type: "heading", content: [run("References", 1, 400)] },
                ref("Doe, E.C., Roe, I., and Poe, K., 1982. Drops in a high wind. J. Tests 12: 1-20", [], 1, 380),
                ref("Doe, E.C., and I. Roe,Whitecaps, 1986. The passive sensor. J. Tests 16: 1-20", [], 1, 360),
            ],
            catalog: { pages: [{ label: "1" }, { label: "2" }] },
        };
        const { entries } = wvRefList(d, { cites: true });
        assert.lengthOf(entries, 2);
        assert.lengthOf(wvCfDocFor(entries).parsed[1].authors, 3, "the matcher counts three");
        wvRefCitesAddFound(d, entries);
        assert.lengthOf(entries[0].cites || [], 1, "three authors: cited");
        assert.isUndefined(entries[1].cites, "two authors: not by \"et al.\"");
    });
    it("goes to an entry of three authors, and to one that itself ends with \"et al.\"", () => {
        const d = {
            content: [
                para(run("The wind was measured by Dogwood et al., 1982, 1986, 1989 over the sea.", 0, 300)),
                { type: "heading", content: [run("References", 1, 400)] },
                ref("Dogwood, E.C., Elder, I., and Fir, K., 1982. Drops in a high wind. J. Tests 12: 1-20", [], 1, 380),
                ref("Dogwood, E.C., Elder, I., and Ginkgo, L., 1986. The passive sensor. J. Tests 16: 1-20", [], 1, 360),
                ref("Dogwood, E.C., et al., 1989. Rain on the sea. J. Tests 19: 1-20", [], 1, 340),
            ],
            catalog: { pages: [{ label: "1" }, { label: "2" }] },
        };
        const { entries } = wvRefList(d, { cites: true });
        assert.lengthOf(entries, 3);
        wvRefCitesAddFound(d, entries);
        assert.deepEqual(entries.slice(1).map((e) => (e.cites || []).map((c) => c.cite)), [["1986"], ["1989"]]);
    });
});

// The text map has an entry per glyph, a letter or a ligature, on one or more lines.
describe("lib/ref-cites-found -- a run's text map, read to the place's box and sentence", () => {
    const L = "J. Tests 12: 1-20";
    /** A paper of one run: its text, and its lines as [flag, height, glyphs], each glyph 5 points wide from x 50. */
    const paper = (text: string, ...lines: Array<[number, number, number]>) => ({
        content: [
            { type: "paragraph", content: [{ text, anchor: { textMap: JSON.stringify(lines.map(([flag, y, n]) => [flag, 0, 50, y, 500, y + 10, ...Array(n).fill(5)])) } }] },
            { type: "heading", content: [run("References", 1, 400)] },
            ref("Alder, A. 1985. Splashes of drops. " + L, [], 1, 380),
            ref("Birch, B. 1990. Drops on water. " + L, [], 1, 360),
        ],
        catalog: { pages: [{ label: "1" }, { label: "2" }] },
    });
    const place = (d: ReturnType<typeof paper>) => {
        const { entries } = wvRefList(d, { cites: true });
        wvRefCitesAddFound(d, entries);
        const cites = byName(entries, "Birch").cites || [];
        assert.lengthOf(cites, 1);
        return cites[0];
    };

    it("a ligature is one glyph for two or three letters: the box after it stays on its citation", () => {
        // "ffi" and "fi", a glyph each: 20 before the name, 11 of "Birch(1990)", 4 after.
        const c = place(paper("An efficient film moves, as Birch (1990) saw.", [0, 300, 20 + 11 + 4]));
        assert.strictEqual(c.cite, "Birch (1990)");
        const [page, x1, , x2] = c.rects[0];
        assert.strictEqual(page, 0);
        assert.closeTo(x1, 50 + 20 * 5, 0.01);
        assert.closeTo(x2, 50 + 31 * 5, 0.01);
    });

    it("a word cut at a line's end, its hyphen left out of the text: whole in the sentence, the place on its own line", () => {
        // "In the experi" / "ments Birch (1990) saw drops.": the first line flagged 1.
        const c = place(paper("In the experiments Birch (1990) saw drops.", [1, 300, 11], [0, 285, 5 + 11 + 9]));
        assert.strictEqual(c.pre, "In the experiments ");
        assert.deepEqual(c.rects, [[0, 50 + 5 * 5, 285, 50 + 16 * 5, 295]]);
    });
    it("the sentence: a space at a line's end, nothing of the next block, a citation cut by a column", () => {
        const c = place(paper("Many drops fall when Birch (1990) saw them.", [0, 300, 13], [0, 285, 4 + 11 + 8]));
        assert.deepEqual([c.pre, c.post], ["Many drops fall when ", " saw them."]);
        const two = (a: Run, b: Run) => { const d = paper("x", [0, 300, 1]); d.content.splice(0, 1, para(a) as never, para(b) as never); return place(d); };
        const e = two(run("Drops filmed by Birch (1990)", 0, 300), run("The next block begins here.", 0, 280));
        assert.deepEqual([e.pre, e.post], ["Drops filmed by ", ""]);
        const f = two(run("Drops were filmed by Birch", 0, 100), run("(1990) in the dark.", 0, 700));
        assert.deepEqual([f.cite, f.post], ["Birch (1990)", " in the dark."]);
    });
});

describe("lib/ref-cites-found -- one number, several works (refslearn147)", () => {
    // "[2] C. P. Alder and D. J. Birch, J. Inv. Drops 352, 318 (1991); Phys. Inv. Lett. 69, 3839 (1992)." is two rows: the
    // paper cites both wherever it prints "[2]", by a link of Zotero's or not.
    const numbered = () => ({
        content: [
            para(run("Introduction", 0, 400)),
            para(run("Drops were filmed long ago ", 0, 300, 0), link("[1]", [[5]], 0, 300, 120), run(" and heard later ", 0, 300, 140), link("[2]", [[6]], 0, 300, 220), run(".", 0, 300, 240)),
            para(run("Rain on wool was heard again [2] and seen [3].", 0, 280)),
            para(run("Others agree [2].", 1, 500)),
            { type: "heading", content: [run("References", 1, 400)] },
            ref("[1] E. Elm, J. Inv. Drops 812, 101 (2016).", [[1, 1]], 1, 380),
            ref("[2] C. P. Alder and D. J. Birch, J. Inv. Drops 352, 318 (1991); Phys. Inv. Lett. 69, 3839 (1992).", [[1, 3]], 1, 360),
            ref("[3] G. Pine, J. Inv. Drops 820, 1 (2017).", [], 1, 340),
        ],
        catalog: { pages: [{ label: "1" }, { label: "2" }] },
    });

    it("each work of the entry has every place its number is cited at", () => {
        const { entries } = wvRefList(numbered(), { cites: true });
        assert.deepEqual(entries.map((e) => [e.label, !!e.part]), [["[1]", false], ["[2]", false], ["[2]", true], ["[3]", false]]);
        assert.deepEqual(entries.map((e) => (e.cites || []).length), [1, 1, 1, 0], "Zotero's own places");
        wvRefCitesAddFound(numbered(), entries);
        const places = (i: number) => (entries[i].cites || []).map((c) => [c.page, c.cite]);
        assert.lengthOf(places(1), 3, JSON.stringify(places(1)));
        assert.deepEqual(places(2), places(1), "the second work's places are the first's");
        assert.lengthOf(places(3), 1);
    });
});

describe("lib/ref-cites-found -- too many places to list", () => {
    it("Zotero's places stay when the matcher's own are too many to be taken", () => {
        for (const [n, want] of [[99, 99], [101, 1]]) {
            const ps: Blk[] = [para(run("As ", 0, 700, 0), link("Smith", [[n + 1]], 0, 700, 20), run(" (1990) said of drops.", 0, 700, 60))];
            for (let i = 1; i < n; i++) ps.push(para(run("As Smith (1990) said of drops.", 1 + Math.floor(i / 40), 700 - (i % 40) * 15)));
            const d = () => ({
                content: [...ps, { type: "heading", content: [run("References", 9, 400)] },
                    ref("Jones, A., Brown, B. 1985. Splashes of drops. J. Fluid Mech. 12: 1-20", [], 9, 380),
                    ref("Smith, D. 1990. Drops on water. Phys. Fluids 3: 50-60", [[0, 1]], 9, 340)],
                catalog: { pages: Array.from({ length: 10 }, (_x, k) => ({ label: String(k + 1) })) },
            });
            const { entries } = wvRefList(d(), { cites: true });
            wvRefCitesAddFound(d(), entries);
            assert.lengthOf(byName(entries, "Smith").cites || [], want, n + " citations");
        }
    });
});

describe("lib/ref-cites-found -- a paragraph over two columns", () => {
    it("its sentence is whole, as Zotero's; a heading before is no part of it", () => {
        const pre = (a: object, b: object) => {
            const d = () => ({
                content: [{ ...para(run("Rain is loud. Many drops fall when", 0, 100)), ...a }, { ...para(run("Birch (1990) saw them. The end.", 0, 700)), ...b },
                    { type: "heading", content: [run("References", 1, 400)] }, ref("Birch, C. 1990. The sound of rain. J. Acoust. Soc. Am. 9: 30-40", [], 1, 360)],
                catalog: { pages: [{ label: "1" }, { label: "2" }] },
            });
            const { entries } = wvRefList(d(), { cites: true });
            wvRefCitesAddFound(d(), entries);
            return byName(entries, "Birch").cites!.map((c) => c.pre);
        };
        assert.deepEqual(pre({ nextPart: [1] }, { previousPart: [0] }), ["Many drops fall when "]);
        assert.deepEqual(pre({}, {}), [""]);
    });
});

describe("lib/ref-cites-found -- wvSdtPages(), the pages rebuilt", () => {
    const map = (...ls: Array<Array<number | number[]>>) => ({ textMap: JSON.stringify(ls) });
    it("spaces, line ends, a hyphen at a line's end, the flow, a lone glyph; a run of no page is left out", () => {
        const s = {
            content: [
                para(run("Alder", 0, 300), { text: " " }, run("(1990)", 0, 300, 30)),
                para({ text: "fall down", anchor: map([0, 0, 50, 280, 500, 290, 5, 5, 5, 5], [0, 0, 50, 268, 500, 278, 5, 5, 5, 5]) }),
                para({ text: "exper-iments", anchor: map([0, 0, 50, 250, 500, 260, 5, 5, 5, 5, 5, 5], [0, 0, 50, 238, 500, 248, 5, 5, 5, 5, 5, 5]) }),
                { type: "caption", flowClass: "auxiliary", content: [run("Legend", 0, 200)] },
                para({ text: "3", style: { sup: true }, anchor: map([0, 0, 200, 183, 205, 190]) }),
                para(run("Lost", 7, 100)),
                para({ text: "Lost", anchor: map([0, 0, 50]) }),
            ],
            catalog: { pages: [{ label: "1" }, { label: "2" }] },
        };
        const { pages } = wvSdtPages(s);
        const drawn = pages[0].map((ch) => ch.c + (ch.ignorable ? "~" : "") + (ch.lineBreakAfter ? "|" : ch.spaceAfter ? " " : "")).join("");
        assert.strictEqual(drawn, "Alder (1990)|fall|down|exper-~|iments|Legend|3|");
        assert.lengthOf(pages[1], 0);
        assert.strictEqual(pages[0].find((ch) => ch.c === "L")!.flowClass, "auxiliary");
        assert.isUndefined(pages[0][0].flowClass);
        const three = pages[0].find((ch) => ch.c === "3")!;
        assert.deepEqual([three.rect, three.sup], [[200, 183, 205, 190], true]);
    });
    it("a citation over two lines, a link to a figure, a link to a run inside a reference", () => {
        const text = "Birch, B. 1990. Drops on water. J. Tests 3: 50-60";
        const s = {
            content: [
                para({ text: "Alder & Birch 1990", refs: [[2]], anchor: map([0, 0, 400, 300, 500, 310, 5, 5, 5, 5, 5, 5], [0, 0, 50, 288, 500, 298, 5, 5, 5, 5, 5, 5, 5, 5, 5]) }),
                para(link("Fig. 2", [[3]], 0, 250, 0)),
                ref(text, [], 1, 380),
                { type: "image", content: [], anchor: { pageRects: [[1, 50, 200, 500, 210], [1, 50, 190, 500, 200]] } },
                para(link("[2]", [[2, 0]], 0, 200, 0)),
            ],
            catalog: { pages: [{ label: "1" }, { label: "2" }] },
        };
        assert.deepEqual(wvSdtPages(s).overlays[0], [
            { type: "citation", source: "sdt", rects: [[400, 300, 430, 310], [50, 288, 95, 298]], refTexts: [text] },
            { type: "internal-link", source: "matched", rects: [[50, 250, 75, 260]], dest: { pageIndex: 1, rects: [[50, 200, 500, 210], [50, 190, 500, 200]] } },
            { type: "citation", source: "sdt", rects: [[50, 200, 65, 210]], refTexts: [text] },
        ]);
    });
    it("only the letters of a ligature share a glyph, and only as many as the text has too many", () => {
        const read = (text: string, n: number) => wvSdtPages({ content: [para({ text, anchor: map([0, 0, 50, 300, 500, 310, ...Array(n).fill(5)]) })], catalog: { pages: [{}] } }).pages[0];
        const a = read("efficient", 7);
        assert.closeTo(a[0].rect[2], 55, 0.01);
        assert.closeTo(a[4].rect[0], 60, 0.01);
        assert.closeTo(read("film fine", 7)[7].rect[2], 85, 0.01);
    });
});
