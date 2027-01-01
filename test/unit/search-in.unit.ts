// Search In (chpdf140, cut 2): the Chinese sites a Chinese work or person can be searched on, and
// the addresses a click opens. Every title and name here is invented.
import { expect } from "chai";
import { wvSearchInTitle, wvSearchInWork, wvSearchInPerson, wvSearchInPersonName } from "../../src/lib/search-in";

const at = (sites: Array<{ key: string; url: string }>) => sites.map((s) => [s.key, s.url]);

describe("search in -- a Chinese reference's title", () => {
    const cases: Array<[string, string, string]> = [
        ["between the authors and the type mark", "[12] 甲乙, 丙丁. 液滴撞击壁面的试验[J]. 试验学报, 2019, 41(2): 10-20.", "液滴撞击壁面的试验"],
        ["the Chinese half of an entry in two languages", "[3] 甲乙, 丙丁, 等. 液滴的铺展[J]. 试验学报, 2015(5): 45-52. JIA Y, BING D. Spreading of drops[J]. Journal of tests, 2015(5): 45-52.", "液滴的铺展"],
        ["a line's end inside a word, a full-width full stop", "7 甲乙，丙丁．液滴撞击 壁面的 试验［J］．试验学报，2019，41（2）：10-20．", "液滴撞击壁面的试验"],
        ["no type mark: up to the journal", "甲乙, 丙丁. 液滴撞击壁面的试验. 试验学报, 2019, 41(2): 10-20", "液滴撞击壁面的试验"],
        ["a number and Latin words in it", "[1] 甲乙. 基于 VOF 方法的 3.5 mm 液滴模拟[D]. 某大学, 2020.", "基于 VOF 方法的 3.5 mm 液滴模拟"],
        ["a book", "[9] 甲乙. 流体力学[M]. 北京: 某出版社, 2001.", "流体力学"],
        ["a long dash the font gives as 要要", "[1] 甲乙. 液滴撞击的试验要要 要以水滴为例[J]. 试验学报, 2011(5): 60-64.", "液滴撞击的试验——以水滴为例"],
    ];
    for (const [what, entry, title] of cases) it(what, () => { expect(wvSearchInTitle(entry)).to.equal(title); });
    const none: Array<[string, string]> = [
        ["an English reference", "[13] Doe J, Roe K. Drops on a wall. J. Tests 12, 34 (2019)."],
        ["an English reference whose hyphen came out as 鄄", "[17] DOE J. Ap鄄 plying a method to infor鄄 mation and com鄄 munication[J]. J Tests, 2017, 27(5): 1-2."],
        ["an English title in a Chinese journal", "[4] Doe J. Drops on a wall[J]. 试验学报, 2019, 41(2): 10-20."],
        ["a Japanese reference", "3) 甲乙: 液滴の衝突に関する研究, 試験学会誌, 19, 837 (1943)"],
        ["nothing", ""],
    ];
    for (const [what, entry] of none) it("none: " + what, () => { expect(wvSearchInTitle(entry)).to.equal(""); expect(wvSearchInWork(wvSearchInTitle(entry))).to.deep.equal([]); });
    it("a Japanese journal after a title in Chinese characters: none", () => {
        expect(wvSearchInTitle("甲乙, 丙丁. 液滴衝突実験. しけん学報, 2019, 38(2): 10-20.")).to.equal("");
    });
    it("no authors before the title: the title all the same", () => {
        expect(wvSearchInTitle("液滴撞击壁面的试验[J]")).to.equal("液滴撞击壁面的试验");
        expect(wvSearchInTitle("液滴撞击壁面的试验．[J]．试验学报，2019")).to.equal("液滴撞击壁面的试验");
    });
    it("a last name of two characters before a first name of two: not turned round", () => {
        expect(wvSearchInPersonName({ last: "Jia", first: "Xiaoyi" }, ["甲乙 丙丁"], "")).to.equal("甲乙丙丁");
    });
});

