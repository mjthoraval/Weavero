// Node-tier unit tests for src/lib/conn-section.ts: the rows a line of the Connections section shows, and the side
// navigation's order when the item pane goes from four sections to one and back (connsec142, MJT 2026-12-24 23:23).
import { expect } from "chai";
import { wvConnAllCount, wvConnAlone, wvConnTilePlain, wvConnFilterFor, wvConnFilterRead, wvConnFilterWrite, wvConnOrderNext, wvConnPick, wvConnOverKinds, wvConnPartWhy, wvConnPeakAt, wvConnRowsMax, wvConnShort, wvConnShown, wvConnTilesOne } from "../../src/lib/conn-section";

describe("lib/conn-section — the rows a line shows", () => {
    const row = (key: string, dot: string | null, year: number, raw: object = {}) => ({ key, dot, year, raw });
    const keys = (l: { key: string }[]) => l.map((r) => r.key).join("");

    it("the user's papers first, then the others, each newest first", () => {
        expect(keys(wvConnPick([row("a", "ring", 2024), row("b", "green", 2001), row("c", "ring", 2025), row("d", "blue", 2010)], 3))).to.equal("dbc");
    });
    it("enough of the user's own: no other is looked at", () => {
        let asked = 0;
        const far = { key: "x", dot: "ring", raw: {}, get year() { asked++; return 2030; } };
        expect(keys(wvConnPick([far, row("a", "green", 1999), row("b", "blue", 2003), row("c", "green", 2001), row("d", "green", 0)], 3))).to.equal("bca");
        expect(asked).to.equal(0);
    });
    it("the year the section's row holds is taken before the item is looked at", () => {
        const r = { key: "x", dot: "green", raw: { year: 2015 }, get year(): number { throw new Error("looked at"); } };
        expect(keys(wvConnPick([row("a", "green", 2014), r], 3))).to.equal("xa");
    });
    it("a chapter of a book the user has counts as theirs, as its tile says", () => {
        expect(keys(wvConnPick([row("a", "ring", 2024), row("b", "ring", 2003, { hit: { ids: [1], book: true } }), row("c", "ring", 2020, { hit: null })], 2))).to.equal("ba");
    });
    it("links stay in their section's order; none gives none", () => {
        expect(keys(wvConnPick([row("a", null, 1), row("b", null, 9), row("c", null, 5), row("d", null, 7)], 3))).to.equal("abc");
        expect(wvConnPick([], 3)).to.deep.equal([]);
    });
});

describe("lib/conn-section — the side navigation's order", () => {
    const next = (saved: string, one: boolean, known: string[] = []) => wvConnOrderNext(saved.split(","), one, "C", ["R", "B", "L", "K"], known).join(",");

    it("to one section and back: the order is what it was", () => {
        for (const was of ["info,related,R,B,L,K,other", "K,info,L,R,related,B", "info,B"]) {
            const one = next(was, true);
            expect(one.split(",").filter((x) => x !== "C").join(","), was).to.equal(was);
            expect(next(one, false, [one]).split(",").filter((x) => x !== "C").join(","), was).to.equal(was);
        }
    });
    it("the one section takes the first of the four's place, each time", () => {
        expect(next("info,related,R,B,L,K,other", true)).to.equal("info,related,C,R,B,L,K,other");
        expect(next("K,info,C,L,R", true)).to.equal("C,K,info,L,R");
    });
    it("moved while the four were away: they come back where the one is, in their order", () => {
        // Zotero wrote the ids of the sections not there at the end.
        expect(next("C,info,related,other,K,R,B,L", false, ["info,related,C,K,R,B,L,other"])).to.equal("C,K,R,B,L,info,related,other");
    });
    it("another plugin's section came, or one went, while the four were away: they stay where the user had them", () => {
        const one = "K,info,C,L,R,related,B,other";
        expect(next(one + ",new", false, [one])).to.equal(one + ",new");
        expect(next("K,info,C,L,R,related,B", false, ["info,C,R", one])).to.equal("K,info,C,L,R,related,B");
        expect(next("info,C,other,K,L,R,related,B", false, [one]), "moved: beside the one").to.equal("info,C,K,L,R,B,other,related");
    });
    it("a known order without the one section, or without any of the four, tells nothing: a moved section is still seen", () => {
        // A window that had no order of its own when the one came: Zotero gives its built-in sections, and "" was never one.
        for (const known of ["", "info,related", "R,B,L,K", "info,C,related"]) expect(next("C,info,related,R,B,L,K", false, [known]), known).to.equal("C,R,B,L,K,info,related");
        expect(next("info,C,R,B,related", false, ["", "info,C,R,B,related"]), "beside one that tells").to.equal("info,C,R,B,related");
    });
    it("none of them saved yet: nothing is written", () => {
        expect(next("info,related", true)).to.equal("info,related");
        expect(next("info,related", false)).to.equal("info,related");
    });
});

