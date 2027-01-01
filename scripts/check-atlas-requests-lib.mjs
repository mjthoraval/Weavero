// Which fixed addresses the Zotero Plugins Atlas would take for the address of a request: one step of its
// analyzer, for scripts/check-atlas-lib.mjs. No Node module here, so the unit test
// (test/unit/check-atlas-requests.unit.ts) can import it.
//
// Why: 1.4.0-beta.4 and beta.5 got grade B for a link to anr.fr that Weavero never requests, while
// check:atlas said A. The analyzer follows the address given to Zotero.HTTP.request back through the
// functions it passes, and finds the callers of a function by its BARE NAME in the whole file. Two
// functions of the bundle were both called `ask3`: one passed an address on to the request, the other was
// called with `url + "&page=" + page`. The analyzer read that as an address built on a base called `url`,
// and from then on it took every fixed address kept under the name of a request's argument
// (`url: "https://anr.fr/Project-" + code`) for the address of a request.
//
// Written again from a reading of the analyzer as published for GitHub Actions (check.mjs at commit
// 644c970f6fef9b9d5d9b477f598b5d28d7ac5f2a of the repository named in check-atlas-lib.mjs); not run. The
// words of NAMED, NOT_NAMED, SHOWN, SENT and OPENS are its own. Its four ways from a request to a fixed address:
//   inside   the address stands in the request's argument, or in what the callers of its function give for
//            it, up to three callers further;
//   member   it is kept under a member name that stands in the request's argument (`get(o.url)`: every `url:`);
//   name     it is kept under a plain name that stands there, in the function of the request or around it;
//   built    the case above.
// NOT here, so nothing found does not prove an A: requests through another name for Zotero.HTTP or fetch,
// XMLHttpRequest, channels, WebSocket and libraries (test/unit/net-sources.unit.ts holds Weavero to one way of
// asking); names a called function returns; addresses put together from constants; its table of mirrors.
import { parseSync } from "oxc-parser";

const FN = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
const REQUEST = /(^|\.)HTTP\.request$/, REQUEST0 = /(^|\.)HTTP\.(doGet|doPost|doHead)$|^((window|globalThis|self|win)\.)?fetch$/;
/** Which argument of a call by this name is the address of a request, or -1. */
const addressAt = (what) => (REQUEST.test(what) ? 1 : REQUEST0.test(what) ? 0 : -1);
/** What a call calls: a bundler writes `(0, a.b)(...)` for `a.b(...)`. */
const calleeOf = (c) => (c.callee.type === "SequenceExpression" ? c.callee.expressions.at(-1) : c.callee);
/** The names the analyzer takes for the base of a service's address, and those it leaves out. */
const NAMED = /(api|base|endpoint|server|service|backend|gateway|host|origin)s?(_?(url|uri)s?)?$|^(url|uri)$/i;
const NOT_NAMED = /(key|apply|console|dashboard|pricing|help|doc|error|pay|support|view|explore|setting|nominat|corpus|profile|website|home|regist|sign|login|account|billing|guide|tutorial|faq|terms|privacy|about|feedback|donate|sponsor|star|repo|issue|release|download|update|cover|icon|image|img|avatar|logo|site|github|redirect|callback|purchase)/i;
const isBase = (name) => !!name && NAMED.test(name) && !NOT_NAMED.test(name);
/** `{ url: "https://...", title: ... }` is a link for the analyzer, unless the object looks like a request. */
const LINK = /^(url|uri|href|link)$/i;
const SHOWN = /^(name|title|label|text|icon|desc|description|img|image|logo|qr|qrcode)$/i;
const SENT = /^(method|headers|body|data|responseType|timeout|params|query|json|dataType|credentials|mode)$/i;
/** What opens a page: an address given to it is a link. */
const OPENS = /(^|\.)(launchURL|launchURI|openURL|openUrl|openLink|openLinkInBrowser|loadURI|openInBrowser|openTab|openURI|openWebPage|openTrustedLinkIn|openWebLinkIn)$|^(window\.)?open$/;
/** The plugin's own files, never a request to a host. */
const OWN_URL = /^(chrome|resource|file|data|blob|jar|moz-extension|about):/i, OWN_NAME = /(^|\.)_?rootURI\d*(\.spec)?$/i;
/** Its limits: values kept for a name in one function, callers kept for a name, steps followed, and the places
 *  kept at each step up the callers (without it a function that calls itself fifty times never ends). */
const MAX_VALUES = 20, MAX_CALLS = 50, MAX_STEPS = 2, MAX_CALLERS_UP = 3, MAX_PLACES = 200;

