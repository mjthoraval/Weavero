// A list whose journal prints its links on a line of their own under each reference (lib/ref-link-labels.ts, lib/ref-list.ts).
import { expect } from "chai";
import { wvLinkListNext, wvPartsByLinks } from "../../src/lib/ref-link-labels";
import { wvRefList, wvRefListIsTitle, wvRefListLabel } from "../../src/lib/ref-list";

let line = 0;
const block = (type: string, text: string, more: object = {}) => {
    const y = 700 - 10 * (line++ % 60);
    return { type, anchor: { pageRects: [[3, 95, y, 297, y + 7]] }, content: [{ text }], ...more };
};
const P = (text: string, more: object = {}) => block("paragraph", text, more), H = (text: string) => block("heading", text);
const parts = (s: any) => wvPartsByLinks(s, wvRefListIsTitle, (t) => !!wvRefListLabel(t));
const texts = (s: any) => wvRefList(s).entries.map((e) => e.text.replace(/(?:\s*(?:Publisher Full Text|Reference Source|PubMed Abstract|\|))+\s*$/, ""));

const ALDER = "Alder A, Birch B: Six ponds for the rain of the north.", ALDER_2 = "Rain Studies Review. 2006; 12(4): 51–68.";
const CLOUD = "Cloud C: The rain and the snow of the north. 2017. (accessed 3 March 2018).";
const DROP = "Drop D, Pond E, Hail F, et al.: The drops of the plain: a study of the winter rain. Rain and Snow. 2015; 31(2): 112–129.";
const PONDS = "Guild of the Ponds: Rain, hail and snow on the roofs of the north. Guild of the Ponds; 2011.";
const OAK = "Oak O: Why does a pond fill in the winter?. The Book of Invented Rain. Olm: Quay Press; 2009.";
const ELM = "Elm E: Rain on the hills. N.d.-a.", ELM_2 = "(accessed 5 May 2018a).";
const FIR = "Fir F: The rain of the year. Quay Rain Office; 2 February 2016.";
const list = () => ({ content: [P("The text of an invented paper about the rain."), H("References"),
    P(CLOUD), H("Reference Source"), P(ALDER), P(ALDER_2), P("Publisher Full Text"), P(DROP), H("Publisher Full Text"),
    P(PONDS), H("Reference Source"), P(OAK), P(ELM), P(ELM_2), P("PubMed Abstract | Publisher Full Text"), P(FIR), H("Reference Source")] });

