// The pure part of scripts/fix-unused.mjs (what to do with each name tsc reports); its header says
// what each kind means. Unit test: test/unit/fix-unused.unit.ts.

const DIAG_RE = /^(.+?)\((\d+),(\d+)\): error TS6133: '(.+?)' is declared but its value is never read\./;

/** tsc's lines -> [{ file, line, col, name }] (TS6133 only; paths with forward slashes). */
export function parseDiagnostics(text) {
    const out = [];
    for (const l of String(text).split(/\r?\n/)) {
        const m = DIAG_RE.exec(l);
        if (m) out.push({ file: m[1].replace(/\\/g, "/"), line: +m[2], col: +m[3], name: m[4] });
    }
    return out;
}

/** Offset (UTF-16) of a 1-based line and column. */
function offsetOf(src, line, col) {
    let off = 0;
    for (let i = 1; i < line; i++) {
        const nl = src.indexOf("\n", off);
        if (nl < 0) return -1;
        off = nl + 1;
    }
    return off + col - 1;
}

/** Every node with its parent chain, found by the Identifier that starts at `off`. */
function findIdent(program, off, name) {
    let hit = null;
    const walk = (node, parents) => {
        if (hit || !node || typeof node !== "object") return;
        if (Array.isArray(node)) { for (const n of node) walk(n, parents); return; }
        if (typeof node.type !== "string") return;
        if (node.start > off || node.end < off) return;
        if (node.type === "Identifier" && node.start === off && node.name === name) { hit = { node, parents }; return; }
        const next = parents.concat([node]);
        for (const k in node) {
            if (k === "type" || k === "start" || k === "end") continue;
            const v = node[k];
            if (v && typeof v === "object") walk(v, next);
        }
    };
    walk(program, []);
    return hit;
}

const FN_TYPES = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression", "TSDeclareFunction", "TSEmptyBodyFunctionExpression"]);

/** An expression that does nothing when evaluated (and cannot throw). */
export function isPure(n) {
    if (!n) return true;
    switch (n.type) {
        case "Literal": case "Identifier": case "ThisExpression":
        case "ArrowFunctionExpression": case "FunctionExpression": case "ClassExpression":
            return n.type !== "ClassExpression" || !(n.body && n.body.body || []).some((m) => m.static || m.type === "StaticBlock");
        case "TemplateLiteral": return n.expressions.every(isPure);
        case "ParenthesizedExpression": case "TSAsExpression": case "TSSatisfiesExpression":
        case "TSNonNullExpression": case "TSTypeAssertion":
            return isPure(n.expression);
        case "UnaryExpression": return n.operator !== "delete" && isPure(n.argument);
        case "ArrayExpression": return n.elements.every((e) => !e || (e.type !== "SpreadElement" && isPure(e)));
        case "ObjectExpression":
            return n.properties.every((p) => p.type === "Property" && !p.computed && isPure(p.value) && p.kind === "init");
        case "ConditionalExpression": return isPure(n.test) && isPure(n.consequent) && isPure(n.alternate);
        default: return false;
    }
}

const CALLISH = new Set(["CallExpression", "NewExpression", "AwaitExpression", "AssignmentExpression", "UpdateExpression", "YieldExpression"]);
/** Calls that only read: a person decides whether the read is needed (it may throw on purpose). */
const READ_CALLS = /^(getAttribute|hasAttribute|querySelector|querySelectorAll|getElementById|closest|find|findIndex|filter|map|slice|indexOf|includes|get|has|getComputedStyle|getBoundingClientRect|String|Number|Boolean|parseInt|parseFloat|keys|values|entries|stringify|parse|max|min|abs|round|floor|ceil|trim|toLowerCase|toUpperCase|join|split)$/;
function calleeName(c) {
    c = unparen(c);
    if (!c) return "";
    if (c.type === "Identifier") return c.name;
    if (c.type === "MemberExpression" && !c.computed && c.property) return c.property.name || "";
    return "";
}
function unparen(n) { while (n && (n.type === "ParenthesizedExpression" || n.type === "TSAsExpression" || n.type === "TSNonNullExpression")) n = n.expression; return n; }

/** The whole lines a span sits alone on, or null when other code shares them. */
function ownLines(src, start, end) {
    const ls = src.lastIndexOf("\n", start - 1) + 1;
    if (src.slice(ls, start).trim() !== "") return null;
    let le = src.indexOf("\n", end);
    if (le < 0) le = src.length;
    const rest = src.slice(end, le);
    if (rest.trim() !== "") return null;
    return [ls, Math.min(le + 1, src.length)];
}

/** Text after a span up to its line's end, when it is only a comment. */
function trailingComment(src, end) {
    let le = src.indexOf("\n", end);
    if (le < 0) le = src.length;
    const rest = src.slice(end, le).trim();
    return rest.startsWith("//") || rest.startsWith("/*") ? rest : "";
}

