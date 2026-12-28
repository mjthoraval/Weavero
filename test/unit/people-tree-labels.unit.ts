// The family tree's edge labels (src/lib/people-tree.ts wvLtLabelEnds, wvLtPlaceLabels). The master 2026-12-22 19:55, on a large
// real tree: labels of a mentor's several students stacked under the mentor's card, a line through them, "nothing says which
// label belongs to which student", one hidden under the next generation's card. Invented people.
import { expect } from "chai";
import { wvLtBounds, wvLtLabelEnds, wvLtLayout, wvLtPlaceLabels } from "../../src/lib/people-tree";
import type { WvLtEdge, WvLtGraph, WvLtLabelSpot, WvLtLayout, WvLtType } from "../../src/lib/people-tree";

// 16 px: a drawn line under Ubuntu (Noto Sans, 10.5 px).
const W = 220, H = 58, GX = 18, GY = 48, TOP = 12, BOTTOM = 4;
const E = (mentor: string, trainee: string, type: WvLtType, years = ""): WvLtEdge => ({ mentor, trainee, type, years } as WvLtEdge);
const graph = (edges: WvLtEdge[], more: Partial<WvLtGraph> = {}): WvLtGraph => ({ mentorsOf: (k) => edges.filter((e) => e.trainee === k), traineesOf: (k) => edges.filter((e) => e.mentor === k), ...more });
const lay = (edges: WvLtEdge[], focus: string, more?: Partial<WvLtGraph>) => wvLtLayout(graph(edges, more), focus, { up: 4, down: 3, w: W, h: H, gx: GX, gy: GY });

/** Ostrander trained four people, in four ways; Ashgrove, one of them, also trained Brackenbury, another; Fennimore had all four. */
const FOUR: WvLtEdge[] = [
    E("ostrander", "ashgrove", "phd", "1949"), E("ostrander", "brackenbury", "postdoc", "1954"), E("ostrander", "corwin", "research", "1961"), E("ostrander", "dunmore", "ra", "1929"),
    E("ashgrove", "brackenbury", "phd", "1950"),
    E("ashgrove", "fennimore", "phd", "1980"), E("brackenbury", "fennimore", "postdoc", "1982"), E("corwin", "fennimore", "research", "1984"), E("dunmore", "fennimore", "ra", "1975"),
];
const NAMES: Record<WvLtType, string> = { phd: "PhD", postdoc: "Postdoc until", research: "Research scientist until", ra: "Research assistant until", other: "Trainee" };

const place = (l: WvLtLayout, text = (e: WvLtEdge, named: boolean) => NAMES[e.type] + " " + e.years + (named ? " (" + e.mentor + ")" : "")) => {
    const ends = wvLtLabelEnds(l.edges);
    const items = l.edges.map((e, i) => ({ edge: e, at: ends[i].at, text: text(e, ends[i].named), w: text(e, ends[i].named).length * 5.5 }));
    const spots = wvLtPlaceLabels(items, l, { w: W, gy: GY }, { top: TOP, bottom: BOTTOM });
    return items.map((it, i) => ({ ...it, ...spots[i], id: it.edge.mentor + ">" + it.edge.trainee, named: ends[i].named }));
};
interface R { x0: number; x1: number; y0: number; y1: number }
const rect = (s: WvLtLabelSpot): R => ({ x0: s.x, x1: s.x + s.w, y0: s.y - TOP, y1: s.y + BOTTOM });
const over = (a: R, b: R) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
/** No label on a card, on another label, or -- `lines` -- on a line that goes down, across and down. */
const free = (l: WvLtLayout, all: ReturnType<typeof place>, lines = true) => {
    all.forEach((p, i) => {
        for (const n of l.nodes) expect(over(rect(p), { x0: n.x, x1: n.x + W, y0: n.y, y1: n.y + n.h }), p.id + " under " + n.key).to.equal(false);
        for (const q of all.slice(i + 1)) expect(over(rect(p), rect(q)), p.id + " on " + q.id).to.equal(false);
        for (const e of lines ? l.edges.filter((x) => x.y2 > x.y1) : []) {
            for (const s of [{ x0: e.x1, x1: e.x1, y0: e.y1, y1: e.ym }, { x0: Math.min(e.x1, e.x2), x1: Math.max(e.x1, e.x2), y0: e.ym, y1: e.ym }, { x0: e.x2, x1: e.x2, y0: e.ym, y1: e.y2 }]) {
                expect(p.x < s.x1 + 0.1 && s.x0 - 0.1 < p.x + p.w && p.y - TOP < s.y1 + 0.1 && s.y0 - 0.1 < p.y + BOTTOM, p.id + " crossed by " + e.mentor + ">" + e.trainee).to.equal(false);
            }
        }
    });
};

