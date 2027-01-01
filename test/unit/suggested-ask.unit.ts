// What is said while OpenAlex is asked for a set of papers (src/lib/oa-ask.ts) and once that has ended (src/modules/suggested-ask.ts, run for
// real in Node on invented papers): MJT 2026-12-30 17:49, "There are 3 dots, but no tooltip or popup to say what is happening", "Then
// completely disappeared, so that I have no information of what additional information was added here and for how long".
import { expect } from "chai";
import { wvL10nStub } from "../../src/lib/l10n";
import { wvOaAskLine, wvOaAskTip } from "../../src/lib/oa-ask";
import { WV_CK_DAYS, WV_CK_NONE_DAYS, wvCkFresh, wvCkUntil } from "../../src/lib/cited-keep";
import { wvSgAddedSteps, wvSgKeptDoc } from "../../src/lib/suggest";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {}, DAY = 86400000;
const run = (g: any): any => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
/** A message as its id and what is given to it. */
const words = (id: string, args?: any): string => id.replace("weavero-", "") + (args ? " " + Object.entries(args).map(([k, v]) => k + "=" + v).join(" ") : "");
const row = (key: string, near: number[] = [], citing: number[] = []): any => ({ key, near, citing, cited: [] });

describe("OpenAlex asked for a set of papers: what is said", () => {
    before(() => wvL10nStub(words));
    after(() => wvL10nStub(null));
    const ask = (o: any = {}): any => ({ way: "near", papers: 412, done: 3, all: 17, stop: false, adding: false, ...o });

    it("while it is asked: how many of how many; what is asked, what is sent, what Stop keeps", () => {
        expect(wvOaAskLine(ask())).to.equal("oaask-line step=asking done=3 count=17");
        expect(wvOaAskTip(ask()).split("\n")).to.deep.equal(["oaask-what way=near papers=412 count=17", "oaask-sent", "oaask-stop"]);
        expect(wvOaAskTip(ask({ way: "citing", papers: 9, all: 9 })).split("\n")[0]).to.equal("oaask-what way=citing papers=9 count=9");
    });
    it("the last answer is in: no longer \"asking\", nor anything about Stop", () => {
        const a = ask({ done: 17, adding: true });
        expect(wvOaAskLine(a)).to.match(/step=adding /);
        expect(wvOaAskTip(a)).to.equal("oaask-then step=adding");
    });
    it("stopped: said at once, then what came is added", () => {
        expect(wvOaAskLine(ask({ stop: true }))).to.match(/step=stopping /);
        expect(wvOaAskTip(ask({ stop: true }))).to.equal("oaask-then step=stopping");
        expect(wvOaAskLine(ask({ stop: true, adding: true }))).to.match(/step=adding /);
    });

    it("added: suggestions that were not there, by their key; not one that was there and has a second reason, nor one set aside", () => {
        const had = [row("d:a"), row("d:b")], aside = row("w:W9", [1]), now = [row("d:a", [0]), row("d:b"), row("w:W1", [0]), row("w:W2", [], [1]), row("w:W3", [0], [1]), aside];
        expect(run(wvSgAddedSteps(had, now, new Set([aside])))).to.deep.equal({ all: 3, near: 2, citing: 2 });
        expect(run(wvSgAddedSteps(now, now, new Set()))).to.deep.equal({ all: 0, near: 0, citing: 0 });
        expect(run(wvSgAddedSteps([], now, new Set())).all).to.equal(6);
    });
    it("an answer is kept 30 days, 7 when no paper cites it or OpenAlex does not have it: to the millisecond as it is read", () => {
        const at = 1.7e12;
        for (const [a, days] of [[{ at, unknown: false, count: 4 }, WV_CK_DAYS], [{ at, unknown: false, count: 0 }, WV_CK_NONE_DAYS], [{ at, unknown: true, count: 4 }, WV_CK_NONE_DAYS]] as Array<[any, number]>) {
            expect(wvCkUntil(a)).to.equal(at + days * DAY);
            expect([wvCkFresh(a, wvCkUntil(a) - 1), wvCkFresh(a, wvCkUntil(a))]).to.deep.equal([true, false]);
        }
    });

    describe("once it has ended", () => {
        let A: any, C: any, off = false;
        const files = new Map<string, string>(), at = new Date(2026, 11, 30, 12).getTime(), DOI = ["10.5555/wv-a-0", "10.5555/wv-a-1", "", "10.5555/wv-a-3"];
        const day = (t: number): string => new Date(t).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
        before(async function () {
            this.timeout(60000);   // the modules are compiled at the first import
            for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
            const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
            const set = (k: string, value: unknown): void => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); };
            set("PathUtils", { join: (...a: string[]) => a.join("/"), filename: (p: string) => p.split("/").pop() });
            set("IOUtils", { exists: async (p: string) => files.has(p), readUTF8: async (p: string) => files.get(p), getChildren: async () => [], stat: async () => ({ lastModified: 7 }) });
            set("Zotero", { locale: "en-US", Prefs: { get: (k: string) => (off && /openalex/.test(k) ? false : undefined) }, debug() {}, logError(e: unknown) { throw e; }, DataDirectory: { dir: "D" }, Libraries: { userLibraryID: 1, get: () => ({ libraryType: "user" }) },
                Weavero: { plugin: { _wvSlSteps: async (g: any) => run(g) } } });
            set("Services", any); set("Components", any);
            C = await import("../../src/modules/suggested-count");
            A = await import("../../src/modules/suggested-ask");
            // The modules imported here have a copy of their own of the messages.
            (await import("../../src/lib/l10n")).wvL10nStub(words);
        });
        after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
        beforeEach(() => { off = false; files.clear(); C.wvSgForget(); });
        /** Papers 0 and 1 answered for their similar ones, `days` ago. */
        const similar = async (...days: number[]): Promise<void> => {
            const now = Date.now();
            files.set("D/weavero/suggested/similar.jsonlz4", JSON.stringify(wvSgKeptDoc({ papers: new Map(days.map((d, i) => [DOI[i], { at: now - d * DAY, ids: [] }])), works: new Map(), gone: new Set() } as any, now)));
            await C.wvSgSimilar();
        };
        const calc = (o: any = {}): any => ({ dois: DOI, cites: new Map(), near: 0, away: "u", outs: null, rows: [row("d:a")], ...o });
        const me = (o: any = {}): any => ({ way: "citing", papers: 3, done: 3, all: 3, stop: false, adding: true, at, took: 41200, todo: [0, 1, 3], had: [row("d:a")], ...o });
        const cite = (until: number): any => ({ works: [], day: "", part: false, until });

        it("the line: how many suggestions came; its tooltip: from what, of when, until when, how long it took", async () => {
            const c = calc({ rows: [row("d:a"), row("w:W1", [], [0]), row("w:W2", [], [1])], cites: new Map([[0, cite(at + 30 * DAY + 900)], [1, cite(at + 30 * DAY)], [3, cite(at + 7 * DAY)]]) });
            const s = await A.wvSgEnded(c, me(), "", {});
            expect(s.text).to.equal("suggested-added count=2");
            expect(s.tip.split("\n")).to.deep.equal(["suggested-added count=2", "suggested-added-way way=citing count=2 papers=3", "suggested-kept date=" + day(at) + " until=" + day(at + 30 * DAY),
                "suggested-kept-none count=1 date=" + day(at) + " until=" + day(at + 7 * DAY), "suggested-took unit=seconds count=41"]);
        });
        it("nothing new: said; similar papers, kept 30 days; minutes", async () => {
            await similar(0, 0);
            const now = Date.now(), s = await A.wvSgEnded(calc({ near: 2 }), me({ way: "near", at: now, took: 125000, todo: [0, 1] }), "", {});
            expect(s.text).to.equal("suggested-added count=0");
            expect(s.tip.split("\n").slice(1)).to.deep.equal(["suggested-added-way way=near count=0 papers=2", "suggested-kept date=" + day(now) + " until=" + day(now + 30 * DAY), "suggested-took unit=minutes count=2"]);
        });
        it("stopped, or refused: that is the line, what was added all the same is in the tooltip", async () => {
            const c = calc({ rows: [row("d:a"), row("w:W1", [], [0])], cites: new Map([[0, cite(at + 30 * DAY)]]) });
            const s = await A.wvSgEnded(c, me({ stop: true, done: 1 }), "", {}), f = await A.wvSgEnded(c, me({ done: 1 }), "REFUSED", {});
            expect([s.text, s.tip.split("\n")[1]]).to.deep.equal(["suggested-stopped done=1 count=3", "suggested-added count=1"]);
            expect([f.text, ...f.tip.split("\n").slice(0, 2)]).to.deep.equal(["REFUSED", "REFUSED", "suggested-added count=1"]);
        });
        it("stopped before any answer: no date of an answer", async () => {
            const s = await A.wvSgEnded(calc(), me({ stop: true, done: 0 }), "", {});
            expect(s.tip).to.not.match(/kept/);
        });

        it("nothing left to ask: from when it can be asked again, the first answer to expire of either way", async () => {
            await similar(10, 3);
            const now = Date.now(), none = "suggested-ask-all\nsuggested-ask-from date=";
            expect(A.wvSgAskedAll(calc())).to.equal(none + day(now + 20 * DAY));
            expect(A.wvSgAskedAll(calc({ cites: new Map([[3, cite(now + 5 * DAY)]]) }))).to.equal(none + day(now + 5 * DAY));
        });
        it("nothing that can be asked: why", () => {
            expect(A.wvSgAskedAll(calc({ dois: ["", ""] }))).to.equal("suggested-reason-ask can=never");
            off = true;
            expect(A.wvSgAskedAll(calc())).to.equal("suggested-reason-ask can=never");
        });

        it("stopped while a paper is asked for: answered papers are counted, not that one", async () => {
            const m = me({ done: 0 }), c = calc();
            const P = { _wvRefsItemLoad: async () => ({ id: 1 }), _wvCbOnlineLoad: async () => { if (m.done === 1) m.stop = true; return true; }, _wvCbOnlineState: () => undefined,
                _wvCbKeptOf: async () => (m.stop ? null : { works: [], date: "2026-12-30", part: false, unknown: false, at, count: 2 }) };
            let ticks = 0;
            c.set = { papers: DOI.map((_d, i) => ({ ids: [i] })) }; c.lib = { itemOf: () => null };
            await A.wvSgAskCiting(P, c, m, () => ticks++);
            expect([m.done, ticks, Array.from(c.cites.keys())]).to.deep.equal([1, 1, [0]]);
            expect(c.cites.get(0).until).to.equal(at + 30 * DAY);
        });
    });
});
