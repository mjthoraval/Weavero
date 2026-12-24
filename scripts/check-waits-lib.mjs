// The rule of scripts/check-waits.mjs: no text where wvT.waitFor takes a time. No file access here, so the unit
// test (test/unit/check-waits.unit.ts) can import it.
import { parseSync } from "oxc-parser";

const FN = new Set(["ArrowFunctionExpression", "FunctionExpression", "FunctionDeclaration"]);

/** Whether an expression is a text for sure: a string, a template, a `+` or a choice with one in it. */
function isText(n) {
    if (!n) return false;
    switch (n.type) {
        case "Literal": return typeof n.value === "string";
        case "TemplateLiteral": return true;
        case "ParenthesizedExpression": return isText(n.expression);
        case "BinaryExpression": return n.operator === "+" && (isText(n.left) || isText(n.right));
        case "LogicalExpression": return isText(n.left) || isText(n.right);
        case "ConditionalExpression": return isText(n.consequent) || isText(n.alternate);
        default: return false;
    }
}

/** The program of a spec: a module, a script, or the body of an async function (some live scripts). */
function parse(text) {
    let first = "";
    for (const [src, sourceType, shift] of [[text, "module", 0], [text, "script", 0], ["(async()=>{" + text + "\n})()", "script", 11]]) {
        const r = parseSync("spec.js", src, { sourceType });
        if (!r.errors.length) return { program: r.program, shift };
        first ||= r.errors[0].message;
    }
    throw new Error("cannot be parsed: " + first);
}

const nameOf = (n) => !n ? "" : n.type === "Identifier" ? n.name
    : n.type === "MemberExpression" && !n.computed ? n.property.name : "";
const paramName = (p) => p.type === "AssignmentPattern" ? nameOf(p.left) : nameOf(p);

/**
 * The calls that give a text as a time: `wvT.waitFor(cb, 3000, "the popup")`, and a call of the file's own
 * wrapper whose parameter ends there (`const ready = (sel, what) => wvT.waitFor(() => q(sel), 5000, what)`,
 * called `ready(".x", "the row")`). Another object's waitFor (the upgrade driver's takes a message third) is
 * its own affair. Wrappers are matched by name within the file.
 * @returns {{ line: number, call: string }[]}
 */
export function textTimes(text) {
    const { program, shift } = parse(text);
    /** Every call, with the functions around it (innermost last): { node, fns: [{ name, params }] }. */
    const calls = [];
    const walk = (n, fns, name) => {
        if (!n || typeof n !== "object") return;
        if (Array.isArray(n)) { for (const x of n) walk(x, fns, ""); return; }
        if (FN.has(n.type)) fns = [...fns, { name: nameOf(n.id) || name, params: n.params.map(paramName) }];
        if (n.type === "CallExpression") calls.push({ node: n, fns });
        const own = n.type === "VariableDeclarator" ? nameOf(n.id) : n.type === "AssignmentExpression" ? nameOf(n.left)
            : n.type === "Property" || n.type === "MethodDefinition" ? nameOf(n.key) : "";
        for (const k of Object.keys(n)) walk(n[k], fns, k === "init" || k === "right" || k === "value" ? own : "");
    };
    walk(program, [], "");

    /** Which arguments of a call are times: wvT.waitFor's 2nd and 3rd, then each wrapper's as it is found. */
    const wrappers = new Map();
    const times = ({ callee }) => callee.type === "MemberExpression" && nameOf(callee.object) === "wvT"
        ? (nameOf(callee) === "waitFor" ? [1, 2] : [])
        : [...(callee.type === "Identifier" && wrappers.get(callee.name) || [])];
    for (let grew = true; grew;) {
        grew = false;
        for (const { node, fns } of calls) for (const i of times(node)) {
            const arg = nameOf(node.arguments[i]?.type === "Identifier" ? node.arguments[i] : null);
            const fn = arg && fns.findLast((f) => f.params.includes(arg));
            if (!fn || !fn.name) continue;
            const set = wrappers.get(fn.name) || new Set(), at = fn.params.indexOf(arg);
            if (!set.has(at)) { set.add(at); wrappers.set(fn.name, set); grew = true; }
        }
    }
    return calls.filter(({ node }) => times(node).some((i) => isText(node.arguments[i]))).map(({ node }) => ({
        line: text.slice(0, node.start - shift).split("\n").length,
        call: text.slice(node.start - shift, node.end - shift).replace(/\s+/g, " "),
    }));
}
