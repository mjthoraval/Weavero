// Every module's methods are put on ONE object, WeaveroPlugin.prototype (src/index.ts, Object.defineProperties): of two
// with the same name the later replaces the earlier in silence, and the typecheck says nothing, for each module is its own
// class. Found on 2026-12-25 in a trial merge: connections.ts and connections-window.ts both had _wvConnBuild and
// _wvConnSoon; each branch alone was right, together the item pane's section was drawn by the window's code.
// Read from the sources (oxc-parser, as scripts/check-waits-lib.mjs): no module is run. Not seen: names given by [an
// expression], and the fields the modules keep on the plugin.
// @ts-ignore -- Node's own modules (tsconfig types the Zotero runner's world).
import assert from "node:assert/strict";
// @ts-ignore
import * as fs from "node:fs";
// @ts-ignore
import * as path from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";
import { parseSync } from "oxc-parser";

const SRC: string = fileURLToPath(new URL("../../src", import.meta.url));
/** Names two modules define on purpose, each with its reason. One that is double no more goes from here. */
const KNOWN: Record<string, string> = {
};

/** A node of the ESTree, as far as it is read here. */
interface N { type: string; [k: string]: unknown }
const isN = (x: unknown): x is N => !!x && typeof x === "object" && typeof (x as N).type === "string";
interface File { src: string; body: N[] }
const files = new Map<string, File>();
const parse = (file: string): File => {
    let f = files.get(file);
    if (!f) {
        const src = fs.readFileSync(file, "utf8"), r = parseSync(file, src);
        assert.equal(r.errors.length, 0, file + " does not parse");
        files.set(file, f = { src, body: (r.program as unknown as { body: N[] }).body });
    }
    return f;
};
const said = (f: File, n: N): string => f.src.slice(n.start as number, n.end as number);
const bare = (n: N): N => (["ParenthesizedExpression", "TSAsExpression", "TSNonNullExpression", "TSSatisfiesExpression"].includes(n.type) ? bare(n.expression as N) : n);
const keyOf = (m: N): string | null => { const k = m.key as N | undefined; return !k || m.computed ? null : k.type === "Identifier" ? String(k.name) : k.type === "Literal" ? String(k.value) : null; };
/** The names a class puts on its prototype (not its fields, which are its instances', nor what is static), or an object holds. */
const membersOf = (list: N[]): string[] => Array.from(new Set(list
    .filter((m) => (m.type === "MethodDefinition" && !m.static && m.kind !== "constructor") || m.type === "Property")
    .map(keyOf).filter((n): n is string => !!n)));   // a getter and its setter are one name
const declared = (st: N): N => (st.type === "ExportNamedDeclaration" && isN(st.declaration) ? st.declaration : st);

/** A module's methods as they reach the prototype: [the file that defines them, their names], one or more. */
type Parts = Array<[string, string[]]>;
/** What `f` (at `file`) imports by name. */
function importsOf(file: string): Map<string, { file: string; id: string }> {
    const from = new Map<string, { file: string; id: string }>();
    for (const n of parse(file).body) {
        const at = n.type === "ImportDeclaration" ? String((n.source as N).value) : "";
        if (at.startsWith(".")) for (const s of n.specifiers as N[]) if (s.type === "ImportSpecifier") from.set(String((s.local as N).name), { file: path.join(path.dirname(file), at + ".ts"), id: String((s.imported as N).name) });
    }
    return from;
}

