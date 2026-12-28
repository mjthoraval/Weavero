// Node-tier unit tests for src/lib/ref-after-list.ts: where the appendices start after a reference list.
import { wvRefAppendixHead, wvRefAppendixLine, wvRefLooksCited, wvRefSameStyle } from "../../src/lib/ref-after-list";
import { expect } from "chai";

describe("lib/ref-after-list -- a heading that opens the appendices", () => {
    it("alone, with its letter or number, with its title; in the six languages", () => {
        for (const t of ["Appendix", "Appendices", "Appendix A", "Appendix A.", "Appendix A Numerical Simulations", "A Appendix", "7 Appendices", "B.2 Appendix", "APPENDIX II: DROPS", "Annexe", "Annexe 1 : Gouttes", "Anhang", "Anhänge",
            "Anhang A: Tropfen", "Apéndice A", "Apêndice A – Tabelas", "APÊNDICE", "Anha\u0308nge", "Apendices", "Anexos", "Appendice", "Appendici", "Allegato 1", "附录", "附录A 液滴", "附錄 A 液滴"]) expect(wvRefAppendixHead(t), t).to.equal(true);
    });
    it("not another word, a name with its initial, or what is longer than a heading", () => {
        for (const t of ["Annexation of a town", "Appendix, B. (2009). Rain.", "Annexin and rain", "The appendix", "References", "", "Appendix A " + "and rain ".repeat(12)]) expect(wvRefAppendixHead(t), t).to.equal(false);
    });
    it("as a line of a page's text: the page's number on either side, never a sentence, nor a reference's piece", () => {
        for (const t of ["Appendix", "APPENDIX A", "Appendix A.", "Appendix B. Publications and conferences 157", "158 Appendix B. Publications and conferences", "  Annexe 1 : Gouttes ", "Apêndice A – Tabelas", "Ape\u0301ndice A", "7. Appendix", "A Appendix", "Appendix: Proofs", "Appendix 2", "附录A 液滴"]) expect(wvRefAppendixLine(t), t).to.equal(true);
        for (const t of ["Appendix A gives the rates for all the towns,", "Appendix B, 12–14.", "Annex Press, Oslo, 2009.", "Appendix A. Rain on roofs, Oslo 2009", "appendix A", "Appendix Vergiliana", "Annex Press", "Annex BH, Reed RS. Growth of drops", "Annex I to Regulation (EU) on rain", "Appendix A. The rates were lower.", "Appendix C. Smith, A. B., Rain", "in Appendix A"]) expect(wvRefAppendixLine(t), t).to.equal(false);
    });
});

describe("lib/ref-after-list -- what starts as a reference does", () => {
    it("an author however written, a label before it or none, a year near", () => {
        for (const t of ["Alder, A. (2001). Rain.", "Alder A (2001) Rain", "Alder A, Zorn B. Rain. 2001;4:5", "A. Alder and B. Zorn, Rain, 2001.", "Anna Alder (2001). Rain.", "de Gand, G. (2001). Rain.", "———. (2001). Rain.", "Dorn Survey Office (2001). Rain.",
            "[5] A. Alder, Rain (2001).", "5 de Zorvan, A. Rain (2001).", "〔5〕Alder, A. Rain, 2001.", "12. Alder, A. Rain, 2001.", "Łuk, L. (2001). Rain.", "Гало, Г. (2001). Rain.", "丁四. 液膜研究[J]. 虚构学报, 2001, 12."]) expect(wvRefLooksCited(t), t).to.equal(true);
    });
    it("not a line of a program, a caption, a sentence, nor a name with no year", () => {
        for (const t of ["143 GfsBox { step = 0.01 start = 0.02 }", "Table A1. Values of rain in 2001.", "Fig. 3. Alder, A. in 2001", "Rain was measured in 2001 on the roofs.", "Alder (2001) showed that rain falls.", "Alder, A. Rain on roofs.", "", "2001"]) expect(wvRefLooksCited(t), t).to.equal(false);
    });
});

