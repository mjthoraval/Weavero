// lib/ref-list.ts, cutRest() -- a reference Zotero flagged as two rows, told by what the first stops on and the second
// starts with (cause 35/45, 2026-12-27). Made-up references, in the shapes the papers showed; no positions here.
import { expect } from "chai";
import { wvRefList } from "../../src/lib/ref-list";

const doc = (rows: string[]) => ({ content: [{ type: "heading", content: [{ text: "References" }] }, { type: "list", content: rows.map((t) => ({ type: "listitem", reference: true, anchor: { pageRects: [[1, 50, 100, 400, 110]] }, content: [{ text: t }] })) }] });
const texts = (rows: string[]) => wvRefList(doc(rows)).entries.map((e) => e.text);
const DATED = ["Alder, A. (2001). Rain on glass. Invented Weather Papers, 4(2), 11-29.", "Birch, B. (2003). Snow on stone. Invented Weather Papers, 6(1), 31-49.",
    "Cedar, C. (2005). Hail on tin. Invented Weather Papers, 8(3), 51-69.", "Dogwood, D. (2006). Fog on wool. Invented Weather Papers, 9(4), 71-89."];
const NUMBERED = ["1. Alder A, Ash B. Rain on glass. Inv Weather. 2001; 4(2): 11-29.", "2. Birch B. Snow on stone. Inv Weather. 2003; 6(1): 31-49.",
    "3. Cedar C. Hail on tin. Inv Weather. 2005; 8(3): 51-69.", "4. Dogwood D. Fog on wool. Inv Weather. 2006; 9(4): 71-89."];
const LAST = "Fir, F. (2011). Dew on grass. Invented Weather Papers, 14(2), 91-99.", LAST6 = "6. Fir F. Dew on grass. Inv Weather. 2011; 14(2): 91-99.";
const joined = (what: string, head: string, rest: string, list = DATED, last = LAST) => it(what, () => { expect(texts([...list, head, rest, last])).to.deep.equal([...list, head + " " + rest, last]); });
const kept = (what: string, head: string, next: string, list = DATED, last = LAST) => it(what, () => { expect(texts([...list, head, next, last])).to.deep.equal([...list, head, next, last]); });

describe("lib/ref-list -- a reference cut inside a name", () => {
    joined("the book's editors, on an initial", "Elm, E. (1986). A synthesis of 43 effects of wind. In G.", "Oakley (Ed.), Public weather (pp. 65-133). Oakville: Pine.");
    joined("on the second editor's initials", "Elm, E. (1979). Kitchens in the rain. In M. Elder & J.P.", "Oakley (Eds.), The inland kitchen (pp. 7-35). Oakville: Pine.");
    joined("in German, the second piece with two editors", "Elm, E. (1985), »Remarks on rain«, in: W.", "Oakley & H. Pine (Hg.), Science without wind. Oakville: Pine, S. 49-64.");
    joined("an author's initials, the surname and the last author next", "Elm, E., Yew, Yu. L., Oak, E. V.", "Pinewood, and I. M. Rowan, Invented Weather Papers 57 (1994) 1466.");
    joined("an author's first name, \"et al.\" after the surname", "Elm, Edith, Olaf Oak, Nicola Pine, Pia Rowan, Riccardo", "Larch, et al. 2022. A map of draughts. Invented Weather Papers 189: 1-22.");
    kept("an entry that ends on its book's editors' own names", "Elm, E. (1986). Forty-three effects of wind. In G. Oakley (Ed.), Public weather. Oakville: Pine.", "Oakley, G. (Ed.) (1987). More public weather. Oakville: Pine.");
    kept("an entry with initials at its end, the next with its author", "Wind between houses, told by Elm, E. (1986). Drawings by Oak, O. P.", "Pine, G. (1987). Wind and trees. Oakville: Pine.");
});