describe("the links a journal prints under each reference end it", () => {
    beforeEach(() => { line = 0; });
    it("each reference is read whole and alone, the paragraphs of one together", () => {
        expect(texts(list())).to.deep.equal([CLOUD, ALDER + " " + ALDER_2, DROP, PONDS, OAK, ELM + " " + ELM_2, FIR]);
    });
    it("its parts are joined in the structure, a copy: no year yet, or no name to open the next, and it goes on", () => {
        const s = list(), before = JSON.stringify(s), c = parts(s).content;
        expect([c[4].nextPart, c[5].previousPart, c[5].nextPart, c[6].previousPart]).to.deep.equal([[5], [4], [6], [5]]);
        expect([c[11].nextPart, c[11].reference, c[12].nextPart]).to.deep.equal([undefined, true, [13]]);
        expect(JSON.stringify(s)).to.equal(before);
    });
    it("what follows the last link is left as it is", () => {
        const s = list();
        s.content.push(P("The rain of the last page falls on the invented town."));
        expect(parts(s).content[17]).to.equal(s.content[17]);
    });
    it("a link inside the entry's own paragraph ends it too", () => {
        const s = list();
        s.content.splice(6, 0, P(CLOUD.replace("2017", "2016") + " Reference Source"), P("Rime R: Hoarfrost. 2013."));
        const c = parts({ content: s.content.map((b, i) => (i === 5 ? P(ALDER_2) : b)) }).content;
        expect([c[6].nextPart, c[7].reference, c[7].previousPart]).to.deep.equal([undefined, true, undefined]);
    });
    it("a link and the next entry in one paragraph: the link goes to the entry before", () => {
        const s = list();
        s.content.splice(7, 2, P(DROP), P("PubMed Abstract|Publisher Full Text Rime R: Hoarfrost on the roads of the north. J. Rain. 2013; 5: 1–9."));
        const got = texts(s);
        expect(got.slice(2, 5)).to.deep.equal([DROP, "Rime R: Hoarfrost on the roads of the north. J. Rain. 2013; 5: 1–9.", PONDS]);
    });
    it("the end of an entry and the whole next one in one paragraph are two, by the names and the colon the next opens with", () => {
        const s = list();
        s.content.splice(4, 2, P("Rain Office: The kinds of rain, 4th printing. Olm:"), P("Quay Press; 1974; Vol. 2: 615. Alder A, Birch B, et al.: Six ponds for the rain. Rain Rev. 2006; 12(4): 51–68."));
        expect(texts(s).slice(1, 3)).to.deep.equal(["Rain Office: The kinds of rain, 4th printing. Olm: Quay Press; 1974; Vol. 2: 615.", "Alder A, Birch B, et al.: Six ponds for the rain. Rain Rev. 2006; 12(4): 51–68."]);
    });
    it("where another entry begins: after a year, before a year, not at a place and its press, nor at a subtitle", () => {
        const at = (t: string) => wvLinkListNext(t).map((c) => t.slice(c, c + 7));
        expect(at("雨山 川子: 雨の研究. 雨出版; 2019. 池田 雪:「雨」. 2021.")).to.deep.equal(["池田 雪:「雨"]);
        expect(at("Alder A: Rain. Olm D.C.: Quay Press; 2019.")).to.deep.equal([]);
        expect(at("Alder A: Rain of 2018. Part A: The roads. Olm: Quay Press.")).to.deep.equal([]);
    });
    it("a figure, its caption or a table between two of them is no part of a reference", () => {
        const s = list(), want = texts(s);
        line = 0;
        const set = list();
        set.content.splice(5, 0, block("caption", "Figure 4. The ponds of the north in 2004."), block("table", "Pond 12 Rain 3.4"), block("image", "a"));
        set.content.splice(12, 0, block("caption", "Table 2. The rain of 2005."));
        expect(texts(set)).to.deep.equal(want);
        for (const b of parts(set).content) if (/caption|table|image/.test(b.type)) expect([b.reference, b.previousPart, b.nextPart]).to.deep.equal([undefined, undefined, undefined]);
    });
    it("no link and no final stop between them: each is one, by the names and the colon the next opens with", () => {
        const s = list(), VALE = "Vale V: The hail of the plain. Olm: Quay Press; 2014", WOOD = "Wood W, Yew Y: The snow of the roofs. Olm: Quay Press; 2012";
        s.content.splice(9, 0, P(VALE), P(WOOD));
        expect(texts(s).slice(2, 6)).to.deep.equal([DROP, VALE, WOOD, PONDS]);
    });
    it("a year in the title: a paragraph that opens with no names, or that Zotero joined to it, goes on with it", () => {
        const RAIN = "Cloud C: The rain and the snow of 1998.", s = list();
        s.content.splice(4, 1, P(RAIN));
        expect(texts(s)[1]).to.equal(RAIN + " " + ALDER_2);
        const REVIEW = "Rain Studies Review: The Ponds. 2006; 12(4): 51–68.", z = list();
        z.content.splice(4, 2, P(RAIN, { reference: true, nextPart: [5] }), P(REVIEW, { previousPart: [4] }));
        expect(texts(z)[1]).to.equal(RAIN + " " + REVIEW);
    });
    it("where the work stood before, its translation, a comment on it: of the entry above, no reference of its own", () => {
        for (const t of ["Reprinted in: Collected ponds of the coast.", "Translated by Pond E: Seis charcas.", "Comment in: Rain Rev. 2012; 1: 2.", "Erratum in: Rain Rev. 2012; 1: 9.", "In: The Book of Invented Rain."]) {
            const s = list();
            s.content.splice(9, 0, P(PONDS), P(t));
            expect([texts(s).length, texts(s)[3]], t).to.deep.equal([8, PONDS + " " + t]);
        }
        const s = list(), OFFICE = "Translation Guild of the Ponds: Rain in six tongues. Olm: Quay Press; 2014.";
        s.content.splice(9, 0, P(PONDS), P(OFFICE));
        expect(texts(s)[4], "an office").to.equal(OFFICE);
    });
    it("a place and its press are no names, also with a year in the title before them", () => {
        for (const t of ["World Rain Report 2012. Olmburg DC: Bank of the Ponds; 2012.", "Rain in Numbers 1998. Olmburg MA: Quay Press; 2001."]) {
            expect(wvLinkListNext(t)).to.deep.equal([]);
            const s = list();
            s.content.splice(2, 1, P(t));
            expect(texts(s)[0]).to.equal(t);
        }
    });
    it("fewer than five such links, none under a references heading, or a numbered list: nothing changes", () => {
        const few = { content: list().content.slice(0, 9) };
        const bare = { content: list().content.map((b) => (b.content[0].text === "References" ? H("The ponds") : b)) };
        const numbered = { content: list().content.map((b, i) => (i === 2 ? P("1. " + CLOUD) : b)) };
        for (const s of [few, bare, numbered]) expect(parts(s)).to.equal(s);
    });
});
