// Node-tier unit tests for the papers of Chinese journals (chpdf140, 2026-12-22): their reference lists in
// both readers (lib/ref-citedby.ts on the full text, lib/ref-list.ts on the structure), another article's list
// on their last page (lib/ref-other-article.ts), a text that cannot be read (lib/text-unreadable.ts) and the
// marks on "图1", "表2", "式(3)" (lib/cite-find.ts). Every text here is invented, in the shape those journals
// print. The Latin counterparts stand beside them: what must NOT change.
import { expect } from "chai";
import { wvCbTextEntries, wvCbChunks } from "../../src/lib/ref-citedby";
import { wvRefList, wvRefListTextUnreadable, wvRefListTextUnreadableSteps } from "../../src/lib/ref-list";
import { wvOaBeforeNote, wvOaFind, wvOaIsNote, wvOaNotes } from "../../src/lib/ref-other-article";
import { wvTextAbsent, wvTextUnreadable } from "../../src/lib/text-unreadable";
import { wvCfDocTargets, wvCfFindTargets, wvCfMatchPage, wvCfPrepare, wvCfStyle } from "../../src/lib/cite-find";
import type { WvCfChar } from "../../src/lib/cite-find";

/** Entry n of an invented list; `lab`: how its label is printed. */
const zh = (n: number, lab: string) => `${lab}甲乙${n}, 丙丁. 液滴撞击第${n}种壁面的试验[J]. 试验学报, ${2000 + n}, ${n}(2): ${10 + n}-${20 + n}.`;
const la = (n: number, lab: string) => `${lab}DOE J${n}, ROE K. Drops on the wall number ${n}[J]. Journal of Tests, ${1990 + n}, ${n}(3): ${30 + n}-${40 + n}.`;
const starts = (t: string) => wvCbTextEntries(t).entries.map((e) => (/^\[\s*\d+\s*\]/.exec(e) || ["-"])[0].replace(/\s/g, ""));
const upTo = (n: number) => Array.from({ length: n }, (_, i) => `[${i + 1}]`);
const BODY = "液滴撞击壁面的研究有很长的历史，本文用试验方法研究液滴的铺展与回缩过程，并与已有的结果比较。\n".repeat(12);

describe("chinese papers -- the full text's list (Cited by)", () => {
    it("labels with spaces inside, \"[ 1 ]\"", () => {
        const t = BODY + "参 考 文 献\n" + [1, 2, 3, 4, 5].map((n) => (n % 2 ? zh(n, `[ ${n} ] `) : la(n, `[ ${n} ] `))).join("\n");
        expect(starts(t)).to.deep.equal(upTo(5));
    });
    it("labels with no space after them, \"[10]GAT...\"", () => {
        const t = BODY + "参考文献\n" + Array.from({ length: 12 }, (_, i) => (i > 8 ? la(i + 1, `[${i + 1}]`) : la(i + 1, `[${i + 1}] `))).join("\n");
        expect(starts(t)).to.deep.equal(upTo(12));
    });
    it("no heading found: the list is known by its first labels", () => {
        const t = BODY + [1, 2, 3, 4].map((n) => la(n, `[ ${n} ]`)).join("\n");
        expect(starts(t)).to.deep.equal(upTo(4));
    });
    it("entries the text ran into one line are cut after an entry's end", () => {
        const t = BODY + "参考文献\n" + [1, 2, 3].map((n) => la(n, `[ ${n} ] `)).join("\n") + " " + [4, 5].map((n) => la(n, `[ ${n} ] `)).join(" ") + "\n" + la(6, "[ 6 ] ");
        expect(starts(t)).to.deep.equal(upTo(6));
    });
    it("no heading: labels that do not start at 1, or print no year, are no list", () => {
        const none = { how: "none", entries: [] };
        expect(wvCbTextEntries(BODY + "[3] 的方法在2001年提出。\n[4] 的方法在2003年提出。\n[5] 的方法在2005年提出。\n")).to.deep.equal(none);
        expect(wvCbTextEntries(BODY + "[ 1 ]铺展阶段的液滴。\n[ 2 ]回缩阶段的液滴。\n[ 3 ]静止阶段的液滴。\n")).to.deep.equal(none);
    });
    it("one entry alone, its label with no space", () => {
        expect(wvCbChunks(zh(7, "[7]"))).to.deep.equal([zh(7, "[7]")]);
    });
    it("a list of the Chinese standard is cut at its labels only; at its names too when a label is lost", () => {
        const book = "[ 3 ] 甲乙, 丙丁. 液滴的力学[M]. Quill, A., trans. Nowhere Press, 2003.";
        expect(starts(BODY + "参考文献\n" + [la(1, "[ 1 ] "), la(2, "[ 2 ] "), book, la(4, "[ 4 ] ")].join("\n"))).to.deep.equal(upTo(4));
        const e = (n: number) => (n === 5 ? "" : `[${n}]`) + `Quill, A.B., Drop number ${n} on a wall[J]. Journal of Tests, ${1980 + n}, ${n}: 1-9.`;
        const es = wvCbTextEntries("References\n" + [1, 2, 3, 4, 5, 6, 7].map(e).join("\n")).entries;
        expect(es.map((x) => (x.match(/Drop number/g) || []).length)).to.deep.equal([1, 1, 1, 1, 1, 1, 1]);
    });
    it("a label stays with its entry after an initial; a very short entry stays apart", () => {
        const e = (n: number) => `[${n}]X. Quill, Y. Orme, Drop number ${n} on a wall, J. Tests ${n}, 5 (200${n}).`;
        expect(starts("References\n" + [1, 2, 3, 4].map(e).join("\n"))).to.deep.equal(upTo(4));
        expect(starts("References\n" + [e(1), "[2]甲乙.水论,2001", e(3), e(4)].join("\n"))).to.deep.equal(upTo(4));
    });
});