describe("the family tree's labels", () => {
    it("a mentor of four, above the person in the middle: each label over its own student, not under the mentor", () => {
        const l = lay(FOUR, "fennimore"), all = place(l), of = (id: string) => all.find((p) => p.id === id)!;
        expect(l.edges.filter((e) => e.mentor === "ostrander"), "fixture: four lines from one card").to.have.length(4);
        for (const t of ["ashgrove", "brackenbury", "corwin", "dunmore"]) {
            const p = of("ostrander>" + t);
            expect(p.at, t).to.equal("trainee");
            expect(Math.min(Math.abs(p.x - p.edge.x2), Math.abs(p.x + p.w - p.edge.x2)), t + ": beside its line").to.equal(5);
            expect(p.y, t + ": just over the card").to.be.within(p.edge.ym + TOP, p.edge.y2);
        }
        free(l, all);
        expect(all.filter((p) => p.over)).to.deep.equal([]);
    });

    // Fennimore: Ashgrove has another student, the three others have none -- all four labels over Fennimore, none under a mentor
    // (the master 2026-12-22 20:31: the same "PhD 1960" under one mentor and over the student "reads as a repeat").
    it("a student of several mentors, one of whom has others too: every label over the student, each names its mentor; no other label does", () => {
        const all = place(lay(FOUR, "fennimore"));
        expect(all.filter((p) => p.named).map((p) => p.id).sort()).to.deep.equal(["ashgrove>brackenbury", "ashgrove>fennimore", "brackenbury>fennimore", "corwin>fennimore", "dunmore>fennimore", "ostrander>brackenbury"]);
        expect(all.filter((p) => p.at === "mentor").map((p) => p.id)).to.deep.equal([]);
        const two = place(lay([E("a", "x", "phd", "1960"), E("b", "x", "phd", "1960"), E("b", "y", "postdoc", "1995"), E("x", "y", "phd", "1990")], "y")).filter((p) => p.edge.trainee === "x");
        expect(two.map((p) => [p.at, p.text]), "the same year from both").to.deep.equal([["trainee", "PhD 1960 (a)"], ["trainee", "PhD 1960 (b)"]]);
        expect(all.find((p) => p.id === "ashgrove>brackenbury")!.text).to.equal("PhD 1950 (ashgrove)");
    });

    it("two labels over one card: one line each, the gap over that row one line higher; four over the one below: three", () => {
        const l = lay(FOUR, "fennimore"), y = (k: string) => l.nodes.find((n) => n.key === k)!.y, all = place(l);
        expect(y("brackenbury") - (y("ostrander") + H)).to.equal(GY + 17);
        expect(y("fennimore") - (y("brackenbury") + H)).to.equal(GY + 3 * 17);
        const two = all.filter((p) => p.edge.trainee === "brackenbury");
        expect(two.map((p) => p.edge.y2 - p.y).sort((a, b) => a - b)).to.deep.equal([6, 23]);
        expect(two.map((p) => p.x - p.edge.x2)).to.deep.equal([5, 5]);
    });

    // The master 2026-12-22 20:01: "a curved line from a mentor to a far card starts at the card's corner and runs through its
    // first label".
    it("a curve to a far card of the same row, from a mentor of one: the label on the side the curve does not take; the student's other label names its mentor", () => {
        const row = ["b", "c", "d", "e", "g"].map((k) => E("m", k, "phd", "2001"));
        const l = lay([...row, E("a", "m", "phd", "1949"), E("a2", "m", "phd", "1950"), E("b", "g", "phd", "1963")], "m"), all = place(l), p = all.find((x) => x.id === "b>g")!;
        expect(p.edge.y2, "fixture: not a lower card").to.be.at.most(p.edge.y1);
        expect([p.at, p.named]).to.deep.equal(["mentor", false]);
        expect(all.filter((x) => x.edge.trainee === "g" && x !== p).map((x) => [x.at, x.text])).to.deep.equal([["trainee", "PhD 2001 (m)"]]);
        expect(p.edge.x2, "fixture: the far card is to the right").to.be.above(p.edge.x1 + 2 * W);
        expect(p.x + p.w, "so the label is to the left").to.equal(p.edge.x1 - 5);
        // (Two generations up: past them, y is not the mentor three rows higher.)
        const only = wvLtLayout(graph([E("a", "m", "phd", "1949"), E("x", "a", "phd", "1920"), E("m", "y", "phd", "1990"), E("m", "z", "phd", "1992"), E("y", "x", "other", "1995")]), "m", { up: 2, down: 1, w: W, h: H, gx: GX, gy: GY }), q = place(only).find((x) => x.id === "y>x")!;
        expect(q.edge.y2, "fixture: a card higher up").to.be.below(q.edge.y1);
        expect(q.at).to.equal("mentor");
        for (const [g, ps] of [[l, all], [only, place(only)]] as Array<[WvLtLayout, ReturnType<typeof place>]>) { free(g, ps); expect(ps.filter((s) => s.over).map((s) => s.id)).to.deep.equal([]); }
    });

    it("a large tree: no label hidden, none on another", () => {
        const edges: WvLtEdge[] = [], T: WvLtType[] = ["phd", "postdoc", "research", "ra"], up = ["m0", "m1", "m2"];
        const add = (a: string, b: string) => edges.push(E(a, b, T[edges.length % 4], String(1900 + edges.length)));
        for (const m of up) add(m, "me");
        for (let i = 0; i < 6; i++) add("g" + i, up[i % 3]);
        for (let i = 0; i < 6; i++) add("h" + i, "g" + (i % 4));
        add("h0", "g3"); add("h0", "m1"); add("h0", "m2"); add("m0", "m2"); add("g0", "g5");
        for (let i = 0; i < 43; i++) add("me", "t" + i);
        for (let i = 0; i < 43; i += 7) add(up[i % 3], "t" + i);
        const l = lay(edges, "me"), all = place(l);
        expect(all).to.have.length(edges.length);
        free(l, all, false);
        expect(all.filter((p) => p.over).map((p) => p.id), "a line behind").to.deep.equal([]);
    });

    it("the same four below the person in the middle", () => {
        const l = lay(FOUR, "ostrander"), all = place(l);
        free(l, all);
        for (const p of all.filter((x) => x.edge.mentor === "ostrander")) expect(p.at, p.id).to.equal("trainee");
    });

    it("mentors with one student each keep their label under their own card, where the student's end would mix them", () => {
        const l = lay([E("a", "x", "phd", "1990"), E("b", "x", "postdoc", "1995"), E("x", "y", "phd", "2005"), E("x", "z", "phd", "2008")], "x"), all = place(l);
        expect(all.map((p) => [p.id, p.at, p.named])).to.deep.equal([["a>x", "mentor", false], ["b>x", "mentor", false], ["x>y", "trainee", false], ["x>z", "trainee", false]]);
        expect(all.map((p) => [p.x - (p.at === "mentor" ? p.edge.x1 : p.edge.x2), p.at === "mentor" ? p.y - p.edge.y1 : p.edge.y2 - p.y]), "right of the line; 13 px under, 6 px over").to.deep.equal([[5, 13], [5, 13], [5, 6], [5, 6]]);
        free(l, all);
    });

    it("the right side taken: the left one; the \"+N\" is no place either", () => {
        const wide = (e: WvLtEdge) => (e.trainee === "y" ? "x".repeat(44) : "PhD 2008");
        const l = lay([E("x", "y", "phd", "2005"), E("x", "z", "phd", "2008")], "x");
        // y's label is 242 px long, more than the 238 px to z's line: left of its own line instead.
        const y = place(l, wide).find((p) => p.id === "x>y")!;
        expect(y.w).to.equal(242);
        expect(y.x + y.w).to.equal(y.edge.x2 - 5);
        expect(y.over).to.equal(false);
        const m = lay([E("a", "x", "phd", "1990")], "x", { moreMentors: (k) => (k === "x" ? 3 : 0), moreTrainees: () => 0 });
        const p = place(m, () => "x".repeat(16))[0];
        expect(p.x).to.equal(p.edge.x1 + 5);
        free(m, [p]);
    });

    it("no place without a line: no card, no label, and the ground behind it", () => {
        const l = lay(FOUR, "fennimore"), e = l.edges.find((x) => x.mentor === "ostrander" && x.trainee === "corwin")!;
        // A line down the whole gap at each side of Corwin's.
        const wall = (dx: number) => ({ ...e, x1: e.x2 + dx, x2: e.x2 + dx }), walls = { nodes: l.nodes, edges: [...l.edges, wall(-20), wall(20)] };
        const at = (edges: WvLtLayout["edges"]) => wvLtPlaceLabels([{ edge: e, at: "trainee", text: "PhD 1961", w: 44 }], { nodes: l.nodes, edges }, { w: W, gy: GY }, { top: TOP, bottom: BOTTOM })[0];
        expect(at(l.edges).over, "fixture: free without them").to.equal(false);
        const p = at(walls.edges);
        expect([p.x - e.x2, e.y2 - p.y, p.over]).to.deep.equal([5, 6, true]);
    });

    it("not measured: 5.9 px a character", () => {
        const l = lay([E("a", "x", "phd", "1990")], "x");
        expect(wvLtPlaceLabels([{ edge: l.edges[0], at: "mentor", text: "PhD 1990" }], l, { w: W, gy: GY })[0].w).to.be.closeTo(47.2, 0.01);
    });

    // The master 2026-12-22 21:20: "Research assistant until 1929 (Qui" -- the drawing was as wide as its cards.
    it("the drawing holds a label that goes past the last card, on either side; without one it is as wide as its cards", () => {
        const l = lay(FOUR, "fennimore"), all = place(l), b = wvLtBounds(l, all, { top: TOP, bottom: BOTTOM });
        const far = Math.max(...all.map((p) => p.x + p.w));
        expect(far, "fixture: a label past the last card").to.be.above(l.maxX);
        expect(b).to.deep.equal({ minX: l.minX, minY: l.minY, maxX: far, maxY: l.maxY });
        const s = { x: l.minX - 40, y: l.minY - 5, w: 30, left: true, over: false };
        expect(wvLtBounds(l, [s], { top: TOP, bottom: BOTTOM })).to.deep.equal({ minX: l.minX - 40, minY: l.minY - 5 - TOP, maxX: l.maxX, maxY: l.maxY });
        expect(wvLtBounds(l, [])).to.deep.equal({ minX: l.minX, minY: l.minY, maxX: l.maxX, maxY: l.maxY });
    });
    it("over a card with a \"+N\": left of the line; without one, right of it", () => {
        const at = (more: number) => {
            const l = lay([E("a", "x", "phd", "1990")], "x", { moreMentors: (k) => (k === "x" ? more : 0) });
            const s = wvLtPlaceLabels([{ edge: l.edges[0], at: "trainee", text: "PhD 1990", w: 88 }], l, { w: W, gy: GY }, { top: TOP, bottom: BOTTOM })[0];
            return [s.x, s.y, s.left];
        };
        expect(at(0)).to.deep.equal([5, -6, false]);
        expect(at(3)).to.deep.equal([-93, -6, true]);
    });
    it("every place beside the line taken: beyond the crossing line, then away from the card", () => {
        const l = lay([E("a", "x", "phd", "1990")], "x");
        const at = (end: "mentor" | "trainee", n: number) => wvLtPlaceLabels(Array.from({ length: n }, () => ({ edge: l.edges[0], at: end, text: "PhD 1990", w: 44 })), l, { w: W, gy: GY }, { top: TOP, bottom: BOTTOM }).map((s) => [s.x, s.y]);
        expect(at("mentor", 3)).to.deep.equal([[5, -35], [-49, -35], [5, -11]]);
        expect(at("trainee", 5)).to.deep.equal([[5, -6], [-49, -6], [5, -31], [-49, -31], [5, -118]]);
    });
    it("a curve up to a far card: its label stays under its own mentor, on the side the curve does not take", () => {
        const l = wvLtLayout(graph([...["b", "c", "d", "e", "g"].map((k) => E("m", k, "phd", "2001")), E("a", "m", "phd", "1949"), E("a2", "m", "phd", "1950"), E("b", "a2", "other", "1945")]), "m", { up: 1, down: 1, w: W, h: H, gx: GX, gy: GY });
        const p = place(l).find((x) => x.id === "b>a2")!;
        expect(p.edge.y2, "fixture: a card higher up").to.be.below(p.edge.y1);
        expect([p.at, p.x + p.w - p.edge.x1, p.y - p.edge.y1]).to.deep.equal(["mentor", -5, 13]);
    });
    it("the one student of the person in the middle: the label over the student", () => {
        expect(place(lay([E("x", "y", "phd", "2005")], "x")).map((p) => [p.id, p.at, p.named])).to.deep.equal([["x>y", "trainee", false]]);
    });
    it("a label under the last row: the drawing goes down to its measured depth", () => {
        const l = lay([E("x", "y", "phd", "2005")], "x");
        expect(wvLtBounds(l, [{ x: l.minX, y: l.maxY + 13, w: 30, left: true, over: false }], { top: TOP, bottom: BOTTOM }).maxY).to.equal(l.maxY + 17);
    });
});
