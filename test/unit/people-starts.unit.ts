// What the map of people is based on (lib/people-starts.ts): the starts, who is on it, under which heading. Invented names only.
import { expect } from "chai";
import { WV_PM_TRAINEES, wvPmFamily, wvPmPairsSteps } from "../../src/lib/people-map";
import type { WvPmPerson, WvPmWho } from "../../src/lib/people-map";
import type { WvPlModel } from "../../src/lib/people-net-lib";
import { wvPpNameKey } from "../../src/lib/people-record";
import { WvScPaper, wvScAuthors, wvScModel } from "../../src/lib/people-scope";
import { WV_PS_KIN, WV_PS_MOST, WvPsNet, wvPsAdd, wvPsCount, wvPsDrop, wvPsFind, wvPsHist, wvPsIsOne, wvPsLimit, wvPsNames, wvPsPapersSteps, wvPsParts, wvPsRead, wvPsSeeds, wvPsSeedsSteps, wvPsShown, wvPsTrees, wvPsWhole, wvPsWholeSteps } from "../../src/lib/people-starts";
import type { WvLtEdge, WvLtGraph } from "../../src/lib/people-tree";
import { wvCbRun } from "../../src/lib/ref-citedby";
import type { WvCbSteps } from "../../src/lib/ref-citedby";

const edge = (mentor: string, trainee: string): WvLtEdge => ({ mentor, trainee, type: "phd", years: "1999", src: "people" });
const last = (N: WvPsNet, l: readonly number[]): string[] => l.map((i) => N.M.people[i].last);

describe("what the map of people is based on: the starts", () => {
    it("a start as a text, and back", () => {
        expect(wvPsRead(wvPsWhole())).to.deep.equal({ whole: true, lib: 0, seeds: [] });
        expect(wvPsRead(wvPsWhole(7)).lib).to.equal(7);
        expect(wvPsRead(wvPsSeeds(["a", "b", "a"])).seeds, "nobody twice").to.deep.equal(["a", "b"]);
        expect(["a", "a,b", "*", ""].map(wvPsIsOne)).to.deep.equal([true, false, false, true]);
    });
    it("a seed more, up to twenty; one less, never the last", () => {
        expect(wvPsAdd("a", "b")).to.equal("a,b");
        expect(wvPsAdd("a,b", "a"), "there already").to.equal("a,b");
        expect(wvPsAdd("*", "a"), "a whole library has no seed").to.equal("a");
        const full = wvPsSeeds(Array.from({ length: 30 }, (_x, i) => "s" + i));
        expect(wvPsRead(full).seeds.length).to.equal(WV_PS_MOST).and.to.equal(20);
        expect(wvPsAdd(full, "z")).to.equal(null);
        expect(wvPsAdd(full, "s3"), "full, but there").to.equal(full);
        expect([wvPsDrop("a,b", "a"), wvPsDrop("b", "b"), wvPsDrop("a,b", "z"), wvPsDrop("*", "a")]).to.deep.equal(["b", "b", "a,b", "*"]);
    });
    it("researchers removed: the starts of the history lose them, those left without any go", () => {
        const h = { list: ["*", "a", "a,b", "b", "c"], at: 2 };
        expect(wvPsHist(h, (id) => (id === "a" ? "" : id))).to.deep.equal({ list: ["*", "b", "c"], at: 1 });
        expect(wvPsHist({ list: ["a"], at: 0 }, () => "")).to.equal(null);
        expect(wvPsHist(h, (id) => id)).to.deep.equal(h);
    });
    it("one merged into another: that one in their place, once", () => {
        const into = (id: string): string => (id === "a" ? "c" : id);
        expect(wvPsHist({ list: ["a,b", "a,c", "a"], at: 1 }, into)).to.deep.equal({ list: ["c,b", "c"], at: 1 });
    });
    it("a library removed: the whole library in its place", () => {
        expect(wvPsHist({ list: ["a", "*7", "*3"], at: 1 }, (id) => id, (id) => id !== 7)).to.deep.equal({ list: ["a", "*", "*3"], at: 1 });
    });
});