describe("chinese papers -- what a Latin list keeps", () => {
    const aps = (n: number, more = "") => `[${n}] A. Author${n} and B. Other, Phys. Rev. Tests ${n}, 0${n}1 (20${10 + n}).${more}`;
    it("a citation at a line's start inside an entry cuts nothing (\"which includes Ref.\\n[4].\")", () => {
        const note = "[3] See Supplemental Material for the drops of 2014, which includes Ref.\n[4].";
        const t = "References\n" + [aps(1), aps(2), note, aps(4), aps(5)].join("\n");
        const es = wvCbTextEntries(t).entries;
        expect(es.length).to.equal(5);
        expect(es[2]).to.match(/includes Ref\. \[4\]\.$/);
    });
    it("a label before a lowercase word is a citation", () => {
        const t = "References\n" + [aps(1), aps(2), "[3] C. Third, Phys. Tests 3, 1 (2013), after\n[4]and\n[5]with the model of 2012.", aps(4), aps(5)].join("\n");
        expect(wvCbTextEntries(t).entries.length).to.equal(5);
    });
    it("labels that miss a number take no entry away (\"[10]\" unreadable)", () => {
        const e = (n: number) => `Smith, A.B., and Jones, C.D., “Drop number ${n} on a wall,” Journal of Tests, ${n}:1-9 (19${80 + n}).`;
        const t = "References\n" + [1, 2, 3, 4, 5, 6, 7].map((n) => (n === 5 ? "" : `[${n}]. `) + e(n)).join("\n");
        const es = wvCbTextEntries(t).entries;
        for (let n = 1; n <= 7; n++) expect(es.filter((x) => x.includes(`Drop number ${n} `)).length, "entry " + n).to.equal(1);
        expect(es.some((x) => (x.match(/Drop number/g) || []).length > 1)).to.equal(false);
    });
    it("a Latin paper's second list (methods) is its own: both kept", () => {
        const second = [1, 2, 3].map((n) => `[${n}] M. Method${n}, J. Methods ${n}, 5 (200${n}).`).join("\n");
        const t = "Some text of the paper.\n".repeat(30) + "\f" + "References\n" + [1, 2, 3, 4].map((n) => aps(n)).join("\n") + "\n\f" + second;
        expect(wvCbTextEntries(t).entries.length).to.equal(7);
    });
});