const node = (x) => (x && typeof x === "object" && typeof x.type === "string" ? x : null);
const nodes = (x) => (Array.isArray(x) ? x.map(node).filter(Boolean) : []);
const textOf = (n) => (n && n.type === "Literal" && typeof n.value === "string" ? n.value : null);
const nameIn = (n) => (n && n.type === "Identifier" ? n.name : textOf(n));

/** The nodes right under `n`. */
function under(n) {
    const out = [];
    for (const k in n) for (const x of Array.isArray(n[k]) ? n[k] : [n[k]]) if (node(x)) out.push(x);
    return out;
}
/** `n` and every node under it. */
function all(n) {
    const out = [], stack = [n];
    while (stack.length) { const x = stack.pop(); out.push(x); stack.push(...under(x)); }
    return out;
}

/** `a.b.c()` as text, "?" for what has no name before a member, or null. */
function dotted(e) {
    switch (e && e.type) {
        case "Identifier": return e.name;
        case "ThisExpression": return "this";
        case "ChainExpression": return dotted(e.expression);
        case "MemberExpression": {
            const name = e.computed ? textOf(e.property) : nameIn(e.property);
            return name ? (dotted(e.object) ?? "?") + "." + name : null;
        }
        case "CallExpression": { const c = dotted(e.callee); return c ? c + "()" : null; }
        default: return null;
    }
}
const last = (e) => (dotted(e) || "").split(".").at(-1);

/** The name a function is found by: a member's with a "." before it, as its calls are kept; null for none. */
function nameOf(f, parent) {
    const member = parent && (parent.type === "Property" || parent.type === "MethodDefinition" || (parent.type === "AssignmentExpression" && parent.left.type === "MemberExpression"));
    let name = f.id ? f.id.name : null;
    if (!name && parent) {
        if (parent.type === "VariableDeclarator") name = parent.id.name;
        else if (parent.type === "Property" || parent.type === "MethodDefinition") name = nameIn(parent.key);
        else if (parent.type === "AssignmentExpression") name = last(parent.left);
    }
    return name ? (member ? "." : "") + name : null;
}

const leftEnd = (e) => { let s = e; while (s && s.type === "BinaryExpression" && s.operator === "+") s = s.left; return s; };
/** What an address starts with: the left end of a sum, a template's first value, the object of `.replace()`. */
function startOf(e) {
    let s = leftEnd(e);
    if (s && s.type === "TemplateLiteral" && s.quasis[0].value.cooked === "" && s.expressions.length) s = s.expressions[0];
    while (s && s.type === "CallExpression" && s.callee.type === "MemberExpression" && /^(replace|replaceAll|trim|trimEnd|toString|concat)$/.test(s.callee.property.name || "")) s = s.callee.object;
    return s || null;
}
/** What an argument is named after: its left end, a template's first value whatever stands before it. */
function argStart(e) {
    const s = leftEnd(e);
    return s && s.type === "TemplateLiteral" ? s.expressions[0] : s;
}

/** The use of a fixed address by what is around it (`up`, nearest first): the name it is kept under and whether
 *  that is a member's; null for a link, a comparison, a test of a text, a name too short to be followed. */
function keptAs(n, up) {
    // What the analyzer leaves out for a string, it does not for a template.
    const p0 = up[0], string = n.type === "Literal";
    if (string && p0 && p0.type === "BinaryExpression" && /^[!=]==?$/.test(p0.operator)) return null;
    if (string && p0 && (p0.property === n || p0.key === n)) return null;
    let kept = null, child = n;
    for (let i = 0; i < up.length && !FN.has(up[i].type); child = up[i++]) {
        const p = up[i];
        if ((p.type === "CallExpression" || p.type === "NewExpression") && p.callee !== child) {
            const what = dotted(calleeOf(p)) || "", at = addressAt(what);
            // In a request, as its address or beside it: what stands around that request does not count.
            if (at >= 0) break;
            if (OPENS.test(what) || /\.setAttribute$/.test(what) && textOf(p.arguments[0]) === "href") return null;
            if (string && i === 0 && /\.(includes|startsWith|endsWith|indexOf|lastIndexOf|replace|replaceAll|match|split|search)$/.test(what)) return null;
        }
        if (kept || (p.type === "Property" && up[i + 1] && up[i + 1].type === "ObjectPattern")) continue;
        if (p.type === "VariableDeclarator" && p.id.type === "Identifier") kept = { name: p.id.name, member: false };
        else if (p.type === "Property" || (p.type === "PropertyDefinition" && !p.computed)) {
            const name = nameIn(p.key);
            if (/^(referer|referrer|origin)$/i.test(name || "")) return null;
            const beside = up[i + 1] && up[i + 1].type === "ObjectExpression" ? nodes(up[i + 1].properties).map((x) => nameIn(x.key) || "") : [];
            if (name && !(LINK.test(name) && beside.some((k) => SHOWN.test(k)) && !beside.some((k) => SENT.test(k)))) kept = { name, member: true };
        }
        else if (p.type === "AssignmentExpression") {
            const what = dotted(p.left) || "";
            if (/\.(href|location)$/.test(what) || what === "location") return null;
            if (what) kept = { name: last(p.left), member: p.left.type === "MemberExpression" };
        }
    }
    return kept && kept.name.length >= 3 ? kept : { name: null, member: false };
}

