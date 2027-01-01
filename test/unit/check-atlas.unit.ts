// Node-tier tests for the Zotero Plugins Atlas guard (scripts/check-atlas-lib.mjs, `npm run check:atlas`;
// no Zotero): each check on a small fixture, the grade it gives, and what keeps a finding out (a comment,
// a regex literal, a give-back, a recorded host). The Atlas reads code, not comments; it rates the worst
// finding: any high -> C, any medium -> B, else A.
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node
// (as amber-light.unit.ts).
// @ts-ignore
import { readFileSync } from "node:fs";
import {
    lex, scanUnits, hiddenCharacters, obfuscationCounts, obfuscationVerdict, coverageFindings, gradeOf, fails,
    pageScripts, hostOf, MAX_FILE,
} from "../../scripts/check-atlas-lib.mjs";

type F = { cap: string; concern: string; host?: string; why?: string; offset?: number };

const KNOWN = {
    hosts: {
        "api.crossref.org": { category: "scholarly-api" },
        "theses.fr": { category: "unknown", note: "untraced" },
        "*.workers.dev": { category: "cloud-function" },
        "*.github.io": { category: "code-hosting" },
    },
    ignore: ["www.w3.org"],
    plainHttp: ["http://www.wikidata.org/entity/"],
    developerNames: ["mjthoraval"],
    installSites: { getInstallForURL: 1 },
};

function scan(text: string, known: object = KNOWN): F[] {
    return scanUnits([{ file: "index.js", text, base: 0 }], known).findings as unknown as F[];
}
const caps = (fs: F[], concern?: string) => fs.filter((f) => !concern || f.concern === concern).map((f) => f.cap).sort();
const worst = (fs: F[]) => gradeOf(fs).letter;

describe("check:atlas lexer", () => {
    it("separates comments, strings, template text and regex literals from code", () => {
        const src = 'const a = "x // y"; // ctypes.open\nconst r = /a\\/b/g; const t = `p${q}s`;';
        const lx = lex(src);
        expect(lx.code.length).to.equal(src.length);
        expect(lx.code).to.not.include("ctypes");
        expect(lx.code).to.not.include("x // y");
        expect(lx.code).to.include("q");
        expect(lx.strings.map((s) => s.value)).to.deep.equal(["x // y", "p", "s"]);
        expect(lx.regexes.length).to.equal(1);
        expect(lx.bare).to.include("x // y");
        expect(lx.bare).to.not.include("ctypes.open");
    });
    it("resolves string escapes, as the Atlas reads a literal's value", () => {
        const lx = lex('const u = "resource://gre/modules/c\\x74ypes.sys.mjs";');
        expect(lx.strings[0].value).to.equal("resource://gre/modules/ctypes.sys.mjs");
    });
    it("reads a division as a division", () => {
        const lx = lex("const k = a / b; const w = c / d;");
        expect(lx.regexes.length).to.equal(0);
    });
});

describe("check:atlas native code (the finding that once cost the A)", () => {
    it("an import of js-ctypes is 'Loads native code', medium: grade B, the check fails", () => {
        const fs = scan('const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");\nconst lib = ctypes.open("user32.dll");\n');
        const native = fs.filter((f) => f.cap === "native-code");
        expect(native.length).to.equal(2);              // the module string and the ctypes.* chain
        expect(native.every((f) => f.concern === "medium")).to.equal(true);
        expect(worst(fs)).to.equal("B");
        expect(fails(fs)).to.equal(true);
    });
    it("js-ctypes named in a comment only is no finding (the Atlas reads code)", () => {
        const fs = scan("// the window icons no longer use ctypes.open(\"user32\")\nconst x = 1;\n");
        expect(caps(fs)).to.not.include("native-code");
        expect(fails(fs)).to.equal(false);
    });
});