describe("chinese papers -- another article's list on the last page", () => {
    const own = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => zh(a + i, `[${a + i}] `)).join("\n");
    const other = (k: number) => Array.from({ length: k }, (_, i) => `[${i + 1}] 别人${i + 1}. 另一篇文章的文献${i + 1}[J]. 别的学报, ${1980 + i}, 7: ${i + 1}.`).join("\n");
    const others = (t: string) => wvCbTextEntries(t).entries.filter((e) => e.includes("别人")).length;
    it("full text: the paper's list, its end after the other's, nothing of the other's", () => {
        const t = BODY + "\f参考文献\n" + own(1, 6) + "\n(下转第47页)\n\f" + other(5) + "\n(上接第43页)\n" + own(7, 8);
        expect(others(t)).to.equal(0);
        expect(starts(t)).to.deep.equal(upTo(8));
    });
    it("full text: the paper's last entry alone after the other's", () => {
        const t = BODY + "\f参考文献\n" + own(1, 6) + "\n\f" + other(5) + "\n" + own(7, 7);
        expect(others(t)).to.equal(0);
        expect(starts(t)).to.deep.equal(upTo(7));
    });
    it("full text: not certain (no note, no number says so) -- left out all the same", () => {
        const t = BODY + "\f参考文献\n" + own(1, 6) + "\n\f" + BODY.slice(0, 200) + "\n参考文献\n" + other(4);
        expect(others(t)).to.equal(0);
        expect(starts(t)).to.deep.equal(upTo(6));
    });

    interface Blk { type: string; content: Array<Blk | { text: string }>; anchor?: { pageRects: number[][] }; reference?: boolean }
    const at = (page: number, y: number) => ({ pageRects: [[page, 50, y, 400, y + 10]] });
    const refs = (page: number, ts: string[]): Blk => ({ type: "list", content: ts.map((x, i) => ({ type: "listitem", reference: true, anchor: at(page, 700 - 14 * i), content: [{ text: x }] })) });
    const para = (page: number, text: string): Blk => ({ type: "paragraph", anchor: at(page, 400), content: [{ text }] });
    const head = (text: string): Blk => ({ type: "heading", content: [{ text }] });
    const N = (d: { content: Blk[] }, strict = false) => wvRefList(d, { strict }).entries.map((e) => e.text);
    it("structure: numbers that go on after it: left out of the panel too", () => {
        const d = { content: [para(0, BODY), head("参考文献"), refs(1, own(1, 6).split("\n")), refs(2, other(5).split("\n")), refs(2, own(7, 8).split("\n"))] };
        const got = N(d);
        expect(got.filter((x) => x.includes("别人"))).to.deep.equal([]);
        expect(got.length).to.equal(8);
    });
    it("structure: the numbers after the other's list are the paper's own, up to a longer other list", () => {
        const d = { content: [para(0, BODY), head("参考文献"), refs(1, own(1, 6).split("\n")), refs(2, other(8).split("\n")), refs(2, own(7, 9).split("\n"))] };
        expect(wvRefList(d).entries.map((e) => e.label)).to.deep.equal(upTo(9));
    });
    it("structure: not certain: the panel keeps both, Cited by the paper's only", () => {
        const d = { content: [para(0, BODY), para(1, BODY), head("参考文献"), refs(1, own(1, 6).split("\n")), refs(2, other(4).split("\n"))] };
        expect(N(d).length).to.equal(10);
        expect(N(d, true).filter((x) => x.includes("别人"))).to.deep.equal([]);
        expect(N(d, true).length).to.equal(6);
    });
    it("structure: the body's sentences that Zotero took for references, pages before [1]: left out", () => {
        const body = ["2000年至2022年某地发病率整体呈上升趋势，以2017年为转折点。", "2022年出现下降趋势，与全区一致（见表2和图1）。"];
        const d = { content: [para(0, BODY), refs(1, body), para(2, BODY), refs(3, own(1, 6).split("\n"))] };
        expect(N(d).filter((t) => /趋势/.test(t))).to.deep.equal([]);
        expect(N(d).length).to.equal(6);
    });
    it("structure: an entry whose number was lost, before [1] or with its marks, stays", () => {
        const lost = zh(9, "");
        expect(N({ content: [para(0, BODY), head("参考文献"), refs(1, [lost]), refs(2, own(1, 6).split("\n"))] }).length).to.equal(7);
        const la1 = Array.from({ length: 6 }, (_, k) => la(k + 1, `[${k + 1}] `));
        expect(N({ content: [refs(1, ["The drops spread over the wall in 2017 as seen in Table 2."]), refs(2, la1)] }).length).to.equal(7);
    });
    it("the notes, simplified and traditional", () => {
        expect(wvOaNotes("末尾(下转第47页) 其他 （上接第 43 頁）").map((n) => n.kind)).to.deep.equal(["to", "from"]);
        expect([wvOaIsNote("(下轉第 7 頁)"), wvOaIsNote("见(下转第7页)")]).to.deep.equal([true, false]);
        expect(wvOaBeforeNote("[6] 甲. 文. (下转第47页) 页脚")).to.equal("[6] 甲. 文.");
    });
    it("a third list starting at 1 is a book's: nothing is taken away", () => {
        const L = [1, 2, 3, 1, 2, 3, 1, 2, 3].map((n, i) => ({ n, page: i, at: i }));
        expect(wvOaFind(L, [], { lastPage: 8, han: true, between: () => "" })).to.equal(null);
    });
    it("full text: only the \"goes on from\" note; a blank page at the end; both lists on one page", () => {
        const from = BODY + "\f参考文献\n" + own(1, 6) + "\n\f" + other(5) + "\n(上接第43页)\n" + own(7, 8);
        expect([others(from), starts(from)]).to.deep.equal([0, upTo(8)]);
        const blank = BODY + "\f参考文献\n" + own(1, 6) + "\n\f" + BODY.slice(0, 200) + "\n参考文献\n" + other(4) + "\n\f \n";
        expect([others(blank), starts(blank)]).to.deep.equal([0, upTo(6)]);
        const page = BODY + "\f参考文献\n" + own(1, 6) + "\n" + other(5) + "\n" + own(7, 8);
        expect([others(page), starts(page)]).to.deep.equal([0, upTo(8)]);
    });
});

