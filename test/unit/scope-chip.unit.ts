// Node-tier unit tests for src/lib/scope-chip.ts: the state after a click or an Alt+click on a count chip.
import { expect } from "chai";
import { wvScopeNext, wvScopeOn, wvScopePass } from "../../src/lib/scope-chip";

describe("lib/scope-chip — the next state", () => {
    const run = (...presses: string[]) => presses.reduce((st, p) => wvScopeNext(st, p.replace("alt ", ""), p.startsWith("alt ")), { inc: [], exc: [] } as { inc: string[]; exc: string[] });

    it("a click shows a kind alone, another click adds one, again takes it out", () => {
        expect(run("a")).to.deep.equal({ inc: ["a"], exc: [] });
        expect(run("a", "b")).to.deep.equal({ inc: ["a", "b"], exc: [] });
        expect(run("a", "b", "a")).to.deep.equal({ inc: ["b"], exc: [] });
        expect(run("a", "a")).to.deep.equal({ inc: [], exc: [] });
    });
    it("Alt+click hides one; each gesture replaces the other's state", () => {
        expect(run("alt a")).to.deep.equal({ inc: [], exc: ["a"] });
        expect(run("alt a", "alt a")).to.deep.equal({ inc: [], exc: [] });
        expect(run("alt a", "a")).to.deep.equal({ inc: ["a"], exc: [] });
        expect(run("a", "alt a")).to.deep.equal({ inc: [], exc: ["a"] });
    });
    it("showing a hidden kind leaves the other hidden ones hidden", () => {
        expect(run("alt a", "alt b", "a")).to.deep.equal({ inc: ["a"], exc: ["b"] });
    });
});

describe("lib/scope-chip — which papers pass", () => {
    /** Every kind, here and in another library only ("*"): those that pass. */
    const pass = (inc: string[], exc: string[] = []) => ["pdf", "pdf*", "nopdf", "web"].filter((p) => wvScopePass({ inc, exc }, p.replace("*", ""), p.endsWith("*"))).join(" ");

    it("none pressed: all; lit ones are alternatives; a hidden one is out", () => {
        expect([pass([]), pass(["pdf"]), pass(["pdf", "web"]), pass([], ["pdf"]), pass(["pdf"], ["web"])])
            .to.deep.equal(["pdf pdf* nopdf web", "pdf pdf*", "pdf pdf* web", "nopdf web", "pdf pdf*"]);
        expect([wvScopeOn({ inc: [], exc: [] }), wvScopeOn({ inc: ["pdf"], exc: [] }), wvScopeOn({ inc: [], exc: ["web"] })]).to.deep.equal([false, true, true]);
    });
    it("only in another library: asked on its own, whatever the kind", () => {
        expect([pass(["away"]), pass(["pdf", "away"]), pass(["web", "away"]), pass([], ["away"]), pass(["pdf"], ["away"])])
            .to.deep.equal(["pdf*", "pdf*", "", "pdf nopdf web", "pdf"]);
    });
});