describe("the families of the map of several", () => {
    it("each under its first mentor of all, the one with the most students when there are two", () => {
        const L = [[0, 1], [1, 2], [3, 1], [3, 4], [5, 6]].map(([from, to]) => ({ from, to }));
        expect(wvPsTrees(8, L)).to.deep.equal([3, 3, 3, 3, 3, 5, 5, -1]);
    });
    it("two said to be each other's mentor are a family all the same", () => { expect(wvPsTrees(2, [{ from: 0, to: 1 }, { from: 1, to: 0 }])).to.deep.equal([0, 0]); });
});

/** A library: those kept first ("*Halden, Ingmar"), then the others, each with their papers. */
function lib(list: Array<[string, number[]]>, years: Array<number | null> = []): WvPlModel {
    const people = list.map(([n, works]) => { const [l, f] = n.replace("*", "").split(", "); return { key: n[0] === "*" ? "r:" + l : "n:" + wvPpNameKey(l, f), last: l, first: f, rec: n[0] === "*" ? l : "", works }; });
    return { people, kept: people.filter((p) => p.rec).length, years: Array.from({ length: 20 }, (_x, i) => years[i] ?? null) };
}
const nameOf = (k: string): WvPmWho => { const [l, f] = k.slice(2).split("_"); return { last: l, first: f || "", ids: [] }; };
const whole = (L: WvPlModel, edges: WvLtEdge[] = []): WvPsNet => wvCbRun(wvPsWholeSteps(L, edges, (r) => "r:" + r, nameOf));

describe("the people of a whole library on the map", () => {
    const L = lib([["*Osterby, Saoirse", [0, 1, 2]], ["*Pennick, Barnaby", [3]], ["*Quade, Tamsin", []], ["Lorne, Rufus", [0, 1, 3, 4]], ["Corvane, Philippa", [1]], ["Rusk, Ottilie", [5]]], [1990, 2001]);
    it("those kept, then the others; the arrows between those kept", () => {
        const N = whole(L, [edge("r:Osterby", "r:Pennick"), edge("r:Osterby", "r:Pennick"), edge("n:Else_Where", "r:Quade")]);
        expect(last(N, N.M.people.map((_p, i) => i))).to.deep.equal(["Osterby", "Pennick", "Quade", "Lorne", "Corvane", "Rusk"]);
        expect(N.M.lines.map((l) => [l.from, l.to]), "each once; a mentor of one alone is not drawn").to.deep.equal([[0, 1]]);
        expect([N.M.people[0].n, N.M.people[0].from, N.M.people[0].to]).to.deep.equal([3, 1990, 2001]);
        expect(N.kept.filter(Boolean).length).to.equal(3);
    });
    it("a mentor of two of them who is not kept links them, with their own papers when the whole name is written the same", () => {
        const N = whole(L, [edge("n:Corvane_Philippa", "r:Osterby"), edge("n:Corvane_Philippa", "r:Pennick")]);
        expect(last(N, [3])).to.deep.equal(["Corvane"]);
        expect([N.M.people[3].n, N.kept[3], N.always[3], N.M.people.filter((p) => p.last === "Corvane").length]).to.deep.equal([1, "", true, 1]);
        const P = whole(L, [edge("n:Corvane_P.", "r:Osterby"), edge("n:Corvane_P.", "r:Pennick")]);
        expect(P.M.people.filter((p) => p.last === "Corvane").map((p) => p.n), "initials are not a name: two dots").to.deep.equal([0, 1]);
        const C = whole(lib([["*Osterby, Saoirse", [0]], ["*Pennick, Barnaby", [3]], ["宋, 满", [0, 3]]]), [edge("n:宋_满", "r:Osterby"), edge("n:宋_满", "r:Pennick")]);
        expect(C.M.people.filter((p) => p.last === "宋").map((p) => p.n), "a given name of one character is one: one dot (peoplefix357)").to.deep.equal([2]);
    });
    it("who is drawn: so many, those kept first; a tile leaves one kind", () => {
        const N = whole(L, [edge("n:Corvane_Philippa", "r:Osterby"), edge("n:Corvane_Philippa", "r:Pennick")]);
        expect(last(N, wvPsShown(N, { most: 5, kind: "" })), "with those always there").to.deep.equal(["Osterby", "Pennick", "Quade", "Corvane", "Lorne"]);
        expect(last(N, wvPsShown(N, { most: 9, kind: "kept" })), "with who links them").to.deep.equal(["Osterby", "Pennick", "Quade", "Corvane"]);
        expect(last(N, wvPsShown(N, { most: 2, kind: "ring" }))).to.deep.equal(["Corvane", "Lorne"]);
        expect(last(N, wvPsShown(N, { most: 1, kind: "", extra: new Set([N.keys[5]]) })), "found by a search").to.deep.equal(["Corvane", "Rusk"]);
        expect([wvPsCount(N, ""), wvPsCount(N, "kept"), wvPsCount(N, "ring")]).to.deep.equal([6, 4, 3]);
    });
    it("the list: family by family from its first mentor down, who signs with one of them, the others", () => {
        const N = whole(L, [edge("r:Pennick", "r:Osterby"), edge("r:Osterby", "r:Quade")]), shown = wvPsShown(N, { most: 99, kind: "" }), parts = wvPsParts(N, shown, wvCbRun(wvPmPairsSteps(N.M, shown)));
        expect(parts.map((p) => [p.part, p.of < 0 ? "" : N.M.people[p.of].last, last(N, p.rows.map((r) => r.i)).join(" ")])).to.deep.equal([["family", "Pennick", "Pennick Osterby Quade"], ["beside", "", "Lorne Corvane"], ["alone", "", "Rusk"]]);
        expect(parts.flatMap((p) => p.rows).length, "everybody, once").to.equal(shown.length);
    });
    it("a search reads the folded names: whole words first", () => {
        const N = whole(lib([["Osterby, Li", [0]], ["Lin, Saoirse", [1]], ["Ålin, Bo", [2]]]));
        expect(last(N, wvPsFind(N.fold, "li"))).to.deep.equal(["Osterby", "Lin", "Ålin"]);
        expect(wvPsFind(N.fold, "saoirse li").length).to.equal(1);
    });
});

