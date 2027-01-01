// src/modules/connections-window.ts in Node, over a few invented papers: what the filter line counts and what an empty map says.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};

describe("modules/connections-window -- what the line counts and what an empty map says", function () {
    this.timeout(60000);
    let W: any, none: () => any;
    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        for (const k of STUBS) Object.defineProperty(G, k, { value: any, configurable: true, writable: true });
        W = Object.defineProperties({}, (await import("../../src/modules/connections-window")).connectionsWindowMethods as any);
        none = (await import("../../src/lib/conn-filter")).wvCfNone;
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });

    /** A window on the paper 0 with these papers around it, `apart` of them of the user's whose references were never read. */
    const windowOn = (dots: string[], o: { apart?: number[]; view?: string; pos?: string; tiles?: string[]; kinds?: string[] } = {}): any => {
        const order = dots.map((_d, i) => i + 1), apart = new Set(o.apart || []), said: any = {};
        const R = { sig: "s", base: { order }, order: order.filter((i) => !apart.has(i)), apart, band: new Map(), dots: ["green", ...dots], direct: new Map(order.map((i) => [i, 2])), g: { n: order.length + 1 }, mid: 0, mids: [0], whole: true, find: () => -1, notes: () => 0, year: () => 2000 };
        const c: any = {
            round: R, data: {}, seeds: [], hist: { list: ["7"], at: 0 }, links: [], sims: null, alike: null, tab: "map", sel: "", topic: "", apartOff: false, chips: { inc: o.tiles || [], exc: [] }, filter: { ...none(), kinds: { inc: o.kinds || [], exc: [] } },
            pass: { sig: "", order: [], apart: [], waits: false }, n: 300, shown: [], choice: { view: o.view || "matters", pos: o.pos || "linked", dist: "ways", size: "cited" }, placed: null, run: null, hold: "", inside: new Map(), size: "wide", line: { draw: (x: any) => { said.line = x; } }, facts: { names: {}, numbers: () => undefined, get: () => null },
            papers: { busy: false, waits: false }, totals: { busy: false, said: () => ({ text: "" }) }, map: { box: { clientWidth: 668, clientHeight: 472 }, kept: () => [] }, w: {},
        };
        for (const k of ["references", "citing", "links", "backlinks"]) c.data[k] = { kind: k, count: 0, rows: [], state: "ready", busy: false };
        W._wvConnPass(c, "Norwood 2014");
        const { shown, near } = W._wvConnShownNow(c);
        c.near = near;
        c.shown = shown;
        return { c, R, said };
    };
    /** Placed: every paper but those apart has a place. */
    const settled = (x: any): any => { x.c.shown = []; x.c.placed = { key: "7", L: { at: new Map(), grp: [], x: [], y: [], X: 300, Y: 200, fit: 1, lanes: null, none: -1 }, more: null, fit: 1, scale: null }; return x; };
    const scene = (x: any, links: any[] = []): any => W._wvConnScene.call(Object.create(W, { _wvConnCenter: { value: () => "Norwood 2014" } }), x.c, links).of;
    const link = { key: "l1", internal: false, kinds: ["links"], rows: [{ title: "A note", cite: "" }], of: [7] };

    it("the filter line's kinds: an item link selected is let go of when no kind of it is shown", () => {
        const both = { ...link, key: "l2", kinds: ["links", "backlinks"] };
        const after = (sel: string, kinds: any): string => {
            const x = windowOn(["green", "ring"]), c = x.c;
            c.links = [link, both]; c.sel = sel; c.map.select = () => {};
            c.filter = { ...c.filter, kinds };
            W._wvConnPass(c, "Norwood 2014");
            return c.sel;
        };
        expect(after("l1", { inc: ["references"], exc: [] }), "References pressed").to.equal("");
        expect(after("l1", { inc: [], exc: ["links"] }), "Item Links left out").to.equal("");
        expect(after("l1", { inc: ["links"], exc: [] }), "Item Links pressed").to.equal("l1");
        expect(after("l1", { inc: [], exc: ["citing"] })).to.equal("l1");
        expect(after("l2", { inc: ["backlinks"], exc: [] }), "one of its two kinds").to.equal("l2");
        expect(after("l2", { inc: [], exc: ["links", "backlinks"] })).to.equal("");
    });
    it("What I Am Missing: the line counts the works in no library, as the cursor and the list; a tile keeps its number", () => {
        const dots = ["green", "ring", "blue", "ring", "green"], says = (x: any): any => [x.said.line.shown, x.said.line.of ?? x.said.line.total];
        const other = windowOn(dots, { tiles: ["pdf"] });
        expect(says(other)).to.deep.equal([2, 5]);
        const mine = windowOn(dots, { tiles: ["pdf"], view: "missing" });
        expect(says(mine)).to.deep.equal([0, 2]);
        expect(mine.said.line.shown).to.equal(mine.c.near.of);
        expect(mine.said.line.tiles.counts.pdf).to.equal(2);
        expect(mine.said.line.total, "the search field is about all of them").to.equal(5);
        expect(mine.c.pass.order, "what passes is not cut").to.deep.equal([1, 5]);
        expect(says(windowOn(dots, { tiles: ["web"], view: "missing" }))).to.deep.equal([2, 2]);
    });
    it("the view chosen or left: the line alone is written again, nothing is filtered again", () => {
        const x = windowOn(["green", "ring", "blue", "ring", "green"], { tiles: ["pdf"] }), pass = x.c.pass, says = (): any => [x.said.line.shown, x.said.line.of ?? x.said.line.total];
        x.c.choice = { ...x.c.choice, view: "missing" };
        x.c.say();
        expect(says()).to.deep.equal([0, 2]);
        x.c.choice = { ...x.c.choice, view: "matters" };
        x.c.say();
        expect(says()).to.deep.equal([2, 5]);
        expect(x.c.pass, "what passes is the same object").to.equal(pass);
    });

    it("only a paper apart is left, that nothing on the map cites: not “Reading…” for ever, it is among those farther away", () => {
        const x = settled(windowOn(["ring", "green"], { apart: [2], tiles: ["pdf"] })), S = scene(x);
        expect([x.c.pass.order, x.c.pass.apart]).to.deep.equal([[], [2]]);
        expect(S.spots).to.have.length(0);
        expect([S.empty, S.rest]).to.deep.equal(["rest", 1]);
        x.c.papers.busy = true;
        expect(scene(x).empty, "while it is read").to.equal("wait");
        x.c.papers.busy = false;
        x.c.placed = null;
        expect(scene(x).empty, "without its places").to.equal("wait");
        expect(scene(settled(windowOn(["ring", "green"], { apart: [2], tiles: ["pdf"], view: "missing" }))).empty, "What I Am Missing does not list it").to.equal("filter");
    });

    it("the links alone: words where the map has nothing, none where their squares are", () => {
        const at = (o: any, links: any[]): string => scene(settled(windowOn(["ring", "green"], { kinds: ["links"], ...o })), links).empty;
        expect(at({}, [link])).to.equal("");
        expect(at({}, []), "a paper without links").to.equal("filter");
        expect(at({ pos: "time" }, [link]), "by the years there are no squares").to.equal("filter");
    });
});
