// Node-tier unit test for src/lib/outline-build.ts's build fingerprint
// (`wvOutlineBuildFp`, REVIEW-140 5.3, outline6 P5; outlinefix140 A3). The
// fingerprint names the extraction code an edited outline started from
// (bookmarks.ts `_wvOutlineEnsureCurated`, `base.version`): every function and
// constant `wvOutlineBuild` uses, directly or through another helper, must be
// in its list, or a change to that helper goes unseen. MATH_LABEL (rule 4b) was
// missing until 2026-12-20.
//
// The test finds the helpers BY ITSELF, from the module's source: the top-level
// declarations, which of them each declaration names, everything reachable from
// `wvOutlineBuild`; then it checks that `wvOutlineBuildFp` names each one. No
// hand-kept list: a new helper the build calls fails this test until it joins
// the fingerprint. (TypeScript 7 has no JavaScript compiler API, and no parser
// is a dependency of this repository: the small tokenizer below reads the
// module's own syntax -- comments, strings, templates, regular expressions.)
// Plain Node via `npm run test:unit`, no Zotero.
import { expect } from "chai";
// @ts-ignore -- Node's own modules (tsconfig types the Zotero runner's world).
import { readFileSync } from "node:fs";
import { wvOutlineBuildFp } from "../../src/lib/outline-build";

type Tok = { t: "id" | "p" | "lit"; v: string };

/** Identifiers, punctuation, and literals (strings, templates, regexes, numbers) as one opaque token each. */
function tokenize(src: string): Tok[] {
    const out: Tok[] = [];
    const KW_BEFORE_REGEX = new Set(["return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "instanceof", "yield", "await"]);
    const regexAllowed = (): boolean => {
        const p = out[out.length - 1];
        if (!p) return true;
        if (p.t === "id") return KW_BEFORE_REGEX.has(p.v);
        if (p.t === "lit") return false;
        return !/^[)\]}]$/.test(p.v);
    };
    let i = 0;
    const n = src.length;
    // Template literals: a stack of brace depths at which a `${` opened.
    const tplStack: number[] = [];
    let brace = 0;
    const readTemplateFrom = (k: number): number => {
        // k is just after "`" or after the "}" closing a ${...}; returns the index after the template part.
        while (k < n) {
            const c = src[k];
            if (c === "\\") { k += 2; continue; }
            if (c === "`") return k + 1;
            if (c === "$" && src[k + 1] === "{") { tplStack.push(brace); brace++; return k + 2; }
            k++;
        }
        return k;
    };
    while (i < n) {
        const c = src[i];
        if (/\s/.test(c)) { i++; continue; }
        if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; continue; }
        if (c === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? n : e + 2; continue; }
        if (c === "\"" || c === "'") {
            let k = i + 1;
            while (k < n && src[k] !== c) { if (src[k] === "\\") k++; k++; }
            out.push({ t: "lit", v: "str" }); i = k + 1; continue;
        }
        if (c === "`") { i = readTemplateFrom(i + 1); out.push({ t: "lit", v: "tpl" }); continue; }
        if (c === "/" && regexAllowed()) {
            let k = i + 1, cls = false;
            while (k < n) {
                const d = src[k];
                if (d === "\\") { k += 2; continue; }
                if (d === "[") cls = true;
                else if (d === "]") cls = false;
                else if (d === "/" && !cls) break;
                else if (d === "\n") break;
                k++;
            }
            k++;
            while (k < n && /[a-z]/i.test(src[k])) k++;
            out.push({ t: "lit", v: "re" }); i = k; continue;
        }
        if (/[A-Za-z_$]/.test(c)) {
            let k = i + 1;
            while (k < n && /[\w$]/.test(src[k])) k++;
            out.push({ t: "id", v: src.slice(i, k) }); i = k; continue;
        }
        if (/\d/.test(c)) {
            let k = i + 1;
            while (k < n && /[\w.]/.test(src[k])) k++;
            out.push({ t: "lit", v: "num" }); i = k; continue;
        }
        if (c === "{") { brace++; out.push({ t: "p", v: c }); i++; continue; }
        if (c === "}") {
            if (tplStack.length && tplStack[tplStack.length - 1] === brace - 1) {
                tplStack.pop(); brace--;
                i = readTemplateFrom(i + 1);
                out.push({ t: "lit", v: "tpl" });
                continue;
            }
            brace--; out.push({ t: "p", v: c }); i++; continue;
        }
        if (c === "." && src[i + 1] === "." && src[i + 2] === ".") { out.push({ t: "p", v: "..." }); i += 3; continue; }
        out.push({ t: "p", v: c }); i++;
    }
    return out;
}

type Decl = { name: string; kind: "function" | "const" | "let" | "import" | "type"; init: string; body: Tok[] };

