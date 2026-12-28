// The researchers' map (lib/people-map.ts): who is on it, how strongly, in which group, where. Invented names only.
import { expect } from "chai";
import { wvCbRun } from "../../src/lib/ref-citedby";
import { WvScPaper, wvScAuthors, wvScModel } from "../../src/lib/people-scope";
import type { WvLtEdge, WvLtGraph } from "../../src/lib/people-tree";
import { WV_PM_TRAINEES, WvPmPerson, WvPmWho, wvPmFamily, wvPmFind, wvPmGroupsSteps, wvPmModelSteps, wvPmNames, wvPmPairsSteps, wvPmPlacesSteps, wvPmShown, wvPmSmaller } from "../../src/lib/people-map";

const SELF = [{ last: "Winterfold", first: "Ada" }];
type Who = [string, string];
/** A paper of the researcher with `co` ("Name", "profile"). */
const paper = (year: number | null, ...co: Who[]) => ({ year, co });
function model(list: Array<ReturnType<typeof paper>>) {
    const authors = wvScAuthors(list.map((p) => ({ oa: [{ name: "Ada Winterfold", id: "A1" }, ...p.co.map(([name, id]) => ({ name, id }))], copies: [] })), new Set(["A1"]));
    return wvScModel(list.map((p, i): WvScPaper => ({ kind: "web", year: p.year, venue: "", authors: authors[i], coll: [], mine: false, groups: false, copies: 0 })), SELF);
}
const B: Who = ["Orvin Belsk", "A2"], K: Who = ["Mei Lan Korv", "A3"], L: Who = ["Dorvin Lostrel", "A4"], T: Who = ["Tamsin Quell", "A5"];

/** A family of [mentor, student] pairs, `more` students the source counts without naming. */
function graph(pairs: Who[], more: Record<string, number> = {}): WvLtGraph {
    const all: WvLtEdge[] = pairs.map(([mentor, trainee], i) => ({ mentor, trainee, type: "phd", years: String(1990 + i), src: "aft" }));
    return { mentorsOf: (k) => all.filter((e) => e.trainee === k), traineesOf: (k) => all.filter((e) => e.mentor === k), moreTrainees: (k) => more[k] || 0 };
}
const names: Record<string, WvPmWho> = { me: { last: "Winterfold", first: "Ada", ids: ["A1"] }, b: { last: "Belsk", first: "Orvin", ids: ["A2"] }, k: { last: "Korv", first: "Mei Lan", ids: [] }, g: { last: "Harrow", first: "Lux", ids: [] }, s1: { last: "Sibb", first: "Wren", ids: [] }, s2: { last: "Sibb", first: "Corin", ids: [] }, q: { last: "Quell", first: "T.", ids: [] } };
const who = (k: string): WvPmWho => names[k] || { last: "Nam" + k, first: "Joost", ids: [] };
const run = (m: ReturnType<typeof model>, g: WvLtGraph | null = null, years?: [number, number]) => wvCbRun(wvPmModelSteps(m, g ? wvPmFamily(g, "me") : null, who, { years }));
const of = (M: ReturnType<typeof run>, last: string): WvPmPerson => M.people.find((p) => p.last === last)!;

describe("the researchers' map: who and how strongly", () => {
    it("the strength is shared among the other authors of each paper, the size is the papers together", () => {
        const M = run(model([paper(2001, B), paper(2003, B, K, L), paper(null, K)]));
        expect(of(M, "Belsk").n).to.equal(2);
        expect(of(M, "Belsk").s).to.be.closeTo(1 + 1 / 3, 1e-9);
        expect(of(M, "Lostrel").s).to.be.closeTo(1 / 3, 1e-9);
        expect([of(M, "Belsk").from, of(M, "Belsk").to], "their years").to.deep.equal([2001, 2003]);
        expect([of(M, "Korv").from, of(M, "Korv").to], "a paper without a year says none").to.deep.equal([2003, 2003]);
        expect(M.people.map((p) => p.last), "the strongest first").to.deep.equal(["Belsk", "Korv", "Lostrel"]);
    });

    it("some years only: the papers of those years, nobody without one", () => {
        const M = run(model([paper(2001, B), paper(2010, B, K), paper(null, L)]), null, [2005, 2015]);
        expect(M.people.map((p) => [p.last, p.n])).to.deep.equal([["Belsk", 1], ["Korv", 1]]);
        expect(M.total, "counted of those").to.equal(2);
    });

    it("initials that fit several people are no dot: they are counted, and named", () => {
        const M = run(model([paper(2001, ["Jing Marr", ""]), paper(2002, ["Jun Marr", ""]), paper(2003, ["J. Marr", ""], B)]));
        expect(M.people.map((p) => p.last + " " + p.first).sort()).to.deep.equal(["Belsk Orvin", "Marr Jing", "Marr Jun"]);
        expect(M.left).to.deep.equal([{ last: "Marr", first: "J.", n: 1 }]);
        expect(M.total).to.equal(3);
    });

    it("another profile of the same name is said, not counted", () => {
        const M = run(model([paper(2001, B), paper(2002, B), paper(2003, ["Orvin Belsk", "A9"])]));
        expect([M.people.length, of(M, "Belsk").n, of(M, "Belsk").also]).to.deep.equal([1, 2, 1]);
    });
});

