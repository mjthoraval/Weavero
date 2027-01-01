// Node-tier tests for scripts/check-atlas-requests-lib.mjs and its place in `npm run check:atlas` (no Zotero):
// a fixed address that the Zotero Plugins Atlas takes for a request because two functions of the bundle have
// the same name (the grade B of 1.4.0-beta.4 and beta.5). All hosts and names here are invented.
import { expect } from "chai";
import { requestsTraced } from "../../scripts/check-atlas-requests-lib.mjs";
import { scanUnits, gradeOf } from "../../scripts/check-atlas-lib.mjs";

const KNOWN = {
    hosts: { "link.fund-one.org": { category: "unknown", note: "a link" }, "api.papers-one.org": { category: "scholarly-api" } },
    ignore: [], plainHttp: [], developerNames: [], installSites: {},
};
const scan = (text: string) => scanUnits([{ file: "index.js", text, base: 0 }], KNOWN).findings as unknown as { concern: string; host?: string; why: string }[];

// The gate: `send` is the one that requests, and a helper hands it the address.
const gate = (helper: string) => `
var send = (method, url, options) => { return Zotero.HTTP.request(method, url, options); };
async function sendOne(method, url, options) {
  const ${helper} = async (at) => { return send(method, at, options); };
  return await ${helper}(url);
}`;
// Another module: a function of the same name, which reads page after page.
const pages = (reader: string) => `
async function every(url) {
  const ${reader} = async (at) => JSON.parse(await other(at));
  const out = [];
  for (let page = 1; page < 9; page++) out.push(await ${reader}(url + "&page=" + page));
  return out;
}`;
const link = 'const grant = (g) => ({ id: g.id, url: "https://link.fund-one.org/project-" + g.code });';