describe("check:atlas code it runs", () => {
    it("eval of a value read with fetch(...).text() is remote code: high, grade C", () => {
        const fs = scan("async function load(page, url) {\n  const s = await (await fetch(url)).text();\n  page.eval(s);\n}\n");
        expect(caps(fs, "high")).to.deep.equal(["remote-code"]);
        expect(worst(fs)).to.equal("C");
    });
    it("eval of a call around a stored response stays dynamic code (low), as note-editor.ts does today", () => {
        const fs = scan("const P = {\n  async init() { this.code = await (await fetch(root + 'x.js')).text(); },\n  run(page) { return page.eval(String(this.code || '')); },\n};\n");
        expect(caps(fs)).to.include("dynamic-code");
        expect(caps(fs)).to.not.include("remote-code");
        expect(fails(fs)).to.equal(false);
    });
    it("...but the same property built into a string is remote code (the trap the Learn report names)", () => {
        const fs = scan("const P = {\n  async init() { this.code = await (await fetch(root + 'x.js')).text(); },\n  run(page) { return page.eval('(' + this.code + ')'); },\n};\n");
        expect(caps(fs, "high")).to.include("remote-code");
    });
    it("...and built into a template string too", () => {
        const fs = scan("const P = {\n  async init() { this.code = await (await fetch(root + 'x.js')).text(); },\n  run(page) { return page.eval(`(${this.code})`); },\n};\n");
        expect(caps(fs, "high")).to.include("remote-code");
        const plain = scan("function f(page, n) { return page.eval(`(${n})`); }\n");
        expect(caps(plain, "high")).to.deep.equal([]);
    });
    it("eval of one string literal is a constant: no finding", () => {
        expect(caps(scan('iw.eval("(function(){ return 1; })()");\n'))).to.deep.equal([]);
    });
    it("loadSubScript of an https address is remote code", () => {
        const fs = scan('Services.scriptloader.loadSubScript("https://cdn.jsdelivr.net/x.js", win);\n', { ...KNOWN, hosts: { ...KNOWN.hosts, "cdn.jsdelivr.net": { category: "cdn" } } });
        expect(caps(fs, "high")).to.include("remote-code");
        const one = scan('Services.scriptloader.loadSubScript("https://cdn.jsdelivr.net/x.js");\n', { ...KNOWN, hosts: { ...KNOWN.hosts, "cdn.jsdelivr.net": { category: "cdn" } } });
        expect(caps(one, "high")).to.include("remote-code");
    });
});

describe("check:atlas settings that aren't its own", () => {
    it("the link prompt turned off with a clearUserPref of the same name beside it is low", () => {
        const fs = scan('function sync(on) {\n  const name = "network.protocol-handler.warn-external.zotero";\n  if (on) Services.prefs.setBoolPref(name, false);\n  else Services.prefs.clearUserPref(name);\n}\n');
        const s = fs.filter((f) => f.cap === "changes-settings-zotero");
        expect(s.map((f) => f.concern)).to.deep.equal(["low"]);
    });
    it("...and without the give-back it is medium: grade B", () => {
        const fs = scan('Services.prefs.setBoolPref("network.protocol-handler.warn-external.zotero", false);\n');
        expect(caps(fs, "medium")).to.deep.equal(["changes-settings-zotero"]);
        expect(worst(fs)).to.equal("B");
    });
    it("a give-back written as one string literal counts too (a call whose only argument is a string)", () => {
        const fs = scan('Services.prefs.setBoolPref("network.protocol-handler.warn-external.zotero", false);\nServices.prefs.clearUserPref("network.protocol-handler.warn-external.zotero");\n');
        expect(fs.filter((f) => f.cap === "changes-settings-zotero").map((f) => f.concern)).to.deep.equal(["low"]);
    });
    it("turning the prompt back on (true) is no change", () => {
        expect(caps(scan('Services.prefs.setBoolPref("network.protocol-handler.warn-external.zotero", true);\n'))).to.deep.equal([]);
    });
    it("alwaysAskBeforeHandling = false + store(): low with `= true` in the same function, medium without", () => {
        const both = scan("function f(h, svc, on) {\n  if (on) h.alwaysAskBeforeHandling = false;\n  else h.alwaysAskBeforeHandling = true;\n  svc.store(h);\n}\n");
        expect(both.filter((f) => f.cap === "changes-settings-zotero").map((f) => f.concern)).to.deep.equal(["low"]);
        const one = scan("function f(h, svc) {\n  h.alwaysAskBeforeHandling = false;\n  svc.store(h);\n}\n");
        expect(caps(one, "medium")).to.deep.equal(["changes-settings-zotero"]);
    });
    it("a proxy pref through a name, Zotero's server through Zotero.Prefs: medium", () => {
        expect(caps(scan('function f() { const p = "network.proxy.type"; Services.prefs.setIntPref(p, 1); }\n'), "medium")).to.deep.equal(["changes-settings-zotero"]);
        expect(caps(scan('Zotero.Prefs.set("httpServer.enabled", true);\n'), "medium")).to.deep.equal(["changes-settings-zotero"]);
        expect(caps(scan('Zotero.Prefs.set("weavero.links", true);\n'))).to.deep.equal([]);
    });
    it("a security pref is high: grade C", () => {
        const fs = scan('Services.prefs.setBoolPref("xpinstall.signatures.required", false);\n');
        expect(caps(fs, "high")).to.deep.equal(["disables-security"]);
        expect(worst(fs)).to.equal("C");
    });
});

