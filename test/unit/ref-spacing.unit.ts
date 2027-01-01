// Node-tier unit tests for src/lib/ref-spacing.ts: a reference's letter-spaced text closed up
// (lspace, MJT 2026-12-11 06:05, "Can the extracted text be fixed?"). The fixture is the real
// block of entry 18 of Baumeister & Simon 1973 (J. Heat Transfer 95(2) 166-173, an ASME scan),
// as Zotero 11.0-beta.5's structured text holds it: its runs and their text maps (glyph
// positions rounded to 0.01).
import { expect } from "chai";
import { wvRefUnspace } from "../../src/lib/ref-spacing";
import { wvRefListFlagged } from "../../src/lib/ref-list";
import { wvRcHash } from "../../src/lib/ref-choices";

interface Node { type?: string; text?: string; content?: Node[]; anchor?: { textMap?: unknown }; reference?: boolean }

const B18: Node = {"type": "listitem", "content": [{"text": "18 M e r t e , H . , Jr., a n d Clark, J. A., \"Boiling H e a t - T r a n s f e r Data for Liquid Nitrogen a t S t a n d a r d a n d N e a r - Z e r o G r a v i t y , \" in:", "anchor": {"textMap": [[0, 6, 280.3, 201, 505.7, 208, 3.5, [0, 2.5], [9.6, 4], [3, 2], [2, 1.4], [1.6, 1.3], [1.5, 2], [2, 1], [4, 4], [2.6, 1.4], [1.4, 1.3], [3, 3], [1, 2.5], [0.6, 2], [0.6, 1.3], [3.3, 2.3], [2, 2.7], [2, 3], [3.6, 4.6], [0.6, 2], [0.6, 3], [0.7, 2.3], [0.7, 3.5], [0.6, 1], [4.6, 3], [0.7, 1.3], [3.4, 5.7], [0.6, 2], [0.6, 1.4], [3, 3], [0.6, 4.6], [0.6, 3.5], [0.6, 2], [0.5, 2], [0.5, 2], [0.6, 3.4], [0.6, 2.3], [4.6, 3.3], [2.4, 2], [1.7, 2], [2, 1], [1.4, 1.5], [1.5, 3], [2, 1.4], [1.5, 2], [2, 2], [2, 1.7], [1.6, 1.5], [1.5, 2], [1.7, 1.6], [4.6, 5], [-0.3, 3], [0, 1.7], [-0.3, 3]], [0, 6, 271.7, 193, 492.3, 200, 2.3, [0.3, 3.5], [0.3, 1.5], [5.5, 4.3], [0.6, 2], [0.6, 3.4], [0.7, 3.4], [0.7, 2], [0.5, 2.4], [6.3, 5], [0.7, 2], [0.6, 2], [0.6, 2.3], [0.6, 3.5], [0.7, 3.4], [0.7, 3], [1, 2], [6, 2.6], [2, 1.6], [5, 2.4], [2, 1.4], [1.5, 2], [2, 2], [2, 2.5], [2, 2], [2, 1.5], [1.6, 2.3], [7, 2], [2, 3], [2, 2.7], [3.5, 3.4], [2.3, 2], [2, 2], [1.6, 1.5], [1.5, 1.5], [1.5, 3], [2, 2], [1.7, 1.6], [1.4, 2.3], [5, 3.5], [2.4, 1.6], [1.6, 2], [2, 2], [2, 1.4], [1.5, 1.3], [1.4, 2.3], [2, 1], [1.6, 2], [4.3, 2], [0.7, 4], [0.5, 1.4]]]}}, {"text": " "}, {"text": "Advances in Cryogenic Engineering,", "anchor": {"textMap": [[1, 6, 494.6, 193, 506, 200, 5, 3.7, 2.6], [0, 6, 271.7, 185.3, 378.5, 192, 3, 3.5, 3.5, 3, 3, 2, [6.5, 2], 3, [6, 4.4], 2.7, 3, 3.5, 3.5, 3, 3.5, 2, 2, [7.7, 4], 3.7, 3.5, 2, 3.4, 3, 3, 3, 1.7, 3.5, 3.5, 1]]}}, {"text": " "}, {"text": "Vol. 7, P l e n u m , N e w York, N. Y 1962, p p . 546-550.", "anchor": {"textMap": [[0, 6, 389, 185.3, 505.3, 192, 5.7, [0.5, 4], [0.4, 2], [0.6, 1.4], [2.7, 4], [0, 1.5], [3.6, 2.6], [2, 1.4], [1.4, 2], [2, 2], [2, 2.4], [2, 3.6], [2.6, 1], [5.4, 4], [2.7, 2.3], [2, 4], [4, 5], [0.5, 3.5], [0.5, 2.3], [0.6, 3.4], [0.5, 1], [5, 5.7], [0.4, 1.3], [3, 6]], [0, 6, 272.6, 177.3, 336.5, 184, 3.3, [0.3, 3], [0.5, 3.3], [0.3, 3], [0.6, 1], [5, 2.5], [2.3, 2.7], [2.3, 1.3], [3.3, 3.4], [0.7, 3.4], [0.6, 3.5], [0.6, 2.4], [0.6, 3.4], [0.7, 3.4], [0.7, 3.4], [0.7, 1.7]]]}}]};