describe("the researchers' map: the family", () => {
    const papers = [paper(2001, B, K), paper(2004, B), paper(2006, T, L)];

    it("a mentor who signed with the researcher is one dot, by the profile, else by the whole name", () => {
        const M = run(model(papers), graph([["b", "me"], ["me", "k"], ["g", "b"]]));
        expect([of(M, "Belsk").rel, of(M, "Belsk").n, of(M, "Belsk").by]).to.deep.equal(["mentor", 2, "id"]);
        expect([of(M, "Korv").rel, of(M, "Korv").n, of(M, "Korv").by]).to.deep.equal(["student", 1, "name"]);
        expect([of(M, "Harrow").rel, of(M, "Harrow").n], "no paper in common: there all the same").to.deep.equal(["grand", 0]);
        expect(M.people.length).to.equal(5);
        expect([M.total, M.others], "a number says who it counts").to.deep.equal([4, 2]);
        expect(M.lines.map((e) => [M.people[e.from]?.last ?? "me", M.people[e.to]?.last ?? "me"])).to.deep.equal([["Belsk", "me"], ["Harrow", "Belsk"], ["me", "Korv"]]);
        expect(M.lines[0].edge.years, "what the source says goes with its line").to.equal("1990");
    });

    it("a mentor known by initials is not joined to a co-author: nothing is guessed", () => {
        const M = run(model(papers), graph([["q", "me"]]));
        expect(M.people.filter((p) => p.last === "Quell").map((p) => [p.first, p.rel, p.n]).sort()).to.deep.equal([["T.", "mentor", 0], ["Tamsin", "", 1]]);
    });

    it("a name in Chinese characters is one dot too, wherever its two parts are cut; one of one character is a name, not an initial (peoplefix357)", () => {
        const han: Record<string, WvPmWho> = { h1: { last: "奎", first: "艾达", ids: [] }, h2: { last: "宋", first: "满", ids: [] }, h3: { last: "", first: "夏侯艾达", ids: [] } };
        const M = wvCbRun(wvPmModelSteps(model([paper(2001, ["奎艾达", ""]), paper(2002, ["奎艾达", ""], ["宋满", ""]), paper(2003, ["夏侯艾达", ""])]), wvPmFamily(graph([["me", "h1"], ["h2", "me"], ["me", "h3"]]), "me"), (k) => han[k] || who(k)));
        expect(M.people.map((p) => [p.last + p.first, p.rel, p.n, p.by]).sort()).to.deep.equal([["夏侯艾达", "student", 1, "name"], ["奎艾达", "student", 2, "name"], ["宋满", "mentor", 1, "name"]].sort());
    });

    it("the other students of a mentor are a number, with those the source only counts", () => {
        const F = wvPmFamily(graph([["b", "me"], ["b", "s1"], ["b", "s2"]], { b: 4 }), "me");
        expect(F.folded).to.deep.equal([{ of: "b", rel: "same", keys: ["s1", "s2"], n: 6 }]);
        const M = run(model(papers), graph([["b", "me"], ["b", "s1"], ["b", "s2"]], { b: 4 }));
        expect(M.people.some((p) => p.last === "Sibb")).to.equal(false);
        expect(M.folded.map((f) => [M.people[f.of].last, f.n])).to.deep.equal([["Belsk", 6]]);
    });

    it("more students than the map can name: those with papers first, the others a number under the center", () => {
        const many = Array.from({ length: WV_PM_TRAINEES + 5 }, (_, i): Who => ["me", "t" + i]);
        const M = run(model(papers), graph([...many, ["me", "k"]]));
        expect(M.people.filter((p) => p.rel === "student").length).to.equal(WV_PM_TRAINEES);
        expect(of(M, "Korv").rel).to.equal("student");
        expect(M.folded).to.have.length(1);
        expect([M.folded[0].of, M.folded[0].n]).to.deep.equal([-1, 6]);
    });

    it("a loop in a source, the researcher as their own mentor, one person twice: each once", () => {
        const M = run(model(papers), graph([["b", "me"], ["me", "b"], ["me", "me"], ["me", "k"], ["k", "b"]]));
        expect(M.people.filter((p) => p.rel).map((p) => [p.last, p.rel])).to.deep.equal([["Belsk", "mentor"], ["Korv", "student"]]);
    });

    it("no family known", () => {
        const M = run(model(papers), graph([]));
        expect([M.lines.length, M.folded.length, M.people.filter((p) => p.rel).length]).to.deep.equal([0, 0, 0]);
    });
});