describe("check:atlas add-ons", () => {
    const upd = (opts: string) => "/** Install the update, as Zotero's updater does. */\nasync function upd(entry) {\n  const install = await AM.getInstallForURL(entry.update_link, " + opts + ");\n  install.install();\n}\n";
    it("its own update checked against a hash is low (the card's rating)", () => {
        const fs = scan(upd("{ hash: entry.update_hash, name: \"Weavero\" }"));
        expect(fs.filter((f) => f.cap === "self-installs").map((f) => f.concern)).to.deep.equal(["low"]);
        expect(fails(fs)).to.equal(false);
    });
    it("without a hash it is high", () => {
        expect(caps(scan(upd("{ name: \"Weavero\" }")), "high")).to.deep.equal(["self-installs"]);
    });
    it("an install route beyond the pinned count is medium", () => {
        const fs = scan(upd("{ hash: entry.update_hash }"), { ...KNOWN, installSites: {} });
        expect(caps(fs, "medium")).to.deep.equal(["self-installs"]);
    });
    it("a listener that returns false holds other add-ons: medium; one that returns nothing is none", () => {
        expect(caps(scan("AM.addAddonListener({ onInstalling(addon) { return false; } });\n"), "medium")).to.deep.equal(["changes-addons"]);
        expect(caps(scan("AM.addAddonListener({ onInstalled(addon) { refresh(addon); } });\n"))).to.deep.equal([]);
    });
    it("disable() on an add-on from the AddonManager is medium", () => {
        expect(caps(scan('async function off() {\n  const addon = await AddonManager.getAddonByID("other@x");\n  await addon.disable();\n}\n'), "medium")).to.deep.equal(["changes-addons"]);
    });
});

