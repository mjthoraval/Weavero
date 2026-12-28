// Node-tier unit tests for hanrev141 cut 2 (2026-12-23), papers and names in Chinese characters: which lines are the
// captions of a figure or a table (lib/cite-find.ts), where a Chinese sentence ends (lib/ref-cites.ts), a paper's own
// list printed twice, in Chinese and in English (lib/ref-other-article.ts), and the order of the names
// (lib/people-list.ts). Every text and name here is invented.
import { expect } from "chai";
import { wvCfDocTargets, wvCfFindTargets } from "../../src/lib/cite-find";
import type { WvCfChar } from "../../src/lib/cite-find";
import { wvRefCiteSentence } from "../../src/lib/ref-cites";
import { wvCbTextEntries } from "../../src/lib/ref-citedby";
import { wvRefList } from "../../src/lib/ref-list";
import { wvPpLinkQueue, wvPpListSort, wvPpTableSort } from "../../src/lib/people-list";
import { wvPpNewRecord } from "../../src/lib/people-record";

/** A page's characters, one line per string (as chinese-papers.unit.ts lays them out). */
const page = (lines: string[]): WvCfChar[] => lines.flatMap((line, k) => {
    const out: WvCfChar[] = [];
    let x = 50;
    for (const c of line) {
        if (c === " ") { if (out.length) out[out.length - 1].spaceAfter = true; x += 3; continue; }
        out.push({ c, rect: [x, 760 - 14 * k, x + 8, 770 - 14 * k], fontName: "ABCDEF+Song", fontSize: 10, spaceAfter: false, lineBreakAfter: false } as WvCfChar);
        x += 8;
    }
    out[out.length - 1].lineBreakAfter = true;
    out[out.length - 1].spaceAfter = false;
    return out;
});

describe("a caption or a sentence: what follows \"图1\" or \"表2\" at a line's start", () => {
    // Told by the page's text, and by a caption block of the structure.
    const isCaption = (line: string): [boolean, boolean] => {
        const t = wvCfFindTargets([{ pageIndex: 2, chars: page([line]) }]);
        const s = { content: [{ type: "caption", anchor: { pageRects: [[2, 50, 100, 300, 110]] }, content: [{ text: line }] }] };
        return [t.figure.size + t.table.size === 1, wvCfDocTargets(s).length === 1];
    };
    const CAPTIONS = [
        "图1 中国各省分布", "图1中国各省分布", "图 1 中国各省分布", "圖1 中國各省分布", "图2 中子通量的变化", "图2 中心线上的速度", "图3 中期试验的结果", "图3 中等雷诺数下的流动",
        "图4 中小型装置", "图4 中间层的厚度", "图5 中部地区的样点", "表5 中药的成分", "图5 中央处理器的结构", "图6 中尺度涡的分布",
        "图3 可变形的液滴", "圖3 可調諧光源", "图3 可压缩流动", "图3可压缩流动", "图 3 可压缩流动", "圖3 可壓縮流動", "表3 可靠性检验", "图3 可视化结果", "图3 可再生能源的比例", "图3 可见光谱", "图3 可行性分析", "图3 可能的机理",
        "表2 年平均降水量", "表 2 年平均降水量", "表2 年均气温", "表2 年龄分布", "表2 年度产量", "图4 月变化", "图4 月平均气温", "图4 月降水量", "图4 人口密度", "表4 人体尺寸", "图4 人工神经网络", "表4 名义应力",
        "图4 次声波的频谱", "图4 次生灾害", "图4 种群的数量", "图4 种子的萌发率", "图4 个体差异", "图4 倍频信号", "表4 篇章结构",
        "图5 即时通信的结构", "图5 和田地区的样点", "表1 描述性统计", "表1 描述统计", "图5 显示器的结构", "表1 说明变量", "表1 及格率", "图5 为期三年的试验",
        // As before.
        "图1 试验装置", "图1试验装置", "图1. 试验装置", "图1：试验装置", "表1", "图2-1 流场", "图1.3 实测曲线", "圖 3.3《正四面體》", "图 10 中心射流速度矢量图", "表1 报告期内的物性",
    ];
    for (const l of CAPTIONS) it("a caption: " + l, () => expect(isCaption(l), l).to.deep.equal([true, true]));
    const SENTENCES = [
        "表 2 中的数据表明，温度升高。", "表 2 中，温度升高。", "表2中给出了结果。", "表 2 中", "图 1 中红线为计算结果，", "图1中可以看出，", "图 1 中各点的速度", "图1中温度的变化", "图1中压力随时间升高", "图1中速度最大处",
        "图1中等温线密集处", "图 1 中曲线的斜率", "图1中部分曲线重合", "图1中空气的流速", "图1中间隙的大小", "图1中文字说明", "图1中断面的位置", "图1中心率的变化", "图1中东部的样点", "图1中日均气温", "图1中性能的比较",
        "图1可见，", "图 1 可见，液滴铺展。", "图1可以看出，", "图 1 可以看出，", "图1可知，", "图1可看出", "图1可得到", "图1可能是由于", "图1可观测到", "图1可发现", "图1可调整", "图1可变为",
        "图1为试验装置示意图。", "图 1 为试验装置。", "图1是试验装置。", "图1和图2给出了结果。", "图1与图2比较，", "图1及图2", "图1、2所示", "图1至图3", "图1则说明了", "图1即为结果。", "图1即可", "图1的结果表明，",
        "图1所示。", "图1 所示。", "表1所列", "图1给出三种流体", "图1显示，液滴铺展。", "图 1 显示了结果", "图1表明，", "图1反映出", "图1说明，", "图1描述的是", "图1描述了", "表1列出三种流体", "图1展示的结果",
        "图1，液滴铺展", "图1）。", "表1报告了三种流体的物性。", "表1 汇总了三种流体的物性。",
        // A chapter's number is read whole: "图1.3为" had passed for the caption of figure 1.
        "图1.3为实测曲线，", "图5.8(a)和(b)为表面形貌，", "圖 2.4 所示。", "表 3.1 是整理的數據，", "图1.7所示为示意图。",
        "图1种类很多，", "表2个", "表 2 年后，", "图 3 种情况", "表 3 个月内",
    ];
    for (const l of SENTENCES) it("a sentence: " + l, () => expect(isCaption(l), l).to.deep.equal([false, false]));
});