describe("lib/ref-list -- a reference cut before its date, its address, its number or its pages, or inside a quotation", () => {
    joined("the address, after \"unter:\"", "Oakville-Info, 2002: Weather and families in the north. unter:", "http://weather.example.org/info_de.htm (Stand Oktober 2003).");
    joined("the pages, after \"pp.\"", "Elm, E., Oak, O., 2017. A net of rain. Presented at the Proceedings of the Invented Conference on Weather, pp.", "2881–2890.");
    joined("a quotation closed in the second", "Elm, E. (2010). The doubts of weather: what it means for “towns through", "Rain”. Wind in Society, 13(1), 121-129.");
    joined("the day it is of, in a numbered list", "5. Elm E, 2006: The town and the conflict over its weather.", "13.06.2006. Abrufbar unter: http://weather.example.org/town.pdf.", NUMBERED, LAST6);
    joined("its year and the day it was read", "5. Elm E, Oak O. A review of the rain. Texts on wind [online].", "2008 [citado março 2012]; 17(4):758-764.", NUMBERED, LAST6);
    joined("the preprint's number in brackets", "[5] E. Elm and O. Oak, Inv. Lett. B 736, 226 (2014)", "[arXiv:1404.0000].", [1, 2, 3, 4].map((n) => "[" + n + "] A. Alder, Inv. Lett. B " + n + "36, 126 (201" + n + ")."), "[6] F. Fir, Inv. Lett. B 836, 326 (2015).");
    kept("a second work in a numbered list, with a title", "5. Elm E. A review of the rain. Rev Weather [online]. 2003 [citado 17 de novembro 2012];", "A study of wind across towns. Rev. Inv. Wind [online]. 2006 [citado em 09 Abril 2012].", NUMBERED, LAST6);
    kept("a quotation whose closing mark is lost, then an entry whose opening one is", "Elm, E. (2010). “What it means for towns. Oakville: Pine.", "Oak, O. (2010). Rain on roofs” and other papers. Oakville: Pine.");
    kept("... the entry an office's", "Elm, E. (2010). “What it means for towns. Oakville: Pine.", "Oakville Town Hall (2011). Rain on roofs” and other papers. Oakville.");
    kept("a numbered entry that ends on \"pp.\", its pages lost, then the next one", "5. Elm E, Oak O. A net of rain. Proceedings of the Invented Conference on Weather, 2004, pp.", "6. Fir F. Dew on grass. Inv Weather. 2011; 14(2): 91-99.", NUMBERED, "7. Gorse G. Ice on tin. Inv Weather. 2012; 15(2): 91-99.");
    it("... the next one numbered for two", () => {
        const head = "5. Elm E, Oak O. A net of rain. Proceedings of the Invented Conference on Weather, 2004, pp.";
        expect(texts([...NUMBERED, head, "6–7. Fir F. Dew on grass. Inv Weather. 2011; 14(2): 91-99.", "8. Gorse G. Ice on tin. Inv Weather. 2012; 15(2): 91-99."])[4]).to.equal(head);
    });
    kept("a quotation closed in its own row", "Elm, E. (2010). What it means for “towns through rain”. Oakville: Pine", "Statistical Office of Oakville, “Wind”, Series 11, R.4.1.");
});

describe("lib/ref-list -- a reference cut right after its year, before it, or on a word no entry ends on", () => {
    joined("the title after the year and its colon, one with a comma", "Invented Council for the Study of the Whole Weather (2010):", "Windiness, Rain and Fog: A set of signs for towns. Oakville.");
    joined("the title after the editors' mark and the year", "Invented Ministry for Rain, Wind und Fog (Hrsg.) (2003).", "What towns gain from weather. A reckoning, Oakville.");
    joined("the year, read as a number, after a numbered entry's authors", "5. Elm, E.M., O. Oak, M. P. Pine, and R. Rowan.", "2009. Wind between houses. Oakville, NJ: Pine & Sons.", NUMBERED, LAST6);
    it("a list numbered by year, after an entry without a year, or one of its own without", () => {
        const by = ["2006. Rain on glass. Oakville: Pine.", "2007. Snow on stone. Oakville: Pine.", "2009. Hail on tin. Oakville: Pine.", "2010. Fog on wool. Oakville: Pine."];
        const none = "5. Elm, E.M., O. Oak, M. P. Pine, and R. Rowan.";
        expect(texts([...NUMBERED, none, ...by])).to.deep.equal([...NUMBERED, none, ...by]);
        expect(texts([...by.slice(0, 2), "Weather in Oakville, a report by the town. Oakville: Pine.", ...by.slice(2)])).to.include(by[2]);
    });
    joined("on a word in lower case, the next one a noun", "Elm, E., Oak, O., & Pine, G. (1994). Intrinsische und extrinsische", "Windrichtung: scales for the study of draughts. Zeitschrift for Winds, 15, 131–139.");
    it("a second work that is only a volume, its page and year, then an entry not printed yet", () => {
        expect(texts([...DATED, "Elm, E., Inv. Weather 20, 14-20 (1968); 22, 238-239 (1969).", "•'W. Oakley, to be published.", LAST]).slice(-3)).to.deep.equal(["Elm, E., 22, 238-239 (1969).", "•'W. Oakley, to be published.", LAST]);
    });
    kept("an entry with its own year, after a name and a year", "Invented Council for Weather (2010).", "Oakville Town Hall (2011). Report on draughts. Oakville.");
    kept("a list whose entries often end on such a word", "Elm, E. (1994). A long talk about weather and other things", "Weather in the old town, and what it means for houses",
        ["Alder, A. (2001). What the rain does to the glass", "Birch, B. (2003). What the snow does to the stone", "Cedar, C. (2005). What the hail does to the tin", "Dogwood, D. (2006). Fog on wool. Oakville: Pine."]);
    kept("a place without a stop, then an office", "Elm, E., 2003: Wind and logic, Oakville", "Statistical Office of Oakville, Series 11, R.4.1.; R.4.2");
});