/** Remove a list item (specifier, property, declarator) with the comma on one side. */
function dropListItem(item, list) {
    const i = list.indexOf(item);
    if (list.length === 1) return null;
    if (i < list.length - 1) {
        const next = list[i + 1];
        return { start: item.start, end: next.start, text: "" };
    }
    const prev = list[i - 1];
    return { start: prev.end, end: item.end, text: "" };
}

/** Decide one finding: { kind, edit?, why }. `src` the file's text, `program` its AST. */
export function decide(src, program, d) {
    const off = offsetOf(src, d.line, d.col);
    const hit = off < 0 ? null : findIdent(program, off, d.name);
    if (!hit) return { kind: "manual", why: "identifier not found at the reported place" };
    const { node, parents } = hit;
    const p = parents[parents.length - 1];
    const gp = parents[parents.length - 2];

    // Imports.
    if (p && /^Import(Default|Namespace)?Specifier$/.test(p.type) && p.local && p.local.start === node.start) {
        const decl = gp;
        if (decl.specifiers.length === 1) {
            const lines = ownLines(src, decl.start, decl.end);
            if (!lines) return { kind: "import", edit: { start: decl.start, end: decl.end, text: "" }, why: "the whole import" };
            return { kind: "import", edit: { start: lines[0], end: lines[1], text: "" }, why: "the whole import" };
        }
        const named = decl.specifiers.filter((s) => s.type === "ImportSpecifier");
        if (p.type === "ImportSpecifier" && named.length > 1) return { kind: "import", edit: dropListItem(p, named), why: "one name" };
        if (p.type === "ImportSpecifier") {
            // The last named one beside a default import: `import D, { x } from` -> `import D from`.
            const open = src.lastIndexOf(",", src.lastIndexOf("{", p.start));
            const close = src.indexOf("}", p.end);
            return { kind: "import", edit: { start: open, end: close + 1, text: "" }, why: "the braces" };
        }
        // A default import beside others: `import D, { x }` -> `import { x }`.
        const comma = src.indexOf(",", p.end);
        let e = comma + 1;
        while (src[e] === " ") e++;
        return { kind: "import", edit: { start: p.start, end: e, text: "" }, why: "the default name" };
    }

    // Parameters.
    const fnIdx = (() => {
        for (let i = parents.length - 1; i >= 0; i--) {
            const a = parents[i];
            if (FN_TYPES.has(a.type)) return a.params && a.params.some((q) => q.start <= off && q.end >= off) ? i : -1;
            if (/Statement$|Declaration$|^Program$|^StaticBlock$/.test(a.type)) return -1;
        }
        return -1;
    })();
    if (fnIdx >= 0) {
        const fn = parents[fnIdx];
        // The parameter itself (possibly with a default or `...`): rename.
        const direct = p === fn || (p.type === "AssignmentPattern" && p.left === node && parents[parents.length - 2] === fn)
            || (p.type === "RestElement" && p.argument === node && gp === fn)
            || (p.type === "TSParameterProperty");
        if (p.type === "TSParameterProperty") return { kind: "manual", why: "a parameter property" };
        if (direct) {
            const fnText = src.slice(fn.start, fn.end);
            if (new RegExp("(^|[^\\w$])_" + d.name.replace(/\$/g, "\\$") + "(?![\\w$])").test(fnText)) return { kind: "manual", why: "_" + d.name + " already used in the function" };
            if (d.name.startsWith("_")) return { kind: "manual", why: "already starts with _" };
            return { kind: "param", edit: { start: node.start, end: node.start + d.name.length, text: "_" + d.name }, why: "renamed _" + d.name };
        }
        return destructured(node, parents, "param");
    }

    // Locals.
    if (p && (p.type === "Property" || p.type === "ArrayPattern" || p.type === "AssignmentPattern" || p.type === "RestElement")) {
        const r = destructured(node, parents, "pure");
        return r;
    }
    if (p && p.type === "VariableDeclarator" && p.id === node) {
        const decl = gp;
        if (!decl || decl.type !== "VariableDeclaration") return { kind: "manual", why: "declarator outside a declaration" };
        const holder = parents[parents.length - 3];
        if (holder && /^For(Of|In)?Statement$/.test(holder.type)) return { kind: "manual", why: "a loop variable" };
        if (holder && holder.type === "ExportNamedDeclaration") return { kind: "manual", why: "exported" };
        // A name written again later is a variable someone still assigns: a person decides.
        const scope = [...parents].reverse().find((a) => FN_TYPES.has(a.type) || a.type === "Program" || a.type === "BlockStatement" || a.type === "StaticBlock");
        const body = scope ? src.slice(scope.start, scope.end) : src;
        const uses = body.match(new RegExp("(^|[^\\w$.])" + d.name.replace(/\$/g, "\\$") + "(?![\\w$])", "g")) || [];
        if (uses.length > 1) return { kind: "manual", why: "the name appears again in its scope (assigned later, or shadowed)" };
        if (decl.declarations.length > 1) {
            if (!isPure(p.init)) return { kind: "manual", why: "one of several declarators, with an effect" };
            return { kind: "pure", edit: dropListItem(p, decl.declarations), why: "one declarator of several" };
        }
        const init = p.init;
        const lines = ownLines(src, decl.start, decl.end);
        if (isPure(init)) {
            if (lines) {
                const prevLine = src.slice(src.lastIndexOf("\n", lines[0] - 2) + 1, lines[0]).trim();
                if (prevLine.startsWith("//") || prevLine.endsWith("*/")) return { kind: "manual", why: "a comment above would lose its line" };
                return { kind: "pure", edit: { start: lines[0], end: lines[1], text: "" }, why: "removed" };
            }
            if (trailingComment(src, decl.end)) return { kind: "manual", why: "a comment after it" };
            return { kind: "pure", edit: { start: decl.start, end: decl.end, text: "" }, why: "removed (inline)" };
        }
        const core = unparen(init);
        if (core.type === "CallExpression" && READ_CALLS.test(calleeName(core.callee))) {
            return { kind: "manual", why: "a call that only reads (" + calleeName(core.callee) + "): remove it, or keep it" };
        }
        if (CALLISH.has(core.type)) {
            // `const x = f(...);` -> `f(...);` (a leading `(`, `[` or `` ` `` cannot start a statement safely).
            const expr = src.slice(init.start, init.end);
            if (/^[([`{]/.test(expr) || /^(function|class|let)\b/.test(expr)) return { kind: "manual", why: "the expression cannot start a statement as it is" };
            const semi = src[decl.end - 1] === ";" ? ";" : "";
            return { kind: "call", edit: { start: decl.start, end: decl.end, text: expr + semi }, why: "the expression kept" };
        }
        return { kind: "manual", why: "the value is a read (" + core.type + "): it may be there on purpose" };
    }
    if (p && (p.type === "FunctionDeclaration" || p.type === "ClassDeclaration") && p.id === node) return { kind: "manual", why: "an unused " + (p.type === "ClassDeclaration" ? "class" : "function") };
    if (p && /^(MethodDefinition|PropertyDefinition|TSAbstract)/.test(p.type)) return { kind: "manual", why: "a class member" };
    return { kind: "manual", why: "declared in a " + (p ? p.type : "?") };
}

/** A name inside a destructuring pattern: drop the property, or make the array slot a hole. */
function destructured(node, parents, kind) {
    const p = parents[parents.length - 1];
    let item = node, holder = p;
    if (p.type === "AssignmentPattern" && p.left === node) { item = p; holder = parents[parents.length - 2]; }
    if (holder.type === "Property" && (holder.value === item || (holder.shorthand && holder.key === item))) {
        const pattern = parents[parents.indexOf(holder) - 1];
        if (pattern.properties.some((q) => q.type === "RestElement")) return { kind: "manual", why: "a pattern with a rest element (dropping a name changes the rest)" };
        if (pattern.properties.length === 1) return { kind: "manual", why: "the pattern's only property" };
        return { kind, edit: dropListItem(holder, pattern.properties), why: "dropped from the pattern" };
    }
    if (holder.type === "ArrayPattern") {
        const i = holder.elements.indexOf(item);
        const last = holder.elements.length - 1;
        if (i === last && holder.elements.length > 1) {
            // A trailing element goes with its comma: `[a, b]` -> `[a]`.
            let k = i - 1;
            while (k >= 0 && !holder.elements[k]) k--;
            if (k < 0) return { kind: "manual", why: "the array pattern would be empty" };
            return { kind, edit: { start: holder.elements[k].end, end: item.end, text: "" }, why: "trailing element dropped" };
        }
        if (holder.elements.filter(Boolean).length === 1) return { kind: "manual", why: "the array pattern's only element" };
        return { kind, edit: { start: item.start, end: item.end, text: "" }, why: "a hole in the array pattern" };
    }
    return { kind: "manual", why: "a destructured name (" + holder.type + ")" };
}

/** Apply non-overlapping edits (latest first); also drop a line left blank by an edit. */
export function applyEdits(src, edits) {
    const sorted = edits.slice().sort((a, b) => b.start - a.start);
    let out = src, lastStart = Infinity;
    const applied = [];
    for (const e of sorted) {
        if (e.end > lastStart) continue;
        const ls = out.lastIndexOf("\n", e.start - 1) + 1;
        let le = out.indexOf("\n", e.end);
        if (le < 0) le = out.length;
        const wasBlank = out.slice(ls, le).trim() === "";
        out = out.slice(0, e.start) + e.text + out.slice(e.end);
        const nle = out.indexOf("\n", ls);
        const line = out.slice(ls, nle < 0 ? out.length : nle);
        if (!wasBlank && line.trim() === "" && e.text === "" && nle >= 0 && e.start > ls) out = out.slice(0, ls) + out.slice(nle + 1);
        lastStart = e.start;
        applied.push(e);
    }
    return { text: out, applied: applied.length };
}