describe("check:atlas network, database, programs", () => {
    it("an http-on-* observer is medium; named in a comment, nothing", () => {
        expect(caps(scan('Services.obs.addObserver(obs, "http-on-modify-request");\n'), "medium")).to.deep.equal(["network-intercept"]);
        expect(caps(scan("// observes http-on-modify-request? no\nServices.obs.addObserver(obs, \"memory-pressure\");\n"))).to.deep.equal([]);
    });

    // beta.4 (2026-12-28): the site's checker gave B, this one A -- the notices' names came from a loop.
    it("an http-on-* observer whose topic comes from a loop, an array or a call is medium all the same", () => {
        for (const how of [
            'var T = ["http-on-modify-request", "http-on-examine-response"];\nfor (const t of T) Services.obs.addObserver(obs, t);\n',
            'const ASKED = "http-on-modify-request", MORE = ["http-on-examine-response"];\nfunction w() { const topics = [ASKED, ...MORE]; for (const t of topics) g.Services.obs.addObserver(obs, t); }\n',
            '["http-on-examine-response"].forEach((t) => Services.obs.addObserver(obs, t));\n',
            'Services.obs.addObserver(obs, pick("http-on-examine-response"));\n',
            "const T = `http-on-modify-request`;\nServices.obs.addObserver(obs, T2());\n",
        ]) expect(caps(scan(how), "medium"), how).to.deep.equal(["network-intercept"]);
    });

    it("a topic nobody can tell is no finding where the code names no http-on-* notice, nor a named one without an observer", () => {
        expect(caps(scan('for (const t of ["memory-pressure", "idle-daily"]) Services.obs.addObserver(obs, t);\n'))).to.deep.equal([]);
        expect(caps(scan('// http-on-modify-request\nfor (const t of topics) Services.obs.addObserver(obs, t);\n'))).to.deep.equal([]);
        expect(caps(scan('const WORDS = ["http-on-modify-request"];\nServices.obs.addObserver(obs, "memory-pressure");\n'))).to.deep.equal([]);
    });
    it("SQL that writes Zotero's tables is high, its own table medium, a SELECT nothing", () => {
        expect(caps(scan('await Zotero.DB.queryAsync("INSERT INTO items (itemID) VALUES (?)", [1]);\n'), "high")).to.deep.equal(["db-write-zotero"]);
        expect(caps(scan('await Zotero.DB.queryAsync("CREATE TABLE IF NOT EXISTS wvCache (k TEXT)");\n'), "medium")).to.deep.equal(["db-write"]);
        expect(caps(scan('await Zotero.DB.queryAsync("SELECT itemID FROM items");\n'))).to.deep.equal([]);
    });
    it("launching a program is medium; files and the clipboard are low", () => {
        expect(caps(scan('const p = Components.classes["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);\n'), "medium")).to.deep.equal(["process-launch", "process-launch"]);
        expect(caps(scan('await IOUtils.readUTF8(path); Zotero.Utilities.Internal.copyTextToClipboard("x");\n'))).to.deep.equal(["clipboard", "filesystem"]);
        expect(caps(scan("const f = Zotero.File.pathToFile(p);\n"))).to.deep.equal([]);
    });
});

describe("check:atlas hidden characters", () => {
    const RLI = "\u2068", PDI = "\u2069";
    it("a direction isolate left open before letters is high (ST-UNICODE): grade C", () => {
        const text = 'const label = "' + RLI + 'admin";\n';
        const lx = lex(text);
        expect(hiddenCharacters(text, lx.regexes, lx.strings.map((s) => s.quoted)).map((h) => h.kind)).to.deep.equal(["bidi-control"]);
        expect(worst(scan(text))).to.equal("C");
    });
    it("closed on the same line, inside a regex literal, or written as an escape: nothing", () => {
        expect(caps(scan('const s = "' + RLI + "name" + PDI + '";\n'))).to.deep.equal([]);
        expect(caps(scan("s.replace(/" + RLI + "x/g, '');\n"))).to.deep.equal([]);
        expect(caps(scan('const s = "\\u2068admin";\n'))).to.deep.equal([]);
    });
    it("four zero-width spaces in code, or a tag character, are high; four inside a string are not", () => {
        const zw = "\u200b".repeat(4);
        expect(caps(scan("const a = 1;" + zw + "\n"), "high")).to.deep.equal(["hidden-characters"]);
        expect(caps(scan('const a = "x' + zw + 'y";\n'))).to.deep.equal([]);
        expect(caps(scan("const a = 1; // \u{E0041}\n"), "high")).to.deep.equal(["hidden-characters"]);
    });
});