describe("chinese papers -- numbers printed in the margin, and two languages (chpdf140.2)", () => {
    interface N { type: string; flowClass?: string; reference?: boolean; content: Array<N | { text: string }>; anchor?: { pageRects: number[][] }; previousPart?: number[]; nextPart?: number[] }
    const item = (text: string, page: number, x: number, top: number, more: Partial<N> = {}): N => ({ type: "listitem", anchor: { pageRects: [[page, x, top - 25, x < 65 ? 62 : 289, top]] }, content: [{ text }], ...more });
    const list = (...content: N[]): N => ({ type: "list", content });
    const heading: N = { type: "heading", content: [{ text: "参考文献" }] };
    const first = (n: number) => (n % 2 ? `Doe J, Roe K. Drops on the wall number ${n}. ` : `甲乙, 丙丁. 液滴撞击第${n}种壁面. `);
    const work = (n: number) => `${first(n)}Journal of Tests, ${1990 + n}, ${n}(3): ${30 + n}-${40 + n}`;
    const read = (content: N[]) => wvRefList({ content }).entries.map((e) => [e.label, e.text]);
    const wanted = (k: number) => Array.from({ length: k }, (_, i) => [String(i + 1), `${i + 1} ${work(i + 1)}`]);
    /** As Zotero gives such a page: each number after the entry it stands beside, linked to the entry after it. */
    const margin = (): N[] => {
        const p1 = [
            list(item(work(1) + " 1", 1, 68, 700, { reference: true }), item(work(2), 1, 68, 660)),
            { ...item("2", 1, 58, 660), type: "paragraph", flowClass: "auxiliary" }, { ...item(work(3), 1, 68, 620), type: "paragraph" }, { ...item("3", 1, 58, 620), type: "paragraph" },
            list(item(work(4), 1, 68, 580), item("4", 1, 58, 580), item(first(5) + "Journal of Tests, 5", 1, 68, 540)),
        ];
        const p2: N[] = [item("1995, 5(3): 35-45", 2, 68, 740, { reference: true })];
        for (let n = 6; n <= 12; n++) {
            p2.push(item(work(n), 2, 68, 740 - 40 * (n - 5), { reference: true, ...(n > 6 ? { previousPart: [5, p2.length - 1] } : {}) }));
            p2.push(item(String(n), 2, 58, 740 - 40 * (n - 5), { reference: true, ...(n < 12 ? { nextPart: [5, p2.length + 1] } : {}) }));
        }
        return [heading, ...p1, list(...p2)];
    };
    it("numbers read after the entry they stand beside: each entry its own number, no row with a number alone, no loose end", () => {
        expect(read(margin())).to.deep.equal(wanted(12));
    });
    it("the same with an entry that carries its own number and goes on in the next column", () => {
        const c = margin();
        const L = c[c.length - 1].content as N[];
        const i = L.findIndex((x) => (x.content[0] as { text: string }).text === work(9));
        L.splice(i, 2, item("9 Doe J, Roe K. Drops on the", 2, 58, 580), item("wall number 9. Journal of Tests, 1999, 9(3): 39-49", 2, 300, 740));
        for (const x of L) { delete x.previousPart; delete x.nextPart; }
        expect(read(c)).to.deep.equal(wanted(12));
    });
    it("numbers read before their entry, as usual: nothing changes", () => {
        const L: N[] = [];
        for (let n = 1; n <= 8; n++) L.push(item(String(n), 1, 58, 740 - 40 * n, { reference: true, nextPart: [1, L.length + 1] }), item(`Doe J, Roe K. Drops on the wall number ${n}. Journal of Tests, ${1990 + n}, ${n}(3): ${30 + n}-${40 + n}`, 1, 68, 740 - 40 * n, { reference: true, previousPart: [1, L.length] }));
        const got = read([heading, list(...L)]);
        expect(got.map((e) => e[0])).to.deep.equal(Array.from({ length: 8 }, (_, i) => String(i + 1)));
        expect(got.every((e, i) => e[1]!.includes(`wall number ${i + 1}.`))).to.equal(true);
    });
    const two = (n: number, y = 2000 + n) => [`[${n}] 甲乙${n}, 丙丁. 液滴撞击第${n}种壁面的试验[J]. 试验学报,${2000 + n},${n}(2):${10 + n}‐${20 + n}.`, `JIA Y ${n}, BING D. Drops on the wall number ${n}[J]. J Tests,${y},${n}(2):${10 + n}‐${20 + n}.`];
    const both = (last: string) => {
        const L: N[] = [];
        for (let n = 1; n <= 6; n++) {
            const [zhT, enT] = two(n), at = L.length;
            // Entry 4: Zotero linked no English half to it, nor took it for a reference.
            if (n === 4) L.push(item(zhT, 1, 68, 740 - 80 * n, { reference: true }), item(last, 1, 68, 700 - 80 * n));
            else L.push(item(zhT, 1, 68, 740 - 80 * n, { reference: true, nextPart: [1, at + 1] }), item(enT, 1, 68, 700 - 80 * n, { reference: true, previousPart: [1, at] }));
        }
        return [heading, list(...L)];
    };
    it("the English half of a Chinese entry goes back on it", () => {
        const got = read(both(two(4)[1]));
        expect(got.map((e) => e[0])).to.deep.equal(upTo(6));
        expect(got[3][1]).to.equal(two(4).join(" "));
    });
    it("another work after a Chinese entry, its number lost, stays an entry", () => {
        const other = "DOE J, ROE K, et al. Bubbles near another wall[J]. J Other Tests,2011,31(7):101‐110.";
        const got = read(both(other));
        expect(got.length).to.equal(7);
        expect(got[4][1]).to.equal(other);
    });
    /** A bracketed list of six over two pages; the first entry, then the fifth, broken by a page's end. */
    const zh = (n: number, end = true) => `[${n}] 甲乙, 丙丁. 液滴撞击第${n}种壁面${end ? `[J]. 某某学报, ${2010 + n}(${n}): ${40 + n}-${47 + n}.` : "的实验研究[J]."}`;
    const en = (n: number) => `JIA Y, BING D. Drops on the wall number ${n}[J]. Journal of tests, ${2010 + n}(${n}): ${40 + n}-${47 + n}.`;
    const ref = { reference: true };
    const whole = (n: number, page: number) => item(`${zh(n)} ${en(n)}`, page, 68, 700 - 60 * n, ref);
    it("the first entry's Chinese half at a page's foot, unflagged, its English half on the next page: one entry", () => {
        const foot: N = { ...item(zh(1), 1, 68, 90), type: "paragraph" };
        const got = read([heading, foot, list(item(en(1), 2, 68, 740, ref), ...[2, 3, 4, 5, 6].map((n) => whole(n, 2)))]);
        expect(got.map((e) => e[0])).to.deep.equal([1, 2, 3, 4, 5, 6].map((n) => `[${n}]`));
        expect(got[0][1]).to.equal(`${zh(1)} ${en(1)}`);
    });
    it("the same where the font's hyphen at a line's end came out as 鄄", () => {
        const half = en(1).replace("number", "num鄄 ber");
        const foot: N = { ...item(zh(1), 1, 68, 90), type: "paragraph" };
        const got = read([heading, foot, list(item(half, 2, 68, 740, ref), ...[2, 3, 4, 5, 6].map((n) => whole(n, 2)))]);
        expect(got.map((e) => e[0])).to.deep.equal([1, 2, 3, 4, 5, 6].map((n) => `[${n}]`));
    });
    const broken = (rest: N[]) => {
        const foot: N = { ...item(zh(5, false), 1, 68, 60), type: "paragraph", flowClass: "excluded" };
        const running: N = { ...item("甲乙 某文的眉题", 2, 68, 770), type: "heading" };
        const folio: N = { ...item("43", 1, 280, 30), type: "paragraph", flowClass: "excluded" };
        return read([heading, list(...[1, 2, 3, 4].map((n) => whole(n, 1))), foot, running, folio, list(...rest), list(whole(6, 2), whole(7, 2))]);
    };
    const journal = "某某学报, 2015(5): 45-52.";
    it("an entry begun at a page's foot, its journal and its English half on the next page: one entry", () => {
        const got = broken([item(journal, 2, 68, 740), item(en(5), 2, 68, 720)]);
        expect(got.map((e) => e[0])).to.deep.equal([1, 2, 3, 4, 5, 6, 7].map((n) => `[${n}]`));
        expect(got[4][1]).to.equal(`${zh(5, false)} ${journal} ${en(5)}`);
    });
    it("a numbered line at a page's foot with no reference after it stays out of the list", () => {
        const got = broken([item("本文的另一段文字", 2, 68, 740)]);
        expect(got.map((e) => e[0])).to.not.include("[5]");
    });
});