/** The syntax tree, read as a script or, failing that, as a module; null when it is neither. */
function parsed(src) {
    for (const sourceType of /** @type {const} */ (["script", "module"])) {
        const r = parseSync("file.js", src, { sourceType, preserveParens: false });
        if (!r.errors.length) return r.program;
    }
    return null;
}

/**
 * What the analyzer makes of one file: `requested`, the offset of each fixed address it takes for the address of a
 * request, with the reason; `built`, every place where it reads such an address as built on a base (`through`: the
 * functions it went through, by name; `at`, `text`: the expression); `followed`, the names of the functions it
 * looked for callers of; `read`, false when the file does not parse (it then follows nothing).
 */
export function requestsTraced(src) {
    const built = [], requested = new Map(), followed = new Set(), out = { read: true, built, requested, followed };
    if (!/\b(?:HTTP|fetch)\b/.test(src)) return out;
    const program = parsed(src);
    if (!program) return { ...out, read: false };
    const values = new Map(), calls = new Map(), names = new Map(), requests = [], fixed = [];
    const keep = (name, value, fn) => {
        if (!name || !value) return;
        if (!values.has(name)) values.set(name, new Map());
        const by = values.get(name);
        if (!by.has(fn)) by.set(fn, []);
        if (by.get(fn).length < MAX_VALUES) by.get(fn).push(value);
    };
    // Every node, with its parents as a linked list: a bundle's tree is too big for a list of them at each node.
    /** @type {{ n: any, up: any }[]} */
    const stack = [{ n: program, up: null }];
    while (stack.length) {
        const here = stack.pop(), n = here.n;
        const parents = () => { const list = []; for (let u = here.up; u; u = u.up) list.push(u.n); return list; };
        const own = () => { for (let u = here.up; u; u = u.up) if (FN.has(u.n.type)) return u.n; return null; };
        if (FN.has(n.type)) {
            const name = nameOf(n, here.up && here.up.n);
            if (name) names.set(n, name);
            if (n.type === "FunctionDeclaration" && n.id) keep(n.id.name, n, own());
        }
        else if (n.type === "VariableDeclarator" && n.id.type === "Identifier") keep(n.id.name, n.init, own());
        else if (n.type === "AssignmentExpression" && n.operator === "=" && n.left.type === "Identifier") keep(n.left.name, n.right, own());
        else if (n.type === "AssignmentPattern" && n.left.type === "Identifier") keep(n.left.name, n.right, own());
        else if (n.type === "ForOfStatement" && n.right.type === "ArrayExpression") {
            const v = n.left.type === "VariableDeclaration" ? n.left.declarations[0].id : n.left;
            if (v.type === "Identifier") for (const x of nodes(n.right.elements)) keep(v.name, x, own());
        }
        else if (n.type === "CallExpression") {
            const callee = calleeOf(n), what = dotted(callee), args = nodes(n.arguments);
            if (what) {
                const name = (callee.type === "MemberExpression" ? "." : "") + last(callee);
                if (!calls.has(name)) calls.set(name, []);
                if (calls.get(name).length < MAX_CALLS) calls.get(name).push({ args, fn: own() });
                const address = args[addressAt(what)];
                if (address) requests.push({ address, fns: parents().filter((p) => FN.has(p.type)) });
            }
        }
        const parts = n.type === "TemplateLiteral" ? n.quasis.map((q) => q.value.cooked || "").join("\0") : textOf(n);
        if (parts && /\b(?:https?|wss?):\/\//i.test(parts)) {
            const up = parents(), kept = keptAs(n, up);
            if (kept) fixed.push({ at: n.start, ...kept, scope: up.find((p) => FN.has(p.type)) || null });
        }
        const up = { n, up: here.up };
        for (const x of under(n).reverse()) stack.push({ n: x, up });
    }
    const valuesOf = (name, fns) => {
        const by = values.get(name);
        if (!by) return [];
        for (const f of fns) if (by.has(f)) return by.get(f);
        return by.get(null) || [];
    };
    const callersOf = (f) => { const name = names.get(f); if (name) followed.add(name); return calls.get(name) || []; };

    // Is the address built on a base? (`built`)
    const follow = (e, fns, steps, through) => {
        if (!e || steps > MAX_STEPS || built.length >= MAX_CALLS) return;
        const start = startOf(e);
        if (start !== e) {
            if (isBase(last(start).replace(/\(\)$/, "")) || (start.type === "CallExpression" && isBase(textOf(start.arguments[0]))))
                built.push({ through, at: e.start, text: src.slice(e.start, e.end) });
            return;
        }
        if (e.type !== "Identifier") return;
        const given = valuesOf(e.name, fns);
        if (given.length) { for (const v of given) follow(v, fns, steps + 1, through); return; }
        for (const f of fns) {
            const i = nodes(f.params).findIndex((p) => p.type === "Identifier" && p.name === e.name);
            if (i < 0) continue;
            for (const c of callersOf(f)) follow(c.args[i], c.fn ? [c.fn] : [], steps + 1, [...through, names.get(f)]);
            return;
        }
    };
    // Where the address comes from: its own text, and what the callers of its function give for it. (`inside`)
    const inside = [];
    const from = (e, fns, up, through) => {
        const used = new Set(), places = [];
        for (const x of [e, ...(e.type === "Identifier" ? valuesOf(e.name, fns).slice(0, 5) : [])]) for (const y of all(x)) if (y.type === "Identifier") used.add(y.name);
        const params = (f) => nodes(f.params).map((p) => (p.type === "AssignmentPattern" ? p.left : p));
        const f = fns.find((g) => params(g).some((p) => p.type === "Identifier" && used.has(p.name)));
        if (!f || !names.get(f)) return places;
        params(f).forEach((p, i) => {
            if (p.type !== "Identifier" || !used.has(p.name)) return;
            for (const c of callersOf(f)) {
                if (places.length >= MAX_PLACES) return;
                const arg = c.args[i], way = [...through, names.get(f)], cfns = c.fn ? [c.fn] : [];
                if (!arg) continue;
                for (const x of [arg, ...(arg.type === "Identifier" ? valuesOf(arg.name, cfns).slice(0, 5) : [])]) places.push({ start: x.start, end: x.end, through: way });
                if (c.fn && up < MAX_CALLERS_UP) places.push(...from(arg, cfns, up + 1, way));
            }
        });
        return places.slice(0, MAX_PLACES);
    };
    const members = new Set(), plain = new Map(), args = new Set();
    for (const r of requests) {
        follow(r.address, r.fns, 0, []);
        const first = argStart(r.address);
        for (const e of [first, ...(first && first.type === "Identifier" ? valuesOf(first.name, r.fns).slice(0, 5).map(argStart) : [])]) if (e) args.add(last(e));
        const own = startOf(r.address), head = textOf(own) ?? (own && own.type === "TemplateLiteral" ? own.quasis[0].value.cooked : null);
        if (OWN_URL.test(head || "") || OWN_NAME.test(dotted(own) || "")) continue;
        inside.push({ start: r.address.start, end: r.address.end, through: [] });
        inside.push(...from(r.address, r.fns, 0, []));
        const use = (e) => {
            if (e.type === "MemberExpression" && !e.computed && e.property.type === "Identifier") { if (e.property.name.length >= 3) members.add(e.property.name); return e.property; }
            return null;
        };
        const parts = all(r.address), asMember = new Set(parts.map(use));
        const name = (e) => { if (e.type === "Identifier" && e.name.length >= 3) plain.set(e.name, [...(plain.get(e.name) || []), r.fns[0] || null]); };
        for (const e of parts) if (!asMember.has(e)) name(e);
        if (r.address.type === "Identifier") for (const v of valuesOf(r.address.name, r.fns)) { name(v); use(v); }
    }
    args.delete("");
    const within = (scope, fns) => fns.length > 0 && (scope === null || fns.some((f) => f === scope || (f && f.start >= scope.start && f.end <= scope.end)));
    const route = (names2) => names2.map((f) => f.replace(/^\./, "") + "()").join(" < ");
    const base = built.slice(0, 3).map((b) => route(b.through) + ": " + b.text.slice(0, 80)).join("; ");
    for (const f of fixed) {
        const i = inside.find((x) => f.at >= x.start && f.at < x.end);
        const why = i ? "it is given to a request" + (i.through.length ? " through " + route(i.through) : "")
            : f.name && f.member && members.has(f.name) ? "a request takes a `." + f.name + "`, and it is kept under that name"
            : f.name && !f.member && within(f.scope, plain.get(f.name) || []) ? "a request takes a `" + f.name + "`, and it is kept under that name"
            : built.length && isBase(f.name) && (!args.size || args.has(f.name)) ? "the address of a request is read as built on a base, " + base
            : "";
        if (why) requested.set(f.at, why);
    }
    return out;
}