describe("the researchers' map: who is shown", () => {
    const M = run(model([paper(2001, B, K), paper(2004, B), paper(2006, T, L), paper(2007, L)]), graph([["g", "me"]]));

    it("the family always, and the nearest others", () => {
        const S = wvPmShown(M, { most: 2 });
        expect(S.map((i) => M.people[i].last)).to.deep.equal(["Harrow", "Belsk", "Lostrel"]);
    });
    it("only those in your researchers; the backbone stays", () => {
        const S = wvPmShown(M, { most: 60, kept: (p) => p.last === "Korv" });
        expect(S.map((i) => M.people[i].last)).to.deep.equal(["Harrow", "Korv"]);
    });
    it("a search finds by any part of the name, whatever the accents and case", () => {
        expect(wvPmFind(M.people, "lost").map((p) => p.last)).to.deep.equal(["Lostrel"]);
        expect(wvPmFind(M.people, "MEI korv").map((p) => p.last)).to.deep.equal(["Korv"]);
        expect(wvPmFind(M.people, "  ").length).to.equal(M.people.length);
        const of = ["Belmarlow", "Marlowsen", "Marlow"].map((last) => ({ last, first: "Alma" }));
        expect(wvPmFind(of, "MARLOW").map((p) => p.last)).to.deep.equal(["Marlow", "Marlowsen", "Belmarlow"]);
    });
});

/** Three teams of eight who sign together, `n` papers each; the first team with the mentor. */
function teams() {
    const list: Array<ReturnType<typeof paper>> = [], WORDS = ["Curved wall", "Air film", "Foam edge"];
    const titles: string[] = [], syl = ["bar", "cor", "dun", "fel", "gor", "hal", "jor", "mel"];
    for (let t = 0; t < 3; t++) for (let i = 0; i < 24; i++) {
        const co: Who[] = [0, 1, 3].map((d) => { const k = (i + d) % 8; return [`Wren ${"XYZ"[t]}${syl[k]}`, `T${t}${k}`]; });
        list.push(paper(2000 + t * 8 + i % 6, ...(t === 0 && i % 2 ? [B, ...co] : co)));
        titles.push(`${WORDS[t]} number ${i}`);
    }
    return { m: model(list), titles };
}