describe("lib/conn-section — the kinds its buttons show", () => {
    const KINDS = ["R", "C", "L", "B"];
    const shown = (s: string, kinds = KINDS) => { const st = wvConnFilterFor(wvConnFilterRead(s), kinds); return kinds.filter((k) => wvConnShown(st, k)).join(""); };

    it("none lit: all; lit ones alone; a hidden one left out", () => {
        expect(["", "R", "C,R", "-L", "R,-C"].map((s) => shown(s))).to.deep.equal(["RCLB", "R", "RC", "RCB", "R"]);
    });
    it("the setting's words come back the same; what is not a kind hides nothing", () => {
        expect(["", "R,C", "R,-L", "-L,-B"].map((s) => wvConnFilterWrite(wvConnFilterRead(s)))).to.deep.equal(["", "R,C", "R,-L", "-L,-B"]);
        expect(shown("nonsense,,-other")).to.equal("RCLB");
    });
    it("a kind shown alone that is not there leaves the others in view", () => {
        expect(shown("L", ["R", "C", "B"])).to.equal("RCB");
        expect(shown("L,R", ["R", "C", "B"])).to.equal("R");
    });
    it("none lit three rows each; one lit six, two four, more three", () => {
        expect([0, 1, 2, 3, 4].map(wvConnRowsMax)).to.deep.equal([3, 6, 4, 3, 3]);
    });
    it("one list lit alone is shown whole; none, two of them, or the Overview's button are not", () => {
        const alone = (saved: string) => wvConnAlone(wvConnFilterRead(saved), ["R", "C", "L", "B", "S"]);
        expect(["R", "C", "L", "B", "S"].map(alone).join("")).to.equal("RCLBS");
        expect(["", "R,C", "O", "O,R", "-R", "-R,-C,-L,-B"].map(alone).join("")).to.equal("");
        expect(alone("S,-R"), "another hidden besides").to.equal("S");
        // One lit in another paper's pane that this paper has no button for: nothing is lit here (wvConnFilterFor).
        expect(wvConnAlone(wvConnFilterFor(wvConnFilterRead("L"), ["R", "C"]), ["R", "C"])).to.equal("");
    });
    it("a button's number: whole under 1,000, then cut to thousands, in the language's own figures", () => {
        expect([0, 59, 999, 1000, 1249, 1999, 9999, 10000, 12900].map((n) => wvConnShort(n, "en-US"))).to.deep.equal(["0", "59", "999", "1k", "1.2k", "1.9k", "9.9k", "10k", "12k"]);
        expect(wvConnShort(1249, "de-DE")).to.equal("1,2k");
    });
    it("the Overview counts the papers a button lights, else those none hides", () => {
        const over = (inc: string[], exc: string[] = []) => wvConnOverKinds({ inc, exc }, ["references", "citing"]).join();
        expect(over([])).to.equal("references,citing");
        expect(over(["overview"])).to.equal("references,citing");
        expect(over(["overview", "citing"])).to.equal("citing");
        expect(over(["overview", "links"])).to.equal("references,citing");
        expect(over([], ["citing"])).to.equal("references");
        expect(over(["overview"], ["references"])).to.equal("citing");
    });
    it("the Overview's tiles are lit as both lists' are, none while they differ", () => {
        const a = { inc: ["pdf", "web"], exc: [] }, b = { inc: ["web", "pdf"], exc: [] };
        expect(wvConnTilesOne([a, b])).to.equal(a);
        expect(wvConnTilesOne([a, { inc: [], exc: [] }])).to.deep.equal({ inc: [], exc: [] });
        expect(wvConnTilesOne([])).to.deep.equal({ inc: [], exc: [] });
    });
});

