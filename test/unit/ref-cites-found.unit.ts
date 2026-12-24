// lib/ref-cites-found.ts -- R4 (MJT 2026-12-17 13:27): the "Cited on" places of an entry are
// Zotero's (backRefs) AND the ones Weavero's matcher finds over every page of the structure data,
// one list. Plain Node via `npm run test:unit`, no Zotero.
import { assert } from "chai";
import { wvRefList } from "../../src/lib/ref-list";
import { wvRefCitesAddFound, wvRefCitesFoundJob, wvRefFootnoteStyle, wvRefAuthorCount, wvRefFoundNearEntry, wvRefYearAfterEtAl } from "../../src/lib/ref-cites-found";
import { wvCfZoteroForms } from "../../src/lib/cite-find";
import type { WvRefCite } from "../../src/lib/ref-cites";
import type { WvRefEntry } from "../../src/lib/ref-list";

interface Run { text: string; anchor?: { textMap?: string }; refs?: number[][] }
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

    // Wu et al. 2026's case, numbered: Zotero links the bare word "Reynolds" to the entry whose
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
});
