// Node-tier tests for the ignored-errors ratchet (scripts/check-ignored-lib.mjs, `npm run check:ignored`; no
// Zotero): every way of ignoring an error completely, what is not one, and the reason that takes one out.
import { expect } from "chai";
import { ignoredErrors, judge } from "../../scripts/check-ignored-lib.mjs";

const kinds = (src: string): string => ignoredErrors(src).map((x: { kind: string }) => x.kind).join(" ");

describe("check:ignored, what counts", () => {
    const cases: Array<[string, string]> = [
        // a try's catch
        ["try { f(); } catch (e) {}", "catch"],
        ["try { f(); } catch {}", "catch"],
        ["try { f(); } catch(e){ }", "catch"],
        ["try { f(); }\ncatch (e: unknown) {\n}", "catch"],
        ["try { f(); } catch (e) { /* gone */ }", "catch"],
        ["try { f(); } catch (e) {\n    // the panel is closed\n}", "catch"],
        ["try { f(); } catch (e) { ; }", "catch"],
        ["try { f(); } catch (e) { void e; }", "catch"],
        ["try { f(); } catch (e) { e; }", "catch"],
        ["try { f(); } catch (e) { return; }", "catch"],
        ["try { f(); } catch (e) { return undefined; }", "catch"],
        ["try { f(); } catch (e) { return }", "catch"],
        ["for (;;) { try { f(); } catch (e) { continue; } }", "catch"],
        ["a: for (;;) { try { f(); } catch (e) { continue a; } }", "catch"],
        ["for (;;) { try { f(); } catch (e) { break; } }", "catch"],
        ["try { f(); } catch (e) {} finally { g(); }", "catch"],
        ["try { try { f(); } catch (e) {} } catch (e2) {}", "catch catch"],
        ["const s = `${(() => { try { return f(); } catch (e) {} })()}`;", "catch"],
        // a promise's
        ["p.catch(() => {});", "promise"],
        ["p.catch((e) => {});", "promise"],
        ["p.catch(e => {})", "promise"],
        ["p.catch((_e: unknown): void => { /* late */ });", "promise"],
        ["p.catch(function () {});", "promise"],
        ["p.catch(function (e) { return; });", "promise"],
        ["p.catch(async () => {});", "promise"],
        ["p.catch(() => undefined);", "promise"],
        ["p.catch(() => void 0);", "promise"],
        ["p.catch(() => null);", "promise"],
        ["p.catch(() => false);", "promise"],
        ["p.catch(() => \"\");", "promise"],
        ["p.catch(() => []);", "promise"],
        ["p.catch(() => ({}));", "promise"],
        ["p.catch(() => { return null; });", "promise"],
        ["p.catch(noop);", "promise"],
        ["p\n    .then(f)\n    .catch(() => {});", "promise"],
        ["p.then(f, () => {});", "promise"],
        ["p.then(() => { f(1, 2); }, () => {});", "promise"],
        ["p.then(() => {}, () => {});", "promise"],
        // a promise dropped
        ["void f();", "void"],
        ["void this.save(a, { b: 1 });", "void"],
        ["void (async () => { await f(); })();", "void"],
        ["void p.then((x) => { g(x); });", "void"],
        ["void p.finally(() => {});", "void"],
        ["on(() => void f());", "void"],
        ["void map.get(id)!.run<string>(2);", "void"],
        ["void a?.b?.();", "void"],
        ["void p.catch(() => {});", "promise"],
        ["void p.catch(() => {}).then(f);", "void promise"],
        // not one
        ["try { f(); } catch (e) { Zotero.logError(e); }", ""],
        ["try { f(); } catch (e) { return null; }", ""],
        ["try { f(); } catch (e) { return \"\"; }", ""],
        ["try { f(); } catch (e) { x = 1; }", ""],
        ["try { f(); } catch (e) { throw e; }", ""],
        ["try { f(); } catch (e) { g(); }", ""],
        ["p.catch((e) => Zotero.logError(e));", ""],
        ["p.catch((e) => { fail = true; });", ""],
        ["p.catch(h);", ""],
        ["p.catch(() => g());", ""],
        ["p.then(() => {});", ""],
        ["p.then(f, (e) => { say(e); });", ""],
        ["void p.catch((e) => say(e));", ""],
        ["void p.then(f, (e) => say(e));", ""],
        ["void p.then(f).catch(h).finally(() => {});", ""],
        ["void el.offsetWidth;", ""],
        ["void el.getBoundingClientRect();", ""],
        ["void win.getComputedStyle(el).width;", ""],
        ["function f(x: () => void): void {}", ""],
        ["let f: (() => void) | null = null, g: Promise<void>;", ""],
        ["return void 0;", ""],
        ["interface A { stop(): void; go: () => void }", ""],
        // prose and text
        ["// try { f(); } catch (e) {}", ""],
        ["const s = \"try {} catch (e) {}\", t = `p.catch(() => {})`;", ""],
    ];
    for (const [src, want] of cases) it(JSON.stringify(src) + " -> " + (want || "nothing"), () => { expect(kinds(src)).to.equal(want); });

    it("gives the line of each", () => {
        expect(ignoredErrors("a();\ntry { f(); }\ncatch (e) {}\nvoid g();")).to.deep.equal([{ kind: "catch", line: 3 }, { kind: "void", line: 4 }]);
    });
});