type Who = [string, string];
/** Papers with all their authors, seeds too. */
function model(list: Array<[number | null, ...Who[]]>) {
    const authors = wvScAuthors(list.map(([, ...co]) => ({ oa: co.map(([name, id]) => ({ name, id })), copies: [] })), new Set());
    return wvScModel(list.map(([year], i): WvScPaper => ({ kind: "web", year, venue: "", authors: authors[i], coll: [], mine: false, groups: false, copies: 0 })), []);
}
const graph = (pairs: Array<[string, string]>): WvLtGraph => { const all = pairs.map(([m, t]) => edge(m, t)); return { mentorsOf: (k) => all.filter((e) => e.trainee === k), traineesOf: (k) => all.filter((e) => e.mentor === k) }; };
const O: Who = ["Saoirse Osterby", "A1"], D: Who = ["Perpetua Duval", "A2"], K: Who = ["Anselm Kestrel", "A3"], S: Who = ["Ignatius Sorrel", "A4"], M1: Who = ["Yevgenia Mirov", "A5"], H: Who = ["Ingmar Halden", "A6"];
const WHO: Record<string, WvPmWho> = { "r:o": { last: "Osterby", first: "Saoirse", ids: ["A1"] }, "r:d": { last: "Duval", first: "Perpetua", ids: ["A2"] }, h: { last: "Halden", first: "Ingmar", ids: ["A6"] }, q: { last: "Quade", first: "Tamsin", ids: [] } };

describe("the papers of several seeds (peoplefix357, P11)", () => {
    const r = (id: string, doi = "", ...ids: number[]) => ({ w: { id, doi }, ids: ids.length ? ids : null });
    const got = (...rows: Array<{ oa: Array<ReturnType<typeof r>>; more: Array<ReturnType<typeof r>> }>) => { const x = wvCbRun(wvPsPapersSteps(rows)); return [x.all.map((y) => y.w.id), x.works]; };
    it("an article and its preprint matched to one item are two papers, as in the list and on the map of one", () => {
        expect(got({ oa: [r("W1", "10.5555/a", 7), r("W2", "10.5555/b", 7)], more: [] })).to.deep.equal([["W1", "W2"], [[0, 1]]]);
    });
    it("one work two seeds list is one; a row OpenAlex lacks for one joins the other's work by its DOI or its item", () => {
        expect(got({ oa: [r("W1", "10.5555/a", 7)], more: [r("item-9", "", 9)] }, { oa: [r("W1", "10.5555/a", 7), r("W3")], more: [r("item-7", "", 7), r("epmc-MED-1", "10.5555/A"), r("item-9", "", 9)] })).to.deep.equal([["W1", "W3", "item-9"], [[0, 2], [0, 1, 2]]]);
    });
});