/** What expression `n0` of `file` puts on the prototype; throws for a form this test does not read. */
function partsOf(file: string, n0: N): Parts {
    const f = parse(file), e = bare(n0), here = path.basename(file), what = here + ": " + said(f, e).slice(0, 90);
    if (e.type === "ObjectExpression") return [[here, membersOf(e.properties as N[])]];
    if (e.type === "Identifier") {
        const id = String(e.name), away = importsOf(file).get(id);
        if (away) return partsOf(away.file, { ...e, name: away.id, start: 0, end: 0 });
        const init = f.body.map(declared).filter((st) => st.type === "VariableDeclaration").flatMap((st) => st.declarations as N[]).find((d) => (d.id as N).name === id)?.init;
        assert.ok(isN(init), here + " " + id + ": no such const");
        // Another module's added to it afterwards: Object.assign(thatConst, ...).
        const more = f.body.filter((st) => st.type === "ExpressionStatement").map((st) => bare(st.expression as N))
            .filter((c) => c.type === "CallExpression" && said(f, c.callee as N) === "Object.assign" && said(f, (c.arguments as N[])[0]) === id);
        return partsOf(file, init as N).concat(more.flatMap((c) => (c.arguments as N[]).slice(1).flatMap((a) => partsOf(file, a))));
    }
    if (e.type === "CallExpression") {
        const call = said(f, e.callee as N), args = e.arguments as N[];
        if (call === "Object.assign") return args.flatMap((a) => partsOf(file, a));
        if (call === "Object.getOwnPropertyDescriptors") {
            const m = /^(\w+)\.prototype$/.exec(said(f, args[0]));
            if (!m) return partsOf(file, args[0]);   // a module that keeps its methods in an object
            const c = f.body.map(declared).find((st) => st.type === "ClassDeclaration" && isN(st.id) && st.id.name === m[1]);
            assert.ok(c && !c.superClass, what + ": its class is read as it stands, in its own file and without a parent");
            return [[here, membersOf((c.body as N).body as N[])]];
        }
    }
    throw new Error(what + ": a form this test does not read");
}

/** Every part put on the prototype, the plugin's own class first, then in the order of index.ts; `calls` that do it. */
function onThePrototype(): { all: Parts; calls: number } {
    const file = path.join(SRC, "index.ts"), f = parse(file), all: Parts = [];
    let calls = 0;
    const visit = (n: N): void => {
        if (n.type === "ClassDeclaration" && isN(n.id) && n.id.name === "WeaveroPlugin") all.unshift(["index.ts", membersOf((n.body as N).body as N[])]);
        if (n.type === "CallExpression" && /^Object\.(defineProperties|assign)$/.test(said(f, n.callee as N))) {
            const [to, ...what] = n.arguments as N[];
            if (to && /\bWeaveroPlugin\b.*\.prototype\b/.test(said(f, to))) { calls++; for (const w of what) all.push(...partsOf(file, w)); }
        }
        for (const k of Object.keys(n)) for (const c of ([] as unknown[]).concat(n[k])) if (isN(c)) visit(c);
    };
    f.body.forEach(visit);
    return { all, calls };
}

describe("WeaveroPlugin.prototype: each name from one module", () => {
    const { all, calls } = onThePrototype();
    const by = new Map<string, string[]>();
    for (const [file, names] of all) for (const n of names) by.set(n, (by.get(n) || []).concat(file));
    const twice = Array.from(by.entries()).filter(([, from]) => from.length > 1);

    it("reads the plugin's own class and every module put on it", () => {
        const said = (parse(path.join(SRC, "index.ts")).src.match(/WeaveroPlugin(?: as any\))?\.prototype,/g) || []).length;
        assert.ok(calls > 50 && calls === said, "each call is read: " + calls + " of " + said);
        assert.equal(all[0][0], "index.ts");
        assert.deepEqual(all.filter(([, names]) => !names.length).map(([file]) => file), [], "none is empty");
        assert.deepEqual([by.get("_wvRefsSecRender"), by.get("_wvRefsOnlineDraw"), by.get("_wvConnData")], [["refs.ts"], ["refs-online.ts"], ["connections-api.ts"]], "three known names, one of a module inside another");
    });

    it("no two modules define the same name", () => {
        assert.deepEqual(twice.filter(([n]) => !(n in KNOWN)).map(([n, from]) => n + " (" + from.join(", ") + ")"), [], "the last one replaces the others: give each a name of its own");
    });

    it("the names double on purpose still are", () => {
        assert.deepEqual(Object.keys(KNOWN).filter((n) => !by.has(n) || by.get(n)!.length < 2), []);
    });
});