describe("check:ignored, the reason that takes a place out", () => {
    const cases: Array<[string, string]> = [
        ["try { f(); } catch (e) {}   // ignored: the window is closing", ""],
        ["// ignored: the file may be gone\ntry { f(); } catch (e) {}", ""],
        ["/* ignored: the file may be gone */\nvoid f();", ""],
        ["// ignored: the file may be gone,\n// and nobody waits for it\ntry { f(); } catch (e) {}", ""],
        ["try { f(); }\ncatch (e) {\n    // ignored: the window is closing\n}", ""],
        ["p.catch(() => { /* ignored: the caller has shown it */ });", ""],
        // no reason, or not one the check can read
        ["try { f(); } catch (e) {}   // ignored", "catch"],
        ["try { f(); } catch (e) {}   // ignored:", "catch"],
        ["try { f(); } catch (e) {}   // ignored: yes", "catch"],
        ["try { f(); } catch (e) { /* ignored: */ }", "catch"],
        ["try { f(\"ignored: two words\"); } catch (e) {}", "catch"],
        // the one of another place
        ["f();   // ignored: the window is closing\ntry { f(); } catch (e) {}", "catch"],
        ["// ignored: the window is closing\nf();\ntry { f(); } catch (e) {}", "catch"],
    ];
    for (const [src, want] of cases) it(JSON.stringify(src) + " -> " + (want || "nothing"), () => { expect(kinds(src)).to.equal(want); });
});

describe("check:ignored, a run against the baseline", () => {
    const base = { total: 5, files: { "src/a.ts": 3, "src/b.ts": 2 } };
    it("a file that goes up, one that is new", () => {
        const j = judge(base, { total: 7, files: { "src/a.ts": 4, "src/b.ts": 2, "src/c.ts": 1 } });
        expect(j.up).to.deep.equal(["  src/a.ts: 3 -> 4 (+1)", "  src/c.ts: 0 -> 1 (+1)"]);
        expect([j.raised, j.moved]).to.deep.equal([true, false]);
    });
    it("one repaired does not pay for a new one elsewhere", () => {
        const j = judge(base, { total: 5, files: { "src/a.ts": 2, "src/b.ts": 3 } });
        expect([j.up.length, j.down.length, j.raised, j.moved]).to.deep.equal([1, 1, false, true]);
    });
    it("lower, the same, and no baseline yet", () => {
        expect(judge(base, { total: 3, files: { "src/a.ts": 3 } })).to.deep.equal({ up: [], down: ["  src/b.ts: 2 -> 0 (-2)"], raised: false, moved: false });
        expect(judge(base, base)).to.deep.equal({ up: [], down: [], raised: false, moved: false });
        expect(judge(null, base)).to.deep.equal({ up: [], down: [], raised: false, moved: false });
    });
});