describe("check:atlas addresses the Atlas takes for requests", () => {
    it("two functions of one name, one of them called with `url + ...`: a link on a host it does not know is medium, grade B", () => {
        const fs = scan(gate("ask") + pages("ask") + link);
        const f = fs.filter((x) => x.host === "link.fund-one.org");
        expect(f.map((x) => x.concern)).to.deep.equal(["medium"]);
        expect(f[0].why).to.contain('url + "&page=" + page').and.to.contain("send() < ask()");
        expect(gradeOf(fs).letter).to.equal("B");
    });
    it("the helper with a name of its own: the same link is low, grade A", () => {
        const fs = scan(gate("askOnce") + pages("ask") + link);
        expect(fs.filter((x) => x.host === "link.fund-one.org").map((x) => x.concern)).to.deep.equal(["low"]);
        expect(gradeOf(fs).letter).to.equal("A");
    });
    it("a host the Atlas knows stays low, misread or not", () => {
        const fs = scan(gate("ask") + pages("ask") + 'const p = { url: "https://api.papers-one.org/x" };');
        expect(fs.map((x) => x.host + " " + x.concern)).to.deep.equal(["api.papers-one.org low"]);
    });
    it("a link beside a title, or kept under another name, is not taken for a request", () => {
        const both = gate("ask") + pages("ask");
        expect(gradeOf(scan(both + 'const l = { title: "One", url: "https://link.fund-one.org/a" };')).letter).to.equal("A");
        expect(gradeOf(scan(both + 'const page = "https://link.fund-one.org/a";')).letter).to.equal("A");
        // ...but an object that looks like a request is one, title or not.
        expect(gradeOf(scan(both + 'const l = { title: "One", method: "GET", url: "https://link.fund-one.org/a" };')).letter).to.equal("B");
    });
    it("says where the address was read as built on a base, and which names it followed", () => {
        const src = gate("ask") + pages("ask") + link;
        const r = requestsTraced(src);
        expect(r.built.map((b) => b.through.join(" ") + " | " + b.text)).to.deep.equal(['send ask | url + "&page=" + page']);
        expect(src.slice(r.built[0].at).startsWith('url + "&page="')).to.equal(true);
        expect([...r.requested.keys()].map((at) => src.slice(at, at + 26))).to.deep.equal(['"https://link.fund-one.org']);
        expect([...r.followed].sort()).to.deep.equal(["ask", "every", "send", "sendOne"]);
    });
    it("a method is found by its calls on any object, a plain function by its plain calls", () => {
        const via = (call: string) => requestsTraced('const net = { get(at) { return Zotero.HTTP.request("GET", at); } };\nfunction f(url) { ' + call + '; }').built.length;
        expect(via('other.get(url + "?a")')).to.equal(1);
        expect(via('get(url + "?a")')).to.equal(0);
    });
    it("follows a value, a template and .replace(), two steps and no further", () => {
        const n = (s: string) => requestsTraced(s).built.length;
        expect(n('function f(url) { const u = `${url}/x`; return fetch(u); }')).to.equal(1);
        expect(n('function f(url) { return fetch(url.replace("a", "b")); }')).to.equal(1);
        expect(n('function f(url) { return fetch(docUrl + "/x"); }')).to.equal(0);      // a page, by its name
        const chain = (k: number) => { let s = 'function f0(a) { return fetch(a); }\n'; for (let i = 1; i <= k; i++) s += `function f${i}(a) { return f${i - 1}(a); }\n`; return s + `f${k}(url + "x");`; };
        expect([0, 1, 2, 3].map((k) => n(chain(k)))).to.deep.equal([1, 1, 0, 0]);
    });
    // The other ways from a request to a fixed address: `why(...)` says which was found, "" for none.
    const why = (s: string) => [...requestsTraced(s).requested.values()].map((w) => w.split(",")[0]).join(" | ");
    it("inside: an address given to a request, or to a function that hands it on, up to three callers further", () => {
        expect(why('fetch("https://link.fund-one.org/a" + q);')).to.equal("it is given to a request");
        const chain = (k: number) => { let s = "function g0(a) { return fetch(a); }\n"; for (let i = 1; i <= k; i++) s += `function g${i}(a) { return g${i - 1}(a); }\n`; return s + `function run() { g${k}("https://link.fund-one.org/a"); }`; };
        expect(why(chain(0))).to.equal("it is given to a request through g0()");
        expect(why(chain(3))).to.equal("it is given to a request through g0() < g1() < g2() < g3()");
        expect(why(chain(4))).to.equal("");
        expect(why('function f(q) { const at = "https://link.fund-one.org/a"; return get2(at); }\nfunction get2(x) { return fetch(x); }')).to.equal("it is given to a request through get2()");
    });
    it("member: a request takes `o.address`: every fixed address kept under that member name, a link with a title apart", () => {
        const req = "function f(o) { return fetch(o.address); }\n";
        expect(why(req + 'const g = { address: "https://link.fund-one.org/a" };')).to.equal("a request takes a `.address`");
        expect(why(req + 'class G { address = "https://link.fund-one.org/a"; }')).to.equal("a request takes a `.address`");
        expect(why(req + 'const address = "https://link.fund-one.org/a";')).to.equal("");
        expect(why("function f(o) { return fetch(o.url); }\n" + 'const g = { title: "One", url: "https://link.fund-one.org/a" };')).to.equal("");
    });
    it("name: a request takes a plain name: a fixed address kept under it in that function or around it, not in another", () => {
        expect(why('const place = "https://link.fund-one.org/a"; function f() { return fetch(place); }')).to.equal("a request takes a `place`");
        expect(why('function f(q) { let place; place ??= "https://link.fund-one.org/a"; return fetch(place); }')).to.equal("a request takes a `place`");
        expect(why('function f(place) { return fetch(place); }\nfunction g() { const place = "https://link.fund-one.org/a"; open(place); }')).to.equal("");
    });
    it("an address opened, compared or looked for in a text is not a request; the plugin's own files are none", () => {
        const both = gate("ask") + pages("ask");
        for (const s of ['const url = v === "https://link.fund-one.org/a";', 'const url = v.startsWith("https://link.fund-one.org/a");', 'const url = Zotero.launchURL("https://link.fund-one.org/a");'])
            expect(why(both + s), s).to.equal("");
        expect(why('fetch(rootURI + "x.json"); fetch("chrome://wv/x"); const rootURI = { x: "https://link.fund-one.org/a" };')).to.equal("");
    });
    it("reads through brackets, a module, a base named in a call, and a name behind another", () => {
        const f = 'const o = { url: "https://link.fund-one.org/a" };\n';
        expect(why(f + 'function f(url) { return fetch((url) + "/x"); }')).to.contain("built on a base");
        expect(why("import.meta;\n" + f + 'function f(url) { return fetch(url + "/x"); }')).to.contain("built on a base");
        expect(why(f + 'function f(url) { fetch(getPref("apiUrl") + "/x"); fetch(url); }')).to.contain("built on a base");
        expect(why('const o = { endpoint: "https://link.fund-one.org/a" };\nfunction f() { const u = endpoint + "/x"; return fetch(u); }')).to.contain("built on a base");
    });
    it("the name of the address counts too when only its left end is a variable", () => {
        const o = 'const o = { endpoint: "https://link.fund-one.org/a" };\n';
        expect(why(o + 'function f() { const base = endpoint + "/v1"; return fetch(base + "/x"); }')).to.contain("built on a base");
        expect(why(o + "function f() { const base = endpoint + '/v1'; return fetch(`${base}/x`); }")).to.contain("built on a base");
    });
    it("a request inside a link is still a request; a variable called `href` is a name, `location` is not", () => {
        for (const s of ['Zotero.launchURL((await fetch("https://link.fund-one.org/a")).url);', 'location.href = fetch("https://link.fund-one.org/a");', '(0, Zotero.HTTP.request)("GET", "https://link.fund-one.org/a");'])
            expect(why("async function f() { " + s + " }"), s).to.equal("it is given to a request");
        expect(why('function f() { let href; href = "https://link.fund-one.org/a"; return fetch(href); }')).to.contain("`href`");
        expect(why('function f() { location = "https://link.fund-one.org/a"; return fetch(location); }')).to.equal("");
    });
    it("another argument of a request, a computed key and a default of a parameter are not kept under a name", () => {
        const both = gate("ask") + pages("ask");
        for (const s of ['const url = fetch(1, "https://link.fund-one.org/a");', 'const url = map["https://link.fund-one.org/a"];', 'const { url = "https://link.fund-one.org/a" } = opts;'])
            expect(why(both + "function other(map, opts) { " + s + " }"), s).to.equal("");
        // ...but one kept under a name inside that other argument is.
        expect(why(both + 'function other(q) { fetch(q, { headers: { url: "https://link.fund-one.org/a" } }); }')).to.contain("built on a base");
    });
    it("a function that calls itself many times ends at once, as in the Atlas (200 places a level)", () => {
        const t0 = Date.now();
        const r = requestsTraced("function again(at) { fetch(at); fetch(at + 1); fetch(at + 2); " + "again(at); ".repeat(50) + '}\nagain("https://link.fund-one.org/a");');
        expect(r.read).to.equal(true);
        expect(Date.now() - t0).to.be.below(500);
    });
    it("no request: nothing; a text that does not parse says so, and the check too", () => {
        for (const s of ["", 'const url = "https://link.fund-one.org/x";', "// fetch"]) {
            const r = requestsTraced(s);
            expect([r.read, r.built.length, r.requested.size, r.followed.size]).to.deep.equal([true, 0, 0, 0]);
        }
        expect(requestsTraced("fetch(url + ;").read).to.equal(false);
        expect(scan("fetch(url + ;").map((x) => x.concern + " " + x.why)).to.deep.equal(["low Its requests are not followed: the file does not parse here."]);
    });
});