const textOf = (n: Node): string => typeof n.text === "string" ? n.text : (n.content || []).map(textOf).join("");
const flat = (n: Node) => textOf(n).replace(/\s+/g, " ").trim();

const SPACED18 = "18 M e r t e , H . , Jr., a n d Clark, J. A., \"Boiling H e a t - T r a n s f e r Data for Liquid Nitrogen a t S t a n d a r d a n d N e a r - Z e r o G r a v i t y , \" in: Advances in Cryogenic Engineering, Vol. 7, P l e n u m , N e w York, N. Y 1962, p p . 546-550.";
const FIXED18 = "18 Merte, H., Jr., and Clark, J. A., \"Boiling Heat-Transfer Data for Liquid Nitrogen at Standard and Near-Zero Gravity,\" in: Advances in Cryogenic Engineering, Vol. 7, Plenum, New York, N. Y 1962, pp. 546-550.";

describe("lib/ref-spacing -- a letter-spaced reference closed up (lspace)", () => {
    it("the fixture is the text MJT saw on the card", () => {
        expect(flat(B18)).to.equal(SPACED18);
    });
    it("with the glyph positions: letter gaps closed, word gaps kept (entry 18)", () => {
        expect(wvRefUnspace(SPACED18, [B18])).to.equal(FIXED18);
    });
    it("the reference list hands out the closed text (the card, Crossref and Scholar read it)", () => {
        const doc = { content: [{ type: "heading", content: [{ text: "References" }] }, { type: "list", content: [{ ...B18, reference: true }] }] };
        const es = wvRefListFlagged(doc);
        expect(es.map((e) => e.text)).to.deep.equal([FIXED18]);
    });
    it("without positions: runs closed by case, words that meet without a change of case stay joined", () => {
        expect(wvRefUnspace(SPACED18, null)).to.equal(FIXED18.replace("Standard and", "Standardand"));
    });
    it("without positions: a closing quote keeps the space after it (entry 24, whose map does not match its text)", () => {
        const t = "24 P a d i l l a , A., Jr., \" F i l m Boiling of P o t a s s i u m on a Hori*'-1' P l a t e , \" P h D thesis, U n i v e r s i t y of Michigan, A n n Arbor, Mich., 1965.";
        expect(wvRefUnspace(t, null)).to.equal("24 Padilla, A., Jr., \"Film Boiling of Potassium on a Hori*'-1' Plate,\" Ph D thesis, University of Michigan, Ann Arbor, Mich., 1965.");
    });
    it("a label of the entry's own (not in the blocks) leaves the positions in place", () => {
        expect(wvRefUnspace(SPACED18.replace(/^18/, "[18]"), [B18])).to.equal(FIXED18.replace(/^18/, "[18]"));
    });
    it("plain text is left as it is", () => {
        for (const t of ["12. Smith, J. A., and B. C. Jones, \"A study of drops,\" J. Fluid Mech. 5, 1-5 (1959).",
            "Merte H, Clark JA (1962) Boiling heat transfer data for liquid nitrogen. Adv Cryog Eng 7:546-550",
            "Pages 1 - 5 of x y"]) expect(wvRefUnspace(t, null)).to.equal(t);
    });
    it("single letters spaced as words on their line are no letter spacing", () => {
        // Every gap of the line equal: the run's spaces are the line's word spaces.
        const line = (chars: string[], gaps: number[]) => [0, 6, 0, 0, 100, 8, ...chars.map((_, k) => (k === 0 ? 3 : [gaps[k - 1], 3]))];
        const t = "Fig x y z shows";
        const chars = [..."Figxyzshows"];
        // gaps[k] is the gap before chars[k + 1]: x, y, z and "shows" start words.
        const gaps = chars.slice(1).map((_, k) => ([2, 3, 4, 5].includes(k) ? 4 : 0.5));
        const b: Node = { type: "paragraph", content: [{ text: t, anchor: { textMap: [line(chars, gaps)] } }] };
        expect(wvRefUnspace(t, [b])).to.equal(t);
    });
    // Review of the merge pass (2026-12-11 22:53): three cases the first version got wrong.
    it("a digit never joins a letter: a bare label stays apart, and so does a spaced year", () => {
        // Text-only: the label "9" is a one-character token that started the run ("9Hosier").
        expect(wvRefUnspace("9 H o s i e r , E . R., and Westwater, J. W., 1962.", null)).to.equal("9 Hosier, E. R., and Westwater, J. W., 1962.");
        expect(wvRefUnspace("Smith, J., a n d 1 9 6 2 data", null)).to.equal("Smith, J., and 1962 data");
    });
    it("a line Zotero flagged for a dropped line-end hyphen, and a line of one character, keep the positions", () => {
        // [flag, page, x1, y1, x2, y2, then one item per non-space character: its advance, or [gap before it, advance]].
        const item = (g: number) => [g, 3];
        // "a t S t a n d a r d a n d": letter gaps 2, word gaps 5 (before "S" and the second "and").
        const run = [2, 5, 2, 2, 2, 2, 2, 2, 2, 5, 2, 2];
        // Flag 1: one item more than the text, the hyphen pdf.js dropped at the line's end.
        const flagged = [1, 6, 0, 0, 100, 8, 3, ...run.map(item), item(0.3)];
        const t1 = "a t S t a n d a r d a n d";
        const b1: Node = { type: "paragraph", content: [{ text: t1, anchor: { textMap: [flagged] } }] };
        expect(wvRefUnspace(t1, [b1])).to.equal("at Standard and");
        // A line with no items is one character ("D"); the next line goes on with "ata" and the spaced run.
        const t2 = "Data a t S t a n d a r d a n d";
        const one = [0, 6, 0, 10, 3, 18];
        const rest = [0, 6, 3, 10, 100, 18, 3, item(0.5), item(0.5), item(5), ...run.map(item)];
        const b2: Node = { type: "paragraph", content: [{ text: t2, anchor: { textMap: [one, rest] } }] };
        expect(wvRefUnspace(t2, [b2])).to.equal("Data at Standard and");
    });
    it("with positions, two initials spaced as the line's words keep their space (IOP style, \"Brown E F\")", () => {
        const item = (g: number) => [g, 3];
        // Line 1 letter-spaced at 1.0 (the entry's letter gap); line 2 spaced 1.5 between words, "E F" too.
        const l1 = [0, 6, 0, 10, 100, 18, 3, ...[1, 1, 1, 1, 1].map(item)];
        const l2 = [0, 6, 0, 0, 100, 8, 3, ...[0.3, 0.3, 0.3, 0.3].map(item), item(1.5), item(1.5), item(1.5), ...[0.3, 0.3, 0.3].map(item), item(1.5)];
        const t = "P l e n u m Brown E F 2001 x";
        const b: Node = { type: "paragraph", content: [{ text: t, anchor: { textMap: [l1, l2] } }] };
        expect(wvRefUnspace(t, [b])).to.equal("Plenum Brown E F 2001 x");
    });
    // Merge of refaccent with lspace (2026-12-11): the entry's text holds the repaired
    // characters (sdt-run-text.ts: a dropped line-end hyphen before a digit put back, a
    // TeX accent the PDF names U+FFFD composed), and the glyphs must still line up with it.
    // A real case: Baumeister 1973 entry 9, "N o . 4, A p r . 1962, pp. 553" + "558.".
    describe("a letter-spaced entry with a repaired character keeps its positions", () => {
        /** A map line from `src`: "·" is a letter gap (2), " " a word gap (5), a glyph after
         *  U+FFFD sits on it (gap -3: the accent over its letter), any other gap 0.5; each
         *  glyph 3 wide. `hyphen`: flag 1 and one item more, the hyphen pdf.js dropped. */
        const lineOf = (src: string, hyphen = false) => {
            const items: Array<number | number[]> = [];
            let gap = 0.5, prev = "";
            for (const ch of src) {
                if (ch === " " || ch === "·") {
                    gap = ch === " " ? 5 : 2;
                    continue;
                }
                items.push(items.length ? [prev === "�" ? -3 : gap, 3] : 3);
                gap = 0.5;
                prev = ch;
            }
            if (hyphen) items.push([0.3, 3]);
            return [hyphen ? 1 : 0, 6, 0, 0, 400, 8, ...items];
        };
        /** One entry, one run whose first line ends with a dropped hyphen, in a References list. */
        const entryOf = (l1: string, l2: string, hyphen = true) => {
            // A line break is a space in the text, except after a dropped hyphen.
            const text = (l1 + (hyphen ? "" : " ") + l2).replace(/·/g, " ");
            const li: Node = { type: "listitem", reference: true, content: [{ text, anchor: { textMap: JSON.stringify([lineOf(l1, hyphen), lineOf(l2)]) } }] };
            return { type: "doc", content: [{ type: "heading", content: [{ text: "References" }] }, { type: "list", content: [li] }] };
        };
        // "a t S t a n d a r d a n d": only the positions split "Standard and" (text-only
        // rules give "Standardand"), so these fail when the entry loses its positions.
        it("a line ending in a dropped hyphen: the hyphen comes back and the positions still close the letter gaps", () => {
            const d = entryOf("9 Smith, J., Data a·t S·t·a·n·d·a·r·d a·n·d Low Gravity, 1962, pp. 553", "558.");
            expect(wvRefListFlagged(d).map((e) => e.text)).to.deep.equal(["9 Smith, J., Data at Standard and Low Gravity, 1962, pp. 553-558."]);
        });
        it("a TeX accent after the spaced words: the accent is composed and the positions still close the letter gaps", () => {
            const d = entryOf("9 Smith, J., Data a·t S·t·a·n·d·a·r·d a·n·d Low Gravity, by Qu�er�e, D., 1962,", "pp. 553.", false);
            expect(wvRefListFlagged(d).map((e) => e.text)).to.deep.equal(["9 Smith, J., Data at Standard and Low Gravity, by Quéré, D., 1962, pp. 553."]);
        });
        // MJT's own case (master 23:35): Hosler & Westwater 1962 as entry 9 of Baumeister & Simon
        // 1973 prints it (<tmp>/hosler-check/b1973.txt, lines 1066-1070): letter-spaced, its
        // second line ending "pp. 553-" where pdf.js dropped the hyphen (a flagged line), "558."
        // on the next. A guard: it passed on the code it was written for (dev.11).
        it("MJT's case: \"pp. 553-\" at a flagged line's end, \"558.\" on the next, reads \"pp. 553-558.\"", () => {
            const l1 = "9 Hosier, E·. R., a·n·d W·e·s·t·w·a·t·e·r·, J. W·.·, \"·F·i·l·m Boiling on a";
            const l2 = "H·o·r·i·z·o·n·t·a·l P·l·a·t·e·,·\" ARS Journal, Vol. 32, N·o·. 4, A·p·r·. 1962, pp. 553";
            const l3 = "558.";
            // The dropped hyphen leaves no space in the text: l2 runs straight into l3.
            const text = (l1 + " " + l2 + l3).replace(/·/g, " ");
            const li: Node = { type: "listitem", reference: true, content: [{ text, anchor: { textMap: JSON.stringify([lineOf(l1), lineOf(l2, true), lineOf(l3)]) } }] };
            const d = { type: "doc", content: [{ type: "heading", content: [{ text: "References" }] }, { type: "list", content: [li] }] };
            const [e] = wvRefListFlagged(d).map((x) => x.text);
            // The hyphen back, no space around it, the entry's end whole.
            expect(e).to.match(/, pp\. 553-558\.$/);
            // The letter gaps around it still closed by the positions. The initials "E . R." are
            // not asserted: their real gaps are unknown here (b1973.txt is plain text), and these
            // made-up ones leave the two-character run "E ." apart.
            expect(e).to.include("and Westwater, J. W., \"Film Boiling on a Horizontal Plate,\" ARS Journal, Vol. 32, No. 4, Apr. 1962, pp. 553-558.");
        });
    });
    // jprefs359 (2026-12-27): a scan of a Japanese or Chinese paper. Every name and title is invented.
    describe("Chinese and Japanese characters spaced apart by a scan", () => {
        const same = (what: string, t: string) => it(what, () => { expect(wvRefUnspace(t, null)).to.equal(t); });
        it("signs and numbers glued to a character do not stop it", () => {
            expect(wvRefUnspace("山 田 花 子(1982):国 民 食 事 の 現 状, 昭 和55年 成 績,41", null)).to.equal("山田花子(1982):国民食事の現状, 昭和55年成績,41");
        });
        it("kana, the long mark, the middle dot and the Japanese comma", () => {
            expect(wvRefUnspace("3) 甲 乙 丙(1979):カ レ ー ・ パ ン 、 み そ の 調 査,食 の 会 誌,12,3", null)).to.equal("3) 甲乙丙(1979):カレー・パン、みその調査,食の会誌,12,3");
        });
        it("a kana whose voicing mark is a character of its own, as some scans write it", () => {
            expect(wvRefUnspace("7) 甲 乙, 丙 丁: カ\u3099 ラ ス と ハ\u309a イ フ\u309a, 9, 999 (1961)", null)).to.equal("7) 甲乙, 丙丁: カ\u3099ラスとハ\u309aイフ\u309a, 9, 999 (1961)");
        });
        const reads = (what: string, t: string, want: string) => it(what, () => { expect(wvRefUnspace(t, null)).to.equal(want); });
        reads("a Japanese comma glued to the character before it", "東 山 太 郎、 西 川 次 郎、 米 の 品 質、 食 品 誌", "東山太郎、西川次郎、米の品質、食品誌");
        reads("marks glued on both sides", "東 山 太 郎・西 川 次 郎: カ ラ ー・パ ン の 品 質。 食 品 誌, 3", "東山太郎・西川次郎: カラー・パンの品質。食品誌, 3");
        same("names of one character each, set apart by marks", "林 茂・森 学、 谷 進: 液滴の衝突に関する研究, 19");
        reads("a rare form of a character (a variation selector after it)", "葛\u{e0100} 城 花 子: 米 の 品 質", "葛\u{e0100}城花子: 米の品質");
        reads("a Latin letter standing alone among them keeps its spaces", "ビ タ ミ ン A と D の 定 量, X 線 装 置", "ビタミン A と D の定量, X 線装置");
        reads("full-width signs in a spaced entry: no space touches them", "東 山 太 郎 （ 1980 ） ： 食 品 の 科 学 ， 試 験 書 房 ， 41", "東山太郎（1980）：食品の科学，試験書房，41");
        same("full-width signs in an entry whose characters are not spaced", "東山太郎 （ 1980 ） ： 食品の科学 ， 試験書房 ， 41");
        // An item the user chose for a reference is found again by this hash (lib/ref-choices.ts): spaces are not in it, a label is not
        // either when it reads as one. `was`: the same entry as the code before read it.
        for (const [t, was, want] of [
            ["3 . 東 山 太 郎(1982):食 品 誌, 41", "3.東山太 郎(1982):食 品 誌, 41", "3.東山太郎(1982):食品誌, 41"],
            ["3 ) 東 山 太 郎(1982):食 品 誌, 41", "3)東山太 郎(1982):食 品 誌, 41", "3)東山太郎(1982):食品誌, 41"],
            ["1 2 . 東 山 太 郎(1982):食 品 誌, 41", "12.東山太 郎(1982):食 品 誌, 41", "12.東山太郎(1982):食品誌, 41"],
            ["[12] 東 山 太 郎(1982):食 品 誌, 41", "[12] 東山太 郎(1982):食 品 誌, 41", "[12] 東山太郎(1982):食品誌, 41"],
            ...[["3 . ", "3."], ["1 2 . ", "12."], ["3 ) ", "3)"]].map(([l, r]) => [l + "（ 社 ） 日 本 食 事 会 ： 食 品 の 研 究 （ 1980 ）", r + "（社）日本食事会：食品の研究（ 1980 ）", r + "（社）日本食事会：食品の研究（1980）"]),
            ["[ 3 ] 日 本 食 事 会 ： 食 品 の 研 究", "[3]日本食事会：食品の研究", "[3]日本食事会：食品の研究"],
        ]) it("its label is spaced too: read as before, the user's choice found again: " + t.slice(0, 7), () => {
            expect(wvRefUnspace(t, null)).to.equal(want);
            expect(wvRcHash(wvRefUnspace(t, null))).to.equal(wvRcHash(was));
        });
        reads("inside brackets and beside a full-width semicolon", "( 社 ) 日 本 食 事 会 ： 「 食 品 の 研 究 」 ； 『 食 品 誌 』 【 1980 】 〔 41 〕", "(社)日本食事会：「食品の研究」；『食品誌』【1980】〔41〕");
        reads("a bracket not spaced inside keeps the space before it", "東 山 太 郎: Smith (1980) ら の 方 法 [ 41 ]", "東山太郎: Smith (1980) らの方法[41]");
        same("brackets in an entry whose characters are not spaced", "( 社 ) 日本食事会: 「 食品の研究 」 [ 41 ]");
        it("a Korean entry's spaced label reads as before", () => {
            expect(wvRcHash(wvRefUnspace("3 . 물 및 그 수 의 연구, 1999", null))).to.equal(wvRcHash("3.물및그수의 연구, 1999"));
        });
        it("only the journal is spaced: it is closed, the space before it and the names keep theirs", () => {
            expect(wvRefUnspace("甲乙 丙, 丁戊 己. 液滴撞击壁面的试验[J]. 试 验 学 报, 2019, 41(2): 10-20.", null)).to.equal("甲乙 丙, 丁戊 己. 液滴撞击壁面的试验[J]. 试验学报, 2019, 41(2): 10-20.");
            expect(wvRefUnspace("甲乙丙丁研究 试 验 学 报, 41", null)).to.equal("甲乙丙丁研究 试验学报, 41");
        });
        it("a space beside Latin letters or numbers stays", () => {
            expect(wvRefUnspace("甲 乙 丙: VOF 法 に よ る 液 滴 の 計 算 3 次 元, 1985", null)).to.equal("甲乙丙: VOF 法による液滴の計算 3 次元, 1985");
        });
        same("a family name and a given name of one character each", "林 茂, 森 学: 液滴の衝突に関する研究, 試験学会誌, 19, 837 (1943)");
        same("names set apart by spaces alone", "甲乙・丙丁 戊己・庚辛 山田 一 佐藤 花子 (1999) 液滴の衝突に関する研究");
        same("two fields set apart by a space", "液滴の衝突に関する研究 試験学会誌 19");
        same("Korean words of one letter", "홍길동, 물 및 그 수 의 연구, 1999");
        same("Chinese characters in a Korean reference", "洪吉童, 水 와 火 金 木 의 연구, 1999");
        for (const first of ["山", "𠮷"]) it("with the glyph positions, a much wider space between two names stays (" + first + ")", () => {
            // Letter gaps 3, the space between the two names 9. "𠮷" is two units of the text, and of the map.
            const src = first + " 田 花 子  鈴 木 太 郎(1982):国 民 食 事";
            const items: Array<number | number[]> = [];
            let gap = 0;
            for (const ch of src) {
                if (ch === " ") { gap = gap ? 9 : 3; continue; }
                items.push(items.length ? [gap || 0.2, 8] : 8);
                if (ch.length > 1) items.push([0, 0]);
                gap = 0;
            }
            const t = src.replace(/ +/g, " ");
            const b: Node = { type: "paragraph", content: [{ text: t, anchor: { textMap: [[0, 6, 0, 0, 400, 8, ...items]] } }] };
            expect(wvRefUnspace(t, [b])).to.equal(first + "田花子 鈴木太郎(1982):国民食事");
        });
        it("the reference list hands out the closed text", () => {
            const t = "山 田 花 子(1982):国 民 食 事 の 現 状, 昭 和55年 成 績,41";
            const doc = { content: [{ type: "heading", content: [{ text: "References" }] }, { type: "list", content: [{ type: "listitem", reference: true, content: [{ text: t }] }] }] };
            expect(wvRefListFlagged(doc).map((e) => e.text)).to.deep.equal(["山田花子(1982):国民食事の現状, 昭和55年成績,41"]);
        });
    });
});
