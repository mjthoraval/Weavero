// Node-tier unit tests for the one table of the services Weavero asks (src/lib/net-sources.ts) and the one gate every
// request passes (src/lib/net-gate.ts); netset141, MJT 2026-12-23 06:35, "One list, all on", 06:36, "Kept and marked".
// The code is read too: a request sent from another file, or to a host the table does not have, fails here. No network.
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node (as features.unit.ts).
// @ts-ignore
import { readdirSync, readFileSync } from "node:fs";
// @ts-ignore
import { join, relative } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";
import { WV_NET_TODAY_PREF, wvCrossref, wvNetCounts, wvNetOffIds, wvNetOffOf, wvNetOffUrl, wvNetOn, wvNetPref, wvNetRequest, wvNetWithin } from "../../src/lib/net-gate";
import { WV_NET_GAP_MS, WV_NET_IDS, WV_NET_PEOPLE, WV_NET_SOURCES, wvNetMoved, wvNetName, wvNetOf, wvNetTally, wvNetToday } from "../../src/lib/net-sources";
import { WV_PREFS } from "../../src/modules/prefs-table";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e: { name: string; isDirectory(): boolean }) => (e.isDirectory() ? files(join(dir, e.name)) : /\.(ts|js)$/.test(e.name) ? [join(dir, e.name)] : []));
const code = files(join(ROOT, "src")).map((f) => ({ name: relative(join(ROOT, "src"), f).replace(/\\/g, "/"), text: readFileSync(f, "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "") }));

/** The lines of `text` that send a request by themselves. Promise<XMLHttpRequest> is a type; a class's own method called fetch,
 *  written `fetch(ref: Ref)` and called `this.fetch(ref)`, is not the window's (lib/pdf-append.ts reads a PDF's objects so). */
const sends = (text: string): string[] => text.split(/\r?\n/).filter((l) => /\bHTTP\s*\.\s*\w+\s*\(|\bXMLHttpRequest\b(?!>)|(?<!\bthis\.)\bfetch\s*\((?!\w+\??\s*:)|\bnewChannel\w*\s*\(|\bsendBeacon\b|\bWebSocket\b|\bEventSource\b/.test(l)).map((l) => l.trim());

/** Files of the add-on itself, read with fetch: nothing leaves the computer. */
const LOCAL: Record<string, number> = { "index.ts": 1, "modules/note-editor.ts": 1, "modules/tabs.ts": 1, "modules/reader.ts": 1, "modules/reader-panels.ts": 3 };

describe("lib/net-sources -- one table, one gate, in the code", () => {
    it("no file but the gate sends a request: a new one has to pass it", () => {
        const out: Record<string, string[]> = {};
        for (const f of code) { const l = sends(f.text); if (l.length) out[f.name] = l; }
        expect(out["lib/net-gate.ts"], "the gate").to.deep.equal(["return Zotero.HTTP.request(method, url, options);"]);
        delete out["lib/net-gate.ts"];
        expect(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])), JSON.stringify(out, null, 1)).to.deep.equal(LOCAL);
    });

    it("a redirect stays with its service: https, the same host, another address; anything else leads nowhere", () => {
        const at = "https://api.openalex.org/authors/A1?select=id";
        for (const to of ["https://api.openalex.org/authors/A2?select=id", "/authors/A2?select=id", "https://API.openalex.org:443/authors/A2?select=id"]) expect(wvNetMoved(at, to), to).to.equal("https://api.openalex.org/authors/A2?select=id");
        for (const to of ["", null, at, "http://api.openalex.org/authors/A2", "https://api.openalex.org:8443/authors/A2", "https://x@api.openalex.org/authors/A2", "//example.com/authors/A2",
            "https://api.openalex.org.example.com/authors/A2", "https://api.crossref.org/works", "data:,a", "https://"]) expect(wvNetMoved(at, to), String(to)).to.equal("");
        expect(wvNetMoved("https://example.com/a", "https://example.com/b"), "no service of the table").to.equal("");
    });

    it("the reader of the code has teeth", () => {
        for (const l of ["const r = await Zotero.HTTP.request('GET', u);", "Zotero.HTTP.download(u, p)", "new XMLHttpRequest()", "await fetch(u)", "win.navigator.sendBeacon(u)"]) expect(sends(l), l).to.have.length(1);
        expect(sends("win.fetch(u)")).to.have.length(1);
        expect(sends("this._prefetch(u); refetch(u)")).to.deep.equal([]);
        expect(sends("fetch(ref: Ref): Obj {\nconst node = this.fetch(ref);")).to.deep.equal([]);
    });

    it("every address of the code that is asked for data is of a host of the table", () => {
        const API = /https:\/\/((?:api|pub|query)\.[a-z0-9.-]+|qlever\.dev|inspirehep\.net(?=\/api)|theses\.fr(?=\/api)|www\.idref\.fr(?=\/services)|www\.ebi\.ac\.uk|[a-z0-9.-]+(?=\/(?:api|rest|webservices)\/))/g;
        let n = 0;
        for (const f of code) for (const m of f.text.matchAll(API)) { n++; expect(wvNetOf("https://" + m[1] + "/"), f.name + ": " + m[1]).to.not.equal(""); }
        expect(n, "addresses read").to.be.greaterThan(12);
    });

    it("Settings' list is the table: the same services, in the same order, each with its tick, all on", () => {
        const html = readFileSync(join(ROOT, "src", "prefs.html"), "utf8");
        const ids = (re: RegExp) => [...html.matchAll(re)].map((m) => m[1]);
        expect(ids(/data-wv-src="(\w+)"/g)).to.deep.equal([...WV_NET_IDS]);
        expect(ids(/preference="extensions\.zotero\.weavero\.sources\.(\w+)"/g)).to.deep.equal([...WV_NET_IDS]);
        expect(ids(/weavero-pref-source-gives" data-l10n-args='\{"source":"(\w+)"\}'/g)).to.deep.equal([...WV_NET_IDS]);
        const table = WV_PREFS;
        expect(Object.keys(table).filter((k) => k.startsWith("sources."))).to.deep.equal(WV_NET_IDS.map((k) => "sources." + k));
        for (const k of WV_NET_IDS) expect(table["sources." + k].def, k).to.equal(true);
    });

    it("the pages of a researcher list the same, in the same order; each language says what every one gives", () => {
        const shown = Object.keys(WV_NET_SOURCES).filter((k) => (WV_NET_IDS as readonly string[]).includes(k));
        expect(shown).to.deep.equal([...WV_NET_IDS]);
        expect(WV_NET_PEOPLE).to.deep.equal(Object.keys(WV_NET_SOURCES).filter((k) => k !== "crossref" && k !== "ads"));
        for (const loc of ["en-US", "de", "es-ES", "fr-FR", "it-IT", "zh-CN"]) {
            const ftl = readFileSync(join(ROOT, "src", "locale", loc, "weavero.ftl"), "utf8").replace(/\r/g, "");
            const m = /^weavero-pref-source-gives =\n((?:[ \t].*\n)+)/m.exec(ftl);
            expect(m, loc).to.not.equal(null);
            for (const k of [...WV_NET_IDS, "s2key", "adskey"]) expect(m![1], loc + ": " + k).to.match(new RegExp("^\\s+\\*?\\[" + k + "\\] \\S", "m"));
        }
    });
});

describe("lib/net-sources -- a service by its address", () => {
    it("the exact host over https; nothing else", () => {
        expect(wvNetOf("https://api.openalex.org/works?x=1")).to.equal("openalex");
        expect(wvNetOf("https://QLEVER.dev/api/wikidata?query=x")).to.equal("wikidata");
        expect(wvNetOf("https://meetings-archive.aps.org/x")).to.equal("aps");
        for (const u of ["http://api.openalex.org/works", "https://api.openalex.org.example.com/", "https://example.org/?u=https://theses.fr/", "https://openalex.org/", "https://api.openalex.org:8443/", "", "no address"]) expect(wvNetOf(u), u).to.equal("");
    });

    it("theses.fr and IdRef ask for 5 s between two requests (their robots.txt), Crossref for 1 s without an e-mail address; no other", () => {
        expect(WV_NET_GAP_MS).to.be.at.least(5000);
        expect(Object.keys(WV_NET_SOURCES).filter((k) => WV_NET_SOURCES[k].gap)).to.deep.equal(["thesesfr", "idref", "crossref"]);
    });

    it("a name for each; an unknown id is its own", () => {
        expect(wvNetName("s2")).to.equal("Semantic Scholar");
        expect(wvNetName("kumquat")).to.equal("kumquat");
    });

    it("the day's counts: one more, none from another day, nothing odd", () => {
        const d = new Date(2026, 11, 23, 9), next = new Date(2026, 11, 24, 0, 5);
        const v = wvNetTally(wvNetTally(wvNetTally("", "openalex", d), "openalex", d), "hal", d);
        expect(wvNetToday(v, d)).to.deep.equal({ openalex: 2, hal: 1 });
        expect(wvNetToday(v, next)).to.deep.equal({});
        expect(wvNetToday(wvNetTally(v, "hal", next), next)).to.deep.equal({ hal: 1 });
        for (const bad of [null, undefined, "{", "[]", 3, "null", JSON.stringify({ day: "2026-12-23", n: { openalex: "9", hal: -1, orcid: 1.5, nobody: 4 } })]) expect(wvNetToday(bad, d), String(bad)).to.deep.equal({});
    });
});

describe("lib/net-gate -- what passes", () => {
    const g = globalThis as unknown as { Zotero?: unknown };
    const was = g.Zotero;
    let prefs: Record<string, unknown> = {}, asked: string[] = [];
    beforeEach(() => {
        prefs = {}; asked = [];
        g.Zotero = {
            Prefs: { get: (k: string) => prefs[k], set: (k: string, v: unknown) => { prefs[k] = v; } },
            HTTP: { request: (m: string, u: string) => { asked.push(m + " " + u); return u.endsWith("/never") ? new Promise(() => {}) : Promise.resolve({ status: 200 }); } },
        };
    });
    afterEach(() => { g.Zotero = was; });
    const fails = (p: Promise<unknown>) => p.then(() => { throw new Error("it was sent"); }, (e: unknown) => e as Error);

    it("on unless turned off; the ones without a tick always", () => {
        for (const k of WV_NET_IDS) expect(wvNetOn(k), k).to.equal(true);
        prefs[wvNetPref("hal")] = false;
        prefs[wvNetPref("crossref")] = false;
        expect(wvNetOffIds()).to.deep.equal(["hal"]);
        expect(wvNetOn("crossref")).to.equal(true);
        expect(wvNetOffUrl("https://api.archives-ouvertes.fr/ref/author/")).to.equal("hal");
        expect(wvNetOffUrl("https://api.openalex.org/works")).to.equal("");
        expect(wvNetOffUrl("https://example.org/")).to.equal("");
    });

    it("a service turned off is not asked, whatever its host, and the caller learns which", async () => {
        for (const id of WV_NET_IDS) {
            prefs[wvNetPref(id)] = false;
            for (const h of WV_NET_SOURCES[id].hosts) {
                const e = await fails(wvNetRequest("GET", "https://" + h + "/x", {}));
                expect(wvNetOffOf(e), h).to.equal(id);
            }
        }
        expect(asked).to.deep.equal([]);
        expect(wvNetCounts(), "nothing counted").to.deep.equal({});
    });

    it("a host the table does not have is refused; a feed's picture and Weavero's own update file are named as such", async () => {
        const e = await fails(wvNetRequest("GET", "https://example.org/a?name=Kumquat", {}));
        expect(e.message).to.equal("not one of Weavero's services: https://example.org/a");
        expect(wvNetOffOf(e)).to.equal("");
        await wvNetRequest("GET", "https://example.org/p.png", {}, "picture");
        expect(asked).to.deep.equal(["GET https://example.org/p.png"]);
    });

    it("each request is counted, for its day", async () => {
        await wvNetRequest("GET", "https://api.openalex.org/a", {});
        await wvNetRequest("POST", "https://api.semanticscholar.org/b", {});
        await wvNetRequest("GET", "https://api.openalex.org/c", {});
        expect(wvNetCounts()).to.deep.equal({ openalex: 2, s2: 1 });
        expect(String(prefs[WV_NET_TODAY_PREF]), "counts and a day, no address").to.match(/^\{"day":"\d{4}-\d\d-\d\d","n":\{"openalex":2,"s2":1\}\}$/);
    });

    it("theses.fr: the second waits its turn; turned off while it waits, it is never sent", async function () {
        this.timeout(9000);
        const t0 = Date.now();
        await wvNetRequest("GET", "https://theses.fr/1", {});
        const second = wvNetRequest("GET", "https://theses.fr/2", {}).then(() => null, (e: unknown) => e);
        await new Promise((r) => { setTimeout(r, 50); });
        expect(asked).to.deep.equal(["GET https://theses.fr/1"]);
        prefs[wvNetPref("thesesfr")] = false;
        expect(wvNetOffOf(await second)).to.equal("thesesfr");
        expect(asked).to.have.length(1);
        prefs[wvNetPref("thesesfr")] = true;
        await wvNetRequest("GET", "https://theses.fr/3", {});
        expect(Date.now() - t0, "5 s after the first").to.be.at.least(5000);
        expect(asked).to.have.length(2);
    });

    // Found in review, 2026-12-29: the turn was given back first, and the next in line was asked before the wait was set.
    it("Crossref refuses, saying how long or not: who waits for a turn is not asked before the wait is over", async function () {
        this.timeout(9000);
        for (const after of ["2", null]) {
            wvCrossref.clear();
            asked = [];
            let refuse = (_e: Error) => {};
            (g.Zotero as { HTTP: object }).HTTP = { request: (_m: string, u: string) => { asked.push(u); return u.endsWith("/first") ? new Promise((_ok, no) => { refuse = no; }) : Promise.resolve({ status: 200 }); } };
            const first = wvNetRequest("GET", "https://api.crossref.org/works/first", {}).then(() => 0, (e: { status: number }) => e.status);
            let want = true;
            const second = wvNetRequest("GET", "https://api.crossref.org/works/second", {}, undefined, { off: () => !want }).then(() => "", (e: Error) => e.message);
            await new Promise((r) => { setTimeout(r, 300); });   // the pause between two records is over
            expect(asked, "fixture: one at a time").to.have.length(1);
            refuse(Object.assign(new Error("HTTP 429"), { status: 429, xmlhttp: { getResponseHeader: () => after } }));
            expect(await first).to.equal(429);
            await new Promise((r) => { setTimeout(r, 700); });
            expect(asked, "Retry-After " + after).to.have.length(1);
            expect(wvCrossref.held() - Date.now()).to.be.within(after ? 1 : 3000, after ? 2000 : 5000);
            want = false;
            wvCrossref.poke();
            expect(await second).to.equal("given up");
        }
        wvCrossref.clear();
    });

    // refsonline141d (independent review of 2026-12-23, finding 2): the limit counted the wait for the turn, so the later ones of
    // several lookups were given up, and sent all the same.
    it("a limited request: its time starts with its turn; one never answered is given up; one nobody wants any more is not sent and takes no turn", async function () {
        this.timeout(9000);
        const ask = (n: number | string, off?: () => boolean) => wvNetWithin(500, "https://api.crossref.org/" + n, {}, { off }).then((x) => x, (e: unknown) => String((e as Error).message));
        const t0 = Date.now();
        const three = await Promise.all([ask(1), ask(2), ask(3)]);
        expect(three.map((x) => typeof x), "each answered, though the third waited 2 s").to.deep.equal(["object", "object", "object"]);
        expect(Date.now() - t0).to.be.at.least(1900);
        let want = true;
        const four = ask(4), five = ask(5, () => !want), six = ask("never");
        want = false;
        const t1 = Date.now();
        expect([typeof (await four), await five, await six]).to.deep.equal(["object", "given up", "timeout"]);
        expect(asked.map((a) => a.split("/").pop())).to.deep.equal(["1", "2", "3", "4", "never"]);
        expect(Date.now() - t1, "five took no turn").to.be.below(3200);
    });
});