describe("the people round several seeds", () => {
    const papers: Array<[number | null, ...Who[]]> = [[1990, O, K], [2001, O, K, H], [2002, O, D, M1], [2003, D, S], [2004, D, ["Bruno Zellwick", "A7"]], [2005, D, S], [2006, ["Saoirse Osterby", "A9"], S]];
    const G = graph([["h", "r:o"], ["r:d", "q"], ["r:o", "r:d"]]), seeds = [{ rec: "o", key: "r:o", works: [0, 1, 2, 6] }, { rec: "d", key: "r:d", works: [2, 3, 4, 5] }];
    function* keptOf(l: WvPmPerson[]): WvCbSteps<string[]> { return l.map((p) => (p.last === "Osterby" ? "o" : p.last === "Duval" ? "d" : p.last === "Sorrel" ? "s" : "")); }
    const net = (years?: [number, number]): WvPsNet => wvCbRun(wvPsSeedsSteps(model(papers), seeds, seeds.map((s) => wvPmFamily(G, s.key)), (k) => WHO[k], keptOf, years));
    const parts = (N: WvPsNet, shown = wvPsShown(N, { most: 99, kind: "" })) => wvPsParts(N, shown, wvCbRun(wvPmPairsSteps(N.M, shown)));

    it("the seeds first, with all the papers of their lists; their families; then who signs with several", () => {
        const N = net();
        expect(last(N, N.M.people.map((_p, i) => i))).to.deep.equal(["Osterby", "Duval", "Halden", "Quade", "Sorrel", "Mirov", "Kestrel", "Zellwick"]);
        expect(N.seeds).to.deep.equal([0, 1]);
        expect([N.M.people[0].n, N.M.people[1].n], "another profile of a seed is no second dot").to.deep.equal([4, 4]);
        expect([N.kept[0], N.kept[1], N.kept[4]]).to.deep.equal(["o", "d", "s"]);
        expect(N.M.lines.map((l) => last(N, [l.from, l.to]).join(" > ")).sort()).to.deep.equal(["Duval > Quade", "Halden > Osterby", "Osterby > Duval"]);
        expect(N.M.people.every((p) => p.rel === ""), "nobody is the mentor of THE one in the middle").to.equal(true);
    });
    it("the list: the seeds, who signs with several of them, then each seed's, whose rows say the papers together with THAT seed", () => {
        const N = net();
        expect(parts(N).map((p) => [p.part, p.of < 0 ? "" : N.M.people[p.of].last, p.rows.map((r) => N.M.people[r.i].last + " " + r.n).join(", ")])).to.deep.equal([
            ["seeds", "", "Osterby 4, Duval 4"], ["several", "", "Sorrel 3, Mirov 1"], ["with", "Osterby", "Kestrel 2, Halden 1"], ["with", "Duval", "Zellwick 1, Quade 0"],
        ]);
    });
    it("the seeds and their families stay whatever tile is chosen; of the others so many", () => {
        const N = net();
        expect(last(N, wvPsShown(N, { most: 5, kind: "" }))).to.deep.equal(["Osterby", "Duval", "Halden", "Quade", "Sorrel"]);
        expect(last(N, wvPsShown(N, { most: 9, kind: "ring" }))).to.not.include("Sorrel");
    });
    it("some years only", () => {
        const N = net([2003, 2006]);
        expect(last(N, N.M.people.map((_p, i) => i))).to.deep.equal(["Osterby", "Duval", "Halden", "Quade", "Sorrel", "Zellwick"]);
        expect([N.M.people[0].n, N.M.people[1].n, N.M.people[2].n]).to.deep.equal([1, 3, 0]);
    });
    it("each seed has its turn among the others: the one with more papers does not fill the map", () => {
        const many = Array.from({ length: 12 }, (_x, i): Who => ["Bo " + String.fromCharCode(65 + i) + "olt", "B" + i]), few: Who[] = [["Iris Caldmore", "C1"], ["Sven Drayton", "C2"]];
        const P: Array<[number | null, ...Who[]]> = [...many.flatMap((w): Array<[number, ...Who[]]> => [[2000, O, w], [2001, O, w]]), ...few.map((w): [number, ...Who[]] => [2002, D, w])];
        const N = wvCbRun(wvPsSeedsSteps(model(P), [{ rec: "o", key: "r:o", works: P.flatMap((p, i) => (p[1] === O ? [i] : [])) }, { rec: "d", key: "r:d", works: P.flatMap((p, i) => (p[1] === D ? [i] : [])) }], [], (k) => WHO[k], keptOf));
        expect(last(N, wvPsShown(N, { most: 6, kind: "" })).slice(2)).to.include.members(["Caldmore", "Drayton"]);
    });
});

