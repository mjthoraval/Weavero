// @ts-nocheck -- a build step in plain Node; test/unit/short-rx.unit.ts runs it as it is.
// The build's part of src/lib/short-rx.ts: in the files that read the references, each pattern with a Unicode class goes
// through wvShortRx. A pattern written inside a function is made once, at the top of its file: its two forms are kept
// from one call to the next. Its name comes from the file and the pattern, not from its place: the fingerprints of the
// Cited by index hold the text of two functions (modules/cited-by.ts wvCbListFp), and a number would change there with
// every pattern added before them, and read every PDF again. The line numbers stay.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { parseSync } from "oxc-parser";

export const SHORT_RX_FILES = ["ref-list", "ref-after-list", "ref-strays", "ref-cut-signs", "ref-own-year", "ref-holes", "ref-note-marks", "ref-pointers", "ref-spacing", "sdt-run-text", "ref-other-article", "text-unreadable", "ref-cites", "ref-endnotes", "ref-late-numbers", "ref-line-numbers", "ref-link-labels", "ref-set-apart", "ref-lines-apart", "text", "ref-match", "ref-other-work", "ref-title", "title-differs"]
    .map((n) => "src/lib/" + n + ".ts");

const TEXT_METHODS = new Set(["match", "matchAll", "replace", "replaceAll", "search", "split"]);

export function shortRxRewrite(file, text) {
    const { program, errors } = parseSync(basename(file), text);
    if (errors.length) throw new Error(file + ": " + errors[0].message);
    const edits = [], made = new Map();
    const nameOf = (code) => "_wvSx_" + createHash("sha256").update(basename(file) + "\n" + code).digest("hex").slice(0, 10);
    const walk = (n, up, inFunction) => {
        if (!n || typeof n !== "object") return;
        if (Array.isArray(n)) { for (const x of n) walk(x, up, inFunction); return; }
        const code = () => text.slice(n.start, n.end);
        if (n.type === "Literal" && n.regex) {
            if (/\\p\{/.test(n.regex.pattern) && n.regex.flags.includes("u")) {
                // With "g", only as the argument of a text's method: exec and test keep their place in the pattern, which
                // is a new one each time the function comes to it.
                const arg = up?.type === "CallExpression" && up.arguments[0] === n && up.callee.type === "MemberExpression" && TEXT_METHODS.has(up.callee.property.name);
                if (!inFunction) edits.push([n.start, n.end, "_wvSx(" + code() + ")"]);
                else if (!n.regex.flags.includes("g") || arg) { edits.push([n.start, n.end, nameOf(code())]); made.set(nameOf(code()), code()); }
            }
            return;
        }
        const into = inFunction || /^(?:Function|ArrowFunction|Method|ClassBody)/.test(n.type || "");
        if (!inFunction && n.type === "NewExpression" && n.callee.name === "RegExp") { edits.push([n.start, n.start, "_wvSx("], [n.end, n.end, ")"]); }
        for (const k in n) if (n[k] && typeof n[k] === "object") walk(n[k], n.type ? n : up, into);
    };
    walk(program, null, false);
    if (!edits.length) return text;
    let out = text;
    for (const [a, b, by] of edits.sort((x, y) => y[0] - x[0] || y[1] - x[1])) out = out.slice(0, a) + by + out.slice(b);
    return "import { wvShortRx as _wvSx } from \"./short-rx\"; " + (made.size ? "const " + Array.from(made, ([name, c]) => name + " = _wvSx(" + c + ")").join(", ") + "; " : "") + out;
}

/** The esbuild plugin. */
export const shortRxPlugin = {
    name: "weavero-short-rx",
    setup(build) {
        const files = new Set(SHORT_RX_FILES.map((f) => resolve(f)));
        build.onLoad({ filter: /[\\/]src[\\/]lib[\\/][\w-]+\.ts$/ }, ({ path }) => files.has(resolve(path)) ? { contents: shortRxRewrite(path, readFileSync(path, "utf8")), loader: "ts" } : undefined);
    },
};