describe("lib/conn-section — a line's tiles and its “Show All”", () => {
    it("“Show All” says the whole list's number; with a filter how many pass; nothing when all are shown", () => {
        const n = (on: boolean, passing: number, count: number, shown: number) => wvConnAllCount({ on, passing, count, shown });
        expect([n(false, 47, 47, 3), n(false, 3, 3, 3), n(false, 200, 1430, 3)]).to.deep.equal([47, 0, 1430]);
        expect([n(true, 25, 47, 3), n(true, 3, 47, 3), n(true, 0, 47, 0)]).to.deep.equal([25, 0, 0]);
    });
    it("a tile alone is a plain count, lit or not; hidden it stays a button", () => {
        const none = { inc: [], exc: [] };
        expect([wvConnTilePlain(["pdf"], none), wvConnTilePlain(["pdf"], { inc: ["pdf"], exc: [] }), wvConnTilePlain(["pdf"], { inc: [], exc: ["pdf"] })]).to.deep.equal([true, true, false]);
        expect([wvConnTilePlain(["pdf", "web"], none), wvConnTilePlain([], none)]).to.deep.equal([false, false]);
    });
});

describe("lib/conn-section — why the citing papers are “so far”", () => {
    const why = (o: object) => wvConnPartWhy({ pdfs: null, asking: false, part: false, listed: 113, count: 113, ...o }).map((w) => w.why + " " + w.done + "/" + w.total);

    it("the PDFs still being read, OpenAlex's list whole", () => {
        expect(why({ pdfs: { done: 17464, total: 18866 } })).to.deep.equal(["pdfs 17464/18866"]);
        expect(why({ pdfs: { done: 18866, total: 18866 } }), "all read").to.deep.equal([]);
    });
    it("OpenAlex's list being asked for, before and after its number is known; read in part", () => {
        expect(why({ asking: true, part: true, listed: 2, count: 2 })).to.deep.equal(["asking 2/2"]);
        expect(why({ asking: true, part: true, listed: 200, count: 1234 })).to.deep.equal(["asked 200/1234"]);
        expect(why({ part: true, listed: 200, count: 1234 })).to.deep.equal(["list 200/1234"]);
    });
    it("both: the PDFs first", () => {
        expect(why({ pdfs: { done: 3, total: 9 }, part: true, listed: 200, count: 1234 })).to.deep.equal(["pdfs 3/9", "list 200/1234"]);
    });
});

describe("lib/conn-section — the tallest bar's number and the dashed line", () => {
    const at = (p: [number, number], line: number, ...others: [number, number][]) => wvConnPeakAt(p, line, [0, 200], others);
    it("crossed by the line it goes beside it, on its own side; clear of it, it stays", () => {
        expect([at([90, 104], 100), at([98, 112], 100), at([80, 94], 100), at([102, 116], 100)]).to.deep.equal([83, 103, null, null]);
    });
    it("no room on its side, or another number there: the other side; nowhere: it stays", () => {
        expect([at([0, 14], 10), at([98, 112], 100, [108, 122]), wvConnPeakAt([2, 16], 10, [0, 20], [])]).to.deep.equal([13, 83, null]);
    });
});