describe("the families of several seeds have a limit (review350 JOB12 P1)", () => {
    /** `n` seeds, each with a mentor, `many` students of their own and co-authors; the last students sign the most with their seed. */
    const big = (n: number, many: number, co = 30): WvPsNet => {
        const names = new Map<string, WvPmWho>(), pairs: Array<[string, string]> = [], P: Array<[number | null, ...Who[]]> = [], abc = (i: number): string => i.toString(26).replace(/[0-9]/g, (d) => "qrstuvwxyz"[Number(d)]);
        const seeds = Array.from({ length: n }, (_x, k) => {
            const me: Who = ["Runa Seed" + abc(k), "S" + k], key = "r:s" + k, works: number[] = [], sign = (who: Who, times: number): void => { for (let t = 0; t < times; t++) { works.push(P.length); P.push([2000 + t, me, who]); } };
            names.set(key, { last: "Seed" + abc(k), first: "Runa", ids: [me[1]] });
            names.set("m" + k, { last: "Mentor" + abc(k), first: "Tor", ids: ["M" + k] });
            pairs.push(["m" + k, key]);
            for (let i = 0; i < many; i++) { const t = k + "t" + i, last = "Pupil" + abc(k) + "x" + abc(i); names.set(t, { last, first: "Oda", ids: ["T" + t] }); pairs.push([key, t]); if (i >= many - 5) sign(["Oda " + last, "T" + t], 3); }
            for (let i = 0; i < co; i++) sign(["Bo Mate" + abc(k) + "x" + abc(i), "C" + k + "c" + i], 1);
            return { rec: "s" + k, key, works };
        }), g = graph(pairs);
        return wvCbRun(wvPsSeedsSteps(model(P), seeds, seeds.map((s) => wvPmFamily(g, s.key)), (k) => names.get(k)!, function* (l) { return l.map(() => ""); }));
    };
    const pupils = (N: WvPsNet, l: readonly number[], k: string): string[] => last(N, l).filter((x) => x.startsWith("Pupil" + k + "x"));
    it("5 seeds of 200 students each: 300 people at first, every seed's mentor, of each no more students than on the map of one, those who sign with it among them", () => {
        const N = big(5, 200), shown = wvPsShown(N, { most: 0, kind: "" }), names = last(N, shown);
        expect(N.M.people.length, "5 seeds, 5 mentors, 1,000 students, 150 co-authors").to.equal(1160);
        expect(shown.length).to.be.at.most(300);
        for (const k of ["q", "r", "s", "t", "u"]) {
            expect(names, k).to.include.members(["Seed" + k, "Mentor" + k]);
            expect(pupils(N, shown, k).length, k).to.be.within(30, WV_PM_TRAINEES);
            expect(names.filter((x) => x.startsWith("Mate" + k)).length, k + ": the co-authors keep their part").to.be.at.least(15);
        }
        const top = N.M.people.filter((p) => p.last.startsWith("Pupil") && p.n === 3).map((p) => p.last);
        expect(top.length).to.equal(25);
        expect(names, "who signs with their seed first").to.include.members(top);
        expect(wvPsCount(N, "") - shown.length, "those left out are counted").to.equal(1160 - shown.length);
        for (const l of N.M.lines) expect([N.M.people[l.from].last.slice(-1), N.M.people[l.to].last.match(/(?:Seed|Pupil)([a-z])/)![1]], "each arrow still between its two").to.satisfy(([a, b]: string[]) => a === b);
    });
    it("Show More goes on to the relatives left out, 480 in all; a search finds each of them", () => {
        const N = big(5, 200), shown = wvPsShown(N, { most: 0, kind: "" }), more = wvPsShown(N, { most: shown.length + 60, kind: "" });
        expect(more.length).to.equal(shown.length + 60);
        expect([wvPsLimit(N), wvPsShown(N, { most: 9999, kind: "" }).length]).to.deep.equal([480, 480]);
        const far = N.M.people.length - 1;
        expect(wvPsShown(N, { most: 0, kind: "", extra: new Set([N.keys[far]]) })).to.include(far);
    });
    it("two seeds: the 36 of each, the others only when asked for, though there is room", () => {
        const N = big(2, 90, 4), shown = wvPsShown(N, { most: 0, kind: "" });
        expect([pupils(N, shown, "q").length, pupils(N, shown, "r").length]).to.deep.equal([36, 36]);
        expect(shown.length).to.equal(2 + 2 + 72 + 8);
        expect(pupils(N, wvPsShown(N, { most: shown.length + 60, kind: "" }), "q").length).to.be.above(36);
    });
    it("twenty seeds share the room", () => {
        const N = big(20, 100, 10), shown = wvPsShown(N, { most: 0, kind: "" }), of = N.seeds.map((s) => pupils(N, shown, N.M.people[s].last.slice(4)).length);
        expect(shown.length).to.equal(300);
        expect(N.always.filter(Boolean).length).to.equal(20 + WV_PS_KIN);
        expect(Math.max(...of) - Math.min(...of), "alike: " + of.join(" ")).to.be.at.most(1);
    });
    it("a library with hundreds of mentors of two of those kept: the ones with the most students", () => {
        const kept = Array.from({ length: 600 }, (_x, i): [string, number[]] => ["*K" + i + ", Bo", [i % 20]]);
        const N = whole(lib(kept), [...kept.map((_x, i) => edge("n:Many" + Math.floor(i / 2) + "_Tor", "r:K" + i)), ...[0, 10, 20].map((i) => edge("n:Many299_Tor", "r:K" + i))]);
        expect(N.always.filter(Boolean).length).to.equal(WV_PS_KIN);
        expect(last(N, [600])).to.deep.equal(["Many299"]);
    });
});