describe("lib/ref-list -- two whole references stay two", () => {
    const E = "Elm, E. (2005). Wind between houses. Oakville: Pine.";
    const PRESS = ["12.05.2005. Wind between houses. Oakville Post, p. 1.", "13.06.2006. Dew in the old town. Oakville Post, p. 3.", "14.07.2007. Hail on tin. Oakville Post, p. 2."];
    it("press items and letters, each with its day", () => { expect(texts([...DATED, ...PRESS])).to.deep.equal([...DATED, ...PRESS]); });
    kept("a letter with its day, then another", "Letter from Edith Elm to Olaf Oak, 12.05.2005. Oakville Archive.", "13.06.2006, letter from Fred Fir to Olaf Oak. Oakville Archive.");
    kept("an entry that starts on its year, and the day it was read", E, "2006 [cited 2007 May 4]. Dew fact sheet. Oakville.");
    for (const said of ["Invented Rain, to appear", "Unpublished manuscript", "Manuscript in preparation", "Invented Rain, in press", "Invented Rain, submitted for publication", "Available online", "Oakville, forthcoming", "Oakville, im Druck", "Oakville, no prelo", "Oakville, à paraître", "Oakville, en prensa", "Oakville, in corso di stampa"]) {
        kept("one that ends on \"" + said + "\"", "Elm, E. (2005). Wind between houses. " + said, "Dew fact sheet. Oakville: OWM, 2008.");
    }
    kept("given names first, the year after them", "Edith Elm. 2005. Wind between houses and gardens", "Fred Fir and Olaf Oak. 2006. Dew and doors. Invented Rain, 7(1):1–9.");
    kept("a law, then another", "Constitution of the Town of Oakville (1996).", "Fog Act 108 of 1997. Oakville: Government Printer.");
    kept("a film, then another", "Rain on Glass (2003).", "Snow on Stone, directed by Bruno Birch. Oakville Films, 2005.");
    kept("an interview, then another", "Interview with Edith Elm (2003).", "Interview with Olaf Oak, Oakville, 3 May 2004.");
    kept("a name, its year and a colon, the title lost, then an entry", "Garquist, David/Elmwick, Nils (2008):", "Holberg, Olaf; Norelli, Ines (1972): A theory of dew. Oakville: Pine.");
    kept("a quotation not closed, its year after it, then another with its first mark lost", "Elm, Edith. “Wind between Houses. Oakville Review 7 (2005): 1–9.", "The dew in the town: a comparison.” Oakville Review 1, no. 4 (1972): 40–46.");
    kept("... then one whose first mark is read as a closing one", "Elm, Edith. “Wind between Houses. Oakville Review 7 (2005): 1–9.", "Fir, Fred, and Olaf Oak. ”Dew and Doors.” Oakville Review 8, forthcoming.");
    kept("... then one with inches", "Elm, Edith. “Wind between Houses. Oakville Review 7 (2005): 1–9.", "The 12” Umbrella: A History. Oakville: Larch, 2006.");
    kept("an initial at the end, then an author and the editors' mark", "Elm, E. (2005). Wind between houses. In G.", "Fir, F. (Ed.). (2006). Dew and doors. Oakville: Pine.");
    kept("names, a title and a place, then \"et al.\"", "Edith Elm, Rosa Alder, Wind between houses, Oakville", "Fir et al. 2006. Dew and doors. Invented Rain, 8.");
    kept("a preprint's number, then its author", E, "[arXiv:0601.0001] Fir, F. (2006). Dew and doors.");
});