/** The module's top-level declarations, each with the tokens of its body or initializer. */
function declarations(src: string): Map<string, Decl> {
    const toks = tokenize(src);
    const decls = new Map<string, Decl>();
    let depth = 0, cur: Decl | null = null;
    for (let k = 0; k < toks.length; k++) {
        const tk = toks[k];
        if (depth === 0 && tk.t === "id") {
            const next = toks[k + 1], prev = toks[k - 1];
            const atStart = !prev || (prev.t === "p" && (prev.v === ";" || prev.v === "}")) || (prev.t === "id" && (prev.v === "export" || prev.v === "async"));
            if (atStart && (tk.v === "function" || tk.v === "const" || tk.v === "let") && next && next.t === "id") {
                cur = { name: next.v, kind: tk.v as Decl["kind"], init: toks.slice(k + 2, k + 6).map((x) => x.v).join(" "), body: [] };
                decls.set(next.v, cur);
                k++;
                continue;
            }
            if (atStart && (tk.v === "interface" || tk.v === "type") && next && next.t === "id") {
                cur = { name: next.v, kind: "type", init: "", body: [] };
                decls.set(next.v, cur);
                k++;
                continue;
            }
            if (atStart && tk.v === "import") {
                // import { a, b } from "./x";  (type-only imports are types)
                const typeOnly = next && next.t === "id" && next.v === "type";
                let j = k + 1;
                while (j < toks.length && !(toks[j].t === "id" && toks[j].v === "from")) {
                    if (toks[j].t === "id" && toks[j].v !== "type" && toks[j].v !== "as") decls.set(toks[j].v, { name: toks[j].v, kind: typeOnly ? "type" : "import", init: "", body: [] });
                    j++;
                }
                cur = null;
                k = j + 1;
                continue;
            }
        }
        if (tk.t === "p" && (tk.v === "{" || tk.v === "(" || tk.v === "[")) depth++;
        else if (tk.t === "p" && (tk.v === "}" || tk.v === ")" || tk.v === "]")) depth--;
        if (cur) cur.body.push(tk);
    }
    return decls;
}

/** The top-level names a declaration's tokens use (a property name after "." is not a use). */
function uses(d: Decl, names: Map<string, Decl>): Set<string> {
    const out = new Set<string>();
    d.body.forEach((tk, k) => {
        if (tk.t !== "id" || tk.v === d.name || !names.has(tk.v)) return;
        const prev = d.body[k - 1];
        if (prev && prev.t === "p" && prev.v === ".") return;
        if (names.get(tk.v)!.kind === "type") return;
        out.add(tk.v);
    });
    return out;
}

const SRC: string = readFileSync(new URL("../../src/lib/outline-build.ts", import.meta.url), "utf8");
const DECLS = declarations(SRC);

/** What the extraction depends on: reachable from wvOutlineBuild. Module state
 *  (a `let`: the fingerprint's own cache) and caches (`new WeakMap`) are no rule. */
function reachable(): Set<string> {
    const seen = new Set<string>(), todo = ["wvOutlineBuild"];
    while (todo.length) {
        const name = todo.pop()!;
        if (seen.has(name)) continue;
        seen.add(name);
        const d = DECLS.get(name);
        if (d) for (const u of uses(d, DECLS)) todo.push(u);
    }
    for (const name of [...seen]) {
        const d = DECLS.get(name)!;
        if (d.kind === "let" || /^= new Weak(?:Map|Set)\b/.test(d.init)) seen.delete(name);
    }
    return seen;
}

describe("outline build fingerprint (wvOutlineBuildFp)", function () {
    it("the source reader finds the module's declarations (a check on the tokenizer)", function () {
        for (const name of ["wvOutlineBuild", "wvOutlineBuildFp", "MATH_LABEL", "RUNIN_STOP", "SECTION_WORDS", "wvOlContents", "tocNeedle", "romanValue", "wvRefListIsTitle", "NUM_WORDS", "OCR_FOLDED"]) {
            expect(DECLS.has(name), name).to.equal(true);
        }
        expect(DECLS.get("wvRefListIsTitle")!.kind).to.equal("import");
        expect(DECLS.get("WvOlBlock")!.kind).to.equal("type");
        const dep = reachable();
        for (const name of ["MATH_LABEL", "wvOlContents", "tocNeedle", "wvOlNorm", "wvRefListIsTitle", "romanValue", "isCitation"]) expect(dep.has(name), name + " reached from wvOutlineBuild").to.equal(true);
        expect(dep.has("OCR_FOLDED"), "a WeakMap cache is no rule").to.equal(false);
        expect(dep.has("wvOutlineBuildFp")).to.equal(false);
        // Every top-level declaration a line-based reading sees, the tokenizer sees too
        // (a string or a regular expression misread would hide the declarations after it).
        const lines = [...SRC.matchAll(/^(?:export\s+)?(?:async\s+)?(?:function|const|let)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
        expect(lines.length).to.be.at.least(60);
        expect(lines.filter((name) => !DECLS.has(name)), "declarations the tokenizer missed").to.deep.equal([]);
    });

    it("names every function and constant wvOutlineBuild depends on", function () {
        const listed = uses(DECLS.get("wvOutlineBuildFp")!, DECLS);
        const missing = [...reachable()].filter((name) => !listed.has(name)).sort();
        expect(missing, "helpers of wvOutlineBuild that wvOutlineBuildFp does not name").to.deep.equal([]);
    });

    it("is one stable string for the build", function () {
        const a = wvOutlineBuildFp();
        expect(a).to.match(/^ob:[0-9a-z]+:[0-9a-z]+$/);
        expect(wvOutlineBuildFp()).to.equal(a);
    });
    it("is made from the code's own text", function () {
        const [, hash, length] = wvOutlineBuildFp().split(":");
        expect(parseInt(length, 36), "the text's length").to.be.above(20000);
        expect(parseInt(hash, 36), "not the hash's start value").to.not.equal(2166136261);
    });
});