describe("search in -- a Japanese reference in Chinese characters only", () => {
    const entry = "日本食事会(1982):児童生徒健康状況調査報告書";
    const kana = ["甲乙(1980):食事のしらべ,1", "丙丁(1981):こどもの健康,2", "戊己(1979):みその研究,3"];
    const chinese = ["甲乙. 液滴撞击壁面的试验[J]. 试验学报, 2019, 41(2): 10-20.", "丙丁. 液滴的铺展[J]. 试验学报, 2015(5): 45-52.", "戊己. 流体力学[M]. 北京: 某出版社, 2001."];
    it("alone, nothing tells it from Chinese: the sites", () => { expect(wvSearchInTitle(entry)).to.not.equal(""); });
    it("in a Japanese list: none", () => {
        expect(wvSearchInTitle(entry, [entry, ...kana].map((text) => ({ text })))).to.equal("");
        expect(wvSearchInTitle(entry, [entry, "己庚(1978):国民栄養調査", ...kana.slice(1), "Doe J. Drops on a wall. J. Tests 12, 34 (2019)."].map((text) => ({ text })))).to.equal("");
    });
    it("in a Chinese list, one Japanese reference in it: the sites stay", () => {
        for (const e of chinese) expect(wvSearchInTitle(e, [...chinese, kana[0]].map((text) => ({ text })))).to.equal(wvSearchInTitle(e)).and.not.equal("");
    });
    it("a Chinese list with a quarter of Japanese references: the sites stay", () => {
        const list = [...chinese, ...chinese, kana[0], kana[1]].map((text) => ({ text }));
        for (const e of chinese) expect(wvSearchInTitle(e, list)).to.equal(wvSearchInTitle(e)).and.not.equal("");
    });
    it("one other reference, and it has kana: Japanese", () => { expect(wvSearchInTitle(entry, [entry, kana[0]].map((text) => ({ text })))).to.equal(""); });
    it("a list at hand with nothing in it: as without one", () => { expect(wvSearchInTitle(entry, [])).to.equal(wvSearchInTitle(entry)); });
});

describe("search in -- the addresses", () => {
    it("a work: four sites, its title in each address", () => {
        const q = encodeURIComponent("液滴的铺展");
        expect(at(wvSearchInWork("液滴的铺展"))).to.deep.equal([
            ["cnki", "https://kns.cnki.net/kns8s/defaultresult/index?kw=" + q + "&korder=TI"],
            ["wanfang", "https://s.wanfangdata.com.cn/paper?q=" + q],
            ["vip", "https://www.cqvip.com/search?k=" + q],
            ["baidu", "https://xueshu.baidu.com/s?wd=" + q],
        ]);
    });
    it("a work whose title is not Chinese: none", () => {
        expect(wvSearchInWork("Drops on a wall")).to.deep.equal([]);
        expect(wvSearchInWork("液滴の衝突に関する研究")).to.deep.equal([]);
    });
    it("signs that mean something in an address, and half a character: escaped, never an error", () => {
        for (const s of wvSearchInWork("液滴铺展 & 回缩 #1 ? = 100%\uD800")) {
            const u = new URL(s.url);
            expect(u.hash).to.equal("");
            expect([...u.searchParams.values()][0]).to.equal("液滴铺展 & 回缩 #1 ? = 100%");
        }
    });
    it("a person: the one site whose own page searches by author", () => {
        expect(at(wvSearchInPerson("甲小乙"))).to.deep.equal([["wanfang", "https://s.wanfangdata.com.cn/paper?q=" + encodeURIComponent("作者:甲小乙")]]);
        expect(wvSearchInPerson("")).to.deep.equal([]);
    });
});

describe("search in -- a researcher's name", () => {
    const name = (last: string, first: string, forms: string[] = [], country = "") => wvSearchInPersonName({ last, first }, forms, country);
    it("written in Chinese: last name first, as Chinese writes it", () => {
        expect(name("甲", "小乙")).to.equal("甲小乙");
        expect(name("甲", "乙", [], "US")).to.equal("甲乙");
        expect(name("甲乙", "丙")).to.equal("甲乙丙");
    });
    it("in another form of the name, in either order", () => {
        expect(name("Jia", "Xiaoyi", ["X. Jia", "甲小乙"])).to.equal("甲小乙");
        expect(name("Jia", "Xiaoyi", ["小乙 甲"])).to.equal("甲小乙");
    });
    it("in Latin letters: only for somebody in China", () => {
        expect(name("Jia", "Xiaoyi", [], "CN")).to.equal("Xiaoyi Jia");
        expect(name("Doe", "Jane", [], "US")).to.equal("");
        expect(name("Doe", "Jane")).to.equal("");
    });
    it("a Japanese or Korean name in the same characters: none", () => {
        expect(name("田中", "太郎", [], "JP")).to.equal("");
        expect(name("金", "某某", [], "KR")).to.equal("");
    });
});