describe("where a Chinese sentence ends, around a citation", () => {
    const cut = (text: string, cite: string) => {
        const a = text.indexOf(cite);
        const s = wvRefCiteSentence(text, a, a + cite.length);
        return s.pre + "**" + cite + "**" + s.post;
    };
    it("。 ！ ？ end a sentence, with no space after them", () => {
        expect(cut("液滴在壁面上铺展。奎艾达等[3]测量了厚度，结果相符。随后液滴回缩。", "[3]")).to.equal("奎艾达等**[3]**测量了厚度，结果相符。");
        expect(cut("为什么？奎艾达[3]给出了答案！随后液滴回缩。", "[3]")).to.equal("奎艾达**[3]**给出了答案！");
    });
    it("a closing quotation mark or bracket after the stop goes with its sentence", () => {
        expect(cut("他说：“液滴铺展。”奎艾达[3]称之为“铺展。”随后回缩。", "[3]")).to.equal("奎艾达**[3]**称之为“铺展。”");
        expect(cut("（见附录。）奎艾达[3]测量了厚度。", "[3]")).to.equal("奎艾达**[3]**测量了厚度。");
    });
    it("a plain full stop, \".\" or \"．\", between Chinese words ends it too", () => {
        expect(cut("液滴在壁面上铺展.奎艾达等[3]测量了厚度.随后液滴回缩.", "[3]")).to.equal("奎艾达等**[3]**测量了厚度.");
        expect(cut("液滴在壁面上铺展．奎艾达等[3]测量了厚度．随后液滴回缩．", "[3]")).to.equal("奎艾达等**[3]**测量了厚度．");
        expect(cut("厚度见文献[2].奎艾达等[3]测得0.35.随后液滴回缩.", "[3]")).to.equal("奎艾达等**[3]**测得0.35.");
        expect(cut("液滴铺展.Quill等[3]测量了厚度.", "[3]")).to.equal("Quill等**[3]**测量了厚度.");
    });
    it("not a number's point, a list's number, an abbreviation, nor dots that go on", () => {
        expect(cut("厚度为0.35 mm，Quill et al.的结果[3]见Fig.图2，与文献相符。", "[3]")).to.equal("厚度为0.35 mm，Quill et al.的结果**[3]**见Fig.图2，与文献相符。");
        expect(cut("2.试验装置与文献[3]相同，等等...与此不同。", "[3]")).to.equal("2.试验装置与文献**[3]**相同，等等...与此不同。");
        expect(cut("第 2.1.节的装置[3]相同。", "[3]")).to.equal("第 2.1.节的装置**[3]**相同。");
    });
    it("a number printed after its full stop ends that sentence", () => {
        expect(cut("液滴铺展。厚度随时间减小。[3]随后液滴回缩。", "[3]")).to.equal("厚度随时间减小。**[3]**");
        expect(cut("液滴铺展。厚度随时间减小。3随后液滴回缩。", "3")).to.equal("厚度随时间减小。**3**");
        const t = "液滴铺展。厚度随时间减小。[3]随后液滴回缩。";
        expect(wvRefCiteSentence(t, t.indexOf("3"), t.indexOf("3") + 1)).to.deep.equal({ pre: "厚度随时间减小。[", post: "]" });
    });
    it("English as before", () => {
        expect(cut("Drops spread. Quill et al. [3] measured 0.35 mm. Then they recoil.", "[3]")).to.equal("Quill et al. **[3]** measured 0.35 mm.");
        expect(cut("The end of the films.12 The crown is thin.", "12")).to.equal("The end of the films.**12**");
        expect(cut("See www.example.org for [3] v1.2.b here. Then.", "[3]")).to.equal("See www.example.org for **[3]** v1.2.b here.");
    });
    it("the less common ends: a quote at the text's end, a number, a letter or a Latin word before the stop", () => {
        expect(cut("奎艾达[3]称之为“铺展．”", "[3]")).to.equal("奎艾达**[3]**称之为“铺展．”");
        expect(cut("厚度为 0.35。奎艾达[3]测量了厚度。", "[3]")).to.equal("奎艾达**[3]**测量了厚度。");
        expect(cut("哪种液滴是A?奎艾达[3]给出了答案。", "[3]")).to.equal("奎艾达**[3]**给出了答案。");
        expect(cut("这种液滴是A!奎艾达[3]给出了答案。", "[3]")).to.equal("奎艾达**[3]**给出了答案。");
        expect(cut("液滴铺展于PDMS.奎艾达[3]测量了厚度。", "[3]")).to.equal("奎艾达**[3]**测量了厚度。");
    });
    it("right after a stop: a name starts its sentence, \"[3]提出\" too; a number after a plain stop ends the one before", () => {
        expect(cut("液滴铺展。Quill (2001)测量了厚度。", "Quill (2001)")).to.equal("**Quill (2001)**测量了厚度。");
        expect(cut("液滴铺展。[3]提出了模型。", "[3]")).to.equal("**[3]**提出了模型。");
        expect(cut("液滴铺展.厚度随时间减小.[3]随后液滴回缩.", "[3]")).to.equal("厚度随时间减小.**[3]**");
    });
});