describe("check:atlas obfuscation", () => {
    const counts = (o: object) => ({ identifiers: 1000, hex: 0, firstHex: -1, raw: 0, escapes: 0, firstEscape: -1, signatures: [], ...o });
    it("counts `_0x` names and escaped printable characters", () => {
        const c = obfuscationCounts(lex('var _0x1a2b = "\\x41\\x42"; var b = _0x1a2b;'));
        expect(c.hex).to.equal(2);
        expect(c.escapes).to.equal(8);
    });
    it("one signal is 'possibly obfuscated' (medium); two kinds are obfuscated (high); none is none", () => {
        expect(obfuscationVerdict({ "a.js": counts({ hex: 60 }) }).concern).to.equal("medium");
        expect(obfuscationVerdict({ "a.js": counts({ raw: 3000, escapes: 1200 }) }).concern).to.equal("medium");
        expect(obfuscationVerdict({ "a.js": counts({ hex: 60, signatures: [{ kind: "string-array-rotation", offset: 0 }] }) }).concern).to.equal("high");
        expect(obfuscationVerdict({ "a.js": counts({ hex: 10 }) }).concern).to.equal("none");
    });
});

describe("check:atlas where data goes", () => {
    const text = [
        'const a = "https://api.crossref.org/works?q=" + q;',
        'const b = "https://theses.fr/api/v1/x";',
        'const c = "https://proxy.wv.workers.dev/x";',
        'const d = "https://api.newsource.org/v1";',
        'const e = "http://www.wikidata.org/entity/Q1";',
        'const f = "http://api.crossref.org/works";',
        'const g = "http://www.w3.org/2000/svg";',
        'const h = { helpURL: "https://mjthoraval.github.io/Weavero/" };',
        'const i = { API_BASE: "https://mjthoraval.github.io/api/v1" };',
        '// "https://commented.example-host.org/x" in a comment',
    ].join("\n") + "\n";
    const fs = scan(text).filter((f) => f.cap === "data-sharing" || f.cap === "sends-unencrypted");
    const by = (host: string) => fs.filter((f) => f.host === host).map((f) => f.cap + ":" + f.concern).sort();
    it("a named scholarly service is low; a recorded unknown host low (untraced)", () => {
        expect(by("api.crossref.org")).to.deep.equal(["data-sharing:low", "sends-unencrypted:medium"]);
        expect(by("theses.fr")).to.deep.equal(["data-sharing:low"]);
    });
    it("a cloud function or an unrecorded host is medium", () => {
        expect(by("proxy.wv.workers.dev")).to.deep.equal(["data-sharing:medium"]);
        expect(by("api.newsource.org")).to.deep.equal(["data-sharing:medium"]);
    });
    it("a recorded plain-http identifier and an ignored namespace are none; a comment is nothing", () => {
        expect(by("www.wikidata.org")).to.deep.equal(["data-sharing:none"]);
        expect(by("www.w3.org")).to.deep.equal([]);
        expect(by("commented.example-host.org")).to.deep.equal([]);
    });
    it("the developer's site as a help link is none; as an API base it is medium", () => {
        const dev = fs.filter((f) => f.host === "mjthoraval.github.io").map((f) => f.concern);
        expect(dev).to.deep.equal(["medium"]);     // one finding per host: the API base makes it a server
        const help = scan('const h = { helpURL: "https://mjthoraval.github.io/Weavero/" };\n').filter((f) => f.host === "mjthoraval.github.io");
        expect(help.map((f) => f.concern)).to.deep.equal(["none"]);
    });
    it("reads hosts as the Atlas does: placeholders and template holes are no destination", () => {
        expect(hostOf("https://www.example.com/x")).to.equal(null);
        expect(hostOf("https://doi.org,")).to.deep.equal({ scheme: "https", host: "doi.org" });
        expect(hostOf("https://")).to.equal(null);
    });
});