describe("the researchers' map: groups and places", () => {
    const { m, titles } = teams();
    const g = graph([["b", "me"], ["g", "b"], ["me", "s1"], ["me", "s2"], ["b", "x1"]]);
    const M = run(m, g), S = wvPmShown(M, { most: 60 }), pairs = wvCbRun(wvPmPairsSteps(M, S));
    const G = wvCbRun(wvPmGroupsSteps(M, S, pairs, titles));
    const place = (w = 880, h = 560, keep = S, pr = pairs, gr = G.of) => wvCbRun(wvPmPlacesSteps(M, keep, pr, gr, { w, h, name: 120 }));

    it("those who sign together are linked, with how many papers", () => {
        const i = S.findIndex((p) => M.people[p].last === "Xbar"), j = S.findIndex((p) => M.people[p].last === "Xcor"), y = S.findIndex((p) => M.people[p].last === "Ybar");
        expect(pairs[i].get(j)).to.equal(pairs[j].get(i));
        expect(pairs[i].get(j)).to.be.greaterThan(0);
        expect(pairs[i].has(y)).to.equal(false);
    });

    it("the teams are the groups, named by their titles and years; the mentor is in theirs", () => {
        const at = (last: string) => G.of[S.findIndex((p) => M.people[p].last === last)];
        for (const t of "XYZ") expect(new Set(["bar", "cor", "dun", "mel"].map((s) => at(t + s))).size, t).to.equal(1);
        expect(new Set(["Xbar", "Ybar", "Zbar"].map(at)).size).to.equal(3);
        expect(at("Belsk")).to.equal(at("Xbar"));
        expect(at("Harrow"), "no paper: no group").to.equal(-1);
        const x = G.names.get(at("Ybar"))!;
        expect(x.word.toLowerCase()).to.equal("air film");
        expect(x.from).to.be.at.least(2008); expect(x.to).to.be.at.most(2013);
    });

    it("mentors above, students below, all inside, none on another, none on a line of the family", () => {
        for (const [w, h] of [[880, 560], [560, 420], [360, 420]]) {
            const P = place(w, h), at = (last: string, first = "") => { const i = S.findIndex((p) => M.people[p].last === last && (!first || M.people[p].first === first)); return { x: P.x[i], y: P.y[i] }; };
            expect(at("Belsk").y).to.be.lessThan(P.hub.y - 30);
            expect(at("Harrow").y).to.be.lessThan(at("Belsk").y - 20);
            expect(at("Sibb", "Wren").y).to.be.greaterThan(P.hub.y + 30);
            for (let i = 0; i < S.length; i++) {
                expect(P.x[i] - P.r[i], "left").to.be.at.least(0); expect(P.x[i] + P.r[i]).to.be.at.most(w); expect(P.y[i] - P.r[i]).to.be.at.least(0); expect(P.y[i] + P.r[i]).to.be.at.most(h);
                for (let j = 0; j < i; j++) expect(Math.hypot(P.x[i] - P.x[j], P.y[i] - P.y[j]), `${w}: ${M.people[S[i]].last} on ${M.people[S[j]].last}`).to.be.greaterThan(P.r[i] + P.r[j]);
            }
        }
    });

    it("closer = stronger, among the co-authors", () => {
        const P = place(), X = 880 / 2 - 12, Y = 560 / 2 - 20, co = S.map((p, i) => ({ p: M.people[p], d: Math.hypot((P.x[i] - P.hub.x) / X, (P.y[i] - P.hub.y) / Y) })).filter((c) => !c.p.rel).sort((a, b) => b.p.s - a.p.s);
        for (let i = 1; i < co.length; i++) if (co[i - 1].p.s > co[i].p.s) expect(co[i].d).to.be.greaterThan(co[i - 1].d - 0.021);
    });

    it("another size: each keeps their direction from the center; only who would cover another moves, a little", () => {
        const big = place(), way = (P: typeof big, i: number, w: number, h: number): number => Math.atan2((P.y[i] - P.hub.y) / (h / 2 - 20), (P.x[i] - P.hub.x) / (w / 2 - 12));
        const to = (w: number, h: number, held: { w: number; h: number; P: typeof big } | null) => wvCbRun(wvPmPlacesSteps(M, S, pairs, G.of, { w, h, name: 120, held }));
        const turns = (P: typeof big, w: number, h: number): number[] => S.flatMap((p, i) => (M.people[p].rel ? [] : [Math.abs(Math.atan2(Math.sin(way(P, i, w, h) - way(big, i, 880, 560)), Math.cos(way(P, i, w, h) - way(big, i, 880, 560))))]));
        let anew = 0;
        for (const [w, h] of [[720, 560], [560, 420], [420, 420], [1300, 800]]) {
            const P = to(w, h, { w: 880, h: 560, P: big }), t = turns(P, w, h);
            anew = Math.max(anew, ...turns(to(w, h, null), w, h));
            expect(Math.max(...t), `${w}: nobody changes sides`).to.be.lessThan(0.6);
            expect(t.filter((v) => v < 0.001).length, `${w}: most do not turn at all`).to.be.at.least(t.length * 0.6);
            for (let i = 0; i < S.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(P.x[i] - P.x[j], P.y[i] - P.y[j]), `${w}: ${M.people[S[i]].last} on ${M.people[S[j]].last}`).to.be.greaterThan(P.r[i] + P.r[j]);
        }
        expect(anew, "fixture: placed anew, somebody changes sides").to.be.greaterThan(1);
    });

    it("the same map each time; a map of nobody, and of nobody but family", () => {
        expect(Array.from(place().x)).to.deep.equal(Array.from(place().x));
        expect(place(880, 560, [], [], []).x.length).to.equal(0);
        const F = S.filter((i) => M.people[i].rel), pr = wvCbRun(wvPmPairsSteps(M, F));
        expect(place(880, 560, F, pr, F.map(() => -1)).x.length).to.equal(4);
    });

    it("a name covers no dot and no other name, and stays on the map; a line of the family only without another place", () => {
        // A family of twenty students, whose lines leave little room.
        const m2 = run(m, graph([["b", "me"], ["g", "b"], ...Array.from({ length: 20 }, (_, i): Who => ["me", "t" + i])])), s2 = wvPmShown(m2, { most: 60 }), p2 = wvCbRun(wvPmPairsSteps(m2, s2)), g2 = wvCbRun(wvPmGroupsSteps(m2, s2, p2, titles));
        for (const [w, h] of [[880, 560], [560, 420]]) {
            const P = wvCbRun(wvPmPlacesSteps(m2, s2, p2, g2.of, { w, h, name: 120 })), wide = s2.map((i) => m2.people[i].last.length * 6.2), taken = [{ x: 0, y: 0, w: 200, h: 20 }];
            const N = wvPmNames(m2, s2, P, wide, { w, h }, taken), box = N.map((n) => ({ x: n.x, y: n.y, w: wide[n.i], h: 14 }));
            expect(N.length, "some are written").to.be.greaterThan(12);
            // Twenty students in a row: their lines leave no place, and their names are written all the same.
            if (w === 880) expect(N.filter((n) => m2.people[s2[n.i]].rel === "student").length, "the students' names").to.be.greaterThan(9);
            expect(N.some((n) => m2.people[s2[n.i]].last === "Belsk"), "the mentor is").to.equal(true);
            const faults: string[] = [], name = (k: number): string => m2.people[s2[N[k].i]].last;
            box.forEach((b, k) => {
                if (b.x < 0 || b.y < 0 || b.x + b.w > w || b.y + b.h > h) faults.push(`${name(k)} outside`);
                for (let j = 0; j < s2.length; j++) { const dx = Math.max(b.x - P.x[j], 0, P.x[j] - b.x - b.w), dy = Math.max(b.y - P.y[j], 0, P.y[j] - b.y - b.h); if (Math.hypot(dx, dy) < P.r[j] - 0.01) faults.push(`${name(k)} on a dot`); }
                for (const o of [...box.slice(0, k), ...taken]) if (b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h) faults.push(`${name(k)} on a name`);
            });
            expect(faults).to.deep.equal([]);
            // Of the co-authors, only those lit; the family's stay.
            const lit = s2.findIndex((i) => !m2.people[i].rel), few = wvPmNames(m2, s2, P, wide, { w, h }, taken, 24, new Set([...s2.flatMap((p, k) => (m2.people[p].rel ? [k] : [])), lit])).map((n) => n.i);
            expect(few.filter((i) => !m2.people[s2[i]].rel)).to.deep.equal([lit]);
            expect(few.length).to.be.greaterThan(1);
        }
    });
    it("with room, no name is on a line of the family", () => {
        const m2 = run(m, graph([["b", "me"], ["g", "b"], ["me", "t0"], ["me", "t1"], ["me", "t2"]])), s2 = wvPmShown(m2, { most: 60 }), p2 = wvCbRun(wvPmPairsSteps(m2, s2)), g2 = wvCbRun(wvPmGroupsSteps(m2, s2, p2, titles)), w = 880, h = 560;
        const P = wvCbRun(wvPmPlacesSteps(m2, s2, p2, g2.of, { w, h, name: 120 })), wide = s2.map((i) => m2.people[i].last.length * 6.2), at = (i: number) => (i < 0 ? P.hub : { x: P.x[s2.indexOf(i)], y: P.y[s2.indexOf(i)] });
        const kin = wvPmNames(m2, s2, P, wide, { w, h }, []).filter((n) => m2.people[s2[n.i]].rel), faults: string[] = [];
        expect(kin.length).to.equal(5);
        for (const n of kin) for (const l of m2.lines) { const p = at(l.from), q = at(l.to); for (let t = 0; t <= 1; t += 0.002) { const x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t; if (x > n.x && x < n.x + wide[n.i] && y > n.y && y < n.y + 14) { faults.push(m2.people[s2[n.i]].last); break; } } }
        expect(faults).to.deep.equal([]);
    });

    it("no co-author's dot stands at a family member's name, which would read as that dot's", function () {
        this.timeout(60000);   // 57 maps drawn: over 2 s on a loaded machine
        const m2 = run(m, graph([["b", "me"], ["g", "b"], ...["t1", "t2", "t3", "t4"].map((t): Who => ["me", t])])), s2 = wvPmShown(m2, { most: 60 }), p2 = wvCbRun(wvPmPairsSteps(m2, s2)), g2 = wvCbRun(wvPmGroupsSteps(m2, s2, p2, titles));
        // Long names, as "Vasquez-Thorne".
        const wide = s2.map((i) => (m2.people[i].rel ? 90 : m2.people[i].last.length * 7)), faults: string[] = [];
        for (let w = 480; w <= 1200; w += 40) for (const h of [420, 560, 830]) {
            const P = wvCbRun(wvPmPlacesSteps(m2, s2, p2, g2.of, { w, h, name: 120, wide })), N = wvPmNames(m2, s2, P, wide, { w, h }, [{ x: w / 2 + 24, y: h / 2 - 8, w: 120, h: 16 }]).filter((n) => m2.people[s2[n.i]].rel);
            if (N.length !== s2.filter((i) => m2.people[i].rel).length) faults.push(`${w} x ${h}: ${N.length} of the family named`);
            for (const n of N) for (let j = 0; j < s2.length; j++) {
                if (m2.people[s2[j]].rel) continue;
                const dx = Math.max(n.x - P.x[j], 0, P.x[j] - n.x - wide[n.i]), dy = Math.max(n.y - P.y[j], 0, P.y[j] - n.y - 14);
                if (Math.hypot(dx, dy) - P.r[j] < 3) faults.push(`${w} x ${h}: ${m2.people[s2[j]].last} at ${m2.people[s2[n.i]].last}'s name`);
            }
        }
        expect(faults).to.deep.equal([]);
    });

    it("with a text twice as large: each name written is whole, on no dot and on no other name", function () {
        this.timeout(60000);   // 57 maps drawn: over 2 s on a loaded machine
        const text = 2, wide = S.map((i) => M.people[i].last.length * 7 * text), faults: string[] = [];
        for (let w = 480; w <= 1200; w += 40) for (const h of [420, 560, 830]) {
            const P = wvCbRun(wvPmPlacesSteps(M, S, pairs, G.of, { w, h, name: 240, wide, text })), size = { w: w / text, h: h / text };
            const N = wvPmNames(M, S, wvPmSmaller(P, text), wide.map((v) => v / text), size, [{ x: (w / 2 + 24) / text, y: h / 2 / text - 8, w: 120, h: 16 }])
                .map((n) => ({ i: n.i, x: n.x * text, y: n.y * text, w: wide[n.i], h: 14 * text }));
            if (!N.length) faults.push(`${w} x ${h}: no name`);
            for (const n of N) {
                const who = `${w} x ${h}: ${M.people[S[n.i]].last}`;
                if (n.x < 0 || n.y < 0 || n.x + n.w > w || n.y + n.h > h) faults.push(who + " cut");
                for (const o of N) if (o.i > n.i && n.x < o.x + o.w && o.x < n.x + n.w && n.y < o.y + o.h && o.y < n.y + n.h) faults.push(who + " on " + M.people[S[o.i]].last);
                for (let j = 0; j < S.length; j++) if (j !== n.i && Math.hypot(Math.max(n.x - P.x[j], 0, P.x[j] - n.x - n.w), Math.max(n.y - P.y[j], 0, P.y[j] - n.y - n.h)) < P.r[j] - 1) faults.push(who + " on the dot of " + M.people[S[j]].last);
            }
        }
        expect(faults).to.deep.equal([]);
    });

    it("the number of a mentor's other students stands beside them", () => {
        const P = place(), i = S.findIndex((p) => M.people[p].last === "Belsk");
        expect(P.folded.map((f) => f.n)).to.deep.equal([1]);
        expect(Math.abs(P.folded[0].y - P.y[i])).to.be.lessThan(1);
        expect(Math.abs(P.folded[0].x - P.x[i])).to.be.within(30, 70);
    });
});