describe("a Chinese paper that prints its own list twice, in Chinese and then in English", () => {
    const BODY = "液滴撞击壁面的研究有很长的历史，本文用试验方法研究液滴的铺展与回缩过程，并与已有的结果比较。\n".repeat(12);
    const zh = (n: number) => `[${n}] 奎艾${n}, 满林. 液滴撞击第${n}种壁面的试验[J]. 试验学报, ${2000 + n}, ${10 + n}(2): ${110 + 7 * n}-${120 + 7 * n}.`;
    const en = (n: number) => `[${n}] QUI A${n}, MAN L. Drops on the wall number ${n}[J]. Journal of Tests, ${2000 + n}, ${10 + n}(2): ${110 + 7 * n}-${120 + 7 * n}. (in Chinese)`;
    const off = (n: number) => `[${n}] BEE Z${n}. Another article's work ${n}[J]. Other Journal, ${1980 + n}, ${40 + n}(1): ${n}-${n + 9}.`;
    const list = (f: (n: number) => string, k: number) => Array.from({ length: k }, (_, i) => f(i + 1)).join("\n");
    const text = (second: string) => wvCbTextEntries(BODY + "\f参考文献\n" + list(zh, 6) + "\n\fReferences\n" + second).entries;
    it("full text: both are the paper's", () => {
        const es = text(list(en, 6));
        expect(es.filter((e) => /Drops on the wall/.test(e)).length).to.equal(6);
        expect(es.filter((e) => /液滴撞击第/.test(e)).length).to.equal(6);
        expect(es.filter((e) => /References|参考文献/.test(e))).to.deep.equal([]);
    });
    it("full text: one entry of the second list misprinted, or without its year: still the paper's", () => {
        const es = text([1, 2, 3, 4, 5, 6].map((n) => (n === 2 ? en(n).replace("2002", "2003") : en(n))).join("\n"));
        expect(es.filter((e) => /Drops on the wall/.test(e)).length).to.equal(6);
    });
    it("full text: another article's list is left out, also with some of the same years", () => {
        expect(text(list(off, 6)).filter((e) => /Another article/.test(e))).to.deep.equal([]);
        const sameYears = (n: number) => off(n).replace(String(1980 + n), String(2000 + n));
        expect(text(list(sameYears, 6)).filter((e) => /Another article/.test(e))).to.deep.equal([]);
        // Two lists that share two works by chance.
        const mixed = [1, 2, 3, 4, 5, 6].map((n) => (n < 3 ? en(n) : off(n))).join("\n");
        expect(text(mixed).filter((e) => /Another article/.test(e))).to.deep.equal([]);
    });
    interface Blk { type: string; content: Array<Blk | { text: string }>; anchor?: { pageRects: number[][] }; reference?: boolean }
    const at = (pg: number, y: number) => ({ pageRects: [[pg, 50, y, 400, y + 10]] });
    const refs = (pg: number, ts: string[]): Blk => ({ type: "list", content: ts.map((x, i) => ({ type: "listitem", reference: true, anchor: at(pg, 700 - 14 * i), content: [{ text: x }] })) });
    const para = (pg: number, t: string): Blk => ({ type: "paragraph", anchor: at(pg, 400), content: [{ text: t }] });
    const head = (t: string): Blk => ({ type: "heading", content: [{ text: t }] });
    it("structure, as Cited by reads it (strict): both are the paper's; another article's is not", () => {
        const doc = (second: string) => ({ content: [para(0, BODY), para(1, BODY), head("参考文献"), refs(1, list(zh, 6).split("\n")), head("References"), refs(2, second.split("\n"))] });
        expect(wvRefList(doc(list(en, 6)), { strict: true }).entries.length).to.equal(12);
        expect(wvRefList(doc(list(off, 6)), { strict: true }).entries.length).to.equal(6);
    });
    it("full text: the two headings together before the two lists: both are the paper's", () => {
        const es = wvCbTextEntries(BODY + "\f参考文献\nReferences\n" + list(zh, 6) + "\n\f" + list(en, 6)).entries;
        expect([es.filter((e) => /液滴撞击第/.test(e)).length, es.filter((e) => /Drops on the wall/.test(e)).length]).to.deep.equal([6, 6]);
    });
});