describe("chinese papers -- a scan with no text at all", () => {
    it("the full text: spaces and page breaks alone; an empty file says nothing", () => {
        expect([" \n\f\n \n", "\f\f", "", "7", "图"].map(wvTextAbsent)).to.deep.equal([true, true, false, false, false]);
    });
    it("the structure: pages read, nothing in them", () => {
        const pages = { pages: [{}, {}] };
        const image = { type: "image", content: [] };
        const word = { type: "paragraph", content: [{ text: "甲" }] };
        expect([{ catalog: pages, content: [] }, { catalog: pages, content: [image] }, { catalog: pages, content: [image, word] }, { catalog: { pages: [] }, content: [] }, { content: [] }].map((d) => wvRefListTextUnreadable(d)))
            .to.deep.equal([true, true, false, false, false]);
    });
});

describe("chinese papers -- a text that cannot be read", () => {
    const signs = "!\"#$%&'()*+,-./0123 :;<=>?@ ()*+ '&%$ 45+,-6 #\"!( ".repeat(60);
    it("signs in place of words: unreadable, also after a readable abstract", () => {
        expect(wvTextUnreadable(signs)).to.equal(true);
        expect(wvTextUnreadable("The drop spreads on the wall and recoils. ".repeat(20) + signs)).to.equal(true);
    });
    const fine: Array<[string, string]> = [
        ["Chinese", BODY], ["English", "The drop spreads on the wall and recoils. ".repeat(60)],
        ["Russian", "Капля растекается по стенке и отскакивает. ".repeat(60)],
        ["letter-spaced", "t h e d r o p s p r e a d s o n t h e w a l l ".repeat(60)],
        ["run together", "thedropspreadsonthewallandrecoilsthen.".repeat(60)],
        ["a table of numbers with its words", "Drop size 1.25 2.50 (3.75) speed 4.00 5.10; ".repeat(60)],
        ["a short text", signs.slice(0, 400)],
        ["a table of numbers with its Chinese words", "液滴 (1) = 2.5, (3) = 4.5; ".repeat(60)],
        ["a table of numbers and signs with its Latin words", "Drop (1) = 2.5, (3) = 4.5; ".repeat(60)],
    ];
    for (const [name, t] of fine) it("readable, or nothing to say: " + name, () => expect(wvTextUnreadable(t)).to.equal(false));
    it("the structure's text is judged the same", () => {
        const doc = (t: string) => ({ content: [{ type: "paragraph", content: [{ text: t }] }] });
        expect([wvRefListTextUnreadable(doc(signs)), wvRefListTextUnreadable(doc(BODY)), wvRefListTextUnreadable(null)]).to.deep.equal([true, false, false]);
    });
    // Up to 123 ms in one piece for a long PDF without a list, as it opened (opening374, 2026-12-31).
    it("a long document is judged with many places to stop, and the same", () => {
        const words = "The drop spreads on the wall and recoils. ", block = (t: string) => ({ type: "paragraph", content: [{ text: t }] });
        for (const [t, is] of [[words, false], [signs, true]] as Array<[string, boolean]>) {
            const s = { content: Array.from({ length: 900 }, () => block(t.repeat(Math.ceil(400 / t.length)))) }, g = wvRefListTextUnreadableSteps(s);
            let stops = 0, r = g.next();
            for (; !r.done; r = g.next()) stops++;
            expect([r.value, wvRefListTextUnreadable(s)]).to.deep.equal([is, is]);
            expect(stops).to.be.above(18);
        }
    });
    it("letters lost among the signs are no words: unreadable", () => {
        expect(wvTextUnreadable("a'()*+,-.b /012()3'4c5 d67+89(k ".repeat(60))).to.equal(true);
    });
});