describe("the names on the map of several", () => {
    const N = whole(lib([["*Osterby, Saoirse", [0]], ["*Pennick, Barnaby", [1]], ["Lorne, Rufus", [2, 3, 4]]]), [edge("r:Pennick", "r:Osterby")]);
    it("the families' first, then those kept, then the others; none on a dot, on another or outside", () => {
        const at = { x: [100, 100, 100], y: [50, 60, 70], r: [5, 5, 5] }, got = wvPsNames(N, [0, 1, 2], at, [60, 60, 60], { w: 400, h: 200 }, [], 9);
        expect(got.map((g) => g.i).slice(0, 2)).to.have.members([0, 1]);
        got.forEach((a, k) => got.slice(k + 1).forEach((b) => expect(Math.abs(a.y - b.y) >= 14 || Math.abs(a.x - b.x) >= 60, "apart").to.equal(true)));
        expect(wvPsNames(N, [0, 1, 2], at, [60, 60, 60], { w: 400, h: 200 }, [], 9, new Set([2])).map((g) => g.i)).to.deep.equal([2]);
        expect(wvPsNames(N, [0, 1, 2], at, [60, 60, 60], { w: 400, h: 200 }, [{ x: 0, y: 0, w: 400, h: 200 }], 9), "an arrow, or anything else, on all the room").to.deep.equal([]);
    });
});