describe("names in characters are sorted by the language's order", () => {
    const rec = (last: string, first: string) => wvPpNewRecord(last + first, last, first, new Date("2026-12-23T00:00:00Z"));
    // By pinyin: Kui, Man, Ou, Xia. By code: 夏 U+590F, 奎 U+594E, 欧 U+6B27, 满 U+6EE1.
    const all = [rec("夏", "侯艾"), rec("满", "艾"), rec("欧阳", "满"), rec("奎", "满"), rec("奎", "艾达"), rec("奎林艾", "")];
    const pinyin = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
    const cmp = (a: string, b: string) => pinyin.compare(a, b);
    const names = (rs: Array<{ last: string; first: string }>) => rs.map((r) => r.last + r.first);
    const WANT = ["奎艾达", "奎林艾", "奎满", "满艾", "欧阳满", "夏侯艾"];
    it("the table, both ways; the list; the suggested links", () => {
        expect(names(wvPpTableSort(all, new Map(), "name", "asc", null, undefined, null, null, cmp))).to.deep.equal(WANT);
        expect(names(wvPpTableSort(all, new Map(), "name", "desc", null, undefined, null, null, cmp))).to.deep.equal(WANT.slice().reverse());
        expect(names(wvPpListSort(all, new Map(), "last", null, cmp))).to.deep.equal(WANT);
        const asked = all.map((r) => ({ ...r, lines: [{ fact: "link.advisor", value: "Quillfeather, Ada", source: "wikidata" as const, status: "suggested" as const }] }));
        expect(names(wvPpLinkQueue(asked, cmp).map((x) => x.rec))).to.deep.equal(WANT);
    });
    it("institutions too, and an unknown one last", () => {
        const infos = new Map(all.map((r, i) => [r.id, { institution: ["夏大学", "满大学", "", "奎大学", "欧大学", "Ada University"][i] }])) as never;
        expect(names(wvPpTableSort(all, infos, "institution", "asc", null, undefined, null, null, cmp))).to.deep.equal(["奎满", "满艾", "奎艾达", "夏侯艾", "奎林艾", "欧阳满"]);
    });
    it("Latin names as before, accents and case aside", () => {
        const l = [rec("Quill", "Bo"), rec("Émile", "Ada"), rec("Ember", "Zo"), rec("quill", "Ada"), rec("Quill Feather", "Ada")];
        expect(names(wvPpTableSort(l, new Map(), "name", "asc", null, undefined, null, null, new Intl.Collator("en-US", { numeric: true, sensitivity: "base" }).compare))).to.deep.equal(names(wvPpTableSort(l, new Map(), "name", "asc", null)));
    });
});