describe("chinese papers -- figures, tables and equations", () => {
    /** A page's characters, one line per string, as cite-find.unit.ts lays them out. */
    const page = (lines: string[]): WvCfChar[] => lines.flatMap((line, k) => {
        const out: WvCfChar[] = [];
        let x = 50;
        for (const c of line) {
            if (c === " " || c === "\t") { if (out.length) out[out.length - 1].spaceAfter = true; x += c === "\t" ? 80 : 3; continue; }
            out.push({ c, rect: [x, 760 - 14 * k, x + 8, 770 - 14 * k], fontName: "ABCDEF+Song", fontSize: 10, spaceAfter: false, lineBreakAfter: false } as WvCfChar);
            x += 8;
        }
        out[out.length - 1].lineBreakAfter = true;
        out[out.length - 1].spaceAfter = false;
        return out;
    });
    const caps = page(["图1 试验装置", "Fig.1 Experimental set-up", "图2 液滴的铺展", "流体的物性列于下表。", "表1 流体的物性", "Table 1 Properties of the fluids", "p = q + r\t(1)", "u = v\t（2）"]);
    const T = wvCfFindTargets([{ pageIndex: 3, chars: caps }]);
    const doc = wvCfPrepare([], wvCfStyle([]));
    const marks = (lines: string[], targets = T) => wvCfMatchPage({ pageIndex: 1, chars: page(lines) }, doc, [], targets).refs.map((r) => [r.kind, r.text, r.number, r.target ? r.target.pageIndex : null]);
    it("the captions, one target where the Chinese and the English one stand together", () => {
        for (const [m, key] of [[T.figure, "1"], [T.figure, "2"], [T.table, "1"], [T.equation, "1"], [T.equation, "2"]] as const) expect(m.get(key), key).to.deep.include({ pageIndex: 3 });
    });
    it("\"如图1所示\", \"图 2(a)\", \"表1\", \"式(1)\", \"公式（2）\"", () => {
        expect(marks(["装置如图1所示，结果见图 2(a)和表1。", "由式(1)和公式（2）可得压力。"])).to.deep.equal([
            ["figure", "图1", "1", 3], ["figure", "图 2(a)", "2", 3], ["table", "表1", "1", 3], ["equation", "式(1)", "1", 3], ["equation", "公式（2）", "2", 3],
        ]);
    });
    it("a series: \"图1、2\", \"图1和图2\"", () => {
        expect(marks(["铺展过程见图1、2，另见图1和图2。"]).map((r) => r[2])).to.deep.equal(["1", "2", "1", "2"]);
    });
    it("traditional forms and Japanese's: \"如圖1所示\", \"図2\"", () => {
        expect(marks(["裝置如圖1所示，另見図2。"]).map((r) => [r[0], r[2]])).to.deep.equal([["figure", "1"], ["figure", "2"]]);
        const tr = wvCfFindTargets([{ pageIndex: 5, chars: page(["圖1 試驗裝置"]) }]);
        expect(tr.figure.get("1")).to.deep.include({ pageIndex: 5 });
    });
    it("other words that end in 图, 表 or 式, counts and measures: no mark", () => {
        expect(marks(["本文发表1篇，代表2种情况，地图1张，方式(1)最好。", "图1种类很多，表2个，图 1%。"])).to.deep.equal([]);
    });
    it("a caption is no reference; a line starting \"图1所示\" is no caption", () => {
        expect(marks(["图1 试验装置"])).to.deep.equal([]);
        const t = wvCfFindTargets([{ pageIndex: 2, chars: page(["试验的装置和测量的方法如", "图1所示。"]) }]);
        expect(t.figure.size).to.equal(0);
    });
    it("a paragraph that starts with its table's name is no caption: \"表1报告了...\" links, and the caption stays the target", () => {
        for (const l of ["表1报告了三种流体的物性。", "表1汇总了三种流体的物性。", "表 1 報告了三種流體的物性。"]) {
            expect(marks([l]).map((r) => [r[0], r[2], r[3]]), l).to.deep.equal([["table", "1", 3]]);
            expect(wvCfFindTargets([{ pageIndex: 2, chars: page([l]) }]).table.size, l).to.equal(0);
        }
        expect(marks(["表1 报告期内的物性"])).to.deep.equal([]);
    });
    it("the structure's captions too", () => {
        const s = { content: [{ type: "caption", anchor: { pageRects: [[4, 50, 100, 300, 110]] }, content: [{ text: "图3 液滴的回缩" }] }] };
        expect(wvCfDocTargets(s).map((f) => [f.kind, f.key, f.pos.pageIndex])).to.deep.equal([["figure", "3", 4]]);
    });
    it("a figure named inside a line, a title's word after it; the structure's two captions of one figure", () => {
        expect(marks(["由图1 试验数据得到压力。"])).to.deep.equal([["figure", "图1", "1", 3]]);
        const t = wvCfFindTargets([], { captions: [{ text: "图1 试验装置", pageIndex: 3, rects: [[50, 100, 300, 110]] }, { text: "Fig.1 Experimental set-up", pageIndex: 3, rects: [[50, 86, 300, 96]] }] });
        expect(t.figure.get("1")).to.deep.include({ pageIndex: 3 });
    });
});