describe("check:atlas pages, coverage and grade", () => {
    it("reads an XHTML page's inline scripts (CDATA blanked) and lists its web scripts", () => {
        const html = '<html:script><![CDATA[var x = 1;]]></html:script><script src="https://cdn.example.org/x.js"></script><script src="chrome://wv/content/prefs.js"/>';
        const pg = pageScripts(html);
        expect(pg.units.length).to.equal(1);
        expect(pg.units[0].text.trim()).to.equal("var x = 1;");
        expect(html.slice(pg.units[0].base).startsWith("<![CDATA[")).to.equal(true);
        expect(pg.remote.map((r) => r.url)).to.deep.equal(["https://cdn.example.org/x.js"]);
    });
    it("a file over 64 MiB, or over 20% of the bytes unparsed, means no grade", () => {
        expect(gradeOf(coverageFindings([{ path: "index.js", bytes: MAX_FILE + 1, parsed: true }])).letter).to.equal("–");
        expect(gradeOf(coverageFindings([{ path: "a.js", bytes: 30, parsed: false }, { path: "b.js", bytes: 70, parsed: true }])).letter).to.equal("–");
        const ok = coverageFindings([{ path: "a.js", bytes: 10, parsed: false }, { path: "b.js", bytes: 90, parsed: true }]) as unknown as F[];
        expect(ok.map((f) => f.concern)).to.deep.equal(["low"]);
        expect(gradeOf(ok).letter).to.equal("A");
    });
    it("the worst finding sets the grade: none/low A, medium B, high C", () => {
        expect(gradeOf([]).letter).to.equal("A");
        expect(gradeOf([{ cap: "x", concern: "low" }]).letter).to.equal("A");
        expect(gradeOf([{ cap: "x", concern: "medium" }, { cap: "y", concern: "low" }]).letter).to.equal("B");
        expect(gradeOf([{ cap: "x", concern: "high" }, { cap: "y", concern: "medium" }]).letter).to.equal("C");
        expect(fails([{ cap: "x", concern: "low" }])).to.equal(false);
        expect(fails([{ cap: "x", concern: "unknown" }])).to.equal(true);
    });
});

// atlas-known.json turns a host finding low ("unknown" category) and allows the install calls it
// counts: an entry added there would let a new untraced host or a new install route pass the build
// with no decision. The AGENTS.md invariant makes both the maintainer's decision first, so the
// reviewed set is pinned here: a change to it shows up as a change to this test in the diff
// (review of atlasguard, 2026-12-14).
describe("check:atlas reviewed facts stay as reviewed", () => {
    const known = JSON.parse(readFileSync(new URL("../../scripts/atlas-known.json", import.meta.url), "utf8"));
    it("the hosts recorded as unknown to the Atlas are exactly the reviewed eighteen", () => {
        const unknown = Object.keys(known.hosts).filter((h) => known.hosts[h].category === "unknown").sort();
        // Links to a researcher's profile, never requested (scholarmate, scopus, webofscience, xueshu): MJT
        // 2026-12-22 12:03. The two APS meeting sites, read on Look Up What Is Missing only: MJT 2026-12-22 13:18.
        // zbMATH Open, asked on a look-up the user clicked, and its pages: MJT 2026-12-22 18:02 and 18:08.
        // anr.fr, help.inspirehep.net, opendatacommons.org and tabular-api.data.gouv.fr were recorded as scholarly services, which
        // the Atlas's table (2026.12.17) does not list: the check could not say B for the link to anr.fr (1.4.0-beta.4 and beta.5).
        expect(unknown).to.deep.equal([
            "academictree.org", "anr.fr", "api.zbmath.org", "help.inspirehep.net", "meetings-archive.aps.org", "meetings.aps.org", "opendatacommons.org", "prosemirror.net", "qlever.dev", "tabular-api.data.gouv.fr", "theses.fr", "www.idref.fr", "www.openstreetmap.org",
            "www.scholarmate.com", "www.scopus.com", "www.webofscience.com", "xueshu.baidu.com", "zbmath.org",
        ]);
    });
    it("the install calls allowed are Weavero's one self-update", () => {
        expect(known.installSites).to.deep.equal({ getInstallForURL: 1 });
    });
});