/** Eight works in each of the ways to write one that wvRefLooksCited does not know. */
const SUR = ["Holm", "Alder", "Reed", "Cole", "Yarn", "Birch", "Vane", "Dunn"], FIRST = ["Anna", "Bea", "Carl", "Dora", "Eva", "Finn", "Gus", "Hugo"];
const HAN = ["安一鸣", "白二喜", "陈三", "丁四", "冯五", "高六", "何七", "江八"], HANGUL = ["김철수", "이영희", "박민수", "최지우", "정하나", "강민호", "조은비", "윤서준"];
const OFFICE = ["Office national des pluies", "Institut national de la neige", "Ministerio de obras públicas", "Istituto nazionale della nebbia", "Bundesanstalt für angewandte Regenkunde", "Agence européenne des lacs", "Service hydrologique du nord", "Centre de recherche des boues"];
const STYLES: Record<string, (i: number) => string> = {
    "first name first": (i) => `${FIRST[i]} ${SUR[i]}. Rain on roof ${i}. Journal of Rain ${i + 3}, 200${i}.`,
    "two first names": (i) => `${FIRST[i]} ${SUR[i]} and Ivo Pelt. Rain on roof ${i}. Journal of Rain ${i + 3}, 200${i}.`,
    "initials in brackets": (i) => `${SUR[i].toUpperCase()} (${FIRST[i][0]}.), Rain on roof ${i}, Journal of Rain ${i + 3}, 200${i}.`,
    "first name in brackets": (i) => `${SUR[i]} (${FIRST[i]}), Rain on roof ${i}, Journal of Rain ${i + 3}, 200${i}.`,
    "a key": (i) => `[${SUR[i].slice(0, 3)}0${i}] ${FIRST[i]} ${SUR[i]}. Rain on roof ${i}. Journal of Rain ${i + 3}, 200${i}.`,
    "a bullet": (i) => `• ${SUR[i]}, ${FIRST[i][0]}. (200${i}). Rain on roof ${i}. Journal of Rain ${i + 3}.`,
    "a star": (i) => `*${SUR[i]}, ${FIRST[i][0]}. (200${i}). Rain on roof ${i}. Journal of Rain ${i + 3}.`,
    "et al.": (i) => `${SUR[i]} et al. (200${i}). Rain on roof ${i}. Journal of Rain ${i + 3}.`,
    "an office in small letters": (i) => `${OFFICE[i]} (200${i}). Rain on roof ${i}. Oslo.`,
    "the title first": (i) => `Rain on the roofs of town ${i}. Oslo: Calm Press, 200${i}.`,
    "a name in Chinese, the year in brackets": (i) => `${HAN[i]} (200${i}). 液膜研究 ${i}. 虚构学报, 12, 33–40.`,
    "a name in Korean": (i) => `${HANGUL[i]} (200${i}). 연구 ${i}. 가상학보, 12, 33–40.`,
    "a particle on the name": (i) => `d’${SUR[i]}, ${FIRST[i][0]}. (200${i}). Rain on roof ${i}. Journal of Rain ${i + 3}.`,
    "no year yet": (i) => `${SUR[i]}, ${FIRST[i][0]}. (in press). Rain on roof ${i}. Journal of Rain ${i + 3}.`,
    "a patent": (i) => `US Patent 4,123,45${i}, Rain on roof ${i}, issued 200${i}.`,
    "the title first, the year inside": (i) => `Rain ${["on", "in", "under", "near", "over", "of", "at", "for"][i]} roof ${i}, Calm Times, 3 May 200${i}, p. 5.`,
    "a film": (i) => `Rain ${["on", "in", "under", "near", "over", "of", "at", "for"][i]} roofs. Dir. ${FIRST[i]} ${SUR[i]}. Calm Films, 200${i}. Film.`,
    "a title in quotes": (i) => `\u201cRain ${["on", "in", "under", "near", "over", "of", "at", "for"][i]} roofs.\u201d The Calm Times, 3 May 200${i}.`,
    "a law": (i) => `Directive 200${i}/${i + 12}/EC on rain, OJ L ${i + 1}.`,
};

describe("lib/ref-after-list -- what starts as the list's own entries do", () => {
    const all = (f: (i: number) => string, a: number, b: number) => Array.from({ length: b - a }, (_x, k) => ({ t: f(a + k), end: f(a + k) }));
    it("however they are written", () => {
        for (const [name, f] of Object.entries(STYLES)) expect(wvRefSameStyle(all(f, 0, 4), all(f, 4, 6)), name).to.equal(true);
    });
    it("not what no entry, or one alone, starts with", () => {
        const as = (...x: string[]) => x.map((t) => ({ t, end: t }));
        for (const [name, f] of Object.entries(STYLES)) {
            for (const t of ["143 GfsBox { step = 0.01 start = 0.02 }", "for (i = 0; i < n; i++) sum += x[i];", "Rain was measured in 2001 on the roofs.", "Table A1. Values of rain, 2001.", "Town Year Rain", ""]) if (!/title first|film|small letters/.test(name) || !t.startsWith("Rain was")) expect(wvRefSameStyle(all(f, 0, 4), as(t)), name + ": " + t).to.equal(false);
            expect(wvRefSameStyle(all(f, 0, 1), all(f, 4, 6)), name).to.equal(false);
        }
        const last = (i: number) => `${FIRST[i]} ${SUR[i]}${i % 2 ? " and Ivo Pelt" : ""}. Rain on roof ${i}. Journal of Rain ${i + 3}, May 200${i}.`;
        expect(wvRefSameStyle([0, 1, 2].map((i) => ({ t: last(i), end: last(i) })), as(last(3))), "a month before the last year").to.equal(true);
        for (const t of ["Abb. A1. Regen in Oslo, 2001.", "Abbildung 3: Regen, 2001.", "Cuadro A1. Lluvia en Oslo, 2001.", "Tableau 2. Pluie, 2001."]) expect(wvRefSameStyle([0, 1, 2].map((i) => ({ t: last(i), end: last(i) })), as(t)), t).to.equal(false);
    });
});
