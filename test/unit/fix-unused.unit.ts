// Node-tier unit tests for scripts/fix-unused-lib.mjs (scripts/fix-unused.mjs): what it does with each kind of name that
// `tsc --noUnusedLocals --noUnusedParameters` reports ("Yes to all" tidy-up of 2026-11-29). Each case
// is a small source, the place tsc would report, and the text the tool leaves (or "manual").
import { expect } from "chai";
import { decide, applyEdits, parseDiagnostics, isPure } from "../../scripts/fix-unused-lib.mjs";
import { parseSync } from "oxc-parser";

/** Run the tool's decision on the FIRST `name` at or after the marker `@` in `src` (the marker removed). */
function fix(srcWithMarker: string, name: string): { kind: string; out: string } {
    const at = srcWithMarker.indexOf("@");
    const src = srcWithMarker.slice(0, at) + srcWithMarker.slice(at + 1);
    const before = src.slice(0, at);
    const line = before.split("\n").length;
    const col = at - before.lastIndexOf("\n");
    const r = decide(src, parseSync("t.ts", src).program, { file: "t.ts", line, col, name });
    if (!r.edit) return { kind: r.kind === "manual" ? "manual" : r.kind, out: src };
    return { kind: r.kind, out: applyEdits(src, [r.edit]).text };
}

describe("scripts/fix-unused -- the mechanical part of the noUnused clean-up", () => {
    it("reads tsc's TS6133 lines, and only those", () => {
        const t = "src/a.ts(3,7): error TS6133: 'x' is declared but its value is never read.\nsrc/b.ts(1,1): error TS2322: nope.\n";
        expect(parseDiagnostics(t)).to.deep.equal([{ file: "src/a.ts", line: 3, col: 7, name: "x" }]);
    });

    describe("imports", () => {
        it("one name of several goes, with its comma", () => {
            expect(fix('import { a, @b, c } from "./m";\nuse(a, c);\n', "b")).to.deep.equal({ kind: "import", out: 'import { a, c } from "./m";\nuse(a, c);\n' });
        });
        it("the last name goes with the comma before it", () => {
            expect(fix('import { a, @b } from "./m";\nuse(a);\n', "b").out).to.equal('import { a } from "./m";\nuse(a);\n');
        });
        it("a lone name takes its whole line", () => {
            expect(fix('import { x } from "./y";\nimport { @b } from "./m";\nuse(x);\n', "b").out).to.equal('import { x } from "./y";\nuse(x);\n');
        });
        it("a name on a line of its own in a long import leaves no blank line", () => {
            expect(fix('import {\n    a,\n    @b,\n    c,\n} from "./m";\n', "b").out).to.equal('import {\n    a,\n    c,\n} from "./m";\n');
        });
    });

    describe("parameters: renamed, never removed (a hook still passes them in place)", () => {
        it("an arrow's first parameter", () => {
            expect(fix("const ids = xs.map((@o, i) => i);\n", "o")).to.deep.equal({ kind: "param", out: "const ids = xs.map((_o, i) => i);\n" });
        });
        it("a typed parameter with a default keeps both", () => {
            expect(fix("function f(@ev: any = null, ctx: any) { return ctx; }\n", "ev").out).to.equal("function f(_ev: any = null, ctx: any) { return ctx; }\n");
        });
        it("Mocha's done keeps the function's length", () => {
            expect(fix("it('x', function (@done) { ok(); });\n", "done").out).to.equal("it('x', function (_done) { ok(); });\n");
        });
        it("a destructured parameter's property leaves the pattern", () => {
            expect(fix("function s({ @id, version }) { return version; }\n", "id").out).to.equal("function s({ version }) { return version; }\n");
        });
        it("not when _name is taken in the function", () => {
            expect(fix("function f(@a, _a) { return _a; }\n", "a").kind).to.equal("manual");
        });
    });

    describe("locals", () => {
        it("a pure value: the statement goes", () => {
            expect(fix("function f() {\n    const @self = this;\n    return 1;\n}\n", "self")).to.deep.equal({ kind: "pure", out: "function f() {\n    return 1;\n}\n" });
        });
        it("a call that builds into a parent: the call stays", () => {
            expect(fix("function f() {\n    const @lbl = wvHtmlEl(doc, \"span\", undefined, t, chip);\n}\n", "lbl")).to.deep.equal({ kind: "call", out: "function f() {\n    wvHtmlEl(doc, \"span\", undefined, t, chip);\n}\n" });
        });
        it("a property read is left to a person (a reflow or a throw may be the point)", () => {
            expect(fix("try { const @_reflow = row.offsetWidth; } catch (_) {}\n", "_reflow").kind).to.equal("manual");
        });
        it("a call that only reads is left to a person", () => {
            expect(fix("function f() {\n    const @a = el.getAttribute(\"x\");\n}\n", "a").kind).to.equal("manual");
        });
        it("a name written again later is left to a person", () => {
            expect(fix("function f() {\n    let @x = 0;\n    x = 2;\n}\n", "x").kind).to.equal("manual");
        });
        it("a comment above is left to a person (it would describe nothing)", () => {
            expect(fix("// the X glyph\nconst @X = \"<svg/>\";\n", "X").kind).to.equal("manual");
        });
        it("one pure declarator of several", () => {
            expect(fix("const tw = w, @tZ = Z;\nuse(tw);\n", "tZ").out).to.equal("const tw = w;\nuse(tw);\n");
        });
        it("a loop's array pattern: a hole, or the trailing element dropped", () => {
            expect(fix("for (const [@name, tree] of trees()) use(tree);\n", "name").out).to.equal("for (const [, tree] of trees()) use(tree);\n");
            expect(fix("for (const [k, @v] of m) use(k);\n", "v").out).to.equal("for (const [k] of m) use(k);\n");
        });
    });

    it("isPure: literals, names, functions and their plain containers only", () => {
        const expr = (s: string) => (parseSync("t.ts", "(" + s + ");").program.body[0] as any).expression;
        expect(isPure(expr("[1, 'a', x, () => 1, { a: 1 }]"))).to.equal(true);
        expect(isPure(expr("a.b"))).to.equal(false);
        expect(isPure(expr("f()"))).to.equal(false);
        expect(isPure(expr("`a${b.c}`"))).to.equal(false);
    });
});
